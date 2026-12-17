-- Customer feedback responses (2026-12-17).
-- Research channel required by the customer-validation plan: the Forms API could not
-- be used without bypassing OAuth scope restrictions (see docs/CUSTOMER_RESEARCH_SHORTLIST.md),
-- so the feedback questionnaire lives inside the app instead.
--
-- Privacy: minimal PII — an optional contact email. No IP addresses, no usage exports.
-- RLS is enabled with no public policies: writes happen server-side via the service role.
-- Retention: operator-controlled like leads (never auto-deleted by the nightly job).

create table if not exists public.feedback_responses (
  id uuid primary key,
  created_at timestamptz not null default now(),
  role text not null,
  payer_status text not null check (payer_status in ('pays_self', 'company_pays', 'no')),
  providers text not null default '{}'::text[],
  spend_band text not null check (spend_band in
    ('under_100', '100_500', '500_2000', '2000_10000', 'over_10000', 'unknown')),
  challenge text not null,
  techniques text not null default '{}'::text[],
  trust_feedback text not null,
  usefulness_score integer not null check (usefulness_score between 1 and 5),
  missing text,
  reuse_intent text not null check (reuse_intent in ('yes', 'maybe', 'no')),
  quote_consent boolean not null default false,
  email text
);

create index if not exists feedback_created_at_idx on public.feedback_responses (created_at desc);

alter table public.feedback_responses enable row level security;

-- No policies: anon and authenticated get nothing; the server writes with service_role.
