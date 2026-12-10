import { afterEach, test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, readdir, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import {
  buildPricingJsonLd,
  DEPLOYMENT_FEE_SPEC,
  getLaunchPromotionConfig,
  getPlanById,
  OVERAGE_RATES,
  PLAN_COMPARISON_ROWS,
  PRICING_FAQS,
  PRICING_PLANS,
  SHARED_INCLUDED_FEATURES,
} from "../lib/pricing/catalog";
import { computeBillingUsageSummary, buildDefaultSubscriptionFromPlan } from "../lib/platform/usage-metering";
import { installHomepageActionHandlers, type OraiWindow } from "../lib/embed/orai-client-tools";
import { POST as submitConsultation } from "../app/api/public/consultations/route";

const savedEnv = { ...process.env };
const originalCwd = process.cwd();

afterEach(() => {
  process.chdir(originalCwd);
  for (const key of Object.keys(process.env)) {
    if (!(key in savedEnv)) delete process.env[key];
  }
  Object.assign(process.env, savedEnv);
});

test("centralized pricing catalog enforces approved HKD pricing, offer policy, and clean KB/prompt sync", async () => {
  delete process.env.NEXT_PUBLIC_ORAI_LAUNCH_OFFER_ACTIVE;
  delete process.env.NEXT_PUBLIC_ORAI_SHOW_COMPARATIVE_DISCOUNT;

  assert.equal(PRICING_PLANS.length, 3);
  const starter = getPlanById("starter")!;
  const growth = getPlanById("growth")!;
  const business = getPlanById("business")!;

  assert.deepEqual([starter.standardMonthlyHkd, starter.launchOfferMonthlyHkd, starter.voiceMinutes, starter.textReplies, starter.includedConfigMinutes], [2000, 1680, 300, 1500, 30]);
  assert.deepEqual([growth.standardMonthlyHkd, growth.launchOfferMonthlyHkd, growth.voiceMinutes, growth.textReplies, growth.includedConfigMinutes], [3200, 2880, 800, 4000, 60]);
  assert.deepEqual([business.standardMonthlyHkd, business.launchOfferMonthlyHkd, business.voiceMinutes, business.textReplies, business.includedConfigMinutes], [8200, 5880, 1800, 10000, 120]);
  assert.equal(growth.monthlySavingsHkd, 320);
  assert.equal(growth.monthlySavingsPercent, 10);
  assert.equal(growth.recommended, true);
  assert.equal(starter.recommended, false);
  assert.equal(business.recommended, false);

  // Language & channel segmentation invariants
  assert.equal(starter.supportedLanguageCount, 1);
  assert.deepEqual(starter.allowedLanguages, ["yue"]);
  assert.equal(starter.channelSelectionRule, "website_only");
  assert.deepEqual(starter.includedChannels, ["website"]);

  assert.equal(growth.supportedLanguageCount, 2);
  assert.equal(growth.languageSelectionRule, "choose_any_two");
  assert.equal(growth.channelSelectionRule, "website_plus_one");

  assert.equal(business.supportedLanguageCount, 3);
  assert.equal(business.languageSelectionRule, "all_three");
  assert.equal(business.channelSelectionRule, "all_three");

  // Shared features exclude trilingual, phone, and WhatsApp (only 6 truly universal items)
  assert.equal(SHARED_INCLUDED_FEATURES.length, 6);
  const sharedText = SHARED_INCLUDED_FEATURES.map((f) => `${f.label["zh-HK"]} ${f.label.en}`).join(" ");
  assert.equal(/三語|trilingual|電話|phone|whatsapp/i.test(sharedText), false);

  // Comparison matrix covers all 12 rows in 3 locales
  assert.equal(PLAN_COMPARISON_ROWS.length, 12);
  for (const row of PLAN_COMPARISON_ROWS) {
    assert.ok(row.label["zh-HK"] && row.label["zh-CN"] && row.label.en);
    assert.ok(row.starter.text["zh-HK"] && row.growth.text["zh-HK"] && row.business.text["zh-HK"]);
  }

  assert.equal(DEPLOYMENT_FEE_SPEC.startingFeeHkd, 2500);
  assert.equal(OVERAGE_RATES.voicePerMinuteHkd, 2);
  assert.equal(OVERAGE_RATES.textPerReplyHkd, 0.3);
  assert.equal(OVERAGE_RATES.configPerHourHkd, 400);
  assert.equal(OVERAGE_RATES.rolloverAllowed, false);
  assert.equal(OVERAGE_RATES.autoBillingEnabled, false);

  const promo = getLaunchPromotionConfig();
  assert.equal(promo.active, true);
  assert.equal(promo.showComparativeDiscount, false);
  assert.equal(promo.endDate, null);
  assert.equal(promo.minimumCommitmentMonths, 3);
  assert.equal(promo.annualDiscountAvailable, false);

  assert.equal(PRICING_FAQS.length, 13);
  for (const faq of PRICING_FAQS) {
    assert.ok(faq.question["zh-HK"].length > 0 && faq.answer["zh-HK"].length > 0);
    assert.ok(faq.question["zh-CN"].length > 0 && faq.answer["zh-CN"].length > 0);
    assert.ok(faq.question.en.length > 0 && faq.answer.en.length > 0);
  }

  const ld = buildPricingJsonLd("https://oraiservice.com") as { "@graph": Array<Record<string, unknown>> };
  assert.equal(ld["@graph"].length, 2);
  assert.equal(JSON.stringify(ld).includes("aggregateRating"), false);
  assert.equal(JSON.stringify(ld).includes('"price":2880'), true);

  const kb = await readFile("knowledge-base/company-info.md", "utf8");
  const handbook = await readFile("knowledge-base/ORAI_Corporate_Handbook_V2.2.txt", "utf8");
  const prompt = await readFile("lib/voice-engine/prompt.ts", "utf8");
  const clips = await readFile("config/clips-config.json", "utf8");
  const auditDoc = await readFile("docs/COMMERCIAL_PRICING_READINESS_AUDIT.md", "utf8");
  const agentDoc = await readFile("docs/ELEVENLABS_AGENT_PRICING_SYNC.md", "utf8");
  for (const text of [kb, handbook, prompt, clips]) {
    assert.equal(text.includes("8,000"), false);
    assert.equal(text.includes("8000"), false);
  }
  for (const text of [kb, handbook, agentDoc, prompt]) {
    assert.equal(text.includes("2,680"), false);
    assert.equal(text.includes("2680"), false);
    assert.equal(text.includes("3,500"), false);
    assert.equal(text.includes("3500"), false);
    assert.equal(text.includes("HK$2,500"), true);
  }
  assert.equal(auditDoc.includes("2,880"), true);
  assert.equal(handbook.includes("HK$2,880"), true);
  assert.equal(handbook.includes("廣東話支援"), true);
  assert.equal(handbook.includes("所有標準方案（Starter、Growth、Business）均包含以下六項核心基礎能力"), true);
  assert.equal(clips.includes("按年預繳有八折"), false);
  assert.equal(clips.includes("twenty percent off"), false);
});

test("fillBookingForm populates #selected-plan when present in homepage form and keeps fallback compatibility", async () => {
  const fields = new Map<string, { id: string; value: string; checked: boolean; classList: { add(): void; remove(): void }; dispatchEvent(): void; focus(): void }>();
  for (const id of ["selected-plan", "company-name", "contact-person", "contact-phone", "website-url", "lead-form", "lead-form-success"]) {
    fields.set(id, {
      id,
      value: id === "company-name" ? "Demo Co" : id === "contact-person" ? "Amy" : id === "contact-phone" ? "91234567" : id === "website-url" ? "https://demo.hk" : "",
      checked: false,
      classList: { add() {}, remove() {} },
      dispatchEvent() {},
      focus() {},
    });
  }

  const doc = {
    getElementById: (id: string) => fields.get(id) ?? null,
    querySelectorAll: () => [],
  } as unknown as Document;

  const win = {
    setTimeout: ((fn: () => void) => { fn(); return 1; }) as unknown as typeof setTimeout,
    setInterval: globalThis.setInterval,
    clearInterval: globalThis.clearInterval,
    matchMedia: () => ({ matches: true } as MediaQueryList),
    navigateToPage: () => "home",
  } as unknown as OraiWindow;

  installHomepageActionHandlers(doc, win);
  const res = JSON.parse(String(await win.fillBookingForm!({ selectedPlan: "Growth" })));
  assert.equal(res.ok, true);
  assert.equal(res.status, "ready_for_user_submit");
  assert.equal(fields.get("selected-plan")!.value, "growth");
  assert.equal(res.unsupportedFields, undefined);
});

test("public consultations endpoint enforces origin/input validation and stores valid selected-plan lead", async () => {
  delete process.env.NEXT_PUBLIC_SUPABASE_URL;
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  Object.assign(process.env, { NODE_ENV: "test" });

  const tmpDir = await mkdtemp(path.join(os.tmpdir(), "orai-consult-"));
  process.chdir(tmpDir);

  try {
    const crossOrigin = await submitConsultation(
      new Request("https://oraiservice.com/api/public/consultations", {
        method: "POST",
        headers: { "content-type": "application/json", host: "oraiservice.com", origin: "https://evil.test" },
        body: JSON.stringify({ companyName: "X", contactPerson: "Y", contactPhone: "91234567", websiteUrl: "https://x.hk" }),
      }),
    );
    assert.equal(crossOrigin.status, 403);

    const badPlan = await submitConsultation(
      new Request("https://oraiservice.com/api/public/consultations", {
        method: "POST",
        headers: { "content-type": "application/json", host: "oraiservice.com", origin: "https://oraiservice.com" },
        body: JSON.stringify({ selectedPlan: "enterprise", companyName: "X", contactPerson: "Y", contactPhone: "91234567", websiteUrl: "https://x.hk" }),
      }),
    );
    assert.equal(badPlan.status, 400);

    const valid = await submitConsultation(
      new Request("https://oraiservice.com/api/public/consultations", {
        method: "POST",
        headers: { "content-type": "application/json", host: "oraiservice.com", origin: "https://oraiservice.com" },
        body: JSON.stringify({
          selectedPlan: "growth",
          initialContractMonths: 6,
          companyName: "Harbour Clinic",
          contactPerson: "Dr. Chan",
          contactPhone: "+852 9123 4567",
          websiteUrl: "www.harbourclinic.hk",
          requestVoiceSample: true,
        }),
      }),
    );
    assert.equal(valid.status, 201);
    const body = await valid.json();
    assert.equal(body.ok, true);
    assert.equal(body.selectedPlan, "growth");

    const saved = JSON.parse(await readFile(path.join(tmpDir, "data", "consultation-leads.json"), "utf8"));
    assert.equal(saved.length, 1);
    assert.equal(saved[0].selected_plan, "growth");
    assert.equal(saved[0].initial_contract_months, 6);
    assert.equal(saved[0].website_url, "https://www.harbourclinic.hk");
  } finally {
    process.chdir(originalCwd);
    await rm(tmpDir, { recursive: true, force: true });
  }
});

test("computeBillingUsageSummary sums exact seconds, excludes non-billable text items, and fires 80%/100% alerts", () => {
  const sub = buildDefaultSubscriptionFromPlan({
    organizationId: "org-1",
    planId: "starter",
    useLaunchOffer: true,
  });
  sub.included_voice_minutes = 10;
  sub.included_text_replies = 5;

  const summary = computeBillingUsageSummary({
    billingPeriod: "2026-12",
    subscription: sub,
    voiceConversations: [
      // Four short calls totaling 20+35+45+20 = 120s -> 2.0 exact minutes (NOT 4 min!)
      { id: "c1", provider_conversation_id: "p1", channel: "phone", duration_seconds: 20, created_at: "2026-12-05T10:00:00+08:00" },
      { id: "c2", provider_conversation_id: "p2", channel: "phone", duration_seconds: 35, created_at: "2026-12-05T10:05:00+08:00" },
      { id: "c3", provider_conversation_id: "p3", channel: "web", duration_seconds: 45, created_at: "2026-12-05T10:10:00+08:00" },
      { id: "c4", provider_conversation_id: "p4", channel: "web", duration_seconds: 20, created_at: "2026-12-05T10:15:00+08:00" },
      // Duplicate provider_conversation_id -> ignored
      { id: "c5", provider_conversation_id: "p4", channel: "web", duration_seconds: 20, created_at: "2026-12-05T10:15:00+08:00" },
      // Add 390 seconds (6.5 min) => total 510s = 8.5 min (85% of 10 min -> warning_80)
      { id: "c6", provider_conversation_id: "p6", channel: "phone", duration_seconds: 390, created_at: "2026-12-06T12:00:00+08:00" },
      // Previous month -> ignored
      { id: "c7", provider_conversation_id: "p7", channel: "phone", duration_seconds: 600, created_at: "2026-11-30T23:59:00+08:00" },
    ],
    whatsappMessages: [
      // Counted (5 + 1 = 6 delivered/sent AI replies -> 120% -> limit_100 + 1 overage)
      { id: "m1", direction: "outbound", sender_type: "ai", message_type: "text", status: "delivered", created_at: "2026-12-05T10:00:00+08:00" },
      { id: "m2", direction: "outbound", sender_type: "ai", message_type: "text", status: "read", created_at: "2026-12-05T10:01:00+08:00" },
      { id: "m3", direction: "outbound", sender_type: "ai", message_type: "text", status: "sent", created_at: "2026-12-05T10:02:00+08:00" },
      { id: "m4", direction: "outbound", sender_type: "ai", message_type: "text", status: "delivered", created_at: "2026-12-05T10:03:00+08:00" },
      { id: "m5", direction: "outbound", sender_type: "ai", message_type: "text", status: "delivered", created_at: "2026-12-05T10:04:00+08:00" },
      { id: "m6", direction: "outbound", sender_type: "ai", message_type: "text", status: "delivered", created_at: "2026-12-05T10:05:00+08:00" },
      // Excluded rows: inbound customer, human, system, failed, queued, paid template, audio voice note, fragment, retry, voice transcript
      { id: "m7", direction: "inbound", sender_type: "customer", message_type: "text", status: "received", created_at: "2026-12-05T10:06:00+08:00" },
      { id: "m8", direction: "outbound", sender_type: "human", message_type: "text", status: "sent", created_at: "2026-12-05T10:07:00+08:00" },
      { id: "m9", direction: "outbound", sender_type: "system", message_type: "text", status: "sent", created_at: "2026-12-05T10:08:00+08:00" },
      { id: "m10", direction: "outbound", sender_type: "ai", message_type: "text", status: "failed", created_at: "2026-12-05T10:09:00+08:00" },
      { id: "m11", direction: "outbound", sender_type: "ai", message_type: "text", status: "queued", created_at: "2026-12-05T10:10:00+08:00" },
      { id: "m12", direction: "outbound", sender_type: "ai", message_type: "template", status: "delivered", created_at: "2026-12-05T10:11:00+08:00" },
      { id: "m13", direction: "outbound", sender_type: "ai", message_type: "audio", status: "delivered", created_at: "2026-12-05T10:12:00+08:00" },
      { id: "m14", direction: "outbound", sender_type: "ai", message_type: "text", status: "delivered", created_at: "2026-12-05T10:13:00+08:00", metadata: { is_stream_fragment: true } },
      { id: "m15", direction: "outbound", sender_type: "ai", message_type: "text", status: "delivered", created_at: "2026-12-05T10:14:00+08:00", metadata: { retry_of: "m1" } },
      { id: "m16", direction: "outbound", sender_type: "ai", message_type: "text", status: "delivered", created_at: "2026-12-05T10:15:00+08:00", metadata: { voice_transcript_only: true } },
    ],
  });

  assert.equal(summary.voice.usedSeconds, 510);
  assert.equal(summary.voice.usedMinutesExact, 8.5);
  assert.equal(summary.voice.remainingMinutesExact, 1.5);
  assert.equal(summary.voice.utilizationPercent, 85);

  assert.equal(summary.text.usedReplies, 6);
  assert.equal(summary.text.remainingReplies, 0);
  assert.equal(summary.text.overageReplies, 1);
  assert.equal(summary.text.whatsappVoiceNoteEvents, 1);
  assert.equal(summary.text.excludedMessagesCount, 10);
  assert.equal(summary.text.estimatedOverageHkd, 0.3);

  assert.equal(summary.alerts.some((a) => a.metricType === "voice" && a.thresholdPercent === 80), true);
  assert.equal(summary.alerts.some((a) => a.metricType === "text" && a.thresholdPercent === 100), true);
  assert.ok(summary.unmeasuredSources.length > 0);
});

test("commercial pricing migration enforces strict tenant isolation and metering idempotency on PGlite", async () => {
  const db = new PGlite();
  await db.exec(`
    create role anon;
    create role authenticated;
    create role service_role bypassrls;
    grant usage on schema public to anon, authenticated, service_role;
    create schema auth;
    create table auth.users(id uuid primary key, banned_until timestamptz, is_anonymous boolean default false);
    create table auth.sessions(id uuid, user_id uuid, not_after timestamptz);
    create function auth.jwt() returns jsonb language sql stable as
      $$select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb$$;
    create function auth.uid() returns uuid language sql stable as
      $$select (auth.jwt()->>'sub')::uuid$$;
    grant usage on schema auth to authenticated;
    grant execute on function auth.jwt(), auth.uid() to authenticated;
  `);

  const migrationsDir = path.join(originalCwd, "supabase", "migrations");
  const files = (await readdir(migrationsDir)).filter((f) => f.endsWith(".sql")).sort();
  for (const file of files) {
    const raw = await readFile(path.join(migrationsDir, file), "utf8");
    await db.exec(raw.replace(/create extension if not exists pgcrypto;/i, ""));
  }

  const orgA = "11111111-1111-4111-8111-111111111111";
  const orgB = "22222222-2222-4222-8222-222222222222";
  const userA = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
  const sessA = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
  const superAdmin = "99999999-9999-4999-8999-999999999999";
  const sessAdmin = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";

  await db.exec(`
    insert into public.organizations (id, name, slug) values
      ('${orgA}', 'Tenant A', 'tenant-a'),
      ('${orgB}', 'Tenant B', 'tenant-b');
    insert into auth.users (id) values ('${userA}'), ('${superAdmin}');
    insert into auth.sessions (id, user_id, not_after) values
      ('${sessA}', '${userA}', now() + interval '1 day'),
      ('${sessAdmin}', '${superAdmin}', now() + interval '1 day');
    insert into public.profiles (id, email, full_name, system_role) values
      ('${userA}', 'a@tenant.test', 'User A', 'user'),
      ('${superAdmin}', 'admin@orai.test', 'Super Admin', 'super_admin');
    insert into public.organization_members (organization_id, profile_id, role) values
      ('${orgA}', '${userA}', 'customer_admin');

    insert into public.organization_subscriptions (
      organization_id, plan_id, plan_label, contracted_monthly_price_hkd, standard_monthly_price_hkd, launch_offer_applied
    ) values
      ('${orgA}', 'growth', 'Growth', 2880, 3200, true),
      ('${orgB}', 'business', 'Business', 5880, 8200, true);

    insert into public.usage_metering_events (
      organization_id, billing_period, metric_type, channel, idempotency_key, units
    ) values
      ('${orgA}', '2026-12', 'voice_seconds', 'phone', 'evt-1', 90),
      ('${orgB}', '2026-12', 'voice_seconds', 'phone', 'evt-2', 300);

    insert into public.consultation_leads (
      selected_plan, company_name, contact_person, contact_phone, website_url
    ) values ('growth', 'Lead Co', 'Chris', '+852 9123 4567', 'https://lead.hk');
  `);

  // Idempotency key uniqueness blocks duplicate event insert for same org
  let dupCaught = false;
  try {
    await db.query(`insert into public.usage_metering_events (organization_id, billing_period, metric_type, channel, idempotency_key, units) values ('${orgA}', '2026-12', 'voice_seconds', 'phone', 'evt-1', 90)`);
  } catch {
    dupCaught = true;
  }
  assert.equal(dupCaught, true);

  // Switch to Tenant A session: sees only Org A subscription & metering, zero leads, cannot update own price
  await db.exec(`set role authenticated; select set_config('request.jwt.claims', '{"sub":"${userA}","session_id":"${sessA}","role":"authenticated"}', false);`);
  const aSubs = await db.query("select organization_id from public.organization_subscriptions");
  assert.deepEqual(aSubs.rows.map((r) => (r as { organization_id: string }).organization_id), [orgA]);

  const aUsage = await db.query("select organization_id from public.usage_metering_events");
  assert.deepEqual(aUsage.rows.map((r) => (r as { organization_id: string }).organization_id), [orgA]);

  const aLeads = await db.query("select id from public.consultation_leads");
  assert.equal(aLeads.rows.length, 0);

  let writeBlocked = false;
  try {
    await db.query(`update public.organization_subscriptions set contracted_monthly_price_hkd = 1 where organization_id = '${orgA}'`);
  } catch {
    writeBlocked = true;
  }
  assert.equal(writeBlocked, true);

  // Super Admin session can read both tenants' subscriptions and consultation leads
  await db.exec(`select set_config('request.jwt.claims', '{"sub":"${superAdmin}","session_id":"${sessAdmin}","role":"authenticated"}', false);`);
  const adminSubs = await db.query("select organization_id from public.organization_subscriptions");
  assert.equal(adminSubs.rows.length, 2);
  const adminLeads = await db.query("select company_name from public.consultation_leads");
  assert.equal(adminLeads.rows.length, 1);

  await db.exec("reset role;");
  await db.close();
});
