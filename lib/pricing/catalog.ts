export const PRICING_TIER_VERSION = "2026-launch-v2";
export type PlanId = "starter" | "growth" | "business";
export type CommercialLocale = "zh-HK" | "zh-CN" | "en";
export type SupportTierId = "standard" | "priority" | "enhanced_priority";
export type LanguageCode = "yue" | "zh" | "en";
export type ChannelCode = "website" | "whatsapp" | "phone";
export type LanguageSelectionRule = "fixed_cantonese" | "choose_any_two" | "all_three";
export type ChannelSelectionRule = "website_only" | "website_plus_one" | "all_three";

export type LocalizedText = Record<CommercialLocale, string>;
export type LocalizedList = Record<CommercialLocale, readonly string[]>;

export type PlanFeatureAvailability = {
  websiteAssistant: true;
  basicEnquiryHandling: true;
  knowledgeBase: "basic" | "managed" | "advanced";
  customerMessageCollection: true;
  merchantDashboard: true;
  appointmentRequestCollection: boolean;
  followUpWorkflows: boolean;
  humanTakeover: "not_included" | "conditional_by_channel" | "supported_by_activation";
  customIntegrations: "separate_quote";
};

export type PricingPlan = {
  id: PlanId;
  name: LocalizedText;
  positioning: LocalizedText;
  targetAudience: LocalizedText;
  workflowComplexity: LocalizedText;
  standardMonthlyHkd: number;
  launchOfferMonthlyHkd: number;
  monthlySavingsHkd: number;
  monthlySavingsPercent: number;
  voiceMinutes: number;
  textReplies: number;
  includedConfigMinutes: number;
  supportedLanguageCount: 1 | 2 | 3;
  allowedLanguages: readonly LanguageCode[];
  languageSelectionRule: LanguageSelectionRule;
  languageLabel: LocalizedText;
  languageShortLabel: LocalizedText;
  includedChannels: readonly ChannelCode[];
  channelSelectionRule: ChannelSelectionRule;
  channelLabel: LocalizedText;
  channelShortLabel: LocalizedText;
  supportTier: SupportTierId;
  supportLabel: LocalizedText;
  featureAvailability: PlanFeatureAvailability;
  recommended: boolean;
  ctaLabel: LocalizedText;
};

export type PromotionConfig = {
  active: boolean;
  showComparativeDiscount: boolean;
  startDate: string | null;
  endDate: string | null;
  minimumCommitmentMonths: 3;
  billingCycle: "monthly";
  annualDiscountAvailable: false;
  campaignName: LocalizedText;
  introCopy: LocalizedText;
  terms: LocalizedText;
  examples: LocalizedList;
};

export type DeploymentFeeSpec = {
  startingFeeHkd: number;
  title: LocalizedText;
  summary: LocalizedText;
  includedScope: LocalizedList;
  separatelyQuotedScope: LocalizedList;
};

export type OverageRates = {
  voicePerMinuteHkd: number;
  textPerReplyHkd: number;
  configPerHourHkd: number;
  rolloverAllowed: false;
  autoBillingEnabled: false;
  additionalFeesNote: LocalizedText;
};

export type SharedFeatureId =
  | "ai_24_7"
  | "website_assistant"
  | "dedicated_config"
  | "enterprise_kb"
  | "merchant_dashboard"
  | "managed_support";

export type SharedFeatureItem = {
  id: SharedFeatureId;
  label: LocalizedText;
  availability: "production_ready";
};

export type CoreCapability = SharedFeatureItem;

export type PlanComparisonCell = {
  type: "check" | "cross" | "conditional" | "text";
  text: LocalizedText;
};

export type PlanComparisonRow = {
  id: string;
  label: LocalizedText;
  starter: PlanComparisonCell;
  growth: PlanComparisonCell;
  business: PlanComparisonCell;
};

export type PricingFaqItem = {
  id: string;
  question: LocalizedText;
  answer: LocalizedText;
};

export const PRICING_SECTION_COPY = {
  headline: {
    "zh-HK": "為不同規模的企業而設",
    "zh-CN": "为不同规模的企业而设",
    en: "Built for Businesses at Every Stage",
  } satisfies LocalizedText,
  subheading: {
    "zh-HK": "專屬 AI 客服，透明收費，靈活擴展。",
    "zh-CN": "专属 AI 客服，透明收费，灵活扩展。",
    en: "Dedicated AI customer service with transparent pricing and flexible scale.",
  } satisfies LocalizedText,
  secondaryCta: {
    "zh-HK": "預約免費諮詢",
    "zh-CN": "预约免费咨询",
    en: "Book a Free Consultation",
  } satisfies LocalizedText,
  planDetailCta: {
    "zh-HK": "了解方案詳情",
    "zh-CN": "了解方案详情",
    en: "View Plan Details",
  } satisfies LocalizedText,
  sharedHeading: {
    "zh-HK": "所有方案均包含",
    "zh-CN": "所有方案均包含",
    en: "Included in Every Plan",
  } satisfies LocalizedText,
  comparisonHeading: {
    "zh-HK": "方案功能詳細對比",
    "zh-CN": "方案功能详细对比",
    en: "Detailed Plan Comparison",
  } satisfies LocalizedText,
  comparisonSubheading: {
    "zh-HK": "清晰了解各方案支援語言、通訊渠道、用量額度及管理配置細節，所有商用功能均按實際啟用配置交付。",
    "zh-CN": "清晰了解各方案支持语言、通讯渠道、用量额度及管理配置细节，所有商用功能均按实际启用配置交付。",
    en: "Compare language support, channel coverage, monthly allowances, and managed scope across plans. Conditional features depend on selected channels and commercial activation.",
  } satisfies LocalizedText,
} as const;

