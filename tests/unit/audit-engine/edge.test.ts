import { describe, expect, it } from "vitest";

import { runAudit } from "@/lib/audit-engine";
import { NO_EXTRA_LEVERS, workload } from "./helpers";

const USD = 1_000_000;

describe("cost engine — edge cases and provenance", () => {
  it("records an issue and skips an unknown model instead of crashing", () => {
    const result = runAudit({
      currency: "USD",
      workloads: [
        workload({ id: "known", qualityRequirement: "good_enough" }),
        workload({ id: "mystery", modelId: "gpt-9-imaginary", provider: "openai" }),
      ],
      assumptions: NO_EXTRA_LEVERS,
    });
    expect(result.lines).toHaveLength(1);
    expect(result.lines[0]?.workload.id).toBe("known");
    expect(result.issues.some((i) => i.code === "unknown_model")).toBe(true);
    expect(result.totalCurrentMonthlyMicroUsd).toBe(2_800 * USD);
  });

  it("flags stale pricing and lowers confidence when prices are older than the freshness window", () => {
    const fresh = runAudit({
      currency: "USD",
      workloads: [
        workload({
          id: "fresh",
          provider: "mistral",
          modelId: "mistral-large-4",
          qualityRequirement: "must_stay_frontier",
        }),
      ],
      assumptions: { ...NO_EXTRA_LEVERS, pricingAsOf: "2026-12-16" },
    });
    const stale = runAudit({
      currency: "USD",
      workloads: [workload({ id: "stale", qualityRequirement: "good_enough" })],
      assumptions: { ...NO_EXTRA_LEVERS, pricingAsOf: "2027-04-01" },
    });
    expect(fresh.issues.some((i) => i.code === "stale_pricing")).toBe(false);
    expect(stale.issues.some((i) => i.code === "stale_pricing")).toBe(true);
    expect(fresh.lines[0]?.confidence).toBe("high");
    expect(stale.lines[0]?.confidence).toBe("low");
  });

  it("lowers confidence when the recommendation switches provider, an operational change", () => {
    const result = runAudit({
      currency: "USD",
      workloads: [workload({ id: "switch", qualityRequirement: "good_enough" })],
      assumptions: NO_EXTRA_LEVERS,
    });
    expect(result.lines[0]?.recommendedModelId).toBe("mistral-small-4");
    expect(result.lines[0]?.currentModel.provider).toBe("openai");
    expect(result.lines[0]?.recommendedModel?.provider).toBe("mistral");
    expect(result.lines[0]?.confidence).toBe("medium");
  });

  it("keeps high confidence when the current model is already the cheapest qualifying choice", () => {
    const result = runAudit({
      currency: "USD",
      workloads: [
        workload({
          id: "stay",
          provider: "mistral",
          modelId: "mistral-large-4",
          qualityRequirement: "must_stay_frontier",
        }),
      ],
      assumptions: NO_EXTRA_LEVERS,
    });
    expect(result.lines[0]?.recommendedModelId).toBe("mistral-large-4");
    expect(result.lines[0]?.confidence).toBe("high");
  });

  it("handles invalid numeric input defensively without producing NaN", () => {
    const result = runAudit({
      currency: "USD",
      workloads: [
        workload({
          id: "bad",
          requestsPerMonth: -5,
          avgInputTokens: Number.NaN,
          repeatedPrefixBp: 20_000,
        }),
      ],
      assumptions: NO_EXTRA_LEVERS,
    });
    expect(result.issues.some((i) => i.code === "invalid_workload")).toBe(true);
    expect(result.lines).toHaveLength(0);
    expect(Number.isFinite(result.totalCurrentMonthlyMicroUsd)).toBe(true);
    expect(result.totalCurrentMonthlyMicroUsd).toBe(0);
  });

  it("labels the Meterline committed-capacity assumption clearly", () => {
    const result = runAudit({
      currency: "USD",
      workloads: [workload({ id: "committed", qualityRequirement: "good_enough" })],
      assumptions: { committedCapacityEnabled: true, routingShareBp: 0 },
    });
    const committed = result.lines[0]!.levers.find((l) => l.lever === "committed_capacity")!;
    expect(committed.note.toLowerCase()).toContain("20%");
    expect(committed.note.toLowerCase()).toContain("assum");
    expect(result.assumptions.some((a) => a.includes("20%"))).toBe(true);
  });

  it("marks DeepSeek peak-rate pricing as a condition and includes source URLs per model", () => {
    const result = runAudit({
      currency: "USD",
      workloads: [
        workload({
          id: "ds",
          provider: "deepseek",
          modelId: "deepseek-v4-pro",
          qualityRequirement: "must_stay_frontier",
        }),
      ],
      assumptions: NO_EXTRA_LEVERS,
    });
    const line = result.lines[0]!;
    expect(line.currentModel.conditions.join(" ").toLowerCase()).toContain("peak");
    expect(line.currentModel.sourceUrl).toMatch(/^https:\/\//);
    expect(line.currentModel.checkedAt).toBe("2026-12-16");
  });

  it("reports zero savings honestly for a workload with no eligible improvement", () => {
    const result = runAudit({
      currency: "USD",
      workloads: [
        workload({
          id: "already-efficient",
          provider: "mistral",
          modelId: "ministral-3-3b",
          taskType: "classification_extraction",
          qualityRequirement: "cheapest_that_works",
          repeatedPrefixBp: 0,
          batchableBp: 0,
        }),
      ],
      assumptions: NO_EXTRA_LEVERS,
    });
    expect(result.totalMonthlySavingsMicroUsd).toBe(0);
    expect(result.lines[0]?.recommendedModelId).toBe("ministral-3-3b");
    expect(result.savingsBand).toBe("none");
    expect(result.messaging.alreadyEfficient).toBe(true);
  });

  it("includes the pricing catalog version and checked date on every result", () => {
    const result = runAudit({ currency: "USD", workloads: [workload()] });
    expect(result.pricingVersion).toMatch(/^\d{4}\.\d{2}\.\d{2}/);
    expect(result.pricingCheckedAt).toBe("2026-12-16");
  });
});
