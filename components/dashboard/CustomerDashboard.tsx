"use client";

import { useEffect, useRef, useState, useCallback, type ChangeEvent, type FormEvent } from "react";
import Image from "next/image";
import { BEAUTY_WINDOWS } from "@/lib/beauty/catalog";
import type {
  Conversation,
  Appointment,
  CustomerOverview,
  AppointmentStatus,
  KnowledgeSource,
  SourceType,
} from "@/lib/platform/types";
import { CustomerAgentPanel, MANAGED_REFRESH_EVENT, NotificationBell } from "@/components/managed-agent";
import { MessageInboxPanel } from "@/components/messages/MessageInboxPanel";
import type { MessageCounts } from "@/lib/platform/messages";
import { WhatsAppInboxPanel, type WhatsAppCounts } from "@/components/whatsapp/WhatsAppInboxPanel";
import { CustomerOverviewPanel } from "@/components/dashboard/CustomerOverviewPanel";
import type { BillingUsageSummary } from "@/lib/platform/usage-metering";

type DashboardIconName = "overview" | "calls" | "appointments" | "messages" | "whatsapp" | "knowledge" | "profile" | "agent";
type DashboardTab = DashboardIconName;

const DASHBOARD_NAV: { id: DashboardTab; label: string; hint: string }[] = [
  { id: "overview", label: "營運總覽", hint: "業務數據及 AI 使用概況" },
  { id: "calls", label: "對話紀錄", hint: "電話通話、WhatsApp 及網頁紀錄" },
  { id: "appointments", label: "預約管理", hint: "客戶預約及跟進" },
  { id: "messages", label: "留言跟進", hint: "AI 收集嘅留言及待辦事項" },
  { id: "whatsapp", label: "WhatsApp", hint: "即時對話及真人接管" },
  { id: "knowledge", label: "知識庫", hint: "FAQ 及 AI 參考資料" },
  { id: "profile", label: "商戶資料", hint: "公司及營業資訊" },
  { id: "agent", label: "AI 專員", hint: "聲線、語氣及 Agent 偏好" },
];

type ConversationTranscriptTurn = {
  role: string;
  message: string;
  time_in_call_secs?: number;
};

function readOptionalTranscript(conversation: Conversation): ConversationTranscriptTurn[] | undefined {
  if (!("transcript" in conversation)) return undefined;
  const raw = (conversation as Conversation & { transcript?: unknown }).transcript;
  if (!Array.isArray(raw) || raw.length === 0) return undefined;

  const turns: ConversationTranscriptTurn[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const record = item as Record<string, unknown>;
    if (typeof record.role !== "string" || typeof record.message !== "string") continue;
    const turn: ConversationTranscriptTurn = { role: record.role, message: record.message };
    if (typeof record.time_in_call_secs === "number") {
      turn.time_in_call_secs = record.time_in_call_secs;
    }
    turns.push(turn);
  }
  return turns.length > 0 ? turns : undefined;
}

