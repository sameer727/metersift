import { z } from "zod";

import type { AuditInput } from "@/lib/audit-engine/types";
import { getModelPricing } from "@/lib/pricing/catalog";
import { PROVIDER_IDS, QUALITY_REQUIREMENTS, TASK_TYPES } from "@/lib/pricing/types";

export const VALIDATION_LIMITS = {
  maxWorkloads: 20,
  maxRequestsPerMonth: 1_000_000_000,
  maxTokensPerRequest: 2_000_000,
  /**
   * Requests × (input + output tokens) per line. 500 billion tokens/month is far
   * beyond any real workload and keeps every cost total (plus ×12 annualised,
   * ×20 lines) inside JavaScript's safe-integer range for exact micro-USD sums.
   */
  maxMonthlyTokensPerLine: 500_000_000_000,
  maxBp: 10_000,
} as const;

const assumptionOverridesSchema = z
  .object({
    routingShareBp: z.number().int().min(0).max(VALIDATION_LIMITS.maxBp).optional(),
    committedCapacityDiscountBp: z.number().int().min(0).max(VALIDATION_LIMITS.maxBp).optional(),
    committedCapacityEnabled: z.boolean().optional(),
    pricingAsOf: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .optional(),
    maxPricingAgeDays: z.number().int().min(1).max(3650).optional(),
  })
  .strict();

export const workloadSchema = z
  .object({
    id: z.string().trim().min(1).max(64),
    label: z.string().trim().max(120).optional(),
    provider: z.enum(PROVIDER_IDS),
    modelId: z.string().trim().min(1).max(80),
    requestsPerMonth: z.number().int().min(0).max(VALIDATION_LIMITS.maxRequestsPerMonth),
    avgInputTokens: z.number().int().min(0).max(VALIDATION_LIMITS.maxTokensPerRequest),
    avgOutputTokens: z.number().int().min(0).max(VALIDATION_LIMITS.maxTokensPerRequest),
    taskType: z.enum(TASK_TYPES),
    qualityRequirement: z.enum(QUALITY_REQUIREMENTS),
    repeatedPrefixBp: z.number().int().min(0).max(VALIDATION_LIMITS.maxBp),
    batchableBp: z.number().int().min(0).max(VALIDATION_LIMITS.maxBp),
  })
  .strict();

export const auditInputSchema = z
  .object({
    currency: z.literal("USD"),
    workloads: z.array(workloadSchema).max(VALIDATION_LIMITS.maxWorkloads),
    assumptions: assumptionOverridesSchema.optional(),
  })
  .strict()
  .superRefine((value, ctx) => {
    const seen = new Set<string>();
    value.workloads.forEach((workload, index) => {
      if (seen.has(workload.id)) {
        ctx.addIssue({
          code: "custom",
          path: ["workloads", index, "id"],
          message: `Duplicate workload id "${workload.id}".`,
        });
      }
      seen.add(workload.id);

      const monthlyTokens =
        workload.requestsPerMonth * (workload.avgInputTokens + workload.avgOutputTokens);
      if (monthlyTokens > VALIDATION_LIMITS.maxMonthlyTokensPerLine) {
        ctx.addIssue({
          code: "custom",
          path: ["workloads", index, "requestsPerMonth"],
          message: `This line implies more than ${VALIDATION_LIMITS.maxMonthlyTokensPerLine / 1e9} billion tokens per month. Check the request count and token sizes.`,
        });
      }

      const model = getModelPricing(workload.modelId);
      if (!model) {
        ctx.addIssue({
          code: "custom",
          path: ["workloads", index, "modelId"],
          message: `Unknown model id "${workload.modelId}". Pick a model from the supported pricing catalog.`,
        });
        return;
      }
      if (model.provider !== workload.provider) {
        ctx.addIssue({
          code: "custom",
          path: ["workloads", index, "provider"],
          message: `Model "${workload.modelId}" belongs to provider "${model.provider}", not "${workload.provider}".`,
        });
      }
    });
  });

export interface ValidationErrorItem {
  path: string;
  message: string;
}

export type ParseResult<T> = { ok: true; data: T } | { ok: false; errors: ValidationErrorItem[] };

export function parseAuditInput(input: unknown): ParseResult<AuditInput> {
  const result = auditInputSchema.safeParse(input);
  if (result.success) {
    return { ok: true, data: result.data as AuditInput };
  }
  return {
    ok: false,
    errors: result.error.issues.map((issue) => ({
      path: issue.path.join("."),
      message: issue.message,
    })),
  };
}
