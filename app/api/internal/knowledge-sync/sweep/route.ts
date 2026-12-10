import { createHash, timingSafeEqual } from "node:crypto";
import { kbServiceDatabase, runKnowledgeSyncLoop } from "@/lib/platform/knowledge-sync";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function sha256Buffer(value: string): Buffer {
  return createHash("sha256").update(value, "utf8").digest();
}

function authorizeSweep(request: Request): Response | null {
  const expected = process.env.CRON_SECRET?.trim() || "";
  if (!expected) {
    return Response.json({ error: "Sweep secret not configured" }, { status: 503 });
  }
  const auth = request.headers.get("authorization")?.trim() || "";
  const provided = auth.toLowerCase().startsWith("bearer ") ? auth.slice(7).trim() : "";
  if (!provided || !timingSafeEqual(sha256Buffer(provided), sha256Buffer(expected))) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  return null;
}

async function handleSweep(request: Request): Promise<Response> {
  const denied = authorizeSweep(request);
  if (denied) return denied;

  try {
    const db = kbServiceDatabase();
    const result = await runKnowledgeSyncLoop({ db, maxJobs: 10 });
    return Response.json({ ok: true, ...result }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    return Response.json(
      { ok: false, error: err instanceof Error ? err.message : "Sweep failed" },
      { status: 500 },
    );
  }
}

export async function GET(request: Request): Promise<Response> {
  return handleSweep(request);
}

export async function POST(request: Request): Promise<Response> {
  return handleSweep(request);
}
