#!/usr/bin/env node
/**
 * Non-destructive Supabase smoke test.
 *
 * Usage: npm run smoke:supabase   (reads .env.local if present, or real env vars)
 *
 * Reads SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and optionally SUPABASE_ANON_KEY.
 * It performs ONLY GET requests against PostgREST metadata and `limit=0`
 * selects. It never inserts, updates, deletes or calls the budget RPC (calling
 * reserve_llm_budget would increment a counter).
 *
 * Exit status = distinct failure status (see `status` in the JSON report):
 *   success            0   schema, RPC and RLS behaviour look right
 *   connection_failed  1   network/DNS/timeout reaching Supabase
 *   permission_denied  1   service-role key rejected
 *   schema_missing     1   migration 0001_init.sql has not been applied
 *   migration_mismatch 1   tables exist but columns or reserve_llm_budget are missing/old
 *   rls_exposure       1   anon key can read rows or see the budget RPC
 *   not_configured     2   SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY not set
 */
import { existsSync } from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
try {
  const envLocal = path.join(root, ".env.local");
  if (existsSync(envLocal) && typeof process.loadEnvFile === "function") {
    process.loadEnvFile(envLocal);
  }
} catch {
  // Ignore a malformed .env.local here; the app itself will report it.
}

const rawUrl = (process.env.SUPABASE_URL ?? "").trim();
const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY ?? "").trim();
const anonKey = (process.env.SUPABASE_ANON_KEY ?? "").trim();

const EXPECTED = {
  audits: [
    "id",
    "access_id_hash",
    "created_at",
    "currency",
    "team_size",
    "primary_use_case",
    "input_snapshot",
    "result_snapshot",
    "pricing_version",
    "expires_at",
  ],
  shared_reports: ["public_id", "audit_id", "sanitized_result", "created_at", "revoked_at"],
  leads: [
    "id",
    "audit_id",
    "email",
    "company_name",
    "role",
    "spend_band",
    "marketing_consent",
    "idempotency_key",
    "created_at",
  ],
  email_deliveries: [
    "id",
    "lead_id",
    "idempotency_key",
    "provider_message_id",
    "status",
    "attempt_count",
    "last_error",
    "created_at",
    "updated_at",
  ],
  analytics_events: [
    "id",
    "anonymous_session_id",
    "event_name",
    "sanitized_properties",
    "created_at",
  ],
  llm_spend: ["day", "spent_micro_usd", "calls", "updated_at"],
};

function finish(status, message, details = {}) {
  console.log(
    JSON.stringify({ status, message, checkedAt: new Date().toISOString(), ...details }, null, 2),
  );
  process.exit(status === "success" ? 0 : status === "not_configured" ? 2 : 1);
}

if (!rawUrl || !serviceKey) {
  finish(
    "not_configured",
    "Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local or the environment.",
  );
}

let baseUrl;
try {
  const parsed = new URL(rawUrl);
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") throw new Error("bad protocol");
  baseUrl = `${parsed.origin}${parsed.pathname.replace(/\/$/, "")}/rest/v1`;
} catch {
  finish("connection_failed", "SUPABASE_URL is not a valid http(s) URL.");
}

async function rest(route, { key, method = "GET", extraHeaders = {} } = {}) {
  try {
    const response = await fetch(`${baseUrl}${route}`, {
      method,
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        Accept: "application/json",
        ...extraHeaders,
      },
      signal: AbortSignal.timeout(15_000),
    });
    const text = await response.text();
    let body = null;
    try {
      body = text ? JSON.parse(text) : null;
    } catch {
      body = text.slice(0, 200);
    }
    return { ok: true, status: response.status, body };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : String(error) };
  }
}

// 1. Connectivity + OpenAPI paths (read-only).
const rootResp = await rest("/", { key: serviceKey });
if (!rootResp.ok) {
  finish("connection_failed", "Could not reach Supabase PostgREST.", { error: rootResp.error });
}
if (rootResp.status === 401 || rootResp.status === 403) {
  finish("permission_denied", "Supabase rejected SUPABASE_SERVICE_ROLE_KEY.");
}
if (rootResp.status < 200 || rootResp.status >= 300) {
  finish("connection_failed", `Unexpected PostgREST response (${rootResp.status}).`, {
    body: rootResp.body,
  });
}
const servicePaths = Object.keys((rootResp.body && rootResp.body.paths) || {});

