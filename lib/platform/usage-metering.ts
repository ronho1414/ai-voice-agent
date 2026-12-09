import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import {
  DEPLOYMENT_FEE_SPEC,
  getPlanById,
  OVERAGE_RATES,
  PRICING_TIER_VERSION,
  type PlanId,
} from "@/lib/pricing/catalog";

export type OveragePolicy = "alert_only" | "capped_overage" | "hard_pause_pending_review";
export type SubscriptionStatus = "pending_activation" | "active" | "paused" | "ended";
export type DeploymentFeeStatus = "pending" | "invoiced" | "paid" | "waived" | "custom";

export interface OrganizationSubscriptionRow {
  organization_id: string;
  plan_id: PlanId | "custom";
  plan_label: string;
  pricing_tier_version: string;
  contracted_monthly_price_hkd: number;
  standard_monthly_price_hkd: number;
  launch_offer_applied: boolean;
  deployment_fee_hkd: number;
  deployment_fee_status: DeploymentFeeStatus;
  included_voice_minutes: number;
  included_text_replies: number;
  included_config_minutes: number;
  overage_voice_rate_hkd: number;
  overage_text_rate_hkd: number;
  overage_config_rate_hkd: number;
  overage_policy: OveragePolicy;
  approved_overage_cap_hkd: number | null;
  billing_cycle_day: number;
  initial_contract_months: number;
  contract_start_date: string | null;
  contract_end_date: string | null;
  promo_expires_at: string | null;
  status: SubscriptionStatus;
  notes: string;
  updated_at?: string;
}

export interface MeteringConversationSample {
  id: string;
  provider_conversation_id?: string | null;
  channel: string;
  duration_seconds: number;
  started_at?: string | null;
  created_at: string;
  status?: string;
}

export interface MeteringWhatsAppMessageSample {
  id: string;
  direction: string;
  sender_type: string;
  message_type: string;
  status: string;
  created_at: string;
  metadata?: Record<string, unknown> | null;
}

export interface MeteringEventSample {
  id: string;
  metric_type: "voice_seconds" | "text_reply";
  channel: string;
  idempotency_key: string;
  source_table?: string;
  source_record_id?: string;
  units: number;
}

export interface UsageAlertSummary {
  metricType: "voice" | "text";
  thresholdPercent: 80 | 100;
  usedUnits: number;
  includedUnits: number;
  level: "warning_80" | "limit_100";
  message: string;
}

export interface BillingUsageSummary {
  billingPeriod: string;
  assigned: boolean;
  subscription: OrganizationSubscriptionRow | null;
  voice: {
    includedMinutes: number;
    usedSeconds: number;
    usedMinutesExact: number;
    remainingMinutesExact: number;
    overageMinutesExact: number;
    utilizationPercent: number;
    conversationCount: number;
    estimatedOverageHkd: number;
    roundingPolicy: string;
  };
  text: {
    includedReplies: number;
    usedReplies: number;
    remainingReplies: number;
    overageReplies: number;
    utilizationPercent: number;
    whatsappAiReplies: number;
    webTextReplies: number;
    whatsappVoiceNoteEvents: number;
    excludedMessagesCount: number;
    estimatedOverageHkd: number;
  };
  estimatedTotalOverageHkd: number;
  alerts: UsageAlertSummary[];
  unmeasuredSources: string[];
  meteringNotes: string[];
}

export function getHongKongBillingPeriod(date = new Date()): string {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Hong_Kong",
    year: "numeric",
    month: "2-digit",
  });
  const parts = formatter.formatToParts(date);
  const year = parts.find((p) => p.type === "year")?.value ?? String(date.getUTCFullYear());
  const month = parts.find((p) => p.type === "month")?.value ?? String(date.getUTCMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}

export function toHongKongBillingPeriod(isoTimestamp: string): string | null {
  const parsed = new Date(isoTimestamp);
  if (Number.isNaN(parsed.getTime())) return null;
  return getHongKongBillingPeriod(parsed);
}

/**
 * Pure calculation for monthly voice & text allowances without per-call round-up.
 * Transcripts from voice calls are never counted against AI text replies.
 */
