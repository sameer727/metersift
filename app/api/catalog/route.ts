import { NextResponse } from "next/server";

import {
  PRICING_CATALOG,
  PRICING_CATALOG_VERSION,
  PRICING_CHECKED_AT,
} from "@/lib/pricing/catalog";
import {
  PROVIDER_IDS,
  PROVIDER_NAMES,
  QUALITY_REQUIREMENTS,
  QUALITY_REQUIREMENT_LABELS,
  TASK_TYPES,
  TASK_TYPE_LABELS,
} from "@/lib/pricing/types";

export const dynamic = "force-static";

function usdPer1M(microUsdPer1M: number | null): number | null {
  return microUsdPer1M === null ? null : microUsdPer1M / 1_000_000;
}

/** Public catalog endpoint: models, verified prices and quality tiers. No secrets. */
export function GET() {
  const payload = {
    pricingVersion: PRICING_CATALOG_VERSION,
    pricingCheckedAt: PRICING_CHECKED_AT,
    currency: "USD",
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
      openWeight: m.openWeight,
      contextWindowTokens: m.contextWindowTokens,
      pricingPer1M: {
        inputUsd: usdPer1M(m.standard.inputMicroUsdPer1M),
        outputUsd: usdPer1M(m.standard.outputMicroUsdPer1M),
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

  return NextResponse.json(payload, {
    status: 200,
    headers: {
      "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
    },
  });
}
