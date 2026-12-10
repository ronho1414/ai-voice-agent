"use client";

import { useEffect, useState, type FormEvent } from "react";
import "./lower.css";
import { FeatureArt } from "./FeatureArt";
import { PRICING_PLANS, DEPLOYMENT_FEE_SPEC } from "@/lib/pricing/catalog";

const sectors = [
  ["零售電商","想買份生日禮物，今日拎唔拎到？","銅鑼灣店有現貨。我開個禮盒頁畀你睇，落單嗰陣揀門市自取就得。"],
  ["醫療診所","今晚收工之後仲睇唔睇到醫生？","門診今晚開到八點。七點半仲有位，要唔要幫你約？"],
  ["地產代理","呢個兩房有冇平面圖？星期日想睇樓。","我開咗平面圖畀你睇。星期日你想約幾點？我幫你留低時間，等經紀覆你。"],
  ["醫療美容","第一次做補濕護理幾錢？","新客試做價係 $980，包埋皮膚分析。想唔想睇吓邊間分店有位？"],
  ["教育培訓","小三英文班可唔可以試堂？","可以呀，星期六朝早十點有免費試堂。我帶你去報名頁，好唔好？"],
  ["旅遊酒店","我班機好夜先到，仲可唔可以入住？","可以，前台通宵有人。你預計幾點到？我幫你通知當值同事。"],
];

const weeks = [
  ["梳理客人常問嘅問題","同你睇一次網站、價目表同預約流程，定好邊啲查詢要交畀同事。"],
  ["設定聲線同知識庫","匯入公司資料，調校三語發音，再接駁你揀嘅網頁導航或預約功能。"],
  ["試用、驗收再上線","用真實場景試問。你滿意先接入網站，我哋會教團隊用後台。"],
];

function Industries() {
  const [active, select] = useState(0);
  const [sector, question, reply] = sectors[active];
  const [source, detail, outcome] = [
    ["門市庫存", "銅鑼灣店 · 禮盒有現貨", "已開啟禮盒頁，可揀門市自取"],
    ["門診時間表", "今晚 7:30 · 仲有位", "已提供時段，等客人確認"],
    ["樓盤資料", "兩房單位 · 平面圖", "已開啟平面圖，等客人揀睇樓時間"],
    ["療程價目表", "新客補濕護理 · $980", "已解答收費同療程內容"],
    ["課程時間表", "小三英文 · 星期六 10:00", "已提供免費試堂時段"],
    ["入住安排", "前台 · 24 小時有人", "已確認可以深夜入住"],
  ][active];
  return <section id="use-cases">
    <h2>你嘅行業，<wbr/>專屬嘅 AI 接待體驗</h2>
    <div className="sector-list" role="group" aria-label="揀行業">
      {sectors.map(([label], i) => <button type="button" key={label}
        aria-pressed={i === active} onClick={() => select(i)}>{label}</button>)}
    </div>
    <div className="sector-stage" aria-live="polite">
      <div className="sector-stack" key={sector}>
        <div className="sector-chat">
          <small>{sector} · 對話示範</small>
          <blockquote>{question}</blockquote>
          <div><strong>Orai</strong>　{reply}</div>
        </div>
        <div className="sector-check"><small>已核對{source}</small>{detail}</div>
        <div className="sector-result"><b aria-hidden="true">✓</b>{outcome}</div>
      </div>
    </div>
    <button type="button" className="story-action" onClick={() => document.getElementById("demo-booking-form")?.scrollIntoView()}>預約免費示範 <b aria-hidden="true">↓</b></button>
  </section>;
}

const whatsapp = "https://wa.me/85252922380?text=";
const sampleLink = whatsapp + encodeURIComponent("你好，我想索取我公司網站嘅語音試聽。公司網站：");
const emailLink = "mailto:info@oraiservice.com?subject=" + encodeURIComponent("預約 Orai 語音 Demo");

const PLAN_LABELS: Record<string, string> = {
  ...Object.fromEntries(
    PRICING_PLANS.map((plan) => [
      plan.id,
      `${plan.name["zh-HK"]}（${plan.positioning["zh-HK"]} · 品牌推出優惠 HK$${plan.launchOfferMonthlyHkd.toLocaleString("en-US")} / 月）`,
    ]),
  ),
  custom: "獨立商業報價 / Concierge 企業方案",
};

