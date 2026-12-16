import Link from "next/link";

import { formatUsdFromMicroUsd } from "@/lib/audit-engine/money";
import { PRICING_CATALOG } from "@/lib/pricing/catalog";
import { PROVIDER_IDS, PROVIDER_NAMES } from "@/lib/pricing/types";

const SAMPLE_LINE = {
  requestsPerMonth: 500_000,
  avgInputTokens: 2_000,
  avgOutputTokens: 500,
};

export default function HomePage() {
  return (
    <div className="min-h-screen">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5 sm:px-8">
        <span className="text-lg font-semibold tracking-tight">MeterSift</span>
        <nav
          aria-label="Primary"
          className="flex items-center gap-5 text-sm text-[var(--color-ink-muted)]"
        >
          <span className="hidden sm:inline">by Meterline</span>
          <Link className="font-medium text-[var(--color-ink)] hover:underline" href="/audit">
            Start a free audit
          </Link>
        </nav>
      </header>

      <main id="main" className="mx-auto max-w-6xl px-5 pb-24 pt-10 sm:px-8 sm:pt-16">
        <section className="max-w-3xl">
          <p className="mb-4 inline-block rounded-full border border-[var(--color-line)] bg-white px-3 py-1 text-xs font-medium text-[var(--color-ink-muted)]">
            Free · No login · Deterministic pricing math
          </p>
          <h1 className="text-4xl font-semibold leading-tight tracking-tight sm:text-5xl">
            Find out what your LLM APIs should cost.
          </h1>
          <p className="mt-5 max-w-2xl text-lg leading-relaxed text-[var(--color-ink-muted)]">
            Describe your workloads in plain English. See your current monthly spend, the cheaper
            models that still meet your quality bar, and which pricing levers you are leaving on the
            table.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-4">
            <Link
              href="/audit"
              className="inline-flex items-center rounded-md bg-[var(--color-accent)] px-5 py-3 text-sm font-semibold text-white transition hover:opacity-90"
            >
              Audit my LLM spend
            </Link>
            <span className="text-sm text-[var(--color-ink-muted)]">
              Email is only requested after you see your results.
            </span>
          </div>
        </section>

        <section aria-labelledby="catalog-heading" className="mt-16">
          <h2
            id="catalog-heading"
            className="text-sm font-semibold uppercase tracking-wide text-[var(--color-ink-muted)]"
          >
            Sourced pricing in the catalog today
          </h2>
          <p className="mt-2 text-sm text-[var(--color-ink-muted)]">
            {PRICING_CATALOG.length} models across {PROVIDER_IDS.length} providers, verified against
            official pricing pages. Example math shown below is labelled and illustrative only.
          </p>
          <ul className="mt-5 flex flex-wrap gap-2">
            {PROVIDER_IDS.map((provider) => (
              <li
                key={provider}
                className="rounded-full border border-[var(--color-line)] bg-white px-3 py-1 text-sm"
              >
                {PROVIDER_NAMES[provider]}
              </li>
            ))}
          </ul>
        </section>

        <section
          aria-labelledby="example-heading"
          className="mt-12 rounded-lg border border-[var(--color-line)] bg-white p-6 sm:p-8"
        >
          <h2 id="example-heading" className="text-lg font-semibold">
            Illustrative example input
          </h2>
          <p className="mt-1 text-sm text-[var(--color-ink-muted)]">
            Sample workload, not a customer result:{" "}
            {SAMPLE_LINE.requestsPerMonth.toLocaleString("en-US")} requests/month ×{" "}
            {SAMPLE_LINE.avgInputTokens.toLocaleString("en-US")} input tokens +{" "}
            {SAMPLE_LINE.avgOutputTokens.toLocaleString("en-US")} output tokens on GPT-6.3 Astra at
            list price.
          </p>
          <p className="tabular-nums mt-4 text-2xl font-semibold">
            {formatUsdFromMicroUsd(18_000 * 1_000_000)} / month
          </p>
          <p className="mt-1 text-sm text-[var(--color-ink-muted)]">
            At list price before any optimisations. Run the audit to see the lever-by-lever
            breakdown.
          </p>
        </section>
      </main>

      <footer className="border-t border-[var(--color-line)]">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-5 py-8 text-sm text-[var(--color-ink-muted)] sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <p>
            MeterSift is a free tool from Meterline (fictional company for a take-home assignment).
          </p>
          <p>Prices verified 2026-12-16 from official vendor pages.</p>
        </div>
      </footer>
    </div>
  );
}
