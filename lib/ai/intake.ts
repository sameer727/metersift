import { reserveLlmBudget, todayUtc, type BudgetStore } from "@/lib/security/budget";
import {
  INTAKE_MAX_INPUT_BYTES,
  INTAKE_MAX_INPUT_CHARS,
  INTAKE_MAX_OUTPUT_TOKENS,
  INTAKE_PROMPT_VERSION,
  buildIntakeUserPrompt,
} from "./prompts";
import {
  buildIntakeCatalogSystemPrompt,
  computeIntakeCallReserveMicroUsd,
  type IntakeModelLimits,
} from "./limits";
import { buildIntakeResponseJsonSchema, parseJsonObject, validateIntakeOutput } from "./schema";
import {
  ProviderContentBlockedError,
  ProviderHttpError,
  ProviderUnsupportedResponseError,
  isNonSchemaFreepiText,
} from "./providers";
import type { IntakeFailure, IntakeOutcome, IntakeUsage, LlmProvider } from "./types";

export interface IntakeDeps {
  /** Configured provider, or null when AI_PROVIDER requests a key we do not have. */
  provider: LlmProvider | null;
  budgetStore: BudgetStore;
  dailyCapMicroUsd: number;
  /** Verified prices for the configured model, used to reserve a strict upper bound per call. */
  modelLimits: IntakeModelLimits;
  /** True when the daily budget ledger is shared across all server instances (Supabase). */
  distributedBudgetAvailable: boolean;
  timeoutMs?: number;
  now?: () => Date;
  /** Optional request abort signal propagated to the provider fetch. */
  signal?: AbortSignal;
}

export const DEFAULT_INTAKE_TIMEOUT_MS = 15_000;

const SYSTEM_PROMPT = buildIntakeCatalogSystemPrompt();
const RESPONSE_SCHEMA = buildIntakeResponseJsonSchema();

function failure(code: IntakeFailure["code"], message: string, provider: string): IntakeFailure {
  return { ok: false, code, message, fallbackAvailable: true, provider };
}

function isAbortError(error: unknown): boolean {
  return (
    error instanceof Error &&
    (error.name === "AbortError" || error.message.toLowerCase().includes("timeout"))
  );
}

function withHardTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("AI provider timeout")), timeoutMs);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

/**
 * Converts a plain-English workload description into validated workload lines.
 * Never throws; every failure returns a typed failure with manual fallback.
 * The LLM output is validated against the schema AND the pricing catalog; the
 * AI never produces cost numbers — those come from the deterministic engine.
 */
