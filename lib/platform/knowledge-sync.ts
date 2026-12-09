import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type {
  KnowledgeApprovalStatus,
  KnowledgeFlag,
  KnowledgeSource,
  KnowledgeSourceVersion,
  SourceType,
} from "./types";
import {
  analyzeKnowledgeContent,
  KnowledgeValidationError,
} from "./knowledge-preprocess";
import {
  computeElevenLabsRagIndex,
  createElevenLabsTextDocument,
  deleteElevenLabsDocument,
  ElevenLabsKbError,
  type FetchLike,
  getElevenLabsAgent,
  getElevenLabsRagIndex,
  mergeAgentKnowledgeBase,
  patchElevenLabsAgentKnowledgeBase,
} from "./elevenlabs-kb";

const KNOWLEDGE_BUCKET = "knowledge-documents";
const RETRY_DELAYS_SECONDS = [15, 60, 240, 900, 1800];
const MAX_KEPT_ROLLBACK_DOCS = 2;

type SyncJobRow = {
  id: string;
  organization_id: string;
  source_id: string;
  version_id: string | null;
  version_number: number;
  action: "publish" | "detach_delete" | "rollback" | "poll_index";
  idempotency_key: string;
  status: string;
  attempts: number;
  max_attempts: number;
  next_run_at: string;
  last_error: string;
};

export function kbServiceDatabase(): SupabaseClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !key) {
    throw new KnowledgeValidationError("資料庫連線未設定", 503);
  }
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

function elevenLabsApiKey(): string {
  return process.env.ELEVENLABS_API_KEY?.trim() || "";
}

function sanitizeFilename(name: string): string {
  const base = name.replace(/[^A-Za-z0-9._-]+/g, "_").replace(/^_+|_+$/g, "");
  return (base || "document").slice(0, 80);
}

function isRagReadyStatus(status: string): boolean {
  const s = status.toLowerCase();
  return s === "succeeded" || s === "ready" || s === "completed";
}

function isRagFailedStatus(status: string): boolean {
  const s = status.toLowerCase();
  return s === "failed" || s === "error";
}

function ragProgressForStatus(status: string, reported: number): number {
  if (isRagReadyStatus(status)) return 100;
  return Number.isFinite(reported) ? Math.max(0, Math.min(100, reported)) : 0;
}

async function writeAuditLog(
  db: SupabaseClient,
  entry: {
    organizationId: string;
    sourceId: string | null;
    versionId?: string | null;
    versionNumber?: number | null;
    eventType: string;
    actorId?: string | null;
    actorRole?: string;
    elevenlabsDocumentId?: string;
    detail?: Record<string, unknown>;
  },
): Promise<void> {
  await db.from("knowledge_audit_logs").insert({
    organization_id: entry.organizationId,
    source_id: entry.sourceId,
    version_id: entry.versionId ?? null,
    version_number: entry.versionNumber ?? null,
    event_type: entry.eventType,
    actor_id: entry.actorId ?? null,
    actor_role: entry.actorRole ?? "system",
    elevenlabs_document_id: entry.elevenlabsDocumentId ?? "",
    detail: entry.detail ?? {},
  });
}

export async function notifyAdminsKnowledgeReview(
  db: SupabaseClient,
  params: {
    organizationId: string;
    sourceId: string;
    versionNumber: number;
    title: string;
    flags: KnowledgeFlag[];
  },
): Promise<void> {
  const [{ data: org }, { data: admins }] = await Promise.all([
    db.from("organizations").select("name").eq("id", params.organizationId).maybeSingle(),
    db.from("profiles").select("id").eq("system_role", "super_admin"),
  ]);
  const adminIds = (admins ?? []).map((a) => String(a.id)).filter(Boolean);
  if (adminIds.length === 0) return;

  const orgName = (org?.name as string | undefined) || "商戶";
  const reasonText = params.flags.map((f) => f.label).join("、") || "需要覆核";
  const cleanTitle = params.title.slice(0, 60);
  const title = `知識庫審核：${orgName} —「${cleanTitle}」(v${params.versionNumber}) · ${reasonText}`;
  const eventKey = `kb_review:${params.sourceId}:v${params.versionNumber}`;

  const rows = adminIds.map((recipientId) => ({
    recipient_id: recipientId,
    kind: "knowledge_review",
    organization_id: params.organizationId,
    knowledge_source_id: params.sourceId,
    title,
    event_key: eventKey,
  }));

  await db
    .from("notifications")
    .upsert(rows, { onConflict: "recipient_id,event_key", ignoreDuplicates: true });
}

async function ensureDuplicateFree(
  db: SupabaseClient,
  organizationId: string,
  contentSha256: string,
  excludeSourceId?: string,
): Promise<void> {
  let query = db
    .from("knowledge_sources")
    .select("id,title")
    .eq("organization_id", organizationId)
    .eq("content_sha256", contentSha256)
    .is("deleted_at", null)
    .eq("is_active", true);

  if (excludeSourceId) {
    query = query.neq("id", excludeSourceId);
  }
  const { data } = await query.limit(1);
  if (data && data.length > 0) {
    throw new KnowledgeValidationError(
      `知識庫已存在相同內容「${String(data[0].title)}」，毋須重複上載。`,
      409,
    );
  }
}

