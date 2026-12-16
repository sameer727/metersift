import {
  MODEL_AVAILABILITIES,
  PROVIDER_IDS,
  QUALITY_LEVELS,
  QUALITY_LEVEL_RANK,
  QUALITY_REQUIREMENTS,
  REQUIRED_QUALITY_RANK,
  TASK_TYPES,
  type ModelCatalogEntry,
  type ProviderId,
} from "./types";

/**
 * Machine-readable pricing-catalog validator.
 *
 * Run in CI via tests/unit/pricing/validator.test.ts and from the command line
 * with `npm run validate:pricing` (scripts/validate-pricing.mjs). It catches the
 * mistakes a hand-maintained price table is most likely to contain: duplicate
 * models, unit errors (dollars typed instead of micro-USD, fractional values),
 * negative or missing prices, cache/batch prices that exceed standard prices,
 * batch discounts claimed for providers that do not publish them, missing or
 * mismatched sources, wrong tiers/quality levels, and drift between the catalog
 * and PRICING_SOURCES.md / MODEL_TIERS.md.
 */

export interface PricingValidationIssue {
  code: string;
  modelId?: string;
  message: string;
}

export interface PricingValidationStats {
  models: number;
  providers: number;
  openWeight: number;
  preview: number;
  deprecated: number;
  withCacheRead: number;
  withCacheWrite: number;
  withBatch: number;
}

export interface PricingValidationResult {
  ok: boolean;
  errors: PricingValidationIssue[];
  warnings: PricingValidationIssue[];
  stats: PricingValidationStats;
}

export interface PricingCatalogMeta {
  checkedAt: string;
  version: string;
}

/** Official source hostnames allowed per provider (from PRICING_SOURCES.md). */
export const EXPECTED_SOURCE_HOSTS: Record<ProviderId, string[]> = {
  openai: ["platform.openai.com"],
  anthropic: ["www.anthropic.com"],
  google: ["cloud.google.com", "ai.google.dev"],
  deepseek: ["api-docs.deepseek.com"],
  mistral: ["docs.mistral.ai", "mistral.ai"],
  groq: ["console.groq.com"],
  together: ["www.together.ai"],
};

/** Providers whose fetched sources publish a verified 50% batch discount for chat models. */
export const BATCH_DISCOUNT_PROVIDERS: readonly ProviderId[] = [
  "openai",
  "anthropic",
  "google",
  "mistral",
];

/** Providers whose models must be open-weight by construction (hosted open-weight). */
export const MUST_BE_OPEN_WEIGHT: readonly ProviderId[] = ["groq", "together"];
/** Providers whose own models are always closed-weight. */
export const MUST_BE_CLOSED_WEIGHT: readonly ProviderId[] = ["openai", "anthropic", "google"];

/** Sanity bounds for a per-1M-token price in micro-USD: $0.001 to $1,000. */
export const MIN_PRICE_MICRO_USD = 1_000;
export const MAX_PRICE_MICRO_USD = 1_000_000_000;
const MAX_CONTEXT_WINDOW = 10_000_000;
const MIN_CONTEXT_WINDOW = 1_000;

const TIERS = ["flagship", "mid", "small"] as const;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const VERSION = /^\d{4}\.\d{2}\.\d{2}\.\d+$/;

