# Production Setup

Exact steps to take MeterSift from this repository to a live, verified deployment.
Nothing in this file has been executed against real cloud accounts yet: the repo
was built and verified locally with mock/local adapters. Each step below ends with
the evidence to record once it is done (in `README.md`, `TESTS.md`, `BUILD_LOG.md`).

Verified locally: Node **24.18.0** (Windows), `npm ci`, `npm run verify`,
`npm run test:e2e` (chromium + mobile-chromium), Lighthouse 12 mobile on local
build. Do not reuse placeholder values from `.env.example`.

## 0. Environment variables (exact names)

| Variable                       | Required in production?           | Used by                      | Notes                                                                                                                                                               |
| ------------------------------ | --------------------------------- | ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_SITE_URL`         | Yes                               | metadata, share URLs, emails | Final `https://…` origin, no trailing slash. Set **before** deploying so OG/canonical URLs are right.                                                               |
| `NEXT_PUBLIC_CONSULTATION_URL` | No                                | high-savings CTA             | Must be `https://…`; non-http(s) values are dropped and render no link.                                                                                             |
| `AI_PROVIDER`                  | Yes                               | `/api/intake`                | `google` (recommended production), `anthropic`, `openai`, `mock` (labelled local demo parser), or `freepi` (development only; rejected when `NODE_ENV=production`). |
| `GEMINI_API_KEY`               | If google                         | LLM client                   | Server-only Gemini API key (AI Studio auth key recommended). Sent in `x-goog-api-key`, never in a URL or client code.                                               |
| `GEMINI_MODEL`                 | If google                         | LLM client + spend bound     | Must be a catalog Google id. Recommended: `gemini-4-hydrogen`. Unknown/mismatched id → AI treated as unavailable (not live).                                        |
| `FREEPI_API_KEY`               | Development only                  | Dev LLM client               | Synthetic workload data only. Never set `AI_PROVIDER=freepi` in production.                                                                                         |
| `FREEPI_BASE_URL`              | No                                | Dev LLM client               | Default `https://inference.freepi.ai/v1`.                                                                                                                           |
| `FREEPI_MODEL`                 | No                                | Dev LLM client + spend bound | Default `deepseek-v4.1-flash`; mapped to catalog `deepseek-flash` prices for conservative reservation.                                                              |
| `ANTHROPIC_API_KEY`            | If anthropic                      | LLM client                   | Server-only.                                                                                                                                                        |
| `ANTHROPIC_MODEL`              | If anthropic                      | LLM client + spend bound     | Must be a catalog id, e.g. `claude-haiku-5-5`. Unknown id → AI is treated as not live.                                                                              |
| `OPENAI_API_KEY`               | If openai                         | LLM client                   | Server-only.                                                                                                                                                        |
| `OPENAI_BASE_URL`              | No                                | LLM client                   | Default `https://api.openai.com/v1`.                                                                                                                                |
| `OPENAI_MODEL`                 | If openai                         | LLM client + spend bound     | Must be a catalog id, e.g. `gpt-6-luna`.                                                                                                                            |
| `LLM_DAILY_SPEND_CAP_USD`      | No (default 5)                    | budget ledger                | Keep at `5`. Positive, ≤ 100.                                                                                                                                       |
| `SUPABASE_URL`                 | Yes for live AI / production data | DB adapter                   | Project URL.                                                                                                                                                        |
| `SUPABASE_SERVICE_ROLE_KEY`    | Yes for live AI / production data | DB adapter                   | Server-only secret. Never prefix `NEXT_PUBLIC_`.                                                                                                                    |
| `RESEND_API_KEY`               | Optional                          | transactional email          | Without it, leads are stored and the UI says email was not sent.                                                                                                    |
| `EMAIL_FROM`                   | With Resend                       | transactional email          | Verified sender, e.g. `MeterSift <reports@metersift.example>`.                                                                                                      |
| `SUPABASE_ANON_KEY`            | Smoke script only                 | `scripts/smoke-supabase.mjs` | Optional RLS probe; never read by the app and never bundled.                                                                                                        |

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

5. Optional retention: schedule the SQL comments at the bottom of the migration (delete expired audits, analytics older than 90 days, old spend rows) with `pg_cron` or a manual monthly run.

Not yet verified live: the migration and smoke test have only been syntax/structure reviewed and exercised for `not_configured` and `connection_failed`; run step 4 against the real project and paste the JSON result into `BUILD_LOG.md`.

## 3. LLM provider (AI intake only)

Only the plain-English workload description (plus the system prompt and, for Gemini, the JSON Schema)
is sent to an LLM provider; email, company and report data are never sent. Provider research and
official sources: `docs/source/provider-research-2026-12-16.md`. No live provider key was configured
on 2026-12-16 (`/api/health` reported `aiLive: false`), so live sections below remain to be executed
with a rotated key entered into `.env.local` (never pasted into chat).

### 3.1 Google Gemini (recommended production provider)

