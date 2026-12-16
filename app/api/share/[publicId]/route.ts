import { NextResponse } from "next/server";

import { jsonError, rateLimitedResponse } from "@/lib/api/http";
import { checkRateLimit } from "@/lib/security/rate-limit";
import services from "@/lib/server/services";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Public, read-only, sanitized report. Contains no email, company name or private ids. */
export async function GET(request: Request, context: { params: Promise<{ publicId: string }> }) {
  const decision = checkRateLimit(request, "reads");
  if (!decision.allowed) return rateLimitedResponse(decision);

  const { publicId } = await context.params;
  if (typeof publicId !== "string" || publicId.length < 8 || publicId.length > 40) {
    return jsonError(404, "not_found", "Report not found.");
  }

  const share = await services.getStore().getShareByPublicId(publicId);
  if (!share || share.revokedAt !== null) {
    return jsonError(404, "not_found", "Report not found.");
  }

  return NextResponse.json(
    { ok: true, publicId, report: share.sanitizedResult },
    {
      status: 200,
      headers: {
        "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
      },
    },
  );
}
