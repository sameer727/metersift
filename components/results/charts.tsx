"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

const ACCENT = "#0e7a5f";
const NEUTRAL = "#9aa39f";

function usd(value: number): string {
  return `$${value.toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
}

export function SpendComparisonChart({
  currentUsd,
  optimizedUsd,
}: {
  currentUsd: number;
  optimizedUsd: number;
}) {
  const data = [
    { name: "Current", value: Math.round(currentUsd * 100) / 100, fill: NEUTRAL },
    { name: "Optimised", value: Math.round(optimizedUsd * 100) / 100, fill: ACCENT },
  ];
  return (
    <div
      role="img"
      aria-label={`Monthly spend comparison: current ${usd(currentUsd)}, optimised ${usd(optimizedUsd)}`}
      className="h-56 w-full"
    >
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e3dfd6" vertical={false} />
          <XAxis dataKey="name" tickLine={false} axisLine={false} fontSize={12} />
          <YAxis
            tickFormatter={(v: number) => usd(v)}
            tickLine={false}
            axisLine={false}
            fontSize={12}
            width={64}
          />
          <Tooltip
            formatter={(value) => [usd(Number(value)), "Monthly"]}
            contentStyle={{ borderRadius: 8, borderColor: "#e3dfd6", fontSize: 12 }}
          />
          <Bar dataKey="value" radius={[4, 4, 0, 0]} isAnimationActive={false}>
            {data.map((entry) => (
              <Cell key={entry.name} fill={entry.fill} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function LeverContributionChart({
  levers,
}: {
  levers: Array<{ lever: string; monthlySavingsUsd: number }>;
}) {
  const data = levers
    .filter((l) => l.monthlySavingsUsd > 0)
    .map((l) => ({
      name: l.lever.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
      value: Math.round(l.monthlySavingsUsd * 100) / 100,
    }));
  if (data.length === 0) {
    return (
      <p className="flex h-56 items-center justify-center text-sm text-[var(--color-ink-muted)]">
        No pricing lever produced measurable savings for this workload.
      </p>
    );
  }
  const label = data.map((d) => `${d.name}: ${usd(d.value)} per month`).join("; ");
  return (
    <div role="img" aria-label={`Monthly savings by lever — ${label}`} className="h-56 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 12, left: 4, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e3dfd6" horizontal={false} />
          <XAxis
            type="number"
            tickFormatter={(v: number) => usd(v)}
            tickLine={false}
            axisLine={false}
            fontSize={12}
          />
          <YAxis
            type="category"
            dataKey="name"
            width={120}
            tickLine={false}
            axisLine={false}
            fontSize={12}
          />
          <Tooltip
            formatter={(value) => [usd(Number(value)), "Monthly savings"]}
            contentStyle={{ borderRadius: 8, borderColor: "#e3dfd6", fontSize: 12 }}
          />
          <Bar dataKey="value" fill={ACCENT} radius={[0, 4, 4, 0]} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
