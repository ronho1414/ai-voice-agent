# ORAI Commercial Pricing, Margin & Metering Readiness Audit

> **Prepared in branch `feat/final-pricing-launch`** — Pre-release commercial readiness audit. Distinguishes **Completed in Branch**, **Proposed / Unverified Assumptions**, and **Production Blockers**.

---

## 1. Cost & Contribution Margin Analysis (25% / 50% / 75% / 100% Utilization)

### Evidence Status & Cost Basis
- **Previously Reported Audit Figures (Unverified against live billing invoices):**
  - ElevenLabs Creator annual subscription: ~`US$18.33 / month` (~`HK$143 / month`), including `275` voice minutes **pooled at the workspace/platform level** (not per merchant).
  - Additional ElevenLabs voice marginal cost: ~`HK$0.624 / min`.
  - Observed voice LLM cost: ~`HK$0.185 / min`.
  - Combined variable AI Voice cost: **`HK$0.809 / min`** (excluding telephony).
  - Observed WhatsApp AI reply cost: **`HK$0.073 / reply`**.
- **Read-Only Live Billing Inspection (`GET /v1/user/subscription`):** Returned `{ "next_invoice": null }` with plan tier / remaining credit fields omitted or null for the inspected key, so live ElevenLabs invoice totals remain **UNVERIFIED** directly via API and must be verified inside the ElevenLabs Billing dashboard before commercial go-live.
- **Methodology Note (No Double-Counting):** Rather than subtracting the pooled 275-minute platform subscription across every merchant card, the variable-cost model below charges **`HK$0.809 / min`** for every utilized merchant voice minute plus **`HK$0.073 / reply`** for every AI text reply. At small initial customer counts (1–2 accounts total <= 275 min/mo), the pooled US$18.33/mo base fee covers those initial minutes, making marginal cost slightly lower at very low aggregate platform volume while fixed US$18.33/mo exists even at 0 volume.
- **Unverified Non-AI Cost Buckets (Must Be Verified Separately):**
  1. **Telephony termination per-minute fees** (inbound/outbound carrier SIP / Twilio / HK telco termination).
  2. **+852 / regional telephone number monthly DID rental**.
  3. **Meta / WhatsApp Business Platform conversation/template fees** (free within 24h customer service replies under current service conversation rules, paid only for business-initiated templates).
  4. **Hosting & Database incremental allocation** (Vercel Pro, Supabase Pro, storage).
  5. **Human Managed Configuration Time** (`30` / `60` / `120` min/month included per plan; valued at commercial reference rate `HK$400/hr`, equivalent to `HK$200` / `HK$400` / `HK$800` opportunity cost if fully consumed).

### Margin Tables (Before Unverified Telephony, DID Rental, Infra & Human Config Opportunity Cost)

#### Starter — Launch `HK$1,680` / Planned Standard `HK$2,000` (300 voice min · 1,500 text replies · 30 min config)

| Utilization | Voice Min | AI Text Replies | AI Voice Cost (`HK$0.809/m`) | AI Text Cost (`HK$0.073/r`) | Total AI+LLM Cost | Launch Margin (`HK$`) | Launch GM % | Standard Margin (`HK$`) | Standard GM % |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| **25%** | 75 | 375 | HK$60.68 | HK$27.38 | **HK$88.05** | **HK$1,591.95** | 94.8% | **HK$1,911.95** | 95.6% |
| **50%** | 150 | 750 | HK$121.35 | HK$54.75 | **HK$176.10** | **HK$1,503.90** | 89.5% | **HK$1,823.90** | 91.2% |
| **75%** | 225 | 1,125 | HK$182.03 | HK$82.13 | **HK$264.15** | **HK$1,415.85** | 84.3% | **HK$1,735.85** | 86.8% |
| **100%** | 300 | 1,500 | HK$242.70 | HK$109.50 | **HK$352.20** | **HK$1,327.80** | **79.0%** | **HK$1,647.80** | **82.4%** |

*Starter sensitivity check at 100% usage:* Subtracting `HK$200` (30 min human config opportunity cost @ HK$400/hr) leaves `HK$1,127.80/mo` (Launch) to absorb telephony minutes, +852 number rental, and shared hosting.

