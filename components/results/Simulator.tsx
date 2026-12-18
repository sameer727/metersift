"use client";

import { useMemo, useState } from "react";

import { runAudit } from "@/lib/audit-engine";
import { formatUsdFromMicroUsd } from "@/lib/audit-engine/money";
import type { AssumptionOverrides, WorkloadInput } from "@/lib/audit-engine/types";

const BAND_COPY: Record<string, string> = {
  none: "No measurable savings at these settings.",
  low: "Under $50/month: already lean, no consultation pushed.",
  standard: "Standard savings band ($50–$1,000/month).",
  high: "High savings band (over $1,000/month): Meterline consultation offered.",
};

interface SimulatorProps {
  workloads: WorkloadInput[];
  assumptions?: AssumptionOverrides;
  baseline: {
    currentMicroUsd: number;
    optimizedMicroUsd: number;
    savingsMicroUsd: number;
  };
}

/**
 * Interactive "what if" panel. Re-runs the exact same deterministic cost engine
 * in the browser with different assumptions; it never mutates the saved report.
 */
export function Simulator({ workloads, assumptions, baseline }: SimulatorProps) {
  const [routingPercent, setRoutingPercent] = useState(() =>
    Math.min(100, Math.max(0, Math.round((assumptions?.routingShareBp ?? 4_000) / 100))),
  );
  const [committedEnabled, setCommittedEnabled] = useState(
    assumptions?.committedCapacityEnabled ?? true,
  );
  const [trafficMultiplier, setTrafficMultiplier] = useState(1);

  const simulated = useMemo(() => {
    const scaled = workloads.map((w) => ({
      ...w,
      requestsPerMonth: Math.max(0, Math.round(w.requestsPerMonth * trafficMultiplier)),
    }));
    return runAudit({
      currency: "USD",
      workloads: scaled,
      assumptions: {
        ...assumptions,
        routingShareBp: routingPercent * 100,
        committedCapacityEnabled: committedEnabled,
      },
    });
  }, [workloads, assumptions, routingPercent, committedEnabled, trafficMultiplier]);

  const usd = formatUsdFromMicroUsd;
  const deltaMicro = simulated.totalMonthlySavingsMicroUsd - baseline.savingsMicroUsd;
  const totalRequests = scaledRequests(workloads, trafficMultiplier);
  const routedLabel = routedCount(totalRequests, routingPercent);

  return (
    <section
      aria-labelledby="simulator-heading"
      className="rounded-xl border border-[var(--color-line)] bg-white p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="simulator-heading" className="text-xl font-semibold tracking-tight">
            What if? Test your own assumptions
          </h2>
          <p className="mt-1 max-w-2xl text-sm leading-relaxed text-[var(--color-ink-muted)]">
            Re-runs the same deterministic engine with different inputs. This sandbox changes only
            what you see here — your saved report and share link stay as generated.
          </p>
        </div>
        <span className="rounded-full border border-[var(--color-line)] px-3 py-1 text-xs text-[var(--color-ink-muted)]">
          Live estimate
        </span>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-[1fr_1fr]">
        <div className="space-y-4">
          <div>
            <label htmlFor="sim-routing" className="block text-sm font-semibold">
              Share of requests routed to a cheaper capable model: {routingPercent}%
            </label>
            <input
              id="sim-routing"
              type="range"
              min={0}
              max={100}
              step={5}
              value={routingPercent}
              onChange={(event) => setRoutingPercent(Number(event.target.value))}
              className="mt-2 h-6 w-full accent-[var(--color-accent)]"
            />
            <p className="mt-1 text-xs text-[var(--color-ink-muted)]">
              Applies only to workloads that are not &ldquo;must stay frontier&rdquo;. {routedLabel}
            </p>
          </div>

          <div>
            <label htmlFor="sim-traffic" className="block text-sm font-semibold">
              Traffic multiplier: {trafficMultiplier.toFixed(2)}×
            </label>
            <input
              id="sim-traffic"
              type="range"
              min={0.5}
              max={3}
              step={0.25}
              value={trafficMultiplier}
              onChange={(event) => setTrafficMultiplier(Number(event.target.value))}
              className="mt-2 h-6 w-full accent-[var(--color-accent)]"
            />
            <p className="mt-1 text-xs text-[var(--color-ink-muted)]">
              Scales monthly request volume on every line; token sizes stay the same.
            </p>
          </div>

          <label className="flex min-h-9 items-start gap-2.5 py-1.5 text-sm">
            <input
              type="checkbox"
              checked={committedEnabled}
              onChange={(event) => setCommittedEnabled(event.target.checked)}
              className="h-6 w-6 shrink-0 accent-[var(--color-accent)]"
            />
            <span>
              Include Meterline committed capacity (flat{" "}
              <span className="tabular-nums">
                {((assumptions?.committedCapacityDiscountBp ?? 2_000) / 100).toFixed(0)}%
              </span>{" "}
              off the remaining cost)
            </span>
          </label>
        </div>

        <div aria-live="polite">
          <dl className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-lg border border-[var(--color-line)] p-3">
              <dt className="text-xs text-[var(--color-ink-muted)]">Current spend</dt>
              <dd className="tabular-nums mt-1 text-xl font-semibold">
                {usd(simulated.totalCurrentMonthlyMicroUsd)}
              </dd>
            </div>
            <div className="rounded-lg border border-[var(--color-line)] p-3">
              <dt className="text-xs text-[var(--color-ink-muted)]">Optimised spend</dt>
              <dd className="tabular-nums mt-1 text-xl font-semibold">
                {usd(simulated.totalOptimizedMonthlyMicroUsd)}
              </dd>
            </div>
            <div className="rounded-lg border border-[var(--color-accent)] bg-[var(--color-accent-soft)] p-3">
              <dt className="text-xs text-[var(--color-accent)]">Monthly savings</dt>
              <dd className="tabular-nums mt-1 text-xl font-semibold text-[var(--color-accent)]">
                {usd(simulated.totalMonthlySavingsMicroUsd)}
              </dd>
            </div>
          </dl>
          <p className="mt-3 text-xs leading-relaxed text-[var(--color-ink-muted)]">
            {BAND_COPY[simulated.savingsBand] ?? ""}{" "}
            {deltaMicro === 0
              ? "Same savings as your saved report."
              : `${deltaMicro > 0 ? "+" : "−"}${usd(Math.abs(deltaMicro))}/mo versus your saved report.`}
          </p>
          <ul className="mt-3 space-y-1 text-xs text-[var(--color-ink-muted)]">
            {simulated.leverTotals.map((lever) => (
              <li key={lever.lever} className="flex justify-between gap-3">
                <span>{lever.lever.replaceAll("_", " ")}</span>
                <span className="tabular-nums">{usd(lever.monthlySavingsMicroUsd)}/mo</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

function scaledRequests(workloads: WorkloadInput[], multiplier: number): number {
  return workloads.reduce(
    (sum, w) => sum + Math.max(0, Math.round(w.requestsPerMonth * multiplier)),
    0,
  );
}

function routedCount(totalRequests: number, routingPercent: number): string {
  const routed = Math.round((totalRequests * routingPercent) / 100);
  return `${routed.toLocaleString("en-US")} of ${totalRequests.toLocaleString("en-US")} requests routed per month.`;
}
