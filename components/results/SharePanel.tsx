"use client";

import { useState } from "react";
import { Check, Copy, Link2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { trackEvent } from "@/lib/analytics/client";

interface SharePanelProps {
  auditId: string;
}

export function SharePanel({ auditId }: SharePanelProps) {
  const [loading, setLoading] = useState(false);
  const [url, setUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function createShare() {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(`/api/audits/${encodeURIComponent(auditId)}/share`, {
        method: "POST",
      });
      const json = (await response.json()) as
        { ok: true; url: string } | { ok: false; error?: { message?: string } };
      if (!response.ok || !json.ok) {
        setError(
          json.ok === false
            ? (json.error?.message ?? "Could not create the share link.")
            : "Could not create the share link.",
        );
        return;
      }
      setUrl(json.url);
      trackEvent("report_shared");
    } catch {
      setError("Network error while creating the share link.");
    } finally {
      setLoading(false);
    }
  }

  async function copy() {
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard may be blocked; the URL is visible and selectable anyway.
    }
  }

  return (
    <section
      aria-labelledby="share-heading"
      className="rounded-lg border border-[var(--color-line)] bg-white p-5 sm:p-6"
    >
      <div className="flex items-start gap-3">
        <Link2 aria-hidden className="mt-0.5 h-5 w-5 text-[var(--color-accent)]" />
        <div>
          <h2 id="share-heading" className="text-lg font-semibold">
            Share a public link to this report
          </h2>
          <p className="mt-1 text-sm leading-relaxed text-[var(--color-ink-muted)]">
            The public page shows totals, models, volumes, savings and the lever breakdown. It{" "}
            <strong className="text-[var(--color-ink)]">never</strong> includes your email, company
            name, role, workload labels or your private report link.
          </p>
        </div>
      </div>

      {url ? (
        <div className="mt-4 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <code className="flex-1 overflow-x-auto whitespace-nowrap rounded-md border border-[var(--color-line)] bg-[var(--color-canvas)] px-3 py-2 text-xs">
              {url}
            </code>
            <Button type="button" variant="outline" size="sm" onClick={copy}>
              {copied ? (
                <Check aria-hidden className="h-3.5 w-3.5" />
              ) : (
                <Copy aria-hidden className="h-3.5 w-3.5" />
              )}
              {copied ? "Copied" : "Copy link"}
            </Button>
          </div>
          <p className="text-xs text-[var(--color-ink-muted)]">
            Anyone with this link can read the sanitized report. This private report link stays
            private to you.
          </p>
        </div>
      ) : (
        <div className="mt-4">
          <Button type="button" variant="outline" onClick={createShare} disabled={loading}>
            {loading ? "Creating link…" : "Create public share link"}
          </Button>
          {error ? (
            <p role="alert" className="mt-2 text-sm text-[var(--color-danger)]">
              {error}
            </p>
          ) : null}
        </div>
      )}
    </section>
  );
}
