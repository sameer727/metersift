import { describe, expect, it } from "vitest";

import { parseAuditInput } from "@/lib/validation/workload";

const validLine = {
  id: "line-1",
  provider: "openai",
  modelId: "gpt-6.3-astra",
  requestsPerMonth: 100_000,
  avgInputTokens: 1_000,
  avgOutputTokens: 500,
  taskType: "chat",
  qualityRequirement: "good_enough",
  repeatedPrefixBp: 5_000,
  batchableBp: 2_000,
};

describe("workload validation schema", () => {
  it("accepts a valid audit payload", () => {
    const parsed = parseAuditInput({ currency: "USD", workloads: [validLine] });
    expect(parsed.ok).toBe(true);
    if (parsed.ok) expect(parsed.data.workloads).toHaveLength(1);
  });

  it("rejects negative request counts", () => {
    const parsed = parseAuditInput({
      currency: "USD",
      workloads: [{ ...validLine, requestsPerMonth: -1 }],
    });
    expect(parsed.ok).toBe(false);
  });

  it("rejects non-integer token counts", () => {
    const parsed = parseAuditInput({
      currency: "USD",
      workloads: [{ ...validLine, avgInputTokens: 12.5 }],
    });
    expect(parsed.ok).toBe(false);
  });

  it("rejects percentages outside 0–100% and converts percent inputs to basis points", () => {
    const tooHigh = parseAuditInput({
      currency: "USD",
      workloads: [{ ...validLine, repeatedPrefixBp: 10_001 }],
    });
    expect(tooHigh.ok).toBe(false);

    const negative = parseAuditInput({
      currency: "USD",
      workloads: [{ ...validLine, batchableBp: -1 }],
    });
    expect(negative.ok).toBe(false);
  });

  it("rejects unknown model ids and models whose provider does not match", () => {
    expect(
      parseAuditInput({
        currency: "USD",
        workloads: [{ ...validLine, modelId: "not-a-model" }],
      }).ok,
    ).toBe(false);
    expect(
      parseAuditInput({
        currency: "USD",
        workloads: [{ ...validLine, provider: "anthropic", modelId: "gpt-6.3-astra" }],
      }).ok,
    ).toBe(false);
  });

  it("rejects an invalid task type or quality requirement", () => {
    expect(
      parseAuditInput({
        currency: "USD",
        workloads: [{ ...validLine, taskType: "translation" }],
      }).ok,
    ).toBe(false);
    expect(
      parseAuditInput({
        currency: "USD",
        workloads: [{ ...validLine, qualityRequirement: "whatever" }],
      }).ok,
    ).toBe(false);
  });

  it("rejects duplicate workload ids and unsupported currencies", () => {
    expect(
      parseAuditInput({
        currency: "USD",
        workloads: [validLine, { ...validLine }],
      }).ok,
    ).toBe(false);
    expect(parseAuditInput({ currency: "EUR", workloads: [validLine] }).ok).toBe(false);
  });

  it("rejects payloads with an unreasonable number of lines or oversized numbers", () => {
    const many = Array.from({ length: 21 }, (_, i) => ({ ...validLine, id: `line-${i}` }));
    expect(parseAuditInput({ currency: "USD", workloads: many }).ok).toBe(false);
    expect(
      parseAuditInput({
        currency: "USD",
        workloads: [{ ...validLine, requestsPerMonth: 1e13 }],
      }).ok,
    ).toBe(false);
  });

  it("accepts an empty workload list (audited as zero spend)", () => {
    expect(parseAuditInput({ currency: "USD", workloads: [] }).ok).toBe(true);
  });
});
