import { describe, expect, it } from "vitest";

import { classifySavingsBand, runAudit } from "@/lib/audit-engine";
import { calculateLineCost } from "@/lib/audit-engine/cost";
import { getModelPricing } from "@/lib/pricing/catalog";
import { NO_EXTRA_LEVERS, workload } from "./helpers";

const USD = 1_000_000;

function model(modelId: string) {
  const found = getModelPricing(modelId);
  if (!found) throw new Error(`missing test model ${modelId}`);
  return found;
}

describe("cost engine — downgrade lever", () => {
  it("recommends the cheapest model meeting a good-enough quality bar", () => {
    // Chat, good_enough (min quality: strong). Cheapest strong chat model is Mistral Small 4 ($0.15/$0.60).
    const result = runAudit({
      currency: "USD",
      workloads: [workload({ id: "chat", qualityRequirement: "good_enough" })],
      assumptions: NO_EXTRA_LEVERS,
    });
    const line = result.lines[0]!;
    // Current: 100M in × $8 = $800; 50M out × $40 = $2,000 → $2,800
    expect(line.currentMonthlyMicroUsd).toBe(2_800 * USD);
    // Recommended: 100M in × $0.15 = $15; 50M out × $0.60 = $30 → $45
    expect(line.recommendedModelId).toBe("mistral-small-4");
    expect(line.optimizedMonthlyMicroUsd).toBe(45 * USD);
    expect(result.totalMonthlySavingsMicroUsd).toBe(2_755 * USD);
    const downgrade = line.levers.find((l) => l.lever === "downgrade")!;
    expect(downgrade.monthlySavingsMicroUsd).toBe(2_755 * USD);
    expect(downgrade.eligible).toBe(true);
  });

  it("keeps a frontier-only workload on a frontier-tier model (never recommends a light model)", () => {
    // agentic + must_stay_frontier: only frontier models qualify; cheapest is Mistral Large 4 ($0.70/$2.10).
    const result = runAudit({
      currency: "USD",
      workloads: [
        workload({
          id: "agent",
          taskType: "agentic_multi_step",
          qualityRequirement: "must_stay_frontier",
        }),
      ],
      assumptions: NO_EXTRA_LEVERS,
    });
    const line = result.lines[0]!;
    expect(line.recommendedModelId).toBe("mistral-large-4");
    expect(line.recommendedModelId).not.toBe("ministral-3-3b");
  });

  it("returns zero downgrade savings when the current model already is the cheapest eligible", () => {
    const result = runAudit({
      currency: "USD",
      workloads: [
        workload({
          id: "optimal",
          provider: "mistral",
          modelId: "mistral-large-4",
          taskType: "agentic_multi_step",
          qualityRequirement: "must_stay_frontier",
        }),
      ],
      assumptions: NO_EXTRA_LEVERS,
    });
    const line = result.lines[0]!;
    expect(line.recommendedModelId).toBe("mistral-large-4");
    expect(line.monthlySavingsMicroUsd).toBe(0);
    expect(result.savingsBand).toBe("none");
  });

  it("excludes models whose context window cannot hold the workload prompt", () => {
    // 500K input tokens exceeds Mistral Small 4's 256K context, so it must not be recommended.
    const result = runAudit({
      currency: "USD",
      workloads: [
        workload({
          id: "long-context",
          qualityRequirement: "good_enough",
          avgInputTokens: 500_000,
        }),
      ],
      assumptions: NO_EXTRA_LEVERS,
    });
    const line = result.lines[0]!;
    expect(line.recommendedModelId).not.toBe("mistral-small-4");
    expect(line.recommendedModelId).toBe("deepseek-flash");
  });

  it("counts expected output tokens against the context window", () => {
    const fits = runAudit({
      currency: "USD",
      workloads: [workload({ id: "edge-fits", avgInputTokens: 240_000, avgOutputTokens: 0 })],
      assumptions: NO_EXTRA_LEVERS,
    });
    const spills = runAudit({
      currency: "USD",
      workloads: [
        workload({ id: "edge-spills", avgInputTokens: 240_000, avgOutputTokens: 30_000 }),
      ],
      assumptions: NO_EXTRA_LEVERS,
    });
    // 240K input fits Mistral Small 4's 256K window; 240K + 30K output does not.
    expect(fits.lines[0]?.recommendedModelId).toBe("mistral-small-4");
    expect(spills.lines[0]?.recommendedModelId).not.toBe("mistral-small-4");
  });

  it("never recommends a deprecated model and flags current-model deprecation", () => {
    const result = runAudit({
      currency: "USD",
      workloads: [
        workload({
          id: "argon-user",
          provider: "google",
          modelId: "gemini-4-argon",
          qualityRequirement: "must_stay_frontier",
        }),
      ],
      assumptions: NO_EXTRA_LEVERS,
    });
    const line = result.lines[0]!;
    // The vendor deprecated this model, so it is only priced, never recommended.
    expect(result.issues.some((i) => i.code === "deprecated_model")).toBe(true);
    expect(line.topAlternatives.some((a) => a.modelId === "gemini-4-argon")).toBe(false);
    // The frontier tier still holds, so the recommendation is a current frontier model.
    expect(line.recommendedModelId).not.toBe("gemini-4-argon");
  });

  it("lists top alternatives with price, quality level and a trade-off", () => {
    const result = runAudit({
      currency: "USD",
      workloads: [workload({ id: "chat", qualityRequirement: "good_enough" })],
      assumptions: NO_EXTRA_LEVERS,
    });
    const line = result.lines[0]!;
    expect(line.topAlternatives).toHaveLength(3);
    expect(line.topAlternatives[0]?.modelId).toBe("mistral-small-4");
    for (const alt of line.topAlternatives) {
      expect(alt.standardMonthlyMicroUsd).toBeGreaterThan(0);
      expect(alt.qualityLevel).toBeTruthy();
      expect(alt.tradeoff.length).toBeGreaterThan(10);
    }
  });
});

