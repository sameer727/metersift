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

**[USER MUST COMPLETE — needs a live LLM key.]**

What exists today (mock/unit verified only):

- Current prompt version is `intake-v1` in `lib/ai/prompts.ts` (documented in `PROMPTS.md`). It wraps the user description in `<description>` tags, states that the text is data, lists the allowlisted provider ids, catalog model ids, task types and quality values, and requires every guessed field in an `inferred` array.
- With a fake provider in tests, it rejects injected output, unknown model ids, extra fields such as a price override, more than 8 lines and absurd token counts (15 tests).
- No live provider experiments have been run yet, so there is no honest before/after prompt version or a real "breaking input" experience to report.

To complete this answer: run the prompt against the configured provider, record at least one breaking input (for example a description that names an unlisted model or mixes two providers in one sentence), revise the prompt, and document the old prompt, the new prompt, the model output verbatim and the change (150–400 words).

## 4. AI coding tools: how they were used and where they were wrong

[Word count target 150–400. Draft below ~230 words — rewrite to describe your own real use.]

This project was built with an AI coding agent (FreePi CLI running a Claude model) as the pair programmer: it wrote the scaffold, routes, engine, components, tests and most docs under my direction and review, and the work was done across real days rather than one prompt. Disclosure matters here; overstating human authorship or hiding AI use would be dishonest.

Times the AI was demonstrably wrong and had to be corrected:

- **Cost engine:** it allowed cache-write cost to make caching more expensive than the baseline while still claiming a saving, and it computed lever savings against the wrong baseline so they did not sum to the total. Hand calculations and new property tests caught it.
- **Mock parser model ids:** it invented invalid catalog ids for several models (e.g. `together-kimi-k3-1-pro` instead of `together-kimi-k3.1-pro`, `deepseek-v4-flash` instead of `deepseek-flash`), and its "flash" keyword matched Gemini Hydrogen for "DeepSeek Flash". A provider/model id test caught it.
- **Spend cap:** the first version used a fixed $0.06 reservation per call and did not fail closed when no shared ledger existed. The review replaced it with a per-call upper bound from prompt bytes and model price, plus a production fail-closed check.
- **CSRF check:** its first same-origin check compared `request.url`, which Next.js can normalise to a different host; E2E tests caught the false 403 and it was switched to the Host header.

The useful pattern was: let the AI write quickly, but make it prove claims with tests, hand calculations and real runs — and never let it mark unverified integrations as live.

## 5. Self-rating (1–10)

**[USER MUST COMPLETE — these are your ratings, not the AI's.]**

| Area             | Score (1–10) | One-sentence reason                                                                                                                                 |
| ---------------- | ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| Discipline       | [ ]          | [e.g. what the build log and commit cadence actually show; note commits currently sit on 1 of the required 5 days until you add the remaining days] |
| Code quality     | [ ]          | [e.g. what you would point to: typed pure engine, 170+ tests, CI, or what is still weak]                                                            |
| Design sense     | [ ]          | [e.g. what you think of the warm-paper visual direction and where it falls short]                                                                   |
| Problem-solving  | [ ]          | [e.g. the hardest bug you personally debugged]                                                                                                      |
| Product thinking | [ ]          | [e.g. the honest-under-$50 report and the Meterline lead threshold]                                                                                 |

Guidance: be specific and honest; a 7 with a sharp reason and a named gap reads better than a 10.
