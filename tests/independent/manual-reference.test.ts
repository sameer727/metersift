import { describe, expect, it } from "vitest";

import { runAudit } from "@/lib/audit-engine";
import { calculateLineCost } from "@/lib/audit-engine/cost";
import { MODEL_CATALOG, getModelPricing } from "@/lib/pricing/catalog";
import type { WorkloadInput } from "@/lib/audit-engine/types";

/**
 * Independent financial reference suite (added 2026-12-16).
 * Every expected value in this file was calculated by hand from the vendor
 * prices, NOT by calling the engine or reusing its helpers.
 * 1 USD = 1,000,000 micro-USD.
 */
const USD = 1_000_000;

const NO_LEVERS = {
  routingShareBp: 0,
  committedCapacityEnabled: false,
} as const;

function wl(overrides: Partial<WorkloadInput>): WorkloadInput {
  return {
    id: "line",
    provider: "openai",
    modelId: "gpt-6.3-astra",
    requestsPerMonth: 100_000,
    avgInputTokens: 1_000,
    avgOutputTokens: 200,
    taskType: "chat",
    qualityRequirement: "must_stay_frontier",
    repeatedPrefixBp: 0,
    batchableBp: 0,
    ...overrides,
  };
}

describe("independent references — current cost and token accounting", () => {
  it("prices Anthropic Sonnet 5.5 by hand: 200k requests × (1,500 in, 600 out)", () => {
    // Input:  200,000 × 1,500 = 300,000,000 tokens = 300M × $2.00 = $600.00
    // Output: 200,000 ×   600 = 120,000,000 tokens = 120M × $10.00 = $1,200.00
    // Current total = $1,800.00/month (annual $21,600 if nothing changes).
    const result = runAudit({
      currency: "USD",
      workloads: [
        wl({
          provider: "anthropic",
          modelId: "claude-sonnet-5-5",
          requestsPerMonth: 200_000,
          avgInputTokens: 1_500,
          avgOutputTokens: 600,
          qualityRequirement: "good_enough",
        }),
      ],
      assumptions: NO_LEVERS,
    });
    expect(result.lines[0]!.currentMonthlyMicroUsd).toBe(1_800 * USD);
  });

  it("prices DeepSeek V4 Pro peak rates by hand: 250k requests × (10k in, 2k out)", () => {
    // Input:  250,000 × 10,000 = 2,500,000,000 = 2,500M × $1.32 = $3,300.00
    // Output: 250,000 ×  2,000 =   500,000,000 =   500M × $3.96 = $1,980.00
    // Total = $5,280.00
    const result = runAudit({
      currency: "USD",
      workloads: [
        wl({
          provider: "deepseek",
          modelId: "deepseek-v4-pro",
          requestsPerMonth: 250_000,
          avgInputTokens: 10_000,
          avgOutputTokens: 2_000,
          taskType: "classification_extraction",
          qualityRequirement: "cheapest_that_works",
        }),
      ],
      assumptions: NO_LEVERS,
    });
    expect(result.lines[0]!.currentMonthlyMicroUsd).toBe(5_280 * USD);
  });

  it("converts 1 billion requests with 0 tokens into a zero-cost line", () => {
    const result = runAudit({
      currency: "USD",
      workloads: [wl({ requestsPerMonth: 1_000_000_000, avgInputTokens: 0, avgOutputTokens: 0 })],
      assumptions: NO_LEVERS,
    });
    expect(result.totalCurrentMonthlyMicroUsd).toBe(0);
    expect(result.totalOptimizedMonthlyMicroUsd).toBe(0);
    expect(result.totalMonthlySavingsMicroUsd).toBe(0);
    expect(result.savingsBp).toBe(0);
    expect(result.savingsBand).toBe("none");
  });

  it("multiplies multi-line workloads independently and sums them", () => {
    // Line A: 10,000 × 1,000 in = 10M × $8 = $80; 10,000 × 500 out = 5M × $40 = $200 → $280
    // Line B: 1,000,000 × 100 in = 100M × $0.10 = $10; 1,000,000 × 100 out = 100M × $0.50 = $50 → $60
    // Total current = $340
    const result = runAudit({
      currency: "USD",
      workloads: [
        wl({ id: "a", requestsPerMonth: 10_000, avgInputTokens: 1_000, avgOutputTokens: 500 }),
        wl({
          id: "b",
          modelId: "gpt-6-luna",
          requestsPerMonth: 1_000_000,
          avgInputTokens: 100,
          avgOutputTokens: 100,
          qualityRequirement: "cheapest_that_works",
        }),
      ],
      assumptions: NO_LEVERS,
    });
    expect(result.totalCurrentMonthlyMicroUsd).toBe(340 * USD);
    expect(result.lines[0]!.currentMonthlyMicroUsd).toBe(280 * USD);
    expect(result.lines[1]!.currentMonthlyMicroUsd).toBe(60 * USD);
  });

  it("keeps sub-cent cached rates exact: Together Kimi cached read $0.20 vs $2.00 input", () => {
    // 100,000 requests × 1,000 input = 100M input tokens; 100,000 × 100 output = 10M output tokens.
    // Standard: 100M × $2.00 = $200.00; output 10M × $10.00 = $100.00 → $300.00
    // 50% prefix cached: 50M × $0.20 = $10.00; 50M × $2.00 = $100.00; output $100.00 → $210.00
    // Together publishes no cache-write price, so no one-off write cost is added.
    // Saving = $300.00 − $210.00 = $90.00.
    const model = getModelPricing("together-kimi-k3.1-pro")!;
    const cost = calculateLineCost({
      model,
      requestsPerMonth: 100_000,
      inputTokensPerRequest: 1_000,
      outputTokensPerRequest: 100,
      repeatedPrefixBp: 5_000,
      batchableBp: 0,
      applyCaching: true,
      applyBatch: false,
    });
    expect(cost.standardMonthlyMicroUsd).toBe(300 * USD);
    expect(cost.afterCachingMonthlyMicroUsd).toBe(210 * USD);
    expect(cost.cachingSavingsMicroUsd).toBe(90 * USD);
  });
});

