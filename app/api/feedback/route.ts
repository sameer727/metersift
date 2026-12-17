import { jsonError, jsonOk, rateLimitedResponse, readJsonBody } from "@/lib/api/http";
import { checkRateLimit } from "@/lib/security/rate-limit";
import services from "@/lib/server/services";
import { feedbackSchema } from "@/lib/validation/feedback";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Stores a customer-feedback questionnaire response (research channel; minimal PII). */
export async function POST(request: Request) {
  const decision = checkRateLimit(request, "feedback");
  if (!decision.allowed) return rateLimitedResponse(decision);

  const body = await readJsonBody(request, 16_000);
  if (!body.ok) return body.response;

  const parsed = feedbackSchema.safeParse(body.data);
  if (!parsed.success) {
    return jsonError(422, "validation_failed", "Please check the form fields.", {
      errors: parsed.error.issues.map((issue) => ({
        path: issue.path.join("."),
        message: issue.message,
      })),
    });
  }
  const input = parsed.data;

  // Honeypot: silently accept without storing.
  if (input.website && input.website.trim().length > 0) {
    return jsonOk({ ok: true }, 200);
  }

  try {
    await services.getStore().createFeedback({
      id: services.newInternalId(),
      role: input.role,
      payerStatus: input.payerStatus,
      providers: input.providers,
      spendBand: input.spendBand,
      challenge: input.challenge,
      techniques: input.techniques,
      trustFeedback: input.trustFeedback,
      usefulnessScore: input.usefulnessScore,
      missing: input.missing ? input.missing : null,
      reuseIntent: input.reuseIntent,
      quoteConsent: input.quoteConsent,
      email: input.email ? input.email : null,
      createdAt: new Date().toISOString(),
    });
  } catch (error) {
    console.error("feedback store failed", error);
    return jsonError(
      503,
      "storage_unavailable",
      "We could not save your feedback right now. Please try again shortly.",
    );
  }

  return jsonOk({ ok: true }, 200);
}