export const PRICING_PLANS: readonly PricingPlan[] = [
  {
    id: "starter",
    name: { "zh-HK": "Starter", "zh-CN": "Starter", en: "Starter" },
    positioning: {
      "zh-HK": "開啟智能客服",
      "zh-CN": "开启智能客服",
      en: "Start Intelligent Customer Service",
    },
    targetAudience: {
      "zh-HK": "單一門市或精簡團隊，於網站啟用廣東話 AI 客服與基本知識庫",
      "zh-CN": "单一门店或精简团队，在官网启用粤语 AI 客服与基础知识库",
      en: "Single-location teams launching Cantonese website AI reception and enquiries",
    },
    workflowComplexity: {
      "zh-HK": "標準查詢接待與客戶留言收集",
      "zh-CN": "标准咨询接待与客户留言收集",
      en: "Standard customer enquiry handling and message collection",
    },
    standardMonthlyHkd: 2000,
    launchOfferMonthlyHkd: 1680,
    monthlySavingsHkd: 320,
    monthlySavingsPercent: 16,
    voiceMinutes: 300,
    textReplies: 1500,
    includedConfigMinutes: 30,
    supportedLanguageCount: 1,
    allowedLanguages: ["yue"],
    languageSelectionRule: "fixed_cantonese",
    languageLabel: {
      "zh-HK": "廣東話支援",
      "zh-CN": "粤语支持",
      en: "Cantonese support",
    },
    languageShortLabel: {
      "zh-HK": "廣東話支援",
      "zh-CN": "粤语支持",
      en: "Cantonese support",
    },
    includedChannels: ["website"],
    channelSelectionRule: "website_only",
    channelLabel: {
      "zh-HK": "網站 AI 語音及文字助理",
      "zh-CN": "网站 AI 语音及文字助理",
      en: "Website AI voice & text assistant",
    },
    channelShortLabel: {
      "zh-HK": "網站 AI",
      "zh-CN": "网站 AI",
      en: "Website AI",
    },
    supportTier: "standard",
    supportLabel: {
      "zh-HK": "標準支援",
      "zh-CN": "标准支持",
      en: "Standard",
    },
    featureAvailability: {
      websiteAssistant: true,
      basicEnquiryHandling: true,
      knowledgeBase: "basic",
      customerMessageCollection: true,
      merchantDashboard: true,
      appointmentRequestCollection: false,
      followUpWorkflows: false,
      humanTakeover: "not_included",
      customIntegrations: "separate_quote",
    },
    recommended: false,
    ctaLabel: {
      "zh-HK": "預約免費諮詢",
      "zh-CN": "预约免费咨询",
      en: "Book a Free Consultation",
    },
  },
  {
    id: "growth",
    name: { "zh-HK": "Growth", "zh-CN": "Growth", en: "Growth" },
    positioning: {
      "zh-HK": "與業務同步成長",
      "zh-CN": "与业务同步成长",
      en: "Scale With Your Business",
    },
    targetAudience: {
      "zh-HK": "成長中企業，網站配合電話或 WhatsApp 雙語接待與預約跟進",
      "zh-CN": "成长中企业，网站配合电话或 WhatsApp 双语接待与预约跟进",
      en: "Growing businesses needing bilingual reception on website plus one channel",
    },
    workflowComplexity: {
      "zh-HK": "預約要求收集、客戶跟進及進階配置",
      "zh-CN": "预约要求收集、客户跟进及进阶配置",
      en: "Appointment request collection, follow-up workflows & managed tuning",
    },
    standardMonthlyHkd: 3200,
    launchOfferMonthlyHkd: 2880,
    monthlySavingsHkd: 320,
    monthlySavingsPercent: 10,
    voiceMinutes: 800,
    textReplies: 4000,
    includedConfigMinutes: 60,
    supportedLanguageCount: 2,
    allowedLanguages: ["yue", "zh", "en"],
    languageSelectionRule: "choose_any_two",
    languageLabel: {
      "zh-HK": "雙語支援（任選兩種）",
      "zh-CN": "双语支持（任选两种）",
      en: "Bilingual support",
    },
    languageShortLabel: {
      "zh-HK": "雙語支援（任選兩種）",
      "zh-CN": "双语支持（任选两种）",
      en: "Bilingual support",
    },
    includedChannels: ["website", "whatsapp", "phone"],
    channelSelectionRule: "website_plus_one",
    channelLabel: {
      "zh-HK": "網站 + WhatsApp 或電話",
      "zh-CN": "网站 + WhatsApp 或电话",
      en: "Website + WhatsApp or Phone",
    },
    channelShortLabel: {
      "zh-HK": "網站 + 1 渠道（WhatsApp／電話）",
      "zh-CN": "网站 + 1 渠道（WhatsApp／电话）",
      en: "Website + WhatsApp or Phone",
    },
    supportTier: "priority",
    supportLabel: {
      "zh-HK": "優先支援",
      "zh-CN": "优先支持",
      en: "Priority",
    },
    featureAvailability: {
      websiteAssistant: true,
      basicEnquiryHandling: true,
      knowledgeBase: "managed",
      customerMessageCollection: true,
      merchantDashboard: true,
      appointmentRequestCollection: true,
      followUpWorkflows: true,
      humanTakeover: "conditional_by_channel",
      customIntegrations: "separate_quote",
    },
    recommended: true,
    ctaLabel: {
      "zh-HK": "預約免費諮詢",
      "zh-CN": "预约免费咨询",
      en: "Book a Free Consultation",
    },
  },
  {
    id: "business",
    name: { "zh-HK": "Business", "zh-CN": "Business", en: "Business" },
    positioning: {
      "zh-HK": "為更大規模而設",
      "zh-CN": "为更大规模而设",
      en: "Built for Larger Operations",
    },
    targetAudience: {
      "zh-HK": "高查詢量或需三語全渠道接待之企業，配備進階工作流程與高優先支援",
      "zh-CN": "高咨询量或需三语全渠道接待之企业，配备进阶工作流程与高优先支持",
      en: "High-volume businesses requiring trilingual omnichannel reception & priority ops",
    },
    workflowComplexity: {
      "zh-HK": "多渠道複雜工作流及進階托管支援",
      "zh-CN": "多渠道复杂工作流及进阶托管支持",
      en: "More complex multi-channel workflows & enhanced managed service",
    },
    standardMonthlyHkd: 8200,
    launchOfferMonthlyHkd: 5880,
    monthlySavingsHkd: 2320,
    monthlySavingsPercent: 28.29,
    voiceMinutes: 1800,
    textReplies: 10000,
    includedConfigMinutes: 120,
    supportedLanguageCount: 3,
    allowedLanguages: ["yue", "zh", "en"],
    languageSelectionRule: "all_three",
    languageLabel: {
      "zh-HK": "廣東話、普通話及英語",
      "zh-CN": "粤语、普通话及英语",
      en: "Trilingual support",
    },
    languageShortLabel: {
      "zh-HK": "廣東話、普通話及英語",
      "zh-CN": "粤语、普通话及英语",
      en: "Trilingual support",
    },
    includedChannels: ["website", "whatsapp", "phone"],
    channelSelectionRule: "all_three",
    channelLabel: {
      "zh-HK": "網站 + WhatsApp + 電話",
      "zh-CN": "网站 + WhatsApp + 电话",
      en: "Website + WhatsApp + Phone",
    },
    channelShortLabel: {
      "zh-HK": "網站 + WhatsApp + 電話",
      "zh-CN": "网站 + WhatsApp + 电话",
      en: "Website + WhatsApp + Phone",
    },
    supportTier: "enhanced_priority",
    supportLabel: {
      "zh-HK": "進階優先支援",
      "zh-CN": "进阶优先支持",
      en: "Enhanced priority",
    },
    featureAvailability: {
      websiteAssistant: true,
      basicEnquiryHandling: true,
      knowledgeBase: "advanced",
      customerMessageCollection: true,
      merchantDashboard: true,
      appointmentRequestCollection: true,
      followUpWorkflows: true,
      humanTakeover: "supported_by_activation",
      customIntegrations: "separate_quote",
    },
    recommended: false,
    ctaLabel: {
      "zh-HK": "預約免費諮詢",
      "zh-CN": "预约免费咨询",
      en: "Book a Free Consultation",
    },
  },
] as const;

