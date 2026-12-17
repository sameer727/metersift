# Pricing Sources

Revalidated 2026-12-17 against the live official pages for **all seven providers** (OpenAI, Anthropic, Google on 2026-12-16/17; DeepSeek, Mistral, Groq, Together on 2026-12-17): no price changed; context windows re-confirmed. One availability change — Google deprecated Gemini 4 Argon effective 2026-12-15 (evidence: `docs/evidence/pricing-revalidation-2026-12-17.json` and `docs/evidence/pricing-revalidation-2026-12-17-remaining.json`).

Every price in the engine lives in `lib/pricing/catalog.ts` and traces to an official vendor pricing page below.
Catalog version: **2026.12.16.2** · Prices checked on **2026-12-16** (UTC). All amounts are USD per 1,000,000 tokens, list price, excluding taxes.
The catalog is machine-validated with `npm run validate:pricing` (`lib/pricing/validate-catalog.ts`): duplicates, unit-wrong or non-integer micro-USD prices, cache-read prices not cheaper than input, batch discounts that are missing, wrong or claimed for providers that do not publish one, missing or off-host sources, invalid tiers/quality levels, undocumented preview models, and drift against this file and `MODEL_TIERS.md` all fail the check.

**Availability classes used in this file and the catalog:**

- **public** — generally available at the listed price (22 of 23 catalog models).
- **preview** — publicly listed but vendor-marked preview, may change or be withdrawn: `groq-qwen3.8-27b` only; flagged in catalog `availability`, conditions, `MODEL_TIERS.md` and the UI.
- **enterprise / contact sales** (excluded, no public price): Groq Llama 3.1 8B and Llama 3.3 70B.
- **deprecated / superseded** (excluded to keep the option set current): older Anthropic models listed on the pricing page (Fable 5.1, Fable 5, Haiku 4.5, Sonnet 5/4.6/4.5, Opus 5/4.8/4.7/4.6/4.5) and older Gemini 3.x Flash models.
- **unverified** (excluded unless a vendor page confirms them): all third-party aggregator prices; see verification note 3.
  Prices are stored in the catalog as integer micro-USD per 1M tokens so sub-cent rates (for example $0.0048) stay exact.

> Verification notes: text extracts of the fetched official pages are committed in `docs/source/pricing-probes-2026-12-16/` (raw HTML snapshots are kept locally and gitignored because of size and third-party embedded tokens). A page fetch alone does not prove the numbers; each value below was read from the fetched page's pricing table or model page. Where a source was ambiguous or self-contradictory, that is recorded in "Verification notes" at the bottom.

## OpenAI

Source: https://platform.openai.com/docs/pricing — Standard tier, Short context (≤272,000 input tokens). Prices per 1M tokens unless noted.

- gpt-6.3-astra: input $8.00 / output $40.00 -- https://platform.openai.com/docs/pricing -- checked 2026-12-16
- gpt-6.3-astra prompt caching: write $10.00 (30m) / $20.00 (12h) / read $0.40 per 1M tokens -- https://platform.openai.com/docs/pricing -- checked 2026-12-16
- gpt-6.3-astra Batch API: input $4.00 / output $20.00 -- https://platform.openai.com/docs/pricing -- checked 2026-12-16
- gpt-6.2-sol: input $2.00 / output $10.00 -- https://platform.openai.com/docs/pricing -- checked 2026-12-16
- gpt-6.2-sol prompt caching: write $2.50 (30m) / $5.00 (12h) / read $0.10 per 1M tokens -- https://platform.openai.com/docs/pricing -- checked 2026-12-16
- gpt-6.2-sol Batch API: input $1.00 / output $5.00 -- https://platform.openai.com/docs/pricing -- checked 2026-12-16
- gpt-6.1-terra: input $1.00 / output $5.00 -- https://platform.openai.com/docs/pricing -- checked 2026-12-16
- gpt-6.1-terra prompt caching: write $1.25 (30m) / $2.50 (12h) / read $0.05 per 1M tokens -- https://platform.openai.com/docs/pricing -- checked 2026-12-16
- gpt-6.1-terra Batch API: input $0.50 / output $2.50 -- https://platform.openai.com/docs/pricing -- checked 2026-12-16
- gpt-6-luna: input $0.10 / output $0.50 -- https://platform.openai.com/docs/pricing -- checked 2026-12-16
- gpt-6-luna prompt caching: write $0.125 (30m) / $0.25 (12h) / read $0.01 per 1M tokens -- https://platform.openai.com/docs/pricing -- checked 2026-12-16
- gpt-6-luna Batch API: input $0.05 / output $0.25 -- https://platform.openai.com/docs/pricing -- checked 2026-12-16

