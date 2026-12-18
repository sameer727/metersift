"use client";

import { useState } from "react";

import { buttonClass } from "@/components/ui/button";
import { Field, Input, Label, Select } from "@/components/ui/field";

type Option = { value: string; label: string };

const ROLES: Option[] = [
  { value: "ai_startup_founder", label: "AI startup founder / technical co-founder" },
  { value: "indie_ai_developer", label: "Independent AI developer / indie hacker" },
  { value: "saas_developer", label: "SaaS developer / engineer at a product company" },
  { value: "ai_automation_engineer", label: "AI automation engineer / agency builder" },
  { value: "engineering_manager", label: "Engineering manager / tech lead" },
  { value: "oss_ai_maintainer", label: "Open-source AI application maintainer" },
  { value: "other", label: "Other" },
];

const PROVIDERS: Option[] = [
  { value: "openai", label: "OpenAI" },
  { value: "anthropic", label: "Anthropic" },
  { value: "google", label: "Google (Gemini)" },
  { value: "mistral", label: "Mistral" },
  { value: "deepseek", label: "DeepSeek" },
  { value: "groq", label: "Groq (hosted open models)" },
  { value: "together", label: "Together AI (hosted open models)" },
  { value: "other_self_hosted", label: "Other / self-hosted" },
];

const SPEND_BANDS: Option[] = [
  { value: "under_100", label: "Under $100" },
  { value: "100_500", label: "$100 – $500" },
  { value: "500_2000", label: "$500 – $2,000" },
  { value: "2000_10000", label: "$2,000 – $10,000" },
  { value: "over_10000", label: "Over $10,000" },
  { value: "unknown", label: "Prefer not to say" },
];

const TECHNIQUES: Option[] = [
  { value: "prompt_caching", label: "Prompt caching" },
  { value: "batch_pricing", label: "Batch / deferred pricing" },
  { value: "routing", label: "Routing easy requests to cheaper models" },
  { value: "committed_discounts", label: "Committed-use discounts" },
  { value: "none", label: "None of these yet" },
];

const checkedValues = (box: unknown) =>
  box instanceof HTMLInputElement && box.checked ? box.value : undefined;

