import { afterEach, describe, expect, it, vi } from "vitest";

import { extractIntake } from "@/lib/ai/intake";
import { resolveIntakeModelLimits } from "@/lib/ai/limits";
import { createFreepiProvider } from "@/lib/ai/providers";
import { getIntegrationReadiness, getServerEnv } from "@/lib/config/env";
import { MemoryBudgetStore } from "@/lib/security/budget";
import { getLlmProvider, resetServicesForTests } from "@/lib/server/services-core";

const freepiPayload = {
  workloads: [
    {
      label: "Support chatbot",
      provider: "google",
      modelId: "gemini-4-hydrogen",
      requestsPerMonth: 100_000,
      avgInputTokens: 2_000,
      avgOutputTokens: 400,
      taskType: "chat",
      qualityRequirement: "good_enough",
      repeatedPrefixBp: 4_000,
      batchableBp: 0,
      inferred: ["avgOutputTokens"],
    },
  ],
  notes: ["Synthetic development workload."],
};

function chatResponse(content: string, usage: unknown = undefined): Response {
  return new Response(
    JSON.stringify({
      id: "chatcmpl-test",
      object: "chat.completion",
      model: "deepseek-v4.1-flash",
      choices: [{ index: 0, message: { role: "assistant", content }, finish_reason: "stop" }],
      ...(usage === undefined ? {} : { usage }),
    }),
    { status: 200, headers: { "content-type": "application/json" } },
  );
}

function freepiDeps(overrides: Record<string, unknown> = {}) {
  return {
    provider: createFreepiProvider(
      "test-freepi-key",
      "deepseek-v4.1-flash",
      "https://inference.freepi.ai/v1",
    ),
    budgetStore: new MemoryBudgetStore(),
    dailyCapMicroUsd: 5_000_000,
    modelLimits: resolveIntakeModelLimits("freepi", "deepseek-v4.1-flash"),
    distributedBudgetAvailable: true,
    timeoutMs: 100,
    now: () => new Date("2026-12-16T12:00:00Z"),
    ...overrides,
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  resetServicesForTests();
});

describe("Freepi OpenAI-compatible provider", () => {
  it("sends Chat Completions without response_format and reads content and usage", async () => {
    const fetchMock = vi.fn(async () =>
      chatResponse(JSON.stringify(freepiPayload), {
        prompt_tokens: 640,
        completion_tokens: 140,
        total_tokens: 780,
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const provider = createFreepiProvider(
      "test-freepi-key",
      "deepseek-v4.1-flash",
      "https://inference.freepi.ai/v1/",
    );
    const result = await provider.complete({
      systemPrompt: "SYSTEM",
      userPrompt: "USER",
      maxOutputTokens: 1024,
      timeoutMs: 500,
    });

    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://inference.freepi.ai/v1/chat/completions");
    expect((init.headers as Record<string, string>).authorization).toBe("Bearer test-freepi-key");
    const body = JSON.parse(String(init.body)) as Record<string, unknown>;
    expect(body).toMatchObject({
      model: "deepseek-v4.1-flash",
      max_tokens: 1024,
      temperature: 0,
      messages: [
        { role: "system", content: "SYSTEM" },
        { role: "user", content: "USER" },
      ],
    });
    // Freepi/DeepSeek JSON compatibility is not assumed to include OpenAI response_format.
    expect(body).not.toHaveProperty("response_format");
    expect(result.text).toBe(JSON.stringify(freepiPayload));
    expect(result.inputTokens).toBe(640);
    expect(result.outputTokens).toBe(140);
  });

  it("handles missing usage metadata and validates a compatible response", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => chatResponse(JSON.stringify(freepiPayload))),
    );
    const outcome = await extractIntake("synthetic support chatbot", freepiDeps());
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    expect(outcome.provider).toBe("freepi");
    expect(outcome.usage).toEqual({
      model: "deepseek-v4.1-flash",
      inputTokens: 0,
      outputTokens: 0,
    });
  });

  it("handles consent requests as unsupported_response without accepting terms", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        chatResponse(
          "Before I can help, I need explicit consent to the Terms of Service and Privacy Policy. Reply I agree to continue.",
        ),
      ),
    );
    const outcome = await extractIntake("synthetic support chatbot", freepiDeps());
    expect(outcome.ok).toBe(false);
    if (!outcome.ok) {
      expect(outcome.code).toBe("unsupported_response");
      expect(outcome.message.toLowerCase()).not.toContain("accepted");
    }
  });

  it("handles sponsored suggestions as unsupported_response", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        chatResponse("Sponsored suggestion: try Acme Vector DB — click here to learn more."),
      ),
    );
    const outcome = await extractIntake("synthetic support chatbot", freepiDeps());
    expect(outcome.ok).toBe(false);
    if (!outcome.ok) expect(outcome.code).toBe("unsupported_response");
  });

  it("returns invalid_json for ordinary non-JSON text", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => chatResponse("I can help with that workload description.")),
    );
    const outcome = await extractIntake("synthetic support chatbot", freepiDeps());
    expect(outcome.ok).toBe(false);
    if (!outcome.ok) expect(outcome.code).toBe("invalid_json");
  });

  it("maps invalid credentials, rate limits, timeouts and outages to normalized failures", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify({ error: "unauthorized" }), { status: 401 })),
    );
    const unauth = await extractIntake("synthetic support chatbot", freepiDeps());
    expect(unauth.ok).toBe(false);
    if (!unauth.ok) expect(unauth.code).toBe("provider_error");

    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify({ error: "rate limited" }), { status: 429 })),
    );
    const limited = await extractIntake("synthetic support chatbot", freepiDeps());
    expect(limited.ok).toBe(false);
    if (!limited.ok) expect(limited.code).toBe("rate_limited");

    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new TypeError("fetch failed");
      }),
    );
    const outage = await extractIntake("synthetic support chatbot", freepiDeps());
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
    const timedOut = await extractIntake(
      "synthetic support chatbot",
      freepiDeps({ timeoutMs: 20 }),
    );
    expect(timedOut.ok).toBe(false);
    if (!timedOut.ok) expect(timedOut.code).toBe("timeout");
  });
});

