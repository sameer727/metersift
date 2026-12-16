import { jsonError, jsonOk, rateLimitedResponse, rateLimitHeaders } from "@/lib/api/http";
import { checkRateLimit } from "@/lib/security/rate-limit";
import services from "@/lib/server/services";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Retrieves a private audit by its capability access id. A database id alone is not enough. */
export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const decision = checkRateLimit(request, "reads");
  if (!decision.allowed) return rateLimitedResponse(decision);

  const { id } = await context.params;
  if (typeof id !== "string" || id.length < 16 || id.length > 128) {
    return jsonError(404, "not_found", "Audit not found.");
  }

  const audit = await services.getStore().getAuditByAccessIdHash(services.hashAccessId(id));
  if (!audit) return jsonError(404, "not_found", "Audit not found.");
  if (Date.parse(audit.expiresAt) < Date.now()) {
    return jsonError(404, "not_found", "Audit not found.");
  }

  return jsonOk(
    {
      ok: true,
      auditId: id,
      createdAt: audit.createdAt,
      expiresAt: audit.expiresAt,
      input: audit.inputSnapshot,
      result: audit.resultSnapshot,
    },
    200,
    rateLimitHeaders(decision),
  );
}
