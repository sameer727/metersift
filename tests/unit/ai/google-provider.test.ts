import { afterEach, describe, expect, it, vi } from "vitest";

import { extractIntake } from "@/lib/ai/intake";
import {
  computeIntakeCallReserveMicroUsd,
  intakePromptBytes,
  intakeStructuredSchemaBytes,
  resolveIntakeModelLimits,
  type IntakeModelLimits,
} from "@/lib/ai/limits";
import {
  createGoogleProvider,
  ProviderContentBlockedError,
  ProviderHttpError,
} from "@/lib/ai/providers";
import { buildIntakeResponseJsonSchema } from "@/lib/ai/schema";
import { MemoryBudgetStore } from "@/lib/security/budget";

const googlePayload = {
  workloads: [
    {
      label: "Support chat",
      provider: "google",
      modelId: "gemini-4-hydrogen",
      requestsPerMonth: 100_000,
      avgInputTokens: 2_000,
      avgOutputTokens: 400,
      taskType: "chat",
      qualityRequirement: "good_enough",
      repeatedPrefixBp: 6_000,
      batchableBp: 0,
      inferred: ["avgOutputTokens", "repeatedPrefixBp"],
    },
  ],
  notes: ["Extracted one workload."],
};

function interactionBody(text: string, overrides: Record<string, unknown> = {}) {
  return {
    id: "int_test",
    object: "interaction",
    model: "gemini-4-hydrogen",
    status: "completed",
    steps: [{ type: "model_output", content: [{ type: "text", text }] }],
    usage: {
      total_input_tokens: 700,
      total_output_tokens: 120,
      total_thought_tokens: 30,
      total_tokens: 850,
    },
    ...overrides,
  };
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function googleDeps(overrides: Record<string, unknown> = {}) {
  return {
    provider: createGoogleProvider("test-google-key", "gemini-4-hydrogen"),
    budgetStore: new MemoryBudgetStore(),
    dailyCapMicroUsd: 5_000_000,
    modelLimits: resolveIntakeModelLimits("google", "gemini-4-hydrogen"),
    distributedBudgetAvailable: true,
    timeoutMs: 100,
    now: () => new Date("2026-12-16T12:00:00Z"),
    ...overrides,
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Google Gemini provider request and response mapping", () => {
  it("calls the Interactions API with structured output, system instruction, store:false and key in header only", async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse(interactionBody(JSON.stringify(googlePayload))),
    );
    vi.stubGlobal("fetch", fetchMock);

    const provider = createGoogleProvider("test-google-key", "gemini-4-hydrogen");
    const result = await provider.complete({
      systemPrompt: "SYSTEM PROMPT",
      userPrompt: "USER PROMPT",
      maxOutputTokens: 1024,
      timeoutMs: 500,
      responseSchema: buildIntakeResponseJsonSchema(),
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://generativelanguage.googleapis.com/v1beta/interactions");
    expect(String(url)).not.toContain("test-google-key");
    const headers = init.headers as Record<string, string>;
    expect(headers["x-goog-api-key"]).toBe("test-google-key");
    expect(headers["Api-Revision"]).toBe("2026-05-20");
    const body = JSON.parse(String(init.body)) as Record<string, unknown>;
    expect(body).toMatchObject({
      model: "gemini-4-hydrogen",
      input: "USER PROMPT",
      system_instruction: "SYSTEM PROMPT",
      store: false,
      response_format: { type: "text", mime_type: "application/json" },
      generation_config: { max_output_tokens: 1024, thinking_level: "low" },
    });
    expect((body.response_format as { schema?: unknown }).schema).toBeTruthy();
    expect(body).not.toHaveProperty("temperature");

    expect(result.text).toBe(JSON.stringify(googlePayload));
    expect(result.model).toBe("gemini-4-hydrogen");
    expect(result.inputTokens).toBe(700);
    // Output pricing includes thinking tokens, so billable output = 120 + 30.
    expect(result.outputTokens).toBe(150);
    expect(result.thoughtTokens).toBe(30);
  });

  it("uses minimal thinking for Gemini 3.1 Flash-Lite", async () => {
    const fetchMock = vi.fn(async () => jsonResponse(interactionBody("{}")));
    vi.stubGlobal("fetch", fetchMock);
    const provider = createGoogleProvider("test-google-key", "gemini-3.1-flash-lite");
    await provider.complete({
      systemPrompt: "s",
      userPrompt: "u",
      maxOutputTokens: 1024,
      timeoutMs: 500,
    });
    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    const body = JSON.parse(String(init.body)) as {
      generation_config: { max_output_tokens: number; thinking_level: string };
    };
    expect(body.generation_config.thinking_level).toBe("minimal");
  });

  it("normalizes missing usage metadata to zeros", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        jsonResponse(interactionBody("{}", { usage: undefined, model: undefined })),
      ),
    );
    const provider = createGoogleProvider("test-google-key", "gemini-4-hydrogen");
    const result = await provider.complete({
      systemPrompt: "s",
      userPrompt: "u",
      maxOutputTokens: 1024,
      timeoutMs: 500,
    });
    expect(result.model).toBe("gemini-4-hydrogen");
    expect(result.inputTokens).toBe(0);
    expect(result.outputTokens).toBe(0);
    expect(result.thoughtTokens).toBe(0);
  });
});

