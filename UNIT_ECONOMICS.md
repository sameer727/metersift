# Unit economics

Every number below is an assumption to be replaced by real data from the first ten calls and the first Meterline contract. They are chosen so the reader can see each lever and change it.

## What a converted customer is worth

A converted customer is a team that signs committed LLM API capacity through Meterline after an audit. Assume:

- the team spends **$8,000/month ($96,000/year)** on LLM APIs at list price (the middle of the $2,000–$50,000 range this tool targets);
- Meterline buys that capacity from providers and resells it at a **20% discount to list** (the flat assumption used in the report), keeping a **10% gross margin** on the customer’s spend — the difference between its provider discount and the discount it passes on;
- the contract holds for **two years** before we spend anything on renewal.

Gross profit per customer ≈ $96,000 × 10% × 2 years = **$19,200 lifetime value**. If Meterline’s margin is 15% instead of 10%, the same customer is worth $28,800. A team below $2,000/month does not convert to committed capacity inside this model; that is why the report only pushes Meterline above $1,000/month of savings. The audit is still useful to small teams, but they are a newsletter list, not pipeline.

## Cost to acquire, by channel

- **Content and community (weeks 1–4 in `GTM.md`)**: cash cost $0; the real cost is founder and engineering time. If two people spend 10 hours a week for a month at a loaded $60/hour, the month costs about $4,800. If that produces 100 completed audits, 20 emails, 5 calls and 1 paying customer, **CAC ≈ $4,800 per customer** — and most of that cost is the content assets that keep working in month 2 and 3.
- **Customer conversations and warm intros**: $0 cash, roughly 0.75 hours per booked call. At 5 calls and 1 customer that is under 4 hours of time, the cheapest path to the first reference customer.
- **Meterline sales channel**: an account executive doing 5 calls to close 1 customer at a loaded cost of about $200 a call is **CAC ≈ $1,000**, and it is paid out of Meterline’s gross margin on the contract, not out of Marketing’s budget.

All three sit at or below a quarter of the $19,200 lifetime value: the content channel is exactly
25% ($4,800), the conversation channel is a few hours of time (under 5%), and the Meterline channel
is 5% ($1,000) and comes out of Meterline's own gross margin. None of them needs a paid acquisition
budget to break even on a single $8,000/month contract.

## Conversion rates that must hold

From 100 completed audits to 1 paying customer:

| Step                                          | Rate   | Number |
| --------------------------------------------- | ------ | ------ |
| Completed report → saved email or shared link | 20%    | 20     |
| Saved email → call booked                     | 25%    | 5      |
| Call booked → paying customer                 | 20%    | 1      |
| **Report → paying customer**                  | **1%** | **1**  |

If call-to-close runs at 40% (likely when Meterline is already quoting the team), the funnel needs only 2.5 calls per customer. If report-to-email falls below 10%, the top of the funnel breaks and more traffic will not fix it.

## What must be true for $1M ARR in 18 months

If Meterline books the full customer spend as revenue, $1,000,000 a year is about **$83,333/month**, or **11 customers** at $8,000/month. If we count only Meterline’s 10% gross margin, $1M of margin needs about **104 customers**, about $10.4M of annual LLM spend under contract. The second definition is the honest one for a capacity business, so use it.

104 customers at a 1% report-to-customer rate needs **10,400 completed audits**, or about **870 a month** by month 18 — roughly 30 a day, about 9× the first-month target of 100 completed audits. At 5 calls per customer that is 520 calls a year, 10 a week. So the plan has to be true on three points: (1) the content and shareable reports compound to 870 audits a month without paid spend; (2) Meterline’s existing sales pipeline supplies most of the calls, which is why the special channel matters; (3) average customer spend is at least $8,000/month, because at $4,000/month the number of customers doubles to 208 and the funnel breaks. If any of those fails, the fix is not more traffic — it is a narrower target list, larger accounts, or a higher-margin capacity deal.
