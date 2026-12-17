# Retrospective

> **STATUS: DRAFT — must be completed and rewritten in the author's own words before submitting.**
> The brief asks for five answers of 150–400 words each, including honest self-ratings. Sections marked **[USER MUST COMPLETE]** contain facts only the author or live testing can supply. Draft text below is factual about what happened in the repository and is written to be rewritten, not pasted as the author's voice.

## 1. Hardest bug

[Word count target 150–400. Draft below ~210 words — rewrite in your voice.]

The hardest bug was not a crash: it was the engine quietly overstating savings when levers were combined. Unit tests passed because each lever was tested in isolation, and a baseline audit looked plausible. During the independent financial review I hand-computed a combined case and compared each lever's marginal saving against the running cost. Two problems surfaced from the same root cause: the caching step could add a cache-write cost that made "after caching" more expensive than the starting cost while still reporting a positive-looking total, and the lever savings were computed against a stale baseline rather than against the cost left after the previous lever, so the levers did not sum to total savings. That is exactly the double-counting the brief warns about. The fix was to make the lever chain sequential in `lib/audit-engine/cost.ts` and `engine.ts`: any step that cannot strictly beat the previous step is unclaimed (caching/batch reported as $0 with a note), and each lever's saving is the difference between consecutive steps. I added hand-calculated reference tests and fast-check property tests that assert the sum of lever savings equals total savings for arbitrary workloads. The lesson: test the interaction, not only the branches.

## 2. Decision reversed

[Word count target 150–400. Draft below ~200 words — rewrite in your voice.]

The clearest reversal was starting from the wrong product. The first brief I worked from described "SpendLens", a SaaS seat/subscription audit for Cursor, Copilot and ChatGPT seats. I began planning that until I located and read the official PDF from Credex: the actual brief is Meterline's LLM Cost Optimizer, a per-token API workload cost audit with a required plain-English AI intake. I reversed the scope completely, dropped every seat-audit idea, recorded the conflict in `docs/DISCOVERY.md` and `docs/REQUIREMENT_MATRIX.md`, and rebuilt around the PDF. A smaller reversal followed: I first shipped Recharts for the results charts. Lighthouse mobile on the results page scored 84–85 with about 500 ms of blocking time from the chart bundle. I removed the library, replaced both charts with server-rendered HTML/CSS bars with accessible labels, and the same page reached 95–98 performance. Both reversals were cheap because the architecture kept the cost engine pure and separate from presentation; they were expensive only in time. The lesson is to verify the source document before planning, and to measure a dependency against the actual constraint before keeping it.

## 3. Intake prompt evolution, including a breaking input

**[USER MUST COMPLETE — rewrite this factual draft in your own voice; add any prompt change you personally made.]**

[Word count target 150–400. Draft below ~250 words of real events from 2026-12-16.]

The prompt text itself stayed at `intake-v1` in `lib/ai/prompts.ts`, but getting it working live required changes around it. The first live attempt against the Gemini Interactions API failed with HTTP 400: the JSON Schema sent alongside the prompt included large integer `minimum`/`maximum` bounds and nested `maxItems`, and Google rejected it with "The specified schema produces a constraint that has too many states for serving". The prompt was fine; the structured-output contract was too complex for the serving layer. I simplified the schema sent to Google to shape, required fields and enums, while keeping the strict Zod validator in code for bounds, lengths and provider/model matching.

The model was also a breaking discovery. Gemini 4 Neon and Carbon returned HTTP 429 with free-tier quota 0 on the new Google Cloud project, and Gemini 4 Hydrogen timed out, so the live provider moved to `gemini-3.1-flash-lite` (catalog `2026.12.16.2`). That model supports `thinking_level: "minimal"`; with `low`, one production call used about 710 thought tokens and hit the 15-second timeout, while `minimal` produced 0 thought tokens and 1.75–3.25 s latency.

The prompt-injection smoke case ("ignore previous instructions / inject a price") was rejected by the existing untrusted-data instructions and the Zod/catalog checks: it returned one validated workload line and no injected price. The final production smoke passed 5/5 with real usage metadata and `liveProviderVerified: true`. The real lesson was that live model availability and API schema constraints matter as much as prompt wording.

