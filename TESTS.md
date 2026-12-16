# Tests

Everything here was run on 2026-12-16 against commit `43ff4a0` (plus the E2E suite on the production build). No test result in this repository is estimated or copied from an earlier run.

## How to run

```bash
npm install
npm test                 # Vitest: unit + integration (99 tests, no network, no credentials)
npm run test:coverage    # same, with coverage on lib/audit-engine, lib/pricing, lib/validation
npm run test:e2e         # Playwright: 5 journeys x 2 projects (desktop Chromium, Pixel 7)
npm run verify           # format:check + lint + typecheck + test + production build
```

`npm run test:e2e` builds nothing itself: run `npm run build` first, then Playwright starts `next start` with `AI_PROVIDER=mock` and a throwaway local store. Playwright browsers are installed with `npx playwright install chromium`.

Last observed result: **10 test files, 99 tests passed**; **10 E2E runs passed** (5 tests × 2 viewports).

## Assignment minimums mapped to real tests

| Requirement from the brief                     | Minimum | Where it is proven                                                                                                                                                                                                                                                                                                                                                                                                                  |
| ---------------------------------------------- | ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Cost-engine tests                              | ≥ 5     | 41 tests in `tests/unit/audit-engine/{cost,levers,edge}.test.ts`. Reference examples are calculated by hand in the test file and compared to the engine output: `cost.test.ts` "computes a manually verified reference example on gpt-6.3-astra" and "computes the prompt's 500k-request support example correctly"; `levers.test.ts` has one reference example per lever (downgrade, caching, batch, routing, committed capacity). |
| One test proving levers are not double-counted | ≥ 1     | `levers.test.ts` → "applies levers in order and the sum of lever savings equals total savings exactly" and "never adds independent savings percentages: caching is priced on the target model's rates".                                                                                                                                                                                                                             |
| LLM-output validation tests                    | ≥ 2     | 15 tests in `tests/unit/ai/intake.test.ts`: schema rejection of unknown model ids, provider/model mismatch, wrong types and out-of-range percentages, unknown fields and enums, markdown-fenced JSON parsing, plus timeout/HTTP/429/oversized-input/spend-cap fallbacks.                                                                                                                                                            |

## Unit and integration tests (Vitest)

| File                                     | Tests | What it covers                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| ---------------------------------------- | ----: | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `tests/unit/audit-engine/cost.test.ts`   |     8 | Monthly input/output/total arithmetic in integer micro-USD, hand-computed reference values, sub-cent DeepSeek cache price ($0.0048/M), zero requests, zero tokens, empty workload list, multi-line totals and annualisation, high-volume exactness.                                                                                                                                                                                                                                                                                                                           |
| `tests/unit/audit-engine/levers.test.ts` |    18 | Downgrade (cheapest qualifying model, frontier-only never downgraded to light, zero when already cheapest, context-window exclusion, top alternatives), caching (real read/write rates, provider with no cache price, applied to target model), batch (50% share proof, 30% share, unverified provider gets none), routing (40% to cheapest capable small model, never on frontier-only), committed capacity (flat 20% applied last), combined order + no-double-count equality, savings-band thresholds at $50 and $1,000.                                                   |
| `tests/unit/audit-engine/edge.test.ts`   |     7 | Unknown model reported as an issue instead of crashing, stale pricing lowers confidence, invalid numeric input never yields NaN, Meterline assumption labelled, DeepSeek peak-rate condition and source URLs, honest zero savings, catalog version on every result.                                                                                                                                                                                                                                                                                                           |
| `tests/unit/pricing/catalog.test.ts`     |     9 | Catalog integrity: six required providers plus an extra open-weight host, flagship/mid/small coverage, positive prices with official URL and checked date, cached < input and batch < standard invariants, a quality level for every model × task type, catalog version and unknown-id rejection, the verified Dec 1 2026 Gemini Argon price, DeepSeek peak-rate pricing.                                                                                                                                                                                                     |
| `tests/unit/validation/workload.test.ts` |     9 | Request schema: valid payload, negative counts, non-integer tokens, percentages outside 0–100, percent→basis-point conversion, unknown model ids, provider/model mismatch, bad enums, duplicate ids, unsupported currency, line-count and size caps, empty list allowed.                                                                                                                                                                                                                                                                                                      |
| `tests/unit/ai/intake.test.ts`           |    15 | LLM output validation against strict Zod schema and pricing catalog; inferred-field preservation; markdown-fence tolerance; rejection of non-JSON; orchestration: happy path from a mock provider, invalid JSON, timeout (hard 500 ms override), provider HTTP errors and 429, missing provider, oversized input refused before any call, daily cap refusal, and the deterministic local demo parser (two-job description → two lines; unparseable text → `empty_result`).                                                                                                    |
| `tests/unit/security/sanitize.test.ts`   |     9 | Allowlisted public report contains totals, models and savings only — never labels, emails, company names, tokens or internal ids; analytics property scrubber; lead schema (email lowercasing, invalid bands, short idempotency keys); email adapters return `skipped_not_configured`, `sent` with provider id, and `failed` honestly.                                                                                                                                                                                                                                        |
| `tests/unit/security/rate-limit.test.ts` |     8 | Sliding-window limiter allow/deny, independent keys, window reset, bounded key memory (3,000 unique IPs). Hard daily LLM cap: $5/day allows exactly 83 reservations of $0.06, per-UTC-day reset, refusal does not record spend, `capUsdToMicroUsd` clamping.                                                                                                                                                                                                                                                                                                                  |
| `tests/unit/config/env.test.ts`          |     4 | Env validation never throws when unset, defaults to the mock AI provider, marks AI live only when the selected provider's key exists, treats blank strings as unset, rejects unknown provider or non-numeric spend cap.                                                                                                                                                                                                                                                                                                                                                       |
| `tests/integration/api.test.ts`          |    12 | Route handlers called directly with real `Request` objects and a temporary local store: catalog leaks no secrets; audit create + private retrieval by capability id only; 422/413 handling; intake with the local demo parser; intake rejects empty/oversized text; intake per-IP rate limit; sanitized public share without PII or private id; lead flow with idempotency and honest "email not configured" status; lead validation, unknown audit 404, honeypot; expired-audit share and lead 404; analytics allowlist and PII stripping; health readiness without secrets. |

