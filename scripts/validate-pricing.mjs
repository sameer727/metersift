#!/usr/bin/env node
/**
 * Machine-readable pricing catalog validator.
 *
 * Usage: npm run validate:pricing
 * Prints a JSON report to stdout and exits non-zero when any rule fails.
 * Loads the TypeScript catalog through Vite's SSR module loader so the script
 * needs no build step and works on Windows, macOS and Linux.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const server = await createServer({
  root,
  configFile: false,
  logLevel: "error",
  server: { middlewareMode: true },
  appType: "custom",
});

try {
  const catalogModule = await server.ssrLoadModule("/lib/pricing/catalog.ts");
  const validator = await server.ssrLoadModule("/lib/pricing/validate-catalog.ts");
  const meta = {
    checkedAt: catalogModule.PRICING_CHECKED_AT,
    version: catalogModule.PRICING_CATALOG_VERSION,
  };
  const catalog = catalogModule.PRICING_CATALOG;
  const result = validator.validateCatalog(catalog, meta);
  const pricingDoc = readFileSync(path.join(root, "PRICING_SOURCES.md"), "utf8");
  const tiersDoc = readFileSync(path.join(root, "MODEL_TIERS.md"), "utf8");
  const docIssues = [
    ...validator.validatePricingSourcesDoc(pricingDoc, catalog, meta),
    ...validator.validateModelTiersDoc(tiersDoc, catalog),
  ];
  const ok = result.ok && docIssues.length === 0;
  const report = {
    ok,
    checkedAt: meta.checkedAt,
    version: meta.version,
    stats: result.stats,
    warnings: result.warnings,
    errors: [...result.errors, ...docIssues],
  };
  console.log(JSON.stringify(report, null, 2));
  process.exitCode = ok ? 0 : 1;
} finally {
  await server.close();
}
