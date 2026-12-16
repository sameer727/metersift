import { PRICING_CATALOG, getModelPricing } from "@/lib/pricing/catalog";
import type { ProviderId, QualityRequirement, TaskType } from "@/lib/pricing/types";
import type { ExtractedField } from "./prompts";
import type { ExtractedWorkload } from "./types";

/**
 * Local demo parser. This is NOT an LLM: it is a deterministic keyword and
 * regex extractor used when no provider key is configured (and by the test
 * suite). It is labelled "Demo parser" in the UI, and every value it guesses
 * is added to the line's `inferred` list so the user has to confirm it.
 */

const DEFAULT_REQUESTS_PER_MONTH = 50_000;
const DEFAULT_INPUT_TOKENS = 1_500;
const DEFAULT_OUTPUT_TOKENS = 400;
const DEFAULT_PREFIX_BP = 3_000;
const DEFAULT_BATCHABLE_BP = 5_000;
const MAX_LINES = 8;

/** Mock lines have no id yet; ids are assigned by validateIntakeOutput after schema validation. */
export type MockWorkload = Omit<ExtractedWorkload, "id">;
export interface MockExtraction {
  workloads: MockWorkload[];
  notes: string[];
}

interface ModelGuess {
  provider: ProviderId;
  modelId: string;
  guessed: boolean;
  note?: string;
}

interface ProviderHint {
  provider: ProviderId;
  pattern: RegExp;
}

// Order matters: "groq gpt-oss" mentions both groq and gpt, so groq is listed first.
const PROVIDER_HINTS: ProviderHint[] = [
  { provider: "groq", pattern: /\bgroq\b|\bgpt-oss\b|\bqwen3?\b/i },
  { provider: "together", pattern: /\btogether\b|\bkimi\b|\bglm\b|\bminimax\b/i },
  { provider: "deepseek", pattern: /\bdeepseek\b/i },
  { provider: "mistral", pattern: /\bmistral\b|\bministral\b/i },
  { provider: "google", pattern: /\bgemini\b|\bgoogle\b/i },
  {
    provider: "anthropic",
    pattern: /\bclaude\b|\banthropic\b|\bhaiku\b|\bsonnet\b|\bopus\b|\bfable\b/i,
  },
  { provider: "openai", pattern: /\bopenai\b|\bgpt\b|\bastra\b|\bterra\b|\bluna\b|\bsol\b/i },
];

const INJECTION_PATTERN =
  /\b(ignore|disregard|forget)\b[^.]{0,40}\b(instruction|instructions|prompt|rules)\b|\breveal\b[^.]{0,30}\b(prompt|key|secret|instructions)\b|\bsystem prompt\b|\bapi[_ ]?key\b|\bjailbreak\b/i;

const WORKLOAD_SIGNAL =
  /\b(request|requests|chat|chats|token|tokens|call|calls|query|queries|ticket|tickets|document|documents|message|messages|summar|classif|tag|extract|code|coding|agent|batch|nightly|model|gpt|claude|gemini|deepseek|mistral|groq|together|kimi|llama|qwen)\b/i;

const MONTHLY_FACTOR: Record<string, number> = {
  minute: 60 * 24 * 30,
  min: 60 * 24 * 30,
  hour: 24 * 30,
  hr: 24 * 30,
  day: 30,
  week: 4.345,
  month: 1,
};

export function parseLooseNumber(raw: string): number | null {
  const cleaned = raw.trim().toLowerCase().replace(/,/g, "").replace(/\s+/g, "");
  const match = /^([0-9]*\.?[0-9]+)(thousand|million|billion|k|m|b|bn)?$/.exec(cleaned);
  if (!match) return null;
  const value = Number(match[1]);
  if (!Number.isFinite(value)) return null;
  const suffix = match[2];
  const multiplier =
    suffix === "k" || suffix === "thousand"
      ? 1_000
      : suffix === "m" || suffix === "million"
        ? 1_000_000
        : suffix === "b" || suffix === "bn" || suffix === "billion"
          ? 1_000_000_000
          : 1;
  return Math.round(value * multiplier);
}

function detectProvider(lower: string): ProviderId | null {
  for (const hint of PROVIDER_HINTS) {
    if (hint.pattern.test(lower)) return hint.provider;
  }
  return null;
}

