# Architecture

MeterSift is a free LLM cost audit by Meterline. A visitor describes their API workloads in plain English, reviews structured workload lines, and gets a deterministic, sourced savings report they can share with one click. There is no login and no dashboard behind it.

## System diagram

```mermaid
flowchart LR
  subgraph Browser
    LP[Landing page]
    WIZ[Audit wizard<br/>draft in localStorage]
    RES[Private results report]
    PUB[Public shared report]
  end

  subgraph "Next.js 16 app on Vercel (single deployable)"
    RSC[Server components<br/>/, /example, /methodology, /privacy]
    ROUTES[Route handlers<br/>/api/intake, /api/audits, /api/share, /api/leads, /api/events, /api/catalog]
    ENGINE[Audit engine<br/>pure TypeScript, integer micro-USD]
    CATALOG[Pricing catalog v2026.12.16.1<br/>22 models, 7 providers]
    AI[Intake service<br/>schema + catalog validation, timeout, fallback]
    GUARD[Rate limiter + hard daily LLM budget]
    SANITIZE[Public report sanitizer<br/>explicit allowlist]
    OG[OG image renderer<br/>next/og]
  end

  subgraph External
    LLM[LLM provider<br/>Google Gemini · Anthropic · OpenAI<br/>Freepi development-only]
    DB[(Supabase Postgres<br/>service-role, RLS)]
    MAIL[Resend]
  end

  LP --> WIZ
  WIZ -- "POST /api/intake" --> ROUTES
  ROUTES --> GUARD --> AI --> LLM
  AI --> WIZ
  WIZ -- "POST /api/audits" --> ROUTES --> ENGINE --> CATALOG
  ROUTES --> DB
  RES -- "GET /api/audits/:id" --> ROUTES
  RES -- "POST /api/audits/:id/share" --> ROUTES --> SANITIZE --> DB
  PUB -- "GET /api/share/:publicId" --> ROUTES
  PUB --> OG --> DB
  RES -- "POST /api/leads" --> ROUTES --> DB
  ROUTES --> MAIL
```

## Stack and why

| Choice                                                                                                                                    | Why it was chosen                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| ----------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Next.js 16 (App Router) + React 19 + TypeScript strict**                                                                                | One deployable gives server-rendered pages for fast first paint, route handlers that keep API keys server-side, and a typed codebase shared between UI, API and engine. The brief allows any listed frontend; Next.js is the allowed option with built-in server rendering and image/OG generation. Strict TypeScript plus `noUncheckedIndexedAccess` catches the array/index mistakes that are easy to make in pricing code.                                                                                                                  |
| **Tailwind CSS 4 with local UI primitives**                                                                                               | Styling is small custom components (`components/ui/button.tsx`, `field.tsx`) rather than generated dashboard templates. The shadcn style was used as an idea (accessible primitives, focus rings) but no template was pulled in.                                                                                                                                                                                                                                                                                                               |
| **Deterministic engine in `lib/audit-engine`**                                                                                            | Pure functions with no I/O, BigInt integer micro-USD math (1 USD = 1,000,000 micro-USD), rounded half-up once. The same module runs in the wizard preview, the server, and the tests, so the number a visitor sees before generating is the number that is stored.                                                                                                                                                                                                                                                                             |
| **Hand-built HTML/CSS charts**                                                                                                            | Recharts was installed first, then removed after Lighthouse mobile showed the results page at 84–85 with ~500 ms total blocking time. The two charts are simple bars, so they are now server-rendered HTML with `role="img"` labels: results went to 95–96 and the dependency was dropped.                                                                                                                                                                                                                                                     |
| **Supabase Postgres (service role, RLS on, no public policies)**                                                                          | Relational fit for audits, allowlisted public snapshots, leads, email deliveries, analytics events and an atomic daily spend ledger (`reserve_llm_budget`). The browser never talks to the database.                                                                                                                                                                                                                                                                                                                                           |
| **Google Gemini Interactions API as the preferred production provider, with Anthropic/OpenAI kept and a development-only Freepi adapter** | Raw `fetch` against the official REST APIs keeps the provider surface tiny and avoids a new SDK dependency. Gemini uses the official Interactions API with native JSON-Schema `response_format`, `store: false` and `thinking_level: "low"`; Anthropic and OpenAI keep their existing adapters. Freepi reuses the OpenAI-compatible Chat Completions path without `response_format` and is refused when `NODE_ENV=production`. All output is re-validated with Zod and the pricing catalog. See `docs/source/provider-research-2026-12-16.md`. |
| **Local JSON adapter + local demo parser for development**                                                                                | Everything runs and is tested without credentials. The UI clearly labels the demo parser as not an LLM, and when a live provider is configured without a valid key/model (or Freepi in production) the UI says the AI parser is unavailable instead of silently substituting the mock parser.                                                                                                                                                                                                                                                  |
| **Resend**                                                                                                                                | Simple transactional email API with an idempotent one-email-per-lead rule and honest status reporting.                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| **Vitest + Playwright**                                                                                                                   | Vitest for pure logic and route handlers with real `Request` objects; Playwright for the five user journeys on desktop and a Pixel 7 viewport.                                                                                                                                                                                                                                                                                                                                                                                                 |
| **Vercel + GitHub Actions**                                                                                                               | Zero-config deployment for Next.js and a CI workflow that runs format check, lint, typecheck, tests and build on every push.                                                                                                                                                                                                                                                                                                                                                                                                                   |

