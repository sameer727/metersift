import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { PublicReportView } from "@/components/share/PublicReportView";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";
import services from "@/lib/server/services";

export const dynamic = "force-dynamic";

function usd(value: number): string {
  return `$${value.toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ publicId: string }>;
}): Promise<Metadata> {
  const { publicId } = await params;
  const share = await services.getStore().getShareByPublicId(publicId);
  if (!share || share.revokedAt !== null) {
    return { title: "Report not found" };
  }
  const r = share.sanitizedResult;
  const title = `LLM cost audit: ${usd(r.totals.monthlySavingsUsd)}/month potential savings`;
  const description = `${usd(r.totals.currentMonthlyUsd)} → ${usd(r.totals.optimizedMonthlyUsd)} per month across ${r.lines.length} workload${r.lines.length === 1 ? "" : "s"}. Prices checked ${r.pricingCheckedAt}.`;
  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
  };
}

export default async function SharePage({ params }: { params: Promise<{ publicId: string }> }) {
  const { publicId } = await params;
  if (typeof publicId !== "string" || publicId.length < 8 || publicId.length > 40) {
    notFound();
  }
  const share = await services.getStore().getShareByPublicId(publicId);
  if (!share || share.revokedAt !== null) {
    notFound();
  }

  return (
    <div className="min-h-screen">
      <SiteHeader compact />
      <main id="main" className="mx-auto max-w-5xl px-5 py-10 sm:px-8">
        <PublicReportView report={share.sanitizedResult} />
      </main>
      <SiteFooter />
    </div>
  );
}
