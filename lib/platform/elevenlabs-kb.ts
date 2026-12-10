export type ElevenLabsKbEntry = {
  type: "file" | "text" | "url" | "folder";
  name: string;
  id: string;
  usage_mode?: "auto" | "prompt";
};

export type ElevenLabsRagConfig = {
  enabled?: boolean;
  embedding_model?: string;
};

export type ElevenLabsAgentSnapshot = {
  agent_id: string;
  name?: string;
  knowledge_base: ElevenLabsKbEntry[];
  rag: ElevenLabsRagConfig;
};

export type ElevenLabsRagIndexInfo = {
  id: string;
  model: string;
  status: string;
  progress_percentage: number;
  used_bytes: number;
};

export type FetchLike = typeof fetch;

export class ElevenLabsKbError extends Error {
  readonly status: number;
  readonly retryable: boolean;

  constructor(message: string, status: number, retryable?: boolean) {
    super(message);
    this.status = status;
    this.retryable = retryable ?? (status === 429 || status >= 500 || status === 0);
  }
}

const ELEVENLABS_BASE = "https://api.elevenlabs.io";

async function elRequest<T>(
  apiKey: string,
  path: string,
  init: RequestInit = {},
  fetchImpl: FetchLike = fetch,
): Promise<T> {
  if (!apiKey) {
    throw new ElevenLabsKbError("ElevenLabs API 金鑰未設定", 503, false);
  }
  let response: Response;
  try {
    response = await fetchImpl(`${ELEVENLABS_BASE}${path}`, {
      ...init,
      headers: {
        "xi-api-key": apiKey,
        ...(init.body ? { "Content-Type": "application/json" } : {}),
        ...(init.headers || {}),
      },
    });
  } catch (err) {
    throw new ElevenLabsKbError(
      `無法連線至 ElevenLabs API：${err instanceof Error ? err.message : "網路錯誤"}`,
      0,
      true,
    );
  }

  const text = await response.text();
  let parsed: unknown = null;
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = text;
    }
  }

  if (!response.ok) {
    const detail =
      parsed && typeof parsed === "object" && "detail" in parsed
        ? JSON.stringify((parsed as Record<string, unknown>).detail)
        : typeof parsed === "string"
          ? parsed.slice(0, 240)
          : `HTTP ${response.status}`;
    throw new ElevenLabsKbError(`ElevenLabs API 錯誤 (${response.status}): ${detail}`, response.status);
  }

  return parsed as T;
}

export async function createElevenLabsTextDocument(
  params: { apiKey: string; name: string; text: string },
  fetchImpl: FetchLike = fetch,
): Promise<{ id: string; name: string }> {
  const res = await elRequest<{ id: string; name?: string }>(
    params.apiKey,
    "/v1/convai/knowledge-base/text",
    {
      method: "POST",
      body: JSON.stringify({
        name: params.name,
        text: params.text,
      }),
    },
    fetchImpl,
  );
  if (!res?.id) {
    throw new ElevenLabsKbError("ElevenLabs 未回傳文件 ID", 502, true);
  }
  return { id: res.id, name: res.name || params.name };
}

export async function computeElevenLabsRagIndex(
  params: { apiKey: string; documentId: string; model?: string },
  fetchImpl: FetchLike = fetch,
): Promise<ElevenLabsRagIndexInfo> {
  const model = params.model || "e5_mistral_7b_instruct";
  const res = await elRequest<{
    id?: string;
    model?: string;
    status?: string;
    progress_percentage?: number;
    document_model_index_usage?: { used_bytes?: number };
  }>(
    params.apiKey,
    `/v1/convai/knowledge-base/${encodeURIComponent(params.documentId)}/rag-index`,
    {
      method: "POST",
      body: JSON.stringify({ model }),
    },
    fetchImpl,
  );

  return {
    id: res?.id || "",
    model: res?.model || model,
    status: String(res?.status || "new").toLowerCase(),
    progress_percentage: Number(res?.progress_percentage ?? 0),
    used_bytes: Number(res?.document_model_index_usage?.used_bytes ?? 0),
  };
}