#### Growth — Launch `HK$2,880` / Planned Standard `HK$3,200` (800 voice min · 4,000 text replies · 60 min config · Bilingual + Website & 1 extra channel)

| Utilization | Voice Min | AI Text Replies | AI Voice Cost (`HK$0.809/m`) | AI Text Cost (`HK$0.073/r`) | Total AI+LLM Cost | Launch Margin (`HK$`) | Launch GM % | Standard Margin (`HK$`) | Standard GM % |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| **25%** | 200 | 1,000 | HK$161.80 | HK$73.00 | **HK$234.80** | **HK$2,645.20** | 91.8% | **HK$2,965.20** | 92.7% |
| **50%** | 400 | 2,000 | HK$323.60 | HK$146.00 | **HK$469.60** | **HK$2,410.40** | 83.7% | **HK$2,730.40** | 85.3% |
| **75%** | 600 | 3,000 | HK$485.40 | HK$219.00 | **HK$704.40** | **HK$2,175.60** | 75.5% | **HK$2,495.60** | 78.0% |
| **100%** | 800 | 4,000 | HK$647.20 | HK$292.00 | **HK$939.20** | **HK$1,940.80** | **67.4%** | **HK$2,260.80** | **70.7%** |

*Growth sensitivity check at 100% usage:* At the approved Growth launch price of **HK$2,880** (`HK$320` / `10.00%` promotional saving vs HK$3,200 standard), subtracting `HK$400` (60 min human config opportunity cost @ HK$400/hr) leaves `HK$1,540.80/mo` (Launch) to absorb telephony termination, +852 DID rental, and shared hosting.

#### Business — Launch `HK$5,880` / Planned Standard `HK$8,200` (1,800 voice min · 10,000 text replies · 120 min config)

| Utilization | Voice Min | AI Text Replies | AI Voice Cost (`HK$0.809/m`) | AI Text Cost (`HK$0.073/r`) | Total AI+LLM Cost | Launch Margin (`HK$`) | Launch GM % | Standard Margin (`HK$`) | Standard GM % |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| **25%** | 450 | 2,500 | HK$364.05 | HK$182.50 | **HK$546.55** | **HK$5,333.45** | 90.7% | **HK$7,653.45** | 93.3% |
| **50%** | 900 | 5,000 | HK$728.10 | HK$365.00 | **HK$1,093.10** | **HK$4,786.90** | 81.4% | **HK$7,106.90** | 86.7% |
| **75%** | 1,350 | 7,500 | HK$1,092.15 | HK$547.50 | **HK$1,639.65** | **HK$4,240.35** | 72.1% | **HK$6,560.35** | 80.0% |
| **100%** | 1,800 | 10,000 | HK$1,456.20 | HK$730.00 | **HK$2,186.20** | **HK$3,693.80** | **62.8%** | **HK$6,013.80** | **73.3%** |

*Business sensitivity check at 100% usage:* Subtracting `HK$800` (120 min human config opportunity cost) leaves `HK$2,893.80/mo` (Launch) to absorb telephony minutes, +852 DID rental, and infra.

#### Overage Margin Validation
- **Additional AI Voice (`HK$2.00 / min`)**: vs `HK$0.809 / min` AI+LLM -> **HK$1.191 / min** (`59.6%`) headroom before PSTN/SIP termination. Safe if SIP termination <= `HK$0.40/min`.
- **Additional AI Text (`HK$0.30 / reply`)**: vs `HK$0.073 / reply` -> **HK$0.227 / reply** (`75.7%`) headroom (provided paid Meta templates are billed separately).
- **Additional Manual Config (`HK$400 / hour`)**: Covers senior implementation labor transparently.

---

## 2. Usage Metering Audit Across Channels