function checkPrice(
  value: number | null,
  field: string,
  modelId: string,
  errors: PricingValidationIssue[],
  required: boolean,
): void {
  if (value === null) {
    if (required) errors.push({ code: "price_missing", modelId, message: `${field} is missing` });
    return;
  }
  if (typeof value !== "number" || !Number.isFinite(value)) {
    errors.push({
      code: "price_not_a_number",
      modelId,
      message: `${field} is not a finite number`,
    });
    return;
  }
  if (!Number.isInteger(value)) {
    errors.push({
      code: "price_not_integer",
      modelId,
      message: `${field}=${value} is not an integer number of micro-USD (unit-wrong or imported dollars?)`,
    });
  }
  if (value <= 0) {
    errors.push({ code: "price_non_positive", modelId, message: `${field}=${value} must be > 0` });
  } else if (value < MIN_PRICE_MICRO_USD) {
    errors.push({
      code: "price_unit_suspicious",
      modelId,
      message: `${field}=${value} micro-USD/1M is below $0.001 per 1M — looks like dollars or the wrong unit`,
    });
  } else if (value > MAX_PRICE_MICRO_USD) {
    errors.push({
      code: "price_out_of_range",
      modelId,
      message: `${field}=${value} micro-USD/1M exceeds $1,000 per 1M`,
    });
  }
}