export const DEPLOYMENT_FEE_SPEC: DeploymentFeeSpec = {
  startingFeeHkd: 3500,
  title: {
    "zh-HK": "一次性部署費 HK$3,500 起 · 最低首次合約期 3 個月（按月計費）",
    "zh-CN": "一次性部署费 HK$3,500 起 · 最低首次合约期 3 个月（按月计费）",
    en: "One-time deployment fee from HK$3,500 · Minimum 3-month initial contract (monthly billing)",
  },
  summary: {
    "zh-HK": "標準部署涵蓋專屬 AI 專員設定、商戶資料及初始知識庫配置、所選渠道接駁及測試準備；進階 CRM 串接、多分店及客製工作流程需經技術評估後另行報價。",
    "zh-CN": "标准部署涵盖专属 AI 专员设定、商户资料及初始知识库配置、所选渠道对接及测试准备；进阶 CRM 对接、多门店及定制工作流程须经技术评估后另行报价。",
    en: "Standard deployment covers dedicated AI agent setup, business profile, initial knowledge base, approved plan channel setup, and testing. Advanced CRM integrations, multi-location setups, and custom workflows are assessed and quoted separately.",
  },
  includedScope: {
    "zh-HK": [
      "專屬 AI 專員建立與基礎參數設定",
      "商戶基本資料與營業規則配置",
      "初始知識庫建立（FAQ、文字及支援文件匯入與驗證）",
      "按所選方案之支援通訊渠道接駁（電話／WhatsApp 視乎方案及商業啟用）",
      "AI 聲線及所選語言設定（廣東話／雙語／三語）",
      "初始商業接待工作流配置",
      "上線前實境測試與啟動準備",
    ],
    "zh-CN": [
      "专属 AI 专员建立与基础参数设定",
      "商户基本资料与营业规则配置",
      "初始知识库建立（FAQ、文字及支持文档导入与验证）",
      "按所选方案之支持通讯渠道对接（电话／WhatsApp 视乎方案及商业启用）",
      "AI 声线及所选语言设定（粤语／双语／三语）",
      "初始商业接待工作流配置",
      "上线前实境测试与启动准备",
    ],
    en: [
      "Dedicated AI agent setup and configuration",
      "Business profile and operating rules setup",
      "Initial knowledge base setup and verification",
      "Plan-included channel integration (Phone / WhatsApp subject to plan & activation)",
      "AI voice and plan-specific language tuning (Cantonese / Bilingual / Trilingual)",
      "Initial business workflow configuration",
      "Pre-launch testing and launch preparation",
    ],
  },
  separatelyQuotedScope: {
    "zh-HK": [
      "進階 CRM、ERP 或外部預約系統雙向 API 串接",
      "多分店架構、跨部門轉接或獨立多品牌設定",
      "高度客製化業務流程與進階網站互動控制工具",
      "特別電話線路、+852 額外號碼租用及第三方通訊費用",
      "付費 WhatsApp Business 範本訊息及主動群發",
      "Concierge 及大型企業客製解決方案（獨立技術評估與報價）",
    ],
    "zh-CN": [
      "进阶 CRM、ERP 或外部预约系统双向 API 对接",
      "多门店架构、跨部门转接或独立多品牌设定",
      "高度定制化业务流程与进阶网站互动控制工具",
      "特别电话线路、额外号码租赁及第三方通讯费用",
      "付费 WhatsApp Business 模板消息及主动群发",
      "Concierge 及大型企业定制解决方案（独立技术评估与报价）",
    ],
    en: [
      "Advanced CRM, ERP, or external booking two-way API integrations",
      "Multi-location deployments, departmental routing, or multi-brand isolation",
      "Custom workflows and advanced website interaction tools",
      "Special telephony lines, extra phone number rentals, and third-party telecom charges",
      "Paid WhatsApp Business templates and outbound campaign messaging",
      "Concierge and specialized enterprise solutions (individually scoped & quoted)",
    ],
  },
};

export const OVERAGE_RATES: OverageRates = {
  voicePerMinuteHkd: 2.0,
  textPerReplyHkd: 0.3,
  configPerHourHkd: 400,
  rolloverAllowed: false,
  autoBillingEnabled: false,
  additionalFeesNote: {
    "zh-HK": "特別電話服務、國際長途通話、額外電話號碼月租、付費 WhatsApp 範本訊息、第三方系統訂閱及自訂串接可能涉及額外費用，並會於啟用前與貴司確認。",
    "zh-CN": "特别电话服务、国际长途通话、额外电话号码月租、付费 WhatsApp 模板消息、第三方系统订阅及自定义对接可能涉及额外费用，并会于启用前与贵司确认。",
    en: "Special telephone lines, international calls, extra phone numbers, paid WhatsApp templates, third-party subscriptions, and custom integrations may involve additional charges confirmed before activation.",
  },
};