## Data flow: plain English → final report

1. **Describe.** The wizard holds the draft in `localStorage`, so a reload does not lose it. The textarea stops at 2,000 characters and the input is also capped at 4,000 UTF-8 bytes (checked in UI, route and service).
2. **Extract (`POST /api/intake`).** Per-IP rate limit (10 per 10 minutes) → body size check (16 KB) + JSON content-type and same-host Origin check → per-call worst-case spend reservation (prompt bytes, plus Google response-schema bytes, plus 64 framing tokens at the configured catalog model price, plus 1,024 output tokens, rounded up) against today's `$5` UTC budget atomically → call the configured LLM provider with a 15-second hard timeout, caller abort signal and a 1,024-token output cap → parse JSON (tolerating markdown fences) → validate with a strict Zod schema **and** the pricing catalog (model must exist, provider must match, percentages in range, unknown fields rejected) → reject empty results. With a live provider in production, the service refuses the call (`budget_unavailable`) when the shared database ledger is not configured. Providers: Google Gemini (Interactions REST + native JSON Schema, recommended), Anthropic, OpenAI, Freepi (development-only, consent/sponsored responses become `unsupported_response`), and mock (explicit local parser).
3. **Fallback.** Any failure (timeout, 429, bad JSON, schema error, `content_blocked` from safety filters, `unsupported_response` from consent/sponsored or non-completed responses, cap reached, no key, or Freepi configured in production) returns a typed failure. The UI shows the reason and the manual form; nothing is guessed and no failure silently falls back to another provider or to mock.
4. **Review.** Extracted lines appear in an editable form. Fields the parser had to fill in are marked "Inferred — check". No cost is calculated or displayed until the visitor presses Review.
5. **Validate and price (`POST /api/audits`).** The server re-validates the whole payload with the same schema, runs `runAudit`, and stores the input snapshot, result snapshot, pricing version and expiry (180 days) under a 256-bit random capability id whose SHA-256 hash is the only thing stored. The raw id is returned once and lives in the URL.
6. **Optimise.** The engine applies levers in a fixed order on the remaining cost: right-size the model → prompt caching on that model → batch on the batchable share → routing of 40% of eligible requests to the cheapest capable small model → Meterline committed capacity as a flat 20% off. Each lever reports its marginal saving, and the test suite asserts that their sum equals the total saving exactly.
7. **Report.** Headline totals, spend comparison, lever contributions, an interactive assumption simulator (same deterministic engine re-run in the browser; never mutates the saved report), per-line breakdown with a one-sentence reason per lever, top-three alternatives with quality level and trade-off, confidence flags, assumptions, issues and pricing source links. Above $1,000/month of savings the Meterline consultation block is prominent; below $50/month or with no savings the page says so and offers price-drop alerts instead.
8. **Share.** `POST /api/audits/:id/share` builds a sanitized snapshot from an explicit allowlist (totals, models, task types, volumes, percentages, lever totals, assumptions, confidence). Labels, email, company, role, internal ids and the private id are never copied. The public page is server-rendered and its Open Graph / X card image is generated on request with `next/og`.
9. **Email and analytics.** The lead form stores idempotently per `(audit, email)` and sends the report link once; the response tells the truth about email status (`sent`, `failed`, `skipped_not_configured`, `pending`). Analytics events accept only allowlisted names and scalar properties, and drop PII-like keys.

