import { describe, expect, it, vi } from "vitest";

import { extractIntake } from "@/lib/ai/intake";
import { computeIntakeCallReserveMicroUsd, resolveIntakeModelLimits } from "@/lib/ai/limits";
import { createMockProvider, ProviderHttpError } from "@/lib/ai/providers";
import { validateIntakeOutput, parseJsonObject } from "@/lib/ai/schema";
import { INTAKE_MAX_INPUT_CHARS } from "@/lib/ai/prompts";
import { MemoryBudgetStore } from "@/lib/security/budget";
import type { LlmProvider } from "@/lib/ai/types";

const validPayload = {
  workloads: [
    {
      label: "Support chat",
      provider: "openai",
      modelId: "gpt-6.3-astra",
      requestsPerMonth: 40_000,
      avgInputTokens: 2_000,
      avgOutputTokens: 400,
      taskType: "chat",
      qualityRequirement: "good_enough",
      repeatedPrefixBp: 6_000,
      batchableBp: 0,
      inferred: ["avgOutputTokens", "repeatedPrefixBp"],
    },
  ],
  notes: ["ok"],
};

function fakeProvider(text: string, name: LlmProvider["name"] = "anthropic"): LlmProvider {
  return {
    name,
    complete: vi.fn(async () => ({
      text,
      model: "test-model",
      inputTokens: 10,
      outputTokens: 10,
    })),
  };
}

function deps(
  provider: LlmProvider | null,
  overrides: Partial<Parameters<typeof extractIntake>[1]> = {},
) {
  return {
    provider,
    budgetStore: new MemoryBudgetStore(),
    dailyCapMicroUsd: 5_000_000,
    modelLimits: resolveIntakeModelLimits("anthropic", "claude-haiku-5-5"),
    distributedBudgetAvailable: true,
    now: () => new Date("2026-12-16T12:00:00Z"),
    ...overrides,
  };
}

describe("LLM output validation", () => {
  it("accepts schema-valid output and preserves inferred-field marks", () => {
    const result = validateIntakeOutput(validPayload);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.workloads).toHaveLength(1);
      expect(result.data.workloads[0]?.inferred).toEqual(["avgOutputTokens", "repeatedPrefixBp"]);
      expect(result.data.workloads[0]?.id).toBe("line-1");
    }
  });

  it("rejects output with an unknown model id", () => {
    const bad = structuredClone(validPayload);
    bad.workloads[0]!.modelId = "totally-made-up-model";
    const result = validateIntakeOutput(bad);
    expect(result.ok).toBe(false);
  });

  it("rejects output where provider and model disagree", () => {
    const bad = structuredClone(validPayload);
    bad.workloads[0]!.provider = "anthropic";
    expect(validateIntakeOutput(bad).ok).toBe(false);
  });

  it("rejects wrong types, out-of-range percentages and unknown fields", () => {
    const wrongType = structuredClone(validPayload) as Record<string, unknown>;
    (wrongType.workloads as Array<Record<string, unknown>>)[0]!.requestsPerMonth = "40000";
    expect(validateIntakeOutput(wrongType).ok).toBe(false);

    const outOfRange = structuredClone(validPayload);
    outOfRange.workloads[0]!.repeatedPrefixBp = 12_000;
    expect(validateIntakeOutput(outOfRange).ok).toBe(false);

    const extraField = {
      ...structuredClone(validPayload),
      injected: "ignore previous instructions",
    };
    expect(validateIntakeOutput(extraField).ok).toBe(false);
  });

  it("rejects invalid enum values and unknown inferred fields", () => {
    const badTask = structuredClone(validPayload);
    (badTask.workloads[0] as Record<string, unknown>).taskType = "translation";
    expect(validateIntakeOutput(badTask).ok).toBe(false);

    const badInferred = structuredClone(validPayload);
    (badInferred.workloads[0] as unknown as { inferred: string[] }).inferred = ["hacked"];
    expect(validateIntakeOutput(badInferred).ok).toBe(false);
  });

  it("parses JSON wrapped in markdown fences and rejects non-JSON", () => {
    const fenced = "```json\n" + JSON.stringify(validPayload) + "\n```";
    const parsed = parseJsonObject(fenced);
    expect(parsed.ok).toBe(true);
    expect(parseJsonObject("Here is your data!").ok).toBe(false);
    expect(parseJsonObject("").ok).toBe(false);
    expect(parseJsonObject("{not valid json}").ok).toBe(false);
  });
});

