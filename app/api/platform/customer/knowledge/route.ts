import { after } from "next/server";
import { withPlatformRequest } from "@/lib/platform/supabase-auth";
import { requireCustomerAuth } from "@/lib/platform/auth";
import type { SourceType } from "@/lib/platform/types";
import {
  extractDocumentText,
  KnowledgeValidationError,
  MAX_KNOWLEDGE_CHARS,
} from "@/lib/platform/knowledge-preprocess";
import {
  createKnowledgeDocumentAndEnqueue,
  kbServiceDatabase,
  listCustomerKnowledgeSources,
  retryKnowledgeSync,
  rollbackKnowledgeVersion,
  runKnowledgeSyncLoop,
  softDeleteKnowledgeDocumentAndEnqueue,
  updateKnowledgeDocumentAndEnqueue,
} from "@/lib/platform/knowledge-sync";

export const runtime = "nodejs";

const TEXT_SOURCE_TYPES: SourceType[] = ["note", "faq"];
const ALL_SOURCE_TYPES: SourceType[] = ["pdf", "docx", "note", "faq"];

function scheduleSync(task: () => Promise<unknown>): void {
  const safeTask = async () => {
    try {
      await task();
    } catch {
      // Errors are persisted inside knowledge_sync_jobs & knowledge_sources.last_error
    }
  };
  try {
    after(safeTask);
  } catch {
    void safeTask();
  }
}

async function customerSession(request: Request) {
  const auth = await requireCustomerAuth(request);
  if (auth instanceof Response) return auth;
  if (!auth.organizationId) {
    return Response.json({ error: "No organization associated" }, { status: 400 });
  }
  return { userId: auth.userId, organizationId: auth.organizationId, role: auth.role };
}

function errorResponse(error: unknown, fallback: string): Response {
  if (error instanceof KnowledgeValidationError) {
    return Response.json({ error: error.message }, { status: error.status });
  }
  return Response.json(
    { error: error instanceof Error ? error.message : fallback },
    { status: 400 },
  );
}

async function handleGET(request: Request) {
  const session = await customerSession(request);
  if (session instanceof Response) return session;
  try {
    const db = kbServiceDatabase();
    const sources = await listCustomerKnowledgeSources(db, session.organizationId);
    const hasInFlight = sources.some((s) =>
      s.status === "pending" || s.status === "syncing" || s.status === "indexing",
    );
    if (hasInFlight) {
      scheduleSync(() =>
        runKnowledgeSyncLoop({ db, organizationId: session.organizationId, maxJobs: 3 }),
      );
    }
    return Response.json({ sources }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Failed to load knowledge base" },
      { status: 500 },
    );
  }
}

async function handlePOST(request: Request) {
  const session = await customerSession(request);
  if (session instanceof Response) return session;

  try {
    const db = kbServiceDatabase();

    if (request.headers.get("content-type")?.includes("multipart/form-data")) {
      const form = await request.formData();
      const file = form.get("file");
      if (!(file instanceof File)) {
        return Response.json({ error: "請選擇 PDF 或 DOCX 檔案" }, { status: 400 });
      }
      const buffer = Buffer.from(await file.arrayBuffer());
      const { sourceType, extractedText, pageCount } = await extractDocumentText({
        buffer,
        fileName: file.name,
        mimeType: file.type,
      });

      const title =
        file.name
          .replace(/\.(pdf|docx)$/i, "")
          .trim()
          .slice(0, 160) || "知識文件";

      const result = await createKnowledgeDocumentAndEnqueue(db, {
        organizationId: session.organizationId,
        actorId: session.userId,
        actorRole: session.role,
        title,
        sourceType,
        extractedText,
        pageCount,
        originalFilename: file.name,
        mimeType: file.type || (sourceType === "pdf"
          ? "application/pdf"
          : "application/vnd.openxmlformats-officedocument.wordprocessingml.document"),
        fileSize: file.size,
        fileBuffer: buffer,
      });

      if (result.enqueued) {
        scheduleSync(() =>
          runKnowledgeSyncLoop({ db, sourceId: result.source.id, maxJobs: 2 }),
        );
      }

      return Response.json(
        {
          source: result.source,
          extractedCharacters: result.source.content.length,
          requiresReview: !result.enqueued,
        },
        { status: 201 },
      );
    }

    const body = await request.json();
    const title = typeof body.title === "string" ? body.title.trim() : "";
    const content = typeof body.content === "string" ? body.content : "";
    const sourceType = TEXT_SOURCE_TYPES.includes(body.source_type) ? body.source_type : "note";
    if (!title || title.length > 160 || !content.trim()) {
      return Response.json({ error: "請提供標題及內容（標題最多 160 字）" }, { status: 400 });
    }
    if (content.length > MAX_KNOWLEDGE_CHARS) {
      return Response.json({ error: "每則知識內容最多 200,000 字元" }, { status: 400 });
    }

    const result = await createKnowledgeDocumentAndEnqueue(db, {
      organizationId: session.organizationId,
      actorId: session.userId,
      actorRole: session.role,
      title,
      sourceType,
      extractedText: content,
    });

    if (result.enqueued) {
      scheduleSync(() =>
        runKnowledgeSyncLoop({ db, sourceId: result.source.id, maxJobs: 2 }),
      );
    }

    return Response.json(
      { source: result.source, requiresReview: !result.enqueued },
      { status: 201 },
    );
  } catch (error) {
    return errorResponse(error, "Failed to create knowledge source");
  }
}

