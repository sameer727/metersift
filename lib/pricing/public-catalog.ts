import { PRICING_CATALOG, PRICING_CATALOG_VERSION, PRICING_CHECKED_AT } from "./catalog";
import {
  PROVIDER_IDS,
  PROVIDER_NAMES,
  QUALITY_REQUIREMENTS,
  QUALITY_REQUIREMENT_LABELS,
  MODEL_AVAILABILITIES,
  TASK_TYPES,
  TASK_TYPE_LABELS,
  type ModelAvailability,
  type ProviderId,
  type QualityLevel,
  type QualityRequirement,
  type TaskType,
} from "./types";

export interface PublicCatalogModel {
  modelId: string;
  displayName: string;
  provider: ProviderId;
  providerName: string;
  providerTier: "flagship" | "mid" | "small";
  availability: ModelAvailability;
  openWeight: boolean;
  contextWindowTokens: number | null;
  pricingPer1M: {
    inputUsd: number;
    outputUsd: number;
    cachedInputUsd: number | null;
    cacheWriteUsd: number | null;
    batchInputUsd: number | null;
    batchOutputUsd: number | null;
  };
  quality: Record<TaskType, QualityLevel>;
  capabilities: string[];
  sourceUrl: string;
  checkedAt: string;
  conditions: string[];
}

export interface PublicCatalog {
  pricingVersion: string;
  pricingCheckedAt: string;
  currency: "USD";
  availabilityValues: readonly ModelAvailability[];
  providers: Array<{ id: ProviderId; name: string }>;
  taskTypes: Array<{ id: TaskType; label: string }>;
  qualityRequirements: Array<{ id: QualityRequirement; label: string }>;
  models: PublicCatalogModel[];
}

function usdPer1M(microUsdPer1M: number | null): number | null {
  return microUsdPer1M === null ? null : microUsdPer1M / 1_000_000;
}

/** Serialisable public view of the pricing catalog. No secrets, no internal state. */
export function getPublicCatalog(): PublicCatalog {
  return {
    pricingVersion: PRICING_CATALOG_VERSION,
    pricingCheckedAt: PRICING_CHECKED_AT,
    currency: "USD",
    availabilityValues: MODEL_AVAILABILITIES,
    providers: PROVIDER_IDS.map((id) => ({ id, name: PROVIDER_NAMES[id] })),
    taskTypes: TASK_TYPES.map((id) => ({ id, label: TASK_TYPE_LABELS[id] })),
    qualityRequirements: QUALITY_REQUIREMENTS.map((id) => ({
      id,
      label: QUALITY_REQUIREMENT_LABELS[id],
    })),
    models: PRICING_CATALOG.map((m) => ({
      modelId: m.modelId,
      displayName: m.displayName,
      provider: m.provider,
      providerName: PROVIDER_NAMES[m.provider],
      providerTier: m.providerTier,
      availability: m.availability,
      openWeight: m.openWeight,
      contextWindowTokens: m.contextWindowTokens,
      pricingPer1M: {
        inputUsd: usdPer1M(m.standard.inputMicroUsdPer1M) ?? 0,
        outputUsd: usdPer1M(m.standard.outputMicroUsdPer1M) ?? 0,
        cachedInputUsd: usdPer1M(m.standard.cachedInputMicroUsdPer1M),
        cacheWriteUsd: usdPer1M(m.standard.cacheWriteMicroUsdPer1M),
        batchInputUsd: usdPer1M(m.batch?.inputMicroUsdPer1M ?? null),
        batchOutputUsd: usdPer1M(m.batch?.outputMicroUsdPer1M ?? null),
      },
      quality: m.quality,
      capabilities: m.capabilities,
      sourceUrl: m.sourceUrl,
      checkedAt: m.checkedAt,
      conditions: m.conditions,
    })),
  };
}
