-- ==============================================================================
-- Orai Service — Hybrid Knowledge Base Synchronization MVP
-- Migration: 20261210010000_knowledge_base_sync.sql
-- Description:
--   Adds versioned knowledge tracking, raw vs processed content separation,
--   content hashing, safety/review flags, durable sync job queue with
--   idempotency & retry backoff, per-agent DB lease locking, audit history,
--   and Admin Notification Bell integration (knowledge_review).
-- ==============================================================================

begin;

-- 1. Extend public.knowledge_sources (preserve existing rows & column-level grants)
alter table public.knowledge_sources
  add column if not exists status text not null default 'pending',
  add column if not exists approval_status text not null default 'auto_approved',
  add column if not exists current_version_number integer not null default 1,
  add column if not exists latest_version_id uuid,
  add column if not exists published_version_id uuid,
  add column if not exists published_elevenlabs_doc_id text not null default '',
  add column if not exists content_sha256 text not null default '',
  add column if not exists flags jsonb not null default '[]'::jsonb,
  add column if not exists rag_status text not null default 'not_required',
  add column if not exists rag_progress numeric not null default 0,
  add column if not exists last_error text not null default '',
  add column if not exists last_synced_at timestamptz,
  add column if not exists deleted_at timestamptz;

alter table public.knowledge_sources drop constraint if exists knowledge_sources_status_check;
alter table public.knowledge_sources add constraint knowledge_sources_status_check
  check (status in ('pending', 'processing', 'syncing', 'indexing', 'synced', 'review_required', 'failed'));

alter table public.knowledge_sources drop constraint if exists knowledge_sources_approval_status_check;
alter table public.knowledge_sources add constraint knowledge_sources_approval_status_check
  check (approval_status in ('auto_approved', 'pending_review', 'approved', 'rejected'));

alter table public.knowledge_sources drop constraint if exists knowledge_sources_version_num_check;
alter table public.knowledge_sources add constraint knowledge_sources_version_num_check
  check (current_version_number >= 1);

alter table public.knowledge_sources drop constraint if exists knowledge_sources_rag_status_check;
alter table public.knowledge_sources add constraint knowledge_sources_rag_status_check
  check (rag_status in ('not_required', 'pending', 'indexing', 'succeeded', 'failed'));

create index if not exists idx_knowledge_sources_org_status
  on public.knowledge_sources (organization_id, status)
  where deleted_at is null;

create index if not exists idx_knowledge_sources_org_sha256
  on public.knowledge_sources (organization_id, content_sha256)
  where deleted_at is null and is_active = true and content_sha256 <> '';

create index if not exists idx_knowledge_sources_pending_review
  on public.knowledge_sources (approval_status, updated_at desc)
  where deleted_at is null and approval_status = 'pending_review';

-- 2. Immutable version snapshots (raw vs preprocessed content separation)
create table if not exists public.knowledge_source_versions (
  id uuid primary key default gen_random_uuid(),
  source_id uuid not null references public.knowledge_sources(id) on delete cascade,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  version_number integer not null check (version_number >= 1),
  title text not null check (length(btrim(title)) > 0),
  source_type text not null check (source_type in ('pdf', 'note', 'faq', 'docx')),
  original_filename text not null default '',
  mime_type text not null default '',
  file_size bigint not null default 0 check (file_size >= 0),
  storage_path text not null default '',
  extracted_text text not null default '',
  processed_content text not null default '',
  content_sha256 text not null default '',
  flags jsonb not null default '[]'::jsonb,
  approval_status text not null default 'auto_approved'
    check (approval_status in ('auto_approved', 'pending_review', 'approved', 'rejected')),
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  review_note text not null default '',
  elevenlabs_document_id text not null default '',
  rag_index_model text not null default '',
  rag_status text not null default 'not_required'
    check (rag_status in ('not_required', 'pending', 'indexing', 'succeeded', 'failed')),
  rag_used_bytes bigint not null default 0 check (rag_used_bytes >= 0),
  is_published boolean not null default false,
  published_at timestamptz,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  constraint knowledge_source_versions_source_ver_uq unique (source_id, version_number)
);

