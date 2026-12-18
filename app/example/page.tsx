import type { Metadata } from "next";
import Link from "next/link";

import { PublicReportView } from "@/components/share/PublicReportView";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";
import { runAudit } from "@/lib/audit-engine";
import { sanitizeAuditForPublic } from "@/lib/security/sanitize";

export const dynamic = "force-static";

export const metadata: Metadata = {
  title: "Example report (demonstration data)",
  description:
    "A clearly labelled example MeterSift report built from sample inputs — not a real customer.",
};

function buildExample() {
  const result = runAudit({
    currency: "USD",
    workloads: [
      {
        id: "example-chat",
        label: "Support chat (sample)",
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
      {
        id: "example-agent",
        label: "Internal coding agent (sample)",
        provider: "anthropic",
        modelId: "claude-fable-5-2",
        requestsPerMonth: 40_000,
        avgInputTokens: 4_000,
        avgOutputTokens: 800,
        taskType: "agentic_multi_step",
        qualityRequirement: "must_stay_frontier",
        repeatedPrefixBp: 5_000,
        batchableBp: 0,
      },
    ],
  });
  return sanitizeAuditForPublic(result, "2026-12-16T00:00:00.000Z");
}

export default function ExamplePage() {
  const report = buildExample();
  return (
    <div className="min-h-screen">
      <SiteHeader compact />
      <main id="main" className="mx-auto max-w-5xl px-5 py-10 sm:px-8">
        <div className="mb-6">
          <p className="text-xs font-semibold uppercase tracking-widest text-[var(--color-ink-muted)]">
            Example
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight">
            What a finished report looks like
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[var(--color-ink-muted)]">
            This page runs the real engine on two sample workloads and renders the same public view
            a shared report uses. Everything below is demonstration data, not a customer. Savings
            assume the documented quality tiers are right for your use case; treat them as an upper
            bound under these assumptions, not a quote.
          </p>
          <p className="mt-3 text-sm">
            <Link href="/audit" className="font-semibold underline">
              Run this on your own workloads →
            </Link>
          </p>
        </div>
        <PublicReportView
          headingLevel="h2"
          report={report}
          demoBanner="Demonstration data: this report was computed from sample workload inputs to show the layout. It is not a real customer audit."
        />
      </main>
      <SiteFooter />
    </div>
  );
}
