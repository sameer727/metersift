import type { AuditInput, AuditResult, LeverKey, SavingsBand } from "@/lib/audit-engine/types";
import type { ProviderId, TaskType } from "@/lib/pricing/types";
import type { BudgetStore } from "@/lib/security/budget";

export interface StoredAudit {
  /** Internal identifier. Never returned to clients. */
  id: string;
  /** SHA-256 hash of the capability access id given to the client. */
  accessIdHash: string;
  createdAt: string;
  currency: "USD";
  teamSize: number | null;
  primaryUseCase: string | null;
  inputSnapshot: AuditInput;
  resultSnapshot: AuditResult;
  pricingVersion: string;
  expiresAt: string;
}

export interface SanitizedLine {
  label: string;
  taskType: TaskType;
  requestsPerMonth: number;
  avgInputTokens: number;
  avgOutputTokens: number;
  currentModel: { modelId: string; displayName: string; provider: ProviderId };
  recommendedModel: { modelId: string; displayName: string; provider: ProviderId } | null;
  currentMonthlyUsd: number;
  optimizedMonthlyUsd: number;
  monthlySavingsUsd: number;
  savingPercent: number;
  confidence: string;
  levers: Array<{ lever: LeverKey; monthlySavingsUsd: number; eligible: boolean }>;
  topAlternatives: Array<{
    displayName: string;
    provider: ProviderId;
    qualityLevel: string;
    standardMonthlyUsd: number;
  }>;
}

/** Allowlisted public view of an audit. Built explicitly; never contains PII. */
export interface SanitizedPublicReport {
  schemaVersion: 1;
  createdAt: string;
  currency: "USD";
  pricingVersion: string;
  pricingCheckedAt: string;
  totals: {
    currentMonthlyUsd: number;
    optimizedMonthlyUsd: number;
    monthlySavingsUsd: number;
    annualSavingsUsd: number;
    savingsPercent: number;
  };
  savingsBand: SavingsBand;
  headline: string;
  leverTotals: Array<{ lever: LeverKey; monthlySavingsUsd: number }>;
  lines: SanitizedLine[];
  assumptions: string[];
  overallConfidence: "high" | "medium" | "low";
  toolCount: number;
}

export interface StoredShare {
  publicId: string;
  auditInternalId: string;
  sanitizedResult: SanitizedPublicReport;
  createdAt: string;
  revokedAt: string | null;
}

export type SpendBand =
  "under_100" | "100_500" | "500_2000" | "2000_10000" | "over_10000" | "unknown";

export interface StoredLead {
  id: string;
  auditInternalId: string | null;
  email: string;
  companyName: string | null;
  role: string | null;
  spendBand: SpendBand | null;
  marketingConsent: boolean;
  createdAt: string;
  idempotencyKey: string;
}

export type EmailDeliveryStatus = "pending" | "sent" | "failed" | "skipped_not_configured";

export interface StoredEmailDelivery {
  id: string;
  leadId: string;
  idempotencyKey: string;
  providerMessageId: string | null;
  status: EmailDeliveryStatus;
  attemptCount: number;
  lastError: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface StoredFeedback {
  id: string;
  role: string;
  payerStatus: "pays_self" | "company_pays" | "no";
  providers: string[];
  spendBand: SpendBand;
  challenge: string;
  techniques: string[];
  trustFeedback: string;
  usefulnessScore: number;
  missing: string | null;
  reuseIntent: "yes" | "maybe" | "no";
  quoteConsent: boolean;
  email: string | null;
  createdAt: string;
}

export interface StoredAnalyticsEvent {
  id?: number;
  anonymousSessionId: string;
  eventName: string;
  sanitizedProperties: Record<string, string | number | boolean>;
  createdAt: string;
}

export interface AuditStore extends BudgetStore {
  createAudit(audit: StoredAudit): Promise<void>;
  getAuditByAccessIdHash(accessIdHash: string): Promise<StoredAudit | null>;
  getAuditById(id: string): Promise<StoredAudit | null>;
  createShare(share: StoredShare): Promise<void>;
  getShareByPublicId(publicId: string): Promise<StoredShare | null>;
  getShareByAuditId(auditInternalId: string): Promise<StoredShare | null>;
  /** Idempotent on idempotencyKey and on (auditId, email). Returns created=false when a duplicate is detected. */
  createLeadWithDelivery(
    lead: StoredLead,
    delivery: StoredEmailDelivery,
  ): Promise<{ lead: StoredLead; delivery: StoredEmailDelivery; created: boolean }>;
  updateEmailDelivery(
    id: string,
    patch: Partial<
      Pick<StoredEmailDelivery, "status" | "providerMessageId" | "attemptCount" | "lastError">
    >,
  ): Promise<void>;
  recordEvent(event: StoredAnalyticsEvent): Promise<void>;
  createFeedback(response: StoredFeedback): Promise<void>;
  ping(): Promise<boolean>;
}
