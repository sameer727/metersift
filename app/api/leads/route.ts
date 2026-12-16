import { formatUsdFromMicroUsd } from "@/lib/audit-engine/money";
import {
  jsonError,
  jsonOk,
  rateLimitedResponse,
  rateLimitHeaders,
  readJsonBody,
} from "@/lib/api/http";
import { checkRateLimit } from "@/lib/security/rate-limit";
import services from "@/lib/server/services";
import { leadSubmissionSchema } from "@/lib/validation/lead";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const EMAIL_MESSAGES: Record<string, string> = {
  sent: "Report link sent. Check your inbox.",
  skipped_not_configured:
    "Lead saved. Transactional email is not configured on this deployment, so no email was sent.",
  failed:
    "Lead saved, but the email provider failed to send the message. Bookmark your report URL instead.",
  pending: "Lead saved. Email delivery is pending.",
};

/** Stores a lead and sends the transactional report link exactly once. */
export async function POST(request: Request) {
  const decision = checkRateLimit(request, "leads");
  if (!decision.allowed) return rateLimitedResponse(decision);

  const body = await readJsonBody(request, 16_000);
  if (!body.ok) return body.response;

  const parsed = leadSubmissionSchema.safeParse(body.data);
  if (!parsed.success) {
    return jsonError(422, "validation_failed", "Please check the form fields.", {
      errors: parsed.error.issues.map((issue) => ({
        path: issue.path.join("."),
        message: issue.message,
      })),
    });
  }
  const input = parsed.data;

  // Honeypot: silently accept without storing or emailing.
  if (input.website && input.website.trim().length > 0) {
    return jsonOk({ ok: true }, 200);
  }

  const store = services.getStore();
  const audit = await store.getAuditByAccessIdHash(services.hashAccessId(input.auditId));
  if (!audit || Date.parse(audit.expiresAt) < Date.now()) {
    return jsonError(
      404,
      "audit_not_found",
      "We could not find that audit. Re-run the audit and try again.",
    );
  }

  const now = new Date().toISOString();
  const leadId = services.newInternalId();
  const deliveryId = services.newInternalId();

  const { lead, delivery, created } = await store.createLeadWithDelivery(
    {
      id: leadId,
      auditInternalId: audit.id,
      email: input.email,
      companyName: input.companyName ? input.companyName : null,
      role: input.role ? input.role : null,
      spendBand: input.spendBand ?? null,
      marketingConsent: input.marketingConsent,
      createdAt: now,
      idempotencyKey: input.idempotencyKey,
    },
    {
      id: deliveryId,
      leadId,
      idempotencyKey: `${input.idempotencyKey}:email`,
      providerMessageId: null,
      status: "pending",
      attemptCount: 0,
      lastError: null,
      createdAt: now,
      updatedAt: now,
    },
  );

  if (!created) {
    return jsonOk(
      {
        ok: true,
        created: false,
        duplicate: true,
        emailStatus: delivery.status,
        emailMessage: "This report was already saved for that email. No duplicate email was sent.",
      },
      200,
      rateLimitHeaders(decision),
    );
  }

  const sender = services.getEmailSender();
  const reportUrl = `${services.getSiteUrl()}/results/${encodeURIComponent(input.auditId)}`;
  const savingsLine = `Estimated savings from this audit: ${formatUsdFromMicroUsd(
    audit.resultSnapshot.totalMonthlySavingsMicroUsd,
  )}/month (${formatUsdFromMicroUsd(audit.resultSnapshot.annualSavingsMicroUsd)}/year).`;

  const sendResult = await sender.sendReportLink({
    to: lead.email,
    reportUrl,
    savingsLine,
  });

  await store.updateEmailDelivery(delivery.id, {
    status: sendResult.status,
    providerMessageId: sendResult.providerMessageId,
    attemptCount: 1,
    lastError: sendResult.error,
  });

  return jsonOk(
    {
      ok: true,
      created: true,
      duplicate: false,
      emailStatus: sendResult.status,
      emailConfigured: sender.configured,
      emailMessage: EMAIL_MESSAGES[sendResult.status] ?? EMAIL_MESSAGES.pending,
    },
    201,
    rateLimitHeaders(decision),
  );
}