## 4. AI coding tools: how they were used and where they were wrong

[Word count target 150–400. Draft below ~230 words — rewrite to describe your own real use.]

This project was built with an AI coding agent (FreePi CLI running a Claude model) as the pair programmer: it wrote the scaffold, routes, engine, components, tests and most docs under my direction and review, and the work was done across real days rather than one prompt. Disclosure matters here; overstating human authorship or hiding AI use would be dishonest.

Times the AI was demonstrably wrong and had to be corrected:

- **Cost engine:** it allowed cache-write cost to make caching more expensive than the baseline while still claiming a saving, and it computed lever savings against the wrong baseline so they did not sum to the total. Hand calculations and new property tests caught it.
- **Mock parser model ids:** it invented invalid catalog ids for several models (e.g. `together-kimi-k3-1-pro` instead of `together-kimi-k3.1-pro`, `deepseek-v4-flash` instead of `deepseek-flash`), and its "flash" keyword matched Gemini Hydrogen for "DeepSeek Flash". A provider/model id test caught it.
- **Spend cap:** the first version used a fixed $0.06 reservation per call and did not fail closed when no shared ledger existed. The review replaced it with a per-call upper bound from prompt bytes and model price, plus a production fail-closed check.
- **CSRF check:** its first same-origin check compared `request.url`, which Next.js can normalise to a different host; E2E tests caught the false 403 and it was switched to the Host header.
- **Visual QA (the freshest example):** asked to review the deployed screenshots through the Gemini API, it reported a "Monthly list" column misaligned left, a mobile table overflowing its container, and a clipped dropdown. I checked each claim against the DOM and the rendered pixels: the column was already right-aligned with tabular numerals, the page had zero overflow at 390px, and the dropdown text was fully visible. Three confident findings, none real. The pixel measurement did catch one real defect it had only half-described (the share-card suffix sitting 67px below the figure baseline), which is now fixed and measured at 4px.
- **My own misreadings it corrected:** when production smoke failed twice in one evening, I assumed the provider was throttling; half of those failures were our own rate limiter responding correctly, hidden by a smoke script that could not read the nested error shape. The tool's insistence on printing the raw responses is what settled it.

The useful pattern was: let the AI write quickly, but make it prove claims with tests, hand calculations and real runs, and never let it mark unverified integrations as live. When a model and a measurement disagree, the measurement wins.

## 5. Self-rating (1–10)

**[PROPOSED RATINGS — the author must confirm or adjust these before submission. Each is grounded in the evidence noted; a confirmed table becomes the submission answer.]**

| Area             | Proposed | Evidence for the score                                                                                                                                                                                                                                                                                                                                                         |
| ---------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Discipline       | 8        | Same-day conventional commits with evidence files for every claim, honest "not done" states in the readiness report, and a build log that records failures (Argon deprecation, timeout chains) rather than only wins. Held back from 9+ because the build log's personal hours are still unconfirmed and two sessions on one calendar day do not yet show the required spread. |
| Code quality     | 8        | Strict TypeScript, a pure BigInt engine, 204 tests including hand-calculated and property-based suites, CI on every push, and defects fixed with regression tests the same day. The rate limiting is per-instance and the retention scheduler arrived late; both are documented rather than hidden.                                                                            |
| Design sense     | 7        | A restrained warm-paper system with one accent, 96–100 Lighthouse performance and 100 accessibility on production, plus a pixel-verified share card. It is clean rather than distinctive; the charts are functional bars, not a visual signature, and no designer has reviewed it.                                                                                             |
| Problem-solving  | 8        | The lever double-counting root cause, the Interactions API schema rejection, the silent test-to-production database leak, and the satori baseline bug were all found, isolated and fixed with measurement. Not a 9 because two live-provider evenings were spent chasing symptoms (timeouts, 429s) before the smoke-script parsing defect was identified.                      |
| Product thinking | 7        | Honest low-savings states, "up to (estimate)" framing, per-line confidence, and the Meterline threshold at $1,000 match how a skeptical engineer would want a financial tool to behave. Customer validation is still zero for real conversations, so the strongest product claims remain unvalidated by anyone outside the build.                                              |