| Channel / Signal | Current Source in Codebase | Metering Status | Duplicate / Edge-Case Protections | Known Gaps & Limitations |
|---|---|---|---|---|
| **ElevenLabs Telephone Voice** | `conversations` (`channel = 'phone'`, `duration_seconds`, `started_at`) via `ingest_elevenlabs_call` | **Measured in `computeBillingUsageSummary`** | Exact seconds summed across period (no per-call round-up); deduplicated on `provider_conversation_id` / `id`; transcripts excluded from text replies | Relies on ElevenLabs post-call webhook arriving reliably; missed/failed mid-call disconnects without webhook need periodic reconciliation |
| **Website AI Voice** | `conversations` (`channel = 'web'`, `duration_seconds`, `started_at`) | **Measured in `computeBillingUsageSummary`** | Same exact-seconds aggregation & `provider_conversation_id` deduplication | Same webhook dependency; note legacy `conversations` rows do not distinguish `web` voice vs pure `web` text if future widget runs text-only turns over webhook without metadata |
| **WhatsApp AI Text Replies** | `whatsapp_messages` (`direction = 'outbound'`, `sender_type = 'ai'`, `status in ('sent','delivered','read')`) | **Measured in `computeBillingUsageSummary`** | Excludes `inbound`, `human`, `system`, `failed`, `queued`, `template`, `is_stream_fragment`, `retry_of`, `voice_transcript_only`, and `audio`/voice notes | Currently `WHATSAPP_TEXT_INBOX_ENABLED` is disabled in Production; Meta webhook/send reconciliation only records rows once merchant WhatsApp channel is provisioned |
| **Website AI Text Replies** | `usage_metering_events` (`metric_type = 'text_reply'`, `channel = 'web_text'`) | **Schema ready; ingestion hook NOT YET wired** | Idempotent unique `(organization_id, idempotency_key)` constraint ready in DB | ElevenLabs widget text-only chats on customer sites currently log post-call transcripts as `conversations`, not individual logical text turns. Disclosed transparently in Dashboard `unmeasuredSources`! |
| **WhatsApp Voice Notes** | Excluded from normal `text_reply`; tracked separately as `whatsappVoiceNoteEvents` | **Classified separately** | `message_type === 'audio'` / `metadata.is_voice_note_tts` excluded from text reply count | Needs dedicated metering multiplier/webhook tag when audio TTS replies are enabled |
| **Monthly Config Minutes (30/60/120m)** | Stored in `organization_subscriptions.included_config_minutes` | **Admin-configurable allowance** | Routine fault resolution is contractually separated | Manual time-log table not built for MVP; disclosed transparently in `unmeasuredSources` |
| **80% & 100% Alerts** | Computed dynamically + persisted to `usage_alert_events` | **Implemented & idempotent** | Unique constraint `(organization_id, billing_period, metric_type, threshold_percent)` prevents duplicate alert spam | Email/Slack/WhatsApp webhook notifications to merchants/admins on alert creation are NOT yet automated (currently visible in Customer & Admin dashboards) |

---

## 3. Feature Availability & Commercial Honesty Check

| Capability Advertised | Availability Classification | Notes |
|---|---|---|
| 24/7 AI Customer Service | `production_ready` | Verified on `/` & backend webhooks |
| Cantonese / Mandarin / English Support | `production_ready` | Verified across widget & voice engine (`yue` / `zh` / `en`) |
| AI Telephone Receptionist | `production_ready` | Verified via ElevenLabs telephony integration |
| Website AI Assistant | `production_ready` | Verified via `MarketingVoiceEmbed` + `/embed.js` |
| WhatsApp AI Customer Service | `by_activation` | Marked transparently on pricing page as subject to channel activation (`WHATSAPP_TEXT_INBOX_ENABLED` off in Prod) |
| WhatsApp Live Inbox & Human Takeover | `by_activation` | Implemented in `integrate/pr4-pr5-main`, gated by feature flag & Meta channel activation |
| Customer Management Dashboard | `production_ready` | Updated in branch with Plan & Usage Panel |
| Knowledge Base Management | `production_ready` | Hybrid KB sync (`PDF`, `DOCX`, `FAQ`, notes) verified |
| Call History & Summaries | `production_ready` | Live on `/dashboard` |
| Customer Message & Follow-up Management | `production_ready` | Live `create_message` + `/dashboard` inbox |
| Managed AI Configuration & Maintenance | `production_ready` | `/admin` change requests + notification bell + new subscription manager |

