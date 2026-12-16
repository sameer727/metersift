import { z } from "zod";

import { runAudit } from "@/lib/audit-engine";
import {
  JSON_BODY_LIMITS,
  jsonError,
  jsonOk,
  rateLimitedResponse,
  rateLimitHeaders,
  readJsonBody,
} from "@/lib/api/http";
import { checkRateLimit } from "@/lib/security/rate-limit";
import services from "@/lib/server/services";
import { parseAuditInput } from "@/lib/validation/workload";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const envelopeSchema = z.object({
  teamSize: z.number().int().min(1).max(100_000).optional(),
  primaryUseCase: z.string().trim().max(80).optional(),
});

const AUDIT_RETENTION_DAYS = 180;

/** Validates inputs, runs the deterministic engine and persists the audit. */
export async function POST(request: Request) {
  const decision = checkRateLimit(request, "audits");
  if (!decision.allowed) return rateLimitedResponse(decision);

  const body = await readJsonBody(request, JSON_BODY_LIMITS.audit);
  if (!body.ok) return body.response;
  const raw = body.data;
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    return jsonError(400, "invalid_body", "Request body must be a JSON object.");
  }

  const envelope = envelopeSchema.safeParse({
    teamSize: (raw as Record<string, unknown>).teamSize,
    primaryUseCase: (raw as Record<string, unknown>).primaryUseCase,
  });
  if (!envelope.success) {
    return jsonError(422, "invalid_metadata", "Team size or primary use case is invalid.");
  }

  const rawObject = raw as Record<string, unknown>;
  const parsed = parseAuditInput({
    currency: rawObject.currency ?? "USD",
    workloads: rawObject.workloads,
    assumptions: rawObject.assumptions,
  });
  if (!parsed.ok) {
    return jsonError(422, "validation_failed", "The audit input is invalid.", {
      errors: parsed.errors,
    });
  }

  const result = runAudit(parsed.data);
  const createdAt = new Date().toISOString();
  const accessId = services.newAuditAccessId();
  const expiresAt = new Date(Date.now() + AUDIT_RETENTION_DAYS * 86_400_000).toISOString();

  await services.getStore().createAudit({
    id: services.newInternalId(),
    accessIdHash: services.hashAccessId(accessId),
    createdAt,
    currency: "USD",
    teamSize: envelope.data.teamSize ?? null,
    primaryUseCase: envelope.data.primaryUseCase ?? null,
    inputSnapshot: parsed.data,
    resultSnapshot: result,
    pricingVersion: result.pricingVersion,
    expiresAt,
  });

  return jsonOk(
    { ok: true, auditId: accessId, createdAt, result },
    201,
    rateLimitHeaders(decision),
  );
}