export function validateCatalog(
  catalog: readonly ModelCatalogEntry[],
  meta: PricingCatalogMeta,
): PricingValidationResult {
  const errors: PricingValidationIssue[] = [];
  const warnings: PricingValidationIssue[] = [];
  const stats: PricingValidationStats = {
    models: catalog.length,
    providers: 0,
    openWeight: 0,
    preview: 0,
    deprecated: 0,
    withCacheRead: 0,
    withCacheWrite: 0,
    withBatch: 0,
  };
  const push = (code: string, message: string, modelId?: string) =>
    errors.push({ code, message, modelId });

  // ---- catalog-level metadata ----
  if (!VERSION.test(meta.version)) {
    push("version_invalid", `PRICING_CATALOG_VERSION "${meta.version}" is not YYYY.MM.DD.N`);
  }
  if (!ISO_DATE.test(meta.checkedAt) || Number.isNaN(Date.parse(meta.checkedAt))) {
    push("checked_at_invalid", `PRICING_CHECKED_AT "${meta.checkedAt}" is not an ISO date`);
  } else if (!meta.version.startsWith(meta.checkedAt.replaceAll("-", ".") + ".")) {
    push(
      "version_date_mismatch",
      `PRICING_CATALOG_VERSION "${meta.version}" does not start with checked date "${meta.checkedAt}"`,
    );
  }
  if (catalog.length === 0) push("catalog_empty", "Catalog has no models");

  // ---- uniqueness ----
  const seenIds = new Set<string>();
  const seenNames = new Set<string>();
  for (const model of catalog) {
    if (seenIds.has(model.modelId)) {
      push("duplicate_model_id", `Duplicate modelId "${model.modelId}"`, model.modelId);
    }
    seenIds.add(model.modelId);
    const nameKey = `${model.provider}:${model.displayName.toLowerCase()}`;
    if (seenNames.has(nameKey)) {
      push("duplicate_display_name", `Duplicate displayName "${model.displayName}"`, model.modelId);
    }
    seenNames.add(nameKey);
  }

  // ---- per-model validation ----
  for (const model of catalog) {
    const id = model.modelId;
    if (!id || !/^[a-z0-9][a-z0-9.-]*$/.test(id)) {
      push("model_id_format", `modelId "${id}" should be lowercase slug format`, id);
    }
    if (!PROVIDER_IDS.includes(model.provider)) {
      push("provider_invalid", `Unknown provider "${String(model.provider)}"`, id);
    }
    if (!TIERS.includes(model.providerTier)) {
      push("tier_invalid", `Invalid providerTier "${String(model.providerTier)}"`, id);
    }
    if (!MODEL_AVAILABILITIES.includes(model.availability)) {
      push("availability_invalid", `Invalid availability "${String(model.availability)}"`, id);
    }
    if (model.availability === "preview") {
      stats.preview += 1;
      if (!model.conditions.some((c) => /preview/i.test(c))) {
        push("preview_not_documented", "Preview model must say so in conditions", id);
      }
      warnings.push({
        code: "preview_model",
        modelId: id,
        message: `${id} is a preview model; vendors may change or withdraw preview pricing`,
      });
    }
    if (model.availability === "deprecated") {
      stats.deprecated += 1;
      if (!model.conditions.some((c) => /deprecat/i.test(c))) {
        push(
          "deprecated_not_documented",
          "Deprecated model must cite the vendor deprecation in conditions",
          id,
        );
      }
      warnings.push({
        code: "deprecated_model",
        modelId: id,
        message: `${id} is deprecated by the vendor; kept for pricing existing usage only`,
      });
    }
    if (MUST_BE_OPEN_WEIGHT.includes(model.provider) && !model.openWeight) {
      push("open_weight_inconsistent", `Models hosted by ${model.provider} must be openWeight`, id);
    }
    if (MUST_BE_CLOSED_WEIGHT.includes(model.provider) && model.openWeight) {
      push("open_weight_inconsistent", `${model.provider} models are closed-weight`, id);
    }
    if (model.openWeight) stats.openWeight += 1;

    // Source URL + checked date
    if (!model.sourceUrl || !/^https:\/\//.test(model.sourceUrl)) {
      push("source_missing", `sourceUrl "${model.sourceUrl}" must be an https URL`, id);
    } else {
      let host = "";
      try {
        host = new URL(model.sourceUrl).hostname;
      } catch {
        push("source_invalid_url", `sourceUrl "${model.sourceUrl}" is not a valid URL`, id);
      }
      const allowed = EXPECTED_SOURCE_HOSTS[model.provider as ProviderId];
      if (host && allowed && !allowed.includes(host)) {
        push(
          "source_host_mismatch",
          `sourceUrl host "${host}" is not an official ${model.provider} pricing host (${allowed.join(", ")})`,
          id,
        );
      }
    }
    if (!ISO_DATE.test(model.checkedAt) || Number.isNaN(Date.parse(model.checkedAt))) {
      push("checked_at_invalid", `checkedAt "${model.checkedAt}" is not an ISO date`, id);
    } else if (model.checkedAt !== meta.checkedAt) {
      push(
        "checked_at_mismatch",
        `checkedAt "${model.checkedAt}" differs from PRICING_CHECKED_AT "${meta.checkedAt}"`,
        id,
      );
    }
    if (!Array.isArray(model.conditions) || model.conditions.length === 0) {
      push("conditions_missing", "Model must document at least one pricing condition", id);
    }

    // Prices
    checkPrice(model.standard.inputMicroUsdPer1M, "standard.inputMicroUsdPer1M", id, errors, true);
    checkPrice(
      model.standard.outputMicroUsdPer1M,
      "standard.outputMicroUsdPer1M",
      id,
      errors,
      true,
    );

    const inPrice = model.standard.inputMicroUsdPer1M;
    const cached = model.standard.cachedInputMicroUsdPer1M;
    const write = model.standard.cacheWriteMicroUsdPer1M;
    if (cached !== null) {
      stats.withCacheRead += 1;
      checkPrice(cached, "standard.cachedInputMicroUsdPer1M", id, errors, true);
      if (Number.isFinite(cached) && cached >= inPrice) {
        push(
          "cache_read_not_cheaper",
          `cachedInput (${cached}) must be cheaper than input (${inPrice})`,
          id,
        );
      }
    }
    if (write !== null) {
      stats.withCacheWrite += 1;
      checkPrice(write, "standard.cacheWriteMicroUsdPer1M", id, errors, true);
      if (cached === null) {
        push("cache_write_without_read", "cacheWrite price set but cachedInput price is null", id);
      }
      if (Number.isFinite(write) && write > inPrice * 20) {
        push("cache_write_implausible", `cacheWrite (${write}) exceeds 20× input (${inPrice})`, id);
      }
    }

    // Batch
    const supportsBatch = BATCH_DISCOUNT_PROVIDERS.includes(model.provider);
    if (model.batch === null) {
      if (supportsBatch) {
        push(
          "batch_missing",
          `${model.provider} publishes a verified 50% batch discount; batch prices must be set (or the provider list updated with a source)`,
          id,
        );
      }
    } else {
      stats.withBatch += 1;
      if (!supportsBatch) {
        push(
          "batch_unsupported_discount",
          `${model.provider} has no verified batch discount in the sources; batch must be null`,
          id,
        );
      }
      checkPrice(model.batch.inputMicroUsdPer1M, "batch.inputMicroUsdPer1M", id, errors, true);
      checkPrice(model.batch.outputMicroUsdPer1M, "batch.outputMicroUsdPer1M", id, errors, true);
      if (model.batch.inputMicroUsdPer1M > inPrice) {
        push("batch_input_above_standard", "Batch input price is higher than standard input", id);
      }
      if (model.batch.outputMicroUsdPer1M > model.standard.outputMicroUsdPer1M) {
        push(
          "batch_output_above_standard",
          "Batch output price is higher than standard output",
          id,
        );
      }
      if (
        supportsBatch &&
        (model.batch.inputMicroUsdPer1M * 2 !== inPrice ||
          model.batch.outputMicroUsdPer1M * 2 !== model.standard.outputMicroUsdPer1M)
      ) {
        push(
          "batch_not_half",
          "Batch prices must equal the verified 50% discount (2 × batch = standard) for both input and output",
          id,
        );
      }
    }

    // Context window
    if (model.contextWindowTokens !== null) {
      const cw = model.contextWindowTokens;
      if (!Number.isInteger(cw) || cw < MIN_CONTEXT_WINDOW || cw > MAX_CONTEXT_WINDOW) {
        push(
          "context_window_invalid",
          `contextWindowTokens=${String(cw)} is not an integer between ${MIN_CONTEXT_WINDOW} and ${MAX_CONTEXT_WINDOW}`,
          id,
        );
      }
    }

    // Quality levels: exactly the six task types, each a valid level.
    const qualityKeys = Object.keys(model.quality);
    for (const task of TASK_TYPES) {
      const level = model.quality[task];
      if (!QUALITY_LEVELS.includes(level)) {
        push(
          "quality_level_invalid",
          `quality.${task}="${String(level)}" is not a valid level`,
          id,
        );
      }
    }
    for (const key of qualityKeys) {
      if (!TASK_TYPES.includes(key as (typeof TASK_TYPES)[number])) {
        push("quality_extra_task", `quality has unknown task type "${key}"`, id);
      }
    }

    if (!Array.isArray(model.capabilities) || model.capabilities.length === 0) {
      push("capabilities_missing", "Model must list at least one capability", id);
    }
  }

  // ---- coverage checks ----
  const providersPresent = new Set(catalog.map((m) => m.provider));
  stats.providers = providersPresent.size;
  for (const provider of PROVIDER_IDS) {
    const models = catalog.filter((m) => m.provider === provider);
    if (models.length === 0) {
      push("provider_missing", `Provider "${provider}" has no models in the catalog`);
      continue;
    }
    if (models.length < 2) {
      warnings.push({
        code: "provider_thin",
        message: `Provider "${provider}" has only ${models.length} model; comparisons are weak`,
      });
    }
    if (!models.some((m) => m.availability === "public")) {
      push("provider_no_public_model", `Provider "${provider}" has only preview models`);
    }
    const tiers = new Set(models.map((m) => m.providerTier));
    if (tiers.has("flagship") && !models.some((m) => m.providerTier === "flagship")) {
      push("provider_no_flagship", `Provider "${provider}" has no flagship model`);
    }
  }

  // Every task type + quality requirement must have at least one qualifying model,
  // otherwise runAudit can never return an alternative for that combination.
  for (const task of TASK_TYPES) {
    for (const requirement of QUALITY_REQUIREMENTS) {
      const needed = REQUIRED_QUALITY_RANK[requirement];
      const hasCandidate = catalog.some(
        (m) => QUALITY_LEVEL_RANK[m.quality[task] ?? "light"] >= needed,
      );
      if (!hasCandidate) {
        push(
          "quality_coverage_gap",
          `No model qualifies for task="${task}" with qualityRequirement="${requirement}"`,
        );
      }
    }
  }

  return { ok: errors.length === 0, errors, warnings, stats };
}

