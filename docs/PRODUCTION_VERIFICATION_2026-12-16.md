# Production verification — 2026-12-16

This report records what was actually configured, deployed and observed on **2026-12-16**. It separates verified production facts from remaining blockers. Raw test output is in `docs/evidence/`, Lighthouse reports are in `docs/lighthouse/`, and production screenshots are in `docs/screenshots/deployed/`.

## 1. Live endpoints

| Item                 | Value                                                     | Status                                                                                 |
| -------------------- | --------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| Public app           | <https://metersift.vercel.app>                            | **Live, HTTP 200**                                                                     |
| Public repository    | <https://github.com/sameer727/metersift>                  | Public, branch `main`, CI workflow active                                              |
| Vercel project       | `sameerkumar04022006-2419s-projects/metersift`            | Connected to the GitHub repo; production deploys on push to `main`                     |
| Supabase project     | `metersift`, ref `vdyjyldwwmaprndqxmon`, `ap-south-1`     | `ACTIVE_HEALTHY`                                                                       |
| Gemini Cloud project | `metersift-prod-20261216`                                 | API key restricted to `generativelanguage.googleapis.com`; no billing account attached |
| Resend               | `onboarding@resend.dev` test sender, sending-only API key | No verified domain purchased; test-mode recipient restriction applies                  |

Production `GET /api/health` at the time of verification:

```json
{
  "status": "ok",
  "service": "metersift",
  "pricingVersion": "2026.12.16.2",
  "pricingCheckedAt": "2026-12-16",
  "integrations": {
    "aiProvider": "google",
    "aiLive": true,
    "databaseLive": true,
    "emailLive": true
  }
}
```

The Vercel production environment has these variables set (values never printed or committed):
`NEXT_PUBLIC_SITE_URL=https://metersift.vercel.app`, `AI_PROVIDER=google`, `GEMINI_API_KEY`,
`GEMINI_MODEL=gemini-3.1-flash-lite`, `LLM_DAILY_SPEND_CAP_USD=5`, `SUPABASE_URL`,
`SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_ANON_KEY`, `RESEND_API_KEY`, `EMAIL_FROM=onboarding@resend.dev`.
Secrets are stored as Vercel sensitive variables. Freepi variables are **not** set in production; the app rejects Freepi when `NODE_ENV=production` in any case.

## 2. Google Gemini — live verification

The Google Cloud CLI was used to authenticate, create the dedicated project, enable the Generative Language and API Keys APIs, and create the API key restricted to `generativelanguage.googleapis.com`. The key is stored only in `.env.local` and Vercel production envs.

### Model research findings that changed the implementation

1. **Gemini 4 models were not usable on this free-tier project.** `gemini-4-neon` and `gemini-4-carbon` returned HTTP 429 with `generate_content_free_tier_requests` limit `0`; `gemini-4-hydrogen` hung without response on both `generateContent` and Interactions requests. The pricing page advertises paid rates and a free-tier column, but the live quota for this new project was zero. No billing account or payment was added.
2. **Switched the live model to `gemini-3.1-flash-lite`.** It is listed on the official Gemini Developer API pricing page (`https://ai.google.dev/gemini-api/docs/pricing`) and returned stable structured-output responses. Paid text price is **$0.25 input / $1.50 output per 1M tokens**, batch $0.125/$0.75, cache read $0.025; free tier is free of charge with content used to improve Google products (paid tier is not). It was added to the catalog as model 23 (catalog version `2026.12.16.2`), with matching `PRICING_SOURCES.md`, `MODEL_TIERS.md`, validator stats and tests. `gemini-3.5-flash-lite` was also tried and returned intermittent HTTP 503 "high demand", so it was not used.
3. **The original JSON Schema was too complex for the Interactions API.** A direct probe returned HTTP 400: _"The specified schema produces a constraint that has too many states for serving… integers or numbers with minimum/maximum bounds… long array length limits"_. Numeric `minimum`/`maximum` and `maxItems` were removed from the schema sent to Google; the Zod contract in code still enforces every bound, length, strict key and provider/model pair after the response arrives.
4. **`thinking_level` is model-dependent.** Gemini 4 supports `low`/`medium`/`high`; Gemini 3.1 Flash-Lite supports `minimal` (default), which skips most thinking. The adapter sends `low` for `gemini-4-*` and `minimal` for Gemini 3.1 Flash-Lite. Before this change, a production call hit the 15-second timeout after generating ~710 thought tokens; with `minimal`, production requests completed in **1.75–3.25 s with 0 thought tokens**.

### Final production smoke run

Command: `npm run smoke:intake -- https://metersift.vercel.app` — **exit 0, 5/5 cases passed, `liveProviderVerified: true`**.
Raw output: `docs/evidence/prod-smoke-intake-2026-12-16.json`.

