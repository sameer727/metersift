# Requirement Traceability Matrix — Meterline LLM Cost Optimizer

**Source of truth:** official Credex Web Development Internship Round 1 PDF, 6 pages, saved at `docs/source/credex-assignment.pdf`.
**Extracted:** 2026-12-16. Page numbers below refer to the PDF footer page numbers (PDF p1 = printed Page 1).
**Rule:** official PDF overrides conflicting requirements from the kickoff prompt (SpendLens spec).
**Status reconciled 2026-12-16 evening** against production evidence in `docs/PRODUCTION_VERIFICATION_2026-12-16.md` and `docs/evidence/`. "Done" means verified by a real run; user-owned and calendar-day items are marked explicitly.

Column key — `Phase`: roadmap day-phase responsible. `Status`: Pending / In progress / Done / N/A.

## A. Deliverables (DEL)

| ID     | Requirement                                                                                         | PDF page | Phase            | Status                                                                               |
| ------ | --------------------------------------------------------------------------------------------------- | -------- | ---------------- | ------------------------------------------------------------------------------------ |
| DEL-01 | Submit one Google Form response containing all listed items; anything missing = automatic rejection | p1, p4   | 5 (user submits) | Blocked on user (form submission before 2026-12-21 23:59 IST; agent must not submit) |
| DEL-02 | Public GitHub repo URL containing all deliverable content                                           | p4       | 5                | Done — https://github.com/sameer727/metersift (public)                               |
| DEL-03 | Live deployed URL (Vercel/Netlify/Cloudflare Pages/Render/Fly.io); reachable when reviewers open it | p4       | 3, verified 5    | Done — https://metersift.vercel.app reachable (HTTP 200, verified 2026-12-16)        |
| DEL-04 | Required files at repo root, exact filenames, plain Markdown                                        | p4       | 5                | Done — all root files present with exact names (see FILE section)                    |
| DEL-05 | No questions during the week; make reasonable assumptions, record in BUILD_LOG.md                   | p7       | All              | Done — assumptions recorded in docs/DISCOVERY.md §9 + docs                           |

## B. Core product flow (FLOW)

| ID      | Requirement                                                                                                                                       | PDF page | Phase           | Status                                                                      |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------------- | -------- | --------------- | --------------------------------------------------------------------------- |
| FLOW-01 | Free web app with a product name; naming is part of the test                                                                                      | p1, p2   | 0-1             | Done — MeterSift, naming conflict check documented                          |
| FLOW-02 | End-to-end: cold visitor -> describe LLM workload -> instant cost breakdown -> save report via email; high-savings users offered a Meterline call | p2       | 2-3             | Done — live E2E 12/12 on production (docs/evidence/prod-e2e-2026-12-16.txt) |
| FLOW-03 | No login; email asked only after the user has seen results                                                                                        | p2       | 2-3             | Done — email asked after results only (lead form on results page)           |
| FLOW-04 | Works as lead-generation asset for Meterline (teams with large, inefficient workloads)                                                            | p2       | 3, docs Phase 4 | Done — results page + lead capture live; GTM/UNIT_ECONOMICS written         |

## C. MVP 1 — Workload input (IN)