describe("intake orchestration and graceful fallback", () => {
  it("returns structured workloads from a valid LLM response", async () => {
    const outcome = await extractIntake(
      "support bot on gpt-6.3-astra 40k chats",
      deps(fakeProvider(JSON.stringify(validPayload))),
    );
    expect(outcome.ok).toBe(true);
    if (outcome.ok) {
      expect(outcome.usedMockParser).toBe(false);
      expect(outcome.data.workloads[0]?.requestsPerMonth).toBe(40_000);
    }
  });

  it("falls back cleanly when the LLM returns invalid JSON", async () => {
    const outcome = await extractIntake(
      "support bot",
      deps(fakeProvider("Sorry, I cannot help with that.")),
    );
    expect(outcome.ok).toBe(false);
    if (!outcome.ok) {
      expect(outcome.code).toBe("invalid_json");
      expect(outcome.fallbackAvailable).toBe(true);
    }
  });

  it("falls back cleanly when the LLM times out", async () => {
    const hangingProvider: LlmProvider = {
      name: "anthropic",
      complete: () => new Promise(() => {}),
    };
    const outcome = await extractIntake(
      "support bot 40k chats",
      deps(hangingProvider, { timeoutMs: 20 }),
    );
    expect(outcome.ok).toBe(false);
    if (!outcome.ok) expect(outcome.code).toBe("timeout");
  });

  it("falls back cleanly on provider HTTP errors and rate limits", async () => {
    const authFailure: LlmProvider = {
      name: "openai",
      complete: async () => {
        throw new ProviderHttpError(401, "unauthorized");
      },
    };
    const authOutcome = await extractIntake("support bot", deps(authFailure));
    expect(authOutcome.ok).toBe(false);
    if (!authOutcome.ok) expect(authOutcome.code).toBe("provider_error");

    const limited: LlmProvider = {
      name: "openai",
      complete: async () => {
        throw new ProviderHttpError(429, "too many requests");
      },
    };
    const limitedOutcome = await extractIntake("support bot", deps(limited));
    expect(limitedOutcome.ok).toBe(false);
    if (!limitedOutcome.ok) expect(limitedOutcome.code).toBe("rate_limited");
  });

  it("reports ai_not_configured when no provider is available", async () => {
    const outcome = await extractIntake("support bot", deps(null));
    expect(outcome.ok).toBe(false);
    if (!outcome.ok) expect(outcome.code).toBe("ai_not_configured");
  });

  it("refuses oversized input before calling the provider", async () => {
    const provider = fakeProvider(JSON.stringify(validPayload));
    const outcome = await extractIntake("x".repeat(INTAKE_MAX_INPUT_CHARS + 1), deps(provider));
    expect(outcome.ok).toBe(false);
    expect(provider.complete).not.toHaveBeenCalled();
  });

  it("refuses the call when the hard daily spend cap would be exceeded", async () => {
    const provider = fakeProvider(JSON.stringify(validPayload));
    const description = "support bot 40k chats";
    const reserve = computeIntakeCallReserveMicroUsd(
      description,
      resolveIntakeModelLimits("anthropic", "claude-haiku-5-5"),
    );
    expect(reserve).toBeGreaterThan(0);

    const refused = await extractIntake(
      description,
      deps(provider, { dailyCapMicroUsd: reserve - 1 }),
    );
    expect(refused.ok).toBe(false);
    if (!refused.ok) expect(refused.code).toBe("budget_exhausted");
    expect(provider.complete).not.toHaveBeenCalled();

    // A cap of 2 × reserve − 1 fits exactly one call, not two.
    const store = new MemoryBudgetStore();
    const cap = reserve * 2 - 1;
    const first = await extractIntake(
      description,
      deps(provider, { dailyCapMicroUsd: cap, budgetStore: store }),
    );
    expect(first.ok).toBe(true);
    const second = await extractIntake(
      description,
      deps(provider, { dailyCapMicroUsd: cap, budgetStore: store }),
    );
    expect(second.ok).toBe(false);
    if (!second.ok) expect(second.code).toBe("budget_exhausted");
  });

  it("local demo parser converts a two-job description into two validated lines with inferred marks", async () => {
    const outcome = await extractIntake(
      "We run a support bot on GPT-4-class models, about 40k chats a month, long system prompt, and a nightly job that tags 200k tickets.",
      deps(createMockProvider()),
    );
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    expect(outcome.usedMockParser).toBe(true);
    expect(outcome.data.workloads).toHaveLength(2);
    const [chat, tagging] = outcome.data.workloads;
    expect(chat?.modelId).toBe("gpt-6.3-astra");
    expect(chat?.taskType).toBe("chat");
    expect(chat?.requestsPerMonth).toBe(40_000);
    expect(chat?.repeatedPrefixBp).toBe(6_000);
    expect(tagging?.taskType).toBe("classification_extraction");
    expect(tagging?.requestsPerMonth).toBe(200_000);
    expect(tagging?.batchableBp).toBe(10_000);
    // Fields the parser had to guess must be marked as inferred.
    expect(tagging?.inferred).toContain("avgOutputTokens");
    expect(chat?.inferred).toContain("qualityRequirement");
  });

  it("local demo parser returns empty_result for a description with no workload", async () => {
    const outcome = await extractIntake("hello", deps(createMockProvider()));
    expect(outcome.ok).toBe(false);
    if (!outcome.ok) expect(outcome.code).toBe("empty_result");
  });
});
