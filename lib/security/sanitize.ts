import { savingsPercentValue } from "@/lib/format/percent";
import type { AuditResult } from "@/lib/audit-engine/types";
import { microUsdToCents } from "@/lib/audit-engine/money";
import type { SanitizedLine, SanitizedPublicReport } from "@/lib/database/types";

function dollars(microUsd: number): number {
  return microUsdToCents(microUsd) / 100;
}

/**
 * Builds the ONLY object shape that is ever exposed publicly.
 * It is an explicit allowlist: user labels, emails, company names, roles,
 * internal ids, access tokens and raw snapshots are never copied in, so they
 * cannot leak into a public report even if they exist in the private audit.
 */
export function sanitizeAuditForPublic(
  result: AuditResult,
  createdAt: string,
): SanitizedPublicReport {
  const lines: SanitizedLine[] = result.lines.map((line, index) => {
    const current = line.currentMonthlyMicroUsd;
    const recommended = line.recommendedModel;
    return {
      label: `Workload ${index + 1}`,
      taskType: line.workload.taskType,
      requestsPerMonth: line.workload.requestsPerMonth,
      avgInputTokens: line.workload.avgInputTokens,
      avgOutputTokens: line.workload.avgOutputTokens,
      currentModel: {
        modelId: line.currentModel.modelId,
        displayName: line.currentModel.displayName,
        provider: line.currentModel.provider,
      },
      recommendedModel: recommended
        ? {
            modelId: recommended.modelId,
            displayName: recommended.displayName,
            provider: recommended.provider,
          }
        : null,
      currentMonthlyUsd: dollars(current),
      optimizedMonthlyUsd: dollars(line.optimizedMonthlyMicroUsd),
      monthlySavingsUsd: dollars(line.monthlySavingsMicroUsd),
      savingPercent:
        savingsPercentValue(line.monthlySavingsMicroUsd, line.currentMonthlyMicroUsd) ?? 0,
      confidence: line.confidence,
      levers: line.levers.map((lever) => ({
        lever: lever.lever,
        monthlySavingsUsd: dollars(lever.monthlySavingsMicroUsd),
        eligible: lever.eligible,
      })),
      topAlternatives: line.topAlternatives.slice(0, 3).map((alt) => ({
        displayName: alt.displayName,
        provider: alt.provider,
        qualityLevel: alt.qualityLevel,
        standardMonthlyUsd: dollars(alt.standardMonthlyMicroUsd),
      })),
    };
  });

  const confidences = result.lines.map((l) => l.confidence);
  const overallConfidence: SanitizedPublicReport["overallConfidence"] = confidences.includes("low")
    ? "low"
    : confidences.includes("medium")
      ? "medium"
      : "high";

  const toolCount = new Set(result.lines.map((l) => l.currentModel.provider)).size;

  return {
    schemaVersion: 1,
    createdAt,
    currency: "USD",
    pricingVersion: result.pricingVersion,
    pricingCheckedAt: result.pricingCheckedAt,
    totals: {
      currentMonthlyUsd: dollars(result.totalCurrentMonthlyMicroUsd),
      optimizedMonthlyUsd: dollars(result.totalOptimizedMonthlyMicroUsd),
      monthlySavingsUsd: dollars(result.totalMonthlySavingsMicroUsd),
      annualSavingsUsd: dollars(result.annualSavingsMicroUsd),
      savingsPercent:
        savingsPercentValue(
          result.totalMonthlySavingsMicroUsd,
          result.totalCurrentMonthlyMicroUsd,
        ) ?? 0,
    },
    savingsBand: result.savingsBand,
    headline: result.messaging.headline,
    leverTotals: result.leverTotals.map((lever) => ({
      lever: lever.lever,
      monthlySavingsUsd: dollars(lever.monthlySavingsMicroUsd),
    })),
    lines,
    assumptions: result.assumptions,
    overallConfidence,
    toolCount,
  };
}

const FORBIDDEN_PROPERTY_KEY =
  /(email|mail|name|company|org|token|key|secret|password|auth|ip|url|phone|address)/i;

/**
 * Analytics properties must be anonymous. Only short scalar values with
 * allowlisted-safe keys survive; anything resembling PII or credentials is dropped.
 */
export function sanitizeEventProperties(input: unknown): Record<string, string | number | boolean> {
  if (typeof input !== "object" || input === null || Array.isArray(input)) return {};
  const output: Record<string, string | number | boolean> = {};
  let count = 0;
  for (const [key, value] of Object.entries(input as Record<string, unknown>)) {
    if (count >= 12) break;
    if (!/^[a-zA-Z][a-zA-Z0-9_]{0,39}$/.test(key)) continue;
    if (FORBIDDEN_PROPERTY_KEY.test(key)) continue;
    if (typeof value === "string") {
      output[key] = value.slice(0, 120);
      count += 1;
    } else if (typeof value === "number" && Number.isFinite(value)) {
      output[key] = value;
      count += 1;
    } else if (typeof value === "boolean") {
      output[key] = value;
      count += 1;
    }
  }
  return output;
}
