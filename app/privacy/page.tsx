import type { Metadata } from "next";
import Link from "next/link";

import { SiteFooter, SiteHeader } from "@/components/site-chrome";

export const dynamic = "force-static";

export const metadata: Metadata = {
  title: "Privacy",
  description:
    "What MeterSift stores, what it never puts in a public report, and how to ask for deletion.",
};

export default function PrivacyPage() {
  return (
    <div className="min-h-screen">
      <SiteHeader compact />
      <main id="main" className="mx-auto max-w-3xl px-5 py-12 sm:px-8">
        <p className="text-xs font-semibold uppercase tracking-widest text-[var(--color-ink-muted)]">
          Privacy
        </p>
        <h1 className="mt-2 text-4xl font-semibold tracking-tight">
          What we store, and what we never share
        </h1>
        <p className="mt-4 text-base leading-relaxed text-[var(--color-ink-muted)]">
          MeterSift has no accounts and no login. You can see your full results before giving any
          contact information, and public share links are built from an explicit allowlist of
          non-identifying fields.
        </p>

        <section className="mt-10 space-y-3">
          <h2 className="text-2xl font-semibold tracking-tight">
            What is stored when you run an audit
          </h2>
          <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-[var(--color-ink-muted)]">
            <li>
              Your workload inputs (models, volumes, token counts, task types, percentages, optional
              team size and use case) and the calculated report, linked to a hashed version of your
              private report id. The report link is a capability: anyone holding it can read the
              report. Audits expire after 180 days.
            </li>
            <li>
              If you submit the email form: your email address and any optional company name, role
              or spend band you entered, plus an email delivery record (status and provider message
              id). Your marketing consent choice is stored separately from transactional report
              delivery.
            </li>
            <li>
              If you submit the feedback form: your answers (role category, spend band, free-text
              feedback) and, only if you typed one, an optional contact email. Feedback responses
              are kept until you ask for deletion or the operator removes them; they are never
              auto-deleted by the nightly cleanup.
            </li>
            <li>
              Anonymous product analytics: a random browser session id and allowlisted event names
              with short non-personal properties. Properties that look like email, name, company,
              tokens or keys are dropped before storage.
            </li>
            <li>
              A daily LLM spend counter (micro-USD) so the AI parser cannot exceed the configured
              daily cap. It contains no personal data.
            </li>
          </ul>
        </section>

        <section className="mt-8 space-y-3">
          <h2 className="text-2xl font-semibold tracking-tight">What is stored in your browser</h2>
          <p className="text-sm leading-relaxed text-[var(--color-ink-muted)]">
            Your in-progress wizard draft and an anonymous analytics session id are kept in
            localStorage on your device so the form survives a reload. The draft never leaves your
            browser until you press &ldquo;Generate my full report&rdquo;. The &ldquo;Reset
            draft&rdquo; button clears it.
          </p>
        </section>

        <section className="mt-8 space-y-3">
          <h2 className="text-2xl font-semibold tracking-tight">
            What a public share link contains
          </h2>
          <p className="text-sm leading-relaxed text-[var(--color-ink-muted)]">
            Creating a share link copies a sanitized snapshot into a separate record. The public
            page shows totals, savings band, lever breakdown, models, task types, volumes and the
            assumptions. It never contains your email, company name, role, workload labels, optional
            metadata, raw database records, private notes, or your private report id. Sharing is off
            until you press the button, and the page explains what becomes public first.
          </p>
        </section>

        <section className="mt-8 space-y-3">
          <h2 className="text-2xl font-semibold tracking-tight">Third parties</h2>
          <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-[var(--color-ink-muted)]">
            <li>
              <strong className="text-[var(--color-ink)]">Hosting and database:</strong> the
              deployment runs on a hosting provider (for example Vercel) and stores records in a
              Postgres database (for example Supabase) when configured. Without database credentials
              a local development file adapter is used instead.
            </li>
            <li>
              <strong className="text-[var(--color-ink)]">Email:</strong> if Resend is configured,
              your email address is sent to Resend to deliver the one-time report link. If it is not
              configured, the form tells you plainly that no email was sent.
            </li>
            <li>
              <strong className="text-[var(--color-ink)]">AI parser:</strong> if a live AI provider
              (Google Gemini, Anthropic or OpenAI) is configured, only the plain-English workload
              description you typed is sent to that provider for extraction. Email addresses,
              company names and report data are never sent to the LLM. Do not include secrets,
              credentials or confidential details in the description; only workload details (models,
              volumes, token counts, job types) are needed. In the default local demo mode, no
              external AI call is made at all. The Google adapter sends requests to the Gemini API
              with <code>store: false</code> to opt out of server-side interaction storage; Google
              states that content on the free tier may be used to improve its products, while paid
              tier content is not. Check Google&apos;s current Gemini API terms for details. The
              Freepi adapter is development-only and is refused in production.
            </li>
            <li>
              <strong className="text-[var(--color-ink)]">Analytics:</strong> no third-party
              tracking scripts are loaded by this app.
            </li>
          </ul>
        </section>

        <section className="mt-8 space-y-3">
          <h2 className="text-2xl font-semibold tracking-tight">Retention and deletion</h2>
          <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-[var(--color-ink-muted)]">
            <li>Audits and their private report links: 180 days by default.</li>
            <li>Analytics events: 90 days by default. LLM spend counters: 60 days by default.</li>
            <li>
              Expired audits, analytics events and spend counters are removed nightly by a scheduled
              database job. Leads and email delivery records are kept until deleted on request or by
              explicit operator action.
            </li>
            <li>
              To request deletion of a report or any lead record, contact the operator of this
              deployment with the report link or the email you used. Do not post private report
              links publicly.
            </li>
          </ul>
        </section>

        <section className="mt-8 space-y-3">
          <h2 className="text-2xl font-semibold tracking-tight">Security measures</h2>
          <p className="text-sm leading-relaxed text-[var(--color-ink-muted)]">
            Database access is server-side only with row-level security enabled and no public
            policies. Private report ids are 256-bit random values stored only as SHA-256 hashes.
            Public share ids are 96-bit random values. Inputs are validated at every API boundary,
            request bodies are size-limited, endpoints are rate-limited per IP, and secrets are read
            from server environment variables only. See{" "}
            <Link href="/methodology" className="underline">
              methodology
            </Link>{" "}
            for calculation assumptions.
          </p>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
