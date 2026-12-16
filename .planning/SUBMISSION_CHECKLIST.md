# Submission checklist — deadline Dec 21, 2026, 11:59 PM IST

State after Day 1 (Dec 16). Checked items are verified by a real run; unchecked items are blocked on the user, credentials, or later calendar days.

## Verified done (Dec 16)

- [x] Official PDF extracted, requirement matrix written, product renamed MeterSift (name conflict check done)
- [x] Pricing catalog: 22 models, 7 providers, sourced + checked 2026-12-16; `PRICING_SOURCES.md`, `MODEL_TIERS.md`
- [x] Cost engine with all 5 levers, fixed order, no double-counting proof, integer micro-USD; 41 engine tests
- [x] AI intake (provider-agnostic: Anthropic / OpenAI / mock), strict schema + catalog validation, inferred marks, timeout + fallback; 15 LLM-output tests
- [x] Hard daily LLM spend cap ($5/day, $0.06 reservation, atomic in Postgres), per-IP rate limits, honeypot
- [x] Storage adapters (local JSON, Supabase with RLS + migration), email adapter (Resend + honest unconfigured status)
- [x] Landing page, 3-step audit wizard (draft persistence), results report, public share page + dynamic OG/Twitter image, example/methodology/privacy pages
- [x] `ARCHITECTURE.md`, `TESTS.md` (99 unit/integration tests + 10 E2E runs passing), `LANDING_COPY.md`, `GTM.md`, `UNIT_ECONOMICS.md`, `METRICS.md`
- [x] `docs/AUDIT_REPORT.md` with 5 must-fix security issues fixed and tested
- [x] Lighthouse (local, mobile): `/` 97/100/100/100; `/audit` 96/100/100/100; `/results` 95/100/100; `/share` 99/100/100/100; `/example` 98/100/100/100
- [x] `.github/workflows/ci.yml` (format, lint, typecheck, tests, build); local `npm run verify` green
- [x] Local screenshots committed in `docs/screenshots/`

## Blocked on user / credentials

- [ ] **Deploy to Vercel** (requested: Vercel token or account login; no `vercel` CLI or `.env` present on this machine)
- [ ] **Supabase project** + run `supabase/migrations/0001_init.sql`; set `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`
- [ ] **Live LLM key** (Anthropic or OpenAI), `LLM_DAILY_SPEND_CAP_USD=5`, plus provider-console $5/day hard limit; run live `PROMPTS.md` experiments
- [ ] **Resend** API key + verified `EMAIL_FROM`; verify one live lead email
- [ ] **Public GitHub repository** + push (needed for CI green check on latest commit, GIT-04)
- [ ] **3 real customer conversations** → `CUSTOMER_CONVERSATIONS.md` (150–300 words each, with quotes; user-supplied only)
- [ ] **Real hours per day** for `BUILD_LOG.md` (Day 1 hours currently TBD)
- [ ] **Demo video** (3-minute walkthrough) + link in `README.md`
- [ ] **Deployed screenshots + live Lighthouse** on deployed URL; update `README.md` URL and screenshots
- [ ] **Google Form submission** — user only, agent must not submit

## Blocked on calendar (needs real work on later days; never fake timestamps)

- [ ] `GIT-01`: commits on ≥5 distinct calendar days — **1 of 5** so far (Dec 16)
- [ ] `BUILD_LOG.md` Day 2–6 entries in exact format with honest hours
- [ ] `RETRO.md` (5 questions, 150–400 words each; hardest bug, reversed decision, prompt evolution with breaking input, AI tool use incl. a time it was wrong, self-rating with one sentence each)

## Planned days (tentative; adjust to credential timing)

- **Day 2 (Dec 17):** deploy to Vercel; apply Supabase migration; configure env; smoke test deployed flow; live Lighthouse; replace README URL + deployed screenshots.
- **Day 3 (Dec 18):** live LLM intake experiment series for `PROMPTS.md` (including one breaking input); verify live email; verify Supabase adapter end-to-end.
- **Day 4 (Dec 19):** polish from real deployed UX review; refine `GTM.md` / `UNIT_ECONOMICS.md` with interview evidence; add any missing test.
- **Day 5 (Dec 20):** write `CUSTOMER_CONVERSATIONS.md` from real interviews; record demo video; draft `RETRO.md`.
- **Day 6 (Dec 21):** final `npm run verify` + E2E + live checks, push to GitHub, confirm CI green, final checklist review, user submits Google Form well before 11:59 PM IST.
