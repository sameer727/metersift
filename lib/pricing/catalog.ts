import type {
  ModelCatalogEntry,
  ModelPricing,
  ProviderId,
  ProviderModelTier,
  QualityLevel,
  TaskType,
  TokenPrice,
} from "./types";
import { PROVIDER_IDS } from "./types";

export const PRICING_CHECKED_AT = "2026-12-16";
export const PRICING_CATALOG_VERSION = "2026.12.16.2";

/** USD per 1M tokens → integer micro-USD per 1M tokens. */
const usd = (dollarsPerMillion: number): number => Math.round(dollarsPerMillion * 1_000_000);

function price(
  input: number,
  output: number,
  cachedInput: number | null = null,
  cacheWrite: number | null = null,
): TokenPrice {
  return {
    inputMicroUsdPer1M: usd(input),
    outputMicroUsdPer1M: usd(output),
    cachedInputMicroUsdPer1M: cachedInput === null ? null : usd(cachedInput),
    cacheWriteMicroUsdPer1M: cacheWrite === null ? null : usd(cacheWrite),
  };
}

function batch(input: number, output: number) {
  return { inputMicroUsdPer1M: usd(input), outputMicroUsdPer1M: usd(output) };
}

function quality(
  chat: QualityLevel,
  classification: QualityLevel,
  summarisation: QualityLevel,
  code: QualityLevel,
  rag: QualityLevel,
  agentic: QualityLevel,
): Record<TaskType, QualityLevel> {
  return {
    chat,
    classification_extraction: classification,
    summarisation,
    code_generation: code,
    rag_qa: rag,
    agentic_multi_step: agentic,
  };
}

const ALL_FRONTIER = quality(
  "frontier",
  "frontier",
  "frontier",
  "frontier",
  "frontier",
  "frontier",
);
const ALL_STRONG = quality("strong", "strong", "strong", "strong", "strong", "strong");

const SOURCE_OPENAI = "https://platform.openai.com/docs/pricing";
const SOURCE_ANTHROPIC = "https://www.anthropic.com/pricing";
const SOURCE_GOOGLE = "https://cloud.google.com/vertex-ai/generative-ai/pricing";
const SOURCE_GOOGLE_DEVELOPER = "https://ai.google.dev/gemini-api/docs/pricing";
const SOURCE_DEEPSEEK = "https://api-docs.deepseek.com/quick_start/pricing";
const SOURCE_MISTRAL_LARGE = "https://docs.mistral.ai/models/mistral-large-4-0";
const SOURCE_MISTRAL_SMALL = "https://docs.mistral.ai/models/mistral-small-4-0-26-03";
const SOURCE_MISTRAL_MINI = "https://docs.mistral.ai/models/ministral-3-3b-25-12";
const SOURCE_MISTRAL_BATCH = "https://mistral.ai/pricing";
const SOURCE_GROQ = "https://console.groq.com/docs/models";
const SOURCE_TOGETHER = "https://www.together.ai/pricing";

const CHECKED = PRICING_CHECKED_AT;

