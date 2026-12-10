import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { withPlatformRequest } from "@/lib/platform/supabase-auth";
import { requireSuperAdmin } from "@/lib/platform/auth";
import { listOrganizations } from "@/lib/platform/store";
import {
  getHongKongBillingPeriod,
  getOrganizationBillingSummary,
  type DeploymentFeeStatus,
  type OrganizationSubscriptionRow,
  type OveragePolicy,
  type SubscriptionStatus,
} from "@/lib/platform/usage-metering";
import { DEPLOYMENT_FEE_SPEC, getLaunchPromotionConfig, OVERAGE_RATES, PRICING_PLANS, PRICING_TIER_VERSION } from "@/lib/pricing/catalog";

const VALID_PLAN_IDS = new Set(["starter", "growth", "business", "custom"]);
const VALID_DEPLOY_STATUS = new Set<DeploymentFeeStatus>(["pending", "invoiced", "paid", "waived", "custom"]);
const VALID_OVERAGE_POLICY = new Set<OveragePolicy>(["alert_only", "capped_overage", "hard_pause_pending_review"]);
const VALID_STATUS = new Set<SubscriptionStatus>(["pending_activation", "active", "paused", "ended"]);

function supabaseService(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !key) return null;
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

function toNonNegInt(value: unknown, fallback: number): number {
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) return fallback;
  return Math.round(num);
}

function toNonNegMoney(value: unknown, fallback: number): number {
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) return fallback;
  return Math.round(num * 100) / 100;
}

function toNullableDate(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  return /^\d{4}-\d{2}-\d{2}$/.test(trimmed) ? trimmed : null;
}

async function handleGET(request: Request) {
  const auth = await requireSuperAdmin(request);
  if (auth instanceof Response) return auth;

  try {
    const billingPeriod = getHongKongBillingPeriod();
    const orgs = await listOrganizations();
    const summaries = await Promise.all(
      orgs.map(async (org) => {
        const summary = await getOrganizationBillingSummary(org.id, billingPeriod);
        return {
          organization: { id: org.id, name: org.name, slug: org.slug, status: org.status },
          ...summary,
        };
      }),
    );

    const sb = supabaseService();
    let consultationLeads: unknown[] = [];
    if (sb) {
      const { data, error } = await sb
        .from("consultation_leads")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(50);
      if (!error && data) consultationLeads = data;
    }

    return Response.json(
      {
        billingPeriod,
        promotionConfig: getLaunchPromotionConfig(),
        catalogPlans: PRICING_PLANS,
        overageDefaults: OVERAGE_RATES,
        items: summaries,
        consultationLeads,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    return Response.json(
      { error: err instanceof Error ? err.message : "Failed to load admin subscriptions" },
      { status: 500 },
    );
  }
}

async function handlePUT(request: Request) {
  const auth = await requireSuperAdmin(request);
  if (auth instanceof Response) return auth;

  const sb = supabaseService();
  if (!sb) {
    return Response.json({ error: "Supabase service role is not configured" }, { status: 503 });
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return Response.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const organizationId = typeof body.organizationId === "string" ? body.organizationId.trim() : "";
  const planId = typeof body.planId === "string" ? body.planId.trim().toLowerCase() : "";
  if (!organizationId) {
    return Response.json({ error: "organizationId is required" }, { status: 400 });
  }
  if (!VALID_PLAN_IDS.has(planId)) {
    return Response.json({ error: "Invalid planId" }, { status: 400 });
  }

  const deploymentFeeStatus =
    typeof body.deploymentFeeStatus === "string" && VALID_DEPLOY_STATUS.has(body.deploymentFeeStatus as DeploymentFeeStatus)
      ? (body.deploymentFeeStatus as DeploymentFeeStatus)
      : "pending";
  const overagePolicy =
    typeof body.overagePolicy === "string" && VALID_OVERAGE_POLICY.has(body.overagePolicy as OveragePolicy)
      ? (body.overagePolicy as OveragePolicy)
      : "alert_only";
  const status =
    typeof body.status === "string" && VALID_STATUS.has(body.status as SubscriptionStatus)
      ? (body.status as SubscriptionStatus)
      : "active";

  const contractStartDate = toNullableDate(body.contractStartDate);
  const contractEndDate = toNullableDate(body.contractEndDate);
  if (contractStartDate && contractEndDate && contractEndDate < contractStartDate) {
    return Response.json({ error: "合約結束日期不可早於開始日期" }, { status: 400 });
  }

  const capRaw = body.approvedOverageCapHkd;
  const approvedOverageCapHkd =
    capRaw == null || capRaw === "" ? null : toNonNegInt(capRaw, 0);

  const row: OrganizationSubscriptionRow & { updated_by: string; updated_at: string } = {
    organization_id: organizationId,
    plan_id: planId as OrganizationSubscriptionRow["plan_id"],
    plan_label: typeof body.planLabel === "string" ? body.planLabel.trim().slice(0, 120) : "",
    pricing_tier_version: PRICING_TIER_VERSION,
    contracted_monthly_price_hkd: toNonNegInt(body.contractedMonthlyPriceHkd, 0),
    standard_monthly_price_hkd: toNonNegInt(body.standardMonthlyPriceHkd, 0),
    launch_offer_applied: Boolean(body.launchOfferApplied),
    deployment_fee_hkd: toNonNegInt(body.deploymentFeeHkd, DEPLOYMENT_FEE_SPEC.startingFeeHkd),
    deployment_fee_status: deploymentFeeStatus,
    included_voice_minutes: toNonNegInt(body.includedVoiceMinutes, 0),
    included_text_replies: toNonNegInt(body.includedTextReplies, 0),
    included_config_minutes: toNonNegInt(body.includedConfigMinutes, 0),
    overage_voice_rate_hkd: toNonNegMoney(body.overageVoiceRateHkd, OVERAGE_RATES.voicePerMinuteHkd),
    overage_text_rate_hkd: toNonNegMoney(body.overageTextRateHkd, OVERAGE_RATES.textPerReplyHkd),
    overage_config_rate_hkd: toNonNegMoney(body.overageConfigRateHkd, OVERAGE_RATES.configPerHourHkd),
    overage_policy: overagePolicy,
    approved_overage_cap_hkd: approvedOverageCapHkd,
    billing_cycle_day: Math.min(28, Math.max(1, toNonNegInt(body.billingCycleDay, 1))),
    initial_contract_months: Math.max(1, Math.min(36, toNonNegInt(body.initialContractMonths, 3))),
    contract_start_date: contractStartDate,
    contract_end_date: contractEndDate,
    promo_expires_at: toNullableDate(body.promoExpiresAt),
    status,
    notes: typeof body.notes === "string" ? body.notes.trim().slice(0, 1000) : "",
    updated_by: auth.userId,
    updated_at: new Date().toISOString(),
  };

  const { data, error } = await sb
    .from("organization_subscriptions")
    .upsert(row, { onConflict: "organization_id" })
    .select("*")
    .single();

  if (error) {
    return Response.json({ error: error.message }, { status: 400 });
  }

  return Response.json({ ok: true, subscription: data }, { headers: { "Cache-Control": "no-store" } });
}

export const GET = withPlatformRequest(handleGET);
export const PUT = withPlatformRequest(handlePUT);
export const POST = withPlatformRequest(handlePUT);