| ID    | Requirement                                                                                                                                                                                                                           | PDF page | Phase             | Status                                                              |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- | ----------------- | ------------------------------------------------------------------- |
| IN-01 | Support current models from >= 6 providers as of submission week: OpenAI, Anthropic, Google (Gemini), Mistral, DeepSeek, and >= 1 open-weight model served by a hosted provider (e.g., Llama on Groq/Together)                        | p2       | 1 (catalog), 2    | Done — 23 models / 7 providers (catalog 2026.12.16.2)               |
| IN-02 | Within each provider include flagship, mid-tier, and smallest model                                                                                                                                                                   | p2       | 1                 | Done — flagship/mid/smallest per provider in catalog                |
| IN-03 | A workload can have several lines (e.g., chat on Model A + nightly summarisation on Model B)                                                                                                                                          | p2       | 2                 | Done — multi-line workload (E2E covered)                            |
| IN-04 | Per line collect: current provider and model; requests/month; average input tokens and output tokens per request; task type; quality requirement; share of input that is a repeated prefix; share of requests that can wait up to 24h | p2       | 2                 | Done — per-line fields incl. repeated prefix + 24h deferrable share |
| IN-05 | Task type values: chat, classification/extraction, summarisation, code generation, RAG/Q&A, agentic/multi-step                                                                                                                        | p2       | 1 (types), 2 (UI) | Done — 6 task types implemented                                     |
| IN-06 | Quality requirement values: "must stay frontier", "good enough is fine", "cheapest that works"                                                                                                                                        | p2       | 1-2               | Done — 3 quality requirement values implemented                     |
| IN-07 | Form state must persist across page reloads                                                                                                                                                                                           | p2       | 2                 | Done — draft persistence (E2E covered)                              |

## D. MVP 2 — Plain-English intake, required AI feature (AI)

| ID    | Requirement                                                                                                                             | PDF page | Phase | Status                                                                                 |
| ----- | --------------------------------------------------------------------------------------------------------------------------------------- | -------- | ----- | -------------------------------------------------------------------------------------- |
| AI-01 | Text box where user describes workload in their own words                                                                               | p2       | 2     | Done — plain-English text box on /audit                                                |
| AI-02 | Use an LLM to turn description into structured workload lines; use structured/JSON output; validate against schema in code              | p2       | 2     | Done — Gemini 3.1 Flash-Lite structured output + Zod validation (production smoke 5/5) |
| AI-03 | Show extracted fields for review and editing before any cost is calculated; mark which values were inferred                             | p2       | 2     | Done — editable lines with inferred badges                                             |
| AI-04 | If LLM call fails, times out, or returns invalid data: fall back to manual form with clear message; tool still works with AI turned off | p2       | 2     | Done — honest fallback; E2E covers fallback path                                       |
| AI-05 | Put full prompt(s) in PROMPTS.md                                                                                                        | p2       | 2     | Done — PROMPTS.md with live experiment log                                             |
| AI-06 | LLM is used only for intake; cost calculation and recommendations are deterministic code                                                | p2       | 1-2   | Done — LLM only parses; engine deterministic BigInt                                    |

## E. MVP 3 — Cost engine (CE)

