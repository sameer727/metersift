import path from "node:path";
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

// .mts keeps the config explicitly ESM, so Vite's upcoming native config
// loader no longer warns about ESM syntax in a CJS-loaded file, and
// import.meta.url resolves the project root without __dirname.
const rootDir = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": rootDir,
    },
  },
  test: {
    environment: "node",
    include: [
      "tests/unit/**/*.test.{ts,tsx}",
      "tests/integration/**/*.test.ts",
      "tests/independent/**/*.test.ts",
    ],
    coverage: {
      provider: "v8",
      reporter: ["text", "json-summary"],
      include: ["lib/audit-engine/**/*.ts", "lib/pricing/**/*.ts", "lib/validation/**/*.ts"],
      exclude: ["**/*.d.ts"],
    },
  },
});