describe("cost engine — prompt caching lever (reference example)", () => {
  it("computes caching savings from real cache read/write prices plus one-time write cost", () => {
    // Claude Sonnet 5.5: input $2, output $10, cache read $0.10, cache write $2.50 per 1M.
    // 100,000 requests × 2,000 input tokens, 50% repeated prefix:
    //   cached 100M tokens × $0.10 = $10
    //   uncached 100M × $2        = $200
    //   write cost: one request's cached prefix (1,000 tokens) × $2.50/M = $0.0025
    //   output 50M × $10          = $500
    // Standard = $400 + $500 = $900. After caching = $710.0025. Savings = $189.9975.
    const cost = calculateLineCost({
      model: model("claude-sonnet-5-5"),
      requestsPerMonth: 100_000,
      inputTokensPerRequest: 2_000,
      outputTokensPerRequest: 500,
      repeatedPrefixBp: 5_000,
      batchableBp: 0,
      applyCaching: true,
      applyBatch: false,
    });
    expect(cost.standardMonthlyMicroUsd).toBe(900 * USD);
    expect(cost.afterCachingMonthlyMicroUsd).toBe(710_002_500);
    expect(cost.cachingSavingsMicroUsd).toBe(189_997_500);
  });

  it("does not apply caching when the provider publishes no cache pricing (Groq)", () => {
    const cost = calculateLineCost({
      model: model("groq-gpt-oss-120b"),
      requestsPerMonth: 100_000,
      inputTokensPerRequest: 2_000,
      outputTokensPerRequest: 500,
      repeatedPrefixBp: 5_000,
      batchableBp: 0,
      applyCaching: true,
      applyBatch: false,
    });
    expect(cost.cachingSavingsMicroUsd).toBe(0);
    expect(cost.afterCachingMonthlyMicroUsd).toBe(cost.standardMonthlyMicroUsd);
  });

  it("applies caching to the downgraded model, not the model being replaced", () => {
    // agentic + must_stay_frontier → downgrade to Mistral Large 4 ($0.70 in, $2.10 out, cache read $0.07).
    // 100k req × 1,000 in × 500 out, 50% prefix:
    //   downgrade baseline = $70 + $105 = $175
    //   cached 50M × $0.07 = $3.50; uncached 50M × $0.70 = $35; output $105 → $143.50
    const result = runAudit({
      currency: "USD",
      workloads: [
        workload({
          id: "agent-cache",
          taskType: "agentic_multi_step",
          qualityRequirement: "must_stay_frontier",
          repeatedPrefixBp: 5_000,
        }),
      ],
      assumptions: NO_EXTRA_LEVERS,
    });
    const line = result.lines[0]!;
    expect(line.recommendedModelId).toBe("mistral-large-4");
    expect(line.levers.find((l) => l.lever === "downgrade")!.monthlySavingsMicroUsd).toBe(
      2_625 * USD,
    );
    expect(line.levers.find((l) => l.lever === "prompt_caching")!.monthlySavingsMicroUsd).toBe(
      31_500_000,
    );
    expect(line.optimizedMonthlyMicroUsd).toBe(143_500_000);
  });
});