Conditions modelled: Standard tier, Short context. "Long" rates apply above 272K input tokens and are **not** modelled; workloads with more than 272K input tokens are excluded from OpenAI recommendations. The cheaper 30-minute cache-write price is modelled. Fast/Ultrafast tiers exist (2× and 3× Standard) and are not modelled.

## Anthropic

Source: https://www.anthropic.com/pricing — API pricing. "Prompt caching pricing reflects 5-minute TTL." Batch processing is 50% off.

- claude-fable-5-2 (Claude Fable 5.2): input $8.00 / output $40.00 -- https://www.anthropic.com/pricing -- checked 2026-12-16
- claude-fable-5-2 prompt caching: write $10.00 / read $0.20 per 1M tokens -- https://www.anthropic.com/pricing -- checked 2026-12-16
- claude-fable-5-2 batch (50% off): input $4.00 / output $20.00 -- https://www.anthropic.com/pricing -- checked 2026-12-16
- claude-opus-5-5 (Claude Opus 5.5): input $4.00 / output $20.00 -- https://www.anthropic.com/pricing -- checked 2026-12-16
- claude-opus-5-5 prompt caching: write $5.00 / read $0.20 per 1M tokens -- https://www.anthropic.com/pricing -- checked 2026-12-16
- claude-opus-5-5 batch (50% off): input $2.00 / output $10.00 -- https://www.anthropic.com/pricing -- checked 2026-12-16
- claude-sonnet-5-5 (Claude Sonnet 5.5): input $2.00 / output $10.00 -- https://www.anthropic.com/pricing -- checked 2026-12-16
- claude-sonnet-5-5 prompt caching: write $2.50 / read $0.10 per 1M tokens -- https://www.anthropic.com/pricing -- checked 2026-12-16
- claude-sonnet-5-5 batch (50% off): input $1.00 / output $5.00 -- https://www.anthropic.com/pricing -- checked 2026-12-16
- claude-haiku-5-5 (Claude Haiku 5.5, prompts ≤100K tokens): input $0.10 / output $0.50 -- https://www.anthropic.com/pricing -- checked 2026-12-16
- claude-haiku-5-5 prompt caching (≤100K prompts): write $0.125 / read $0.01 per 1M tokens -- https://www.anthropic.com/pricing -- checked 2026-12-16
- claude-haiku-5-5 batch (50% off): input $0.05 / output $0.25 -- https://www.anthropic.com/pricing -- checked 2026-12-16

Conditions modelled: Haiku 5.5 is modelled at the ≤100K-prompt rates; published >100K rates are $0.50 input / $2.50 output with 5× higher cache prices. Anthropic lists older models (Fable 5.1, Haiku 4.5, Sonnet 5, Opus 5, Fable 5, Sonnet 4.6/4.5, Opus 4.x) that are not in the catalog to keep the option set current.

## Google (Gemini on Vertex AI)

Source: https://cloud.google.com/vertex-ai/generative-ai/pricing — Gemini platform pricing, Global region, Standard tier (Batch/Deferred is 50% of Standard; Non-global is 1.1×).

- gemini-4-argon: input $4.00 / output $20.00 (rate effective December 1, 2026) -- https://cloud.google.com/vertex-ai/generative-ai/pricing -- checked 2026-12-16 -- NOTE: deprecated by Google effective December 15, 2026 (https://ai.google.dev/gemini-api/docs/deprecations, re-checked 2026-12-17); kept for existing-usage pricing only, never recommended
- gemini-4-argon prompt caching: read $0.20 / write N/A -- https://cloud.google.com/vertex-ai/generative-ai/pricing -- checked 2026-12-16
- gemini-4-argon batch (50% off): input $2.00 / output $10.00 -- https://cloud.google.com/vertex-ai/generative-ai/pricing -- checked 2026-12-16
- gemini-4-neon: input $3.00 / output $15.00 -- https://cloud.google.com/vertex-ai/generative-ai/pricing -- checked 2026-12-16
- gemini-4-neon prompt caching: read $0.15 / write $3.75 (listed as effective January 12, 2027) -- https://cloud.google.com/vertex-ai/generative-ai/pricing -- checked 2026-12-16
- gemini-4-neon batch (50% off): input $1.50 / output $7.50 -- https://cloud.google.com/vertex-ai/generative-ai/pricing -- checked 2026-12-16
- gemini-4-hydrogen: input $1.50 / output $7.50 -- https://cloud.google.com/vertex-ai/generative-ai/pricing -- checked 2026-12-16
- gemini-4-hydrogen prompt caching: read $0.075 / write $1.875 (effective January 12, 2027) -- https://cloud.google.com/vertex-ai/generative-ai/pricing -- checked 2026-12-16
- gemini-4-hydrogen batch (50% off): input $0.75 / output $3.75 -- https://cloud.google.com/vertex-ai/generative-ai/pricing -- checked 2026-12-16
- gemini-3.1-flash-lite: input $0.25 / output $1.50 (text; audio input $0.50 not modelled) -- https://ai.google.dev/gemini-api/docs/pricing -- checked 2026-12-16
- gemini-3.1-flash-lite prompt caching: read $0.025 / write N/A (storage $1.00 per 1M tokens/hour, not modelled) -- https://ai.google.dev/gemini-api/docs/pricing -- checked 2026-12-16
- gemini-3.1-flash-lite batch (50% off, text): input $0.125 / output $0.75 -- https://ai.google.dev/gemini-api/docs/pricing -- checked 2026-12-16

