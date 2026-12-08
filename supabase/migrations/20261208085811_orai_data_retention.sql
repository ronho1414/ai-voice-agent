create schema if not exists private;

create or replace function private.apply_orai_data_retention(p_dry_run boolean default true)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_dry boolean := coalesce(p_dry_run, true);
  v_transcript_cutoff timestamptz := now() - interval '60 days';
  v_appointment_cutoff timestamptz := now() - interval '180 days';
  v_transcripts bigint;
  v_messages bigint := 0;
  v_appointments bigint;
  v_has_extended boolean;
  v_ended_expression text := 'c.created_at';
  v_fields text := $sql$user_transcript = '', ai_reply = '', summary = ''$sql$;
  v_nonempty text := $sql$(c.user_transcript <> '' or c.ai_reply <> '' or c.summary <> '')$sql$;
  v_predicate text;
begin
  select count(*) = 3 into v_has_extended
    from information_schema.columns
    where table_schema = 'public' and table_name = 'conversations'
      and column_name in ('ended_at', 'transcript', 'analysis');

  if v_has_extended then
    v_ended_expression := 'coalesce(c.ended_at, c.created_at)';
    v_fields := v_fields || ', transcript = ''[]''::jsonb, analysis = ''{}''::jsonb';
    v_nonempty := '(' || v_nonempty || ' or c.transcript <> ''[]''::jsonb or c.analysis <> ''{}''::jsonb)';
  end if;

  v_predicate := ' where c.status in (''completed'', ''missed'') and '
    || v_ended_expression || ' < $1 and ' || v_nonempty;

  if v_dry then
    execute 'select count(*) from public.conversations c' || v_predicate
      into v_transcripts using v_transcript_cutoff;
  else
    execute 'update public.conversations c set ' || v_fields || v_predicate
      using v_transcript_cutoff;
    get diagnostics v_transcripts = row_count;
  end if;

  if to_regclass('public.messages') is not null then
    if v_dry then
      select count(*) into v_messages from public.messages where status = 'completed' and completed_at < v_transcript_cutoff;
    else
      delete from public.messages where status = 'completed' and completed_at < v_transcript_cutoff;
      get diagnostics v_messages = row_count;
    end if;
  end if;

  if v_dry then
    select count(*) into v_appointments from public.appointments
      where status in ('completed', 'cancelled', 'rejected')
        and greatest(updated_at, appointment_time) < v_appointment_cutoff;
  else
    delete from public.appointments where status in ('completed', 'cancelled', 'rejected')
      and greatest(updated_at, appointment_time) < v_appointment_cutoff;
    get diagnostics v_appointments = row_count;
  end if;

  return jsonb_build_object('dry_run', v_dry, 'transcripts', v_transcripts,
    'closed_messages', v_messages, 'closed_appointments', v_appointments);
end;
$$;

revoke all on function private.apply_orai_data_retention(boolean) from public, anon, authenticated, service_role;
