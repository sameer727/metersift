# Handoff — MeterSift (Meterline LLM Cost Optimizer)

Written: **2026-12-16 (local, UTC+5:30)** after the Google Gemini / Freepi provider pass.
Every claim below was true at that time but may have moved on — check `git status --short`,
`git log --oneline -8`, and `docs/RECOVERY_REPORT.md` before acting.

## What this project is

Credex Web Development Internship Round 1 take-home: **Meterline (fictional company) | LLM Cost
Optimizer**, product named **MeterSift**. Official brief PDF at `docs/source/credex-assignment.pdf`
overrides the kickoff prompt (the kickoff prompt's "SpendLens" SaaS seat audit is out of scope).
Deadline **2026-12-21 23:59 IST**.

## Repository state at handoff

- Branch `main`, remote `origin` = <https://github.com/sameer727/metersift> (public).
  Google/Freepi provider pass committed as `3f31361` and pushed; CI run
  [49807318182](https://github.com/sameer727/metersift/actions/runs/49807318182) **success** on
  `3f31361` (lint, format, typecheck, 191 tests, pricing validation, build). A follow-up
  README/planning docs commit follows; check `git log --oneline -6`.
- Recovery commits: `be6a140` (tooling/QA) and `87b7295` (recovery docs).
- Multi-provider pass: **Google Gemini** (official Interactions REST API + native JSON Schema,
  preferred production provider, recommended model `gemini-4-hydrogen`) and **Freepi**
  (development-only, OpenAI-compatible, `deepseek-v4.1-flash`) added; Anthropic/OpenAI/mock
  preserved. **No financial-engine logic changed.**
- Commit cadence: **20+ commits, all dated 2026-12-16 → 1 of ≥5 required distinct calendar days**
  (never backdate or fake timestamps).
- Status: **PRODUCTION VERIFICATION PENDING**.

## Verified baseline (2026-12-16, local, after provider pass)

| Command                                                       | Result                                                                                                             |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `npm test`                                                    | **19 files, 191 tests passed** (22 new Google/Freepi tests, mocked fetch only)                                     |
| `npx playwright test`                                         | **12 passed** (6 journeys × desktop Chromium + Pixel 7)                                                            |
| `npm run verify`, `npm run format:check`                      | exit 0 (lint, typecheck, tests, pricing validator, production build)                                               |
| `npm run validate:pricing`                                    | `ok: true` (22 models, 7 providers, 1 preview warning, 0 errors)                                                   |
| `npm run qa:layout -- http://127.0.0.1:3000`                  | **exit 0, 22/22 states**, 0 overflow/console/browser/navigation/network failures                                   |
| `npm run smoke:intake -- http://127.0.0.1:3000` (mock server) | exit 0, 5 synthetic cases, `usedMockParser: true`, `liveProviderVerified: false` (not live evidence)               |
| Dev server `/api/health`                                      | `aiProvider: "mock", aiLive: false, databaseLive: false, emailLive: false` — no rotated live key configured        |
| `npm run smoke:supabase`                                      | only `not_configured` (exit 2) and `connection_failed` (exit 1) verified; live `success` path needs a real project |
| `look_at_image`                                               | unavailable on this account; screenshots NOT visually inspected                                                    |

## Provider implementation (new this pass)

- **Google Gemini** — `lib/ai/providers.ts` `createGoogleProvider` calls
  `POST https://generativelanguage.googleapis.com/v1beta/interactions` with `x-goog-api-key`,
  `Api-Revision: 2026-05-20`, `store: false`, `system_instruction`, `input`,
  `generation_config: { max_output_tokens: 1024, thinking_level: "low" }`, and
  `response_format: { type: "text", mime_type: "application/json", schema }`.
  Request JSON Schema mirrors the Zod contract (`buildIntakeResponseJsonSchema`); output is still
  validated by Zod + catalog. Usage normalized (`inputTokens`, `outputTokens = total_output_tokens +
total_thought_tokens`, `thoughtTokens`, `cachedInputTokens`). Safety blocks →
  `content_blocked`; failed/incomplete/non-JSON → `unsupported_response` or `provider_error`.
  Env: `AI_PROVIDER=google`, `GEMINI_API_KEY`, `GEMINI_MODEL` (must be a Google catalog model).
- **Freepi** — `createFreepiProvider` reuses the OpenAI-compatible Chat Completions helper with
  `response_format` omitted (not documented as supported), `temperature: 0`, default base URL
  `https://inference.freepi.ai/v1`, default model `deepseek-v4.1-flash` (confirmed via live
  `GET /v1/models` on 2026-12-16). Dev-only: env readiness is false in production and
  `getLlmProvider()` returns `{provider:null,label:"freepi"}` (no mock fallback). Consent/sponsored
  messages → `unsupported_response`; never auto-accepted. Freepi pricing maps
  `deepseek-v4.1-flash` → catalog `deepseek-flash`; unknown Freepi model → worst-case catalog price.
- **Spend cap** — `resolveIntakeModelLimits` supports google/freepi; reserve includes Google
  response-schema bytes (`intakeStructuredSchemaBytes`); paid standard catalog prices used even on
  Google free tier; 1,024 max output tokens covers thinking + final output per official docs.
- **Honesty** — `IntegrationReadiness.aiMode`: `live` | `demo` | `unavailable`. Configured live
  provider without valid key/model (or Freepi in production) → `ai_not_configured`; UI says AI parser
  unavailable instead of claiming demo parser. Explicit mock stays demo.
- **Privacy** — `store:false`; UI hint and privacy page tell visitors not to enter secrets/credentials/
  emails/confidential details; Google free-tier content may be used to improve Google products (paid
  tier not); Freepi prompts may be stored/trained/sold (dev-only, synthetic data only).
- **Research evidence** — `docs/source/provider-research-2026-12-16.md` (official docs URLs, model
  `gemini-4-hydrogen`, pricing $1.50/$7.50 paid, free-tier availability, thinking/max token rules,
  API-key restrictions, Freepi consent/sponsored terms and live models list).

## What is NOT done (blockers — all user-owned except push)

1. Push provider-pass commits and confirm latest CI green.
2. Rotated Google Gemini key in `.env.local` / Vercel (never pasted into chat); set
   `AI_PROVIDER=google`, `GEMINI_MODEL=gemini-4-hydrogen`; run `npm run smoke:intake -- http://127.0.0.1:3000`
   until `liveProviderVerified: true`; record actual outputs/latency/usage/cost in `PROMPTS.md` and
   `RETRO.md` Q3. (Optional Freepi dev check with synthetic data only.)
3. Supabase project + run `supabase/migrations/0001_init.sql` + `npm run smoke:supabase` → `success`;
   set `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`.
4. Resend key + verified `EMAIL_FROM`; live lead email verification.
5. Vercel deploy with env vars from `docs/PRODUCTION_SETUP.md`; deployed E2E/Lighthouse/security
   checks; deployed screenshots + 3-minute demo video + README URL.
6. Three REAL customer conversations → `CUSTOMER_CONVERSATIONS.md` (currently template).
7. `RETRO.md` real prompt-evolution + self-ratings; `BUILD_LOG.md` real hours + Days 2–6.
8. Commits on ≥4 more distinct calendar days (Dec 17–20 real work; never fake timestamps).
9. Google Form submission — **user only, agent must not submit**.

## Next agent instructions

- Do NOT restart discovery, redo the independent audit, or add optional features while production
  integration is blocked.
- Preserve existing history; no `git reset --hard` / destructive checkout / force push.
- Do NOT touch Freepi auth/credential files or read secret files; never ask the user to paste keys in
  chat — keys go in `.env.local` or Vercel; use `npm run smoke:intake` or `/api/health` to verify
  configuration without exposing values.
- Never mark mocked/unconfigured integrations as live; never fabricate conversations, hours, Lighthouse
  scores, live LLM outputs or timestamps.
- Before claiming completion run the relevant gates: `npm run verify`, `npx playwright test`, and with
  a server `npm run qa:layout -- http://127.0.0.1:3000`.
- On Windows Git Bash, kill port 3000 via `netstat -ano | grep ":3000" | grep LISTEN` then
  `taskkill //PID <pid> //F`. `next dev` generates `AGENTS.md`; it is gitignored.
- Local dev server auto-loads `.env.local`; `npm run smoke:intake` uses only synthetic descriptions.
  `npm run smoke:supabase` is read-only.
- Known non-issues (do not "fix" again): earlier Vite SSR `@/` alias probe error (missing alias in
  ad-hoc probe, not app); Vitest `configLoader` warning fixed by `vitest.config.mts`; `next dev`
  AGENTS.md ignored. Live provider calls were NOT run on 2026-12-16 because `/api/health` reported
  `aiLive:false`.

## Suggested skills for the next session

- `verify-and-stop` — prove acceptance conditions without scope creep.
- `surgical-patch` / `systematic-debugging` / `diagnosing-bugs` — if a live integration fails.
- `handoff` — update this file (and temp copy) before another compaction.
- `gsd-health` — `node ~/.free-pi/agent/gsd-core/bin/gsd-tools.cjs query validate.health`.

## Key files to read first

- `docs/RELEASE_READINESS_REPORT.md` — status, evidence, blockers, submission gate (provider addendum).
- `docs/source/provider-research-2026-12-16.md` — official Gemini/Freepi sources and decisions.
- `docs/PRODUCTION_SETUP.md` — exact env vars and Google/Supabase/Resend/Vercel steps.
- `docs/ASSIGNMENT_COMPLIANCE_AUDIT.md`, `docs/AUDIT_REPORT.md`, `docs/RECOVERY_REPORT.md`.
- `.planning/SUBMISSION_CHECKLIST.md`, `PROMPTS.md`, `TESTS.md`, `ARCHITECTURE.md`.
