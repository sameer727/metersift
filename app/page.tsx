import Link from "next/link";
import { ArrowRight, CheckCircle2, ShieldCheck, Sparkles } from "lucide-react";

import { SiteFooter, SiteHeader } from "@/components/site-chrome";
import { buttonClass } from "@/components/ui/button";
import { Badge } from "@/components/ui/field";
import { runAudit } from "@/lib/audit-engine";
import { formatUsdFromMicroUsd } from "@/lib/audit-engine/money";
import { listProviders, PRICING_CATALOG } from "@/lib/pricing/catalog";
import { PROVIDER_NAMES } from "@/lib/pricing/types";

export const dynamic = "force-static";

function exampleResult() {
  return runAudit({
    currency: "USD",
    workloads: [
      {
        id: "support-bot",
        provider: "openai",
        modelId: "gpt-6.3-astra",
        requestsPerMonth: 500_000,
        avgInputTokens: 2_000,
        avgOutputTokens: 500,
        taskType: "classification_extraction",
        qualityRequirement: "cheapest_that_works",
        repeatedPrefixBp: 4_000,
        batchableBp: 3_000,
      },
    ],
  });
}

const FAQS = [
  {
    q: "Is my data stored?",
    a: "Your workload inputs and the calculated report are stored so your report link keeps working (180 days by default). Your email, if you give it, is stored only to send the report link. The public share link is a separate, sanitized snapshot that never includes your email, company name or workload labels.",
  },
  {
    q: "How accurate is this?",
    a: "Every cost is computed deterministically from official vendor list prices checked on 2026-12-16, using a fixed order of levers so nothing is double-counted. It is an estimate, not an invoice: taxes, negotiated discounts, and pricing tiers not modelled (such as DeepSeek off-peak discounts, priority tiers or long-context rates) can move the real bill. Each model in the report links to its pricing source.",
  },
  {
    q: "How does the plain-English parser work?",
    a: "An LLM converts your description into structured workload lines. Every field it had to guess is marked as inferred for you to review and edit before any cost is calculated. If the parser fails or times out, the manual form works exactly the same.",
  },
  {
    q: "Do I need to log in?",
    a: "No. There is no account. Each report has a private link that only someone holding the link can open. Sharing creates a separate public link that contains only the sanitized report.",
  },
  {
    q: "Is this really free?",
    a: "Yes. The audit is free. Meterline sells committed-use LLM capacity, so if your workload shows large savings we may offer a consultation about capturing more of them. If your setup is already lean, we say so instead of inventing savings.",
  },
];

