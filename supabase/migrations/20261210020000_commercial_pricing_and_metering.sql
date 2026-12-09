-- ==============================================================================
-- Orai Service — Commercial Pricing, Subscriptions & Usage Metering
-- Migration: 20261210020000_commercial_pricing_and_metering.sql
-- Description: Stores tenant-specific contracted subscriptions (decoupled from
--              public website promotions), idempotent usage metering events,
--              80%/100% threshold alerts, and website consultation leads.
-- ==============================================================================

begin;

-- 1. Customer Organization Contracted Subscriptions (decoupled from public promo catalog)
create table if not exists public.organization_subscriptions (
  organization_id uuid primary key references public.organizations(id) on delete cascade,
  plan_id text not null check (plan_id in ('starter', 'growth', 'business', 'custom')),
  plan_label text not null default '',
  pricing_tier_version text not null default '2026-launch-v1',
  contracted_monthly_price_hkd integer not null check (contracted_monthly_price_hkd >= 0),
  standard_monthly_price_hkd integer not null check (standard_monthly_price_hkd >= 0),
  launch_offer_applied boolean not null default false,
  deployment_fee_hkd integer not null default 3500 check (deployment_fee_hkd >= 0),
  deployment_fee_status text not null default 'pending'
    check (deployment_fee_status in ('pending', 'invoiced', 'paid', 'waived', 'custom')),
  included_voice_minutes integer not null default 300 check (included_voice_minutes >= 0),
  included_text_replies integer not null default 1500 check (included_text_replies >= 0),
  included_config_minutes integer not null default 30 check (included_config_minutes >= 0),
  overage_voice_rate_hkd numeric(10, 2) not null default 2.00 check (overage_voice_rate_hkd >= 0),
  overage_text_rate_hkd numeric(10, 2) not null default 0.30 check (overage_text_rate_hkd >= 0),
  overage_config_rate_hkd numeric(10, 2) not null default 400.00 check (overage_config_rate_hkd >= 0),
  overage_policy text not null default 'alert_only'
    check (overage_policy in ('alert_only', 'capped_overage', 'hard_pause_pending_review')),
  approved_overage_cap_hkd integer
    check (approved_overage_cap_hkd is null or approved_overage_cap_hkd >= 0),
  billing_cycle_day integer not null default 1 check (billing_cycle_day between 1 and 28),
  initial_contract_months integer not null default 3 check (initial_contract_months >= 1),
  contract_start_date date,
  contract_end_date date,
  promo_expires_at date,
  status text not null default 'pending_activation'
    check (status in ('pending_activation', 'active', 'paused', 'ended')),
  notes text not null default '',
  updated_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint organization_subscriptions_dates_chk
    check (contract_end_date is null or contract_start_date is null or contract_end_date >= contract_start_date)
);

alter table public.organization_subscriptions enable row level security;
revoke all on public.organization_subscriptions from public, anon;
grant select on public.organization_subscriptions to authenticated;
grant all on public.organization_subscriptions to service_role;

drop policy if exists "Tenant and super admin read organization_subscriptions" on public.organization_subscriptions;
create policy "Tenant and super admin read organization_subscriptions"
  on public.organization_subscriptions
  for select
  to authenticated
  using (private.is_super_admin() or organization_id in (select private.get_user_organization_ids()));

drop policy if exists "Super admin manage organization_subscriptions" on public.organization_subscriptions;
create policy "Super admin manage organization_subscriptions"
  on public.organization_subscriptions
  for all
  to authenticated
  using (private.is_super_admin())
  with check (private.is_super_admin());

-- 2. Idempotent Usage Metering Events (voice seconds & logical AI text replies)
create table if not exists public.usage_metering_events (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  billing_period text not null check (billing_period ~ '^[0-9]{4}-[0-9]{2}$'),
  metric_type text not null check (metric_type in ('voice_seconds', 'text_reply')),
  channel text not null check (channel in ('phone', 'web_voice', 'web_text', 'whatsapp_text', 'whatsapp_voice_note', 'other')),
  idempotency_key text not null check (length(btrim(idempotency_key)) > 0),
  source_table text not null default '',
  source_record_id text not null default '',
  units numeric(12, 2) not null default 0 check (units >= 0),
  metadata jsonb not null default '{}'::jsonb,
  recorded_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  constraint usage_metering_events_org_key_uq unique (organization_id, idempotency_key)
);

