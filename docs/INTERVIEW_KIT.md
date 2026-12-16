# Customer Interview Kit (real conversations only)

Requirement: `CUSTOMER_CONVERSATIONS.md` needs **3 real conversations**, 10-15 minutes each, with people who pay for LLM APIs (developers, founders, or engineering leads). Invented notes = instant rejection. Record only what people actually say.

## Who to talk to (aim for variety)

- 1 founder / technical co-founder at a seed/Series A startup shipping an AI feature
- 1 engineering lead or senior dev at a company with a production LLM feature
- 1 indie hacker / agency dev paying for their own API usage

They must currently pay (or recently paid) for LLM API usage themselves.

## 15-minute script (keep it conversational)

**Warm-up (1 min)** — "I'm building a free tool that shows teams where their LLM API spend could be lower. I want to understand how you actually think about your API bill, not pitch you anything."

1. What LLM features do you run in production, and which models/providers are you on right now? (1 min)
2. Roughly what does your monthly LLM API spend look like? Who looks at that bill? (1 min)
3. How did you pick the models you're using — and when did you last reconsider them? (2 min)
4. Which of these have you actually used or thought about: prompt caching, batch pricing, routing cheaper models for easy requests, committed-use discounts? What stopped you? (2 min)
5. How do you estimate cost for a new feature or workload before shipping it? (1 min)
6. What would make a savings estimate credible to you — what would you check first? (2 min)
7. Would you type your workload into a free web tool with no login to see it? What would make you stop or distrust it? (1 min)
8. If it showed large savings, what would you want next — a report to share with your team, a call, something else? (1 min)
9. Is there anything about your LLM bill that surprises you or that you wish someone would just tell you? (1 min)

**Close:** "Can I follow up if I have a question about what you said?" / "Happy to send you the early link when it's live."

## Capture sheet (one per conversation — fill during or right after)

```
## Conversation N
- Name / initials:
- Role:
- Company stage: (e.g., seed, Series A, agency, indie)
- Approx. monthly LLM spend:
- Models / providers mentioned:
- Date & duration:

Direct quotes (3+ — exact words, in quotes):
1. ""
2. ""
3. ""

Most surprising thing they said:

What it changed in the product (or: confirmed assumption X):
```

## Handling notes

- Ask "what happened last time?" instead of "would you use...".
- If they don't track spend, that itself is a finding — record it.
- Don't lead with the savings number; ask what they'd trust first.
- Don't record anything private like keys, customer data, or revenue they didn't offer to share.
- After all 3: look for recurring problems, contradictions, and list the product changes each conversation caused in `CUSTOMER_CONVERSATIONS.md`.
