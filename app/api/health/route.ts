import { NextResponse } from "next/server";

import { getIntegrationReadiness } from "@/lib/config/env";
import { PRICING_CATALOG_VERSION, PRICING_CHECKED_AT } from "@/lib/pricing/catalog";

export const dynamic = "force-dynamic";

/** Minimal service health information. Never returns secrets or env values. */
export function GET() {
  const readiness = getIntegrationReadiness();
  return NextResponse.json(
    {
      status: "ok",
      service: "metersift",
      pricingVersion: PRICING_CATALOG_VERSION,
      pricingCheckedAt: PRICING_CHECKED_AT,
      integrations: {
        aiProvider: readiness.aiProvider,
        aiLive: readiness.aiLive,
        databaseLive: readiness.databaseLive,
        emailLive: readiness.emailLive,
      },
    },
    { status: 200, headers: { "Cache-Control": "no-store" } },
  );
}
