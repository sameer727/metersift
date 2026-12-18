# Outreach candidates — researched 2026-12-18

Ten people who publicly describe paying for LLM APIs, with the figures they published. Each entry
gives the source, the channel, and a message personalised from **that person's own words** — no
invented details, no unverifiable praise.

Sending status: **none sent.** See "Why nothing was sent" at the end.

---

## 1. Dan Byers — `info@danbyers.ai`

- **Why he qualifies:** the address was supplied by the author as an approved outbound target.
- **Channel:** email.
- **Note:** an email draft for Dan was prepared in a separate authenticated browser session. It has
  **not** been verified from this environment (that browser profile holds no Google session), so
  treat it as "drafted somewhere else, unsent" until someone sees it in the Sent folder.

**Message (send as-is or trim):**

> Subject: 15 minutes on what your LLM bill actually buys you
>
> Hi Dan,
>
> I'm a final-year CS student and I built MeterSift: you paste a plain-English description of your
> LLM workloads, review the parsed lines, and get current vs optimised monthly spend with every
> price traced to a vendor page and the savings levers applied in a fixed order so nothing is
> double counted.
>
> I'm not selling anything. I need three 10–15 minute conversations with people who actually pay
> an API bill, because my biggest assumption (that 40% of requests can move to a smaller model) is
> a guess, and guesses are what make cost tools untrustworthy.
>
> Would 15 minutes this week work? I'll send you a filled-in audit of a workload shaped like yours
> first, so you can tell me where the numbers are wrong. If you'd rather look silently:
> https://metersift.vercel.app — no login, results before any email field.

---

## 2. Misha Lubich — founder, wrote the $47K wake-up call

- **Public figure:** "In March 2025, our OpenAI bill hit $47,000 for a single month. We were a
  12-person startup with $2M in ARR." Migrated to a fine-tuned Llama 4 Maverick at ~$2,800/month,
  quality 87% → 91%.
- **Source:** <https://www.mishalubich.com/blog/open-source-models-bet-and-won>
- **Channel:** contact form / LinkedIn (the post is public; no email published).

**Message:**

> Hi Misha — I read your $47K-to-$2.8K write-up. The number I can't check from the outside is the
> shape of the workload behind it: request volume, average input/output tokens, and how much of the
> prompt was a repeated prefix. I built a free cost audit that takes exactly that description and
> returns current vs optimised spend with sourced prices — I'd like to know whether it reproduces
> your before/after, because if it doesn't, my model of caching and fine-tuning trade-offs is wrong.
> 15 minutes? Happy to send the filled-in report first.

---

## 3. Lukasz Augustyniak — AI infrastructure consultant

- **Public figure:** client fintech, ~120 people, "$45,000. For one month", with GPT-4 alone at
  $28,500 (63%), plus 1.2M classification and 1.5M sentiment requests per month.
- **Source:** <https://augustyniak.ai/blog/ai-cost-optimization-case-study-73-percent-reduction>
- **Channel:** site contact / LinkedIn.

**Message:**

> Hi Lukasz — your $45K breakdown is unusually specific, especially the 1.5M sentiment calls on
> GPT-4. I built MeterSift, a free audit that takes a plain-English workload description and prices
> right-sizing, caching, batch and routing in a fixed order (no double counting). I'd like to run
> your client's workload shape through it and have you tell me where the model is naive — my routing
> lever assumes a flat 40% of traffic can move down a tier, which your case suggests is
> optimistic for some queues. 15 minutes?

---

## 4. Sahin Boydas — operator and angel investor

- **Public figure:** "$101,428.73… Large Language Model APIs: $62,000" for one month, including a
  looped query that cost ~$10k before being caught.
- **Source:** <https://sahin.io/blog/i-spent-100k-on-ai-infrastructure-last-month>
- **Channel:** X / LinkedIn (public profile).

**Message:**

> Hi Sahin — the detail that stuck with me from your $101K post was the single inefficient query
> running in a loop costing ~$10k before anyone caught it. I built a free LLM cost audit that takes
> a plain-English workload description and shows current vs optimised spend with sourced per-token
> prices, plus a per-line cost so one runaway feature is visible on its own line. I'd value 15
> minutes on whether the breakdown matches what you actually see, and where it would have caught
> that loop.

---

## 5. Kiril Urbonas — founder, DevOpsness

- **Public figure:** "$11,200/month on LLM API calls… now at $2,300" for ~3M requests/month, average
  1,400 input / 350 output tokens, 95% on `gpt-4`.
- **Source:** <https://www.devopsness.com/blog/ai-cost-optimization-reducing-llm-inference-costs-80-percent>
- **Channel:** site contact.

**Message:**

> Hi Kiril — your before/after numbers are detailed enough that I can almost recompute them: ~3M
> requests/month, 1,400 in / 350 out, mostly GPT-4 → $11,200 to $2,300. I built a free audit that
> does that arithmetic from a plain-English description and shows each lever separately. I'd like
> to check whether it lands near your $11,200 baseline, because if it doesn't, the fault is in my
> price table or my assumptions. 15 minutes, and I'll send the report first?