/** Cross-check PRICING_SOURCES.md against the catalog. */
export function validatePricingSourcesDoc(
  markdown: string,
  catalog: readonly ModelCatalogEntry[],
  meta: PricingCatalogMeta,
): PricingValidationIssue[] {
  const issues: PricingValidationIssue[] = [];
  if (!markdown.includes(meta.checkedAt)) {
    issues.push({
      code: "doc_checked_date_missing",
      message: `PRICING_SOURCES.md does not mention the checked date ${meta.checkedAt}`,
    });
  }
  if (!markdown.includes(meta.version)) {
    issues.push({
      code: "doc_version_missing",
      message: `PRICING_SOURCES.md does not mention catalog version ${meta.version}`,
    });
  }
  for (const model of catalog) {
    if (!markdown.includes(model.modelId)) {
      issues.push({
        code: "doc_model_missing",
        modelId: model.modelId,
        message: `${model.modelId} is not documented in PRICING_SOURCES.md`,
      });
    }
    if (!markdown.includes(model.sourceUrl)) {
      issues.push({
        code: "doc_source_missing",
        modelId: model.modelId,
        message: `Source URL ${model.sourceUrl} for ${model.modelId} is missing from PRICING_SOURCES.md`,
      });
    }
    if (model.availability === "preview" && !/preview/i.test(markdown)) {
      issues.push({
        code: "doc_preview_missing",
        modelId: model.modelId,
        message: `${model.modelId} is preview but PRICING_SOURCES.md does not flag preview models`,
      });
    }
    if (model.availability === "deprecated" && !/deprecat/i.test(markdown)) {
      issues.push({
        code: "doc_deprecated_missing",
        modelId: model.modelId,
        message: `${model.modelId} is deprecated but PRICING_SOURCES.md does not flag deprecation`,
      });
    }
  }
  return issues;
}

