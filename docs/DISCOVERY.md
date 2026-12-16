# Discovery Findings — 2026-12-16 (Phase 0)

## 1. Assignment located and verified

- Source: `https://tinyurl.com/2r459e6n` -> Google Drive PDF, 6 pages, downloaded to `docs/source/credex-assignment.pdf` (460 KB, PDF 1.5).
- Title inside PDF: **"Web Development Intern Assignment — Round 1 | Meterline (fictional company) | Project: LLM Cost Optimizer | 6-day take-home"**.
- Process: Round 1 (6-day build) -> AI-assisted first pass then human review -> Round 2 (~2 days) -> interviews (code walkthrough + one decision discussion).
- Deadline rule: release date + 6 days, 11:59 PM IST. User-provided date: **December 21, 2026**. Today: **December 16, 2026** (6-day window Dec 16-21).
- Submission: **one Google Form response** containing repo URL + deployed URL + root files. Missing item = automatic rejection. **Agent must not submit the form; user does.**

## 2. Critical finding: official brief differs fundamentally from the kickoff prompt

The kickoff prompt described **"SpendLens"**, a SaaS subscription/seat audit tool (Cursor, Copilot, ChatGPT seats, plan tiers). The official PDF describes **Meterline's LLM Cost Optimizer**: a free web app that audits per-token LLM API workloads (requests, token counts, task types, cacheable/batchable shares) and recommends model downgrades, prompt caching, batch pricing, routing, and committed capacity.

Per the user's own rule ("The official PDF overrides every conflicting requirement in this prompt"), **we build the official brief's product**.

| Kickoff prompt (SpendLens)                                                | Official PDF (Meterline)                                                                                              | Resolution                                                                   |
| ------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| SaaS seat/subscription audit (Cursor, Copilot, etc.)                      | LLM API token cost optimizer; 6+ model providers                                                                      | **Official wins** — do not build seat audit                                  |
| AI generates explanation of deterministic results                         | AI used for plain-English workload intake (required); cost math deterministic                                         | **Official wins** — LLM = intake parser; deterministic explanation templates |
| Pages: `/`, `/audit`, `/results/[id]`, `/share/[id]`                      | Same shape useful but routes not mandated                                                                             | Keep similar routes, adapt to workload intake                                |
| Tables: audits, shared_reports, leads, email_deliveries, analytics_events | Real backend required (Supabase/Neon/etc.); schema not mandated                                                       | Adapt schema to workload audits                                              |
| Filenames: DEVLOG.md, REFLECTION.md, ECONOMICS.md, USER_INTERVIEWS.md     | **BUILD_LOG.md, RETRO.md, UNIT_ECONOMICS.md, CUSTOMER_CONVERSATIONS.md**, plus **MODEL_TIERS.md, PRICING_SOURCES.md** | **Official filenames exactly**                                               |
| Suggested "SpendLens" name                                                | "Naming it is part of the test"                                                                                       | Shortlist below; pending selection                                           |
| Deadline Dec 21, 2026                                                     | release + 6 days 11:59 IST                                                                                            | Consistent                                                                   |
| GSD/Superpowers/Matt Pocock skills orchestration                          | Not mentioned in PDF                                                                                                  | Process guidance only; does not alter deliverables                           |

## 3. Official requirement extraction

Full traceable matrix: `docs/REQUIREMENT_MATRIX.md` (45 requirement groups, every row cites PDF page).

### Minimum MVP (all six required)

1. **Workload input**: >= 6 providers (OpenAI, Anthropic, Google Gemini, Mistral, DeepSeek, + >= 1 open-weight hosted), each with flagship/mid/smallest; multi-line workloads; per-line requests/month, avg input/output tokens, task type (6 values), quality requirement (3 values), repeated-prefix share, batchable share; form state persists across reloads.
2. **Plain-English intake (required AI feature)**: free-text -> LLM -> schema-validated structured lines; review/edit with inferred values marked; graceful fallback to manual; full prompts in PROMPTS.md; LLM only for intake, math deterministic.
3. **Cost engine**: per-line current cost; model downgrade within quality tier for task type; prompt caching using real provider cache prices; batch pricing; routing with stated split; committed capacity at flat 20% off list; levers interact, no double-counting, order shown; MODEL_TIERS.md + PRICING_SOURCES.md cite public sources.
4. **Results page**: current monthly, optimised monthly, annual savings; per-line breakdown with one-sentence reason; top-3 model comparison per line; lever contribution chart; >$1,000/mo -> Meterline surfaced prominently; <$50/mo or already efficient -> honest + price-drop signup.
5. **Lead capture + backend + email + abuse protection**: email + optional company/role/spend band; real DB; transactional email with report link; per-IP rate limit on lead form and LLM endpoint; max input length; hard daily LLM spend cap; document cap-hit behavior.
6. **Shareable URL**: unique public URL; email/company stripped; dynamic OG image with savings figure + X card tags; design as growth loop.