/** Versioned, source-cited pricing catalog. Every price traces to PRICING_SOURCES.md. */
export const MODEL_CATALOG: ModelCatalogEntry[] = [
  // ---------------- OpenAI (Standard tier, short context ≤272K input tokens) ----------------
  {
    modelId: "gpt-6.3-astra",
    availability: "public",
    displayName: "GPT-6.3 Astra",
    provider: "openai",
    providerTier: "flagship",
    openWeight: false,
    contextWindowTokens: 272_000,
    standard: price(8, 40, 0.4, 10),
    batch: batch(4, 20),
    sourceUrl: SOURCE_OPENAI,
    checkedAt: CHECKED,
    conditions: [
      "Standard pricing, Short context (up to 272,000 input tokens); Long rates apply above that and are not modelled.",
      "Cache write is $10.00/1M for 30m cache and $20.00/1M for 12h cache; the cheaper 30m write rate is modelled.",
      "Batch API rates are 50% of Standard and apply only to the Batch API.",
    ],
    quality: ALL_FRONTIER,
    capabilities: ["chat", "prompt_caching", "batch_api"],
  },
  {
    modelId: "gpt-6.2-sol",
    availability: "public",
    displayName: "GPT-6.2 Sol",
    provider: "openai",
    providerTier: "mid",
    openWeight: false,
    contextWindowTokens: 272_000,
    standard: price(2, 10, 0.1, 2.5),
    batch: batch(1, 5),
    sourceUrl: SOURCE_OPENAI,
    checkedAt: CHECKED,
    conditions: [
      "Standard pricing, Short context (up to 272,000 input tokens).",
      "Cache write modelled at the 30m rate ($2.50/1M); 12h write is $5.00/1M.",
      "Batch API rates are 50% of Standard.",
    ],
    quality: ALL_STRONG,
    capabilities: ["chat", "prompt_caching", "batch_api"],
  },
  {
    modelId: "gpt-6.1-terra",
    availability: "public",
    displayName: "GPT-6.1 Terra",
    provider: "openai",
    providerTier: "mid",
    openWeight: false,
    contextWindowTokens: 272_000,
    standard: price(1, 5, 0.05, 1.25),
    batch: batch(0.5, 2.5),
    sourceUrl: SOURCE_OPENAI,
    checkedAt: CHECKED,
    conditions: [
      "Standard pricing, Short context (up to 272,000 input tokens).",
      "Cache write modelled at the 30m rate ($1.25/1M); 12h write is $2.50/1M.",
      "Batch API rates are 50% of Standard.",
    ],
    quality: quality("strong", "strong", "strong", "capable", "capable", "capable"),
    capabilities: ["chat", "prompt_caching", "batch_api"],
  },
  {
    modelId: "gpt-6-luna",
    availability: "public",
    displayName: "GPT-6 Luna",
    provider: "openai",
    providerTier: "small",
    openWeight: false,
    contextWindowTokens: 272_000,
    standard: price(0.1, 0.5, 0.01, 0.125),
    batch: batch(0.05, 0.25),
    sourceUrl: SOURCE_OPENAI,
    checkedAt: CHECKED,
    conditions: [
      "Standard pricing, Short context (up to 272,000 input tokens).",
      "Cache write modelled at the 30m rate ($0.125/1M); 12h write is $0.25/1M.",
      "Batch API rates are 50% of Standard.",
    ],
    quality: quality("capable", "capable", "capable", "light", "light", "light"),
    capabilities: ["chat", "prompt_caching", "batch_api"],
  },

  // ---------------- Anthropic ----------------
  {
    modelId: "claude-fable-5-2",
    availability: "public",
    displayName: "Claude Fable 5.2",
    provider: "anthropic",
    providerTier: "flagship",
    openWeight: false,
    contextWindowTokens: null,
    standard: price(8, 40, 0.2, 10),
    batch: batch(4, 20),
    sourceUrl: SOURCE_ANTHROPIC,
    checkedAt: CHECKED,
    conditions: [
      "Prompt caching prices reflect the 5-minute TTL as published.",
      "Batch processing is 50% off list price.",
      "Context window not stated on the pricing page; not used as an eligibility filter.",
    ],
    quality: ALL_FRONTIER,
    capabilities: ["chat", "prompt_caching", "batch_api", "agents"],
  },
  {
    modelId: "claude-opus-5-5",
    availability: "public",
    displayName: "Claude Opus 5.5",
    provider: "anthropic",
    providerTier: "flagship",
    openWeight: false,
    contextWindowTokens: null,
    standard: price(4, 20, 0.2, 5),
    batch: batch(2, 10),
    sourceUrl: SOURCE_ANTHROPIC,
    checkedAt: CHECKED,
    conditions: [
      "Prompt caching prices reflect the 5-minute TTL as published.",
      "Batch processing is 50% off list price.",
    ],
    quality: ALL_FRONTIER,
    capabilities: ["chat", "prompt_caching", "batch_api", "agents"],
  },
  {
    modelId: "claude-sonnet-5-5",
    availability: "public",
    displayName: "Claude Sonnet 5.5",
    provider: "anthropic",
    providerTier: "mid",
    openWeight: false,
    contextWindowTokens: null,
    standard: price(2, 10, 0.1, 2.5),
    batch: batch(1, 5),
    sourceUrl: SOURCE_ANTHROPIC,
    checkedAt: CHECKED,
    conditions: [
      "Prompt caching prices reflect the 5-minute TTL as published.",
      "Batch processing is 50% off list price.",
    ],
    quality: ALL_STRONG,
    capabilities: ["chat", "prompt_caching", "batch_api", "agents"],
  },
  {
    modelId: "claude-haiku-5-5",
    availability: "public",
    displayName: "Claude Haiku 5.5",
    provider: "anthropic",
    providerTier: "small",
    openWeight: false,
    contextWindowTokens: null,
    // Modelled at the published ≤100K-prompt rates. Prompts >100K cost $0.50 in / $2.50 out.
    standard: price(0.1, 0.5, 0.01, 0.125),
    batch: batch(0.05, 0.25),
    sourceUrl: SOURCE_ANTHROPIC,
    checkedAt: CHECKED,
    conditions: [
      "Modelled at published rates for prompts ≤100K tokens; prompts >100K are $0.50 input / $2.50 output per 1M and cache read/write are 5× higher.",
      "Prompt caching reflects the 5-minute TTL; batch processing is 50% off list price.",
    ],
    quality: quality("capable", "strong", "strong", "capable", "capable", "light"),
    capabilities: ["chat", "prompt_caching", "batch_api"],
  },

  // ---------------- Google (Vertex AI / Gemini platform pricing, Global region, Standard tier) ----------------
  {
    modelId: "gemini-4-argon",
    availability: "deprecated",
    displayName: "Gemini 4 Argon",
    provider: "google",
    providerTier: "flagship",
    openWeight: false,
    contextWindowTokens: null,
    // Reflecting the December 1, 2026 price ($4/$20; it was $2/$10 through Nov 30, 2026).
    standard: price(4, 20, 0.2, null),
    batch: batch(2, 10),
    sourceUrl: SOURCE_GOOGLE,
    checkedAt: CHECKED,
    conditions: [
      "Price shown is the Gemini 4 Argon rate starting December 1, 2026 ($4 input / $20 output per 1M); it was $2/$10 through November 30, 2026.",
      "Google deprecated Gemini 4 Argon effective December 15, 2026 (https://ai.google.dev/gemini-api/docs/deprecations); kept here only to price existing usage — MeterSift never recommends it.",
      "Global region Standard tier; Non-global region is 1.1×. Batch/Deferred is 50% of Standard.",
      "Cache write is listed as N/A; cache read is $0.20/1M.",
    ],
    quality: ALL_FRONTIER,
    capabilities: ["chat", "prompt_caching", "batch_api"],
  },
  {
    modelId: "gemini-4-neon",
    availability: "public",
    displayName: "Gemini 4 Neon",
    provider: "google",
    providerTier: "mid",
    openWeight: false,
    contextWindowTokens: null,
    standard: price(3, 15, 0.15, 3.75),
    batch: batch(1.5, 7.5),
    sourceUrl: SOURCE_GOOGLE,
    checkedAt: CHECKED,
    conditions: [
      "Global region Standard tier; Non-global region is 1.1×. Batch/Deferred is 50% of Standard.",
      "Cache write price ($3.75/1M) is published as effective January 12, 2027; modelled as charged today.",
    ],
    quality: ALL_STRONG,
    capabilities: ["chat", "prompt_caching", "batch_api"],
  },
  {
    modelId: "gemini-4-hydrogen",
    availability: "public",
    displayName: "Gemini 4 Hydrogen",
    provider: "google",
    providerTier: "small",
    openWeight: false,
    contextWindowTokens: null,
    standard: price(1.5, 7.5, 0.075, 1.875),
    batch: batch(0.75, 3.75),
    sourceUrl: SOURCE_GOOGLE,
    checkedAt: CHECKED,
    conditions: [
      "Global region Standard tier; Non-global region is 1.1×. Batch/Deferred is 50% of Standard.",
      "Cache write price ($1.875/1M) is published as effective January 12, 2027; modelled as charged today.",
    ],
    quality: quality("capable", "strong", "strong", "capable", "capable", "light"),
    capabilities: ["chat", "prompt_caching", "batch_api"],
  },
  {
    modelId: "gemini-3.1-flash-lite",
    availability: "public",
    displayName: "Gemini 3.1 Flash-Lite",
    provider: "google",
    providerTier: "small",
    openWeight: false,
    contextWindowTokens: 1_048_576,
    standard: price(0.25, 1.5, 0.025, null),
    batch: batch(0.125, 0.75),
    sourceUrl: SOURCE_GOOGLE_DEVELOPER,
    checkedAt: CHECKED,
    conditions: [
      "Gemini Developer API (Google AI Studio) Standard tier, paid text price: $0.25 input / $1.50 output per 1M tokens; output includes thinking tokens. Audio input is $0.50/1M and is not modelled; workloads are assumed text.",
      "Free tier is available with input/output free of charge, but free-tier content may be used to improve Google products; the app still reserves at paid rates so the $5/day cap holds if the key is upgraded.",
      "Batch tier is 50% of Standard for text ($0.125 input / $0.75 output). Context caching is $0.025/1M cached input plus $1.00/1M tokens/hour storage; storage is not modelled in token pricing.",
    ],
    quality: quality("capable", "strong", "strong", "capable", "capable", "light"),
    capabilities: ["chat", "prompt_caching", "batch_api"],
  },

  // ---------------- DeepSeek (peak rates used conservatively; off-peak is half) ----------------
  {
    modelId: "deepseek-v4-pro",
    availability: "public",
    displayName: "DeepSeek V4 Pro",
    provider: "deepseek",
    providerTier: "flagship",
    openWeight: false,
    contextWindowTokens: 1_000_000,
    standard: price(1.32, 3.96, 0.044, null),
    batch: null,
    sourceUrl: SOURCE_DEEPSEEK,
    checkedAt: CHECKED,
    conditions: [
      "Peak-rate pricing used conservatively (cache miss $1.32 input / $3.96 output per 1M; cache hit $0.044). Off-peak is half price.",
      "Peak hours: 01:00–04:00 and 06:00–10:00 UTC Mon–Fri excluding Chinese public holidays.",
      "Cache writes have no published premium. No batch API discount was published for chat models.",
    ],
    quality: ALL_FRONTIER,
    capabilities: ["chat", "prompt_caching", "reasoning"],
  },
  {
    modelId: "deepseek-flash",
    availability: "public",
    displayName: "DeepSeek V4.1 Flash",
    provider: "deepseek",
    providerTier: "small",
    openWeight: false,
    contextWindowTokens: 1_000_000,
    standard: price(0.3, 1.2, 0.006, null),
    batch: null,
    sourceUrl: SOURCE_DEEPSEEK,
    checkedAt: CHECKED,
    conditions: [
      "Peak-rate pricing used conservatively (cache miss $0.30 input / $1.20 output per 1M; cache hit $0.006). Off-peak is half price.",
      "DeepSeek currently publishes two models (deepseek-v4-pro and deepseek-flash); there is no separate mid-tier model on its pricing page.",
      "Cache writes have no published premium. No batch API discount was published for chat models.",
    ],
    quality: quality("strong", "strong", "strong", "capable", "capable", "capable"),
    capabilities: ["chat", "prompt_caching", "reasoning"],
  },

  // ---------------- Mistral AI ----------------
  {
    modelId: "mistral-large-4",
    availability: "public",
    displayName: "Mistral Large 4",
    provider: "mistral",
    providerTier: "flagship",
    openWeight: true,
    contextWindowTokens: 1_000_000,
    standard: price(0.7, 2.1, 0.07, null),
    batch: batch(0.35, 1.05),
    sourceUrl: SOURCE_MISTRAL_LARGE,
    checkedAt: CHECKED,
    conditions: [
      "Official model page pricing: $0.70 input / $0.07 cached input / $2.10 output per 1M, 1M context.",
      `Batch processing reduces price by 50% per Mistral's pricing FAQ (${SOURCE_MISTRAL_BATCH}); open-weight licence.`,
    ],
    quality: ALL_FRONTIER,
    capabilities: ["chat", "structured_outputs", "function_calling", "batch_api", "agents"],
  },
  {
    modelId: "mistral-small-4",
    availability: "public",
    displayName: "Mistral Small 4",
    provider: "mistral",
    providerTier: "mid",
    openWeight: true,
    contextWindowTokens: 256_000,
    standard: price(0.15, 0.6, null, null),
    batch: batch(0.075, 0.3),
    sourceUrl: SOURCE_MISTRAL_SMALL,
    checkedAt: CHECKED,
    conditions: [
      "Official model page pricing: $0.15 input / $0.60 output per 1M, 256K context, Apache 2.0.",
      "No cached-input price is listed on the model page, so prompt caching is not modelled for this model.",
      `Batch processing reduces price by 50% per Mistral's pricing FAQ (${SOURCE_MISTRAL_BATCH}).`,
    ],
    quality: quality("strong", "strong", "strong", "capable", "capable", "light"),
    capabilities: ["chat", "structured_outputs", "function_calling", "batch_api"],
  },
  {
    modelId: "ministral-3-3b",
    availability: "public",
    displayName: "Ministral 3 (3B)",
    provider: "mistral",
    providerTier: "small",
    openWeight: true,
    contextWindowTokens: 256_000,
    standard: price(0.1, 0.1, null, null),
    batch: batch(0.05, 0.05),
    sourceUrl: SOURCE_MISTRAL_MINI,
    checkedAt: CHECKED,
    conditions: [
      "Official model page pricing: $0.10 input / $0.10 output per 1M, 256K context, Apache 2.0.",
      "No cached-input price is listed on the model page, so prompt caching is not modelled for this model.",
      `Batch processing reduces price by 50% per Mistral's pricing FAQ (${SOURCE_MISTRAL_BATCH}).`,
    ],
    quality: quality("capable", "capable", "capable", "light", "light", "light"),
    capabilities: ["chat", "structured_outputs", "function_calling", "batch_api"],
  },

  // ---------------- Groq (hosted open-weight models) ----------------
  {
    modelId: "groq-gpt-oss-120b",
    availability: "public",
    displayName: "GPT-OSS 120B (Groq)",
    provider: "groq",
    providerTier: "flagship",
    openWeight: true,
    contextWindowTokens: 131_072,
    standard: price(0.33, 0.71, null, null),
    batch: null,
    sourceUrl: SOURCE_GROQ,
    checkedAt: CHECKED,
    conditions: [
      "Production model pricing: $0.33 input / $0.71 output per 1M, 131,072 context.",
      "No prompt-caching price and no verified batch discount on the fetched pages; neither lever is modelled.",
      "Llama 3.1 8B and Llama 3.3 70B are listed as Enterprise/Contact Sales and are excluded (no published price).",
    ],
    quality: quality("strong", "strong", "strong", "capable", "strong", "capable"),
    capabilities: ["chat", "open_weight", "reasoning"],
  },
  {
    modelId: "groq-qwen3.8-27b",
    availability: "preview",
    displayName: "Qwen3.8 27B (Groq, preview)",
    provider: "groq",
    providerTier: "mid",
    openWeight: true,
    contextWindowTokens: 131_072,
    standard: price(0.8, 4, null, null),
    batch: null,
    sourceUrl: SOURCE_GROQ,
    checkedAt: CHECKED,
    conditions: [
      "Preview model pricing: $0.80 input / $4.00 output per 1M, 131,072 context; preview models may be discontinued at short notice.",
      "No prompt-caching price and no verified batch discount on the fetched pages; neither lever is modelled.",
    ],
    quality: quality("capable", "strong", "strong", "capable", "capable", "light"),
    capabilities: ["chat", "open_weight"],
  },
  {
    modelId: "groq-gpt-oss-20b",
    availability: "public",
    displayName: "GPT-OSS 20B (Groq)",
    provider: "groq",
    providerTier: "small",
    openWeight: true,
    contextWindowTokens: 131_072,
    standard: price(0.17, 0.36, null, null),
    batch: null,
    sourceUrl: SOURCE_GROQ,
    checkedAt: CHECKED,
    conditions: [
      "Production model pricing: $0.17 input / $0.36 output per 1M, 131,072 context.",
      "No prompt-caching price and no verified batch discount on the fetched pages; neither lever is modelled.",
    ],
    quality: quality("capable", "capable", "capable", "light", "light", "light"),
    capabilities: ["chat", "open_weight"],
  },

  // ---------------- Together AI (hosted open-weight models) ----------------
  {
    modelId: "together-kimi-k3.1-pro",
    availability: "public",
    displayName: "Kimi K3.1 Pro (Together)",
    provider: "together",
    providerTier: "flagship",
    openWeight: true,
    contextWindowTokens: null,
    standard: price(2, 10, 0.2, null),
    batch: null,
    sourceUrl: SOURCE_TOGETHER,
    checkedAt: CHECKED,
    conditions: [
      "Serverless pricing: $2.00 input / $0.20 cached input / $10.00 output per 1M.",
      "Together's batch discount applies only to selected models (audio/transcription); chat models run at standard rates, so batch is not modelled.",
      "Context window not verified on the fetched page; not used as an eligibility filter.",
    ],
    quality: ALL_STRONG,
    capabilities: ["chat", "open_weight"],
  },
  {
    modelId: "together-glm-5.3",
    availability: "public",
    displayName: "GLM-5.3 (Together)",
    provider: "together",
    providerTier: "mid",
    openWeight: true,
    contextWindowTokens: null,
    standard: price(1.26, 3.96, 0.234, null),
    batch: null,
    sourceUrl: SOURCE_TOGETHER,
    checkedAt: CHECKED,
    conditions: [
      "Serverless pricing: $1.26 input / $0.234 cached input / $3.96 output per 1M.",
      "Together's batch discount does not cover this chat model, so batch is not modelled.",
      "Context window not verified on the fetched page; not used as an eligibility filter.",
    ],
    quality: quality("strong", "strong", "strong", "capable", "capable", "capable"),
    capabilities: ["chat", "open_weight"],
  },
  {
    modelId: "together-minimax-m3.1-flash",
    availability: "public",
    displayName: "MiniMax M3.1 Flash (Together)",
    provider: "together",
    providerTier: "small",
    openWeight: true,
    contextWindowTokens: null,
    standard: price(0.15, 0.6, 0.015, null),
    batch: null,
    sourceUrl: SOURCE_TOGETHER,
    checkedAt: CHECKED,
    conditions: [
      "Serverless pricing: $0.15 input / $0.015 cached input / $0.60 output per 1M.",
      "Together's batch discount does not cover this chat model, so batch is not modelled.",
      "Context window not verified on the fetched page; not used as an eligibility filter.",
    ],
    quality: quality("capable", "capable", "capable", "light", "light", "light"),
    capabilities: ["chat", "open_weight"],
  },
];

