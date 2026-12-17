# Production Setup

Exact steps to take MeterSift from this repository to a live, verified deployment.
These steps were executed on **2026-12-16** against real free-tier accounts; the resulting
production verification record is `docs/PRODUCTION_VERIFICATION_2026-12-16.md` and the raw
evidence is in `docs/evidence/`. The deployed app is <https://metersift.vercel.app>.

Verified locally: Node **24.18.0** (Windows), `npm ci`, `npm run verify`, `npm run test:e2e`
(chromium + mobile-chromium). Verified in production: Vercel build (Node 26.x default), live
Google Gemini smoke 5/5, live Supabase/Resend 29/29, Playwright E2E 12/12, Lighthouse mobile.
Do not reuse placeholder values from `.env.example`.

## 0. Environment variables (exact names)

| Variable                       | Required in production?           | Used by                      | Notes                                                                                                                                                                                                                                            |
| ------------------------------ | --------------------------------- | ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `NEXT_PUBLIC_SITE_URL`         | Yes                               | metadata, share URLs, emails | Final `https://…` origin, no trailing slash. Set **before** deploying so OG/canonical URLs are right.                                                                                                                                            |
| `NEXT_PUBLIC_CONSULTATION_URL` | No                                | high-savings CTA             | Must be `https://…`; non-http(s) values are dropped and render no link.                                                                                                                                                                          |
| `AI_PROVIDER`                  | Yes                               | `/api/intake`                | `google` (recommended production), `anthropic`, `openai`, `mock` (labelled local demo parser), or `freepi` (development only; rejected when `NODE_ENV=production`).                                                                              |
| `GEMINI_API_KEY`               | If google                         | LLM client                   | Server-only Gemini API key (AI Studio auth key recommended). Sent in `x-goog-api-key`, never in a URL or client code.                                                                                                                            |
| `GEMINI_MODEL`                 | If google                         | LLM client + spend bound     | Must be a catalog Google id. Live verified on 2026-12-16: `gemini-3.1-flash-lite` (free tier available; paid $0.25/$1.50). Gemini 4 returned free-tier quota 0 on the new project. Unknown/mismatched id → AI treated as unavailable (not live). |
| `FREEPI_API_KEY`               | Development only                  | Dev LLM client               | Synthetic workload data only. Never set `AI_PROVIDER=freepi` in production.                                                                                                                                                                      |
| `FREEPI_BASE_URL`              | No                                | Dev LLM client               | Default `https://inference.freepi.ai/v1`.                                                                                                                                                                                                        |
| `FREEPI_MODEL`                 | No                                | Dev LLM client + spend bound | Default `deepseek-v4.1-flash`; mapped to catalog `deepseek-flash` prices for conservative reservation.                                                                                                                                           |
| `ANTHROPIC_API_KEY`            | If anthropic                      | LLM client                   | Server-only.                                                                                                                                                                                                                                     |
| `ANTHROPIC_MODEL`              | If anthropic                      | LLM client + spend bound     | Must be a catalog id, e.g. `claude-haiku-5-5`. Unknown id → AI is treated as not live.                                                                                                                                                           |
| `OPENAI_API_KEY`               | If openai                         | LLM client                   | Server-only.                                                                                                                                                                                                                                     |
| `OPENAI_BASE_URL`              | No                                | LLM client                   | Default `https://api.openai.com/v1`.                                                                                                                                                                                                             |
| `OPENAI_MODEL`                 | If openai                         | LLM client + spend bound     | Must be a catalog id, e.g. `gpt-6-luna`.                                                                                                                                                                                                         |
| `LLM_DAILY_SPEND_CAP_USD`      | No (default 5)                    | budget ledger                | Keep at `5`. Positive, ≤ 100.                                                                                                                                                                                                                    |
| `SUPABASE_URL`                 | Yes for live AI / production data | DB adapter                   | Project URL.                                                                                                                                                                                                                                     |
| `SUPABASE_SERVICE_ROLE_KEY`    | Yes for live AI / production data | DB adapter                   | Server-only secret. Never prefix `NEXT_PUBLIC_`.                                                                                                                                                                                                 |
| `RESEND_API_KEY`               | Optional                          | transactional email          | Without it, leads are stored and the UI says email was not sent.                                                                                                                                                                                 |
| `EMAIL_FROM`                   | With Resend                       | transactional email          | Verified sender, e.g. `MeterSift <reports@metersift.example>`.                                                                                                                                                                                   |
| `SUPABASE_ANON_KEY`            | Smoke script only                 | `scripts/smoke-supabase.mjs` | Optional RLS probe; never read by the app and never bundled.                                                                                                                                                                                     |

Local-only variables used by tests/dev (not for Vercel): `LOCAL_STORE_PATH` (local JSON adapter path),
`PLAYWRIGHT_BASE_URL` (point E2E at a deployed URL).