### Bonus (only after MVP end to end)

Live spot-check; usage CSV import; price-change alerts; embeddable widget; launch post.

### Technical constraints

- Frontend: React, Next.js, Vue, Svelte, SolidJS, or vanilla (justify in ARCHITECTURE.md). TypeScript strongly preferred.
- No website builders / prebuilt dashboard templates. Tailwind, shadcn/ui, MUI, Mantine, headless primitives allowed.
- **Lighthouse mobile on deployed URL: Performance >= 85, Accessibility >= 90, Best Practices >= 90.**
- No secrets in repo or client bundle; LLM calls server-side.
- **Cost safety: impossible to run up > $5/day on the LLM key.**
- No private dependencies, closed-source libs, hardcoded secrets.
- AI coding tools allowed and expected; disclose in RETRO.md; a one-shot generated codebase is a negative signal.

### Required root files (exact names, plain Markdown)

`README.md`, `ARCHITECTURE.md`, `BUILD_LOG.md`, `RETRO.md`, `TESTS.md`, `.github/workflows/ci.yml`, `PRICING_SOURCES.md`, `MODEL_TIERS.md`, `PROMPTS.md`, `GTM.md` (300-700w), `UNIT_ECONOMICS.md` (300-700w), `CUSTOMER_CONVERSATIONS.md` (3 real conversations, 150-300w each), `LANDING_COPY.md`, `METRICS.md` (200-500w).

### Automatic rejection / failure conditions

- Any missing deliverable item, required file, or wrong filename/format (filtered before human review).
- Deployed URL not reachable.
- **Invented customer conversations = instant rejection.**
- Git history auto-checked: commits on >= 5 distinct calendar days within the 6-day window (`git log --pretty=format:"%ad" --date=short | sort -u | wc -l`).
- Tests: minimum 8, >= 5 cost engine (incl. no-double-count proof), >= 2 LLM-output validation. "We will run them."
- Latest commit must show green CI (lint, type-check, tests).
- Secrets in repo/bundle; >$5/day LLM exposure.

### Rubric (100 pts)

Entrepreneurial thinking 25 | Engineering skills 15 | Thinking 15 | Programming skills 15 | AI judgment 10 | Cost engine quality 10 | Discipline and effort 10.

## 4. Installed skills audit (actual state)

- **GSD**: 70+ `gsd-*` skills present in `~/.free-pi/agent/skills`. However the `gsd_dispatch` tool that these workflows require for subagent roles **is not available in this harness**, so the automated GSD pipeline cannot run end to end. `.planning/*` initialized manually to the GSD template format.
- **Superpowers**: brainstorming, writing-plans, executing-plans, TDD skills, systematic-debugging, code-review skills, worktrees, finishing-a-branch — present.
- **Matt Pocock set**: `grill-me` (delegates to `grilling`), `domain-modeling`, `tdd`, `diagnosing-bugs`, `research`, `implement`, `triage`, `handoff`, `teach`, `retro` — present.
- **Frontend**: `impeccable`, `taste-skill` (skill name `design-taste-frontend`), `animate`, `choreograph`, `gestures`, `fix-layout-shift`, `animation-performance`, `break-ui`, `apple-design`, `prototype`, `pick-ui-library` — present.
- **Testing/docs/review**: `webapp-testing`, `web-artifacts-builder`, `theme-factory`, `writing-for-agents`, `humanizer-blader`, `stop-slop`, `ponytail*`, `coderabbit-*`, `caveman*` — present.
- Not installed / not found by name: nothing from the user's list except the `gsd_dispatch` tool dependency.

## 5. Pricing source probe (live, 2026-12-16)

Raw snapshots: `docs/source/pricing-probes-2026-12-16/`. **Model names in Dec 2026 are newer than training data; nothing below is from memory.**