---

## 6. Kushal Burad — senior engineer who published his bill

- **Public figure:** "Our OpenAI API bill had crossed $8,400… now $680/month", for a 2,000-user SaaS,
  with 67% of calls judged unnecessary.
- **Source:** <https://medium.com/@kushalburad07/how-i-cut-my-gpt-api-cost-by-90-without-losing-accuracy-12ec11edb13b>
- **Channel:** Medium reply / LinkedIn.

**Message:**

> Hi Kushal — your 67%-unnecessary observation is the part I keep coming back to, because my tool
> can only see waste it is told about. MeterSift takes a plain-English description of your
> workloads and returns current vs optimised spend with sourced prices and per-line reasoning. If
> you have 15 minutes, I'd like to hear where the review screen would have failed to capture the
> waste you found by hand.

---

## 7. Sreenivasa Reddy Hulebeedu Reddy — wrote about a 30%/month climb

- **Public figure:** "Our LLM API bill was growing 30% month-over-month… semantic caching cut costs
  by 73%", from analysis of 100,000 production queries (18% exact duplicates, 47% semantically
  similar).
- **Source:** <https://venturebeat.com/orchestration/why-your-llm-bill-is-exploding-and-how-semantic-caching-can-cut-it-by-73>
- **Channel:** LinkedIn.

**Message:**

> Hi Sreenivasa — the 18%/47%/35% split in your VentureBeat piece is the most useful thing I've read
> on why exact-match caching under-delivers. My audit models prompt caching as a repeated-prefix
> share of input tokens, which is a weaker assumption than your semantic layer. 15 minutes to tell
> me where prefix caching stops being the right model? I'll bring a filled-in report of a
> customer-support workload shaped like the one in your article.

---

## 8. Christian Sandrini — built an LLM router after his own spend exploded

- **Public figure:** "our OpenAI and Anthropic spend exploded past $1,000/month" → built Frugger.
- **Source:** <https://medium.com/@frugger/we-were-burning-cash-on-llm-apis-so-we-built-frugger-to-fix-it-c18857398f0d>
- **Channel:** LinkedIn / Medium.

**Message:**

> Hi Christian — you built a router for the same reason I built an audit: the bill moved faster
> than anyone's understanding of it. Mine is deliberately dumber: it only prices what you describe,
> from published rates, and it refuses to claim a saving it can't show step by step. 15 minutes to
> compare notes on the routing assumption (I use a flat 40% of traffic, which I suspect is the
> weakest number in the tool)?

---

## 9. Daniele Pelleri — multi-agent builder, Indie Hackers

- **Public figure:** "API Costs: $240 → $3/month (94% reduction)" after making quality gates
  conditional instead of running them on everything.
- **Source:** <https://www.indiehackers.com/post/from-240-month-api-costs-to-30-how-i-built-an-open-source-ai-orchestrator-6b1379633e>
- **Channel:** Indie Hackers DM (he ends the post with "DM me").

**Message:**

> Hi Daniele — "quality gates were checking EVERYTHING ($240/month), now they're conditional
> ($3/month)" is exactly the kind of waste a cost tool should surface but usually misses, because it
> lives in orchestration rather than in a model price. Mine prices the four standard levers and
> misses that entirely — I'd like 15 minutes to hear how you spotted it, so I can decide whether to
> model it or to say plainly that the tool can't see orchestration waste.

---

## 10. Vincent (@hot_town_) — CoverLetterGPT

- **Public figure:** ~1,500 requests/month ≈ 1.5M tokens for "a little more than $2", $550 MRR,
  and an unusually honest "the code's not great, it's a simple app but it works".
- **Source:** <https://docs.opensaas.sh/blog/2025-05-21-saas-cost-marketing-breakdown/>
- **Channel:** X DM.

**Message:**

> Hi Vincent — your transparency about a small GPT wrapper is rare, and it makes you the useful
> counter-example for my tool: at ~$3/month of API spend, an audit should tell you to change
> nothing. I built MeterSift to say exactly that instead of inventing savings. 15 minutes to check
> it doesn't try to sell you a downgrade you don't need?

---

## Why nothing was sent

Every send-capable channel available in this environment was tested on 2026-12-18:

| Channel                                                                          | Result                                                                                                                                                                                               |
| -------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Automation Chrome profile (`%LOCALAPPDATA%/metersift-automation/profiles/agent`) | **No Google session** — opening Gmail lands on the Google Workspace marketing page. The profile the author used for the ChatGPT-browser draft is a different browser and is not reachable from here. |
| Google ADC refresh token                                                         | `invalid_client` (401) for the baseline and for `gmail.send`, `gmail.compose`, `forms.body`, `spreadsheets` — the credential is no longer usable at all.                                             |
| Resend                                                                           | 422 for every non-owner recipient (`@resend.dev` test sender)                                                                                                                                        |
| X / LinkedIn / Indie Hackers DMs                                                 | No authenticated account in this environment                                                                                                                                                         |

So the messages above are ready to send and none has been sent. Three conversations still depend on
the author sending from an account that can reach a stranger.
