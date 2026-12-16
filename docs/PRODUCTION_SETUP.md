# Production Setup

Exact steps to take MeterSift from this repository to a live, verified deployment.
Nothing in this file has been executed against real cloud accounts yet: the repo
was built and verified locally with mock/local adapters. Each step below ends with
the evidence to record once it is done (in `README.md`, `TESTS.md`, `BUILD_LOG.md`).

Verified locally: Node **24.18.0** (Windows), `npm ci`, `npm run verify`,
`npm run test:e2e` (chromium + mobile-chromium), Lighthouse 12 mobile on local
build. Do not reuse placeholder values from `.env.example`.

## 0. Environment variables (exact names)

| Variable                       | Required in production?           | Used by                      | Notes                                                                                                 |
| ------------------------------ | --------------------------------- | ---------------------------- | ----------------------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_SITE_URL`         | Yes                               | metadata, share URLs, emails | Final `https://…` origin, no trailing slash. Set **before** deploying so OG/canonical URLs are right. |
| `NEXT_PUBLIC_CONSULTATION_URL` | No                                | high-savings CTA             | Must be `https://…`; non-http(s) values are dropped and render no link.                               |
| `AI_PROVIDER`                  | Yes                               | `/api/intake`                | `anthropic` or `openai` for live parse; `mock` = local demo parser (free, labelled in UI).            |
| `ANTHROPIC_API_KEY`            | If anthropic                      | LLM client                   | Server-only.                                                                                          |
| `ANTHROPIC_MODEL`              | If anthropic                      | LLM client + spend bound     | Must be a catalog id, e.g. `claude-haiku-5-5`. Unknown id → AI is treated as not live.                |
| `OPENAI_API_KEY`               | If openai                         | LLM client                   | Server-only.                                                                                          |
| `OPENAI_BASE_URL`              | No                                | LLM client                   | Default `https://api.openai.com/v1`.                                                                  |
| `OPENAI_MODEL`                 | If openai                         | LLM client + spend bound     | Must be a catalog id, e.g. `gpt-6-luna`.                                                              |
| `LLM_DAILY_SPEND_CAP_USD`      | No (default 5)                    | budget ledger                | Keep at `5`. Positive, ≤ 100.                                                                         |
| `SUPABASE_URL`                 | Yes for live AI / production data | DB adapter                   | Project URL.                                                                                          |
| `SUPABASE_SERVICE_ROLE_KEY`    | Yes for live AI / production data | DB adapter                   | Server-only secret. Never prefix `NEXT_PUBLIC_`.                                                      |
| `RESEND_API_KEY`               | Optional                          | transactional email          | Without it, leads are stored and the UI says email was not sent.                                      |
| `EMAIL_FROM`                   | With Resend                       | transactional email          | Verified sender, e.g. `MeterSift <reports@metersift.example>`.                                        |
| `SUPABASE_ANON_KEY`            | Smoke script only                 | `scripts/smoke-supabase.mjs` | Optional RLS probe; never read by the app and never bundled.                                          |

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

1. Pick **one** provider in `AI_PROVIDER` (`anthropic` or `openai`).
2. Create an API key scoped to a project/workspace for this app only.
3. Set the key and a **catalog model**:
   - Anthropic: `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL=claude-haiku-5-5` (cheap) or `claude-sonnet-5-5`.
   - OpenAI: `OPENAI_API_KEY`, `OPENAI_MODEL=gpt-6-luna` or `gpt-6.2-sol`.
     The model id must exist in `lib/pricing/catalog.ts`; otherwise `/api/health` reports `aiLive: false` and the app uses the labelled demo parser.
4. **Provider-console spend control (backstop):** the in-app cap is the hard $5/day gate, but configure the lowest spend/usage limit the provider console offers on this project/workspace (OpenAI projects support budget limits; Anthropic workspaces have spend limits; exact plan availability and UI labels vary — check the console). Console limits are typically monthly, not daily, so they complement rather than replace the app cap. Record what you set and its reset period.
5. How the in-app cap works (verified by `tests/independent/spend-cap.test.ts`):
   - Before every paid call, `/api/intake` computes a strict upper bound for that exact call: `(prompt UTF-8 bytes + 64 framing tokens) × input price + 1,024 max output tokens × output price`, at the configured model's catalog price, rounded up to whole micro-USD.
   - That bound is reserved atomically in `llm_spend` via `reserve_llm_budget` (row lock). If `spent + reserve > cap`, the call is refused and the UI falls back to the manual form. Failed provider calls keep their reservation charged.
   - Reservations reset at the UTC date boundary. Input is bounded twice: 2,000 characters and 4,000 UTF-8 bytes; the request body is capped at 16 KB.
   - **Fail-closed:** in production (`NODE_ENV=production`) a live provider is refused when Supabase is not configured, because per-instance in-memory counters cannot enforce a global cap across serverless instances. With `AI_PROVIDER=mock` there is no paid call and no database is needed.
   - Known limits: an approved call that crashes the instance after reservation but before recording actual usage leaves the reservation charged (safe direction — under-spends). The bound assumes catalog prices and byte-level tokenization; a provider price change not yet reflected in the catalog could make actual cost slightly higher until the catalog is updated.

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
2. Manual smoke: run one audit through the plain-English path (live LLM) and one through the manual form; open the results page; reload it (draft persistence is on `/audit`; results link is private capability URL); save a lead and confirm email; create the public share link; open it in a private window; fetch `/share/<id>/opengraph-image` and inspect it.
3. Lighthouse (mobile, deployed home `/` plus `/audit`, `/example`, `/methodology`): target Performance ≥ 85, Accessibility ≥ 90, Best Practices ≥ 90. Record scores in `README.md` and `TESTS.md`.
4. Security spot-checks against the deployed URL:
   - `POST /api/audits` with `Content-Type: text/plain` → 415.
   - `POST /api/audits` with `Origin: https://evil.example` and JSON → 403.
   - `GET /api/audits/<random-32-char-id>` → 404.
   - Response headers include `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Content-Security-Policy` (frame-ancestors 'none' …), no `X-Powered-By`.
5. `npm run smoke:supabase` against the production project (or a staging project with the same migration).
6. Update `README.md` Deployed URL, deployed screenshots, `BUILD_LOG.md`, `.planning/SUBMISSION_CHECKLIST.md`. Only then can the status move from PRODUCTION VERIFICATION PENDING to SUBMISSION READY.

## 7. What is still not production-verified in the repo

- Supabase migration applied to a real project; smoke script `success` path.
- Real LLM key: live intake call, prompt experiment results in `PROMPTS.md`, provider console limit.
- Resend delivery.
- Vercel deployment, deployed screenshots, deployed Lighthouse scores.
- Public GitHub repo and CI run.
- Three real customer conversations (`CUSTOMER_CONVERSATIONS.md`), demo video, reflection/self-rating answers (page 5 of the brief), Google Form submission (user only).
