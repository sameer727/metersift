# Form submission sheet — exact values, in form order

Form: <https://forms.gle/yXVGWcZbfhiVHyT57> (Credex Web Dev Intern Assignment, Round 1).
Verified 2026-12-17 by parsing the form's own `FB_PUBLIC_LOAD_DATA_` payload: 23 questions, 4
sections, **no file uploads**, Google sign-in required before any question is shown.

## Fast path

1. Sign in to Google (any account — the form does not restrict domain).
2. Open the prefill link in `.data/submission/prefill-url.txt` (single line, ~2.7 KB). It carries
   **9** question answers: repo, deploy, file checklist, CI status, distinct days, the three
   written answers and the AI-tools choice. (An earlier version of this sheet said "16"; that was
   a miscount — see `FORM_MATRIX.md` for the per-question audit. 9 prefilled + 14 blank = 23.)
3. Paste the answers in §"Still to paste" below, in the order shown.
4. Press Submit. The confirmation email arrives within 1 hour — keep it as the receipt.

Generated from the parsed entry IDs; regenerate after editing any answer so the link and this
sheet cannot drift apart. Full per-question matrix: `docs/submission/FORM_MATRIX.md`.

## Still to paste (owner facts — deliberately left blank in the link)

| #   | Question                                           | Value                                                                                       |
| --- | -------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| 1   | Full Name                                          | _owner_                                                                                     |
| 2   | Phone (with country code)                          | _owner_                                                                                     |
| 3   | Where are you based right now? City, Country       | _owner_                                                                                     |
| 4   | Current Status                                     | _owner: College student / Recent graduate / Working full-time / freelance / Between things_ |
| 5   | Institution and graduation year                    | _owner_                                                                                     |
| 6   | LinkedIn URL (optional)                            | _owner, or blank_                                                                           |
| 7   | Personal website / portfolio (optional)            | _owner, or blank_                                                                           |
| 12  | Have your three user interviews actually happened? | **"I didn't get to it"** unless real conversations exist — the form says it can tell        |
| 13  | Hours spent                                        | _owner: Under 15 / 15–25 / 25–40 / 40–60 / Over 60_                                         |
| 14  | If "Other", specify which AI tool(s)               | `Claude Code (FreePi CLI) with Gemini 3.1 Flash-Lite as the app's live intake provider`     |
| 15  | When can you start an internship?                  | _owner_                                                                                     |
| 16  | Internship duration available                      | _owner_                                                                                     |
| 17  | Anything else (optional)                           | blank, or one line of genuine context. The form says most strong applicants leave it blank  |
| 18  | How did you hear about this role?                  | _owner_                                                                                     |

## Answers already in the link

- **GitHub repo:** `https://github.com/sameer727/metersift`
- **Live deployed URL:** `https://metersift.vercel.app`
- **Required-files checkbox:** ticked — all 14 files are verified present at the repo root
- **CI green on latest commit:** "Yes, green on latest commit" (refresh the run id after the final push)
- **Distinct calendar days committed:** `3` (2026-12-16, 2026-12-17, 2026-12-18)
- **Who it is for / why share:** see `prefill.py` `PITCH`
- **Most proud of:** see `prefill.py` `PROUD` (the sequential lever chain and its property test)
- **Fix first with 48 more hours:** see `prefill.py` `FIXFIRST` (routing's flat 40% share)
- **AI tools used:** "Other (specify in the next field)"

## Things that will cost points if rushed

- The distinct-days answer is `3`. The brief asks for 5. Days 19–21 are still ahead; only answer
  a higher number if those sessions actually happen and are committed.
- The interview answer must match `CUSTOMER_CONVERSATIONS.md`. It currently holds no real
  conversations, so the honest option is "I didn't get to it".
- Do not add a file that does not exist, and do not paste a demo link you have not watched.