async function storeOriginalBinary(
  db: SupabaseClient,
  params: {
    organizationId: string;
    sourceId: string;
    versionNumber: number;
    fileName: string;
    mimeType: string;
    buffer: Buffer;
  },
): Promise<string> {
  const storagePath = `org/${params.organizationId}/knowledge/${params.sourceId}/v${params.versionNumber}/${sanitizeFilename(params.fileName)}`;
  const { error } = await db.storage
    .from(KNOWLEDGE_BUCKET)
    .upload(storagePath, params.buffer, {
      contentType: params.mimeType || "application/octet-stream",
      upsert: true,
    });
  if (error) {
    throw new KnowledgeValidationError(`原檔儲存失敗：${error.message}`, 500);
  }
  return storagePath;
}

export async function listCustomerKnowledgeSources(
  db: SupabaseClient,
  organizationId: string,
): Promise<KnowledgeSource[]> {
  const { data: sources, error } = await db
    .from("knowledge_sources")
    .select("*")
    .eq("organization_id", organizationId)
    .is("deleted_at", null)
    .order("updated_at", { ascending: false });

  if (error) throw new KnowledgeValidationError(error.message, 500);
  const rows = (sources ?? []) as KnowledgeSource[];
  if (rows.length === 0) return [];

  const sourceIds = rows.map((s) => s.id);
  const { data: versions } = await db
    .from("knowledge_source_versions")
    .select("*")
    .eq("organization_id", organizationId)
    .in("source_id", sourceIds)
    .order("version_number", { ascending: false });

  const bySource = new Map<string, KnowledgeSourceVersion[]>();
  for (const v of (versions ?? []) as KnowledgeSourceVersion[]) {
    const list = bySource.get(v.source_id) ?? [];
    list.push(v);
    bySource.set(v.source_id, list);
  }

  return rows.map((row) => ({
    ...row,
    flags: Array.isArray(row.flags) ? row.flags : [],
    versions: (bySource.get(row.id) ?? []).slice(0, 10),
  }));
}

export async function createKnowledgeDocumentAndEnqueue(
  db: SupabaseClient,
  input: {
    organizationId: string;
    actorId: string;
    actorRole: string;
    title: string;
    sourceType: SourceType;
    extractedText: string;
    pageCount?: number;
    originalFilename?: string;
    mimeType?: string;
    fileSize?: number;
    fileBuffer?: Buffer;
  },
): Promise<{ source: KnowledgeSource; version: KnowledgeSourceVersion; enqueued: boolean }> {
  const analyzed = analyzeKnowledgeContent({
    extractedText: input.extractedText,
    sourceType: input.sourceType,
    pageCount: input.pageCount,
  });

  await ensureDuplicateFree(db, input.organizationId, analyzed.contentSha256);

  const sourceId = crypto.randomUUID();
  const now = new Date().toISOString();
  const approvalStatus: KnowledgeApprovalStatus = analyzed.requiresReview
    ? "pending_review"
    : "auto_approved";
  const initialStatus = analyzed.requiresReview ? "review_required" : "pending";
  const fileSize =
    input.fileSize ?? Buffer.byteLength(analyzed.processedContent, "utf8");

  let storagePath = "";
  if (input.fileBuffer && input.originalFilename) {
    storagePath = await storeOriginalBinary(db, {
      organizationId: input.organizationId,
      sourceId,
      versionNumber: 1,
      fileName: input.originalFilename,
      mimeType: input.mimeType || "application/octet-stream",
      buffer: input.fileBuffer,
    });
  }

  const { data: source, error: srcErr } = await db
    .from("knowledge_sources")
    .insert({
      id: sourceId,
      organization_id: input.organizationId,
      title: input.title.trim(),
      source_type: input.sourceType,
      content: analyzed.processedContent,
      file_size: fileSize,
      is_active: true,
      status: initialStatus,
      approval_status: approvalStatus,
      current_version_number: 1,
      content_sha256: analyzed.contentSha256,
      flags: analyzed.flags,
      rag_status: "not_required",
      rag_progress: 0,
      last_error: "",
      created_at: now,
      updated_at: now,
    })
    .select("*")
    .single();

  if (srcErr || !source) {
    throw new KnowledgeValidationError(srcErr?.message || "建立知識失敗", 500);
  }

  const { data: version, error: verErr } = await db
    .from("knowledge_source_versions")
    .insert({
      source_id: sourceId,
      organization_id: input.organizationId,
      version_number: 1,
      title: input.title.trim(),
      source_type: input.sourceType,
      original_filename: input.originalFilename || "",
      mime_type: input.mimeType || "",
      file_size: fileSize,
      storage_path: storagePath,
      extracted_text: input.extractedText,
      processed_content: analyzed.processedContent,
      content_sha256: analyzed.contentSha256,
      flags: analyzed.flags,
      approval_status: approvalStatus,
      created_by: input.actorId,
      created_at: now,
    })
    .select("*")
    .single();

  if (verErr || !version) {
    throw new KnowledgeValidationError(verErr?.message || "建立版本紀錄失敗", 500);
  }

  const { data: updatedSource } = await db
    .from("knowledge_sources")
    .update({ latest_version_id: version.id, updated_at: now })
    .eq("id", sourceId)
    .select("*")
    .single();

  await writeAuditLog(db, {
    organizationId: input.organizationId,
    sourceId,
    versionId: version.id,
    versionNumber: 1,
    eventType: analyzed.requiresReview ? "flagged_for_review" : "created",
    actorId: input.actorId,
    actorRole: input.actorRole,
    detail: {
      source_type: input.sourceType,
      flags: analyzed.flags.map((f) => f.code),
    },
  });

  if (analyzed.requiresReview) {
    await notifyAdminsKnowledgeReview(db, {
      organizationId: input.organizationId,
      sourceId,
      versionNumber: 1,
      title: input.title.trim(),
      flags: analyzed.flags,
    });
  } else {
    await db.from("knowledge_sync_jobs").insert({
      organization_id: input.organizationId,
      source_id: sourceId,
      version_id: version.id,
      version_number: 1,
      action: "publish",
      idempotency_key: `${sourceId}:v1:publish`,
      status: "queued",
    });
  }

  return {
    source: { ...((updatedSource ?? source) as KnowledgeSource), versions: [version as KnowledgeSourceVersion] },
    version: version as KnowledgeSourceVersion,
    enqueued: !analyzed.requiresReview,
  };
}

