# Orai Service — Project Status, System Audit & Security Review

> Pending release branch (2026-12-10, isolated worktree `feat/final-pricing-launch`): **Final Commercial Pricing, Plan Segmentation & Handbook V2.2** updated Growth launch rate to `HK$2,880/月`, added Starter/Growth/Business language & channel segmentation (`廣東話／網站 AI`、`雙語任選／網站+1渠道`、`三語／全渠道`), custom monochrome SVG plan/spec icons with Soft Digital + Deep Graphite highlighted Growth card layout, single deployment/3-month contract line beneath cards, 6 genuinely shared features under「所有方案均包含」, 12-row detailed plan comparison (`#pricing-comparison`), UTF-8 [ORAI_Corporate_Handbook_V2.2.txt](../knowledge-base/ORAI_Corporate_Handbook_V2.2.txt), plan enforcement readiness assessment in [COMMERCIAL_PRICING_READINESS_AUDIT.md](./COMMERCIAL_PRICING_READINESS_AUDIT.md), and ElevenLabs agent blueprints in [ELEVENLABS_AGENT_PRICING_SYNC.md](./ELEVENLABS_AGENT_PRICING_SYNC.md). Production Vercel, Production Supabase, and live ElevenLabs Agent `agent_8201m7sbetj3e36s1a2nv3fgcqna` remain **UNMODIFIED** pending final release approval.

> Latest milestone (2026-11-27): **WhatsApp Live Inbox & Human Takeover (`integrate/pr4-pr5-main`, Staging `dpl_8wNTt5quJ3iAm98XyQrZugjA6dS3`)** delivered Orai-controlled multi-tenant WhatsApp message routing, PostgreSQL advisory/mode-version anti-race human takeover, sequential ElevenLabs Text-only WebSocket AI worker reusing live Agent prompts/KB/human history (`contextual_update`), SSE + polling Dashboard WhatsApp Inbox (`#09090B` design system), 24-hour Meta Customer Service Window enforcement, and fail-closed `agent_token` rotation (`20261127060000` + `20261127080000`). Production (`main` / `ai-voice-agent` / `oraiservice.com` / `jkzjluyldahlifufoiql`) and the existing ElevenLabs US test number (`+1 555-175-8159` / `1465505606651153`) remain untouched.

## Consolidated Feature Status Table (2026-11-27)