describe("cost engine — batch lever", () => {
  it("halves cost when 100% of traffic is batchable on a 50%-off batch provider", () => {
    // gpt-6.2-sol: 100M in × $2 = $200; 50M out × $10 = $500 → $700 standard,
    // batch prices $1/$5 → $350.
    const cost = calculateLineCost({
      model: model("gpt-6.2-sol"),
      requestsPerMonth: 100_000,
      inputTokensPerRequest: 1_000,
      outputTokensPerRequest: 500,
      repeatedPrefixBp: 0,
      batchableBp: 10_000,
      applyCaching: false,
      applyBatch: true,
    });
    expect(cost.standardMonthlyMicroUsd).toBe(700 * USD);
    expect(cost.afterBatchMonthlyMicroUsd).toBe(350 * USD);
    expect(cost.batchSavingsMicroUsd).toBe(350 * USD);
  });

  it("applies batch pricing only to the batchable share (30%)", () => {
    // 70% standard = $490; 30% at half price = $105; total $595; savings $105.
    const cost = calculateLineCost({
      model: model("gpt-6.2-sol"),
      requestsPerMonth: 100_000,
      inputTokensPerRequest: 1_000,
      outputTokensPerRequest: 500,
      repeatedPrefixBp: 0,
      batchableBp: 3_000,
      applyCaching: false,
      applyBatch: true,
    });
    expect(cost.afterBatchMonthlyMicroUsd).toBe(595 * USD);
    expect(cost.batchSavingsMicroUsd).toBe(105 * USD);
  });

  it("does not apply batch pricing when no batch price is verified (Together chat models)", () => {
    const cost = calculateLineCost({
      model: model("together-glm-5.3"),
      requestsPerMonth: 100_000,
      inputTokensPerRequest: 1_000,
      outputTokensPerRequest: 500,
      repeatedPrefixBp: 0,
      batchableBp: 5_000,
      applyCaching: false,
      applyBatch: true,
    });
    expect(cost.batchSavingsMicroUsd).toBe(0);
  });
});

describe("cost engine — routing and committed capacity", () => {
  it("routes 40% of easy requests to the cheapest capable small model", () => {
    // Current: gpt-6.2-sol → downgrade target for good_enough chat is mistral-small-4 ($45).
    // Routing 40% to ministral-3-3b ($0.10/$0.10):
    //   routed 40k req: 40M in × $0.10 = $4; 20M out × $0.10 = $2 → $6
    //   unrouted 60k req on mistral-small-4: $27
    //   total $33; routing savings = $45 − $33 = $12
    const result = runAudit({
      currency: "USD",
      workloads: [workload({ id: "routed", qualityRequirement: "good_enough" })],
      assumptions: { committedCapacityEnabled: false, routingShareBp: 4_000 },
    });
    const line = result.lines[0]!;
    expect(line.recommendedModelId).toBe("mistral-small-4");
    expect(line.levers.find((l) => l.lever === "routing")!.monthlySavingsMicroUsd).toBe(12 * USD);
    expect(line.optimizedMonthlyMicroUsd).toBe(33 * USD);
  });

  it("does not route frontier-only workloads", () => {
    const result = runAudit({
      currency: "USD",
      workloads: [
        workload({
          id: "frontier",
          taskType: "code_generation",
          qualityRequirement: "must_stay_frontier",
        }),
      ],
      assumptions: { committedCapacityEnabled: false, routingShareBp: 4_000 },
    });
    const line = result.lines[0]!;
    const routing = line.levers.find((l) => l.lever === "routing")!;
    expect(routing.eligible).toBe(false);
    expect(routing.monthlySavingsMicroUsd).toBe(0);
  });

  it("applies Meterline committed capacity as a flat 20% off the post-optimisation cost", () => {
    // Downgrade to mistral-small-4 = $45; committed 20% = $9 → optimized $36.
    const result = runAudit({
      currency: "USD",
      workloads: [workload({ id: "committed", qualityRequirement: "good_enough" })],
      assumptions: { committedCapacityEnabled: true, routingShareBp: 0 },
    });
    const line = result.lines[0]!;
    expect(line.levers.find((l) => l.lever === "committed_capacity")!.monthlySavingsMicroUsd).toBe(
      9 * USD,
    );
    expect(line.optimizedMonthlyMicroUsd).toBe(36 * USD);
    expect(result.totalMonthlySavingsMicroUsd).toBe(2_764 * USD);
  });
});