export async function updateKnowledgeDocumentAndEnqueue(
  db: SupabaseClient,
  input: {
    organizationId: string;
    sourceId: string;
    actorId: string;
    actorRole: string;
    title?: string;
    content?: string;
    sourceType?: SourceType;
    isActive?: boolean;
  },
): Promise<{ source: KnowledgeSource; enqueued: boolean }> {
  const { data: existing, error: fetchErr } = await db
    .from("knowledge_sources")
    .select("*")
    .eq("id", input.sourceId)
    .eq("organization_id", input.organizationId)
    .is("deleted_at", null)
    .maybeSingle();

  if (fetchErr || !existing) {
    throw new KnowledgeValidationError("找不到該知識庫項目", 404);
  }
  const current = existing as KnowledgeSource;

  // Pure active toggle without editing content
  if (
    input.isActive !== undefined &&
    input.title === undefined &&
    input.content === undefined &&
    input.sourceType === undefined
  ) {
    const now = new Date().toISOString();
    if (!input.isActive) {
      await db
        .from("knowledge_sync_jobs")
        .update({ status: "superseded", updated_at: now })
        .eq("source_id", current.id)
        .in("status", ["queued", "waiting_index"]);

      const { data: updated } = await db
        .from("knowledge_sources")
        .update({
          is_active: false,
          status: current.published_elevenlabs_doc_id ? "syncing" : "pending",
          updated_at: now,
        })
        .eq("id", current.id)
        .select("*")
        .single();

      let enqueued = false;
      if (current.published_elevenlabs_doc_id) {
        await db.from("knowledge_sync_jobs").upsert(
          {
            organization_id: input.organizationId,
            source_id: current.id,
            version_id: current.latest_version_id ?? null,
            version_number: current.current_version_number ?? 1,
            action: "detach_delete",
            idempotency_key: `${current.id}:deactivate:${Date.now()}`,
            status: "queued",
            next_run_at: now,
            updated_at: now,
          },
          { onConflict: "idempotency_key" },
        );
        enqueued = true;
      }

      await writeAuditLog(db, {
        organizationId: input.organizationId,
        sourceId: current.id,
        versionNumber: current.current_version_number ?? 1,
        eventType: "deactivated",
        actorId: input.actorId,
        actorRole: input.actorRole,
      });

      return { source: (updated ?? current) as KnowledgeSource, enqueued };
    }

    // Re-activate: publish latest approved version
    const { data: latestVer } = await db
      .from("knowledge_source_versions")
      .select("*")
      .eq("id", current.latest_version_id || "")
      .maybeSingle();

    const approved =
      latestVer &&
      (latestVer.approval_status === "auto_approved" || latestVer.approval_status === "approved");

    const nextStatus = approved ? "pending" : "review_required";
    const { data: updated } = await db
      .from("knowledge_sources")
      .update({ is_active: true, status: nextStatus, last_error: "", updated_at: now })
      .eq("id", current.id)
      .select("*")
      .single();

    if (approved && latestVer) {
      await db.from("knowledge_sync_jobs").insert({
        organization_id: input.organizationId,
        source_id: current.id,
        version_id: latestVer.id,
        version_number: latestVer.version_number,
        action: "publish",
        idempotency_key: `${current.id}:reactivate:v${latestVer.version_number}:${Date.now()}`,
        status: "queued",
      });
    }

    await writeAuditLog(db, {
      organizationId: input.organizationId,
      sourceId: current.id,
      versionId: latestVer?.id ?? null,
      versionNumber: latestVer?.version_number ?? current.current_version_number ?? 1,
      eventType: "reactivated",
      actorId: input.actorId,
      actorRole: input.actorRole,
    });

    return { source: (updated ?? current) as KnowledgeSource, enqueued: Boolean(approved && latestVer) };
  }

  // Content or title edit -> create new immutable version
  const nextTitle = (input.title ?? current.title).trim();
  const rawText = input.content ?? current.content;
  const nextType = input.sourceType ?? current.source_type;
  const analyzed = analyzeKnowledgeContent({ extractedText: rawText, sourceType: nextType });

  await ensureDuplicateFree(db, input.organizationId, analyzed.contentSha256, current.id);

  const nextVersionNumber = (current.current_version_number ?? 1) + 1;
  const now = new Date().toISOString();
  const approvalStatus: KnowledgeApprovalStatus = analyzed.requiresReview
    ? "pending_review"
    : "auto_approved";
  const nextStatus = analyzed.requiresReview ? "review_required" : "pending";
  const fileSize = Buffer.byteLength(analyzed.processedContent, "utf8");

  const { data: version, error: verErr } = await db
    .from("knowledge_source_versions")
    .insert({
      source_id: current.id,
      organization_id: input.organizationId,
      version_number: nextVersionNumber,
      title: nextTitle,
      source_type: nextType,
      file_size: fileSize,
      extracted_text: rawText,
      processed_content: analyzed.processedContent,
      content_sha256: analyzed.contentSha256,
      flags: analyzed.flags,
      approval_status: approvalStatus,
      created_by: input.actorId,
      created_at: now,
    })
    .select("*")
    .single();

  if (verErr || !version) {
    throw new KnowledgeValidationError(verErr?.message || "建立新版本失敗", 500);
  }

  // Supersede older pending publish jobs so stale versions never overwrite newer ones
  await db
    .from("knowledge_sync_jobs")
    .update({ status: "superseded", updated_at: now })
    .eq("source_id", current.id)
    .in("action", ["publish", "poll_index"])
    .in("status", ["queued", "waiting_index"]);

  const { data: updatedSource, error: updErr } = await db
    .from("knowledge_sources")
    .update({
      title: nextTitle,
      source_type: nextType,
      content: analyzed.processedContent,
      file_size: fileSize,
      is_active: input.isActive ?? current.is_active,
      status: nextStatus,
      approval_status: approvalStatus,
      current_version_number: nextVersionNumber,
      latest_version_id: version.id,
      content_sha256: analyzed.contentSha256,
      flags: analyzed.flags,
      last_error: "",
      updated_at: now,
    })
    .eq("id", current.id)
    .select("*")
    .single();

  if (updErr || !updatedSource) {
    throw new KnowledgeValidationError(updErr?.message || "更新知識失敗", 500);
  }

  await writeAuditLog(db, {
    organizationId: input.organizationId,
    sourceId: current.id,
    versionId: version.id,
    versionNumber: nextVersionNumber,
    eventType: analyzed.requiresReview ? "version_flagged" : "version_created",
    actorId: input.actorId,
    actorRole: input.actorRole,
    detail: { flags: analyzed.flags.map((f) => f.code) },
  });

  const shouldEnqueue = !analyzed.requiresReview && (input.isActive ?? current.is_active);
  if (analyzed.requiresReview) {
    await notifyAdminsKnowledgeReview(db, {
      organizationId: input.organizationId,
      sourceId: current.id,
      versionNumber: nextVersionNumber,
      title: nextTitle,
      flags: analyzed.flags,
    });
  } else if (shouldEnqueue) {
    await db.from("knowledge_sync_jobs").insert({
      organization_id: input.organizationId,
      source_id: current.id,
      version_id: version.id,
      version_number: nextVersionNumber,
      action: "publish",
      idempotency_key: `${current.id}:v${nextVersionNumber}:publish`,
      status: "queued",
    });
  }

  return { source: updatedSource as KnowledgeSource, enqueued: shouldEnqueue };
}

