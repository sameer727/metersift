import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import {
  PRICING_CATALOG,
  PRICING_CATALOG_VERSION,
  PRICING_CHECKED_AT,
} from "@/lib/pricing/catalog";
import type { ModelCatalogEntry } from "@/lib/pricing/types";
import {
  validateCatalog,
  validateModelTiersDoc,
  validatePricingSourcesDoc,
} from "@/lib/pricing/validate-catalog";

const meta = { checkedAt: PRICING_CHECKED_AT, version: PRICING_CATALOG_VERSION };
const root = process.cwd();
const pricingDoc = readFileSync(path.join(root, "PRICING_SOURCES.md"), "utf8");
const tiersDoc = readFileSync(path.join(root, "MODEL_TIERS.md"), "utf8");

function cloneCatalog(): ModelCatalogEntry[] {
  return structuredClone(PRICING_CATALOG) as ModelCatalogEntry[];
}

function codesOf(catalog: ModelCatalogEntry[]): string[] {
  return validateCatalog(catalog, meta).errors.map((e) => e.code);
}

describe("pricing catalog validator: the real catalog", () => {
  it("passes every catalog rule", () => {
    const result = validateCatalog(PRICING_CATALOG, meta);
    expect(result.errors).toEqual([]);
    expect(result.ok).toBe(true);
    expect(result.stats).toEqual({
      models: 23,
      providers: 7,
      openWeight: 9,
      preview: 1,
      deprecated: 1,
      withCacheRead: 18,
      withCacheWrite: 10,
      withBatch: 15,
    });
  });

  it("flags exactly one model as deprecated with a vendor deprecation citation", () => {
    const result = validateCatalog(PRICING_CATALOG, meta);
    const deprecated = PRICING_CATALOG.filter((m) => m.availability === "deprecated");
    expect(deprecated.map((m) => m.modelId)).toEqual(["gemini-4-argon"]);
    expect(result.warnings.some((w) => w.code === "deprecated_model")).toBe(true);
    expect(deprecated[0]!.conditions.some((c) => /deprecat/i.test(c))).toBe(true);
  });

  it("matches PRICING_SOURCES.md and MODEL_TIERS.md with no drift", () => {
    expect(validatePricingSourcesDoc(pricingDoc, PRICING_CATALOG, meta)).toEqual([]);
    expect(validateModelTiersDoc(tiersDoc, PRICING_CATALOG)).toEqual([]);
  });

  it("marks exactly one model as preview and flags it as a warning", () => {
    const result = validateCatalog(PRICING_CATALOG, meta);
    const preview = PRICING_CATALOG.filter((m) => m.availability === "preview");
    expect(preview.map((m) => m.modelId)).toEqual(["groq-qwen3.8-27b"]);
    expect(result.warnings.some((w) => w.code === "preview_model")).toBe(true);
  });
});

