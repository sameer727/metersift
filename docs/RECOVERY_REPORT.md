# Recovery Report

Date: **2026-12-16** (local, UTC+5:30). Scope: recover after Freepi connectivity interruptions / context compaction and stabilize the repository without restarting the project or redoing the entire independent audit.

## 1. Start-of-recovery project state

| Item                    | Observed                                                                                                                                                                                                                              |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Working tree            | **Clean** (`git status --short` empty; `git diff` empty) — no uncommitted work was lost and none needed preserving                                                                                                                    |
| Branch / remote         | `main`; **no remote configured**                                                                                                                                                                                                      |
| Last verified commit    | `d17f0d1` `docs: add release readiness report with blockers and submission gate`                                                                                                                                                      |
| Commit count / dates    | 16 commits, **all dated 2026-12-16** → **1 of ≥5 required distinct calendar days**                                                                                                                                                    |
| Node / npm              | Node `v24.18.0`, npm `11.4.2`                                                                                                                                                                                                         |
| Key tool versions       | Vite `8.4.4`, Vitest `5.1.2`, TypeScript `5.9.3`, Next `16.5.2`, `@vitejs/plugin-react` `6.3.1`, rolldown `1.5.0` (esbuild not installed)                                                                                             |
| Planning docs inspected | `.planning/STATE.md`, `ROADMAP.md`, `SUBMISSION_CHECKLIST.md`, `config.json`; `docs/AUDIT_REPORT.md`, `SKILL_LOG.md`, `REQUIREMENT_MATRIX.md`, `ASSIGNMENT_COMPLIANCE_AUDIT.md`, `RELEASE_READINESS_REPORT.md`, `PRODUCTION_SETUP.md` |

Tasks completed **before** the interruption (preserved): the independent review pass committed as `a0ef917`…`d17f0d1` — engine fixes (negative cache savings, sequential lever chain, token-overflow cap), per-call $5/day spend reservation with fail-closed production rule, adversarial intake tests and demo-parser id fixes, pricing availability flags + machine validator, migration `service_role` grant, read-only Supabase smoke script, JSON/same-origin CSRF hardening + CSP/COOP headers, results simulator + sourced price table, compliance audit, production setup, entrepreneurial audit, outreach messages, flagged templates for customer conversations and retro.

Incomplete at recovery start (same as `docs/RELEASE_READINESS_REPORT.md`): external credentials/deployment, public GitHub repo + CI, live LLM/Resend/Supabase verification, 3 real customer conversations, RETRO self-ratings/prompt evolution, real BUILD_LOG hours + Days 2–6, ≥4 more commit days, Google Form (user only).

## 2. Failed command / warning: Vitest `configLoader: 'native'`

### Complete output captured

Command: `npx vitest run tests/unit/config/env.test.ts` (smallest failing-warning repro; **exit code 0**, 5 tests passed).

```
(!) Your Vite config uses features that are unsupported by `configLoader: 'native'`, which is planned to become the default in a future major version of Vite:
  - ESM syntax in a file loaded as CommonJS (vitest.config.ts:1:1). Use a `.mjs` extension or set `"type": "module"` in the closest package.json
Set `VITE_CONFIG_NATIVE_IGNORE_WARNING=true` to suppress this warning.
```

### Root cause

- Vite 8.4.4's config loader treated `vitest.config.ts` as CommonJS because root `package.json` has no `"type": "module"`; the file used ESM `import` syntax, triggering the compatibility warning.
- **Not related to any failing test**: the same command exited 0 with 5/5 tests passing; the full suite was also green (169 tests). It was a configuration interop warning, not a test failure.

### Fix (narrowest layer)

- Replaced `vitest.config.ts` with **`vitest.config.mts`** (explicit ESM TypeScript config). Replaced `__dirname` (undefined in ESM) with `path.dirname(fileURLToPath(import.meta.url))` for the `@` alias. No dependency upgrades, no `"type": "module"` switch (which could affect Next/PostCSS/ESLint config loading).
- Related defect found during inspection: `package.json` had a **duplicate `"vite": "8.4.4"` key** in `devDependencies` (introduced by an earlier edit/commit `06a05ca`). Removed the duplicate line; `package-lock.json` unchanged (no dependency change).

