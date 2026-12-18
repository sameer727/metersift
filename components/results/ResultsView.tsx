"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, ArrowUpRight, ExternalLink, Info } from "lucide-react";

import { LeadForm } from "@/components/results/LeadForm";
import { LeverContributionChart, SpendComparisonChart } from "@/components/results/charts";
import { SharePanel } from "@/components/results/SharePanel";
import { Simulator } from "@/components/results/Simulator";
import { Badge } from "@/components/ui/field";
import { buttonClass } from "@/components/ui/button";
import { trackEvent } from "@/lib/analytics/client";
import { formatSavingsPercent } from "@/lib/format/percent";
import { formatUsdFromMicroUsd } from "@/lib/audit-engine/money";
import type {
  AssumptionOverrides,
  AuditResult,
  LeverKey,
  WorkloadInput,
} from "@/lib/audit-engine/types";
import { TASK_TYPE_LABELS } from "@/lib/pricing/types";

const LEVER_LABELS: Record<LeverKey, string> = {
  downgrade: "Right-size the model",
  prompt_caching: "Prompt caching",
  batch: "Batch pricing",
  routing: "Model routing",
  committed_capacity: "Meterline committed capacity",
};

interface ResultsViewProps {
  auditId: string;
  createdAt: string;
  result: AuditResult;
  consultationUrl: string | null;
  workloads: WorkloadInput[];
  assumptions?: AssumptionOverrides;
}