export function computeBillingUsageSummary(input: {
  billingPeriod: string;
  subscription: OrganizationSubscriptionRow | null;
  voiceConversations: MeteringConversationSample[];
  whatsappMessages: MeteringWhatsAppMessageSample[];
  meteringEvents?: MeteringEventSample[];
}): BillingUsageSummary {
  const { billingPeriod, subscription, voiceConversations, whatsappMessages, meteringEvents = [] } = input;

  const seenConversationIds = new Set<string>();
  let voiceSecondsFromConversations = 0;
  let countedConversations = 0;

  for (const conv of voiceConversations) {
    const ts = conv.started_at || conv.created_at;
    if (!ts || toHongKongBillingPeriod(ts) !== billingPeriod) continue;
    const dedupKey = conv.provider_conversation_id?.trim() || conv.id;
    if (seenConversationIds.has(dedupKey)) continue;
    seenConversationIds.add(dedupKey);

    // Only voice channels ('phone', 'web') consume voice minutes.
    if (conv.channel !== "phone" && conv.channel !== "web") continue;
    const secs = Math.max(0, Number(conv.duration_seconds || 0));
    voiceSecondsFromConversations += secs;
    countedConversations += 1;
  }

  let extraVoiceSecondsFromEvents = 0;
  let webTextReplies = 0;
  let whatsappVoiceNoteEvents = 0;
  let extraWhatsappTextRepliesFromEvents = 0;
  const seenTextEventIds = new Set<string>();

  for (const ev of meteringEvents) {
    if (ev.metric_type === "voice_seconds") {
      if (ev.source_record_id && seenConversationIds.has(ev.source_record_id)) continue;
      extraVoiceSecondsFromEvents += Math.max(0, Number(ev.units || 0));
      continue;
    }
    if (ev.metric_type === "text_reply") {
      const textDedup = ev.source_record_id ? `${ev.source_table}:${ev.source_record_id}` : ev.idempotency_key;
      if (seenTextEventIds.has(textDedup)) continue;
      seenTextEventIds.add(textDedup);
      if (ev.channel === "web_text") {
        webTextReplies += Math.max(0, Number(ev.units || 0));
      } else if (ev.channel === "whatsapp_voice_note") {
        whatsappVoiceNoteEvents += Math.max(0, Number(ev.units || 0));
      } else if (ev.channel === "whatsapp_text") {
        extraWhatsappTextRepliesFromEvents += Math.max(0, Number(ev.units || 0));
      }
    }
  }

  let whatsappAiReplies = 0;
  let excludedMessagesCount = 0;

  for (const msg of whatsappMessages) {
    if (toHongKongBillingPeriod(msg.created_at) !== billingPeriod) continue;
    const dedupKey = `whatsapp_messages:${msg.id}`;
    if (seenTextEventIds.has(dedupKey)) continue;

    const meta = msg.metadata && typeof msg.metadata === "object" ? msg.metadata : {};
    const isDispatched = msg.status === "sent" || msg.status === "delivered" || msg.status === "read";
    const isExcludedKind =
      msg.direction !== "outbound" ||
      msg.sender_type !== "ai" ||
      !isDispatched ||
      msg.message_type === "template" ||
      meta.is_stream_fragment === true ||
      meta.retry_of != null ||
      meta.voice_transcript_only === true;

    if (isExcludedKind) {
      excludedMessagesCount += 1;
      continue;
    }

    if (msg.message_type === "audio" || meta.is_voice_note_tts === true) {
      whatsappVoiceNoteEvents += 1;
      excludedMessagesCount += 1;
      continue;
    }

    seenTextEventIds.add(dedupKey);
    whatsappAiReplies += 1;
  }

  const totalVoiceSeconds = voiceSecondsFromConversations + extraVoiceSecondsFromEvents;
  const usedMinutesExact = Math.round((totalVoiceSeconds / 60) * 10) / 10;
  const totalWhatsappAiReplies = whatsappAiReplies + extraWhatsappTextRepliesFromEvents;
  const usedReplies = totalWhatsappAiReplies + webTextReplies;

  const includedVoiceMinutes = subscription?.included_voice_minutes ?? 0;
  const includedTextReplies = subscription?.included_text_replies ?? 0;

  const remainingMinutesExact = Math.max(0, Math.round((includedVoiceMinutes - totalVoiceSeconds / 60) * 10) / 10);
  const overageMinutesExact = Math.max(0, Math.round((totalVoiceSeconds / 60 - includedVoiceMinutes) * 10) / 10);
  const voiceUtil = includedVoiceMinutes > 0 ? Math.round(((totalVoiceSeconds / 60) / includedVoiceMinutes) * 1000) / 10 : 0;

  const remainingReplies = Math.max(0, includedTextReplies - usedReplies);
  const overageReplies = Math.max(0, usedReplies - includedTextReplies);
  const textUtil = includedTextReplies > 0 ? Math.round((usedReplies / includedTextReplies) * 1000) / 10 : 0;

  const voiceRate = Number(subscription?.overage_voice_rate_hkd ?? OVERAGE_RATES.voicePerMinuteHkd);
  const textRate = Number(subscription?.overage_text_rate_hkd ?? OVERAGE_RATES.textPerReplyHkd);
  const estimatedVoiceOverageHkd = Math.round(overageMinutesExact * voiceRate * 100) / 100;
  const estimatedTextOverageHkd = Math.round(overageReplies * textRate * 100) / 100;
  const estimatedTotalOverageHkd = Math.round((estimatedVoiceOverageHkd + estimatedTextOverageHkd) * 100) / 100;

  const alerts: UsageAlertSummary[] = [];
  if (subscription && includedVoiceMinutes > 0) {
    if (voiceUtil >= 100) {
      alerts.push({
        metricType: "voice",
        thresholdPercent: 100,
        usedUnits: usedMinutesExact,
        includedUnits: includedVoiceMinutes,
        level: "limit_100",
        message: `本月 AI 語音分鐘已達 ${voiceUtil}%（${usedMinutesExact} / ${includedVoiceMinutes} 分鐘），超過額度將按 ${subscription.overage_policy === "capped_overage" ? "預先批核上限" : "現行政策提醒處理"}。`,
      });
    } else if (voiceUtil >= 80) {
      alerts.push({
        metricType: "voice",
        thresholdPercent: 80,
        usedUnits: usedMinutesExact,
        includedUnits: includedVoiceMinutes,
        level: "warning_80",
        message: `本月 AI 語音用量已達 ${voiceUtil}%（${usedMinutesExact} / ${includedVoiceMinutes} 分鐘）。`,
      });
    }
  }

  if (subscription && includedTextReplies > 0) {
    if (textUtil >= 100) {
      alerts.push({
        metricType: "text",
        thresholdPercent: 100,
        usedUnits: usedReplies,
        includedUnits: includedTextReplies,
        level: "limit_100",
        message: `本月 AI 文字回覆已達 ${textUtil}%（${usedReplies} / ${includedTextReplies} 則），系統已觸發 100% 用量提醒。`,
      });
    } else if (textUtil >= 80) {
      alerts.push({
        metricType: "text",
        thresholdPercent: 80,
        usedUnits: usedReplies,
        includedUnits: includedTextReplies,
        level: "warning_80",
        message: `本月 AI 文字回覆已達 ${textUtil}%（${usedReplies} / ${includedTextReplies} 則）。`,
      });
    }
  }

  const unmeasuredSources: string[] = [];
  if (webTextReplies === 0) {
    unmeasuredSources.push(
      "ElevenLabs 官網文字對話暫未直接寫入獨立 text_reply 帳務事件，現時網站文字回覆數字需待文字對話 webhook／API 事件接入後方可完全自動累計。",
    );
  }
  unmeasuredSources.push(
    "人工設定與優化時數（每月 30 / 60 / 120 分鐘）目前由團隊以人工工時紀錄管理，未於儀表板自動即時扣減。",
  );

  const meteringNotes = [
    "語音用量按實際接通秒數累計後換算分鐘，不會將每通短通話單獨無條件向上進位為整分鐘。",
    "語音通話轉寫文字（transcript）、客戶來訊、真人客服回覆、系統通知、失敗傳送、付費 WhatsApp 範本訊息及重覆 webhook 均不重複扣除文字回覆額度。",
  ];

  return {
    billingPeriod,
    assigned: Boolean(subscription),
    subscription,
    voice: {
      includedMinutes: includedVoiceMinutes,
      usedSeconds: totalVoiceSeconds,
      usedMinutesExact,
      remainingMinutesExact,
      overageMinutesExact,
      utilizationPercent: voiceUtil,
      conversationCount: countedConversations,
      estimatedOverageHkd: estimatedVoiceOverageHkd,
      roundingPolicy: "exact_seconds_summed_no_per_call_roundup",
    },
    text: {
      includedReplies: includedTextReplies,
      usedReplies,
      remainingReplies,
      overageReplies,
      utilizationPercent: textUtil,
      whatsappAiReplies: totalWhatsappAiReplies,
      webTextReplies,
      whatsappVoiceNoteEvents,
      excludedMessagesCount,
      estimatedOverageHkd: estimatedTextOverageHkd,
    },
    estimatedTotalOverageHkd,
    alerts,
    unmeasuredSources,
    meteringNotes,
  };
}

