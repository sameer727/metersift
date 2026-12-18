# Google Form submission matrix — all 23 questions

Form: <https://forms.gle/yXVGWcZbfhiVHyT57> (Credex Web Dev Intern Assignment, Round 1).

Rebuilt 2026-12-18 from the form's own `FB_PUBLIC_LOAD_DATA_` payload. Question numbering here is
the form's own order (1–23) and matches `FORM_READY_TO_SUBMIT.md` exactly.

## Counting, done properly

| Quantity                                  | Value                |
| ----------------------------------------- | -------------------- |
| Questions in the form                     | 23                   |
| Questions marked **required** by the form | **19**               |
| Questions that are optional               | 4 (#6, #7, #19, #22) |
| Questions carried by the prefill URL      | **10**               |
| Questions left blank                      | **13**               |
| Section headers (not questions)           | 4                    |

An earlier version of this file marked every question "not required". That was wrong: the payload
stores a per-question required flag (`1`/`0`) that the first parser dropped. It is read correctly
now — 19 of the 23 questions are required, which is why the form cannot be submitted until the
owner's personal fields are filled.

## Status summary

- **12 of 23 questions have a final answer prepared** (evidence-backed).
- **11 need the owner**: #1, #2, #3, #4, #5, #6, #7, #17, #20, #21, #23.

## Matrix

| #   | Question                                                               | Required | In prefill link | Proposed answer                                                                                 | Evidence                                                                        | Owner input | Status           |
| --- | ---------------------------------------------------------------------- | -------- | --------------- | ----------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- | ----------- | ---------------- |
| 1   | Full Name As you'd like to appear in our records.                      | Yes      | no              | _owner_                                                                                         | Personal fact                                                                   | yes         | BLOCKED — owner  |
| 2   | Phone Number(with country code) We only call shortlisted candidates, a | Yes      | no              | _owner_                                                                                         | Personal fact                                                                   | yes         | BLOCKED — owner  |
| 3   | Where are you based right now? City, Country. We're location - flexibl | Yes      | no              | _owner_                                                                                         | Personal fact                                                                   | yes         | BLOCKED — owner  |
| 4   | Current Status                                                         | Yes      | no              | _owner_: College student / Recent graduate / Working full-time / Working freelance / Between... | Personal fact                                                                   | yes         | BLOCKED — owner  |
| 5   | Institution and graduation year If working full-time, write your curre | Yes      | no              | _owner_                                                                                         | Personal fact                                                                   | yes         | BLOCKED — owner  |
| 6   | LinkedIn URL Optional.                                                 | No       | no              | _owner, or leave blank_                                                                         | Optional personal fact                                                          | yes         | BLOCKED — owner  |
| 7   | Personal website / portfolio URL Optional. Skip if you don't have one  | No       | no              | _owner, or leave blank_                                                                         | Optional personal fact                                                          | yes         | BLOCKED — owner  |
| 8   | GitHub repo URL Must be a PUBLIC repo. We will open this URL in an inc | Yes      | yes             | https://github.com/sameer727/metersift                                                          | `git remote -v`; public repo                                                    | no          | READY            |
| 9   | Live Deployed URL Must be reachable when we open it. Localhost links a | Yes      | yes             | https://metersift.vercel.app                                                                    | Live deployment, HTTP 200 today                                                 | no          | READY            |
| 10  | Confirm: repo is public and contains all required markdown files at ro | Yes      | yes             | ticked                                                                                          | All 14 required markdown files at repo root                                     | no          | READY            |
| 11  | Is your CI green on the latest commit?                                 | Yes      | yes             | Yes, green on latest commit                                                                     | GitHub Actions on this session's HEAD                                           | no          | READY            |
| 12  | Number of distinct calendar days you committed code on Run this in you | Yes      | yes             | 3                                                                                               | `git log --date=short` → 2026-12-16, 17, 18                                     | no          | READY            |
| 13  | In one sentence: who is this tool for, and why would they share it? Tw | Yes      | yes             | For engineering teams that pay their own LLM API bills and can't tell which of their model c... | Positioning in docs/LANDING_COPY.md                                             | no          | READY            |
| 14  | The single thing you’re most proud of in this build One thing only. No | Yes      | yes             | The lever chain in the deterministic engine: each saving is priced on the cost that remains ... | lib/audit-engine/engine.ts + tests                                              | no          | READY            |
| 15  | The single thing you’d fix first if you had another 48 hours Be specif | Yes      | yes             | The routing lever. It assumes a flat 40% of requests can move to a smaller model, which is a... | RETRO.md Q4                                                                     | no          | READY            |
| 16  | Have your three user interviews actually happened? Honest "no" beats f | Yes      | yes             | I didn't get to it                                                                              | CUSTOMER_CONVERSATIONS.md holds no real conversations                           | no          | READY            |
| 17  | Roughly how many hours did you spend on this?                          | Yes      | no              | _owner_: Under 15 / 15–25 / 25–40 / 40–60 / Over 60                                             | Personal attestation                                                            | yes         | BLOCKED — owner  |
| 18  | Which AI tools did you use to build this? Tick all that apply. Honest  | Yes      | yes             | Other (specify in the next field)                                                               | Tools used: Claude Code harness via FreePi CLI, Gemini for the app's own intake | no          | READY            |
| 19  | If “Other,” specify which AI tool(s) Only fill if you ticked "Other" a | No       | no              | Claude Code (FreePi CLI) as the coding harness, with Gemini 3.1 Flash-Lite as the app's live... | docs/PROMPTS.md; README stack section                                           | no          | READY            |
| 20  | When can you start an internship?                                      | Yes      | no              | _owner_                                                                                         | Personal availability                                                           | yes         | BLOCKED — owner  |
| 21  | Internship duration you’re available for                               | Yes      | no              | _owner_                                                                                         | Personal availability                                                           | yes         | BLOCKED — owner  |
| 22  | Anything else Optional. Use this if there's context that genuinely mat | No       | no              | _leave blank_                                                                                   | Optional                                                                        | yes         | OPTIONAL — owner |
| 23  | How did you hear about this role? Helps us figure out which channels a | Yes      | no              | _owner_                                                                                         | Personal fact                                                                   | yes         | BLOCKED — owner  |

## What is left for the owner

Only personal facts: full name, phone, location, status, institution, hours spent, internship start
and duration, how the role was found, plus two optional links. Nothing technical is outstanding and
no question requires a judgement the repo cannot support.

## Where the prefill link lives

`.data/submission/prefill-url.txt` — gitignored on purpose. It carries no personal data.

## Before pressing Submit

1. Re-check question 12 against `git log --date=short | sort -u` after the final push.
2. Re-check question 11 against the newest CI run on `main`.
3. Question 16 must match `CUSTOMER_CONVERSATIONS.md` — today that is "I didn't get to it".
4. Open the demo link and confirm its figures match the video before submitting.
