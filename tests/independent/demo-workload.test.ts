import { describe, expect, it } from "vitest";

import { runAudit } from "@/lib/audit-engine";
import { formatUsdFromMicroUsd } from "@/lib/audit-engine/money";
import type { AuditInput } from "@/lib/audit-engine/types";

/**
 * The narrated demo (`docs/demo/metersift-demo-narrated.mp4`) walks through one
 * workload and then shows its public report. The numbers on screen are part of
 * the submission, so they are pinned here: if the engine or the catalog ever
 * moves them, this test fails instead of the video silently lying.
 *
 * The workload is the one typed into the live intake in the recording
 * (`scripts/demo/record-demo.mjs`, kept in step with the video):
 *   a support chatbot on gpt-6.3-astra, 500,000 requests/month,
 *   2,000 input / 500 output tokens, 10% repeated prefix, 30% batchable,
 *   "classification quality is fine, cheapest that works".
 */
export const DEMO_WORKLOAD: AuditInput = {
  currency: "USD",
  workloads: [
    {
      id: "wl-demo-1",
      label: "Chat assistant",
      provider: "openai",
      modelId: "gpt-6.3-astra",
      requestsPerMonth: 500_000,
      avgInputTokens: 2_000,
      avgOutputTokens: 500,
      taskType: "classification_extraction",
      qualityRequirement: "cheapest_that_works",
      repeatedPrefixBp: 1_000,
      batchableBp: 3_000,
    },
  ],
};

describe("demo workload (pinned to the narrated video)", () => {
  const audit = runAudit(DEMO_WORKLOAD);

  it("baseline is list price for 1.0B input + 250M output tokens", () => {
    // 500,000 × 2,000 = 1,000,000,000 input tokens  @ $8.00 / 1M = $8,000
    // 500,000 ×   500 =   250,000,000 output tokens @ $40.00 / 1M = $10,000
    expect(audit.totalCurrentMonthlyMicroUsd).toBe(18_000 * 1_000_000);
  });

  it("produces the headline figures spoken and shown in the video", () => {
    expect(formatUsdFromMicroUsd(audit.totalCurrentMonthlyMicroUsd)).toBe("$18,000.00");
    expect(formatUsdFromMicroUsd(audit.totalOptimizedMonthlyMicroUsd)).toBe("$85.00");
    expect(formatUsdFromMicroUsd(audit.totalMonthlySavingsMicroUsd)).toBe("$17,915.00");
    expect(formatUsdFromMicroUsd(audit.annualSavingsMicroUsd)).toBe("$214,980.00");
  });

  it("downgrades to the cheapest model that clears the quality bar", () => {
    const line = audit.lines[0]!;
    expect(line.recommendedModelId).toBe("ministral-3-3b");
    expect(line.issues.filter((i) => i.severity === "error")).toHaveLength(0);
  });

  it("splits the saving across the levers exactly once (no double counting)", () => {
    const usd = Object.fromEntries(
      audit.leverTotals.map((l) => [l.lever, formatUsdFromMicroUsd(l.monthlySavingsMicroUsd)]),
    );
    expect(usd).toEqual({
      // ministral-3-3b has no cached-input price and no eligible router, so
      // caching and routing are correctly unclaimed rather than guessed.
      downgrade: "$17,875.00",
      prompt_caching: "$0.00",
      batch: "$18.75",
      routing: "$0.00",
      committed_capacity: "$21.25",
    });
    const leverSum = audit.leverTotals.reduce((s, l) => s + l.monthlySavingsMicroUsd, 0);
    expect(leverSum).toBe(audit.totalMonthlySavingsMicroUsd);
    expect(audit.totalCurrentMonthlyMicroUsd - audit.totalOptimizedMonthlyMicroUsd).toBe(
      audit.totalMonthlySavingsMicroUsd,
    );
  });
});
