export const PROVIDER_IDS = [
  "openai",
  "anthropic",
  "google",
  "deepseek",
  "mistral",
  "groq",
  "together",
] as const;

export type ProviderId = (typeof PROVIDER_IDS)[number];

export const PROVIDER_NAMES: Record<ProviderId, string> = {
  openai: "OpenAI",
  anthropic: "Anthropic",
  google: "Google (Gemini)",
  deepseek: "DeepSeek",
  mistral: "Mistral AI",
  groq: "Groq",
  together: "Together AI",
};

export const TASK_TYPES = [
  "chat",
  "classification_extraction",
  "summarisation",
  "code_generation",
  "rag_qa",
  "agentic_multi_step",
] as const;

export type TaskType = (typeof TASK_TYPES)[number];

export const TASK_TYPE_LABELS: Record<TaskType, string> = {
  chat: "Chat assistant",
  classification_extraction: "Classification / extraction",
  summarisation: "Summarisation",
  code_generation: "Code generation",
  rag_qa: "RAG / Q&A",
  agentic_multi_step: "Agentic / multi-step",
};

export const QUALITY_REQUIREMENTS = [
  "must_stay_frontier",
  "good_enough",
  "cheapest_that_works",
] as const;

export type QualityRequirement = (typeof QUALITY_REQUIREMENTS)[number];

export const QUALITY_REQUIREMENT_LABELS: Record<QualityRequirement, string> = {
  must_stay_frontier: "Must stay frontier",
  good_enough: "Good enough is fine",
  cheapest_that_works: "Cheapest that works",
};

export const QUALITY_LEVELS = ["light", "capable", "strong", "frontier"] as const;

export type QualityLevel = (typeof QUALITY_LEVELS)[number];

export const QUALITY_LEVEL_RANK: Record<QualityLevel, number> = {
  light: 0,
  capable: 1,
  strong: 2,
  frontier: 3,
};

/** Minimum quality rank a model must have to satisfy each quality requirement. */
export const REQUIRED_QUALITY_RANK: Record<QualityRequirement, number> = {
  must_stay_frontier: QUALITY_LEVEL_RANK.frontier,
  good_enough: QUALITY_LEVEL_RANK.strong,
  cheapest_that_works: QUALITY_LEVEL_RANK.capable,
};

export type ProviderModelTier = "flagship" | "mid" | "small";

/**
 * Lifecycle status of models included in the catalog.
 * - public: generally available at list price.
 * - preview: publicly listed but the vendor marks it preview and may change or withdraw it.
 * - deprecated: the vendor has deprecated or withdrawn the model; kept for pricing existing
 *   usage only — the engine never recommends it and flags current-model usage as a warning.
 * Deprecated, enterprise-only (no public price) and unverified models are excluded from
 * the catalog entirely and listed in PRICING_SOURCES.md.
 */
export const MODEL_AVAILABILITIES = ["public", "preview", "deprecated"] as const;
export type ModelAvailability = (typeof MODEL_AVAILABILITIES)[number];

/**
 * A token price in integer micro-USD per 1,000,000 tokens.
 * Example: $0.0048 per 1M tokens = 4,800 micro-USD per 1M tokens.
 * Integer micro-USD keeps sub-cent prices exact and avoids floating point drift.
 */
export type MicroUsdPer1M = number;

export interface TokenPrice {
  inputMicroUsdPer1M: MicroUsdPer1M;
  outputMicroUsdPer1M: MicroUsdPer1M;
  /** Prompt-cache read price. `null` = provider publishes no cache pricing for this model. */
  cachedInputMicroUsdPer1M: MicroUsdPer1M | null;
  /** Prompt-cache write price. `null` = no write premium published (or cache write unsupported). */
  cacheWriteMicroUsdPer1M: MicroUsdPer1M | null;
}

export interface BatchPrice {
  inputMicroUsdPer1M: MicroUsdPer1M;
  outputMicroUsdPer1M: MicroUsdPer1M;
}

export interface ModelPricing {
  modelId: string;
  displayName: string;
  provider: ProviderId;
  /** Vendor catalog position: flagship, mid-tier or smallest. */
  providerTier: ProviderModelTier;
  /** Availability status (public or preview). */
  availability: ModelAvailability;
  openWeight: boolean;
  /** Input context window in tokens, or `null` when not verified from the vendor source. */
  contextWindowTokens: number | null;
  standard: TokenPrice;
  /** Verified batch prices, or `null` when batch pricing is not published/verified for chat usage. */
  batch: BatchPrice | null;
  sourceUrl: string;
  /** ISO date the price was checked against the official source. */
  checkedAt: string;
  conditions: string[];
}

export interface ModelCatalogEntry extends ModelPricing {
  quality: Record<TaskType, QualityLevel>;
  capabilities: string[];
}