export function ResultsView({
  auditId,
  createdAt,
  result,
  consultationUrl,
  workloads,
  assumptions,
}: ResultsViewProps) {
  useEffect(() => {
    trackEvent("report_viewed", {
      savings_band: result.savingsBand,
      line_count: result.lines.length,
    });
    // Only once per mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const usd = formatUsdFromMicroUsd;
  const worstConfidence = result.lines.some((l) => l.confidence === "low")
    ? "low"
    : result.lines.some((l) => l.confidence === "medium")
      ? "medium"
      : "high";
  const sourceUrls = [...new Set(result.lines.flatMap((l) => l.sourceUrls))];

  return (
    <div className="space-y-10">
      {/* Headline */}
      <section aria-labelledby="headline-heading">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-[var(--color-ink-muted)]">
              LLM cost audit · generated{" "}
              {new Date(createdAt).toLocaleDateString("en-US", {
                year: "numeric",
                month: "short",
                day: "numeric",
              })}
            </p>
            <h1
              id="headline-heading"
              className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl"
            >
              {result.messaging.headline}
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge
              tone={
                worstConfidence === "high"
                  ? "accent"
                  : worstConfidence === "medium"
                    ? "warn"
                    : "danger"
              }
            >
              Confidence: {worstConfidence}
            </Badge>
            <Badge tone="muted">Prices checked {result.pricingCheckedAt}</Badge>
          </div>
        </div>

        <dl className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-lg border border-[var(--color-line)] bg-white p-5">
            <dt className="text-xs font-medium uppercase tracking-wide text-[var(--color-ink-muted)]">
              Current monthly spend
            </dt>
            <dd className="tabular-nums mt-1.5 text-3xl font-semibold">
              {usd(result.totalCurrentMonthlyMicroUsd)}
            </dd>
          </div>
          <div className="rounded-lg border border-[var(--color-line)] bg-white p-5">
            <dt className="text-xs font-medium uppercase tracking-wide text-[var(--color-ink-muted)]">
              Optimised monthly spend
            </dt>
            <dd className="tabular-nums mt-1.5 text-3xl font-semibold">
              {usd(result.totalOptimizedMonthlyMicroUsd)}
            </dd>
          </div>
          <div className="rounded-lg border border-[var(--color-accent)] bg-[var(--color-accent-soft)] p-5">
            <dt className="text-xs font-medium uppercase tracking-wide text-[var(--color-accent)]">
              Potential monthly savings
            </dt>
            <dd className="tabular-nums mt-1.5 text-3xl font-semibold text-[var(--color-accent)]">
              {usd(result.totalMonthlySavingsMicroUsd)}
              <span className="mt-1 block text-xs font-medium text-[var(--color-accent)]">
                {formatSavingsPercent(
                  result.totalMonthlySavingsMicroUsd,
                  result.totalCurrentMonthlyMicroUsd,
                ) ?? "—"}
                % of current spend
              </span>
            </dd>
          </div>
          <div className="rounded-lg border border-[var(--color-line)] bg-white p-5">
            <dt className="text-xs font-medium uppercase tracking-wide text-[var(--color-ink-muted)]">
              Annualised savings
            </dt>
            <dd className="tabular-nums mt-1.5 text-3xl font-semibold">
              {usd(result.annualSavingsMicroUsd)}
              <span className="mt-1 block text-xs font-normal text-[var(--color-ink-muted)]">
                Monthly × 12 at current volumes
              </span>
            </dd>
          </div>
        </dl>
      </section>

      {/* Charts */}
      {result.lines.length > 0 ? (
        <section aria-labelledby="charts-heading" className="grid gap-4 lg:grid-cols-2">
          <h2 id="charts-heading" className="sr-only">
            Spend and lever charts
          </h2>
          <div className="rounded-lg border border-[var(--color-line)] bg-white p-5">
            <h3 className="text-sm font-semibold">Current vs optimised monthly spend</h3>
            <p className="mt-0.5 text-xs text-[var(--color-ink-muted)]">
              Optimised includes all levers listed below, including the 20% committed-capacity
              assumption.
            </p>
            <SpendComparisonChart
              currentUsd={result.totalCurrentMonthlyMicroUsd / 1_000_000}
              optimizedUsd={result.totalOptimizedMonthlyMicroUsd / 1_000_000}
            />
          </div>
          <div className="rounded-lg border border-[var(--color-line)] bg-white p-5">
            <h3 className="text-sm font-semibold">How much each lever contributes</h3>
            <p className="mt-0.5 text-xs text-[var(--color-ink-muted)]">
              Levers are applied in order on the remaining cost, so these add up to total savings.
            </p>
            <LeverContributionChart
              levers={result.leverTotals.map((l) => ({
                lever: l.lever,
                monthlySavingsUsd: l.monthlySavingsMicroUsd / 1_000_000,
              }))}
            />
          </div>
        </section>
      ) : null}

      {/* Interactive simulator */}
      {workloads.length > 0 ? (
        <Simulator
          workloads={workloads}
          assumptions={assumptions}
          baseline={{
            currentMicroUsd: result.totalCurrentMonthlyMicroUsd,
            optimizedMicroUsd: result.totalOptimizedMonthlyMicroUsd,
            savingsMicroUsd: result.totalMonthlySavingsMicroUsd,
          }}
        />
      ) : null}

      {/* Per-line breakdown */}
      {result.lines.length > 0 ? (
        <section aria-labelledby="lines-heading" className="space-y-4">
          <div>
            <h2 id="lines-heading" className="text-2xl font-semibold tracking-tight">
              Workload-by-workload breakdown
            </h2>
            <p className="mt-1 text-sm text-[var(--color-ink-muted)]">
              Each recommendation is the cheapest option that meets your quality bar, with the
              one-sentence reason and the trade-offs.
            </p>
          </div>

          {result.lines.map((line, index) => (
            <article
              key={line.workload.id}
              className="rounded-xl border border-[var(--color-line)] bg-white p-5 sm:p-6"
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="font-mono text-xs font-semibold text-[var(--color-accent)]">
                    LINE {String(index + 1).padStart(2, "0")} ·{" "}
                    {TASK_TYPE_LABELS[line.workload.taskType].toUpperCase()}
                  </p>
                  <h3 className="mt-1 text-xl font-semibold">
                    {line.currentModel.displayName}
                    {line.recommendedModel &&
                    line.recommendedModel.modelId !== line.currentModel.modelId ? (
                      <>
                        <span className="mx-2 text-[var(--color-ink-muted)]">→</span>
                        {line.recommendedModel.displayName}
                      </>
                    ) : (
                      <span className="ml-2 align-middle text-sm font-normal text-[var(--color-ink-muted)]">
                        (keep)
                      </span>
                    )}
                  </h3>
                  <p className="mt-1 text-sm text-[var(--color-ink-muted)]">
                    {line.workload.requestsPerMonth.toLocaleString("en-US")} req/mo ·{" "}
                    {line.workload.avgInputTokens.toLocaleString("en-US")} input +{" "}
                    {line.workload.avgOutputTokens.toLocaleString("en-US")} output tokens ·{" "}
                    {(line.workload.repeatedPrefixBp / 100).toFixed(0)}% repeated prefix ·{" "}
                    {(line.workload.batchableBp / 100).toFixed(0)}% batchable
                  </p>
                </div>
                <div className="text-right">
                  <p className="tabular-nums text-2xl font-semibold text-[var(--color-accent)]">
                    {usd(line.monthlySavingsMicroUsd)}
                    <span className="text-sm font-medium">/mo</span>
                  </p>
                  <p className="tabular-nums text-xs text-[var(--color-ink-muted)]">
                    {usd(line.currentMonthlyMicroUsd)} → {usd(line.optimizedMonthlyMicroUsd)} ·{" "}
                    {formatSavingsPercent(
                      line.monthlySavingsMicroUsd,
                      line.currentMonthlyMicroUsd,
                    ) ?? "—"}
                    % lower
                  </p>
                </div>
              </div>

              {line.issues.length > 0 ? (
                <div className="mt-4 space-y-2">
                  {line.issues.map((issue, i) => (
                    <p
                      key={`${issue.code}-${i}`}
                      className="flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs leading-relaxed text-[var(--color-warn)]"
                    >
                      <AlertTriangle aria-hidden className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      {issue.message}
                    </p>
                  ))}
                </div>
              ) : null}

              <div className="mt-5 grid gap-6 lg:grid-cols-[1.05fr_0.95fr]">
                <div>
                  <h4 className="text-xs font-semibold uppercase tracking-wide text-[var(--color-ink-muted)]">
                    What changes and why
                  </h4>
                  <ul className="mt-2 space-y-2.5">
                    {line.levers.map((lever) => (
                      <li
                        key={lever.lever}
                        className="rounded-md border border-[var(--color-line)] p-3"
                      >
                        <div className="flex items-center justify-between gap-3">
                          <span className="text-sm font-semibold">{LEVER_LABELS[lever.lever]}</span>
                          <span
                            className={`tabular-nums text-sm font-semibold ${
                              lever.eligible && lever.monthlySavingsMicroUsd > 0
                                ? "text-[var(--color-accent)]"
                                : "text-[var(--color-ink-muted)]"
                            }`}
                          >
                            {lever.eligible && lever.monthlySavingsMicroUsd > 0
                              ? `+${usd(lever.monthlySavingsMicroUsd)}/mo`
                              : "No saving"}
                          </span>
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-[var(--color-ink-muted)]">
                          {lever.note}
                        </p>
                      </li>
                    ))}
                  </ul>
                  {line.confidence !== "high" ? (
                    <p className="mt-3 flex items-start gap-2 text-xs leading-relaxed text-[var(--color-warn)]">
                      <Info aria-hidden className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      Confidence is {line.confidence}:{" "}
                      {line.confidence === "low"
                        ? "pricing is stale — re-check sources before switching."
                        : "one of the models has no verified context window."}
                    </p>
                  ) : null}
                </div>

                <div>
                  <h4 className="text-xs font-semibold uppercase tracking-wide text-[var(--color-ink-muted)]">
                    Top 3 options that meet your quality bar
                  </h4>
                  <div className="mt-2 overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-[var(--color-line)] text-[var(--color-ink-muted)]">
                          <th scope="col" className="py-2 pr-3 font-medium">
                            Model
                          </th>
                          <th scope="col" className="py-2 pr-3 font-medium">
                            Quality
                          </th>
                          <th scope="col" className="py-2 pr-3 text-right font-medium">
                            Monthly list
                          </th>
                          <th scope="col" className="py-2 font-medium">
                            Trade-off
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {line.topAlternatives.map((alt) => (
                          <tr
                            key={alt.modelId}
                            className="border-b border-[var(--color-line)] align-top last:border-0"
                          >
                            <td className="py-2 pr-3">
                              <span className="font-medium">{alt.displayName}</span>
                              <span className="block text-[11px] text-[var(--color-ink-muted)]">
                                {alt.provider} · {alt.providerTier}
                              </span>
                            </td>
                            <td className="py-2 pr-3 capitalize">{alt.qualityLevel}</td>
                            <td className="tabular-nums py-2 pr-3 text-right">
                              {usd(alt.standardMonthlyMicroUsd)}
                            </td>
                            <td className="py-2 text-[var(--color-ink-muted)]">{alt.tradeoff}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <p className="mt-2 text-[11px] leading-relaxed text-[var(--color-ink-muted)]">
                    Current model {line.currentModel.displayName} costs{" "}
                    {usd(line.currentMonthlyMicroUsd)}/month at list price.
                    {line.assumptions[0] ? ` ${line.assumptions[0]}` : ""}
                  </p>
                  <p className="mt-1 text-[11px] leading-relaxed text-[var(--color-ink-muted)]">
                    Quality levels are documented placements per task type, not benchmark or latency
                    claims. A cheaper model can be slower or answer differently — validate on your
                    own test set before switching. See the{" "}
                    <Link href="/methodology" className="underline underline-offset-2">
                      methodology
                    </Link>
                    .
                  </p>
                </div>
              </div>
            </article>
          ))}
        </section>
      ) : (
        <section className="rounded-lg border border-[var(--color-line)] bg-white p-6 text-sm text-[var(--color-ink-muted)]">
          No workload lines were processed for this audit. Unknown or invalid lines are skipped
          rather than guessed — create a new audit with a model from the catalog.
        </section>
      )}

      {/* Threshold-specific CTA */}
      {result.savingsBand === "high" ? (
        <section
          aria-labelledby="meterline-heading"
          className="rounded-xl bg-[var(--color-ink)] p-6 text-white sm:p-8"
        >
          <p className="text-xs font-semibold uppercase tracking-widest text-white/60">Meterline</p>
          <h2 id="meterline-heading" className="mt-2 text-2xl font-semibold tracking-tight">
            You are leaving {usd(result.totalMonthlySavingsMicroUsd)}/month on the table. Meterline
            can capture more of it.
          </h2>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-white/70">
            This report already assumes a flat 20% committed-capacity discount. Meterline sells
            committed-use LLM API capacity at a discount for teams with large, steady workloads — a
            call is the fastest way to see what your actual volume would qualify for.
          </p>
          <div className="mt-5">
            {consultationUrl ? (
              <a
                href={consultationUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => trackEvent("consultation_clicked")}
                className="inline-flex h-11 items-center rounded-md bg-white px-5 text-sm font-semibold text-[var(--color-ink)] transition hover:bg-white/90"
              >
                Book a Meterline consultation
                <ArrowUpRight aria-hidden className="ml-2 h-4 w-4" />
              </a>
            ) : (
              <p className="text-sm text-white/70">
                Consultation booking is not configured on this deployment (set{" "}
                <code className="rounded bg-white/10 px-1.5 py-0.5">
                  NEXT_PUBLIC_CONSULTATION_URL
                </code>
                ). Save the report by email below and a link can be added without changing results.
              </p>
            )}
          </div>
        </section>
      ) : (
        <section className="rounded-lg border border-[var(--color-line)] bg-white p-6">
          <h2 className="text-lg font-semibold">
            {result.savingsBand === "standard"
              ? "A credible saving, without inflated claims"
              : "Your setup is already lean"}
          </h2>
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[var(--color-ink-muted)]">
            {result.savingsBand === "standard"
              ? `About ${usd(result.totalMonthlySavingsMicroUsd)}/month is realistically recoverable with the changes above. We only surface Meterline for workloads where committed capacity makes a material difference.`
              : `We found under $50/month of defensible savings, so we will not push a sales call. Leave your email and we will tell you when a provider changes a price that affects your stack.`}
          </p>
        </section>
      )}

      {/* Lead capture (always after results, never gating) */}
      <LeadForm auditId={auditId} band={result.savingsBand} />

      {/* Share */}
      <SharePanel auditId={auditId} />

      {/* Assumptions, limitations and sources */}
      <section
        aria-labelledby="assumptions-heading"
        className="rounded-lg border border-[var(--color-line)] bg-white p-5 sm:p-6"
      >
        <h2 id="assumptions-heading" className="text-lg font-semibold">
          Assumptions, limitations and sources
        </h2>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-[var(--color-ink-muted)]">
          {result.assumptions.map((assumption) => (
            <li key={assumption}>{assumption}</li>
          ))}
        </ul>
        {result.issues.length > 0 ? (
          <div className="mt-4 rounded-md border border-amber-200 bg-amber-50 p-3 text-xs leading-relaxed text-[var(--color-warn)]">
            <p className="font-semibold">Notes on this audit</p>
            <ul className="mt-1 list-disc space-y-1 pl-4">
              {result.issues.map((issue, i) => (
                <li key={`${issue.code}-${i}`}>{issue.message}</li>
              ))}
            </ul>
          </div>
        ) : null}
        <div className="mt-4">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--color-ink-muted)]">
            Pricing sources
          </h3>
          <ul className="mt-2 space-y-1 text-xs">
            {sourceUrls.map((url) => (
              <li key={url}>
                <a
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-6 items-center gap-1 py-1 text-[var(--color-accent)] underline-offset-2 hover:underline"
                >
                  {url.replace(/^https?:\/\//, "")}
                  <ExternalLink aria-hidden className="h-3 w-3" />
                </a>
              </li>
            ))}
          </ul>
        </div>
        <p className="mt-4 text-xs leading-relaxed text-[var(--color-ink-muted)]">
          Estimates use official list prices and fixed, documented assumptions. They are not an
          invoice and not a guarantee. Read the full method on the{" "}
          <Link className="underline" href="/methodology">
            methodology page
          </Link>
          . Pricing catalog {result.pricingVersion}.
        </p>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <Link href="/audit" className={buttonClass("primary", "lg")}>
          Run another audit
        </Link>
        <p className="text-xs text-[var(--color-ink-muted)]">
          Bookmark this page: it is your private report link. Do not share it publicly — use the
          sanitized public link above instead.
        </p>
      </div>
    </div>
  );
}
