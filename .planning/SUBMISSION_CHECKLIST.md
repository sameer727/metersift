# Submission checklist — deadline Dec 21, 2026, 11:59 PM IST

State after Day 1 + recovery pass (Dec 16). Checked items are verified by a real run; unchecked items are blocked on the user, credentials, or later calendar days.

## Verified done locally (Dec 16)

- [x] Official PDF extracted, requirement matrix written, product renamed MeterSift (name conflict check done)
- [x] Pricing catalog: 22 models, 7 providers, sourced + checked 2026-12-16; validator (`npm run validate:pricing`, 0 errors, 1 preview warning) + `PRICING_SOURCES.md`, `MODEL_TIERS.md`
- [x] Cost engine with all 5 levers, fixed order, no double-counting proof, integer micro-USD; unit + independent hand-calculated + fast-check + limit tests
- [x] AI intake (provider-agnostic: **Google Gemini preferred**, Anthropic / OpenAI / Freepi dev-only / mock), strict schema + catalog validation, native Gemini JSON Schema, inferred marks, byte/char limits, timeout + abort + fallback; live calls not yet run (mocked tests + `/api/health` `aiLive:false` on 2026-12-16)
- [x] Hard daily LLM spend cap ($5/day, **per-call upper-bound reservation from prompt bytes + Google response-schema bytes × paid catalog price + 1,024 output tokens (covers Gemini thinking + final output)**, atomic Postgres ledger, fails closed `budget_unavailable` in production without shared ledger); per-IP rate limits, honeypot; spend-cap + Google/Freepi tests; live key/console backstop pending
- [x] Storage adapters (local JSON, Supabase with RLS + migration, `service_role` execute grant on `reserve_llm_budget`), email adapter (Resend + honest unconfigured status); read-only `npm run smoke:supabase` (live path unverified)
- [x] Landing page, 3-step audit wizard (draft persistence), results report + interactive simulator, public share page + dynamic OG/Twitter image, example/methodology/privacy pages; hand-built HTML/CSS charts (Recharts removed)
- [x] Security: JSON content-type + same-host `Origin` check on POST bodies (compared to `Host`; Next normalises `request.url`), partial CSP + COOP, http(s)-only consultation URL, public report sanitization
- [x] `README.md`, `ARCHITECTURE.md`, `BUILD_LOG.md` (Day 1, hours TBD), `TESTS.md` (**19 files / 191 tests + 12 E2E runs passing**), `PRICING_SOURCES.md`, `MODEL_TIERS.md`, `PROMPTS.md`, `GTM.md` (690 w), `UNIT_ECONOMICS.md` (690 w), `LANDING_COPY.md` (533 w), `METRICS.md` (459 w), `RETRO.md` (DRAFT), `CUSTOMER_CONVERSATIONS.md` (TEMPLATE — do not submit), `.github/workflows/ci.yml`, `supabase/migrations/0001_init.sql`
- [x] `docs/AUDIT_REPORT.md` Round 1 + Round 2 (defects #13–#22 fixed with tests, residual risks, recovery addendum), `docs/ASSIGNMENT_COMPLIANCE_AUDIT.md`, `docs/PRODUCTION_SETUP.md`, `docs/RELEASE_READINESS_REPORT.md`, `docs/RECOVERY_REPORT.md`
- [x] Lighthouse 12 mobile (**local build, not deployed**): `/` 99/100/100/100; `/audit` 100/100/100/100; `/example` 100/100/100/100; `/methodology` 100/100/100/100; `/results/<id>` 98/100/100 (SEO 60 intentional noindex)
- [x] DOM layout audit: `npm run qa:layout -- http://127.0.0.1:3000` → **exit 0, 22/22 states inspected** (11 screens × 2 viewports), 0 overflow, 0 console errors, 0 browser errors, 0 failed navigations/states, 0 unexpected network failures; no-server run exits 1 with 0/22 inspected
- [x] `npm run verify` (format:check, lint, typecheck, test, validate:pricing, build) green locally; `vitest.config.mts` removes the Vite 8 `configLoader: 'native'` warning; duplicate `vite` key removed
- [x] Local screenshots committed in `docs/screenshots/` (5 committed copies; **not visually inspected** — `look_at_image` refused on this account, human review required)

## Also written, but blocked on credentials / user (must finish before submitting)

- [ ] **Deploy to Vercel** with env vars from `docs/PRODUCTION_SETUP.md` §0
- [ ] **Supabase project** + run `supabase/migrations/0001_init.sql`; `npm run smoke:supabase` must reach `success`; set `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` (optional `SUPABASE_ANON_KEY` for smoke)
- [ ] **Live LLM key** (rotated key in `.env.local`, never chat): `AI_PROVIDER=google`, `GEMINI_API_KEY`, `GEMINI_MODEL=gemini-4-hydrogen`, `LLM_DAILY_SPEND_CAP_USD=5`, plus Google Cloud project budget/spend limit; run `npm run smoke:intake` until `liveProviderVerified:true`; record real prompt experiments incl. breaking input → update `PROMPTS.md`, `RETRO.md` Q3 (Freepi optional dev-only with synthetic data)
- [ ] **Resend** API key + verified `EMAIL_FROM`; verify one live lead email
- [ ] **Public GitHub repository `metersift`** + push; confirm CI green on latest commit
- [ ] **3 real customer conversations** → `CUSTOMER_CONVERSATIONS.md` (150–300 words each, with quotes; user-supplied only; invented = instant rejection)
- [ ] **Real hours per day** for `BUILD_LOG.md` (Day 1 hours TBD; Days 2–6 entries)
- [ ] **Demo video** (3-minute walkthrough) + link in `README.md`
- [ ] **Deployed screenshots + live Lighthouse** on deployed URL (mobile ≥85/90/90); update `README.md` URL and screenshots
- [ ] **Finish `RETRO.md`** (real prompt evolution, self-ratings) and **human review of screenshots**
- [ ] **Re-run `npm run verify`, `npx playwright test`, `npm run qa:layout` on the final commit**
- [ ] **Google Form submission** — user only, agent must not submit

## Blocked on calendar (needs real work on later days; never fake timestamps)

- [ ] `GIT-01`: commits on ≥5 distinct calendar days — **1 of 5** so far (Dec 16; recovery commits also Dec 16)
- [ ] `BUILD_LOG.md` Day 2–6 entries in exact format with honest hours
- [ ] `RETRO.md` (5 questions, 150–400 words each: hardest bug, reversed decision, prompt evolution with breaking input, AI tool use incl. a time it was wrong, self-rating with one sentence each)

## Planned days (tentative; adjust to credential timing)

- **Day 2 (Dec 17):** deploy to Vercel; apply Supabase migration; configure env; smoke test deployed flow; live Lighthouse; replace README URL + deployed screenshots; push GitHub + CI.
- **Day 3 (Dec 18):** live LLM intake experiment series for `PROMPTS.md` (including one breaking input); verify live email; verify Supabase adapter end-to-end.
- **Day 4 (Dec 19):** polish from real deployed UX review; refine `GTM.md` / `UNIT_ECONOMICS.md` with interview evidence; add any missing test.
- **Day 5 (Dec 20):** write `CUSTOMER_CONVERSATIONS.md` from real interviews; record demo video; finish `RETRO.md`.
- **Day 6 (Dec 21):** final `npm run verify` + E2E + layout + live checks, push to GitHub, confirm CI green, final checklist review, user submits Google Form well before 11:59 PM IST.
