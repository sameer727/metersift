# Outreach messages (drafts — not sent yet)

Three messages to use for the three real customer conversations required by the brief and for the first-users plan in `GTM.md`. Audience = people who **pay for LLM API usage** (Heads of Engineering, CTOs, founding engineers at SaaS companies with a live AI feature) — not ChatGPT subscribers. Replace every `[bracket]` with a real, specific detail; do not add invented praise, logos or numbers. Keep it short, no attachments, one ask per message.

## 1. Warm LinkedIn / X DM to a Head of Engineering (ask for 15 minutes)

> Hi [First name] — I'm building MeterSift, a free audit that shows what an LLM feature costs today and which switches (smaller model, caching, batch, routing) actually fit the quality bar. I saw [specific public detail: your team shipped X / you wrote about Y]. I'm not selling anything: I'm trying to make sure the tool matches how teams really run their API workloads. Would you be up for 15 minutes this week? I'll bring a filled-in example for your stack; you tell me where the numbers are wrong. If you'd rather try it silently first: [deployed URL] — no login, results before email.

Why it fits: mentions a real public trigger, makes a small time ask, gives a no-meeting option, and never claims the tool is better than it is.

## 2. Cold email to a founder / CTO after a likely cost trigger (invoice spike or price change)

**Subject:** Your LLM invoice after [model/price change] — 15-minute sanity check?

> Hi [First name], [trigger: the December 1 Gemini 4 price change / your new agent feature / the pricing thread you posted in [community]] probably moved your API bill or made your model choice worth re-checking.
>
> I built MeterSift, a free no-login audit: you paste a plain-English description of your workloads, review the parsed lines (guessed fields are marked), and get current vs optimised monthly spend with every price traced to an official vendor page and the levers applied in a fixed order so nothing is double-counted. It is blunt on purpose — if your stack is already lean it says so instead of inventing savings.
>
> Two ways to help: try it at [deployed URL] and reply with the one number you think is wrong, or give me 15 minutes this week to walk through your actual usage and take notes — I'm collecting three real conversations and will not quote you without consent.
>
> [Name], building MeterSift (a Meterline project)

Why it fits: states the real trigger, describes only functionality that exists, asks for a correction or a short call, and respects consent.

## 3. Community post for HN / r/LocalLLaMA / an AI Slack (give value first, share the tool last)

> **Title:** What 23 models from 7 providers cost per workload (and why we apply savings levers in a fixed order)
>
> We kept seeing "switch to a cheaper model" advice that double-counted caching and batch savings. So we built a small free auditor: describe a workload (or fill the form), it prices it at official list prices checked 2026-12-16 (catalog `2026.12.16.2`) and applies levers in one order — right-size → prompt caching → batch → routing → 20% committed-capacity assumption — reporting each step's marginal saving so the total can't be overstated.
>
> Things we learned pricing December 2026 rates: Gemini 4 Argon changed to $4/$20 on Dec 1; DeepSeek's cache-hit price ($0.044 for v4-pro) is tiny next to a cache miss ($1.32); several vendors publish no cache or batch price at all, and we show $0 rather than guess. Costs are computed in integer micro-USD; prices, conditions and quality tiers are in the repo ([repo URL]).
>
> The tool is free and needs no login: [deployed URL]. If you have a real LLM API workload, tell me where the result disagrees with your invoice — I'm collecting three 15-minute conversations to improve it.

Why it fits: shares a concrete finding before the link, discloses the flat 20% assumption and that unverified prices mean no claim, and asks for correction rather than applause. Post from a personal account, follow each community's self-promotion rules, and answer every critical comment.

## 4. Silent-tester follow-up (send 24 h after someone tries the tool)

> Hi [First name] — you tried MeterSift yesterday, thanks. One question: what was the one number
> you didn't believe? A one-line reply is enough; it goes straight into a fix or a documented
> assumption. If it's easier, the 8-question version takes 3 minutes: [feedback form link].

Why it fits: asks for a correction, not praise; the fastest path to a real bug report.

## 5. Referral ask (after a good conversation)

> Glad this was useful. Two people who'd get value from it: [name] who runs [team], and [name] at
> [company]. Happy to intro you first so it doesn't feel cold.

Why it fits: warm intros convert better than any cold message; only name people the participant
actually offered to connect.

---

## Send-ready pack — ten target archetypes (2026-12-18)

Ten people to approach, described by **what makes them a paying LLM-API company** rather than by
name. Naming specific individuals without a channel to verify them would mean inventing people, so
each slot carries the signal to look for and the sentence to personalise. Ten approaches for three
required conversations gives room for a ~30% reply rate.

| #   | Where to look                                         | Qualifying signal                                | The trigger line to personalise                                                         |
| --- | ----------------------------------------------------- | ------------------------------------------------ | --------------------------------------------------------------------------------------- |
| 1   | LinkedIn: "Head of Engineering" + AI feature in title | Mentions an assistant/copilot in the product     | "Your [feature] ships an LLM call in the user path…"                                    |
| 2   | A seed/Series-A founder in an AI-adjacent vertical    | Publicly says they run on a frontier model       | "You said you're on [model] — that price moved on Dec 1…"                               |
| 3   | The Inference Club / Latent Space Discord regulars    | Asks or answers questions about token cost       | "Your answer in [#channel] about caching is why I'm asking…"                            |
| 4   | MLOps Community Slack                                 | Owns inference infrastructure                    | "You own the inference path, so the batch lever is yours to judge…"                     |
| 5   | GenerativeAI Community Bangalore                      | Local, meets in person                           | "You were at the [meetup] — 15 minutes after the next one?"                             |
| 6   | An engineer who posted a public cost write-up         | Published a bill breakdown                       | "Your post about [X] is the closest thing to field data I have…"                        |
| 7   | A startup using two providers side by side            | Publicly compares models                         | "You already run both — you can tell me where my routing assumption breaks…"            |
| 8   | A company that just shipped an agent feature          | Launch post in the last 60 days                  | "Congrats on shipping [agent] — agent loops are exactly where budgets surprise people…" |
| 9   | A founder who complained publicly about an invoice    | Any public cost complaint                        | "You said the bill jumped — I'd like to check whether my tool would have caught it…"    |
| 10  | A warm second degree through the author's own network | Anyone the author already knows pays an API bill | "You pay an API bill, so you're exactly who I need for 15 minutes…"                     |

Message body: use template 1 above verbatim, with the bracketed trigger replaced by that row's
line. One ask, one link, no attachments, no praise of their product.

## Scheduling workflow (10 minutes total)

1. Send from the account the owner controls — one message in the morning, one in the evening,
   never more than two per person.
2. Offer three concrete slots rather than "sometime this week": e.g. _Tue 4–4:30pm IST, Wed 11–11:30am
   IST, Thu 8–8:15pm IST_.
3. On a yes, reply with: the 15-minute frame, a one-line agenda ("your current stack, what my
   numbers would need to be right, what you'd change in the tool"), and a call link.
4. Ask consent to quote at the end of the call: initials only, paraphrase, or none.
5. Write notes within the hour, verbatim quotes included, into `CUSTOMER_CONVERSATIONS.md`, then
   delete every bracketed placeholder.
6. Log whatever changed in the product as a result. A conversation that changed nothing is worth
   writing down honestly; a conversation that was never held is not.
