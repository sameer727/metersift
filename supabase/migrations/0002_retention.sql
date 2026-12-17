-- Retention: scheduled, idempotent cleanup of expired data (2026-12-17).
--
-- Periods (documented on the privacy page and in PRODUCTION_SETUP.md):
--   audits (+ shared reports via ON DELETE CASCADE): deleted once expires_at passes (180 days).
--   analytics_events: deleted after 90 days.
--   llm_spend: daily aggregate rows deleted after 60 days.
--   leads and email_deliveries: deliberately NOT auto-deleted — they are operator-controlled
--   (see privacy page: deleted on request or by explicit operator action).
--
-- Safety properties:
--   - retention_cleanup(default true) is a dry run: it reports what WOULD be deleted.
--   - The real deletion only happens when called with p_dry_run => false.
--   - The cron schedule is guarded against duplicate registration.
--   - anon/authenticated have no execute permission; the job runs as the project owner.

-- Supabase requires pg_cron to live in the pg_catalog schema.
do $$
begin
  if not exists (select 1 from pg_extension where extname = 'pg_cron') then
    create extension pg_cron with schema pg_catalog;
  end if;
end
$$;

create or replace function public.retention_cleanup(
  p_dry_run boolean default true
)
returns table (scope text, rows_deleted bigint)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_audits bigint;
  v_events bigint;
  v_spend bigint;
begin
  select count(*) into v_audits from public.audits where expires_at < now();
  select count(*) into v_events from public.analytics_events where created_at < now() - interval '90 days';
  select count(*) into v_spend from public.llm_spend where day < current_date - interval '60 days';

  scope := 'audits(+shared_reports cascade)'; rows_deleted := v_audits; return next;
  scope := 'analytics_events'; rows_deleted := v_events; return next;
  scope := 'llm_spend'; rows_deleted := v_spend; return next;

  if p_dry_run then
    return;
  end if;

  delete from public.audits where expires_at < now();
  delete from public.analytics_events where created_at < now() - interval '90 days';
  delete from public.llm_spend where day < current_date - interval '60 days';
end;
$$;

revoke all on function public.retention_cleanup(boolean) from anon, authenticated;
grant execute on function public.retention_cleanup(boolean) to service_role;

-- Schedule the nightly run only once, and only if pg_cron is actually installed.
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron')
     and exists (select 1 from information_schema.schemata where schema_name = 'cron') then
    if not exists (select 1 from cron.job where jobname = 'metersift-retention-cleanup') then
      perform cron.schedule(
        'metersift-retention-cleanup',
        '17 3 * * *',
        $job$ select public.retention_cleanup(p_dry_run := false); $job$
      );
    end if;
  end if;
end
$$;