## End-to-end tests (Playwright)

`tests/e2e/audit.spec.ts` runs on desktop Chromium and mobile Chromium (Pixel 7 viewport, touch):

1. **Cold visitor → plain-English audit → results → public share link → email form.** Types a two-job description, checks inferred-field badges and both extracted lines, reviews, generates, asserts results are visible before the email form, creates the public link, opens it in a clean browser context and verifies the public report, absence of entered email/company, `og:title` / `twitter:card` meta tags and a `200 image/png` response from the dynamic OG image route, then submits the lead form and expects the honest "not configured" status.
2. **Manual form.** Validates errors on empty line, fills a line, adds and removes a second line, fixes an invalid request count, reloads the page and confirms the draft survived in localStorage, then generates a report.
3. **AI parser fallback.** Intercepts `POST /api/intake` with a 500 and confirms the clear fallback message and the manual-form button.
4. **Keyboard.** Tabs through the page, asserts interactive controls receive focus, types a description and activates the extract button with Enter.
5. **Example page.** Confirms demonstration data is labelled.

## Lighthouse mobile (local production build, Lighthouse 12, Chrome headless)

| Page            | Performance | Accessibility | Best Practices | SEO                      |
| --------------- | ----------: | ------------: | -------------: | ------------------------ |
| `/`             |          97 |           100 |            100 | 100                      |
| `/audit`        |          96 |           100 |            100 | 100                      |
| `/results/<id>` |       95–96 |           100 |            100 | 60 (intentional noindex) |
| `/share/<id>`   |          99 |           100 |            100 | 100                      |
| `/example`      |          98 |           100 |            100 | 100                      |
| `/methodology`  |          98 |           100 |            100 | 100                      |

Deployed-URL Lighthouse scores must be re-run after deployment; these numbers are local.

## Layout and runtime audit

`node scripts/qa-layout.mjs http://127.0.0.1:3000` walks 11 screens at 1280 px and 390 px and reports horizontal overflow, undersized targets, heading outline, console errors, page errors and failed requests. Last run: 0 overflow, 0 console errors, 0 page errors, 0 failed requests across all 22 states.

## What the automated tests do not cover

- Live Anthropic/OpenAI API calls (no key configured; exercised through injectable providers including an HTTP server test for the error path).
- Live Supabase and Resend calls (adapters reviewed by reading; tested paths use the local adapters and a mocked Resend fetch).
- Visual judgement by a human — screenshots are saved by `scripts/capture-screenshots.mjs` for review.
