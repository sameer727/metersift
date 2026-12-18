# Submission readiness — 2026-12-18

Deadline: **2026-12-21, 23:59 IST**. Status is stated as measured, not as hoped.

## Engineering

| Item                                 | Status                          | Evidence                                                                                                            |
| ------------------------------------ | ------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Public repo, all required root files | READY                           | 14 files at root, checked by `scripts/scan-secrets.mjs` file walk and the form checklist                            |
| Live deployment                      | READY                           | <https://metersift.vercel.app>, HTTP 200, all pages verified today                                                  |
| Tests                                | READY                           | 210 unit/integration/independent, 18 E2E, 24 layout states, 63 width/page combinations                              |
| CI                                   | READY                           | Green on the latest commit pushed this session                                                                      |
| Cost engine                          | VERIFIED                        | Independent recomputation across all models and 7 workload shapes; demo chain re-derived by hand                    |
| Accessibility                        | VERIFIED                        | 0 heading violations, 0 target-size violations, Lighthouse accessibility 100                                        |
| Security                             | VERIFIED with one known unknown | Object-level scans clean; recurrence now blocked by CI + pre-commit; GitHub object retention unverifiable from here |
| Demo video                           | FIXED AND VERIFIED              | 112.4 s, captions within 0.131 s, on-screen share resolves to the narrated report                                   |

## Documentation

| Item                                                                                                   | Status                                                                                                                                             |
| ------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| README (pitch, screenshots, demo link, quick start, decisions)                                         | READY — demo video is now a clickable link                                                                                                         |
| ARCHITECTURE · PRICING_SOURCES · MODEL_TIERS · PROMPTS · UNIT_ECONOMICS · GTM · METRICS · LANDING_COPY | READY                                                                                                                                              |
| BUILD_LOG                                                                                              | PARTIAL — Days 1–3 dated correctly to real calendar days (Dec 16, 17, 18); agent time recorded and clearly separated; **author hours still blank** |
| DEVLOG · RETRO                                                                                         | PARTIAL — content complete; RETRO ratings proposed with evidence and flagged for the author's confirmation                                         |
| TESTS.md                                                                                               | READY — counts re-derived from an actual run (210 / 21 files)                                                                                      |
| CUSTOMER_CONVERSATIONS.md                                                                              | **NOT COMPLETE** — no real conversations exist; deliberately left template-only rather than fabricated                                             |
| Requirement matrix · compliance audit · release readiness                                              | READY, updated                                                                                                                                     |
| New this session                                                                                       | `DEMO_INTEGRITY_REPORT.md`, `PRODUCTION_VERIFICATION.md`, `SECURITY_REMEDIATION.md`, `FINAL_CORRECTIVE_AUDIT.md`, `submission/FORM_MATRIX.md`      |

## Assignment requirements, one by one

| Requirement                                                     | Status                                                                              |
| --------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| Working product that runs on the deployed URL                   | VERIFIED                                                                            |
| Plain-English input parsed by an LLM, reviewable before pricing | VERIFIED (live Gemini 3.1 Flash-Lite; 5/5 smoke, prompt-injection contained)        |
| Deterministic cost engine with no AI arithmetic                 | VERIFIED (independent recomputation)                                                |
| Savings levers without double counting                          | VERIFIED (lever sum equals total exactly, property-tested)                          |
| Public shareable report                                         | FIXED AND VERIFIED                                                                  |
| Demo video                                                      | FIXED AND VERIFIED                                                                  |
| 3+ screenshots                                                  | VERIFIED (`docs/screenshots/deployed/`, desktop + mobile)                           |
| 6-day build log                                                 | PARTIAL (3 genuine calendar days so far; Dec 19–21 still ahead)                     |
| **3 customer conversations (10–15 min)**                        | **NOT STARTED** — blocked, see below                                                |
| Retrospective answers                                           | PARTIAL (drafted, awaiting author voice)                                            |
| Google Form submitted                                           | **BLOCKED** — owner sign-in required; 9/23 answers prefilled, 14 are personal facts |

## The honest blockers

### 1. Customer conversations — blocked on capability, not effort

Three channels were tested rather than assumed:

| Channel                                        | Result                                                                             |
| ---------------------------------------------- | ---------------------------------------------------------------------------------- |
| Gmail API via the available Google credentials | Refresh grant rejects `gmail.send` with `invalid_scope` before any request is made |
| Resend API                                     | 422 for every non-owner recipient; `@resend.dev` test sender only                  |
| Google sign-in by automation                   | Blocked server-side by Google (no scripted sign-in)                                |

Consequence: the app's own `/feedback` page is live and working, but it has no traffic, and there
is no way to recruit participants from here. Outreach copy is prepared for ten candidates in
`docs/OUTREACH_MESSAGES.md`; sending needs one of the owner's own accounts. Until a real
conversation happens, `CUSTOMER_CONVERSATIONS.md` stays template-only and the form answer stays
"I didn't get to it". Fabricating participants is not an option.

### 2. Google Form — owner action, ~5 minutes

1. Open Chrome, sign in to Google.
2. Open `.data/submission/prefill-url.txt` (private, gitignored).
3. Fill the 14 personal fields listed in `docs/submission/FORM_MATRIX.md`.
4. Submit.

Nothing technical is outstanding in the form. Then send the confirmation receipt.

### 3. Personal attestations

Hours actually worked (per day, for `BUILD_LOG.md`), and confirmation of the five proposed RETRO
self-ratings in `docs/submission/AUTHOR_CONFIRMATIONS.md`.

## What the author can defend in an interview

- Why the engine is deterministic and how the lever chain is proven not to double count.
- Why the demo's numbers are pinned by a test, and what went wrong when a URL was re-pointed
  instead of fixed.
- Why a measurement that does not fail the build is not a gate.
- If asked "what would you do with 48 more hours": routing's flat 40% share is the weakest
  assumption in the model, and the email path needs a verified sending domain.

## Suggested order for the remaining three days

| Day    | Work                                                                        |
| ------ | --------------------------------------------------------------------------- |
| Dec 19 | Monitoring pass; process any real feedback; genuine fixes only; commit      |
| Dec 20 | Owner: send outreach, book one conversation; land any resulting fix; commit |
| Dec 21 | Final gate run, form submission, archive evidence, commit                   |
