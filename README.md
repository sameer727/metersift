# MeterSift — free LLM cost audit by Meterline

> **Brand naming (decided 2026-12-16):** **MeterSift** is the product name (package `metersift`, live metadata, OG images, emails). **Meterline** is the fictional client company from the official brief whose committed capacity is the lead-gen offer. **LLM Cost Optimizer** is the project name in the brief. The local working directory is still called `spendlens` and some planning docs mention a rejected earlier codename (`TokenTally`) or the kickoff prompt's out-of-scope `SpendLens` seat-audit idea; those are historical only and the official PDF wins. The public GitHub repo is `metersift` (<https://github.com/sameer727/metersift>).

MeterSift is a free web app that tells engineering teams what their LLM API workloads cost today, which cheaper models still meet their quality bar, and how much they could save with model downgrades, prompt caching, batch pricing, routing and committed capacity. A visitor describes their workloads in plain English (or fills the form manually), reviews the extracted lines, and gets a sourced report with a private link and an optional sanitized public share page. It is built for Heads of Engineering, CTOs and founding engineers at Series A–B SaaS companies (roughly 20–150 engineers) paying $2,000–$50,000 a month in LLM API invoices — and for Meterline's own sales motion. The results page includes an interactive assumption simulator, and `/methodology` publishes the full sourced price table.

## Links

