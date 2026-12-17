# Participant shortlist & outreach plan — real conversations only

Prepared 2026-12-17. Goal: the **3 real conversations** required by `CUSTOMER_CONVERSATIONS.md`
(10–15 min each, people who pay for LLM APIs). This file lists vetted channels and concrete
participant slots; **candidate names live in the account owner's private notes, never in this
public repo** — publishing personal data publicly is not okay without consent.

## Vetted channels (researched 2026-12-17)

| Channel                                                                                                                                                                                    | Why it fits                                                                                                                                               | Rules to respect                                                                                                                                                          |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **GenerativeAI Community** (genaicommunity.ai) — 2,000+ members, Bangalore + SF; CTOs, ML engineers, OSS hackers (Guardrails, Ragas, LlamaIndex, Qdrant, Sarvam alumni)                    | **Bangalore-based (the account owner's timezone), and they explicitly discuss compute costs**; join via LinkedIn sign-in + form, invite by WhatsApp/email | WhatsApp rules **ban promoting your own products** — participate honestly, answer cost questions, DM individuals only after a real exchange; disclose the project context |
| **The Inference Club** (Slack, launched Nov 2026 by RouterPlus/YC founder) — "engineers responsible for buying and running inference… what are you paying, what's been worth switching to" | The audience is _literally_ people who decide LLM spend                                                                                                   | DM the organizer for early access; intro yourself as a builder gathering 3 conversations                                                                                  |
| **Latent Space Discord** (discord.gg/xJJMRaWCRt)                                                                                                                                           | Highest-caliber applied-AI peer room; founders and agent builders                                                                                         | Contribution-gated: introduce yourself with a real build (MeterSift) — never cold-pitch                                                                                   |
| **MLOps Community Slack** (~31k, open registration)                                                                                                                                        | Many production-LLM engineers                                                                                                                             | Use #introductions + relevant channels; follow channel rules                                                                                                              |
| **HN / r/LocalLLaMA / r/SideProject**                                                                                                                                                      | Cost threads get real engagement                                                                                                                          | Value-first post (draft in `OUTREACH_MESSAGES.md` #3), tool link last                                                                                                     |
| **Warm network / alumni / local AI meetups**                                                                                                                                               | Highest response rate                                                                                                                                     | The account owner's own accounts only                                                                                                                                     |

## Participant slots (fill names privately; ✓ = confirmed only after a real reply)

| #   | Profile                                                     | Channel                                                       | Personalized angle                                                    | Status |
| --- | ----------------------------------------------------------- | ------------------------------------------------------------- | --------------------------------------------------------------------- | ------ |
| 1   | AI startup founder, seed/A, one live AI feature             | GenerativeAI Community (Bangalore) or warm network            | "You shipped X last month — 15 min on what your API bill looks like?" | open   |
| 2   | Founding engineer, YC-stage AI tool                         | Latent Space Discord                                          | Reply to a cost/model thread first, then DM                           | open   |
| 3   | Engineering manager, production LLM feature                 | The Inference Club                                            | Ask the "what are you paying / worth switching to" question directly  | open   |
| 4   | Indie hacker paying own API bill                            | r/SideProject / X                                             | Offer the no-login tool; ask for the one number they doubt            | open   |
| 5   | AI automation engineer (n8n/Zapier-style builders)          | MLOps Community Slack                                         | Batch/deferrable workloads angle — their jobs can wait 24 h           | open   |
| 6   | Open-source AI app maintainer                               | GitHub repos with public LLM usage + maintainer funding notes | Honest note: "your app's usage shape would make a good audit"         | open   |
| 7   | SaaS developer on OpenAI only                               | MLOps Community                                               | Single-provider tunnel vision angle                                   | open   |
| 8   | Engineering lead after a price change                       | X replies to price-change posts                               | Trigger-based email template #2                                       | open   |
| 9   | Agency builder running client chatbots                      | GenerativeAI Community WhatsApp                               | Multi-client spend visibility angle                                   | open   |
| 10  | Backup slot: anyone from the warm network who pays for APIs | Direct                                                        | Fill after the first yes                                              | open   |

Rules: every message from the account owner's own accounts; never mass-DM; one ask per message;
quote only with consent; a slot is "confirmed" only after a real human reply.

## Feedback form (ready to paste into Google Forms)

Creating the form programmatically through the account owner's Google account is **not possible
without bypassing OAuth consent restrictions**: the Forms API rejects tokens from the gcloud
default client (the refresh grant does not carry the `forms` scope; the consent flow warned that
extra scopes are blocked for gcloud's default client). No bypass was attempted. Two minutes
manually: open <https://forms.google.com> → blank form → paste the title/description below →
add the 12 questions (types noted).

**Title:** MeterSift feedback (2 minutes)
**Description:** Thanks for trying MeterSift, the free LLM cost audit: https://metersift.vercel.app
This form takes about 2 minutes. No login is collected; the contact email at the end is optional.
Answers may be quoted anonymously (role only) unless you tell us not to.

| #   | Question                                                                                                                                  | Type         | Required |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------- | ------------ | -------- |
| 1   | Which best describes you? (AI startup founder / indie AI dev / SaaS dev / AI automation engineer / EM / OSS AI maintainer / other)        | Dropdown     | yes      |
| 2   | Do you (or your team) pay for LLM API usage yourself? (Yes, I pay or approve the bill / company pays, I use APIs / No)                    | Radio        | yes      |
| 3   | Which LLM providers does your work use today? (OpenAI, Anthropic, Google, Mistral, DeepSeek, Groq, Together, other/self-hosted)           | Checkboxes   | no       |
| 4   | Rough monthly LLM API spend (<$100 / $100–1k / $1k–10k / >$10k / prefer not to say)                                                       | Radio        | yes      |
| 5   | Biggest cost-management challenge right now?                                                                                              | Paragraph    | yes      |
| 6   | Which of these have you used or evaluated? (caching / batch / routing / committed discounts / none)                                       | Checkboxes   | no       |
| 7   | After running an audit at https://metersift.vercel.app — did the recommendations seem trustworthy? What was wrong, missing or surprising? | Paragraph    | yes      |
| 8   | How accurate and useful did the cost numbers feel? (1–5 scale)                                                                            | Scale        | yes      |
| 9   | What functionality is missing before you'd use this for real decisions?                                                                   | Paragraph    | no       |
| 10  | Would you use MeterSift again (price changes / new workloads)? (Yes / Maybe / No)                                                         | Radio        | yes      |
| 11  | May we quote you anonymously (role only)? (Yes / No)                                                                                      | Radio        | yes      |
| 12  | Optional: email for a reply or price-drop alerts (leave blank to stay anonymous)                                                          | Short answer | no       |

No sensitive data is collected: no name, company, keys, or usage exports. Response data goes into
`CUSTOMER_CONVERSATIONS.md` only as genuine, consented notes (3+ direct quotes, role, stage,
spend band — per the assignment format).

## Working feedback channel (live 2026-12-17)

**https://metersift.vercel.app/feedback** — the 12-question questionnaire runs inside the app
(`app/feedback/page.tsx` → `POST /api/feedback` → `feedback_responses` table, RLS-protected,
rate-limited 5/10 min per IP, honeypotted, minimal PII, consent flag per response). Submission
handling verified end-to-end on production (synthetic row stored and deleted). Responses are
operator-controlled records — never auto-deleted; deletion on request via the contact email.

## Do questionnaire responses count as the 3 required conversations?

**Partially, at best — do not substitute without disclosure.** The official PDF asks for "notes
from three real conversations, 10–15 minutes each" with 3+ direct quotes, the most surprising
thing said, and what it changed in the product. A filled questionnaire provides role, spend band
and written feedback, but not a 10–15 minute dialogue. Honest treatment:

- A thorough questionnaire response **can support** a conversation entry when it is followed by a
  real two-way exchange (reply → answer → follow-up questions), logged with dates and method.
- A standalone form submission with no dialogue does **not** meet the brief's format on its own;
  record it as feedback evidence, not as one of the three conversations.
- In `CUSTOMER_CONVERSATIONS.md`, mark the interaction format per entry ("15-minute call",
  "email exchange over 2 days", "questionnaire + follow-up") so reviewers see exactly what
  happened. Never present async answers as a conversation.
