# Roadmap: Meterline LLM Cost Optimizer

## Overview

Six real calendar days (Dec 16-21, 2026), one phase per day. Each phase ends with a review checkpoint and a commit (at least one commit every calendar day to satisfy GIT-01). The official brief's "no questions during the week" rule means ambiguities are resolved by documented assumptions in BUILD_LOG.md, not by waiting.

**Phase numbering:** integers = planned day phases. Parallel work (customer conversations, user-supplied credentials) runs alongside.

- [x] **Phase 0: Discovery & Foundation** - Read official brief, requirement matrix, stack/design decision, GSD init, repo + CI + test harness scaffold, initial pricing verification, interview outreach (Day 1, Dec 16)
- [x] **Phase 1: Deterministic Cost Engine** - Pricing catalog v1 with sources, quality tiers v1, TDD cost engine (normalize, downgrade, caching, batch, routing, committed capacity, lever ordering, no double-counting) (Day 2, Dec 17)
- [x] **Phase 2: End-to-End Product Flow (backend portion; UI in Phase 3)** - Manual wizard + persistence, AI intake with schema validation + fallback, API routes, DB (audits/leads/share), email, results page v1, share URL + OG image (Day 3, Dec 18)
- [ ] **Phase 3: Design, Accessibility, Deploy** - Visual polish, lever chart, top-3 comparison, mobile 320-1440, a11y, states, deploy to Vercel, Lighthouse first pass (Day 4, Dec 19)
- [ ] **Phase 4: QA, Security & Strategy Docs** - Code review, security checklist, E2E + integration tests, pricing re-verification, GTM/UNIT_ECONOMICS/METRICS/LANDING_COPY from real interviews (Day 5, Dec 20)
- [ ] **Phase 5: Release Verification & Submission Prep** - Full verification, BUILD_LOG + RETRO + README final, screenshots + demo video, live smoke tests, submission checklist (Day 6, Dec 21)

## Phase Details

### Phase 0: Discovery & Foundation

**Goal**: Verified requirements, chosen approach, initialized repo/CI/test harness, verified pricing sources, real interview outreach started.
**Depends on**: Nothing
**Requirements**: DEL-05, CON-01..03, GIT-01 (first commit today)
**Success criteria**:

1. Requirement matrix covers every line of the official PDF with source page refs.
2. Design approach approved by user; stack justification drafted.
3. Repo initialized with CI workflow + test runner + lint/typecheck scripts; `npm run lint`, `npm run typecheck`, `npm test` pass.
4. Pricing sources for all 6 providers captured with fetch date; naming shortlist checked.
5. 3 customer-conversation slots prepared with questionnaire; user is scheduling interviews.
   **Plans**: TBD

### Phase 1: Deterministic Cost Engine

**Goal**: Pure, tested TypeScript domain module that computes correct, non-double-counted savings for any workload.
**Depends on**: Phase 0
**Requirements**: CE-01..10, IN-01..02
**Success criteria**:

1. > = 5 cost-engine tests pass, including an explicit no-double-counting test and a "levers in order" test.
2. Pricing catalog covers flagship/mid/smallest for 6+ providers with official URL + checked date per price; caching prices included.
3. MODEL_TIERS.md has per-task-type tiers with cited sources.
4. Engine handles zero requests, unknown models, 0% cache/batch share, already-cheapest model without errors.
   **Plans**: TBD

### Phase 2: End-to-End Product Flow

**Goal**: A cold visitor can describe a workload (manual or plain English), see results, enter email, get a public share URL.
**Depends on**: Phase 1
**Requirements**: IN-03..07, AI-01..06, RES-01..06, LEAD-01..05, SHARE-01..04, GIT
**Success criteria**:

1. AI intake returns schema-validated lines, marked inferred, editable; invalid/failed LLM falls back to manual with clear message.
2. Form state survives reload.
3. Audit persisted to real DB; lead stored; transactional email sent (provider-confirmed) with report link.
4. Public share URL strips PII; OG image renders savings figure; X card tags present.
5. $5/day LLM cap enforced server-side and documented.
6. > = 2 tests validate LLM output rejection/acceptance; >= 5 cost-engine tests still pass.
   > **Plans**: TBD

### Phase 3: Design, Accessibility, Deploy

**Goal**: Polished, accessible, deployed MVP with passing Lighthouse mobile thresholds.
**Depends on**: Phase 2
**Requirements**: RES-07, CON-04..06, DEL-03
**Success criteria**:

1. Deployed URL reachable in production mode.
2. Lighthouse mobile: Performance >= 85, Accessibility >= 90, Best Practices >= 90 (saved JSON reports).
3. Layouts verified at 320, 375, 768, 1024, 1440 px; keyboard-navigable; reduced-motion respected.
4. > $1k, $50-$1k, and <$50 result variants each render the required CTA correctly.
   > **Plans**: TBD

### Phase 4: QA, Security & Strategy Docs

**Goal**: Honest quality pass and entrepreneurial deliverables grounded in real interviews.
**Depends on**: Phase 3
**Requirements**: LEAD-04..05, CON-05..08, FILE-07..14
**Success criteria**:

1. Security review checklist complete (no secrets in repo/bundle, rate limits tested, public report sanitization tested).
2. E2E happy path + fallback path pass locally against production build.
3. All prices re-verified and dates updated.
4. GTM.md, UNIT_ECONOMICS.md, METRICS.md, LANDING_COPY.md written within word limits.
5. CUSTOMER_CONVERSATIONS.md filled from real notes supplied by user (blocker if not available).
   **Plans**: TBD

### Phase 5: Release Verification & Submission Prep

**Goal**: Everything the rubric checks is present, honest, and verified live.
**Depends on**: Phase 4
**Requirements**: DEL-01..04, FILE-01..06, GIT-01..04
**Success criteria**:

1. `git log` distinct days >= 5; CI green on latest commit.
2. README has 3+ screenshots + demo video link; live URL checked.
3. BUILD_LOG.md has Day 1..6 entries in exact format with real hours from user.
4. RETRO.md answers all 5 questions within 150-400 words each.
5. Submission checklist verified; user submits Google Form explicitly.

## Review Checkpoints (per user's process rules)

Stop after each phase for user review. Each report includes: objective, work completed, skills used, files changed, decisions, tests run + results, bugs, blockers, security concerns, requirements done/outstanding, next phase.
