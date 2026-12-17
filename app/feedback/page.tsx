import type { Metadata } from "next";
import Link from "next/link";

import { FeedbackForm } from "@/components/feedback/FeedbackForm";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";

export const metadata: Metadata = {
  title: "Feedback | MeterSift",
  description:
    "Two-minute feedback on the free LLM cost audit. Anonymous by default; optional email only if you want a reply.",
};

export default function FeedbackPage() {
  return (
    <div className="min-h-screen">
      <SiteHeader compact />
      <main id="main" className="mx-auto max-w-2xl px-5 py-10 sm:px-8">
        <p className="text-xs font-semibold uppercase tracking-widest text-[var(--color-ink-muted)]">
          Feedback
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">
          Tell us what the numbers got wrong
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-[var(--color-ink-muted)]">
          Ran an audit at{" "}
          <Link href="/" className="font-semibold underline">
            metersift.vercel.app
          </Link>
          ? The fastest way to improve the next report is one honest correction from someone who
          pays an LLM API bill. Two minutes, no login.
        </p>
        <div className="mt-8">
          <FeedbackForm />
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
