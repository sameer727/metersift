-- MeterSift initial schema
-- All tables are server-only: RLS is enabled and no anon/authenticated policies
-- are created. The Next.js server uses the service-role key (never sent to the
-- browser). Public report access goes through GET /api/share/[publicId], which
-- reads the pre-sanitized snapshot server-side.

create extension if not exists "pgcrypto";

-- Private audits. `access_id_hash` is sha256(raw capability id); the raw id is
-- only ever held by the visitor's browser and is never stored in the database.
create table if not exists public.audits (
  id uuid primary key,
  access_id_hash text not null unique,
  created_at timestamptz not null default now(),
  currency text not null default 'USD' check (currency = 'USD'),
  team_size integer,
  primary_use_case text,
  input_snapshot jsonb not null,
  result_snapshot jsonb not null,
  pricing_version text not null,
  expires_at timestamptz not null
);

create index if not exists audits_created_at_idx on public.audits (created_at desc);
create index if not exists audits_expires_at_idx on public.audits (expires_at);

-- Sanitized public snapshots. No email, company name, label, or internal audit id
-- is ever placed in sanitized_result.
create table if not exists public.shared_reports (
  public_id text primary key,
  audit_id uuid not null references public.audits(id) on delete cascade,
  sanitized_result jsonb not null,
  created_at timestamptz not null default now(),
  revoked_at timestamptz
);

create index if not exists shared_reports_audit_idx on public.shared_reports (audit_id);
-- At most one active (non-revoked) public link per audit; a concurrent share
-- request hits this constraint and re-reads the winning row.
create unique index if not exists shared_reports_one_active_per_audit
  on public.shared_reports (audit_id)
  where revoked_at is null;

create table if not exists public.leads (
  id uuid primary key,
  audit_id uuid references public.audits(id) on delete set null,
  email text not null,
  company_name text,
  role text,
  spend_band text check (spend_band in ('under_100','100_500','500_2000','2000_10000','over_10000','unknown')),
  marketing_consent boolean not null default false,
  idempotency_key text not null unique,
  created_at timestamptz not null default now()
);

-- Prevent duplicate lead submissions for the same audit and email.
create unique index if not exists leads_audit_email_unique on public.leads (audit_id, lower(email));
create index if not exists leads_created_at_idx on public.leads (created_at desc);

create table if not exists public.email_deliveries (
  id uuid primary key,
  lead_id uuid not null references public.leads(id) on delete cascade,
  idempotency_key text not null unique,
  provider_message_id text,
  status text not null check (status in ('pending','sent','failed','skipped_not_configured')),
  attempt_count integer not null default 0,
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists email_deliveries_lead_idx on public.email_deliveries (lead_id);

create table if not exists public.analytics_events (
  id bigserial primary key,
  anonymous_session_id text not null,
  event_name text not null,
  sanitized_properties jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists analytics_events_created_at_idx on public.analytics_events (created_at desc);

-- Hard daily LLM spend ledger (micro-USD).
create table if not exists public.llm_spend (
  day date primary key,
  spent_micro_usd bigint not null default 0 check (spent_micro_usd >= 0),
  calls integer not null default 0,
  updated_at timestamptz not null default now()
);

-- Atomic budget reservation. Returns the new spent total (micro-USD), or -1 when
-- the reservation would exceed the cap. Safe under concurrent serverless invocations.
create or replace function public.reserve_llm_budget(
  p_day date,
  p_reserve_micro_usd bigint,
  p_cap_micro_usd bigint
) returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare
  v_spent bigint;
begin
  insert into public.llm_spend (day, spent_micro_usd, calls, updated_at)
  values (p_day, 0, 0, now())
  on conflict (day) do nothing;

  select spent_micro_usd into v_spent from public.llm_spend where day = p_day for update;

  if v_spent + p_reserve_micro_usd > p_cap_micro_usd then
    return -1;
  end if;

  update public.llm_spend
    set spent_micro_usd = spent_micro_usd + p_reserve_micro_usd,
        calls = calls + 1,
        updated_at = now()
    where day = p_day
    returning spent_micro_usd into v_spent;

  return v_spent;
end;
$$;

revoke all on function public.reserve_llm_budget(date, bigint, bigint) from public;
-- Only the server-side service role may call the budget reservation function.
grant execute on function public.reserve_llm_budget(date, bigint, bigint) to service_role;

-- Lock everything down: RLS on, no policies for anon/authenticated.
alter table public.audits enable row level security;
alter table public.shared_reports enable row level security;
alter table public.leads enable row level security;
alter table public.email_deliveries enable row level security;
alter table public.analytics_events enable row level security;
alter table public.llm_spend enable row level security;

revoke all on table public.audits from anon, authenticated;
revoke all on table public.shared_reports from anon, authenticated;
revoke all on table public.leads from anon, authenticated;
revoke all on table public.email_deliveries from anon, authenticated;
revoke all on table public.analytics_events from anon, authenticated;
revoke all on table public.llm_spend from anon, authenticated;

-- Retention helper (run from a scheduled job or manually):
-- delete from public.audits where expires_at < now();
-- delete from public.analytics_events where created_at < now() - interval '90 days';
-- delete from public.llm_spend where day < current_date - interval '60 days';
