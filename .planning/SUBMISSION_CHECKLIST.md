# Submission checklist — deadline Dec 21, 2026, 11:59 PM IST

State after **production deployment and live verification, 2026-12-16 evening**. Checked = verified by a real run; unchecked = human-owned, calendar-day, or optional setup remaining.

## Verified in production (2026-12-16)

- [x] Public repo <https://github.com/sameer727/metersift>; GitHub Actions CI configured and green on pushed code (confirm final docs commit run)
- [x] Live app <https://metersift.vercel.app>; `/api/health` → `aiProvider: google`, `aiLive: true`, `databaseLive: true`, `emailLive: true`, `pricingVersion: 2026.12.16.2`
- [x] Pricing catalog **23 models / 7 providers** (`2026.12.16.2`), sourced/checked 2026-12-16; `npm run validate:pricing` `ok: true` (1 expected preview warning); `PRICING_SOURCES.md` / `MODEL_TIERS.md` synced
- [x] Cost engine + no double-counting proof; manual form, persistence, multi-line add/remove; results/simulator; hand-built charts
- [x] Live Gemini intake on `gemini-3.1-flash-lite` (paid $0.25/$1.50; free tier): production smoke **5/5**, `liveProviderVerified: true`, `usedMockParser: false`, 1.75–3.25 s; local live smoke 5/5; prompt-injection case rejected; fallback on timeout/rate-limit/schema errors
- [x] Google Cloud project `metersift-prod-20261216`, key restricted to Generative Language API, no billing/secret committed; `store:false`; `thinking_level:"minimal"` for 3.1 Flash-Lite; simplified JSON Schema (Zod enforces bounds)
- [x] Supabase project `metersift` (`vdyjyldwwmaprndqxmon`, `ap-south-1`) migration applied; `npm run smoke:supabase` → `success`; live API/DB + Resend test **29/29**; RLS anon denied 401; test records cleaned; real ledger retained (44 calls / 205,063 micro-USD reserved vs $5 cap)
- [x] Hard $5/day spend cap live: atomic Supabase RPC concurrency test 20×100 µUSD vs 1000 cap admitted exactly 10; failed calls charged; fail-closed without shared ledger; no auto retries
- [x] Resend live: dedicated sending-only key; test sender `onboarding@resend.dev` (0 verified domains, no purchase); direct email `delivered`; app lead email `sent` + `opened`; arbitrary recipient fails honestly
- [x] Production Playwright E2E **12/12 passed** (desktop Chromium + Pixel 7); covers live intake, manual form, fallback, keyboard, example, methodology, results, simulator, sanitization, OG image, lead form, mobile
- [x] Production Lighthouse mobile (12.8.2): `/` 100/100/100/100; `/audit` 99/100/100/100; `/example` 99/100/100/100; `/methodology` 98/100/100/100; results 96/100/100/60 (intentional noindex); share 99/100/100/100 — reports in `docs/lighthouse/`
- [x] Security spot checks production: 415 text/plain, 403 cross-origin, random audit/share 404, CSP/COOP/HSTS/nosniff/DENY present, no `X-Powered-By`; 5 pages + 11 client JS bundles scanned for real secrets → 0 leaks; rate limit 429 observed
- [x] Deployed screenshots in `docs/screenshots/deployed/` (desktop + mobile); narrated demo video `docs/demo/metersift-demo-narrated.mp4` (1:52, AI-generated SAPI narration + burned captions, disclosed) + script `docs/DEMO_SCRIPT.md` (not watched back — `look_at_image` unavailable; verified via codec/duration/audio-level checks)
- [x] Root docs updated with real evidence: README, ARCHITECTURE, TESTS, PROMPTS, PRICING_SOURCES, MODEL_TIERS, docs/PRODUCTION_VERIFICATION_2026-12-16.md, docs/RELEASE_READINESS_REPORT.md, docs/ASSIGNMENT_COMPLIANCE_AUDIT.md, docs/AUDIT_REPORT.md, docs/PRODUCTION_SETUP.md, docs/SKILL_LOG.md, docs/evidence/, docs/lighthouse/
- [x] `npm test` **19 files / 192 tests**; `npm run verify` exit 0; local E2E 12/12; local layout audit 22/22 (earlier)

## Freeze state — end of December 17 (approved)

- HEAD `ee837b9`, CI success, production healthy (all integrations live), working tree clean.
- Baseline: 210 tests · 14/14 local E2E (isolated test store — production DB no longer touched by tests) · 12/12 production E2E (Dec 16) · 24/24 layout states · Lighthouse 96–100/100/100 · pricing revalidated across all 7 providers · retention scheduled (pg_cron, nightly, dry-run-capable, PUBLIC grant revoked) · feedback page live at /feedback (RLS-verified, rate-limited, honeypotted).
- December 17 development is **closed**. Dec 18–20 sessions: only release verification, genuine feedback fixes, pricing corrections, reproducible bug fixes, visual quality, documentation.

## Remaining — human-owned / calendar (do not fake)

- [ ] **3 real customer conversations** → `CUSTOMER_CONVERSATIONS.md` (150–300 words each, 3+ verbatim quotes, consent, what changed; template is not submittable)
- [ ] **`BUILD_LOG.md`**: real hours for Day 1 + Days 2–6 entries in exact format from real work
- [ ] **`RETRO.md`**: rewrite in author's own voice; Q3 live-experiment facts now in `PROMPTS.md`; complete 5 self-ratings
- [ ] **Commits on ≥5 distinct calendar days**: currently **2/5 (Dec 16, Dec 17)**; make genuine commits Dec 18–20; never backdate/fake timestamps
- [ ] **Resend verified sending domain** if arbitrary-recipient lead emails are required
- [ ] **`NEXT_PUBLIC_CONSULTATION_URL`** if Meterline provides a booking link (currently honest "not configured")
- [ ] **Human visual review** of deployed screenshots and demo video
- [ ] **Final push + GitHub Actions green** on latest docs commit
- [ ] **Google Form submission** — user only, before 2026-12-21 23:59 IST (agent must not submit)

## Before submitting (final gate)

- [ ] Root files complete and free of placeholders/template warnings: README, ARCHITECTURE, BUILD_LOG (6 days + real hours), RETRO (5 answers + ratings), TESTS, `.github/workflows/ci.yml`, PRICING_SOURCES, MODEL_TIERS, PROMPTS, GTM (300–700w), UNIT_ECONOMICS (300–700w), CUSTOMER_CONVERSATIONS (3 real), LANDING_COPY, METRICS (200–500w)
- [ ] `git log --pretty=format:"%ad" --date=short | sort -u | wc -l` ≥ 5
- [ ] Latest `main` commit CI green; working tree clean; no secrets in repo or client bundle
- [ ] Re-run `npm run verify` and production smoke/E2E if app code changes after this date; `/api/health` all live
- [ ] User submits Google Form before 2026-12-21 23:59 IST