// 2. Tables + expected columns (limit=0 selects read no rows).
const tables = [];
for (const [table, columns] of Object.entries(EXPECTED)) {
  const resp = await rest(`/${table}?select=${columns.join(",")}&limit=0`, { key: serviceKey });
  if (resp.ok && resp.status === 200) {
    tables.push({ table, status: "ok" });
    continue;
  }
  if (resp.ok && (resp.status === 401 || resp.status === 403)) {
    finish("permission_denied", `Service role cannot read public.${table}.`, { tables });
  }
  if (resp.ok && resp.status === 404) {
    finish(
      "schema_missing",
      `Table public.${table} does not exist. Apply supabase/migrations/0001_init.sql.`,
      {
        tables,
      },
    );
  }
  if (resp.ok && resp.status === 400) {
    const code = resp.body && typeof resp.body === "object" ? resp.body.code : undefined;
    const message =
      resp.body && typeof resp.body === "object" ? resp.body.message : String(resp.body);
    if (code === "42703" || /column .* does not exist/i.test(String(message))) {
      finish(
        "migration_mismatch",
        `Table public.${table} exists but is missing expected columns (old or partial migration).`,
        { tables, detail: message },
      );
    }
    if (code === "42P01" || /relation .* does not exist/i.test(String(message))) {
      finish(
        "schema_missing",
        `Table public.${table} does not exist. Apply supabase/migrations/0001_init.sql.`,
        {
          tables,
          detail: message,
        },
      );
    }
    finish("migration_mismatch", `Unexpected error reading public.${table}: ${message}`, {
      tables,
    });
  }
  finish("connection_failed", `Unexpected response reading public.${table}.`, {
    tables,
    status: resp.status ?? null,
    error: resp.error,
    body: resp.body,
  });
}

// 3. Budget RPC present in the service-role OpenAPI paths.
if (!servicePaths.includes("/rpc/reserve_llm_budget")) {
  finish(
    "migration_mismatch",
    "Function public.reserve_llm_budget is missing (or PostgREST schema cache is stale). Re-run supabase/migrations/0001_init.sql.",
    { tables },
  );
}

// 4. RLS probe with the anon key when provided (never mutates).
const rls = [];
let rlsExposed = false;
let rpcAnonExposed = false;
if (anonKey) {
  const anonRoot = await rest("/", { key: anonKey });
  if (anonRoot.ok && anonRoot.status === 200 && anonRoot.body && anonRoot.body.paths) {
    rpcAnonExposed = Object.keys(anonRoot.body.paths).includes("/rpc/reserve_llm_budget");
  }
  for (const table of Object.keys(EXPECTED)) {
    const resp = await rest(`/${table}?select=*&limit=1`, { key: anonKey });
    if (!resp.ok) {
      rls.push({ table, status: "blocked_or_unreachable" });
      continue;
    }
    if (resp.status === 401 || resp.status === 403) {
      rls.push({ table, status: "denied" });
      continue;
    }
    if (resp.status === 200 && Array.isArray(resp.body)) {
      if (resp.body.length > 0) {
        rlsExposed = true;
        rls.push({ table, status: "rows_visible_to_anon" });
      } else {
        rls.push({ table, status: "empty_or_hidden" });
      }
      continue;
    }
    rls.push({ table, status: `unexpected_status_${resp.status}` });
  }
  if (rlsExposed) {
    finish(
      "rls_exposure",
      "The anon key can read rows. RLS/grants are not locked down; re-apply the migration.",
      {
        tables,
        rls,
      },
    );
  }
  if (rpcAnonExposed) {
    finish("rls_exposure", "The anon key can see /rpc/reserve_llm_budget in the API schema.", {
      tables,
      rls,
    });
  }
}

finish("success", "Schema, budget RPC and access controls look correct (read-only checks).", {
  tables,
  anonProbe: anonKey ? rls : "skipped (SUPABASE_ANON_KEY not set)",
});
