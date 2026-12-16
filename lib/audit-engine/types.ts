import type {
  ModelPricing,
  ProviderId,
  QualityLevel,
  QualityRequirement,
  TaskType,
} from "@/lib/pricing/types";

/** Basis points: 1 = 0.01%. 10_000 = 100%. Keeps percentage math in integers. */
export type BasisPoints = number;

export interface WorkloadInput {
  id: string;
  label?: string;
  provider: ProviderId;
  modelId: string;
  requestsPerMonth: number;
  avgInputTokens: number;
  avgOutputTokens: number;
  taskType: TaskType;
  qualityRequirement: QualityRequirement;
  /** Share of input tokens that are a repeated prefix (cacheable), in basis points (0–10,000). */
  repeatedPrefixBp: BasisPoints;
  /** Share of requests that can wait up to 24h (batchable), in basis points (0–10,000). */
  batchableBp: BasisPoints;
}

export interface AssumptionOverrides {
  /** Share of requests that can be routed to a small model (default 4,000 bp = 40%). */
  routingShareBp?: BasisPoints;
  /** Flat Meterline committed-capacity discount applied last (default 2,000 bp = 20%). */
  committedCapacityDiscountBp?: BasisPoints;
  /** Whether the committed-capacity lever is included (default true). */
  committedCapacityEnabled?: boolean;
  /** ISO date used to judge pricing freshness. Defaults to today (UTC). */
  pricingAsOf?: string;
  /** Prices older than this many days are flagged stale. Default 30. */
  maxPricingAgeDays?: number;
}

export interface AuditInput {
  currency: "USD";
  workloads: WorkloadInput[];
  assumptions?: AssumptionOverrides;
}

export type LeverKey = "downgrade" | "prompt_caching" | "batch" | "routing" | "committed_capacity";

export interface LeverSavings {
  lever: LeverKey;
  eligible: boolean;
  monthlySavingsMicroUsd: number;
  note: string;
}

export interface TopAlternative {
  modelId: string;
  displayName: string;
  provider: ProviderId;
  providerTier: string;
  qualityLevel: QualityLevel;
  standardMonthlyMicroUsd: number;
  savingsVsCurrentMicroUsd: number;
  eligibleForRequirement: boolean;
  tradeoff: string;
  sourceUrl: string;
}

export type Confidence = "high" | "medium" | "low";

export interface LineResult {
  workload: WorkloadInput;
  currentModel: ModelPricing;
  recommendedModelId: string | null;
  recommendedModel: ModelPricing | null;
  routerModelId: string | null;
  currentMonthlyMicroUsd: number;
  afterDowngradeMonthlyMicroUsd: number;
  optimizedMonthlyMicroUsd: number;
  monthlySavingsMicroUsd: number;
  /** Monthly savings ÷ current monthly cost, in basis points (0 when cost is 0). */
  savingsBp: BasisPoints;
  levers: LeverSavings[];
  topAlternatives: TopAlternative[];
  assumptions: string[];
  confidence: Confidence;
  sourceUrls: string[];
  issues: AuditIssue[];
}

export type IssueCode =
  "unknown_model" | "invalid_workload" | "stale_pricing" | "no_eligible_model" | "deprecated_model";

export interface AuditIssue {
  code: IssueCode;
  severity: "info" | "warning" | "error";
  message: string;
  workloadId?: string;
}

export type SavingsBand = "none" | "low" | "standard" | "high";

export interface AuditMessaging {
  alreadyEfficient: boolean;
  showMeterline: boolean;
  offerPriceAlerts: boolean;
  headline: string;
}

export interface AuditResult {
  currency: "USD";
  pricingVersion: string;
  pricingCheckedAt: string;
  pricingAsOf: string;
  totalCurrentMonthlyMicroUsd: number;
  totalOptimizedMonthlyMicroUsd: number;
  totalMonthlySavingsMicroUsd: number;
  annualSavingsMicroUsd: number;
  savingsBp: BasisPoints;
  savingsBand: SavingsBand;
  lines: LineResult[];
  leverTotals: LeverSavings[];
  issues: AuditIssue[];
  assumptions: string[];
  messaging: AuditMessaging;
}