| Provider                      | Official source fetched                                                                                          | Sample snapshot (per 1M tokens, 2026-12-16)                                                                                                                                                                                                                |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Anthropic                     | anthropic.com/pricing                                                                                            | Fable 5.2 $8/$40 (cache read $0.20, write $10); Opus 5.5 $4/$20 (read $0.20, write $5); Sonnet 5.5 $2/$10 (read $0.10, write $2.50); Haiku 5.5 $0.10/$0.50 <=100K (>100K $0.50/$2.50; cache read $0.01/$0.05, write $0.125/$0.625); batch 50% off          |
| OpenAI                        | platform.openai.com/docs/pricing                                                                                 | gpt-6.3-astra $8/$40 (cached in $0.40); gpt-6.2-sol $2/$10 (cached $0.10); gpt-6.1-terra $1/$5 (cached $0.05); gpt-6-luna $0.10/$0.50 (cached $0.01); batch table present                                                                                  |
| Google Gemini                 | cloud.google.com/vertex-ai/generative-ai/pricing (ai.google.dev/gemini-api/docs/pricing redirected to AI Studio) | Gemini 4 family referenced (gemini-4-neon, gemini-4-carbon, gemini-4-hydrogen); exact per-token prices to extract in Phase 1                                                                                                                               |
| Mistral                       | mistral.ai/pricing                                                                                               | Example on page: Mistral Large $0.5 in / $1.5 out per M tokens; batch discount mentioned; full table to extract in Phase 1                                                                                                                                 |
| DeepSeek                      | api-docs.deepseek.com/quick_start/pricing                                                                        | deepseek-flash (V4.1-Flash-1214): cache hit off-peak $0.003/peak $0.006; cache miss $0.15/$0.30; output $0.60/$1.20. deepseek-v4-pro: hit $0.022/$0.044; miss $0.66/$1.32; output $1.98/$3.96. Peak = 01:00-04:00 & 06:00-10:00 UTC Mon-Fri ex-CN holidays |
| Groq (open-weight hosted)     | console.groq.com/docs/models                                                                                     | openai/gpt-oss-120b $0.33/$0.71; openai/gpt-oss-20b $0.17/$0.36; qwen/qwen3.8-27b $0.80/$4.00; Llama 3.1 8B / 3.3 70B show "Contact Sales" (no published price)                                                                                            |
| Together (open-weight hosted) | together.ai/pricing                                                                                              | Kimi K3.1 Pro $2.00/$10.00 (cached $0.20); DeepSeek V4.1 Flash 1214 $0.24/$0.96 (cached $0.0048); Qwen3.8 Flash $0.15/$0.47; MiniMax M3.1 Flash $0.15/$0.60; Llama 3.x/4.x listed (pricing layout to re-read carefully in Phase 1)                         |

Phase 1 work: extract full tables into a typed pricing catalog with `sourceUrl` + `checkedAt` per price and batch/cache multipliers; re-verify everything on Day 5.

## 6. External services & credentials needed (user-owned)

| Purpose             | Suggested                                          | Env vars                                                                    | Needed by        |
| ------------------- | -------------------------------------------------- | --------------------------------------------------------------------------- | ---------------- |
| LLM intake          | Anthropic (or OpenAI) with hard $5/day spend limit | `ANTHROPIC_API_KEY` (or `OPENAI_API_KEY`)                                   | Phase 2 (Dec 18) |
| Database            | Supabase (Postgres) or Neon                        | `DATABASE_URL` / `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` (server-only) | Phase 2          |
| Transactional email | Resend (free tier) + verified sender               | `RESEND_API_KEY`, `EMAIL_FROM`                                              | Phase 2          |
| Hosting             | Vercel                                             | `VERCEL_TOKEN` (or manual dashboard link)                                   | Phase 3 (Dec 19) |
| Repo                | GitHub public repo                                 | git remote/push rights                                                      | Phase 0-1        |
| Optional            | Custom domain                                      | —                                                                           | not required     |

`.env.example` will contain placeholders only. Optional integrations must not crash the build when unset (AI -> manual fallback; email -> honest "not configured" state).

## 7. Blockers only the user can clear