export function FeedbackForm() {
  const [state, setState] = useState<"idle" | "sending" | "done" | "error">("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const payload = {
      role: data.get("role"),
      payerStatus: data.get("payerStatus"),
      providers: PROVIDERS.map((p) => checkedValues(data.get(`provider-${p.value}`))).filter(
        Boolean,
      ),
      spendBand: data.get("spendBand"),
      challenge: data.get("challenge"),
      techniques: TECHNIQUES.map((t) => checkedValues(data.get(`technique-${t.value}`))).filter(
        Boolean,
      ),
      trustFeedback: data.get("trustFeedback"),
      usefulnessScore: Number(data.get("usefulnessScore")),
      missing: data.get("missing") || "",
      reuseIntent: data.get("reuseIntent"),
      quoteConsent: data.get("quoteConsent") === "on",
      email: data.get("email") || "",
      website: data.get("website") || "",
    };
    setState("sending");
    setErrorMessage(null);
    try {
      const response = await fetch("/api/feedback", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (response.ok) {
        setState("done");
        return;
      }
      const json = (await response.json().catch(() => null)) as {
        error?: { message?: string };
      } | null;
      setErrorMessage(json?.error?.message ?? "Something went wrong. Please try again.");
      setState("error");
    } catch {
      setErrorMessage("We could not reach the server. Please try again shortly.");
      setState("error");
    }
  }

  if (state === "done") {
    return (
      <div className="rounded-lg border border-[var(--color-line)] bg-white p-6">
        <h2 className="text-lg font-semibold">Thank you — feedback received.</h2>
        <p className="mt-2 text-sm leading-relaxed text-[var(--color-ink-muted)]">
          This goes straight into the build notes. If you left an email and asked for a reply, you
          will hear back. Every correction makes the next report better.
        </p>
      </div>
    );
  }

  return (
    <form
      onSubmit={onSubmit}
      className="space-y-6 rounded-lg border border-[var(--color-line)] bg-white p-6"
    >
      <Field label="Which best describes you?" htmlFor="fb-role">
        <Select id="fb-role" name="role" required defaultValue="">
          <option value="" disabled>
            Choose one
          </option>
          {ROLES.map((r) => (
            <option key={r.value} value={r.value}>
              {r.label}
            </option>
          ))}
        </Select>
      </Field>

      <Field label="Do you (or your team) pay for LLM API usage yourself?" htmlFor="fb-payer">
        <Select id="fb-payer" name="payerStatus" required defaultValue="">
          <option value="" disabled>
            Choose one
          </option>
          <option value="pays_self">Yes, I approve or pay the bill</option>
          <option value="company_pays">My company pays, I use the APIs</option>
          <option value="no">No</option>
        </Select>
      </Field>

      <fieldset>
        <legend className="text-xs font-semibold uppercase tracking-wide text-[var(--color-ink-muted)]">
          Which LLM providers does your work use today? (optional)
        </legend>
        <div className="mt-2 grid gap-1.5 sm:grid-cols-2">
          {PROVIDERS.map((p) => (
            <label key={p.value} className="flex min-h-9 items-center gap-2.5 py-1.5 text-sm">
              <input
                type="checkbox"
                name={`provider-${p.value}`}
                value={p.value}
                className="h-6 w-6 shrink-0 accent-[var(--color-accent)]"
              />
              {p.label}
            </label>
          ))}
        </div>
      </fieldset>

      <Field label="Roughly what is your monthly LLM API spend?" htmlFor="fb-spend">
        <Select id="fb-spend" name="spendBand" required defaultValue="">
          <option value="" disabled>
            Choose one
          </option>
          {SPEND_BANDS.map((b) => (
            <option key={b.value} value={b.value}>
              {b.label}
            </option>
          ))}
        </Select>
      </Field>

      <Field
        label="What is your biggest cost-management challenge right now?"
        htmlFor="fb-challenge"
      >
        <textarea
          id="fb-challenge"
          name="challenge"
          required
          maxLength={2000}
          rows={3}
          className="w-full rounded-md border border-[var(--color-line)] bg-white px-3 py-2 text-sm focus:border-[var(--color-accent)] focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-accent)]"
        />
      </Field>

      <fieldset>
        <legend className="text-xs font-semibold uppercase tracking-wide text-[var(--color-ink-muted)]">
          Which of these have you already used or evaluated? (optional)
        </legend>
        <div className="mt-2 grid gap-1.5 sm:grid-cols-2">
          {TECHNIQUES.map((t) => (
            <label key={t.value} className="flex min-h-9 items-center gap-2.5 py-1.5 text-sm">
              <input
                type="checkbox"
                name={`technique-${t.value}`}
                value={t.value}
                className="h-6 w-6 shrink-0 accent-[var(--color-accent)]"
              />
              {t.label}
            </label>
          ))}
        </div>
      </fieldset>

      <Field
        label="After running an audit — did the recommendations seem trustworthy? What was wrong, missing, or surprising?"
        htmlFor="fb-trust"
      >
        <textarea
          id="fb-trust"
          name="trustFeedback"
          required
          maxLength={2000}
          rows={4}
          className="w-full rounded-md border border-[var(--color-line)] bg-white px-3 py-2 text-sm focus:border-[var(--color-accent)] focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-accent)]"
        />
      </Field>

      <Field label="How accurate and useful did the cost numbers feel?" htmlFor="fb-score">
        <Select id="fb-score" name="usefulnessScore" required defaultValue="">
          <option value="" disabled>
            Choose one
          </option>
          {[1, 2, 3, 4, 5].map((n) => (
            <option key={n} value={n}>
              {n} —{" "}
              {n <= 2
                ? "not useful"
                : n === 3
                  ? "somewhat useful"
                  : n === 4
                    ? "useful"
                    : "very useful"}
            </option>
          ))}
        </Select>
      </Field>

      <Field
        label="What functionality is missing before you would use this for real decisions?"
        htmlFor="fb-missing"
        optional
      >
        <textarea
          id="fb-missing"
          name="missing"
          maxLength={2000}
          rows={2}
          className="w-full rounded-md border border-[var(--color-line)] bg-white px-3 py-2 text-sm focus:border-[var(--color-accent)] focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-accent)]"
        />
      </Field>

      <Field
        label="Would you use MeterSift again (e.g., when prices change or you ship a new workload)?"
        htmlFor="fb-reuse"
      >
        <Select id="fb-reuse" name="reuseIntent" required defaultValue="">
          <option value="" disabled>
            Choose one
          </option>
          <option value="yes">Yes</option>
          <option value="maybe">Maybe — tell us what would change it</option>
          <option value="no">No</option>
        </Select>
      </Field>

      <div className="space-y-1">
        <Label htmlFor="fb-consent">
          <input
            id="fb-consent"
            name="quoteConsent"
            type="checkbox"
            className="mr-2 h-6 w-6 shrink-0 accent-[var(--color-accent)]"
          />
          You may quote me anonymously (role only, no name or company) in your build notes.
        </Label>
      </div>

      <Field
        label="Optional: your email for a reply or price-drop alerts"
        htmlFor="fb-email"
        hint="Only used to follow up with you. Leave blank to stay anonymous."
      >
        <Input id="fb-email" name="email" type="email" maxLength={200} autoComplete="email" />
      </Field>

      {/* Honeypot: hidden from people and assistive tech, tempting to bots. */}
      <div className="hidden" aria-hidden="true">
        <label htmlFor="fb-website">Website</label>
        <input id="fb-website" name="website" tabIndex={-1} autoComplete="off" />
      </div>

      {errorMessage ? (
        <p role="alert" className="text-sm font-medium text-[var(--color-danger)]">
          {errorMessage}
        </p>
      ) : null}

      <button type="submit" disabled={state === "sending"} className={buttonClass("primary", "md")}>
        {state === "sending" ? "Sending…" : "Send feedback"}
      </button>
      <p className="text-xs leading-relaxed text-[var(--color-ink-muted)]">
        No login, no tracking beyond the answers above. Deletion on request: contact the operator
        with the email you left. Meterline is a fictional company created for the Credex Web
        Development Internship assignment.
      </p>
    </form>
  );
}