export async function extractIntake(text: string, deps: IntakeDeps): Promise<IntakeOutcome> {
  const providerName = deps.provider?.name ?? "unconfigured";
  const startedAt = Date.now();

  const description = typeof text === "string" ? text.trim() : "";
  if (description.length === 0) {
    return failure(
      "schema_invalid",
      "Describe your workload first, or use the manual form.",
      providerName,
    );
  }
  if (description.length > INTAKE_MAX_INPUT_CHARS) {
    return failure(
      "schema_invalid",
      `Description is too long (${description.length} characters). The limit is ${INTAKE_MAX_INPUT_CHARS}.`,
      providerName,
    );
  }
  const descriptionBytes = new TextEncoder().encode(description).length;
  if (descriptionBytes > INTAKE_MAX_INPUT_BYTES) {
    return failure(
      "schema_invalid",
      `Description is too long (${descriptionBytes} bytes). The limit is ${INTAKE_MAX_INPUT_BYTES} bytes because multi-byte or emoji-heavy text costs more tokens.`,
      providerName,
    );
  }
  if (!deps.provider) {
    return failure(
      "ai_not_configured",
      "The plain-English parser is not configured on this deployment. Use the manual form instead.",
      providerName,
    );
  }

  // Fail closed: with a live provider in production, the $5/day cap is only a
  // hard cap when the budget ledger is shared across every server instance.
  // Without it (for example a serverless deploy with no database configured),
  // each instance would keep its own counter, so refuse live calls instead.
  if (
    deps.provider.name !== "mock" &&
    process.env.NODE_ENV === "production" &&
    !deps.distributedBudgetAvailable
  ) {
    return failure(
      "budget_unavailable",
      "The plain-English parser is disabled because the shared daily spend limit cannot be enforced on this deployment (database not configured). Use the manual form below.",
      providerName,
    );
  }

  const now = deps.now ?? (() => new Date());
  const day = todayUtc(now());
  // Reserve a strict upper bound for THIS call (prompt bytes + max output tokens
  // at the configured model's catalog price), so the sum of reservations can
  // never exceed the daily cap. Failed calls keep their reservation charged.
  const callReserveMicroUsd = computeIntakeCallReserveMicroUsd(description, deps.modelLimits);
  const budget = await reserveLlmBudget({
    store: deps.budgetStore,
    day,
    capMicroUsd: deps.dailyCapMicroUsd,
    reserveMicroUsd: callReserveMicroUsd,
  });
  if (!budget.allowed) {
    return failure(
      "budget_exhausted",
      "The daily limit for AI parsing has been reached to protect spend. Use the manual form; the limit resets at 00:00 UTC.",
      providerName,
    );
  }

  const timeoutMs = deps.timeoutMs ?? DEFAULT_INTAKE_TIMEOUT_MS;
  let rawText: string;
  let usage: IntakeUsage;
  try {
    const result = await withHardTimeout(
      deps.provider.complete({
        systemPrompt: SYSTEM_PROMPT,
        userPrompt: buildIntakeUserPrompt(description),
        maxOutputTokens: INTAKE_MAX_OUTPUT_TOKENS,
        timeoutMs,
        responseSchema: RESPONSE_SCHEMA,
        signal: deps.signal,
      }),
      timeoutMs + 500,
    );
    rawText = result.text;
    usage = {
      model: result.model,
      inputTokens: result.inputTokens,
      outputTokens: result.outputTokens,
      ...(result.thoughtTokens !== undefined ? { thoughtTokens: result.thoughtTokens } : {}),
      ...(result.cachedInputTokens !== undefined
        ? { cachedInputTokens: result.cachedInputTokens }
        : {}),
    };
  } catch (error) {
    if (isAbortError(error)) {
      return failure(
        "timeout",
        "The parser took too long and timed out. Use the manual form below.",
        providerName,
      );
    }
    if (error instanceof ProviderContentBlockedError) {
      return failure(
        "content_blocked",
        "The AI provider blocked that request under its safety or content policy. Use the manual form below.",
        providerName,
      );
    }
    if (error instanceof ProviderUnsupportedResponseError) {
      return failure(
        "unsupported_response",
        "The AI provider returned a response this parser cannot use. Use the manual form below.",
        providerName,
      );
    }
    if (error instanceof ProviderHttpError && error.status === 429) {
      return failure(
        "rate_limited",
        "The AI provider is rate-limiting requests right now. Use the manual form below.",
        providerName,
      );
    }
    return failure(
      "provider_error",
      "The AI provider returned an error. Use the manual form below.",
      providerName,
    );
  }

  const parsedJson = parseJsonObject(rawText);
  if (!parsedJson.ok) {
    if (providerName === "freepi" && isNonSchemaFreepiText(rawText)) {
      return failure(
        "unsupported_response",
        "The Freepi development provider returned a consent or sponsored message that this parser cannot accept automatically. Use the manual form below.",
        providerName,
      );
    }
    return failure(
      "invalid_json",
      "The parser returned an unreadable response. Use the manual form below.",
      providerName,
    );
  }

  const validated = validateIntakeOutput(parsedJson.value);
  if (!validated.ok) {
    return failure(
      "schema_invalid",
      `The parser returned data that failed validation (${validated.reason}). Use the manual form below.`,
      providerName,
    );
  }
  if (validated.data.workloads.length === 0) {
    return failure(
      "empty_result",
      "No LLM workload could be identified in that description. Try adding requests, tokens or a model, or use the manual form.",
      providerName,
    );
  }

  return {
    ok: true,
    provider: deps.provider.name,
    promptVersion: INTAKE_PROMPT_VERSION,
    data: validated.data,
    usedMockParser: deps.provider.name === "mock",
    latencyMs: Date.now() - startedAt,
    usage,
  };
}