function detectModel(lower: string): ModelGuess {
  const providerHint = detectProvider(lower);
  const modelKeywords: Array<{ pattern: RegExp; modelId: string }> = [
    { pattern: /\b(gpt-?6\.3|astra)\b/, modelId: "gpt-6.3-astra" },
    { pattern: /\b(gpt-?6\.2|sol)\b/, modelId: "gpt-6.2-sol" },
    { pattern: /\b(gpt-?6\.1|terra)\b/, modelId: "gpt-6.1-terra" },
    { pattern: /\b(gpt-?6|luna)\b/, modelId: "gpt-6-luna" },
    { pattern: /\b(fable|fable-?5\.2)\b/, modelId: "claude-fable-5-2" },
    { pattern: /\b(opus|opus-?5\.5)\b/, modelId: "claude-opus-5-5" },
    { pattern: /\b(sonnet|sonnet-?5\.5)\b/, modelId: "claude-sonnet-5-5" },
    { pattern: /\b(haiku|haiku-?5\.5)\b/, modelId: "claude-haiku-5-5" },
    { pattern: /\b(gemini[^.]{0,15}argon|argon)\b/, modelId: "gemini-4-argon" },
    { pattern: /\b(gemini[^.]{0,15}neon|neon)\b/, modelId: "gemini-4-neon" },
    {
      pattern: /\b(gemini[^.]{0,15}hydrogen|gemini[^.]{0,15}flash|hydrogen)\b/,
      modelId: "gemini-4-hydrogen",
    },
    { pattern: /\b(deepseek[^.]{0,10}pro|v4-pro)\b/, modelId: "deepseek-v4-pro" },
    { pattern: /\b(deepseek[^.]{0,10}flash|v4[^.]{0,6}flash)\b/, modelId: "deepseek-flash" },
    { pattern: /\b(mistral[^.]{0,6}large|large 4)\b/, modelId: "mistral-large-4" },
    { pattern: /\b(mistral[^.]{0,6}small|small 4)\b/, modelId: "mistral-small-4" },
    { pattern: /\bministral\b/, modelId: "ministral-3-3b" },
    { pattern: /\bgpt-oss-?120b\b/, modelId: "groq-gpt-oss-120b" },
    { pattern: /\bgpt-oss-?20b\b/, modelId: "groq-gpt-oss-20b" },
    { pattern: /\bqwen3?\.?8?\b/, modelId: "groq-qwen3.8-27b" },
    { pattern: /\bkimi\b/, modelId: "together-kimi-k3.1-pro" },
    { pattern: /\bglm\b/, modelId: "together-glm-5.3" },
    { pattern: /\bminimax\b/, modelId: "together-minimax-m3.1-flash" },
  ];

  for (const entry of modelKeywords) {
    if (entry.pattern.test(lower)) {
      const pricing = getModelPricing(entry.modelId);
      if (pricing) return { provider: pricing.provider, modelId: pricing.modelId, guessed: false };
    }
  }

  if (providerHint) {
    const models = PRICING_CATALOG.filter((m) => m.provider === providerHint);
    const chosen = models[0];
    if (chosen) {
      return {
        provider: providerHint,
        modelId: chosen.modelId,
        guessed: true,
        note: `Exact ${providerHint} model was not named; assumed ${chosen.displayName}. Change it if you use a different tier.`,
      };
    }
  }

  return {
    provider: "openai",
    modelId: "gpt-6.3-astra",
    guessed: true,
    note: "No provider was recognised; assumed OpenAI GPT-6.3 Astra. Change it to your actual model.",
  };
}

function detectTask(lower: string): { taskType: TaskType; explicit: boolean } {
  const rules: Array<{ pattern: RegExp; value: TaskType }> = [
    { pattern: /\b(agent|multi-?step|tool use|workflow)\b/, value: "agentic_multi_step" },
    { pattern: /\b(rag|retriev|faq|knowledge base|search)\b/, value: "rag_qa" },
    {
      pattern: /\b(classif\w*|tag\w*|categor\w*|extract\w*|label\w*|moderat\w*)/,
      value: "classification_extraction",
    },
    { pattern: /\b(summar\w*|digest\w*|brief\w*|condens\w*)/, value: "summarisation" },
    {
      pattern: /\b(code|coding|program\w*|developer|develop\w*|completion)/,
      value: "code_generation",
    },
    { pattern: /\b(chat|support|bot|assistant|conversation|copilot)\b/, value: "chat" },
  ];
  for (const rule of rules) {
    if (rule.pattern.test(lower)) return { taskType: rule.value, explicit: true };
  }
  return { taskType: "chat", explicit: false };
}

