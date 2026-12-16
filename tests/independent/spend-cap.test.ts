import { afterEach, describe, expect, it, vi } from "vitest";

import { extractIntake } from "@/lib/ai/intake";
import {
  PROMPT_FRAMING_ALLOWANCE_TOKENS,
  buildIntakeCatalogSystemPrompt,
  computeIntakeCallReserveMicroUsd,
  resolveIntakeModelLimits,
  WORST_CASE_INPUT_PRICE_MICRO_USD,
  WORST_CASE_OUTPUT_PRICE_MICRO_USD,
} from "@/lib/ai/limits";
import {
  INTAKE_MAX_INPUT_BYTES,
  INTAKE_MAX_INPUT_CHARS,
  INTAKE_MAX_OUTPUT_TOKENS,
  buildIntakeUserPrompt,
} from "@/lib/ai/prompts";
import { createMockProvider } from "@/lib/ai/providers";
import type { LlmProvider } from "@/lib/ai/types";
import { PRICING_CATALOG } from "@/lib/pricing/catalog";
import { MemoryBudgetStore, reserveLlmBudget } from "@/lib/security/budget";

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
      inferred: ["avgOutputTokens"],
    },
  ],
  notes: [],
};

function fakeProvider(): LlmProvider & { complete: ReturnType<typeof vi.fn> } {
  return {
    name: "anthropic",
    complete: vi.fn(async () => ({
      text: JSON.stringify(validPayload),
      model: "fake",
      inputTokens: 1,
      outputTokens: 1,
    })),
  };
}

const HAIKU = resolveIntakeModelLimits("anthropic", "claude-haiku-5-5");
const FABLE = resolveIntakeModelLimits("anthropic", "claude-fable-5-2");

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("hard $5/day spend cap: reservation math", () => {
  it("matches an independent upper-bound calculation for a configured catalog model", () => {
    const description = "We run 40k support chats a month on Claude Haiku 5.5.";
    const promptBytes =
      new TextEncoder().encode(buildIntakeCatalogSystemPrompt()).length +
      new TextEncoder().encode(buildIntakeUserPrompt(description)).length;
    // Independent formula: (bytes + 64 framing tokens) * input price + max output * output price, rounded up.
    const numerator =
      (BigInt(promptBytes) + PROMPT_FRAMING_ALLOWANCE_TOKENS) * 100_000n +
      BigInt(INTAKE_MAX_OUTPUT_TOKENS) * 500_000n; // Haiku 5.5: $0.10 in / $0.50 out per 1M
    const expected = Number((numerator + 999_999n) / 1_000_000n);
    expect(computeIntakeCallReserveMicroUsd(description, HAIKU)).toBe(expected);
    expect(expected).toBeGreaterThan(0);
    // Sanity: well under a cent for a short prompt on the cheapest model.
    expect(expected).toBeLessThan(10_000);
  });

  it("scales with the model price: Fable 5.2 reserves at least 60x Haiku 5.5", () => {
    const description = "support bot";
    const haiku = computeIntakeCallReserveMicroUsd(description, HAIKU);
    const fable = computeIntakeCallReserveMicroUsd(description, FABLE);
    expect(FABLE.inputMicroUsdPer1M).toBe(8_000_000);
    expect(FABLE.outputMicroUsdPer1M).toBe(40_000_000);
    expect(fable).toBeGreaterThanOrEqual(haiku * 60);
  });

  it("uses the worst-case catalog prices for an unknown model, and zero for mock", () => {
    const unknown = resolveIntakeModelLimits("anthropic", "mystery-model");
    expect(unknown.source).toBe("worst_case");
    expect(unknown.inputMicroUsdPer1M).toBe(
      Math.max(...PRICING_CATALOG.map((m) => m.standard.inputMicroUsdPer1M)),
    );
    expect(unknown.outputMicroUsdPer1M).toBe(
      Math.max(...PRICING_CATALOG.map((m) => m.standard.outputMicroUsdPer1M)),
    );
    expect(unknown.inputMicroUsdPer1M).toBe(WORST_CASE_INPUT_PRICE_MICRO_USD);
    expect(unknown.outputMicroUsdPer1M).toBe(WORST_CASE_OUTPUT_PRICE_MICRO_USD);

    // A model from another provider must not be priced under the wrong provider.
    const mismatched = resolveIntakeModelLimits("anthropic", "gpt-6.3-astra");
    expect(mismatched.source).toBe("worst_case");

    const mock = resolveIntakeModelLimits("mock", null);
    expect(mock.source).toBe("mock");
    expect(computeIntakeCallReserveMicroUsd("anything", mock)).toBe(0);
  });
});