---

## 4. Dashboard Readiness Assessment
- **Customer Dashboard ([CustomerDashboard.tsx](../components/dashboard/CustomerDashboard.tsx), [CustomerOverviewPanel.tsx](../components/dashboard/CustomerOverviewPanel.tsx))**:
  - **Completed in branch**: Loads `GET /api/platform/customer/plan` (strict tenant isolation via `requireCustomerAuth`), displays contracted monthly price (`contracted_monthly_price_hkd` decoupled from public catalog), billing period (`Asia/Hong_Kong`), contract dates & promo expiry, deployment fee, voice & text progress bars, 80%/100% banners (Soft Digital palette, zero bright red), overage policy, and honest `unmeasuredSources` disclosure when unassigned or when website text turns are uninstrumented.
- **Admin Dashboard ([OraiAdminDashboard.tsx](../components/admin/OraiAdminDashboard.tsx))**:
  - **Completed in branch**: `用量監控` tab now calls `GET /api/platform/admin/subscriptions` (`requireSuperAdmin`), shows public Launch Offer flag status separately from per-org contracts, lists all orgs + usage + alerts, allows assigning/updating contracted plan/price/dates/caps (`PUT /api/platform/admin/subscriptions`), and lists incoming website `consultation_leads`.

---

## 5. Remaining Blockers Before Commercial Production Launch
1. **Verify Live Provider Billing**: Confirm actual ElevenLabs workspace tier, overage invoice rate, local `+852` telco termination/DID costs in Production accounts.
2. **Apply Production Migration**: Run `supabase/migrations/20261210020000_commercial_pricing_and_metering.sql` against Production Supabase after approval.
3. **ElevenLabs Agent & KB Sync**: Apply Section 2 of [ELEVENLABS_AGENT_PRICING_SYNC.md](./ELEVENLABS_AGENT_PRICING_SYNC.md) to `agent_8201m7sbetj3e36s1a2nv3fgcqna`, replace stale PDF `RugaMbslzX9OAmdHsAv7`, and re-record or disable `ask_voice_clone_*.mp3` / `price_objection_*.mp3` clips if used.
4. **Assign Initial Production Organization Subscription**: Set `orai-service` (and any onboarding tenant) via `/admin` -> `用量監控` -> `分配方案`.
5. **Confirm Historical Price Policy**: Keep `NEXT_PUBLIC_ORAI_SHOW_COMPARATIVE_DISCOUNT` unset/`false` until legal/commercial approval confirms comparative/strikethrough pricing display rules.

---

## 6. Release & Rollback Procedure

### Controlled Release Sequence (After Explicit Approval)
1. Merge `feat/final-pricing-launch` into deployment branch (`main` / release PR) after independent CI & `orai-test-runner` pass.
2. Take Supabase backup snapshot and apply `supabase/migrations/20261210020000_commercial_pricing_and_metering.sql` (strictly additive — introduces 4 new tables without altering existing schema).
3. Verify `organization_subscriptions`, `usage_metering_events`, `usage_alert_events`, `consultation_leads` RLS policies via `verify-migrations` / SQL smoke check.
4. Deploy Vercel Production build; verify `/#pricing`, `/pricing`, consultation form submission, `/dashboard`, `/admin`.
5. Update ElevenLabs agent prompt & swap KB file `RugaMbslzX9OAmdHsAv7` -> updated handbook.

### Rollback Procedure
1. **Website / App Rollback (< 2 min)**: Instant Vercel Deployment rollback to previous Production deployment SHA. Because all `20261210020000` tables are additive and unused by old code, old deployments operate without errors.
2. **Launch Promotion Toggle (Zero-Deploy)**: Set `NEXT_PUBLIC_ORAI_LAUNCH_OFFER_ACTIVE=false` in Vercel Environment Variables and redeploy to revert public site display to Standard Rates without touching existing `organization_subscriptions`.
3. **ElevenLabs Agent Rollback**: Re-attach backed-up prompt version and previous KB document inside ElevenLabs Agent revision history.
4. **Database Rollback (Only if clean removal required)**: Since no existing columns were modified, new tables (`consultation_leads`, `usage_alert_events`, `usage_metering_events`, `organization_subscriptions`) can remain dormant or be dropped in reverse dependency order inside a transaction after exporting `consultation_leads`.