create index if not exists idx_usage_metering_events_org_period
  on public.usage_metering_events (organization_id, billing_period, metric_type);

alter table public.usage_metering_events enable row level security;
revoke all on public.usage_metering_events from public, anon;
grant select on public.usage_metering_events to authenticated;
grant all on public.usage_metering_events to service_role;

drop policy if exists "Tenant and super admin read usage_metering_events" on public.usage_metering_events;
create policy "Tenant and super admin read usage_metering_events"
  on public.usage_metering_events
  for select
  to authenticated
  using (private.is_super_admin() or organization_id in (select private.get_user_organization_ids()));

drop policy if exists "Super admin manage usage_metering_events" on public.usage_metering_events;
create policy "Super admin manage usage_metering_events"
  on public.usage_metering_events
  for all
  to authenticated
  using (private.is_super_admin())
  with check (private.is_super_admin());

-- 3. Monthly Threshold Alerts (80% & 100%)
create table if not exists public.usage_alert_events (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  billing_period text not null check (billing_period ~ '^[0-9]{4}-[0-9]{2}$'),
  metric_type text not null check (metric_type in ('voice', 'text')),
  threshold_percent integer not null check (threshold_percent in (80, 100)),
  used_units numeric(12, 2) not null default 0 check (used_units >= 0),
  included_units numeric(12, 2) not null default 0 check (included_units >= 0),
  acknowledged_at timestamptz,
  created_at timestamptz not null default now(),
  constraint usage_alert_events_unique_threshold unique (organization_id, billing_period, metric_type, threshold_percent)
);

alter table public.usage_alert_events enable row level security;
revoke all on public.usage_alert_events from public, anon;
grant select on public.usage_alert_events to authenticated;
grant all on public.usage_alert_events to service_role;

drop policy if exists "Tenant and super admin read usage_alert_events" on public.usage_alert_events;
create policy "Tenant and super admin read usage_alert_events"
  on public.usage_alert_events
  for select
  to authenticated
  using (private.is_super_admin() or organization_id in (select private.get_user_organization_ids()));

drop policy if exists "Super admin manage usage_alert_events" on public.usage_alert_events;
create policy "Super admin manage usage_alert_events"
  on public.usage_alert_events
  for all
  to authenticated
  using (private.is_super_admin())
  with check (private.is_super_admin());

-- 4. Website Consultation & Selected-Plan Leads
create table if not exists public.consultation_leads (
  id uuid primary key default gen_random_uuid(),
  selected_plan text check (selected_plan is null or selected_plan in ('starter', 'growth', 'business', 'custom')),
  initial_contract_months integer not null default 3 check (initial_contract_months between 1 and 36),
  company_name text not null check (length(btrim(company_name)) between 1 and 200),
  contact_person text not null check (length(btrim(contact_person)) between 1 and 120),
  contact_phone text not null check (length(btrim(contact_phone)) between 6 and 40),
  website_url text not null default '' check (char_length(website_url) <= 500),
  request_voice_sample boolean not null default false,
  notes text not null default '' check (char_length(notes) <= 2000),
  source text not null default 'website_pricing_form' check (char_length(source) <= 64),
  status text not null default 'new' check (status in ('new', 'contacted', 'qualified', 'archived')),
  created_at timestamptz not null default now()
);

create index if not exists idx_consultation_leads_created
  on public.consultation_leads (created_at desc);

alter table public.consultation_leads enable row level security;
revoke all on public.consultation_leads from public, anon, authenticated;
grant select, update on public.consultation_leads to authenticated;
grant all on public.consultation_leads to service_role;

drop policy if exists "Super admin manage consultation_leads" on public.consultation_leads;
create policy "Super admin manage consultation_leads"
  on public.consultation_leads
  for all
  to authenticated
  using (private.is_super_admin())
  with check (private.is_super_admin());

commit;
