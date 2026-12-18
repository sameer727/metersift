# Genuine development plan — December 17–20, 2026

Purpose: satisfy `GIT-01` (commits on ≥ 5 distinct calendar days) with **real work only**. Every
item below is executable without new accounts or purchases; each executed item gets its own
Conventional Commit on the day it is done, and `BUILD_LOG.md` gets a matching entry. Nothing is
backdated; a day with no executed work gets no commits and an honest `Hours worked: 0` entry.

## Day 2 — Dec 17

1. **Pricing revalidation sweep** — re-run the pricing probes for the highest-traffic models
   (OpenAI, Anthropic, Google) against official pages; update `PRICING_CHECKED_AT` if anything
   moved; commit `chore(pricing): revalidate <provider> list prices`.
2. **Accessibility polish from the DOM audit** — small, test-backed fixes only (e.g., the
   simulator range sliders and nav tap targets were fixed on Dec 16; verify with `qa:layout`,
   fix whatever the next audit surfaces); commit `fix(a11y): ...`.
3. **First customer-feedback improvements** (if any participant feedback has arrived): triage per
   `docs/CUSTOMER_RESEARCH_PLAYBOOK.md` §7; each accepted fix is its own commit.

## Day 3 — Dec 18

1. **Production monitoring pass** — scripted uptime + `/api/health` check; record ledger spend;
   if the daily spend or error patterns look wrong, fix and commit.
2. **Retention job** — evaluate Supabase pg_cron availability on the free tier; if available,
   schedule the documented expiry deletes and test them; otherwise write the exact SQL + cron
   line into `docs/PRODUCTION_SETUP.md` and mark it as a documented limitation. Commit either way.
3. **Intake prompt hardening** — one more adversarial input round against the live model; log
   results in `PROMPTS.md`; fix anything that regressed.

## Day 4 — Dec 19

1. **Visual corrections from human review** — the account owner reviews
   `docs/screenshots/deployed/` and the demo video; every confirmed visual issue is fixed with a
   before/after screenshot pair and committed.
2. **Regression tests for anything fixed Dec 17–19** — one test per user-visible fix where the
   fix is testable; commit `test: ...`.

## Day 5 — Dec 20

1. **Customer conversations day** — the three real conversations happen (user-owned); product
   changes they motivate get committed; `CUSTOMER_CONVERSATIONS.md` finalized by the author.
2. **Documentation correction sweep** — re-read README/ARCHITECTURE/TESTS against the final code;
   fix any drift (counts, model names, commands); commit `docs: ...`.

## Day 6 — Dec 21 (submission day)

1. **Final release verification** — `npm run verify`, local + production E2E, `qa:layout` against
   production, Lighthouse spot-check, `/api/health`, ledger check.
2. **Final commit + CI green confirmation**, then the account owner submits the Google Form
   (before 23:59 IST) using the private form sheet kept outside this repository.

## Rules

- No manufactured commits: a commit must correspond to a change that survives review.
- If a day is missed, the `BUILD_LOG.md` entry says so honestly (`Hours worked: 0` + reason).
- The application must stay working at the end of every day: verify before pushing.