---

## 7. Plan-Specific Language & Channel Enforcement Readiness Assessment

Auditing the codebase and live ElevenLabs configuration confirms that **commercial segmentation currently relies on Managed Onboarding discipline rather than automated backend enforcement**. Frontend plan labels and pricing tables do NOT enforce runtime restrictions.

### Audited Gaps by Layer
1. **Language Enforcement (`public.agents.language_mode` & ElevenLabs)**
   - **Database Schema Gap**: `public.agents.language_mode` CHECK constraint (`'trilingual' | 'cantonese' | 'english' | 'mandarin'`) in [`001_multi_tenant_foundation.sql`](../supabase/migrations/001_multi_tenant_foundation.sql#L55) cannot express Growth's bilingual pairs (`yue+en`, `yue+zh`, `zh+en`), defaults hardcoded to `'trilingual'` in [`lib/platform/store.ts`](../lib/platform/store.ts#L196), and is display-only metadata never pushed to ElevenLabs.
   - **ElevenLabs Runtime Gap**: Read-only inspection of `agent_8201m7sbetj3e36s1a2nv3fgcqna` shows `language: "yue"`, `language_presets: ["en", "zh"]`, `widget.language_selector: true`, and `overrides.conversation_config_override.agent.language: true`. Because `scribe_v3_live` and LLM auto-detect spoken languages, Starter (Cantonese-only) or Growth (any 2) merchants would still respond in unsubscribed languages unless ElevenLabs `language_presets`, `widget.supported_language_overrides`, `conversation_config_override.agent.language`, and each tenant agent's system prompt are explicitly restricted during onboarding.
2. **Channel Enforcement (`whatsapp_channels`, Phone Webhook, Dashboard Routes)**
   - **WhatsApp Channel & Inbox (`lib/platform/whatsapp-inbox.ts`, `/api/platform/customer/whatsapp`)**: Currently gated globally by `WHATSAPP_TEXT_INBOX_ENABLED` + `whatsapp_channels` rows (`ai_auto_reply_enabled`). Provisioning/activating a merchant `whatsapp_channels` row does NOT currently check whether `organization_subscriptions.plan_id` permits WhatsApp (`growth` with WhatsApp selected, or `business`), nor prevent a Growth tenant from enabling both WhatsApp and a telephone line concurrently.
   - **Telephone Ingestion (`POST /api/webhooks/elevenlabs`, `ingest_elevenlabs_call`)**: Accepts `'phone'` calls for any active mapped `elevenlabs_agent_id` without checking subscription channel entitlement (intentional for fail-safe webhook logging, so billing/entitlement checks must happen at phone number assignment in ElevenLabs/Admin rather than dropping already-connected call logs).
   - **Appointments (`POST /api/platform/customer/appointments` & tool intake)**: Starter does not market appointment request collection, yet DB/API schema does not hard-block appointment rows for Starter.

### Minimum Safe Enforcement Plan (Without Overengineering or Disrupting Active Tenants)
1. **Extend `organization_subscriptions` cleanly (future follow-up migration before multi-merchant Growth/Starter onboarding)**: Add `selected_languages text[]` (1 item for Starter `['yue']`, 2 items for Growth, 3 for Business) and `selected_channels text[]` (`['website']`, `['website','whatsapp']` or `['website','phone']`, or all 3).
2. **Server-Side Admin Guardrails**: Enforce language-count and channel-count validation inside `PUT /api/platform/admin/subscriptions` and admin `whatsapp_channels` activation, rejecting mismatches (e.g., enabling WhatsApp on Starter or enabling both WhatsApp + Phone on Growth without custom override) rather than hiding buttons only on the frontend.
3. **Onboarding Provisioning Checklist**: Pair each tenant's ElevenLabs agent creation with the blueprint in Section 2 of [ELEVENLABS_AGENT_PRICING_SYNC.md](./ELEVENLABS_AGENT_PRICING_SYNC.md) while keeping existing active accounts (`orai-service`) unaffected.

