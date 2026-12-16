/** Parse "40k", "200,000", "1.5m" into an integer. Returns null on failure. */
export function parseLooseNumber(raw: string): number | null {
  const cleaned = raw.trim().toLowerCase().replace(/,/g, "").replace(/\s+/g, "");
  const match = cleaned.match(/^([0-9]*\.?[0-9]+)(k|m)?$/);
  if (!match) return null;
  const value = Number(match[1]);
  if (!Number.isFinite(value)) return null;
  const multiplier = match[2] === "k" ? 1_000 : match[2] === "m" ? 1_000_000 : 1;
  return Math.round(value * multiplier);
}

function detectModel(lower: string): { provider: string; modelId: string; guessed: boolean } {
  if (lower.includes("claude") || lower.includes("anthropic")) {
    if (lower.includes("haiku"))
      return { provider: "anthropic", modelId: "claude-haiku-5-5", guessed: false };
    if (lower.includes("sonnet"))
      return { provider: "anthropic", modelId: "claude-sonnet-5-5", guessed: false };
    return { provider: "anthropic", modelId: "claude-fable-5-2", guessed: false };
  }
  if (lower.includes("gemini") || lower.includes("google")) {
    if (lower.includes("hydrogen"))
      return { provider: "google", modelId: "gemini-4-hydrogen", guessed: false };
    if (lower.includes("neon"))
      return { provider: "google", modelId: "gemini-4-neon", guessed: false };
    return { provider: "google", modelId: "gemini-4-argon", guessed: false };
  }
  if (lower.includes("deepseek")) {
    return { provider: "deepseek", modelId: "deepseek-v4-pro", guessed: false };
  }
  if (lower.includes("mistral")) {
    if (lower.includes("ministral"))
      return { provider: "mistral", modelId: "ministral-3-3b", guessed: false };
    if (lower.includes("small"))
      return { provider: "mistral", modelId: "mistral-small-4", guessed: false };
    return { provider: "mistral", modelId: "mistral-large-4", guessed: false };
  }
  if (lower.includes("groq") || lower.includes("gpt-oss")) {
    if (lower.includes("20b"))
      return { provider: "groq", modelId: "groq-gpt-oss-20b", guessed: false };
    return { provider: "groq", modelId: "groq-gpt-oss-120b", guessed: false };
  }
  if (lower.includes("together") || lower.includes("kimi")) {
    return { provider: "together", modelId: "together-kimi-k3.1-pro", guessed: false };
  }
  if (
    lower.includes("gpt-4-class") ||
    lower.includes("premium llm") ||
    lower.includes("frontier")
  ) {
    return { provider: "openai", modelId: "gpt-6.3-astra", guessed: true };
  }
  if (lower.includes("luna")) return { provider: "openai", modelId: "gpt-6-luna", guessed: false };
  if (lower.includes("sol")) return { provider: "openai", modelId: "gpt-6.2-sol", guessed: false };
  if (lower.includes("terra"))
    return { provider: "openai", modelId: "gpt-6.1-terra", guessed: false };
  if (lower.includes("astra") || lower.includes("gpt") || lower.includes("openai")) {
    return { provider: "openai", modelId: "gpt-6.3-astra", guessed: false };
  }
  return { provider: "openai", modelId: "gpt-6.3-astra", guessed: true };
}

/**
 * Deterministic keyword/number heuristic used when no LLM key is configured
 * (and in tests). It is a local demo parser, NOT an LLM. Its output passes
 * through the same schema validation as a real model response.
 */