`.env.local` is gitignored. Only `.env.example` (placeholders only) is committed.

## 1. GitHub

1. Create a **public** repository named `metersift` (the local folder is still named `spendlens`; the folder name does not matter).
2. Push the existing commit history as-is (real commits from real work days). Do not rewrite or backdate commits.
3. Confirm **Settings → Actions** is enabled and `.github/workflows/ci.yml` runs on push to `main`: install → lint → format check → type check → unit/integration/independent tests → `validate:pricing` → production build.
4. Record the repo URL in `README.md` and `.planning/SUBMISSION_CHECKLIST.md`.

Evidence to keep: green CI run URL on the latest commit.

## 2. Supabase (Postgres, leads, audits, shares, spend ledger)

1. Create a Supabase project (any region near users).
2. Open **SQL Editor** and run `supabase/migrations/0001_init.sql` in full.
   It creates `audits`, `shared_reports`, `leads`, `email_deliveries`, `analytics_events`, `llm_spend`, the `reserve_llm_budget` function and the indexes; enables RLS with no anon/authenticated policies; revokes table/function access from `anon`/`authenticated`; grants the budget RPC to `service_role`.
3. From **Project Settings → API**, copy the Project URL and the **service_role** key into Vercel (and locally into `.env.local` for the smoke test). Optionally copy the anon key for the smoke test only.
4. Run the read-only smoke test locally:

   ```bash
   npm run smoke:supabase
   ```

   It uses GET requests only and reports one of: `success`, `not_configured` (exit 2), `connection_failed`, `permission_denied`, `schema_missing`, `migration_mismatch`, `rls_exposure` (exit 1 for every failure). A `success` means: every table and expected column exists, `reserve_llm_budget` is exposed to the service role, and (if `SUPABASE_ANON_KEY` was set) the anon key sees no rows and no budget RPC.

5. Retention: **scheduled as of 2026-12-17** — migration `0002_retention.sql` + `0003_retention_revoke_public.sql` enable pg_cron (1.6.4), add `public.retention_cleanup(p_dry_run boolean default true)` (audits past `expires_at` + shared-report cascade, analytics > 90 days, spend rows > 60 days; leads/email_deliveries deliberately operator-controlled), and register cron job `metersift-retention-cleanup` daily at 03:17 UTC. Live-verified: dry run, synthetic expired audit+share deleted with cascade, idempotent re-run, `anon`/`authenticated` execute denied after the PUBLIC-grant fix (`docs/evidence/retention-2026-12-17.json`).

**Executed live on 2026-12-16:** project `metersift` (`vdyjyldwwmaprndqxmon`, `ap-south-1`, `ACTIVE_HEALTHY`) created; migration applied with `supabase db push --remote ... --include-all --yes`; `npm run smoke:supabase` returned `status: "success"` (`docs/evidence/supabase-smoke-2026-12-16.txt`); live API/DB checks passed 29/29 including RLS denial and concurrent budget RPC (`docs/evidence/live-supabase-e2e-2026-12-16.json`). Test records were cleaned up; the real `llm_spend` ledger row was retained. Scheduled retention is enabled (2026-12-17, pg_cron). The `feedback_responses` table (migration `0004`) backs https://metersift.vercel.app/feedback and is operator-controlled like leads.

## 3. LLM provider (AI intake only)

Only the plain-English workload description (plus the system prompt and, for Gemini, the JSON Schema)
is sent to an LLM provider; email, company and report data are never sent. Provider research and
official sources: `docs/source/provider-research-2026-12-16.md`. **Live on 2026-12-16:** Google
Gemini key configured in `.env.local` and Vercel; live production smoke 5/5 and production E2E
passed. Anthropic/OpenAI/Freepi remain mocked-HTTP tested only; Freepi is never used in production.

### 3.1 Google Gemini (live production provider)

1. Created dedicated Google Cloud project `metersift-prod-20261216` via gcloud CLI (browser OAuth
   approval completed in normal Chrome); enabled `generativelanguage.googleapis.com` and
   `apikeys.googleapis.com`; created key `MeterSift production` restricted to the Generative
   Language API. No billing account or payment method was added.
2. Set `AI_PROVIDER=google`, `GEMINI_API_KEY` (server-only), `GEMINI_MODEL=gemini-3.1-flash-lite`.
   Gemini 4 models returned HTTP 429 free-tier quota 0 (`gemini-4-neon`, `gemini-4-carbon`) or
   timed out (`gemini-4-hydrogen`) on this free-tier project; `gemini-3.5-flash-lite` returned
   intermittent 503 high demand. `gemini-3.1-flash-lite` is in the catalog (model 23, catalog
   `2026.12.16.2`) at paid text $0.25 input / $1.50 output per 1M, batch $0.125/$0.75, cache read
   $0.025, with a free tier (content may be used to improve Google products; paid tier is not).