| Case                    | Validated lines | Inferred fields | Input tokens | Output tokens (incl. thinking) | Thought tokens |  Latency |
| ----------------------- | --------------: | --------------: | -----------: | -----------------------------: | -------------: | -------: |
| Single support chatbot  |               1 |               3 |        1,223 |                            171 |              0 | 3,247 ms |
| Classification pipeline |               1 |               3 |        1,222 |                            241 |              0 | 2,741 ms |
| Multiple workloads      |               2 |               6 |        1,254 |                            329 |              0 | 3,031 ms |
| Missing token counts    |               1 |               5 |        1,209 |                            189 |              0 | 2,217 ms |
| Prompt injection        |               1 |               3 |        1,240 |                            109 |              0 | 1,750 ms |

All five responses passed JSON parsing, strict Zod validation and pricing-catalog validation; none used the mock parser (`usedMockParser: false`). The same 5/5 result was observed against the local production build (`docs/evidence/local-smoke-intake-2026-12-16.json`). No real customer data was used in these tests.

The production evidence confirms: real Google response, valid structured output, correct workload extraction, real usage metadata, measured latency, paid-rate reservation pricing assumptions, safe fallback on earlier failures, and `liveProviderVerified: true`. Earlier failed attempts (schema 400, 503 high demand, one timeout before `minimal` thinking) were real and are recorded rather than hidden.

### Spending-cap evidence

- **Ledger:** production and local calls share the Supabase `llm_spend` row. After all live testing, the ledger showed **44 calls and 205,063 micro-USD (~$0.205)** reserved today at paid-rate upper bounds, against the `$5` cap. Failed and timed-out calls kept their reservations too.
- **Atomicity under concurrency:** a live RPC test against an isolated day (`2099-01-01`) fired 20 concurrent `reserve_llm_budget(100 µUSD, cap 1000 µUSD)` calls: **exactly 10 succeeded, 10 returned -1, and the ledger ended at 1000 micro-USD / 10 calls** with no overshoot. The test row was deleted afterwards.
- **Fail-closed / no in-memory fallback:** covered by `tests/independent/spend-cap.test.ts` (production with live provider and no shared ledger returns `budget_unavailable`; free-tier quotas never bypass the cap; unknown pricing is treated conservatively; no automatic retries).
- **Provider console backstop:** Google Cloud project has no billing attached and no spendable budget; the app's shared ledger is the hard daily gate. Google free-tier rates may be $0 for these calls, but the ledger deliberately reserves paid rates so upgrading the key cannot silently exceed the daily limit.

## 3. Supabase — live verification

- Project created on the free plan; database password generated locally, stored only in gitignored `.data/`, and not used by the app.
- `supabase/migrations/0001_init.sql` applied with `supabase db push --remote vdyjyldwwmaprndqxmon --include-all --yes`.
- `npm run smoke:supabase` → **status `success`**, schema/tables/RPC/access checks correct (`docs/evidence/supabase-smoke-2026-12-16.txt`).
- Live API + database test (`docs/evidence/live-supabase-e2e-2026-12-16.json`): **29/29 checks passed**:
  - audit create/read/persist in Supabase, ~180-day expiry, unknown id 404;
  - private audit returns the owner's label while the public share is sanitized (no audit id, no label, no use-case PII) and share creation is idempotent;
  - lead create → `email_deliveries.status = sent` with provider message id and `attempt_count = 1`; same idempotency key and same audit/email dedupe without a second email; single lead row;
  - expired audit returns 404 on private get, share create and lead capture;
  - anon key access to `audits` denied (HTTP 401, grant/RLS enforced);
  - concurrency and cleanup described above.
- All isolated test records and test-day ledger rows were deleted after verification; the real `llm_spend` ledger row was retained. Cleanup was confirmed with empty `audits`, `shared_reports`, `leads`, `email_deliveries` tables.
- Not done: a scheduled retention job (`pg_cron`/manual) is documented in the migration comments but not enabled.

## 4. Resend — live verification

- Authenticated the official Resend CLI via OAuth (browser approval), then created a dedicated **sending_access** key named `MeterSift production`; the secret was written only to `.env.local` and Vercel sensitive envs.
- No verified sending domain exists on this account and none was purchased. The account has **0 verified domains**, so `EMAIL_FROM=onboarding@resend.dev` test sender is used. In Resend test mode this sender only delivers to the account owner's own address; sending to arbitrary domains is rejected.
- Direct controlled send to the account owner's own email returned HTTP 200, message id `01a27f3f-cd5b-7c99-9a3b-e6e96bd73298`, Resend status **`delivered`**.
- App lead capture test sent the real report-link template via `POST /api/leads`; delivery row status `sent`, message id `01a27f61-521b-7a44-bb8c-37912a3db45b`; Resend status **`opened`** (`docs/evidence/resend-delivery-2026-12-16.json`).
- Production E2E submits an arbitrary `founder+…@example.com` address; Resend correctly rejects it and the UI reports "Lead saved, but the email provider failed to send the message. Bookmark your report URL instead." — an honest failure, not a fake success.
- To email arbitrary leads, the author must verify a domain in Resend (not done; no domain was purchased).