export async function retryKnowledgeSync(
  db: SupabaseClient,
  input: { organizationId: string; sourceId: string; actorId: string; actorRole: string },
): Promise<KnowledgeSource> {
  const { data: sourceRow } = await db
    .from("knowledge_sources")
    .select("*")
    .eq("id", input.sourceId)
    .eq("organization_id", input.organizationId)
    .is("deleted_at", null)
    .maybeSingle();

  if (!sourceRow) throw new KnowledgeValidationError("找不到該知識庫項目", 404);
  const source = sourceRow as KnowledgeSource;

  if (source.approval_status === "pending_review" || source.approval_status === "rejected") {
    throw new KnowledgeValidationError("此文件需要管理員審核核准後方可同步", 400);
  }

  const versionId = source.latest_version_id;
  if (!versionId) throw new KnowledgeValidationError("找不到對應文件版本", 400);

  const now = new Date().toISOString();
  await db
    .from("knowledge_sync_jobs")
    .update({ status: "superseded", updated_at: now })
    .eq("source_id", source.id)
    .in("status", ["queued", "waiting_index", "failed"]);

  await db.from("knowledge_sync_jobs").insert({
    organization_id: input.organizationId,
    source_id: source.id,
    version_id: versionId,
    version_number: source.current_version_number ?? 1,
    action: "publish",
    idempotency_key: `${source.id}:v${source.current_version_number ?? 1}:retry:${Date.now()}`,
    status: "queued",
  });

  const { data: updated } = await db
    .from("knowledge_sources")
    .update({ status: "pending", last_error: "", updated_at: now })
    .eq("id", source.id)
    .select("*")
    .single();

  await writeAuditLog(db, {
    organizationId: input.organizationId,
    sourceId: source.id,
    versionId,
    versionNumber: source.current_version_number ?? 1,
    eventType: "retry_requested",
    actorId: input.actorId,
    actorRole: input.actorRole,
  });

  return (updated ?? source) as KnowledgeSource;
}

export async function rollbackKnowledgeVersion(
  db: SupabaseClient,
  input: {
    organizationId: string;
    sourceId: string;
    versionId: string;
    actorId: string;
    actorRole: string;
  },
): Promise<KnowledgeSource> {
  const { data: versionRow } = await db
    .from("knowledge_source_versions")
    .select("*")
    .eq("id", input.versionId)
    .eq("source_id", input.sourceId)
    .eq("organization_id", input.organizationId)
    .maybeSingle();

  if (!versionRow) throw new KnowledgeValidationError("找不到指定歷史版本", 404);
  const target = versionRow as KnowledgeSourceVersion;

  if (target.approval_status !== "auto_approved" && target.approval_status !== "approved") {
    throw new KnowledgeValidationError("只可以回滾至已驗證或已核准的版本", 400);
  }

  const now = new Date().toISOString();
  await db
    .from("knowledge_sync_jobs")
    .update({ status: "superseded", updated_at: now })
    .eq("source_id", input.sourceId)
    .in("status", ["queued", "waiting_index"]);

  await db.from("knowledge_sync_jobs").insert({
    organization_id: input.organizationId,
    source_id: input.sourceId,
    version_id: target.id,
    version_number: target.version_number,
    action: "rollback",
    idempotency_key: `${input.sourceId}:rollback:${target.id}:${Date.now()}`,
    status: "queued",
  });

  const { data: updated } = await db
    .from("knowledge_sources")
    .update({
      title: target.title,
      source_type: target.source_type,
      content: target.processed_content,
      file_size: target.file_size,
      is_active: true,
      status: "syncing",
      approval_status: target.approval_status,
      current_version_number: target.version_number,
      latest_version_id: target.id,
      content_sha256: target.content_sha256,
      flags: target.flags,
      last_error: "",
      updated_at: now,
    })
    .eq("id", input.sourceId)
    .select("*")
    .single();

  await writeAuditLog(db, {
    organizationId: input.organizationId,
    sourceId: input.sourceId,
    versionId: target.id,
    versionNumber: target.version_number,
    eventType: "rollback_requested",
    actorId: input.actorId,
    actorRole: input.actorRole,
  });

  return updated as KnowledgeSource;
}