### Proof

- `npx vitest run tests/unit/config/env.test.ts > out 2> err` → exit 0, **stderr empty** (warning gone), 5 passed; alias resolution still works because the test imports `@/lib/config/env`.
- Full `npm test`: 17 files / 169 tests passed, no config warning.

## 3. Unsuccessful file modification: `tests/unit/security/http.test.ts`

- Read the actual current file and checked Git: working tree clean, no partial edits; `git diff c2d1dcd HEAD -- tests/unit/security/http.test.ts` empty.
- The intended regression test **is already present and committed** in `c2d1dcd`: it asserts `readJsonBody` accepts a request whose `request.url` is `http://localhost:3000` while `Host`/`Origin` are `https://metersift.example` (Next.js normalises `request.url`, so the CSRF same-origin check must compare the `Host` header).
- Earlier failed `edit` attempts happened only because Prettier had reformatted the expected text; the follow-up edit landed and was committed. **No corrective patch was needed** — re-applying anything would have duplicated or broken the test.
- Verified: `npx vitest run tests/unit/security/http.test.ts` → **4 passed**. Related E2E browser flows (12 passed) exercise real Origin/Host headers.

## 4. Invalid layout audit result (`states 0`)

### Observed evidence

An ad-hoc command from the previous session parsed the audit JSON looking for `states`/`pages` keys and printed `states 0, overflow 0, consoleErrors 0, pageErrors 0, failedRequests 0`. The script itself actually emitted a **different key (`results`)** with 18 entries. So the zero was produced by the inspection snippet, but it exposed real weaknesses: `scripts/qa-layout.mjs` had **no summary counts, no expected-state total, no warnings/failed-navigation handling, no health preflight, and always exited 0** (even if zero pages were audited), and a navigation error would throw before emitting JSON.

### Fix

Rewrote `scripts/qa-layout.mjs` (commit `be6a140`) to be a real gate:

- Explicit **expected states**: 11 screens × 2 viewports (desktop 1280×900, mobile 390×844) = **22 renders**. Screens: landing, audit step 1, audit step 2 (parsed), audit step 3 (review), results, share, example, methodology, privacy, **not-found (intentional HTTP 404 with heading check)**, **audit fallback (mocked structured intake failure showing the fallback UI)**.
- **Preflight** `GET <base>/api/health` with 10s timeout; unreachable server or bad base URL → JSON summary with `expectedStates: 22`, `inspectedStates: 0`, explicit failed navigation and **exit 1** (plus human message to start the server or pass the URL).
- Per-state try/catch records **failed navigations** (`NavigationError`: timeout, no response, unexpected status) separately from **failed states** (DOM/action timeouts).
- Collects and prints `summary`: `expectedStates`, `inspectedStates`, `missingStates`, `failedNavigations`, `failedStates`, `horizontalOverflow` + `overflowStates`, `consoleErrors`, `expected404ConsoleErrors`, `browserErrors` (page errors), `unexpectedNetworkFailures` (HTTP status ≥400 excluding favicon and the intentional 404 sentinel URL, plus `requestfailed` excluding aborted navigations), `smallTargets` (reported, not a gate), `ok/status`.
- Exit code 0 **only** when every expected state was inspected and there are zero overflow elements, console errors, browser errors, failed navigations/states and unexpected network failures. **Zero inspected states always exits 1.**
- The intentional 404 state produces one Chromium console message ("Failed to load resource ... status of 404") per viewport; it is tracked separately as `expected404ConsoleErrors` (2) instead of being hidden or treated as a real failure.
- Browser-launch failure and outer runner exceptions also emit a fail summary and exit 1. No Windows-specific paths are used; base URL is normalized for trailing slashes.

### Reproduction evidence