describe("cost engine — combined scenarios and no double-counting", () => {
  it("applies levers in order and the sum of lever savings equals total savings exactly", () => {
    // All levers active, 40% prefix, 30% batchable, default 40% routing, committed 20%.
    // Baseline  → $2,800
    // 1 downgrade → mistral-small-4 $45           (savings $2,755)
    // 2 caching   → no cache price on that model  (savings $0)
    // 3 batch 30% → $31.50 + $6.75 = $38.25       (savings $6.75)
    // 4 routing 40% → routed $5.10 + unrouted $22.95 = $28.05 (savings $10.20)
    // 5 committed 20% → $5.61 off → $22.44        (savings $5.61)
    // Total savings = $2,777.56 = sum of lever savings.
    const result = runAudit({
      currency: "USD",
      workloads: [
        workload({
          id: "all-levers",
          qualityRequirement: "good_enough",
          repeatedPrefixBp: 4_000,
          batchableBp: 3_000,
        }),
      ],
      assumptions: { committedCapacityEnabled: true, routingShareBp: 4_000 },
    });
    const line = result.lines[0]!;
    expect(line.currentMonthlyMicroUsd).toBe(2_800 * USD);
    expect(line.optimizedMonthlyMicroUsd).toBe(22_440_000);
    expect(result.totalMonthlySavingsMicroUsd).toBe(2_777_560_000);

    const leverSum = line.levers.reduce((sum, lever) => sum + lever.monthlySavingsMicroUsd, 0);
    expect(leverSum).toBe(line.monthlySavingsMicroUsd);
    expect(leverSum).toBe(result.totalMonthlySavingsMicroUsd);
    expect(result.leverTotals.reduce((sum, l) => sum + l.monthlySavingsMicroUsd, 0)).toBe(
      result.totalMonthlySavingsMicroUsd,
    );

    const byLever = Object.fromEntries(line.levers.map((l) => [l.lever, l.monthlySavingsMicroUsd]));
    expect(byLever.downgrade).toBe(2_755 * USD);
    expect(byLever.prompt_caching).toBe(0);
    expect(byLever.batch).toBe(6_750_000); // $6.75
    expect(byLever.routing).toBe(10_200_000); // $10.20
    expect(byLever.committed_capacity).toBe(5_610_000); // $5.61
  });

  it("never adds independent savings percentages: caching is priced on the target model's rates", () => {
    // Same workload with and without a 100% repeated prefix must differ by exactly the
    // caching delta on the recommended model (Mistral Large 4, cache read $0.07), not on the current model.
    const base = runAudit({
      currency: "USD",
      workloads: [
        workload({
          id: "no-prefix",
          taskType: "agentic_multi_step",
          qualityRequirement: "must_stay_frontier",
          repeatedPrefixBp: 0,
        }),
      ],
      assumptions: NO_EXTRA_LEVERS,
    });
    const withCaching = runAudit({
      currency: "USD",
      workloads: [
        workload({
          id: "full-prefix",
          taskType: "agentic_multi_step",
          qualityRequirement: "must_stay_frontier",
          repeatedPrefixBp: 10_000,
        }),
      ],
      assumptions: NO_EXTRA_LEVERS,
    });
    const delta =
      base.lines[0]!.optimizedMonthlyMicroUsd - withCaching.lines[0]!.optimizedMonthlyMicroUsd;
    // 100M input tokens × ($0.70 − $0.07) = $63.00, nothing else changes.
    expect(delta).toBe(63 * USD);
    expect(
      withCaching.lines[0]!.levers.find((l) => l.lever === "prompt_caching")!
        .monthlySavingsMicroUsd,
    ).toBe(63 * USD);
  });
});

describe("cost engine — savings bands and honesty thresholds", () => {
  it("classifies the brief's thresholds exactly", () => {
    expect(classifySavingsBand(1_000 * USD)).toBe("high");
    expect(classifySavingsBand(1_000 * USD - 1)).toBe("standard");
    expect(classifySavingsBand(50 * USD)).toBe("standard");
    expect(classifySavingsBand(50 * USD - 1)).toBe("low");
    expect(classifySavingsBand(1)).toBe("low");
    expect(classifySavingsBand(0)).toBe("none");
  });

  it("sets the band on the audit result from total monthly savings", () => {
    const noSavings = runAudit({
      currency: "USD",
      workloads: [
        workload({
          id: "optimal",
          provider: "mistral",
          modelId: "mistral-large-4",
          taskType: "agentic_multi_step",
          qualityRequirement: "must_stay_frontier",
        }),
      ],
      assumptions: NO_EXTRA_LEVERS,
    });
    expect(noSavings.savingsBand).toBe("none");

    const high = runAudit({
      currency: "USD",
      workloads: [workload({ id: "big", qualityRequirement: "good_enough" })],
      assumptions: NO_EXTRA_LEVERS,
    });
    expect(high.totalMonthlySavingsMicroUsd).toBeGreaterThanOrEqual(1_000 * USD);
    expect(high.savingsBand).toBe("high");
  });
});