## How LLM cost and latency are bounded

- **Prompt size:** 2,000-character and 4,000-UTF-8-byte user input limits enforced in the UI, route and intake service before any provider call.
- **Output size:** 1,024 max output tokens; the response only needs a small JSON array. For Gemini, docs state `max_output_tokens` includes thinking tokens, and the adapter requests `thinking_level: "low"` to keep thinking short; actual billable output is normalized as `total_output_tokens + total_thought_tokens`.
- **Timeout:** a 15-second abort signal plus a hard `withHardTimeout` wrapper and request abort propagation; a hung provider cannot hold a request open indefinitely. No automatic retries are made.
- **Money:** before each call the server reserves a strict upper bound for that exact call: `ceil(((prompt UTF-8 bytes + Google response-schema bytes + 64 framing tokens) × model input price + 1,024 × model output price) / 1e6)` at the configured catalog model price (worst-case catalog price when the model is unknown; Google requires a catalog model; Freepi `deepseek-v4.1-flash` maps to catalog `deepseek-flash` prices), against a `$5` UTC-day cap. The reservation is atomic in Postgres (`reserve_llm_budget`, row-locked) or serialized in the local file store; failed calls and safety-blocked calls keep their reservation. Google pricing uses paid Standard-tier rates even for a free-tier key, because free-tier quotas are not a spending cap and may change; Gemini output price includes thinking tokens. With the default cap a maximum-size prompt allows about 48 calls/day on Fable 5.2; on Haiku 5.5 it allows about 3,800/day with a maximum-size prompt and about 5,500/day with a short one; on Gemini 4 Hydrogen (paid $1.50/$7.50) it allows roughly 250–350 calls/day depending on prompt size. When the cap is reached the endpoint refuses and the manual form takes over. In production a live provider is refused (`budget_unavailable`) if Supabase is not configured, because per-instance counters cannot enforce a global cap. A provider-console spend control is documented as a second, external backstop (console limits are often monthly). **Freepi is development-only**: `getIntegrationReadiness()` and `getLlmProvider()` reject it when `NODE_ENV=production`, so production never silently sends workloads to an ad-supported development service. **Google privacy:** requests set `store: false` to opt out of server-side interaction storage; Google states free-tier content may be used to improve its products while paid-tier content is not. The intake UI and privacy page tell visitors not to enter secrets, credentials, emails or confidential details.
- **Abuse:** per-IP sliding-window limits on intake (10/10 min), audits (30/min), leads (5/10 min), share creation (30/min), reads (120/min) and events (60/min) plus a honeypot on the lead form and JSON content-type / same-host Origin checks on POST bodies (CSRF hardening). IP limits are per instance and best-effort; the shared budget ledger is the layer that protects money.
- **Prompt injection:** the system prompt states the description is untrusted data and forbids changing instructions; the user text is wrapped in a `<description>` block; and output is validated structurally against the catalog, so an injected instruction cannot introduce a price, a model or a number — the worst it can do is produce a rejected or empty result, which falls back to the manual form.
- **Provider data handling:** only the workload description is sent to the LLM provider; the system prompt, user wrapper and (for Gemini) JSON Schema are sent as part of the API request, never email/company/report data. Google `store:false`, free vs paid tier data-use conditions, and Freepi's development-only/consent limitations are documented in `app/privacy/page.tsx`, `docs/PRODUCTION_SETUP.md` and `docs/source/provider-research-2026-12-16.md`.

