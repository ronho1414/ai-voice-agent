import { serviceDatabase } from "@/lib/platform/managed-agent-service";
import { isWhatsAppTextInboxEnabled } from "@/lib/platform/whatsapp-flag";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  let healthy = false;
  try {
    const db = serviceDatabase();
    const database = await db.from("organizations").select("id").limit(1);
    if (database.error) throw new Error("database_unavailable");

    if (isWhatsAppTextInboxEnabled()) {
      const cutoff = new Date(Date.now() - 10 * 60_000).toISOString();
      const recent = new Date(Date.now() - 60 * 60_000).toISOString();
      const [stalled, failed] = await Promise.all([
        db.from("whatsapp_ai_jobs").select("id").in("status", ["pending", "processing"]).lt("updated_at", cutoff).limit(1),
        db.from("whatsapp_ai_jobs").select("id").eq("status", "failed").gte("updated_at", recent).limit(1),
      ]);
      if (stalled.error || failed.error) throw new Error("whatsapp_queue_unavailable");
      if (stalled.data.length || failed.data.length) throw new Error("whatsapp_queue_unhealthy");
    }
    healthy = true;
  } catch (error) {
    const reason = error instanceof Error && ["database_unavailable", "whatsapp_queue_unavailable", "whatsapp_queue_unhealthy"].includes(error.message)
      ? error.message
      : "health_probe_failed";
    console.error("orai_health_failed", { reason });
  }

  return Response.json({ ok: healthy }, {
    status: healthy ? 200 : 503,
    headers: { "Cache-Control": "no-store" },
  });
}
