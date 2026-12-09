import { withPlatformRequest } from "@/lib/platform/supabase-auth";
import { requireCustomerAuth } from "@/lib/platform/auth";
import { getHongKongBillingPeriod, getOrganizationBillingSummary } from "@/lib/platform/usage-metering";
import { getLaunchPromotionConfig, OVERAGE_RATES, PRICING_PLANS } from "@/lib/pricing/catalog";

async function handleGET(request: Request) {
  const auth = await requireCustomerAuth(request);
  if (auth instanceof Response) return auth;

  const orgId = auth.organizationId;
  if (!orgId) {
    return Response.json({ error: "No organization associated with this account" }, { status: 400 });
  }

  try {
    const url = new URL(request.url);
    const requestedPeriod = url.searchParams.get("period");
    const billingPeriod =
      requestedPeriod && /^[0-9]{4}-[0-9]{2}$/.test(requestedPeriod)
        ? requestedPeriod
        : getHongKongBillingPeriod();

    const summary = await getOrganizationBillingSummary(orgId, billingPeriod);
    return Response.json(
      {
        ...summary,
        catalogReference: {
          promotionActive: getLaunchPromotionConfig().active,
          defaultOverageRates: OVERAGE_RATES,
          plans: PRICING_PLANS.map((p) => ({
            id: p.id,
            name: p.name,
            standardMonthlyHkd: p.standardMonthlyHkd,
            launchOfferMonthlyHkd: p.launchOfferMonthlyHkd,
            voiceMinutes: p.voiceMinutes,
            textReplies: p.textReplies,
            includedConfigMinutes: p.includedConfigMinutes,
          })),
        },
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    return Response.json(
      { error: err instanceof Error ? err.message : "Failed to load customer billing plan" },
      { status: 500 },
    );
  }
}

export const GET = withPlatformRequest(handleGET);
