# Requirements: LLM Cost Optimizer (Meterline)

**Defined:** 2026-12-16
**Last updated:** 2026-12-16 — Phase 4 quality gates complete: security audit fixes, Lighthouse local scores, docs (ARCHITECTURE, TESTS, GTM, UNIT_ECONOMICS, METRICS, LANDING_COPY, README draft)
**Source of truth:** `docs/source/credex-assignment.pdf` (official Credex Round 1 brief, 6 pages)
**Core Value:** Trustworthy, defensible savings numbers computed deterministically and sourced from official pricing.
**Deadline:** 2026-12-21 23:59 IST. Window: Dec 16-21 (6 days).

Status values: `Pending` | `In progress` | `Done` | `N/A`

## Workload Input (IN) — MVP 1

- [x] **IN-01**: Support >= 6 providers as of submission week: OpenAI, Anthropic, Google (Gemini), Mistral, DeepSeek, and >= 1 open-weight model on a hosted provider (e.g., Groq/Together). Phase 1-2.
- [x] **IN-02**: Each provider has flagship, mid-tier, and smallest model in the catalog. Phase 1-2.
- [x] **IN-03**: A workload can have multiple lines. Phase 2.
- [x] **IN-04**: Per line collect: provider+model, requests/month, avg input tokens, avg output tokens, task type, quality requirement, repeated-prefix share, batchable share (<=24h). Phase 2.
- [x] **IN-05**: Task type enum: chat, classification/extraction, summarisation, code generation, RAG/Q&A, agentic/multi-step. Phase 2.
- [x] **IN-06**: Quality requirement enum: must stay frontier | good enough is fine | cheapest that works. Phase 2.
- [x] **IN-07**: Form state persists across page reloads. Phase 2.

## Plain-English Intake (AI) — MVP 2 (required AI feature)

- [x] **AI-01**: Free-text workload description textbox. Phase 2.
- [x] **AI-02**: LLM converts description -> structured workload lines; JSON output validated against schema in code. Phase 2.
- [x] **AI-03**: Extracted fields shown for review/edit BEFORE any cost calculation; inferred values marked. Phase 2.
- [x] **AI-04**: LLM failure/timeout/invalid output -> fall back to manual form with clear message; tool works with AI off. Phase 2.
- [x] **AI-05**: Full prompts documented in PROMPTS.md. Phase 2.
- [x] **AI-06**: LLM used ONLY for intake; cost calculation and recommendations are deterministic code. Phase 1-2.

## Cost Engine (CE) — MVP 3

- [x] **CE-01**: Per line, current monthly cost from published per-token prices. Phase 1.
- [x] **CE-02**: Model downgrade: cheapest models whose quality tier meets the requirement for that task type. Phase 1.
- [x] **CE-03**: Prompt caching savings using each provider's real cache pricing (write/read). Phase 1.
- [x] **CE-04**: Batch pricing savings on the batchable share of requests. Phase 1.
- [x] **CE-05**: Routing savings: assumed share of easy requests to small model, rest on current; split stated and justified. Phase 1.
- [x] **CE-06**: Committed capacity: flat 20% off list price (Meterline assumption), clearly stated. Phase 1.
- [x] **CE-07**: Levers interact; NO double-counting; lever application order shown and justified. Phase 1.
- [x] **CE-08**: Quality tiers per task type in MODEL_TIERS.md, each placement backed by public benchmark/leaderboard/provider docs. Phase 1-2.
- [x] **CE-09**: Every price traces to an official pricing URL + checked date in PRICING_SOURCES.md. Phase 1, re-verified Phase 4.
- [x] **CE-10**: Recommendations defensible to an engineer who manages an LLM budget. Phase 1.

## Results Page (RES) — MVP 4