function DashboardIcon({ name, className = "h-5 w-5" }: { name: DashboardIconName; className?: string }) {
  if (name === "whatsapp") {
    return (
      <svg aria-hidden="true" viewBox="-2 -2 20 20" className={className} fill="currentColor">
        {/* WhatsApp glyph from Bootstrap Icons (MIT). */}
        <path d="M13.601 2.326A7.85 7.85 0 0 0 7.994 0C3.627 0 .068 3.558.064 7.926c0 1.399.366 2.76 1.057 3.965L0 16l4.204-1.102a7.9 7.9 0 0 0 3.79.965h.004c4.368 0 7.926-3.558 7.93-7.93A7.9 7.9 0 0 0 13.6 2.326zM7.994 14.521a6.6 6.6 0 0 1-3.356-.92l-.24-.144-2.494.654.666-2.433-.156-.251a6.56 6.56 0 0 1-1.007-3.505c0-3.626 2.957-6.584 6.591-6.584a6.56 6.56 0 0 1 4.66 1.931 6.56 6.56 0 0 1 1.928 4.66c-.004 3.639-2.961 6.592-6.592 6.592m3.615-4.934c-.197-.099-1.17-.578-1.353-.646-.182-.065-.315-.099-.445.099-.133.197-.513.646-.627.775-.114.133-.232.148-.43.05-.197-.1-.836-.308-1.592-.985-.59-.525-.985-1.175-1.103-1.372-.114-.198-.011-.304.088-.403.087-.088.197-.232.296-.346.1-.114.133-.198.198-.33.065-.134.034-.248-.015-.347-.05-.099-.445-1.076-.612-1.47-.16-.389-.323-.335-.445-.34-.114-.007-.247-.007-.38-.007a.73.73 0 0 0-.529.247c-.182.198-.691.677-.691 1.654s.71 1.916.81 2.049c.098.133 1.394 2.132 3.383 2.992.47.205.84.326 1.129.418.475.152.904.129 1.246.08.38-.058 1.171-.48 1.338-.943.164-.464.164-.86.114-.943-.049-.084-.182-.133-.38-.232" />
      </svg>
    );
  }

  const common = { fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className={className} {...common}>
      {name === "overview" && <><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></>}
      {name === "calls" && <path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.4 19.4 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 2 .7 2.9a2 2 0 0 1-.5 2.1L8 8.9a16 16 0 0 0 6 6l1.2-1.3a2 2 0 0 1 2.1-.5c.9.3 1.9.6 2.9.7a2 2 0 0 1 1.8 2.1Z"/>}
      {name === "appointments" && <><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18M9 15l2 2 4-4"/></>}
      {name === "messages" && <><path d="M4 5h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H8l-4 3V7a2 2 0 0 1 2-2Z"/><path d="M8 10h8M8 14h5"/></>}
      {name === "knowledge" && <><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21z"/><path d="M4 5.5v13A2.5 2.5 0 0 1 6.5 16H20M8 7h8M8 10h7"/></>}
      {name === "profile" && <><rect x="3" y="7" width="18" height="14" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12h18M10 12v2h4v-2"/></>}
      {name === "agent" && <><rect x="4" y="7" width="16" height="13" rx="3"/><path d="M12 3v4M9 13h.01M15 13h.01M9 17h6"/><circle cx="12" cy="3" r="1"/></>}
    </svg>
  );
}

export function CustomerDashboard({ whatsappTextInboxEnabled = false }: { whatsappTextInboxEnabled?: boolean }) {
  const [ready, setReady] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [tab, setTab] = useState<DashboardTab>("overview");
  const [callsChannel, setCallsChannel] = useState<"all" | Conversation["channel"]>("all");
  const [accountOpen, setAccountOpen] = useState(false);
  const accountRef = useRef<HTMLDivElement>(null);

  // Overview data
  const [overview, setOverview] = useState<CustomerOverview | null>(null);
  const [billingPlan, setBillingPlan] = useState<BillingUsageSummary | null>(null);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [knowledgeSources, setKnowledgeSources] = useState<KnowledgeSource[]>([]);
  const [knowledgeTitle, setKnowledgeTitle] = useState("");
  const [knowledgeContent, setKnowledgeContent] = useState("");
  const [knowledgeType, setKnowledgeType] = useState<SourceType>("faq");
  const [editingKnowledge, setEditingKnowledge] = useState<{ id: string; title: string; content: string } | null>(null);

  // Profile Form State
  const [profName, setProfName] = useState("");
  const [profPhone, setProfPhone] = useState("");
  const [profEmail, setProfEmail] = useState("");
  const [profAddress, setProfAddress] = useState("");
  const [profMonFri, setProfMonFri] = useState("");
  const [profSatSun, setProfSatSun] = useState("");

  const [focusRequestId, setFocusRequestId] = useState<string | null>(null);
  const [focusMessageId, setFocusMessageId] = useState<string | null>(null);
  const [focusWhatsAppId, setFocusWhatsAppId] = useState<string | null>(null);
  const [pendingMessageCount, setPendingMessageCount] = useState<number | null>(null);
  const [pendingWhatsAppCount, setPendingWhatsAppCount] = useState<number | null>(null);

  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const openManagedRequest = useCallback((requestId: string) => {
    setFocusRequestId(requestId);
    setTab("agent");
  }, []);

  const clearFocusRequest = useCallback(() => {
    setFocusRequestId(null);
  }, []);

  const openInboxMessage = useCallback((messageId: string) => {
    setFocusMessageId(messageId);
    setTab("messages");
  }, []);

  const clearFocusMessage = useCallback(() => {
    setFocusMessageId(null);
  }, []);

  const handleMessageCounts = useCallback((counts: MessageCounts) => {
    setPendingMessageCount(counts.pending);
  }, []);

  const openWhatsAppInbox = useCallback((conversationId: string) => {
    setFocusWhatsAppId(conversationId);
    setTab("whatsapp");
  }, []);

  const clearFocusWhatsApp = useCallback(() => {
    setFocusWhatsAppId(null);
  }, []);

  const handleWhatsAppCounts = useCallback((counts: WhatsAppCounts) => {
    setPendingWhatsAppCount(counts.unread);
  }, []);

  // Check auth session on mount
  useEffect(() => {
    fetch("/api/platform/auth/session", { cache: "no-store" })
      .then(async (res) => {
        const body = await res.json();
        if (body.authenticated && body.session?.role === "customer_admin") {
          setAuthenticated(true);
        }
      })
      .catch(() => setError("無法連線至身份驗證伺服器"))
      .finally(() => setReady(true));
  }, []);

  const loadCustomerData = useCallback(async () => {
    setError("");
    try {
      if (tab === "overview") {
        const [res, convRes, apptRes, planRes] = await Promise.all([
          fetch("/api/platform/customer/overview", { cache: "no-store" }),
          fetch("/api/platform/customer/conversations", { cache: "no-store" }),
          fetch("/api/platform/customer/appointments", { cache: "no-store" }),
          fetch("/api/platform/customer/plan", { cache: "no-store" }),
        ]);
        if (!res.ok) throw new Error("無法載入資料，請稍後重試；目前顯示並非最新數據。");
        setOverview(await res.json());
        if (convRes.ok) {
          const body = await convRes.json();
          setConversations(body.conversations || []);
        }
        if (apptRes.ok) {
          const body = await apptRes.json();
          setAppointments(body.appointments || []);
        }
        if (planRes.ok) {
          setBillingPlan(await planRes.json());
        }
      }
      if (tab === "calls") {
        const res = await fetch("/api/platform/customer/conversations", { cache: "no-store" });
        if (!res.ok) throw new Error("無法載入資料，請稍後重試；目前顯示並非最新數據。");
        if (res.ok) {
          const body = await res.json();
          setConversations(body.conversations || []);
        }
      }
      if (tab === "appointments") {
        const res = await fetch("/api/platform/customer/appointments", { cache: "no-store" });
        if (!res.ok) throw new Error("無法載入資料，請稍後重試；目前顯示並非最新數據。");
        if (res.ok) {
          const body = await res.json();
          setAppointments(body.appointments || []);
        }
      }
      if (tab === "knowledge") {
        const res = await fetch("/api/platform/customer/knowledge", { cache: "no-store" });
        if (!res.ok) throw new Error("無法載入資料，請稍後重試；目前顯示並非最新數據。");
        if (res.ok) {
          const body = await res.json();
          setKnowledgeSources(body.sources || []);
        }
      }
      if (tab === "profile") {
        const res = await fetch("/api/platform/customer/profile", { cache: "no-store" });
        if (!res.ok) throw new Error("無法載入資料，請稍後重試；目前顯示並非最新數據。");
        if (res.ok) {
          const body = await res.json();
          const p = body.profile;
          if (p) {
            setProfName(p.name || "");
            setProfPhone(p.phone || "");
            setProfEmail(p.email || "");
            setProfAddress(p.address || "");
            setProfMonFri(p.opening_hours?.mon_fri || "");
            setProfSatSun(p.opening_hours?.sat_sun || "");
          }
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "載入商戶數據失敗");
    }
  }, [tab]);

  useEffect(() => {
    if (authenticated) {
      void loadCustomerData();
    }
  }, [authenticated, tab, loadCustomerData]);

  useEffect(() => {
    if (!authenticated || tab !== "knowledge") return;
    const hasInFlight = knowledgeSources.some((s) =>
      s.status === "pending" || s.status === "processing" || s.status === "syncing" || s.status === "indexing",
    );
    if (!hasInFlight) return;
    const timer = window.setInterval(() => {
      void loadCustomerData();
    }, 4_000);
    return () => window.clearInterval(timer);
  }, [authenticated, tab, knowledgeSources, loadCustomerData]);

  useEffect(() => {
    if (!authenticated) return;
    let cancelled = false;
    async function loadMessageBadge() {
      try {
        const [msgRes, waRes] = await Promise.all([
          fetch("/api/platform/customer/messages?page=1", { cache: "no-store" }),
          whatsappTextInboxEnabled
            ? fetch("/api/platform/customer/whatsapp", { cache: "no-store" })
            : Promise.resolve(null),
        ]);
        if (msgRes.ok) {
          const body = await msgRes.json();
          const pending = body?.counts?.pending;
          if (!cancelled && typeof pending === "number") {
            setPendingMessageCount(pending);
          }
        }
        if (waRes?.ok) {
          const waBody = await waRes.json();
          const unreadWa = waBody?.counts?.unread;
          if (!cancelled && typeof unreadWa === "number") {
            setPendingWhatsAppCount(unreadWa);
          }
        }
      } catch {
        // Keep last known count.
      }
    }
    void loadMessageBadge();
    const timer = window.setInterval(() => {
      void loadMessageBadge();
    }, 15_000);
    const onRefresh = () => {
      void loadMessageBadge();
    };
    window.addEventListener(MANAGED_REFRESH_EVENT, onRefresh);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      window.removeEventListener(MANAGED_REFRESH_EVENT, onRefresh);
    };
  }, [authenticated, whatsappTextInboxEnabled]);

  useEffect(() => {
    if (!accountOpen) return;
    function onPointerDown(event: MouseEvent) {
      if (!accountRef.current?.contains(event.target as Node)) setAccountOpen(false);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setAccountOpen(false);
    }
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [accountOpen]);

  async function handleLogin(e: FormEvent) {
    e.preventDefault();
    setBusy("login");
    setError("");
    try {
      const res = await fetch("/api/platform/auth/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "customer",
          email: loginEmail,
          password: loginPassword,
        }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "商戶代稱或密碼不正確");
      setAuthenticated(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "登入失敗");
    } finally {
      setBusy("");
    }
  }

  async function handleLogout() {
    setAccountOpen(false);
    const res = await fetch("/api/platform/auth/session", { method: "DELETE" }); if (res.ok) setAuthenticated(false); else setError("登出失敗，請重試");
  }

  async function handleUpdateAppointmentStatus(appointmentId: string, status: AppointmentStatus) {
    setBusy(`appointment_${appointmentId}`);
    setError("");
    try {
      const res = await fetch("/api/platform/customer/appointments", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ appointmentId, status }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "更新預約狀態失敗");
      setAppointments((prev) =>
        prev.map((a) => (a.id === appointmentId ? { ...a, status } : a))
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "更新預約狀態失敗");
    } finally {
      setBusy("");
    }
  }

  async function handleDeleteAppointment(appointmentId: string) {
    if (!window.confirm("確定要永久刪除這筆預約記錄嗎？此操作無法還原。")) return;
    setBusy(`appointment_delete_${appointmentId}`);
    setError("");
    try {
      const res = await fetch(`/api/platform/customer/appointments?appointmentId=${encodeURIComponent(appointmentId)}`, {
        method: "DELETE",
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "刪除預約失敗");
      setAppointments((prev) => prev.filter((a) => a.id !== appointmentId));
      setSuccessMsg("預約記錄已成功刪除");
      setTimeout(() => setSuccessMsg(""), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "刪除預約失敗");
    } finally {
      setBusy("");
    }
  }

  async function handleSaveProfile(e: FormEvent) {
    e.preventDefault();
    setBusy("save_prof");
    setError("");
    setSuccessMsg("");
    try {
      const res = await fetch("/api/platform/customer/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: profName,
          phone: profPhone,
          email: profEmail,
          address: profAddress,
          opening_hours: {
            mon_fri: profMonFri,
            sat_sun: profSatSun,
          },
        }),
      });
      if (!res.ok) throw new Error("儲存商戶資料失敗");
      setSuccessMsg("商戶營業資料已成功更新。");
    } catch (err) {
      setError(err instanceof Error ? err.message : "儲存失敗");
    } finally {
      setBusy("");
    }
  }

  async function handleAddKnowledge(e: FormEvent) {
    e.preventDefault();
    setBusy("knowledge_add");
    setError("");
    setSuccessMsg("");
    try {
      const res = await fetch("/api/platform/customer/knowledge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: knowledgeTitle, content: knowledgeContent, source_type: knowledgeType }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "新增知識失敗");
      setKnowledgeSources((items) => [body.source, ...items]);
      setKnowledgeTitle("");
      setKnowledgeContent("");
      setSuccessMsg(
        body.requiresReview
          ? "知識已儲存，但因偵測到需覆核項目，已通知管理員審核後方會同步至 AI 專員。"
          : "知識已儲存並已加入 ElevenLabs 自動同步佇列。",
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "新增知識失敗");
    } finally {
      setBusy("");
    }
  }

  async function handleUploadDocument(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file) return;
    const lower = file.name.toLowerCase();
    const isPdf = file.type === "application/pdf" || lower.endsWith(".pdf");
    const isDocx =
      file.type === "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
      lower.endsWith(".docx");
    if (!isPdf && !isDocx) {
      setError("只可以上載 PDF 或 DOCX 檔案");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError("檔案不可大於 10 MB");
      return;
    }
    setBusy("knowledge_upload");
    setError("");
    setSuccessMsg("");
    try {
      const form = new FormData();
      form.set("file", file);
      const res = await fetch("/api/platform/customer/knowledge", { method: "POST", body: form });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "文件上載失敗");
      setKnowledgeSources((items) => [body.source, ...items]);
      setSuccessMsg(
        body.requiresReview
          ? `文件已抽取 ${body.extractedCharacters.toLocaleString()} 字元，但需管理員審核後方會同步至 ElevenLabs。`
          : `文件已上載並抽取 ${body.extractedCharacters.toLocaleString()} 個字元，正自動同步至 ElevenLabs AI 專員。`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "文件上載失敗");
    } finally {
      setBusy("");
    }
  }

  async function handleSaveKnowledge() {
    if (!editingKnowledge) return;
    setBusy("knowledge_save");
    setError("");
    try {
      const res = await fetch("/api/platform/customer/knowledge", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: editingKnowledge.id, title: editingKnowledge.title, content: editingKnowledge.content }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "更新知識失敗");
      setKnowledgeSources((items) => items.map((item) => item.id === body.source.id ? body.source : item));
      setEditingKnowledge(null);
      setSuccessMsg("知識新版本已建立並進入驗證同步流程。");
    } catch (err) {
      setError(err instanceof Error ? err.message : "更新知識失敗");
    } finally {
      setBusy("");
    }
  }

  async function handleRetryKnowledge(id: string) {
    setBusy(`knowledge_retry_${id}`);
    setError("");
    setSuccessMsg("");
    try {
      const res = await fetch("/api/platform/customer/knowledge", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, action: "retry" }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "重試同步失敗");
      setKnowledgeSources((items) => items.map((item) => item.id === id ? { ...item, ...body.source } : item));
      setSuccessMsg("已重新排入 ElevenLabs 同步佇列。");
    } catch (err) {
      setError(err instanceof Error ? err.message : "重試同步失敗");
    } finally {
      setBusy("");
    }
  }

  async function handleRollbackKnowledge(sourceId: string, versionId: string) {
    setBusy(`knowledge_rollback_${versionId}`);
    setError("");
    setSuccessMsg("");
    try {
      const res = await fetch("/api/platform/customer/knowledge", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: sourceId, action: "rollback", versionId }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "回滾版本失敗");
      setKnowledgeSources((items) => items.map((item) => item.id === sourceId ? { ...item, ...body.source } : item));
      setSuccessMsg("已觸發版本回滾並重新同步至 ElevenLabs。");
    } catch (err) {
      setError(err instanceof Error ? err.message : "回滾版本失敗");
    } finally {
      setBusy("");
    }
  }

  async function handleToggleKnowledge(source: KnowledgeSource) {
    try {
      const res = await fetch("/api/platform/customer/knowledge", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: source.id, is_active: !source.is_active }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "更新知識狀態失敗");
      setKnowledgeSources((items) => items.map((item) => item.id === source.id ? body.source : item));
    } catch (err) {
      setError(err instanceof Error ? err.message : "更新知識狀態失敗");
    }
  }

  async function handleDeleteKnowledge(id: string) {
    if (!window.confirm("確定刪除呢則知識？")) return;
    try {
      const res = await fetch("/api/platform/customer/knowledge", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "刪除知識失敗");
      setKnowledgeSources((items) => items.filter((item) => item.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "刪除知識失敗");
    }
  }

  if (!ready) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FAFAFA] text-[#52525B]">
        載入中…
      </div>
    );
  }

  // Customer Login Form
  if (!authenticated) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#F0F3F8] p-4 text-[13px] text-[#20293B]">
        <div className="w-full max-w-md rounded-md border border-[#E0E4EB] bg-white p-6">
          <Image
            src="/prototype/logo-dark-bg.png"
            alt="orai"
            width={2400}
            height={1130}
            priority
            unoptimized
            className="mb-5 h-9 w-auto"
          />

          <h1 className="text-[15px] font-semibold">商戶管理登入</h1>
          <p className="mt-1 text-[12px] leading-5 text-[#657084]">
            專為香港美容美甲、診所及中小企商戶打造的 AI 智能前台儀表板。
          </p>

          <div className="mt-4 rounded-md border border-[#E0E4EB] bg-[#F7F8FA] p-3 text-[12px] leading-5 text-[#657084]">
            使用 Orai 管理員為你建立嘅 Supabase Auth 電郵及密碼登入。帳戶必須已綁定有效商戶權限。
          </div>

          {error && (
            <div className="mt-4 rounded-md border border-rose-200 bg-rose-50 p-3 text-[12px] font-medium text-rose-700">
              {error}
            </div>
          )}

          <form onSubmit={handleLogin} className="mt-5 space-y-3">
            <div>
              <label className="mb-1 block text-[12px] text-[#657084]" htmlFor="cust-email">
                登入電郵
              </label>
              <input
                id="cust-email"
                type="email"
                required
                placeholder="name@business.hk"
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                className="w-full rounded-md border border-[#E0E4EB] bg-white px-3 py-2 text-[13px] text-[#20293B] outline-none focus:border-[#2563EB]"
              />
            </div>

            <div>
              <label className="mb-1 block text-[12px] text-[#657084]" htmlFor="cust-pwd">
                登入密碼 / 存取碼
              </label>
              <input
                id="cust-pwd"
                type="password"
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                placeholder="請輸入密碼"
                className="w-full rounded-md border border-[#E0E4EB] bg-white px-3 py-2 text-[13px] text-[#20293B] outline-none focus:border-[#2563EB]"
              />
            </div>

            <button
              type="submit"
              disabled={busy === "login"}
              className="w-full rounded-md bg-[#2563EB] py-2 text-[13px] font-medium text-white hover:bg-[#1D4FD7] disabled:opacity-50"
            >
              {busy === "login" ? "登入中…" : "進入商戶儀表板"}
            </button>
          </form>

          <div className="mt-5 border-t border-[#E0E4EB] pt-3 text-center">
            <a href="/admin" className="text-[12px] text-[#2563EB] hover:underline">
              總管理員入口（Orai Admin）→
            </a>
          </div>
        </div>
      </main>
    );
  }

  const visibleNav = whatsappTextInboxEnabled
    ? DASHBOARD_NAV
    : DASHBOARD_NAV.filter((item) => item.id !== "whatsapp");
  const currentNav = visibleNav.find((item) => item.id === tab) ?? visibleNav[0];

  // Authenticated Customer Dashboard
  return (
    <div className="prototype-shell fixed inset-0 flex flex-col overflow-hidden bg-white text-[13px] text-[#20293B] lg:flex-row">
      <nav aria-label="功能導航" className="relative z-30 flex h-16 w-full shrink-0 flex-row items-center overflow-x-auto bg-[#F0F3F8] px-2 lg:h-full lg:w-[144px] lg:flex-col lg:items-stretch lg:overflow-visible lg:py-2.5">
        <div className="hidden h-9 w-full shrink-0 items-center justify-center lg:mb-7 lg:flex">
          <Image src="/prototype/logo-dark-bg.png" alt="orai" width={2400} height={1130} priority unoptimized className="h-9 w-auto" />
        </div>
        <div className="flex flex-row gap-0.5 lg:flex-col">
          {visibleNav.map((item) => {
            const active = tab === item.id;
            const badge = item.id === "messages" ? pendingMessageCount : item.id === "whatsapp" ? pendingWhatsAppCount : null;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setAccountOpen(false);
                  setTab(item.id);
                }}
                aria-current={active ? "page" : undefined}
                className={`group relative flex flex-col items-center gap-1 rounded-md px-1 py-1.5 ${
                  active ? "bg-[#E3EDFC] text-[#2563EB]" : "text-[#7C8798] hover:bg-white/80 hover:text-[#20293B]"
                }`}
              >
                <span className="relative">
                  <DashboardIcon name={item.id} className="h-[22px] w-[22px] shrink-0" />
                  {badge !== null && badge > 0 && (
                    <span className="absolute -right-2.5 -top-1.5 min-w-[14px] rounded-full bg-[#2563EB] px-1 text-center text-[9px] font-semibold leading-[14px] text-white">
                      {badge > 99 ? "99+" : badge}
                    </span>
                  )}
                </span>
                <span className="max-w-full truncate text-[11px] leading-none">{item.label}</span>
                <span role="tooltip" className="pointer-events-none absolute left-full top-1/2 z-40 ml-2 hidden -translate-y-1/2 whitespace-nowrap rounded-md bg-[#20293B] px-2 py-1 text-left text-[11px] leading-4 text-white group-hover:block group-focus-visible:block">
                  {item.label}
                  <span className="block text-[10px] text-[#C5CDD8]">{item.hint}</span>
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <header className="relative flex h-12 shrink-0 items-center justify-between border-b border-[#E0E4EB] bg-white px-4">
          <h1 className="truncate text-[13px] font-semibold">{currentNav.label}</h1>
          <div className="flex items-center gap-1">
            <NotificationBell
              onOpenRequest={openManagedRequest}
              onOpenMessage={openInboxMessage}
              onOpenWhatsApp={whatsappTextInboxEnabled ? openWhatsAppInbox : undefined}
            />
            <div ref={accountRef} className="relative">
              <button
                type="button"
                aria-expanded={accountOpen}
                aria-label="帳戶選單"
                onClick={() => setAccountOpen((open) => !open)}
                className="rounded-md px-2 py-1 text-[12px] text-[#20293B] hover:bg-[#F0F3F8]"
              >
                {overview?.organization.name || "商戶"}
              </button>
              {accountOpen && (
                <div className="absolute right-0 top-9 z-40 w-48 rounded-md border border-[#E0E4EB] bg-white p-2 shadow-stripe-sm">
                  <button type="button" onClick={() => void handleLogout()} className="w-full rounded px-2 py-1.5 text-left text-[12px] text-[#20293B] hover:bg-[#F7F8FA]">
                    登出
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>
      <main className={tab === "whatsapp" ? "min-h-0 flex-1 overflow-hidden" : tab === "overview" ? "min-h-0 min-w-0 flex-1 overflow-y-auto overflow-x-hidden bg-[#F7F8FA] p-4 sm:p-5" : "min-h-0 min-w-0 flex-1 overflow-y-auto bg-white p-5"}>
        {error && (
          <div className="mb-6 p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
            {error}
          </div>
        )}
        {successMsg && (
          <div className="mb-6 p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold">
            {successMsg}
          </div>
        )}

        {/* 1. OVERVIEW TAB */}
        {tab === "overview" && (
          <CustomerOverviewPanel
            overview={overview}
            billingPlan={billingPlan}
            conversations={conversations}
            appointments={appointments}
            onAppointments={() => setTab("appointments")}
            onCalls={(channel = "all") => {
              setCallsChannel(channel);
              setTab("calls");
            }}
            onKnowledge={() => setTab("knowledge")}
            onAgent={() => setTab("agent")}
          />
        )}

        {/* 2. CALL & CONVERSATION HISTORY TAB */}
        {tab === "calls" && (() => {
          const phoneCount = conversations.filter((c) => c.channel === "phone").length;
          const whatsappCount = conversations.filter((c) => c.channel === "whatsapp").length;
          const webCount = conversations.filter((c) => c.channel === "web").length;
          const filteredConversations =
            callsChannel === "all"
              ? conversations
              : conversations.filter((c) => c.channel === callsChannel);
          const channelFilters: { id: "all" | Conversation["channel"]; label: string; count: number; dot?: string }[] = [
            { id: "all", label: "全部", count: conversations.length },
            { id: "phone", label: "電話通話", count: phoneCount, dot: "#20293B" },
            { id: "whatsapp", label: "WhatsApp 訊息", count: whatsappCount, dot: "#25B879" },
            { id: "web", label: "網頁對話", count: webCount, dot: "#0284C7" },
          ];
          const badgeMeta = (channel: Conversation["channel"]) => {
            if (channel === "phone") return { label: "電話", dot: "#20293B", chip: "bg-[#F0F3F8] text-[#20293B]" };
            if (channel === "whatsapp") return { label: "WhatsApp", dot: "#25B879", chip: "bg-[#E8F8F0] text-[#178A55]" };
            return { label: "網頁", dot: "#0284C7", chip: "bg-[#E0F2FE] text-[#0369A1]" };
          };

          return (
          <div className="space-y-6">
            <header className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h1 className="text-2xl font-extrabold tracking-tight">對話與通話紀錄</h1>
                <p className="text-xs text-[#52525B] mt-1">
                  分別檢視電話通話、WhatsApp 訊息及網頁對話詳情，包括查詢意向與對答摘錄。
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-[#E4E4E7] bg-[#F7F8FA] p-1">
                {channelFilters.map((f) => {
                  const active = callsChannel === f.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setCallsChannel(f.id)}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                        active ? "bg-[#20293B] text-white" : "text-[#52525B] hover:bg-white hover:text-[#09090B]"
                      }`}
                    >
                      {f.dot && (
                        <span
                          className="h-1.5 w-1.5 rounded-full"
                          style={{ background: active && f.id === "phone" ? "#FFFFFF" : f.dot }}
                        />
                      )}
                      <span>{f.label}</span>
                      <span className={`text-[11px] ${active ? "text-[#C5CDD8]" : "text-[#71717A]"}`}>
                        {f.count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </header>

            {filteredConversations.length === 0 ? (
              <div className="p-12 text-center rounded-2xl bg-white border border-[#E4E4E7]">
                <p className="text-sm font-semibold text-[#52525B]">
                  {conversations.length === 0 ? "暫無對話紀錄" : "此渠道暫無紀錄"}
                </p>
                <p className="text-xs text-[#71717A] mt-1">
                  {conversations.length === 0
                    ? "當有顧客透過電話、WhatsApp 或網站與 AI 接待互動時，完整記錄將顯示在此處。"
                    : "可切換上方「全部」或其他渠道標籤查看其他來源紀錄。"}
                </p>
              </div>
            ) : (
              <div className="rounded-2xl border border-[#E4E4E7] bg-white overflow-hidden shadow-stripe-sm">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#E4E4E7] bg-[#FAFAFA] font-bold text-[#52525B]">
                      <th className="p-4">時間</th>
                      <th className="p-4">渠道</th>
                      <th className="p-4">互動時長</th>
                      <th className="p-4">查詢意向</th>
                      <th className="p-4">對話摘錄</th>
                      <th className="p-4">狀態</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E4E4E7]">
                    {filteredConversations.map((c) => {
                      const badge = badgeMeta(c.channel);
                      return (
                      <tr key={c.id} className="hover:bg-[#FAFAFA]">
                        <td className="p-4 whitespace-nowrap text-[#71717A]">
                          {new Date(c.created_at).toLocaleString("zh-HK", {
                            month: "short",
                            day: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </td>
                        <td className="p-4 whitespace-nowrap">
                          <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${badge.chip}`}>
                            <span className="h-1.5 w-1.5 rounded-full" style={{ background: badge.dot }} />
                            {badge.label}
                          </span>
                        </td>
                        <td className="p-4 whitespace-nowrap">{c.duration_seconds} 秒</td>
                        <td className="p-4">
                          <span className="font-bold text-[#09090B]">
                            {c.detected_intent || "一般諮詢"}
                          </span>
                        </td>
                        <td className="p-4 max-w-xs text-[#52525B]">
                          {(() => {
                            const transcript = readOptionalTranscript(c);
                            const summaryExcerpt = c.summary.trim();
                            const legacyExcerpt = c.user_transcript.trim();
                            const firstTurnExcerpt =
                              transcript?.find((turn) => turn.message.trim())?.message.trim() ?? "";
                            const excerpt =
                              summaryExcerpt || legacyExcerpt || firstTurnExcerpt || "—";
                            return (
                              <details>
                                <summary className="cursor-pointer truncate">{excerpt}</summary>
                                <div className="mt-2 space-y-2 whitespace-normal break-words">
                                  {c.summary ? <p>{c.summary}</p> : null}
                                  {transcript ? (
                                    <ul className="space-y-1">
                                      {transcript.map((turn, index) => (
                                        <li key={`${c.id}-turn-${index}`}>
                                          {typeof turn.time_in_call_secs === "number"
                                            ? `[${turn.time_in_call_secs}s] ${turn.role}: ${turn.message}`
                                            : `${turn.role}: ${turn.message}`}
                                        </li>
                                      ))}
                                    </ul>
                                  ) : (
                                    <>
                                      {c.user_transcript ? <p>{c.user_transcript}</p> : null}
                                      {c.ai_reply ? <p>{c.ai_reply}</p> : null}
                                      {!c.summary && !c.user_transcript && !c.ai_reply ? <p>—</p> : null}
                                    </>
                                  )}
                                </div>
                              </details>
                            );
                          })()}
                        </td>
                        <td className="p-4">
                          <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-bold text-[11px]">
                            {c.status === "completed" ? "已完成" : c.status}
                          </span>
                        </td>
                      </tr>
                    );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
          );
        })()}

        {/* 3. APPOINTMENTS TAB */}
        {tab === "appointments" && (() => {
          const activeAppointments = appointments.filter((a) => a.status !== "completed");
          const completedAppointments = appointments.filter((a) => a.status === "completed");

          return (
            <div className="space-y-8">
              {/* SECTION A: 待處理 / 進行中預約 */}
              <div className="space-y-4">
                <header>
                  <h1 className="text-2xl font-extrabold tracking-tight">預約管理</h1>
                  <p className="text-xs text-[#52525B] mt-1">
                    查看網站提交的預約要求，確認或完成服務。完成後會自動移至下方「已完成記錄」。
                  </p>
                </header>

                {activeAppointments.length === 0 ? (
                  <div className="p-10 text-center rounded-2xl bg-white border border-[#E4E4E7]">
                    <p className="text-sm font-semibold text-[#52525B]">暫無待處理預約</p>
                    <p className="text-xs text-[#71717A] mt-1">新提交的預約要求會顯示喺呢度，由店員確認或安排。</p>
                  </div>
                ) : (
                  <div className="rounded-2xl border border-[#E4E4E7] bg-white overflow-hidden shadow-stripe-sm">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-[#E4E4E7] bg-[#FAFAFA] font-bold text-[#52525B]">
                          <th className="p-4">顧客姓名</th>
                          <th className="p-4">聯絡電話</th>
                          <th className="p-4">預約項目</th>
                          <th className="p-4">希望到訪時間（香港）</th>
                          <th className="p-4">狀態</th>
                          <th className="p-4 text-right">更改狀態</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E4E4E7]">
                        {activeAppointments.map((a) => (
                          <tr key={a.id} className="hover:bg-[#FAFAFA]">
                            <td className="p-4 font-extrabold text-[#09090B]">{a.customer_name}</td>
                            <td className="p-4 font-mono font-medium text-[#52525B]">
                              <a href={`tel:${a.customer_phone}`} className="hover:underline">
                                {a.customer_phone}
                              </a>
                            </td>
                            <td className="p-4 font-semibold">{a.service_name || "待確認項目"}</td>
                            <td className="p-4 whitespace-nowrap text-[#52525B]">
                              {new Date(a.appointment_time).toLocaleString("zh-HK", {
                                timeZone: "Asia/Hong_Kong",
                                month: "short",
                                day: "numeric",
                                weekday: "short",
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                              {a.preferred_time_window && <div className="mt-1 text-[11px]">偏好：{BEAUTY_WINDOWS[a.preferred_time_window].label}</div>}
                              {a.notes && <div className="mt-2 max-w-52 whitespace-pre-wrap text-[11px]">備註：{a.notes}</div>}
                            </td>
                            <td className="p-4">
                              <span
                                className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                                  a.status === "confirmed"
                                    ? "bg-emerald-100 text-emerald-800"
                                    : a.status === "cancelled" || a.status === "rejected"
                                    ? "bg-rose-100 text-rose-700"
                                    : "bg-amber-100 text-amber-800"
                                }`}
                              >
                                {a.status === "pending"
                                  ? "待確認"
                                  : a.status === "confirmed"
                                  ? "已確認"
                                  : a.status === "rejected"
                                  ? "已拒絕"
                                  : "已取消"}
                              </span>
                            </td>
                            <td className="p-4 text-right space-x-1.5 whitespace-nowrap">
                              {a.status === "pending" && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => handleUpdateAppointmentStatus(a.id, "confirmed")}
                                    disabled={busy === `appointment_${a.id}`}
                                    className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold disabled:opacity-50 transition-colors"
                                  >
                                    確認
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleUpdateAppointmentStatus(a.id, "rejected")}
                                    disabled={busy === `appointment_${a.id}`}
                                    className="px-2.5 py-1.5 rounded-lg border border-rose-200 text-rose-700 text-[11px] font-bold hover:bg-rose-50 disabled:opacity-50 transition-colors"
                                  >
                                    拒絕
                                  </button>
                                </>
                              )}
                              {a.status === "confirmed" && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => handleUpdateAppointmentStatus(a.id, "completed")}
                                    disabled={busy === `appointment_${a.id}`}
                                    className="px-2.5 py-1.5 rounded-lg bg-[#09090B] hover:bg-[#27272A] text-white text-[11px] font-bold disabled:opacity-50 transition-colors"
                                  >
                                    完成
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleUpdateAppointmentStatus(a.id, "cancelled")}
                                    disabled={busy === `appointment_${a.id}`}
                                    className="px-2.5 py-1.5 rounded-lg border border-[#E4E4E7] text-rose-600 text-[11px] font-bold hover:bg-rose-50 disabled:opacity-50 transition-colors"
                                  >
                                    取消
                                  </button>
                                </>
                              )}
                              {(a.status === "rejected" || a.status === "cancelled") && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => handleUpdateAppointmentStatus(a.id, "confirmed")}
                                    disabled={busy === `appointment_${a.id}`}
                                    className="px-2.5 py-1.5 rounded-lg border border-emerald-600 text-emerald-700 text-[11px] font-bold hover:bg-emerald-50 disabled:opacity-50 transition-colors"
                                  >
                                    返回確認
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteAppointment(a.id)}
                                    disabled={busy === `appointment_delete_${a.id}`}
                                    className="px-2.5 py-1.5 rounded-lg border border-rose-200 text-rose-700 text-[11px] font-bold hover:bg-rose-50 disabled:opacity-50 transition-colors"
                                  >
                                    刪除
                                  </button>
                                </>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* SECTION B: 已完成記錄 */}
              <div className="space-y-4 pt-4 border-t border-[#E4E4E7]">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-xl font-extrabold tracking-tight">已完成記錄</h2>
                    <p className="text-xs text-[#52525B] mt-0.5">
                      已完成服務的預約存檔。如需修改時段或按錯完成，可點擊「返回確認」退回上方；亦可點擊「刪除」。
                    </p>
                  </div>
                  <span className="text-xs font-semibold text-[#52525B] bg-slate-100 px-2.5 py-1 rounded-full">
                    共 {completedAppointments.length} 項
                  </span>
                </div>

                {completedAppointments.length === 0 ? (
                  <div className="p-8 text-center rounded-2xl bg-white border border-[#E4E4E7]">
                    <p className="text-xs text-[#71717A]">暫無已完成服務的記錄</p>
                  </div>
                ) : (
                  <div className="rounded-2xl border border-[#E4E4E7] bg-white overflow-hidden shadow-stripe-sm">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-[#E4E4E7] bg-[#FAFAFA] font-bold text-[#52525B]">
                          <th className="p-4">顧客姓名</th>
                          <th className="p-4">聯絡電話</th>
                          <th className="p-4">服務項目</th>
                          <th className="p-4">到訪時間（香港）</th>
                          <th className="p-4">狀態</th>
                          <th className="p-4 text-right">操作</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E4E4E7]">
                        {completedAppointments.map((a) => (
                          <tr key={a.id} className="hover:bg-[#FAFAFA]">
                            <td className="p-4 font-extrabold text-[#09090B]">{a.customer_name}</td>
                            <td className="p-4 font-mono font-medium text-[#52525B]">
                              <a href={`tel:${a.customer_phone}`} className="hover:underline">
                                {a.customer_phone}
                              </a>
                            </td>
                            <td className="p-4 font-semibold">{a.service_name || "護理項目"}</td>
                            <td className="p-4 whitespace-nowrap text-[#52525B]">
                              {new Date(a.appointment_time).toLocaleString("zh-HK", {
                                timeZone: "Asia/Hong_Kong",
                                month: "short",
                                day: "numeric",
                                weekday: "short",
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                              {a.preferred_time_window && <div className="mt-1 text-[11px]">偏好：{BEAUTY_WINDOWS[a.preferred_time_window].label}</div>}
                              {a.notes && <div className="mt-2 max-w-52 whitespace-pre-wrap text-[11px]">備註：{a.notes}</div>}
                            </td>
                            <td className="p-4">
                              <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-700">
                                已服務
                              </span>
                            </td>
                            <td className="p-4 text-right space-x-1.5 whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => handleUpdateAppointmentStatus(a.id, "confirmed")}
                                disabled={busy === `appointment_${a.id}`}
                                className="px-2.5 py-1.5 rounded-lg border border-emerald-600 text-emerald-700 text-[11px] font-bold hover:bg-emerald-50 disabled:opacity-50 transition-colors"
                              >
                                返回確認
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteAppointment(a.id)}
                                disabled={busy === `appointment_delete_${a.id}`}
                                className="px-2.5 py-1.5 rounded-lg border border-rose-200 text-rose-700 text-[11px] font-bold hover:bg-rose-50 disabled:opacity-50 transition-colors"
                              >
                                刪除
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          );
        })()}

        {/* KNOWLEDGE BASE TAB */}
        {tab === "knowledge" && (
          <div className="space-y-6">
            <header>
              <h1 className="text-2xl font-extrabold tracking-tight">知識庫及 FAQ</h1>
              <p className="mt-1 text-xs text-[#52525B]">管理商戶資料、服務價目及常見問題，通過驗證後自動同步至所屬 ElevenLabs AI 專員。</p>
            </header>

            <form onSubmit={handleAddKnowledge} className="space-y-4 rounded-2xl border border-[#E4E4E7] bg-white p-5 shadow-stripe-sm">
              <div>
                <h2 className="font-extrabold text-sm">新增知識</h2>
                <p className="mt-1 text-[11px] text-[#71717A]">支援純文字、FAQ、PDF 及 DOCX 文件，系統會自動檢查格式並同步。</p>
              </div>
              <div className="grid gap-3 sm:grid-cols-[1fr_180px]">
                <input
                  required maxLength={160} value={knowledgeTitle}
                  onChange={(event) => setKnowledgeTitle(event.target.value)}
                  placeholder="標題，例如：面部護理服務及價目"
                  className="w-full rounded-xl border border-[#E4E4E7] px-4 py-2.5 text-sm focus:border-[#09090B] focus:outline-none"
                />
                <select value={knowledgeType} onChange={(event) => setKnowledgeType(event.target.value as SourceType)} className="rounded-xl border border-[#E4E4E7] bg-white px-3 py-2.5 text-sm">
                  <option value="faq">常見問題 FAQ</option>
                  <option value="note">一般文字資料</option>
                </select>
              </div>
                <textarea
                required maxLength={200000} rows={5} value={knowledgeContent}
                onChange={(event) => setKnowledgeContent(event.target.value)}
                placeholder="輸入服務詳情、價錢、預約規則或問答內容…"
                className="w-full resize-y rounded-xl border border-[#E4E4E7] px-4 py-3 text-sm leading-relaxed focus:border-[#09090B] focus:outline-none"
              />
              <div className="flex items-center justify-between gap-3">
                <span className="text-[11px] text-[#71717A]">最多 200,000 字元 · 完整保留價錢、日期及條款原文</span>
                <button type="submit" disabled={busy === "knowledge_add"} className="rounded-xl bg-[#09090B] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#27272A] disabled:opacity-50">
                  {busy === "knowledge_add" ? "儲存並同步中…" : "新增並自動同步"}
                </button>
              </div>
            </form>

            <div className="flex flex-col gap-3 rounded-2xl border border-dashed border-[#D4D4D8] bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <DashboardIcon name="knowledge" className="mt-0.5 h-5 w-5 shrink-0 text-[#52525B]" />
                <div>
                  <h2 className="text-sm font-extrabold">上載 PDF 或 DOCX 文件</h2>
                  <p className="mt-1 text-[11px] text-[#71717A]">支援 .pdf 及 .docx 文件；每個檔案最多 10 MB，抽取後經安全檢查即自動同步。</p>
                </div>
              </div>
              <label className={`inline-flex cursor-pointer items-center justify-center rounded-xl border border-[#E4E4E7] px-4 py-2.5 text-xs font-bold hover:bg-[#FAFAFA] ${busy === "knowledge_upload" ? "pointer-events-none opacity-50" : ""}`}>
                {busy === "knowledge_upload" ? "正在解析及驗證…" : "選擇 PDF / DOCX 上載"}
                <input
                  type="file"
                  accept="application/pdf,.pdf,.docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                  className="sr-only"
                  disabled={busy === "knowledge_upload"}
                  onChange={handleUploadDocument}
                />
              </label>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-extrabold text-sm">已儲存內容</h2>
                <span className="text-[11px] text-[#71717A]">{knowledgeSources.length} 項</span>
              </div>
              {knowledgeSources.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[#D4D4D8] bg-white p-10 text-center">
                  <DashboardIcon name="knowledge" className="mx-auto h-8 w-8 text-[#A1A1AA]" />
                  <p className="mt-3 text-sm font-semibold text-[#52525B]">知識庫暫時未有內容</p>
                  <p className="mt-1 text-xs text-[#71717A]">新增 FAQ 或上載 PDF / DOCX 後，系統會自動同步至 ElevenLabs AI 專員。</p>
                </div>
              ) : knowledgeSources.map((source) => {
                const statusMeta = (() => {
                  switch (source.status) {
                    case "synced": return { label: "已同步", cls: "bg-[#E8F8F0] text-[#178A55]" };
                    case "indexing": return { label: `建立索引中${source.rag_progress ? ` (${Math.round(source.rag_progress)}%)` : ""}`, cls: "bg-[#E3EDFC] text-[#2563EB]" };
                    case "syncing": return { label: "同步中", cls: "bg-[#E3EDFC] text-[#2563EB]" };
                    case "processing": return { label: "處理中", cls: "bg-slate-100 text-[#20293B]" };
                    case "review_required": return { label: "需要審核", cls: "bg-amber-50 text-amber-800" };
                    case "failed": return { label: "同步失敗", cls: "bg-rose-50 text-rose-700" };
                    default: return { label: "待處理", cls: "bg-slate-100 text-[#52525B]" };
                  }
                })();
                const typeLabel = source.source_type === "pdf" ? "PDF" : source.source_type === "docx" ? "DOCX" : source.source_type === "faq" ? "FAQ" : "文字資料";
                const versions = Array.isArray(source.versions) ? source.versions : [];
                const publishedVersion = versions.find((v) => v.id === source.published_version_id);

                return (
                <article key={source.id} className={`rounded-2xl border bg-white p-5 shadow-stripe-sm ${source.is_active ? "border-[#E4E4E7]" : "border-dashed border-[#D4D4D8] opacity-75"}`}>
                  {editingKnowledge?.id === source.id ? (
                    <div className="space-y-3">
                      <input value={editingKnowledge.title} onChange={(event) => setEditingKnowledge({ ...editingKnowledge, title: event.target.value })} className="w-full rounded-lg border border-[#E4E4E7] px-3 py-2 text-sm" />
                      <textarea rows={6} maxLength={200000} value={editingKnowledge.content} onChange={(event) => setEditingKnowledge({ ...editingKnowledge, content: event.target.value })} className="w-full rounded-lg border border-[#E4E4E7] px-3 py-2 text-sm leading-relaxed" />
                      <div className="flex justify-end gap-2">
                        <button type="button" onClick={() => setEditingKnowledge(null)} className="rounded-lg border border-[#E4E4E7] px-3 py-2 text-xs font-semibold">取消</button>
                        <button type="button" onClick={handleSaveKnowledge} disabled={busy === "knowledge_save"} className="rounded-lg bg-[#09090B] px-3 py-2 text-xs font-bold text-white disabled:opacity-50">{busy === "knowledge_save" ? "儲存中…" : "儲存新版本並同步"}</button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="font-bold text-sm">{source.title}</h3>
                            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-[#52525B]">{typeLabel}</span>
                            <span className="rounded-full bg-[#F0F3F8] px-2 py-0.5 text-[10px] font-semibold text-[#20293B]">v{source.current_version_number ?? 1}</span>
                            <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${statusMeta.cls}`}>{statusMeta.label}</span>
                            {!source.is_active && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-500">已停用</span>}
                          </div>

                          {publishedVersion && source.published_version_id !== source.latest_version_id && (
                            <p className="mt-1.5 text-[11px] text-[#2563EB]">
                              目前 AI 線上仍採用已驗證的 v{publishedVersion.version_number}，新版本完成同步後才會自動切換。
                            </p>
                          )}

                          {Array.isArray(source.flags) && source.flags.length > 0 && (
                            <div className="mt-2 flex flex-wrap gap-1.5">
                              {source.flags.map((flag, idx) => (
                                <span key={`${source.id}-flag-${idx}`} className="rounded-md bg-amber-50 border border-amber-200 px-2 py-0.5 text-[10px] font-semibold text-amber-800" title={flag.detail}>
                                  {flag.label}
                                </span>
                              ))}
                            </div>
                          )}

                          {source.last_error && (
                            <div className="mt-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] font-medium text-rose-700">
                              {source.last_error}
                            </div>
                          )}

                          <p className="mt-2 whitespace-pre-wrap text-xs leading-relaxed text-[#52525B]">{source.content.length > 700 ? `${source.content.slice(0, 700)}…` : source.content}</p>

                          {versions.length > 1 && (
                            <details className="mt-3 text-[11px] text-[#657084]">
                              <summary className="cursor-pointer font-semibold hover:text-[#20293B]">版本與回滾（共 {versions.length} 個版本）</summary>
                              <ul className="mt-2 space-y-1.5 rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] p-2.5">
                                {versions.map((ver) => (
                                  <li key={ver.id} className="flex flex-wrap items-center justify-between gap-2">
                                    <span>
                                      <strong className="text-[#20293B]">v{ver.version_number}</strong> · {new Date(ver.created_at).toLocaleString("zh-HK", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                                      {ver.id === source.published_version_id ? " · 線上運行中" : ""}
                                      {ver.approval_status === "pending_review" ? " · 待審核" : ver.approval_status === "rejected" ? " · 已退回" : ""}
                                    </span>
                                    {(ver.approval_status === "auto_approved" || ver.approval_status === "approved") && ver.id !== source.published_version_id && (
                                      <button
                                        type="button"
                                        disabled={busy === `knowledge_rollback_${ver.id}`}
                                        onClick={() => handleRollbackKnowledge(source.id, ver.id)}
                                        className="rounded border border-[#E4E4E7] bg-white px-2 py-0.5 text-[10px] font-semibold text-[#20293B] hover:bg-[#F0F3F8]"
                                      >
                                        {busy === `knowledge_rollback_${ver.id}` ? "回滾中…" : "回滾至此版本"}
                                      </button>
                                    )}
                                  </li>
                                ))}
                              </ul>
                            </details>
                          )}
                        </div>
                      </div>
                      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#F4F4F5] pt-3">
                        <span className="text-[11px] text-[#71717A]">
                          {source.last_synced_at ? `上次同步：${new Date(source.last_synced_at).toLocaleString("zh-HK")}` : "尚未完成同步"}
                        </span>
                        <div className="flex flex-wrap gap-2">
                          {source.status === "failed" && source.approval_status !== "rejected" && (
                            <button
                              type="button"
                              disabled={busy === `knowledge_retry_${source.id}`}
                              onClick={() => handleRetryKnowledge(source.id)}
                              className="rounded-lg border border-[#2563EB] px-3 py-2 text-[11px] font-semibold text-[#2563EB] hover:bg-[#E3EDFC]"
                            >
                              {busy === `knowledge_retry_${source.id}` ? "重試中…" : "重試同步"}
                            </button>
                          )}
                          <button type="button" onClick={() => handleToggleKnowledge(source)} className="rounded-lg border border-[#E4E4E7] px-3 py-2 text-[11px] font-semibold">{source.is_active ? "停用" : "重新啟用"}</button>
                          <button type="button" onClick={() => setEditingKnowledge({ id: source.id, title: source.title, content: source.content })} className="rounded-lg border border-[#E4E4E7] px-3 py-2 text-[11px] font-semibold">編輯</button>
                          <button type="button" onClick={() => handleDeleteKnowledge(source.id)} className="rounded-lg border border-rose-200 px-3 py-2 text-[11px] font-semibold text-rose-700">刪除</button>
                        </div>
                      </div>
                    </>
                  )}
                </article>
                );
              })}
            </div>
          </div>
        )}

        {/* 4. BUSINESS PROFILE TAB */}
        {tab === "profile" && (
          <div className="space-y-6">
            <header>
              <h1 className="text-2xl font-extrabold tracking-tight">商戶基本資料</h1>
              <p className="text-xs text-[#52525B] mt-1">
                更新門市地址與營業時間，AI 語音專員會在回答顧客時自動引用此處資訊。
              </p>
            </header>

            <div className="p-6 rounded-3xl bg-white border border-[#E4E4E7] shadow-stripe-sm max-w-2xl">
              <form onSubmit={handleSaveProfile} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-[#52525B] mb-1">商戶名稱</label>
                  <input
                    type="text"
                    required
                    value={profName}
                    onChange={(e) => setProfName(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl border border-[#E4E4E7] text-xs focus:outline-none focus:border-[#09090B]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-[#52525B] mb-1">門市電話</label>
                    <input
                      type="text"
                      value={profPhone}
                      onChange={(e) => setProfPhone(e.target.value)}
                      className="w-full px-4 py-2.5 rounded-xl border border-[#E4E4E7] text-xs focus:outline-none focus:border-[#09090B]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#52525B] mb-1">聯絡電郵</label>
                    <input
                      type="email"
                      value={profEmail}
                      onChange={(e) => setProfEmail(e.target.value)}
                      className="w-full px-4 py-2.5 rounded-xl border border-[#E4E4E7] text-xs focus:outline-none focus:border-[#09090B]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#52525B] mb-1">店舖營業地址</label>
                  <input
                    type="text"
                    value={profAddress}
                    onChange={(e) => setProfAddress(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl border border-[#E4E4E7] text-xs focus:outline-none focus:border-[#09090B]"
                  />
                </div>

                <div className="pt-2 border-t border-[#E4E4E7]">
                  <div className="font-extrabold text-xs text-[#09090B] mb-3">門市營業時間設定</div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs text-[#52525B] mb-1">星期一至五</label>
                      <input
                        type="text"
                        placeholder="10:00 - 20:00"
                        value={profMonFri}
                        onChange={(e) => setProfMonFri(e.target.value)}
                        className="w-full px-4 py-2.5 rounded-xl border border-[#E4E4E7] text-xs focus:outline-none focus:border-[#09090B]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-[#52525B] mb-1">星期六、日及公眾假期</label>
                      <input
                        type="text"
                        placeholder="11:00 - 19:00"
                        value={profSatSun}
                        onChange={(e) => setProfSatSun(e.target.value)}
                        className="w-full px-4 py-2.5 rounded-xl border border-[#E4E4E7] text-xs focus:outline-none focus:border-[#09090B]"
                      />
                    </div>
                  </div>
                </div>

                <div className="pt-4 flex justify-end">
                  <button
                    type="submit"
                    disabled={busy === "save_prof"}
                    className="px-5 py-2.5 rounded-xl bg-[#09090B] hover:bg-[#27272A] text-white text-xs font-bold transition-colors disabled:opacity-50"
                  >
                    {busy === "save_prof" ? "儲存中…" : "儲存營業資料"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {tab === "agent" && (
          <CustomerAgentPanel
            initialRequestId={focusRequestId}
            onRequestHandled={clearFocusRequest}
          />
        )}

        {tab === "messages" && (
          <MessageInboxPanel
            apiPath="/api/platform/customer/messages"
            initialMessageId={focusMessageId}
            onMessageHandled={clearFocusMessage}
            onCountsChange={handleMessageCounts}
          />
        )}

        {whatsappTextInboxEnabled && tab === "whatsapp" && (
          <WhatsAppInboxPanel
            initialConversationId={focusWhatsAppId}
            onConversationHandled={clearFocusWhatsApp}
            onCountsChange={handleWhatsAppCounts}
          />
        )}
      </main>
      </div>
    </div>
  );
}