const BY_ID = new Map<string, ModelCatalogEntry>(MODEL_CATALOG.map((m) => [m.modelId, m]));

export const PRICING_CATALOG: ModelCatalogEntry[] = [...MODEL_CATALOG];

export function getModelPricing(modelId: string): ModelCatalogEntry | undefined {
  return BY_ID.get(modelId);
}

export function listProviders(): ProviderId[] {
  return NUMBERED_PROVIDERS.filter((p) => MODEL_CATALOG.some((m) => m.provider === p));
}

function modelPricing(m: ModelCatalogEntry): ModelPricing {
  return {
    modelId: m.modelId,
    displayName: m.displayName,
    provider: m.provider,
    providerTier: m.providerTier,
    availability: m.availability,
    openWeight: m.openWeight,
    contextWindowTokens: m.contextWindowTokens,
    standard: m.standard,
    batch: m.batch,
    sourceUrl: m.sourceUrl,
    checkedAt: m.checkedAt,
    conditions: m.conditions,
  };
}

const NUMBERED_PROVIDERS: readonly ProviderId[] = PROVIDER_IDS;

/** Transform helper kept exported for callers that only need pricing fields. */
export function toModelPricing(model: ModelCatalogEntry): ModelPricing {
  return modelPricing(model);
}

export function modelsByProvider(provider: ProviderId): ModelCatalogEntry[] {
  return MODEL_CATALOG.filter((m) => m.provider === provider);
}

export function tierOrder(tier: ProviderModelTier): number {
  return tier === "flagship" ? 0 : tier === "mid" ? 1 : 2;
}
