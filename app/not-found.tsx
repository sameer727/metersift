import Link from "next/link";

import { buttonClass } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-[70vh] max-w-2xl flex-col items-start justify-center px-5 py-16 sm:px-8">
      <p className="font-mono text-xs font-semibold uppercase tracking-widest text-[var(--color-accent)]">
        404
      </p>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight">We could not find that page.</h1>
      <p className="mt-3 text-sm leading-relaxed text-[var(--color-ink-muted)]">
        Report links expire after 180 days, or the link may be mistyped. You can run a fresh audit
        in about two minutes — no login needed.
      </p>
      <Link href="/audit" className={buttonClass("primary", "md", "mt-6")}>
        Start a free audit
      </Link>
      <Link href="/" className="mt-4 inline-block py-1 text-sm underline">
        Back to home
      </Link>
    </main>
  );
}