Conditions modelled: Global region. The Gemini 4 Argon (and Carbon) list price changed on December 1, 2026 from $2/$10 to $4/$20; the catalog uses the December 1, 2026 price because audits run after that date. Priority tier (1.8×) is not modelled. Gemini 3.1 Flash-Lite uses Gemini Developer API text pricing ($0.25/$1.50 paid, batch $0.125/$0.75, cache read $0.025; audio input and cache storage not modelled). Its free tier is free of charge while free-tier content may be used to improve Google products; paid-tier content is not used. The app reserves at paid rates so the daily cap holds even if the key is upgraded. Verification note: on 2026-12-16 a new Google Cloud project's API key received HTTP 429 free-tier limit 0 for Gemini 4 Neon/Carbon and timed out on Gemini 4 Hydrogen, while `gemini-3.1-flash-lite` completed Interactions API and full structured-output requests reliably; `gemini-3.5-flash-lite` returned transient 503 high-demand responses. See docs/source/provider-research-2026-12-16.md.

## DeepSeek

Source: https://api-docs.deepseek.com/quick_start/pricing — per-1M prices. **Peak rates used conservatively; off-peak is half.**

- deepseek-v4-pro: input $1.32 (cache miss, peak) / output $3.96 (peak) -- https://api-docs.deepseek.com/quick_start/pricing -- checked 2026-12-16
- deepseek-v4-pro prompt caching: cache hit $0.044 (peak) / write: no premium published -- https://api-docs.deepseek.com/quick_start/pricing -- checked 2026-12-16
- deepseek-v4-pro batch: not published on the pricing page — not modelled -- https://api-docs.deepseek.com/quick_start/pricing -- checked 2026-12-16
- deepseek-flash (DeepSeek-V4.1-Flash-1214): input $0.30 (cache miss, peak) / output $1.20 (peak) -- https://api-docs.deepseek.com/quick_start/pricing -- checked 2026-12-16
- deepseek-flash prompt caching: cache hit $0.006 (peak) / write: no premium published -- https://api-docs.deepseek.com/quick_start/pricing -- checked 2026-12-16
- deepseek-flash batch: not published on the pricing page — not modelled -- https://api-docs.deepseek.com/quick_start/pricing -- checked 2026-12-16

Conditions modelled: Peak hours are 01:00–04:00 and 06:00–10:00 UTC Monday–Friday excluding Chinese public holidays; off-peak is half of peak. Audits use peak rates so savings are not overstated. Context length 1M. DeepSeek publishes two models (no separate mid-tier).

## Mistral AI

Sources: model pages on docs.mistral.ai, plus https://mistral.ai/pricing for batch/cache policy.