/**
 * Only features genuinely included in ALL three plans (Starter, Growth, Business).
 * Language tiers, Phone reception, and WhatsApp are plan-specific and listed in PLAN_COMPARISON_ROWS.
 */
export const SHARED_INCLUDED_FEATURES: readonly SharedFeatureItem[] = [
  {
    id: "ai_24_7",
    label: {
      "zh-HK": "24/7 AI 客戶服務",
      "zh-CN": "24/7 AI 客户服务",
      en: "24/7 AI customer service",
    },
    availability: "production_ready",
  },
  {
    id: "website_assistant",
    label: {
      "zh-HK": "網站 AI 助理",
      "zh-CN": "网站 AI 助理",
      en: "Website AI assistant",
    },
    availability: "production_ready",
  },
  {
    id: "dedicated_config",
    label: {
      "zh-HK": "專屬 AI 配置",
      "zh-CN": "专属 AI 配置",
      en: "Dedicated AI configuration",
    },
    availability: "production_ready",
  },
  {
    id: "enterprise_kb",
    label: {
      "zh-HK": "企業知識庫",
      "zh-CN": "企业知识库",
      en: "Enterprise knowledge base",
    },
    availability: "production_ready",
  },
  {
    id: "merchant_dashboard",
    label: {
      "zh-HK": "商戶管理後台",
      "zh-CN": "商户管理后台",
      en: "Merchant management dashboard",
    },
    availability: "production_ready",
  },
  {
    id: "managed_support",
    label: {
      "zh-HK": "專人管理支援",
      "zh-CN": "专人管理支持",
      en: "Managed technical support",
    },
    availability: "production_ready",
  },
] as const;

// Exported alias preserving existing callers while ensuring no plan-specific features leak into shared list.
export const CORE_CAPABILITIES: readonly CoreCapability[] = SHARED_INCLUDED_FEATURES;

