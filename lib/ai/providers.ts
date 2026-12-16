import { mockExtract } from "./mock-parser";
import type { LlmCallOptions, LlmCallResult, LlmProvider } from "./types";

const ANTHROPIC_URL = "https://api.anthropic.com/v1/messages";
const GOOGLE_INTERACTIONS_URL = "https://generativelanguage.googleapis.com/v1beta/interactions";
/** Pins the documented Interactions API revision used by the structured output docs. */
const GOOGLE_API_REVISION = "2026-05-20";

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number,
  externalSignal?: AbortSignal,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) controller.abort();
    else externalSignal.addEventListener("abort", onExternalAbort, { once: true });
  }
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
    externalSignal?.removeEventListener("abort", onExternalAbort);
  }
}

export class ProviderHttpError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "ProviderHttpError";
  }
}

/** Provider blocked or refused the response (e.g. Gemini safety filters). */
export class ProviderContentBlockedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ProviderContentBlockedError";
  }
}

/**
 * Provider returned a response that cannot be treated as extraction output
 * (for example Freepi consent/sponsored messages, or a non-completed interaction).
 */
export class ProviderUnsupportedResponseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ProviderUnsupportedResponseError";
  }
}

function nonNegativeInt(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? Math.trunc(value) : 0;
}

function extractErrorDetail(rawBody: string, parsed: unknown): string {
  if (parsed && typeof parsed === "object") {
    const error = (parsed as { error?: unknown }).error;
    if (error && typeof error === "object") {
      const record = error as { message?: unknown; status?: unknown; code?: unknown };
      const parts = [record.status, record.code, record.message].filter(
        (part): part is string => typeof part === "string" && part.length > 0,
      );
      if (parts.length > 0) return parts.join(" ").slice(0, 200);
    }
    if (typeof error === "string") return error.slice(0, 200);
  }
  return rawBody.slice(0, 200);
}

function indicatesSafetyBlock(text: string): boolean {
  return /\b(safety|prohibited_content|recitation)\b|content filter|blocked by (safety|policy)/i.test(
    text,
  );
}

export function createAnthropicProvider(apiKey: string, model: string): LlmProvider {
  return {
    name: "anthropic",
    async complete(options: LlmCallOptions): Promise<LlmCallResult> {
      const response = await fetchWithTimeout(
        ANTHROPIC_URL,
        {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-api-key": apiKey,
            "anthropic-version": "2023-06-01",
          },
          body: JSON.stringify({
            model,
            max_tokens: options.maxOutputTokens,
            temperature: 0,
            system: options.systemPrompt,
            messages: [{ role: "user", content: options.userPrompt }],
          }),
        },
        options.timeoutMs,
        options.signal,
      );
      if (!response.ok) {
        throw new ProviderHttpError(response.status, `Anthropic returned HTTP ${response.status}`);
      }
      const json = (await response.json()) as {
        content?: Array<{ type?: string; text?: string }>;
        usage?: { input_tokens?: number; output_tokens?: number };
        model?: string;
      };
      const text = (json.content ?? [])
        .filter((block) => block.type === "text")
        .map((block) => block.text ?? "")
        .join("");
      return {
        text,
        model: json.model ?? model,
        inputTokens: json.usage?.input_tokens ?? 0,
        outputTokens: json.usage?.output_tokens ?? 0,
      };
    },
  };
}

interface OpenAiCompatibleConfig {
  providerName: "openai" | "freepi";
  errorLabel: string;
  apiKey: string;
  model: string;
  baseUrl: string;
  /** OpenAI Chat Completions supports response_format json_object; Freepi does not guarantee it. */
  includeResponseFormat: boolean;
}

