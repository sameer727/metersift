# Landing copy

This file mirrors the copy actually live on `/` (source: `app/page.tsx`) and lists the FAQ answers verbatim. The social proof block is a clearly labelled mock, kept separate and **not** published on the site because no real customer quotes exist yet.

## Hero headline

> **Cut your LLM bill without cutting capability.**

7 words.

## Subheadline

> Describe your AI workloads in plain English. See what they cost today, which cheaper models still fit, and what you could save.

22 words.

Quality note: model fit is based on published tiers and stated quality requirements. It is not a guarantee that a cheaper model will match current output quality on a customer's own evals. The hero wording above is the live copy; the softer alternative, “Cut your LLM bill, keep quality visible”, is not live yet.

## Primary CTA

> **Audit my LLM spend**

Secondary button: **See an example report**

Microcopy under the buttons (live, rendered from the catalog): “No email needed to see your results. 23 models · 7 providers · prices checked 2026-12-16.” Clarification: the catalog holds 23 models, of which 22 are recommendable. One deprecated model is shown for context, to price existing usage, and is never recommended. Prices were rechecked on 2026-12-17.

Eyebrow pill: “Free · No login · Deterministic pricing math”

## Social proof block - MOCKED EXAMPLE, NOT PUBLISHED

> **Example of the format only - these are illustrative, not real customers.** “The report found $2,140/month we could recover with caching and a smaller model for ticket tagging. The order of levers is what convinced our CTO - nothing was double-counted.” - _Illustrative Head of Engineering, B2B SaaS (not a real person)_.

When real quotes exist, each one should carry the speaker’s permission, role and company (or “a Series A fintech”) and the audit’s public share link. Until then the site shows a computed sample report marked “Illustrative data” instead of testimonials.

## FAQ (live on the page)

**1. Is my data stored?**
Your workload inputs and the calculated report are stored so your report link keeps working (180 days by default). Your email, if you give it, is stored only to send the report link. The public share link is a separate, sanitized snapshot that never includes your email, company name or workload labels.

**2. How accurate is this?**
Every cost is computed deterministically from official vendor list prices checked on 2026-12-16, using a fixed order of levers so nothing is double-counted. It is an estimate, not an invoice: taxes, negotiated discounts, and pricing tiers not modelled (such as DeepSeek off-peak discounts, priority tiers or long-context rates) can move the real bill. Each model in the report links to its pricing source.

**3. How does the plain-English parser work?**
An LLM converts your description into structured workload lines. Every field it had to guess is marked as inferred for you to review and edit before any cost is calculated. If the parser fails or times out, the manual form works exactly the same.

**4. Do I need to log in?**
No. There is no account. Each report has a private link that only someone holding the link can open. Sharing creates a separate public link that contains only the sanitized report.

**5. Is this really free?**
Yes. The audit is free. Meterline sells committed-use LLM capacity, so if your workload shows large savings we may offer a consultation about capturing more of them. If your setup is already lean, we say so instead of inventing savings.

## Corrected FAQ copy, prepared 2026-12-18, not yet live

The live FAQ above is verbatim from the page. The two answers below correct omissions in the live text and should replace FAQ 1 and 2 on the page in the next copy pass. Until then, do not claim they are live.

1. Is my data stored?
   Your workload inputs and calculated report are stored so your private report link keeps working, for 180 days by default. If you give an email, company, role or spend band, those lead details are stored to send the report and follow up, and are deleted on request or by operator action rather than by the report expiry job. The public share link is a separate sanitised snapshot that never includes your email, company name or workload labels.

2. How accurate is this?
   Every cost is computed deterministically from official vendor list prices, using a fixed order of levers so savings are not double-counted. It is an estimate, not an invoice. Taxes, negotiated discounts and pricing tiers not modelled can move the real bill. Routing assumes 40 percent of eligible requests can move to a smaller model, and committed capacity assumes a flat 20 percent discount. Neither is a quote. Quality fit is based on model tiers and your stated quality bar, so test a cheaper model on your own evals before switching production traffic.

## Section headlines (live)

- From vague bill to a defensible plan in three steps.
- Four pricing levers, applied in a fixed order so savings never double-count.
- Useful before it asks who you are.
- Questions engineers ask first.
- See where your LLM budget goes.
