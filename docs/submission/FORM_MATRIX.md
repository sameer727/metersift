# Google Form submission matrix — all 23 questions

Form: <https://forms.gle/yXVGWcZbfhiVHyT57> (Credex Web Dev Intern Assignment, Round 1).

Rebuilt 2026-12-18 from the form's own `FB_PUBLIC_LOAD_DATA_` payload (23 questions, 4
section headers, no file uploads, **no question is marked required**).

## Counting, done properly

| Quantity                               | Value                                                       |
| -------------------------------------- | ----------------------------------------------------------- |
| Questions in the form                  | 23                                                          |
| Questions carried by the prefill URL   | **9** (unique `entry.` parameters, one per question)        |
| Questions left blank                   | **14**                                                      |
| Checkbox _values_ in the URL           | 2 (one ticked file-checklist box, one 'Other' AI-tool box)  |
| Section headers that are not questions | 4 (`About You`, `The Submission`, `The Pitch`, `Logistics`) |

The phrase in the previous version of this sheet — "16 answers prefilled" — was wrong.
It counted checkbox values, section headers and duplicated entries. The URL carries **9**
question answers; `9 + 14 = 23` is the only arithmetic that reconciles, which is why the
companion sheet listed exactly 14 fields still to complete.

## Matrix

| #   | Question                                                                       | Req. | In prefill link | Proposed answer                                                                            | Evidence source                                         | Owner confirmation | Status                                                     |
| --- | ------------------------------------------------------------------------------ | ---- | --------------- | ------------------------------------------------------------------------------------------ | ------------------------------------------------------- | ------------------ | ---------------------------------------------------------- |
| 1   | Full Name As you'd like to appear in our records.                              | No   | no              | _owner_                                                                                    | Personal fact                                           | yes                | BLOCKED                                                    |
| 2   | Phone Number(with country code) We only call shortlisted candidates, and only  | No   | no              | _owner_                                                                                    | Personal fact                                           | yes                | BLOCKED                                                    |
| 3   | Where are you based right now? City, Country. We're location - flexible but wa | No   | no              | _owner_                                                                                    | Personal fact                                           | yes                | BLOCKED                                                    |
| 4   | Current Status                                                                 | No   | no              | _owner: College student / Recent graduate / Working full-time / Working freelance / Bet... | Personal fact                                           | yes                | BLOCKED                                                    |
| 5   | Institution and graduation year If working full-time, write your current compa | No   | no              | _owner_                                                                                    | Personal fact                                           | yes                | BLOCKED                                                    |
| 6   | LinkedIn URL Optional.                                                         | No   | no              | _owner, or blank_                                                                          | Personal fact (optional)                                | yes                | BLOCKED                                                    |
| 7   | Personal website / portfolio URL Optional. Skip if you don't have one - your s | No   | no              | _owner, or blank_                                                                          | Personal fact (optional)                                | yes                | BLOCKED                                                    |
| 8   | GitHub repo URL Must be a PUBLIC repo. We will open this URL in an incognito w | No   | yes             | https://github.com/sameer727/metersift                                                     | `git remote -v`; repo is public                         | no                 | READY                                                      |
| 9   | Live Deployed URL Must be reachable when we open it. Localhost links and scree | No   | yes             | https://metersift.vercel.app                                                               | Live deployment, HTTP 200 checked today                 | no                 | READY                                                      |
| 10  | Confirm: repo is public and contains all required markdown files at root Tick  | No   | yes             | Yes, my repo is public and includes all 14 required markdown files:README.md, ARCHITECT... | All 14 required files present at repo root              | no                 | READY                                                      |
| 11  | Is your CI green on the latest commit?                                         | No   | yes             | Yes, green on latest commit                                                                | GitHub Actions on the push for this session             | no                 | READY (refresh run id after the final push)                |
| 12  | Number of distinct calendar days you committed code on Run this in your repo:  | No   | yes             | 3                                                                                          | `git log --date=iso-local` shows 2026-12-16, 17, 18     | no                 | READY                                                      |
| 13  | In one sentence: who is this tool for, and why would they share it? Tweet-leng | No   | yes             | For engineering teams that pay their own LLM API bills and can't tell which workloads a... | Product positioning in `docs/LANDING_COPY.md`           | no                 | READY                                                      |
| 14  | The single thing you’re most proud of in this build One thing only. Not a list | No   | yes             | The lever chain in the deterministic engine. Savings used to be computed against the or... | The lever chain + property test in `TESTS.md`           | no                 | READY                                                      |
| 15  | The single thing you’d fix first if you had another 48 hours Be specific and h | No   | yes             | The routing lever. It assumes 40% of requests are simple enough to move to the cheapest... | `RETRO.md` Q4                                           | no                 | READY                                                      |
| 16  | Have your three user interviews actually happened? Honest "no" beats fabricate | No   | no              | I didn't get to it                                                                         | `CUSTOMER_CONVERSATIONS.md` holds no real conversations | no                 | READY (must stay this value unless real interviews happen) |
| 17  | Roughly how many hours did you spend on this?                                  | No   | no              | _owner: Under 15 / 15-25 / 25-40 / 40-60 / Over 60_                                        | Personal attestation                                    | optional           | BLOCKED                                                    |
| 18  | Which AI tools did you use to build this? Tick all that apply. Honest disclosu | No   | yes             | Other (specify in the next field)                                                          | Tools actually used this build                          | no                 | READY                                                      |
| 19  | If “Other,” specify which AI tool(s) Only fill if you ticked "Other" above.    | No   | no              | Claude Code (FreePi CLI) with Gemini 3.1 Flash-Lite as the app's live intake provider      | `docs/PROMPTS.md`, README stack section                 | no                 | READY                                                      |
| 20  | When can you start an internship?                                              | No   | no              | _owner_                                                                                    | Personal availability                                   | yes                | BLOCKED                                                    |
| 21  | Internship duration you’re available for                                       | No   | no              | _owner_                                                                                    | Personal availability                                   | yes                | BLOCKED                                                    |
| 22  | Anything else Optional. Use this if there's context that genuinely matters — n | No   | no              | _blank_                                                                                    | Optional                                                | yes                | OPTIONAL                                                   |
| 23  | How did you hear about this role? Helps us figure out which channels actually  | No   | no              | _owner_                                                                                    | Personal fact                                           | yes                | BLOCKED                                                    |

## What is left for the owner

Only personal facts remain: full name, phone, location, status, institution, LinkedIn and
portfolio (both optional), hours spent, internship start and duration, how they heard about
the role, and an optional free-text note. Nothing technical is outstanding.

## Where the prefill link lives

`.data/submission/prefill-url.txt` — gitignored on purpose. It contains no personal data
(the owner facts were deliberately left out of the link), but submission links are not
committed as a rule. Regenerate with `.data/qa-day3/prefill.py` after editing any answer.

## Before pressing Submit

1. Re-read question 12 after the final push — the day count must still equal the number of
   distinct dates in `git log --date=iso-local`.
2. Re-check question 11 against the newest CI run on `main`.
3. Question 16 must match `CUSTOMER_CONVERSATIONS.md`; today that is "I didn't get to it".
4. Confirm the demo link opens and shows a report whose figures match the video.