- [x] **RES-01**: Headline: current monthly spend, optimised monthly spend, annual savings. Phase 3.
- [x] **RES-02**: Per-line breakdown: current model+cost -> recommended change -> savings, one-sentence reason. Phase 3.
- [x] **RES-03**: Top 3 model options per line comparison: price, quality tier, trade-off. Phase 3.
- [x] **RES-04**: Chart of each lever's contribution (downgrade, caching, batch, routing). Phase 3.
- [x] **RES-05**: Savings > $1,000/month: surface Meterline prominently. Phase 3.
- [x] **RES-06**: Savings < $50/month or already efficient: say so honestly, no invented savings, offer price-drop signup. Phase 3.
- [x] **RES-07**: Visual quality sufficient to be screenshotted/shared. Phase 3-4.

## Lead Capture & Abuse Protection (LEAD) — MVP 5

- [x] **LEAD-01**: Email capture with optional company name, role, monthly LLM spend band. Phase 3.
- [x] **LEAD-02**: Stored in real backend (Supabase/Neon/own Postgres/etc.). Phase 3.
- [ ] **LEAD-03**: Transactional email (Resend/Postmark/SES) with link to report. Phase 3. (Adapter + status handling implemented & unit-tested; live delivery pending Resend credential.)
- [x] **LEAD-04**: Abuse protection: per-IP rate limit on lead form + LLM endpoint, max input length, hard daily LLM spend cap (<= $5/day). Phase 3.
- [ ] **LEAD-05**: Document abuse choices + what happens when cap is hit. Phase 3.

## Shareable Result URL (SHARE) — MVP 6

- [x] **SHARE-01**: Unique public URL per report. Phase 3.
- [x] **SHARE-02**: Email and company name stripped from public version; models, volumes, savings shown. Phase 3.
- [x] **SHARE-03**: Dynamic Open Graph image showing savings figure + Twitter/X card tags. Phase 3-4.
- [x] **SHARE-04**: Designed as a growth loop. Phase 3.

## Constraints (CON)

- [x] **CON-01**: Frontend from allowed list; choice justified in ARCHITECTURE.md.
- [x] **CON-02**: TypeScript (strongly preferred).
- [x] **CON-03**: No website builders/prebuilt dashboard templates.
- [ ] **CON-04**: Lighthouse mobile on deployed URL: Performance >= 85, Accessibility >= 90, Best Practices >= 90.
- [x] **CON-05**: No secrets in repo or client bundle; LLM calls server-side only.
- [x] **CON-06**: Visitor cannot run up > $5/day on LLM key.
- [ ] **CON-07**: No private deps, closed-source libs, or hardcoded secrets.
- [ ] **CON-08**: AI tools disclosed in RETRO.md; no one-shot generated codebase.

## Deliverables & Required Files (FILE)

- [ ] **DEL-01**: One Google Form response containing all items (user submits; agent must not submit).
- [ ] **DEL-02**: Public GitHub repo URL containing all deliverables.
- [ ] **DEL-03**: Live reachable deployed URL (Vercel/Netlify/Cloudflare Pages/Render/Fly.io).
- [ ] **DEL-04**: All required files at repo root, exact names, plain Markdown.
- [ ] **DEL-05**: Ambiguities resolved by reasonable assumptions recorded in BUILD_LOG.md.
- [ ] **FILE-01**: (draft complete; deployed URL, demo video link and deployed screenshots pending) README.md — 2-3 sentences what/who; 3+ screenshots + demo video link; quick start (install/run/deploy/env vars); "Decisions" with 5 trade-offs; deployed URL.
- [x] **FILE-02**: ARCHITECTURE.md — Mermaid/ASCII diagram; data flow plain-English -> report; stack why; how LLM cost+latency bounded; what changes for 10,000 reports/day.
- [ ] **FILE-03**: BUILD_LOG.md — one entry per day for all 6 days, exact format, honest hours.
- [ ] **FILE-04**: (drafted only after Day 6; real reflections required) RETRO.md — 5 questions, 150-400 words each.
- [x] **FILE-05**: TESTS.md — every test: file, covers, how to run. >= 8 tests: >= 5 cost engine (incl. no double-count proof), >= 2 LLM-output validation.
- [x] **FILE-06**: .github/workflows/ci.yml — lint, type-check, tests on every push to main; latest commit green.
- [x] **FILE-07**: PRICING_SOURCES.md — every price, official URL, date checked, required section format, incl. prompt caching prices.
- [x] **FILE-08**: MODEL_TIERS.md — quality tiers per task type, source per placement, judgment notes. (Done for Phase 1; re-check at Day 5.)
- [ ] **FILE-09**: PROMPTS.md — full prompts, output schema, design rationale, what didn't work.
- [x] **FILE-10**: GTM.md — 300-700 words, 6 required elements.
- [x] **FILE-11**: UNIT_ECONOMICS.md — 300-700 words, customer value, CAC per channel, required conversion rates, $1M ARR math.
- [ ] **FILE-12**: CUSTOMER_CONVERSATIONS.md — 3 REAL conversations, 150-300 words each, required fields. USER-SUPPLIED ONLY.
- [x] **FILE-13**: LANDING_COPY.md — headline <= 10 words, subheadline <= 25 words, CTA, mocked-labeled social proof, 5 FAQs incl. "Is my data stored?" and "How accurate is this?".
- [x] **FILE-14**: METRICS.md — 200-500 words: North Star + why, 3 input metrics, instrument first, change-direction number.

