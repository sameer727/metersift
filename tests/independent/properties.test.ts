import fc from "fast-check";
import { describe, expect, it } from "vitest";

import { runAudit } from "@/lib/audit-engine";
import { calculateLineCost } from "@/lib/audit-engine/cost";
import type { AuditResult, WorkloadInput } from "@/lib/audit-engine/types";
import { MODEL_CATALOG, getModelPricing } from "@/lib/pricing/catalog";
import { QUALITY_REQUIREMENTS, TASK_TYPES } from "@/lib/pricing/types";

/**
 * Property-based invariants for the financial engine (fast-check).
 * These prove properties for wide ranges of inputs instead of adding more
 * one-off examples. Runs are kept modest so `npm test` stays fast.
 */

const USD = 1_000_000;
const RUNS = 60;

const modelIds = MODEL_CATALOG.map((m) => m.modelId);

const arbWorkloadFields = fc.record({
  modelId: fc.constantFrom(...modelIds),
  requestsPerMonth: fc.integer({ min: 0, max: 50_000 }),
  avgInputTokens: fc.integer({ min: 0, max: 10_000 }),
  avgOutputTokens: fc.integer({ min: 0, max: 4_000 }),
  taskType: fc.constantFrom(...TASK_TYPES),
  qualityRequirement: fc.constantFrom(...QUALITY_REQUIREMENTS),
  repeatedPrefixBp: fc.integer({ min: 0, max: 100 }).map((p) => p * 100),
  batchableBp: fc.integer({ min: 0, max: 100 }).map((p) => p * 100),
});

const arbWorkload: fc.Arbitrary<WorkloadInput> = fc
  .tuple(arbWorkloadFields, fc.integer({ min: 0, max: 99_999 }))
  .map(([fields, seed]): WorkloadInput => {
    const model = getModelPricing(fields.modelId)!;
    return {
      ...fields,
      id: `w-${seed}`,
      provider: model.provider,
    };
  });

const arbAssumptions = fc.record({
  routingShareBp: fc.integer({ min: 0, max: 100 }).map((p) => p * 100),
  committedCapacityDiscountBp: fc.integer({ min: 0, max: 20 }).map((p) => p * 100),
  committedCapacityEnabled: fc.boolean(),
});

/** Independent half-up rounding for non-negative bigint fractions. */
function halfUp(numerator: bigint, denominator: bigint): bigint {
  return (numerator * 2n + denominator) / (2n * denominator);
}

function bandFor(savingsMicroUsd: number): AuditResult["savingsBand"] {
  if (savingsMicroUsd <= 0) return "none";
  if (savingsMicroUsd >= 1_000 * USD) return "high";
  if (savingsMicroUsd >= 50 * USD) return "standard";
  return "low";
}

function assertResultInvariants(result: AuditResult) {
  let sumCurrent = 0;
  let sumOptimized = 0;
  let sumSavings = 0;
  const leverTotals = new Map<string, number>();
  for (const line of result.lines) {
    expect(line.currentMonthlyMicroUsd).toBeGreaterThanOrEqual(0);
    expect(line.optimizedMonthlyMicroUsd).toBeGreaterThanOrEqual(0);
    expect(line.optimizedMonthlyMicroUsd).toBeLessThanOrEqual(line.currentMonthlyMicroUsd);
    expect(line.monthlySavingsMicroUsd).toBeGreaterThanOrEqual(0);
    expect(line.monthlySavingsMicroUsd).toBe(
      line.currentMonthlyMicroUsd - line.optimizedMonthlyMicroUsd,
    );
    expect(line.savingsBp).toBeGreaterThanOrEqual(0);
    expect(line.savingsBp).toBeLessThanOrEqual(10_000);
    expect(line.levers).toHaveLength(5);
    for (const lever of line.levers) {
      expect(lever.monthlySavingsMicroUsd).toBeGreaterThanOrEqual(0);
      leverTotals.set(
        lever.lever,
        (leverTotals.get(lever.lever) ?? 0) + lever.monthlySavingsMicroUsd,
      );
    }
    expect(line.levers.reduce((a, l) => a + l.monthlySavingsMicroUsd, 0)).toBe(
      line.monthlySavingsMicroUsd,
    );
    sumCurrent += line.currentMonthlyMicroUsd;
    sumOptimized += line.optimizedMonthlyMicroUsd;
    sumSavings += line.monthlySavingsMicroUsd;
  }
  expect(result.totalCurrentMonthlyMicroUsd).toBe(sumCurrent);
  expect(result.totalOptimizedMonthlyMicroUsd).toBe(sumOptimized);
  expect(result.totalMonthlySavingsMicroUsd).toBe(sumSavings);
  expect(result.annualSavingsMicroUsd).toBe(sumSavings * 12);
  expect(result.totalOptimizedMonthlyMicroUsd).toBeLessThanOrEqual(
    result.totalCurrentMonthlyMicroUsd,
  );
  expect(result.savingsBand).toBe(bandFor(sumSavings));
  expect(result.savingsBp).toBeGreaterThanOrEqual(0);
  expect(result.savingsBp).toBeLessThanOrEqual(10_000);
  for (const total of result.leverTotals) {
    expect(total.monthlySavingsMicroUsd).toBe(leverTotals.get(total.lever) ?? 0);
    expect(total.monthlySavingsMicroUsd).toBeGreaterThanOrEqual(0);
  }
  expect(result.leverTotals.reduce((a, l) => a + l.monthlySavingsMicroUsd, 0)).toBe(
    result.totalMonthlySavingsMicroUsd,
  );
}

