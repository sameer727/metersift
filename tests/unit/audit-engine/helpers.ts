import type { AssumptionOverrides, WorkloadInput } from "@/lib/audit-engine/types";

/** Disables optional levers so a test can isolate one lever at a time. */
export const NO_EXTRA_LEVERS: AssumptionOverrides = {
  committedCapacityEnabled: false,
  routingShareBp: 0,
};

export function workload(overrides: Partial<WorkloadInput> = {}): WorkloadInput {
  return {
    id: "w1",
    provider: "openai",
    modelId: "gpt-6.3-astra",
    requestsPerMonth: 100_000,
    avgInputTokens: 1_000,
    avgOutputTokens: 500,
    taskType: "chat",
    qualityRequirement: "good_enough",
    repeatedPrefixBp: 0,
    batchableBp: 0,
    ...overrides,
  };
}
