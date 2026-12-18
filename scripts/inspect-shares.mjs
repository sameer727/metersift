#!/usr/bin/env node
/**
 * Read-only inventory of public share records in production Supabase.
 * Prints only aggregate cost facts — never secrets, emails or input text.
 *
 * Usage: node --env-file=.env.local scripts/inspect-shares.mjs [publicId...]
 */
import { existsSync } from "node:fs";
import path from "node:path";

const envLocal = path.resolve(import.meta.dirname, "..", ".env.local");
try {
  if (existsSync(envLocal) && typeof process.loadEnvFile === "function") {
    process.loadEnvFile(envLocal);
  }
} catch {
  /* ignore */
}

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error("not_configured");
  process.exit(2);
}

const headers = { apikey: key, Authorization: `Bearer ${key}` };

async function get(path) {
  const res = await fetch(`${url}/rest/v1/${path}`, { headers });
  if (!res.ok) throw new Error(`${path} -> ${res.status} ${await res.text()}`);
  return res.json();
}

const ids = process.argv.slice(2);
const filter = ids.length ? `&public_id=in.(${ids.join(",")})` : "";
const shares = await get(
  `shared_reports?select=public_id,audit_id,created_at,revoked_at,sanitized_result${filter}&order=created_at.desc&limit=20`,
);

for (const s of shares) {
  const r = s.sanitized_result ?? {};
  const totals = r.totals ?? {};
  console.log(
    JSON.stringify({
      publicId: s.public_id,
      createdAt: s.created_at,
      revoked: s.revoked_at !== null,
      currentMicroUsd: totals.currentMonthlyMicroUsd ?? null,
      optimisedMicroUsd: totals.optimisedMonthlyMicroUsd ?? null,
      lines: Array.isArray(r.lines) ? r.lines.length : null,
      firstLine:
        Array.isArray(r.lines) && r.lines[0]
          ? {
              requests: r.lines[0].requestsPerMonth,
              inTok: r.lines[0].avgInputTokens,
              outTok: r.lines[0].avgOutputTokens,
              from: r.lines[0].currentModelId,
              to: r.lines[0].recommendedModelId,
            }
          : null,
    }),
  );
}
console.log(`count=${shares.length}`);
