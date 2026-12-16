import Link from "next/link";

export function SiteHeader({ compact = false }: { compact?: boolean }) {
  return (
    <header className="border-b border-[var(--color-line)] bg-[var(--color-canvas)]/95">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4 sm:px-8">
        <Link href="/" className="flex items-baseline gap-2">
          <span className="text-lg font-semibold tracking-tight">MeterSift</span>
          {!compact ? (
            <span className="hidden text-xs font-medium uppercase tracking-widest text-[var(--color-ink-muted)] sm:inline">
              by Meterline
            </span>
          ) : null}
        </Link>
        <nav aria-label="Primary" className="flex items-center gap-5 text-sm">
          <Link
            className="hidden py-1 text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] sm:inline-block"
            href="/example"
          >
            Example report
          </Link>
          <Link
            className="hidden py-1 text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] sm:inline-block"
            href="/methodology"
          >
            Methodology
          </Link>
          <Link
            className="inline-block py-1 font-semibold text-[var(--color-accent)] hover:underline"
            href="/audit"
          >
            Start a free audit
          </Link>
        </nav>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="mt-20 border-t border-[var(--color-line)]">
      <div className="mx-auto grid max-w-6xl gap-6 px-5 py-10 text-sm text-[var(--color-ink-muted)] sm:grid-cols-3 sm:px-8">
        <div>
          <p className="font-semibold text-[var(--color-ink)]">MeterSift</p>
          <p className="mt-1 leading-relaxed">
            A free LLM cost audit from Meterline. Meterline is a fictional company created for the
            Credex Web Development Internship Round 1 assignment.
          </p>
        </div>
        <div>
          <p className="font-semibold text-[var(--color-ink)]">Pages</p>
          <ul className="mt-1 space-y-1">
            <li>
              <Link className="inline-block py-0.5 hover:underline" href="/audit">
                Audit my LLM spend
              </Link>
            </li>
            <li>
              <Link className="inline-block py-0.5 hover:underline" href="/example">
                Example report (sample data)
              </Link>
            </li>
            <li>
              <Link className="inline-block py-0.5 hover:underline" href="/methodology">
                Methodology &amp; sources
              </Link>
            </li>
            <li>
              <Link className="inline-block py-0.5 hover:underline" href="/privacy">
                Privacy
              </Link>
            </li>
          </ul>
        </div>
        <div>
          <p className="font-semibold text-[var(--color-ink)]">Disclosures</p>
          <p className="mt-1 leading-relaxed">
            Prices are official list prices checked 2026-12-16 and exclude taxes and negotiated
            discounts. Savings estimates are not guarantees. Email is requested only after results
            are shown.
          </p>
        </div>
      </div>
    </footer>
  );
}