export default function HomePage() {
  const sample = exampleResult();
  const providers = listProviders();

  return (
    <div className="min-h-screen">
      <SiteHeader />

      <main id="main">
        {/* Hero */}
        <section className="border-b border-[var(--color-line)]">
          <div className="mx-auto grid max-w-6xl gap-12 px-5 pb-16 pt-14 sm:px-8 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:pt-20">
            <div>
              <p className="inline-flex items-center gap-2 rounded-full border border-[var(--color-line)] bg-white px-3 py-1 text-xs font-medium text-[var(--color-ink-muted)]">
                <Sparkles aria-hidden className="h-3.5 w-3.5 text-[var(--color-accent)]" />
                Free · No login · Deterministic pricing math
              </p>
              <h1 className="mt-5 text-balance text-4xl font-semibold leading-[1.08] tracking-tight sm:text-5xl lg:text-6xl">
                Cut your LLM bill without cutting capability.
              </h1>
              <p className="mt-5 max-w-xl text-lg leading-relaxed text-[var(--color-ink-muted)]">
                Describe your AI workloads in plain English. See what they cost today, which cheaper
                models still fit, and what you could save.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link href="/audit" className={buttonClass("primary", "lg")}>
                  Audit my LLM spend
                  <ArrowRight aria-hidden className="h-4 w-4" />
                </Link>
                <Link href="/example" className={buttonClass("outline", "lg")}>
                  See an example report
                </Link>
              </div>
              <p className="mt-4 text-sm text-[var(--color-ink-muted)]">
                No email needed to see your results. {PRICING_CATALOG.length} models ·{" "}
                {providers.length} providers · prices checked 2026-12-16.
              </p>
            </div>

            {/* Illustrative report preview */}
            <aside
              aria-label="Illustrative report preview"
              className="rounded-xl border border-[var(--color-line)] bg-white p-6 shadow-[0_1px_0_rgba(0,0,0,0.03)] sm:p-7"
            >
              <div className="flex items-center justify-between gap-3">
                <p className="text-xs font-semibold uppercase tracking-widest text-[var(--color-ink-muted)]">
                  Sample report preview
                </p>
                <Badge tone="warn">Illustrative data</Badge>
              </div>
              <p className="mt-4 text-sm leading-relaxed text-[var(--color-ink-muted)]">
                Example: 500,000 requests/month × 2,000 input + 500 output tokens, currently on
                GPT-6.3 Astra at list price.
              </p>
              <dl className="mt-5 grid grid-cols-2 gap-4">
                <div>
                  <dt className="text-xs font-medium uppercase tracking-wide text-[var(--color-ink-muted)]">
                    Current monthly
                  </dt>
                  <dd className="tabular-nums mt-1 text-2xl font-semibold">
                    {formatUsdFromMicroUsd(sample.totalCurrentMonthlyMicroUsd)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium uppercase tracking-wide text-[var(--color-ink-muted)]">
                    Estimated annual savings
                  </dt>
                  <dd className="tabular-nums mt-1 text-2xl font-semibold text-[var(--color-accent)]">
                    {formatUsdFromMicroUsd(sample.annualSavingsMicroUsd)}
                  </dd>
                </div>
              </dl>
              <div className="mt-5 space-y-2.5">
                {sample.leverTotals
                  .filter((l) => l.monthlySavingsMicroUsd > 0)
                  .map((lever) => {
                    const pct = Math.max(
                      4,
                      Math.round(
                        (lever.monthlySavingsMicroUsd /
                          Math.max(1, sample.totalCurrentMonthlyMicroUsd)) *
                          100,
                      ),
                    );
                    return (
                      <div key={lever.lever}>
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium capitalize text-[var(--color-ink)]">
                            {lever.lever.replace(/_/g, " ")}
                          </span>
                          <span className="tabular-nums text-[var(--color-ink-muted)]">
                            {formatUsdFromMicroUsd(lever.monthlySavingsMicroUsd)}/mo
                          </span>
                        </div>
                        <div className="mt-1 h-1.5 rounded-full bg-black/5">
                          <div
                            className="h-1.5 rounded-full bg-[var(--color-accent)]"
                            style={{ width: `${Math.min(100, pct)}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
              </div>
              <p className="mt-5 text-xs leading-relaxed text-[var(--color-ink-muted)]">
                This is a computed example, not a customer result. Numbers update from your own
                workload when you run an audit.
              </p>
            </aside>
          </div>
        </section>

        {/* Providers */}
        <section
          aria-labelledby="providers-heading"
          className="border-b border-[var(--color-line)] bg-white/60"
        >
          <div className="mx-auto max-w-6xl px-5 py-10 sm:px-8">
            <h2
              id="providers-heading"
              className="text-xs font-semibold uppercase tracking-widest text-[var(--color-ink-muted)]"
            >
              Sourced pricing across the models teams actually run
            </h2>
            <ul className="mt-4 flex flex-wrap gap-2">
              {providers.map((provider) => (
                <li
                  key={provider}
                  className="rounded-full border border-[var(--color-line)] bg-white px-3 py-1.5 text-sm font-medium"
                >
                  {PROVIDER_NAMES[provider]}
                </li>
              ))}
            </ul>
            <p className="mt-4 max-w-2xl text-sm leading-relaxed text-[var(--color-ink-muted)]">
              Flagship, mid-tier and smallest models per provider, with prompt-caching and batch
              prices where the vendor publishes them. Every number links to its official pricing
              page in the{" "}
              <Link className="underline hover:text-[var(--color-ink)]" href="/methodology">
                methodology
              </Link>
              .
            </p>
          </div>
        </section>

        {/* Three steps */}
        <section aria-labelledby="steps-heading" className="mx-auto max-w-6xl px-5 py-16 sm:px-8">
          <h2 id="steps-heading" className="text-3xl font-semibold tracking-tight">
            From vague bill to a defensible plan in three steps.
          </h2>
          <ol className="mt-8 grid gap-6 md:grid-cols-3">
            {[
              {
                n: "01",
                title: "Describe your workloads",
                body: "Type a sentence per job — model, volume, prompt size, whether requests can wait. The parser fills the form and marks anything it had to guess.",
              },
              {
                n: "02",
                title: "Review and correct",
                body: "Every extracted field is editable before any cost is calculated. Nothing is priced until you confirm the workload lines.",
              },
              {
                n: "03",
                title: "Get a sourced report",
                body: "Current vs optimised spend, the lever behind each dollar, top-three model options per line, and a shareable link.",
              },
            ].map((step) => (
              <li
                key={step.n}
                className="rounded-lg border border-[var(--color-line)] bg-white p-6"
              >
                <p className="font-mono text-xs font-semibold text-[var(--color-accent)]">
                  {step.n}
                </p>
                <h3 className="mt-3 text-lg font-semibold">{step.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[var(--color-ink-muted)]">
                  {step.body}
                </p>
              </li>
            ))}
          </ol>
        </section>

        {/* Recommendations explained */}
        <section
          aria-labelledby="levers-heading"
          className="border-y border-[var(--color-line)] bg-white/60"
        >
          <div className="mx-auto max-w-6xl px-5 py-16 sm:px-8">
            <div className="max-w-2xl">
              <h2 id="levers-heading" className="text-3xl font-semibold tracking-tight">
                Four pricing levers, applied in a fixed order so savings never double-count.
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[var(--color-ink-muted)]">
                Each lever is calculated on the cost that remains after the previous one. Caching
                savings are priced on the model recommended, not on the model you are leaving.
              </p>
            </div>
            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[
                {
                  title: "Right-size the model",
                  body: "Recommend the cheapest model whose quality tier meets your bar for that task type, and that fits your prompt context.",
                },
                {
                  title: "Cache the repeated prefix",
                  body: "Price the repeated system prompt or shared context at the provider's published cache-read and cache-write rates.",
                },
                {
                  title: "Batch what can wait",
                  body: "Apply the provider's published batch price to the share of requests that can wait up to 24 hours.",
                },
                {
                  title: "Route the easy requests",
                  body: "Send an assumed 40% of simple requests to the cheapest capable small model; keep the rest where they are.",
                },
              ].map((item) => (
                <div
                  key={item.title}
                  className="rounded-lg border border-[var(--color-line)] bg-white p-5"
                >
                  <CheckCircle2 aria-hidden className="h-5 w-5 text-[var(--color-accent)]" />
                  <h3 className="mt-3 text-base font-semibold">{item.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-[var(--color-ink-muted)]">
                    {item.body}
                  </p>
                </div>
              ))}
            </div>
            <p className="mt-6 text-sm leading-relaxed text-[var(--color-ink-muted)]">
              Then Meterline committed capacity is modelled as a flat 20% off the remaining list
              cost — clearly labelled as an assumption about Meterline&apos;s offer, not a quote.
            </p>
          </div>
        </section>

        {/* Privacy */}
        <section aria-labelledby="privacy-heading" className="mx-auto max-w-6xl px-5 py-16 sm:px-8">
          <div className="grid gap-8 lg:grid-cols-[0.9fr_1.1fr]">
            <div>
              <ShieldCheck aria-hidden className="h-6 w-6 text-[var(--color-accent)]" />
              <h2 id="privacy-heading" className="mt-3 text-3xl font-semibold tracking-tight">
                Useful before it asks who you are.
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[var(--color-ink-muted)]">
                Results are shown in full before any email field appears. There is no login, no
                tracking pixel and no sales gate on the numbers.
              </p>
              <Link
                href="/privacy"
                className="mt-4 inline-block py-1 text-sm font-semibold underline"
              >
                Read the privacy note
              </Link>
            </div>
            <ul className="space-y-3 text-sm leading-relaxed text-[var(--color-ink-muted)]">
              <li className="rounded-lg border border-[var(--color-line)] bg-white p-4">
                <strong className="text-[var(--color-ink)]">
                  Public share links are sanitized.
                </strong>{" "}
                They carry models, volumes and savings only — never your email, company name or
                workload labels.
              </li>
              <li className="rounded-lg border border-[var(--color-line)] bg-white p-4">
                <strong className="text-[var(--color-ink)]">AI is bounded.</strong> The parser has a
                2,000-character input limit, rate limiting per IP and a hard daily spend cap on the
                LLM key (default $5/day). When the cap is hit, the manual form takes over.
              </li>
              <li className="rounded-lg border border-[var(--color-line)] bg-white p-4">
                <strong className="text-[var(--color-ink)]">Math is never AI.</strong> Cost and
                recommendation numbers come from tested deterministic code with cited prices.
              </li>
            </ul>
          </div>
        </section>

        {/* FAQ */}
        <section
          aria-labelledby="faq-heading"
          className="border-t border-[var(--color-line)] bg-white/60"
        >
          <div className="mx-auto max-w-3xl px-5 py-16 sm:px-8">
            <h2 id="faq-heading" className="text-3xl font-semibold tracking-tight">
              Questions engineers ask first
            </h2>
            <div className="mt-6 divide-y divide-[var(--color-line)] rounded-lg border border-[var(--color-line)] bg-white">
              {FAQS.map((faq) => (
                <details key={faq.q} className="group px-5 py-4">
                  <summary className="cursor-pointer list-none text-base font-semibold marker:hidden">
                    <span className="flex items-center justify-between gap-4">
                      {faq.q}
                      <span
                        aria-hidden
                        className="text-[var(--color-ink-muted)] transition group-open:rotate-45"
                      >
                        +
                      </span>
                    </span>
                  </summary>
                  <p className="mt-3 text-sm leading-relaxed text-[var(--color-ink-muted)]">
                    {faq.a}
                  </p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* Secondary CTA */}
        <section className="mx-auto max-w-6xl px-5 py-16 sm:px-8">
          <div className="flex flex-col items-start justify-between gap-6 rounded-xl border border-[var(--color-line)] bg-[var(--color-ink)] p-8 text-white sm:flex-row sm:items-center">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight">
                See where your LLM budget goes.
              </h2>
              <p className="mt-2 max-w-xl text-sm leading-relaxed text-white/70">
                Two minutes, no login, and you can edit every number before anything is calculated.
              </p>
            </div>
            <Link
              href="/audit"
              className="inline-flex h-11 items-center justify-center rounded-md bg-white px-5 text-sm font-semibold text-[var(--color-ink)] transition hover:bg-white/90"
            >
              Run the free audit
              <ArrowRight aria-hidden className="ml-2 h-4 w-4" />
            </Link>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
