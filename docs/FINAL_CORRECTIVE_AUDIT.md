# Final corrective audit — 2026-12-18

This session existed because an independent inspection found that earlier completion reports did
not survive contact with the live deployment. Every defect below was reproduced against
production before it was touched, and re-checked against production after the fix.

Starting point: branch `main` at `b7981ec`, clean except for **five modified files that had never
been committed** — the direct cause of the first two defects.

Ending state: `main` at `47bec55`, working tree clean, CI green
(<https://github.com/sameer727/metersift/actions/runs/50320056833>), and the production
deployment re-verified after the push: layout gate 24/24 with zero violations, breakpoint sweep
63/63, demo share 200 with the narrated figures, OG image 200.

---

## Defect 1 — duplicate `<h1>` on `/example` (reported fixed; still live)

**Reproduced:** `curl https://metersift.vercel.app/example | grep -c '<h1'` → `2`.
Headings: "What a finished report looks like" _and_ the embedded report's own
"There is meaningful room to cut this bill…".

**Root cause:** `PublicReportView` hard-coded an `<h1>` for its headline, so the example page —
which already has a page-level `<h1>` — rendered two. The fix existed only as an uncommitted edit
in the working tree (`components/share/PublicReportView.tsx`, `app/example/page.tsx`). "Fixed" was
reported on the basis of the file contents on disk, not the deployed HTML.

**Fix:** `PublicReportView` takes a `headingLevel` prop (`"h1" | "h2"`, default `"h1"`). The share
page keeps `h1` (it is the page's only heading at that level); `/example` passes `h2`, so the
outline is `h1` page title → `h2` report headline → `h2` sections → `h3` line items.

**Verified:** production `<h1>` count is now `1`, and the enforced layout gate reports
`h1Violations=0, headingSkips=0` across 24 states.

## Defect 2 — undersized checkboxes on `/feedback` (reported fixed; still live)

**Reproduced:** the layout gate reported 27 pointer targets under 24×24 px on production; the
questionnaire's checkboxes rendered as `h-4 w-4` (16 px) and had been raised to `h-5 w-5` (20 px)
in the uncommitted edit — still under the WCAG 2.2 SC 2.5.8 minimum, and the file's own comment
claimed otherwise.

**Root cause:** same as defect 1 (never committed), plus a measurement error: a 20 px box inside a
label was treated as satisfying a 24 px requirement. The label _is_ clickable, but only its text
box was counted, not the row.

**Fix:** 24 px boxes (`h-6 w-6`) inside padded rows (`min-h-9 py-1.5`, `gap-2.5`) for all five
checkbox sites; standalone text links and `<summary>` disclosures get `py-1` (24 px tall).

**Verified:** measured as the union of control + associated label — 0 violations on production
across 24 states and 63 width/page combinations (320→1920 px).

## Defect 3 — the layout audit measured but never failed

**Root cause:** `scripts/qa-layout.mjs` collected `smallTargetCount` and `h1Count`, printed them,
and left them out of the `ok` expression. A run with 27 undersized targets exited 0. This is why
defect 2 could survive any number of "audited" claims.

**Fix:** the run now fails on `h1Count != 1`, on a skipped heading level, and on any target under
24×24 px. Measurement is label-aware: the effective target is the **union** of the control and its
associated label (a `for=`-linked caption is not the hit area; a wrapping label is). Two exemptions
are allowed and recorded per run: visually-hidden skip links, but only after the script focuses
them and proves they grow ≥ 24 px; and inline prose links, the documented SC 2.5.8 exception.

**Verified both directions:** against unpatched production it failed with `h1Violations=2,
targetViolations=27`; against patched production it passes `24/24` with zeros. A gate that cannot
fail is not a gate.

## Defect 4 — the demo showed a URL that served a different report

**Reproduced:** the video shows `$18,000 → $85`; `/share/ksrohsuHCdfFlefo` served
`$1,280 → $13.44`. The previous session had made the link resolve by re-pointing an unrelated
audit's `public_id` at the ID in the video — a 200 that was wrong.

**Root cause:** the demonstrated workload was never persisted, and the "fix" moved an identifier
instead of the artefact.

**Fix:** extracted the workload from the recording, reproduced it in the engine (which returned the
video's figures exactly, proving the fault was the record and not the maths), created a genuine
audit and share through the production API, and re-recorded the whole demo so the on-screen URL is
that share. Full arithmetic in `docs/DEMO_INTEGRITY_REPORT.md`.

**Verified:** `/share/oDLcztLq1D1zybFL` serves `$18,000 / $85 / $17,915 / $214,980`, one `<h1>`, and
an OG card with the same figures.

## Defect 5 — the form prefill count was wrong

**Reproduced:** the sheet claimed "16 answers prefilled"; the URL actually carries **9** `entry.`
parameters, and its own companion table listed 14 fields still to complete (9 + 14 = 23 questions,
which reconciles).

**Fix:** rebuilt the matrix from the form's `FB_PUBLIC_LOAD_DATA_` payload — all 23 questions with
entry IDs, prefilled status, proposed answer, evidence source and owner-confirmation flag
(kept privately, outside this repository, since it lists personal fields). Prefill
regenerated with the correct day count.

## Defect 6 — an em dash in the video became `??`

**Root cause:** `narration.json` was read with the platform default encoding (cp1252 on Windows), so
a UTF-8 em dash decoded into replacement characters and was burned into a caption.

**Fix:** explicit `encoding="utf-8"` on every read; the caption pipeline checks the SRT for
non-ASCII bytes and refuses to render if any survive.

## Defect 7 — the email promise was stronger than the capability

**Measured:** a lead submitted through the live API to a non-owner address returns
`emailStatus: "failed"`, and the delivery row records `Resend returned HTTP 422`. The sender is
`@resend.dev`, Resend's test sender, and the API key is send-only (`/domains` → 401), so
third-party delivery is impossible by configuration.

**Fix:** the results page now says delivery is best-effort while the sending domain is in test mode
and that the report stays available at its URL either way; the demo narration was re-synthesized to
say the same. The existing failure state already told a visitor to bookmark the report.

## Defect 8 — nothing prevented the 2026-12-17 secret exposure recurring

**Fix:** `scripts/scan-secrets.mjs` fails on tracked browser-profile paths, credential-store files,
env files and provider key shapes; wired into CI, `npm run verify`, and a pre-commit hook.
Browser automation profiles were moved out of the repository entirely. See
`docs/SECURITY_REMEDIATION.md`.

---

## Test results

| Command                                        | Result                                         |
| ---------------------------------------------- | ---------------------------------------------- |
| `npm run format:check`                         | pass                                           |
| `npm run lint`                                 | pass (0 warnings)                              |
| `npm run typecheck`                            | pass                                           |
| `npm test`                                     | **210 passed / 210**, 21 files                 |
| `npx playwright test`                          | **18 passed** (9 journeys × desktop + Pixel 7) |
| `npm run validate:pricing`                     | `ok: true`, 23 models / 7 providers            |
| `npm run scan:secrets`                         | clean, 221 tracked files                       |
| `npm run build`                                | pass                                           |
| `npm run qa:layout` (production)               | **PASS 24/24** states, 0 violations            |
| `node scripts/qa-breakpoints.mjs` (production) | **PASS 63/63** (9 widths × 7 pages)            |
| `npm audit --omit=dev`                         | 0 vulnerabilities                              |
| Lighthouse `/` desktop                         | 100 / 100 / 100 / 100                          |
| Lighthouse public share mobile                 | 99 / 100 / 100 / 100                           |

Test-count discipline: 208 existing + 2 new whole-catalog recomputation tests = 210. The two e2e
regressions for the heading and target-size defects are new behaviour, not padding.

## Independent recomputation of the cost engine

A from-scratch implementation (BigInt tokens, one explicit half-up rounding, catalog prices only)
matches `runAudit` for **every non-deprecated model across seven workload shapes**: zero requests,
one request, input-heavy, output-heavy, enterprise volume, and the per-line token cap. The demo
workload's lever chain is re-derived by hand: `$125.00 → $106.25 → $85.00`. Levers never sum to
more or less than the total; optimised never exceeds current; no aggregate leaves safe-integer
range. Zero requests, zero tokens and an empty workload list are all handled without `NaN`.

## Requirement status

| Requirement                                            | Status                                                        |
| ------------------------------------------------------ | ------------------------------------------------------------- |
| Brief's product, deterministic engine, sourced pricing | VERIFIED                                                      |
| Plain-English AI intake with validation and spend cap  | VERIFIED (live, 5/5 smoke)                                    |
| Public share reports, sanitized, OG cards              | FIXED AND VERIFIED                                            |
| Demo video accuracy and integrity                      | FIXED AND VERIFIED                                            |
| Exactly one `h1`, semantic heading order               | FIXED AND VERIFIED                                            |
| WCAG 2.2 target size on every control                  | FIXED AND VERIFIED                                            |
| Responsive 320→1920 px without overflow                | VERIFIED                                                      |
| CI green, production deployed from that commit         | VERIFIED                                                      |
| Automated secret/profile protection                    | FIXED AND VERIFIED                                            |
| Email delivery to external customers                   | BLOCKED (provider test sender; documented, honest UI)         |
| 3 × 10–15 min customer conversations                   | NOT STARTED (no channel can reach a non-owner recipient)      |
| 5 distinct commit days                                 | PARTIALLY COMPLETE (3: Dec 16, 17, 18)                        |
| Build log with real hours                              | PARTIALLY COMPLETE (agent time recorded; owner hours blank)   |
| RETRO self-ratings in the author's voice               | PARTIALLY COMPLETE (proposed with evidence; owner to confirm) |
| Google Form submitted                                  | BLOCKED (owner sign-in; 9/23 prefilled, 14 owner facts)       |

## What is still not true

- The three customer conversations do not exist. They cannot be created from this environment:
  gmail.send is refused at token time for the available credentials, Resend cannot deliver to
  anyone but the account owner, and scripted Google sign-in is blocked server-side.
- Owner hours and self-ratings are blank on purpose.
- GitHub's retention of the 2026-12-17 objects is not verifiable from here.
- Vercel's commit badge was not read directly; the deployed commit is inferred from the served
  HTML changing exactly as the commit intends.
