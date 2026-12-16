"use client";

import { useState } from "react";
import { WandSparkles } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Badge, Textarea } from "@/components/ui/field";
import { INTAKE_MAX_INPUT_BYTES } from "@/lib/ai/prompts";
import { trackEvent } from "@/lib/analytics/client";
import { extractedToDraftLine, type DraftLine } from "@/lib/audit-wizard/draft";

interface IntakePanelProps {
  aiLive: boolean;
  aiDemo: boolean;
  aiProviderLabel: string;
  onExtracted: (lines: DraftLine[], notes: string[], usedMockParser: boolean) => void;
  onManual: () => void;
}

const MAX_CHARS = 2000;

export function IntakePanel({
  aiLive,
  aiDemo,
  aiProviderLabel,
  onExtracted,
  onManual,
}: IntakePanelProps) {
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fallbackMessage, setFallbackMessage] = useState<string | null>(null);
  const [notes, setNotes] = useState<string[]>([]);

  async function handleExtract() {
    setError(null);
    setFallbackMessage(null);
    setNotes([]);
    if (text.trim().length === 0) {
      setError("Describe your workload first, or skip to the manual form.");
      return;
    }
    if (new TextEncoder().encode(text).length > INTAKE_MAX_INPUT_BYTES) {
      setError(
        `That description is too large (${INTAKE_MAX_INPUT_BYTES} bytes max; emoji and some scripts use several bytes per character). Shorten it or use the manual form.`,
      );
      return;
    }
    setLoading(true);
    try {
      const response = await fetch("/api/intake", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ text }),
      });
      const json = (await response.json()) as
        | {
            ok: true;
            usedMockParser: boolean;
            data: { workloads: Array<Record<string, unknown>>; notes: string[] };
          }
        | { ok: false; code?: string; message?: string; error?: { message?: string } };

      if (!response.ok) {
        const message =
          ("error" in json && json.error?.message) ||
          ("message" in json && json.message) ||
          "The parser is unavailable right now. Use the manual form below.";
        setFallbackMessage(message);
        return;
      }

      if (!json.ok) {
        const message =
          json.message ?? "The parser could not read that description. Use the manual form.";
        setFallbackMessage(message);
        trackEvent("intake_used", { fallback: 1 });
        return;
      }

      const lines = json.data.workloads.map((w) =>
        extractedToDraftLine(w as unknown as Parameters<typeof extractedToDraftLine>[0]),
      );
      setNotes(json.data.notes ?? []);
      trackEvent("intake_used", {
        fallback: 0,
        used_mock_parser: json.usedMockParser ? 1 : 0,
        line_count: lines.length,
      });
      onExtracted(lines, json.data.notes ?? [], json.usedMockParser);
    } catch {
      setFallbackMessage(
        "We could not reach the parser. The manual form works exactly the same — nothing you typed is lost.",
      );
      trackEvent("intake_used", { fallback: 1 });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        {aiLive ? (
          <Badge tone="accent">AI parser: live ({aiProviderLabel})</Badge>
        ) : aiDemo ? (
          <Badge tone="warn">Demo parser — no LLM key configured on this deployment</Badge>
        ) : (
          <Badge tone="warn">
            AI parser unavailable on this deployment — use the manual form below
          </Badge>
        )}
        <span className="text-[var(--color-ink-muted)]">
          Structured output is validated in code; nothing is priced until you review it.
        </span>
      </div>

      <label htmlFor="plain-english" className="block text-sm font-semibold">
        Describe your LLM workload in plain English
      </label>
      <Textarea
        id="plain-english"
        value={text}
        maxLength={MAX_CHARS}
        rows={5}
        placeholder="We run a support bot on GPT-4-class models, about 40k chats a month, long system prompt, and a nightly job that tags 200k tickets."
        onChange={(e) => setText(e.target.value)}
        aria-describedby="plain-english-hint"
      />
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--color-ink-muted)]">
        <span id="plain-english-hint">
          Mention model, volume, prompt/response size, and whether jobs can wait. More than one job?
          Describe them together. Do not include secrets, credentials, emails or confidential
          details — only workload details are needed.
        </span>
        <span className="tabular-nums">
          {text.length}/{MAX_CHARS}
        </span>
      </div>

      {error ? (
        <p role="alert" className="text-sm font-medium text-[var(--color-danger)]">
          {error}
        </p>
      ) : null}

      {fallbackMessage ? (
        <div
          role="status"
          className="rounded-md border border-amber-200 bg-amber-50 p-4 text-sm leading-relaxed text-[var(--color-warn)]"
        >
          <p className="font-semibold">Plain-English parser unavailable</p>
          <p className="mt-1">{fallbackMessage}</p>
          <Button type="button" variant="outline" size="sm" className="mt-3" onClick={onManual}>
            Continue with the manual form
          </Button>
        </div>
      ) : null}

      {notes.length > 0 ? (
        <ul className="list-disc space-y-1 pl-5 text-xs text-[var(--color-ink-muted)]">
          {notes.map((note) => (
            <li key={note}>{note}</li>
          ))}
        </ul>
      ) : null}

      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" onClick={handleExtract} disabled={loading}>
          <WandSparkles aria-hidden className="h-4 w-4" />
          {loading ? "Reading your description…" : "Extract workload lines"}
        </Button>
        <Button type="button" variant="ghost" onClick={onManual} disabled={loading}>
          Skip — enter manually
        </Button>
      </div>
    </div>
  );
}
