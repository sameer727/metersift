import { jsonError, jsonOk, rateLimitedResponse, rateLimitHeaders } from "@/lib/api/http";
import { sanitizeAuditForPublic } from "@/lib/security/sanitize";
import { checkRateLimit } from "@/lib/security/rate-limit";
import services from "@/lib/server/services";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Creates (or returns) the sanitized public report for an audit. Idempotent per audit. */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const decision = checkRateLimit(request, "share");
  if (!decision.allowed) return rateLimitedResponse(decision);

  const { id } = await context.params;
  if (typeof id !== "string" || id.length < 16 || id.length > 128) {
    return jsonError(404, "not_found", "Audit not found.");
  }

  const store = services.getStore();
  const audit = await store.getAuditByAccessIdHash(services.hashAccessId(id));
  if (!audit) return jsonError(404, "not_found", "Audit not found.");

  const existing = await store.getShareByAuditId(audit.id);
  if (existing) {
    return jsonOk(
      {
        ok: true,
        publicId: existing.publicId,
        url: `${services.getSiteUrl()}/share/${existing.publicId}`,
        createdAt: existing.createdAt,
        alreadyShared: true,
      },
      200,
      rateLimitHeaders(decision),
    );
  }

  const publicId = services.newPublicShareId();
  const createdAt = new Date().toISOString();
  const sanitized = sanitizeAuditForPublic(audit.resultSnapshot, createdAt);
  await store.createShare({
    publicId,
    auditInternalId: audit.id,
    sanitizedResult: sanitized,
    createdAt,
    revokedAt: null,
  });

  return jsonOk(
    {
      ok: true,
      publicId,
      url: `${services.getSiteUrl()}/share/${publicId}`,
      createdAt,
      alreadyShared: false,
    },
    201,
    rateLimitHeaders(decision),
  );
}
