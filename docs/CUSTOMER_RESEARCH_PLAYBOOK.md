# Customer research playbook — MeterSift

Purpose: get the **3 real conversations** required by the brief (`CUSTOMER_CONVERSATIONS.md`)
and turn silent testers into feedback. **Nothing here may be invented** — names, quotes and
responses must come from real people. External contact happens only after the account owner
approves it.

## 1. Who qualifies (per the brief)

People who **pay for LLM API usage themselves** (or approve the bill):

| #   | Profile                                                                                      | Why they matter                                                    | Typical monthly API spend |
| --- | -------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ | ------------------------- |
| 1   | Technical co-founder / founding engineer at a seed–Series A startup with one live AI feature | Makes the model-choice decision alone; feels the invoice directly  | $200–$5,000               |
| 2   | Engineering manager / senior dev owning a production LLM feature at a scaling SaaS           | Has procurement, quality bars and "must stay frontier" constraints | $2,000–$50,000            |
| 3   | Indie hacker / agency developer paying for their own usage                                   | Price-sensitive, tries batching/caching hacks, shares publicly     | $50–$1,000                |

Screening rule: if they have never paid an LLM API bill, they are not a valid interview for this
requirement — thank them and move on.

## 2. Where to find them (outbound only after approval)

- **Latent Space Slack / MLOps Community Slack** — #show-channel posts after reading self-promo rules.
- **Hacker News** — comment-first engagement on pricing threads (see `OUTREACH_MESSAGES.md` #3).
- **r/LocalLLaMA, r/SideProject** — value-first post, tool link last.
- **X/Twitter** — reply (not DM-first) to engineers posting invoice screenshots or price-change takes.
- **India-specific (account owner's network)** — local AI/dev WhatsApp and Discord groups, college
  alumni channels, Bengaluru/Pune AI meetups, WeMakeDevs / community Discords.
- **Warm network first**: anyone the account owner already knows who pays for APIs. Warm > cold.

Approval gate: the account owner sends every message from their own accounts. The agent never
contacts anyone directly.

## 3. Personalized outreach

Use the three templates kept privately with the author (warm DM, trigger-based cold email,
community post). Personalization rules:

- Replace every `[bracket]` with a real, specific detail (a post they wrote, a launch, a price thread).
- Lead with what you saw, not what you built.
- Always offer the no-meeting option: try silently at <https://metersift.vercel.app> and reply with
  the one number that looks wrong.
- Never promise savings ("could show you where spend goes", not "will cut your bill 90%").

## 4. Async feedback questionnaire (for silent testers)

Send as a message or paste into a Google Form (account owner creates it). 8 questions, ~3 minutes:

1. Which best describes you? (founder / EM / senior dev / indie / other)
2. Do you pay for LLM API usage? Roughly how much per month? (band: <$100, $100–1k, $1k–10k, $10k+)
3. Which providers/models does your team use today? (free text)
4. You ran an audit at <https://metersift.vercel.app> — what did it get **wrong** about your stack?
5. Was any recommendation untrustworthy or surprising? Which line, and why?
6. Did the AI parsing understand your description? If not, paste what you typed.
7. What almost stopped you from trusting the result?
8. Anything you wish it told you that it didn't?

Consent line to include: "May we quote you anonymously (initials + role) in our build notes? Yes / No."

## 5. Live interview recording template (copy per call)

```
Interview #__  Date: ____  Duration: ____
Participant: initials ____  Role ____  Company stage ____
Approx monthly LLM spend ____  Providers/models ____

1. Current stack (models, why chosen, last reconsidered):
2. Who looks at the bill / how estimated before shipping:
3. Levers used or rejected (caching / batch / routing / committed):
4. What they ran in MeterSift and what was wrong/surprising (verbatim):
5. Trust reaction — what would make the number credible:
6. Follow-up wanted (price alerts / call / nothing):
7. Most surprising thing said (verbatim quote, consent noted Y/N):
8. What this changes in the product:
```

Rules: 10–15 minutes, record only with explicit permission or take verbatim notes, store notes in
`CUSTOMER_CONVERSATIONS.md` drafts, quote only with consent, 3+ direct quotes per conversation.

## 6. Participant test path (send this block)

> Free, no login, ~2 minutes:
>
> 1. Open <https://metersift.vercel.app> → "Audit my LLM spend".
> 2. Describe your real workload in a sentence or two (skip anything confidential — see the
>    privacy note; free-tier AI parsing means don't paste secrets or customer data).
> 3. Check the parsed lines — fix anything inferred wrong.
> 4. Read the report, play with the simulator, then tell me the one number you don't believe.

## 7. How feedback changes the product

Each real response gets triaged into: (a) engine/pricing correction, (b) intake parsing fix,
(c) copy/trust fix, (d) roadmap note. Fixes get their own commits on the day they are made and are
listed in `BUILD_LOG.md` for that day. Never edit `CUSTOMER_CONVERSATIONS.md` content beyond what
participants actually said.
