"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Plus, RotateCcw } from "lucide-react";

import { IntakePanel } from "@/components/audit/IntakePanel";
import { LineEditor } from "@/components/audit/LineEditor";
import { Button } from "@/components/ui/button";
import { Badge, Field, Input } from "@/components/ui/field";
import { trackEvent } from "@/lib/analytics/client";
import { runAudit } from "@/lib/audit-engine";
import { formatUsdFromMicroUsd } from "@/lib/audit-engine/money";
import {
  clearDraft,
  emptyLine,
  lineToWorkload,
  loadDraft,
  newDraft,
  saveDraft,
  validateLine,
  type DraftLine,
  type LineErrors,
  type WizardDraft,
} from "@/lib/audit-wizard/draft";
import type { PublicCatalog } from "@/lib/pricing/public-catalog";

interface AuditWizardProps {
  catalog: PublicCatalog;
  aiLive: boolean;
  aiDemo: boolean;
  aiProviderLabel: string;
}

const STEPS = [
  { n: 1 as const, title: "Describe" },
  { n: 2 as const, title: "Edit workloads" },
  { n: 3 as const, title: "Review & generate" },
];

export function AuditWizard({ catalog, aiLive, aiDemo, aiProviderLabel }: AuditWizardProps) {
  const router = useRouter();
  const [draft, setDraft] = useState<WizardDraft>(() => newDraft());
  const [hydrated, setHydrated] = useState(false);
  const [showErrors, setShowErrors] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [extractionNote, setExtractionNote] = useState<string | null>(null);
  const topRef = useRef<HTMLDivElement | null>(null);
  const startedRef = useRef(false);

  // Restore a saved draft after mount (avoids SSR hydration mismatch).
  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect */
    const saved = loadDraft();
    if (saved) setDraft(saved);
    setHydrated(true);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    const timer = window.setTimeout(() => saveDraft(draft), 250);
    return () => window.clearTimeout(timer);
  }, [draft, hydrated]);

  useEffect(() => {
    if (!startedRef.current) {
      startedRef.current = true;
      trackEvent("audit_started");
    }
  }, []);

  const lineErrors: LineErrors[] = useMemo(
    () => draft.lines.map((line) => validateLine(line, catalog.models)),
    [draft.lines, catalog.models],
  );
  const allValid = lineErrors.every((errors) => Object.keys(errors).length === 0);

  const preview = useMemo(() => {
    if (!allValid || draft.lines.length === 0) return null;
    return runAudit({
      currency: "USD",
      workloads: draft.lines.map(lineToWorkload),
    });
  }, [allValid, draft.lines]);

  function goTo(step: 1 | 2 | 3) {
    if (step === 2 && draft.lines.every((l) => !l.modelId && !l.requestsPerMonth)) {
      setDraft((prev) => ({
        ...prev,
        step: 2,
        lines: prev.lines.length === 0 ? [emptyLine()] : prev.lines,
      }));
    } else {
      setDraft((prev) => ({ ...prev, step }));
    }
    setShowErrors(false);
    topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function updateLine(index: number, patch: Partial<DraftLine>, editedField?: string) {
    setDraft((prev) => {
      const lines = prev.lines.map((line, i) => {
        if (i !== index) return line;
        const inferred = editedField
          ? line.inferred.filter((field) => {
              if (field === editedField) return false;
              // Editing the model clears the guessed-provider/model flags too.
              if (editedField === "modelId" && field === "provider") return false;
              return true;
            })
          : line.inferred;
        return { ...line, ...patch, inferred };
      });
      return { ...prev, lines };
    });
  }

  function addLine() {
    setDraft((prev) => {
      if (prev.lines.length >= 20) return prev;
      return { ...prev, lines: [...prev.lines, emptyLine()] };
    });
    trackEvent("workload_added");
  }

  function removeLine(index: number) {
    setDraft((prev) => {
      if (prev.lines.length <= 1) return prev;
      return { ...prev, lines: prev.lines.filter((_, i) => i !== index) };
    });
  }

  function resetDraft() {
    if (
      draft.lines.some((l) => l.modelId || l.requestsPerMonth) &&
      !window.confirm("Reset the draft and clear all workload lines?")
    ) {
      return;
    }
    clearDraft();
    const fresh = newDraft();
    setDraft(fresh);
    setShowErrors(false);
    setSubmitError(null);
    setExtractionNote(null);
  }

  function handleExtracted(lines: DraftLine[], notes: string[], usedMockParser: boolean) {
    setDraft((prev) => ({ ...prev, step: 2, lines }));
    setExtractionNote(
      usedMockParser
        ? "The local demo parser produced these lines (no LLM key configured). Review every field, especially the ones marked Inferred."
        : (notes[0] ?? "Review every field before continuing — inferred values are marked."),
    );
    setShowErrors(false);
  }

  function handleContinueFromEdit() {
    if (!allValid) {
      setShowErrors(true);
      setDraft((prev) => ({ ...prev, step: 2 }));
      return;
    }
    goTo(3);
  }

  async function handleGenerate() {
    if (!allValid || submitting) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const teamSizeNum = draft.teamSize.trim() === "" ? undefined : Number(draft.teamSize);
      const payload: Record<string, unknown> = {
        currency: "USD",
        workloads: draft.lines.map(lineToWorkload),
      };
      if (draft.teamSize.trim() !== "") payload.teamSize = teamSizeNum;
      if (draft.primaryUseCase.trim() !== "") payload.primaryUseCase = draft.primaryUseCase.trim();

      const response = await fetch("/api/audits", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await response.json()) as
        | { ok: true; auditId: string; result: { savingsBand: string } }
        | { ok: false; error?: { message?: string; errors?: Array<{ message: string }> } };

      if (!response.ok || !("ok" in json) || !json.ok) {
        const message =
          ("error" in json && json.error?.errors?.[0]?.message) ||
          ("error" in json && json.error?.message) ||
          "We could not generate the report. Please try again.";
        setSubmitError(message);
        return;
      }
      trackEvent("audit_completed", {
        line_count: draft.lines.length,
        savings_band: json.result.savingsBand,
      });
      clearDraft();
      router.push(`/results/${encodeURIComponent(json.auditId)}`);
    } catch {
      setSubmitError(
        "Network error while generating the report. Check your connection and try again.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div ref={topRef} className="space-y-8">
      {/* Stepper */}
      <ol className="flex flex-wrap items-center gap-2 text-sm" aria-label="Audit steps">
        {STEPS.map((step, index) => {
          const active = draft.step === step.n;
          const done = draft.step > step.n;
          const reachable = step.n === 1 || hydrated ? (step.n === 3 ? allValid : true) : false;
          return (
            <li key={step.n} className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => reachable && goTo(step.n)}
                disabled={!reachable}
                aria-current={active ? "step" : undefined}
                className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${
                  active
                    ? "border-[var(--color-accent)] bg-[var(--color-accent-soft)] text-[var(--color-accent)]"
                    : done
                      ? "border-[var(--color-line)] bg-white text-[var(--color-ink)]"
                      : "border-[var(--color-line)] bg-transparent text-[var(--color-ink-muted)]"
                }`}
              >
                <span className="font-mono">{step.n}</span>
                {step.title}
              </button>
              {index < STEPS.length - 1 ? (
                <span aria-hidden className="hidden h-px w-6 bg-[var(--color-line)] sm:block" />
              ) : null}
            </li>
          );
        })}
        <li className="ml-auto">
          <Button type="button" variant="ghost" size="sm" onClick={resetDraft}>
            <RotateCcw aria-hidden className="h-3.5 w-3.5" />
            Reset draft
          </Button>
        </li>
      </ol>

      {/* Step 1: Describe */}
      {draft.step === 1 ? (
        <section
          aria-labelledby="step-1-heading"
          className="rounded-xl border border-[var(--color-line)] bg-white p-5 sm:p-8"
        >
          <h2 id="step-1-heading" className="text-2xl font-semibold tracking-tight">
            Start with a sentence
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[var(--color-ink-muted)]">
            Skip the spreadsheet. Describe the jobs that hit your LLM bill and we will turn them
            into editable workload lines. You can always type the numbers yourself instead.
          </p>
          <div className="mt-6">
            <IntakePanel
              aiLive={aiLive}
              aiDemo={aiDemo}
              aiProviderLabel={aiProviderLabel}
              onExtracted={handleExtracted}
              onManual={() => goTo(2)}
            />
          </div>
          <p className="mt-6 text-xs text-[var(--color-ink-muted)]">
            Your draft is saved in this browser only. No account, no email.
          </p>
        </section>
      ) : null}

      {/* Step 2: Edit workloads */}
      {draft.step === 2 ? (
        <section aria-labelledby="step-2-heading" className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 id="step-2-heading" className="text-2xl font-semibold tracking-tight">
                Check every workload line
              </h2>
              <p className="mt-1 max-w-2xl text-sm leading-relaxed text-[var(--color-ink-muted)]">
                These numbers are all editable. Fields the parser had to guess are marked{" "}
                <Badge tone="warn">Inferred — check</Badge>. Nothing is priced until you continue.
              </p>
            </div>
            <Badge tone="muted">{draft.lines.length} of 20 lines</Badge>
          </div>

          {extractionNote ? (
            <p
              role="status"
              className="rounded-md border border-[var(--color-line)] bg-white px-4 py-3 text-sm text-[var(--color-ink-muted)]"
            >
              {extractionNote}
            </p>
          ) : null}

          {showErrors && !allValid ? (
            <p
              role="alert"
              className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-[var(--color-danger)]"
            >
              Some fields need fixing before you can continue. Errors are shown under each field.
            </p>
          ) : null}

          <div className="space-y-4">
            {draft.lines.map((line, index) => (
              <LineEditor
                key={line.id}
                line={line}
                index={index}
                total={draft.lines.length}
                errors={showErrors ? (lineErrors[index] ?? {}) : {}}
                catalog={catalog}
                onChange={(patch, field) => updateLine(index, patch, field)}
                onRemove={() => removeLine(index)}
              />
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={addLine}
              disabled={draft.lines.length >= 20}
            >
              <Plus aria-hidden className="h-4 w-4" />
              Add another line
            </Button>
            <div className="flex items-center gap-2">
              <Button type="button" variant="ghost" onClick={() => goTo(1)}>
                <ArrowLeft aria-hidden className="h-4 w-4" />
                Back
              </Button>
              <Button type="button" onClick={handleContinueFromEdit}>
                Review
                <ArrowRight aria-hidden className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </section>
      ) : null}

      {/* Step 3: Review */}
      {draft.step === 3 && preview ? (
        <section aria-labelledby="step-3-heading" className="space-y-6">
          <div>
            <h2 id="step-3-heading" className="text-2xl font-semibold tracking-tight">
              Review before we generate the report
            </h2>
            <p className="mt-1 text-sm text-[var(--color-ink-muted)]">
              Deterministic preview using the same engine as the final report. Prices checked{" "}
              {catalog.pricingCheckedAt} ({catalog.pricingVersion}).
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                label: "Current monthly",
                value: formatUsdFromMicroUsd(preview.totalCurrentMonthlyMicroUsd),
              },
              {
                label: "Optimised monthly",
                value: formatUsdFromMicroUsd(preview.totalOptimizedMonthlyMicroUsd),
              },
              {
                label: "Monthly savings",
                value: formatUsdFromMicroUsd(preview.totalMonthlySavingsMicroUsd),
              },
              {
                label: "Annual savings",
                value: formatUsdFromMicroUsd(preview.annualSavingsMicroUsd),
              },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-lg border border-[var(--color-line)] bg-white p-4"
              >
                <p className="text-xs font-medium uppercase tracking-wide text-[var(--color-ink-muted)]">
                  {item.label}
                </p>
                <p className="tabular-nums mt-1 text-2xl font-semibold">{item.value}</p>
              </div>
            ))}
          </div>

          <div className="rounded-lg border border-[var(--color-line)] bg-white p-5">
            <h3 className="text-sm font-semibold">Workload lines</h3>
            <ul className="mt-3 divide-y divide-[var(--color-line)] text-sm">
              {preview.lines.map((line) => (
                <li
                  key={line.workload.id}
                  className="flex flex-wrap items-start justify-between gap-3 py-3"
                >
                  <div>
                    <p className="font-medium">
                      {line.workload.label || `Line ${line.workload.id.slice(0, 4)}`}:{" "}
                      {line.currentModel.displayName} →{" "}
                      {line.recommendedModel?.displayName ?? "no change"}
                    </p>
                    <p className="mt-0.5 text-xs text-[var(--color-ink-muted)]">
                      {line.workload.requestsPerMonth.toLocaleString("en-US")} req/mo ·{" "}
                      {line.workload.avgInputTokens.toLocaleString("en-US")} in /{" "}
                      {line.workload.avgOutputTokens.toLocaleString("en-US")} out tokens ·{" "}
                      {line.workload.taskType.replace(/_/g, " ")}
                    </p>
                  </div>
                  <p className="tabular-nums text-sm font-semibold text-[var(--color-accent)]">
                    saves {formatUsdFromMicroUsd(line.monthlySavingsMicroUsd)}/mo
                  </p>
                </li>
              ))}
            </ul>
          </div>

          {preview.issues.length > 0 ? (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-[var(--color-warn)]">
              <p className="font-semibold">Warnings</p>
              <ul className="mt-2 list-disc space-y-1 pl-5">
                {preview.issues.map((issue, i) => (
                  <li key={`${issue.code}-${i}`}>{issue.message}</li>
                ))}
              </ul>
            </div>
          ) : null}

          <details className="rounded-lg border border-[var(--color-line)] bg-white p-5">
            <summary className="cursor-pointer py-1 text-sm font-semibold">
              Assumptions used in this calculation
            </summary>
            <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-[var(--color-ink-muted)]">
              {preview.assumptions.map((assumption) => (
                <li key={assumption}>{assumption}</li>
              ))}
            </ul>
          </details>

          <div className="grid gap-4 rounded-lg border border-[var(--color-line)] bg-white p-5 sm:grid-cols-2">
            <Field label="Team size" htmlFor="team-size" optional>
              <Input
                id="team-size"
                inputMode="numeric"
                value={draft.teamSize}
                placeholder="e.g. 12"
                onChange={(e) => setDraft((prev) => ({ ...prev, teamSize: e.target.value }))}
              />
            </Field>
            <Field label="Primary use case" htmlFor="primary-use-case" optional>
              <Input
                id="primary-use-case"
                value={draft.primaryUseCase}
                placeholder="e.g. Customer support"
                maxLength={80}
                onChange={(e) => setDraft((prev) => ({ ...prev, primaryUseCase: e.target.value }))}
              />
            </Field>
            <p className="text-xs text-[var(--color-ink-muted)] sm:col-span-2">
              Optional and never included in a public share link.
            </p>
          </div>

          {submitError ? (
            <p
              role="alert"
              className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-[var(--color-danger)]"
            >
              {submitError}
            </p>
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <Button type="button" variant="ghost" onClick={() => goTo(2)} disabled={submitting}>
              <ArrowLeft aria-hidden className="h-4 w-4" />
              Edit lines
            </Button>
            <Button
              type="button"
              size="lg"
              onClick={handleGenerate}
              disabled={submitting || !allValid}
            >
              {submitting ? "Generating report…" : "Generate my full report"}
              <ArrowRight aria-hidden className="h-4 w-4" />
            </Button>
          </div>
        </section>
      ) : null}
    </div>
  );
}
