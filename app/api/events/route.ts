import { jsonError, jsonOk, rateLimitedResponse, readJsonBody } from "@/lib/api/http";
import { sanitizeEventProperties } from "@/lib/security/sanitize";
import { checkRateLimit } from "@/lib/security/rate-limit";
import services from "@/lib/server/services";
import { analyticsEventSchema } from "@/lib/validation/lead";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Records an allowlisted, anonymous product analytics event. PII-like keys are dropped. */
export async function POST(request: Request) {
  const decision = checkRateLimit(request, "events");
  if (!decision.allowed) return rateLimitedResponse(decision);

  const body = await readJsonBody(request, 8_000);
  if (!body.ok) return body.response;

  const parsed = analyticsEventSchema.safeParse(body.data);
  if (!parsed.success) {
    return jsonError(422, "validation_failed", "Event name or session id is not allowed.");
  }

  await services.getStore().recordEvent({
    anonymousSessionId: parsed.data.anonymousSessionId,
    eventName: parsed.data.eventName,
    sanitizedProperties: sanitizeEventProperties(parsed.data.properties ?? {}),
    createdAt: new Date().toISOString(),
  });

  return jsonOk({ ok: true }, 202);
}
