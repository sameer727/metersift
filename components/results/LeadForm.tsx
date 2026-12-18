"use client";

import { useState } from "react";
import { Mail } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/field";
import { trackEvent } from "@/lib/analytics/client";
import { SPEND_BAND_LABELS, SPEND_BANDS } from "@/lib/validation/lead";
import type { SavingsBand } from "@/lib/audit-engine/types";

interface LeadFormProps {
  auditId: string;
  band: SavingsBand;
}

type SubmitState =
  | { kind: "idle" }
  | { kind: "submitting" }
  | { kind: "done"; emailStatus: string; message: string }
  | { kind: "error"; message: string };

export function LeadForm({ auditId, band }: LeadFormProps) {
  const priceAlertMode = band === "low" || band === "none";
  const [email, setEmail] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [role, setRole] = useState("");
  const [spendBand, setSpendBand] = useState("");
  const [consent, setConsent] = useState(false);
  const [website, setWebsite] = useState(""); // honeypot
  const [state, setState] = useState<SubmitState>({ kind: "idle" });
  const [idempotencyKey] = useState(() =>
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `lead-${Date.now()}-${Math.random().toString(36).slice(2)}`,
  );
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (state.kind === "submitting" || state.kind === "done") return;
    if (priceAlertMode && !consent) {
      setFieldErrors({ consent: "Tick the box so we can email you price-drop alerts." });
      return;
    }
    setFieldErrors({});
    setState({ kind: "submitting" });
    try {
      const response = await fetch("/api/leads", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          auditId,
          email: email.trim(),
          companyName: companyName.trim() || undefined,
          role: role.trim() || undefined,
          spendBand: spendBand || undefined,
          marketingConsent: consent,
          idempotencyKey,
          website,
        }),
      });
      const json = (await response.json()) as
        | {
            ok: true;
            created: boolean;
            emailStatus: string;
            emailMessage: string;
          }
        | {
            ok: false;
            error?: { message?: string; errors?: Array<{ path: string; message: string }> };
          };

      if (!response.ok || json.ok === false) {
        if (json.ok === false && json.error?.errors?.length) {
          const map: Record<string, string> = {};
          for (const err of json.error.errors) map[err.path] = err.message;
          setFieldErrors(map);
        }
        setState({
          kind: "error",
          message:
            (json.ok === false && json.error?.message) ||
            "We could not save your details. Please check the form and try again.",
        });
        return;
      }

      trackEvent("lead_submitted", {
        savings_band: band,
        price_alert: priceAlertMode && consent ? 1 : 0,
      });
      if (priceAlertMode && consent) trackEvent("price_alert_requested");
      setState({
        kind: "done",
        emailStatus: json.emailStatus,
        message: json.emailMessage,
      });
    } catch {
      setState({ kind: "error", message: "Network error while submitting. Please try again." });
    }
  }

  if (state.kind === "done") {
    return (
      <section
        aria-labelledby="lead-done-heading"
        className="rounded-lg border border-[var(--color-line)] bg-white p-5 sm:p-6"
      >
        <h2 id="lead-done-heading" className="text-lg font-semibold">
          {priceAlertMode ? "You're on the price-drop list" : "Saved"}
        </h2>
        <p
          role="status"
          className={`mt-2 text-sm leading-relaxed ${
            state.emailStatus === "sent"
              ? "text-[var(--color-accent)]"
              : state.emailStatus === "failed"
                ? "text-[var(--color-danger)]"
                : "text-[var(--color-warn)]"
          }`}
        >
          {state.message}
        </p>
        <p className="mt-2 text-xs text-[var(--color-ink-muted)]">
          Bookmark this page&apos;s address to come back to your report.
        </p>
      </section>
    );
  }

  return (
    <section
      aria-labelledby="lead-heading"
      className="rounded-lg border border-[var(--color-line)] bg-white p-5 sm:p-6"
    >
      <div className="flex items-start gap-3">
        <Mail aria-hidden className="mt-0.5 h-5 w-5 text-[var(--color-accent)]" />
        <div>
          <h2 id="lead-heading" className="text-lg font-semibold">
            {priceAlertMode ? "Tell me when prices drop for my stack" : "Email me this report"}
          </h2>
          <p className="mt-1 text-sm leading-relaxed text-[var(--color-ink-muted)]">
            {priceAlertMode
              ? "Your workload is already close to optimal. Leave an email and we will only reach out when a provider changes a price that affects your stack."
              : "We will send a one-time link to this report, and you never need an account to open it. The sending domain is still in provider test mode, so delivery is best-effort: if it does not arrive, the report stays available at the URL on this page."}
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Email" htmlFor="lead-email" error={fieldErrors.email}>
            <Input
              id="lead-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              placeholder="you@company.com"
              aria-invalid={Boolean(fieldErrors.email)}
              onChange={(e) => setEmail(e.target.value)}
            />
          </Field>
          <Field
            label="Company name"
            htmlFor="lead-company"
            optional
            error={fieldErrors.companyName}
          >
            <Input
              id="lead-company"
              autoComplete="organization"
              value={companyName}
              maxLength={120}
              onChange={(e) => setCompanyName(e.target.value)}
            />
          </Field>
          <Field label="Role" htmlFor="lead-role" optional error={fieldErrors.role}>
            <Input
              id="lead-role"
              autoComplete="organization-title"
              value={role}
              maxLength={80}
              placeholder="e.g. CTO, Engineering Manager"
              onChange={(e) => setRole(e.target.value)}
            />
          </Field>
          <Field
            label="Monthly LLM spend band"
            htmlFor="lead-spend"
            optional
            error={fieldErrors.spendBand}
          >
            <Select
              id="lead-spend"
              value={spendBand}
              onChange={(e) => setSpendBand(e.target.value)}
            >
              <option value="">Select…</option>
              {SPEND_BANDS.map((b) => (
                <option key={b} value={b}>
                  {SPEND_BAND_LABELS[b]}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        {/* Honeypot: hidden from people and assistive tech, tempting to bots. */}
        <div className="hidden" aria-hidden="true">
          <label htmlFor="lead-website">Website</label>
          <input
            id="lead-website"
            name="website"
            tabIndex={-1}
            autoComplete="off"
            value={website}
            onChange={(e) => setWebsite(e.target.value)}
          />
        </div>

        <div className="space-y-1">
          <label className="flex items-start gap-2.5 py-1.5 text-sm leading-relaxed">
            <input
              type="checkbox"
              className="mt-0.5 h-6 w-6 shrink-0 accent-[var(--color-accent)]"
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
              aria-describedby="consent-description"
            />
            <span>
              {priceAlertMode
                ? "Email me occasional price-drop alerts for my stack. Unsubscribe anytime."
                : "Also send me occasional price-drop updates for my stack. Optional — the report email is sent either way."}
            </span>
          </label>
          <p id="consent-description" className="text-xs text-[var(--color-ink-muted)]">
            Transactional report delivery is separate from marketing consent. We never sell your
            email. See the{" "}
            <a className="underline" href="/privacy">
              privacy note
            </a>
            .
          </p>
          {fieldErrors.consent ? (
            <p role="alert" className="text-xs font-medium text-[var(--color-danger)]">
              {fieldErrors.consent}
            </p>
          ) : null}
        </div>

        {state.kind === "error" ? (
          <p
            role="alert"
            className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-[var(--color-danger)]"
          >
            {state.message}
          </p>
        ) : null}

        <Button type="submit" disabled={state.kind === "submitting"}>
          {state.kind === "submitting"
            ? "Saving…"
            : priceAlertMode
              ? "Notify me on price drops"
              : "Email me the report link"}
        </Button>
      </form>
    </section>
  );
}