## Git & CI (GIT)

- [ ] **GIT-01**: Commits on >= 5 distinct calendar days within Dec 16-21 (auto-checked).
- [ ] **GIT-02**: Conventional Commits, meaningful messages.
- [ ] **GIT-03**: BUILD_LOG.md matches git history.
- [ ] **GIT-04**: Latest commit shows green CI checks.

## Bonus (only after MVP end-to-end)

- **BON-01**: Live spot-check (one prompt, current vs recommended model output, tightly capped)
- **BON-02**: Usage CSV import (OpenAI/Anthropic console export)
- **BON-03**: Price-change alerts via re-run + email
- **BON-04**: Embeddable `<script>` widget
- **BON-05**: Launch post (blog or X thread)

## Out of Scope (from kickoff prompt, overridden by official PDF)

- SpendLens SaaS seat/subscription audit (Cursor/Copilot/ChatGPT seats, unused seats, plan tiers) — official brief is an LLM API token cost optimizer.
- AI-generated narrative explaining deterministic audit results — official brief requires LLM for intake only; deterministic templates for explanations. Optional later if budget allows.
- Login/accounts (explicitly no login required).
- Microservices, Redis, Docker orchestration, vector DBs, agent frameworks.

## Traceability

| Requirement  | Phase                                                       | Status                                                                       |
| ------------ | ----------------------------------------------------------- | ---------------------------------------------------------------------------- |
| IN-01..07    | Phase 2 (catalog Phase 1)                                   | Done                                                                         |
| AI-01..06    | Phase 2                                                     | Done (live-provider check pending key)                                       |
| CE-01..10    | Phase 1 (sources/tiers finalize Phase 2, re-verify Phase 4) | Done (re-verify Phase 4)                                                     |
| RES-01..07   | Phase 3 (polish Phase 4)                                    | Done (visual polish Phase 4)                                                 |
| LEAD-01..05  | Phase 3                                                     | 01/02/04 done; 03 adapter done, live send pending Resend key; 05 doc pending |
| SHARE-01..04 | Phase 3 (OG polish Phase 4)                                 | Done (deployed OG check Phase 4)                                             |
| CON-01..08   | All phases (verified Phase 4-5)                             | 01/02/03/05/06 done; 04 Lighthouse + 07/08 Phase 5                           |
| FILE-01..14  | Demonstrable Phase 5; drafted incrementally                 | Pending                                                                      |
| GIT-01..04   | Daily; verified Phase 5                                     | Pending                                                                      |
| BON-01..05   | Post-MVP only                                               | Not started                                                                  |

**Coverage:** 45 in-scope requirement groups mapped to phases. 0 unmapped.

---

_Requirements defined: 2026-12-16 from official PDF_
