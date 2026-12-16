# MeterSift — free LLM cost audit by Meterline

> **Brand naming (decided 2026-12-16):** **MeterSift** is the product name (package `metersift`, live metadata, OG images, emails). **Meterline** is the fictional client company from the official brief whose committed capacity is the lead-gen offer. **LLM Cost Optimizer** is the project name in the brief. The local working directory is still called `spendlens` and some planning docs mention a rejected earlier codename (`TokenTally`) or the kickoff prompt's out-of-scope `SpendLens` seat-audit idea; those are historical only and the official PDF wins. The public GitHub repo is `metersift` (<https://github.com/sameer727/metersift>).

MeterSift is a free web app that tells engineering teams what their LLM API workloads cost today, which cheaper models still meet their quality bar, and how much they could save with model downgrades, prompt caching, batch pricing, routing and committed capacity. A visitor describes their workloads in plain English (or fills the form manually), reviews the extracted lines, and gets a sourced report with a private link and an optional sanitized public share page. It is built for Heads of Engineering, CTOs and founding engineers at Series A–B SaaS companies (roughly 20–150 engineers) paying $2,000–$50,000 a month in LLM API invoices — and for Meterline's own sales motion. The results page includes an interactive assumption simulator, and `/methodology` publishes the full sourced price table.

## Links