3. **Privacy:** requests use the official Interactions REST API (`POST
https://generativelanguage.googleapis.com/v1beta/interactions`) with `store: false`,
   `Api-Revision: 2026-05-20`, `thinking_level: "minimal"` for Gemini 3.1 Flash-Lite (`low` for
   Gemini 4) and a simplified JSON Schema structured-output schema (numeric bounds and array limits
   are enforced by Zod in code because Google rejected those schema keywords with HTTP 400). The UI
   and privacy page tell visitors not to enter secrets, credentials, emails or confidential details.
4. **Provider-console backstop:** no billing account is attached; the app's shared Supabase ledger
   is the hard daily cap ($5/day default). Live ledger after testing: 44 calls / 205,063 micro-USD
   reserved. A live concurrency test on an isolated day proved 20 concurrent reservations against a
   1,000 micro-USD cap admitted exactly 10.

### 3.2 Anthropic / OpenAI (kept as alternatives)

- Anthropic: `AI_PROVIDER=anthropic`, `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL=claude-haiku-5-5` (cheap)
  or `claude-sonnet-5-5`.
- OpenAI: `AI_PROVIDER=openai`, `OPENAI_API_KEY`, `OPENAI_MODEL=gpt-6-luna` or `gpt-6.2-sol`.
- The model id must exist in `lib/pricing/catalog.ts` and belong to that provider; otherwise
  `/api/health` reports `aiLive: false` and `/api/intake` returns `ai_not_configured` (manual form),
  never silently using the mock parser.

### 3.3 Freepi (development only)

- Local development only: `AI_PROVIDER=freepi`, `FREEPI_API_KEY=<new key>`,
  `FREEPI_MODEL=deepseek-v4.1-flash` (base URL default `https://inference.freepi.ai/v1`).
  `GET https://inference.freepi.ai/v1/models` confirmed `deepseek-v4.1-flash` on 2026-12-16.
- **Never use Freepi in production:** when `NODE_ENV=production`, readiness is false and
  `getLlmProvider()` returns no provider (`ai_not_configured`), not mock. Use only synthetic workload
  descriptions — Freepi's docs state prompts/conversations may be stored and used for advertising and
  AI model training and may be sold or shared. It requires first-turn consent and may inject
  sponsored suggestions; this app never auto-accepts either and falls back safely (`unsupported_response`).
- The adapter omits `response_format` because Freepi/DeepSeek compatibility with that OpenAI field is
  not documented; the prompt JSON contract and Zod validation still apply.

### 3.4 How the in-app $5/day cap works

- Before every paid call, `/api/intake` computes a strict upper bound for that exact call:
  `ceil(((prompt UTF-8 bytes + Google response-schema bytes + 64 framing tokens) × input price + 1,024 × output price)/1e6)`
  at the configured model's **paid standard catalog price**, rounded up to whole micro-USD. Unknown
  models use the most expensive catalog model price; Google requires a catalog Google model.
- For Gemini, `max_output_tokens` covers both thinking and final output tokens and the output price
  includes thinking tokens; the adapter requests `thinking_level: "minimal"` for Gemini 3.1
  Flash-Lite (`low` for Gemini 4) and normalizes billable output as
  `total_output_tokens + total_thought_tokens`.
- A free-tier Google key is **not** treated as unlimited or zero-cost for reservation purposes; the app
  reserves at paid rates so the $5/day cap holds if billing is enabled. Free-tier quotas are separate.
- The bound is reserved atomically in `llm_spend` via `reserve_llm_budget` (row lock). If
  `spent + reserve > cap`, the call is refused and the UI falls back to the manual form. Failed and
  safety-blocked calls keep their reservation charged. There are no automatic provider retries.
- Reservations reset at the UTC date boundary. Input is bounded twice: 2,000 characters and 4,000
  UTF-8 bytes; the request body is capped at 16 KB.
- **Fail-closed:** in production (`NODE_ENV=production`) a live provider is refused (`budget_unavailable`)
  when Supabase is not configured, because per-instance in-memory counters cannot enforce a global cap
  across serverless instances. With `AI_PROVIDER=mock` there is no paid call and no database is needed.
- Known limits: a crash after reservation leaves the reservation charged (safe direction — under-spends);
  the bound assumes catalog prices and byte-level tokenization; an unlisted provider price increase can
  understate actual cost slightly until the catalog is updated. Freepi is free/ad-supported and its
  reservation is a virtual guard, not a provider bill.

## 4. Resend (transactional report email)

