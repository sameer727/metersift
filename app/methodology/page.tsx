import type { Metadata } from "next";
import Link from "next/link";

import { SiteFooter, SiteHeader } from "@/components/site-chrome";
import {
  PRICING_CATALOG,
  PRICING_CATALOG_VERSION,
  PRICING_CHECKED_AT,
} from "@/lib/pricing/catalog";
import {
  PROVIDER_NAMES,
  QUALITY_LEVEL_RANK,
  TASK_TYPE_LABELS,
  TASK_TYPES,
} from "@/lib/pricing/types";

export const dynamic = "force-static";

export const metadata: Metadata = {
  title: "Methodology & pricing sources",
  description:
    "How MeterSift calculates LLM costs and savings deterministically, which assumptions it makes, and where every price comes from.",
};

function priceCell(microUsdPer1M: number | null): string {
  if (microUsdPer1M === null) return "n/a";
  return `$${(microUsdPer1M / 1_000_000).toLocaleString("en-US", { maximumFractionDigits: 4 })}`;
}

export default function MethodologyPage() {
  const sources = [...new Map(PRICING_CATALOG.map((m) => [m.sourceUrl, m])).values()];
  const modelCount = PRICING_CATALOG.length;
  const providerCount = new Set(PRICING_CATALOG.map((m) => m.provider)).size;

  return (
    <div className="min-h-screen">
      <SiteHeader compact />
      <main id="main" className="mx-auto max-w-3xl px-5 py-12 sm:px-8">
        <p className="text-xs font-semibold uppercase tracking-widest text-[var(--color-ink-muted)]">
          Methodology
        </p>
        <h1 className="mt-2 text-4xl font-semibold tracking-tight">How the numbers are made</h1>
        <p className="mt-4 text-base leading-relaxed text-[var(--color-ink-muted)]">
          MeterSift computes every cost and saving with deterministic, tested TypeScript code. An
          LLM is used only to turn a plain-English description into structured workload lines; it
          never produces a price, a cost or a savings figure. Catalog version{" "}
          <span className="font-mono">{PRICING_CATALOG_VERSION}</span>, prices checked{" "}
          {PRICING_CHECKED_AT}: {modelCount} models across {providerCount} providers.
        </p>

        <section className="mt-10 space-y-3">
          <h2 className="text-2xl font-semibold tracking-tight">Cost formula and precision</h2>
          <p className="text-sm leading-relaxed text-[var(--color-ink-muted)]">
            For each workload line:
          </p>
          <p className="rounded-md border border-[var(--color-line)] bg-white p-4 font-mono text-sm">
            monthly cost = (monthly input tokens ÷ 1,000,000 × input price) + (monthly output tokens
            ÷ 1,000,000 × output price)
          </p>
          <p className="text-sm leading-relaxed text-[var(--color-ink-muted)]">
            Monthly input tokens = requests per month × average input tokens per request (same for
            output). Prices are stored as integer micro-USD per 1M tokens (1 USD = 1,000,000
            micro-USD) and every component is computed in BigInt and rounded half-up once. No
            floating-point number enters the cost math, so sub-cent rates like $0.0048 per 1M tokens
            stay exact.
          </p>
        </section>

        <section className="mt-10 space-y-3">
          <h2 className="text-2xl font-semibold tracking-tight">The order levers are applied</h2>
          <p className="text-sm leading-relaxed text-[var(--color-ink-muted)]">
            Savings only add up if each lever operates on the cost that remains after the previous
            one. Caching savings on a model you were just told to replace are not real savings. The
            engine applies levers in this fixed order and reports each contribution:
          </p>
          <ol className="list-decimal space-y-3 pl-5 text-sm leading-relaxed text-[var(--color-ink-muted)]">
            <li>
              <strong className="text-[var(--color-ink)]">Right-size the model.</strong> Pick the
              cheapest model whose quality level for the task meets the quality requirement (must
              stay frontier → frontier; good enough → strong or better; cheapest that works →
              capable or better) and whose verified context window holds the prompt (where a context
              window is known). Baseline comparison: standard list prices with no caching or batch.
            </li>
            <li>
              <strong className="text-[var(--color-ink)]">Prompt caching on that model.</strong> The
              repeated-prefix share of input tokens is priced at the chosen model&apos;s published
              cache-read price, plus one cache write per month for a single request&apos;s prefix
              where a cache-write price is published. Providers without a published cache price get
              $0 caching savings.
            </li>
            <li>
              <strong className="text-[var(--color-ink)]">
                Batch pricing on the batchable share.
              </strong>{" "}
              Only applied where the vendor publishes a verified batch price for that model.
              Together&apos;s chat models and Groq&apos;s models get $0 batch savings because no
              verified batch price applies.
            </li>
            <li>
              <strong className="text-[var(--color-ink)]">Routing.</strong> An assumed 40% of
              requests go to the cheapest small-tier model that is at least capable for the task;
              the rest stay on the chosen model. Routing is never applied to &quot;must stay
              frontier&quot; workloads.
            </li>
            <li>
              <strong className="text-[var(--color-ink)]">Committed capacity.</strong> A flat 20%
              off the remaining list cost, applied last. This is an assumption about
              Meterline&apos;s offer as instructed by the brief, not a quoted price, and it is
              labelled that way in every report.
            </li>
          </ol>
        </section>

        <section className="mt-10 space-y-3">
          <h2 className="text-2xl font-semibold tracking-tight">Quality tiers per task type</h2>
          <p className="text-sm leading-relaxed text-[var(--color-ink-muted)]">
            Each model has a quality level (frontier, strong, capable, light) for each of the six
            task types: {TASK_TYPES.map((t) => TASK_TYPE_LABELS[t]).join(", ")}. Placements are
            based on vendor documentation and flagships, with every judgment call documented in the
            repository&apos;s <span className="font-mono">MODEL_TIERS.md</span>. Levels rank as
            frontier ({QUALITY_LEVEL_RANK.frontier}) &gt; strong ({QUALITY_LEVEL_RANK.strong}) &gt;
            capable ({QUALITY_LEVEL_RANK.capable}) &gt; light ({QUALITY_LEVEL_RANK.light}).
          </p>
          <p className="text-sm leading-relaxed text-[var(--color-ink-muted)]">
            Smaller models are never recommended where the vendor positions them below the
            task&apos;s quality bar — for example, a &quot;must stay frontier&quot; workload is only
            ever compared against frontier models. Teams should still run their own evals before
            switching.
          </p>
        </section>

        <section className="mt-10 space-y-3">
          <h2 className="text-2xl font-semibold tracking-tight">
            Confidence, thresholds and staleness
          </h2>
          <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-[var(--color-ink-muted)]">
            <li>
              <strong className="text-[var(--color-ink)]">Confidence</strong> is high when all
              prices used are fresh and all recommended models have verified context windows; medium
              when a context window is unverified; low when the pricing records are more than 30
              days older than the audit date.
            </li>
            <li>
              <strong className="text-[var(--color-ink)]">Thresholds:</strong> $1,000/month or more
              in savings is &quot;high&quot; and surfaces Meterline. Under $50/month (or no savings)
              is reported honestly as already lean, with a price-drop alert option instead of a
              sales call. Between $50 and $1,000 is &quot;standard&quot;.
            </li>
            <li>
              <strong className="text-[var(--color-ink)]">Unknown models are skipped</strong> with a
              visible note rather than assigned a guessed price.
            </li>
          </ul>
        </section>

        <section className="mt-10 space-y-3">
          <h2 className="text-2xl font-semibold tracking-tight">What is not modelled</h2>
          <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-[var(--color-ink-muted)]">
            <li>Taxes, negotiated enterprise discounts, and private contract pricing.</li>
            <li>
              Provider tiers that differ from modelled list prices: Fast/Priority/Ultrafast modes,
              non-global Google regions, Anthropic&apos;s &gt;100K-prompt Haiku rates, OpenAI
              Long-context rates, and DeepSeek off-peak discounts (we use conservative peak rates).
            </li>
            <li>
              Switching costs, migration effort, and the cost of running your own quality evals.
            </li>
            <li>
              Retries, failed requests, embedding/vision/audio calls, and non-token fees unless they
              are absorbed into your reported token counts.
            </li>
          </ul>
        </section>

        <section className="mt-10 space-y-3">
          <h2 className="text-2xl font-semibold tracking-tight">Pricing sources</h2>
          <p className="text-sm leading-relaxed text-[var(--color-ink-muted)]">
            Every price in the catalog was read from an official vendor page on {PRICING_CHECKED_AT}
            . The per-model list prices are below; cache conditions, batch terms and exclusions live
            in the repository&apos;s <span className="font-mono">PRICING_SOURCES.md</span>.
            &ldquo;Preview&rdquo; models are vendor-marked previews that may change or be withdrawn;
            &ldquo;Deprecated&rdquo; models have been withdrawn by the vendor and are shown only to
            price existing usage — MeterSift never recommends them; &ldquo;n/a&rdquo; means the
            vendor publishes no price for that lever, so no saving is claimed.
          </p>
          <div className="overflow-x-auto rounded-md border border-[var(--color-line)] bg-white">
            <table className="w-full min-w-[720px] text-left text-xs">
              <caption className="sr-only">
                Per-model list prices in USD per 1 million tokens, checked {PRICING_CHECKED_AT}
              </caption>
              <thead>
                <tr className="border-b border-[var(--color-line)] text-[var(--color-ink-muted)]">
                  <th scope="col" className="px-3 py-2 font-medium">
                    Model
                  </th>
                  <th scope="col" className="px-3 py-2 font-medium">
                    Status
                  </th>
                  <th scope="col" className="px-3 py-2 text-right font-medium">
                    Input
                  </th>
                  <th scope="col" className="px-3 py-2 text-right font-medium">
                    Output
                  </th>
                  <th scope="col" className="px-3 py-2 text-right font-medium">
                    Cache read
                  </th>
                  <th scope="col" className="px-3 py-2 text-right font-medium">
                    Cache write
                  </th>
                  <th scope="col" className="px-3 py-2 text-right font-medium">
                    Batch in / out
                  </th>
                </tr>
              </thead>
              <tbody>
                {PRICING_CATALOG.map((model) => (
                  <tr
                    key={model.modelId}
                    className="border-b border-[var(--color-line)] last:border-0"
                  >
                    <th scope="row" className="px-3 py-2 font-medium">
                      {model.displayName}
                      <span className="block font-mono text-[10px] font-normal text-[var(--color-ink-muted)]">
                        {model.modelId}
                      </span>
                    </th>
                    <td className="px-3 py-2">
                      {model.availability === "preview" ? (
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 font-semibold text-[var(--color-warn)]">
                          Preview
                        </span>
                      ) : model.availability === "deprecated" ? (
                        <span className="rounded-full bg-red-100 px-2 py-0.5 font-semibold text-[var(--color-danger)]">
                          Deprecated
                        </span>
                      ) : (
                        <span className="text-[var(--color-ink-muted)]">Public</span>
                      )}
                    </td>
                    <td className="tabular-nums px-3 py-2 text-right">
                      {priceCell(model.standard.inputMicroUsdPer1M)}
                    </td>
                    <td className="tabular-nums px-3 py-2 text-right">
                      {priceCell(model.standard.outputMicroUsdPer1M)}
                    </td>
                    <td className="tabular-nums px-3 py-2 text-right">
                      {priceCell(model.standard.cachedInputMicroUsdPer1M)}
                    </td>
                    <td className="tabular-nums px-3 py-2 text-right">
                      {priceCell(model.standard.cacheWriteMicroUsdPer1M)}
                    </td>
                    <td className="tabular-nums px-3 py-2 text-right">
                      {model.batch
                        ? `${priceCell(model.batch.inputMicroUsdPer1M)} / ${priceCell(model.batch.outputMicroUsdPer1M)}`
                        : "n/a"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ul className="space-y-2 text-sm">
            {sources.map((model) => (
              <li
                key={model.sourceUrl}
                className="rounded-md border border-[var(--color-line)] bg-white p-3"
              >
                <span className="font-semibold">{PROVIDER_NAMES[model.provider]}</span> —{" "}
                <a
                  href={model.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="break-all text-[var(--color-accent)] underline underline-offset-2"
                >
                  {model.sourceUrl}
                </a>{" "}
                <span className="text-xs text-[var(--color-ink-muted)]">
                  checked {model.checkedAt}
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section className="mt-10 space-y-3">
          <h2 className="text-2xl font-semibold tracking-tight">
            How the plain-English parser is used
          </h2>
          <p className="text-sm leading-relaxed text-[var(--color-ink-muted)]">
            The parser converts text into structured workload lines with JSON output enforced by a
            strict schema in code (types, ranges, enum values, and model ids checked against the
            pricing catalog). Fields the model had to guess are marked &quot;Inferred&quot; for you
            to review before any cost is calculated. If the parser times out, errors, or returns
            invalid data, the manual form works identically. The parser input is limited to 2,000
            characters, rate-limited per IP, and gated by a hard daily spend cap on the LLM key
            (default $5/day, with a worst-case $0.06 reserved per call).
          </p>
        </section>

        <p className="mt-10 text-sm">
          <Link href="/audit" className="font-semibold underline">
            Run an audit on your own workloads →
          </Link>
        </p>
      </main>
      <SiteFooter />
    </div>
  );
}
