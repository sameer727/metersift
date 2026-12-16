import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ResultsView } from "@/components/results/ResultsView";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";
import services from "@/lib/server/services";

export const dynamic = "force-dynamic";

function isExpired(expiresAt: string): boolean {
  return Date.parse(expiresAt) < Date.now();
}

export const metadata: Metadata = {
  title: "Your LLM cost audit",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default async function ResultsPage({ params }: { params: Promise<{ auditId: string }> }) {
  const { auditId } = await params;
  if (typeof auditId !== "string" || auditId.length < 16 || auditId.length > 128) {
    notFound();
  }

  const audit = await services.getStore().getAuditByAccessIdHash(services.hashAccessId(auditId));
  if (!audit || isExpired(audit.expiresAt)) {
    notFound();
  }

  return (
    <div className="min-h-screen">
      <SiteHeader compact />
      <main id="main" className="mx-auto max-w-5xl px-5 py-10 sm:px-8">
        <ResultsView
          auditId={auditId}
          createdAt={audit.createdAt}
          result={audit.resultSnapshot}
          consultationUrl={services.getConsultationUrl()}
          workloads={audit.inputSnapshot.workloads}
          assumptions={audit.inputSnapshot.assumptions}
        />
      </main>
      <SiteFooter />
    </div>
  );
}