1. **3 real customer conversations** (10-15 min, people who pay for LLM APIs). Required in CUSTOMER_CONVERSATIONS.md; invented = instant rejection. Questionnaire + recording template will be provided; user schedules and supplies notes.
2. **>= 5 distinct calendar days of commits.** Timestamps cannot be faked. Working real days Dec 16-21 satisfies this; a single-day build cannot.
3. **Real accounts/credentials** listed above.
4. **Real hours per day** for BUILD_LOG.md.
5. **Demo video + 3+ screenshots** of the deployed app (agent can script/guide recording).
6. **Google Form submission** (user only, explicit authorization).

## 8. Product naming

Naming is explicitly part of the test. Working shortlist (conflict check pending):

- **TokenTally** (recommended: says what it does, memorable, brandable)
- PromptBill (clear, slightly generic)
- MeterLens (links to Meterline, but confuses product with parent company)
- TokenAudit (descriptive, likely crowded)
- InferenceBill (technical, narrower)

Status: **superseded 2026-12-16.** A conflict check found an existing product at tokentally.ai, so the product was named **MeterSift** (package `metersift`, metadata, OG images, emails, docs). "Meterline" stays the fictitious client company from the official brief; "LLM Cost Optimizer" is the project name in the brief. The local repo folder is still named `spendlens` for historical reasons; the public GitHub repo should be `metersift`.

## 9. Assumptions log (documented per official "no questions" rule)

- A1: Deadline is Dec 21, 2026 11:59 PM IST; Day 1 = Dec 16 (per user prompt).
- A2: Committed-capacity lever = flat 20% off list price as the brief instructs, applied last (after all other levers) and stated as an assumption, not a verified Meterline quote.
- A3: Routing split will be a stated assumption (e.g., 40% of requests are "easy" and routable to the smallest capable model), shown in UI and documented; chosen to be conservative.
- A4: Prompt caching applies to the repeated-prefix share of input tokens only, priced at each provider's real cache write/read rates; for providers without published cache pricing, lever = 0 for that model and noted.
- A5: Batch applies only to the batchable share with each provider's published batch discount; if a provider publishes no batch pricing, lever = 0 and noted.
- A6: All prices normalised to USD per 1M tokens; DeepSeek peak/off-peak handled with a stated peak-hour fraction assumption or peak pricing for conservatism (decide in Phase 1, document).
- A7: LLM is used strictly for intake parsing; result explanations are deterministic templates (official brief: only mandatory LLM place).
- A8: Nobody logs in. Public report URL uses a high-entropy random public ID; private audit record ID is separate and never exposed publicly.

## 10. Prioritized backlog (rubric-weighted)

P0 (must ship, high rubric weight):

1. Cost engine + pricing catalog + MODEL_TIERS (10 pts cost engine, 15 programming, AI judgment)
2. AI intake with schema validation + fallback + PROMPTS.md (10 pts AI judgment)
3. Results page (headline, per-line, top-3, lever chart, thresholds) (15 programming, design)
4. Lead capture + DB + email + abuse caps (15 engineering)
5. Public share URL + OG image (engineering + growth loop)
6. Entrepreneurial docs: CUSTOMER_CONVERSATIONS (real), GTM, UNIT_ECONOMICS, LANDING_COPY, METRICS (25 pts)
7. Git across 5+ days, CI green, BUILD_LOG, RETRO (discipline 10, thinking 15)
8. Deployment + Lighthouse thresholds + README (15 engineering)

P1 (after MVP works): screenshots/demo video polish, share card design, extra E2E tests.

P2 (bonus only if stable): price-change alerts, CSV import, embeddable widget, launch post, live spot-check.

## 11. Phase 0 remaining work & first implementation milestone

Remaining in Phase 0 (needs user decisions first): design doc, repo scaffold (Next.js + TS strict + Tailwind + Vitest + Playwright + ESLint + CI), `.env.example`, pricing catalog schema, naming conflict check, interview kit.

**First implementation milestone (proposed Phase 1):** "Deterministic cost engine + sourced pricing catalog, TDD, >= 5 engine tests passing including no-double-counting."

## 12. Open questions for the user (only ones that change what gets built)

1. **Cadence** — do we work real days Dec 16-21 (honest 5-day git history + real BUILD_LOG), or does this need to be built in one sitting (which makes GIT-01 impossible honestly)?
2. Which accounts/keys do you already have (Vercel, Supabase/Neon, Resend, Anthropic/OpenAI)?
3. Product name: TokenTally or your pick.
