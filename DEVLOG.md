# DEVLOG — MeterSift (Meterline LLM Cost Optimizer)

Chronological development log for the Credex Web Development Internship Round 1 take-home.
Companion files: `BUILD_LOG.md` (per-day reflective entries in the required format) and
`.github/workflows/ci.yml` (the checks these entries refer to). Every claim here is backed by a
commit, an evidence file under `docs/evidence/`, or a production URL. Product: **MeterSift**, a
free LLM cost audit built for Meterline (a fictional company created for this assignment).
Live: <https://metersift.vercel.app> · Repo: <https://github.com/sameer727/metersift>

## 2026-12-16 — Day 1 (32 commits, 12:09–23:02 IST)

**Morning — brief reconciliation and foundation**

- Located and read the official assignment PDF (`docs/source/credex-assignment.pdf`). It defines a
  different product from the earlier kickoff prompt: a per-token LLM API cost audit, not a SaaS
  seat audit. Recorded the conflict and the decision to follow the PDF
  (`docs/DISCOVERY.md` §2, `docs/REQUIREMENT_MATRIX.md`).
- Product naming check: TokenTally, TokenTrim, LLMeter, MeterLens and PromptBill were already in
  the LLM-cost space; settled on **MeterSift**.
- Scaffolded Next.js 16 + React 19 + TypeScript strict + Tailwind 4, Vitest, Playwright, ESLint,
  Prettier, GitHub Actions CI.
- Probed official pricing pages for seven providers and stored raw snapshots under
  `docs/source/pricing-probes-2026-12-16/`; built the source-cited pricing catalog including the
  December 1, 2026 Gemini 4 price change; wrote `PRICING_SOURCES.md` and `MODEL_TIERS.md`.
- Implemented the deterministic cost engine (integer BigInt micro-USD) with five levers — model
  downgrade, prompt caching, batch pricing, routing (40% share), committed capacity (flat 20%,
  labelled assumption) — applied in a fixed order.

**Afternoon — MVP completion**

- Plain-English AI intake (provider-agnostic), schema-validated lines with inferred-field marks,
  manual fallback; workload form with persistence; results page with headline numbers, per-line
  reasons, top-3 comparison, lever chart; lead capture with abuse protection; shareable public
  URL with sanitized snapshots and dynamic OG/Twitter images.

**Evening — independent review and hardening**

- Independent review pass found and fixed real engine defects: cache-write cost could make
  "savings" negative, and lever savings were computed against a stale baseline (double-counting).
  Added hand-calculated reference tests and fast-check property tests asserting
  Σ lever savings = total savings.
- Replaced a fixed $0.06 LLM reservation with a per-call upper bound (prompt bytes + schema bytes
  × paid catalog price + 1,024 output tokens) reserved atomically in Postgres, failing closed in
  production without the shared ledger.
- CSRF hardening (JSON content-type + same-host Origin), CSP/COOP headers, pricing validator
  (`npm run validate:pricing`), Supabase smoke script, results simulator, sourced price table on
  `/methodology`.

**Night — recovery, providers, production**

- Recovery pass: fixed the Vitest config warning, rebuilt the DOM layout gate as a fail-closed
  22-state audit, pushed the public repo, CI green.
- Added Google Gemini (Interactions REST API, structured output, thinking-token accounting) and
  development-only Freepi adapters with mocked-HTTP tests; Anthropic/OpenAI/mock preserved.
- Production pass: created the Google Cloud project and API-restricted key, the Supabase project
  (migration applied, RLS verified), a Resend sending-only key (delivery verified), and deployed
  to Vercel via the Git integration → <https://metersift.vercel.app>.
- Live integration findings that changed code: Gemini 4 free-tier quota was 0 (HTTP 429),
  Hydrogen timed out, 3.5 Flash-Lite returned 503 → switched production to
  `gemini-3.1-flash-lite` (catalog `2026.12.16.2`, 23 models); Google's Interactions API rejected
  the full JSON Schema (HTTP 400 "too many states") → slimmed the wire schema, kept strict Zod
  validation in code; `thinking_level: "low"` burned ~710 thought tokens and hit the 15 s timeout
  → `minimal` for 3.1 Flash-Lite (0 thought tokens, 1.75–3.25 s).
- Verified in production: live smoke 5/5 (`liveProviderVerified: true`), live API/DB + email suite
  29/29, production Playwright E2E 12/12, Lighthouse mobile 96–100/100/100, security spot checks
  (415/403/404, headers, 0 secret leaks in 5 pages + 11 client bundles). Test records cleaned;
  the real spend ledger retained (44 calls / $0.205 of the $5 cap).

