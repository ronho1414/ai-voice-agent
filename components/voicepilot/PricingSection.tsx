"use client";

import { useState } from "react";
import {
  buildPricingJsonLd,
  DEPLOYMENT_FEE_SPEC,
  getLaunchPromotionConfig,
  OVERAGE_RATES,
  PLAN_COMPARISON_ROWS,
  PRICING_FAQS,
  PRICING_PLANS,
  PRICING_SECTION_COPY,
  SHARED_INCLUDED_FEATURES,
  type CommercialLocale,
  type PlanComparisonCell,
  type PlanId,
  type SharedFeatureId,
} from "@/lib/pricing/catalog";
import { OFFICIAL_SITE_URL } from "@/lib/site";
import "./pricing.css";

const LOCALE_LABELS: Record<CommercialLocale, string> = {
  "zh-HK": "繁體中文",
  "zh-CN": "简体中文",
  en: "English",
};

function formatHkd(amount: number): string {
  return `HK$${amount.toLocaleString("en-US")}`;
}

function PlanIcon({ planId }: { planId: PlanId }) {
  const strokeProps = {
    width: 24,
    height: 24,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.75,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true as const,
  };

  if (planId === "starter") {
    return (
      <svg {...strokeProps}>
        <path d="M9 18h6" />
        <path d="M10 21h4" />
        <path d="M15.09 14c.18-.98.65-1.74 1.41-2.5A4.65 4.65 0 0 0 18 8 6 6 0 0 0 6 8c0 1 .23 2.23 1.5 3.5A4.61 4.61 0 0 1 8.91 14" />
        <path d="M12 8v3" />
      </svg>
    );
  }

  if (planId === "growth") {
    return (
      <svg {...strokeProps}>
        <path d="m12 3 9 4.5-9 4.5-9-4.5Z" />
        <path d="m3 12 9 4.5 9-4.5" />
        <path d="m3 16.5 9 4.5 9-4.5" />
      </svg>
    );
  }

  return (
    <svg {...strokeProps}>
      <path d="M12 2 7 4.8v5.4L12 13l5-2.8V4.8Z" />
      <path d="m7 10.2-5 2.8v5.4L7 21.2l5-2.8" />
      <path d="m17 10.2 5 2.8v5.4l-5 2.8-5-2.8V13" />
      <path d="M12 7.5V13" />
    </svg>
  );
}

function SpecIcon({ kind }: { kind: "voice" | "text" | "language" | "channel" | "config" }) {
  const props = {
    width: 16,
    height: 16,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true as const,
  };

  if (kind === "voice") {
    return (
      <svg {...props}>
        <path d="M4 10v4" />
        <path d="M8 7v10" />
        <path d="M12 4v16" />
        <path d="M16 7v10" />
        <path d="M20 10v4" />
      </svg>
    );
  }
  if (kind === "text") {
    return (
      <svg {...props}>
        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
        <path d="M8 9h8" />
        <path d="M8 13h5" />
      </svg>
    );
  }
  if (kind === "language") {
    return (
      <svg {...props}>
        <path d="m5 8 6 6" />
        <path d="m4 14 6-6 2-3" />
        <path d="M2 5h12" />
        <path d="M7 2h1" />
        <path d="m22 22-5-10-5 10" />
        <path d="M14 18h6" />
      </svg>
    );
  }
  if (kind === "channel") {
    return (
      <svg {...props}>
        <circle cx="12" cy="12" r="9" />
        <path d="M3.6 9h16.8" />
        <path d="M3.6 15h16.8" />
        <path d="M12 3a13.5 13.5 0 0 0 0 18" />
        <path d="M12 3a13.5 13.5 0 0 1 0 18" />
      </svg>
    );
  }
  return (
    <svg {...props}>
      <path d="M4 21v-7" />
      <path d="M4 10V3" />
      <path d="M12 21v-9" />
      <path d="M12 8V3" />
      <path d="M20 21v-5" />
      <path d="M20 12V3" />
      <path d="M2 14h4" />
      <path d="M10 8h4" />
      <path d="M18 16h4" />
    </svg>
  );
}