export const PLAN_COMPARISON_ROWS: readonly PlanComparisonRow[] = [
  {
    id: "languages",
    label: { "zh-HK": "支援語言", "zh-CN": "支持语言", en: "Language availability" },
    starter: { type: "text", text: { "zh-HK": "廣東話支援", "zh-CN": "粤语支持", en: "Cantonese support" } },
    growth: {
      type: "text",
      text: {
        "zh-HK": "雙語支援（於廣東話、普通話、英語中任選兩種）",
        "zh-CN": "双语支持（于粤语、普通话、英语中任选两种）",
        en: "Bilingual support (any 2 of Cantonese, Mandarin, English)",
      },
    },
    business: { type: "text", text: { "zh-HK": "廣東話、普通話及英語", "zh-CN": "粤语、普通话及英语", en: "Trilingual support (all 3)" } },
  },
  {
    id: "channels",
    label: { "zh-HK": "支援通訊渠道", "zh-CN": "支持通讯渠道", en: "Communication channels" },
    starter: { type: "text", text: { "zh-HK": "網站（語音及文字）", "zh-CN": "网站（语音及文字）", en: "Website (voice & text)" } },
    growth: {
      type: "conditional",
      text: {
        "zh-HK": "網站 + 額外 1 項（WhatsApp 或電話，按渠道啟用）",
        "zh-CN": "网站 + 额外 1 项（WhatsApp 或电话，按渠道启用）",
        en: "Website + 1 channel (WhatsApp or Phone, by activation)",
      },
    },
    business: {
      type: "conditional",
      text: {
        "zh-HK": "網站 + WhatsApp + 電話（全渠道，按啟用配置）",
        "zh-CN": "网站 + WhatsApp + 电话（全渠道，按启用配置）",
        en: "Website + WhatsApp + Phone (by activation)",
      },
    },
  },
  {
    id: "voice_minutes",
    label: { "zh-HK": "每月 AI 語音分鐘額度", "zh-CN": "每月 AI 语音分钟额度", en: "Monthly AI voice allowance" },
    starter: { type: "text", text: { "zh-HK": "300 分鐘", "zh-CN": "300 分钟", en: "300 minutes" } },
    growth: { type: "text", text: { "zh-HK": "800 分鐘", "zh-CN": "800 分钟", en: "800 minutes" } },
    business: { type: "text", text: { "zh-HK": "1,800 分鐘", "zh-CN": "1,800 分钟", en: "1,800 minutes" } },
  },
  {
    id: "text_replies",
    label: { "zh-HK": "每月 AI 文字回覆額度", "zh-CN": "每月 AI 文字回复额度", en: "Monthly AI text allowance" },
    starter: { type: "text", text: { "zh-HK": "1,500 則", "zh-CN": "1,500 条", en: "1,500 replies" } },
    growth: { type: "text", text: { "zh-HK": "4,000 則", "zh-CN": "4,000 条", en: "4,000 replies" } },
    business: { type: "text", text: { "zh-HK": "10,000 則", "zh-CN": "10,000 条", en: "10,000 replies" } },
  },
  {
    id: "config_minutes",
    label: { "zh-HK": "每月專人調整設定時間", "zh-CN": "每月专人调整设定时间", en: "Monthly manual configuration" },
    starter: { type: "text", text: { "zh-HK": "30 分鐘", "zh-CN": "30 分钟", en: "30 minutes" } },
    growth: { type: "text", text: { "zh-HK": "60 分鐘", "zh-CN": "60 分钟", en: "60 minutes" } },
    business: { type: "text", text: { "zh-HK": "120 分鐘", "zh-CN": "120 分钟", en: "120 minutes" } },
  },
  {
    id: "support_priority",
    label: { "zh-HK": "支援優先級別", "zh-CN": "支持优先级别", en: "Support priority" },
    starter: { type: "text", text: { "zh-HK": "標準支援", "zh-CN": "标准支持", en: "Standard" } },
    growth: { type: "text", text: { "zh-HK": "優先支援", "zh-CN": "优先支持", en: "Priority" } },
    business: { type: "text", text: { "zh-HK": "進階優先支援", "zh-CN": "进阶优先支持", en: "Enhanced priority" } },
  },
  {
    id: "knowledge_base",
    label: { "zh-HK": "企業知識庫功能", "zh-CN": "企业知识库功能", en: "Knowledge base capabilities" },
    starter: { type: "check", text: { "zh-HK": "基本商戶知識庫及 FAQ", "zh-CN": "基本商户知识库及 FAQ", en: "Basic business KB & FAQ" } },
    growth: { type: "check", text: { "zh-HK": "完整知識庫及文件同步管理", "zh-CN": "完整知识库及文档同步管理", en: "Managed KB & document sync" } },
    business: { type: "check", text: { "zh-HK": "多場景分類知識架構及同步", "zh-CN": "多场景分类知识架构及同步", en: "Structured multi-flow KB ops" } },
  },
  {
    id: "message_collection",
    label: { "zh-HK": "客戶留言收集與跟進紀錄", "zh-CN": "客户留言收集与跟进记录", en: "Customer message management" },
    starter: { type: "check", text: { "zh-HK": "包含留言收集與後台查閱", "zh-CN": "包含留言收集与后台查阅", en: "Included message inbox" } },
    growth: { type: "check", text: { "zh-HK": "包含留言收集與跟進管理", "zh-CN": "包含留言收集与跟进管理", en: "Included follow-up tracking" } },
    business: { type: "check", text: { "zh-HK": "包含留言收集與多流程跟進", "zh-CN": "包含留言收集与多流程跟进", en: "Included workflow follow-up" } },
  },
  {
    id: "appointment_handling",
    label: { "zh-HK": "預約要求收集與狀態管理", "zh-CN": "预约要求收集与状态管理", en: "Appointment request handling" },
    starter: { type: "cross", text: { "zh-HK": "一般查詢轉交留言紀錄", "zh-CN": "一般查询转交留言记录", en: "Enquiry message intake only" } },
    growth: { type: "check", text: { "zh-HK": "包含預約請求收集與後台確認", "zh-CN": "包含预约请求收集与后台确认", en: "Included request intake & status" } },
    business: { type: "check", text: { "zh-HK": "包含預約請求收集與後台確認", "zh-CN": "包含预约请求收集与后台确认", en: "Included request intake & status" } },
  },
  {
    id: "human_takeover",
    label: { "zh-HK": "WhatsApp 即時對話與真人接管", "zh-CN": "WhatsApp 即时对话与人工接管", en: "Human takeover availability" },
    starter: { type: "cross", text: { "zh-HK": "不適用（僅限網站渠道）", "zh-CN": "不适用（仅限网站渠道）", en: "Not included (website only)" } },
    growth: {
      type: "conditional",
      text: {
        "zh-HK": "視乎所選渠道（如選用及啟用 WhatsApp Live Inbox 則適用）",
        "zh-CN": "视乎所选渠道（如选用及启用 WhatsApp Live Inbox 则适用）",
        en: "Where selected channel supports it (WhatsApp Live Inbox activation)",
      },
    },
    business: {
      type: "conditional",
      text: {
        "zh-HK": "包含（須完成商戶 WhatsApp 渠道審批及商業啟用）",
        "zh-CN": "包含（须完成商户 WhatsApp 渠道审批及商业启用）",
        en: "Included (requires WhatsApp channel activation)",
      },
    },
  },
  {
    id: "workflow_complexity",
    label: { "zh-HK": "商業工作流程複雜度", "zh-CN": "商业工作流程复杂度", en: "Business workflow complexity" },
    starter: { type: "text", text: { "zh-HK": "基本客戶查詢接待", "zh-CN": "基本客户咨询接待", en: "Basic customer enquiry handling" } },
    growth: { type: "text", text: { "zh-HK": "預約引導、客戶分流與跟進流程", "zh-CN": "预约引导、客户分流与跟进流程", en: "Qualification & follow-up workflows" } },
    business: { type: "text", text: { "zh-HK": "較複雜多渠道條件工作流程", "zh-CN": "较复杂多渠道条件工作流程", en: "More complex multi-channel workflows" } },
  },
  {
    id: "custom_integration",
    label: { "zh-HK": "進階 CRM／多分店／部門轉接／自訂串接", "zh-CN": "进阶 CRM／多门店／部门转接／定制对接", en: "Custom integrations & multi-location" },
    starter: { type: "conditional", text: { "zh-HK": "另行評估及報價", "zh-CN": "另行评估及报价", en: "Assessed & quoted separately" } },
    growth: { type: "conditional", text: { "zh-HK": "另行評估及報價", "zh-CN": "另行评估及报价", en: "Assessed & quoted separately" } },
    business: { type: "conditional", text: { "zh-HK": "可優先作技術評估；另行報價", "zh-CN": "可优先作技术评估；另行报价", en: "Technical assessment; quoted separately" } },
  },
] as const;