## Storage and data protection

- Tables: `audits`, `shared_reports`, `leads`, `email_deliveries`, `analytics_events`, `llm_spend`.
- RLS is enabled on every table with no policies for `anon` or `authenticated`; the service-role key exists only on the server.
- `shared_reports` has a partial unique index for one active (non-revoked) link per audit; concurrent share requests return the persisted link.
- Leads are unique on `idempotency_key` and on `(audit_id, lower(email))`; one delivery attempt is recorded per lead.
- The local JSON adapter mirrors the same interface for development and tests and is not intended for production traffic.

## Security headers and privacy

`next.config.ts` sets `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, a minimal `Permissions-Policy`, a partial `Content-Security-Policy` (`frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'`) and `Cross-Origin-Opener-Policy: same-origin`. The private results page adds `noindex` and `Referrer-Policy: no-referrer` so the capability URL is not leaked to external pricing-source links (which also carry `rel="noopener noreferrer"`). Share creation is idempotent and opt-in.

## What changes to handle 10,000 reports/day

Roughly 20× the current design ceiling and ~100× a realistic launch day. The first bottlenecks would be database writes, the OG image render, and per-instance rate limiting.

1. **Writes:** keep the single Postgres, add a connection pooler (Supabase pgbouncer) and index maintenance; batch analytics events (the current code inserts one row per event) through a tiny queue or 1-second buffer. Audits stay single-row inserts; at 10k/day (~7 writes/min average) Postgres is comfortable if events are batched.
2. **Reads:** the pricing catalog is already static and bundled; cache public share pages at the edge with on-demand revalidation on revoke, and cache the OG image bytes per `publicId` in object storage/CDN instead of rendering on every hit.
3. **Rate limiting and spend:** move the sliding-window limiter into a shared store (Postgres or Redis-compatible KV) so every instance sees the same counters. The LLM spend ledger is already atomic in Postgres and does not change.
4. **LLM:** the $5/day cap does not scale with traffic by design (about 48 max-size calls/day on the priciest model up to ~5,500 short-prompt calls/day on the cheapest). At 10k reports/day, intake would either need a raised cap with provider batch/committed discounts, or stay the free tier while manual entry remains unlimited. Provider timeouts and schema validation already isolate failures.
5. **Observability:** add structured request logs and metrics (intake outcome counts by failure code, audit creation count, email status counts, LLM spend per day) in the hosting provider's log drain; alert on `budget_exhausted` and email `failed` spikes.
6. **Retention:** schedule the retention deletes already noted in the migration (`expires_at < now()`, analytics older than 90 days) as a daily job so table size stays proportional to 180 days of traffic, not all history.

## Known limitations

- Per-IP rate limits are per server instance (see above).
- **Live provider calls have not been run yet** in this environment (no rotated key was configured on 2026-12-16; `/api/health` reported `aiLive: false`). Google, Freepi, Anthropic and OpenAI behavior is verified with mocked HTTP responses and scripted errors only; see `docs/AUDIT_REPORT.md` and `PROMPTS.md` pending experiments.
- **Freepi** requires first-turn consent and may inject sponsored suggestions; this app never auto-accepts either and falls back to manual entry. It must not be used for real customer data and is rejected in production.
- The committed-capacity 20% and routing split of 40% are documented assumptions, not verified Meterline quotes.
- The public share OG image does one database read per uncached request.
- DeepSeek is priced at published peak rates; off-peak discounts are not modelled.
