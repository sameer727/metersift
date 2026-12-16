# LLM provider research — 2026-12-16

Primary-source notes gathered while adding Google Gemini and Freepi adapters. These are live
official documentation pages fetched on 2026-12-16 (not memory). Raw HTML is not committed.

## Google Gemini (Gemini Developer API / Google AI Studio)

Sources:

- Models: <https://ai.google.dev/gemini-api/docs/models>
- Selected model: <https://ai.google.dev/gemini-api/docs/models/gemini-4-hydrogen>
- Pricing: <https://ai.google.dev/gemini-api/docs/pricing>
- Structured outputs: <https://ai.google.dev/gemini-api/docs/structured-output> (REST uses the
  Interactions API; markdown: <https://aistudio.google.com/docs/structured-output.md>)
- Interactions API overview: <https://aistudio.google.com/docs/interactions-overview.md>
- Create interaction reference:
  <https://aistudio.google.com/api-reference/interactions-api/create-interaction.md>
- Thinking: <https://aistudio.google.com/docs/thinking.md>
- API keys: <https://ai.google.dev/gemini-api/docs/api-key> /
  <https://aistudio.google.com/docs/api-key.md>
- Rate limits: <https://ai.google.dev/gemini-api/docs/rate-limits> /
  <https://aistudio.google.com/docs/rate-limits.md>

### API choice

- The docs state the **Interactions API** (`client.interactions`) is the default/recommended API
  as of June 2026; `generateContent` remains supported but is considered legacy.
- REST endpoint: `POST https://generativelanguage.googleapis.com/v1beta/interactions`.
- Auth header: `x-goog-api-key: $GEMINI_API_KEY` (header, never query string).
- Official structured-output REST examples send `Api-Revision: 2026-05-20`.
- Request fields used by this app: `model`, `system_instruction`, `input`, `store: false`,
  `generation_config: { max_output_tokens, thinking_level: "low" }`, and
  `response_format: { type: "text", mime_type: "application/json", schema: <JSON Schema> }`.
- `Api-Revision` pins the documented beta schema; `store: false` opts out of server-side
  interaction storage (default is storage: Free Tier 1 day, Paid Tier 55 days unless the project
  retention window is shortened).
- Gemini 4 models ignore custom `temperature`/`top_p`/`top_k` sampling values, so the adapter
  does not send `temperature` for Gemini.
- Response shape used by the adapter: `model`, `status` (`completed` expected), `steps[]` with
  `type: "model_output"` and `content[] { type: "text", text }`, and `usage` with
  `total_input_tokens`, `total_output_tokens`, `total_thought_tokens`, `total_tokens`.

### Selected model: `gemini-4-hydrogen`

Verified on the model page and pricing page on 2026-12-16:

- Stable model code `gemini-4-hydrogen`, latest update November 2026.
- Context window (unified input and output token limit): **1,048,576** tokens; default synchronous
  max output 65,536 tokens; long decode up to 1,048,576 tokens.
- Capabilities include **structured outputs supported**, text output, batch API, flex inference,
  implicit context caching, and thinking levels `low`, `medium`, `high`, `xhigh` (default `high`).
- Pricing (Standard tier, per 1M tokens): **$1.50 input / $7.50 output**, with output price
  including thinking tokens; context caching $0.075 (implicit only).
- Free tier: **input and output free of charge** for this model on the pricing page, with the
  page noting "Used to improve our products: Yes" for free tier and "No" for paid tier. Content
  on the free tier is used to improve Google's products; the Paid tier states content is not used
  to improve products. This is why production guidance recommends the paid tier for anything
  sensitive, and why the privacy page tells visitors not to enter confidential information.
- Batch tier is $0.75 / $3.75 per 1M (50% discount); the app's reservation uses standard paid
  prices (more conservative).

Why this model: lowest-cost current Gemini 4 model with a free tier, native JSON Schema output,
stable identifier, 1M context, and very low extraction cost per call. With the $5/day cap and
1,024 max output tokens, the worst-case reservation is roughly $0.018–$0.020 per call including
the response JSON Schema bytes, so roughly 250–350 calls/day depending on prompt length — well
within free-tier rate limits at typical usage, and capped even if billing is enabled.

### Thinking tokens and spend bound

- Docs: `max_output_tokens` sets the maximum number of generated tokens **including thought
  tokens**, enforced by the infrastructure; hitting it while thinking returns
  `incomplete`/truncated output and **still bills** the thinking tokens generated.
- Pricing page: output price includes thinking tokens.
- The adapter uses `thinking_level: "low"` for extraction, and normalizes billable output as
  `total_output_tokens + total_thought_tokens`.
- The reservation assumes `tokens_in <= (system prompt + user prompt + response schema bytes) +
  64 framing tokens` and `tokens_out <= 1024` (covering both final output and thinking tokens),
  priced at the verified catalog standard rates.