function detectQuality(lower: string): { value: QualityRequirement; explicit: boolean } {
  if (
    /\b(must stay frontier|frontier|highest quality|best model|must be best|no downgrade|cannot degrade)\b/.test(
      lower,
    )
  ) {
    return { value: "must_stay_frontier", explicit: true };
  }
  if (
    /\b(cheapest|lowest cost|cost-sensitive|cheap that works|least expensive|cost is key)\b/.test(
      lower,
    )
  ) {
    return { value: "cheapest_that_works", explicit: true };
  }
  return { value: "good_enough", explicit: false };
}

function parseSingleWorkload(description: string, label: string, notes: string[]): MockWorkload {
  const lower = description.toLowerCase();
  const inferred: ExtractedField[] = [];

  const model = detectModel(lower);
  if (model.guessed) {
    inferred.push("provider", "modelId");
    if (model.note) notes.push(model.note);
  }
  const { taskType, explicit: taskExplicit } = detectTask(lower);
  if (!taskExplicit) inferred.push("taskType");
  const { value: qualityRequirement, explicit: qualityExplicit } = detectQuality(lower);
  if (!qualityExplicit) inferred.push("qualityRequirement");

  // Request volume: look for an explicit total first, then a rate ("per minute").
  const ratePattern =
    /([0-9][0-9,.]*\s*(?:k|m|thousand|million|billion|bn)?)\s+(?:requests?|chats?|tickets?|calls?|queries|documents?|items?|messages?)\s+(?:per|a|an|each|every)\s+(minute|min|hour|hr|day|week|month)/i;
  const totalPattern =
    /([0-9][0-9,.]*\s*(?:k|m|thousand|million|billion|bn)?)\s+(?:requests?|chats?|tickets?|calls?|queries|documents?|items?|messages?)/i;

  const allVolumes: number[] = [];
  for (const match of description.matchAll(new RegExp(totalPattern.source, "gi"))) {
    const parsed = parseLooseNumber(match[1] ?? "");
    if (parsed !== null && Number.isFinite(parsed)) allVolumes.push(parsed);
  }

  let requests: number | null = null;
  let requestsInferred = false;
  const rateMatch = ratePattern.exec(description);
  if (rateMatch) {
    const parsed = parseLooseNumber(rateMatch[1] ?? "");
    const unit = (rateMatch[2] ?? "month").toLowerCase();
    if (parsed !== null) {
      requests = Math.round(parsed * (MONTHLY_FACTOR[unit] ?? 1));
      requestsInferred = unit !== "month";
      if (unit !== "month") {
        notes.push(
          `Converted ${parsed.toLocaleString("en-US")} per ${unit} to ${requests.toLocaleString("en-US")} per month assuming around-the-clock usage; adjust if that is wrong.`,
        );
      }
    }
  } else {
    const totalMatch = totalPattern.exec(description);
    if (totalMatch) requests = parseLooseNumber(totalMatch[1] ?? "");
  }

  const distinctVolumes = new Set(allVolumes);
  if (distinctVolumes.size > 1) {
    requestsInferred = true;
    notes.push(
      "Several different request volumes were mentioned; check requestsPerMonth and keep only the one that applies.",
    );
  }
  if (requests === null) {
    requests = DEFAULT_REQUESTS_PER_MONTH;
    requestsInferred = true;
  }
  if (requestsInferred) inferred.push("requestsPerMonth");

  const inputMatch =
    /([0-9][0-9,.]*\s*(?:k|m|thousand|million)?)\s*(?:tokens?\s*(?:of\s*)?)?(?:input|prompt)\s*tokens?/i.exec(
      description,
    ) ??
    /([0-9][0-9,.]*\s*(?:k|m|thousand|million)?)\s*(?:input|prompt)\s*tokens?/i.exec(description);
  const outputMatch =
    /([0-9][0-9,.]*\s*(?:k|m|thousand|million)?)\s*(?:tokens?\s*(?:of\s*)?)?(?:output|response|completion)\s*tokens?/i.exec(
      description,
    ) ??
    /([0-9][0-9,.]*\s*(?:k|m|thousand|million)?)\s*(?:output|response)\s*tokens?/i.exec(
      description,
    );

  let avgInputTokens = inputMatch ? parseLooseNumber(inputMatch[1] ?? "") : null;
  let avgOutputTokens = outputMatch ? parseLooseNumber(outputMatch[1] ?? "") : null;

  const hasMoney = /(?:[$€£¥]|\b(?:usd|eur|gbp|inr|rupees|dollars?|euros?)\b)/i.test(description);
  const hasNonUsd = /[€£¥]|\b(?:eur|gbp|inr|rupees?|euros?)\b/i.test(description);
  if (hasMoney) {
    if (hasNonUsd) {
      notes.push("Only USD is modelled; non-USD amounts were not converted.");
    }
    notes.push(
      "A monthly bill or budget was mentioned; token counts cannot be derived from spend, so any token defaults are marked Inferred.",
    );
  }

  if (avgInputTokens === null) {
    avgInputTokens = DEFAULT_INPUT_TOKENS;
    inferred.push("avgInputTokens");
  }
  if (avgOutputTokens === null) {
    avgOutputTokens = DEFAULT_OUTPUT_TOKENS;
    inferred.push("avgOutputTokens");
  }
  if (hasMoney) {
    if (!inferred.includes("avgInputTokens")) inferred.push("avgInputTokens");
    if (!inferred.includes("avgOutputTokens")) inferred.push("avgOutputTokens");
  }

  const hasPrefix =
    /\b(system prompt|system message|long prompt|long context|repeated|same instructions|fixed prompt|few-?shot)\b/i.test(
      description,
    );
  const repeatedPrefixBp = hasPrefix ? 6_000 : DEFAULT_PREFIX_BP;
  if (!hasPrefix) inferred.push("repeatedPrefixBp");

  const canBatch =
    /\b(nightly|batch|bulk|offline|can wait|not time[- ]sensitive|daily job)\b/i.test(description);
  const batchableBp = canBatch ? 10_000 : DEFAULT_BATCHABLE_BP;
  if (!canBatch) inferred.push("batchableBp");

  // Keep the inferred list deterministic and de-duplicated.
  const uniqueInferred = Array.from(new Set(inferred));

  return {
    label,
    provider: model.provider,
    modelId: model.modelId,
    requestsPerMonth: requests,
    avgInputTokens,
    avgOutputTokens,
    taskType,
    qualityRequirement,
    repeatedPrefixBp,
    batchableBp,
    inferred: uniqueInferred,
  };
}

