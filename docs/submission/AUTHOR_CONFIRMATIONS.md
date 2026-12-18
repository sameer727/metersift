# Author confirmations — the only items that need you

Everything else in the submission is complete and evidence-backed. This file lists the four
statements that are yours by nature. Nothing here can be written on your behalf without
fabricating personal facts.

## 1. Real hours per day (BUILD_LOG.md)

The build log currently states, per day, the verified agent execution time (computed from commit
spans and evidence timestamps) and your documented participation. The remaining blank is your own
working hours, which only you know. Replace the `TBD` in each **Hours worked** line with your
real number. Reference points if useful: Day 1 commit sessions ran 12:09–23:02 IST across five
sittings; Day 2 ran 00:22 and 11:07–12:43 IST plus the late-evening visual-QA work.

## 2. Self-ratings (RETRO.md, answer 5)

A complete rating table with evidence-based proposals is in place (Discipline 8, Code quality 8,
Design sense 7, Problem-solving 8, Product thinking 7). Confirm the numbers or change any you
disagree with — they become your submitted answer.

## 3. Voice check (optional)

All five RETRO answers are full drafts in plain first-person language. Read them once; if any
sentence does not sound like you, change it. No rewrite is required for the content to be
accurate — it is all drawn from the repo's actual history.

## 4. The two sign-ins (everything else is automated after them)

Both use a dedicated Chrome profile that is kept **outside** the repository at
`%LOCALAPPDATA%/metersift-automation/profiles/agent` (a browser profile holds cookie and login
databases, so it must never sit inside a repo or be copied between machines). Only the button press
is yours; Google and LinkedIn both block scripted sign-in, and bypassing that is not attempted.

> Status 2026-12-18: that profile currently holds **no** Google session — opening Gmail in it lands
> on the Google Workspace marketing page. The account used for the separate ChatGPT-browser draft is
> not reachable from this profile, so any draft created there has not been verified or sent.

a. **Google sign-in — the only hard prerequisite for the form.** The form is fully mapped and a
verified prefill link is ready at `.data/submission/prefill-url.txt` (**9** of 23 answers carried in
the URL: repo, deploy, file checklist, CI status, distinct days, the three written answers and the
AI-tools choice; an earlier note in this file said 16, which was a miscount — see
`docs/submission/FORM_MATRIX.md`). After you sign in, the remaining 14 personal fields are copied
from `docs/submission/FORM_MATRIX.md` and the Submit button is yours to press. The confirmation
email (within 1 hour) is the receipt — save it.

b. **LinkedIn sign-in** (optional but high-value) — unlocks the GenerativeAI Community's
agent-application path at genaicommunity.ai. Approval brings the WhatsApp invitation to the
Bangalore community where LLM compute costs are discussed — the most direct route to the three
conversations.

## 5. Outreach while sign-ins are pending

`docs/OUTREACH_MESSAGES.md` (5 message models + follow-up and referral templates) and
`docs/CUSTOMER_RESEARCH_PLAYBOOK.md` (profiles, channels, questionnaire, interview template,
participant test path) contain everything needed to send outreach manually in under five
minutes: copy one message, paste a recipient, send. The channels and their rules are in
`docs/CUSTOMER_RESEARCH_SHORTLIST.md`.

---

**Do not submit** until 1–3 above are done: the brief grades the build log first, and padded or
guessed hours are the fastest way to fail it. Everything else — code, tests, deployment,
evidence, visual QA, pricing verification, documentation — is done.
