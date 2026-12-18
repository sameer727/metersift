# Interview preparation — MeterSift

Everything here reflects the **actual implementation** as of 2026-12-16 (`main` @ `c540af6`,
production <https://metersift.vercel.app>). Facts are verifiable in the repo; where a number
depends on live services it cites the evidence file. Personal learning experiences are for the
author to fill in — this document records only the system.

## 0. Thirty-second introduction

> "I'm Sameer, final-year CS at SRM AP. I built MeterSift: you describe your LLM workloads in plain
> English, it turns that into structured lines you can edit, and then a deterministic engine shows
> what you're paying now versus what you could pay, using published per-token prices. The AI only
> parses the description — it never does the maths. It's live and free — about 11,000 lines of app code and
> 5,000 of tests, 218 of them, all green in CI."

If they want the commercial angle in one more sentence: "The point is trust: a cost tool that
invents a saving is worse than no tool, so every number traces to a vendor price and every lever is
shown separately."

## 1. Two-minute explanation

> MeterSift is a free web tool that tells an AI team what their LLM API usage costs today and
> which changes would actually cut the bill: a smaller model that still meets their quality bar,
> prompt caching, batch pricing, routing easy requests to a cheap model, or committed capacity.
> A visitor describes their workloads in plain English — "support chatbot on GPT, 500k requests a
> month" — a Gemini model turns that into structured lines, every inferred field is marked for
> review, and a deterministic cost engine (not another AI call) prices everything in integer
> micro-USD from official, dated list prices. Levers are applied in a fixed order on the running
> remainder so savings can't be double-counted, and every line carries a reason, alternatives and
> a confidence level. Reports are shareable at a sanitized public URL, and the only personal data
> collected — an email, asked after results — is stored in Postgres with row-level security. Cost
> safety is enforced by a per-call upper-bound reservation against a $5/day ledger that fails
> closed. The whole thing is Next.js 16 on Vercel with 218 tests and CI on every push.

## 2. Architecture walkthrough

System diagram (full version in `ARCHITECTURE.md`):

```mermaid
flowchart LR
  V[Visitor browser] -->|plain English / manual form| W[Next.js App Router on Vercel]
  W -->|POST /api/intake| AI[Google Gemini 3.1 Flash-Lite Interactions API]
  W -->|deterministic engine| E[lib/audit-engine BigInt micro-USD]
  W -->|POST /api/audits| DB[(Supabase Postgres, RLS)]
  W -->|POST /api/leads| EM[Resend transactional email]
  W -->|GET /share/:id + OG| PUB[Sanitized public report]
  E --> L[llm_spend ledger: per-call reservation, $5/day fail-closed]
```

Request flow, plain-English input → final report:

1. `/audit` step 1: visitor types free text (client keeps a draft in local storage so state
   survives reloads).
2. `POST /api/intake` — server checks the $5/day budget **first** (atomic SQL reservation), rate
   limits per IP, then calls Gemini with a JSON schema and a prompt that forbids trusting
   instructions inside the user's text. Gemini returns structured lines; Zod re-validates every
   field, every model id is checked against the pricing catalog, inferred values are flagged.
3. The visitor edits the lines (step 2), reviews (step 3), then `POST /api/audits` runs
   `runAudit()` — a pure function over the catalog: current cost per line, then downgrade →
   caching → batch → routing → committed capacity, each lever's marginal saving reported.
4. The audit is stored server-side; the results page renders headline, per-line breakdown,
   top-3 alternatives, a lever chart and a live simulator.
5. Optional lead capture (`POST /api/leads`) stores the email/company/role/spend band, triggers a
   Resend email with the report link, and creates a share token.
6. `/share/<publicId>` renders the PII-stripped report with a dynamically generated Open Graph
   image, plus `/example`, `/methodology` (full sourced price table), `/privacy`.

Why this stack: Next.js App Router gives server routes (secrets stay server-side), static
marketing pages and dynamic report pages in one deployable; TypeScript strict catches engine unit
mistakes; Tailwind 4 with a small token set keeps Lighthouse high without a component library
heavier than hand-built pieces; Supabase Postgres gives real SQL (atomic ledger function) on a
free tier; Vercel deploys from Git with preview isolation. All justified in `ARCHITECTURE.md`.

## 3. Important source files

| File                                                                                  | Why it matters                                                                                   |
| ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| `lib/pricing/catalog.ts`                                                              | 23 models / 7 providers, per-token + cache + batch prices, context windows, `PRICING_CHECKED_AT` |
| `lib/pricing/validate-catalog.ts` + `scripts/validate-pricing.mjs`                    | CI-enforced sanity: positive prices, monotonic tiers, allowed source hosts, stats                |
| `lib/audit-engine/engine.ts`                                                          | `runAudit()`: lever chain, context filter, confidence, issues, messaging                         |
| `lib/audit-engine/cost.ts`, `money.ts`                                                | Per-token math, BigInt micro-USD helpers                                                         |
| `lib/ai/prompts.ts`, `schema.ts`                                                      | Intake system prompt; Zod contract mirrored as Gemini JSON Schema                                |
| `lib/ai/providers.ts`                                                                 | `LlmProvider` abstraction: google / freepi / anthropic / openai / mock                           |
| `lib/ai/intake.ts`, `limits.ts`                                                       | Parse pipeline, per-model token limits, failure codes                                            |
| `lib/security/budget.ts` + `supabase/migrations/0001_init.sql` (`reserve_llm_budget`) | $5/day per-call reservation, atomic Postgres ledger                                              |
| `lib/security/rate-limit.ts`                                                          | Per-IP buckets: intake 10/10min, audits 30/min, leads 5/10min, events 60/min                     |
| `lib/security/sanitize.ts`                                                            | Public report allowlist stripping + analytics property allowlist                                 |
| `lib/database/supabase-store.ts`, `local-store.ts`                                    | Storage adapters behind one interface                                                            |
| `app/api/*`                                                                           | Thin routes: content-type + Origin CSRF checks, 415/403/429 mapping                              |
| `components/results/*`                                                                | Results view, simulator, charts (hand-built, no chart lib)                                       |
| `tests/`                                                                              | 22 files / 218 tests: unit, integration, independent (fast-check, hand-calculated), adversarial  |
| `.github/workflows/ci.yml`                                                            | lint + format + typecheck + tests + pricing validation + build on every push                     |

## 4. Financial calculation examples (real, reproducible)

All from `npx tsx` runs of the actual engine; you can re-derive them by hand.

**Line A — support chat (the example page's first line).**
Current: OpenAI `gpt-6.3-astra` ($8 input / $40 output per 1M), 500,000 requests/month,
2,000 input + 500 output tokens.

- Input tokens: 500,000 × 2,000 = 10⁹ → 1,000 × $8 = **$8,000**
- Output tokens: 500,000 × 500 = 2.5×10⁸ → 250 × $40 = **$10,000** → **$18,000/mo**
- Quality requirement "cheapest that works", task classification → cheapest `capable`-or-better
  model that fits context = Mistral `ministral-3-3b` ($0.10/$0.10):
  input 1,000 × $0.10 = $100; output 250 × $0.10 = $25 → **$125/mo**
- Batch (30% deferrable, provider batch = 50% of list): 30% × $125 = $37.50 list → $18.75 batched
  → saves **$18.75** → $106.25
- Committed capacity (flat 20% off remaining, labelled assumption): saves **$21.25** → **$85.00**
- Prompt caching on this line: $0 — the catalog has no verified cache price for this model, so the
  engine reports $0 instead of guessing. Downgrade saving: **$17,875**. Line total: 99.5% lower.

**Line B — internal coding agent (the example page's second line).**
Current: Anthropic `claude-fable-5-2` ($8/$40), 40,000 requests, 4,000 in + 800 out, 50% repeated
prefix, "must stay frontier".

- Current: input 160 × $8 = $1,280; output 32 × $40 = $1,280 → **$2,560/mo**
- Recommendation: Mistral `mistral-large-4` — also tiered `frontier` for agentic work (per
  `MODEL_TIERS.md` rule 1, vendor flagship positioning), fits context, $0.70/$2.10:
  input 160 × $0.70 = $112; output 32 × $2.10 = $67.20 → $179.20
- Caching (5% prefix, cache read $0.07 vs $0.70): saves **$50.40** → $128.80
- Committed 20%: saves **$25.76** → **$103.04**
- Batch: $0 (0% deferrable). Confidence: **medium**, not high — the recommendation switches
  vendor, which is an operational change (new API, tooling, latency profile).

**Honesty framing the UI applies:** headline numbers are labelled "Up to X% lower (estimate)";
the footer states estimates use official list prices and documented assumptions, are not an
invoice and not a guarantee; a 99% figure means "the tier assumptions hold", which is why the
example page says to treat savings as an upper bound.

## 5. What the numbers cannot do (say this before an interviewer asks)

- Tier placements (`MODEL_TIERS.md`) are judgment calls backed by vendor positioning, not
  benchmarks; a wrong placement moves the recommendation.
- Unknown context windows (`contextWindowTokens: null`) pass the filter but cap confidence at
  medium and are surfaced in the UI.
- Prices are list prices at `2026-12-16`; contract discounts, taxes and negotiated rates are out
  of scope; DeepSeek is modelled at peak rates, OpenAI at short-context standard rates.
- Routing assumes a fixed 40% "easy" share (stated on-page, adjustable in the simulator); committed
  capacity assumes a flat 20% discount that Meterline does not actually offer (fictional company).

## 6. Database schema (Supabase Postgres, `0001_init.sql`)

Six tables, **no public policies** — every access goes through the server with the service-role
key; the anon key gets 401 (verified live):

- `audits` — uuid PK, `access_id_hash` (unique, hashed handle used by the results URL), input +
  result JSONB snapshots, `pricing_version`, `expires_at` (180-day retention).
- `shared_reports` — sanitized public snapshots keyed by `public_id`; no email, company, label or
  internal id ever enters `sanitized_result`.
- `leads` — email, optional company/role, spend band (CHECK-constrained enum), separate
  `marketing_consent` flag, unique `(audit_id, lower(email))` idempotency pair.
- `email_deliveries` — one row per send attempt with provider status, so the UI can say honestly
  whether the email went out.
- `analytics_events` — event name + allowlisted properties only (`sanitizeEventProperties`).
- `llm_spend` — one row per UTC day: `spent_micro_usd BIGINT`, `calls`, guarded by CHECK >= 0.

`reserve_llm_budget(day, reserve, cap)` is a `security definer` plpgsql function: upsert the day,
`SELECT ... FOR UPDATE`, return `-1` when `spent + reserve > cap`, else increment atomically.
Safe under concurrent serverless invocations — proven live with 20 concurrent reservations of 100
µUSD against a 1,000 µUSD cap: exactly 10 admitted, ledger exactly 1,000.

## 7. LLM provider abstraction

One interface (`LlmProvider`): `parse(text) → {lines, usage, raw}` with a per-call timeout and
abort signal. Implementations: `google` (Gemini Interactions REST API, structured output via a
JSON schema mirrored from the Zod contract), `anthropic`, `openai` (OpenAI-compatible chat
completions), `freepi` (development-only — refuses to initialize when `NODE_ENV=production`), and
`mock` (labelled "demo", never silently substituted). Selection is env-driven (`AI_PROVIDER`);
readiness is reported honestly as `aiMode: live | demo | unavailable` on `/api/health` and in the
UI. Provider quirk handling lives in the adapters, not the engine: Gemini 4 ignores temperature,
thinking tokens count inside `max_output_tokens`, `thinking_level` is model-dependent
(`minimal` for 3.1 Flash-Lite, `low` for Gemini 4), and the JSON schema sent to Google avoids
numeric bounds / `maxItems` because the Interactions API rejects them (HTTP 400) — the Zod
validator in code still enforces every bound.

## 8. Spending-cap implementation (the $5/day guarantee)

Per **call**, before any network request:

```
reserve = ceil((prompt_utf8_bytes + schema_bytes)/4 + 64) tokens × paid INPUT price
        + 1,024 output tokens × paid OUTPUT price
```

- Uses **paid standard catalog prices** even on the free tier, so the bound is conservative.
- 1,024 output tokens covers thinking + final answer (Gemini counts thinking inside the cap).
- `reserve_llm_budget` returns `-1` → route returns `budget_exhausted`, **fail closed**: with no
  shared ledger available in production, the intake feature is disabled, not unmetered.
- Failed calls are charged (reservation is not refunded) — the cap is a true upper bound.
- UTC daily reset via the `day` PK. Live evidence: production ledger 2026-12-16 = 205,063 µUSD /
  44 calls against the $5 cap (`docs/evidence/live-supabase-e2e-2026-12-16.json`).
- Provider console quotas are treated as a backstop, never as the guarantee.

## 9. Security architecture

- **Secrets**: all provider/DB/email keys are server-only env vars (Vercel sensitive vars);
  `.env.local` is gitignored; the client bundle was scanned against the real secret values —
  0 matches (`docs/PRODUCTION_VERIFICATION_2026-12-16.md`).
- **CSRF**: POST bodies require `Content-Type: application/json` (415 otherwise) and a same-host
  `Origin` compared against `Host` (403 `csrf_origin_mismatch` otherwise) — verified live.
- **Headers**: CSP with `frame-ancestors 'none'`, `object-src 'none'`, `base-uri 'self'`,
  `form-action 'self'`; COOP `same-origin`; HSTS; `nosniff`; `X-Frame-Options: DENY`; no
  `X-Powered-By`.
- **Abuse limits**: per-IP token buckets per endpoint; honeypot field on the lead form; input
  byte/char caps; `intake` rejects prompt-injection attempts (E2E-tested case returns a normal
  validated line with the injected "price" ignored).
- **Public reports**: `sanitizeAuditForPublic` copies only an allowlist of fields into the share
  snapshot — email/company/labels/internal ids structurally cannot leak; private results are
  `noindex, no-follow` with `no-referrer`.
- **Data minimization**: email is requested only after results; the privacy page tells visitors
  not to paste secrets (free-tier AI parsing may be used by the provider to improve models).

## 10. Testing methodology

- **Unit (Vitest)**: engine cost math, each lever in isolation, edge cases (NaN, zero, huge
  inputs), catalog invariants, env config, HTTP guards, rate limits, sanitizer, validation.
- **Independent**: hand-calculated expected numbers (micro-USD by hand), `fast-check` property
  tests (e.g., lever savings never exceed current cost; sums reconcile), adversarial intake suite
  (21 hostile inputs).
- **Provider adapters**: mocked `fetch` only — 13 Google tests, 10 Freepi tests, including
  failure-mode mapping (`timeout`, `provider_error`, `content_blocked`, `invalid_json`).
- **Integration**: API routes against the local store.
- **E2E (Playwright)**: 12 checks × desktop + Pixel 7, run **against production** too
  (`docs/evidence/prod-e2e-2026-12-16.txt`).
- **Cost safety**: spend-cap unit tests + a live 20-way concurrent reservation race on an
  isolated day.
- **Layout gate**: `qa:layout` inspects 11 screens × 2 viewports against production and fails
  closed on 0 states inspected (first run of the day caught 4 transient live-parser timeouts).
- Minimum required by the brief is 8 tests; the repo has 204 across 21 files, CI-enforced.

## 11. Deployment architecture

- GitHub `main` → GitHub Actions (lint, format, typecheck, 218 tests, pricing validation, build)
  → Vercel production deploy via the Git integration (deploys from push, ready in ~40 s).
- Ten production env vars on Vercel (secrets marked sensitive); `.vercelignore` keeps `.env*`,
  `.data/`, planning files and build output out of uploads.
- Runtime: Node serverless functions for `/api/*`; static/prerendered marketing pages
  (`/example` is `force-static` — the engine runs at build time on sample data).
- Health endpoint reports pricing version + `aiLive/databaseLive/emailLive` so a reviewer can
  verify integration status in one request.

## 12. Engineering trade-offs (also in README "Decisions")

1. **Deterministic engine over LLM math.** The LLM only parses text; every dollar figure comes
   from code. Cost: more catalog plumbing. Benefit: auditable, testable, reproducible.
2. **Integer BigInt micro-USD over floats.** Rates like $0.025/1M on sub-cent volumes lose cents
   in floats; integers make lever sums reconcile exactly (there is a test proving it).
3. **Hand-built charts over Recharts.** A chart library dragged the results-page Lighthouse below
   the bar and added client JS for 5 bars; plain HTML/CSS renders instantly and scores 99–100.
4. **Supabase + atomic SQL function over an in-memory counter.** Serverless instances are
   ephemeral; only a shared transactional ledger can enforce a daily cap. Cost: DB dependency —
   accepted because fail-closed is the safer failure mode.
5. **Fail-closed budget over retry-on-error.** No automatic LLM retries: a retry doubles the worst
   case reserved cost. A visitor sees an honest failure instead.
6. **Honest states everywhere.** `aiMode`/`emailLive` are shown, not masked; a partially
   configured deployment says so. Cost: looks less polished in demos; benefit: no false claims.

## 13. Actual bugs encountered and how they were resolved

| Bug                                                                                                                     | Found by                                  | Resolution                                                                                               |
| ----------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Cache-write savings could make "savings" **negative** when a provider charged more to write cache than the prefix saved | Independent hand-calculated test suite    | Levers only claim caching/batch when strictly cheaper; unclaimed otherwise; property test added          |
| Lever chain double-counted savings when applied to the original baseline instead of the running remainder               | Same suite (sum of lever savings ≠ total) | Fixed order applied to the remainder; test asserts sum equals total exactly                              |
| Token-overflow inputs (billions of tokens) produced absurd costs                                                        | Limit test                                | Input caps per field; engine validates ranges                                                            |
| Gemini Interactions API rejected the full JSON schema (HTTP 400, "too many states for serving")                         | First live call                           | Slimmed schema to shape/required/enums; Zod enforces bounds in code                                      |
| Gemini 4 free-tier quota was 0 (HTTP 429) on the new project; 4-Hydrogen timed out; 3.5-Flash-Lite returned 503         | Live probing                              | Switched production to `gemini-3.1-flash-lite`, added it to the catalog with sourced prices              |
| `thinking_level: "low"` burned ~710 thought tokens and hit the 15 s timeout in production                               | Production smoke (one 5th case failing)   | `minimal` for 3.1 Flash-Lite (model's own setting); 5/5 pass at 1.75–3.25 s; unit test locks the mapping |
| Production E2E assumed email was unconfigured and parser latency < 5 s                                                  | First prod run (2 failures)               | Tests accept honest configured/unconfigured statuses with realistic timeouts                             |
| ESLint scanned gitignored `.data/` tooling and failed `npm run verify`                                                  | Verify run after tooling pass             | Added `.data/**`, `.vercel/**` to ESLint ignores                                                         |
| Vercel CLI upload stalled on a slow link                                                                                | Deploy attempt                            | Switched to Git-integration deploys; added `.vercelignore`                                               |

## 14. Entrepreneurial strategy (condensed; full versions in GTM/UNIT_ECONOMICS/METRICS)

- **Target user**: a technical co-founder or engineering lead at a seed–Series B company with one
  live LLM feature and a $500–$50k/month API bill — someone who just saw a price change or an
  invoice spike and is second-guessing model choices.
- **Moment of need**: a price change announcement, a scaling agent feature, or a finance question
  ("what does this feature cost us?"). They search for model pricing comparisons and cost
  calculators.
- **Lead-gen fit**: the tool is used a few times a year per team — North Star is _completed audits
  with a saved report_, not DAU (details in `METRICS.md`).
- **Revenue path**: Meterline (fictional) sells committed-capacity optimization to teams whose
  audit shows >$1,000/month savings; the report itself is the sales artifact.
- **Week-1 numbers that matter**: 30 completed audits, 5 saved reports, 2 conversations — not
  signups.

## 15. AI assistance disclosure (factual)

- Built **with** AI coding tools (this project was pair-built with an AI agent under human
  direction), disclosed in `RETRO.md` and `docs/SKILL_LOG.md`; the codebase was developed
  iteratively across commits on distinct workstreams, not one-shot generated.
- What AI was **not** trusted with: final pricing truth (every number re-checked against official
  pages with a validator), customer conversations (none invented), financial claims (the engine,
  not the LLM, computes them), and production secrets (never displayed in chat).
- The demo narration is AI-generated (Windows SAPI system voice) and labelled as such.

## 16. Thirty likely interview questions (with answers grounded in this codebase)

1. **Why is the cost engine deterministic instead of asking the LLM to compute savings?**
   Reproducibility and auditability: same input → same integer output, unit-testable, and the LLM
   cannot invent prices. AI hallucinating a price would be a financial claim we can't defend.
2. **Why micro-USD integers instead of floats?** Sub-cent rates ($0.025/1M tokens) on small
   volumes round away in floats; BigInt micro-USD keeps sums exact, which the lever
   no-double-counting test requires.
3. **How do you guarantee no double-counting between levers?** Fixed order (downgrade → caching →
   batch → routing → committed), each lever applied to the running remainder, marginal savings
   reported per lever; a property test asserts Σ lever savings = total savings.
4. **How does the $5/day cap actually work?** Per call, before the request: bytes→token upper
   bound × paid prices + 1,024 output tokens, reserved atomically in Postgres
   (`reserve_llm_budget`, `FOR UPDATE`), `-1` → fail closed.
5. **Why fail closed when the ledger is unavailable?** An unmetered LLM endpoint is an unbounded
   financial liability; disabling one feature is recoverable, a surprise bill is not.
6. **Why reserve before the call, not reconcile after?** Concurrency: N parallel serverless
   invocations must not collectively exceed the cap; reservation is the only way to bound the sum.
   Failed calls stay charged, which keeps the bound true.
7. **What happens when the cap is hit?** `budget_exhausted` with a clear message; the manual form
   still works (cost math needs no LLM).
8. **How do you prevent prompt injection through intake?** Untrusted-input instructions in the
   prompt, strict Zod schema, model ids validated against the catalog, and an E2E-tested
   injection case that must yield a normal line with the injected price ignored.
9. **What does "inferred" marking mean concretely?** The LLM marks fields it guessed
   (`inferred: true`); the UI badges them and the user must confirm before costs are computed.
10. **How is the intake JSON schema validated?** Zod is the source of truth; a mirrored schema is
    sent to Gemini for constrained decoding; anything Gemini returns still passes Zod + catalog
    checks before it reaches the wizard.
11. **Why did Google reject your first schema?** Numeric `minimum/maximum` and `maxItems` create
    constraint-state explosions in their serving layer (HTTP 400). We slimmed the wire schema and
    enforce bounds in code — same guarantees, compatible transport.
12. **How do you handle model context windows?** Each model has a verified window or `null`;
    recommendations require `window ≥ input + output`; `null` passes but caps confidence at medium
    and is shown to the user.
13. **Why is a provider switch medium confidence?** Switching vendors changes API, tooling and
    latency profile — an operational risk beyond price math; the engine reflects that.
14. **How would you handle a vendor price change?** Bump the catalog entry with a new
    `PRICING_CHECKED_AT`; the validator and `stale_pricing` issue flag anything older than the
    freshness window; `PROMPTS.md`/`PRICING_SOURCES.md` record the change history.
15. **Why Supabase instead of DynamoDB/Mongo?** The budget cap needs a transactional
    `SELECT ... FOR UPDATE` ledger and relational integrity for leads; Postgres gives both, and
    RLS + no public policies keeps client access impossible.
16. **Why no public policies on tables?** The server holds the service role; clients never query
    the DB directly (verified: anon key gets 401), so there is nothing to authorize per-row.
17. **How are public share URLs sanitized?** `sanitizeAuditForPublic` builds a _new_ object from an
    allowlist; email/company/labels/internal ids are structurally absent, not merely hidden.
18. **How do you rate limit in serverless?** Per-IP in-memory token buckets per endpoint
    (documented limitation: per-instance, not global); the hard financial cap is the DB ledger,
    which _is_ global.
19. **Why is CSRF relevant for a token-less POST API?** Any origin can post from a visitor's
    browser; we require JSON content-type + same-host Origin, so a cross-site form posts 415/403.
20. **What's in your CSP and why?** `frame-ancestors 'none'` (clickjacking), `object-src 'none'`,
    `base-uri 'self'`, `form-action 'self'`; COOP same-origin; scripts are Next-managed.
21. **How do you keep secrets out of the client bundle?** Only server routes import secret envs;
    Vercel vars are sensitive; we scanned 5 pages + 11 client bundles for the real secret values —
    zero matches.
22. **Why 218 tests — what do the property tests check?** fast-check invariants: savings never
    negative, lever sums reconcile, cost monotonicity in tokens/requests, engine never throws on
    adversarial inputs.
23. **How does the fallback work if the LLM is down?** Clear unavailable message + manual form; the
    whole flow works with AI off (brief requirement); `/api/health` reports `aiLive:false`.
24. **Why Next.js App Router?** Server routes keep keys server-side; static marketing pages give
    98-100 Lighthouse; dynamic report pages get SSR + `generateMetadata` for OG images.
25. **How does the OG image generation work?** `opengraph-image.tsx` renders the savings figure
    from the sanitized snapshot at request time (ImageResponse), so shared links show real numbers.
26. **What breaks at 10,000 reports/day?** Documented in ARCHITECTURE: DB connection pooling,
    rate-limit store moved to Redis, queued email sends, cached catalog, background retention job —
    the engine itself is pure and scales horizontally.
27. **How would you add a new provider?** Add a catalog entry with sourced prices + tier
    placements, the validator picks it up, an adapter only if its API differs; tests follow.
28. **What's the biggest remaining risk?** Tier placements are judgment, not benchmarks — a
    reviewer could disagree with "Mistral Small 4 is strong on chat". Placements cite sources and
    the UI shows per-line reasons and confidence.
29. **Why are savings labelled "up to ... (estimate)"?** The percentage is real arithmetic given
    the tier assumptions; the assumptions are the uncertainty, and the UI must not sell the upper
    bound as a quote.
30. **What would you cut if you had half the time?** The simulator and analytics events — the
    core loop (intake -> engine -> report -> share -> lead) is the brief's MVP; everything else is
    polish chosen to raise quality.

31. **Why does the savings percentage say 99.5% and not 100%?** Because the optimised cost is $85,
    not zero. 17,915 / 18,000 is 99.53%, and `Math.round` turned that into 100 until I fixed it.
    A percentage is a claim, so it now truncates to one decimal and can only say 100% when the
    optimised figure is genuinely $0.00.
32. **Why does that matter so much for a tool like this?** The product's only asset is that people
    believe the numbers. A flattering 100% next to a non-zero cost is exactly the kind of detail
    that makes someone distrust every other figure on the page.
33. **What was your worst bug as a process, not as code?** Reporting a fix that was never
    committed. I edited two files, saw them correct on disk, reported them shipped, and the deploy
    kept serving the old markup — a reviewer found two `h1`s and 16px checkboxes I'd called fixed.
    The lesson: the deployed URL is the only source of truth, and a check that doesn't fail the
    build isn't a check.
34. **How do you test a claim you can't unit-test, like "the demo is accurate"?** You pin the
    arithmetic. The demo's workload is a test that asserts $18,000 → $85 → $17,915 → $214,980, so
    the video can't drift from the engine silently. The video-to-URL pairing I verify by procedure
    (replay the workload, fetch the on-screen URL, compare figures), not by automation.
35. **Your routing lever assumes 40%. Isn't that made up?** It is an assumption, and it's labelled
    as one. The brief fixes the lever, so I made the default explicit and adjustable in the
    simulator, and I say in the report that 40% of a support queue is defensible while 40% of an
    agentic pipeline is not. The honest fix is per-workload classification, which I list as the
    first thing I'd change.
36. **What happens if a user shares an audit and then deletes their email lead?** Nothing links
    them: the public report is built from an allowlist and never contains email, company, role or
    workload labels. The lead row and the share row are separate, and the share payload is
    regenerated server-side, so there is no field to leak.
37. **How long is data kept?** Audits expire after 180 days, analytics after 90, spend rows after
    60; leads stay under operator control. `retention_cleanup()` runs nightly at 03:17 UTC via
    pg_cron, is idempotent, and had EXECUTE revoked from PUBLIC after I found Supabase's default
    grants allowed it.
38. **How is a "distinct commit day" counted?** `git log --date=short --pretty=%ad | sort -u` in the
    author's timezone (IST). I don't backdate or add empty commits; the count is what the history
    shows, and I'd rather submit three real days than five fabricated ones.
39. **What would you change to handle 10,000 reports a day?** Move rate limiting from per-instance
    memory to a shared store (Redis/Postgres), make share creation idempotent under retries, put
    the engine behind a queue for batch workloads, and cache the catalog in the edge layer. The
    engine itself is pure and stateless, so it scales horizontally without change.
40. **If the interviewer says "this is a thin product", what do you say?** That's fair — the engine
    is the product and everything else is packaging. The defensible part isn't the UI; it's that
    the numbers are reproducible from public prices, refuse to claim savings they can't show, and
    are pinned by tests. The thin part is validation: I have zero real customer conversations, and
    I say so rather than inventing them.

## 17a. Navigate the repository in 60 seconds

| If asked about…                      | Open this                                                   | Look at                                          |
| ------------------------------------ | ----------------------------------------------------------- | ------------------------------------------------ |
| Prices and where they came from      | `lib/pricing/catalog.ts`                                    | each entry's `conditions` + `sourceUrl`          |
| The maths                            | `lib/audit-engine/cost.ts`, `engine.ts`                     | `calculateLineCost`, then `runAudit`             |
| Exact money handling                 | `lib/audit-engine/money.ts`                                 | BigInt micro-USD, half-up rounding               |
| Percentage display                   | `lib/format/percent.ts`                                     | truncation + the "never 100% unless $0" rule     |
| What the public can see              | `lib/security/sanitize.ts`                                  | allowlist construction                           |
| The intake step                      | `lib/ai/prompts.ts`, `app/api/intake/route.ts`              | untrusted-data wrapper, Zod validation           |
| The daily spend cap                  | `lib/server/budget.ts`, `supabase/migrations/0001_init.sql` | `reserve_llm_budget`                             |
| Database shape                       | `supabase/migrations/`                                      | 4 migrations: init, retention, revoke, feedback  |
| Tests                                | `tests/independent/`                                        | hand-computed references + fast-check properties |
| The gate that catches UI regressions | `scripts/qa-layout.mjs`                                     | the `h1Count`/24px enforcement                   |
| Demo accuracy                        | `tests/independent/demo-workload.test.ts`                   | the pinned $18,000 → $85 figures                 |

## 17. What the author personally did (to be filled by the author)

This document describes the system, not the author's learning curve. Personal elements — hours,
decisions felt in real time, what was hard — belong to `BUILD_LOG.md` and `RETRO.md` and must be
written by the author.