export async function getElevenLabsRagIndex(
  params: { apiKey: string; documentId: string; model?: string },
  fetchImpl: FetchLike = fetch,
): Promise<ElevenLabsRagIndexInfo | null> {
  const res = await elRequest<{
    indexes?: Array<{
      id?: string;
      model?: string;
      status?: string;
      progress_percentage?: number;
      document_model_index_usage?: { used_bytes?: number };
    }>;
  }>(
    params.apiKey,
    `/v1/convai/knowledge-base/${encodeURIComponent(params.documentId)}/rag-index`,
    { method: "GET" },
    fetchImpl,
  );

  const indexes = Array.isArray(res?.indexes) ? res.indexes : [];
  if (indexes.length === 0) return null;
  const preferred = params.model
    ? indexes.find((idx) => idx.model === params.model) ?? indexes[0]
    : indexes[0];
  return {
    id: preferred.id || "",
    model: preferred.model || params.model || "e5_mistral_7b_instruct",
    status: String(preferred.status || "new").toLowerCase(),
    progress_percentage: Number(preferred.progress_percentage ?? 0),
    used_bytes: Number(preferred.document_model_index_usage?.used_bytes ?? 0),
  };
}

export async function getElevenLabsRagQuota(
  params: { apiKey: string },
  fetchImpl: FetchLike = fetch,
): Promise<{ total_used_bytes: number; total_max_bytes: number }> {
  const res = await elRequest<{ total_used_bytes?: number; total_max_bytes?: number }>(
    params.apiKey,
    "/v1/convai/knowledge-base/rag-index",
    { method: "GET" },
    fetchImpl,
  );
  return {
    total_used_bytes: Number(res?.total_used_bytes ?? 0),
    total_max_bytes: Number(res?.total_max_bytes ?? 0),
  };
}

export async function getElevenLabsAgent(
  params: { apiKey: string; agentId: string },
  fetchImpl: FetchLike = fetch,
): Promise<ElevenLabsAgentSnapshot> {
  const res = await elRequest<{
    agent_id?: string;
    name?: string;
    conversation_config?: {
      agent?: {
        prompt?: {
          knowledge_base?: ElevenLabsKbEntry[];
          rag?: ElevenLabsRagConfig;
        };
      };
    };
  }>(
    params.apiKey,
    `/v1/convai/agents/${encodeURIComponent(params.agentId)}`,
    { method: "GET" },
    fetchImpl,
  );

  const prompt = res?.conversation_config?.agent?.prompt;
  return {
    agent_id: res?.agent_id || params.agentId,
    name: res?.name,
    knowledge_base: Array.isArray(prompt?.knowledge_base) ? prompt.knowledge_base : [],
    rag: prompt?.rag ?? { enabled: false },
  };
}

/**
 * Pure Read-Merge-Write helper: preserves all manually uploaded or unrelated
 * knowledge base entries while replacing only the IDs owned by this source.
 */
export function mergeAgentKnowledgeBase(input: {
  currentKb: ElevenLabsKbEntry[];
  ownedDocIds: Iterable<string>;
  nextEntry: ElevenLabsKbEntry | null;
}): ElevenLabsKbEntry[] {
  const owned = new Set(Array.from(input.ownedDocIds).filter(Boolean));
  const preserved: ElevenLabsKbEntry[] = [];
  const seen = new Set<string>();

  for (const item of input.currentKb) {
    if (!item?.id || owned.has(item.id) || seen.has(item.id)) continue;
    seen.add(item.id);
    preserved.push(item);
  }

  if (input.nextEntry && input.nextEntry.id && !seen.has(input.nextEntry.id)) {
    preserved.push(input.nextEntry);
  }
  return preserved;
}

export async function patchElevenLabsAgentKnowledgeBase(
  params: { apiKey: string; agentId: string; knowledgeBase: ElevenLabsKbEntry[] },
  fetchImpl: FetchLike = fetch,
): Promise<void> {
  await elRequest<unknown>(
    params.apiKey,
    `/v1/convai/agents/${encodeURIComponent(params.agentId)}`,
    {
      method: "PATCH",
      body: JSON.stringify({
        conversation_config: {
          agent: {
            prompt: {
              knowledge_base: params.knowledgeBase,
            },
          },
        },
      }),
    },
    fetchImpl,
  );
}

export async function deleteElevenLabsDocument(
  params: { apiKey: string; documentId: string },
  fetchImpl: FetchLike = fetch,
): Promise<void> {
  if (!params.documentId) return;
  try {
    await elRequest<unknown>(
      params.apiKey,
      `/v1/convai/knowledge-base/${encodeURIComponent(params.documentId)}`,
      { method: "DELETE" },
      fetchImpl,
    );
  } catch (err) {
    // Already deleted remotely -> treat as idempotent success
    if (err instanceof ElevenLabsKbError && err.status === 404) return;
    throw err;
  }
}