describe("Freepi production restriction and pricing", () => {
  it("rejects Freepi as a live provider in production but allows it in development", () => {
    const prodEnv = getServerEnv({
      NODE_ENV: "production",
      AI_PROVIDER: "freepi",
      FREEPI_API_KEY: "placeholder-value",
      FREEPI_MODEL: "deepseek-v4.1-flash",
    });
    const prodReadiness = getIntegrationReadiness(prodEnv);
    expect(prodReadiness.aiLive).toBe(false);
    expect(prodReadiness.aiProvider).toBe("mock");

    const devEnv = getServerEnv({
      NODE_ENV: "development",
      AI_PROVIDER: "freepi",
      FREEPI_API_KEY: "placeholder-value",
      FREEPI_MODEL: "deepseek-v4.1-flash",
    });
    const devReadiness = getIntegrationReadiness(devEnv);
    expect(devReadiness.aiLive).toBe(true);
    expect(devReadiness.aiProvider).toBe("freepi");
  });

  it("returns no provider (not mock) in production when Freepi is configured", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("AI_PROVIDER", "freepi");
    vi.stubEnv("FREEPI_API_KEY", "placeholder-value");
    vi.stubEnv("FREEPI_MODEL", "deepseek-v4.1-flash");
    resetServicesForTests();
    const resolved = getLlmProvider();
    expect(resolved.provider).toBeNull();
    expect(resolved.label).toBe("freepi");

    vi.stubEnv("NODE_ENV", "development");
    resetServicesForTests();
    const dev = getLlmProvider();
    expect(dev.provider?.name).toBe("freepi");
  });

  it("prices Freepi's DeepSeek model using the catalog DeepSeek Flash prices", () => {
    const limits = resolveIntakeModelLimits("freepi", "deepseek-v4.1-flash");
    expect(limits.source).toBe("catalog");
    expect(limits.inputMicroUsdPer1M).toBe(300_000); // $0.30 / 1M
    expect(limits.outputMicroUsdPer1M).toBe(1_200_000); // $1.20 / 1M

    const unknown = resolveIntakeModelLimits("freepi", "some-new-freepi-model");
    expect(unknown.source).toBe("worst_case");
  });

  it("resolves Google env readiness only with a Google catalog model", () => {
    const noKey = getServerEnv({
      AI_PROVIDER: "google",
      GEMINI_MODEL: "gemini-4-hydrogen",
    });
    expect(getIntegrationReadiness(noKey).aiLive).toBe(false);

    const unknownModel = getServerEnv({
      AI_PROVIDER: "google",
      GEMINI_API_KEY: "placeholder-value",
      GEMINI_MODEL: "gemini-not-in-catalog",
    });
    expect(getIntegrationReadiness(unknownModel).aiLive).toBe(false);

    const mismatched = getServerEnv({
      AI_PROVIDER: "google",
      GEMINI_API_KEY: "placeholder-value",
      GEMINI_MODEL: "claude-haiku-5-5",
    });
    expect(getIntegrationReadiness(mismatched).aiLive).toBe(false);

    const live = getServerEnv({
      AI_PROVIDER: "google",
      GEMINI_API_KEY: "placeholder-value",
      GEMINI_MODEL: "gemini-4-hydrogen",
    });
    expect(getIntegrationReadiness(live).aiLive).toBe(true);
    expect(getIntegrationReadiness(live).aiProvider).toBe("google");
  });
});