- **GitHub repository:** <https://github.com/sameer727/metersift> (public; 18 commits pushed 2026-12-16)
- **CI:** GitHub Actions `CI` run [#49807318182](https://github.com/sameer727/metersift/actions/runs/49807318182) — **success** on `3f31361` (2026-12-16, Google Gemini/Freepi provider pass): lint, format check, type check, 191 unit/integration tests, pricing validation, production build.
- **Live app:** _pending — requires Vercel credentials; exact steps in `docs/PRODUCTION_SETUP.md` and blockers in `docs/RELEASE_READINESS_REPORT.md`._ Local production build verified on 2026-12-16.
- **Demo video:** _pending (3-minute walkthrough script is prepared; recording is user-owned)._

## Screenshots

Taken from the local production build (`npm run build && npm run start`), 1366 px desktop, 2026-12-16. Deployed screenshots will replace these after deployment. Full index with routes, viewports and states: `docs/screenshots/INDEX.md` (no vision-model or human visual inspection yet).

| Landing                                          | Audit review step                                                 |
| ------------------------------------------------ | ----------------------------------------------------------------- |
| ![Landing page](docs/screenshots/01-landing.png) | ![Audit wizard review step](docs/screenshots/02-audit-review.png) |

| Results report                                            | Public share page                                          |
| --------------------------------------------------------- | ---------------------------------------------------------- |
| ![Results report](docs/screenshots/03-results-report.png) | ![Public share page](docs/screenshots/04-public-share.png) |

Dynamic Open Graph card generated per shared report:

![Dynamic OG image](docs/screenshots/05-og-image.png)

## Quick start

Requirements: Node.js 20+ (developed on Node 24), npm. No credentials are needed to run locally.

```bash
npm install
cp .env.example .env.local   # optional: everything works with the defaults
npm run dev                  # http://localhost:3000
```

Without any keys the app uses the local JSON store, writes no email, and labels the plain-English parser as a deterministic local demo parser (not an LLM). The manual form and all cost math are identical either way.

```bash
npm test                 # 191 unit + integration + independent tests
npm run test:e2e         # 12 Playwright runs (6 journeys x desktop + Pixel 7); run npm run build first
npm run validate:pricing # machine-check prices, sources, tiers and docs sync
npm run smoke:supabase   # read-only Supabase schema/RLS smoke test (needs credentials)
npm run smoke:intake     # synthetic /api/intake cases against a running server (never real data)
npm run verify           # format check, lint, typecheck, tests, pricing validation, production build
npm run test:coverage
```

### Environment variables

All variables are optional for local runs and validated in `lib/config/env.ts`. See `.env.example` for the annotated list.

| Variable                                                                  | Purpose                                                                                                                                                                                                                                                                                                                                                                                           |
| ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `AI_PROVIDER`                                                             | `mock` (default, labelled demo parser), `google` (recommended production), `freepi` (development only; rejected when `NODE_ENV=production`), `anthropic` or `openai`. A live provider needs its matching key and a verified catalog model.                                                                                                                                                        |
| `GEMINI_API_KEY`, `GEMINI_MODEL`                                          | Google Gemini via the official Interactions REST API. Recommended low-cost model: `gemini-4-hydrogen` (paid $1.50/$7.50 per 1M, free tier eligible; see `docs/source/provider-research-2026-12-16.md`). Server-side only.                                                                                                                                                                         |
| `FREEPI_API_KEY`, `FREEPI_BASE_URL`, `FREEPI_MODEL`                       | Development-only Freepi (OpenAI-compatible; default model `deepseek-v4.1-flash`). Never for real customer data; first-turn consent/sponsored messages are not auto-accepted and fall back to the manual form. Rejected in production.                                                                                                                                                             |
| `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL` / `OPENAI_API_KEY`, `OPENAI_MODEL` | Existing server-side intake parser credentials and models. Never exposed to the browser.                                                                                                                                                                                                                                                                                                          |
| `LLM_DAILY_SPEND_CAP_USD`                                                 | Hard daily LLM budget (default 5, max 100). Each call reserves its strict worst-case cost (prompt bytes + Google response-schema bytes + 1,024 output tokens at the configured catalog model price; Gemini thinking tokens fit inside the 1,024 cap and output price) in a shared DB ledger; production fails closed without Supabase. Free-tier quotas are separate and never assumed unlimited. |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`                               | Enables the Supabase Postgres store; apply `supabase/migrations/0001_init.sql` first. Without these the local JSON adapter is used.                                                                                                                                                                                                                                                               |
| `RESEND_API_KEY`, `EMAIL_FROM`                                            | Enables the transactional report email. Without these, leads are stored and the API honestly reports `skipped_not_configured`.                                                                                                                                                                                                                                                                    |
| `NEXT_PUBLIC_SITE_URL`                                                    | Public base URL used in share links and emails.                                                                                                                                                                                                                                                                                                                                                   |
| `NEXT_PUBLIC_CONSULTATION_URL`                                            | Booking link shown in the high-savings Meterline block.                                                                                                                                                                                                                                                                                                                                           |
| `LOCAL_STORE_PATH`                                                        | Path for the local JSON adapter (default `.data/metersift-store.json`).                                                                                                                                                                                                                                                                                                                           |

### Deploy

1. Push this repository to GitHub and import it into Vercel (framework preset: Next.js; build command `npm run build`).
2. Create a Supabase project, run `supabase/migrations/0001_init.sql` in the SQL editor, and set `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` in Vercel (server-side only).
3. Set `AI_PROVIDER=google`, `GEMINI_API_KEY`, `GEMINI_MODEL=gemini-4-hydrogen`, `LLM_DAILY_SPEND_CAP_USD=5`, `RESEND_API_KEY`, `EMAIL_FROM`, `NEXT_PUBLIC_SITE_URL` and `NEXT_PUBLIC_CONSULTATION_URL`. Do not set `AI_PROVIDER=freepi` in production (the app refuses it).
4. In the Google AI Studio / Cloud project, restrict the Gemini key and set a project budget/spend alert as a second backstop (console limits are often monthly/plan-dependent and are not a daily hard cap; the app ledger is the daily gate).
5. Deploy, then run `npm run smoke:intake -- https://<domain>` with synthetic descriptions, run Lighthouse mobile against the deployed pages, and record the scores. Live Google/Freepi experiments have not been run yet as of 2026-12-16 (no rotated key configured; see `PROMPTS.md`).

## Decisions and trade-offs

1. **The official PDF brief replaced the kickoff prompt's product.** The kickoff prompt described a SaaS seat-audit tool called SpendLens; the official assignment PDF describes Meterline's LLM API cost optimizer. The PDF won, and every spend-audit feature was dropped. Cost: some kickoff ideas (seat optimisation) are out of scope.
2. **Deterministic engine with integer micro-USD math, not percentages stacked in a spreadsheet.** Levers are applied in a fixed order on the remaining cost (right-size → caching → batch → routing → committed capacity) and tests assert the sum of marginal savings equals the total. The LLM is used only to parse intake text; it never computes a price. Trade-off: the engine models documented assumptions (40% routing share, flat 20% committed discount) rather than customer-specific terms — labelled as such everywhere.
3. **Next.js App Router as one deployable, with local adapters for everything external.** One codebase runs server-rendered pages, API routes, OG image generation and the engine; switching to Supabase, Resend and Google/Anthropic/OpenAI is configuration, not a rewrite. Trade-off: no microservices, Redis or queue — deferred until traffic needs them (documented in `ARCHITECTURE.md`). Provider choice: Google Gemini (Interactions API, structured output) is recommended; Freepi is development-only because it requires consent and may store/use prompts for ads/training; see `docs/source/provider-research-2026-12-16.md`.
4. **Honest product over persuasive product.** Savings under $50/month are reported as already lean with a price-drop option instead of a sales call; unknown models are skipped with a visible note; unpublishable cache/batch prices reduce savings to zero; email status is shown verbatim (`skipped_not_configured`, `failed`). Trade-off: fewer Meterline leads from small teams, and the free tier may feel blunt to someone expecting "you could save 90%".
5. **Hand-built HTML/CSS charts and local UI primitives instead of a chart library and a component template.** Recharts was installed, then removed after Lighthouse mobile showed the results page at 84–85 (TBT ~500 ms); server-rendered bars took it to 95–96. Trade-off: no hover tooltips or animated charts; the numbers are plain text and screen-reader labels.

## Submission documents

- `ARCHITECTURE.md` — system diagram, data flow, LLM bounds, scaling to 10,000 reports/day
- `PRICING_SOURCES.md` — every price with official URL, checked date and conditions
- `MODEL_TIERS.md` — quality tier per model per task type, with rationale
- `PROMPTS.md` — intake prompt versions, schema, rationale, experiments
- `TESTS.md` — every test mapped to brief minimums and observed results (19 files / 191 tests; 12 E2E runs)
- `docs/source/provider-research-2026-12-16.md` — official Gemini and Freepi documentation notes, model choice, pricing/thinking/privacy/consent limitations
- `LANDING_COPY.md`, `GTM.md`, `UNIT_ECONOMICS.md`, `METRICS.md`, `CUSTOMER_CONVERSATIONS.md` (real conversations, user-supplied), `RETRO.md`, `BUILD_LOG.md`
- `docs/` — discovery report, requirement matrix, assignment compliance audit, audit report, production setup, entrepreneurial audit, outreach messages, release readiness report, screenshot index, local QA screenshots, pricing source extracts, interview kit
