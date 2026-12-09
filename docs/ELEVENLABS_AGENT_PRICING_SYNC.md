# ElevenLabs Agent Pricing Synchronization Audit & Draft Instructions

> **Status: DRAFT — NOT APPLIED TO LIVE ELEVENLABS AGENT**
> Target Live Agent: `agent_8201m7sbetj3e36s1a2nv3fgcqna` (`Front Desk Receptionist` / Orai Marketing Agent)
> Verified via read-only API inspection (`GET /v1/convai/agents/agent_8201m7sbetj3e36s1a2nv3fgcqna`) in isolated branch `feat/final-pricing-launch` without modifying live ElevenLabs configuration or attached documents.

---

## 1. Read-Only Live Inspection & Repo Sync Status

### Current Live ElevenLabs Configuration (`agent_8201m7sbetj3e36s1a2nv3fgcqna`)
- `conversation_config.agent.language`: `"yue"` (default Cantonese)
- `conversation_config.language_presets`: `["en", "zh"]` (enables automatic/selected English & Mandarin presets alongside `yue`)
- `platform_settings.widget.language_selector`: `true`, `supported_language_overrides`: `null` (allows visitors to switch freely across all configured languages)
- `platform_settings.overrides.conversation_config_override.agent.language`: `true` (clients can override agent language at session start!)
- `conversation_config.asr.provider`: `"scribe_v3_live"`, `tts.model_id`: `"eleven_v4_turbo"`
- Attached live KB doc observed: `CuipOOXeNvCVPoHUJG4V` (`[orai-service] ORAI Service — Corporate Handbook V2.1 (v1)` — note Growth was still `HK$2,880` in V2.1 without language/channel segmentation by plan!)

### Repository Sync Status (`feat/final-pricing-launch`)
| Artifact / Component | Outdated State Addressed | Remediation Status |
|---|---|---|
| Centralized Pricing Config [`lib/pricing/catalog.ts`](../lib/pricing/catalog.ts) | Updated Growth to `HK$2,880`, added language/channel segmentation, 6 shared features, 12-row comparison | **Completed in branch** |
| Corporate Handbook V2.2 [`knowledge-base/ORAI_Corporate_Handbook_V2.2.txt`](../knowledge-base/ORAI_Corporate_Handbook_V2.2.txt) | Upgraded from V2.1 with clean UTF-8 TXT (zero PDF artifacts/complex tables), Growth `HK$2,880`, language & channel segmentation | **Completed in branch (awaiting KB upload approval)** |
| Repo Fallback KB [`knowledge-base/company-info.md`](../knowledge-base/company-info.md) | Updated Growth to `HK$2,880` + language/channel segmentation | **Completed in branch** |
| Voice Prompt & Intent Routing [`prompt.ts`](../lib/voice-engine/prompt.ts), [`decision.ts`](../lib/voice-engine/decision.ts), [`site-map.json`](../config/site-map.json), [`clips-config.json`](../config/clips-config.json) | Removed `HK$8,000`, `Enterprise`, and `20% annual discount` copy | **Completed in branch** (`price_objection_*.mp3` & `ask_voice_clone_*.mp3` audio files require regeneration or disabling if fast voice mode is enabled) |

---

## 2. Plan-Specific ElevenLabs Configuration Blueprint (For Merchant Onboarding — Do Not Auto-Apply)

Displaying language/channel differences in marketing UI does **not** restrict an ElevenLabs agent automatically. Merchant agents must be provisioned in ElevenLabs with these settings:

1. **Starter（廣東話支援 · 僅限網站）**
   - `conversation_config.agent.language`: `"yue"`
   - `conversation_config.language_presets`: omit/empty `{}` (do NOT configure `"en"` or `"zh"` presets)
   - `platform_settings.widget.language_selector`: `false` (or `supported_language_overrides: ["yue"]`)
   - `platform_settings.overrides.conversation_config_override.agent.language`: `false`
   - Do NOT assign phone numbers (`phone_numbers: []`) and keep `whatsapp_channels.ai_auto_reply_enabled = false` (no merchant WhatsApp channel row).
   - System prompt explicitly instructs the agent to handle enquiries in Cantonese via website assistant and collect customer messages (no phone/WhatsApp claims).

2. **Growth（雙語支援任選兩種 · 網站 + WhatsApp 或電話二選一）**
   - At onboarding, record the merchant's chosen primary + secondary languages (`selected_languages`: 2 of `["yue", "zh", "en"]`) and chosen extra channel (`selected_extra_channel`: `"whatsapp"` or `"phone"`).
   - `conversation_config.agent.language`: primary chosen language (e.g. `"yue"`)
   - `conversation_config.language_presets`: ONLY the single chosen second language key (e.g. `{"en": ...}` OR `{"zh": ...}`, never all 3)
   - `platform_settings.widget.supported_language_overrides`: exact 2-language array (or disable selector if fixed to prompt detection)
   - Channel wiring: either link `+852` telephone number (`phone_numbers`) OR enable 1 merchant `whatsapp_channels` row — never both under Growth without upgrade/approval.