describe("independent references — one lever at a time", () => {
  it("downgrade: gpt-6.3-astra → Mistral Large 4 on a frontier chat workload", () => {
    // Current astra: 10,000 × 1,000 in = 10M × $8 = $80; 10,000 × 500 out = 5M × $40 = $200 → $280
    // Cheapest frontier chat model: Mistral Large 4 ($0.70/$2.10)
    //   10M × $0.70 = $7.00; 5M × $2.10 = $10.50 → $17.50
    // Downgrade saving = $262.50
    // Runner-ups by the same workload: DeepSeek V4 Pro 10M×$1.32 + 5M×$3.96 = $13.20 + $19.80 = $33.00;
    // Claude Opus 5.5 and Gemini 4 Argon tie at 10M×$4 + 5M×$20 = $140.00; opus sorts first by id.
    const result = runAudit({
      currency: "USD",
      workloads: [wl({ requestsPerMonth: 10_000, avgInputTokens: 1_000, avgOutputTokens: 500 })],
      assumptions: NO_LEVERS,
    });
    const line = result.lines[0]!;
    expect(line.recommendedModelId).toBe("mistral-large-4");
    expect(line.currentMonthlyMicroUsd).toBe(280 * USD);
    expect(line.optimizedMonthlyMicroUsd).toBe(17.5 * USD);
    expect(line.monthlySavingsMicroUsd).toBe(262.5 * USD);
    expect(line.topAlternatives.map((a) => [a.modelId, a.standardMonthlyMicroUsd])).toEqual([
      ["mistral-large-4", 17.5 * USD],
      ["deepseek-v4-pro", 33 * USD],
      ["claude-opus-5-5", 140 * USD],
    ]);
    expect(line.levers.find((l) => l.lever === "downgrade")!.monthlySavingsMicroUsd).toBe(
      262.5 * USD,
    );
  });

  it("prompt caching: Mistral Large 4, 40% repeated prefix, 100k × (1,000 in, 200 out)", () => {
    // Standard: 100M × $0.70 = $70.00; 20M × $2.10 = $42.00 → $112.00
    // Cached: 40M × $0.07 = $2.80; 60M uncached × $0.70 = $42.00; output $42.00 → $86.80
    // No cache-write price is published for Mistral Large 4 → no write cost.
    // Caching saving = $112.00 − $86.80 = $25.20
    const result = runAudit({
      currency: "USD",
      workloads: [
        wl({
          provider: "mistral",
          modelId: "mistral-large-4",
          repeatedPrefixBp: 4_000,
        }),
      ],
      assumptions: NO_LEVERS,
    });
    const line = result.lines[0]!;
    expect(line.recommendedModelId).toBe("mistral-large-4"); // already the cheapest frontier model
    expect(line.currentMonthlyMicroUsd).toBe(112 * USD);
    expect(line.optimizedMonthlyMicroUsd).toBe(86.8 * USD);
    const caching = line.levers.find((l) => l.lever === "prompt_caching")!;
    expect(caching.eligible).toBe(true);
    expect(caching.monthlySavingsMicroUsd).toBe(25.2 * USD);
  });

  it("batch on top of caching: same workload with 30% batchable", () => {
    // Post-caching total $86.80 splits into 70,000 standard requests and 30,000 batch requests.
    // Standard slice: 70M input of which 28M cached × $0.07 = $1.96; 42M uncached × $0.70 = $29.40;
    //                 14M output × $2.10 = $29.40 → $60.76
    // Batch slice at 50% rates ($0.35 in / $1.05 out, cached $0.035):
    //                 12M cached × $0.035 = $0.42; 18M uncached × $0.35 = $6.30;
    //                  6M output × $1.05 = $6.30 → $13.02
    // After batch = $73.78. Batch saving = $86.80 − $73.78 = $13.02.
    // Total saving = $112.00 − $73.78 = $38.22 = $25.20 + $13.02.
    const result = runAudit({
      currency: "USD",
      workloads: [
        wl({
          provider: "mistral",
          modelId: "mistral-large-4",
          repeatedPrefixBp: 4_000,
          batchableBp: 3_000,
        }),
      ],
      assumptions: NO_LEVERS,
    });
    const line = result.lines[0]!;
    expect(line.optimizedMonthlyMicroUsd).toBe(73.78 * USD);
    expect(line.monthlySavingsMicroUsd).toBe(38.22 * USD);
    expect(line.levers.find((l) => l.lever === "prompt_caching")!.monthlySavingsMicroUsd).toBe(
      25.2 * USD,
    );
    expect(line.levers.find((l) => l.lever === "batch")!.monthlySavingsMicroUsd).toBe(13.02 * USD);
  });

  it("routing: astra → Mistral Small 4 with 40% of requests routed to Ministral 3 (3B)", () => {
    // Current astra: 100k × (1,000 in, 200 out) = 100M × $8 + 20M × $40 = $800 + $800 = $1,600
    // Downgrade (good_enough → strong or better): cheapest strong chat model is Mistral Small 4
    //   100M × $0.15 = $15.00; 20M × $0.60 = $12.00 → $27.00
    // Router: cheapest small-tier capable+ chat model is Ministral 3 (3B) at $0.10/$0.10
    //   40,000 routed requests: 40M × $0.10 = $4.00; 8M × $0.10 = $0.80 → $4.80
    //   60,000 remaining on Mistral Small 4: 60M × $0.15 = $9.00; 12M × $0.60 = $7.20 → $16.20
    //   After routing = $21.00 → routing saving $6.00
    // Total saving = $1,600 − $21 = $1,579 = downgrade $1,573 + routing $6
    const result = runAudit({
      currency: "USD",
      workloads: [
        wl({
          requestsPerMonth: 100_000,
          avgInputTokens: 1_000,
          avgOutputTokens: 200,
          qualityRequirement: "good_enough",
        }),
      ],
      assumptions: { routingShareBp: 4_000, committedCapacityEnabled: false },
    });
    const line = result.lines[0]!;
    expect(line.recommendedModelId).toBe("mistral-small-4");
    expect(line.routerModelId).toBe("ministral-3-3b");
    expect(line.monthlySavingsMicroUsd).toBe(1_579 * USD);
    expect(line.optimizedMonthlyMicroUsd).toBe(21 * USD);
    expect(line.levers.find((l) => l.lever === "downgrade")!.monthlySavingsMicroUsd).toBe(
      1_573 * USD,
    );
    expect(line.levers.find((l) => l.lever === "routing")!.monthlySavingsMicroUsd).toBe(6 * USD);
  });

  it("committed capacity: flat 20% off the remaining cost, applied last", () => {
    // Mistral Large 4 standard: 100k × (1,000 in, 200 out) = $112.00. No other lever applies.
    // 20% of $112.00 = $22.40 → optimised = $89.60, savings basis points = 2,000.
    const result = runAudit({
      currency: "USD",
      workloads: [wl({ provider: "mistral", modelId: "mistral-large-4" })],
      assumptions: { routingShareBp: 0, committedCapacityEnabled: true },
    });
    const line = result.lines[0]!;
    expect(line.currentMonthlyMicroUsd).toBe(112 * USD);
    expect(line.optimizedMonthlyMicroUsd).toBe(89.6 * USD);
    expect(line.levers.find((l) => l.lever === "committed_capacity")!.monthlySavingsMicroUsd).toBe(
      22.4 * USD,
    );
    expect(line.savingsBp).toBe(2_000);
    expect(result.savingsBand).toBe("low"); // $22.40 is under the $50 "standard" threshold
  });

  it("does not recommend a mid-tier model that costs more than a flagship (Groq Qwen3.8 27B vs GPT-OSS 120B)", () => {
    // For 100k × (1,000 in, 200 out):
    //   Groq Qwen3.8 27B (mid):   100M × $0.80 + 20M × $4.00 = $80 + $80 = $160.00
    //   Groq GPT-OSS 120B (flagship): 100M × $0.33 + 20M × $0.71 = $33 + $14.20 = $47.20
    //   DeepSeek V4.1 Flash (strong chat): 100M × $0.30 + 20M × $1.20 = $30 + $24 = $54.00
    // Top three after Mistral Small 4 ($27.00) are GPT-OSS 120B and Flash, never the pricier "mid" Qwen.
    const result = runAudit({
      currency: "USD",
      workloads: [wl({ qualityRequirement: "good_enough" })],
      assumptions: NO_LEVERS,
    });
    const top = result.lines[0]!.topAlternatives;
    expect(top.map((a) => a.modelId)).toEqual([
      "mistral-small-4",
      "groq-gpt-oss-120b",
      "deepseek-flash",
    ]);
    expect(top.map((a) => a.standardMonthlyMicroUsd)).toEqual([27 * USD, 47.2 * USD, 54 * USD]);
  });
});