## 2026-12-17 — Day 2 (7 commits, 00:22–12:28 IST)

**Final polish pass (late Day 1 / early Day 2)**

- Production DOM design audit → sub-24px tap targets fixed at component level (nav/footer links,
  simulator sliders); contrast computed for every color pair (4.61–15.59, all ≥ 4.5:1).
- Engine corrections with tests: expected output tokens now count against context windows;
  recommendations that switch provider drop to medium confidence; "Up to X% lower (estimate)"
  wording on savings cards; example page states savings are an upper bound under the documented
  tier assumptions.
- Demo video rebuilt: screen recording of the live production flow with milestone-aligned
  narration and burned-in captions; narration is AI-generated (Windows SAPI system voice) and
  disclosed in the README and `docs/DEMO_SCRIPT.md`.

**Production reliability**

- Revalidated OpenAI, Anthropic and Google list prices against live official pages: no changes.
  Found a real availability change: **Google deprecated Gemini 4 Argon effective 2026-12-15** —
  added a `deprecated` availability state; the engine never recommends deprecated models and
  warns when the current model is deprecated; validator requires documented deprecations.
- Fixed a smoke-script defect (it read only top-level error codes, so rate-limited 429s reported
  `code: null`); characterized the free-tier throttling directly (spaced calls: all 200, no
  rate-limit headers — the earlier failures were burst self-throttling plus one latency spike).

**Customer research and retention**

- Built the customer research playbook, a 10-slot participant shortlist with vetted channels
  (Generative AI Community Bangalore, The Inference Club, Latent Space Discord, MLOps Community),
  and a 12-question feedback questionnaire.
- Attempted programmatic form creation through the Forms API; the gcloud default OAuth client
  cannot carry the Forms scope — documented, no bypass attempted.
- Shipped the feedback channel **inside the product**: `/feedback` page, rate-limited honeypotted
  API route, dedicated RLS-protected `feedback_responses` table (migration 0004). Submission
  handling verified end-to-end on production.
- Implemented scheduled retention: pg_cron on the free-tier Supabase project; idempotent
  dry-run-capable `retention_cleanup()` (audits past expiry + share cascade, analytics 90 days,
  spend rows 60 days; leads operator-controlled) with a nightly cron job. Live verification caught
  a Supabase default-privilege defect (EXECUTE granted to PUBLIC) → follow-up revoke migration,
  anon/authenticated denied, service_role allowed.
- Revalidated the remaining providers (DeepSeek, Mistral, Groq, Together) against official pages:
  22 of 23 models at identical prices, zero changes
  (`docs/evidence/pricing-revalidation-2026-12-17*.json`).
- **Test isolation defect found and fixed:** the Playwright test server overrode the AI provider
  but not the Supabase credentials, so local E2E runs were silently writing to the production
  database. The test server now blanks both variables; verified with a fresh run against a wiped
  local store while production stayed untouched, and cleaned the synthetic rows the pre-fix runs
  had written.

**Visual QA (Gemini-assisted, measurement-verified)**

- Reviewed all 13 deployed screenshots and 11 video frames through the authorized Gemini API;
  every accepted defect was confirmed by pixel or DOM measurement before fixing:
  - OG share card: the "/month" suffix sat 67 px below the digit baseline (satori baseline
    misplacement); fixed with an absolutely positioned suffix, pixel-verified to 4 px; production
    capture replaced.
  - Demo captions showed broken dash characters (code-page mismatch) and hugged the frame edge;
    SRT regenerated ASCII-only, captions re-rendered in a semi-transparent box raised 48 px;
    rebuilt video verified frame-by-frame.
  - Model claims that failed verification (column misalignment, mobile overflow, clipped
    dropdown) are documented with contradicting evidence in `docs/VISUAL_QA_REPORT.md`.
- 210 tests · 14/14 isolated local E2E · 24/24 layout states · `npm run verify` exit 0.

## Remaining before submission (owner-owned)

- Three real customer conversations (kit and outreach ready; nothing invented).
- Personal hours confirmation for `BUILD_LOG.md`; `RETRO.md` ratings/voice confirmation (drafts
  complete with proposed evidence-based ratings).
- Google Form submission — the form requires Google sign-in, so the final submit is a signed-in
  personal action; exact values prepared in `docs/submission/GOOGLE_FORM_FIELDS.md`.
