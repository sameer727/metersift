# Google Form — exact values to paste (account owner submits)

The form asks for the deliverable items from the official PDF (page 5). Fill only these; do not
add attestations the form does not ask for. Submit before **2026-12-21, 11:59 PM IST**.

| #   | Form item                                         | Value to paste                                                                                                                                                                                                                                                                                                                        |
| --- | ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Public GitHub repo URL                            | `https://github.com/sameer727/metersift`                                                                                                                                                                                                                                                                                              |
| 2   | Live deployed URL                                 | `https://metersift.vercel.app`                                                                                                                                                                                                                                                                                                        |
| 3   | Confirmation that required root files are present | All 14 required files are at the repo root in plain Markdown: README.md, ARCHITECTURE.md, BUILD_LOG.md, RETRO.md, TESTS.md, .github/workflows/ci.yml, PRICING_SOURCES.md, MODEL_TIERS.md, PROMPTS.md, GTM.md, UNIT_ECONOMICS.md, CUSTOMER_CONVERSATIONS.md, LANDING_COPY.md, METRICS.md                                               |
| 4   | Demo video link (if asked)                        | Link to `docs/demo/metersift-demo-narrated.mp4` in the repo: `https://github.com/sameer727/metersift/blob/main/docs/demo/metersift-demo-narrated.mp4` (1 min 52 s, 1280×720; AI-generated narration, disclosed in the README and demo script)                                                                                         |
| 5   | Anything the form asks about testing              | `npm install && npm run verify` runs lint, format check, typecheck, 195 tests, pricing validation and the production build; `npx playwright test` runs 12 E2E checks (against production: `PLAYWRIGHT_BASE_URL=https://metersift.vercel.app npx playwright test`)                                                                     |
| 6   | AI-tool disclosure (if asked)                     | Disclosed in RETRO.md and docs/SKILL_LOG.md: the project was built iteratively with an AI coding agent under human direction; every price was re-verified against official vendor pages with a validator; customer conversations were not AI-generated; the demo narration is AI-synthesized (Windows SAPI system voice) and labelled |
| 7   | Anything the form asks about deployment           | Vercel (Git-integration deploys from `main`), Supabase Postgres (migration applied, RLS, no public policies), Google Gemini API (server-side only), Resend (transactional email), GitHub Actions CI                                                                                                                                   |
| 8   | Email / name fields                               | Account owner's real details (agent does not fill personal identity fields)                                                                                                                                                                                                                                                           |

**Before submitting, the account owner must confirm:**

- [ ] `CUSTOMER_CONVERSATIONS.md` contains 3 real conversations (or the form is submitted knowing
      this requirement is unmet — the brief calls a missing item an automatic rejection, so do not
      submit until this file is complete).
- [ ] `BUILD_LOG.md` has all 6 day entries with real hours.
- [ ] `RETRO.md` is in your own voice with your self-ratings.
- [ ] Latest commit on `main` shows green CI checks.
- [ ] You have personally looked at the live app, the screenshots and the demo video.
