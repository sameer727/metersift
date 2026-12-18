import Link from "next/link";

import { buttonClass } from "@/components/ui/button";
import { Badge } from "@/components/ui/field";
import type { SanitizedPublicReport } from "@/lib/database/types";
import { formatSavingsPercentFromDollars } from "@/lib/format/percent";
import { TASK_TYPE_LABELS } from "@/lib/pricing/types";

function usd(value: number): string {
  return `$${value.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
}

const LEVER_LABELS: Record<string, string> = {
  downgrade: "Right-size the model",
  prompt_caching: "Prompt caching",
  batch: "Batch pricing",
  routing: "Model routing",
  committed_capacity: "Meterline committed capacity",
};

export function PublicReportView({
  report,
  demoBanner,
  headingLevel = "h1",
}: {
  report: SanitizedPublicReport;
  demoBanner?: string;
  /** The report headline is the page's only h1 on the public share page; on the
   * example page that role belongs to the page title, so drop it to h2. */
  headingLevel?: "h1" | "h2";
}) {
  const maxLever = Math.max(1, ...report.leverTotals.map((l) => l.monthlySavingsUsd));
  // Derived from the money on this record, not from the stored percentage, so a
  // report saved before the rounding fix still displays a truthful number.
  const savingsPercent = formatSavingsPercentFromDollars(
    report.totals.monthlySavingsUsd,
    report.totals.currentMonthlyUsd,
  );
  const Headline = headingLevel;

  return (
    <div className="space-y-10">
      {demoBanner ? (
        <p
          role="note"
          className="rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-[var(--color-warn)]"
        >
          {demoBanner}
        </p>
      ) : null}

      <section>
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="accent">Public report</Badge>
          <span className="text-xs text-[var(--color-ink-muted)]">
            Sanitized snapshot · prices checked {report.pricingCheckedAt} · {report.toolCount}{" "}
            provider
            {report.toolCount === 1 ? "" : "s"} audited
          </span>
        </div>
        <Headline className="mt-3 max-w-3xl text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">
          {report.headline}
        </Headline>

        <dl className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-lg border border-[var(--color-line)] bg-white p-5">
            <dt className="text-xs font-medium uppercase tracking-wide text-[var(--color-ink-muted)]">
              Current monthly
            </dt>
            <dd className="tabular-nums mt-1.5 text-2xl font-semibold">
              {usd(report.totals.currentMonthlyUsd)}
            </dd>
          </div>
          <div className="rounded-lg border border-[var(--color-line)] bg-white p-5">
            <dt className="text-xs font-medium uppercase tracking-wide text-[var(--color-ink-muted)]">
              Optimised monthly
            </dt>
            <dd className="tabular-nums mt-1.5 text-2xl font-semibold">
              {usd(report.totals.optimizedMonthlyUsd)}
            </dd>
          </div>
          <div className="rounded-lg border border-[var(--color-accent)] bg-[var(--color-accent-soft)] p-5">
            <dt className="text-xs font-medium uppercase tracking-wide text-[var(--color-accent)]">
              Monthly savings
            </dt>
            <dd className="tabular-nums mt-1.5 text-2xl font-semibold text-[var(--color-accent)]">
              {usd(report.totals.monthlySavingsUsd)}
              <span className="mt-0.5 block text-xs font-medium text-[var(--color-accent)]">
                {savingsPercent
                  ? `Up to ${savingsPercent}% lower (estimate)`
                  : "At current volumes"}
              </span>
            </dd>
          </div>
          <div className="rounded-lg border border-[var(--color-line)] bg-white p-5">
            <dt className="text-xs font-medium uppercase tracking-wide text-[var(--color-ink-muted)]">
              Annual savings (estimate)
            </dt>
            <dd className="tabular-nums mt-1.5 text-2xl font-semibold">
              {usd(report.totals.annualSavingsUsd)}
            </dd>
          </div>
        </dl>
      </section>

      {report.leverTotals.some((l) => l.monthlySavingsUsd > 0) ? (
        <section
          aria-labelledby="lever-heading"
          className="rounded-lg border border-[var(--color-line)] bg-white p-5 sm:p-6"
        >
          <h2 id="lever-heading" className="text-lg font-semibold">
            Where the savings come from
          </h2>
          <p className="mt-1 text-xs text-[var(--color-ink-muted)]">
            Levers are applied in order on the remaining cost so nothing is double-counted.
          </p>
          <ul className="mt-4 space-y-3">
            {report.leverTotals
              .filter((l) => l.monthlySavingsUsd > 0)
              .map((lever) => (
                <li key={lever.lever}>
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium">{LEVER_LABELS[lever.lever] ?? lever.lever}</span>
                    <span className="tabular-nums text-[var(--color-ink-muted)]">
                      {usd(lever.monthlySavingsUsd)}/mo
                    </span>
                  </div>
                  <div className="mt-1 h-2 rounded-full bg-black/5">
                    <div
                      className="h-2 rounded-full bg-[var(--color-accent)]"
                      style={{
                        width: `${Math.max(3, Math.round((lever.monthlySavingsUsd / maxLever) * 100))}%`,
                      }}
                    />
                  </div>
                </li>
              ))}
          </ul>
        </section>
      ) : null}

      <section aria-labelledby="public-lines-heading" className="space-y-4">
        <h2 id="public-lines-heading" className="text-2xl font-semibold tracking-tight">
          Workload breakdown
        </h2>
        {report.lines.map((line, index) => (
          <article
            key={`${line.label}-${index}`}
            className="rounded-xl border border-[var(--color-line)] bg-white p-5 sm:p-6"
          >
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="font-mono text-xs font-semibold text-[var(--color-accent)]">
                  {line.label.toUpperCase()} · {TASK_TYPE_LABELS[line.taskType].toUpperCase()}
                </p>
                <h3 className="mt-1 text-lg font-semibold">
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
                  {line.requestsPerMonth.toLocaleString("en-US")} req/mo ·{" "}
                  {line.avgInputTokens.toLocaleString("en-US")} input +{" "}
                  {line.avgOutputTokens.toLocaleString("en-US")} output tokens
                </p>
              </div>
              <div className="text-right">
                <p className="tabular-nums text-xl font-semibold text-[var(--color-accent)]">
                  {usd(line.monthlySavingsUsd)}/mo
                </p>
                <p className="tabular-nums text-xs text-[var(--color-ink-muted)]">
                  {usd(line.currentMonthlyUsd)} → {usd(line.optimizedMonthlyUsd)}
                </p>
              </div>
            </div>

            {line.topAlternatives.length > 0 ? (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[var(--color-line)] text-[var(--color-ink-muted)]">
                      <th scope="col" className="py-2 pr-3 font-medium">
                        Option
                      </th>
                      <th scope="col" className="py-2 pr-3 font-medium">
                        Quality
                      </th>
                      <th scope="col" className="py-2 text-right font-medium">
                        Monthly list
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {line.topAlternatives.map((alt) => (
                      <tr
                        key={alt.displayName}
                        className="border-b border-[var(--color-line)] last:border-0"
                      >
                        <td className="py-2 pr-3 font-medium">{alt.displayName}</td>
                        <td className="py-2 pr-3 capitalize">{alt.qualityLevel}</td>
                        <td className="tabular-nums py-2 text-right">
                          {usd(alt.standardMonthlyUsd)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : null}
          </article>
        ))}
      </section>

      <section className="rounded-lg border border-[var(--color-line)] bg-white p-5 sm:p-6">
        <h2 className="text-lg font-semibold">Assumptions and limitations</h2>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-[var(--color-ink-muted)]">
          {report.assumptions.map((assumption) => (
            <li key={assumption}>{assumption}</li>
          ))}
        </ul>
        <p className="mt-3 text-xs leading-relaxed text-[var(--color-ink-muted)]">
          Overall confidence: {report.overallConfidence}. This public page contains no email
          address, company name, workload label or private identifier — only models, volumes,
          savings and the assumptions behind them.
        </p>
      </section>

      <section className="flex flex-col items-start justify-between gap-4 rounded-xl border border-[var(--color-line)] bg-[var(--color-ink)] p-6 text-white sm:flex-row sm:items-center sm:p-8">
        <div>
          <h2 className="text-xl font-semibold tracking-tight">
            What would your LLM bill look like?
          </h2>
          <p className="mt-1 text-sm text-white/70">
            Run the free, no-login audit on your own workloads in about two minutes.
          </p>
        </div>
        <Link
          href="/audit"
          className={buttonClass(
            "primary",
            "lg",
            "bg-white text-[var(--color-ink)] hover:bg-white/90",
          )}
        >
          Audit my LLM spend
        </Link>
      </section>
    </div>
  );
}
