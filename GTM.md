# Go-to-market

## Who exactly

**Primary:** Head of Engineering, VP Engineering or CTO at a Series A–B SaaS company (roughly 20–150 engineers) that ships an AI feature and pays $2,000–$50,000 a month in LLM API invoices. **Secondary:** the founding engineer or AI product lead at a seed-stage startup who owns the API key and the bill. The same person feels the pain in both cases: they control model choice, caching, batching and routing, and have no dedicated FinOps team.

## The moment they need this

Two things just happened. An invoice doubled after launching a feature or a new agent, and someone in finance asked why. Or a vendor cut prices or shipped a new model and the team is arguing about whether to switch. Nobody has time to build a spreadsheet from seven pricing pages, and vendor calculators price only one provider. So they search things like “OpenAI API cost calculator”, “reduce LLM API costs”, “prompt caching savings”, “GPT vs Claude price per token”, or they ask in a community. They want a defensible number and a list of concrete switches, not a PDF from a salesperson.

## Where they spend time online

Hacker News; r/LocalLLaMA and r/ExperiencedDevs; the AI Engineer community Discord and Slack; the Latent Space and Pragmatic Engineer newsletters; X lists of AI-infrastructure engineers; and the GitHub issues of open-source AI libraries where maintainers discuss inference costs.

## First 100 users in 30 days, zero paid budget

- **Week 1 — launch where the question lives.** Publish a technical write-up (“We priced 22 models from 7 vendors and ordered the levers so savings cannot double-count”) on Hacker News and r/LocalLLaMA, with a real worked example and the public report link. Post a short X thread from the founder account and send the link to 30 founders and engineering leaders in the personal network with a one-line ask: run it on your actual numbers and reply with what is wrong. Target: 300–400 visitors, 100 completed audits.
- **Week 2 — borrow other people’s audits.** Identify 25 open-source AI projects, AI features at small startups, and newsletter writers who have publicly complained about token bills. Offer a free done-for-you audit: they send usage, we return a public share link they can post. Ask for a 15-minute call with anyone whose report clears $1,000/month (these calls also feed `CUSTOMER_CONVERSATIONS.md`).
- **Week 3 — answer pricing questions with numbers.** Monitor Hacker News and Reddit threads about model prices and reply with a fresh, sourced breakdown linking to the example report, never to an email gate. Pitch one guest post to an AI newsletter: “What 100 LLM workloads actually cost”.
- **Week 4 — Meterline’s channel.** Hand the report to Meterline account teams for their warm prospects (see below), and follow up every high-savings report that did not book a call with a short, specific email (what changed since their audit, e.g. a price change).

Target for the month: **100 completed audits, 20 saved emails, 5 booked calls (plus 3 research conversations), 3–5 report shares.** These are targets, not results.

## The one channel only Meterline could use

Meterline’s own committed-capacity sales motion and billing relationship. Every Meterline account manager, solution architect and reseller already speaks to companies about committed LLM usage, and Meterline can place a “audit your last invoice” link in proposals and customer invoices where no independent tool can: it arrives attached to a real quote, and the audit becomes the first step of a Meterline deal. No other cost-optimizer is bundled with the contract that captures the savings.

## What a good week one looks like

Raw traffic is vanity. A good week one is: 300–400 visitors, **100 completed audits** (at least 25% of starts), **40% of audits started through the plain-English intake** rather than manual entry, **20 saved emails**, **5 booked calls**, and **at least 3 completed audits above the $1,000/month threshold** — the only reports that can become Meterline deals. If visits are healthy but completed audits are under 25, the wizard is the problem. If reports complete but emails and shares are near zero, the results page is not convincing enough. Both are faster signals than waiting for revenue.