describe("hard $5/day spend cap: exhaustion and ordering", () => {
  it("never allows reservations whose sum exceeds the cap (max-size prompt on priciest model)", async () => {
    // 1,000 emoji = 2,000 UTF-16 code units (the char limit) and 4,000 UTF-8
    // bytes (the byte limit): the largest description the API accepts.
    const description = "😀".repeat(1_000);
    expect(description.length).toBe(INTAKE_MAX_INPUT_CHARS);
    expect(new TextEncoder().encode(description).length).toBe(INTAKE_MAX_INPUT_BYTES);

    const reserve = computeIntakeCallReserveMicroUsd(description, FABLE);
    const cap = 5_000_000; // $5.00
    const provider = fakeProvider();
    const store = new MemoryBudgetStore();
    const deps = {
      provider,
      budgetStore: store,
      dailyCapMicroUsd: cap,
      modelLimits: FABLE,
      distributedBudgetAvailable: true,
      now: () => new Date("2026-12-16T12:00:00Z"),
    };

    let allowed = 0;
    for (let i = 0; i < 100; i += 1) {
      const outcome = await extractIntake(description, deps);
      if (outcome.ok) {
        allowed += 1;
      } else {
        expect(outcome.code).toBe("budget_exhausted");
        break;
      }
    }

    expect(allowed).toBe(Math.floor(cap / reserve));
    expect(allowed).toBeGreaterThan(0);
    // The provable guarantee: even if every allowed call were billed at its
    // maximum bound, total spend stays within the cap; one more call breaks it.
    expect(allowed * reserve).toBeLessThanOrEqual(cap);
    expect((allowed + 1) * reserve).toBeGreaterThan(cap);
    expect(provider.complete).toHaveBeenCalledTimes(allowed);
  });

  it("charges failed provider calls against the cap (a failing call cannot loop forever)", async () => {
    const provider: LlmProvider = {
      name: "anthropic",
      complete: vi.fn(async () => {
        throw new Error("provider exploded");
      }),
    };
    const description = "support bot";
    const reserve = computeIntakeCallReserveMicroUsd(description, HAIKU);
    const cap = reserve * 2;
    const store = new MemoryBudgetStore();
    const deps = {
      provider,
      budgetStore: store,
      dailyCapMicroUsd: cap,
      modelLimits: HAIKU,
      distributedBudgetAvailable: true,
      now: () => new Date("2026-12-16T12:00:00Z"),
    };

    const first = await extractIntake(description, deps);
    const second = await extractIntake(description, deps);
    const third = await extractIntake(description, deps);
    expect(first.ok).toBe(false);
    expect(second.ok).toBe(false);
    if (!third.ok) expect(third.code).toBe("budget_exhausted");
    expect(provider.complete).toHaveBeenCalledTimes(2);
  });

  it("resets at the UTC day boundary", async () => {
    const description = "support bot";
    const reserve = computeIntakeCallReserveMicroUsd(description, HAIKU);
    const cap = reserve; // exactly one call per day
    const store = new MemoryBudgetStore();
    const provider = fakeProvider();
    const base = {
      provider,
      budgetStore: store,
      dailyCapMicroUsd: cap,
      modelLimits: HAIKU,
      distributedBudgetAvailable: true,
    };

    const day1a = await extractIntake(description, {
      ...base,
      now: () => new Date("2026-12-16T23:59:59Z"),
    });
    const day1b = await extractIntake(description, {
      ...base,
      now: () => new Date("2026-12-16T23:59:59Z"),
    });
    const day2 = await extractIntake(description, {
      ...base,
      now: () => new Date("2026-12-17T00:00:01Z"),
    });
    expect(day1a.ok).toBe(true);
    expect(day1b.ok).toBe(false);
    expect(day2.ok).toBe(true);
  });
});