create index if not exists idx_knowledge_versions_source
  on public.knowledge_source_versions (source_id, version_number desc);

create index if not exists idx_knowledge_versions_org
  on public.knowledge_source_versions (organization_id, created_at desc);

alter table public.knowledge_sources drop constraint if exists knowledge_sources_latest_version_fk;
alter table public.knowledge_sources add constraint knowledge_sources_latest_version_fk
  foreign key (latest_version_id) references public.knowledge_source_versions(id) on delete set null;

alter table public.knowledge_sources drop constraint if exists knowledge_sources_published_version_fk;
alter table public.knowledge_sources add constraint knowledge_sources_published_version_fk
  foreign key (published_version_id) references public.knowledge_source_versions(id) on delete set null;

-- 3. Durable asynchronous synchronization job queue
create table if not exists public.knowledge_sync_jobs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  source_id uuid not null references public.knowledge_sources(id) on delete cascade,
  version_id uuid references public.knowledge_source_versions(id) on delete set null,
  version_number integer not null default 1 check (version_number >= 1),
  action text not null check (action in ('publish', 'detach_delete', 'rollback', 'poll_index')),
  idempotency_key text not null unique,
  status text not null default 'queued'
    check (status in ('queued', 'running', 'waiting_index', 'succeeded', 'failed', 'superseded')),
  attempts integer not null default 0 check (attempts >= 0),
  max_attempts integer not null default 5 check (max_attempts >= 1),
  next_run_at timestamptz not null default now(),
  locked_at timestamptz,
  last_error text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_knowledge_sync_jobs_runnable
  on public.knowledge_sync_jobs (status, next_run_at)
  where status in ('queued', 'waiting_index');

create index if not exists idx_knowledge_sync_jobs_source
  on public.knowledge_sync_jobs (source_id, created_at desc);

-- 4. Audit history
create table if not exists public.knowledge_audit_logs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  source_id uuid references public.knowledge_sources(id) on delete set null,
  version_id uuid references public.knowledge_source_versions(id) on delete set null,
  version_number integer,
  event_type text not null check (length(btrim(event_type)) > 0),
  actor_id uuid references public.profiles(id) on delete set null,
  actor_role text not null default 'system',
  elevenlabs_document_id text not null default '',
  detail jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_knowledge_audit_logs_org
  on public.knowledge_audit_logs (organization_id, created_at desc);

create index if not exists idx_knowledge_audit_logs_source
  on public.knowledge_audit_logs (source_id, created_at desc);

-- 5. Integrate Knowledge Review into existing Admin Notification Bell
alter table public.notifications
  add column if not exists knowledge_source_id uuid references public.knowledge_sources(id) on delete cascade;

create index if not exists notifications_knowledge_idx
  on public.notifications (knowledge_source_id, created_at desc)
  where knowledge_source_id is not null;

alter table public.notifications drop constraint if exists notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check
  check (kind in ('agent_request', 'message', 'whatsapp_handoff', 'knowledge_review'));

alter table public.notifications drop constraint if exists notifications_target_check;
alter table public.notifications add constraint notifications_target_check check (
  (kind = 'agent_request' and request_id is not null and message_id is null and whatsapp_conversation_id is null and knowledge_source_id is null and organization_id is not null)
  or (kind = 'message' and message_id is not null and request_id is null and whatsapp_conversation_id is null and knowledge_source_id is null)
  or (kind = 'whatsapp_handoff' and whatsapp_conversation_id is not null and organization_id is not null and request_id is null and message_id is null and knowledge_source_id is null)
  or (kind = 'knowledge_review' and knowledge_source_id is not null and organization_id is not null and request_id is null and message_id is null and whatsapp_conversation_id is null)
);

-- 6. Hardened RLS & Grants
alter table public.knowledge_source_versions enable row level security;
alter table public.knowledge_sync_jobs enable row level security;
alter table public.knowledge_audit_logs enable row level security;

revoke all on public.knowledge_source_versions from public, anon, authenticated;
grant select on public.knowledge_source_versions to authenticated;
grant all on public.knowledge_source_versions to service_role;

