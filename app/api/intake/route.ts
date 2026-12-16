import { extractIntake } from "@/lib/ai/intake";
import { INTAKE_MAX_INPUT_BYTES, INTAKE_MAX_INPUT_CHARS } from "@/lib/ai/prompts";
import { jsonError, rateLimitedResponse, rateLimitHeaders, readJsonBody } from "@/lib/api/http";
import { checkRateLimit } from "@/lib/security/rate-limit";
import services from "@/lib/server/services";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Rate-limited, spend-capped, schema-validated plain-English workload extraction. */
export async function POST(request: Request) {
  const decision = checkRateLimit(request, "intake");
  if (!decision.allowed) {
    return rateLimitedResponse(
      decision,
      "Too many parse attempts. Use the manual form or try again later.",
    );
  }

  const body = await readJsonBody(request, 16_000);
  if (!body.ok) return body.response;
  const raw = body.data as { text?: unknown } | null;
  const text = typeof raw?.text === "string" ? raw.text : "";
  if (text.trim().length === 0) {
    return jsonError(400, "missing_text", "Provide a workload description in the text field.");
  }
  if (text.length > INTAKE_MAX_INPUT_CHARS) {
    return jsonError(
      413,
      "text_too_long",
      `Description must be ${INTAKE_MAX_INPUT_CHARS} characters or fewer.`,
    );
  }
  if (new TextEncoder().encode(text).length > INTAKE_MAX_INPUT_BYTES) {
    return jsonError(
      413,
      "text_too_long",
      `Description must be ${INTAKE_MAX_INPUT_BYTES} bytes or fewer (multi-byte characters and emoji use more).`,
    );
  }

  const { provider } = services.getLlmProvider();
  const budget = services.getBudgetConfig();
  const outcome = await extractIntake(text, {
    provider,
    budgetStore: services.getStore(),
    dailyCapMicroUsd: budget.dailyCapMicroUsd,
    modelLimits: budget.modelLimits,
    distributedBudgetAvailable: budget.distributedBudgetAvailable,
    signal: request.signal,
  });

  // Fallback failures are returned as a structured 200 so the UI can show the
  // manual form with a clear message instead of a broken page.
  return Response.json(outcome, {
    status: 200,
    headers: { "Cache-Control": "no-store", ...rateLimitHeaders(decision) },
  });
}