- **GitHub repository:** <https://github.com/sameer727/metersift> (public, `main`).
- **CI:** [![CI](https://github.com/sameer727/metersift/actions/workflows/ci.yml/badge.svg)](https://github.com/sameer727/metersift/actions/workflows/ci.yml) — lint, format check, type check, 218 unit/integration tests, pricing validation, production build on every push.
- **Live app:** <https://metersift.vercel.app> — production deploy verified 2026-12-16: `/api/health` reports `aiLive: true`, `databaseLive: true`, `emailLive: true`.
- **Production verification:** `docs/PRODUCTION_VERIFICATION_2026-12-16.md` (live Gemini 5/5, Supabase 29/29, Resend delivered/opened, production E2E 12/12, Lighthouse reports, security checks, remaining blockers).
- **Demo video:** [docs/demo/metersift-demo-narrated.mp4](docs/demo/metersift-demo-narrated.mp4) (1 min 52 s, 1280×830, H.264+AAC) — screen recording of the live production flow with burned-in captions in a dedicated band below the page and **AI-generated narration** (Windows SAPI "Microsoft David Desktop" system voice, synthesized locally; disclosed here and in the video captions section of `docs/DEMO_SCRIPT.md`; it is not a human voice recording).

## Screenshots

Taken from the deployed production site <https://metersift.vercel.app> on 2026-12-16 (desktop 1366 px and mobile 390 px states). Local-build captures remain in `docs/screenshots/local/`; full index with routes, viewports and states: `docs/screenshots/INDEX.md`. Vision-model review was unavailable (`look_at_image` refused on this account); DOM, accessibility and Lighthouse checks passed, but a human should still look at the images.

| Landing (deployed)                                                | Audit extraction (deployed)                                                |
| ----------------------------------------------------------------- | -------------------------------------------------------------------------- |
| ![Landing page](docs/screenshots/deployed/01-landing-desktop.png) | ![Audit review step](docs/screenshots/deployed/03-audit-step2-desktop.png) |

| Results report (deployed)                                           | Public share page (deployed)                                         |
| ------------------------------------------------------------------- | -------------------------------------------------------------------- |
| ![Results report](docs/screenshots/deployed/05-results-desktop.png) | ![Public share page](docs/screenshots/deployed/06-share-desktop.png) |

Dynamic Open Graph card generated per shared report:

![Dynamic OG image](docs/screenshots/deployed/07-og-image.png)

## Quick start

Requirements: Node.js 20+ (developed on Node 24), npm. No credentials are needed to run locally.

```bash
npm install
cp .env.example .env.local   # optional: everything works with the defaults
npm run dev                  # http://localhost:3000
```

Without any keys the app uses the local JSON store, writes no email, and labels the plain-English parser as a deterministic local demo parser (not an LLM). The manual form and all cost math are identical either way.

```bash
npm test                 # 218 unit + integration + independent tests
npm run test:e2e         # 12 Playwright runs (6 journeys x desktop + Pixel 7); run npm run build first
npm run validate:pricing # machine-check prices, sources, tiers and docs sync
npm run smoke:supabase   # read-only Supabase schema/RLS smoke test (needs credentials)
npm run smoke:intake     # synthetic /api/intake cases against a running server (never real data)
npm run verify           # format check, lint, typecheck, tests, pricing validation, production build
npm run test:coverage

# production checks actually run on 2026-12-16:
PLAYWRIGHT_BASE_URL=https://metersift.vercel.app npx playwright test
npm run smoke:intake -- https://metersift.vercel.app
```

### Environment variables

All variables are optional for local runs and validated in `lib/config/env.ts`. See `.env.example` for the annotated list.

| Variable                                                                  | Purpose                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `AI_PROVIDER`                                                             | `mock` (default, labelled demo parser), `google` (recommended production), `freepi` (development only; rejected when `NODE_ENV=production`), `anthropic` or `openai`. A live provider needs its matching key and a verified catalog model.                                                                                                                                                                                                                          |
| `GEMINI_API_KEY`, `GEMINI_MODEL`                                          | Google Gemini via the official Interactions REST API. Live verified model: `gemini-3.1-flash-lite` (paid text $0.25/$1.50 per 1M, free tier available; $0.125/$0.75 batch; $0.025 cache read). Gemini 4 models stay in the catalog for audits but returned free-tier quota 0 on the new project. Server-side only.                                                                                                                                                  |
| `FREEPI_API_KEY`, `FREEPI_BASE_URL`, `FREEPI_MODEL`                       | Development-only Freepi (OpenAI-compatible; default model `deepseek-v4.1-flash`). Never for real customer data; first-turn consent/sponsored messages are not auto-accepted and fall back to the manual form. Rejected in production.                                                                                                                                                                                                                               |
| `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL` / `OPENAI_API_KEY`, `OPENAI_MODEL` | Existing server-side intake parser credentials and models. Never exposed to the browser.                                                                                                                                                                                                                                                                                                                                                                            |
| `LLM_DAILY_SPEND_CAP_USD`                                                 | Hard daily LLM budget (default 5, max 100). Each call reserves its strict worst-case cost (prompt bytes + Google response-schema bytes + 1,024 output tokens at the configured catalog model price; Gemini thinking tokens fit inside the 1,024 cap and output price) in a shared DB ledger; production fails closed without Supabase. Free-tier quotas are separate and never assumed unlimited. Live ledger after testing: 44 calls / $0.205 reserved against $5. |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`                               | Enables the Supabase Postgres store; apply `supabase/migrations/0001_init.sql` first. Without these the local JSON adapter is used.                                                                                                                                                                                                                                                                                                                                 |
| `RESEND_API_KEY`, `EMAIL_FROM`                                            | Enables the transactional report email. Without these, leads are stored and the API honestly reports `skipped_not_configured`.                                                                                                                                                                                                                                                                                                                                      |
| `NEXT_PUBLIC_SITE_URL`                                                    | Public base URL used in share links and emails.                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `NEXT_PUBLIC_CONSULTATION_URL`                                            | Booking link shown in the high-savings Meterline block.                                                                                                                                                                                                                                                                                                                                                                                                             |
| `LOCAL_STORE_PATH`                                                        | Path for the local JSON adapter (default `.data/metersift-store.json`).                                                                                                                                                                                                                                                                                                                                                                                             |

### Deploy

1. Push this repository to GitHub and import it into Vercel (framework preset: Next.js; build command `npm run build`).
2. Create a Supabase project, run `supabase/migrations/0001_init.sql` in the SQL editor, and set `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` in Vercel (server-side only).
3. Set `AI_PROVIDER=google`, `GEMINI_API_KEY`, `GEMINI_MODEL=gemini-3.1-flash-lite`, `LLM_DAILY_SPEND_CAP_USD=5`, `RESEND_API_KEY`, `EMAIL_FROM`, `SUPABASE_ANON_KEY` (smoke script), `NEXT_PUBLIC_SITE_URL` and optionally `NEXT_PUBLIC_CONSULTATION_URL`. Do not set `AI_PROVIDER=freepi` in production (the app refuses it).
4. In the Google AI Studio / Cloud project, restrict the Gemini key and add billing/budget limits only after approval. Console limits are not a hard daily gate; the app's shared Supabase ledger is the daily cap. The current deployment is on the free tier (free-tier content may be used to improve Google products).
5. Deploy, then run `npm run smoke:intake -- https://<domain>`, `PLAYWRIGHT_BASE_URL=https://<domain> npx playwright test`, Lighthouse mobile on the public pages, and security spot checks. All of these were run on 2026-12-16 against <https://metersift.vercel.app>; results are in `docs/PRODUCTION_VERIFICATION_2026-12-16.md` and `docs/lighthouse/`.
6. Remaining blockers before submission: verify a sending domain in Resend to email arbitrary leads (test sender only reaches the account owner); supply `NEXT_PUBLIC_CONSULTATION_URL`; run 3 real customer conversations; fill real hours/retro; commit on 2 more calendar days (3 of 5 done: Dec 16, 17, 18); submit the Google Form (user only). See `docs/SUBMISSION_READINESS.md`.

## Decisions and trade-offs

1. **The official PDF brief replaced the kickoff prompt's product.** The kickoff prompt described a SaaS seat-audit tool called SpendLens; the official assignment PDF describes Meterline's LLM API cost optimizer. The PDF won, and every spend-audit feature was dropped. Cost: some kickoff ideas (seat optimisation) are out of scope.
2. **Deterministic engine with integer micro-USD math, not percentages stacked in a spreadsheet.** Levers are applied in a fixed order on the remaining cost (right-size → caching → batch → routing → committed capacity) and tests assert the sum of marginal savings equals the total. The LLM is used only to parse intake text; it never computes a price. Trade-off: the engine models documented assumptions (40% routing share, flat 20% committed discount) rather than customer-specific terms — labelled as such everywhere.
3. **Next.js App Router as one deployable, with local adapters for everything external.** One codebase runs server-rendered pages, API routes, OG image generation and the engine; switching to Supabase, Resend and Google/Anthropic/OpenAI is configuration, not a rewrite. Trade-off: no microservices, Redis or queue — deferred until traffic needs them (documented in `ARCHITECTURE.md`). Provider choice: Google Gemini (Interactions API, structured output) is the live production provider on `gemini-3.1-flash-lite`; Freepi is development-only because it requires consent and may store/use prompts for ads/training; see `docs/source/provider-research-2026-12-16.md`.
4. **Honest product over persuasive product.** Savings under $50/month are reported as already lean with a price-drop option instead of a sales call; unknown models are skipped with a visible note; unpublishable cache/batch prices reduce savings to zero; email status is shown verbatim (`skipped_not_configured`, `failed`). Trade-off: fewer Meterline leads from small teams, and the free tier may feel blunt to someone expecting "you could save 90%".
5. **Hand-built HTML/CSS charts and local UI primitives instead of a chart library and a component template.** Recharts was installed, then removed after Lighthouse mobile showed the results page at 84–85 (TBT ~500 ms); server-rendered bars took it to 95–96. Trade-off: no hover tooltips or animated charts; the numbers are plain text and screen-reader labels.

## Submission documents

- `ARCHITECTURE.md` — system diagram, data flow, LLM bounds, scaling to 10,000 reports/day
- `PRICING_SOURCES.md` — every price with official URL, checked date and conditions
- `MODEL_TIERS.md` — quality tier per model per task type, with rationale
- `PROMPTS.md` — intake prompt versions, schema, rationale, experiments
- `TESTS.md` — every test mapped to brief minimums and observed results (22 files / 218 tests; 18 local E2E runs across desktop and mobile)
- `docs/PRODUCTION_VERIFICATION_2026-12-16.md` — live Gemini, Supabase, Resend and Vercel results, security checks, Lighthouse, and remaining blockers
- `docs/evidence/` — raw production smoke, E2E, Supabase, Resend and local live outputs
- `docs/lighthouse/` — deployed mobile Lighthouse JSON reports and summary
- `docs/DEMO_SCRIPT.md` — demo narration script; `docs/demo/metersift-demo-narrated.mp4` — narrated live screen recording
- `docs/source/provider-research-2026-12-16.md` — official Gemini and Freepi documentation notes, model choice, pricing/thinking/privacy/consent limitations
- `LANDING_COPY.md`, `GTM.md`, `UNIT_ECONOMICS.md`, `METRICS.md`, `CUSTOMER_CONVERSATIONS.md` (real conversations, user-supplied), `RETRO.md`, `BUILD_LOG.md`
- `docs/` — discovery report, requirement matrix, assignment compliance audit, audit report, production setup, production verification report, entrepreneurial audit, outreach messages, release readiness report, screenshot index, deployed/local screenshots, pricing source extracts, interview kit
