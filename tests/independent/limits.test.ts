import { describe, expect, it } from "vitest";

import { runAudit } from "@/lib/audit-engine";
import type { WorkloadInput } from "@/lib/audit-engine/types";
import { parseAuditInput, VALIDATION_LIMITS } from "@/lib/validation/workload";

function base(overrides: Partial<WorkloadInput> = {}): WorkloadInput {
  return {
    id: "w",
    provider: "openai",
    modelId: "gpt-6.3-astra",
    requestsPerMonth: 1_000,
    avgInputTokens: 100,
    avgOutputTokens: 50,
    taskType: "chat",
    qualityRequirement: "cheapest_that_works",
    repeatedPrefixBp: 0,
    batchableBp: 0,
    ...overrides,
  };
}

describe("numeric safety limits", () => {
  it("rejects a workload line whose monthly token volume could overflow safe integer math", () => {
    // 1,000,000,000 requests × 2,000,000 input tokens = 2e15 tokens/month. Even at
    // $8/M that is $16M/month per line and $192M/year — far beyond JavaScript's exact
    // integer range once aggregated. The API must reject it with a clear message.
    const parsed = parseAuditInput({
      currency: "USD",
      workloads: [base({ requestsPerMonth: 1_000_000_000, avgInputTokens: 2_000_000 })],
    });
    expect(parsed.ok).toBe(false);
    if (!parsed.ok) {
      expect(parsed.errors.some((e) => /token volume|billion tokens/i.test(e.message))).toBe(true);
    }
  });

  it("accepts a line exactly at the supported token-volume limit", () => {
    const parsed = parseAuditInput({
      currency: "USD",
      workloads: [
        base({ requestsPerMonth: 1_000_000, avgInputTokens: 500_000, avgOutputTokens: 0 }),
      ],
    });
    expect(parsed.ok).toBe(true);
    expect(VALIDATION_LIMITS.maxMonthlyTokensPerLine).toBe(500_000_000_000);
  });

  it("engine refuses oversized workloads defensively with an issue instead of producing imprecise numbers", () => {
    const result = runAudit({
      currency: "USD",
      workloads: [base({ requestsPerMonth: 1_000_000_000, avgInputTokens: 2_000_000 })],
    });
    expect(result.lines).toHaveLength(0);
    expect(result.issues.some((i) => i.code === "invalid_workload")).toBe(true);
    expect(result.totalCurrentMonthlyMicroUsd).toBe(0);
  });

  it("keeps every aggregate an exact safe integer at the largest accepted inputs", () => {
    const workloads: WorkloadInput[] = Array.from({ length: 20 }, (_, i) =>
      base({
        id: `max-${i}`,
        requestsPerMonth: 1_000_000_000,
        avgInputTokens: 0,
        avgOutputTokens: 500,
        qualityRequirement: "must_stay_frontier",
      }),
    );
    const result = runAudit({
      currency: "USD",
      workloads,
      assumptions: { pricingAsOf: "2026-12-16" },
    });
    expect(result.lines).toHaveLength(20);
    expect(Number.isSafeInteger(result.totalCurrentMonthlyMicroUsd)).toBe(true);
    expect(Number.isSafeInteger(result.totalOptimizedMonthlyMicroUsd)).toBe(true);
    expect(Number.isSafeInteger(result.totalMonthlySavingsMicroUsd)).toBe(true);
    expect(Number.isSafeInteger(result.annualSavingsMicroUsd)).toBe(true);
    expect(result.totalCurrentMonthlyMicroUsd).toBeGreaterThan(0);
  });
});
