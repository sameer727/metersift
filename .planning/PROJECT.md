# Meterline LLM Cost Optimizer — product name: MeterSift

## What This Is

A free, no-login web app that tells teams building on LLM APIs what they spend today, which cheaper models meet their quality needs, which pricing levers they are missing (prompt caching, batch pricing, routing, committed capacity), and their realistic monthly and annual savings. It is the lead-generation asset for Meterline (fictional company in the Credex Web Development Internship Round 1 assignment), which sells committed-use LLM API capacity at a discount.

## Core Value

Engineers and founders trust the savings number. That means every price is sourced, the math is deterministic and correct, levers never double-count, and the tool says "you're already efficient" when that is true.

## Business Context

- **Customer**: engineers, founders, and engineering leads at startups paying for LLM APIs (lead-gen funnel for Meterline).
- **Revenue model**: Meterline converts high-savings report users (>$1,000/mo) into consultation calls and committed-capacity contracts. The app itself is free.
- **Success metric**: qualified, consented optimization leads per month (report -> call booked handoff). See METRICS.md.
- **Assignment deadline**: December 21, 2026, 11:59 PM IST (6-day window Dec 16-21, 2026). Submission is via the official Google Form (user submits, not the agent).

## Requirements

### Validated

(None yet — discovery only)

### Active (from official PDF, `docs/source/credex-assignment.pdf`)

- [ ] Workload input: 6+ providers (OpenAI, Anthropic, Google Gemini, Mistral, DeepSeek, +1 open-weight hosted), flagship/mid/smallest each, multi-line workloads, form persistence
- [ ] Plain-English intake: LLM -> schema-validated structured lines, editable with inferred fields marked, graceful fallback to manual
- [ ] Deterministic cost engine: current cost, downgrade, caching, batch, routing, committed capacity (20% off), no double-counting
- [ ] Results page: headline numbers, per-line breakdown, top-3 model comparison, lever contribution chart, honest thresholds (>$1k Meterline, <$50 honest + price-drop signup)
- [ ] Lead capture + real backend + transactional email + abuse protection (per-IP rate limit, max input length, hard daily LLM spend cap <= $5/day)
- [ ] Shareable public report: unique URL, PII stripped, dynamic OG image + X card tags
- [ ] Required root files: README.md, ARCHITECTURE.md, BUILD_LOG.md, RETRO.md, TESTS.md, .github/workflows/ci.yml, PRICING_SOURCES.md, MODEL_TIERS.md, PROMPTS.md, GTM.md, UNIT_ECONOMICS.md, CUSTOMER_CONVERSATIONS.md, LANDING_COPY.md, METRICS.md
- [ ] Git history: commits on >= 5 distinct calendar days; Conventional Commits; green CI on latest commit

### Out of Scope

- The "SpendLens" seat/subscription audit product described in the user's kickoff prompt — **conflicts with the official PDF, which overrides it**. Do not build seat-audit features.
- Bonus features (live spot-check, CSV import, price-change alerts, embeddable widget, launch post) — only after MVP works end to end.
- Login/accounts, team dashboards, microservices, vector DBs, agent frameworks.

## Context

- Official brief: https://tinyurl.com/2r459e6n -> Google Drive PDF, saved locally at `docs/source/credex-assignment.pdf`.
- Full requirement traceability: `docs/REQUIREMENT_MATRIX.md`.
- Discovery findings, conflicts, skills audit, credentials: `docs/DISCOVERY.md`.
- Pricing MUST be re-verified live as of submission week (Dec 16-21, 2026). Model names in Dec 2026 differ substantially from pre-2025 training data (e.g., Anthropic Fable 5.2 / Opus 5.5 / Sonnet 5.5 / Haiku 5.5; OpenAI GPT-6.x family; Gemini 4 family; DeepSeek V4.1). Raw snapshots: `docs/source/pricing-probes-2026-12-16/`.
- Grading rubric weights: Entrepreneurial thinking 25, Engineering 15, Thinking 15, Programming 15, AI judgment 10, Cost engine 10, Discipline 10.

## Constraints

- Frontend: React/Next.js/Vue/Svelte/Solid/vanilla (justify in ARCHITECTURE.md). TypeScript strongly preferred.
- No website builders or prebuilt dashboard templates. No secrets in repo or client bundle. LLM calls server-side only.
- Lighthouse mobile on deployed URL: Performance >= 85, Accessibility >= 90, Best Practices >= 90.
- Hard cap: a visitor cannot run up more than $5/day on the LLM key.
- Required root filenames and formats are not optional; missing items = auto rejection.
- CUSTOMER_CONVERSATIONS.md must contain 3 REAL conversations. Never fabricate participants, quotes, or findings.

## Key Decisions

| Decision                                                                                | Rationale                                                                                                                                                                                                                             | Status               |
| --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------- |
| Follow official PDF over kickoff prompt spec                                            | User instruction + PDF is source of truth; products differ fundamentally                                                                                                                                                              | Accepted             |
| Next.js + TypeScript strict (proposed)                                                  | Official allows; fits server routes + SSR + Vercel; justify in ARCHITECTURE.md                                                                                                                                                        | Pending user confirm |
| LLM used only for plain-English intake; deterministic templates for result explanations | Official brief: LLM "only place you must use" = intake; math deterministic; keeps cost bounded                                                                                                                                        | Pending user confirm |
| Product name **MeterSift**                                                              | "Naming it is part of the test"; TokenTally conflicted with an existing product (tokentally.ai), so MeterSift was chosen and swept through code, metadata, email and docs. Meterline remains the fictitious client brand in the brief | Accepted 2026-12-16  |