| Scenario                                                         | Command                                            | Result                                                                                                                                                                                                                                            |
| ---------------------------------------------------------------- | -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Server not running                                               | `node scripts/qa-layout.mjs`                       | **exit 1**; `inspectedStates: 0 / expectedStates: 22`; `failedNavigations: [{state:"preflight", error:"Cannot reach http://127.0.0.1:3000: fetch failed..."}]`                                                                                    |
| Local production build running (`AI_PROVIDER=mock`, local store) | `node scripts/qa-layout.mjs http://127.0.0.1:3000` | **exit 0**; `22/22 states inspected`; `horizontalOverflow: 0`; `consoleErrors: 0`; `browserErrors: 0`; `failedNavigations: 0`; `failedStates: 0`; `unexpectedNetworkFailures: 0`; `expected404ConsoleErrors: 2`; `smallTargets: 181` (not gating) |
| Normal npm script                                                | `npm run qa:layout -- http://127.0.0.1:3000`       | added `qa:layout` script in `package.json`                                                                                                                                                                                                        |

Added states are real routes/behaviours (existing `app/not-found.tsx` and `IntakePanel` fallback), so this restores and exceeds the previously claimed layout coverage (now **22 inspected renders**).

## 5. SSR module evaluation error

### Complete error captured

Ad-hoc probe from the previous session (reproduced in this recovery):

```
Error when evaluating SSR module /lib/ai/limits.ts: Cannot find module '@/lib/pricing/catalog' imported from 'C:/Users/Lenovo/spendlens/lib/ai/limits.ts'
    at fetchModule (file:///.../vite/dist/node/chunks/node.js:37062:32)
    ...
Error: Cannot find module '@/lib/pricing/catalog' imported from 'C:/Users/Lenovo/spendlens/lib/ai/limits.ts'
    at fetchModule ...
```

### Root cause

- The probe was `node --input-type=module -e "import { createServer } from 'vite'; createServer({ configFile: false }); ssrLoadModule('/lib/ai/limits.ts')"`. With `configFile: false`, Vite had no `resolve.alias` and **does not apply tsconfig `paths`** (`@/*`) by default, so the `@/lib/pricing/catalog` import in `lib/ai/limits.ts` could not resolve. Vite's SSR runner surfaced it as "Error when evaluating SSR module".
- **Not an application defect:** Next.js resolves `@/*` via `tsconfig.json` (`moduleResolution: "bundler"`, `paths`), the production build succeeds, `tsc --noEmit` succeeds, Vitest resolves the alias via `vitest.config.mts`, and the shipped CLI script `scripts/validate-pricing.mjs` loads only modules with **relative imports** (`lib/pricing/catalog.ts`, `lib/pricing/validate-catalog.ts`) with `configFile: false` and works (`npm run validate:pricing` exit 0). No server-only/browser-only API or environment initialization issue was involved; the module graph at fault was only the ad-hoc probe.
- Verification that the app resolution path works: `tests/independent/spend-cap.test.ts` imports `@/lib/ai/limits` (passes), `tests/unit/pricing/validator.test.ts` loads validator/catalog (passes), `npm run validate:pricing` → `ok: true`.
- **No application code change and no new regression test were needed** because no application defect exists; existing tests cover both resolution paths. Future ad-hoc probes should load `vitest.config.mts` (or pass the alias) instead of `configFile: false` when importing `@/`-aliased modules.

## 6. GSD health / planning state

`node ~/.free-pi/agent/gsd-core/bin/gsd-tools.cjs query validate.health` initially returned `degraded` with warnings:

- `W008` `workflow.nyquist_validation` absent (repairable)
- `W016` `workflow.ai_integration_phase` absent (repairable)
- `W006` Phase 1 and Phase 2 in ROADMAP but no directory on disk (non-repairable; phases are maintained inline in `ROADMAP.md`/`STATE.md`)
- `W019` `.planning/SUBMISSION_CHECKLIST.md` is not a canonical GSD artifact (intentional project checklist)
- plus stderr warning about unknown config key `project_root`

