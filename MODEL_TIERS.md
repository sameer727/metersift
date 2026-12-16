# Model Tiers

The engine never decides that "Model X is better" by name or reputation. Each model has a **quality level for each task type**, and a workload's **quality requirement** sets the minimum level a replacement model must reach:

| Quality requirement | Minimum level  | Meaning in the engine                                                    |
| ------------------- | -------------- | ------------------------------------------------------------------------ |
| Must stay frontier  | `frontier` (3) | Only frontier-class models qualify                                       |
| Good enough is fine | `strong` (2)   | Strong or frontier models qualify                                        |
| Cheapest that works | `capable` (1)  | Capable, strong or frontier models qualify; `light` models never qualify |

Levels: **frontier** (highest), **strong**, **capable**, **light** (below the bar for paying workloads on that task).

Task types: chat, classification/extraction, summarisation, code generation, RAG/Q&A, agentic/multi-step (from the brief).

## Sources used for placements

Every placement below rests on public vendor documentation fetched during the submission week (2026-12-16), stored in `docs/source/pricing-probes-2026-12-16/`:

- **Anthropic** — https://www.anthropic.com/pricing describes the models: Fable 5.2 "Next generation intelligence for long-running agents"; Opus 5.5 "Daily driver for agentic coding and enterprise work"; Sonnet 5.5 "High-performance model for coding and agents"; Haiku 5.5 "Fastest, most cost-efficient model".
- **OpenAI** — https://platform.openai.com/docs/pricing lists the current family under "Flagship models" (GPT-6.3 Astra, GPT-6.2 Sol, GPT-6.1 Terra, GPT-6 Luna) with a clear price ladder ($8/$40 → $2/$10 → $1/$5 → $0.10/$0.50).
- **Google** — https://cloud.google.com/vertex-ai/generative-ai/pricing lists the Gemini 4 family (Argon, Carbon, Neon, Hydrogen) with price ladder Argon/Carbon $4/$20 → Neon $3/$15 → Hydrogen $1.5/$7.5. Gemini 3.1 Flash-Lite is positioned on the Gemini Developer API pricing page (https://ai.google.dev/gemini-api/docs/pricing) as a cost-efficient high-volume model at $0.25/$1.50 (text), and is the live free-tier model in this deployment.
- **DeepSeek** — https://api-docs.deepseek.com/quick_start/pricing lists deepseek-v4-pro and deepseek-flash; the page describes deepseek-flash as the updated V4.1-Flash with improved agent capabilities at 1/4 the price of V4 Pro.
- **Mistral** — model pages: Mistral Large 4 ("state-of-the-art among open weights on cybersecurity, finance, and manufacturing", 1M context, $0.70/$2.10); Mistral Small 4 ($0.15/$0.60, 256K); Ministral 3 3B ($0.10/$0.10, 256K).
- **Groq** — https://console.groq.com/docs/models calls GPT-OSS 120B "OpenAI's flagship open-weight language model with 120 billion parameters, built [with] browser search and code execution, and reasoning capabilities"; GPT-OSS 20B is its smaller sibling; Qwen3.8 27B is a preview model.

## Where judgment was used (and how)

There is no single public benchmark covering every Dec 2026 model on all six task types that we could verify in the submission window. So placement uses a documented rule plus vendor positioning, and **every judgment call is flagged here**:

1. **Flagship = frontier on all tasks.** Each provider's top-priced / flagship-positioned model (GPT-6.3 Astra, Claude Fable 5.2, Claude Opus 5.5, Gemini 4 Argon, DeepSeek V4 Pro, Mistral Large 4) is placed at `frontier` for all six task types. This is the vendor's own positioning plus price ladder; no benchmark needed to say a vendor's flagship can do the vendor's tasks.
2. **Mid-tier = strong on most tasks, capable on agentic/code where the vendor positions it as a lighter model.** GPT-6.2 Sol and Claude Sonnet 5.5 and Kimi K3.1 Pro are `strong` across the board. GPT-6.1 Terra, Mistral Small 4, GLM-5.3, Qwen3.8 27B (Groq) are `strong` on chat/classification/summarisation and `capable` on code/RAG, and `capable` or `light` on agentic multi-step because long-horizon agent work is where smaller models most often fail. **Judgment.**
3. **Small models = capable on simple tasks, light on hard ones.** GPT-6 Luna, Claude Haiku 5.5, Gemini 4 Hydrogen, Ministral 3 3B, GPT-OSS 20B, MiniMax M3.1 Flash, DeepSeek Flash are `capable` for chat/classification/summarisation (DeepSeek Flash is `strong` on chat/classification/summarisation and `capable` on code/RAG/agentic) and `light` for code generation, RAG/Q&A and agentic work — except Haiku 5.5 / Gemini 4 Hydrogen / DeepSeek Flash which keep `capable` on code and RAG. **Judgment.**
4. **Anthropic Haiku 5.5 is `strong` for classification and summarisation** despite being the smallest Anthropic model, because Anthropic positions it as the cost-efficient model in a frontier family. **Judgment.**
5. **Groq Qwen3.8 27B is a preview model**, so even where it is `strong` on classification/summarisation it is marked as preview in the catalog conditions, and it can be recommended at the user's own risk. **Judgment.**
6. **Open-weight hosts are not automatically frontier.** GPT-OSS 120B and Kimi K3.1 Pro top out at `strong`, not `frontier`, so a "must stay frontier" workload is never moved to a hosted open-weight model. **Judgment.**
7. **Context windows are only used where verified.** Known: OpenAI 272K, DeepSeek 1M, Mistral Large 4 1M / Small 4 & Ministral 3 256K, Groq 131K. Unknown (`null`): Anthropic, Google, Together. Unknown context is never used to disqualify a model, and lowers confidence from high to medium.