function SharedFeatureIcon({ id }: { id: SharedFeatureId }) {
  const props = {
    width: 20,
    height: 20,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.75,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true as const,
  };

  if (id === "ai_24_7") {
    return (
      <svg {...props}>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 2" />
      </svg>
    );
  }
  if (id === "website_assistant") {
    return (
      <svg {...props}>
        <circle cx="12" cy="12" r="9" />
        <path d="M3 12h18" />
        <path d="M12 3a14 14 0 0 1 0 18" />
        <path d="M12 3a14 14 0 0 0 0 18" />
      </svg>
    );
  }
  if (id === "dedicated_config") {
    return (
      <svg {...props}>
        <rect x="4" y="6" width="16" height="12" rx="3" />
        <path d="M12 3v3" />
        <path d="M9 12h.01" />
        <path d="M15 12h.01" />
        <path d="M9 15h6" />
      </svg>
    );
  }
  if (id === "enterprise_kb") {
    return (
      <svg {...props}>
        <path d="M2 4h7a3 3 0 0 1 3 3v13a2 2 0 0 0-2-2H2Z" />
        <path d="M22 4h-7a3 3 0 0 0-3 3v13a2 2 0 0 1 2-2h8Z" />
      </svg>
    );
  }
  if (id === "merchant_dashboard") {
    return (
      <svg {...props}>
        <rect x="3" y="3" width="8" height="8" rx="1.5" />
        <rect x="13" y="3" width="8" height="8" rx="1.5" />
        <rect x="3" y="13" width="8" height="8" rx="1.5" />
        <rect x="13" y="13" width="8" height="8" rx="1.5" />
      </svg>
    );
  }
  return (
    <svg {...props}>
      <path d="M4 14v-2a8 8 0 0 1 16 0v2" />
      <rect x="3" y="13" width="4" height="6" rx="1.5" />
      <rect x="17" y="13" width="4" height="6" rx="1.5" />
      <path d="M17 19a4 4 0 0 1-4 3h-2" />
    </svg>
  );
}

function ComparisonCellView({ cell, locale }: { cell: PlanComparisonCell; locale: CommercialLocale }) {
  return (
    <span className="orai-cell-flex">
      {cell.type === "check" ? <span className="orai-cell-check" aria-hidden="true">✓</span> : null}
      {cell.type === "cross" ? <span className="orai-cell-cross" aria-hidden="true">—</span> : null}
      {cell.type === "conditional" ? <span className="orai-cell-cond" aria-hidden="true">•</span> : null}
      <span>{cell.text[locale]}</span>
    </span>
  );
}

