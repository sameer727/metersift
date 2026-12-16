import { describe, expect, it } from "vitest";

import {
  MODEL_CATALOG,
  PRICING_CATALOG,
  PRICING_CATALOG_VERSION,
  PRICING_CHECKED_AT,
  getModelPricing,
  listProviders,
} from "@/lib/pricing/catalog";
import { TASK_TYPES } from "@/lib/pricing/types";

describe("pricing catalog integrity", () => {
  it("covers the six required providers plus an extra open-weight host", () => {
    const providers = listProviders();
    for (const required of ["openai", "anthropic", "google", "mistral", "deepseek", "groq"]) {
      expect(providers).toContain(required);
    }
    expect(providers.length).toBeGreaterThanOrEqual(6);
  });

  it("has a flagship and a small model for every provider, and a mid-tier wherever the vendor publishes one", () => {
    const providers = listProviders();
    for (const provider of providers) {
      const tiers = MODEL_CATALOG.filter((m) => m.provider === provider).map((m) => m.providerTier);
      expect(tiers, `${provider} flagship`).toContain("flagship");
      expect(tiers, `${provider} small`).toContain("small");
      if (provider !== "deepseek") {
        expect(tiers, `${provider} mid`).toContain("mid");
      }
    }
  });

  it("has a flagship, mid-tier and smallest model for at least six providers", () => {
    const complete = listProviders().filter((p) => {
      const tiers = new Set(
        MODEL_CATALOG.filter((m) => m.provider === p).map((m) => m.providerTier),
      );
      return tiers.has("flagship") && tiers.has("mid") && tiers.has("small");
    });
    expect(complete.length).toBeGreaterThanOrEqual(6);
  });

  it("gives every model a positive input/output price, official source URL and verification date", () => {
    expect(PRICING_CATALOG.length).toBeGreaterThanOrEqual(18);
    for (const m of PRICING_CATALOG) {
      expect(m.standard.inputMicroUsdPer1M, m.modelId).toBeGreaterThan(0);
      expect(m.standard.outputMicroUsdPer1M, m.modelId).toBeGreaterThan(0);
      expect(Number.isInteger(m.standard.inputMicroUsdPer1M), m.modelId).toBe(true);
      expect(Number.isInteger(m.standard.outputMicroUsdPer1M), m.modelId).toBe(true);
      expect(m.sourceUrl, m.modelId).toMatch(/^https:\/\//);
      expect(m.checkedAt, m.modelId).toBe(PRICING_CHECKED_AT);
      expect(m.conditions.length, m.modelId).toBeGreaterThan(0);
    }
  });

  it("keeps cached prices below standard input prices and batch prices below standard prices", () => {
    for (const m of PRICING_CATALOG) {
      if (m.standard.cachedInputMicroUsdPer1M !== null) {
        expect(m.standard.cachedInputMicroUsdPer1M, m.modelId).toBeLessThan(
          m.standard.inputMicroUsdPer1M,
        );
      }
      if (m.batch !== null) {
        expect(m.batch.inputMicroUsdPer1M, m.modelId).toBeLessThan(m.standard.inputMicroUsdPer1M);
        expect(m.batch.outputMicroUsdPer1M, m.modelId).toBeLessThan(m.standard.outputMicroUsdPer1M);
      }
    }
  });

  it("defines a quality level for every task type on every model", () => {
    for (const m of MODEL_CATALOG) {
      for (const task of TASK_TYPES) {
        expect(m.quality[task], `${m.modelId} ${task}`).toBeTruthy();
      }
    }
  });

  it("exposes the catalog version and rejects unknown model ids", () => {
    expect(PRICING_CATALOG_VERSION).toMatch(/^2026\.12\.16/);
    expect(getModelPricing("gpt-6.3-astra")?.provider).toBe("openai");
    expect(getModelPricing("nope")).toBeUndefined();
  });

  it("includes the verified Dec 1 2026 Google price change for Gemini 4 Argon ($4/$20)", () => {
    const argon = getModelPricing("gemini-4-argon")!;
    expect(argon.standard.inputMicroUsdPer1M).toBe(4_000_000);
    expect(argon.standard.outputMicroUsdPer1M).toBe(20_000_000);
    expect(argon.conditions.join(" ").toLowerCase()).toContain("december 1, 2026");
  });

  it("marks DeepSeek as two published models with peak-rate pricing", () => {
    const ids = MODEL_CATALOG.filter((m) => m.provider === "deepseek").map((m) => m.modelId);
    expect(ids).toEqual(["deepseek-v4-pro", "deepseek-flash"]);
    const flash = getModelPricing("deepseek-flash")!;
    expect(flash.standard.inputMicroUsdPer1M).toBe(300_000); // $0.30 peak
    expect(flash.standard.cachedInputMicroUsdPer1M).toBe(6_000); // $0.006 peak
    expect(flash.standard.outputMicroUsdPer1M).toBe(1_200_000); // $1.20 peak
  });
});