function supabaseService(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !key) return null;
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export async function getOrganizationBillingSummary(
  organizationId: string,
  billingPeriod = getHongKongBillingPeriod(),
): Promise<BillingUsageSummary> {
  const sb = supabaseService();
  if (!sb) {
    return computeBillingUsageSummary({
      billingPeriod,
      subscription: null,
      voiceConversations: [],
      whatsappMessages: [],
      meteringEvents: [],
    });
  }

  const [subRes, convRes, waRes, evRes] = await Promise.all([
    sb.from("organization_subscriptions").select("*").eq("organization_id", organizationId).maybeSingle(),
    sb
      .from("conversations")
      .select("id, provider_conversation_id, channel, duration_seconds, started_at, created_at, status")
      .eq("organization_id", organizationId)
      .order("created_at", { ascending: false })
      .limit(1000),
    sb
      .from("whatsapp_messages")
      .select("id, direction, sender_type, message_type, status, created_at, metadata")
      .eq("organization_id", organizationId)
      .order("created_at", { ascending: false })
      .limit(2000),
    sb
      .from("usage_metering_events")
      .select("id, metric_type, channel, idempotency_key, source_table, source_record_id, units")
      .eq("organization_id", organizationId)
      .eq("billing_period", billingPeriod),
  ]);

  if (subRes.error && !subRes.error.message.includes("does not exist")) {
    throw new Error(subRes.error.message);
  }
  const safeRows = <T,>(res: { data: unknown; error: { message: string } | null }): T[] => {
    if (res.error) {
      if (res.error.message.includes("does not exist")) return [];
      throw new Error(res.error.message);
    }
    return (res.data as T[] | null) ?? [];
  };
  const subscription = (subRes.data as OrganizationSubscriptionRow | null) ?? null;

  const summary = computeBillingUsageSummary({
    billingPeriod,
    subscription,
    voiceConversations: safeRows<MeteringConversationSample>(convRes),
    whatsappMessages: safeRows<MeteringWhatsAppMessageSample>(waRes),
    meteringEvents: safeRows<MeteringEventSample>(evRes),
  });

  // Persist newly crossed 80%/100% alerts idempotently if alert table exists.
  if (summary.alerts.length > 0 && subscription) {
    const alertRows = summary.alerts.map((a) => ({
      organization_id: organizationId,
      billing_period: billingPeriod,
      metric_type: a.metricType,
      threshold_percent: a.thresholdPercent,
      used_units: a.usedUnits,
      included_units: a.includedUnits,
    }));
    const { error: alertErr } = await sb
      .from("usage_alert_events")
      .upsert(alertRows, {
        onConflict: "organization_id,billing_period,metric_type,threshold_percent",
        ignoreDuplicates: true,
      });
    if (alertErr && !alertErr.message.includes("does not exist")) {
      throw new Error(alertErr.message);
    }
  }

  return summary;
}

