"use client";

import { Trash2 } from "lucide-react";

import { Badge, Field, Input, Select } from "@/components/ui/field";
import { Button } from "@/components/ui/button";
import type { DraftLine, LineErrors } from "@/lib/audit-wizard/draft";
import type { PublicCatalog, PublicCatalogModel } from "@/lib/pricing/public-catalog";
import type { ProviderId, QualityRequirement, TaskType } from "@/lib/pricing/types";

interface LineEditorProps {
  line: DraftLine;
  index: number;
  total: number;
  errors: LineErrors;
  catalog: PublicCatalog;
  onChange: (patch: Partial<DraftLine>, editedField?: string) => void;
  onRemove: () => void;
}

function formatUsd(value: number | null): string {
  if (value === null) return "n/a";
  return `$${value.toLocaleString("en-US", { maximumFractionDigits: 4 })}`;
}

function priceSummary(model: PublicCatalogModel): string {
  const p = model.pricingPer1M;
  const parts = [
    model.availability === "preview" ? "Preview model" : null,
    `Input ${formatUsd(p.inputUsd)} / output ${formatUsd(p.outputUsd)} per 1M tokens`,
    p.cachedInputUsd !== null ? `cache read ${formatUsd(p.cachedInputUsd)}` : "no cache pricing",
    p.cacheWriteUsd !== null ? `cache write ${formatUsd(p.cacheWriteUsd)}` : null,
    p.batchInputUsd !== null ? "batch pricing published" : "no batch pricing",
  ];
  return parts.filter(Boolean).join(" · ");
}