1. Create a key at Google AI Studio (<https://aistudio.google.com/apikey>). New keys since May 28,
   2026 default to authorization keys restricted to the Generative Language API; restrict standard
   keys to the Gemini API (unrestricted standard keys are rejected by the API).
2. Set `AI_PROVIDER=google`, `GEMINI_API_KEY=<new key>`, `GEMINI_MODEL=gemini-4-hydrogen`.
   Verified 2026-12-16: `gemini-4-hydrogen` is a stable current model with native structured output, a
   1,048,576-token context window, 65,536 default synchronous max output, configurable thinking
   levels, and **$1.50 input / $7.50 output per 1M paid tokens**; the pricing page lists free-tier
   input/output as free of charge for this model.
3. **Privacy:** requests use the official Interactions REST API (`POST
https://generativelanguage.googleapis.com/v1beta/interactions`) with `store: false` to opt out of
   server-side interaction storage and `response_format` JSON Schema structured output. Google's
   pricing page marks free-tier content as used to improve its products, while paid-tier content is
   not; use the paid tier for sensitive production traffic. The UI and privacy page tell visitors not
   to enter secrets, credentials, emails or confidential details.
4. **Provider-console backstop:** set the lowest budget/spend limit and alerts available on the Google
   Cloud project. Console budgets/quotas are monthly or plan-dependent and are not a hard daily gate;
   the app's shared ledger is the daily cap. Google rate limits are per project (RPM/TPM/RPD); a
   `429 RESOURCE_EXHAUSTED` from rate or spend limits maps to `rate_limited` and falls back to manual.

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
  includes thinking tokens; the adapter requests `thinking_level: "low"` for extraction and
  normalizes billable output as `total_output_tokens + total_thought_tokens`.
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

1. Create a Resend API key and verify a sending domain (or use the onboarding sender for testing only).
2. Set `RESEND_API_KEY` and `EMAIL_FROM` (must be a verified sender).
3. After deploying, submit a lead on a real report and confirm: the API response `emailStatus` is `sent`, the email arrives with the private report link, and `email_deliveries.status` in Supabase is `sent`. If Resend is not configured the UI must say the lead was saved and no email was sent.

## 5. Vercel

1. Import the GitHub repo; framework preset **Next.js**, build `npm run build`, Node 24.x.
2. Add every variable from the table in section 0 under **Production** (and Preview if wanted). Never add `LOCAL_STORE_PATH`.
3. Deploy. Then check:
   - `GET https://<domain>/api/health` → `status: "ok"`, expected `integrations.aiLive / databaseLive / emailLive`, `pricingVersion: "2026.12.16.1"`.
   - `GET https://<domain>/api/catalog` → 22 models, 7 providers.
   - `GET https://<domain>/robots.txt` and `/sitemap.xml` (if present) point at the live origin.
4. If you change `NEXT_PUBLIC_SITE_URL` or `NEXT_PUBLIC_CONSULTATION_URL`, redeploy so build-time metadata and the client bundle pick it up.

Note on data storage: with `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` set, the server uses `SupabaseStore`; without them it falls back to a local JSON file (`LocalStore`), which is unsuitable for serverless production (ephemeral filesystem, no shared state). Configure Supabase before sharing the link publicly.

## 6. Post-deploy verification (record actual results)

1. `PLAYWRIGHT_BASE_URL=https://<domain> npx playwright test` (E2E against the deployed site; the suite expects the demo parser or a live provider to return readable lines — if live AI is on, check the AI path test manually as the deterministic parser tests assume mock/known output).
2. Synthetic intake smoke: `npm run smoke:intake -- https://<domain>` (5 synthetic descriptions; prints provider, `usedMockParser`, validation outcome, latency and normalized usage without keys). It must show `liveProviderVerified: true` and `usedMockParser: false`. For local development with a live key, run `npm run smoke:intake -- http://127.0.0.1:3000` against `npm run dev` and record the real results in `PROMPTS.md`. Do not run the Freepi adapter with real customer data.
3. Manual smoke: run one audit through the plain-English path (live LLM) and one through the manual form; open the results page; reload it (draft persistence is on `/audit`; results link is private capability URL); save a lead and confirm email; create the public share link; open it in a private window; fetch `/share/<id>/opengraph-image` and inspect it.
4. Lighthouse (mobile, deployed home `/` plus `/audit`, `/example`, `/methodology`): target Performance ≥ 85, Accessibility ≥ 90, Best Practices ≥ 90. Record scores in `README.md` and `TESTS.md`.
5. Security spot-checks against the deployed URL:
   - `POST /api/audits` with `Content-Type: text/plain` → 415.
   - `POST /api/audits` with `Origin: https://evil.example` and JSON → 403.
   - `GET /api/audits/<random-32-char-id>` → 404.
   - Response headers include `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Content-Security-Policy` (frame-ancestors 'none' …), no `X-Powered-By`.
6. `npm run smoke:supabase` against the production project (or a staging project with the same migration).
7. Update `README.md` Deployed URL, deployed screenshots, `BUILD_LOG.md`, `.planning/SUBMISSION_CHECKLIST.md`. Only then can the status move from PRODUCTION VERIFICATION PENDING to SUBMISSION READY.

## 7. What is still not production-verified in the repo

- Supabase migration applied to a real project; smoke script `success` path.
- Real LLM key (Google Gemini recommended; rotated key in `.env.local`): live intake calls, `smoke:intake` with `liveProviderVerified: true`, prompt experiment results in `PROMPTS.md`, provider console limit.
- Freepi live development check with synthetic workloads only (optional; never production).
- Resend delivery.
- Vercel deployment, deployed screenshots, deployed Lighthouse scores.
- Three real customer conversations (`CUSTOMER_CONVERSATIONS.md`), demo video, reflection/self-rating answers (page 5 of the brief), Google Form submission (user only).
- Public GitHub repo and CI run (repo created 2026-12-16; latest provider-pass CI run must be green after push).