export async function softDeleteKnowledgeDocumentAndEnqueue(
  db: SupabaseClient,
  input: { organizationId: string; sourceId: string; actorId: string; actorRole: string },
): Promise<void> {
  const { data: existing } = await db
    .from("knowledge_sources")
    .select("*")
    .eq("id", input.sourceId)
    .eq("organization_id", input.organizationId)
    .is("deleted_at", null)
    .maybeSingle();

  if (!existing) throw new KnowledgeValidationError("找不到該知識庫項目", 404);
  const now = new Date().toISOString();

  await db
    .from("knowledge_sync_jobs")
    .update({ status: "superseded", updated_at: now })
    .eq("source_id", input.sourceId)
    .in("status", ["queued", "waiting_index"]);

  await db
    .from("knowledge_sources")
    .update({ deleted_at: now, is_active: false, updated_at: now })
    .eq("id", input.sourceId)
    .eq("organization_id", input.organizationId);

  await db.from("knowledge_sync_jobs").upsert(
    {
      organization_id: input.organizationId,
      source_id: input.sourceId,
      version_id: existing.latest_version_id ?? null,
      version_number: existing.current_version_number ?? 1,
      action: "detach_delete",
      idempotency_key: `${input.sourceId}:detach_delete`,
      status: "queued",
      attempts: 0,
      next_run_at: now,
      updated_at: now,
    },
    { onConflict: "idempotency_key" },
  );

  await writeAuditLog(db, {
    organizationId: input.organizationId,
    sourceId: input.sourceId,
    versionNumber: existing.current_version_number ?? 1,
    eventType: "delete_requested",
    actorId: input.actorId,
    actorRole: input.actorRole,
  });
}

export async function reviewKnowledgeDocument(
  db: SupabaseClient,
  input: {
    sourceId: string;
    versionId?: string;
    decision: "approve" | "reject";
    adminId: string;
    reviewNote?: string;
  },
): Promise<{ source: KnowledgeSource; enqueued: boolean }> {
  const { data: sourceRow } = await db
    .from("knowledge_sources")
    .select("*")
    .eq("id", input.sourceId)
    .is("deleted_at", null)
    .maybeSingle();

  if (!sourceRow) throw new KnowledgeValidationError("找不到待審核文件", 404);
  const source = sourceRow as KnowledgeSource;

  const targetVersionId = input.versionId || source.latest_version_id;
  if (!targetVersionId) throw new KnowledgeValidationError("找不到待審核版本", 404);

  const { data: verRow } = await db
    .from("knowledge_source_versions")
    .select("*")
    .eq("id", targetVersionId)
    .eq("source_id", source.id)
    .maybeSingle();

  if (!verRow) throw new KnowledgeValidationError("版本資料不匹配", 404);
  const version = verRow as KnowledgeSourceVersion;
  const now = new Date().toISOString();
  const note = (input.reviewNote || "").trim().slice(0, 500);

  if (input.decision === "approve") {
    await db
      .from("knowledge_source_versions")
      .update({
        approval_status: "approved",
        reviewed_by: input.adminId,
        reviewed_at: now,
        review_note: note,
      })
      .eq("id", version.id);

    const { data: updated } = await db
      .from("knowledge_sources")
      .update({
        approval_status: "approved",
        status: "syncing",
        last_error: "",
        updated_at: now,
      })
      .eq("id", source.id)
      .select("*")
      .single();

    await db.from("knowledge_sync_jobs").upsert(
      {
        organization_id: source.organization_id,
        source_id: source.id,
        version_id: version.id,
        version_number: version.version_number,
        action: "publish",
        idempotency_key: `${source.id}:v${version.version_number}:publish`,
        status: "queued",
        attempts: 0,
        next_run_at: now,
        updated_at: now,
      },
      { onConflict: "idempotency_key" },
    );

    await writeAuditLog(db, {
      organizationId: source.organization_id,
      sourceId: source.id,
      versionId: version.id,
      versionNumber: version.version_number,
      eventType: "admin_approved",
      actorId: input.adminId,
      actorRole: "super_admin",
      detail: { review_note: note },
    });

    return { source: (updated ?? source) as KnowledgeSource, enqueued: true };
  }

  // Reject: preserve previously published version if any; mark latest as rejected
  await db
    .from("knowledge_source_versions")
    .update({
      approval_status: "rejected",
      reviewed_by: input.adminId,
      reviewed_at: now,
      review_note: note,
    })
    .eq("id", version.id);

  const errorReason = note ? `管理員退回：${note}` : "管理員審核未通過，請修改內容後重新提交。";
  const { data: updated } = await db
    .from("knowledge_sources")
    .update({
      approval_status: "rejected",
      status: "failed",
      last_error: errorReason,
      updated_at: now,
    })
    .eq("id", source.id)
    .select("*")
    .single();

  await writeAuditLog(db, {
    organizationId: source.organization_id,
    sourceId: source.id,
    versionId: version.id,
    versionNumber: version.version_number,
    eventType: "admin_rejected",
    actorId: input.adminId,
    actorRole: "super_admin",
    detail: { review_note: note },
  });

  return { source: (updated ?? source) as KnowledgeSource, enqueued: false };
}