export function PricingSection() {
  const [locale, setLocale] = useState<CommercialLocale>("zh-HK");
  const [openFaqId, setOpenFaqId] = useState<string | null>(PRICING_FAQS[0]?.id ?? null);
  const promo = getLaunchPromotionConfig();
  const jsonLd = buildPricingJsonLd(OFFICIAL_SITE_URL);

  function selectPlanForConsultation(planId: PlanId | "custom") {
    if (typeof window === "undefined") return;
    const selectEl = document.getElementById("selected-plan") as HTMLSelectElement | null;
    if (selectEl) {
      selectEl.value = planId;
      selectEl.dispatchEvent(new Event("change", { bubbles: true }));
    }
    window.dispatchEvent(new CustomEvent("orai:select-plan", { detail: { planId } }));
    if (typeof window.navigateToPage === "function") {
      window.navigateToPage("home", { sectionId: "demo-booking-form" });
    } else {
      document.getElementById("demo-booking-form")?.scrollIntoView({ behavior: "smooth" });
    }
  }

  return (
    <section className="orai-pricing-wrap" aria-labelledby="orai-pricing-heading">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <div className="orai-pricing-inner">
        <div className="orai-pricing-top">
          <div>
            <span className="orai-pricing-kicker">
              <span className="orai-pricing-kicker-dot" aria-hidden="true" />
              {promo.active ? promo.campaignName[locale] : "Orai Service"}
            </span>
            <h1 id="orai-pricing-heading">{PRICING_SECTION_COPY.headline[locale]}</h1>
            <p className="orai-pricing-sub">{PRICING_SECTION_COPY.subheading[locale]}</p>
          </div>

          <div className="orai-locale-switch" role="group" aria-label="Pricing language">
            {(Object.keys(LOCALE_LABELS) as CommercialLocale[]).map((code) => (
              <button
                key={code}
                type="button"
                aria-pressed={locale === code}
                onClick={() => setLocale(code)}
              >
                {LOCALE_LABELS[code]}
              </button>
            ))}
          </div>
        </div>

        {promo.active && (
          <div className="orai-promo-banner" role="region" aria-label={promo.campaignName[locale]}>
            <div>
              <strong>{promo.campaignName[locale]}</strong>
              <p>{promo.introCopy[locale]}</p>
            </div>
          </div>
        )}

        <div className="orai-cards-tray">
          <div id="onboarding-timeline-pricing" className="orai-plan-grid">
            {PRICING_PLANS.map((plan) => {
              const displayMonthly = promo.active ? plan.launchOfferMonthlyHkd : plan.standardMonthlyHkd;
              const priceSubline = promo.active
                ? locale === "en"
                  ? `HKD / month · ${promo.campaignName[locale]}`
                  : locale === "zh-CN"
                    ? `HKD / 月 · ${promo.campaignName[locale]}`
                    : `HKD / 月 · ${promo.campaignName[locale]}`
                : locale === "en"
                  ? "HKD / month · Standard rate"
                  : locale === "zh-CN"
                    ? "HKD / 月 · 标准月费"
                    : "HKD / 月 · 標準月費";

              return (
                <article
                  key={plan.id}
                  className={`orai-plan-card ${plan.recommended ? "orai-plan-card-featured" : ""}`}
                  data-plan-id={plan.id}
                >
                  {/* 1. Plan icon (+ subtle recommended label on Growth) */}
                  <div className="orai-plan-head">
                    <span className="orai-plan-icon">
                      <PlanIcon planId={plan.id} />
                    </span>
                    {plan.recommended && (
                      <span className="orai-plan-badge">
                        {locale === "en" ? "Recommended" : locale === "zh-CN" ? "推荐方案" : "推薦方案"}
                      </span>
                    )}
                  </div>

                  {/* 2. Plan name */}
                  <h2 className="orai-plan-name">{plan.name[locale]}</h2>

                  {/* 3. Short positioning statement */}
                  <p className="orai-plan-positioning">{plan.positioning[locale]}</p>

                  {/* 4 & 5. Standard monthly price + Prominent launch offer monthly price */}
                  <div className="orai-plan-price-block">
                    {promo.active ? (
                      <p className="orai-plan-standard-line">
                        {locale === "en"
                          ? `Planned standard rate: ${formatHkd(plan.standardMonthlyHkd)}`
                          : locale === "zh-CN"
                            ? `计划标准月费 ${formatHkd(plan.standardMonthlyHkd)}`
                            : `計劃標準月費 ${formatHkd(plan.standardMonthlyHkd)}`}
                      </p>
                    ) : null}

                    <div className="orai-plan-price-row">
                      {promo.showComparativeDiscount && promo.active && (
                        <span className="text-sm opacity-65 line-through">
                          {formatHkd(plan.standardMonthlyHkd)}
                        </span>
                      )}
                      <span className="orai-plan-price-num">{formatHkd(displayMonthly)}</span>
                    </div>
                    <p className="orai-plan-price-unit">
                      {priceSubline}
                      {promo.showComparativeDiscount && promo.active
                        ? `（-${plan.monthlySavingsPercent}%）`
                        : ""}
                    </p>
                  </div>

                  {/* 6. Consultation CTA */}
                  <div className="orai-plan-cta-wrap">
                    <button
                      type="button"
                      className="orai-plan-btn-primary"
                      onClick={() => selectPlanForConsultation(plan.id)}
                    >
                      {plan.ctaLabel[locale]}
                    </button>
                  </div>

                  {/* 7. AI voice minutes & text reply allowances */}
                  <div className="orai-plan-divider orai-plan-usage-list">
                    <div className="orai-plan-usage-item">
                      <SpecIcon kind="voice" />
                      <div>
                        <span className="orai-plan-usage-num">{plan.voiceMinutes.toLocaleString("en-US")}</span>
                        <span className="orai-plan-usage-label">
                          {locale === "en" ? "AI Voice Minutes / mo" : locale === "zh-CN" ? "AI 语音分钟 / 月" : "AI 語音分鐘 / 月"}
                        </span>
                      </div>
                    </div>
                    <div className="orai-plan-usage-item">
                      <SpecIcon kind="text" />
                      <div>
                        <span className="orai-plan-usage-num">{plan.textReplies.toLocaleString("en-US")}</span>
                        <span className="orai-plan-usage-label">
                          {locale === "en" ? "AI Text Replies / mo" : locale === "zh-CN" ? "AI 文字回复 / 月" : "AI 文字回覆 / 月"}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* 8, 9, 10. Language availability, included channels, monthly manual config */}
                  <div className="orai-plan-divider orai-plan-specs-list">
                    <div className="orai-plan-spec-row">
                      <SpecIcon kind="language" />
                      <span>{plan.languageShortLabel[locale]}</span>
                    </div>
                    <div className="orai-plan-spec-row">
                      <SpecIcon kind="channel" />
                      <span>{plan.channelShortLabel[locale]}</span>
                    </div>
                    <div className="orai-plan-spec-row">
                      <SpecIcon kind="config" />
                      <span>
                        {plan.includedConfigMinutes}{" "}
                        {locale === "en"
                          ? "min managed configuration / mo"
                          : locale === "zh-CN"
                            ? "分钟专人配置 / 月"
                            : "分鐘專人配置 / 月"}
                      </span>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Single deployment fee + 3-month minimum contract bar beneath the 3 cards */}
          <div className="orai-contract-bar">
            <span>{DEPLOYMENT_FEE_SPEC.title[locale]}</span>
            <button
              type="button"
              className="orai-plan-btn-secondary"
              onClick={() => selectPlanForConsultation("custom")}
            >
              {locale === "en" ? "Custom / Concierge Quote" : locale === "zh-CN" ? "预约定制方案评估" : "預約企業／Concierge 報價"}
            </button>
          </div>
        </div>

        {/* Updated Shared Features Section (only features genuinely shared by all 3 plans) */}
        <section className="orai-shared-band" aria-labelledby="orai-shared-heading">
          <h2 id="orai-shared-heading">{PRICING_SECTION_COPY.sharedHeading[locale]}</h2>
          <div className="orai-shared-grid">
            {SHARED_INCLUDED_FEATURES.map((item) => (
              <div key={item.id} className="orai-shared-item">
                <SharedFeatureIcon id={item.id} />
                <span>{item.label[locale]}</span>
              </div>
            ))}
          </div>
        </section>

        {/* Detailed Plan Comparison */}
        <section id="pricing-comparison" className="orai-compare-wrap" aria-labelledby="orai-compare-heading">
          <div className="orai-compare-head">
            <h2 id="orai-compare-heading">{PRICING_SECTION_COPY.comparisonHeading[locale]}</h2>
            <p>{PRICING_SECTION_COPY.comparisonSubheading[locale]}</p>
          </div>
          <div className="orai-compare-scroll">
            <table className="orai-compare-table">
              <thead>
                <tr>
                  <th scope="col">
                    {locale === "en" ? "Capability / Quota" : locale === "zh-CN" ? "项目对比" : "項目對比"}
                  </th>
                  <th scope="col">Starter（{formatHkd(promo.active ? PRICING_PLANS[0].launchOfferMonthlyHkd : PRICING_PLANS[0].standardMonthlyHkd)}）</th>
                  <th scope="col" className="is-featured">
                    Growth（{formatHkd(promo.active ? PRICING_PLANS[1].launchOfferMonthlyHkd : PRICING_PLANS[1].standardMonthlyHkd)}）
                  </th>
                  <th scope="col">Business（{formatHkd(promo.active ? PRICING_PLANS[2].launchOfferMonthlyHkd : PRICING_PLANS[2].standardMonthlyHkd)}）</th>
                </tr>
              </thead>
              <tbody>
                {PLAN_COMPARISON_ROWS.map((row) => (
                  <tr key={row.id}>
                    <th scope="row">{row.label[locale]}</th>
                    <td>
                      <ComparisonCellView cell={row.starter} locale={locale} />
                    </td>
                    <td className="is-featured">
                      <ComparisonCellView cell={row.growth} locale={locale} />
                    </td>
                    <td>
                      <ComparisonCellView cell={row.business} locale={locale} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Commercial Terms & Overage Rates */}
        <div className="orai-pricing-details-grid">
          <div className="orai-pricing-panel">
            <h3>
              {locale === "en"
                ? "Initial Contract & Launch Terms"
                : locale === "zh-CN"
                  ? "合约机制与品牌上线优惠条款"
                  : "合約機制與品牌推出優惠條款"}
            </h3>
            <p className="mt-2">{promo.terms[locale]}</p>
            <ul className="mt-3 list-disc space-y-1.5 pl-4">
              {promo.examples[locale].map((ex, i) => (
                <li key={i}>{ex}</li>
              ))}
            </ul>
          </div>

          <div className="orai-pricing-panel">
            <h3>
              {locale === "en"
                ? "Overage Rates & Reset Policy"
                : locale === "zh-CN"
                  ? "超额计费标准与额度重置"
                  : "超額收費參考與額度重置"}
            </h3>
            <ul className="mt-2 space-y-1.5">
              <li>
                • {locale === "en" ? "Additional AI voice usage" : locale === "zh-CN" ? "额外 AI 语音用量" : "額外 AI 語音用量"}：
                <strong> HK${OVERAGE_RATES.voicePerMinuteHkd.toFixed(2)} / {locale === "en" ? "min" : "分鐘"}</strong>
              </li>
              <li>
                • {locale === "en" ? "Additional AI text replies" : locale === "zh-CN" ? "额外 AI 文字回复" : "額外 AI 文字回覆"}：
                <strong> HK${OVERAGE_RATES.textPerReplyHkd.toFixed(2)} / {locale === "en" ? "reply" : locale === "zh-CN" ? "条" : "則"}</strong>
              </li>
              <li>
                • {locale === "en" ? "Additional customer-requested configuration" : locale === "zh-CN" ? "额外客户要求人工配置" : "額外商戶要求人工配置"}：
                <strong> HK${OVERAGE_RATES.configPerHourHkd} / {locale === "en" ? "hour" : locale === "zh-CN" ? "小时" : "小時"}</strong>
              </li>
            </ul>
            <p className="mt-2 text-xs text-[#64748b]">
              {locale === "en"
                ? "Monthly allowances reset each cycle and do not roll over. Routine platform fault resolution is separate from customer-requested configuration minutes."
                : locale === "zh-CN"
                  ? "每月额度于计费周期重设，不结转。日常平台故障修复不扣减客户配置时间。"
                  : "每月額度於計費週期重設並不會累積結轉。日常平台故障修復不扣減商戶配置時間。"}
            </p>
            <p className="mt-2 text-xs text-[#64748b]">{OVERAGE_RATES.additionalFeesNote[locale]}</p>
          </div>
        </div>

        <div className="orai-pricing-details-grid">
          <div className="orai-pricing-panel">
            <h3>
              {locale === "en"
                ? `Included in Standard Deployment (From ${formatHkd(DEPLOYMENT_FEE_SPEC.startingFeeHkd)})`
                : locale === "zh-CN"
                  ? `标准部署包含项目（${formatHkd(DEPLOYMENT_FEE_SPEC.startingFeeHkd)} 起）`
                  : `標準一次性部署已包含（${formatHkd(DEPLOYMENT_FEE_SPEC.startingFeeHkd)} 起）`}
            </h3>
            <ul className="mt-2 space-y-1">
              {DEPLOYMENT_FEE_SPEC.includedScope[locale].map((item) => (
                <li key={item}>• {item}</li>
              ))}
            </ul>
          </div>

          <div className="orai-pricing-panel">
            <h3>
              {locale === "en"
                ? "Separately Assessed & Quoted Scope"
                : locale === "zh-CN"
                  ? "需另行评估报价项目"
                  : "需另行技術評估及報價項目"}
            </h3>
            <ul className="mt-2 space-y-1">
              {DEPLOYMENT_FEE_SPEC.separatelyQuotedScope[locale].map((item) => (
                <li key={item}>• {item}</li>
              ))}
            </ul>
          </div>
        </div>

        <div id="pricing-faq" className="orai-faq-wrap">
          <h2 className="text-2xl font-bold tracking-tight text-[#111827]">
            {locale === "en" ? "Pricing & Billing FAQ" : locale === "zh-CN" ? "收费及条款常见问题" : "收費及合約常見問題"}
          </h2>
          <div className="orai-faq-list">
            {PRICING_FAQS.map((item) => {
              const isOpen = openFaqId === item.id;
              return (
                <div key={item.id} className="orai-faq-item">
                  <button
                    type="button"
                    className="orai-faq-btn"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaqId(isOpen ? null : item.id)}
                  >
                    <span>{item.question[locale]}</span>
                    <span aria-hidden="true" className="text-base text-[#525e72]">
                      {isOpen ? "−" : "+"}
                    </span>
                  </button>
                  {isOpen && <div className="orai-faq-answer">{item.answer[locale]}</div>}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