describe("financial engine properties", () => {
  it("always returns non-negative, internally consistent totals and bounded savings for any valid workload", () => {
    fc.assert(
      fc.property(
        fc.array(arbWorkload, { minLength: 1, maxLength: 3 }),
        arbAssumptions,
        (workloads, assumptions) => {
          const result = runAudit({
            currency: "USD",
            workloads: workloads.map((w, i) => ({ ...w, id: `w-${i}` })),
            assumptions: { ...assumptions, pricingAsOf: "2026-12-16" },
          });
          assertResultInvariants(result);
        },
      ),
      { numRuns: RUNS },
    );
  });

  it("gives the same aggregate expenditure regardless of workload ordering", () => {
    fc.assert(
      fc.property(fc.array(arbWorkload, { minLength: 2, maxLength: 4 }), (workloads) => {
        const normalised = workloads.map((w, i) => ({ ...w, id: `w-${i}` }));
        const reversed = [...normalised].reverse();
        const a = runAudit({
          currency: "USD",
          workloads: normalised,
          assumptions: { pricingAsOf: "2026-12-16" },
        });
        const b = runAudit({
          currency: "USD",
          workloads: reversed,
          assumptions: { pricingAsOf: "2026-12-16" },
        });
        expect(a.totalCurrentMonthlyMicroUsd).toBe(b.totalCurrentMonthlyMicroUsd);
        expect(a.totalOptimizedMonthlyMicroUsd).toBe(b.totalOptimizedMonthlyMicroUsd);
        expect(a.totalMonthlySavingsMicroUsd).toBe(b.totalMonthlySavingsMicroUsd);
        const byId = (r: AuditResult) =>
          [...r.lines]
            .map((l) => [l.workload.id, l.monthlySavingsMicroUsd] as const)
            .sort(([x], [y]) => x.localeCompare(y));
        expect(byId(a)).toEqual(byId(b));
      }),
      { numRuns: 40 },
    );
  });

  it("never reduces the baseline (current) cost when requests or tokens increase", () => {
    fc.assert(
      fc.property(
        fc.constantFrom(...modelIds),
        fc.integer({ min: 1, max: 20_000 }),
        fc.integer({ min: 1, max: 20_000 }),
        fc.integer({ min: 0, max: 2_000 }),
        fc.integer({ min: 1, max: 1_000 }),
        (modelId, requests, inputTokens, outputTokens, delta) => {
          const model = getModelPricing(modelId)!;
          const base = calculateLineCost({
            model,
            requestsPerMonth: requests,
            inputTokensPerRequest: inputTokens,
            outputTokensPerRequest: outputTokens,
            repeatedPrefixBp: 0,
            batchableBp: 0,
            applyCaching: false,
            applyBatch: false,
          }).standardMonthlyMicroUsd;
          const moreRequests = calculateLineCost({
            model,
            requestsPerMonth: requests + delta,
            inputTokensPerRequest: inputTokens,
            outputTokensPerRequest: outputTokens,
            repeatedPrefixBp: 0,
            batchableBp: 0,
            applyCaching: false,
            applyBatch: false,
          }).standardMonthlyMicroUsd;
          const moreInput = calculateLineCost({
            model,
            requestsPerMonth: requests,
            inputTokensPerRequest: inputTokens + delta,
            outputTokensPerRequest: outputTokens,
            repeatedPrefixBp: 0,
            batchableBp: 0,
            applyCaching: false,
            applyBatch: false,
          }).standardMonthlyMicroUsd;
          const moreOutput = calculateLineCost({
            model,
            requestsPerMonth: requests,
            inputTokensPerRequest: inputTokens,
            outputTokensPerRequest: outputTokens + delta,
            repeatedPrefixBp: 0,
            batchableBp: 0,
            applyCaching: false,
            applyBatch: false,
          }).standardMonthlyMicroUsd;
          expect(moreRequests).toBeGreaterThanOrEqual(base);
          expect(moreInput).toBeGreaterThanOrEqual(base);
          expect(moreOutput).toBeGreaterThanOrEqual(base);
        },
      ),
      { numRuns: 80 },
    );
  });

  it("never claims a saving from an ineligible or disabled strategy", () => {
    fc.assert(
      fc.property(
        arbWorkload,
        fc.integer({ min: 1, max: 5_000 }),
        fc.integer({ min: 1, max: 5_000 }),
        (base, inTokens, outTokens) => {
          const model = getModelPricing(base.modelId)!;
          const isFrontierOnly = base.qualityRequirement === "must_stay_frontier";

          const noPrefix = runAudit({
            currency: "USD",
            workloads: [
              {
                ...base,
                avgInputTokens: inTokens,
                avgOutputTokens: outTokens,
                repeatedPrefixBp: 0,
                batchableBp: 0,
              },
            ],
            assumptions: {
              routingShareBp: 0,
              committedCapacityEnabled: false,
              pricingAsOf: "2026-12-16",
            },
          }).lines[0]!;
          expect(
            noPrefix.levers.find((l) => l.lever === "prompt_caching")!.monthlySavingsMicroUsd,
          ).toBe(0);
          expect(noPrefix.levers.find((l) => l.lever === "batch")!.monthlySavingsMicroUsd).toBe(0);
          expect(noPrefix.levers.find((l) => l.lever === "routing")!.monthlySavingsMicroUsd).toBe(
            0,
          );
          expect(
            noPrefix.levers.find((l) => l.lever === "committed_capacity")!.monthlySavingsMicroUsd,
          ).toBe(0);

          if (model.standard.cachedInputMicroUsdPer1M === null) {
            const full = calculateLineCost({
              model,
              requestsPerMonth: Math.max(1, base.requestsPerMonth),
              inputTokensPerRequest: inTokens,
              outputTokensPerRequest: outTokens,
              repeatedPrefixBp: 10_000,
              batchableBp: 0,
              applyCaching: true,
              applyBatch: false,
            });
            expect(full.cachingSavingsMicroUsd).toBe(0);
            expect(full.cachingApplied).toBe(false);
          }
          if (model.batch === null) {
            const full = calculateLineCost({
              model,
              requestsPerMonth: Math.max(1, base.requestsPerMonth),
              inputTokensPerRequest: inTokens,
              outputTokensPerRequest: outTokens,
              repeatedPrefixBp: 0,
              batchableBp: 10_000,
              applyCaching: false,
              applyBatch: true,
            });
            expect(full.batchSavingsMicroUsd).toBe(0);
            expect(full.batchApplied).toBe(false);
          }
          if (isFrontierOnly) {
            const frontier = runAudit({
              currency: "USD",
              workloads: [{ ...base, avgInputTokens: inTokens, avgOutputTokens: outTokens }],
              assumptions: {
                routingShareBp: 10_000,
                committedCapacityEnabled: false,
                pricingAsOf: "2026-12-16",
              },
            }).lines[0]!;
            expect(frontier.levers.find((l) => l.lever === "routing")!.eligible).toBe(false);
            expect(frontier.levers.find((l) => l.lever === "routing")!.monthlySavingsMicroUsd).toBe(
              0,
            );
          }
        },
      ),
      { numRuns: RUNS },
    );
  });

  it("computes committed capacity as half-up basis points of the remaining cost", () => {
    fc.assert(
      fc.property(
        arbWorkload,
        fc.integer({ min: 0, max: 100 }).map((p) => p * 100),
        (workload, bp) => {
          const result = runAudit({
            currency: "USD",
            workloads: [workload],
            assumptions: {
              routingShareBp: 0,
              committedCapacityEnabled: true,
              committedCapacityDiscountBp: bp,
              pricingAsOf: "2026-12-16",
            },
          });
          const line = result.lines[0]!;
          const committed = line.levers.find((l) => l.lever === "committed_capacity")!;
          const afterRouting = line.optimizedMonthlyMicroUsd + committed.monthlySavingsMicroUsd;
          const expected = Number(halfUp(BigInt(afterRouting) * BigInt(bp), 10_000n));
          expect(committed.monthlySavingsMicroUsd).toBe(expected);
        },
      ),
      { numRuns: RUNS },
    );
  });

  it("never lets a lever make the optimised cost exceed the previous step", () => {
    fc.assert(
      fc.property(
        fc.constantFrom(...modelIds),
        fc.integer({ min: 0, max: 10_000 }),
        fc.integer({ min: 0, max: 5_000 }),
        fc.integer({ min: 0, max: 2_000 }),
        fc.integer({ min: 0, max: 100 }).map((p) => p * 100),
        fc.integer({ min: 0, max: 100 }).map((p) => p * 100),
        (modelId, requests, inTok, outTok, prefixBp, batchBp) => {
          const model = getModelPricing(modelId)!;
          const cost = calculateLineCost({
            model,
            requestsPerMonth: requests,
            inputTokensPerRequest: inTok,
            outputTokensPerRequest: outTok,
            repeatedPrefixBp: prefixBp,
            batchableBp: batchBp,
            applyCaching: true,
            applyBatch: true,
          });
          expect(cost.afterCachingMonthlyMicroUsd).toBeLessThanOrEqual(
            cost.standardMonthlyMicroUsd,
          );
          expect(cost.afterBatchMonthlyMicroUsd).toBeLessThanOrEqual(
            cost.afterCachingMonthlyMicroUsd,
          );
          expect(cost.afterCachingMonthlyMicroUsd).toBeGreaterThanOrEqual(0);
          expect(cost.afterBatchMonthlyMicroUsd).toBeGreaterThanOrEqual(0);
        },
      ),
      { numRuns: 100 },
    );
  });
});