function ConsultationFormSection() {
  const [selectedPlan, setSelectedPlan] = useState<string>("");
  const [contractMonths, setContractMonths] = useState<string>("3");
  const [companyName, setCompanyName] = useState<string>("");
  const [contactPerson, setContactPerson] = useState<string>("");
  const [contactPhone, setContactPhone] = useState<string>("");
  const [websiteUrl, setWebsiteUrl] = useState<string>("");
  const [notes, setNotes] = useState<string>("");
  const [requestVoiceSample, setRequestVoiceSample] = useState<boolean>(false);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [submitError, setSubmitError] = useState<string>("");
  const [submittedRecordId, setSubmittedRecordId] = useState<string>("");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const planParam = params.get("plan")?.trim().toLowerCase();
    if (planParam && planParam in PLAN_LABELS) {
      setSelectedPlan(planParam);
    }

    const onSelectPlan = (event: Event) => {
      const detail = (event as CustomEvent<{ planId?: string }>).detail;
      if (detail?.planId) {
        setSelectedPlan(detail.planId);
        setSubmittedRecordId("");
        setSubmitError("");
      }
    };
    window.addEventListener("orai:select-plan", onSelectPlan);
    return () => window.removeEventListener("orai:select-plan", onSelectPlan);
  }, []);

  const planSuffix = selectedPlan ? `\n意向方案：${PLAN_LABELS[selectedPlan] ?? selectedPlan}（首次合約期 ${contractMonths} 個月）` : "";
  const dynamicDemoLink = whatsapp + encodeURIComponent(`你好，我想預約 Orai 免費諮詢。公司網站：${planSuffix}`);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitError("");
    setSubmitting(true);
    const fd = new FormData(event.currentTarget);
    const payloadPlan = String(fd.get("selectedPlan") ?? selectedPlan ?? "").trim();
    const payloadMonths = Number(fd.get("initialContractMonths") ?? contractMonths) || 3;
    const payloadCompany = String(fd.get("companyName") ?? companyName).trim();
    const payloadPerson = String(fd.get("contactPerson") ?? contactPerson).trim();
    const payloadPhone = String(fd.get("contactPhone") ?? contactPhone).trim();
    const payloadWebsite = String(fd.get("websiteUrl") ?? websiteUrl).trim();
    const payloadNotes = String(fd.get("notes") ?? notes).trim();
    const sampleEl = document.getElementById("request-voice-sample") as HTMLInputElement | null;
    const payloadSample = sampleEl ? sampleEl.checked : requestVoiceSample;
    setSelectedPlan(payloadPlan);
    setContractMonths(String(payloadMonths));
    try {
      const res = await fetch("/api/public/consultations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          selectedPlan: payloadPlan || null,
          initialContractMonths: payloadMonths,
          companyName: payloadCompany,
          contactPerson: payloadPerson,
          contactPhone: payloadPhone,
          websiteUrl: payloadWebsite,
          requestVoiceSample: payloadSample,
          notes: payloadNotes,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setSubmitError(typeof data?.error === "string" ? data.error : "提交失敗，請直接透過 WhatsApp 或電郵聯絡我們。");
        return;
      }
      setSubmittedRecordId(typeof data?.id === "string" ? data.id : "received");
    } catch {
      setSubmitError("暫時未能連線提交，請改用下方 WhatsApp 或電郵聯絡我們。");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section id="demo-booking-form">
      <div id="contact-form">
        <header>
          <div>
            <h2>預約免費諮詢，<br />用你嘅網站試聽 Orai</h2>
            <p>
              留低公司聯絡資料或意向方案，ORAI 團隊會按你嘅業務流程、語音及文字查詢量安排專屬評估（首次部署費 HK${DEPLOYMENT_FEE_SPEC.startingFeeHkd.toLocaleString("en-US")} 起，最低合約期 3 個月）。
            </p>
          </div>
          <div id="demo-contact-options" className="flex flex-col items-start gap-2 pt-1">
            <a className="story-action" href={dynamicDemoLink} target="_blank" rel="noopener noreferrer">
              用 WhatsApp 預約免費諮詢 <span aria-hidden="true">↗</span>
            </a>
            <div className="mt-2 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-[#52525b]">
              <a className="inline-flex min-h-10 items-center underline underline-offset-4" href={sampleLink} target="_blank" rel="noopener noreferrer">
                索取語音試聽
              </a>
              <a className="inline-flex min-h-10 items-center underline underline-offset-4" href={emailLink}>
                用電郵預約（info@oraiservice.com）
              </a>
            </div>
          </div>
        </header>

        <div className="story-frame">
          <div className="story-form">
            <div
              id="selected-addon-banner"
              className="mb-5 hidden items-center rounded-xl border border-[#d9d9e0] bg-white px-4 py-2.5 text-sm font-medium text-[#18181b]"
            >
              <span id="selected-addon-banner-text" />
            </div>

            {submittedRecordId ? (
              <div id="lead-form-success" className="rounded-2xl border border-[#d9d9e0] bg-white p-6 text-[#151519]">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#52525b]">已收到諮詢預約</p>
                <h3 className="mt-2 text-xl font-semibold">多謝你，我哋已經記錄你嘅方案諮詢申請。</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#52525b]">
                  {selectedPlan
                    ? `你選擇嘅意向方案為「${PLAN_LABELS[selectedPlan] ?? selectedPlan}」（首次合約期參考：${contractMonths} 個月）。顧問同事會盡快透過電話或 WhatsApp 聯絡你。`
                    : "顧問同事會盡快透過電話或 WhatsApp 聯絡你，確認業務需求同部署細節。"}
                </p>
                <div className="mt-5 flex flex-wrap gap-3">
                  <a
                    href={dynamicDemoLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-11 items-center rounded-full bg-[#17171c] px-5 text-sm font-semibold text-white"
                  >
                    即時 WhatsApp 跟進 ↗
                  </a>
                  <button
                    type="button"
                    onClick={() => setSubmittedRecordId("")}
                    className="inline-flex min-h-11 items-center rounded-full border border-[#d4d4dc] bg-white px-5 text-sm font-semibold text-[#17171c]"
                  >
                    修改或再遞交資料
                  </button>
                </div>
              </div>
            ) : (
              <form id="lead-form" onSubmit={handleSubmit} className="grid gap-5">
                <div className="grid gap-4 md:grid-cols-2">
                  <label className="flex flex-col gap-1.5 text-sm font-medium text-[#18181b]">
                    <span>意向方案</span>
                    <select
                      id="selected-plan"
                      name="selectedPlan"
                      value={selectedPlan}
                      onChange={(e) => setSelectedPlan(e.target.value)}
                      className="min-h-11 rounded-xl border border-[#d4d4dc] bg-white px-3.5 text-sm text-[#151519]"
                    >
                      <option value="">請選擇方案（可選，或由顧問評估）</option>
                      {PRICING_PLANS.map((plan) => (
                        <option key={plan.id} value={plan.id}>
                          {plan.name["zh-HK"]}（品牌推出優惠 HK${plan.launchOfferMonthlyHkd.toLocaleString("en-US")}/月）
                        </option>
                      ))}
                      <option value="custom">需要獨立商業報價 / 客製工作流</option>
                    </select>
                  </label>

                  <label className="flex flex-col gap-1.5 text-sm font-medium text-[#18181b]">
                    <span>首次合約期參考</span>
                    <select
                      id="contract-term"
                      name="initialContractMonths"
                      value={contractMonths}
                      onChange={(e) => setContractMonths(e.target.value)}
                      className="min-h-11 rounded-xl border border-[#d4d4dc] bg-white px-3.5 text-sm text-[#151519]"
                    >
                      <option value="3">3 個月（最低合約期）</option>
                      <option value="6">6 個月（於首次合約期內延續推出優惠月費）</option>
                      <option value="12">12 個月（於首次合約期內保留推出優惠月費）</option>
                    </select>
                  </label>
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  <label className="flex flex-col gap-1.5 text-sm font-medium text-[#18181b]">
                    <span>公司 / 品牌名稱 *</span>
                    <input
                      id="company-name"
                      name="companyName"
                      type="text"
                      required
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      placeholder="例：明德綜合診所 / 星耀貿易"
                      className="min-h-11 rounded-xl border border-[#d4d4dc] bg-white px-3.5 text-sm text-[#151519]"
                    />
                  </label>

                  <label className="flex flex-col gap-1.5 text-sm font-medium text-[#18181b]">
                    <span>聯絡人姓名 *</span>
                    <input
                      id="contact-person"
                      name="contactPerson"
                      type="text"
                      required
                      value={contactPerson}
                      onChange={(e) => setContactPerson(e.target.value)}
                      placeholder="請輸入閣下稱呼"
                      className="min-h-11 rounded-xl border border-[#d4d4dc] bg-white px-3.5 text-sm text-[#151519]"
                    />
                  </label>
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  <label className="flex flex-col gap-1.5 text-sm font-medium text-[#18181b]">
                    <span>聯絡電話 / WhatsApp *</span>
                    <input
                      id="contact-phone"
                      name="contactPhone"
                      type="tel"
                      required
                      value={contactPhone}
                      onChange={(e) => setContactPhone(e.target.value)}
                      placeholder="+852 9XXX XXXX"
                      className="min-h-11 rounded-xl border border-[#d4d4dc] bg-white px-3.5 text-sm text-[#151519]"
                    />
                  </label>

                  <label className="flex flex-col gap-1.5 text-sm font-medium text-[#18181b]">
                    <span>公司網站網址 *</span>
                    <input
                      id="website-url"
                      name="websiteUrl"
                      type="url"
                      required
                      value={websiteUrl}
                      onChange={(e) => setWebsiteUrl(e.target.value)}
                      placeholder="https://www.yourcompany.hk"
                      className="min-h-11 rounded-xl border border-[#d4d4dc] bg-white px-3.5 text-sm text-[#151519]"
                    />
                  </label>
                </div>

                <label className="flex flex-col gap-1.5 text-sm font-medium text-[#18181b]">
                  <span>補充需求（如每月大概來電／WhatsApp 查詢量、分店數量或預約系統整合）</span>
                  <textarea
                    id="consultation-notes"
                    name="notes"
                    rows={3}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="選填，方便顧問事先準備報價及部署建議"
                    className="rounded-xl border border-[#d4d4dc] bg-white px-3.5 py-2.5 text-sm text-[#151519]"
                  />
                </label>

                <label className="inline-flex cursor-pointer items-center gap-2.5 text-sm text-[#3f3f46]">
                  <input
                    id="request-voice-sample"
                    name="requestVoiceSample"
                    type="checkbox"
                    checked={requestVoiceSample}
                    onChange={(e) => setRequestVoiceSample(e.target.checked)}
                    className="h-4 w-4 rounded border-[#d4d4dc]"
                  />
                  <span>希望同時安排網站專屬三語 AI 語音試聽示範</span>
                </label>

                {submitError ? (
                  <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-900">
                    {submitError}
                  </p>
                ) : null}

                <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#e4e4ea] pt-4">
                  <p className="text-xs leading-relaxed text-[#52525b]">
                    預約諮詢不代表立即扣費。最終方案、部署費及商業合約條款將由顧問以正式書面報價確認。
                  </p>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex min-h-11 items-center rounded-full bg-[#17171c] px-6 text-sm font-semibold text-white transition hover:bg-[#2a2a33] disabled:opacity-60"
                  >
                    {submitting ? "正在提交預約..." : "提交預約免費諮詢 →"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

export function HomeLower() {
  return <div className="orai-story">
    <Industries />
    <section aria-label="服務標準" className="story-pair">
      <article><FeatureArt language/><h2>支援廣東話、普通話、英語，中英夾雜</h2>
        <p>Orai 全天候用廣東話、普通話同英文接聽。客人夾住英文問，AI 都會跟住話題，用同一把聲接住答。</p></article>
      <article><FeatureArt/><h2>報價有根據，特例有人跟</h2>
        <p>價錢同條款跟返你提供嘅資料。客人有特別要求，Orai 會記低重點，交畀你嘅同事跟進。</p></article>
    </section>
    <section id="onboarding-timeline-about" className="story-plan">
      <div><h2>由準備到上線，<br/>一般要三星期</h2>
      <p>實際時間視乎資料準備同系統接駁，<br/>第一星期會同你確認。</p></div>
      <ol>{weeks.map(([title, detail], i) => <li key={title}><small>第 {i+1} 週</small><div><h3>{title}</h3><p>{detail}</p></div></li>)}</ol>
    </section>
    <ConsultationFormSection />
  </div>;
}
