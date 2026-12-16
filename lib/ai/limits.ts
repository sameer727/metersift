import { MODEL_CATALOG, PRICING_CATALOG, getModelPricing } from "@/lib/pricing/catalog";
import {
  INTAKE_MAX_OUTPUT_TOKENS,
  buildIntakeSystemPrompt,
  buildIntakeUserPrompt,
} from "./prompts";
import { buildIntakeResponseJsonSchema } from "./schema";
import type { AiProviderName } from "./types";

/**
 * Worst-case cost accounting for the intake LLM call.
 *
 * Guarantee: for every allowed call, the actual provider charge is bounded
 * above by the amount reserved from the daily cap before the call:
 *   tokens_in  <= UTF-8 bytes of (system prompt + user prompt) + 64
 *   tokens_out <= maxOutputTokens
 *   price      <= verified catalog price of the configured model
 * (byte-level tokenizers cannot produce more tokens than input bytes; the
 * +64 margin covers framing tokens from the chat template).
 * The reserve is therefore a strict upper bound when the configured model is
 * in the catalog. Production refuses live calls when that cannot be proven
 * (unknown model or no shared budget store); see lib/ai/intake.ts.
 */
export interface IntakeModelLimits {
  provider: AiProviderName;
  modelId: string | null;
  inputMicroUsdPer1M: number;
  outputMicroUsdPer1M: number;
  /** "mock" = no charge, "catalog" = exact verified model price, "worst_case" = most expensive catalog model. */
  source: "mock" | "catalog" | "worst_case";
}

/**
 * Freepi model ids mapped to a verified catalog model for conservative spend
 * reservation. Freepi is free/ad-supported, but its gateway model identifiers
 * are not the same strings as the upstream vendor's catalog ids.
 */
const FREEPI_MODEL_ALIASES: Record<string, string> = {
  "deepseek-v4.1-flash": "deepseek-flash",
};

const MAX_INPUT_PRICE = Math.max(...PRICING_CATALOG.map((m) => m.standard.inputMicroUsdPer1M));
const MAX_OUTPUT_PRICE = Math.max(...PRICING_CATALOG.map((m) => m.standard.outputMicroUsdPer1M));

/** Chat-template overhead allowance, in tokens, added to the byte bound. */
export const PROMPT_FRAMING_ALLOWANCE_TOKENS = 64n;

export function resolveIntakeModelLimits(
  provider: AiProviderName,
  modelId?: string | null,
): IntakeModelLimits {
  if (provider === "mock") {
    return {
      provider,
      modelId: null,
      inputMicroUsdPer1M: 0,
      outputMicroUsdPer1M: 0,
      source: "mock",
    };
  }
  const catalogModelId = provider === "freepi" ? FREEPI_MODEL_ALIASES[modelId ?? ""] : modelId;
  const model = catalogModelId ? getModelPricing(catalogModelId) : undefined;
  if (model && (provider === "freepi" || model.provider === provider)) {
    return {
      provider,
      modelId: model.modelId,
      inputMicroUsdPer1M: model.standard.inputMicroUsdPer1M,
      outputMicroUsdPer1M: model.standard.outputMicroUsdPer1M,
      source: "catalog",
    };
  }
  return {
    provider,
    modelId: modelId ?? null,
    inputMicroUsdPer1M: MAX_INPUT_PRICE,
    outputMicroUsdPer1M: MAX_OUTPUT_PRICE,
    source: "worst_case",
  };
}

let cachedSystemPromptBytes: number | null = null;

export function buildIntakeCatalogSystemPrompt(): string {
  return buildIntakeSystemPrompt(
    PRICING_CATALOG.map((m) => ({
      modelId: m.modelId,
      provider: m.provider,
      displayName: m.displayName,
    })),
  );
}

function systemPromptBytes(): number {
  if (cachedSystemPromptBytes === null) {
    cachedSystemPromptBytes = new TextEncoder().encode(buildIntakeCatalogSystemPrompt()).length;
  }
  return cachedSystemPromptBytes;
}

/** Total prompt bytes sent to the provider for a given description. */
export function intakePromptBytes(description: string): number {
  return systemPromptBytes() + new TextEncoder().encode(buildIntakeUserPrompt(description)).length;
}

let cachedStructuredSchemaBytes: number | null = null;

/**
 * Bytes of the JSON Schema sent in Google's response_format. Gemini may count
 * schema tokens as input, so Google reservations include these bytes too.
 */
export function intakeStructuredSchemaBytes(): number {
  if (cachedStructuredSchemaBytes === null) {
    cachedStructuredSchemaBytes = new TextEncoder().encode(
      JSON.stringify(buildIntakeResponseJsonSchema()),
    ).length;
  }
  return cachedStructuredSchemaBytes;
}

/** Conservative upper bound in micro-USD for one intake call with this description. */
export function computeIntakeCallReserveMicroUsd(
  description: string,
  limits: IntakeModelLimits,
): number {
  if (limits.source === "mock") return 0;
  const schemaBytes = limits.provider === "google" ? intakeStructuredSchemaBytes() : 0;
  const inputTokenBound =
    BigInt(intakePromptBytes(description) + schemaBytes) + PROMPT_FRAMING_ALLOWANCE_TOKENS;
  const numerator =
    inputTokenBound * BigInt(limits.inputMicroUsdPer1M) +
    BigInt(INTAKE_MAX_OUTPUT_TOKENS) * BigInt(limits.outputMicroUsdPer1M);
  // Round up to whole micro-USD so the reservation never understates the bound.
  return Number((numerator + 999_999n) / 1_000_000n);
}

/** Number of catalog-priced models, exported so tests can assert the worst-case basis. */
export const WORST_CASE_INPUT_PRICE_MICRO_USD = MAX_INPUT_PRICE;
export const WORST_CASE_OUTPUT_PRICE_MICRO_USD = MAX_OUTPUT_PRICE;

export { MODEL_CATALOG };
