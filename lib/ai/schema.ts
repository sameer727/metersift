import { z } from "zod";

import { PRICING_CATALOG, getModelPricing } from "@/lib/pricing/catalog";
import { PROVIDER_IDS, QUALITY_REQUIREMENTS, TASK_TYPES } from "@/lib/pricing/types";
import { EXTRACTED_FIELDS } from "./prompts";
import type { ExtractedWorkload, IntakeExtraction } from "./types";

export const MAX_EXTRACTED_WORKLOADS = 8;

const inferredFieldSchema = z.enum(EXTRACTED_FIELDS);

const extractedWorkloadSchema = z
  .object({
    label: z.string().trim().min(1).max(80).default("Workload"),
    provider: z.enum(PROVIDER_IDS),
    modelId: z.string().trim().min(1).max(80),
    requestsPerMonth: z.number().int().min(0).max(1_000_000_000),
    avgInputTokens: z.number().int().min(0).max(2_000_000),
    avgOutputTokens: z.number().int().min(0).max(2_000_000),
    taskType: z.enum(TASK_TYPES),
    qualityRequirement: z.enum(QUALITY_REQUIREMENTS),
    repeatedPrefixBp: z.number().int().min(0).max(10_000),
    batchableBp: z.number().int().min(0).max(10_000),
    inferred: z.array(inferredFieldSchema).max(20).default([]),
    inferredNotes: z.record(z.string(), z.string().max(200)).optional(),
  })
  .strict()
  .superRefine((value, ctx) => {
    const model = getModelPricing(value.modelId);
    if (!model) {
      ctx.addIssue({
        code: "custom",
        path: ["modelId"],
        message: `Model "${value.modelId}" is not in the verified pricing catalog.`,
      });
      return;
    }
    if (model.provider !== value.provider) {
      ctx.addIssue({
        code: "custom",
        path: ["provider"],
        message: `Model "${value.modelId}" belongs to ${model.provider}, not ${value.provider}.`,
      });
    }
  });

export const intakeExtractionSchema = z
  .object({
    workloads: z.array(extractedWorkloadSchema).max(MAX_EXTRACTED_WORKLOADS),
    notes: z.array(z.string().trim().max(300)).max(10).default([]),
  })
  .strict();

/**
 * JSON Schema for providers with native structured output (Google Gemini).
 * This mirrors the Zod contract above; every response is still validated with
 * `validateIntakeOutput` in code because not every JSON Schema constraint
 * (cross-field provider/model matching, numeric bounds, string trims/lengths,
 * array length limits) is sent to the model API. Google's Interactions API
 * rejected large integer bounds and nested array length limits with a
 * "constraint that has too many states for serving" 400, so only the shape,
 * required fields and enums are sent; Zod enforces the bounds after the call.
 */
export function buildIntakeResponseJsonSchema(): Record<string, unknown> {
  return {
    type: "object",
    properties: {
      workloads: {
        type: "array",
        items: {
          type: "object",
          properties: {
            label: { type: "string" },
            provider: { type: "string", enum: [...PROVIDER_IDS] },
            modelId: {
              type: "string",
              enum: PRICING_CATALOG.map((model) => model.modelId),
            },
            requestsPerMonth: { type: "integer" },
            avgInputTokens: { type: "integer" },
            avgOutputTokens: { type: "integer" },
            taskType: { type: "string", enum: [...TASK_TYPES] },
            qualityRequirement: { type: "string", enum: [...QUALITY_REQUIREMENTS] },
            repeatedPrefixBp: { type: "integer" },
            batchableBp: { type: "integer" },
            inferred: {
              type: "array",
              items: { type: "string", enum: [...EXTRACTED_FIELDS] },
            },
          },
          required: [
            "label",
            "provider",
            "modelId",
            "requestsPerMonth",
            "avgInputTokens",
            "avgOutputTokens",
            "taskType",
            "qualityRequirement",
            "repeatedPrefixBp",
            "batchableBp",
            "inferred",
          ],
          additionalProperties: false,
        },
      },
      notes: {
        type: "array",
        items: { type: "string" },
      },
    },
    required: ["workloads", "notes"],
    additionalProperties: false,
  };
}

export type ParsedExtraction = { ok: true; data: IntakeExtraction } | { ok: false; reason: string };

/** Strip optional markdown fences and parse a single JSON object. */
export function parseJsonObject(
  text: string,
): { ok: true; value: unknown } | { ok: false; reason: string } {
  const trimmed = text.trim();
  if (trimmed.length === 0) return { ok: false, reason: "Empty response from the model." };
  const fence = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fence ? fence[1]!.trim() : trimmed;
  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) {
    return { ok: false, reason: "Response did not contain a JSON object." };
  }
  try {
    return { ok: true, value: JSON.parse(candidate.slice(start, end + 1)) };
  } catch {
    return { ok: false, reason: "Response was not valid JSON." };
  }
}

/** Validate an LLM response against the intake schema and the pricing catalog. */
export function validateIntakeOutput(raw: unknown): ParsedExtraction {
  const parsed = intakeExtractionSchema.safeParse(raw);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    const path = first?.path.join(".") || "response";
    return { ok: false, reason: `${path}: ${first?.message ?? "invalid output"}` };
  }
  const data = parsed.data as IntakeExtraction;
  data.workloads.forEach((workload, index) => {
    const workloadWithId = workload as ExtractedWorkload;
    workloadWithId.id = `line-${index + 1}`;
  });
  return { ok: true, data };
}