- mistral-large-4 (Mistral Large 4): input $0.70 / output $2.10 -- https://docs.mistral.ai/models/mistral-large-4-0 -- checked 2026-12-16
- mistral-large-4 prompt caching: cached input $0.07 / write: no premium published -- https://docs.mistral.ai/models/mistral-large-4-0 -- checked 2026-12-16
- mistral-large-4 batch (50% off): input $0.35 / output $1.05 -- https://mistral.ai/pricing -- checked 2026-12-16
- mistral-small-4 (Mistral Small 4): input $0.15 / output $0.60 -- https://docs.mistral.ai/models/mistral-small-4-0-26-03 -- checked 2026-12-16
- mistral-small-4 prompt caching: no cached price listed on the model page — not modelled -- https://docs.mistral.ai/models/mistral-small-4-0-26-03 -- checked 2026-12-16
- mistral-small-4 batch (50% off): input $0.075 / output $0.30 -- https://mistral.ai/pricing -- checked 2026-12-16
- ministral-3-3b (Ministral 3, 3B): input $0.10 / output $0.10 -- https://docs.mistral.ai/models/ministral-3-3b-25-12 -- checked 2026-12-16
- ministral-3-3b prompt caching: no cached price listed on the model page — not modelled -- https://docs.mistral.ai/models/ministral-3-3b-25-12 -- checked 2026-12-16
- ministral-3-3b batch (50% off): input $0.05 / output $0.05 -- https://mistral.ai/pricing -- checked 2026-12-16

Conditions modelled: context 1M (Large 4) / 256K (Small 4, Ministral 3B); Large 4, Small 4 and Ministral 3 are open-weight (Small 4 and Ministral 3 are Apache 2.0 on their model pages). Batch discount comes from Mistral's pricing FAQ ("Batch processing ... reduces the price by 50%").

## Groq (hosted open-weight models)

Source: https://console.groq.com/docs/models — Production and Preview model tables.

- groq-gpt-oss-120b (openai/gpt-oss-120b): input $0.33 / output $0.71 -- https://console.groq.com/docs/models -- checked 2026-12-16
- groq-gpt-oss-120b prompt caching: no cache price listed — not modelled -- https://console.groq.com/docs/models -- checked 2026-12-16
- groq-gpt-oss-120b batch: no verified batch discount on the fetched pages — not modelled -- https://console.groq.com/docs/models -- checked 2026-12-16
- groq-qwen3.8-27b (qwen/qwen3.8-27b, preview): input $0.80 / output $4.00 -- https://console.groq.com/docs/models -- checked 2026-12-16
- groq-gpt-oss-20b (openai/gpt-oss-20b): input $0.17 / output $0.36 -- https://console.groq.com/docs/models -- checked 2026-12-16

Conditions modelled: context 131,072 tokens for all three. Qwen3.8 27B is a preview model and may be discontinued at short notice. Llama 3.1 8B and Llama 3.3 70B are listed as Enterprise / Contact Sales (no published price) and are excluded. Groq's docs navigation lists Batch Processing, but its docs pages are client-rendered and returned no readable price/discount terms, so batch savings are **not** claimed for Groq.

## Together AI (hosted open-weight models)

Source: https://www.together.ai/pricing — serverless per-1M token prices and batch docs at https://docs.together.ai/docs/batch-inference.

- together-kimi-k3.1-pro (Kimi K3.1 Pro): input $2.00 / output $10.00 -- https://www.together.ai/pricing -- checked 2026-12-16
- together-kimi-k3.1-pro prompt caching: cached input $0.20 / write: no premium published -- https://www.together.ai/pricing -- checked 2026-12-16
- together-glm-5.3 (GLM-5.3): input $1.26 / output $3.96 -- https://www.together.ai/pricing -- checked 2026-12-16
- together-glm-5.3 prompt caching: cached input $0.234 -- https://www.together.ai/pricing -- checked 2026-12-16
- together-minimax-m3.1-flash (MiniMax M3.1 Flash): input $0.15 / output $0.60 -- https://www.together.ai/pricing -- checked 2026-12-16
- together-minimax-m3.1-flash prompt caching: cached input $0.015 -- https://www.together.ai/pricing -- checked 2026-12-16

Conditions modelled: Together's batch docs say only "selected serverless models run at 50% off batch rates" and list audio/transcription models (whisper, parakeet); "Models not listed run at standard rates." Chat models therefore get **no** batch savings in the engine. Context windows were not shown on the fetched pricing page and are treated as unknown (not used as a filter).

## Verification notes (what was checked and what was rejected)

