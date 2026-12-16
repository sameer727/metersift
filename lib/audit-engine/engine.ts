import {
  MODEL_CATALOG,
  PRICING_CATALOG_VERSION,
  PRICING_CHECKED_AT,
  getModelPricing,
} from "@/lib/pricing/catalog";
import {
  PROVIDER_IDS,
  PROVIDER_NAMES,
  QUALITY_REQUIREMENT_LABELS,
  QUALITY_REQUIREMENTS,
  QUALITY_LEVEL_RANK,
  REQUIRED_QUALITY_RANK,
  TASK_TYPES,
  TASK_TYPE_LABELS,
  type ModelCatalogEntry,
  type ProviderId,
  type QualityLevel,
} from "@/lib/pricing/types";
import { calculateLineCost } from "./cost";
import { applyBasisPoints, roundHalfUpDiv, toBigInt } from "./money";
import type {
  AuditInput,
  AuditIssue,
  AuditMessaging,
  AuditResult,
  Confidence,
  LeverKey,
  LeverSavings,
  LineResult,
  SavingsBand,
  TopAlternative,
  WorkloadInput,
} from "./types";

const MICRO_USD_PER_USD = 1_000_000;
const LOW_SAVINGS_THRESHOLD_MICRO_USD = 50 * MICRO_USD_PER_USD;
const HIGH_SAVINGS_THRESHOLD_MICRO_USD = 1_000 * MICRO_USD_PER_USD;

export const DEFAULT_ROUTING_SHARE_BP = 4_000; // 40% of requests routable to a small model
export const DEFAULT_COMMITTED_DISCOUNT_BP = 2_000; // flat 20% off, mandated by the brief
const DEFAULT_MAX_PRICING_AGE_DAYS = 30;

const LEVER_ORDER: LeverKey[] = [
  "downgrade",
  "prompt_caching",
  "batch",
  "routing",
  "committed_capacity",
];

export function classifySavingsBand(monthlySavingsMicroUsd: number): SavingsBand {
  if (monthlySavingsMicroUsd <= 0) return "none";
  if (monthlySavingsMicroUsd >= HIGH_SAVINGS_THRESHOLD_MICRO_USD) return "high";
  if (monthlySavingsMicroUsd >= LOW_SAVINGS_THRESHOLD_MICRO_USD) return "standard";
  return "low";
}

function buildMessaging(band: SavingsBand): AuditMessaging {
  switch (band) {
    case "high":
      return {
        alreadyEfficient: false,
        showMeterline: true,
        offerPriceAlerts: false,
        headline: "There is meaningful room to cut this bill. Meterline can capture more of it.",
      };
    case "standard":
      return {
        alreadyEfficient: false,
        showMeterline: false,
        offerPriceAlerts: false,
        headline: "A credible saving is available without changing what your product can do.",
      };
    case "low":
      return {
        alreadyEfficient: true,
        showMeterline: false,
        offerPriceAlerts: true,
        headline:
          "Your setup is already fairly lean — these savings are small. We will tell you if prices drop for your stack.",
      };
    case "none":
      return {
        alreadyEfficient: true,
        showMeterline: false,
        offerPriceAlerts: true,
        headline:
          "You are already on an efficient setup for this workload. We will tell you if prices drop for your stack.",
      };
  }
}

function isFiniteNonNegativeInt(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}

function validateWorkloadShape(w: WorkloadInput): string | null {
  if (typeof w !== "object" || w === null) return "Workload line is not an object.";
  if (typeof w.id !== "string" || w.id.trim().length === 0)
    return "Workload line is missing an id.";
  if (!PROVIDER_IDS.includes(w.provider)) return `Unknown provider "${String(w.provider)}".`;
  if (!TASK_TYPES.includes(w.taskType)) return `Unknown task type "${String(w.taskType)}".`;
  if (!QUALITY_REQUIREMENTS.includes(w.qualityRequirement))
    return `Unknown quality requirement "${String(w.qualityRequirement)}".`;
  if (!isFiniteNonNegativeInt(w.requestsPerMonth))
    return "Requests per month must be a non-negative integer.";
  if (!isFiniteNonNegativeInt(w.avgInputTokens))
    return "Average input tokens must be a non-negative integer.";
  if (!isFiniteNonNegativeInt(w.avgOutputTokens))
    return "Average output tokens must be a non-negative integer.";
  if (!isFiniteNonNegativeInt(w.repeatedPrefixBp) || w.repeatedPrefixBp > 10_000)
    return "Repeated-prefix share must be between 0% and 100%.";
  if (!isFiniteNonNegativeInt(w.batchableBp) || w.batchableBp > 10_000)
    return "Batchable share must be between 0% and 100%.";
  const monthlyTokens = BigInt(w.requestsPerMonth) * BigInt(w.avgInputTokens + w.avgOutputTokens);
  if (monthlyTokens > 500_000_000_000n)
    return "Workload line token volume exceeds the supported limit of 500 billion tokens per month.";
  return null;
}