describe("Google Gemini intake validation", () => {
  it("returns valid multiple workloads with inferred marks and usage through extractIntake", async () => {
    const multi = {
      workloads: [
        ...googlePayload.workloads,
        {
          label: "Ticket tagging",
          provider: "openai",
          modelId: "gpt-6-luna",
          requestsPerMonth: 200_000,
          avgInputTokens: 1_500,
          avgOutputTokens: 200,
          taskType: "classification_extraction",
          qualityRequirement: "cheapest_that_works",
          repeatedPrefixBp: 3_000,
          batchableBp: 10_000,
          inferred: ["avgInputTokens"],
        },
      ],
      notes: ["Two workloads."],
    };
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => jsonResponse(interactionBody(JSON.stringify(multi)))),
    );

    const outcome = await extractIntake("two synthetic workloads", googleDeps());
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    expect(outcome.provider).toBe("google");
    expect(outcome.usedMockParser).toBe(false);
    expect(outcome.data.workloads).toHaveLength(2);
    expect(outcome.data.workloads[0]?.inferred).toEqual(["avgOutputTokens", "repeatedPrefixBp"]);
    expect(outcome.usage?.inputTokens).toBe(700);
    expect(outcome.usage?.outputTokens).toBe(150);
    expect(outcome.usage?.thoughtTokens).toBe(30);
  });

  it("rejects invalid JSON with invalid_json", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => jsonResponse(interactionBody("Here is your answer, not JSON."))),
    );
    const outcome = await extractIntake("synthetic workload", googleDeps());
    expect(outcome.ok).toBe(false);
    if (!outcome.ok) expect(outcome.code).toBe("invalid_json");
  });

  it("rejects schema-invalid output and missing required fields", async () => {
    const missing = { workloads: [{ label: "Only a label" }], notes: [] };
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => jsonResponse(interactionBody(JSON.stringify(missing)))),
    );
    const outcome = await extractIntake("synthetic workload", googleDeps());
    expect(outcome.ok).toBe(false);
    if (!outcome.ok) expect(outcome.code).toBe("schema_invalid");
  });

  it("rejects output with an invented model id", async () => {
    const bad = structuredClone(googlePayload);
    bad.workloads[0]!.modelId = "gemini-made-up";
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => jsonResponse(interactionBody(JSON.stringify(bad)))),
    );
    const outcome = await extractIntake("synthetic workload", googleDeps());
    expect(outcome.ok).toBe(false);
    if (!outcome.ok) expect(outcome.code).toBe("schema_invalid");
  });

  it("maps invalid API key, rate limit, outage and timeout to normalized failure codes", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => jsonResponse({ error: { code: 401, message: "API key not valid" } }, 401)),
    );
    const invalidKey = await extractIntake("synthetic workload", googleDeps());
    expect(invalidKey.ok).toBe(false);
    if (!invalidKey.ok) expect(invalidKey.code).toBe("provider_error");

    vi.stubGlobal(
      "fetch",
      vi.fn(async () => jsonResponse({ error: { code: 429, message: "Quota exceeded" } }, 429)),
    );
    const limited = await extractIntake("synthetic workload", googleDeps());
    expect(limited.ok).toBe(false);
    if (!limited.ok) expect(limited.code).toBe("rate_limited");

    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new TypeError("fetch failed");
      }),
    );
    const outage = await extractIntake("synthetic workload", googleDeps());
    expect(outage.ok).toBe(false);
    if (!outage.ok) expect(outage.code).toBe("provider_error");

    vi.stubGlobal(
      "fetch",
      vi.fn((_url: string, init?: RequestInit) => {
        return new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => {
            const err = new Error("aborted");
            err.name = "AbortError";
            reject(err);
          });
        });
      }),
    );
    const timedOut = await extractIntake("synthetic workload", googleDeps({ timeoutMs: 20 }));
    expect(timedOut.ok).toBe(false);
    if (!timedOut.ok) expect(timedOut.code).toBe("timeout");
  });

  it("maps safety-blocked responses to content_blocked", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        jsonResponse(
          {
            status: "failed",
            error: { code: "SAFETY", message: "Blocked by safety filters" },
          },
          200,
        ),
      ),
    );
    const outcome = await extractIntake("synthetic workload", googleDeps());
    expect(outcome.ok).toBe(false);
    if (!outcome.ok) expect(outcome.code).toBe("content_blocked");

    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        jsonResponse(
          { error: { code: 400, status: "INVALID_ARGUMENT", message: "PROHIBITED_CONTENT" } },
          400,
        ),
      ),
    );
    const blockedAtHttp = await extractIntake("synthetic workload", googleDeps());
    expect(blockedAtHttp.ok).toBe(false);
    if (!blockedAtHttp.ok) expect(blockedAtHttp.code).toBe("content_blocked");
  });

  it("throws typed provider errors for HTTP failures and safety blocks", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => jsonResponse({ error: { message: "Server error" } }, 500)),
    );
    const provider = createGoogleProvider("k", "gemini-4-hydrogen");
    await expect(
      provider.complete({
        systemPrompt: "s",
        userPrompt: "u",
        maxOutputTokens: 10,
        timeoutMs: 500,
      }),
    ).rejects.toBeInstanceOf(ProviderHttpError);

    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        jsonResponse({ status: "failed", error: { message: "SAFETY block" } }, 200),
      ),
    );
    await expect(
      createGoogleProvider("k", "gemini-4-hydrogen").complete({
        systemPrompt: "s",
        userPrompt: "u",
        maxOutputTokens: 10,
        timeoutMs: 500,
      }),
    ).rejects.toBeInstanceOf(ProviderContentBlockedError);
  });
});