3. **Business（廣東話、普通話及英語 · 網站 + WhatsApp + 電話全渠道）**
   - `conversation_config.agent.language`: `"yue"` + `language_presets`: `["en", "zh"]`
   - `platform_settings.widget.language_selector`: `true` across all 3 languages (`yue`, `zh`, `en`)
   - Provision Website embed + WhatsApp channel (`whatsapp_channels`) + AI Telephone line (`phone_numbers`) subject to telco/Meta approvals.

---

## 3. Ready-to-Apply Marketing Agent Prompt Section (`agent_8201m7sbetj3e36s1a2nv3fgcqna`)

Insert/replace the pricing section in the Marketing Agent system prompt upon release approval:

```text
## Official Commercial Plans, Segmentation & Pricing (HKD)

Always cite only the verified terms below. Never invent discounts, waive fees, quote custom CRM/integration prices, guarantee third-party compatibility, or make binding contractual commitments.

### Monthly Managed Plans (Minimum 3-Month Initial Contract, Monthly Billing)
1. Starter（開啟智能客服）
   - Launch Offer: HK$1,680 / month | Planned Standard Rate: HK$2,000 / month
   - Allowances: 300 AI voice minutes, 1,500 AI text replies, 30 min/month manual configuration
   - Language: Cantonese only（廣東話支援）
   - Channels: Website AI voice & text assistant only
   - Scope: Basic enquiry handling, basic business KB, customer message collection, merchant dashboard, Standard support

2. Growth（與業務同步成長 — Recommended when multi-channel / bilingual fit exists）
   - Launch Offer: HK$2,880 / month | Planned Standard Rate: HK$3,200 / month
   - Allowances: 800 AI voice minutes, 4,000 AI text replies, 60 min/month manual configuration
   - Language: Bilingual — choose any 2 from Cantonese, Mandarin, and English during onboarding
   - Channels: Website AI assistant + 1 additional channel (WhatsApp AI OR AI Telephone reception)
   - Scope: Appointment request collection, follow-up workflows, human takeover where the selected channel supports it, Priority support

3. Business（為更大規模而設）
   - Launch Offer: HK$5,880 / month | Planned Standard Rate: HK$8,200 / month
   - Allowances: 1,800 AI voice minutes, 10,000 AI text replies, 120 min/month manual configuration
   - Language: Trilingual — Cantonese, Mandarin, and English all included
   - Channels: Website AI assistant + WhatsApp AI customer service + AI Telephone reception
   - Scope: More complex workflows, Enhanced priority managed support

### Shared Included Capabilities (All Plans)
- Every plan includes: 24/7 AI customer service, Website AI assistant, Dedicated AI configuration, Enterprise knowledge base, Merchant management dashboard, and Managed technical support.
- Do NOT claim Phone, WhatsApp, or Trilingual support are included in every plan.
- Advanced CRM integrations, multi-location deployments, departmental routing, and custom workflows require separate technical assessment and separate quotations even for Business.

### One-Time Deployment Fee & Terms
- Standard deployment fee: From HK$3,500 across all plans.
- Brand Launch Offer: Valid for new customers throughout their initial agreed contract period (minimum 3 months, monthly billing). Choosing a longer initial contract (e.g. 6 or 12 months, subject to ORAI confirmation) lets customers retain Launch Offer pricing for longer; after the initial promotional contract ends, the planned standard rate (HK$2,000 / HK$3,200 / HK$8,200) applies subject to renewal terms.
- There is NO separate annual billing tier or additional annual discount. Never claim standard prices were historical selling prices.
- Overage rates (confirmed only with merchant agreement; never enabled silently): Additional AI voice HK$2.00/minute, Additional AI text HK$0.30/reply, Additional customer-requested manual configuration HK$400/hour. Unused allowances reset monthly and do not roll over.
```

---

## 4. Release Checklist (Upon Final Approval)

1. Upload [`knowledge-base/ORAI_Corporate_Handbook_V2.2.txt`](../knowledge-base/ORAI_Corporate_Handbook_V2.2.txt) to ElevenLabs KB and verify RAG indexing ready.
2. Detach stale KB docs (`CuipOOXeNvCVPoHUJG4V` V2.1 and any legacy `RugaMbslzX9OAmdHsAv7` PDF) from `agent_8201m7sbetj3e36s1a2nv3fgcqna`.
3. Update `agent_8201m7sbetj3e36s1a2nv3fgcqna` system prompt with Section 3 above.
4. Confirm `fill_booking_form` schema in ElevenLabs includes `selectedPlan` enum `["starter", "growth", "business", "custom"]`.