function daysBetween(isoEarlier: string, isoLater: string): number {
  const a = Date.parse(`${isoEarlier}T00:00:00Z`);
  const b = Date.parse(`${isoLater}T00:00:00Z`);
  if (Number.isNaN(a) || Number.isNaN(b)) return 0;
  return Math.floor((b - a) / 86_400_000);
}

function fitsContext(
  model: ModelCatalogEntry,
  avgInputTokens: number,
  avgOutputTokens: number,
): boolean {
  if (model.contextWindowTokens === null) return true; // unknown context is not used as a filter
  // The request must fit in full: input plus the expected output share the same window.
  return model.contextWindowTokens >= avgInputTokens + avgOutputTokens;
}

function meetsRequirement(model: ModelCatalogEntry, workload: WorkloadInput): boolean {
  const requiredRank = REQUIRED_QUALITY_RANK[workload.qualityRequirement];
  const rank = QUALITY_LEVEL_RANK[model.quality[workload.taskType]];
  return (
    rank >= requiredRank && fitsContext(model, workload.avgInputTokens, workload.avgOutputTokens)
  );
}

function standardCostFor(model: ModelCatalogEntry, workload: WorkloadInput): number {
  return calculateLineCost({
    model,
    requestsPerMonth: workload.requestsPerMonth,
    inputTokensPerRequest: workload.avgInputTokens,
    outputTokensPerRequest: workload.avgOutputTokens,
    repeatedPrefixBp: workload.repeatedPrefixBp,
    batchableBp: workload.batchableBp,
    applyCaching: false,
    applyBatch: false,
  }).standardMonthlyMicroUsd;
}

function costWithLeversFor(
  model: ModelCatalogEntry,
  workload: WorkloadInput,
  requests: number,
): number {
  return calculateLineCost({
    model,
    requestsPerMonth: requests,
    inputTokensPerRequest: workload.avgInputTokens,
    outputTokensPerRequest: workload.avgOutputTokens,
    repeatedPrefixBp: workload.repeatedPrefixBp,
    batchableBp: workload.batchableBp,
    applyCaching: true,
    applyBatch: true,
  }).afterBatchMonthlyMicroUsd;
}

function describeTradeoff(
  model: ModelCatalogEntry,
  workload: WorkloadInput,
  currentProvider: ProviderId,
): string {
  const parts: string[] = [];
  const quality = model.quality[workload.taskType];
  parts.push(`${cap(quality)} quality for ${TASK_TYPE_LABELS[workload.taskType].toLowerCase()}`);
  parts.push(
    model.provider === currentProvider
      ? "same provider"
      : `switch to ${PROVIDER_NAMES[model.provider]}`,
  );
  if (model.standard.cachedInputMicroUsdPer1M === null)
    parts.push("no published prompt-cache price");
  if (model.batch === null) parts.push("no verified batch price");
  if (model.contextWindowTokens !== null) {
    parts.push(`${Math.round(model.contextWindowTokens / 1000)}K context`);
  }
  return `${parts.join("; ")}.`;
}