async function handleJobFailure(
  db: SupabaseClient,
  job: SyncJobRow,
  err: unknown,
): Promise<{ status: "retrying" | "failed"; error: string }> {
  const message =
    err instanceof Error ? err.message.slice(0, 400) : "未知同步錯誤";
  const retryable = err instanceof ElevenLabsKbError ? err.retryable : false;
  const now = new Date();

  if (retryable && job.attempts < job.max_attempts) {
    const delaySec =
      RETRY_DELAYS_SECONDS[Math.min(job.attempts - 1, RETRY_DELAYS_SECONDS.length - 1)] ?? 300;
    const nextRun = new Date(now.getTime() + delaySec * 1000).toISOString();
    await db
      .from("knowledge_sync_jobs")
      .update({
        status: "queued",
        locked_at: null,
        next_run_at: nextRun,
        last_error: message,
        updated_at: now.toISOString(),
      })
      .eq("id", job.id);

    await db
      .from("knowledge_sources")
      .update({ last_error: `等待重試：${message}`, updated_at: now.toISOString() })
      .eq("id", job.source_id);

    return { status: "retrying", error: message };
  }

  await db
    .from("knowledge_sync_jobs")
    .update({
      status: "failed",
      locked_at: null,
      last_error: message,
      updated_at: now.toISOString(),
    })
    .eq("id", job.id);

  await db
    .from("knowledge_sources")
    .update({ status: "failed", last_error: message, updated_at: now.toISOString() })
    .eq("id", job.source_id);

  await writeAuditLog(db, {
    organizationId: job.organization_id,
    sourceId: job.source_id,
    versionId: job.version_id,
    versionNumber: job.version_number,
    eventType: "sync_failed",
    detail: { action: job.action, error: message, attempts: job.attempts },
  });

  return { status: "failed", error: message };
}

async function finalizePublishVersion(
  db: SupabaseClient,
  params: {
    apiKey: string;
    fetchImpl: FetchLike;
    agentId: string;
    orgSlug: string;
    source: KnowledgeSource;
    version: KnowledgeSourceVersion;
    job: SyncJobRow;
    isRollback: boolean;
    ragStatus: KnowledgeSource["rag_status"];
    ragProgress: number;
  },
): Promise<void> {
  const { apiKey, fetchImpl, agentId, orgSlug, source, version, job } = params;
  const agentSnap = await getElevenLabsAgent({ apiKey, agentId }, fetchImpl);

  const { data: allSourceVersions } = await db
    .from("knowledge_source_versions")
    .select("id,elevenlabs_document_id,version_number")
    .eq("source_id", source.id)
    .order("version_number", { ascending: false });

  const ownedDocIds = (allSourceVersions ?? [])
    .map((v) => String(v.elevenlabs_document_id || ""))
    .filter(Boolean);

  const nextKb = mergeAgentKnowledgeBase({
    currentKb: agentSnap.knowledge_base,
    ownedDocIds,
    nextEntry: {
      type: "text",
      name: `[${orgSlug}] ${version.title} (v${version.version_number})`,
      id: version.elevenlabs_document_id,
      usage_mode: "auto",
    },
  });

  await patchElevenLabsAgentKnowledgeBase(
    { apiKey, agentId, knowledgeBase: nextKb },
    fetchImpl,
  );

  const now = new Date().toISOString();
  await db
    .from("knowledge_source_versions")
    .update({ is_published: false })
    .eq("source_id", source.id)
    .neq("id", version.id);

  await db
    .from("knowledge_source_versions")
    .update({
      is_published: true,
      published_at: now,
      rag_status: params.ragStatus,
    })
    .eq("id", version.id);

  await db
    .from("knowledge_sources")
    .update({
      published_version_id: version.id,
      published_elevenlabs_doc_id: version.elevenlabs_document_id,
      status: "synced",
      rag_status: params.ragStatus,
      rag_progress: params.ragProgress,
      last_error: "",
      last_synced_at: now,
      updated_at: now,
    })
    .eq("id", source.id);

  await db
    .from("knowledge_sync_jobs")
    .update({ status: "succeeded", locked_at: null, last_error: "", updated_at: now })
    .eq("id", job.id);

  await writeAuditLog(db, {
    organizationId: source.organization_id,
    sourceId: source.id,
    versionId: version.id,
    versionNumber: version.version_number,
    eventType: params.isRollback ? "rolled_back" : "published",
    elevenlabsDocumentId: version.elevenlabs_document_id,
    detail: { agent_id: agentId, rag_status: params.ragStatus },
  });

  // Cleanup obsolete ElevenLabs docs beyond rollback retention window (non-fatal)
  const candidates = (allSourceVersions ?? [])
    .filter(
      (v) =>
        v.id !== version.id &&
        typeof v.elevenlabs_document_id === "string" &&
        v.elevenlabs_document_id.length > 0 &&
        v.elevenlabs_document_id !== version.elevenlabs_document_id,
    )
    .slice(MAX_KEPT_ROLLBACK_DOCS);

  for (const stale of candidates) {
    try {
      await deleteElevenLabsDocument(
        { apiKey, documentId: String(stale.elevenlabs_document_id) },
        fetchImpl,
      );
      await db
        .from("knowledge_source_versions")
        .update({ elevenlabs_document_id: "" })
        .eq("id", stale.id);
    } catch {
      // Non-fatal: stale remote doc cleanup can happen later
    }
  }
}