export function LineEditor({
  line,
  index,
  total,
  errors,
  catalog,
  onChange,
  onRemove,
}: LineEditorProps) {
  const idPrefix = `line-${index}`;
  const modelsForProvider = catalog.models.filter(
    (m) => !line.provider || m.provider === line.provider,
  );
  const selectedModel = catalog.models.find((m) => m.modelId === line.modelId);
  const isInferred = (field: string) => line.inferred.includes(field);

  const inferredBadge = (field: string) =>
    isInferred(field) ? (
      <Badge tone="warn" className="ml-2 align-middle">
        Inferred — check
      </Badge>
    ) : null;

  return (
    <fieldset className="rounded-lg border border-[var(--color-line)] bg-white p-5 sm:p-6">
      <legend className="sr-only">Workload line {index + 1}</legend>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="font-mono text-xs font-semibold text-[var(--color-accent)]">
            LINE {String(index + 1).padStart(2, "0")}
          </span>
          {line.inferred.length > 0 ? (
            <Badge tone="warn">{line.inferred.length} inferred field(s)</Badge>
          ) : null}
        </div>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={onRemove}
          disabled={total <= 1}
          aria-label={`Remove workload line ${index + 1}`}
        >
          <Trash2 aria-hidden className="h-4 w-4" />
          Remove
        </Button>
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="sm:col-span-2 lg:col-span-1">
          <Field label="Label" htmlFor={`${idPrefix}-label`} optional error={errors.label}>
            <Input
              id={`${idPrefix}-label`}
              value={line.label}
              placeholder="e.g. Support chat"
              maxLength={80}
              onChange={(e) => onChange({ label: e.target.value })}
            />
          </Field>
        </div>
        <Field label="Provider" htmlFor={`${idPrefix}-provider`} error={errors.provider}>
          <Select
            id={`${idPrefix}-provider`}
            value={line.provider}
            aria-invalid={Boolean(errors.provider)}
            onChange={(e) => {
              const provider = e.target.value as ProviderId | "";
              onChange({ provider, modelId: "" }, "provider");
            }}
          >
            <option value="">Select provider…</option>
            {catalog.providers.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </Select>
          {inferredBadge("provider")}
        </Field>
        <div className="sm:col-span-2">
          <Field
            label={`Model${isInferred("modelId") ? " (inferred)" : ""}`}
            htmlFor={`${idPrefix}-model`}
            error={errors.modelId}
            hint={
              selectedModel
                ? priceSummary(selectedModel)
                : "Prices verified from official vendor pages."
            }
          >
            <Select
              id={`${idPrefix}-model`}
              value={line.modelId}
              aria-invalid={Boolean(errors.modelId)}
              onChange={(e) => onChange({ modelId: e.target.value }, "modelId")}
            >
              <option value="">Select model…</option>
              {modelsForProvider.map((m) => (
                <option key={m.modelId} value={m.modelId}>
                  {m.displayName} — {m.providerTier}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <Field
          label={`Requests / month${isInferred("requestsPerMonth") ? " (inferred)" : ""}`}
          htmlFor={`${idPrefix}-requests`}
          error={errors.requestsPerMonth}
        >
          <Input
            id={`${idPrefix}-requests`}
            inputMode="numeric"
            value={line.requestsPerMonth}
            placeholder="500000"
            aria-invalid={Boolean(errors.requestsPerMonth)}
            onChange={(e) => onChange({ requestsPerMonth: e.target.value }, "requestsPerMonth")}
          />
        </Field>
        <Field
          label={`Avg input tokens / request${isInferred("avgInputTokens") ? " (inferred)" : ""}`}
          htmlFor={`${idPrefix}-input`}
          error={errors.avgInputTokens}
        >
          <Input
            id={`${idPrefix}-input`}
            inputMode="numeric"
            value={line.avgInputTokens}
            placeholder="2000"
            aria-invalid={Boolean(errors.avgInputTokens)}
            onChange={(e) => onChange({ avgInputTokens: e.target.value }, "avgInputTokens")}
          />
        </Field>
        <Field
          label={`Avg output tokens / request${isInferred("avgOutputTokens") ? " (inferred)" : ""}`}
          htmlFor={`${idPrefix}-output`}
          error={errors.avgOutputTokens}
        >
          <Input
            id={`${idPrefix}-output`}
            inputMode="numeric"
            value={line.avgOutputTokens}
            placeholder="500"
            aria-invalid={Boolean(errors.avgOutputTokens)}
            onChange={(e) => onChange({ avgOutputTokens: e.target.value }, "avgOutputTokens")}
          />
        </Field>
        <Field
          label={`Task type${isInferred("taskType") ? " (inferred)" : ""}`}
          htmlFor={`${idPrefix}-task`}
        >
          <Select
            id={`${idPrefix}-task`}
            value={line.taskType}
            onChange={(e) => onChange({ taskType: e.target.value as TaskType }, "taskType")}
          >
            {catalog.taskTypes.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </Select>
        </Field>

        <Field
          label={`Quality requirement${isInferred("qualityRequirement") ? " (inferred)" : ""}`}
          htmlFor={`${idPrefix}-quality`}
        >
          <Select
            id={`${idPrefix}-quality`}
            value={line.qualityRequirement}
            onChange={(e) =>
              onChange(
                { qualityRequirement: e.target.value as QualityRequirement },
                "qualityRequirement",
              )
            }
          >
            {catalog.qualityRequirements.map((q) => (
              <option key={q.id} value={q.id}>
                {q.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field
          label={`Repeated prefix share (%)${isInferred("repeatedPrefixBp") ? " (inferred)" : ""}`}
          htmlFor={`${idPrefix}-prefix`}
          error={errors.repeatedPrefixPct}
          hint="Share of input tokens that repeat every request (system prompt, shared context)."
        >
          <Input
            id={`${idPrefix}-prefix`}
            inputMode="decimal"
            value={line.repeatedPrefixPct}
            placeholder="40"
            aria-invalid={Boolean(errors.repeatedPrefixPct)}
            onChange={(e) => onChange({ repeatedPrefixPct: e.target.value }, "repeatedPrefixBp")}
          />
        </Field>
        <Field
          label={`Batchable share (%)${isInferred("batchableBp") ? " (inferred)" : ""}`}
          htmlFor={`${idPrefix}-batch`}
          error={errors.batchablePct}
          hint="Share of requests that can wait up to 24 hours."
        >
          <Input
            id={`${idPrefix}-batch`}
            inputMode="decimal"
            value={line.batchablePct}
            placeholder="0"
            aria-invalid={Boolean(errors.batchablePct)}
            onChange={(e) => onChange({ batchablePct: e.target.value }, "batchableBp")}
          />
        </Field>
      </div>
    </fieldset>
  );
}
