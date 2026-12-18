# MeterSift demo recording

- **Recording:** `docs/demo/metersift-demo-narrated.mp4` (1 min 52 s, 1280×830, H.264 + AAC, burned-in captions in a 110 px band below the page; re-recorded 2026-12-18 against <https://metersift.vercel.app> so the share link on screen is the report the narration describes — <https://metersift.vercel.app/share/oDLcztLq1D1zybFL>)
- **Narration disclosure:** the voiceover is **AI-generated** — synthesized locally with the Windows SAPI system voice "Microsoft David Desktop" from this script. It is not a human recording and does not imitate any person. Segments were aligned to recorded interaction milestones (`.data/demo-milestones.json`); captions are burned into the video.
- **Audio:** the mp4 includes the synthesized narration track. Record your own voice (or present live) if you prefer a human voice.
- **Data shown:** a fictional sample workload, not a real customer. No credentials, API keys, email addresses or real customer data appear.
- **What the recording actually shows:** landing page → live plain-English extraction by Google Gemini (`gemini-3.1-flash-lite`) → editable review step → generated report with the deterministic savings breakdown → interactive simulator → email-capture form (not submitted) → public share link and sanitized public report.
- **Verification:** the captions were reviewed frame-by-frame after the 2026-12-17 re-render (no overlap, no mojibake) and caption starts were measured within 0.143 s of each spoken onset; see `docs/VISUAL_QA_REPORT.md`.

## Narration script (about 2 minutes)

**0:00–0:08 — Landing page**

> "This is MeterSift, a free LLM cost audit. Most teams are paying list price for every token and have no idea which of their workloads could move to a cheaper model without breaking quality. MeterSift answers that in one short flow."

**0:08–0:40 — Describe the workload in plain English**

> "I'll describe a realistic workload instead of filling in a spreadsheet: a customer-support assistant on GPT-6.2 Sol, sixty thousand chats a month, about fifteen hundred input tokens and four hundred output tokens per chat, with a shared system prompt and a batchable nightly share. The description goes to our server, which calls Google Gemini for one job only — turning this paragraph into structured workload lines. The model never calculates a price. Every number is checked against the pricing catalog in code, and anything I did not state is marked as inferred so I can correct it."

**0:40–1:05 — Review and generate the report**

> "Here is the extracted line. I can edit any field before generating the report. The same deterministic engine runs in the browser preview and on the server, so the number I see now is the number that gets saved. It prices the workload from official list prices, then applies the five levers in a fixed order: right-size the model, prompt caching, batch pricing, routing, and Meterline committed capacity — each on the cost that remains, so nothing is double-counted."

**1:05–1:35 — Results and simulator**

> "The report separates current spend from optimised spend, shows which levers contribute what, and explains the trade-off for every line. I can open the 'what if' simulator and change assumptions like the committed-capacity discount; the report itself stays unchanged. Prices are sourced and dated, and the assumptions and limitations are listed on the same page rather than hidden."

**1:35–1:55 — Email capture and public share**

> "If I want the link later, I can enter an email — the form is clearly separate from marketing consent and the app reports the real email status. Or I can create a public share link. That page is built from an allowlist: totals, models, volumes and savings, but never my email, company, label or private link. The share page also has a generated social preview card."

**1:55–2:05 — Close**

> "The whole thing is live at metersift dot vercel dot app, with the source code and pricing methodology linked from the footer. It is a free audit designed to show where the savings are — and where Meterline's committed-capacity offer can help."

## Suggested on-screen check before sharing

1. Confirm the public share link in the recording still resolves (test records are cleaned up periodically; the recording already shows the flow).
2. Confirm the email field was not submitted — the live form is visible but stays unsent in this take.
3. Confirm no browser devtools, terminal or credential screens are visible.
4. Keep the disclosure that the workload is fictional.