drop policy if exists knowledge_versions_read on public.knowledge_source_versions;
create policy knowledge_versions_read on public.knowledge_source_versions for select to authenticated
  using (private.is_super_admin() or organization_id in (select private.get_user_organization_ids()));

revoke all on public.knowledge_sync_jobs from public, anon, authenticated;
grant all on public.knowledge_sync_jobs to service_role;

revoke all on public.knowledge_audit_logs from public, anon, authenticated;
grant select on public.knowledge_audit_logs to authenticated;
grant all on public.knowledge_audit_logs to service_role;

drop policy if exists knowledge_audit_read on public.knowledge_audit_logs;
create policy knowledge_audit_read on public.knowledge_audit_logs for select to authenticated
  using (private.is_super_admin() or organization_id in (select private.get_user_organization_ids()));

-- Restrict authenticated reads of knowledge_sources to non-deleted items
drop policy if exists knowledge_read on public.knowledge_sources;
create policy knowledge_read on public.knowledge_sources for select to authenticated
  using (
    deleted_at is null
    and (private.is_super_admin() or organization_id in (select private.get_user_organization_ids()))
  );

-- 7. Per-agent HTTP-safe DB lease & atomic job claim RPCs
alter table public.agents
  add column if not exists kb_sync_locked_at timestamptz,
  add column if not exists kb_sync_lock_token uuid;

create or replace function public.acquire_agent_kb_lease(
  p_agent_id uuid,
  p_lease_seconds integer default 60
) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  v_token uuid := gen_random_uuid();
  v_updated uuid;
begin
  update public.agents a
     set kb_sync_locked_at = now(),
         kb_sync_lock_token = v_token
   where a.id = p_agent_id
     and (
       a.kb_sync_locked_at is null
       or a.kb_sync_locked_at < now() - make_interval(secs => greatest(coalesce(p_lease_seconds, 60), 10))
     )
  returning a.id into v_updated;

  if v_updated is null then
    return null;
  end if;
  return v_token;
end $$;

revoke all on function public.acquire_agent_kb_lease(uuid, integer) from public, anon, authenticated;
grant execute on function public.acquire_agent_kb_lease(uuid, integer) to service_role;

create or replace function public.release_agent_kb_lease(
  p_agent_id uuid,
  p_token uuid
) returns boolean
language plpgsql security invoker set search_path = '' as $$
declare
  v_count integer := 0;
begin
  update public.agents a
     set kb_sync_locked_at = null,
         kb_sync_lock_token = null
   where a.id = p_agent_id
     and a.kb_sync_lock_token = p_token;
  get diagnostics v_count = row_count;
  return v_count > 0;
end $$;

revoke all on function public.release_agent_kb_lease(uuid, uuid) from public, anon, authenticated;
grant execute on function public.release_agent_kb_lease(uuid, uuid) to service_role;

create or replace function public.claim_knowledge_sync_job(
  p_source_id uuid default null,
  p_organization_id uuid default null
) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare
  v_job public.knowledge_sync_jobs%rowtype;
begin
  select j.*
    into v_job
  from public.knowledge_sync_jobs j
  where (p_source_id is null or j.source_id = p_source_id)
    and (p_organization_id is null or j.organization_id = p_organization_id)
    and (
      (j.status in ('queued', 'waiting_index') and j.next_run_at <= now())
      or (j.status = 'running' and j.locked_at < now() - interval '5 minutes')
    )
    and j.attempts < j.max_attempts
  order by j.next_run_at asc, j.created_at asc
  limit 1
  for update skip locked;

  if v_job.id is null then
    return null;
  end if;

  update public.knowledge_sync_jobs j
     set status = 'running',
         attempts = j.attempts + 1,
         locked_at = now(),
         updated_at = now()
   where j.id = v_job.id
  returning * into v_job;

  return to_jsonb(v_job);
end $$;

revoke all on function public.claim_knowledge_sync_job(uuid, uuid) from public, anon, authenticated;
grant execute on function public.claim_knowledge_sync_job(uuid, uuid) to service_role;

commit;