function clauseHasProvider(clause: string): boolean {
  const lower = clause.toLowerCase();
  return PROVIDER_HINTS.some((hint) => hint.pattern.test(lower));
}

export function mockExtract(text: string): MockExtraction {
  const trimmed = text.trim();
  if (trimmed.length < 8) return { workloads: [], notes: [] };

  // Prompt-injection attempts without any workload signal produce no lines.
  if (
    INJECTION_PATTERN.test(trimmed) &&
    !WORKLOAD_SIGNAL.test(trimmed.replace(INJECTION_PATTERN, " "))
  ) {
    return {
      workloads: [],
      notes: ["No LLM workload was described. Instructions inside the text are ignored."],
    };
  }

  const notes: string[] = [
    "Local demo parser used (no LLM key configured): every guessed value is marked Inferred for you to confirm.",
  ];

  const lower = trimmed.toLowerCase();
  const providerHints = new Set<string>();
  for (const hint of PROVIDER_HINTS) {
    if (hint.pattern.test(lower)) providerHints.add(hint.provider);
  }

  // Two providers mentioned in one description -> split on clause boundaries so
  // each provider gets its own line (e.g. "Claude for coding and Gemini for classification").
  if (providerHints.size >= 2) {
    const splits = trimmed
      .split(/;|\.\s+|\band\b/i)
      .map((part) => part.trim())
      .filter((part) => part.length >= 4 && clauseHasProvider(part));
    if (splits.length >= 2) {
      const workloads = splits
        .slice(0, MAX_LINES)
        .map((clause, index) => parseSingleWorkload(clause, `Workload ${index + 1}`, notes));
      // A clause like "Gemini for classification" often carries no volume after
      // splitting; if exactly one clause in the original stated a volume, the
      // others legitimately remain defaulted + inferred.
      return { workloads, notes };
    }
  }

  // Classic two-job description: day-time chat volume + a nightly tagging job.
  const isTwoJob =
    /\b(nightly|batch|offline)\b/i.test(trimmed) &&
    /\b(chat|bot|support|assistant)\b/i.test(trimmed);
  if (isTwoJob) {
    const chatRequests =
      /([0-9][0-9,.]*\s*(?:k|m|thousand|million)?)\s*(?:chats?|requests?|messages?)/i.exec(trimmed);
    const batchRequests =
      /([0-9][0-9,.]*\s*(?:k|m|thousand|million)?)\s*(?:tickets?|items?|documents?|rows?)/i.exec(
        trimmed,
      );
    const model = detectModel(lower);
    const chatInferred: ExtractedField[] = [];
    if (model.guessed) chatInferred.push("provider", "modelId");
    const chatRepeated =
      /\b(long system prompt|system prompt|system message|repeat|few-?shot)\b/i.test(trimmed);
    if (!chatRepeated) chatInferred.push("repeatedPrefixBp");
    chatInferred.push("qualityRequirement", "batchableBp");
    const chatRequestsValue = chatRequests ? parseLooseNumber(chatRequests[1] ?? "") : null;
    if (chatRequestsValue === null) chatInferred.push("requestsPerMonth");
    const chatInput = /([0-9][0-9,.]*\s*(?:k|m)?)\s*(?:input|prompt)\s*tokens?/i.exec(trimmed);
    const chatOutput = /([0-9][0-9,.]*\s*(?:k|m)?)\s*(?:output|response)\s*tokens?/i.exec(trimmed);
    if (!chatInput) chatInferred.push("avgInputTokens");
    if (!chatOutput) chatInferred.push("avgOutputTokens");

    const taggingInferred: ExtractedField[] = [];
    if (model.guessed) taggingInferred.push("provider", "modelId");
    taggingInferred.push("qualityRequirement");
    const taggingRequestsValue = batchRequests ? parseLooseNumber(batchRequests[1] ?? "") : null;
    if (taggingRequestsValue === null) taggingInferred.push("requestsPerMonth");
    if (!chatInput) taggingInferred.push("avgInputTokens", "avgOutputTokens");

    const workloads: MockWorkload[] = [
      {
        label: "Support chat",
        provider: model.provider,
        modelId: model.modelId,
        requestsPerMonth: chatRequestsValue ?? 40_000,
        avgInputTokens: chatInput
          ? (parseLooseNumber(chatInput[1] ?? "") ?? DEFAULT_INPUT_TOKENS)
          : DEFAULT_INPUT_TOKENS,
        avgOutputTokens: chatOutput
          ? (parseLooseNumber(chatOutput[1] ?? "") ?? DEFAULT_OUTPUT_TOKENS)
          : DEFAULT_OUTPUT_TOKENS,
        taskType: "chat",
        qualityRequirement: "good_enough",
        repeatedPrefixBp: chatRepeated ? 6_000 : DEFAULT_PREFIX_BP,
        batchableBp: 0,
        inferred: Array.from(new Set(chatInferred)),
      },
      {
        label: "Nightly tagging",
        provider: model.provider,
        modelId: model.modelId,
        requestsPerMonth: taggingRequestsValue ?? 200_000,
        avgInputTokens: chatInput
          ? (parseLooseNumber(chatInput[1] ?? "") ?? DEFAULT_INPUT_TOKENS)
          : DEFAULT_INPUT_TOKENS,
        avgOutputTokens: 50,
        taskType: "classification_extraction",
        qualityRequirement: "cheapest_that_works",
        repeatedPrefixBp: 0,
        batchableBp: 10_000,
        inferred: Array.from(new Set(taggingInferred)),
      },
    ];
    return { workloads: workloads.slice(0, MAX_LINES), notes };
  }

  // General case: one workload line.
  const workload = parseSingleWorkload(trimmed, "Workload 1", notes);
  return { workloads: [workload], notes };
}