describe("pricing catalog validator: catches seeded defects", () => {
  it("catches duplicate model ids", () => {
    const catalog = cloneCatalog();
    catalog.push(structuredClone(catalog[0]!) as ModelCatalogEntry);
    expect(codesOf(catalog)).toContain("duplicate_model_id");
  });

  it("catches unit-wrong and fractional prices", () => {
    const dollars = cloneCatalog();
    (dollars[0]!.standard as { inputMicroUsdPer1M: number }).inputMicroUsdPer1M = 8; // $8 typed as micro-USD
    expect(codesOf(dollars)).toContain("price_unit_suspicious");

    const fractional = cloneCatalog();
    (fractional[0]!.standard as { outputMicroUsdPer1M: number }).outputMicroUsdPer1M = 40.5;
    expect(codesOf(fractional)).toContain("price_not_integer");

    const negative = cloneCatalog();
    (negative[0]!.standard as { inputMicroUsdPer1M: number }).inputMicroUsdPer1M = -1;
    expect(codesOf(negative)).toContain("price_non_positive");
  });

  it("catches cache prices that are not cheaper than input", () => {
    const catalog = cloneCatalog();
    (catalog[0]!.standard as { cachedInputMicroUsdPer1M: number | null }).cachedInputMicroUsdPer1M =
      catalog[0]!.standard.inputMicroUsdPer1M;
    expect(codesOf(catalog)).toContain("cache_read_not_cheaper");

    const writeOnly = cloneCatalog();
    (
      writeOnly[0]!.standard as { cachedInputMicroUsdPer1M: number | null }
    ).cachedInputMicroUsdPer1M = null;
    expect(codesOf(writeOnly)).toContain("cache_write_without_read");
  });

  it("catches unsupported or missing batch discounts and wrong batch math", () => {
    const groq = cloneCatalog();
    const groqModel = groq.find((m) => m.provider === "groq")!;
    (
      groqModel as { batch: { inputMicroUsdPer1M: number; outputMicroUsdPer1M: number } | null }
    ).batch = { inputMicroUsdPer1M: 165_000, outputMicroUsdPer1M: 355_000 };
    expect(codesOf(groq)).toContain("batch_unsupported_discount");

    const openaiMissing = cloneCatalog();
    const openaiModel = openaiMissing.find((m) => m.provider === "openai")!;
    (openaiModel as { batch: unknown }).batch = null;
    expect(codesOf(openaiMissing)).toContain("batch_missing");

    const badMath = cloneCatalog();
    const oa = badMath.find((m) => m.provider === "openai")!;
    (oa.batch as { inputMicroUsdPer1M: number }).inputMicroUsdPer1M = 3_000_000;
    expect(codesOf(badMath)).toContain("batch_not_half");

    const aboveStandard = cloneCatalog();
    const an = aboveStandard.find((m) => m.provider === "anthropic")!;
    (an.batch as { outputMicroUsdPer1M: number }).outputMicroUsdPer1M =
      an.standard.outputMicroUsdPer1M + 1;
    expect(codesOf(aboveStandard)).toContain("batch_output_above_standard");
  });

  it("catches missing or mismatched sources, tiers and preview flags", () => {
    const noSource = cloneCatalog();
    (noSource[0] as { sourceUrl: string }).sourceUrl = "";
    expect(codesOf(noSource)).toContain("source_missing");

    const wrongHost = cloneCatalog();
    (wrongHost[0] as { sourceUrl: string }).sourceUrl = "https://example.com/pricing";
    expect(codesOf(wrongHost)).toContain("source_host_mismatch");

    const wrongDate = cloneCatalog();
    (wrongDate[0] as { checkedAt: string }).checkedAt = "2026-12-01";
    expect(codesOf(wrongDate)).toContain("checked_at_mismatch");

    const badTier = cloneCatalog();
    (badTier[0] as { providerTier: string }).providerTier = "ultra";
    expect(codesOf(badTier)).toContain("tier_invalid");

    const previewUndocumented = cloneCatalog();
    const qwen = previewUndocumented.find((m) => m.availability === "preview")!;
    qwen.conditions = ["Priced per 1M tokens."];
    expect(codesOf(previewUndocumented)).toContain("preview_not_documented");

    const badContext = cloneCatalog();
    (badContext[0] as { contextWindowTokens: number | null }).contextWindowTokens = 1;
    expect(codesOf(badContext)).toContain("context_window_invalid");

    const badQuality = cloneCatalog();
    (badQuality[0]!.quality as Record<string, string>).chat = "super";
    expect(codesOf(badQuality)).toContain("quality_level_invalid");
  });

  it("flags documentation drift when the catalog changes without the docs", () => {
    const issueCodes = validatePricingSourcesDoc("outdated doc", PRICING_CATALOG, meta).map(
      (i) => i.code,
    );
    expect(issueCodes).toContain("doc_checked_date_missing");
    expect(issueCodes).toContain("doc_model_missing");
    expect(validateModelTiersDoc("outdated doc", PRICING_CATALOG).length).toBeGreaterThan(0);
  });
});