/** Cross-check MODEL_TIERS.md against the catalog's provider tiers. */
export function validateModelTiersDoc(
  markdown: string,
  catalog: readonly ModelCatalogEntry[],
): PricingValidationIssue[] {
  const issues: PricingValidationIssue[] = [];
  for (const model of catalog) {
    const row = markdown
      .split(/\r?\n/)
      .find((line) => line.trimStart().startsWith(`| ${model.modelId}`));
    if (!row) {
      issues.push({
        code: "tiers_model_missing",
        modelId: model.modelId,
        message: `${model.modelId} has no row in MODEL_TIERS.md`,
      });
      continue;
    }
    const cells = row.split("|").map((c) => c.trim());
    if (!cells.some((c) => c.startsWith(model.providerTier))) {
      issues.push({
        code: "tiers_tier_mismatch",
        modelId: model.modelId,
        message: `${model.modelId} row in MODEL_TIERS.md does not show providerTier "${model.providerTier}"`,
      });
    }
    if (model.availability === "preview" && !/preview/i.test(row)) {
      issues.push({
        code: "tiers_preview_missing",
        modelId: model.modelId,
        message: `${model.modelId} is preview but its row in MODEL_TIERS.md does not say preview`,
      });
    }
    if (model.availability === "deprecated" && !/deprecat/i.test(row)) {
      issues.push({
        code: "tiers_deprecated_missing",
        modelId: model.modelId,
        message: `${model.modelId} is deprecated but its row in MODEL_TIERS.md does not say deprecated`,
      });
    }
  }
  for (const requirement of QUALITY_REQUIREMENTS) {
    if (!markdown.toLowerCase().includes(requirement.replaceAll("_", " "))) {
      issues.push({
        code: "tiers_requirement_missing",
        message: `MODEL_TIERS.md does not document quality requirement "${requirement}"`,
      });
    }
  }
  return issues;
}
