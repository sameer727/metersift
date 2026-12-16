export type EmailSendStatus = "sent" | "failed" | "skipped_not_configured";

export interface EmailSendResult {
  status: EmailSendStatus;
  providerMessageId: string | null;
  error: string | null;
}

export interface EmailSender {
  readonly name: string;
  readonly configured: boolean;
  sendReportLink(input: {
    to: string;
    reportUrl: string;
    savingsLine?: string;
  }): Promise<EmailSendResult>;
}

/** Honest adapter used when Resend credentials are not present. Never pretends to send. */
export function createUnconfiguredEmailSender(): EmailSender {
  return {
    name: "unconfigured",
    configured: false,
    async sendReportLink(): Promise<EmailSendResult> {
      return {
        status: "skipped_not_configured",
        providerMessageId: null,
        error: "Email is not configured on this deployment (RESEND_API_KEY / EMAIL_FROM missing).",
      };
    },
  };
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export type FetchLike = (input: string, init: RequestInit) => Promise<Response>;

/** Resend transactional email adapter (server-only API key). */
export function createResendEmailSender(
  apiKey: string,
  from: string,
  fetchImpl: FetchLike = fetch,
): EmailSender {
  return {
    name: "resend",
    configured: true,
    async sendReportLink(input): Promise<EmailSendResult> {
      const safeUrl = escapeHtml(input.reportUrl);
      const savingsText = input.savingsLine ? escapeHtml(input.savingsLine) : "";
      const html = [
        '<div style="font-family:system-ui,-apple-system,sans-serif;line-height:1.5;color:#1a1d1c">',
        "<p>Here is the link to your MeterSift LLM cost audit:</p>",
        `<p><a href="${safeUrl}">${safeUrl}</a></p>`,
        savingsText ? `<p>${savingsText}</p>` : "",
        "<p>This is a one-time transactional email because you asked for your report link. It is separate from any marketing preferences.</p>",
        "</div>",
      ].join("");
      const text = [
        "Here is the link to your MeterSift LLM cost audit:",
        input.reportUrl,
        input.savingsLine ?? "",
        "",
        "This is a one-time transactional email because you asked for your report link.",
      ].join("\n");

      try {
        const response = await fetchImpl("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            authorization: `Bearer ${apiKey}`,
          },
          body: JSON.stringify({
            from,
            to: [input.to],
            subject: "Your MeterSift LLM cost audit report",
            html,
            text,
          }),
        });
        if (!response.ok) {
          return {
            status: "failed",
            providerMessageId: null,
            error: `Resend returned HTTP ${response.status}`,
          };
        }
        const json = (await response.json()) as { id?: string };
        return { status: "sent", providerMessageId: json.id ?? null, error: null };
      } catch (error) {
        return {
          status: "failed",
          providerMessageId: null,
          error: error instanceof Error ? error.message.slice(0, 200) : "Unknown email error",
        };
      }
    },
  };
}
