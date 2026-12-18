# Build Log

Format required by the official brief: one entry per day for all 6 days.
Hours must be real hours supplied by the author. Do not pad.
Detailed evidence for the summaries below is in DEVLOG.md and the dated files under docs/.

## Reconstructed timeline

This timeline is reconstructed from commit timestamps and dated evidence files in the repo. The windows below are agent execution windows. They show when work was produced and committed. They are not my personal working hours. My personal hours are recorded separately in each day entry and are blank until I confirm them.

| Calendar day      | Commits | First to last commit, IST | Main work in that window                                                                                              |
| ----------------- | ------: | ------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| 2026-12-16, Day 1 |      32 | 12:09 to 23:02            | Brief check, scaffold, pricing catalog, cost engine, API hardening, first deploy, first demo                          |
| 2026-12-17, Day 2 |      16 | 00:22 to 20:08            | Model deprecation handling, retention, feedback channel, test isolation, visual QA, cleanup                           |
| 2026-12-18, Day 3 |      8+ | 19:10 to 22:35+           | Heading and target-size fix, demo repair, secret scanner, savings percentage fix, form and docs corrections, outreach |

Supporting timestamps outside git: `.data/` evidence files for each day (build logs, Lighthouse
JSON, smoke output, screenshots) run from 12:13 on the 16th through the evening of the 18th, and
the Vercel deployment for each push followed within one to three minutes.

Distinct commit days: **3 of 5** as of 2026-12-18. The remaining days are not complete yet.
Detailed session evidence is kept in DEVLOG.md and the dated files under docs/, so the day entries
below stay in the brief's one-entry-per-day format without duplicating those records.

## Day 1 -- 2026-12-16

**Personal hours worked:** [blank, to be filled by me]
**Agent execution window:** Commit sessions span 12:09 to 23:02 IST, with gaps between sessions. This is not a personal hours claim.
**Shipped today:** I checked the official brief and found it was not the SaaS seat audit described in the first prompt. The real brief was Meterline's LLM Cost Optimizer, so I dropped the seat-audit scope and rebuilt the plan around per-token API workloads. The app was scaffolded with Next.js, TypeScript, Tailwind, Vitest, Playwright and CI. A source-cited pricing catalog for 7 providers and a deterministic cost engine with integer micro-USD maths were built, with downgrade, prompt caching, batch, routing and committed capacity applied in a fixed order. An independent review then found two engine problems: caching could look like a saving when it was not cheaper, and lever savings were not adding up to the total because they were not all measured against the remaining cost. Both were fixed and covered with hand-calculated and property-based tests. The product was renamed MeterSift after name checks. Later the same day the app was deployed, with live checks for the intake provider, database and email path recorded in the production verification notes. The demo video was recorded from the live flow with AI-generated narration, disclosed in the README.
**Learned:** The source brief matters more than the first prompt. Current model names and prices cannot be trusted from memory, so each price needs a source and a checked date. Live provider behaviour also differed from the docs and mocks, especially around model availability, schema limits and thinking tokens.
**Stuck on:** Three real customer conversations, my confirmed personal hours, a verified sending domain for arbitrary email recipients, a consultation booking URL, and the final form submission.
**Tomorrow:** Re-check prices and production behaviour, continue customer research preparation, and keep the build log honest about what is still missing.

## Day 2 -- 2026-12-17

**Personal hours worked:** [blank, to be filled by me]
**Agent execution window:** Commits span 00:22 to 20:08 IST across separate sessions. This is not a personal hours claim.
**Shipped today:** Prices for the main providers were rechecked against official pages. One model, Gemini 4 Argon, had been deprecated, so the catalog gained a deprecated state, the engine stopped recommending deprecated models, and the methodology page explained the change. A feedback page and API route were added after the external form route was blocked by OAuth scope limits. Database retention was implemented with a scheduled cleanup job, and a permissions issue found during live checking was fixed by revoking public execute access. Synthetic test records were cleaned from production. A test isolation bug was also fixed: local end-to-end tests had been able to write to the production database because test credentials were not fully blanked. Visual QA found a share-card alignment problem and demo caption problems, which were measured and fixed. The same review also dismissed some reported layout defects after DOM and pixel checks showed they were not real.
**Learned:** A catalog needs availability states, not only prices, because a model can be deprecated during the build week. Test tools can create false alarms when they misread an API error shape. A visual model report is a hypothesis until it is measured.
**Stuck on:** No customer conversations have happened yet, and no feedback responses had arrived. Personal hours and final retro confirmation are still mine to supply.
**Tomorrow:** Recheck the deployed app, fix anything found by independent inspection, and keep customer outreach preparation separate from claimed validation.

## Day 3 -- 2026-12-18

**Personal hours worked:** [blank, to be filled by me]
**Agent execution window:** Commits span 19:10 to 21:46 IST. This is not a personal hours claim.
**Shipped today:** An independent inspection found that two defects reported as fixed were still live. The edits had not been committed and deployed, so the live site still had the old markup. The heading structure and small pointer targets were fixed properly, and the layout audit was changed so it fails the run on a wrong heading count, a skipped heading level or a target under 24 by 24 pixels. Before the fix the gate failed against production. After deployment it passed 24 of 24 layout states. The demo was also repaired: the share link shown in the video resolved, but it showed a different workload from the one narrated. A real audit and share link were created for the demonstrated workload, the page and share card were checked, and the demo was re-recorded so the on-screen link matches the numbers. Caption timing and placement were measured rather than assumed. The public savings percentage was corrected so a non-zero optimised cost no longer rounds up to 100 percent. It now reads "Up to 99.5% lower (estimate)" for that report. Later in the evening the demo narration was rebuilt because it still spoke 210 tests while the suite runs 218, the submission form sheets were regenerated from the live payload after the required-flag parser error was found (19 of 23 questions are required), ten people who published their own LLM API spend were researched with messages anchored to their figures, two business-document arithmetic errors were corrected, and the interview guide was finished. Four outreach invitations were then sent and verified (Kiril Urbonas and Lukasz Augustyniak by contact form, Vince Canger by X DM, Kushal Burad by Medium reply), with no responses yet, so customer conversations remain at zero. Current baseline at the end of the day: 218 tests, 18 of 18 end-to-end runs, 24 of 24 layout states and 63 of 63 responsive checks, with CI green per the prior report.
**Learned:** Saved is not shipped, and a successful HTTP response is not proof that the right page is live. A check that only records a bad number but still exits successfully is documentation, not a gate. A link can resolve and still be wrong.
**Stuck on:** Customer conversations are still at zero with outreach replies pending, personal hours and the hours band are still unconfirmed, and the form has not been submitted. The RETRO ratings 8, 8, 7, 8, 7 were confirmed by me on 2026-12-18.
**Tomorrow:** [blank until Dec 19 work actually happens]

## Day 4 -- 2026-12-19

**Personal hours worked:** [blank]
**Agent execution window:** [blank until work happens]
**Shipped today:** [blank]
**Learned:** [blank]
**Stuck on:** [blank]
**Tomorrow:** [blank]

## Day 5 -- 2026-12-20

**Personal hours worked:** [blank]
**Agent execution window:** [blank until work happens]
**Shipped today:** [blank]
**Learned:** [blank]
**Stuck on:** [blank]
**Tomorrow:** [blank]

## Day 6 -- 2026-12-21

**Personal hours worked:** [blank]
**Agent execution window:** [blank until work happens]
**Shipped today:** [blank]
**Learned:** [blank]
**Stuck on:** [blank]
**Tomorrow:** [blank]
