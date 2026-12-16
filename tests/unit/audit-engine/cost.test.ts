import { describe, expect, it } from "vitest";

import { runAudit } from "@/lib/audit-engine";
import { calculateLineCost } from "@/lib/audit-engine/cost";
import { getModelPricing } from "@/lib/pricing/catalog";
import { NO_EXTRA_LEVERS } from "@/tests/unit/audit-engine/helpers";

const USD = 1_000_000; // micro-USD per dollar

describe("cost engine — core arithmetic", () => {
  it("computes a manually verified reference example on gpt-6.3-astra", () => {
    // 1,000,000 requests × 1,000 input tokens = 1e9 tokens = 1,000M × $8.00 = $8,000
    // 1,000,000 requests ×   500 output tokens = 5e8 tokens =   500M × $40.00 = $20,000
    // Total = $28,000/month
    const result = runAudit({
      currency: "USD",
      workloads: [
        {
          id: "support-bot",
          provider: "openai",
          modelId: "gpt-6.3-astra",
          requestsPerMonth: 1_000_000,
          avgInputTokens: 1_000,
          avgOutputTokens: 500,
          taskType: "chat",
          qualityRequirement: "good_enough",
          repeatedPrefixBp: 0,
          batchableBp: 0,
        },
      ],
      assumptions: NO_EXTRA_LEVERS,
    });

    expect(result.totalCurrentMonthlyMicroUsd).toBe(28_000 * USD);
    expect(result.lines).toHaveLength(1);
    expect(result.lines[0]?.currentMonthlyMicroUsd).toBe(28_000 * USD);
  });

  it("computes the prompt's 500k-request support example correctly", () => {
    // 500,000 requests × 2,000 input = 1e9 tokens = 1,000M × $8 = $8,000
    // 500,000 requests × 500 output = 2.5e8 tokens = 250M × $40 = $10,000
    // Total current = $18,000/month
    const result = runAudit({
      currency: "USD",
      workloads: [
        {
          id: "support",
          provider: "openai",
          modelId: "gpt-6.3-astra",
          requestsPerMonth: 500_000,
          avgInputTokens: 2_000,
          avgOutputTokens: 500,
          taskType: "classification_extraction",
          qualityRequirement: "cheapest_that_works",
          repeatedPrefixBp: 0,
          batchableBp: 0,
        },
      ],
      assumptions: NO_EXTRA_LEVERS,
    });

    expect(result.totalCurrentMonthlyMicroUsd).toBe(18_000 * USD);
  });

  it("retains precision for sub-cent per-token prices (DeepSeek cached rate $0.0048/M)", () => {
    // DeepSeek flash peak (conservative): input $0.30, cached input $0.006, output $1.20.
    // 1,000,000 requests × 1,000 input tokens, 100% repeated prefix (cached).
    // standard input = 1,000M × $0.30 = $300; output = 100M × $1.20 = $120 → $420
    // cached input = 1,000M × $0.006 = $6.00; output $120 → $126
    // write cost: DeepSeek has no cache-write premium → $0
    const flash = getModelPricing("deepseek-flash")!;
    const cost = calculateLineCost({
      model: flash,
      requestsPerMonth: 1_000_000,
      inputTokensPerRequest: 1_000,
      outputTokensPerRequest: 100,
      repeatedPrefixBp: 10_000,
      batchableBp: 0,
      applyCaching: true,
      applyBatch: false,
    });

    expect(cost.standardMonthlyMicroUsd).toBe(420 * USD);
    expect(cost.afterCachingMonthlyMicroUsd).toBe(126 * USD);
    expect(cost.cachingSavingsMicroUsd).toBe(294 * USD);
  });

  it("handles zero requests without division errors or NaN", () => {
    const result = runAudit({
      currency: "USD",
      workloads: [
        {
          id: "empty",
          provider: "openai",
          modelId: "gpt-6.3-astra",
          requestsPerMonth: 0,
          avgInputTokens: 1_000,
          avgOutputTokens: 500,
          taskType: "chat",
          qualityRequirement: "good_enough",
          repeatedPrefixBp: 5_000,
          batchableBp: 5_000,
        },
      ],
      assumptions: NO_EXTRA_LEVERS,
    });

    expect(result.totalCurrentMonthlyMicroUsd).toBe(0);
    expect(result.totalMonthlySavingsMicroUsd).toBe(0);
    expect(result.savingsBp).toBe(0);
    expect(result.savingsBand).toBe("none");
    expect(Number.isFinite(result.savingsBp)).toBe(true);
  });

  it("handles zero tokens", () => {
    const result = runAudit({
      currency: "USD",
      workloads: [
        {
          id: "no-tokens",
          provider: "openai",
          modelId: "gpt-6.3-astra",
          requestsPerMonth: 10_000,
          avgInputTokens: 0,
          avgOutputTokens: 0,
          taskType: "chat",
          qualityRequirement: "good_enough",
          repeatedPrefixBp: 0,
          batchableBp: 0,
        },
      ],
      assumptions: NO_EXTRA_LEVERS,
    });

    expect(result.totalCurrentMonthlyMicroUsd).toBe(0);
    expect(result.totalMonthlySavingsMicroUsd).toBe(0);
  });

  it("handles an empty workload list", () => {
    const result = runAudit({ currency: "USD", workloads: [] });
    expect(result.totalCurrentMonthlyMicroUsd).toBe(0);
    expect(result.totalOptimizedMonthlyMicroUsd).toBe(0);
    expect(result.annualSavingsMicroUsd).toBe(0);
    expect(result.lines).toEqual([]);
  });

  it("sums multiple workload lines and annualises savings (×12)", () => {
    const result = runAudit({
      currency: "USD",
      workloads: [
        {
          id: "chat",
          provider: "openai",
          modelId: "gpt-6.3-astra",
          requestsPerMonth: 100_000,
          avgInputTokens: 1_000,
          avgOutputTokens: 500,
          taskType: "chat",
          qualityRequirement: "good_enough",
          repeatedPrefixBp: 0,
          batchableBp: 0,
        },
        {
          id: "nightly",
          provider: "anthropic",
          modelId: "claude-sonnet-5-5",
          requestsPerMonth: 200_000,
          avgInputTokens: 500,
          avgOutputTokens: 200,
          taskType: "summarisation",
          qualityRequirement: "cheapest_that_works",
          repeatedPrefixBp: 0,
          batchableBp: 10_000,
        },
      ],
      assumptions: NO_EXTRA_LEVERS,
    });

    // Line 1: input 100M × $8 = $800; output 50M × $40 = $2,000 → $2,800
    // Line 2: input 100M × $2 = $200; output 40M × $10 = $400 → $600
    expect(result.totalCurrentMonthlyMicroUsd).toBe(3_400 * USD);
    expect(result.annualSavingsMicroUsd).toBe(result.totalMonthlySavingsMicroUsd * 12);
  });

  it("keeps high-volume arithmetic exact in integer micro-USD", () => {
    // 2,000,000 requests × 2,000 input = 4e9 tokens = 4,000M × $8 = $32,000
    // output 2,000,000 × 1,000 = 2e9 = 2,000M × $40 = $80,000 → total $112,000
    const result = runAudit({
      currency: "USD",
      workloads: [
        {
          id: "huge",
          provider: "openai",
          modelId: "gpt-6.3-astra",
          requestsPerMonth: 2_000_000,
          avgInputTokens: 2_000,
          avgOutputTokens: 1_000,
          taskType: "agentic_multi_step",
          qualityRequirement: "must_stay_frontier",
          repeatedPrefixBp: 0,
          batchableBp: 0,
        },
      ],
      assumptions: NO_EXTRA_LEVERS,
    });

    expect(result.totalCurrentMonthlyMicroUsd).toBe(112_000 * USD);
    expect(Number.isInteger(result.totalCurrentMonthlyMicroUsd)).toBe(true);
  });
});