export function getLaunchPromotionConfig(): PromotionConfig {
  const active = process.env.NEXT_PUBLIC_ORAI_LAUNCH_OFFER_ACTIVE?.trim() !== "false";
  // Comparative crossed-out pricing & percentage savings remain disabled until historical/legal verification is approved.
  const showComparativeDiscount =
    process.env.NEXT_PUBLIC_ORAI_SHOW_COMPARATIVE_DISCOUNT?.trim() === "true";

  return {
    active,
    showComparativeDiscount,
    startDate: null,
    endDate: null,
    minimumCommitmentMonths: 3,
    billingCycle: "monthly",
    annualDiscountAvailable: false,
    campaignName: {
      "zh-HK": "品牌推出優惠",
      "zh-CN": "品牌上线优惠",
      en: "Launch Offer",
    },
    introCopy: {
      "zh-HK":
        "品牌推出優惠，首次簽約即可享有專屬優惠月費。最低合約期為三個月，選擇較長的首次合約期，即可延長優惠享用時間。",
      "zh-CN":
        "品牌上线优惠，首次签约即可享有专属优惠月费。最低合约期为三个月，选择较长的首次合约期，即可延长优惠享用时间。",
      en: "Enjoy exclusive launch pricing throughout your initial service agreement. A minimum three-month commitment applies. Choose a longer initial agreement to retain your promotional rate for longer.",
    },
    terms: {
      "zh-HK":
        "優惠適用於新客戶，優惠月費於首次約定合約期內有效，最低合約期為三個月。首次優惠合約期結束後，將按適用的標準月費及續約條款收費。ORAI 保留調整或終止新客戶優惠的權利，已生效的合約不受影響。",
      "zh-CN":
        "优惠适用于新客户，优惠月费于首次约定合约期内有效，最低合约期为三个月。首次优惠合约期结束后，将按适用的标准月费及续约条款收费。ORAI 保留调整或终止新客户优惠的权利，已生效的合约不受影响。",
      en: "Valid for new customers throughout the initial agreed contract period (minimum 3 months). After the initial promotional contract period ends, the applicable standard monthly rate and renewal terms apply. ORAI reserves the right to modify or withdraw the offer for new customers at any time without affecting signed contracts.",
    },
    examples: {
      "zh-HK": [
        "Starter 客戶如簽訂 3 個月首次合約，該 3 個月均按 HK$1,680／月收費；之後按適用的標準月費 HK$2,000／月及續約條款計算。",
        "Growth 客戶如選擇簽訂 6 個月首次合約，該 6 個月全程按推出優惠 HK$2,880／月收費；合約期滿後按標準月費 HK$3,200／月及續約條款收費。",
      ],
      "zh-CN": [
        "Starter 客户如签订 3 个月首次合约，该 3 个月均按 HK$1,680／月收费；之后按适用的标准月费 HK$2,000／月及续约条款计算。",
        "Growth 客户如选择签订 6 个月首次合约，该 6 个月全程按上线优惠 HK$2,880／月收费；合约期满后按标准月费 HK$3,200／月及续约条款收费。",
      ],
      en: [
        "A Starter customer signing an initial 3-month agreement pays HK$1,680/month for all 3 months, then moves to HK$2,000/month standard pricing subject to renewal terms.",
        "A Growth customer choosing an initial 6-month agreement pays HK$2,880/month for all 6 months before moving to HK$3,200/month standard pricing.",
      ],
    },
  };
}