| ID    | Requirement                                                                                                                                    | PDF page | Phase          | Status                                                                     |
| ----- | ---------------------------------------------------------------------------------------------------------------------------------------------- | -------- | -------------- | -------------------------------------------------------------------------- |
| CE-01 | For each workload line, calculate current monthly cost from published per-token prices                                                         | p3       | 1              | Done — micro-USD engine + hand-calculated tests                            |
| CE-02 | Model downgrade: cheapest models whose quality tier meets the user's requirement for that task type                                            | p3       | 1              | Done — quality-tier downgrade lever + tests                                |
| CE-03 | Prompt caching: savings if repeated prefix were cached, using each provider's real cache pricing                                               | p3       | 1              | Done — provider cache pricing lever + tests                                |
| CE-04 | Batch pricing: savings on the share of traffic that can wait up to 24h (provider batch rates)                                                  | p3       | 1              | Done — batch pricing lever + tests                                         |
| CE-05 | Routing: savings if a share of easy requests went to a small model and the rest stayed on current; state assumed split and why                 | p3       | 1              | Done — routing lever with stated split + tests                             |
| CE-06 | Committed capacity: what Meterline discount adds; assume flat 20% off list price and say so                                                    | p3       | 1              | Done — flat 20% committed lever, labelled assumption                       |
| CE-07 | Levers interact; do not double-count; show order in which levers are applied and why                                                           | p3       | 1              | Done — fixed order + no-double-counting tests (docs/AUDIT_REPORT.md fix #) |
| CE-08 | Group models into quality tiers per task type in MODEL_TIERS.md; back each placement with public benchmark, leaderboard, or provider docs link | p3       | 1              | Done — MODEL_TIERS.md with sources + judgment notes                        |
| CE-09 | Every price traces to an official pricing page listed in PRICING_SOURCES.md                                                                    | p3       | 1, re-verify 4 | Done — PRICING_SOURCES.md, validator green 2026-12-16                      |
| CE-10 | Recommendations must be defensible (no "Model X is better" without a reason)                                                                   | p3       | 1              | Done — per-line reasons + top-3 trade-offs                                 |

## F. MVP 4 — Results page (RES)

| ID     | Requirement                                                                                                                                  | PDF page | Phase | Status                                                           |
| ------ | -------------------------------------------------------------------------------------------------------------------------------------------- | -------- | ----- | ---------------------------------------------------------------- |
| RES-01 | Headline numbers, big and clear: current monthly spend, optimised monthly spend, annual savings                                              | p3       | 3     | Done — headline numbers on results page                          |
| RES-02 | Per-line breakdown: current model and cost -> recommended change -> savings, with a one-sentence reason                                      | p3       | 3     | Done — per-line breakdown with reasons                           |
| RES-03 | Comparison of top three model options per line: price, quality tier, trade-off                                                               | p3       | 3     | Done — top-3 comparison incl. tier + trade-off                   |
| RES-04 | Chart showing how much each lever (downgrade, caching, batch, routing) contributes                                                           | p3       | 3     | Done — hand-built lever contribution chart                       |
| RES-05 | Savings > $1,000/month: surface Meterline prominently as the way to capture more                                                             | p3       | 3     | Done — >$1,000 Meterline block implemented                       |
| RES-06 | Savings < $50/month or already-efficient setup: say so honestly, do not invent savings, offer "tell me when prices drop for my stack" signup | p4       | 3     | Done — honest low-savings state implemented                      |
| RES-07 | Visual quality matters; results page is what people screenshot and share                                                                     | p4       | 3-4   | Done pending human visual review (agent vision tool unavailable) |

## G. MVP 5 — Lead capture, storage, abuse protection (LEAD)

| ID      | Requirement                                                                                                                                                        | PDF page | Phase     | Status                                                                                                          |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------- | --------- | --------------------------------------------------------------------------------------------------------------- |
| LEAD-01 | Email capture with optional company name, role, and monthly LLM spend band                                                                                         | p4       | 3         | Done — email + optional company/role/spend band                                                                 |
| LEAD-02 | Stored in a real backend (Supabase, Firebase, Cloudflare D1, Neon, or own Postgres)                                                                                | p4       | 2         | Done — Supabase Postgres, RLS, live 29/29                                                                       |
| LEAD-03 | Transactional email (Resend, Postmark, or SES free tier) with a link to the report                                                                                 | p4       | 2         | Done with limitation — Resend live; test sender reaches account owner only (no verified domain, none purchased) |
| LEAD-04 | Abuse protection on lead form and LLM endpoint: rate limiting per IP, max input length, hard daily spend cap on LLM key (cost safety: impossible to exceed $5/day) | p4       | 2         | Done — rate limits + $5/day cap verified live (atomicity test)                                                  |
| LEAD-05 | Document abuse-protection choices and what happens when cap is hit                                                                                                 | p4       | 2, docs 4 | Done — documented in ARCHITECTURE.md / PRODUCTION_SETUP.md                                                      |

## H. MVP 6 — Shareable result URL (SHARE)

| ID       | Requirement                                                                            | PDF page | Phase         | Status                                                        |
| -------- | -------------------------------------------------------------------------------------- | -------- | ------------- | ------------------------------------------------------------- |
| SHARE-01 | Each report gets a unique public URL                                                   | p4       | 2             | Done — unique public share URLs live                          |
| SHARE-02 | Email and company name stripped from public version; models, volumes, savings shown    | p4       | 2, security 4 | Done — PII stripped + sanitize tests                          |
| SHARE-03 | Dynamically generated Open Graph image showing the savings figure; Twitter/X card tags | p4       | 2-3           | Done — dynamic OG + X card images (Lighthouse-verified route) |
| SHARE-04 | Designed as a growth loop                                                              | p4       | 3             | Done — growth loop documented (GTM.md)                        |

## I. Bonus — only after MVP works end to end (BON)

| ID     | Requirement                                                                                          | PDF page | Phase    | Status      |
| ------ | ---------------------------------------------------------------------------------------------------- | -------- | -------- | ----------- |
| BON-01 | Live spot-check: user pastes one prompt, sees current vs recommended model answer; cap usage tightly | p4       | post-MVP | Not started |
| BON-02 | Usage import: upload OpenAI or Anthropic usage CSV to fill form                                      | (p4-p5)  | post-MVP | Not started |
| BON-03 | Price-change alerts: re-run saved reports when prices change, email affected users                   | p4       | post-MVP | Not started |
| BON-04 | Embeddable `<script>` widget for bloggers                                                            | p4       | post-MVP | Not started |
| BON-05 | Launch post: short blog post or X thread announcing the tool                                         | p4       | post-MVP | Not started |

## J. Technical constraints (CON)

| ID     | Requirement                                                                                                               | PDF page | Phase           | Status                                                                               |
| ------ | ------------------------------------------------------------------------------------------------------------------------- | -------- | --------------- | ------------------------------------------------------------------------------------ |
| CON-01 | Frontend: React, Next.js, Vue, Svelte, SolidJS, or vanilla; justify choice in ARCHITECTURE.md                             | p4       | 0 (decision), 1 | Done — Next.js 16 justified in ARCHITECTURE.md                                       |
| CON-02 | TypeScript strongly preferred (if JS, explain why)                                                                        | p4       | 0-1             | Done — TypeScript strict                                                             |
| CON-03 | No website builders (Wix/Webflow/Framer/Bubble), no prebuilt dashboard templates; Tailwind/shadcn/MUI/Mantine/headless OK | p4       | 1-4             | Done — Tailwind + hand-built components, no builders/templates                       |
| CON-04 | Lighthouse mobile on deployed URL: Performance >= 85, Accessibility >= 90, Best Practices >= 90                           | p4       | 3, recheck 4    | Done — deployed Lighthouse mobile 96–100 Perf, 100 A11y/BP (docs/lighthouse/)        |
| CON-05 | No secrets in repo or client bundle; LLM calls go through server/serverless function                                      | p4       | 2-4             | Done — server-only env; client bundle scanned, 0 leaks                               |
| CON-06 | Cost safety: impossible for a visitor to run up > $5/day on the LLM key                                                   | p4       | 2               | Done — per-call reservation + atomic ledger, live concurrency test                   |
| CON-07 | No private dependencies, closed-source libraries, hardcoded secrets                                                       | p7       | all             | Done — public deps only; no secrets committed                                        |
| CON-08 | AI coding tools allowed/expected; disclose in RETRO.md; one-shot generated codebase is a negative signal                  | p7       | daily           | Done — AI use disclosed (RETRO.md, docs/SKILL_LOG.md); iterative build, not one-shot |

## K. Required files (FILE)

| ID      | File                        | Required content                                                                                                                                                                                                                                                                                                                                                   | Phase               | Status                                                                                   |
| ------- | --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------- | ---------------------------------------------------------------------------------------- |
| FILE-01 | `README.md`                 | 2-3 sentences what/who; 3+ screenshots and demo video link; quick start (install, run locally, deploy, env vars); "Decisions" section with 5 trade-offs; link to deployed URL                                                                                                                                                                                      | 5                   | Done — screenshots (13 deployed) + demo video in repo; human visual review pending       |
| FILE-02 | `ARCHITECTURE.md`           | Mermaid or ASCII system diagram; data flow plain-English input -> final report; why chosen stack; how LLM cost + latency are bounded; what changes to handle 10,000 reports/day                                                                                                                                                                                    | 5 (draft earlier)   | Done — diagram, data flow, stack rationale, cost/latency bounds, 10k/day section         |
| FILE-03 | `BUILD_LOG.md`              | One entry per day for all 6 days, exact format (`## Day N -- YYYY-MM-DD`, Hours worked, Shipped today, Learned, Stuck on, Tomorrow); honest hours; day off = 0 hours + one-line reason                                                                                                                                                                             | daily, final 5      | In progress — Day 1 real; Days 2–6 need genuine work Dec 17–20; real hours user-supplied |
| FILE-04 | `RETRO.md`                  | 5 questions, 150-400 words each: hardest bug; decision reversed; intake prompt evolution with a breaking input; AI coding tool usage incl. a time they were wrong; self-rating 1-10 on discipline, code quality, design sense, problem-solving, product thinking + one sentence each                                                                               | 5                   | In progress — Q3 factual draft done; author-voice rewrite + self-ratings user-owned      |
| FILE-05 | `TESTS.md`                  | Every automated test: file name, what it covers, how to run; minimum 8 tests: >= 5 cost engine (incl. one proving levers not double-counted), >= 2 validating LLM output; must run                                                                                                                                                                                 | 5 (kept current)    | Done — TESTS.md lists 19 files / 192 tests; CI runs them                                 |
| FILE-06 | `.github/workflows/ci.yml`  | Runs lint, type-check, tests on every push to main; latest commit shows green checks                                                                                                                                                                                                                                                                               | 0-1                 | Done — CI green on latest commit (run 49841301127)                                       |
| FILE-07 | `PRICING_SOURCES.md`        | Every price with official URL and date checked; format: per provider, `<model>: input $X / output $Y per 1M tokens -- URL -- checked YYYY-MM-DD` plus prompt caching write/read lines                                                                                                                                                                              | 1, re-verify 4      | Done — every price with URL + checked date; validator green                              |
| FILE-08 | `MODEL_TIERS.md`            | Quality tiers per task type, source for each placement, note where judgment was used                                                                                                                                                                                                                                                                               | 1                   | Done — tiers with sources + judgment notes                                               |
| FILE-09 | `PROMPTS.md`                | Full LLM prompts and output schema, why written that way, what was tried that did not work                                                                                                                                                                                                                                                                         | 2                   | Done — prompts + schema + failures log                                                   |
| FILE-10 | `GTM.md`                    | 300-700 words: exact target user (job title + company stage); the moment they need the tool (what just happened, what they search); where they spend time online (communities, newsletters, Discord, X lists); concrete first-100-users-in-30-days plan with no paid budget; one distribution channel only Meterline could use; what good week-1 numbers look like | 4-5                 | Done — 690 words within 300–700                                                          |
| FILE-11 | `UNIT_ECONOMICS.md`         | 300-700 words: worth of a converted customer (margin + contract assumptions); CAC per channel in GTM; conversion rates needed report -> call booked -> paying customer; what must be true for $1M ARR in 18 months; show the math                                                                                                                                  | 4-5                 | Done — 690 words within 300–700                                                          |
| FILE-12 | `CUSTOMER_CONVERSATIONS.md` | 3 REAL conversations (10-15 min each) with people who pay for LLM APIs; each 150-300 words: name/initials, role, company stage, approx monthly LLM spend, 3+ direct quotes, most surprising thing, what it changed in the product. Invented = instant rejection                                                                                                    | 4-5 (user-supplied) | Blocked on user — template only; 3 REAL conversations required; never invent             |
| FILE-13 | `LANDING_COPY.md`           | Hero headline <= 10 words; subheadline <= 25 words; primary CTA; social proof block (mocked OK if labeled); FAQ with 5 real questions including "Is my data stored?" and "How accurate is this?"                                                                                                                                                                   | 3-4                 | Done — hero/subheadline/CTA/social-proof-labelled/FAQ                                    |
| FILE-14 | `METRICS.md`                | 200-500 words: North Star metric and why; 3 input metrics; what to instrument first; what number would change direction; must fit a lead-gen tool used a few times a year (not DAU)                                                                                                                                                                                | 4-5                 | Done — 459 words within 200–500                                                          |

## L. Git & CI (GIT)

| ID     | Requirement                                                                                                                                        | PDF page | Phase | Status                                                                      |
| ------ | -------------------------------------------------------------------------------------------------------------------------------------------------- | -------- | ----- | --------------------------------------------------------------------------- |
| GIT-01 | Commits on >= 5 distinct calendar days within the 6-day window (auto-checked via `git log --pretty=format:"%ad" --date=short \| sort -u \| wc -l`) | p7       | daily | In progress — 3/5 distinct days (2026-12-16, 17, 18); Dec 19–20 still ahead |
| GIT-02 | Conventional Commits preferred (feat, fix, docs, refactor, test, chore); meaningful messages, no "update"/"wip"                                    | p7       | daily | In progress — Conventional Commits used; keep meaningful messages           |
| GIT-03 | BUILD_LOG.md compared against git history                                                                                                          | p5, p7   | daily | In progress — BUILD_LOG Day 1 written; compared at final gate               |
| GIT-04 | Latest commit must show green CI checks                                                                                                            | p5, p7   | daily | Done — CI success on 8a650c4 (latest main)                                  |

## M. Evaluation rubric (RUB) — prioritization weights

| ID     | Dimension                | Weight | What scores well                                                                                 | Phase focus |
| ------ | ------------------------ | ------ | ------------------------------------------------------------------------------------------------ | ----------- |
| RUB-01 | Entrepreneurial thinking | 25     | GTM, unit economics, customer conversations, landing copy, metrics showing real founder thinking | 4-5         |
| RUB-02 | Engineering skills       | 15     | Clean git history, green CI, 8+ working tests, working deployment, accessibility                 | all         |
| RUB-03 | Thinking                 | 15     | Depth in ARCHITECTURE, specific RETRO answers, non-trivial Decisions section                     | 4-5         |
| RUB-04 | Programming skills       | 15     | Readable code, good types and abstractions, no bugs on main path                                 | 1-3         |
| RUB-05 | AI judgment              | 10     | Reliable intake with schema validation, graceful fallback, bounded cost, AI kept out of math     | 2           |
| RUB-06 | Cost engine quality      | 10     | Engineer managing an LLM budget reads reasoning and agrees                                       | 1           |
| RUB-07 | Discipline and effort    | 10     | 6 dated build-log entries, commits on 5+ days, all six MVP features polished                     | all         |

## N. Automatic rejection / hard failure conditions

| Condition                                                         | Source | Guard                                   |
| ----------------------------------------------------------------- | ------ | --------------------------------------- |
| Any deliverable item missing                                      | p4     | Phase 5 checklist                       |
| Root filename or format wrong                                     | p1, p4 | Phase 5 checklist                       |
| Deployed URL unreachable                                          | p4     | Smoke test Day 4-6                      |
| Invented customer conversations                                   | p6     | Only user-supplied real notes           |
| < 5 distinct commit days                                          | p7     | Daily commits on real days              |
| Tests < 8 or cost-engine < 5 or LLM-validation < 2, or tests fail | p5     | CI gate                                 |
| CI not green on latest commit                                     | p5, p7 | CI required check                       |
| Secrets in repo or client bundle                                  | p4, p7 | `.gitignore`, scanning, server-only env |
| Visitor can exceed $5/day LLM spend                               | p4     | Hard cap at provider + app-level budget |
| Lighthouse mobile below 85/90/90                                  | p4     | Measured on deployed URL Day 4          |

## O. Coverage summary

- Requirement groups extracted: 45 (DEL 5, FLOW 4, IN 7, AI 6, CE 10, RES 7, LEAD 5, SHARE 4, BON 5, CON 8, FILE 14, GIT 4, RUB 7; bonus excluded from MVP count).
- Mapped to phases: 100%. Unmapped: 0.
- Conflicts with kickoff prompt resolved in favour of official PDF (see `docs/DISCOVERY.md` §2).