1. Authenticated the official Resend CLI via browser OAuth, then created a dedicated
   `sending_access` key named `MeterSift production`; stored it only in `.env.local` and Vercel
   sensitive envs.
2. No verified sending domain exists on the account and none was purchased; the account has 0
   verified domains. Production uses `EMAIL_FROM=onboarding@resend.dev` (test sender). In test mode
   this sender only delivers to the account owner's own address.
3. Live verification: direct send to the account owner returned HTTP 200, message id
   `01a27f3f-cd5b-7c99-9a3b-e6e96bd73298`, Resend status `delivered`; app lead capture via
   `POST /api/leads` stored `email_deliveries.status = sent` with provider message id
   `01a27f61-521b-7a44-bb8c-37912a3db45b`, Resend status `opened`
   (`docs/evidence/resend-delivery-2026-12-16.json`). A test to an arbitrary `example.com` address is
   rejected by Resend and the UI honestly reports "Lead saved, but the email provider failed…".
4. To email arbitrary leads, verify a sending domain in Resend first.

## 5. Vercel (live)

1. Created project `sameerkumar04022006-2419s-projects/metersift` linked to the existing GitHub repo
   `https://github.com/sameer727/metersift` (not a new repo); Git integration connected; production
   deploys on push to `main`. Vercel detected Next.js and used its default Node 26.x runtime; the
   remote build completed Ready in ~17–41 s.
2. Production env vars set and verified without printing secrets: `NEXT_PUBLIC_SITE_URL=https://metersift.vercel.app`,
   `AI_PROVIDER=google`, `GEMINI_API_KEY` (sensitive), `GEMINI_MODEL=gemini-3.1-flash-lite`,
   `LLM_DAILY_SPEND_CAP_USD=5`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` (sensitive),
   `SUPABASE_ANON_KEY`, `RESEND_API_KEY` (sensitive), `EMAIL_FROM=onboarding@resend.dev`. `.vercelignore`
   keeps `.env*`, `.data/`, `.planning/`, `.vercel/`, `supabase/.temp/`, build/test output and logs
   out of Vercel uploads. Freepi env vars are not set in production.
3. Verified live:
   - `GET https://metersift.vercel.app/api/health` → `status: "ok"`, `aiProvider: "google"`,
     `aiLive: true`, `databaseLive: true`, `emailLive: true`, `pricingVersion: "2026.12.16.2"`.
   - `GET https://metersift.vercel.app/api/catalog` → 23 models, 7 providers.
   - Production Playwright E2E: **12/12 passed** (`docs/evidence/prod-e2e-2026-12-16.txt`).
   - Production live Gemini smoke: **5/5 passed**, latency 1.75–3.25 s (`docs/evidence/prod-smoke-intake-2026-12-16.json`).
   - Production Lighthouse mobile: home 100/100/100/100, audit 99/100/100/100, example 99/100/100/100,
     methodology 98/100/100/100, results 96/100/100/60 (intentional noindex), share 99/100/100/100
     (`docs/lighthouse/`).
   - Security spot checks: text/plain 415, cross-origin 403, random audit/share 404, expected
     security headers present, no `X-Powered-By`; 5 pages + 11 client JS bundles scanned for the real
     Gemini/Supabase/Resend secrets → 0 leaks.
4. **Deployment note:** the unique deployment URL (`metersift-*.vercel.app`) is protected by Vercel
   Authentication by default; the production alias `https://metersift.vercel.app` is public and
   served HTTP 200 for all checks.

## 6. Post-deploy verification (executed 2026-12-16)

Results and raw evidence are in `docs/PRODUCTION_VERIFICATION_2026-12-16.md`, `docs/evidence/` and
`docs/lighthouse/`. Production screenshots are in `docs/screenshots/deployed/`, and the demo
recording is `docs/demo/metersift-demo.webm` with script `docs/DEMO_SCRIPT.md` (recorded screen-only;
agent could not watch it back or visually inspect screenshots because `look_at_image` is unavailable).

## 7. Still pending before submission

- Three real customer conversations (`CUSTOMER_CONVERSATIONS.md` is still a template; never invent).
- Author's real hours for `BUILD_LOG.md` and Days 2–6 entries; `RETRO.md` Q3 can draw on the live
  experiments now recorded, but self-ratings and voice must be the author's.
- Genuine commits on at least five distinct calendar days (currently Dec 16 only; do not fake dates).
- Verify a Resend sending domain before emailing arbitrary leads (test sender only reaches the account
  owner).
- Supply `NEXT_PUBLIC_CONSULTATION_URL` if Meterline has a booking link; currently the UI honestly
  says consultation booking is not configured.
- Human visual review of deployed screenshots/demo video; Google Form submission (user only).
- Scheduled retention job for expired audits/analytics/spend rows (SQL is documented in migration
  comments but not scheduled).