async function completeOpenAiCompatible(
  config: OpenAiCompatibleConfig,
  options: LlmCallOptions,
): Promise<LlmCallResult> {
  const url = `${config.baseUrl.replace(/\/+$/, "")}/chat/completions`;
  const body: Record<string, unknown> = {
    model: config.model,
    max_tokens: options.maxOutputTokens,
    temperature: 0,
    messages: [
      { role: "system", content: options.systemPrompt },
      { role: "user", content: options.userPrompt },
    ],
  };
  if (config.includeResponseFormat) body.response_format = { type: "json_object" };

  const response = await fetchWithTimeout(
    url,
    {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${config.apiKey}`,
      },
      body: JSON.stringify(body),
    },
    options.timeoutMs,
    options.signal,
  );

  const rawBody = await response.text();
  let parsed: unknown;
  try {
    parsed = rawBody ? JSON.parse(rawBody) : undefined;
  } catch {
    parsed = undefined;
  }

  if (!response.ok) {
    if (config.providerName === "freepi" && isNonSchemaFreepiText(rawBody)) {
      throw new ProviderUnsupportedResponseError("Freepi returned a consent or sponsored message");
    }
    throw new ProviderHttpError(
      response.status,
      `${config.errorLabel} returned HTTP ${response.status}`,
    );
  }
  if (parsed === undefined || parsed === null || typeof parsed !== "object") {
    if (config.providerName === "freepi" && isNonSchemaFreepiText(rawBody)) {
      throw new ProviderUnsupportedResponseError("Freepi returned a consent or sponsored message");
    }
    throw new ProviderHttpError(502, `${config.errorLabel} returned a non-JSON response`);
  }

  const json = parsed as {
    choices?: Array<{ message?: { content?: unknown } }>;
    usage?: { prompt_tokens?: number; completion_tokens?: number };
    model?: string;
  };
  const content = json.choices?.[0]?.message?.content;
  return {
    text: typeof content === "string" ? content : "",
    model: json.model ?? config.model,
    inputTokens: json.usage?.prompt_tokens ?? 0,
    outputTokens: json.usage?.completion_tokens ?? 0,
  };
}

export function createOpenAiProvider(apiKey: string, model: string, baseUrl: string): LlmProvider {
  return {
    name: "openai",
    async complete(options: LlmCallOptions): Promise<LlmCallResult> {
      return completeOpenAiCompatible(
        {
          providerName: "openai",
          errorLabel: "OpenAI",
          apiKey,
          model,
          baseUrl,
          includeResponseFormat: true,
        },
        options,
      );
    },
  };
}

/**
 * Freepi is an ad-supported, OpenAI-compatible development provider only.
 * It is rejected in production by env readiness and getLlmProvider().
 * Consent and sponsored messages are never auto-accepted; they surface as
 * ProviderUnsupportedResponseError and fall back to the manual form.
 */
export function createFreepiProvider(apiKey: string, model: string, baseUrl: string): LlmProvider {
  return {
    name: "freepi",
    async complete(options: LlmCallOptions): Promise<LlmCallResult> {
      return completeOpenAiCompatible(
        {
          providerName: "freepi",
          errorLabel: "Freepi",
          apiKey,
          model,
          baseUrl,
          includeResponseFormat: false,
        },
        options,
      );
    },
  };
}

/**
 * Google Gemini via the official Interactions REST API with a native JSON
 * Schema response_format. The API key is sent in x-goog-api-key (never in the
 * URL), store:false opts out of server-side storage, and low thinking keeps
 * latency and output-token use down. `max_output_tokens` covers both thinking
 * and final output tokens, so the existing spend reservation still bounds cost.
 */
export function createGoogleProvider(apiKey: string, model: string): LlmProvider {
  return {
    name: "google",
    async complete(options: LlmCallOptions): Promise<LlmCallResult> {
      const responseFormat: Record<string, unknown> = {
        type: "text",
        mime_type: "application/json",
      };
      if (options.responseSchema) responseFormat.schema = options.responseSchema;
      // Gemini 4 supports low/medium/high; Gemini 3.1 Flash-Lite supports minimal,
      // which skips most thinking for faster, cheaper extraction.
      const thinkingLevel = model.startsWith("gemini-4") ? "low" : "minimal";

      const response = await fetchWithTimeout(
        GOOGLE_INTERACTIONS_URL,
        {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-goog-api-key": apiKey,
            "Api-Revision": GOOGLE_API_REVISION,
          },
          body: JSON.stringify({
            model,
            input: options.userPrompt,
            system_instruction: options.systemPrompt,
            store: false,
            generation_config: {
              max_output_tokens: options.maxOutputTokens,
              thinking_level: thinkingLevel,
            },
            response_format: responseFormat,
          }),
        },
        options.timeoutMs,
        options.signal,
      );

      const rawBody = await response.text();
      let parsed: unknown;
      try {
        parsed = rawBody ? JSON.parse(rawBody) : undefined;
      } catch {
        parsed = undefined;
      }

      if (!response.ok) {
        if (indicatesSafetyBlock(rawBody)) {
          throw new ProviderContentBlockedError("Google Gemini blocked the request");
        }
        const detail = extractErrorDetail(rawBody, parsed);
        throw new ProviderHttpError(
          response.status,
          `Google Gemini returned HTTP ${response.status}${detail ? `: ${detail}` : ""}`,
        );
      }
      if (parsed === undefined || parsed === null || typeof parsed !== "object") {
        throw new ProviderUnsupportedResponseError("Google Gemini returned a non-JSON response");
      }

      const json = parsed as {
        model?: string;
        status?: string;
        error?: { code?: string | number; message?: string };
        steps?: Array<{ type?: string; content?: Array<{ type?: string; text?: string }> }>;
        usage?: {
          total_input_tokens?: number;
          total_output_tokens?: number;
          total_thought_tokens?: number;
          total_cached_tokens?: number;
        };
      };

      if (json.error || json.status === "failed" || json.status === "cancelled") {
        const combined = `${json.error?.code ?? ""} ${json.error?.message ?? ""} ${rawBody}`;
        if (indicatesSafetyBlock(combined)) {
          throw new ProviderContentBlockedError("Google Gemini blocked the request");
        }
        throw new ProviderHttpError(502, "Google Gemini returned a failed interaction");
      }
      if (json.status && json.status !== "completed") {
        throw new ProviderUnsupportedResponseError(
          `Google Gemini returned an unsupported status (${json.status})`,
        );
      }

      const text = (json.steps ?? [])
        .filter((step) => step.type === "model_output")
        .flatMap((step) => step.content ?? [])
        .filter((part) => part.type === "text" && typeof part.text === "string")
        .map((part) => part.text ?? "")
        .join("");
      if (text.length === 0) {
        throw new ProviderUnsupportedResponseError("Google Gemini returned no text output");
      }

      const thoughtTokens = nonNegativeInt(json.usage?.total_thought_tokens);
      const inputTokens = nonNegativeInt(json.usage?.total_input_tokens);
      const outputTokens = nonNegativeInt(json.usage?.total_output_tokens) + thoughtTokens;
      const cachedRaw = json.usage?.total_cached_tokens;
      return {
        text,
        model: json.model ?? model,
        inputTokens,
        // Gemini prices output tokens and thinking tokens at the same output rate.
        outputTokens,
        thoughtTokens,
        ...(typeof cachedRaw === "number" ? { cachedInputTokens: nonNegativeInt(cachedRaw) } : {}),
      };
    },
  };
}

/**
 * Freepi docs require first-turn consent and may emit Sponsored suggestions.
 * This app never accepts terms automatically; any such non-schema prose is
 * surfaced as an unsupported response and falls back to the manual form.
 */
export function isNonSchemaFreepiText(text: string): boolean {
  return (
    /\bsponsored\b/i.test(text) ||
    /\b(i agree|explicit consent|consent to the terms|terms of service|privacy policy)\b/i.test(
      text,
    )
  );
}

/** Local deterministic parser used when AI_PROVIDER=mock (no key) and in tests. */
export function createMockProvider(): LlmProvider {
  return {
    name: "mock",
    async complete(options: LlmCallOptions): Promise<LlmCallResult> {
      // The user prompt wraps the description in <description> tags; parse only
      // the description so parser rules never fire on the wrapper instructions.
      const match = /<description>\n?([\s\S]*?)\n?<\/description>/.exec(options.userPrompt);
      const extracted = mockExtract(match ? (match[1] ?? "") : options.userPrompt);
      return {
        text: JSON.stringify(extracted),
        model: "mock-local-parser",
        inputTokens: 0,
        outputTokens: 0,
      };
    },
  };
}
