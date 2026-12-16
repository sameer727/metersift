import type { WorkloadInput } from "@/lib/audit-engine/types";
import type { PublicCatalogModel } from "@/lib/pricing/public-catalog";
import type { ProviderId, QualityRequirement, TaskType } from "@/lib/pricing/types";

export interface DraftLine {
  id: string;
  label: string;
  provider: ProviderId | "";
  modelId: string;
  requestsPerMonth: string;
  avgInputTokens: string;
  avgOutputTokens: string;
  taskType: TaskType;
  qualityRequirement: QualityRequirement;
  repeatedPrefixPct: string;
  batchablePct: string;
  inferred: string[];
}

export interface WizardDraft {
  version: 2;
  step: 1 | 2 | 3;
  lines: DraftLine[];
  teamSize: string;
  primaryUseCase: string;
  savedAt: string;
}

export const DRAFT_STORAGE_KEY = "metersift:draft:v2";

export function newLineId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `line-${Math.random().toString(36).slice(2, 10)}`;
}

export function emptyLine(): DraftLine {
  return {
    id: newLineId(),
    label: "",
    provider: "",
    modelId: "",
    requestsPerMonth: "",
    avgInputTokens: "",
    avgOutputTokens: "",
    taskType: "chat",
    qualityRequirement: "good_enough",
    repeatedPrefixPct: "0",
    batchablePct: "0",
    inferred: [],
  };
}

export function newDraft(): WizardDraft {
  return {
    version: 2,
    step: 1,
    lines: [emptyLine()],
    teamSize: "",
    primaryUseCase: "",
    savedAt: new Date().toISOString(),
  };
}

export function loadDraft(): WizardDraft | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<WizardDraft>;
    if (parsed.version !== 2 || !Array.isArray(parsed.lines) || parsed.lines.length === 0) {
      return null;
    }
    return {
      version: 2,
      step: parsed.step === 2 || parsed.step === 3 ? parsed.step : 1,
      lines: parsed.lines as DraftLine[],
      teamSize: typeof parsed.teamSize === "string" ? parsed.teamSize : "",
      primaryUseCase: typeof parsed.primaryUseCase === "string" ? parsed.primaryUseCase : "",
      savedAt: typeof parsed.savedAt === "string" ? parsed.savedAt : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function saveDraft(draft: WizardDraft): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      DRAFT_STORAGE_KEY,
      JSON.stringify({ ...draft, savedAt: new Date().toISOString() }),
    );
  } catch {
    // Storage may be unavailable (private mode); the wizard still works in memory.
  }
}

export function clearDraft(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(DRAFT_STORAGE_KEY);
  } catch {
    // ignore
  }
}

export function parseIntStrict(raw: string): number | null {
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const value = Number(trimmed);
  return Number.isSafeInteger(value) ? value : null;
}

export function parsePct(raw: string): number | null {
  const trimmed = raw.trim();
  if (trimmed === "") return 0;
  if (!/^\d{1,3}(\.\d{1,2})?$/.test(trimmed)) return null;
  const value = Number(trimmed);
  if (!Number.isFinite(value) || value < 0 || value > 100) return null;
  return Math.round(value * 100);
}

export type LineErrors = Partial<Record<keyof DraftLine, string>>;

export function validateLine(line: DraftLine, models: PublicCatalogModel[]): LineErrors {
  const errors: LineErrors = {};
  if (!line.provider) errors.provider = "Choose a provider.";
  const model = models.find((m) => m.modelId === line.modelId);
  if (!model) {
    errors.modelId = "Choose a model from the catalog.";
  } else if (line.provider && model.provider !== line.provider) {
    errors.modelId = "That model belongs to another provider.";
  }
  const requests = parseIntStrict(line.requestsPerMonth);
  if (requests === null || requests > 1_000_000_000) {
    errors.requestsPerMonth = "Enter a whole number of requests per month (0 or more).";
  }
  const input = parseIntStrict(line.avgInputTokens);
  if (input === null || input > 2_000_000) {
    errors.avgInputTokens = "Enter whole input tokens per request (0 or more).";
  }
  const output = parseIntStrict(line.avgOutputTokens);
  if (output === null || output > 2_000_000) {
    errors.avgOutputTokens = "Enter whole output tokens per request (0 or more).";
  }
  if (parsePct(line.repeatedPrefixPct) === null) {
    errors.repeatedPrefixPct = "Enter a percentage between 0 and 100.";
  }
  if (parsePct(line.batchablePct) === null) {
    errors.batchablePct = "Enter a percentage between 0 and 100.";
  }
  if (line.label.length > 80) errors.label = "Keep the label under 80 characters.";
  return errors;
}

export function lineToWorkload(line: DraftLine): WorkloadInput {
  const workload: WorkloadInput = {
    id: line.id,
    provider: line.provider as ProviderId,
    modelId: line.modelId,
    requestsPerMonth: parseIntStrict(line.requestsPerMonth) ?? 0,
    avgInputTokens: parseIntStrict(line.avgInputTokens) ?? 0,
    avgOutputTokens: parseIntStrict(line.avgOutputTokens) ?? 0,
    taskType: line.taskType,
    qualityRequirement: line.qualityRequirement,
    repeatedPrefixBp: parsePct(line.repeatedPrefixPct) ?? 0,
    batchableBp: parsePct(line.batchablePct) ?? 0,
  };
  if (line.label.trim()) workload.label = line.label.trim();
  return workload;
}

export function extractedToDraftLine(
  extracted: WorkloadInput & { inferred?: string[] },
): DraftLine {
  return {
    id: newLineId(),
    label: extracted.label ?? "",
    provider: extracted.provider,
    modelId: extracted.modelId,
    requestsPerMonth: String(extracted.requestsPerMonth),
    avgInputTokens: String(extracted.avgInputTokens),
    avgOutputTokens: String(extracted.avgOutputTokens),
    taskType: extracted.taskType,
    qualityRequirement: extracted.qualityRequirement,
    repeatedPrefixPct: String(extracted.repeatedPrefixBp / 100),
    batchablePct: String(extracted.batchableBp / 100),
    inferred: extracted.inferred ?? [],
  };
}

export const FIELD_LABELS: Record<string, string> = {
  provider: "Provider",
  modelId: "Model",
  requestsPerMonth: "Requests / month",
  avgInputTokens: "Avg input tokens",
  avgOutputTokens: "Avg output tokens",
  taskType: "Task type",
  qualityRequirement: "Quality requirement",
  repeatedPrefixBp: "Repeated prefix",
  batchableBp: "Batchable share",
};
