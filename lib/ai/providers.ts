import { mockExtract } from "./mock-parser";
import type { LlmCallOptions, LlmCallResult, LlmProvider } from "./types";

const ANTHROPIC_URL = "https://api.anthropic.com/v1/messages";

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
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

export function createOpenAiProvider(apiKey: string, model: string, baseUrl: string): LlmProvider {
  return {
    name: "openai",
    async complete(options: LlmCallOptions): Promise<LlmCallResult> {
      const url = `${baseUrl.replace(/\/+$/, "")}/chat/completions`;
      const response = await fetchWithTimeout(
        url,
        {
          method: "POST",
          headers: {
            "content-type": "application/json",
            authorization: `Bearer ${apiKey}`,
          },
          body: JSON.stringify({
            model,
            max_tokens: options.maxOutputTokens,
            temperature: 0,
            response_format: { type: "json_object" },
            messages: [
              { role: "system", content: options.systemPrompt },
              { role: "user", content: options.userPrompt },
            ],
          }),
        },
        options.timeoutMs,
      );
      if (!response.ok) {
        throw new ProviderHttpError(response.status, `OpenAI returned HTTP ${response.status}`);
      }
      const json = (await response.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
        usage?: { prompt_tokens?: number; completion_tokens?: number };
        model?: string;
      };
      return {
        text: json.choices?.[0]?.message?.content ?? "",
        model: json.model ?? model,
        inputTokens: json.usage?.prompt_tokens ?? 0,
        outputTokens: json.usage?.completion_tokens ?? 0,
      };
    },
  };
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