async function handlePATCH(request: Request) {
  const session = await customerSession(request);
  if (session instanceof Response) return session;

  try {
    const db = kbServiceDatabase();
    const body = await request.json();
    if (typeof body.id !== "string" || !body.id.trim()) {
      return Response.json({ error: "Missing knowledge source id" }, { status: 400 });
    }
    const sourceId = body.id.trim();

    if (body.action === "retry") {
      const source = await retryKnowledgeSync(db, {
        organizationId: session.organizationId,
        sourceId,
        actorId: session.userId,
        actorRole: session.role,
      });
      scheduleSync(() => runKnowledgeSyncLoop({ db, sourceId: source.id, maxJobs: 2 }));
      return Response.json({ source });
    }

    if (body.action === "rollback") {
      if (typeof body.versionId !== "string" || !body.versionId.trim()) {
        return Response.json({ error: "請選擇要回滾的版本" }, { status: 400 });
      }
      const source = await rollbackKnowledgeVersion(db, {
        organizationId: session.organizationId,
        sourceId,
        versionId: body.versionId.trim(),
        actorId: session.userId,
        actorRole: session.role,
      });
      scheduleSync(() => runKnowledgeSyncLoop({ db, sourceId: source.id, maxJobs: 2 }));
      return Response.json({ source });
    }

    const updates: {
      title?: string;
      content?: string;
      sourceType?: SourceType;
      isActive?: boolean;
    } = {};

    if (body.title !== undefined) {
      if (typeof body.title !== "string" || !body.title.trim() || body.title.trim().length > 160) {
        return Response.json({ error: "標題必須為 1 至 160 字" }, { status: 400 });
      }
      updates.title = body.title.trim();
    }
    if (body.content !== undefined) {
      if (typeof body.content !== "string" || !body.content.trim() || body.content.length > MAX_KNOWLEDGE_CHARS) {
        return Response.json({ error: "內容必須為 1 至 200,000 字元" }, { status: 400 });
      }
      updates.content = body.content;
    }
    if (body.source_type !== undefined) {
      if (!ALL_SOURCE_TYPES.includes(body.source_type)) {
        return Response.json({ error: "Invalid source type" }, { status: 400 });
      }
      updates.sourceType = body.source_type;
    }
    if (body.is_active !== undefined) {
      if (typeof body.is_active !== "boolean") {
        return Response.json({ error: "Invalid active status" }, { status: 400 });
      }
      updates.isActive = body.is_active;
    }

    const result = await updateKnowledgeDocumentAndEnqueue(db, {
      organizationId: session.organizationId,
      sourceId,
      actorId: session.userId,
      actorRole: session.role,
      ...updates,
    });

    if (result.enqueued) {
      scheduleSync(() => runKnowledgeSyncLoop({ db, sourceId: result.source.id, maxJobs: 2 }));
    }

    const sources = await listCustomerKnowledgeSources(db, session.organizationId);
    const hydrated = sources.find((s) => s.id === result.source.id) ?? result.source;
    return Response.json({ source: hydrated });
  } catch (error) {
    return errorResponse(error, "Failed to update knowledge source");
  }
}

async function handleDELETE(request: Request) {
  const session = await customerSession(request);
  if (session instanceof Response) return session;
  try {
    const db = kbServiceDatabase();
    const { id } = await request.json();
    if (typeof id !== "string" || !id.trim()) {
      return Response.json({ error: "Missing knowledge source id" }, { status: 400 });
    }
    const sourceId = id.trim();
    await softDeleteKnowledgeDocumentAndEnqueue(db, {
      organizationId: session.organizationId,
      sourceId,
      actorId: session.userId,
      actorRole: session.role,
    });
    scheduleSync(() => runKnowledgeSyncLoop({ db, sourceId, maxJobs: 2 }));
    return Response.json({ success: true });
  } catch (error) {
    return errorResponse(error, "Failed to delete knowledge source");
  }
}

export const GET = withPlatformRequest(handleGET);
export const POST = withPlatformRequest(handlePOST);
export const PATCH = withPlatformRequest(handlePATCH);
export const DELETE = withPlatformRequest(handleDELETE);