export const PRICING_FAQS: readonly PricingFaqItem[] = [
  {
    id: "deployment_scope",
    question: {
      "zh-HK": "1. 一次性部署費（HK$3,500 起）包括什麼內容？",
      "zh-CN": "1. 一次性部署费（HK$3,500 起）包含哪些内容？",
      en: "1. What does the one-time deployment fee (from HK$3,500) include?",
    },
    answer: {
      "zh-HK":
        "標準部署費由 HK$3,500 起（全部三個方案均適用），包括專屬 AI 專員建立、商戶基本資料與營業規則配置、初始知識庫設定、所選方案涵蓋之標準渠道接駁、AI 聲線與指定語言配置（廣東話／雙語／三語）、初始商業接待工作流配置，以及上線前測試準備。如涉及進階 CRM 串接、額外分店、部門轉接或 Concierge 客製方案，將另行作技術評估及報價。",
      "zh-CN":
        "标准部署费由 HK$3,500 起（全部三个方案适用），包含专属 AI 专员建立、商户基本资料与营业规则配置、初始知识库设定、所选方案支持渠道对接、AI 声线及指定语言配置、初始工作流配置及上线前测试。如涉及进阶 CRM 对接、额外分店或 Concierge 定制方案，将另行评估及报价。",
      en: "Standard deployment starts at HK$3,500 across all plans and covers dedicated AI agent setup, business profile configuration, initial knowledge base setup, plan-approved channel integration, voice & selected language tuning, initial workflow setup, and launch testing. Advanced CRM integrations, multi-location deployments, departmental routing, and Concierge projects are assessed and quoted separately.",
    },
  },
  {
    id: "voice_minutes_calculation",
    question: {
      "zh-HK": "2. AI 語音分鐘如何計算？會不會每次通話逐分鐘無條件向上進位？",
      "zh-CN": "2. AI 语音分钟如何计算？会逐通电话向上取整吗？",
      en: "2. How are AI voice minutes calculated?",
    },
    answer: {
      "zh-HK":
        "AI 語音分鐘於方案所包含之語音渠道間共用（如網站 AI 語音、已接駁之電話接待等），按實際接通 AI 對話秒數累計換算為分鐘，唔會將每通短通話無條件當成足一分鐘計算。同一段語音對話產生的普通文字逐字稿亦唔會重複扣除 AI 文字回覆額度。",
      "zh-CN":
        "AI 语音分钟在方案所包含的语音渠道间共享（如网站 AI 语音、已对接电话接待等），按实际接通 AI 对话秒数累计换算为分钟，不会将每通短通话强制按整分钟计算。同一语音对话产生的文字记录也不会重复扣减文字回复额度。",
      en: "AI voice minutes are shared across your plan's connected voice channels and calculated from actual connected AI conversation seconds rather than rounding every individual call up to a full minute. Ordinary voice transcripts do not consume AI text reply allowances.",
    },
  },
  {
    id: "text_replies_calculation",
    question: {
      "zh-HK": "3. AI 文字回覆數量如何計算？",
      "zh-CN": "3. AI 文字回复数量如何计算？",
      en: "3. How are AI text replies calculated?",
    },
    answer: {
      "zh-HK":
        "AI 文字回覆額度於方案支援的文字渠道間共用（例如網站 AI 文字對話，以及於 Growth 或 Business 選用及啟用後的 WhatsApp AI 客服）。每次由 AI 成功發送並送達的一則獨立邏輯回覆計作 1 則。系統錯誤重試、重複 webhook、內部工具呼叫、傳送失敗訊息、串流片段或語音通話的逐字稿均不會額外扣數。付費 WhatsApp 範本訊息、推廣群發及 WhatsApp 語音訊息會另行分類評估。",
      "zh-CN":
        "AI 文字回复额度在方案支持的文字渠道间共享（例如网站 AI 文字对话，以及 Growth 或 Business 启用后的 WhatsApp AI 客服）。每次由 AI 成功生成并送达的一条完整逻辑回复计为 1 条。发送失败、重试、重复 webhook、内部工具调用、流式分片及语音通话记录均不重复计费。付费 WhatsApp 模板消息、推广群发及语音消息会单独评估。",
      en: "One successfully delivered logical AI text reply counts as 1 reply across your plan's supported text channels (website AI text, plus WhatsApp AI if selected/enabled on Growth or Business). Failed deliveries, retries, duplicate webhooks, internal tool calls, streaming chunks, and voice transcripts are excluded.",
    },
  },
  {
    id: "inbound_counted",
    question: {
      "zh-HK": "4. 顧客傳入的訊息會計入 AI 文字回覆額度嗎？",
      "zh-CN": "4. 客户发送进来的消息会计入 AI 文字回复额度吗？",
      en: "4. Are incoming customer messages counted?",
    },
    answer: {
      "zh-HK":
        "唔會。只有 AI 成功發出並送達嘅邏輯回覆先會計算，顧客傳入的文字、圖片或系統通知均不會扣除你的 AI 文字回覆額度。",
      "zh-CN":
        "不会。只有 AI 成功发出并送达的回复才会计数，客户发来的消息及系统通知均不扣减额度。",
      en: "No. Incoming customer messages and system notifications never consume your AI text reply allowance.",
    },
  },
  {
    id: "human_replies_counted",
    question: {
      "zh-HK": "5. 同事真人接管回覆客人會扣額度嗎？",
      "zh-CN": "5. 人工客服接管回复客户会扣减额度吗？",
      en: "5. Are human replies counted?",
    },
    answer: {
      "zh-HK":
        "唔會。當選用具備人工接管渠道的商戶（例如 Growth 選用 WhatsApp 或 Business 方案並啟用 Live Inbox）由同事接管對話並以真人回覆時，唔會扣減 AI 文字回覆額度。",
      "zh-CN":
        "不会。当支持人工接管的渠道（如 Growth 选用 WhatsApp 或 Business 启用 Live Inbox）由员工接管并回复客户时，不扣减 AI 文字回复额度。",
      en: "No. Replies sent by human staff after taking over a conversation (on Growth or Business plans with a supported channel such as WhatsApp Live Inbox activated) do not consume AI text reply allowances.",
    },
  },
  {
    id: "exceed_allowance",
    question: {
      "zh-HK": "6. 超出每月包含額度會點計費？會唔會無端端自動扣大筆錢？",
      "zh-CN": "6. 超出每月包含额度后如何处理？会自动扣费吗？",
      en: "6. What happens when I exceed my monthly allowance?",
    },
    answer: {
      "zh-HK":
        "當用量達到每月額度 80% 及 100% 時系統會提供用量提示。經商戶事先確認的額外用量參考標準為：AI 語音 HK$2.00／分鐘、AI 文字回覆 HK$0.30／則、額外商戶要求人工調整設定服務 HK$400／小時（日常平台故障修復不扣減商戶設定時間）。未經事先同意或商業啟用，系統唔會靜默開啟無上限自動超額收費。",
      "zh-CN":
        "用量达到 80% 及 100% 时会有用量提醒。经确认的额外用量参考标准为：AI 语音 HK$2.00／分钟、AI 文字回复 HK$0.30／条、额外人工配置调整 HK$400／小时（日常平台故障修复不扣减配置时间）。未经事先批准不会静默启用无上限自动超额计费。",
      en: "Alerts trigger at 80% and 100% usage. Approved overage rates are HK$2.00/minute (AI voice), HK$0.30/reply (AI text), and HK$400/hour (additional customer-requested configuration; routine platform fault fixes are separate). Automatic unlimited overage billing is never enabled silently.",
    },
  },
  {
    id: "rollover",
    question: {
      "zh-HK": "7. 每月未用完的語音分鐘或文字回覆額度可以累積到下個月嗎？",
      "zh-CN": "7. 当月未用完的额度可以结转到下个月吗？",
      en: "7. Do unused allowances roll over?",
    },
    answer: {
      "zh-HK":
        "唔會。每個計費週期開始時會重設該月嘅 AI 語音分鐘、AI 文字回覆及包含的設定調校時間，未用完額度唔會累積轉至下期。",
      "zh-CN":
        "不会。每个计费周期开始时会重置当月 AI 语音分钟、AI 文字回复及配置调校额度，未用完部分不结转。",
      en: "No. Monthly AI voice, AI text, and included manual configuration allowances reset at the start of each billing cycle and do not roll over.",
    },
  },
  {
    id: "third_party_fees",
    question: {
      "zh-HK": "8. 除了方案月費與部署費，仲有冇可能涉及第三方或進階整合費用？",
      "zh-CN": "8. 除了方案月费与部署费，还可能有哪些第三方或进阶整合费用？",
      en: "8. Are there additional third-party or integration fees?",
    },
    answer: {
      "zh-HK":
        "方案月費與 HK$3,500 起標準部署費涵蓋對應計劃內的基礎渠道配置。若商戶需要進階 CRM 串接、多分店設定、跨部門轉接、特別電話線路、額外 +852 電話號碼租用、國際長途通話或付費 WhatsApp Business 範本訊息，可能涉及額外費用，所有適用項目均會經技術評估並於啟用前與貴司確認。",
      "zh-CN":
        "方案月费与 HK$3,500 起标准部署费涵盖对应计划内的基础渠道配置。若需进阶 CRM 对接、多门店设定、跨部门转接、特别电话线路、额外号码租赁、国际长途或付费 WhatsApp 模板消息，可能涉及额外费用，均会于评估及启用前确认。",
      en: "Advanced CRM integrations, multi-location deployments, departmental routing, custom workflows, special telephony lines, extra phone number rentals, international calls, and paid WhatsApp templates are subject to technical assessment and separate confirmation before activation.",
    },
  },
  {
    id: "minimum_contract",
    question: {
      "zh-HK": "9. 最低合約期係幾耐？點樣計費？",
      "zh-CN": "9. 最低合约期是多久？如何计费？",
      en: "9. What is the minimum contract period?",
    },
    answer: {
      "zh-HK":
        "Starter、Growth 及 Business 三個方案的最低首次服務合約期均為 3 個月，並採用按月計費（Monthly billing）。",
      "zh-CN":
        "Starter、Growth 及 Business 三个方案的最低首次服务合约期均为 3 个月，并采用按月计费。",
      en: "All three plans require a minimum initial commitment of 3 months, billed monthly.",
    },
  },
  {
    id: "launch_offer_duration",
    question: {
      "zh-HK": "10. 品牌推出優惠月費可以享用幾耐？Starter、Growth、Business 嘅語言同渠道分級係點計？",
      "zh-CN": "10. 品牌上线优惠月费可以享用多久？各方案的语言与渠道分级如何划分？",
      en: "10. How long can I retain the launch offer, and how do languages & channels differ by plan?",
    },
    answer: {
      "zh-HK":
        "優惠月費於新客戶整個「首次約定合約期」內有效（選擇較長的首次合約期例如 6 個月可更長時間保留優惠月費）。功能分級方面：Starter 支援廣東話及網站 AI 助理；Growth 支援任選兩種語言（於廣東話、普通話、英語三選二）及「網站 + WhatsApp 或 AI 電話」額外一個渠道；Business 則包含三語支援及「網站 + WhatsApp + AI 電話」全渠道接待。",
      "zh-CN":
        "优惠月费于新客户整个「首次约定合约期」内有效（选择较长首次合约期如 6 个月可延长优惠时间）。功能分级方面：Starter 支持粤语及网站 AI 助理；Growth 支持任选两种语言及「网站 + WhatsApp 或 AI 电话」额外一个渠道；Business 包含三语支持及「网站 + WhatsApp + AI 电话」全渠道接待。",
      en: "Launch pricing stays in effect for your entire initial agreed contract period (choose a longer initial contract such as 6 months to keep the rate longer). By plan: Starter includes Cantonese on Website; Growth includes your choice of any 2 languages on Website + 1 additional channel (WhatsApp or Phone); Business includes all 3 languages across Website + WhatsApp + Phone.",
    },
  },
  {
    id: "after_initial_contract",
    question: {
      "zh-HK": "11. 首次優惠合約期完結之後會點樣收費？",
      "zh-CN": "11. 首次优惠合约期结束后如何收费？",
      en: "11. What happens after my initial promotional contract ends?",
    },
    answer: {
      "zh-HK":
        "首次優惠合約期屆滿後，優惠月費不會自動延續至其後續約期，將按該方案適用的標準月費（Starter HK$2,000／月、Growth HK$3,200／月、Business HK$8,200／月）及雙方協定的續約條款收費。",
      "zh-CN":
        "首次优惠合约期届满后，优惠月费不会自动延续至后续续约期，将按该方案适用的标准月费（Starter HK$2,000／月、Growth HK$3,200／月、Business HK$8,200／月）及双方约定的续约条款收费。",
      en: "Once your initial promotional contract ends, promotional rates do not automatically extend; the applicable standard monthly rate (Starter HK$2,000, Growth HK$3,200, Business HK$8,200) applies subject to the agreed renewal terms.",
    },
  },
  {
    id: "upgrade_downgrade",
    question: {
      "zh-HK": "12. 之後可以升級方案，或於 Growth 增加渠道／切換雙語語言組合嗎？",
      "zh-CN": "12. 日后可以升级方案，或在 Growth 增加渠道／调整双语组合吗？",
      en: "12. Can I upgrade or downgrade my plan?",
    },
    answer: {
      "zh-HK":
        "可以。當查詢量增長或需要新增第三種語言、同時使用 WhatsApp 與電話渠道時，你可以聯絡專員評估並按雙方協定升級方案或調整配置。",
      "zh-CN":
        "可以。随业务增长或需要新增第三种语言、同时使用 WhatsApp 与电话渠道时，您可随时联系专人评估并按约定升级或调整方案。",
      en: "Yes. As enquiry volume grows or you need to add a third language or both WhatsApp and Phone channels, our team can help review usage and adjust or upgrade your plan under your agreement.",
    },
  },
  {
    id: "annual_discount",
    question: {
      "zh-HK": "13. 有冇額外嘅年繳折扣或者年費優惠計劃？",
      "zh-CN": "13. 有没有额外的年付折扣或年费优惠计划？",
      en: "13. Is there an additional annual plan discount?",
    },
    answer: {
      "zh-HK":
        "目前並無額外年繳折扣或獨立年費價目表，所有方案均按月計費。若你想更長時間保留品牌推出優惠月費，可以於首次簽約時選擇較長的首次合約期，於約定期內持續享有對應優惠月費。",
      "zh-CN":
        "目前不设额外年付折扣或独立年费档位，所有方案均为按月计费。若想延长优惠月费享用时间，可在首次签约时选择较长的首次合约期。",
      en: "There is no separate annual billing tier or additional annual discount; all plans are billed monthly. To retain launch pricing for longer, choose a longer initial contract period at signing.",
    },
  },
] as const;