export async function listAllOrganizationSubscriptions(): Promise<OrganizationSubscriptionRow[]> {
  const sb = supabaseService();
  if (!sb) return [];
  const { data, error } = await sb
    .from("organization_subscriptions")
    .select("*")
    .order("updated_at", { ascending: false });
  if (error) {
    if (error.message.includes("does not exist")) return [];
    throw new Error(error.message);
  }
  return (data as OrganizationSubscriptionRow[] | null) ?? [];
}

export function buildDefaultSubscriptionFromPlan(input: {
  organizationId: string;
  planId: PlanId | "custom";
  useLaunchOffer: boolean;
  contractedMonthlyPriceHkd?: number;
  standardMonthlyPriceHkd?: number;
  deploymentFeeHkd?: number;
  initialContractMonths?: number;
}): OrganizationSubscriptionRow {
  const plan = input.planId === "custom" ? undefined : getPlanById(input.planId);
  const standardMonthly = input.standardMonthlyPriceHkd ?? plan?.standardMonthlyHkd ?? 0;
  const defaultContracted = plan
    ? input.useLaunchOffer
      ? plan.launchOfferMonthlyHkd
      : plan.standardMonthlyHkd
    : 0;

  return {
    organization_id: input.organizationId,
    plan_id: input.planId,
    plan_label: plan?.name["zh-HK"] ?? "獨立商業報價方案",
    pricing_tier_version: PRICING_TIER_VERSION,
    contracted_monthly_price_hkd: input.contractedMonthlyPriceHkd ?? defaultContracted,
    standard_monthly_price_hkd: standardMonthly,
    launch_offer_applied: input.useLaunchOffer,
    deployment_fee_hkd: input.deploymentFeeHkd ?? DEPLOYMENT_FEE_SPEC.startingFeeHkd,
    deployment_fee_status: "pending",
    included_voice_minutes: plan?.voiceMinutes ?? 0,
    included_text_replies: plan?.textReplies ?? 0,
    included_config_minutes: plan?.includedConfigMinutes ?? 0,
    overage_voice_rate_hkd: OVERAGE_RATES.voicePerMinuteHkd,
    overage_text_rate_hkd: OVERAGE_RATES.textPerReplyHkd,
    overage_config_rate_hkd: OVERAGE_RATES.configPerHourHkd,
    overage_policy: "alert_only",
    approved_overage_cap_hkd: null,
    billing_cycle_day: 1,
    initial_contract_months: input.initialContractMonths ?? 3,
    contract_start_date: null,
    contract_end_date: null,
    promo_expires_at: null,
    status: "pending_activation",
    notes: "",
  };
}
