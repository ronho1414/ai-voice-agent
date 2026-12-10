import { after } from "next/server";
import { withPlatformRequest } from "@/lib/platform/supabase-auth";
import { requireSuperAdmin } from "@/lib/platform/auth";
import { KnowledgeValidationError } from "@/lib/platform/knowledge-preprocess";
import {
  kbServiceDatabase,
  reviewKnowledgeDocument,
  runKnowledgeSyncLoop,
} from "@/lib/platform/knowledge-sync";

export const runtime = "nodejs";

function scheduleSync(task: () => Promise<unknown>): void {
  const safeTask = async () => {
    try {
      await task();
    } catch {
      // Failures recorded in knowledge_sources & knowledge_sync_jobs
    }
  };
  try {
    after(safeTask);
  } catch {
    void safeTask();
  }
}

async function handleGET(request: Request) {
  const auth = await requireSuperAdmin(request);
  if (auth instanceof Response) return auth;

  try {
    const db = kbServiceDatabase();
    const filter = new URL(request.url).searchParams.get("filter") || "pending";

    let query = db
      .from("knowledge_sources")
      .select("*, organizations(id,name,slug)")
      .is("deleted_at", null)
      .order("updated_at", { ascending: false })
      .limit(50);

    if (filter !== "all") {
      query = query.eq("approval_status", "pending_review");
    }

    const [{ data: items, error }, { count: pendingCount }] = await Promise.all([
      query,
      db
        .from("knowledge_sources")
        .select("id", { count: "exact", head: true })
        .is("deleted_at", null)
        .eq("approval_status", "pending_review"),
    ]);

    if (error) {
      return Response.json({ error: error.message }, { status: 500 });
    }

    const rows = items ?? [];
    const versionIds = rows
      .map((r) => String(r.latest_version_id || ""))
      .filter(Boolean);

    const versionsById = new Map<string, Record<string, unknown>>();
    if (versionIds.length > 0) {
      const { data: vers } = await db
        .from("knowledge_source_versions")
        .select(
          "id,source_id,version_number,original_filename,extracted_text,processed_content,flags,approval_status,review_note,created_at",
        )
        .in("id", versionIds);
      for (const v of vers ?? []) {
        versionsById.set(String(v.id), v as Record<string, unknown>);
      }
    }

    const enriched = rows.map((row) => {
      const orgRaw = Array.isArray(row.organizations) ? row.organizations[0] : row.organizations;
      const version = row.latest_version_id
        ? versionsById.get(String(row.latest_version_id)) ?? null
        : null;
      return {
        ...row,
        organization_name: (orgRaw as { name?: string } | null)?.name ?? "",
        organization_slug: (orgRaw as { slug?: string } | null)?.slug ?? "",
        latest_version: version,
      };
    });

    return Response.json(
      { items: enriched, pendingCount: pendingCount ?? 0 },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    return Response.json(
      { error: err instanceof Error ? err.message : "Failed to load review queue" },
      { status: 500 },
    );
  }
}

async function handleDecision(request: Request) {
  const auth = await requireSuperAdmin(request);
  if (auth instanceof Response) return auth;

  try {
    const db = kbServiceDatabase();
    const body = await request.json();
    const sourceId = typeof body.sourceId === "string" ? body.sourceId.trim() : "";
    const versionId = typeof body.versionId === "string" ? body.versionId.trim() : undefined;
    const decision = body.decision === "approve" || body.decision === "reject" ? body.decision : null;
    const reviewNote = typeof body.reviewNote === "string" ? body.reviewNote : "";

    if (!sourceId || !decision) {
      return Response.json({ error: "Invalid review request" }, { status: 400 });
    }

    const result = await reviewKnowledgeDocument(db, {
      sourceId,
      versionId,
      decision,
      adminId: auth.userId,
      reviewNote,
    });

    if (result.enqueued) {
      scheduleSync(() =>
        runKnowledgeSyncLoop({ db, sourceId: result.source.id, maxJobs: 2 }),
      );
    }

    return Response.json({ source: result.source, enqueued: result.enqueued });
  } catch (err) {
    if (err instanceof KnowledgeValidationError) {
      return Response.json({ error: err.message }, { status: err.status });
    }
    return Response.json(
      { error: err instanceof Error ? err.message : "審核操作失敗" },
      { status: 400 },
    );
  }
}

export const GET = withPlatformRequest(handleGET);
export const POST = withPlatformRequest(handleDecision);
export const PATCH = withPlatformRequest(handleDecision);
