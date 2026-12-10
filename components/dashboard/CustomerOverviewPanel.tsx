"use client";

import { useMemo, useState } from "react";
import type { Appointment, Conversation, CustomerOverview } from "@/lib/platform/types";
import type { BillingUsageSummary } from "@/lib/platform/usage-metering";
import { getPlanById } from "@/lib/pricing/catalog";

type RangeDays = 7 | 14;
type SeriesKey = "all" | "phone" | "whatsapp" | "web" | "appointments";
type ActivityFilter = "all" | "phone" | "whatsapp" | "web" | "appointments";

const HK = "Asia/Hong_Kong";

function hkKey(value: string | Date): string {
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: HK,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

function recentKeys(count: number): string[] {
  const keys: string[] = [];
  const seen = new Set<string>();
  let cursor = Date.now();
  while (keys.length < count) {
    const key = hkKey(new Date(cursor));
    if (key && !seen.has(key)) {
      seen.add(key);
      keys.push(key);
    }
    cursor -= 20 * 60 * 60 * 1000;
  }
  return keys.reverse();
}

function dayLabel(key: string, today: string): string {
  const [, month, day] = key.split("-");
  const text = `${Number(day)}/${Number(month)}`;
  return key === today ? text : text;
}

function weekdayLabel(key: string): string {
  const date = new Date(`${key}T12:00:00+08:00`);
  return new Intl.DateTimeFormat("zh-HK", {
    timeZone: HK,
    month: "numeric",
    day: "numeric",
    weekday: "short",
  }).format(date);
}

function clockLabel(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("zh-HK", {
    timeZone: HK,
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
}

function channelLabel(channel: Conversation["channel"]): string {
  if (channel === "phone") return "電話通話";
  if (channel === "whatsapp") return "WhatsApp";
  return "網頁對話";
}

function defaultChannelTitle(channel: Conversation["channel"]): string {
  if (channel === "phone") return "電話通話查詢";
  if (channel === "whatsapp") return "WhatsApp 對話查詢";
  return "網頁對話查詢";
}

type ChannelKind = "phone" | "whatsapp" | "web" | "appointments";

const CHANNEL_META: Record<
  ChannelKind,
  { label: string; dot: string; activeDot?: string; barClass: string; pillClass: string }
> = {
  phone: {
    label: "電話",
    dot: "#20293B",
    activeDot: "#94A3B8",
    barClass: "bg-[#20293B]",
    pillClass: "bg-[#F0F3F8] text-[#20293B]",
  },
  whatsapp: {
    label: "WhatsApp",
    dot: "#25B879",
    barClass: "bg-[#25B879]",
    pillClass: "bg-[#E8F8F0] text-[#178A55]",
  },
  web: {
    label: "網頁",
    dot: "#0284C7",
    barClass: "bg-[#0284C7]",
    pillClass: "bg-[#E0F2FE] text-[#0369A1]",
  },
  appointments: {
    label: "預約",
    dot: "#6366F1",
    barClass: "bg-[#6366F1]",
    pillClass: "bg-[#EEF2FF] text-[#4338CA]",
  },
};

function appointmentStatus(status: Appointment["status"]): { label: string; done: boolean } {
  if (status === "confirmed" || status === "completed") return { label: "已完成", done: true };
  if (status === "rejected" || status === "cancelled") return { label: "已關閉", done: true };
  return { label: "待確認", done: false };
}

function callStatus(status: Conversation["status"]): { label: string; done: boolean } {
  if (status === "completed") return { label: "已完成", done: true };
  if (status === "missed") return { label: "未接", done: false };
  return { label: "進行中", done: false };
}

export function CustomerOverviewPanel({
  overview,
  billingPlan = null,
  conversations,
  appointments,
  onAppointments,
  onCalls,
  onKnowledge,
  onAgent,
}: {
  overview: CustomerOverview | null;
  billingPlan?: BillingUsageSummary | null;
  conversations: Conversation[];
  appointments: Appointment[];
  onAppointments: () => void;
  onCalls: (channel?: Conversation["channel"] | "all") => void;
  onKnowledge: () => void;
  onAgent: () => void;
}) {
  const [range, setRange] = useState<RangeDays>(7);
  const [series, setSeries] = useState<SeriesKey>("all");
  const [activity, setActivity] = useState<ActivityFilter>("all");
  const today = hkKey(new Date());
  const month = today.slice(0, 7);
  const days = useMemo(() => recentKeys(range), [range]);
  const [selectedDay, setSelectedDay] = useState(today);

  const monthCalls = conversations.filter((item) => hkKey(item.created_at).startsWith(month));
  const calls = overview?.monthlyConversations ?? 0;
  const minutes = overview?.totalCallMinutes ?? 0;
  const appointmentTotal = overview?.totalAppointments ?? 0;
  const pending = overview?.pendingAppointments ?? 0;
  const phone = monthCalls.filter((item) => item.channel === "phone").length;
  const web = monthCalls.filter((item) => item.channel === "web").length;
  const whatsapp = monthCalls.filter((item) => item.channel === "whatsapp").length;
  const averageSeconds = calls === 0
    ? 0
    : monthCalls.length > 0
      ? Math.round(monthCalls.reduce((sum, item) => sum + item.duration_seconds, 0) / monthCalls.length)
      : Math.round((minutes * 60) / calls);

  const counts = useMemo(() => {
    const callsByDay = new Map<string, { all: number; phone: number; whatsapp: number; web: number; seconds: number }>();
    const appointmentsByDay = new Map<string, number>();
    for (const item of conversations) {
      const key = hkKey(item.created_at);
      const current = callsByDay.get(key) ?? { all: 0, phone: 0, whatsapp: 0, web: 0, seconds: 0 };
      current.all += 1;
      if (item.channel === "phone") current.phone += 1;
      else if (item.channel === "whatsapp") current.whatsapp += 1;
      else current.web += 1;
      current.seconds += item.duration_seconds;
      callsByDay.set(key, current);
    }
    for (const item of appointments) {
      const key = hkKey(item.created_at);
      appointmentsByDay.set(key, (appointmentsByDay.get(key) ?? 0) + 1);
    }
    return { callsByDay, appointmentsByDay };
  }, [appointments, conversations]);

  const bars = days.map((key) => {
    const day = counts.callsByDay.get(key);
    return {
      key,
      all: day?.all ?? 0,
      phone: day?.phone ?? 0,
      whatsapp: day?.whatsapp ?? 0,
      web: day?.web ?? 0,
      appointments: counts.appointmentsByDay.get(key) ?? 0,
    };
  });
  const activeDay = days.includes(selectedDay) ? selectedDay : today;
  const active = bars.find((item) => item.key === activeDay) ?? {
    key: activeDay,
    all: 0,
    phone: 0,
    whatsapp: 0,
    web: 0,
    appointments: 0,
  };
  const activeSeconds = Math.round((counts.callsByDay.get(activeDay)?.seconds ?? 0) / 60);
  const max = Math.max(1, ...bars.map((item) => item[series]));

  const feed = [
    ...conversations.map((item) => {
      const state = callStatus(item.status);
      return {
        id: `call-${item.id}`,
        kind: item.channel as ChannelKind,
        title: item.detected_intent || defaultChannelTitle(item.channel),
        detail: item.summary || item.caller_name || `${channelLabel(item.channel)}紀錄`,
        time: clockLabel(item.created_at),
        at: Date.parse(item.created_at) || 0,
        status: state.label,
        done: state.done,
      };
    }),
    ...appointments.map((item) => {
      const state = appointmentStatus(item.status);
      return {
        id: `appt-${item.id}`,
        kind: "appointments" as ChannelKind,
        title: item.service_name || "預約",
        detail: item.customer_name || "預約紀錄",
        time: clockLabel(item.created_at),
        at: Date.parse(item.created_at) || 0,
        status: state.label,
        done: state.done,
      };
    }),
  ]
    .filter((item) => activity === "all" || item.kind === activity)
    .sort((a, b) => b.at - a.at)
    .slice(0, 6);

  const agentOn = overview?.agentStatus === "active";

  return (
    <div className="min-w-0 max-w-full space-y-4 text-[#20293B]">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-2xl font-bold tracking-tight">{overview?.organization.name || "商戶"}</h2>
            <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] ${agentOn ? "bg-[#E8F8F0] text-[#178A55]" : "bg-[#F0F3F8] text-[#657084]"}`}>
              <span className={`h-1.5 w-1.5 rounded-full ${agentOn ? "bg-[#25B879]" : "bg-[#657084]"}`} />
              {agentOn ? "AI 全天候值班中" : overview?.agentStatus === "inactive" ? "AI 已暫停" : "AI 尚待設定"}
            </span>
          </div>
          <p className="mt-1 text-[12px] text-[#657084]">即時監控本月電話、WhatsApp、網頁接待與待確認預約份例。</p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={onAppointments} className="rounded-full border border-[#E0E4EB] bg-white px-3 py-1.5 text-[12px] hover:bg-[#F7F8FA]">
            查看預約清單
          </button>
          <button type="button" onClick={onAgent} className="rounded-full bg-[#20293B] px-3 py-1.5 text-[12px] text-white">
            調整 AI 專員 →
          </button>
        </div>
      </header>

      <div className="grid gap-3 lg:grid-cols-3">
        <article className="min-w-0 rounded-xl border border-[#E0E4EB] bg-white p-4">
          <div className="flex items-center justify-between text-[12px] text-[#657084]">
            <span>本月接待互動</span>
            <span className="grid h-7 w-7 place-items-center rounded-full bg-[#F7F8FA] text-[#20293B]">☎</span>
          </div>
          <p className="mt-3 text-3xl font-semibold">{calls} <span className="text-[13px] font-normal text-[#657084]">宗</span></p>
          <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[#E0E4EB] pt-2 text-[12px] text-[#657084]">
            <button type="button" onClick={() => onCalls("phone")} className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 hover:bg-[#F7F8FA] hover:text-[#20293B]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#20293B]" />電話 {phone}
            </button>
            <button type="button" onClick={() => onCalls("whatsapp")} className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 hover:bg-[#F7F8FA] hover:text-[#20293B]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#25B879]" />WhatsApp {whatsapp}
            </button>
            <button type="button" onClick={() => onCalls("web")} className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 hover:bg-[#F7F8FA] hover:text-[#20293B]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#0284C7]" />網頁 {web}
            </button>
          </div>
        </article>
        <StatCard label="本月互動總時長" value={minutes} unit="分鐘" note={`已載入對話平均 ${averageSeconds} 秒 / 宗`} icon="clock" />
        <StatCard label="預約請求總數" value={appointmentTotal} unit="筆" note={pending === 0 ? "所有預約皆已處理妥當" : `${pending} 項待確認`} icon="calendar" />
      </div>

      {billingPlan ? (
        <section aria-label="方案與本月用量" className="min-w-0 rounded-xl border border-[#E0E4EB] bg-white p-4">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E0E4EB] pb-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-[15px] font-semibold">方案合約與本月用量（{billingPlan.billingPeriod}）</h3>
                {billingPlan.assigned && billingPlan.subscription ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#E3EDFC] px-2.5 py-0.5 text-[11px] font-medium text-[#2563EB]">
                    {billingPlan.subscription.plan_label || billingPlan.subscription.plan_id.toUpperCase()}
                    {billingPlan.subscription.launch_offer_applied ? " · 品牌推出優惠合約" : ""}
                  </span>
                ) : (
                  <span className="inline-flex items-center rounded-full bg-[#F0F3F8] px-2.5 py-0.5 text-[11px] text-[#657084]">
                    尚未綁定正式月費方案
                  </span>
                )}
              </div>
              <p className="mt-1 text-[11px] text-[#657084]">
                {billingPlan.assigned && billingPlan.subscription
                  ? `計費週期為每月 ${billingPlan.subscription.billing_cycle_day} 日起，顯示金額按貴司已簽署之實際合約月費計算。`
                  : "目前僅顯示已接駁渠道錄得之真實用量，並無顯示任何虛構方案或額度。如需配置方案合約，請聯絡 ORAI 顧問團隊。"}
              </p>
            </div>
            {billingPlan.assigned && billingPlan.subscription ? (
              <div className="text-right">
                <p className="text-[11px] text-[#657084]">已協定月費</p>
                <p className="text-lg font-bold text-[#20293B]">
                  HK${billingPlan.subscription.contracted_monthly_price_hkd.toLocaleString("en-US")}
                  <span className="text-[11px] font-normal text-[#657084]"> / 月</span>
                </p>
              </div>
            ) : null}
          </div>

          {billingPlan.alerts.length > 0 ? (
            <div className="mt-3 space-y-1.5">
              {billingPlan.alerts.map((alert) => (
                <div
                  key={`${alert.metricType}-${alert.thresholdPercent}`}
                  className={`rounded-lg border px-3 py-2 text-[12px] ${
                    alert.level === "limit_100"
                      ? "border-[#E9D5A1] bg-[#FEF9EC] text-[#92400E]"
                      : "border-[#C7DBFC] bg-[#F4F8FE] text-[#1E40AF]"
                  }`}
                >
                  {alert.message}
                </div>
              ))}
            </div>
          ) : null}

          {billingPlan.assigned && billingPlan.subscription ? (
            <div className="mt-3 grid gap-3 lg:grid-cols-3">
              <div className="rounded-lg border border-[#E0E4EB] bg-[#F7F8FA] p-3">
                <div className="flex items-center justify-between text-[12px]">
                  <span className="font-medium text-[#20293B]">AI 語音通話額度</span>
                  <span className="font-semibold text-[#20293B]">
                    {billingPlan.voice.usedMinutesExact} / {billingPlan.voice.includedMinutes.toLocaleString("en-US")} 分鐘
                  </span>
                </div>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#E0E4EB]">
                  <div
                    className={`h-full rounded-full ${
                      billingPlan.voice.utilizationPercent >= 100
                        ? "bg-[#B45309]"
                        : billingPlan.voice.utilizationPercent >= 80
                          ? "bg-[#2563EB]"
                          : "bg-[#25B879]"
                    }`}
                    style={{ width: `${Math.min(100, Math.round(billingPlan.voice.utilizationPercent))}%` }}
                  />
                </div>
                <div className="mt-2 flex items-center justify-between text-[11px] text-[#657084]">
                  <span>餘額 {billingPlan.voice.remainingMinutesExact} 分鐘（{billingPlan.voice.utilizationPercent}%）</span>
                  <span>
                    {billingPlan.voice.overageMinutesExact > 0
                      ? `額外 ${billingPlan.voice.overageMinutesExact} 分（約 HK$${billingPlan.voice.estimatedOverageHkd.toFixed(2)}）`
                      : `額外收費 HK$${Number(billingPlan.subscription.overage_voice_rate_hkd).toFixed(2)}／分`}
                  </span>
                </div>
              </div>

              <div className="rounded-lg border border-[#E0E4EB] bg-[#F7F8FA] p-3">
                <div className="flex items-center justify-between text-[12px]">
                  <span className="font-medium text-[#20293B]">AI 文字回覆額度</span>
                  <span className="font-semibold text-[#20293B]">
                    {billingPlan.text.usedReplies.toLocaleString("en-US")} / {billingPlan.text.includedReplies.toLocaleString("en-US")} 則
                  </span>
                </div>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#E0E4EB]">
                  <div
                    className={`h-full rounded-full ${
                      billingPlan.text.utilizationPercent >= 100
                        ? "bg-[#B45309]"
                        : billingPlan.text.utilizationPercent >= 80
                          ? "bg-[#2563EB]"
                          : "bg-[#25B879]"
                    }`}
                    style={{ width: `${Math.min(100, Math.round(billingPlan.text.utilizationPercent))}%` }}
                  />
                </div>
                <div className="mt-2 flex items-center justify-between text-[11px] text-[#657084]">
                  <span>
                    WhatsApp AI {billingPlan.text.whatsappAiReplies} · 網頁文字 {billingPlan.text.webTextReplies}（餘 {billingPlan.text.remainingReplies.toLocaleString("en-US")} 則）
                  </span>
                  <span>
                    {billingPlan.text.overageReplies > 0
                      ? `額外 ${billingPlan.text.overageReplies} 則（約 HK$${billingPlan.text.estimatedOverageHkd.toFixed(2)}）`
                      : `額外收費 HK$${Number(billingPlan.subscription.overage_text_rate_hkd).toFixed(2)}／則`}
                  </span>
                </div>
              </div>

              <div className="rounded-lg border border-[#E0E4EB] bg-[#F7F8FA] p-3 text-[11px] text-[#657084] space-y-1">
                {(() => {
                  const catalogPlan = getPlanById(billingPlan.subscription.plan_id);
                  if (!catalogPlan) return null;
                  return (
                    <>
                      <div className="flex justify-between gap-2 text-[#20293B]">
                        <span>方案語言配置</span>
                        <strong className="font-semibold text-right">{catalogPlan.languageLabel["zh-HK"]}</strong>
                      </div>
                      <div className="flex justify-between gap-2 text-[#20293B]">
                        <span>方案通訊渠道</span>
                        <strong className="font-semibold text-right">{catalogPlan.channelLabel["zh-HK"]}</strong>
                      </div>
                    </>
                  );
                })()}
                <div className="flex justify-between gap-2 text-[#20293B]">
                  <span>首次合約期</span>
                  <strong className="font-semibold">
                    {billingPlan.subscription.contract_start_date && billingPlan.subscription.contract_end_date
                      ? `${billingPlan.subscription.contract_start_date} 至 ${billingPlan.subscription.contract_end_date}`
                      : `${billingPlan.subscription.initial_contract_months} 個月`}
                  </strong>
                </div>
                <div className="flex justify-between gap-2">
                  <span>優惠到期日後標準月費</span>
                  <span>
                    {billingPlan.subscription.promo_expires_at
                      ? `${billingPlan.subscription.promo_expires_at} 起 HK$${billingPlan.subscription.standard_monthly_price_hkd.toLocaleString("en-US")}/月`
                      : `HK$${billingPlan.subscription.standard_monthly_price_hkd.toLocaleString("en-US")}/月`}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span>包含每月人工調校時間</span>
                  <span>{billingPlan.subscription.included_config_minutes} 分鐘（額外 HK${Number(billingPlan.subscription.overage_config_rate_hkd)}／小時）</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span>一次性部署費</span>
                  <span>
                    HK${billingPlan.subscription.deployment_fee_hkd.toLocaleString("en-US")}（{billingPlan.subscription.deployment_fee_status}）
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span>超額控制政策</span>
                  <span>
                    {billingPlan.subscription.overage_policy === "capped_overage"
                      ? `批核上限 HK$${billingPlan.subscription.approved_overage_cap_hkd ?? 0}`
                      : billingPlan.subscription.overage_policy === "hard_pause_pending_review"
                        ? "達額度暫停待確認"
                        : "只作提醒（不會自動無限扣費）"}
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <div className="rounded-lg border border-[#E0E4EB] bg-[#F7F8FA] p-3 text-[12px]">
                <span className="text-[#657084]">本月實測已接通語音時長（精確秒數換算）</span>
                <p className="mt-1 text-lg font-semibold text-[#20293B]">
                  {billingPlan.voice.usedMinutesExact} 分鐘
                  <span className="ml-2 text-[11px] font-normal text-[#657084]">（共 {billingPlan.voice.usedSeconds} 秒／{billingPlan.voice.conversationCount} 通）</span>
                </p>
              </div>
              <div className="rounded-lg border border-[#E0E4EB] bg-[#F7F8FA] p-3 text-[12px]">
                <span className="text-[#657084]">本月實測 WhatsApp AI 文字回覆</span>
                <p className="mt-1 text-lg font-semibold text-[#20293B]">
                  {billingPlan.text.whatsappAiReplies} 則
                  <span className="ml-2 text-[11px] font-normal text-[#657084]">（已撇除客人來訊、真人客服回覆及失敗／範本訊息）</span>
                </p>
              </div>
            </div>
          )}

          {billingPlan.unmeasuredSources.length > 0 ? (
            <div className="mt-3 border-t border-[#E0E4EB] pt-2 text-[11px] text-[#657084]">
              <p className="font-medium text-[#20293B]">計量範圍說明（保持實事求是）：</p>
              <ul className="mt-1 list-disc space-y-0.5 pl-4">
                {billingPlan.unmeasuredSources.map((note) => (
                  <li key={note}>{note}</li>
                ))}
              </ul>
            </div>
          ) : null}
        </section>
      ) : null}

      <div className="grid min-w-0 gap-3 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <section className="min-w-0 rounded-xl border border-[#E0E4EB] bg-white p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="text-[15px] font-semibold">每日接待與預約趨勢</h3>
              <p className="mt-1 text-[11px] text-[#657084]">按香港時間統計過去 {range} 日實際紀錄。可切換電話、WhatsApp、網頁或預約查看。</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex flex-wrap rounded-full bg-[#F7F8FA] p-0.5 text-[11px]">
                <Toggle on={series === "all"} onClick={() => setSeries("all")}>全部</Toggle>
                <Toggle
                  on={series === "phone"}
                  onClick={() => setSeries("phone")}
                  dotColor={CHANNEL_META.phone.dot}
                  activeDotColor={CHANNEL_META.phone.activeDot}
                >
                  電話通話
                </Toggle>
                <Toggle on={series === "whatsapp"} onClick={() => setSeries("whatsapp")} dotColor={CHANNEL_META.whatsapp.dot}>WhatsApp</Toggle>
                <Toggle on={series === "web"} onClick={() => setSeries("web")} dotColor={CHANNEL_META.web.dot}>網頁對話</Toggle>
                <Toggle on={series === "appointments"} onClick={() => setSeries("appointments")} dotColor={CHANNEL_META.appointments.dot}>預約請求</Toggle>
              </div>
              <div className="flex rounded-full border border-[#E0E4EB] p-0.5 text-[11px]">
                <Toggle on={range === 7} onClick={() => setRange(7)}>7 日</Toggle>
                <Toggle on={range === 14} onClick={() => setRange(14)}>14 日</Toggle>
              </div>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-[12px]">
            <span className="rounded-full border border-[#E0E4EB] px-2 py-1">● {weekdayLabel(activeDay)}</span>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[#657084]">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#20293B]" />電話 {active.phone}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#25B879]" />WhatsApp {active.whatsapp}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#0284C7]" />網頁 {active.web}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#6366F1]" />預約 {active.appointments}
              </span>
              <span>· 時長 {activeSeconds} 分</span>
            </div>
          </div>
          <div className="mt-4 flex h-44 items-end gap-2 border-b border-[#E0E4EB] px-1">
            {bars.map((item) => {
              const titleText = `${weekdayLabel(item.key)}：電話 ${item.phone} · WhatsApp ${item.whatsapp} · 網頁 ${item.web} · 預約 ${item.appointments}`;
              if (series === "all") {
                const totalHeight = item.all === 0 ? 0 : Math.max(12, Math.round((item.all / max) * 150));
                return (
                  <button
                    key={item.key}
                    type="button"
                    title={titleText}
                    onClick={() => setSelectedDay(item.key)}
                    className="group flex h-full flex-1 flex-col items-center justify-end"
                  >
                    {item.all > 0 ? (
                      <span
                        className={`flex w-full max-w-[48px] flex-col-reverse gap-[1px] overflow-hidden rounded-t-md bg-white transition-opacity ${
                          item.key === activeDay ? "opacity-100 ring-1 ring-[#20293B]/15" : "opacity-80 group-hover:opacity-100"
                        }`}
                        style={{ height: totalHeight }}
                      >
                        {item.phone > 0 ? (
                          <span className="w-full min-h-[3px] bg-[#20293B]" style={{ flexGrow: item.phone }} />
                        ) : null}
                        {item.whatsapp > 0 ? (
                          <span className="w-full min-h-[3px] bg-[#25B879]" style={{ flexGrow: item.whatsapp }} />
                        ) : null}
                        {item.web > 0 ? (
                          <span className="w-full min-h-[3px] bg-[#0284C7]" style={{ flexGrow: item.web }} />
                        ) : null}
                      </span>
                    ) : null}
                  </button>
                );
              }
              const value = item[series];
              const height = value === 0 ? 0 : Math.max(8, Math.round((value / max) * 150));
              return (
                <button
                  key={item.key}
                  type="button"
                  title={titleText}
                  onClick={() => setSelectedDay(item.key)}
                  className="group flex h-full flex-1 flex-col items-center justify-end"
                >
                  {height > 0 ? (
                    <span
                      className={`block w-full max-w-[48px] rounded-t-md transition-opacity ${CHANNEL_META[series].barClass} ${
                        item.key === activeDay ? "opacity-100" : "opacity-75 group-hover:opacity-100"
                      }`}
                      style={{ height }}
                    />
                  ) : null}
                </button>
              );
            })}
          </div>
          <div className="mt-2 flex gap-2 px-1 text-center text-[11px] text-[#657084]">
            {bars.map((item) => (
              <span key={item.key} className={`flex-1 ${item.key === today ? "font-semibold text-[#2563EB]" : ""}`}>{dayLabel(item.key, today)}</span>
            ))}
          </div>
        </section>

        <section className="min-w-0 overflow-hidden rounded-xl border border-[#E0E4EB] bg-white p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h3 className="text-[15px] font-semibold">即時追蹤清單</h3>
              <p className="mt-1 text-[11px] text-[#657084]">最新電話、WhatsApp、網頁查詢與預約動態</p>
            </div>
            <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-[#E8F8F0] px-2 py-1 text-[11px] text-[#178A55]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#25B879]" />即時同步
            </span>
          </div>
          <div className="mt-3 grid min-w-0 grid-cols-5 gap-1 rounded-lg bg-[#F7F8FA] p-1 text-[11px]">
            <Toggle on={activity === "all"} onClick={() => setActivity("all")}>全部</Toggle>
            <Toggle on={activity === "phone"} onClick={() => setActivity("phone")}>電話</Toggle>
            <Toggle on={activity === "whatsapp"} onClick={() => setActivity("whatsapp")}>WhatsApp</Toggle>
            <Toggle on={activity === "web"} onClick={() => setActivity("web")}>網頁</Toggle>
            <Toggle on={activity === "appointments"} onClick={() => setActivity("appointments")}>預約</Toggle>
          </div>
          <div className="mt-3 min-w-0 space-y-2">
            {feed.length === 0 ? (
              <p className="rounded-lg border border-[#E0E4EB] px-3 py-6 text-center text-[12px] text-[#657084]">暫無通話或預約動態</p>
            ) : feed.map((item) => {
              const meta = CHANNEL_META[item.kind];
              return (
              <article key={item.id} className="min-w-0 overflow-hidden rounded-lg border border-[#E0E4EB] px-3 py-2">
                <div className="flex min-w-0 items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <h4 className="truncate text-[13px] font-medium">{item.title}</h4>
                    <p className="truncate text-[12px] text-[#657084]">{item.detail}</p>
                    <div className="mt-1 flex items-center gap-1.5 text-[11px] text-[#657084]">
                      <span className={`inline-flex shrink-0 items-center gap-1 rounded-full px-1.5 py-0.5 text-[10px] font-medium ${meta.pillClass}`}>
                        <span className="h-1.5 w-1.5 rounded-full" style={{ background: meta.dot }} />
                        {meta.label}
                      </span>
                      <span className="truncate">{item.time}</span>
                    </div>
                  </div>
                  <span className={`shrink-0 whitespace-nowrap text-[11px] ${item.done ? "text-[#178A55]" : "text-[#B45309]"}`}>● {item.status}</span>
                </div>
              </article>
              );
            })}
          </div>
        </section>
      </div>

      <div className="grid gap-3 md:grid-cols-3">
        <ActionCard title="處理預約確認" detail="審批新提交時段、標記已服務或整理完成存檔" onClick={onAppointments} />
        <ActionCard title="檢閱對話與通話紀錄" detail="按電話、WhatsApp 及網頁分開查閱對話詳情" onClick={() => onCalls("all")} />
        <ActionCard title="更新知識庫與價目" detail="上載 PDF 或 FAQ，確保 AI 回覆只採納核准資料" onClick={onKnowledge} accent />
      </div>
    </div>
  );
}

function StatCard({ label, value, unit, note, icon }: { label: string; value: number; unit: string; note: string; icon: "phone" | "clock" | "calendar" }) {
  return (
    <article className="min-w-0 rounded-xl border border-[#E0E4EB] bg-white p-4">
      <div className="flex items-center justify-between text-[12px] text-[#657084]">
        <span>{label}</span>
        <span className="grid h-7 w-7 place-items-center rounded-full bg-[#F7F8FA] text-[#20293B]">
          {icon === "phone" ? "☎" : icon === "clock" ? "◷" : "▦"}
        </span>
      </div>
      <p className="mt-3 text-3xl font-semibold">{value} <span className="text-[13px] font-normal text-[#657084]">{unit}</span></p>
      <p className="mt-3 border-t border-[#E0E4EB] pt-2 text-[12px] text-[#657084]">{note} →</p>
    </article>
  );
}

function Toggle({
  on,
  onClick,
  dotColor,
  activeDotColor,
  children,
}: {
  on: boolean;
  onClick: () => void;
  dotColor?: string;
  activeDotColor?: string;
  children: string;
}) {
  const dot = on ? activeDotColor ?? dotColor : dotColor;
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex min-w-0 items-center justify-center gap-1.5 truncate rounded-full px-2 py-1 ${
        on ? "bg-[#20293B] text-white" : "text-[#657084]"
      }`}
    >
      {dot ? <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: dot }} /> : null}
      <span className="truncate">{children}</span>
    </button>
  );
}

function ActionCard({ title, detail, onClick, accent = false }: { title: string; detail: string; onClick: () => void; accent?: boolean }) {
  return (
    <button type="button" onClick={onClick} className="flex min-w-0 items-center justify-between gap-3 rounded-xl border border-[#E0E4EB] bg-white px-4 py-3 text-left">
      <span className="min-w-0">
        <span className="block text-[13px] font-medium">{title}</span>
        <span className="mt-1 block text-[12px] text-[#657084]">{detail}</span>
      </span>
      <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full ${accent ? "bg-[#E3EDFC] text-[#2563EB]" : "bg-[#F7F8FA] text-[#20293B]"}`}>→</span>
    </button>
  );
}