export function mockExtract(userPrompt: string): {
  workloads: Array<Record<string, unknown>>;
  notes: string[];
} {
  const description = (
    userPrompt.match(/<description>([\s\S]*?)<\/description>/)?.[1] ?? userPrompt
  ).trim();
  const lower = description.toLowerCase();
  if (lower.length < 8) {
    return { workloads: [], notes: ["Description is too short to extract a workload."] };
  }

  const model = detectModel(lower);
  const common: string[] = [];
  if (model.guessed) common.push("provider", "modelId");

  const requestMatch = lower.match(
    /([0-9][0-9,.]*\s?[km]?)\s+(?:requests|chats|tickets|calls|queries|documents|items|messages)/,
  );
  const requestValue = requestMatch ? parseLooseNumber(requestMatch[1]!) : null;

  const inputMatch =
    lower.match(/([0-9][0-9,.]*\s?[km]?)\s*tokens?\s*(?:of\s*)?(?:input|prompt)/) ??
    lower.match(/(?:input|prompt)[^0-9]{0,15}([0-9][0-9,.]*\s?[km]?)/);
  const inputValue = inputMatch ? parseLooseNumber(inputMatch[1]!) : null;

  const outputMatch =
    lower.match(/([0-9][0-9,.]*\s?[km]?)\s*tokens?\s*(?:of\s*)?(?:output|response)/) ??
    lower.match(/(?:output|response)[^0-9]{0,15}([0-9][0-9,.]*\s?[km]?)/);
  const outputValue = outputMatch ? parseLooseNumber(outputMatch[1]!) : null;

  const isTwoJob =
    /nightly/.test(lower) && /(tag|classif|extract)/.test(lower) && /(chat|support)/.test(lower);

  if (isTwoJob) {
    const chatRequests = /([0-9][0-9,.]*\s?[km]?)\s+(?:chats|conversations)/.exec(lower);
    const tagRequests = /([0-9][0-9,.]*\s?[km]?)\s+tickets/.exec(lower);
    return {
      workloads: [
        {
          label: "Support chat",
          provider: model.provider,
          modelId: model.modelId,
          requestsPerMonth: chatRequests ? (parseLooseNumber(chatRequests[1]!) ?? 40_000) : 40_000,
          avgInputTokens: inputValue ?? 2_000,
          avgOutputTokens: outputValue ?? 400,
          taskType: "chat",
          qualityRequirement: "good_enough",
          repeatedPrefixBp: /system prompt|shared/.test(lower) ? 6_000 : 3_000,
          batchableBp: 0,
          inferred: [
            ...common,
            ...(chatRequests ? [] : ["requestsPerMonth"]),
            ...(inputValue === null ? ["avgInputTokens"] : []),
            ...(outputValue === null ? ["avgOutputTokens"] : []),
            "qualityRequirement",
            ...(/system prompt|shared/.test(lower) ? [] : ["repeatedPrefixBp"]),
          ],
        },
        {
          label: "Nightly ticket tagging",
          provider: model.provider,
          modelId: model.modelId,
          requestsPerMonth: tagRequests ? (parseLooseNumber(tagRequests[1]!) ?? 200_000) : 200_000,
          avgInputTokens: 1_500,
          avgOutputTokens: 100,
          taskType: "classification_extraction",
          qualityRequirement: "cheapest_that_works",
          repeatedPrefixBp: 0,
          batchableBp: 10_000,
          inferred: [
            ...common,
            "avgInputTokens",
            "avgOutputTokens",
            "qualityRequirement",
            "repeatedPrefixBp",
          ],
        },
      ],
      notes: [
        "Parsed by the local demo parser (no LLM key configured). Review every field before running the audit.",
      ],
    };
  }

  let taskType = "chat";
  if (/classif|tag|extract/.test(lower)) taskType = "classification_extraction";
  else if (/summar/.test(lower)) taskType = "summarisation";
  else if (/code|program/.test(lower)) taskType = "code_generation";
  else if (/rag|retriev|faq/.test(lower)) taskType = "rag_qa";
  else if (/agent|multi-step|workflow/.test(lower)) taskType = "agentic_multi_step";

  let qualityRequirement = "good_enough";
  if (/must stay frontier|frontier|highest quality|must be best/.test(lower)) {
    qualityRequirement = "must_stay_frontier";
  } else if (/cheapest|lowest cost|cost-sensitive|cheap that works/.test(lower)) {
    qualityRequirement = "cheapest_that_works";
  }

  const hasPrefix = /system prompt|shared context|repeated prefix/.test(lower);
  const canBatch = /nightly|batch|bulk|daily|can wait/.test(lower);

  const inferred = [
    ...common,
    ...(requestValue === null ? ["requestsPerMonth"] : []),
    ...(inputValue === null ? ["avgInputTokens"] : []),
    ...(outputValue === null ? ["avgOutputTokens"] : []),
    ...(qualityRequirement === "good_enough" ? ["qualityRequirement"] : []),
    ...(hasPrefix ? [] : ["repeatedPrefixBp"]),
    ...(canBatch ? [] : ["batchableBp"]),
  ];

  return {
    workloads: [
      {
        label: "Workload 1",
        provider: model.provider,
        modelId: model.modelId,
        requestsPerMonth: requestValue ?? 50_000,
        avgInputTokens: inputValue ?? (/long/.test(lower) ? 3_000 : 1_500),
        avgOutputTokens: outputValue ?? 400,
        taskType,
        qualityRequirement,
        repeatedPrefixBp: hasPrefix ? 6_000 : 3_000,
        batchableBp: canBatch ? 8_000 : 0,
        inferred: [...new Set(inferred)],
      },
    ],
    notes: [
      "Parsed by the local demo parser (no LLM key configured). Review every field before running the audit.",
    ],
  };
}