Actions: ran `validate.health --repair` (added `nyquist_validation: true`, `ai_integration_phase: true`), removed the ignored `project_root` key. Remaining `degraded` warnings are W006 and W019 only, documented as intentional. `config-get workflow.use_worktrees --raw` empty and `inspect-dispatch-isolation --raw` = `none`, so W025 did not fire. `.planning/STATE.md` rewritten to reflect the recovered state; `.planning/HANDOFF.md` added (plus a temp-directory copy per the `handoff` skill); `docs/AUDIT_REPORT.md`, `TESTS.md`, `docs/screenshots/INDEX.md`, `docs/RELEASE_READINESS_REPORT.md`, `.planning/SUBMISSION_CHECKLIST.md`, `docs/SKILL_LOG.md` updated for the recovered commands/counts.

## 7. Verified baseline after fixes

| Gate                         | Command                                            | Actual result                                                                        |
| ---------------------------- | -------------------------------------------------- | ------------------------------------------------------------------------------------ |
| Unit/integration/independent | `npm test`                                         | **17 files, 169 tests passed** (was 99 before review pass; no tests removed)         |
| Focused CSRF test            | `npx vitest run tests/unit/security/http.test.ts`  | **4 passed**                                                                         |
| Lint                         | `npm run lint`                                     | exit 0                                                                               |
| Typecheck                    | `npm run typecheck`                                | exit 0                                                                               |
| Format                       | `npm run format:check`                             | exit 0 after formatting `scripts/qa-layout.mjs` (only formatting change)             |
| Pricing validator            | `npm run validate:pricing`                         | exit 0, `ok: true`, 22 models / 7 providers / 1 preview warning / 0 errors           |
| Production build             | `npm run build`                                    | exit 0                                                                               |
| Browser E2E                  | `npx playwright test`                              | **12 passed** (6 journeys × chromium + mobile-chromium)                              |
| Layout audit                 | `node scripts/qa-layout.mjs http://127.0.0.1:3000` | **exit 0, 22/22 inspected**, all failure counters 0 (2 expected 404 console entries) |
| Layout audit negative        | `node scripts/qa-layout.mjs` (no server)           | **exit 1, 0/22 inspected**                                                           |
| Full verify                  | `npm run verify`                                   | run after commits; see final response / `.data/verify` logs                          |
| Supabase smoke               | `npm run smoke:supabase`                           | only `not_configured`/`connection_failed` exercised; live path still blocked         |

Counts increased legitimately versus the old baseline (99 → 169 Vitest; 10 → 12 Playwright; 18 → 22 layout renders; 10 files → 17 files). No tests were deleted or skipped.

## 8. Remaining audit tasks and blockers (unchanged priority order)

1. **Official assignment compliance:** see `docs/ASSIGNMENT_COMPLIANCE_AUDIT.md`; mandatory blockers remain: real `CUSTOMER_CONVERSATIONS.md` (currently template), `RETRO.md` Q3/self-ratings, `BUILD_LOG.md` real hours + Days 2–6, deployed URL/video/screenshots, GitHub repo + CI, Google Form.
2. **Financial engine:** verified; no open defect.
3. **Pricing catalog:** verified + machine-validated; re-run `npm run validate:pricing` after any price edit.
4. **Hard daily LLM spend cap:** app logic verified (10 cap tests); provider-console limit and live Supabase ledger still require credentials.
5. **Database authorization:** migration reviewed, explicit `service_role` grant added; live `smoke:supabase` success path still requires a real Supabase project.
6. **Public report privacy:** sanitization tests + E2E pass; deployed share/OG check pending deployment.
7. **Production deployment preparation:** `docs/PRODUCTION_SETUP.md` complete; actual Vercel deploy/Supabase/LLM/Resend live verification pending user credentials. `look_at_image` remains unavailable — screenshots not visually inspected.

## 9. Next executable task

Follow `.planning/HANDOFF.md` "Next agent instructions": with user credentials, push to public GitHub and confirm CI, run Supabase migration + `npm run smoke:supabase` to `success`, configure LLM key/model/console limit and run live prompt experiments, verify Resend, deploy to Vercel, run deployed checks, then complete real conversations/RETRO/BUILD_LOG and let the user submit the Google Form. Without credentials, the only safe local work left is human review of screenshots and filling `RETRO.md`/`BUILD_LOG.md` from real activity — no new features.