export function getPlanById(planId: string | null | undefined): PricingPlan | undefined {
  const clean = (planId || "").trim().toLowerCase();
  return PRICING_PLANS.find((plan) => plan.id === clean);
}

export function buildPricingJsonLd(siteUrl: string): Record<string, unknown> {
  const promo = getLaunchPromotionConfig();
  const baseUrl = siteUrl.replace(/\/$/, "");
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "OfferCatalog",
        name: "Orai Service AI Customer Service Plans",
        url: `${baseUrl}/pricing`,
        itemListElement: PRICING_PLANS.map((plan) => ({
          "@type": "Offer",
          name: `${plan.name["zh-HK"]} Plan`,
          description: `${plan.positioning["zh-HK"]} — ${plan.languageLabel["zh-HK"]} · ${plan.channelLabel["zh-HK"]}`,
          priceCurrency: "HKD",
          price: promo.active ? plan.launchOfferMonthlyHkd : plan.standardMonthlyHkd,
          url: `${baseUrl}/#pricing`,
        })),
      },
      {
        "@type": "FAQPage",
        mainEntity: PRICING_FAQS.map((item) => ({
          "@type": "Question",
          name: item.question["zh-HK"],
          acceptedAnswer: {
            "@type": "Answer",
            text: item.answer["zh-HK"],
          },
        })),
      },
    ],
  };
}