describe("hard $5/day spend cap: fail-closed and input limits", () => {
  it("fails closed in production when the budget ledger is not shared across instances", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const provider = fakeProvider();
    const store = new MemoryBudgetStore();
    const outcome = await extractIntake("support bot with 10k chats", {
      provider,
      budgetStore: store,
      dailyCapMicroUsd: 5_000_000,
      modelLimits: HAIKU,
      distributedBudgetAvailable: false,
      now: () => new Date("2026-12-16T12:00:00Z"),
    });
    expect(outcome.ok).toBe(false);
    if (!outcome.ok) expect(outcome.code).toBe("budget_unavailable");
    expect(provider.complete).not.toHaveBeenCalled();
    // Nothing was reserved either: the whole cap is still available.
    const full = await reserveLlmBudget({
      store,
      day: "2026-12-16",
      capMicroUsd: 5_000_000,
      reserveMicroUsd: 5_000_000,
    });
    expect(full.allowed).toBe(true);
  });

  it("allows live calls in production only when the shared ledger is available", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const provider = fakeProvider();
    const outcome = await extractIntake("support bot with 10k chats", {
      provider,
      budgetStore: new MemoryBudgetStore(),
      dailyCapMicroUsd: 5_000_000,
      modelLimits: HAIKU,
      distributedBudgetAvailable: true,
      now: () => new Date("2026-12-16T12:00:00Z"),
    });
    expect(outcome.ok).toBe(true);
    expect(provider.complete).toHaveBeenCalledTimes(1);
  });

  it("still allows the key-less demo parser in production (it makes no paid call)", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const outcome = await extractIntake("support bot on OpenAI with 12k chats", {
      provider: createMockProvider(),
      budgetStore: new MemoryBudgetStore(),
      dailyCapMicroUsd: 0,
      modelLimits: resolveIntakeModelLimits("mock", null),
      distributedBudgetAvailable: false,
      now: () => new Date("2026-12-16T12:00:00Z"),
    });
    expect(outcome.ok).toBe(true);
  });

  it("rejects descriptions over the byte limit even when under the character limit", async () => {
    const provider = fakeProvider();
    const store = new MemoryBudgetStore();
    // 1,400 CJK characters (under the 2,000-char limit) = 4,200 UTF-8 bytes (over 4,000).
    const emojiText = "请".repeat(1_400);
    expect(emojiText.length).toBeLessThanOrEqual(INTAKE_MAX_INPUT_CHARS);
    expect(new TextEncoder().encode(emojiText).length).toBeGreaterThan(INTAKE_MAX_INPUT_BYTES);

    const outcome = await extractIntake(emojiText, {
      provider,
      budgetStore: store,
      dailyCapMicroUsd: 5_000_000,
      modelLimits: HAIKU,
      distributedBudgetAvailable: true,
      now: () => new Date("2026-12-16T12:00:00Z"),
    });
    expect(outcome.ok).toBe(false);
    if (!outcome.ok) expect(outcome.code).toBe("schema_invalid");
    expect(provider.complete).not.toHaveBeenCalled();
    // Rejected before any reservation: the full cap is still available.
    const full = await reserveLlmBudget({
      store,
      day: "2026-12-16",
      capMicroUsd: 5_000_000,
      reserveMicroUsd: 5_000_000,
    });
    expect(full.allowed).toBe(true);
  });
});