function cap(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function buildTopAlternatives(
  eligible: ModelCatalogEntry[],
  workload: WorkloadInput,
  currentCost: number,
): TopAlternative[] {
  return eligible.slice(0, 3).map((model) => {
    const standardMonthlyMicroUsd = standardCostFor(model, workload);
    return {
      modelId: model.modelId,
      displayName: model.displayName,
      provider: model.provider,
      providerTier: model.providerTier,
      qualityLevel: model.quality[workload.taskType],
      standardMonthlyMicroUsd,
      savingsVsCurrentMicroUsd: currentCost - standardMonthlyMicroUsd,
      eligibleForRequirement: true,
      tradeoff: describeTradeoff(model, workload, workload.provider),
      sourceUrl: model.sourceUrl,
    };
  });
}

function makeLever(
  lever: LeverKey,
  eligible: boolean,
  monthlySavingsMicroUsd: number,
  note: string,
): LeverSavings {
  return { lever, eligible, monthlySavingsMicroUsd: Math.max(0, monthlySavingsMicroUsd), note };
}

function emptyLeverTotals(): LeverSavings[] {
  return LEVER_ORDER.map((lever) => makeLever(lever, false, 0, "Not applied to any workload."));
}

interface EngineOptions {
  routingShareBp: number;
  committedCapacityDiscountBp: number;
  committedCapacityEnabled: boolean;
  pricingAsOf: string;
  maxPricingAgeDays: number;
}

function resolveOptions(input: AuditInput): EngineOptions {
  const a = input.assumptions ?? {};
  return {
    routingShareBp: clampBp(a.routingShareBp ?? DEFAULT_ROUTING_SHARE_BP),
    committedCapacityDiscountBp: clampBp(
      a.committedCapacityDiscountBp ?? DEFAULT_COMMITTED_DISCOUNT_BP,
    ),
    committedCapacityEnabled: a.committedCapacityEnabled ?? true,
    pricingAsOf: a.pricingAsOf ?? new Date().toISOString().slice(0, 10),
    maxPricingAgeDays: a.maxPricingAgeDays ?? DEFAULT_MAX_PRICING_AGE_DAYS,
  };
}

function clampBp(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(10_000, Math.max(0, Math.round(value)));
}

function buildGlobalAssumptions(options: EngineOptions): string[] {
  return [
    "All prices are USD per 1M tokens from official vendor pricing pages, verified on " +
      PRICING_CHECKED_AT +
      "; list prices exclude taxes and negotiated discounts.",
    "Levers are applied in a fixed order to the same cost baseline so nothing is double-counted: (1) right-size the model, (2) prompt caching on the chosen model, (3) batch pricing on the batchable share, (4) route a share of easy requests to a small model, (5) Meterline committed capacity at a flat 20% off the remaining list cost.",
    `Routing assumes ${(options.routingShareBp / 100).toFixed(0)}% of requests are simple enough for the cheapest capable small model; the rest stay on the chosen model. Frontier-only workloads are never routed.`,
    "Prompt caching is modelled on the repeated-prefix share of input tokens at the provider's published cache-read price, plus one cache write per month for a single request's prefix where a cache-write price is published. Providers without a published cache price get $0 caching savings.",
    "Batch pricing is only applied where the provider publishes a batch price for the model; otherwise batch savings are $0.",
    "Meterline committed capacity is modelled as a flat 20% off list price, as instructed by the brief; it is an assumption about Meterline's offer, not a quoted price.",
    "DeepSeek is priced at peak rates (off-peak is half). OpenAI is priced at Short-context Standard rates (≤272K input tokens). Google is priced at Global region Standard rates, including the December 1, 2026 Gemini 4 price change.",
    "Costs are computed in integer micro-USD (BigInt) and rounded half-up once per component to avoid floating-point drift.",
  ];
}

function aggregateLeverTotals(lines: LineResult[]): LeverSavings[] {
  const totals = emptyLeverTotals();
  for (const line of lines) {
    for (const lever of line.levers) {
      const target = totals.find((t) => t.lever === lever.lever);
      if (!target) continue;
      target.monthlySavingsMicroUsd += lever.monthlySavingsMicroUsd;
      if (lever.eligible) target.eligible = true;
    }
  }
  for (const total of totals) {
    if (total.eligible) {
      total.note =
        total.monthlySavingsMicroUsd > 0
          ? "Combined savings across all workload lines."
          : "Available for some lines, but no further saving was found.";
    }
  }
  return totals;
}

export function runAudit(input: AuditInput): AuditResult {
  const options = resolveOptions(input);
  const issues: AuditIssue[] = [];
  const lines: LineResult[] = [];

  const workloads = Array.isArray(input.workloads) ? input.workloads : [];

  for (const workload of workloads) {
    const shapeError = validateWorkloadShape(workload);
    if (shapeError) {
      issues.push({
        code: "invalid_workload",
        severity: "error",
        message: shapeError,
        workloadId: typeof workload?.id === "string" ? workload.id : undefined,
      });
      continue;
    }

    const currentModel = getModelPricing(workload.modelId);
    if (!currentModel) {
      issues.push({
        code: "unknown_model",
        severity: "warning",
        message: `No verified pricing for model "${workload.modelId}". This line was skipped instead of guessing.`,
        workloadId: workload.id,
      });
      continue;
    }
    if (currentModel.provider !== workload.provider) {
      issues.push({
        code: "invalid_workload",
        severity: "error",
        message: `Model "${workload.modelId}" belongs to ${PROVIDER_NAMES[currentModel.provider]}, not ${PROVIDER_NAMES[workload.provider]}.`,
        workloadId: workload.id,
      });
      continue;
    }

    const lineIssues: AuditIssue[] = [];
    const currentCost = standardCostFor(currentModel, workload);

    if (currentModel.availability === "deprecated") {
      lineIssues.push({
        code: "deprecated_model",
        severity: "warning",
        message: `${currentModel.displayName} has been deprecated by ${currentModel.provider}; migrate to a current model — the estimate below uses its last listed prices.`,
        workloadId: workload.id,
      });
    }

    // ---- Step 1: right-size the model (cheapest model meeting quality + context) ----
    // Deprecated models are never candidates: the vendor no longer sells them to new users.
    const eligible = MODEL_CATALOG.filter(
      (m) => m.availability !== "deprecated" && meetsRequirement(m, workload),
    ).sort((a, b) => {
      const costDiff = standardCostFor(a, workload) - standardCostFor(b, workload);
      if (costDiff !== 0) return costDiff;
      if (a.modelId === workload.modelId) return -1;
      if (b.modelId === workload.modelId) return 1;
      return a.modelId.localeCompare(b.modelId);
    });

    let recommended: ModelCatalogEntry = currentModel;
    if (eligible.length > 0) {
      const cheapest = eligible[0]!;
      const cheapestCost = standardCostFor(cheapest, workload);
      if (cheapest.modelId !== currentModel.modelId && cheapestCost < currentCost) {
        recommended = cheapest;
      }
    } else {
      lineIssues.push({
        code: "no_eligible_model",
        severity: "warning",
        message: "No model in the catalog meets this workload's quality and context requirements.",
        workloadId: workload.id,
      });
    }

    // ---- Steps 2 & 3: caching and batch on the chosen model ----
    const fullCost = calculateLineCost({
      model: recommended,
      requestsPerMonth: workload.requestsPerMonth,
      inputTokensPerRequest: workload.avgInputTokens,
      outputTokensPerRequest: workload.avgOutputTokens,
      repeatedPrefixBp: workload.repeatedPrefixBp,
      batchableBp: workload.batchableBp,
      applyCaching: true,
      applyBatch: true,
    });

    // Chain every lever from the previous step so the reported levers always sum
    // to total savings exactly (no double counting, no negative step savings).
    const downgradeSavings = Math.max(0, currentCost - fullCost.standardMonthlyMicroUsd);
    const afterDowngrade = currentCost - downgradeSavings;
    const cachingSavings = Math.max(0, afterDowngrade - fullCost.afterCachingMonthlyMicroUsd);
    const afterCaching = afterDowngrade - cachingSavings;
    const batchSavings = Math.max(0, afterCaching - fullCost.afterBatchMonthlyMicroUsd);
    const afterBatchCost = afterCaching - batchSavings;

    // ---- Step 4: routing a share of easy requests to the cheapest capable small model ----
    let routerModel: ModelCatalogEntry | null = null;
    let afterRouting = afterBatchCost;
    let routingEligible = false;
    let routingNote =
      "Frontier-only workloads are never routed to a small model, so routing is not applied.";

    if (workload.qualityRequirement === "must_stay_frontier") {
      routingEligible = false;
    } else if (options.routingShareBp <= 0) {
      routingNote = "Routing is disabled in this scenario.";
    } else if (workload.requestsPerMonth <= 0) {
      routingNote = "No requests to route.";
    } else {
      const routerCandidates = MODEL_CATALOG.filter(
        (m) =>
          m.providerTier === "small" &&
          m.modelId !== recommended.modelId &&
          QUALITY_LEVEL_RANK[m.quality[workload.taskType]] >= 1 &&
          fitsContext(m, workload.avgInputTokens, workload.avgOutputTokens),
      ).sort((a, b) => {
        const costDiff =
          costWithLeversFor(a, workload, workload.requestsPerMonth) -
          costWithLeversFor(b, workload, workload.requestsPerMonth);
        if (costDiff !== 0) return costDiff;
        return a.modelId.localeCompare(b.modelId);
      });
      routerModel = routerCandidates[0] ?? null;
      if (!routerModel) {
        routingNote =
          "No cheaper small model meets the capability bar for this task, so routing is not applied.";
      } else {
        const routedRequests = Math.floor(
          (workload.requestsPerMonth * options.routingShareBp) / 10_000,
        );
        const unroutedRequests = workload.requestsPerMonth - routedRequests;
        if (routedRequests <= 0) {
          routingNote = "Routed share rounds to zero requests, so routing is not applied.";
        } else {
          const unroutedSlice = calculateLineCost({
            model: recommended,
            requestsPerMonth: unroutedRequests,
            inputTokensPerRequest: workload.avgInputTokens,
            outputTokensPerRequest: workload.avgOutputTokens,
            repeatedPrefixBp: workload.repeatedPrefixBp,
            batchableBp: workload.batchableBp,
            applyCaching: true,
            applyBatch: true,
            includeCacheWrite: true,
          });
          const routedSlice = calculateLineCost({
            model: routerModel,
            requestsPerMonth: routedRequests,
            inputTokensPerRequest: workload.avgInputTokens,
            outputTokensPerRequest: workload.avgOutputTokens,
            repeatedPrefixBp: workload.repeatedPrefixBp,
            batchableBp: workload.batchableBp,
            applyCaching: true,
            applyBatch: true,
            includeCacheWrite: true,
          });
          const combined =
            unroutedSlice.afterBatchMonthlyMicroUsd + routedSlice.afterBatchMonthlyMicroUsd;
          if (combined < afterBatchCost) {
            afterRouting = combined;
            routingEligible = true;
            routingNote = `${(options.routingShareBp / 100).toFixed(0)}% of requests (${routedRequests.toLocaleString("en-US")}/month) moved to ${routerModel.displayName}; the rest stayed on ${recommended.displayName}.`;
          } else {
            routingNote = "Routing did not reduce cost for this workload, so it is not applied.";
          }
        }
      }
    }

    const routingSavings = routingEligible ? afterBatchCost - afterRouting : 0;
    if (!routingEligible) {
      afterRouting = afterBatchCost;
      routerModel = null;
    }

    // ---- Step 5: Meterline committed capacity, flat 20% off what is left ----
    const committedSavings = options.committedCapacityEnabled
      ? Number(
          applyBasisPoints(toBigInt(afterRouting), toBigInt(options.committedCapacityDiscountBp)),
        )
      : 0;
    const optimizedCost = afterRouting - committedSavings;

    const levers: LeverSavings[] = [
      makeLever(
        "downgrade",
        recommended.modelId !== currentModel.modelId,
        downgradeSavings,
        recommended.modelId === currentModel.modelId
          ? eligible.length > 0
            ? "The current model is already the cheapest option that meets the quality requirement."
            : "No qualifying model is cheaper than the current one, so no switch is recommended."
          : `Move from ${currentModel.displayName} to ${recommended.displayName}, the cheapest model that meets the ${QUALITY_REQUIREMENT_LABELS[workload.qualityRequirement].toLowerCase()} bar for ${TASK_TYPE_LABELS[workload.taskType].toLowerCase()}.`,
      ),
      makeLever("prompt_caching", fullCost.cachingApplied, cachingSavings, fullCost.cachingNote),
      makeLever("batch", fullCost.batchApplied, batchSavings, fullCost.batchNote),
      makeLever("routing", routingEligible, routingSavings, routingNote),
      makeLever(
        "committed_capacity",
        options.committedCapacityEnabled && afterRouting > 0,
        committedSavings,
        options.committedCapacityEnabled
          ? `Assumes Meterline committed capacity gives a flat ${(options.committedCapacityDiscountBp / 100).toFixed(0)}% off the remaining list cost; applied last.`
          : "Committed-capacity discount disabled in this scenario.",
      ),
    ];

    const savings = currentCost - optimizedCost;
    const savingsBp =
      currentCost > 0
        ? Number(roundHalfUpDiv(toBigInt(savings) * 10_000n, toBigInt(currentCost)))
        : 0;

    // ---- Pricing freshness and confidence ----
    const usedModels = [currentModel, recommended, ...(routerModel ? [routerModel] : [])];
    const staleModels = usedModels.filter(
      (m) => daysBetween(m.checkedAt, options.pricingAsOf) > options.maxPricingAgeDays,
    );
    if (staleModels.length > 0) {
      lineIssues.push({
        code: "stale_pricing",
        severity: "warning",
        message: `Pricing for ${[...new Set(staleModels.map((m) => m.modelId))].join(", ")} was last verified ${PRICING_CHECKED_AT}, more than ${options.maxPricingAgeDays} days before ${options.pricingAsOf}. Re-check vendor pages before acting.`,
        workloadId: workload.id,
      });
    }

    let confidence: Confidence = "high";
    if (staleModels.length > 0) confidence = "low";
    else if (recommended.provider !== workload.provider)
      confidence = "medium"; // switching vendors is an operational change (new API, tooling, latency profile)
    else if (recommended.contextWindowTokens === null) confidence = "medium";

    const sourceUrls = [...new Set(usedModels.map((m) => m.sourceUrl))];
    const assumptions = [
      `Current workload: ${workload.requestsPerMonth.toLocaleString("en-US")} requests/month × ${workload.avgInputTokens.toLocaleString("en-US")} input + ${workload.avgOutputTokens.toLocaleString("en-US")} output tokens.`,
      ...(recommended.conditions.length > 0 ? [recommended.conditions[0]!] : []),
    ];

    lines.push({
      workload,
      currentModel,
      recommendedModelId: recommended.modelId,
      recommendedModel: recommended,
      routerModelId: routerModel?.modelId ?? null,
      currentMonthlyMicroUsd: currentCost,
      afterDowngradeMonthlyMicroUsd: afterDowngrade,
      optimizedMonthlyMicroUsd: optimizedCost,
      monthlySavingsMicroUsd: savings,
      savingsBp,
      levers,
      topAlternatives: buildTopAlternatives(eligible, workload, currentCost),
      assumptions,
      confidence,
      sourceUrls,
      issues: lineIssues,
    });
    issues.push(...lineIssues);
  }

  const totalCurrent = lines.reduce((sum, l) => sum + l.currentMonthlyMicroUsd, 0);
  const totalOptimized = lines.reduce((sum, l) => sum + l.optimizedMonthlyMicroUsd, 0);
  const totalSavings = totalCurrent - totalOptimized;
  const savingsBp =
    totalCurrent > 0
      ? Number(roundHalfUpDiv(toBigInt(totalSavings) * 10_000n, toBigInt(totalCurrent)))
      : 0;

  const band = classifySavingsBand(totalSavings);

  return {
    currency: "USD",
    pricingVersion: PRICING_CATALOG_VERSION,
    pricingCheckedAt: PRICING_CHECKED_AT,
    pricingAsOf: options.pricingAsOf,
    totalCurrentMonthlyMicroUsd: totalCurrent,
    totalOptimizedMonthlyMicroUsd: totalOptimized,
    totalMonthlySavingsMicroUsd: totalSavings,
    annualSavingsMicroUsd: totalSavings * 12,
    savingsBp,
    savingsBand: band,
    lines,
    leverTotals: aggregateLeverTotals(lines),
    issues,
    assumptions: buildGlobalAssumptions(options),
    messaging: buildMessaging(band),
  };
}

/** Exposed for the UI and tests: quality level of a model for a task type. */
export function qualityLevelFor(
  modelId: string,
  taskType: WorkloadInput["taskType"],
): QualityLevel | null {
  const model = getModelPricing(modelId);
  return model ? model.quality[taskType] : null;
}

/** Re-exported so callers can display the catalog version without a second import. */
export { PRICING_CATALOG_VERSION, PRICING_CHECKED_AT };