| Feature / Subsystem | Implemented | Locally Tested | Staging Verified | Production Deployed | Remaining Blockers |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Public Marketing Site & Domain/SEO (`/`, `/beauty`, `robots.txt`, `sitemap.xml`) | Yes | Yes (`test:domain`) | Yes (`orai-pr4-staging`) | Yes (`bb7b371`) | Production release of stabilization fixes (`0.28.1` pin, client-tool validation) awaiting PR approval |
| Official ElevenLabs Homepage Widget & Client Tools (`navigate_website`, `calculate_plan_cost`, `fill_booking_form`) | Yes (`0.28.1` pinned + CSP blob fallback) | Yes (`test:domain` 10/10) | Partial (loaded on `/`; client-tool fix awaiting staging redeploy) | Partial (`bb7b371` predates stabilization fixes) | Redeploy stabilization commit to `orai-pr4-staging`; remove blob runtime patch once upstream adds native `yue` |
| Embed Client Config API (`GET /api/client-config`) | Yes (`404` missing / `503` DB fail) | Yes (`test:domain`, `test:security`) | Yes (`503` fail-closed verified on `dpl_8wNTt5quJ3iAm98XyQrZugjA6dS3`) | Partial (prior code lacked `503` guard) | Configure `embed_clients` in staging/production before client rollout |
| Multi-Tenant Auth, RBAC, CSRF & Tenant Isolation (`/admin`, `/dashboard`) | Yes | Yes (`test:security` 31/31) | Yes (`orai-pr4-staging` + RLS) | Partial (`oraiservice.com` auth gated) | Production Supabase migration & real customer account provisioning gated by approval |
| Orai Beauty Demo Appointment Booking (`/beauty`, `/api/public/beauty/appointments`) | Yes | Yes (`test:booking` 8/8) | Partial (PR #4/#5 verified; demo merchant only) | No (no prod DB migration) | Distributed rate limit (WAF), privacy/retention policy, production migration approval |
| Managed Agent Change Requests & Notification Bell | Yes | Yes (`test:managed-agent` 31/31) | Yes (`orai-pr4-staging` 6 Edge checks) | No (awaiting PR merge) | Final PR review & production DB migration `20261124160158_managed_agent_requests.sql` |
| AI Message Inbox & Human Follow-up V1 (`/dashboard`, `create_message`, Orai First-party Tenant) | Yes (unified `agent_token` + `x-orai-tool-secret`/`Bearer`, First-party Tenant `orai-service`, `/admin/messages` `410`) | Yes (`test:messages` 8/8) | Yes (`orai_mkt_rot` rotated & old `orai_mkt` revoked; `/dashboard` verified live) | No | TTL purge policy; PR merge & production migration |
| WhatsApp Live Inbox & Human Takeover (`/dashboard` Inbox, `POST /api/webhooks/whatsapp`, ElevenLabs Text WebSocket) | Yes (Orai backend router, per-channel vaulted secrets, sequential AI job queue, anti-race `mode_version`, SSE, 24h window & templates, `whatsapp-handoff` tool) | Yes (`test:whatsapp-inbox` 4/4, `test:whatsapp` 3/3) | Yes (`dpl_8wNTt5quJ3iAm98XyQrZugjA6dS3` + `20261127080000`: live ElevenLabs Text WS, Take Over reload persistence, silent Human Mode, Resume AI `contextual_update` history, Message Inbox non-regression; synthetic channel cleaned up) | No | Meta Developer Test Number / HK `+852` WABA token + webhook registration in Meta Dashboard, real WhatsApp device E2E test, and prompt tuning to trim voice filler words in text-only mode |
| WhatsApp Cloud API (`v25.0` send, webhook GET/POST HMAC, status tracking) | Yes (`orai_admin_staging_test`, 2-phase idempotency & orphan-merge reconcile, Option A US channel preserved) | Yes (`test:whatsapp` 3/3) | Partial (`GET` param guard verified, `20261127080000` applied, `1465505606651153` untouched `ai_auto_reply_enabled=false`) | No | Meta Dashboard Webhook Verify & `messages` subscription; real Meta Test Number / HK `+852` send E2E; Business Verification for Live Mode |
| Google Calendar Real-Time Booking Integration (**Backend vs ElevenLabs Separated**) | ElevenLabs Agent: **Yes** / Orai Backend: **No** | No | No | No | Orai Backend / Supabase lacks Calendar OAuth, API client, free/busy slot lock, and dashboard two-way sync (ElevenLabs handles Calendar at agent layer) |

## Google Calendar Audit Summary (Code-Verified)

- **Layered Distinction (ElevenLabs Integration vs Orai Backend Integration):**
  - **ElevenLabs Agent Layer:** Google Calendar integration is configured and operational inside the ElevenLabs Agent platform.
  - **Orai Backend / Database Layer:** Neither Orai Backend API routes nor checked-in tools connect directly to Google Calendar (`googleapis`, `@google-cloud`, OAuth token tables, and `/api/*/calendar*` endpoints are absent from [package.json](../package.json) and `app/api/`). Local database appointments live in `public.appointments` (`pending`, `confirmed`, `rejected`, `cancelled`, `completed`) with Hong Kong timestamps (`+08:00`) via [lib/beauty/booking.ts](../lib/beauty/booking.ts), [lib/beauty/store.ts](../lib/beauty/store.ts), [lib/platform/store.ts](../lib/platform/store.ts), and [app/api/platform/customer/appointments/route.ts](../app/api/platform/customer/appointments/route.ts).
- **10-Point Capability Audit Matrix:**
  1. *Availability checking / Free-Busy*: Not implemented (preferred morning/afternoon/evening windows only).
  2. *Asia/Hong_Kong timezone*: Implemented for Beauty booking date validation (`+08:00` in [lib/beauty/booking.ts](../lib/beauty/booking.ts)) and HK display formatting in [CustomerDashboard.tsx](../components/dashboard/CustomerDashboard.tsx); not synced to external calendars.
  3. *Duplicate booking prevention*: Implemented for Beauty HTTP submissions via `request_key` + `request_hash` uniqueness in `appointments`; not enforced against external calendar events.
  4. *Concurrent booking conflicts*: No time-slot / resource exclusivity lock or calendar conflict detection exists across concurrent requests.
  5. *Booking confirmation*: In-app DB status only (`pending` -> `confirmed`); no Google Calendar event insert or guest invite.
  6. *Cancellation & rescheduling*: In-app `cancelled` / `rejected` status toggle and row delete only; no time/slot reschedule mutation (`appointment_time` edit) or external calendar PATCH/DELETE.
  7. *Merchant calendar isolation*: Multi-tenant PostgreSQL RLS isolates `appointments` by `organization_id`; per-tenant Google `calendarId` mapping does not exist.
  8. *OAuth credential security*: Not implemented (zero Google OAuth client, refresh token encryption, or token rotation code).
  9. *Dashboard synchronization*: [CustomerDashboard.tsx](../components/dashboard/CustomerDashboard.tsx) renders/mutates only PostgreSQL `appointments` rows; zero two-way sync or external webhook listener.
  10. *Failure & retry handling*: Beauty booking uses fail-closed DB error mapping (`503`/`409` in [lib/beauty/store.ts](../lib/beauty/store.ts)); no Google API retry, backoff, or compensating rollback exists.

## Cantonese Widget Compatibility Review (`@elevenlabs/convai-widget-embed@0.28.1`)

- **Upstream Bundle Empirical Verification:** Inspected `https://unpkg.com/@elevenlabs/convai-widget-embed@0.28.1/dist/index.js` (HTTP `200`, `1,595,681` bytes, classic IIFE bundle, no ESM `export`). The upstream language map `var Fy={en:{name:\`English\`,flagCode:\`us\`,languageCode:\`en\`},zh:...}` still omits `yue`, and runtime language sorting executes `i.value.map(e => Fy[e]).sort((e, t) => e.name.localeCompare(t.name))`, which throws on `Fy["yue"]` when unpatched.
- **Homepage Loader ([MarketingVoiceEmbed.tsx](../components/voicepilot/MarketingVoiceEmbed.tsx)):** Pins version `0.28.1`, fetches the script and patches `Fy` via `patchCantoneseLanguageEntry` (`ENGLISH_LANGUAGE_ENTRY_RE`) before executing via a `blob:` URL (`type="text/javascript"`), sets `<elevenlabs-convai language="yue">`, and falls back to loading the pinned CDN URL directly on fetch error or `<script>` error (`onBlobError`), revoking the `Blob` URL on settlement.
- **CSP Limitations:** Because unpatched `0.28.1` lacks `yue` in `Fy`, full Cantonese widget support currently requires CSP `script-src 'self' https://unpkg.com blob:` and `connect-src 'self' https://unpkg.com`. Under strict CSP forbidding `blob:` scripts or unpkg `fetch`, fallback loads unpatched `0.28.1` cleanly without unhandled exceptions, but upstream `Fy["yue"]` remains undefined for `yue`-defaulted agents until ElevenLabs adds native `yue` or Orai self-hosts a bundled patched script under `'self'`.
- **Merchant & Legacy Script Parity:** [public/embed.js](../public/embed.js) also pins `@0.28.1` and loads directly without `blob:` patching (clean for strict merchant CSPs on standard `Fy` languages; would require upstream `yue` or explicit opt-in for `yue` overrides). Legacy [orai-widget.js](../orai-widget.js) (`/orai-widget.js`) remains unmounted on `/` and still references unpinned CDN + stale `"var yy={en:"` selector.

## WhatsApp Retry Key & Reconciliation Verification

- **Retry & Orphan-Webhook Reconciliation Fix ([lib/platform/whatsapp.ts](../lib/platform/whatsapp.ts), [20261126160000_stabilization_audit_fixes.sql](../supabase/migrations/20261126160000_stabilization_audit_fixes.sql)):**
  - `reserve_whatsapp_outbound` preserves `idempotency_key` and `payload_hash` on `'queued'`, `'sent'`/`'delivered'`/`'read'` (`replay`), `'previous_failed'`, and `'in_flight'` (`409` with `idempotencyKey`) responses, rejecting payload mismatches (`409 conflict`).
  - `finalize_whatsapp_outbound` now consolidates any early webhook-created orphan row matching `(phone_number_id, wa_message_id)` when `wa_message_id` arrives after a post-Meta `503` finalize failure: re-links `whatsapp_status_events`, preserves monotonic delivery status (`delivered`/`read`) and timestamps, deletes the orphan duplicate cleanly without `23505` collisions, and retains the original `idempotency_key` + `payload_hash`.
  - `POST /api/platform/admin/whatsapp/send` supports explicit `{ action: "reconcile", reservationId | idempotencyKey, waMessageId }` (authenticated `super_admin` + CSRF, zero Meta API call) and exposes `idempotency_key` in admin status queries.

## Multi-Channel Agent & Prompt Audit Summary

- **Channel Isolation:** Website Client Tools (`navigate_website`, `calculate_plan_cost`, `fill_booking_form`) execute only inside browser `elevenlabs-convai:call` listeners ([MarketingVoiceEmbed.tsx](../components/voicepilot/MarketingVoiceEmbed.tsx), [public/embed.js](../public/embed.js)); WhatsApp and telephone calls have no DOM listener and cannot invoke website client tools, provided the agent prompt restricts UI tool calls to website sessions.
- **Channel Classification:** Fixed in [lib/platform/messages.ts](../lib/platform/messages.ts) (`detectElevenLabsChannel`): ignores unsubstituted `{{...}}` placeholders (preventing web chats from turning into `phone`), inspects explicit `X-ElevenLabs-Channel`, matches `whatsapp:` prefixes and Meta numeric `Phone Number ID`s in `{{system__called_number}}` (`WHATSAPP_PHONE_NUMBER_ID` / 13–20 digit IDs) to classify `whatsapp` cleanly, and uses formatted digit validation for `phone`.
- **WhatsApp Architecture Distinction:** Current `public.whatsapp_channels` + `WHATSAPP_ACCESS_TOKEN` / `WHATSAPP_APP_SECRET` / `WHATSAPP_WEBHOOK_VERIFY_TOKEN` (`Phone Number ID 1465505606651153`, `WABA 1789220752190224`, `Graph v25.0`) operate strictly as **Orai Admin/Staging test channel (`scope = 'admin'`)**. Future multi-tenant merchant WhatsApp support will require per-merchant vaulted credentials + registered `whatsapp_channels` rows (`scope = 'merchant'`).

## Prioritized Production-Readiness Checklist

1. **[P0 — Security & Secrets]** Never ship unpinned/runtime-patched widget blobs under strict CSP without `'self' https://unpkg.com blob:` + `connect-src`, or switch to upstream `yue`-native bundle when released; keep all WhatsApp, ElevenLabs, and Supabase keys in server-only secrets with rotation runbooks; ensure every production merchant agent receives dedicated `agent_tool_credentials`.
2. **[P0 — Data Integrity & Migrations]** Apply `20261126023000`, `20261126140000`, and `20261126160000` migrations cleanly in order; remove/forbid any local JSON fallback paths outside local dev (`lib/admin/store.ts` legacy non-public helpers should also be audited before scaling).
3. **[P1 — Live End-to-End Acceptance]** Complete Meta Webhook `Verify and save`, live `hello_world` send + status webhook (`sent`/`delivered`/`read`), interactive browser login test on `/admin` & `/dashboard`, and re-test live ElevenLabs `create_message` across `web`, `whatsapp`, and `phone`.
4. **[P1 — Prompt Alignment & Multi-Channel Safety]** Split live ElevenLabs system prompt cleanly into unified sections (Persona/Voice, Single Pricing Reference matching HK$8,000 setup + usage tiers, Channel-aware Tool Rules: call Web DOM tools only in website chat; use `create_message` across all channels; include explicit `X-ElevenLabs-Called-Number: {{system__called_number}}` Dynamic Variable) without leaving duplicate or conflicting booking/pricing rules.
5. **[P2 — Compliance, Retention & Limits]** Define PII retention/TTL anonymization policy for `messages`, `whatsapp_messages`, and `conversations`; add WAF rate limits on public endpoints (`/api/client-config`, `/api/public/beauty/appointments`); complete Meta Business Verification before switching WhatsApp to Live Mode.
6. **[P2 — Google Calendar (If Requested for Scope)]** Design encrypted per-tenant Google OAuth storage (`private`/`vault`), timezone-aware FreeBusy lookup, transactional booking + compensating rollback on API failure, and webhook sync.

## Latest Audit Verification & Staging Status (2026-11-27)

- **Branch & Verification (`integrate/pr4-pr5-main`):** Prior stabilization baseline `69fb7d5` and WhatsApp/audit follow-up `45ff8f4` extended with **Orai First-party Tenant (`Orai Service`, `slug: orai-service`, [20261127020000_orai_first_party_tenant.sql](../supabase/migrations/20261127020000_orai_first_party_tenant.sql))**:
  - Independent `orai-test-runner` passed **95/95** across all 7 suites (`test:domain` 10/10, `test:security` 31/31, `test:booking` 8/8, `test:webhooks` 5/5, `test:managed-agent` 31/31, `test:messages` 7/7, `test:whatsapp` 3/3), `tsc --noEmit` (0 errors), `eslint` (0 errors), `next build` (31/31 pages), and local port `3014` HTTP/CSRF/fail-closed smoke checks.
- **Staging Deployment & Live Acceptance (`https://orai-pr4-staging.vercel.app`, Deployment `dpl_9ypoKUtq4jA7wQj8KfddUE8Mi3uU`):**
  - Full Staging DB backup saved prior to migration; applied `20261126160000_stabilization_audit_fixes.sql` & `20261127020000_orai_first_party_tenant.sql` strictly on Staging (`wnajobvcldveajtdvbwg`).
  - Provisioned `Orai Service` (`20bc2eab-4e7e-4183-a0b6-ca6d1f35cff8`), `orai-official@example.test` (`customer_admin`), bound `agent_8201m7sbetj3e36s1a2nv3fgcqna` (immutable ownership enforced in `elevenlabs_agent_ownership`), registered existing secret SHA-256 hash into `agent_tool_credentials`, and migrated historical `MSG-000003` & `MSG-000005` (+ 4 events, 1 internal note, 2 notifications -> `0` remaining `admin` messages).
  - Live `vercel curl` + Supabase JWT verification confirmed: `POST /api/tools/elevenlabs/create-message` via `x-orai-tool-secret` created `MSG-000006` (`channel: web`, HTTP `200`); cross-agent impersonation rejected `403`; signed `/api/webhooks/elevenlabs` post-call webhook synced `200` and auto-linked `MSG-000006` (`conversation_linked`); `/dashboard` APIs returned `MSG-000006`/`000005`/`000003`, `1` conversation, `3` unread notifications; Salon A `MSG-000001` rejected `404` from Orai Org; retired `/api/platform/admin/messages` returned `410 Gone` for `super_admin`; `/api/platform/admin/overview`, `/api/platform/admin/change-requests`, `/api/platform/admin/whatsapp/send`, and `/api/client-config` fail-closed `503` all verified `READY`.
  - Production (`main` / `ai-voice-agent` / `oraiservice.com` / `jkzjluyldahlifufoiql`) remains completely untouched.

## AI Message Inbox & Human Follow-up V1 (2026-11-26, staged on `integrate/pr4-pr5-main`)

- **Database & Tenant Isolation (`supabase/migrations/20261126023000_message_inbox.sql`):**
  - Added `public.messages` (`MSG-000001` identity reference, `inbox_scope` in `'admin'|'merchant'`, `category` across 6 enum values, `status` in `'pending'|'in_progress'|'completed'`, optimistic `version`, `idempotency_key`, `payload_hash`), `public.message_events` (immutable audit trail), `public.message_internal_notes` (private staff notes scoped to owning merchant org or `super_admin`), and locked `public.agent_tool_credentials` (revoked from `public, anon, authenticated`; service-only).
  - Reused `public.notifications` by adding `kind` (`'agent_request'|'message'`), nullable `request_id`/`organization_id`, and `message_id`, with updated `notifications_read` RLS so merchant members see only their tenant's notifications and `super_admin` sees admin-scoped notifications (`organization_id is null`) without cross-tenant leakage.
  - Added immutability trigger (`private.guard_message_immutability`) preventing edits to original message content, sender/recipient identity, tenant ownership, or already-linked `conversation_id`, plus `private.link_messages_on_conversation_sync` on `public.conversations` to auto-link mid-call merchant messages when post-call webhooks sync transcripts.
  - All mutations go through service-only RPCs `public.set_agent_tool_credential(...)`, `public.create_elevenlabs_message(jsonb)`, and `public.message_inbox_command(uuid, uuid, text, jsonb)`.
- **ElevenLabs Server Tool (`POST /api/tools/elevenlabs/create-message`):**
  - Enforces **agent-scoped credentials**: every merchant agent authenticates via its own per-agent Bearer token stored exclusively as a SHA-256 hash in `public.agent_tool_credentials`, while `ELEVENLABS_MARKETING_TOOL_SECRET` authenticates exclusively the Orai marketing agent (`ORAI_MARKETING_AGENT_ID`, default `agent_8201m7sbetj3e36s1a2nv3fgcqna` -> `inbox_scope = 'admin'`).
  - Never trusts caller-supplied `organizationId`, `merchantId`, or unverified `X-ElevenLabs-Agent-Id` overrides: if `X-ElevenLabs-Agent-Id` (`{{system__agent_id}}`) is supplied and does not match the credential's bound agent identity, the endpoint rejects with HTTP `403 Forbidden` (blocking cross-agent impersonation); fails closed with `503`/`401` and `{"ok":false,"recorded":false}` when unconfigured or invalid.
  - Supports multiple legitimate distinct messages in the same conversation while deduplicating retries cleanly (via `X-Idempotency-Key` or conversation + payload SHA-256 hash) and rejecting reused keys with changed payloads (`409`).
- **Dashboards & Notifications:**
  - Added **「留言及跟進」** (`components/messages/MessageInboxPanel.tsx`) to both Customer Dashboard (`/dashboard` -> `/api/platform/customer/messages`) and Admin Dashboard (`/admin` -> `/api/platform/admin/messages`) with pending badges, summary cards (`待處理` / `跟進中` / `已完成`), search, status/category filters, newest-first sorting, internal follow-up notes, status audit trail, and linked conversation transcript viewer.
  - Extended `NotificationBell` (`components/managed-agent/NotificationBell.tsx`) to route `kind === "message"` alerts directly to the corresponding message detail view.
- **Verification & Deployment Status (2026-11-26):**
  - Independent `orai-test-runner` local verification passed **90/90** tests (`domain 9`, `security 31`, `booking 8`, `webhooks 5`, `managed-agent 31`, `messages 6`), `tsc --noEmit`, `eslint` (0 errors), `next build`, and built-server HTTP/CSRF smoke checks on port 3014.
  - Staging Supabase (`wnajobvcldveajtdvbwg`) tables backed up locally (`2` orgs, `3` profiles, `2` agents, `5` conversations, `1` appointment, `2` prefs, `24` requests, `84` notifications), `20261126023000_message_inbox.sql` applied cleanly (`messages`, `message_events`, `message_internal_notes`, `agent_tool_credentials` verified), `ELEVENLABS_MARKETING_TOOL_SECRET` & `ORAI_MARKETING_AGENT_ID` set on `orai-pr4-staging`, and staging merchant agent credentials seeded as SHA-256 hashes.
  - Deployed commit `15c89bf` on `integrate/pr4-pr5-main` to isolated `orai-pr4-staging` (`dpl_DcfhJ5kFquNKXTvwQXVZqVaxMuE3` at `https://orai-pr4-staging.vercel.app`).
  - Live hosted API verification against `https://orai-pr4-staging.vercel.app/api/tools/elevenlabs/create-message` (via `vercel curl` passing Deployment Protection): invalid Bearer rejected (`401`), cross-agent impersonation `staging-salon-a` -> `staging-salon-b` rejected (`403`), marketing secret -> `staging-salon-a` rejected (`403`), valid `staging-salon-a` `callback_request` recorded (`200`, `MSG-000001`), duplicate retry replayed (`200`, `replayed: true`), second distinct message without phone recorded (`200`, `MSG-000002`), and marketing agent `business_enquiry` recorded (`200`, `MSG-000003`) strictly to `inbox_scope = 'admin'` and `super_admin` notification.
  - Live hosted Supabase `message_inbox_command` RPC verified: Salon A blocked (`403`) from modifying Admin message, `super_admin` status update (`in_progress`, `v2`), internal note (`note_added`), optimistic lock conflict (`400`), audit events (`created`, `status_changed`, `note_added`), and Salon B isolation (`0` messages).
  - Hosted browser verification (`https://orai-pr4-staging.vercel.app`): public `/`, `/admin`, and `/dashboard` rendered `HTTP 200` with zero console errors, `#demo-booking-form` and `<elevenlabs-convai>` intact; interactive authenticated `/admin` & `/dashboard` inbox UI checks require interactive sign-in, and unauthenticated external Server Tool calls to `orai-pr4-staging.vercel.app` currently encounter Vercel Authentication (`401`) unless `x-vercel-protection-bypass` header is supplied from Vercel's Automation Bypass settings.
- **Retention & Privacy Notes:**
  - Personal contact details (`sender_name`, `contact_phone`) and `message_content` are protected by tenant/admin RLS and cascade-delete on organization removal (`on delete cascade` / `conversations` `on delete set null`). Automated TTL purging / PII redaction schedule remains unresolved prior to multi-tenant production launch and requires a formal data-retention policy. Production (`main` / `ai-voice-agent`) remains untouched.

## Domain Integration PR (#6, merged in `bb7b371`) — 2026-11-25

- `codex/domain-integration` (`33a4f57`) merged to `origin/main` (`bb7b371`) and serves `https://oraiservice.com/` (canonical, OG, `robots.txt` + `sitemap.xml`, `noindex` on `/admin`, `/dashboard`, `/beauty`, and `lib/site.ts` embed origin config). Existing embeds retain their script origin and strict CSRF stays unchanged.
- `integrate/pr4-pr5-main` merges `origin/main` (`bb7b371`) with PR #4 (`412a3f6`) and PR #5 (`a7bd916`). Safe default `NEXT_PUBLIC_SITE_INDEXING` remains `false`, ensuring isolated staging keeps `robots.txt` `Disallow: /` and empty `sitemap.xml`.
- Earlier PR #6 domain gate on `a258a51` passed 40/40 (`domain 5 + security 27 + booking 8`), typecheck, lint, default/indexable builds, HTTP and headless Edge checks.
- Detailed configuration, approvals and rollback: [DOMAIN_INTEGRATION.md](./DOMAIN_INTEGRATION.md). Production release of PR #4/#5, Production Auth/DB migrations, email receipt and real ElevenLabs production webhook rollout remain separate gated approvals.

---

**Date:** 2026-11-24  
**Branch:** `main` (commit `a258a51`)  
**Target:** `main`  
**Framework:** Next.js 15.5.29 (React 19, TypeScript, Tailwind CSS)  
**Database & Auth:** Supabase (PostgreSQL 15+, Supabase Auth SSR, RLS)  
**Production Hosting:** Vercel (`https://ai-voice-agent-five-tau.vercel.app`)  
**Hosted Database:** Supabase Cloud (`https://jkzjluyldahlifufoiql.supabase.co`)

---

## 1. Verified Functionality

### A. Authentication & Session Management
- **Supabase Auth Integration (`@supabase/ssr`):**
  - Native cookie-based session handling via `withPlatformRequest` adapter.
  - Automatic token refresh persisted into HttpOnly, SameSite=Lax, Secure cookies.
  - Rejection of legacy cookie formats (`orai_auth_session`, `vp_admin`).
- **Session Expiry & Validation:**
  - Database-backed session validation via `private.current_session_is_active()`.
  - Expired, revoked, or banned user tokens cannot access tenant records or APIs.
- **Logout:**
  - `DELETE /api/platform/auth/session` calls `supabase.auth.signOut({ scope: "local" })` and clears all auth cookies.
  - Immediate invalidation verified; cookie replay is rejected.
- **Role-Based Authorization (RBAC):**
  - Roles enforced from PostgreSQL `profiles.system_role` and `organization_members.role` (never trusted from user metadata or frontend tokens).
  - Two primary tiers:
    - `super_admin`: Access to Orai Admin Dashboard (`/admin` and `/api/platform/admin/*`).
    - `customer_admin`: Access to Customer Dashboard (`/dashboard` and `/api/platform/customer/*`).
  - Cross-role elevation and customer tampering rejected.

### B. Multi-Tenant Data Isolation (Customer A vs Customer B)
- **Organization-Scoped Storage & Queries:**
  - Every tenant-owned table (`conversations`, `appointments`, `knowledge_sources`, `agents`, `usage_records`) references `organization_id`.
  - Backend route handlers bind all queries strictly to the caller's verified `auth.organizationId`.
- **Verified Isolation Matrix:**
  - **Conversations:** Customer A cannot list, view, or mutate Customer B's call logs or transcripts.
  - **Appointments:** Customer A cannot list, update status, or delete Customer B's appointments.
  - **Knowledge Base:** Customer A cannot list, create, update, or delete Customer B's documents or FAQs.
  - **Usage Records:** Customer A cannot read or modify Customer B's call minutes or conversation counts.
  - Direct PostgreSQL RLS policies enforce isolation even if Next.js API routes were bypassed.

### C. Appointment Lifecycle
- **Creation:** Public booking submission via `/api/public/beauty/appointments` with rate limiting, input validation, and idempotency keying.
- **Confirmation:** Transition from `pending` -> `confirmed`.
- **Completion:** Transition from `confirmed` -> `completed` (automatically moves record to the "已完成記錄" section).
- **Reversion:** Transition from `completed` -> `confirmed` (moves record back to the active appointments section).
- **Deletion:** Permanent removal via `DELETE /api/platform/customer/appointments?appointmentId=...`.
- **Validation:** Database trigger `private.enforce_appointment_transition()` ensures only permitted state machine transitions occur.

---

## 2. Supabase Migrations & Row Level Security (RLS)

All database migrations are located in `supabase/migrations/`:

| Migration File | Purpose | Local Test Status | Hosted DB Status |
| :--- | :--- | :--- | :--- |
| `001_multi_tenant_foundation.sql` | Core schemas (`organizations`, `profiles`, `members`, `agents`, `conversations`, `appointments`, `usage_records`) & initial RLS | Applied | Applied |
| `002_rls_write_hardening.sql` | Column-level update grants and customer admin helper functions | Applied | Applied |
| `20261123105304_auth_tenant_isolation.sql` | Hardens auth session checks into schema `private`, sets explicit table grants | Applied | Applied |
| `20261123110214_beauty_appointment_requests.sql` | Adds appointment request hash, time window, and state transition trigger | Applied | Applied |
| `20261123233500_update_appointment_transition.sql` | Permits reversible appointment transitions (`completed` <-> `confirmed`) & adds `appointments_delete` policy | Applied | Applied |

### Security Measures & Defense-in-Depth
1. **Private Schema Helpers:** Security definer functions (`current_session_is_active`, `is_super_admin`, `is_customer_admin_for`) are placed in the `private` schema, uncallable by `anon` or public roles.
2. **Column-Level Revocation:** Update permissions on sensitive columns (`system_role`, `organization_id`, `status`) are revoked from `authenticated`.
3. **Same-Origin Mutation Protection:** `isSameOriginMutation` validates request origin against the Host header, mitigating cross-site state-changing requests.

---

## 3. Local Verification vs. Hosted Production Checks

### A. Local Environment Checks (Automated Test Suite)
- **Database Engine:** In-memory PostgreSQL 15 (`@electric-sql/pglite`) running all migrations from scratch.
- **Test Results:** 35 passing tests, 0 failures, 0 skipped (`npm run test:security`, `npm run test:booking`, `tests/production-data.test.ts`).
- **TypeScript Typecheck:** `tsc --noEmit` passed with 0 errors.
- **Production Build:** `next build` passed successfully, producing 24 optimized static and dynamic routes.

### B. Hosted Database Checks (`https://jkzjluyldahlifufoiql.supabase.co`)
- **Minimal Schema Fix Execution (Verified):**
  - Executed minimal fix script in Supabase SQL Editor:
    1. `GRANT DELETE ON public.appointments TO authenticated;`
    2. Created `appointments_delete` policy for authenticated customer admins and super admins.
    3. Recorded version `20261123233500` in `supabase_migrations.schema_migrations`.
  - Verification query output confirmed `appointments_delete` policy is active for `DELETE` commands.
  - Appointment revert (`completed` <-> `confirmed`) and appointment deletion are now fully operational in the database.
- **Account & Profile Audit:**
  - Exactly 1 customer admin exists (`test@orai.hk`, role `user` / `customer_admin` for `test-org`).
  - **Zero `super_admin` accounts exist** in the hosted database. Admin dashboard (`/admin`) login will reject all users until an administrator is provisioned with `system_role = 'super_admin'`.
- **Existing Records:**
  - 3 existing appointment records remain intact (`陳小姐`, `wong 先生`, `Orai`). No production data was altered.

### C. Hosted Vercel Health Checks (`https://ai-voice-agent-five-tau.vercel.app`)
- **Public & Dashboard Pages:**
  - `GET /` -> HTTP 200 (OK)
  - `GET /beauty` -> HTTP 200 (OK)
  - `GET /dashboard` -> HTTP 200 (OK)
  - `GET /admin` -> HTTP 200 (OK)
- **API Authorization Guard:**
  - `GET /api/platform/admin/overview` (unauthenticated) -> HTTP 401 `{"error":"請先登入"}`
  - `GET /api/platform/customer/overview` (unauthenticated) -> HTTP 401 `{"error":"請先登入"}`
- **Auth Endpoint Configuration:**
  - `POST /api/platform/auth/session` -> HTTP 503 `{"error":"尚未設定 Supabase Auth"}`.
  - **Diagnosis:** Vercel project environment variables need `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` configured in the Vercel dashboard and redeployed, as `authConfigured()` evaluates to `false` in the deployed environment.

---

## 4. Remaining Blockers Before Real Customer Onboarding

1. **Supabase Cloud Migration Status:**
   - **Resolved.** All required policies, triggers, and table grants (including `appointments_delete` and version `20261123233500`) are active.
2. **Vercel Production Environment Variables:**
   - Configure `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` in the Vercel dashboard and trigger a redeploy so Supabase Auth can process login requests on production.
3. **Super Admin Account Provisioning:**
   - Provision an administrative user in Supabase Auth and assign `system_role = 'super_admin'` in `profiles` to enable access to `/admin`.
4. **Out-of-Scope Production Integrations (Phase 2):**
   - ElevenLabs live webhook & Agent ID binding.
   - Live telephony / Twilio Hong Kong phone numbers.
   - WhatsApp business confirmation notifications.
   - Google Calendar sync.
4. **Out-of-Scope Production Integrations (Phase 2):**
   - ElevenLabs live webhook & Agent ID binding.
   - Live telephony / Twilio Hong Kong phone numbers.
   - WhatsApp business confirmation notifications.
   - Google Calendar sync.

---

## 5. Automated Test Results

Ran test suite with `@electric-sql/pglite` and Node.js native test runner on Windows:

```
✔ slug-only, missing password, invalid JSON and old admin password cannot log in (19.6ms)
✔ wrong password fails; customer login uses DB role and returns no tokens (9.4ms)
✔ Auth rate limiting is not reported as an incorrect password (0.6ms)
✔ Auth connectivity failures return service unavailable rather than incorrect password (0.9ms)
✔ old and forged custom cookies are rejected by both API families (1.2ms)
✔ merchant cannot enter either admin API; cross-tenant selection is rejected (5.8ms)
✔ requesting super_admin at login does not elevate a merchant (2.0ms)
✔ customer list and update APIs bind all data queries to authenticated tenant (9.4ms)
✔ cross-origin and missing-origin mutations fail before contacting Auth (0.4ms)
✔ same-origin check handles Next canonical localhost URL with actual loopback Host (0.4ms)
✔ Supabase refresh persists updated cookies (2.4ms)
✔ membership removal and admin demotion are observed on the next request (6.6ms)
✔ logout revokes session; replay of the old cookie is rejected (4.5ms)
✔ validation rejects missing fields, invalid dates, long notes and tenant spoofing (2148.9ms)
✔ network failure has actionable Chinese text without pretending the booking succeeded (0.3ms)
✔ public submission persists to Postgres and returns a pending receipt without personal details (8.6ms)
✔ missing configuration, merchant or migration returns a setup error rather than success (3.2ms)
✔ same idempotency key does not create a duplicate and changed payload is rejected (5.8ms)
✔ merchant A sees request after login; merchant B cannot read or change it (26.8ms)
✔ appointment confirm, complete, revert and delete lifecycle persists across restart and fresh login (224.9ms)
✔ pending request can be rejected; invalid status cannot be persisted (24.3ms)
✔ production with missing database settings cannot load local/example data (1.3ms)
✔ database errors cannot silently return local documents, notes or clients in production (22.6ms)
✔ failed writes are never acknowledged as locally saved in production (1.9ms)
✔ unavailable statistics are not reported as a genuine zero (0.6ms)
✔ tenant A and B can only read their own organization and tenant rows (1189.0ms)
✔ customer cannot promote self, insert privileged profile, delete profile, or edit memberships (5.8ms)
✔ safe own-profile and merchant fields remain editable (3.4ms)
✔ foreign tenant writes return no rows or reject ownership (8.2ms)
✔ viewers read own tenant but cannot write (3.4ms)
✔ anonymous users cannot read tenant data or call identity helpers (2.1ms)
✔ internal admin reads all tenants but cannot self-assign roles through Data API (1.7ms)
✔ inactive membership and inactive/suspended organization revoke tenant access immediately (3.5ms)
✔ revoked, expired, banned or anonymous Auth sessions cannot access data (5.2ms)
✔ same-tenant foreign keys prevent cross-tenant appointment links even for service role (2.3ms)

Total: 35 passing (0 failures, 0 skipped)
TypeScript check: PASSED (tsc --noEmit)
Next.js Production Build: PASSED (24/24 static/dynamic routes generated)
```

## ElevenLabs post-call transcription (feature branch, 2026-11-24)

Implemented POST /api/webhooks/elevenlabs using the pinned official SDK and the
unmodified request body, signature validation, 2 MiB input bound, strict MVP
payload projection, and retryable 503 responses for persistence failures.
Tenant ownership is resolved inside a service-role-only SQL function from the
unique agents mapping. Provider conversation uniqueness makes concurrent retries
idempotent; conflicting ownership is rejected. Existing rows and RLS remain.
Dashboard transcript disclosures retain legacy conversation rendering.

### Configuration and release steps

1. Review migration 20261124055712_elevenlabs_post_call.sql in staging first.
   Resolve duplicate non-empty agents.elevenlabs_agent_id mappings before applying.
   No hosted migration was executed by this feature task.
2. Provision each merchant's unique ElevenLabs agent ID in public.agents against
   the correct active organization. Do not accept tenant IDs from dynamic variables.
3. In ElevenLabs workspace settings create an HMAC post-call webhook targeting
   https://<your-approved-domain>/api/webhooks/elevenlabs. Select transcription
   events (post_call_transcription / transcript); leave audio and unredacted events
   disabled. Confirm the intended agents use this webhook and enable retries.
4. Copy its signing secret directly into Vercel Project > Settings > Environment
   Variables as ELEVENLABS_WEBHOOK_SECRET for the intended environment. Keep the
   Supabase URL and server-only SUPABASE_SERVICE_ROLE_KEY configured. Never prefix
   the signing secret with NEXT_PUBLIC_. Preview and Production require their own
   deliberate configuration. Redeployment requires separate approval.
5. The route uses HMAC, not browser login/Origin checks. Ensure Vercel deployment
   protection permits ElevenLabs requests to this one endpoint; do not disable
   protection indiscriminately. Localhost cannot receive hosted deliveries.
6. Enable provider-side transcript PII redaction and agree retention before real
   callers. MVP stores conversation transcript text and summary, timing, channel,
   provider IDs and call_successful flag only. It does NOT guarantee text contains
   no personal information: no local semantic PII detector is claimed. No raw
   payloads, dynamic variables, tool arguments, phone metadata, recordings or
   data_collection_results are stored or logged. Additional analysis requires
   explicit field review. Unknown mapped channels are currently web/phone only.
7. After approved staging release, make a fictional test conversation. Verify
   transcript and summary in tenant A, replay for one row, and verify tenant B
   cannot read it. Recheck mapping changes before reusing agents for another tenant.

Validation: official-SDK webhook unit tests pass (4/4). Full independent gate
results will be appended before PR delivery. Real provider delivery, hosted
migration, redaction configuration and browser UI are not yet verified.

MVP limitations: the existing conversations list still returns full rows rather
than a paginated summary/detail API. The local duplicate test uses one PGlite
connection; production concurrent uniqueness is enforced by PostgreSQL's unique
index, but multi-connection stress testing was not performed. Agent UI was
implemented through Cursor Agent and reviewed by the implementation owner.
vercel.json disables automatic deployments for codex/elevenlabs-post-call only,
so pushing this review branch does not authorize or trigger a Vercel preview.

Final independent verification: security 28/28, webhook 4/4, booking 8/8;
typecheck, lint (0 errors, 9 existing warnings), build and diff check passed.
Built HTTP smoke: homepage/beauty/dashboard 200, unauthenticated conversations
401, missing webhook secret 503. No failing gate remains. Hosted migration,
real provider delivery, redaction setup and interactive browser UI unverified.

## PR #4 Bugbot follow-up (2026-11-24)

- Ownership conflicts now return the permanent `ownership_conflict` result with
  HTTP 200, preserving the existing owner and preventing retry storms. Genuine
  RPC/database failures still return 503. RPC results are checked against the
  accepted result set before acknowledgement.
- createOrganization now provisions organization and agent via one service-only,
  SECURITY INVOKER PostgreSQL RPC. Constraint failures roll back the whole call;
  the application propagates errors instead of logging and reporting success.
  Local development also rejects duplicate non-empty provider agent IDs.
- Dashboard excerpt falls back to the first non-empty transcript turn, after
  trimmed summary and legacy text.
- Removed redundant service-role table grants from the pending feature migration.
  Existing auth-isolation migration supplies table privileges; both RPCs revoke
  PUBLIC/anon/authenticated execution and explicitly grant only service_role.
- Regression tests cover permanent acknowledgement, transient failure, immutable
  ownership, service-role provisioning, duplicate-agent/invalid-agent rollback,
  organization failure without orphan agents, and anonymous/authenticated RPC denial.
  No remote migration was executed. Apply the reviewed feature migration before
  releasing application code that calls create_organization_with_agent.

Initial targeted results: security 30/30, webhooks 5/5. Independent full gate pending.

Final independent Bugbot-fix gate: security 30/30, webhooks 5/5, booking 8/8;
typecheck, lint (9 existing warnings), build, diff check and built HTTP smoke pass.
No failing local gate remains. Hosted migration/provider delivery, true concurrent
connections and interactive browser UI remain unverified. Review branch automatic
Vercel deployment remains disabled. No remote migration, merge or deployment run.

## Staging readiness audit — 2026-11-24 (review baseline 4ae464c)

### Verified read-only findings

Hosted target inspected: jkzjluyldahlifufoiql. Treat as an existing environment,
NOT as an isolated staging database. Supabase connector performed SELECT-only
checks; no hosted schema, accounts, sessions or rows were modified.

- Duplicate non-empty ElevenLabs agent ID groups: **0** at audit time.
- agents/conversations/organizations all have RLS enabled. service_role has
  SELECT/INSERT/UPDATE on each, sufficient for ingestion row locking and inserts.
- Hosted conversations has the legacy columns but lacks provider/provider IDs,
  transcript JSONB, analysis JSONB, started_at/ended_at. Both PR ingestion and
  atomic provisioning RPCs are absent. PR #4 is NOT compatible until migrations.
- Hosted migration history: 20261123112258 auth_tenant_isolation,
  20261123112314 beauty_appointment_requests, 20261123233500. Earlier foundation
  tables exist despite 001/002 not appearing in history. Do NOT blindly db push
  local migration history onto this existing database or repair history here.
- Super Admin profiles: **0**. Password-capable, non-banned Super Admins: **0**.
  These are aggregates; no user email, password hash or credentials were output.
- Supabase development branches: **none**. No branch/project has been created.
- Existing Vercel origin https://ai-voice-agent-five-tau.vercel.app: GET /admin200,
  GET /api/platform/auth/session200, unauthenticated conversations401. These
  prove public availability/access rejection, NOT correct login or env values.
- Vercel management connector is not installed, CLI is unavailable, no .vercel
  project binding was found. Hosted env variable scopes, Supabase project target,
  Auth keys, Auth Site URL/redirect allowlist and working admin login remain
  UNVERIFIED. Public HTTP alone cannot verify these. Connect Vercel for read-only
  metadata review or have an operator inspect the settings below; never paste keys.

### Isolated staging plan and approval gates

No cloud environment was provisioned: creation may incur billing and apply schema
or deploy code, all outside the current no-remote-write boundary. Prepared local
migration/tests/probe are ready; hosted staging is NOT ready or claimed created.

1. Approve a separate Supabase project or persistent data-less branch named
   orai-pr4-staging. Branches have separate credentials; explicitly exclude data
   and storage cloning. Confirm costs and target project ref before creation.
   Keep production/existing database credentials out of staging entirely.
2. Disable automatic Git-to-Supabase migrations/branch merges and Vercel auto
   deployments during preparation. PR branch vercel.json currently disables
   codex/elevenlabs-post-call deployments. Keep that setting until a separately
   approved manual deployment to a dedicated Vercel project orai-pr4-staging.
3. On an EMPTY staging database only, apply migration files in order: 001,002,
   20261123105304,20261123110214,20261123233500,20261124055712, then
   20261124103151_immutable_agent_ownership.sql. Review CLI --help and dry-run
   against the explicitly approved staging target before execution. Never use
   the existing jkzjluyldahlifufoiql as the default linked target.
4. Verify schema/indexes/RLS, service-role execution, and authenticated/anon RPC
   denial. Any duplicate/ambiguous historical mapping must stop migration;
   do not silently select an owner or delete conflicting rows.
5. Provision fictional staging organizations A/B and separate Auth users plus
   one Orai admin. profiles.id must match auth.users.id; admin system_role is
   assigned only through trusted administration. Merchant memberships must be
   active customer_admin and organizations active. Do not reuse production
   users, passwords, agent IDs, telephone numbers or storage objects.
6. Configure TWO dedicated ElevenLabs staging agents, one per tenant. No real
   phone routing or customers. Authorize a manual staging deployment separately.
7. Rollback: disable staging webhook first, revert application to previous
   compatible version; preserve database evidence. Prefer forward fix. Never
   drop columns, destroy ownership tombstones or run down-migrations on existing
   environments as an automatic rollback. Staging teardown requires approval.

### Agent ownership protection (local, not remotely applied)

20261124103151 adds an RLS-protected provider-ID ownership registry, backfilled
from current mappings AND historical conversations. A private SECURITY DEFINER
trigger (fixed search_path, direct EXECUTE revoked) reserves each non-empty ID
for its original tenant. Neither service-role API edits nor delete/clear and
reinsert can move that ID to another tenant. Registry rows contain only IDs,
no transcript/PII, deliberately survive merchant deletion (no cascading FK), and
are inaccessible to authenticated/anon/service_role direct writes. Privileged
DB owners can still bypass controls; access must remain restricted and audited.

Never recycle provider agent IDs. Retired IDs remain reserved indefinitely;
new merchants require new agents. A same-tenant reinstatement is allowed.
Retired agents without a live mapping are ignored; delayed deliveries cannot
be routed to a new tenant. Any pre-existing reassignment before registry setup
without surviving historical evidence cannot be reconstructed: operator must
attest inventory or replace such agents before real traffic.

### Exact staging configuration checklist (after approval)

Vercel dedicated staging project > Settings > Environment Variables:
- NEXT_PUBLIC_SUPABASE_URL: isolated staging project URL.
- NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY (or legacy NEXT_PUBLIC_SUPABASE_ANON_KEY):
  SAME staging project's public key. Never use a service key here.
- SUPABASE_SERVICE_ROLE_KEY: SAME staging project's server-only key.
- ELEVENLABS_WEBHOOK_SECRET: generated signing secret for staging webhook only.
- ORAI_BEAUTY_ORGANIZATION_SLUG: fictional staging slug if testing Beauty flow.
- ELEVENLABS_API_KEY is unnecessary for verifying incoming webhooks; configure
  a separate staging key only for separately approved outgoing ElevenLabs work.
- ADMIN_PASSWORD and SESSION_SECRET do not authenticate current dashboards.
Scope keys to the dedicated staging project's intended Preview/custom staging
(or Production scope ONLY within that separate project), never Orai production.
Changing variables needs an approved deployment before it takes effect.

Supabase staging > Authentication > URL Configuration: Site URL is the fixed
staging HTTPS origin. Allow only exact staging callback/reset destinations used
by the app. Current email/password API does not use a redirect callback, so do
not invent a route or broadly wildcard production redirects. Confirm email Auth
is enabled, password-capable users are provisioned, admin role exists, sessions
are HttpOnly/Secure and merchant/admin login/logout work end-to-end.

ElevenLabs > Agents settings > Post-call webhooks: create staging HMAC webhook
at https://<approved-staging-host>/api/webhooks/elevenlabs; store generated secret
in Vercel without copying it into docs/logs. Enable transcription event
post_call_transcription (agent override UI may call it transcript), enable
retries and bind both staging agents to it. Disable audio, unredacted transcript,
unredacted audio and all unrelated events. Ensure Vercel Deployment Protection
permits this endpoint via a narrowly scoped supported exception/integration;
HMAC remains mandatory. Do not globally remove protection. Confirm with a signed
fictional delivery. Keep production webhook configuration untouched.

### PII, retention and deletion acceptance requirements

These are proposed release requirements, not a claim of implemented deletion:
- Fictional-only staging now. No real caller names, phone numbers, HKID/payment,
  medical details, recordings or production transcript copies. Summary and
  transcript BOTH require redaction; tool arguments/dynamic variables/raw events
  remain excluded. Logs contain only safe IDs/status, never content or secrets.
- ElevenLabs history redaction is Enterprise-only per official docs. Confirm
  entitlement and that redaction covers delivered webhook text/summary using
  synthetic markers. If unavailable or webhook remains unredacted, block real
  calls until application-side redaction is implemented and tested. Regex-only
  masking is not proof that all sensitive free text is removed.
- Proposed staging text retention: 7 days; proposed real-data text retention:
  30 days, pending business approval. Disable provider audio saving. Configure
  provider retention independently; database expiry is not provider deletion.
- Before real traffic implement/schedule tenant-scoped expiry, explicit deletion
  requests, and audit counts without transcript. Delete transcript, summary and
  analysis in Orai AND the provider; invalidate caches/exports; define backup
  expiry and restoration re-deletion. Limit actions to authorized staff.
- Retain minimal conversation-ID deletion tombstones so retries do not resurrect
  erased conversations. This is NOT yet implemented and blocks a real-data
  deletion promise. Agent ownership tombstones must not be removed by text purge.
- Deletion must respect linked appointment foreign keys; define retain/anonymize
  policy for appointments separately instead of cascading customer data blindly.

Sources: https://supabase.com/docs/guides/deployment/branching ;
https://supabase.com/docs/guides/auth/redirect-urls ;
https://elevenlabs.io/docs/eleven-agents/customization/privacy

### Prepared fictional end-to-end acceptance matrix

Use run-specific fixture IDs and record environment/ref/commit with evidence.
After explicit staging-write approval, set STAGING_BASE_URL (HTTPS hostname must
contain staging), STAGING_AGENT_ID, ELEVENLABS_WEBHOOK_SECRET and
STAGING_TEST_APPROVED=fictional-data-only in a secure local shell, then run
node scripts/staging-webhook-probe.mjs. The script was prepared, not executed
against any hosted target. It sends one invalid HMAC and two valid duplicate
fictional deliveries, prints statuses and a fixture ID, never the secret/body.

[ ] Admin logs in and creates A/B with distinct dedicated agents; duplicate agent
    attempt fails and creates neither partial merchant nor agent.
[ ] Probe invalid401; valid/duplicate200; DB exactly one provider conversation,
    tenant A ownership despite forged dynamic organization_id; transcript-only
    row shows first non-empty message; full roles/duration/channel visible.
[ ] A refresh/relogin retains row; B list/API cannot read or change A's row.
[ ] Normal user/anon cannot invoke ingestion/provisioning RPC or ownership writes.
[ ] Change A agent to B, clear/delete and recreate under B: all transfers rejected;
    delayed original ID never lands in B. Same-tenant reinstatement allowed.
[ ] Unknown agent200 ignored; malformed signed400; missing/invalid/expired HMAC401;
    missing server config503; genuine transient staging failure503 then retry
    persists once; permanent ownership conflict200 without changing owner.
[ ] Actual fictional ElevenLabs call ends and analysis completes; real signed
    webhook populates correct tenant. This validates provider interoperability,
    unlike the synthetic HTTP probe alone.
[ ] Synthetic PII markers are redacted in provider webhook, transcript AND summary;
    audio absent; expiry/delete/replay-resurrection tests pass before real callers.
[ ] Authorized cleanup only: remove fictional text/fixtures per recorded IDs,
    retain agent ownership/deletion tombstones and aggregate evidence.

Remaining blockers: staging provisioning/cost/target approval, Vercel settings
access, missing hosted admin, unapplied feature migrations, redaction entitlement
and coverage, retention/deletion machinery, approval for migration and staging
deployment/test writes. No hosted E2E or real provider success is claimed.

Final independent staging-preparation verification: security31/31, webhooks5/5,
booking8/8, typecheck/lint/build/diff check pass (9 existing lint warnings).
Local built HTTP smoke passes; staged probe syntax passes but no hosted probe
executed. Extra local SQL probe rejects conflicting current/historical owners.
New ownership protection is local code only until separately approved migration.

## Approved staging execution — actual progress 2026-11-24

User approved isolated staging setup, migrations, fictional accounts, deployment
and E2E tests, conditional on confirming any additional costs. Production remains
untouched; PR #4 remains unmerged.

- Organization confirmed by user: ronho1414's Org / jbzapppkcyvhaadwltec.
- Supabase quoted separate project additional monthly amount0; branch0.01344/hour.
  Chose separate project; no paid branch. No paid upgrade/add-on authorized.
- CREATED orai-pr4-staging, ref wnajobvcldveajtdvbwg, region ap-northeast-1,
  ACTIVE_HEALTHY. Before schema setup public application table count was0.
- APPLIED all five prerequisites to this empty staging project, then both new
  migrations: elevenlabs_post_call and immutable_agent_ownership. All7 succeeded.
  No existing/production database was targeted or copied.
- Verified both RPCs service-role-only (anon/authenticated execute=false), registry
  RLS=true, initial organizations/profiles/conversations counts all0.
- CREATED two fictional merchant records staging-salon-a and staging-salon-b,
  each with a draft agent and empty provider agent ID. No real agent IDs assigned.
- Vercel connection newly added by user, but both get_git_deployment_context and
  list_teams returned teams=[]. No deployment/team/plan/cost can be confirmed yet.
  Need the intended Vercel team/account slug or expanded team authorization.
- Created ignored .env.staging.local template pointed ONLY to staging. Missing
  SUPABASE_SERVICE_ROLE_KEY blocks use of supported Auth Admin API. Operator must
  paste the staging project's server key into the LOCAL file, not chat or docs.
  Public key/URL present. Do not copy any production service key.
- Prepared ignored local account provisioning helper data/staging-provision.mjs
  (syntax checked), to run via node --env-file=.env.staging.local after key setup.
  It creates test-admin plus two fictional merchant Auth users, confirms email via
  Admin API without sending email, persists random passwords only in ignored
  data/staging-test-accounts.json, links roles/memberships and checks password
  login and tenant isolation. NOT executed yet: no Auth users/admin claimed ready.
- No Vercel project/deployment, hosted webhook probe or actual ElevenLabs call
  performed yet. Existing31/5/8 local suites stand; no unrelated repeated audit.

Immediate operator actions: authorize the intended Vercel team or provide its
slug; insert staging server key from Supabase staging Settings > API Keys into
.env.staging.local. Never paste secrets into chat. After these prerequisites,
continue account setup, dedicated Vercel staging project/cost check, deployment,
then configure TWO new ElevenLabs staging agents. Copy their IDs (not API keys)
for tenant A/B mapping; webhook secret must go only into staging Vercel env and
local ignored staging env. Keep webhook disabled until endpoint is ready.

Vercel post-install recheck: connection exists, but get_git_deployment_context
and list_teams still return teams=[]. Need target team/account slug to request
team-specific authorization; installing alone did not expose a deployment scope.
Local staging config presence check (no values output): staging URL correct,
server key absent, signing secret absent. Auth Admin provisioning/deployment
remain pending these inputs; no extra cloud resources or deployments created.

## Vercel staging deployment — actual READY and protection checks (2026-11-24)

- Vercel team ronho1414 authorization now works; confirmed existing Hobby plan.
  Created only dedicated project orai-pr4-staging / prj_jFozNUtpm9Ak2b4aDXOoXV3lS2Y0.
  A request explicitly selecting Build Machines was rejected by the plan; retried
  WITHOUT paid build-machine settings. No plan upgrade or paid add-on purchased.
- Deployment dpl_BhCM2E7Y5uyayY93KfW121Zwborf is READY. Git source is exact PR4
  commit cf09b4c8efc255c550a4938ea6757c0d0773247d. No main merge or production
  project mutation. Vercel labels target=production inside this NEW dedicated
  staging project; this is not the existing ai-voice-agent production project.
- Canonical staging URL: https://orai-pr4-staging.vercel.app
- Commit alias: https://orai-pr4-staging-git-cf09b4c-ronho1414.vercel.app
- Immutable URL: https://orai-pr4-staging-fk0hbbbmw-ronho1414.vercel.app
- Complete webhook: https://orai-pr4-staging.vercel.app/api/webhooks/elevenlabs
- Deployment Protection remains enabled for ALL deployments of staging project.
  Generated a staging-project-only automation bypass; kept value solely in the
  git-ignored .env.staging.local as VERCEL_AUTOMATION_BYPASS_SECRET. No bypass
  value is printed here. Revoke after tests; it grants staging-project access,
  not a path-specific exception. App Auth and webhook HMAC remain required.
- Real external HTTP checks against canonical URL: no bypass -> protected401;
  x-vercel-protection-bypass but no signature -> app401 Invalid signature;
  bypass + valid HMAC on ignored fictional staging_probe -> app200 ignored.
  This proves the bypass/HMAC access path works, NOT real post-call persistence.
- Supabase URL was read back from Vercel env and equals ONLY
  https://wnajobvcldveajtdvbwg.supabase.co. Staging public key configured.
  SUPABASE_SERVICE_ROLE_KEY is still ABSENT (local and Vercel); no claim of
  working privileged database connectivity, test Auth accounts or sync success.
- A temporary local random ELEVENLABS_WEBHOOK_SECRET was generated for HMAC
  transport testing and set only on this staging project. It does NOT yet match
  a provider-created ElevenLabs webhook secret. Replace it with that webhook's
  actual signing secret before real provider testing and redeploy staging.
- Configure ElevenLabs request_headers with x-vercel-protection-bypass using
  the saved local bypass value. Header configuration may require ElevenLabs API;
  do not assume the Dashboard exposes custom headers. A Vercel browser login
  or this endpoint URL alone cannot authenticate ElevenLabs deliveries.

Immediate blockers remaining: staging server key via local ignored file,
provision the test admin/merchant Auth users, dedicated ElevenLabs agent IDs,
provider signing secret and automation-bypass header configuration, then approved
staging env update/redeployment and first actual fictional post-call test.
No product-code changes or repeated full audits were introduced for deployment.

## Staging integration execution — credentials supplied, hosted synthetic E2E passes

User supplied the provider signing secret and staging server key in local ignored
.env.staging.local. Values were transferred only into dedicated Vercel staging
project encrypted env; no secret values were printed or committed.

- Provisioned 1 test Super Admin and 2 fictional merchant Auth accounts using
  supported Supabase Auth Admin API. Passwords stay only in ignored
  data/staging-test-accounts.json. Supabase password login and A/B row isolation
  passed. No emails sent (test accounts created confirmed).
- Redeployed same cf09b4c to dpl_nEHcenaPvtQfgtoc7tnA1S53s1yX, READY.
  New immutable URL: https://orai-pr4-staging-bz4cxvaxd-ronho1414.vercel.app
  Canonical https://orai-pr4-staging.vercel.app now explicitly aliases this new
  deployment, not the previous missing-server-key build. Commit alias remains
  https://orai-pr4-staging-git-cf09b4c-ronho1414.vercel.app .
- Both staging Supabase public URL/key and server key configured in dedicated
  staging project's environments; data writes confirmed in wnajobvcldveajtdvbwg.
- Fixed LOCAL-only missing bypass entry after local env editing (restored the
  already-configured bypass, did not disable protection or create broad rules).
- Hosted synthetic post_call_transcription: invalid HMAC401, valid200 synced,
  duplicate200 synced, exactly1 Supabase row with2 speaker turns and30s duration.
  Supplied forged tenant B dynamic variables did not affect tenant A ownership.
  Retained fictional fixture ID staging_d9ca306fd33e43f4a2b81777cc07fb6c for review.
- Website API login works for admin/A/B. Admin organization API200; A sees its
  fixture, B cannot see it. Logout revokes old merchant cookies (replay401),
  relogin preserves correct visibility and persisted data. All sessions used by
  the main test were signed out afterward.
- Rechecked protection on new canonical deployment: no bypass401 protected,
  bypass without signature401 Invalid signature, bypass+valid HMAC200 ignored.
  These checks use synthetic ignored events, not an ElevenLabs-delivered call.
- Tenant A temporarily uses fictional provider ID staging_transport_probe_A
  for the synthetic test. Replace live mapping with the actual new A staging
  Agent ID when supplied; old fictional ID stays reserved to tenant A by design.
  Tenant B's provider ID remains blank. No real provider agent IDs reused.

Still pending: actual ElevenLabs staging Agent ID A (B optional until second
lane), provider webhook configured with clean endpoint plus
x-vercel-protection-bypass header, a real fictional conversation and observed
provider delivery. The user-supplied signing secret has been deployed, but its
match to provider configuration is not proven until that delivery. Interactive
browser UI remains unverified; dashboard APIs were tested, not rendered UI.

Independent hosted verification passed (target wnajobvcldveajtdvbwg, deployed
cf09b4c): retained synthetic fixture exactly1 row,2 turns,30s. A website login200
and conversations200 sees fixture once; B login200/list200 does not see it.
Revoked cookies401 for both. Protection bypass works. Independent pass created
no product rows and revoked its own test sessions. Interactive browser UI and
actual ElevenLabs-originated conversation remain unverified.

## Real staging Agent A mapping (2026-11-24)

User supplied Agent A URL; extracted provider ID
agent_7801m86m0v65fxw9n0twtx4ex54v (branch UI reference
agtbrch_4401m86m0wdsfgp9rk4fq045nbe2 is not part of agent_id).
Updated ONLY staging wnajobvcldveajtdvbwg merchant staging-salon-a draft/probe
mapping to this supplied Agent A ID, status active. Ownership registry reserves
it for tenant A. Existing synthetic probe ID remains reserved to A.

Staging webhook signing secret and automation bypass are present locally;
ELEVENLABS_API_KEY is absent from staging config, so provider agent settings,
webhook selection and request_headers cannot yet be read/configured via API.
No API key or webhook secret was requested in chat. Need provider-side staging
webhook bound to this agent and x-vercel-protection-bypass configured before a
real call, or a staging-scoped API key in ignored local config to complete that
setup. Mapping success is NOT proof of provider-originated webhook delivery.

Staging Agent B supplied and bound to staging-salon-b:
agent_0501m86m1znrf7sbmedzj8yxvfy1. Read-back confirms A/B have distinct active
provider IDs and both immutable registry owners match their own staging tenant.
Production unchanged. Provider configuration and real call delivery still pending.

## ElevenLabs API configuration attempt — actual permission blocker

Local staging ELEVENLABS_API_KEY is now present. Read-only GET for both supplied
Agent IDs returned401 missing_permissions; provider explicitly reports missing
convai_read. Workspace webhook listing succeeds, but creating a dedicated
staging webhook returns401 missing_permissions. No webhook was created/changed,
no provider secret rotated, no Agent settings or workspace defaults were modified.

Existing workspace webhook named ORAI Staging Webhook (22b0b02983704e80a3487364f1a561fd)
points to the OLD ai-voice-agent-git-review-supabase-auth-audit-ronho1414.vercel.app
endpoint, not orai-pr4-staging.vercel.app, with no active usages in returned list.
Do not treat that callback as the new staging integration or change production
workspace defaults. Need an API key with Agents read/write and workspace webhook
create/update permission (convai_read was directly confirmed missing), restricted
to staging resources where possible. Do not enable unrelated billing/deletion
permissions or paste credentials into chat. Once fixed, continue dedicated
webhook creation with bypass header, update its provider-generated signing secret
in staging only, attach it to the two test agents, then perform a fictional call.

## ElevenLabs permissions repaired and staging webhook configured

Retry succeeded: specified Agent A/B reads now return200. Created dedicated
ORAI PR4 Isolated Staging webhook f1da4e614ddb4542b687fb5ee3666532 at the correct
https://orai-pr4-staging.vercel.app/api/webhooks/elevenlabs endpoint, HMAC auth,
staging automation bypass request header and retries enabled. Existing old
ORAI Staging Webhook and workspace-wide defaults were left unchanged.

Updated ONLY the supplied staging branches:
A agtbrch_4401m86m0wdsfgp9rk4fq045nbe2;
B agtbrch_3801m86m20k5e8qvf3e35r6xg88g.
Read-back confirms each overrides post_call_webhook_id to the dedicated staging
webhook, events=[transcript], JSON full transcript, send_audio=false. Both had
no assigned phone/WhatsApp channels. Disabled provider audio recording and set
7-day retention for these agents, apply_to_existing_conversations=false. No
existing conversation data deleted. Fictional data only; PII redaction still
not enabled and does not qualify this environment for real customers.

New provider-generated webhook secret was saved only to ignored staging env
and encrypted Vercel staging env, replacing the older secret. Deployment
 dpl_Bd9tKqLHMa96EFAskbZ4He2szvbt is building the same cf09b4c in the dedicated
staging project to activate it. Wait for READY before testing actual provider
post-call delivery. No Production project, other agent or global setting changed.

Staging secret activation deployment dpl_Bd9tKqLHMa96EFAskbZ4He2szvbt reached
READY; canonical https://orai-pr4-staging.vercel.app points to it. Official
ElevenLabs Send Test Webhook Event was invoked ONCE for post_call_transcription:
provider API200, outcome=delivered, endpoint response200 application/json,
failure_origin=null, delivery f47469837e37442e98bd83f8ba6beb8a. This independently
originated provider sample proves request_headers bypass + actual provider HMAC
secret alignment. It is NOT a real conversation or proof of merchant call data.
Next required human action: run Agent A Test Agent with fictional speech, end
call, wait for analysis, then verify that provider conversation ID in staging A
only. No billable automated conversation or simulation was initiated.

## FIRST REAL ELEVENLABS STAGING CONVERSATION SYNCHRONIZED

Conversation conv_0901m872wz6me4pbqq2ecdwc89nk completed by the user on Agent A
agent_7801m86m0v65fxw9n0twtx4ex54v and automatically arrived in staging Supabase
wnajobvcldveajtdvbwg. No manual ingestion/backfill was performed for this call.

Verified against provider Get Conversation and deployed customer APIs:
- Provider status done; tenant staging-salon-a; channel web; duration82 seconds.
- 13 ordered transcript turns, including speaker roles/times; exact normalized
  transcript comparison to provider PASS, exact summary comparison PASS.
- Exactly1 stored provider conversation row; summary present.
- Provider has_audio=false. No recording fetched or stored by Orai.
- A deployed password login200 + conversations API200 sees the call exactly once
  with transcript/summary. B deployed login200 + API200 sees zero matching calls.
- Both test sessions logged out200. No conversation content, caller information,
  credentials or cookies printed during checks; output contained only safe metadata.

This is a REAL provider conversation, unlike earlier synthetic POST/test delivery.
The first-conversation sync objective is achieved. Browser-rendered dashboard UI
is still not independently exercised; API delivery to the existing dashboard is
verified. Existing privacy restrictions remain: fictional-only staging,7-day
provider retention, no audio; production rollout/deletion automation still needs
its own approval and completion. No production project/database changed and no
main merge. Independent focused verification is running; no repeat full audit.

Independent focused real-call verification PASSED (exit0): exact single persisted
row for conv_0901m872wz6me4pbqq2ecdwc89nk;82s/13turns/web; provider transcript and
summary match; has_audio=false; deployed A login/list/logout200 sees1 call and
B login/list/logout200 sees0. Only test Auth sessions created/revoked, no product
writes. Interactive browser rendering and complete PII redaction remain unverified;
this pass compares provider conversation data and deployed APIs, not a separate
webhook delivery-log trace. No further audit/feature development required for
this milestone. Production rollout remains unapproved.

## Managed AI preferences and change requests — implementation (2026-11-24)

Branch: `codex/managed-agent-requests`, stacked on unmerged PR #4
(`codex/elevenlabs-post-call`, base412a3f6). This entry supersedes earlier claims
that customers can edit AI instructions. No hosted migration or deployment has
been performed for this feature. Existing staging continues running the previous
version. Vercel git deployments are disabled for this feature branch.

### Implemented

- `/dashboard` → 我的 AI 專員: safe agent summary with unknown status/voice/hours
  explicitly awaiting confirmation; no provider ID, prompt editor or security
  claims. Voice/service preferences, dynamic Cantonese style examples,300-character
  greeting and2,000-character service notes. Active values shown separately from
  drafts; confirmation, duplicate guards, real API error/success states and history.
- `/admin` → 調整要求: persistent pending count, four summary counts, merchant-name
  search, status filter, date sort,20-row pagination, overdue indicator, assigned
  administrator and update times. Detail shows active/requested/snapshot/final
  settings, audit events, private notes, customer response and manual workflow.
- Customer admins submit/cancel pending/respond to requests for information.
  Super Admin starts, requests information, rejects with reasons or completes.
  Completion requires explicit manual provider update/test confirmation and final
  preferences. No ElevenLabs configuration API calls or prompt injection path.
- Both dashboards have persistent per-user notifications, unread totals, individual
  and all-read actions, request navigation and15-second background refresh.
- Legacy `agents.config.customer_instructions` retained, accessible to trusted
  administrative code only. Authenticated Data API column grants now exclude
  `agents.config` and `elevenlabs_agent_id`; admin server APIs use service role.

### Database and authorization

Migration: `supabase/migrations/20261124160158_managed_agent_requests.sql`.
Creates `agent_preferences`, `agent_change_requests`,
`agent_change_request_events`, `agent_change_request_internal_notes` and
`notifications`, with tenant FKs, enum/text constraints, indexes and read RLS.
Active settings begin unknown rather than inventing deployed settings; future
curated voice catalogue identifier reserved without implementing audio previews.
Current MVP chooses one primary agent per tenant deterministically (created_at,id).
An explicit agent selector would need a separate multi-agent product decision.

`managed_agent_command` is SECURITY INVOKER and executable only by service_role.
Next.js validates Supabase Auth/session/origin and derives actor/tenant before
calling it; the function rechecks database roles and active admin membership.
Authenticated users cannot directly mutate these tables or invoke this RPC.
Internal notes have a separate Super Admin-only policy and never enter public
history/events/customer responses.

Per-tenant preference locks serialize submissions/completions. Idempotency keys
bind to the original payload and version; identical open requests rejected.
Request optimistic versions prevent stale actions. Final activation, completion,
audit event and notifications share one transaction. Stale preference snapshots
require explicit administrator review; reviewed active version is compared under
lock to prevent overwriting another administrator's newer activation.

### Configuration and limitations

- Reuses existing server-only SUPABASE_SERVICE_ROLE_KEY and existing public
  Supabase Auth environment variables. No new secrets/provider costs.
- Migration must be reviewed and approved separately before applying to isolated
  staging, after PR #4 migrations. Do not execute against production.
- No configured email provider or scheduling mechanism found in repository.
  `lib/platform/change-request-email.ts` provides an explicit not-configured adapter;
  EMAIL DELIVERY IS NOT IMPLEMENTED. No external paid service introduced.
- Overdue requests show indicators after24h. Scheduled one-time overdue admin
  notifications require an approved scheduler (deduplicate by request/reminder key);
  no claim of background scheduled delivery in this release.
- Preferences describe human service requests; they never execute as prompts.
  Actual provider changes/tests remain manual and must precede completion.
- DB constraints/RLS exercised with local PGlite Postgres and fictional users.
  Mocked API transport tests are not evidence of hosted Auth or persistence.
  Hosted migration, browser acceptance and notification refresh across real
  concurrent sessions remain NOT VERIFIED until approved staging rollout.

### Manual staging acceptance checklist (requires separate approval)

1. Review stacked PR dependency and database backup/rollback strategy. Apply this
   additive migration only to isolated staging; keep production untouched.
2. Verify service_role-only RPC grants and customer agent column restrictions.
   Sign in as fictional Super Admin, merchant A/B and a read-only role.
3. A changes preferences/notes: cancel confirmation, confirm once, double-click,
   retry same delivery, refresh/re-login; verify exactly one persisted request,
   unchanged active preferences, real history and recipient-specific notifications.
4. B cannot list/read/cancel/respond to A's request or mark A's notifications.
   Read-only roles cannot submit/cancel/process. Customer cannot submit status,
   tenant, actor, internal note or final-setting fields via forged requests.
5. Admin starts, requests info (reason required), A responds; admin private notes
   invisible in customer JSON and direct authenticated Data API queries.
6. Manually update/test the isolated ElevenLabs agent. Review final values and
   explicit confirmation; complete and check active preferences/request/audit/
   notifications persisted together after refresh/re-login.
7. Open two requests on the same snapshot; complete one, ensure the older needs
   explicit review. Simultaneous admins must receive409 for outdated versions.
8. Reject with reason and cancel a pending request; preserve all history. Mark
   notifications read/all-read; verify15s refresh and persistence in another session.
9. Exercise desktop/mobile dialogs, keyboard focus, errors/loading/empty states.
   Verify previous real-call transcript and appointment workflows still work.
10. Configure an email provider/scheduler separately only if approved; until then
    validate in-app notifications and overdue indicators without claiming email.

### Independent verification result

Independent orai-test-runner completed against this feature working tree:

- PASSED: security31/31, webhook5/5, booking8/8 and managed-agent14/14
  (58 tests total). Managed-agent tests cover local SQL/RLS persistence,
  authorization, malformed payloads, duplicate/unchanged requests, cancellation,
  information/rejection transitions, private notes, per-recipient read state,
  stale request/reviewed-active versions and atomic rollback if notifications fail.
- PASSED: typecheck, lint (0 errors;9 pre-existing warnings in unrelated voice/
  widget files), production build and git diff whitespace check. A transient
  Windows EPERM during a build rerun resolved on retry; final build exit0.
- PASSED: independent owned production-server HTTP smoke, both localhost and
  127.0.0.1: /, /beauty, /dashboard, /admin returned200. New authenticated APIs
  returned401 without login; same-origin request POST401; foreign/missing origin
  POST403; retired customer agent PATCH405. Own smoke server was stopped.
- FAILED: no remaining automated check failures.
- NOT VERIFIED: authenticated interactive browser UI, real hosted persistence and
  cross-tenant workflow for this new migration, multi-session15s browser refresh,
  actual manual ElevenLabs configuration changes, email/scheduled delivery.
  Hosted migration/deployment remains intentionally unperformed and requires
  approval. Existing webhook/auth/booking regression tests passed; this feature
  did not re-run a billable live provider conversation.

No secrets or local data/config were staged. Unrelated .codex files preserved.
No merge, hosted migration, production data change, deployment or added cost.

## PR #5 Bugbot follow-up — 2026-11-25

Scope limited to the two unresolved findings on d4b678e. The branch remains
`codex/managed-agent-requests`, stacked on PR #4 (`codex/elevenlabs-post-call`).

- Submit RPC now marks replayed results explicitly on both idempotency lookup
  paths. Replays retain the original row/current status and perform no request,
  preference, event or notification writes. API returns200 for replay,201 only
  for a new pending request; private RPC metadata is mapped to a public replay flag.
- Customer feedback uses the persisted status rather than always claiming a new
  pending request. Terminal replay keeps the draft, refreshes the active baseline,
  displays the original request, and rotates the idempotency key. An intentional
  new request requires another explicit confirmation. Unknown/network failures
  preserve the original key for safe retry.
- Empty/whitespace-only admin messages no longer clear the last non-empty
  customer-visible response. New non-empty responses replace the summary field;
  every transition and each prior response remain in customer-readable audit events.
- Regression tests cover all three terminal statuses, side-effect-free retries,
  fresh-key intentional resubmission, replay HTTP/feedback for all six statuses,
  and repeated information/start/complete transitions with full response history.

The existing UNAPPLIED managed-agent migration is amended; it has not been applied
to hosted staging or production. No changes to ElevenLabs ingestion or existing
hosted staging, RLS grants, automatic deployment settings or PR dependency.

Independent verification PASSED: security31/31, webhook5/5, booking8/8,
managed-agent17/17 (61 total). Typecheck, lint (0 errors,9 existing unrelated
warnings), production build and diff check passed. Initial missing PGlite test
result types were fixed without weakening assertions; final rerun passed. Build
initially hit Windows EPERM; approved elevated retry passed exit0.

Independent production-server smoke passed on both localhost and127.0.0.1:
/, /beauty, /dashboard and /admin200; protected GET APIs401; same-origin POST401,
foreign/missing-origin POST403; retired agent PATCH405. Owned server stopped.

FAILED: no remaining verification failures. NOT VERIFIED: authenticated browser
interaction and hosted persistence for this unapproved migration. SQL tests use
local PGlite and API transport is mocked, not proof of real Supabase sessions.
No hosted migration, deployment, merge or production data change was performed.
Existing real ElevenLabs staging integration was preserved and not reconfigured.

## PR #5 isolated staging deployment and acceptance — 2026-11-25

User explicitly approved this staging migration/deployment. No new paid resources
or paid features were created. Existing project resources were reused:

- Supabase: `wnajobvcldveajtdvbwg` (`orai-pr4-staging`).
- Vercel project: `prj_jFozNUtpm9Ak2b4aDXOoXV3lS2Y0` (`orai-pr4-staging`).
- Deployment: `dpl_5JMdKR8YL8bHwgFCzUyLhDVsi1dy`, READY, exact source
  `912bad8e24afd0307a0bb7bf9e9d0f11a08a8111`.
- Stable staging URL: https://orai-pr4-staging.vercel.app
- Deployment URL: https://orai-pr4-staging-9trowjhxt-ronho1414.vercel.app
- Existing webhook remains https://orai-pr4-staging.vercel.app/api/webhooks/elevenlabs
  with its existing configured protection access and signing secret unchanged.

Vercel calls this dedicated project's default target `production`; that is the
ISOLATED STAGING PROJECT's stable domain, not the separate Orai production project.
No request targeted the Orai production project/database. Both PRs remain unmerged.
No agent mapping, ElevenLabs setting, webhook secret or Deployment Protection
setting was changed. Feature branch automatic deployments remain disabled.

### Migration and rollback readiness

All seven dependency migrations were present. Source migration
`20261124160158_managed_agent_requests.sql` was applied successfully. Its SHA256 is
`b4be2226ef234822ff7b486197a58a7c1078f4328753d6fea19a6b595e0536cd`.
MCP records it as `20261124164911 / managed_agent_requests` (server-generated
migration timestamp; do not blindly reapply the local file using CLI db push).

Before applying, a gitignored scoped snapshot captured the nine existing public
business tables, agent ownership mappings, helper definitions and agents ACL at
`data/pr5-pre-migration-backup.json`. Counts:2 organizations,3 profiles,2 agents,
5 conversations,0 appointments. Snapshot is a local scoped backup, NOT a tested
full PITR restore or Auth backup; no paid backup product was enabled.

Rollback plan: retain additive tables/audit data, restore the prior STAGING app
`dpl_Bd9tKqLHMa96EFAskbZ4He2szvbt` (cf09b4c), then diagnose/roll forward. Do not
reset the DB or drop collected requests. Any destructive schema reversal requires
separate review/approval and export of new data. No rollback was needed/performed.

After migration: all5new tables have RLS; authenticated users cannot INSERT or
UPDATE them; RPC is executable only by service_role (anon/authenticated denied).
Authenticated reads cannot access agents.config or provider agent IDs.

### Actual hosted API and database acceptance — PASSED

- Real existing fictional A/B/Super Admin password login; A request persists
  after logout/re-login and exact stored data agrees with deployed APIs.
- Submit201, retry200/same ID, unchanged/forged-tenant validation rejected.
  Active preferences unchanged through submission/information/processing; only
  completion updates active preferences/version and final applied snapshot.
- Information request/customer reply/private admin notes/completion flow; missing
  confirmation rejected, cancelled/rejected/completed replay preserves real status.
- Per-recipient notifications/unread counts, individual read and all-read persist;
  B cannot mark A's notification read. Real pending summary counts verified.
- B receives404 for A detail and cannot cancel/process A requests. Direct
  authenticated Data API returns zero foreign requests/preferences/events/
  notifications; customer notes remain hidden; direct mutation RPC denied.
- Original5conversations retained. The real82s/13turn ElevenLabs conversation
  `conv_0901m872wz6me4pbqq2ecdwc89nk` remains visible to A and hidden from B.
- Fictional appointment `b2a6612c-3213-4883-8ec8-e13809337259` created for this
  acceptance, listed/updated to confirmed and persisted; B cannot read/update it.
- Webhook route accepts existing automation protection access and rejects an
  unsigned request401. No new billable provider conversation was initiated.

### Actual browser acceptance — PASSED

Built-in browser/node REPL failed to initialize (kernel assets path missing).
Temporary Playwright1.65.1 + installed Edge headless successfully verified the
real deployed UI instead. No dependency/package-lock/product code was changed;
protection header was scoped only to the staging origin and not printed.

- Separate A/B/admin browser sessions, real login and dashboard navigation.
- Customer confirmation back/cancel, real form submission, cancellation and
  request history after browser reload.
- Admin list/sidebar pending badge and notification bell/unread/read-all actions.
  Background polling observed at15,002ms without a full reload.
- Full browser sequence on REQ-000005: admin starts, requests information,
  customer replies, admin resumes, reviews completion modal, checks confirmation
  and completes; customer final values auto-refresh and persist after reload.
- Completion button disabled before confirmation. Desktop and390px mobile render
  checked, mobile has no horizontal overflow; screenshots stored locally ignored.

Completion confirmation in these fictional staging fixtures is a QA INPUT ONLY.
It verifies the Orai workflow and transaction; it is NOT evidence that someone
actually updated or tested the ElevenLabs provider. Agent rows/provider config
remain exactly equal to the pre-migration snapshot. Actual provider updates are
outside this acceptance and were not performed.

Final stored requests: REQ-000001 completed; REQ-000002 cancelled;
REQ-000003 rejected; REQ-000004 cancelled; REQ-000005 completed. Active version2
matches the latest completed final preferences. All request history is retained.

### Independent gate and limitations

Independent orai-test-runner separately verified hosted Auth/API/DB consistency,
A/B API and RLS isolation, private note confidentiality, service-only RPC grants,
persistent notification state, unchanged agent/provider config and old real call,
and confirmed appointment ownership/status. Its test sessions were logged out.

PASSED: hosted acceptance above. FAILED: no remaining product failures. A test
harness initially used global logout and another typed into a form before the
prior action settled; corrected harness sequencing/local logout passed on resume.
Product code was not changed to pass these tests.

The61local regression tests/typecheck/lint/build already passed for912bad8 and
were not unnecessarily repeated during this unchanged-code rollout. Vercel build
for912bad8 also completed successfully. Independent hosted verification is new.

NOT VERIFIED: actual ElevenLabs manual configuration/update/test, paid-provider
email delivery, scheduled overdue notification delivery, full backup restoration,
and real-device/Safari/Firefox visual behavior. Email remains unconfigured and
scheduled overdue reminders remain a documented future configuration step.
No production data changes, merge or production deployment were performed.

### Exact manual browser acceptance steps

1. Open https://orai-pr4-staging.vercel.app/dashboard . If Vercel Authentication
   appears, sign in with the existing authorized Vercel account. Do not disable
   Deployment Protection or paste bypass secrets into URLs/screenshots.
2. Use the existing password for `orai-staging-a@example.test`. Open 我的 AI 專員.
   Check active values, select a different preference and add a clearly fictional
   note. Submit → 返回修改 should save nothing; submit → 確認提交 creates one row.
3. In a separate browser profile open https://orai-pr4-staging.vercel.app/admin
   using `orai-staging-admin@example.test` and its existing password. Open 調整要求.
   Without reload, wait up to20seconds for the new pending row/badge/bell count.
4. Open the row, compare current/requested settings, 開始處理, add a private note,
   enter a customer-visible reason and 要求補充資料. In A, open the notification or
   request, fill 補充資料給 Orai and send. Confirm private notes never appear there.
5. Admin starts again. Blank transition must preserve the previous Orai reply.
   Before a REAL service change is marked complete, manually update/test the
   isolated ElevenLabs agent yourself; only then confirm the manual-update box.
   This rollout's existing completed QA rows do not prove that provider step.
   Review final settings and 完成並套用; A should update without reload and retain
   the completed request, response, timestamp and final preferences after login.
6. Submit a separate fictional request and 取消此要求 while pending; refresh and
   confirm history remains cancelled. Test another with admin rejection/reason.
7. Open the bell: mark one/all read, refresh/re-login and verify read state persists.
8. In another profile use `orai-staging-b@example.test` and its existing password.
   A's request rows, notification references and conversations must not appear.
9. In A open 通話紀錄 for the original real call, then 預約管理 to see the confirmed
   FICTIONAL PR5 QA appointment. Repeat at mobile width; no real customer data.

Passwords/bypass/signing secrets are not included here. All backup, credentials,
test scripts, browser artifacts and result JSON remain gitignored under data/.

## PR #5 stale-version recovery — 2026-11-25

Bugbot issue: terminal replay retained the draft but a failed one-shot refresh or
later admin completion left its base_version stale, with no safe in-app recovery.
Fix commit: `7eb458833019cc33ced1ec276e0ed18b0ecc7206`.

- Customer draft now owns distinct baseline/latest snapshots. Background polling
  preserves unsaved preferences and notes, flags changed versions and closes an
  outdated confirmation instead of silently rebasing/submitting.
- Typed HTTP409 errors trigger an in-app review panel. Failed refresh keeps the
  draft and blocks confirmation until a successful fresh fetch. Subsequent polls
  or the retry button can recover without navigating/reloading.
- Review shows the latest active values and a highlighted submission preview.
  Explicit review carries only customer-edited fields onto the latest snapshot;
  untouched fields adopt current active values. Overlapping edits stay visible.
  Review checks the exact rendered version; another update requires re-review.
- Terminal replay always enters this review flow. Confirmation allocates a fresh
  idempotency key after review; unknown/network errors preserve the exact original
  key/payload. No automatic re-POST or active setting update is performed.
- Refresh epochs reject requests started before terminal/conflict/acceptance,
  including old failures; lower-version responses cannot undo a newer snapshot.
- SQL/RLS/idempotency validation remain unchanged. No new migration is needed.

Independent verification PASSED: security31, webhook5, booking8, managed-agent23
(67 tests total), typecheck, lint (0 errors/9 existing warnings), production build
and local HTTP smoke. Six new regressions cover concurrent completions, failed
refresh after terminal replay,409 recovery with another update, frozen retry
payload/key, typed409 errors, and late pre-terminal refreshes. Initial epoch test
fixture errors and an owned temporary helper lint failure were corrected without
weakening assertions/rules.

Staging regression PASSED on deployment
`dpl_CodSb5bV11hQegyRodVbeqYPUuQk` (READY), exact7eb4588 source, existing
isolated project/domain https://orai-pr4-staging.vercel.app/dashboard . Previous
working deployment dpl_5JMdKR8YL8bHwgFCzUyLhDVsi1dy remains the rollback target.
No new migration, paid resource or protection/secret setting was changed.

Real deployed Edge headless test used fictional A/admin accounts and selectively
injected transport failures (not fake persistence). It actually created/cancelled
REQ-000007, replayed the same payload/key against its real terminal row, then
blocked the refresh. The UI retained greeting/notes and blocked review until a
fresh fetch succeeded. A real concurrent admin completion of REQ-000008 advanced
active version2→3 while the customer held an older confirmation. The next real
POST returned409; the UI preserved the draft, fetched current settings, displayed
the comparison and required explicit review and another confirmation. REQ-000009
then persisted with base_version3, a new idempotency key, the customer's greeting/
notes and the newer untouched speaking-speed value. It was cancelled after the
check to avoid leaving an open QA request. No full page reload was used.

A final hosted SQL read confirmed these states/versions and active version3.
Agent/provider configuration still exactly equals the pre-migration snapshot.
The concurrent-completion confirmation was clearly marked fictional QA only;
no actual ElevenLabs update/provider test was claimed or performed.

PASSED: independent67test/type/lint/build/HTTP gate;3deployed browser regression
scenarios and actual persisted rows. FAILED: no unresolved failures. NOT VERIFIED:
real provider manual updates, email/scheduler delivery and full backup restoration
remain outside scope. Earlier staging tests already verified tenant RLS, original
conversations and appointment management; unchanged infrastructure was not audited
again. Both PRs remain unmerged, production untouched.

Customer recovery: select「重新取得最新設定」if refresh failed, inspect「最新生效設定」
and「保留修改後的提交預覽」, select「已覆核，保留我的修改」, then「提交調整要求」and
「確認提交」. If an administrator updates again, repeat review; never reload to
recover a draft. Unknown submission/transport errors keep the original retry key.

## Dashboard preference simplification — 2026-11-25

User removed voice character, speaking speed, response detail and preferred reply
language from both dashboards. Shared edit forms, read-only snapshots/current/
requested/final comparisons, conflict review and request summary/counts now show
only voice gender, response style and greeting (plus the existing request notes).
Changed selections, greetings and comparison values use green text/light green
backgrounds; unchanged values retain their normal style.

Historical JSON/schema are preserved; no migration is needed. When completing
old requests, hidden legacy values are carried from the latest active snapshot
instead of silently applying invisible historical requested values. Existing
optimistic-version checks still protect the completion transaction.

Independent verification: managed-agent23/23, typecheck and temporary SSR checks
passed. SSR confirms exactly3kept fields, no4retired labels/controls, green changed
values and normal unchanged values; hidden active values survive historical
request completion projection. Final lint/build/staging results recorded below.

Independent final result: managed-agent23/23, typecheck/lint/build and local HTTP
checks passed (lint0errors/9pre-existing warnings). Unrelated security/webhook/
booking suites were not repeated for this UI-only change. Staging code revision:
89f393c; deployment dpl_Bp9eQxTLpWyBkgKv7rYqc78tTutZ READY at
https://orai-pr4-staging.vercel.app . Real Edge headless acceptance passed on
customer and admin: retired fields absent,3retained fields rendered, changed
selection/comparison values green. Desktop screenshot visually inspected.
No product data was submitted during this browser check; test sessions logged out.
FAILED: none. NOT VERIFIED: physical mobile-device visual behavior in this pass.
No migration, provider configuration, production deployment or PR merge.

## Duplicate-open-request409 routing and staging admin login — 2026-11-25

Code fix560b6d8 distinguishes public structured error codes:
DUPLICATE_OPEN_REQUEST, STALE_ACTIVE_PREFERENCES, STALE_REQUEST_VERSION,
IDEMPOTENCY_KEY_REUSED and REQUEST_CONFLICT. Existing RPC exception text is mapped
at the server boundary; raw database details never reach clients. No new SQL
migration is required. Duplicate lookup is bound to the verified session tenant
and exact normalized payload/open statuses; only id/reference are returned.

Duplicates retain the draft and frozen attempt/key, show an existing-request
button and block identical resubmission. They do not initiate stale-version
review or automatically repost. Different edited intent can use a new key.
Viewing a matching terminal request releases the duplicate block. A missing-ID
race can match the authorized history row by normalized payload/notes; resolving
an older duplicate never clears a newer attempt's retry key. Only the structured
stale-active code enters the existing review/fetch/reconfirm workflow.

Independent gate PASSED: security31/webhook5/booking8/managed27 (71tests),
typecheck/lint/build and loopback HTTP smoke. Lint0errors/9existingwarnings.
Focused tests cover distinctcodes, tenant-bound lookup, retained attempts/drafts,
blocked duplicate loops, terminal fallback and newer-attempt preservation.
Independent extra mocked B-tenant lookup and sanitized503failure checks passed.
Simplified3field UI and green highlights are preserved.

Separate login issue: user had changed ADMIN_PASSWORD in local.env, which does
not update hosted Supabase Auth. The example.test email cannot receive recovery
mail. After explicit user approval, the chosen local ADMIN_PASSWORD was applied
only to orai-staging-admin@example.test in wnajobvcldveajtdvbwg. Actual Supabase
password login, deployed app login and Super Admin API access passed200. Test
session logged out; credentials were not displayed, copied into account fixtures
or committed. No production password/data/config change was made.

Staging READY: code560b6d8c322ef1167f840e2b2e4baa07ca3db2ec,
deployment dpl_AH9BpVsS1t9SYe3FwS8zK3bfCSRY, existing project/domain
https://orai-pr4-staging.vercel.app . No new resources or migrations.

Real Edge browser acceptance PASSED:
- An identical open request returned409/DUPLICATE_OPEN_REQUEST and its own
  reference; the in-app link opened the real detail. Draft/notes survived and
  no stale-review panel or automatic repeat POST appeared across a15second poll.
- Merchant B could not access A's request and an identical B request's duplicate
  response pointed only to B's own ID.
- Cancelling the existing request released the duplicate block, preserving the
  draft; explicit resubmission used a new key and created one intentional row.
- A separate real server version-conflict409 returned STALE_ACTIVE_PREFERENCES;
  the existing fetch/review/reconfirm path recovered successfully. The harness
  injected a mismatching wire base_version to exercise this without provider or
  active-setting mutations. The three-field UI/green greeting remained intact.

Final SQL confirmed REQ-000011(original duplicate), REQ-000013(intentional new)
and REQ-000014(stale recovery) all cancelled after QA; active version remained3.
The initial test harness omitted the protection header for PATCH; corrected
origin-scoped header handling and resumed the same request instead of recreating
passed fixtures. This was a test transport issue, not an app login failure.

FAILED: no unresolved product failures. NOT VERIFIED: physical-device rendering,
actual ElevenLabs updates, email/scheduled delivery and full backup restore remain
outside this focused fix. No production merge/deployment/config/data changes.
Ignored test scripts/results and local passwords were not committed.

## Duplicate lock background reconciliation (PR #5 Bugbot) — 2026-11-25

Code fix commit: `dcf4bbf` on `codex/managed-agent-requests` (plus handover docs `GEMINI.md` and this update).
No SQL/RLS migration, production deployment, or merge was performed.

### Implemented
- `lib/platform/agent-preferences.ts` & `lib/platform/agent-preference-draft.ts`: added shared `isTerminalRequestStatus()`, `duplicateEpoch` tracking, `duplicate_matched` event, epoch/ID-guarded `duplicate_resolved`, and pure `reconcileDuplicateLock()` coordinator.
- `lib/platform/managed-agent-service.ts` & `app/api/platform/customer/change-requests/lookup/route.ts`: extracted shared `findLatestMatchingRequest()` query helper and added tenant-isolated `POST /api/platform/customer/change-requests/lookup` (using `requireCustomerAuth`, `requestSupabase` RLS, `withPlatformRequest` same-origin validation, and `Cache-Control: no-store`) for rare missing-ID 409 races.
- `components/managed-agent/CustomerAgentPanel.tsx`: reconciles active duplicate locks on 15s polling, `MANAGED_REFRESH_EVENT`, manual refresh, pagination, `patchRequest`, and 409/detail loads even when the matching request's detail panel is unselected or absent from the current paginated history page. Added sequence/epoch guards for `loadHistory`, `loadDetail`, and background reconciliation (using separate blocking-load sequence counters `historyBlockingSeqRef`/`detailBlockingSeqRef` and in-flight counts so quiet/soft polls and out-of-order user fetches never freeze `historyLoading`/`detailLoading` spinners) so delayed polling responses never unlock a newer duplicate or discard a newer attempt's retry key, while preserving unsaved drafts and stale-version recovery (`completed` refreshes active preferences).
- `tests/managed-agent-draft.test.ts` & `tests/managed-agent-api.test.ts`: added regression tests covering all three terminal statuses (`cancelled`, `rejected`, `completed`), unselected/off-page requests, paginated history absence not falsely unlocking open/errored/missing-ID requests, delayed polling responses, retry-key preservation, stale-version recovery, and `/lookup` auth/CSRF/validation/tenant isolation/503 responses.
- `GEMINI.md`: added concise AI handover guide referencing `AGENTS.md` and `docs/PROJECT_STATUS.md`.

### Independent verification & staging check
- Independent `orai-test-runner` on `dcf4bbf`: PASSED `test:security` 31/31, `test:webhooks` 5/5, `test:booking` 8/8, `test:managed-agent` 31/31 (75/75 total), `typecheck` (0 errors), `lint` (0 errors; 9 pre-existing warnings in unrelated voice/widget files), `next build` (29/29 routes generated; `/api/platform/customer/change-requests/lookup` built as dynamic route), `git diff --check`, and loopback HTTP smoke on port 3012 (`/`, `/beauty`, `/dashboard`, `/admin` 200; protected GET & same-origin lookup POST 401; missing/null/mismatched/foreign Origin POST lookup 403; GET lookup / customer agent PATCH 405; smoke server stopped cleanly).
- Current staging revision check: `GET https://orai-pr4-staging.vercel.app/api/platform/customer/change-requests/lookup` with existing staging protection bypass returned `404` on 2026-11-25, confirming isolated staging remains on `560b6d8` (`dpl_AH9BpVsS1t9SYe3FwS8zK3bfCSRY`).
- Remaining blockers / not verified:
  - Deploying latest PR #5 code to `orai-pr4-staging` via Vercel MCP returned `403` pending user team consent (`authorize_team_access` for `team_H2vtvdKF37SmVwMwHBWn0s08`).
  - Final `orai-test-runner` rerun on `6c63ace` + `GEMINI.md` + `PROJECT_STATUS.md` (committed `a7bd916`): PASSED all 75/75 tests, `typecheck`, `lint`, `next build` (29/29 routes), `git diff --check`, and port 3012 HTTP smoke.
  - Cursor Bugbot check-run on `a7bd916` completed with `conclusion: success`; all 6 PR #5 review threads resolved (`isResolved: true`).
  - Live staging acceptance on `a7bd916` (`https://orai-pr4-staging.vercel.app`, `dpl_7S99nbXRopFtzTbXwyMYwLdFRbfN`, `READY`): PASSED all 6 real Edge browser & hosted PostgREST checks (`401`/`403` unauthenticated/foreign-origin `/lookup`, hosted JSONB `/lookup` + tenant B isolation, 15s background poll unlock on unselected `cancelled` duplicate + edit revert, empty paginated history keeping lock until `?id=` confirmed `rejected`, unselected `completed` unlocking + entering stale-version review preserving draft, and out-of-order detail selection without spinner freeze).
  - Remaining Phase 2 / release blockers: email/scheduled overdue reminders, manual ElevenLabs provider updates, formal PITR/backup restore, physical mobile rendering, and Production DB migrations/Auth setup before merging PR #4/#5 into `main`.

## Integration branch (`integrate/pr4-pr5-main`) — 2026-11-25

- Created clean branch `integrate/pr4-pr5-main` from `origin/main` (`bb7b371`, containing merged PR #6) and merged `origin/codex/managed-agent-requests` (`a7bd916`, containing PR #4 + PR #5 + local doc commits `a69cb86`/`48fc0f7`), producing merge commit `f1b5032`. Pre-existing uncommitted edits and local-only commits in `C:\Users\ronho\Projects\ai-voice-agent` were preserved untouched.
- Conflict resolution:
  - `.env.example`: kept PR #6 site/indexing variables plus PR #4 publishable Supabase key, auth notes and `ELEVENLABS_WEBHOOK_SECRET` (removed obsolete `ADMIN_PASSWORD`).
  - `package.json`: retained all 5 test suites (`test:domain`, `test:security`, `test:booking`, `test:webhooks`, `test:managed-agent`) and `@elevenlabs/elevenlabs-js`.
  - `vercel.json`: kept `regions: ["hkg1"]` and disabled automatic git deployments on non-main PR/integration branches.
  - `docs/PROJECT_STATUS.md`: preserved PR #6 domain summary, PR #4/#5 milestones, and integration records.

### Independent verification on `f1b5032` (`orai-test-runner`)
- **All 5 test suites PASSED (80/80 total, 0 failed, 0 skipped):**
  - `test:domain`: 5/5 passed
  - `test:security`: 31/31 passed (mocked HTTP + PGlite RLS)
  - `test:booking`: 8/8 passed (mocked HTTP + disk PGlite)
  - `test:webhooks`: 5/5 passed (mocked DB/SDK)
  - `test:managed-agent`: 31/31 passed (PGlite SQL/RLS + mocked API + draft/reconciler unit tests)
- `typecheck` (0 errors), `lint` (0 errors, 9 pre-existing warnings in unrelated voice/widget files), and `next build` (Next.js 15.5.29, 31/31 static pages) PASSED.
- Port 3013 `next start` HTTP smoke: `/`, `/beauty`, `/dashboard`, `/admin`, `/pricing`, `/services`, `/booking`, `/robots.txt` (`Disallow: /`), `/sitemap.xml` (empty) -> `200`; `OPTIONS /api/client-config` -> `204`; unsigned `POST /api/webhooks/elevenlabs` -> `503` (missing secret); `GET /api/platform/customer/change-requests` & same-origin `POST .../lookup` (`127.0.0.1` & `localhost`) -> `401`; missing/foreign `Origin` `POST .../lookup` -> `403`. Smoke server stopped cleanly.
- Observation (pre-existing `lib/admin/store.ts` behavior): `GET /api/client-config?client=voicepilot-hq` returned `500` in unconfigured `next start` (and on staging where `embed_clients` has no row for `voicepilot-hq`), because `publicClientConfig` falls into `readLocal()` -> `assertLocalAllowed()` under `NODE_ENV=production` when `embed_clients` returns no data/errors.

### Integrated staging deployment & live acceptance (`f1b5032`)
- Deployed `f1b5032` ONLY to isolated staging `orai-pr4-staging`: deployment `dpl_CEChMD1m74G3FR9X1nQz3t8w9w6s` (`READY`) at `https://orai-pr4-staging.vercel.app` (alias `https://orai-pr4-staging-22g0a4gqj-ronho1414.vercel.app`).
- Verified PR #6 safe staging defaults live: `/` emits `noindex`, `/robots.txt` (`200`) returns `User-Agent: *` / `Disallow: /`, `/sitemap.xml` (`200`) is empty, `/pricing` / `/services` / `/booking` / `/beauty` / `/dashboard` / `/admin` return `200`, `OPTIONS /api/client-config` returns `204`.
- Verified PR #4 routes live: unsigned `POST /api/webhooks/elevenlabs` returns `401` (`Invalid signature`), unauthenticated `/api/platform/customer/conversations` returns `401`.
- Verified PR #5 duplicate-lock reconciliation & `/lookup` live (all 6 real Edge browser + hosted PostgREST checks passed on `dpl_CEChMD1m74G3FR9X1nQz3t8w9w6s`, with test sessions signed out cleanly).

### Remaining blockers before `main` merge / production release
- User acceptance of the integrated staging deployment `dpl_CEChMD1m74G3FR9X1nQz3t8w9w6s`.
- Production database migrations (`20261124055712_elevenlabs_post_call.sql`, `20261124103151_immutable_agent_ownership.sql`, `20261124160158_managed_agent_requests.sql`), Production Supabase Auth / `super_admin` provisioning, and Production Vercel environment alignment (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` / `ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `ELEVENLABS_WEBHOOK_SECRET`, and `NEXT_PUBLIC_SITE_URL` / `NEXT_PUBLIC_SITE_INDEXING=true`) remain unapplied and gated on explicit Production approval.
- Pre-existing `/api/client-config` missing-row `500` handling in `lib/admin/store.ts` (when `embed_clients` has no row under `NODE_ENV=production`) should be reviewed before relying on public embed snippets against a fresh Supabase DB.
- Phase 2 features (email delivery, scheduled overdue notifications, ElevenLabs PII redaction/retention/deletion automation, physical mobile device testing) remain outside scope.

## Official ElevenLabs homepage widget restoration (`integrate/pr4-pr5-main`) — 2026-11-25

- Restored the official ElevenLabs embed on the Orai homepage while preserving existing custom widget infrastructure (`orai-widget.js`, `app/orai-widget.js/route.ts`, `public/embed.js`, `/api/client-config`).
- ElevenLabs agent configuration, Supabase databases, and the Production website (`ai-voice-agent` / `oraiservice.com`) were not modified.

### Implemented
- `lib/embed/orai-client-tools.ts` & `components/voicepilot/MarketingVoiceEmbed.tsx`:
  - Implemented lightweight JavaScript ElevenLabs Client Tools integration layer following the official `elevenlabs-convai:call` pattern (`installHomepageActionHandlers`, `buildHomepageClientTools`, `attachClientToolsListener`), registering `navigate_website`, `calculate_plan_cost`, and `fill_booking_form` on `/` with clean unmount detachment.
  - Replaced legacy `/orai-widget.js` loading on `/` with `<elevenlabs-convai agent-id="agent_8201m7sbetj3e36s1a2nv3fgcqna" language="yue" />` and dynamic client loading of `https://unpkg.com/@elevenlabs/convai-widget-embed`: setting `language="yue"` prevents browsers with `zh-HK`/`zh` locales from auto-selecting `"zh"` when `supported_language_overrides` includes `["zh","yue","en"]`, while keeping the native widget language switcher enabled; `patchCantoneseLanguageEntry()` injects `"yue"` into the fetched script via an auto-revoked `blob:` tag so Cantonese initializes cleanly.
  - Preserved React 19 `React.JSX.IntrinsicElements` typing, homepage-only route guard (`pathname === "/"`), concurrent in-flight loader deduplication (`WeakMap`), and duplicate-widget / duplicate-script guards.
- `components/voicepilot/site-script.ts` & `components/voicepilot/site-motion.ts`:
  - Restored `ADDON_LABELS` and `window.navigateToPage(pageId, options)` inside `VOICEPILOT_SCRIPT` so homepage tabs, section jumps, and `/pricing` / `/services` / `/booking` redirects work without `/orai-widget.js`.
  - Updated `clickStartCall()` in `site-motion.ts` to match localized start-call `aria-label` attributes (`Start a call`, `开始通话`, `開始通話`) when `#open-voice-demo-btn` is clicked.
- `tests/site.test.ts`:
  - Added regression tests covering homepage-only rendering, `language="yue"`, removal of `/orai-widget.js`, `patchCantoneseLanguageEntry` idempotency, concurrent/duplicate script & widget guards, `VOICEPILOT_SCRIPT` syntax / `window.navigateToPage`, and `orai-client-tools` attachment/cleanup/form-filling (`9/9` in `test:domain`).

### Verification & staging acceptance
- **Independent verification (`orai-test-runner`)**:
  - **All 5 test suites PASSED (84/84 total, 0 failed, 0 skipped):** `test:domain` (9/9 after final comment edit), `test:security` (31/31), `test:booking` (8/8), `test:webhooks` (5/5), `test:managed-agent` (31/31).
  - `typecheck` (0 errors), `lint` (0 errors, 9 pre-existing warnings in unrelated files), `next build` (31/31 routes), `git diff --check` PASSED; `orai-widget.js`, `app/orai-widget.js/route.ts`, `public/embed.js`, and `app/api/client-config/route.ts` confirmed unmodified.
  - Local `next start` port `3012` smoke PASSED earlier on `79f2745` (`200` across `/`, `/beauty`, `/dashboard`, `/admin`, `/pricing`, `/services`, `/booking`, `/orai-widget.js`, `/embed.js`, `/robots.txt`, `/sitemap.xml`; CSRF checks passed).
- **Isolated staging deployment & full live Edge Playwright acceptance (`orai-pr4-staging`)**:
  - Deployed ONLY to `orai-pr4-staging`: `dpl_2H5BAwif5W5HFa4H6dwC99m9xPMR` (`READY`), aliased at `https://orai-pr4-staging.vercel.app` (`https://orai-pr4-staging-dkc66gym3-ronho1414.vercel.app`).
  - Live `/` widget & Cantonese voice call: `1` `<elevenlabs-convai>` (`agent-id="agent_8201m7sbetj3e36s1a2nv3fgcqna"`, `language="yue"`), `1` `data-elevenlabs-convai-embed="true"` `<script>`, `0` `orai-widget.js` scripts, Shadow DOM rendered (`Start a call`, `Message`, `Change language` visible & enabled); clicking `#open-voice-demo-btn` opened `#voice-guide-banner` and triggered widget start-call; accepting terms opened `wss://api.us.elevenlabs.io/v1/convai/conversation?...`, sent `"language":"yue"`, received `conversation_initiation_metadata_event` and the **Cantonese** opening response (`「你好呀！歡迎嚟到 Orai service 奧聲智導 。想了解我哋嘅語音導航技術，定係收費方案呀？」`), and hung up cleanly via `End` with `0` `pageerror` and `0` `console.error`.
  - Live Client Tools & homepage UI: `elevenlabs-convai:call` registered `["navigate_website", "calculate_plan_cost", "fill_booking_form"]`; verified `navigate_website` switched to `#page-advantages`, `calculate_plan_cost` switched to `#page-pricing`, `fill_booking_form` populated `#company-name`, `#contact-person`, `#contact-phone`, `#website-url`, `#addon-nav`, `#addon-crm`, `#request-voice-sample`, and `#selected-addon-banner-text`; verified `#nav-tab-pricing`, FAQ accordion (`#faq-body-1`), feature accordion (`#feat-acc-1`), industry showcase (`#ind-card-1`), and `#lead-form` submission/reset.
  - Non-homepage isolation & preserved merchant assets: `/admin`, `/dashboard`, and `/beauty` rendered `0` `<elevenlabs-convai>` elements and `0` widget scripts; SPA navigation `/beauty` -> `/` mounted `1` widget; `/orai-widget.js` and `/embed.js` returned HTTP `200`.

### Separate finding: `/api/client-config` HTTP 500 impact analysis
- `GET /api/client-config?client=<slug>` calls `publicClientConfig(requested)` in `lib/admin/store.ts` without a `try/catch` in `app/api/client-config/route.ts`.
- When `embed_clients` has no row for `<slug>` (such as `voicepilot-hq` on unseeded staging) or Supabase returns an error, `publicClientConfig` falls back to `readLocal()` -> `assertLocalAllowed()`, throwing `"Production requires a working database; local fallback is disabled"` under `NODE_ENV=production` and returning HTTP `500` instead of `404`.
- **Impact scope:** Only external merchant embeds using `public/embed.js` against `/api/client-config` for a missing/unconfigured `client_slug` or DB failure are affected (failing closed without mounting). The Orai homepage (`/`), `/admin` (`/api/admin/*` routes call `listClients`/`listDocuments`/`listNotes`/`conversationReport`, which only fall back to `readLocal()` on DB error), `/dashboard`, `/beauty`, and `/api/platform/*` do NOT call `/api/client-config` and are unaffected.

### Next step & remaining limitations
- **Ready for merchant integration phase:** Now that all Orai staging homepage functionality and Client Tools are restored and verified on `orai-pr4-staging`, the next phase can unify `public/embed.js` / `/api/client-config` (fixing the missing-row `500` -> `404`, adding `yue` language safety, merchant `route_map` navigation, and form/tool config into one copy-and-paste merchant script).
- Until upstream `@elevenlabs/convai-widget-embed` adds `"yue"` natively, the homepage loader injects `"yue"` via an auto-revoked `blob:` URL (with direct CDN fallback if fetch fails; strict CSP headers banning `blob:` scripts would block this workaround).
- Staging deployment uses `integrate/pr4-pr5-main` and remains gated by Vercel Authentication; Production merge/migrations/deploy remain unchanged and gated on user approval.

### Incremental form-fill hardening & ElevenLabs schema diagnosis (`dpl_4CyoC3qqsSAm6ZzLKvzGGKhZu8WP`) — 2026-11-26

- **Implemented (`lib/embed/orai-client-tools.ts`, `tests/site.test.ts`)**:
  - Documented `CANONICAL_BOOKING_TOOL_FIELDS`: `companyName` (`string`), `contactPerson` (`string`), `contactPhone` (`string`), `websiteUrl` (`string`), `addons` (`string[] | string`), `requestVoiceSample` (`boolean`) — all optional to support incremental multi-turn form filling, never auto-submitting.
  - Added trimmed case-insensitive parameter alias matching (`Phone`/`phone`/`contactPhone`, `website`/`websiteUrl`, `company`/`companyName`, `snake_case`, route aliases) and serialized `fillBookingForm` execution via `fillQueue`.
  - Preserved previously filled text fields, checkboxes, `requestVoiceSample`, and full `#selected-addon-banner-text` summary across partial updates (`syncAddonBanner`).
  - Replaced blind `"Booking form filled"` return string with accurate JSON (`ok`, `status`, `updatedFields`, `currentState`, `missingFields`, `unsupportedFields: ["selectedPlan"]`, `submitted: false`).
- **Verification**:
  - `orai-test-runner` on `lib/embed/orai-client-tools.ts` + `tests/site.test.ts`: PASSED all 5 suites (**84/84**), `typecheck`, `lint` (`0` errors), `next build`, `git diff --check`, and port `3012` HTTP/CSRF smoke.
  - Deployed ONLY to `orai-pr4-staging`: `dpl_4CyoC3qqsSAm6ZzLKvzGGKhZu8WP` (`READY`, https://orai-pr4-staging.vercel.app).
  - Live Edge verification: two-turn `fill_booking_form` test (`Phone`/`website` aliases in Turn 1 -> `websiteUrl`/`selectedPlan`/`addons`/`requestVoiceSample` in Turn 2) preserved all Turn 1 values cleanly, updated `#selected-addon-banner-text`, returned accurate JSON (`unsupportedFields: ["selectedPlan"]`, `submitted: false`), and never submitted the form (`0` `pageerror`, `0` `console.error`).
  - Live 2-turn ElevenLabs WebSocket conversation test (`conv_5301m89twvnxff7rzx3wqpn1b3vk`): Turn 1 (`"公司名稱叫 Orai Holdings Limited，聯絡人 David Chan"`) filled `contactPerson` and returned accurate JSON with `missingFields: ["companyName","contactPhone","websiteUrl"]`; Turn 2 (`"電話係 98887777，網站 https://orai-holdings.hk，想加購 WhatsApp 同 CRM，並想要免費語音試聽"`) preserved `David Chan` and filled `contactPhone`, `websiteUrl`, `addon-whatsapp`, `addon-crm`, and `request-voice-sample` (`submittedVisible: false`), returning `missingFields: ["companyName"]`.
- **ElevenLabs server-side diagnosis (`companyName` & schema/branch mismatch)**:
  - Live WebSocket traces confirmed that ElevenLabs server strips `companyName` from `client_tool_call.parameters` before delivering the event to the browser (even when the user explicitly provides a company name and the LLM acknowledges filling it), and previously sent `contactPhone` + `websiteUrl` even though the user saw `Phone` + `website` in one view.
  - Remaining ElevenLabs dashboard action required by user: on the active/published branch (`目前` / `main`) of `agent_8201m7sbetj3e36s1a2nv3fgcqna`, verify `fill_booking_form`'s `companyName` parameter exists without stray spaces, has Value Source set to **LLM Prompt** (not Dynamic Variable / Constant), ensure changes are saved/published to the live branch, remove obsolete `selectedPlan` references from prompt/tools, and enable **Wait for response (`等待回應`)** so the agent reads `missingFields` from the tool result instead of assuming completion.