export async function processNextKnowledgeSyncJob(
  db: SupabaseClient,
  options: {
    sourceId?: string;
    organizationId?: string;
    apiKey?: string;
    fetchImpl?: FetchLike;
  } = {},
): Promise<{ claimed: boolean; jobId?: string; outcome?: string; error?: string }> {
  const { data: claimedJob, error: claimErr } = await db.rpc("claim_knowledge_sync_job", {
    p_source_id: options.sourceId ?? null,
    p_organization_id: options.organizationId ?? null,
  });

  if (claimErr) {
    throw new Error(claimErr.message);
  }
  if (!claimedJob) {
    return { claimed: false };
  }

  const job = claimedJob as SyncJobRow;
  const fetchImpl = options.fetchImpl ?? fetch;
  const apiKey = options.apiKey ?? elevenLabsApiKey();

  const { data: srcRow } = await db
    .from("knowledge_sources")
    .select("*")
    .eq("id", job.source_id)
    .maybeSingle();

  if (!srcRow) {
    await db
      .from("knowledge_sync_jobs")
      .update({ status: "superseded", locked_at: null, updated_at: new Date().toISOString() })
      .eq("id", job.id);
    return { claimed: true, jobId: job.id, outcome: "superseded" };
  }
  const source = srcRow as KnowledgeSource;

  // Stale-job fencing for publish & poll_index
  if (
    (job.action === "publish" || job.action === "poll_index") &&
    (source.deleted_at ||
      !source.is_active ||
      job.version_number < (source.current_version_number ?? 1))
  ) {
    await db
      .from("knowledge_sync_jobs")
      .update({ status: "superseded", locked_at: null, updated_at: new Date().toISOString() })
      .eq("id", job.id);
    return { claimed: true, jobId: job.id, outcome: "superseded" };
  }

  const { data: agentRow } = await db
    .from("agents")
    .select("id,elevenlabs_agent_id,status")
    .eq("organization_id", job.organization_id)
    .eq("status", "active")
    .limit(1)
    .maybeSingle();

  if (!agentRow?.elevenlabs_agent_id) {
    const res = await handleJobFailure(
      db,
      job,
      new ElevenLabsKbError("商戶尚未綁定啟用中的 ElevenLabs AI 專員", 400, false),
    );
    return { claimed: true, jobId: job.id, outcome: res.status, error: res.error };
  }

  // Acquire HTTP-safe per-agent DB lease to serialize Read-Merge-Write updates
  const { data: leaseToken } = await db.rpc("acquire_agent_kb_lease", {
    p_agent_id: agentRow.id,
    p_lease_seconds: 60,
  });

  if (!leaseToken) {
    const retryAt = new Date(Date.now() + 10_000).toISOString();
    await db
      .from("knowledge_sync_jobs")
      .update({
        status: "queued",
        attempts: Math.max(0, job.attempts - 1),
        locked_at: null,
        next_run_at: retryAt,
        updated_at: new Date().toISOString(),
      })
      .eq("id", job.id);
    return { claimed: true, jobId: job.id, outcome: "deferred_lease" };
  }

  try {
    const { data: orgRow } = await db
      .from("organizations")
      .select("slug")
      .eq("id", job.organization_id)
      .maybeSingle();
    const orgSlug = String(orgRow?.slug || "org");
    const elevenLabsAgentId = String(agentRow.elevenlabs_agent_id);

    if (job.action === "detach_delete") {
      const { data: allVers } = await db
        .from("knowledge_source_versions")
        .select("id,elevenlabs_document_id")
        .eq("source_id", source.id);

      const docIds = (allVers ?? [])
        .map((v) => String(v.elevenlabs_document_id || ""))
        .filter(Boolean);
      if (source.published_elevenlabs_doc_id && !docIds.includes(source.published_elevenlabs_doc_id)) {
        docIds.push(source.published_elevenlabs_doc_id);
      }

      if (docIds.length > 0) {
        const agentSnap = await getElevenLabsAgent({ apiKey, agentId: elevenLabsAgentId }, fetchImpl);
        const nextKb = mergeAgentKnowledgeBase({
          currentKb: agentSnap.knowledge_base,
          ownedDocIds: docIds,
          nextEntry: null,
        });
        await patchElevenLabsAgentKnowledgeBase(
          { apiKey, agentId: elevenLabsAgentId, knowledgeBase: nextKb },
          fetchImpl,
        );
        for (const docId of docIds) {
          await deleteElevenLabsDocument({ apiKey, documentId: docId }, fetchImpl);
        }
      }

      const now = new Date().toISOString();
      await db
        .from("knowledge_source_versions")
        .update({ is_published: false, elevenlabs_document_id: "" })
        .eq("source_id", source.id);
      await db
        .from("knowledge_sources")
        .update({
          published_version_id: null,
          published_elevenlabs_doc_id: "",
          status: "pending",
          rag_status: "not_required",
          rag_progress: 0,
          updated_at: now,
        })
        .eq("id", source.id);

      await db
        .from("knowledge_sync_jobs")
        .update({ status: "succeeded", locked_at: null, last_error: "", updated_at: now })
        .eq("id", job.id);

      await writeAuditLog(db, {
        organizationId: source.organization_id,
        sourceId: source.id,
        versionNumber: job.version_number,
        eventType: source.deleted_at ? "deleted" : "detached",
        detail: { removed_doc_ids: docIds },
      });
      return { claimed: true, jobId: job.id, outcome: "detached" };
    }

    // publish, rollback, or poll_index
    const { data: verRow } = await db
      .from("knowledge_source_versions")
      .select("*")
      .eq("id", job.version_id || "")
      .maybeSingle();

    if (!verRow) {
      throw new ElevenLabsKbError("找不到待同步文件版本", 404, false);
    }
    let version = verRow as KnowledgeSourceVersion;

    if (version.approval_status !== "auto_approved" && version.approval_status !== "approved") {
      await db
        .from("knowledge_sync_jobs")
        .update({ status: "superseded", locked_at: null, updated_at: new Date().toISOString() })
        .eq("id", job.id);
      return { claimed: true, jobId: job.id, outcome: "awaiting_approval" };
    }

    await db
      .from("knowledge_sources")
      .update({ status: "syncing", updated_at: new Date().toISOString() })
      .eq("id", source.id);

    if (!version.elevenlabs_document_id) {
      const createdDoc = await createElevenLabsTextDocument(
        {
          apiKey,
          name: `[${orgSlug}] ${version.title} (v${version.version_number})`,
          text: version.processed_content,
        },
        fetchImpl,
      );
      const { data: savedVer } = await db
        .from("knowledge_source_versions")
        .update({ elevenlabs_document_id: createdDoc.id })
        .eq("id", version.id)
        .select("*")
        .single();
      if (savedVer) version = savedVer as KnowledgeSourceVersion;
    }

    const agentSnap = await getElevenLabsAgent({ apiKey, agentId: elevenLabsAgentId }, fetchImpl);
    const shouldIndexRag =
      Boolean(agentSnap.rag?.enabled) &&
      Buffer.byteLength(version.processed_content, "utf8") >= 500;

    if (shouldIndexRag) {
      const model = agentSnap.rag?.embedding_model || "e5_mistral_7b_instruct";
      const ragInfo =
        job.action === "poll_index"
          ? (await getElevenLabsRagIndex(
              { apiKey, documentId: version.elevenlabs_document_id, model },
              fetchImpl,
            )) ??
            (await computeElevenLabsRagIndex(
              { apiKey, documentId: version.elevenlabs_document_id, model },
              fetchImpl,
            ))
          : await computeElevenLabsRagIndex(
              { apiKey, documentId: version.elevenlabs_document_id, model },
              fetchImpl,
            );

      if (isRagFailedStatus(ragInfo.status)) {
        throw new ElevenLabsKbError("ElevenLabs RAG 索引建立失敗", 502, true);
      }

      if (!isRagReadyStatus(ragInfo.status)) {
        const progress = ragProgressForStatus(ragInfo.status, ragInfo.progress_percentage);
        const now = new Date().toISOString();
        await db
          .from("knowledge_source_versions")
          .update({ rag_status: "indexing", rag_index_model: model, rag_used_bytes: ragInfo.used_bytes })
          .eq("id", version.id);
        await db
          .from("knowledge_sources")
          .update({
            status: "indexing",
            rag_status: "indexing",
            rag_progress: progress,
            updated_at: now,
          })
          .eq("id", source.id);
        await db
          .from("knowledge_sync_jobs")
          .update({
            action: "poll_index",
            status: "waiting_index",
            attempts: Math.max(0, job.attempts - 1),
            locked_at: null,
            next_run_at: new Date(Date.now() + 8_000).toISOString(),
            updated_at: now,
          })
          .eq("id", job.id);
        return { claimed: true, jobId: job.id, outcome: "waiting_index" };
      }

      await finalizePublishVersion(db, {
        apiKey,
        fetchImpl,
        agentId: elevenLabsAgentId,
        orgSlug,
        source,
        version,
        job,
        isRollback: job.action === "rollback",
        ragStatus: "succeeded",
        ragProgress: 100,
      });
      return { claimed: true, jobId: job.id, outcome: "synced" };
    }

    await finalizePublishVersion(db, {
      apiKey,
      fetchImpl,
      agentId: elevenLabsAgentId,
      orgSlug,
      source,
      version,
      job,
      isRollback: job.action === "rollback",
      ragStatus: "not_required",
      ragProgress: 0,
    });
    return { claimed: true, jobId: job.id, outcome: "synced" };
  } catch (err) {
    const res = await handleJobFailure(db, job, err);
    return { claimed: true, jobId: job.id, outcome: res.status, error: res.error };
  } finally {
    await db.rpc("release_agent_kb_lease", {
      p_agent_id: agentRow.id,
      p_token: leaseToken,
    });
  }
}

export async function runKnowledgeSyncLoop(
  options: {
    db?: SupabaseClient;
    sourceId?: string;
    organizationId?: string;
    maxJobs?: number;
    apiKey?: string;
    fetchImpl?: FetchLike;
  } = {},
): Promise<{ processed: number; outcomes: Array<{ jobId?: string; outcome?: string; error?: string }> }> {
  const db = options.db ?? kbServiceDatabase();
  const limit = Math.max(1, Math.min(20, options.maxJobs ?? 5));
  const outcomes: Array<{ jobId?: string; outcome?: string; error?: string }> = [];

  for (let i = 0; i < limit; i += 1) {
    const result = await processNextKnowledgeSyncJob(db, {
      sourceId: options.sourceId,
      organizationId: options.organizationId,
      apiKey: options.apiKey,
      fetchImpl: options.fetchImpl,
    });
    if (!result.claimed) break;
    outcomes.push({ jobId: result.jobId, outcome: result.outcome, error: result.error });
    if (result.outcome === "waiting_index" || result.outcome === "deferred_lease") {
      break;
    }
  }

  return { processed: outcomes.length, outcomes };
}