1. **Gemini 4 price change caught during verification.** The first Gemini 4 Argon row on Vertex AI was the "through November 30, 2026" price ($2/$10). A second row shows the "starting December 1, 2026" price ($4/$20). Because audits run in December 2026, the catalog uses $4/$20 and the condition is recorded on the model.
2. **Mistral: FAQ example vs model page.** The Mistral pricing FAQ uses an illustrative sentence ("Mistral Large costs $0.5 /M in and $1.5 /M out"), which conflicts with the official Mistral Large 4 model page ($0.70 / $2.10). The specific, current model page is used and the discrepancy is documented here.
3. **Third-party aggregators rejected.** A third-party price page listed Gemini 4 Hydrogen at $0.50/$3.00 while the official Vertex page lists $1.50/$7.50. Official vendor pages are the only source of truth in the catalog.
4. **Unavailable vs zero vs unsupported.** A `null` cached price means the provider publishes no cache price for that model (caching savings are $0 and the UI says so). A `null` batch price means no verified batch price applies. Neither is treated as a free feature.
5. **What is not modelled.** Fast/Priority tiers, non-global Google regions, Anthropic >100K-prompt Haiku rates, OpenAI Long-context rates, and DeepSeek off-peak discounts are excluded. Each is a place where the real bill could be higher (we model conservatively) or lower (off-peak DeepSeek) than the estimate.

## Independent re-verification (2026-12-16, review pass)

Every value below was re-read from the committed page extracts in `docs/source/pricing-probes-2026-12-16/` and matched the catalog:

| Provider  | Extract used                                                                                                                                                    | Values confirmed                                                                                                                                                                                            |
| --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| OpenAI    | `txt_alt_platform.openai.com.txt`                                                                                                                               | Standard table: astra $8/$40, cached $0.40, write $10, batch $4/$20; sol $2/$10/$0.10/$2.50, batch $1/$5; terra $1/$5/$0.05/$1.25, batch $0.50/$2.50; luna $0.10/$0.50/$0.01/$0.125, batch $0.05/$0.25.     |
| Anthropic | `txt_www.anthropic.com.txt`                                                                                                                                     | Fable 5.2 $8/$40, read $0.20, write $10; Opus 5.5 $4/$20, read $0.20, write $5; Sonnet 5.5 $2/$10, read $0.10, write $2.50; Haiku 5.5 $0.10/$0.50, read $0.01, write $0.125 (≤100K prompts); batch 50%.     |
| Google    | `txt_alt_cloud.google.com.txt`                                                                                                                                  | Gemini 4 Argon $4/$20 from 2026-12-01 (was $2/$10), Neon $3/$15, Hydrogen $1.50/$7.50; cache read $0.20/$0.15/$0.075; batch 50% of standard; Argon has no published cache-write price.                      |
| DeepSeek  | `txt_api-docs.deepseek.com.txt`                                                                                                                                 | Peak: v4-pro cache hit $0.044 / miss $1.32 / output $3.96; flash cache hit $0.006 / miss $0.30 / output $1.20; off-peak is half; no batch price.                                                            |
| Mistral   | `zt_mistral-large-4-0-26-10.txt` (fetched 2026-12-16 during this review), `zt_mistral-small-4-0-26-03.txt`, `zt_ministral-3-3b-25-12.txt`, `txt_mistral.ai.txt` | Large 4 (v26.10): $0.70 input, $0.07 cached, $2.10 output, 1M context, open weights; Small 4: $0.15/$0.60, 256K; Ministral 3 3B: $0.10/$0.10, 256K; FAQ confirms batch reduces price by 50%.                |
| Groq      | `txt_alt_console.groq.com.txt`                                                                                                                                  | gpt-oss-120b $0.33/$0.71, gpt-oss-20b $0.17/$0.36, qwen3.8-27b $0.80/$4.00 (preview); 131,072 context; no cache or batch price published.                                                                   |
| Together  | `txt_www.together.ai.txt`                                                                                                                                       | Kimi K3.1 Pro $2.00 / cached $0.20 / $10.00; GLM-5.3 $1.26 / cached $0.234 / $3.96; MiniMax M3.1 Flash $0.15 / cached $0.015 / $0.60; batch list contains no chat models, so no batch discount is modelled. |

One gap was closed during this pass: the Mistral Large 4 model page was not preserved in the original extract set, so it was re-fetched and saved as `zt_mistral-large-4-0-26-10.txt` and the values matched. The Qwen3.8 27B model is the only **preview** entry (`availability: "preview"`); all other 21 models are public list prices. Enterprise-only (Groq Llama 3.1 8B / 3.3 70B), superseded models and third-party aggregator prices are excluded as listed above.

## Re-check procedure

1. Fetch each official source URL above on the verification date.
2. Compare every number with `lib/pricing/catalog.ts` (`usd(x)` converts dollars per 1M to micro-USD per 1M).
3. Update `PRICING_CHECKED_AT`, `PRICING_CATALOG_VERSION`, and this file's checked dates.
4. Run `npm test` — `tests/unit/pricing/catalog.test.ts` fails if prices are non-positive, cache/batch prices exceed standard prices, or sources/dates are missing.
