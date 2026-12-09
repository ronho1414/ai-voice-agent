"use client";

import { useMemo, useState } from "react";
import type { Appointment, Conversation, CustomerOverview } from "@/lib/platform/types";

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

function seriesBarClass(series: SeriesKey): string {
  if (series === "phone") return "bg-[#20293B]";
  if (series === "whatsapp") return "bg-[#25B879]";
  if (series === "web") return "bg-[#0284C7]";
  if (series === "appointments") return "bg-[#4F46E5]";
  return "bg-[#2563EB]";
}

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
  conversations,
  appointments,
  onAppointments,
  onCalls,
  onKnowledge,
  onAgent,
}: {
  overview: CustomerOverview | null;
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
        kind: item.channel as ActivityFilter,
        title: item.detected_intent || defaultChannelTitle(item.channel),
        detail: item.summary || item.caller_name || `${channelLabel(item.channel)}紀錄`,
        when: `${channelLabel(item.channel)} · ${clockLabel(item.created_at)}`,
        at: Date.parse(item.created_at) || 0,
        status: state.label,
        done: state.done,
      };
    }),
    ...appointments.map((item) => {
      const state = appointmentStatus(item.status);
      return {
        id: `appt-${item.id}`,
        kind: "appointments" as const,
        title: item.service_name || "預約",
        detail: item.customer_name || "預約紀錄",
        when: `預約 · ${clockLabel(item.created_at)}`,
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
    <div className="space-y-4 text-[#20293B]">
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
        <article className="rounded-xl border border-[#E0E4EB] bg-white p-4">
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

      <div className="grid gap-3 xl:grid-cols-[1.4fr_1fr]">
        <section className="rounded-xl border border-[#E0E4EB] bg-white p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="text-[15px] font-semibold">每日接待與預約趨勢</h3>
              <p className="mt-1 text-[11px] text-[#657084]">按香港時間統計過去 {range} 日實際紀錄。可切換電話、WhatsApp、網頁或預約查看。</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex flex-wrap rounded-full bg-[#F7F8FA] p-0.5 text-[11px]">
                <Toggle on={series === "all"} onClick={() => setSeries("all")}>全部</Toggle>
                <Toggle on={series === "phone"} onClick={() => setSeries("phone")}>電話通話</Toggle>
                <Toggle on={series === "whatsapp"} onClick={() => setSeries("whatsapp")}>WhatsApp</Toggle>
                <Toggle on={series === "web"} onClick={() => setSeries("web")}>網頁對話</Toggle>
                <Toggle on={series === "appointments"} onClick={() => setSeries("appointments")}>預約請求</Toggle>
              </div>
              <div className="flex rounded-full border border-[#E0E4EB] p-0.5 text-[11px]">
                <Toggle on={range === 7} onClick={() => setRange(7)}>7 日</Toggle>
                <Toggle on={range === 14} onClick={() => setRange(14)}>14 日</Toggle>
              </div>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-[12px]">
            <span className="rounded-full border border-[#E0E4EB] px-2 py-1">● {weekdayLabel(activeDay)}</span>
            <span className="text-[#657084]">電話 {active.phone} · WhatsApp {active.whatsapp} · 網頁 {active.web} · 預約 {active.appointments} · 時長 {activeSeconds} 分</span>
          </div>
          <div className="mt-4 flex h-44 items-end gap-2 border-b border-[#E0E4EB] px-1">
            {bars.map((item) => {
              const value = item[series];
              const height = value === 0 ? 0 : Math.max(8, Math.round((value / max) * 150));
              return (
                <button key={item.key} type="button" onClick={() => setSelectedDay(item.key)} className="flex h-full flex-1 items-end">
                  <span
                    className={`block w-full rounded-t ${seriesBarClass(series)} ${item.key === activeDay ? "opacity-100" : "opacity-75"}`}
                    style={{ height }}
                  />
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

        <section className="rounded-xl border border-[#E0E4EB] bg-white p-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="text-[15px] font-semibold">即時追蹤清單</h3>
              <p className="mt-1 text-[11px] text-[#657084]">最新電話、WhatsApp、網頁查詢與預約動態</p>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-[#E8F8F0] px-2 py-1 text-[11px] text-[#178A55]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#25B879]" />即時同步
            </span>
          </div>
          <div className="mt-3 grid grid-cols-5 gap-1 rounded-lg bg-[#F7F8FA] p-1 text-[11px]">
            <Toggle on={activity === "all"} onClick={() => setActivity("all")}>全部</Toggle>
            <Toggle on={activity === "phone"} onClick={() => setActivity("phone")}>電話</Toggle>
            <Toggle on={activity === "whatsapp"} onClick={() => setActivity("whatsapp")}>WhatsApp</Toggle>
            <Toggle on={activity === "web"} onClick={() => setActivity("web")}>網頁</Toggle>
            <Toggle on={activity === "appointments"} onClick={() => setActivity("appointments")}>預約</Toggle>
          </div>
          <div className="mt-3 space-y-2">
            {feed.length === 0 ? (
              <p className="rounded-lg border border-[#E0E4EB] px-3 py-6 text-center text-[12px] text-[#657084]">暫無通話或預約動態</p>
            ) : feed.map((item) => (
              <article key={item.id} className="rounded-lg border border-[#E0E4EB] px-3 py-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h4 className="truncate text-[13px] font-medium">{item.title}</h4>
                    <p className="truncate text-[12px] text-[#657084]">{item.detail}</p>
                    <p className="text-[11px] text-[#657084]">{item.when}</p>
                  </div>
                  <span className={`shrink-0 text-[11px] ${item.done ? "text-[#178A55]" : "text-[#B45309]"}`}>● {item.status}</span>
                </div>
              </article>
            ))}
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
    <article className="rounded-xl border border-[#E0E4EB] bg-white p-4">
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

function Toggle({ on, onClick, children }: { on: boolean; onClick: () => void; children: string }) {
  return (
    <button type="button" onClick={onClick} className={`rounded-full px-2.5 py-1 ${on ? "bg-[#20293B] text-white" : "text-[#657084]"}`}>
      {children}
    </button>
  );
}

function ActionCard({ title, detail, onClick, accent = false }: { title: string; detail: string; onClick: () => void; accent?: boolean }) {
  return (
    <button type="button" onClick={onClick} className="flex items-center justify-between gap-3 rounded-xl border border-[#E0E4EB] bg-white px-4 py-3 text-left">
      <span>
        <span className="block text-[13px] font-medium">{title}</span>
        <span className="mt-1 block text-[12px] text-[#657084]">{detail}</span>
      </span>
      <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full ${accent ? "bg-[#E3EDFC] text-[#2563EB]" : "bg-[#F7F8FA] text-[#20293B]"}`}>→</span>
    </button>
  );
}