## Quality matrix

| Model                       | Provider  | Tier          | Chat     | Class/Extract | Summary  | Code     | RAG/Q&A  | Agentic  |
| --------------------------- | --------- | ------------- | -------- | ------------- | -------- | -------- | -------- | -------- |
| gpt-6.3-astra               | OpenAI    | flagship      | frontier | frontier      | frontier | frontier | frontier | frontier |
| gpt-6.2-sol                 | OpenAI    | mid           | strong   | strong        | strong   | strong   | strong   | strong   |
| gpt-6.1-terra               | OpenAI    | mid           | strong   | strong        | strong   | capable  | capable  | capable  |
| gpt-6-luna                  | OpenAI    | small         | capable  | capable       | capable  | light    | light    | light    |
| claude-fable-5-2            | Anthropic | flagship      | frontier | frontier      | frontier | frontier | frontier | frontier |
| claude-opus-5-5             | Anthropic | flagship      | frontier | frontier      | frontier | frontier | frontier | frontier |
| claude-sonnet-5-5           | Anthropic | mid           | strong   | strong        | strong   | strong   | strong   | strong   |
| claude-haiku-5-5            | Anthropic | small         | capable  | strong        | strong   | capable  | capable  | light    |
| gemini-4-argon              | Google    | flagship      | frontier | frontier      | frontier | frontier | frontier | frontier | (deprecated by Google 2026-12-15; never recommended) |
| gemini-4-neon               | Google    | mid           | strong   | strong        | strong   | strong   | strong   | strong   |
| gemini-4-hydrogen           | Google    | small         | capable  | strong        | strong   | capable  | capable  | light    |
| gemini-3.1-flash-lite       | Google    | small         | capable  | strong        | strong   | capable  | capable  | light    |
| deepseek-v4-pro             | DeepSeek  | flagship      | frontier | frontier      | frontier | frontier | frontier | frontier |
| deepseek-flash              | DeepSeek  | small         | strong   | strong        | strong   | capable  | capable  | capable  |
| mistral-large-4             | Mistral   | flagship      | frontier | frontier      | frontier | frontier | frontier | frontier |
| mistral-small-4             | Mistral   | mid           | strong   | strong        | strong   | capable  | capable  | light    |
| ministral-3-3b              | Mistral   | small         | capable  | capable       | capable  | light    | light    | light    |
| groq-gpt-oss-120b           | Groq      | flagship      | strong   | strong        | strong   | capable  | strong   | capable  |
| groq-qwen3.8-27b            | Groq      | mid (preview) | capable  | strong        | strong   | capable  | capable  | light    |
| groq-gpt-oss-20b            | Groq      | small         | capable  | capable       | capable  | light    | light    | light    |
| together-kimi-k3.1-pro      | Together  | flagship      | strong   | strong        | strong   | strong   | strong   | strong   |
| together-glm-5.3            | Together  | mid           | strong   | strong        | strong   | capable  | capable  | capable  |
| together-minimax-m3.1-flash | Together  | small         | capable  | capable       | capable  | light    | light    | light    |

Machine-readable source of truth: `quality` field on each entry in `lib/pricing/catalog.ts`, verified by `tests/unit/pricing/catalog.test.ts`.

## How routing uses tiers

Routing moves a default 40% of requests to the cheapest `small`-tier model that is at least `capable` for the task. If no small model reaches `capable` for that task type (for example agentic work on most vendors), routing is not applied. Workloads marked "must stay frontier" are never routed.

## Caveats

- These are engineering placements, not a standardized leaderboard score. A team with an eval suite for their own data should treat the tier as a starting point and test the recommended model against their eval before switching.
- Models without a published context window are never excluded on context grounds; that is why confidence drops to "medium" when the recommendation relies on one.
- Model line-ups change fast (Gemini 4 Argon's price doubled on December 1, 2026). `PRICING_SOURCES.md` records the re-check procedure and `checkedAt` dates drive staleness warnings in the engine.
