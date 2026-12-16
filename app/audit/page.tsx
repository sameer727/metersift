import type { Metadata } from "next";

import { AuditWizard } from "@/components/audit/AuditWizard";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";
import { getIntegrationReadiness } from "@/lib/config/env";
import { getPublicCatalog } from "@/lib/pricing/public-catalog";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Audit your LLM spend",
  description:
    "Describe your LLM workloads, review the extracted lines and get a deterministic cost audit with sourced prices.",
};

export default function AuditPage() {
  const catalog = getPublicCatalog();
  const readiness = getIntegrationReadiness();

  return (
    <div className="min-h-screen">
      <SiteHeader compact />
      <main id="main" className="mx-auto max-w-5xl px-5 py-10 sm:px-8">
        <div className="mb-8">
          <p className="text-xs font-semibold uppercase tracking-widest text-[var(--color-ink-muted)]">
            Free LLM cost audit
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">
            Two minutes to see where your LLM budget goes.
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[var(--color-ink-muted)]">
            No login. Your draft stays in this browser until you generate a report. Results are
            shown in full before any email is requested.
          </p>
        </div>
        <AuditWizard
          catalog={catalog}
          aiLive={readiness.aiLive}
          aiDemo={readiness.aiMode === "demo"}
          aiProviderLabel={readiness.aiProvider}
        />
      </main>
      <SiteFooter />
    </div>
  );
}