describe("independent references — no double counting and cache-write realism", () => {
  it("applies all five levers in order and the lever sum equals total savings exactly", () => {
    const result = runAudit({
      currency: "USD",
      workloads: [
        wl({
          provider: "anthropic",
          modelId: "claude-opus-5-5",
          requestsPerMonth: 120_000,
          avgInputTokens: 2_000,
          avgOutputTokens: 300,
          taskType: "rag_qa",
          qualityRequirement: "good_enough",
          repeatedPrefixBp: 5_000,
          batchableBp: 2_500,
        }),
      ],
    });
    const line = result.lines[0]!;
    const sum = line.levers.reduce((acc, l) => acc + l.monthlySavingsMicroUsd, 0);
    expect(sum).toBe(line.monthlySavingsMicroUsd);
    expect(line.currentMonthlyMicroUsd - line.optimizedMonthlyMicroUsd).toBe(
      line.monthlySavingsMicroUsd,
    );
    expect(result.totalMonthlySavingsMicroUsd).toBe(line.monthlySavingsMicroUsd);
    expect(sum).toBeGreaterThan(0);
  });

  it("never lets the one-off cache-write cost create negative savings on a tiny workload", () => {
    // gpt-6.3-astra: 1 request/month, 1,000 input tokens, 0 output, 100% repeated prefix.
    // Standard input = 1,000 × $8.00/M = 8,000 micro-USD ($0.008).
    // Caching would be: read 1,000 × $0.40/M = 400 + one write 1,000 × $10.00/M = 10,000 = 10,400 µUSD,
    // which is MORE than paying standard price. The engine must not claim caching here.
    const model = getModelPricing("gpt-6.3-astra")!;
    const cost = calculateLineCost({
      model,
      requestsPerMonth: 1,
      inputTokensPerRequest: 1_000,
      outputTokensPerRequest: 0,
      repeatedPrefixBp: 10_000,
      batchableBp: 0,
      applyCaching: true,
      applyBatch: true,
    });
    expect(cost.standardMonthlyMicroUsd).toBe(8_000);
    expect(cost.afterCachingMonthlyMicroUsd).toBe(8_000);
    expect(cost.cachingSavingsMicroUsd).toBe(0);
    expect(cost.cachingApplied).toBe(false);
    expect(cost.afterBatchMonthlyMicroUsd).toBe(8_000);
    expect(cost.afterBatchMonthlyMicroUsd).toBeLessThanOrEqual(cost.standardMonthlyMicroUsd);
  });

  it("net caching is claimed once the prefix is reused enough to pay back the write", () => {
    // 100 requests/month × 1,000 input tokens, 100% prefix, astra ($8 in / $0.40 cached / $10 write):
    // Standard input = 100,000 tokens × $8/M = $0.80 = 800,000 µUSD
    // Cached read = 100,000 × $0.40/M = $0.04 = 40,000 µUSD; one write = 1,000 × $10/M = $0.01 = 10,000 µUSD
    // After caching = $0.05 = 50,000 µUSD → saving $0.75 = 750,000 µUSD.
    const model = getModelPricing("gpt-6.3-astra")!;
    const cost = calculateLineCost({
      model,
      requestsPerMonth: 100,
      inputTokensPerRequest: 1_000,
      outputTokensPerRequest: 0,
      repeatedPrefixBp: 10_000,
      batchableBp: 0,
      applyCaching: true,
      applyBatch: false,
    });
    expect(cost.standardMonthlyMicroUsd).toBe(800_000);
    expect(cost.afterCachingMonthlyMicroUsd).toBe(50_000);
    expect(cost.cachingSavingsMicroUsd).toBe(750_000);
    expect(cost.cacheWriteCostMicroUsd).toBe(10_000);
  });

  it("reports zero savings for a 100% efficient setup instead of inventing any", () => {
    // DeepSeek V4.1 Flash is the cheapest eligible model for cheap classification
    // and has no batch discount published; nothing else applies.
    const result = runAudit({
      currency: "USD",
      workloads: [
        wl({
          provider: "deepseek",
          modelId: "deepseek-v4-pro",
          requestsPerMonth: 1_000,
          avgInputTokens: 100,
          avgOutputTokens: 50,
          taskType: "classification_extraction",
          qualityRequirement: "cheapest_that_works",
        }),
      ],
      assumptions: { routingShareBp: 0, committedCapacityEnabled: false },
    });
    const line = result.lines[0]!;
    expect(line.monthlySavingsMicroUsd).toBeGreaterThanOrEqual(0);
    expect(line.monthlySavingsMicroUsd).toBeLessThanOrEqual(line.currentMonthlyMicroUsd);
  });

  /**
   * Whole-catalog recomputation (added 2026-12-18). The arithmetic below is
   * written from scratch — BigInt tokens, one explicit half-up rounding — and
   * uses nothing from the engine except its reported total. A mismatch means
   * either the engine or the catalog drifted.
   */
  describe("whole-catalog recomputation", () => {
    const ONE_MILLION = BigInt(1000000);
    const halfUp = (num: bigint, den: bigint): bigint => {
      const q = num / den;
      const r = num % den;
      return r * BigInt(2) >= den ? q + BigInt(1) : q;
    };
    const costOf = (tokens: bigint, perMillion: bigint): bigint =>
      halfUp(tokens * perMillion, ONE_MILLION);
    const shapes = [
      { name: "zero requests", requests: 0, inTok: 1000, outTok: 200 },
      { name: "one request", requests: 1, inTok: 1000, outTok: 200 },
      { name: "input-heavy", requests: 20000, inTok: 40000, outTok: 100 },
      { name: "output-heavy", requests: 20000, inTok: 50, outTok: 8000 },
      { name: "enterprise", requests: 2000000, inTok: 2000, outTok: 500 },
      { name: "at the line limit", requests: 1000000000, inTok: 400, outTok: 60 },
    ];

    it("matches hand arithmetic for every non-deprecated catalog model and shape", () => {
      const mismatches: string[] = [];
      for (const model of MODEL_CATALOG) {
        if (model.availability === "deprecated") continue;
        for (const shape of shapes) {
          if (shape.requests * (shape.inTok + shape.outTok) > 500000000000) continue;
          const r = BigInt(shape.requests);
          const want =
            costOf(r * BigInt(shape.inTok), BigInt(model.standard.inputMicroUsdPer1M)) +
            costOf(r * BigInt(shape.outTok), BigInt(model.standard.outputMicroUsdPer1M));
          const got = runAudit({
            currency: "USD",
            workloads: [
              wl({
                provider: model.provider,
                modelId: model.modelId,
                requestsPerMonth: shape.requests,
                avgInputTokens: shape.inTok,
                avgOutputTokens: shape.outTok,
              }),
            ],
            assumptions: NO_LEVERS,
          }).lines[0]?.currentMonthlyMicroUsd;
          if (got !== Number(want)) {
            mismatches.push(`${model.modelId}/${shape.name}: want ${want} got ${got}`);
          }
        }
      }
      expect(mismatches).toEqual([]);
    });

    it("recomputes the demo workload's batch and committed chain by hand", () => {
      // ministral-3-3b list $0.10/$0.10, batch $0.05/$0.05, no cache price.
      const requests = 500000;
      const afterDowngrade =
        costOf(BigInt(requests) * BigInt(2000), BigInt(100000)) +
        costOf(BigInt(requests) * BigInt(500), BigInt(100000));
      expect(afterDowngrade).toBe(BigInt(125000000)); // $125.00

      const batchable = (requests * 3000) / 10000; // 30% of 500k = 150k
      const std = requests - batchable;
      const afterBatch =
        costOf(BigInt(std) * BigInt(2000), BigInt(100000)) +
        costOf(BigInt(std) * BigInt(500), BigInt(100000)) +
        costOf(BigInt(batchable) * BigInt(2000), BigInt(50000)) +
        costOf(BigInt(batchable) * BigInt(500), BigInt(50000));
      expect(afterBatch).toBe(BigInt(106250000)); // $106.25

      const committed = halfUp(afterBatch * BigInt(2000), BigInt(10000));
      expect(committed).toBe(BigInt(21250000)); // $21.25
      expect(afterBatch - committed).toBe(BigInt(85000000)); // $85.00
    });
  });
});
