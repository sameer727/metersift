import { NextResponse } from "next/server";

import { getPublicCatalog } from "@/lib/pricing/public-catalog";

export const dynamic = "force-static";

/** Public catalog endpoint: models, verified prices and quality tiers. No secrets. */
export function GET() {
  return NextResponse.json(getPublicCatalog(), {
    status: 200,
    headers: {
      "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
    },
  });
}