### API keys and quotas

- New keys created in Google AI Studio since May 28, 2026 are authorization keys by default,
  restricted to the Generative Language API. Standard keys must have explicit restrictions or
  requests are rejected; the docs also recommend restricting keys and disabling leaked keys.
- Rate limits are per project (not per key) and measured in RPM, TPM and RPD, with spend-based
  rate limits for some tiers; limits are visible in AI Studio and vary by usage tier. A rate-limit
  or spend-limit rejection is HTTP `429 RESOURCE_EXHAUSTED`, which the app maps to
  `rate_limited` and falls back to the manual form.
- Provider rate limits/free-tier quotas are separate from the application's $5/day spending cap;
  provider usage alerts/quota screens are not a hard app cap. The app's reservation ledger is the
  hard cap and does not assume a free tier is unlimited.

## Freepi Inference API (development only)

Sources:

- API docs: <https://freepi.ai/docs/api> / <https://freepi.ai/docs/api.md>
- Models and limits: <https://freepi.ai/docs/models-and-limits.md>
- Ads and privacy: <https://freepi.ai/docs/ads-and-privacy.md>
- Live model list (`GET https://inference.freepi.ai/v1/models`, no auth, 2026-12-16): returned
  `{"object":"list","data":[{"id":"deepseek-v4.1-flash","object":"model",...,"owned_by":"freepi"}]}`.

Verified facts:

- Base URL `https://inference.freepi.ai/v1`; OpenAI Chat Completions at `POST /v1/chat/completions`;
  `Authorization: Bearer <key>`; default model `deepseek-v4.1-flash`.
- No documentation guarantee that every OpenAI feature (for example `response_format`) is
  supported, so the adapter omits `response_format` and relies on the prompt JSON contract plus
  Zod validation.
- **First-turn consent:** the API requires explicit consent to Freepi's Terms of Service and
  Privacy Policy on the first message of a new session before answering. The docs describe that
  Freepi may store prompts/conversations for advertising and AI model training and may sell,
  license or share data with third parties.
- **Sponsored tool suggestions:** the API may surface a labelled Sponsored suggestion and pause
  for a decision. This app never auto-accepts consent or interactions with sponsored content; a
  consent/sponsored/non-schema response is returned as `unsupported_response` and the UI falls
  back to the manual form.
- Models/limits docs describe a free daily allowance set by the server (can change; resets in
  Eastern Time), up to 4 concurrent signed-in CLI sessions within the free allowance, and a
  slower lane after the free allowance. These are provider limits, not a guaranteed unlimited or
  permanently free production API.
- **Production restriction:** the adapter is disabled when `NODE_ENV=production`; production must
  use Google, Anthropic, OpenAI or explicit labelled mock. Only synthetic workload descriptions
  should be sent to Freepi during development.

## Live verification addendum (2026-12-16 evening)

After reading the docs above, real calls were made against a new Google Cloud project (`metersift-prod-20261216`, free tier, no billing) using a restricted API key. Results that changed the implementation:

- `gemini-4-neon` and `gemini-4-carbon`: Interactions API returned HTTP 429, free-tier quota limit 0.
- `gemini-4-hydrogen`: timed out on both `generateContent` and Interactions (no usable response).
- `gemini-3.5-flash-lite`: intermittent HTTP 503 "high demand".
- **`gemini-3.1-flash-lite`**: reliable, returned strict structured output via the Interactions API. Official pricing page (rendered on 2026-12-16) shows paid text **$0.25 input / $1.50 output** per 1M tokens, batch $0.125 / $0.75, cache read $0.025; source <https://ai.google.dev/gemini-api/docs/pricing>. Added to catalog as `2026.12.16.2` (23 models / 7 providers).
- The full JSON Schema originally sent with the prompt was rejected: HTTP 400 `invalid_request` — "The specified schema produces a constraint that has too many states for serving… integers or numbers with minimum/maximum bounds or strings with complex formats… long array length limits". The adapter now sends only object shape, required keys and enums; Zod enforces numeric bounds, lengths and provider/model matching in code.
- `thinking_level:"low"` on `gemini-3.1-flash-lite` produced one production response with ~710 thought tokens that hit the 15-second timeout. `thinking_level:"minimal"` (the model's supported default setting) produced 0 thought tokens in all five production smoke cases (1.75–3.25 s). Adapter now uses `minimal` for 3.1 Flash-Lite and keeps `low` for Gemini 4 models. Max output tokens (1,024) still covers thinking + answer, so the spend reservation bound is unchanged.
- Free-tier data-use terms remain as described in `PROMPTS.md` / privacy page: free-tier content may be used to improve Google products; paid tier not used. No billing account was attached and no payment was made.
