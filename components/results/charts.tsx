const NEUTRAL = "#9aa39f";

function usd(value: number): string {
  return `$${value.toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
}

function barWidth(value: number, max: number): string {
  if (value <= 0 || max <= 0) return "0%";
  return `${Math.max(2, Math.min(100, (value / max) * 100))}%`;
}

/**
 * Two-bar monthly spend comparison. Pure HTML/CSS so the results page ships no
 * charting library, renders on the server and exposes the numbers as text.
 */
export function SpendComparisonChart({
  currentUsd,
  optimizedUsd,
}: {
  currentUsd: number;
  optimizedUsd: number;
}) {
  const max = Math.max(currentUsd, optimizedUsd, 0.01);
  const rows = [
    { label: "Today (list price)", value: currentUsd, color: NEUTRAL },
    { label: "Optimised", value: optimizedUsd, color: "var(--color-accent)" },
  ];
  const savedPct = currentUsd > 0 ? ((currentUsd - optimizedUsd) / currentUsd) * 100 : 0;

  return (
    <div
      role="img"
      aria-label={`Monthly spend comparison: current ${usd(currentUsd)}, optimised ${usd(optimizedUsd)}`}
      className="mt-4 flex h-56 flex-col justify-center gap-4"
    >
      {rows.map((row) => (
        <div key={row.label}>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="font-medium">{row.label}</span>
            <span className="tabular-nums text-lg font-semibold">{usd(row.value)}</span>
          </div>
          <div className="mt-1.5 h-6 w-full overflow-hidden rounded bg-black/5">
            <div
              className="h-full rounded"
              style={{ width: barWidth(row.value, max), backgroundColor: row.color }}
            />
          </div>
        </div>
      ))}
      <p className="text-xs text-[var(--color-ink-muted)]">
        <span className="tabular-nums font-semibold text-[var(--color-accent)]">
          −{Math.max(0, savedPct).toFixed(0)}%
        </span>{" "}
        monthly spend after all levers
      </p>
    </div>
  );
}

const LEVER_LABELS: Record<string, string> = {
  downgrade: "Right-size model",
  prompt_caching: "Prompt caching",
  batch: "Batch pricing",
  routing: "Model routing",
  committed_capacity: "Committed capacity",
};

function leverLabel(key: string): string {
  return LEVER_LABELS[key] ?? key.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

/**
 * Horizontal bars showing each lever's marginal contribution to monthly savings.
 * Contributions are already non-overlapping (the engine applies levers in order).
 */
export function LeverContributionChart({
  levers,
}: {
  levers: Array<{ lever: string; monthlySavingsUsd: number }>;
}) {
  const data = levers
    .filter((l) => l.monthlySavingsUsd > 0)
    .map((l) => ({ label: leverLabel(l.lever), value: l.monthlySavingsUsd }));
  if (data.length === 0) {
    return (
      <p className="flex h-56 items-center justify-center text-sm text-[var(--color-ink-muted)]">
        No pricing lever produced measurable savings for this workload.
      </p>
    );
  }
  const max = Math.max(...data.map((d) => d.value), 0.01);
  const ariaLabel = `Monthly savings by lever — ${data.map((d) => `${d.label}: ${usd(d.value)} per month`).join("; ")}`;

  return (
    <div role="img" aria-label={ariaLabel} className="mt-4 flex h-56 flex-col justify-center gap-3">
      {data.map((d) => (
        <div
          key={d.label}
          className="grid grid-cols-[7.5rem_1fr_4.5rem] items-center gap-2 text-xs"
        >
          <span className="truncate font-medium" title={d.label}>
            {d.label}
          </span>
          <span className="h-4 overflow-hidden rounded bg-black/5">
            <span
              className="block h-full rounded bg-[var(--color-accent)]"
              style={{ width: barWidth(d.value, max) }}
            />
          </span>
          <span className="tabular-nums text-right font-semibold">{usd(d.value)}</span>
        </div>
      ))}
    </div>
  );
}
