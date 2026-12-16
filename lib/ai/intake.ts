import { reserveLlmBudget, todayUtc, type BudgetStore } from "@/lib/security/budget";
import { PRICING_CATALOG } from "@/lib/pricing/catalog";
import {
  INTAKE_MAX_INPUT_CHARS,
  INTAKE_MAX_OUTPUT_TOKENS,
  INTAKE_PROMPT_VERSION,
  buildIntakeSystemPrompt,
  buildIntakeUserPrompt,
} from "./prompts";
import { parseJsonObject, validateIntakeOutput } from "./schema";
import { ProviderHttpError } from "./providers";
import type { IntakeFailure, IntakeOutcome, LlmProvider } from "./types";

export interface IntakeDeps {
  /** Configured provider, or null when AI_PROVIDER requests a key we do not have. */
  provider: LlmProvider | null;
  budgetStore: BudgetStore;
  dailyCapMicroUsd: number;
  callReserveMicroUsd: number;
  timeoutMs?: number;
  now?: () => Date;
}

export const DEFAULT_INTAKE_TIMEOUT_MS = 15_000;

const SYSTEM_PROMPT = buildIntakeSystemPrompt(
  PRICING_CATALOG.map((m) => ({
    modelId: m.modelId,
    provider: m.provider,
    displayName: m.displayName,
  })),
);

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
  if (!deps.provider) {
    return failure(
      "ai_not_configured",
      "The plain-English parser is not configured on this deployment. Use the manual form instead.",
      providerName,
    );
  }

  const now = deps.now ?? (() => new Date());
  const day = todayUtc(now());
  const budget = await reserveLlmBudget({
    store: deps.budgetStore,
    day,
    capMicroUsd: deps.dailyCapMicroUsd,
    reserveMicroUsd: deps.callReserveMicroUsd,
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
  try {
    const result = await withHardTimeout(
      deps.provider.complete({
        systemPrompt: SYSTEM_PROMPT,
        userPrompt: buildIntakeUserPrompt(description),
        maxOutputTokens: INTAKE_MAX_OUTPUT_TOKENS,
        timeoutMs,
      }),
      timeoutMs + 500,
    );
    rawText = result.text;
  } catch (error) {
    if (isAbortError(error)) {
      return failure(
        "timeout",
        "The parser took too long and timed out. Use the manual form below.",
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
  };
}
