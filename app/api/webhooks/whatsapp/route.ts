import { after } from "next/server";
import { handleWhatsAppWebhookGet, handleWhatsAppWebhookPost } from "@/lib/platform/whatsapp";
import { processPendingWhatsAppJobs } from "@/lib/platform/whatsapp-inbox";
import { isWhatsAppTextInboxEnabled, whatsAppTextInboxDisabledResponse } from "@/lib/platform/whatsapp-flag";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<Response> {
  if (!isWhatsAppTextInboxEnabled()) return whatsAppTextInboxDisabledResponse();
  return handleWhatsAppWebhookGet(request);
}

export async function POST(request: Request): Promise<Response> {
  if (!isWhatsAppTextInboxEnabled()) return whatsAppTextInboxDisabledResponse();
  return handleWhatsAppWebhookPost(request, {
    onJobsEnqueued: (count) => {
      if (count > 0) {
        after(async () => {
          try {
            const { failed } = await processPendingWhatsAppJobs();
            if (failed > 0) console.error("whatsapp_ai_jobs_failed", { failed });
          } catch {
            console.error("whatsapp_ai_worker_unavailable");
          }
        });
      }
    },
  });
}