describe("Google structured output schema and spending cap", () => {
  it("publishes a JSON schema matching the Zod enums and required fields", () => {
    const schema = buildIntakeResponseJsonSchema() as {
      required: string[];
      properties: {
        workloads: {
          items: {
            required: string[];
            additionalProperties: boolean;
            properties: Record<string, { enum?: string[] }>;
          };
        };
      };
    };
    expect(schema.required).toEqual(["workloads", "notes"]);
    const item = schema.properties.workloads.items;
    expect(item.additionalProperties).toBe(false);
    expect(item.required).toContain("provider");
    expect(item.required).toContain("inferred");
    expect(item.properties.provider?.enum).toEqual([
      "openai",
      "anthropic",
      "google",
      "deepseek",
      "mistral",
      "groq",
      "together",
    ]);
    expect(item.properties.modelId?.enum).toContain("gemini-4-hydrogen");
    expect(item.properties.taskType?.enum).toContain("chat");
    expect(item.properties.qualityRequirement?.enum).toContain("good_enough");
  });

  it("uses verified Gemini catalog prices for the reservation and caps the call count", async () => {
    const limits: IntakeModelLimits = resolveIntakeModelLimits("google", "gemini-4-hydrogen");
    expect(limits.source).toBe("catalog");
    expect(limits.inputMicroUsdPer1M).toBe(1_500_000); // $1.50 / 1M
    expect(limits.outputMicroUsdPer1M).toBe(7_500_000); // $7.50 / 1M

    const description = "support chat 100k requests monthly, 2k input and 400 output tokens";
    const reserve = computeIntakeCallReserveMicroUsd(description, limits);
    expect(reserve).toBeGreaterThan(0);
    // Independent formula also includes the JSON Schema bytes sent in response_format.
    const inputBytes = intakePromptBytes(description) + intakeStructuredSchemaBytes();
    const expected = Number(
      ((BigInt(inputBytes) + 64n) * 1_500_000n + BigInt(1024) * 7_500_000n + 999_999n) / 1_000_000n,
    );
    expect(reserve).toBe(expected);
    expect(intakeStructuredSchemaBytes()).toBeGreaterThan(500);

    const fetchMock = vi.fn(async () =>
      jsonResponse(interactionBody(JSON.stringify(googlePayload))),
    );
    vi.stubGlobal("fetch", fetchMock);

    const store = new MemoryBudgetStore();
    const cap = reserve * 2 - 1; // fits exactly one call, never two
    const first = await extractIntake(
      description,
      googleDeps({ dailyCapMicroUsd: cap, budgetStore: store }),
    );
    expect(first.ok).toBe(true);
    const second = await extractIntake(
      description,
      googleDeps({ dailyCapMicroUsd: cap, budgetStore: store }),
    );
    expect(second.ok).toBe(false);
    if (!second.ok) expect(second.code).toBe("budget_exhausted");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("falls back to worst-case catalog pricing for an unknown Google model", () => {
    const unknown = resolveIntakeModelLimits("google", "gemini-unknown");
    expect(unknown.source).toBe("worst_case");
    expect(unknown.inputMicroUsdPer1M).toBeGreaterThanOrEqual(4_000_000);
  });
});