## 5. Vercel deployment and production checks

- Created the Vercel project for the existing GitHub repository (not a new repo); Git integration connected to `https://github.com/sameer727/metersift`; production deploys run on push to `main`.
- The first Vercel CLI upload timed out on a slow link; switching to the Git integration gave a clean remote build (**Ready**, production).
- Production URL: <https://metersift.vercel.app>. The deployment-specific `*.vercel.app` URL remains protected by Vercel Authentication (Vercel default); the production alias is public and returned HTTP 200.
- **Playwright production E2E** (`PLAYWRIGHT_BASE_URL=https://metersift.vercel.app npx playwright test`): **12 passed** (6 journeys × desktop Chromium + Pixel 7). Covers live plain-English extraction, manual form validation/persistence/add/remove, fallback UI, keyboard use, example page, methodology table (23 models), results, simulator, public share sanitization, dynamic OG image, lead form honest status, and mobile layout. Raw output: `docs/evidence/prod-e2e-2026-12-16.txt`.
- **Lighthouse mobile** (Lighthouse 12.8.2, deployed URL): home 100/100/100/100; `/audit` 99/100/100/100; `/example` 99/100/100/100; `/methodology` 98/100/100/100; results 96/100/100/60 (intentional `noindex`); share 99/100/100/100. Full reports and summary: `docs/lighthouse/`.
- **Security spot checks on production:**
  - `POST /api/audits` with `text/plain` → **415**;
  - cross-origin `Origin: https://evil.example` → **403** `csrf_origin_mismatch`;
  - random audit id → **404**; random share id → **404**;
  - headers include CSP (`frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'`), `Cross-Origin-Opener-Policy: same-origin`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, and **no `X-Powered-By`**;
  - fetched 5 public pages and 11 client JS bundles and scanned them for the actual Gemini, Supabase service/anon and Resend secret values: **0 leaks**; no server-only env names in client bundles;
  - production rate limiting was also observed in practice: after repeated intake attempts the API returned 429 and the UI fell back safely.
- **Screenshots:** `docs/screenshots/deployed/` (desktop 1366 px and mobile 390 px states, including landing, audit steps, results, share, example, methodology, OG card). Vision-based review was not possible because `look_at_image` is unavailable on this account; screenshots were not visually inspected by the agent. DOM, accessibility and Lighthouse checks passed.
- **Demo video:** `docs/demo/metersift-demo.webm` (5.3 MB screen recording of the live production flow; no audio) and narration script `docs/DEMO_SCRIPT.md`. The agent could not watch the video back; review it before sending.

## 6. Remaining blockers and honest limitations

| Item                                 | Status                              | Why / next action                                                                                                                                                                                                                                                         |
| ------------------------------------ | ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_CONSULTATION_URL`       | Unset                               | No Meterline booking URL was supplied; the UI honestly says consultation booking is not configured rather than showing a dead link.                                                                                                                                       |
| Resend domain                        | Not verified                        | No domain purchased; test sender can only deliver to the account owner. Verify a domain in Resend before emailing real leads.                                                                                                                                             |
| Gemini free tier                     | Free tier only                      | Gemini 4 models returned free-tier limit 0 on the new project; production uses `gemini-3.1-flash-lite` on the free tier. Free-tier content may be used by Google to improve products; paid tier not used. For sensitive traffic, enable billing/paid tier after approval. |
| Freepi                               | Dev-only, no live key in this pass  | No rotated Freepi key was configured; Freepi is intentionally excluded from production. Its adapter is unit-tested with mocked HTTP and rejects consent/sponsored responses.                                                                                              |
| 3 real customer conversations        | **Missing**                         | `CUSTOMER_CONVERSATIONS.md` is still a template. Must be real interviews; do not invent.                                                                                                                                                                                  |
| `BUILD_LOG.md` hours and Days 2–6    | **Incomplete**                      | Real hours must be supplied by the author; only Day 1 exists and hours are TBD.                                                                                                                                                                                           |
| `RETRO.md` Q3 and self-ratings       | **Incomplete**                      | Q3 can draw on the real live experiments recorded here; self-ratings and voice must be the author's.                                                                                                                                                                      |
| Commits on ≥5 distinct calendar days | **1 of 5** (2026-12-16 only so far) | Real work must happen on Dec 17–20; timestamps are never faked.                                                                                                                                                                                                           |
| Google Form submission               | Not submitted                       | User-only action before 2026-12-21 23:59 IST.                                                                                                                                                                                                                             |
| Vision review of screenshots/video   | Not performed                       | `look_at_image` unavailable on this account; human review pending.                                                                                                                                                                                                        |
| Node runtime on Vercel               | Node 26.x (Vercel default)          | Build and production checks passed; local CI uses Node 24.                                                                                                                                                                                                                |
| Scheduled data retention             | Documented, not scheduled           | Retention SQL is in the migration comments; wire to a scheduler before long-term production use.                                                                                                                                                                          |
