#!/usr/bin/env node
/**
 * Guard against committing secrets or browser-session material.
 *
 * Two independent checks:
 *   1. PATH check — no tracked file may live under a browser-profile directory
 *      or be named like a cookie store, login database, key or env file.
 *   2. CONTENT check — tracked text files may not contain a provider-style
 *      secret (sk-, re_, ghp_, AIza..., service-role JWTs) unless the value is
 *      obviously a placeholder.
 *
 * Exit 0 = clean, 1 = findings. Never prints the matched secret itself.
 *
 * Usage: node scripts/scan-secrets.mjs   (npm run scan:secrets)
 */
import { execFileSync } from "node:child_process";

const FORBIDDEN_PATH = [
  /(^|\/)UsersLenovo/i, // the mangled Chrome argument-path directories from the 2026-12-17 incident
  /(^|\/)(agent-profile|chrome-copy|browser-profile)(\/|$)/i,
  /(^|\/)Default\/(Cookies|Login Data|Local State|Web Data)/i,
  /(^|\/)(Cookies|Cookies-journal|Login Data|Local State|History|Web Data)$/i,
  /(^|\/)Bookmarks\.bak$/i,
  /\.sqlite3?$/i,
];
const FORBIDDEN_ENV = /(^|\/)\.env(\.|$)/i;
const ALLOWED_ENV = /(^|\/)\.env\.(example|sample|template)$/i;

/** Provider key shapes. Deliberately narrow to keep false positives near zero. */
const SECRET_PATTERNS = [
  { name: "openai/google-key", re: /\bAIza[0-9A-Za-z_-]{30,}\b/ },
  { name: "openai-key", re: /\bsk-[A-Za-z0-9]{24,}\b/ },
  { name: "resend-key", re: /\bre_[A-Za-z0-9_-]{20,}\b/ },
  { name: "github-token", re: /\bgh[pousr]_[A-Za-z0-9]{30,}\b/ },
  { name: "slack-token", re: /\bxox[abpr]-[A-Za-z0-9-]{10,}\b/ },
  {
    name: "supabase-service-role-jwt",
    re: /\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}\b/,
  },
];

const PLACEHOLDER = /(your[-_ ]?key|placeholder|example|changeme|xxx+|\.\.\.|<.*>|REDACTED|dummy)/i;

const git = (args) => execFileSync("git", args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });

const files = git(["ls-files", "-z"]).split("\0").filter(Boolean);
const findings = [];

for (const file of files) {
  if (FORBIDDEN_ENV.test(file) && !ALLOWED_ENV.test(file)) {
    findings.push({ file, check: "path", detail: "environment file is tracked" });
    continue;
  }
  if (FORBIDDEN_PATH.some((re) => re.test(file))) {
    findings.push({ file, check: "path", detail: "browser-profile or credential-store file" });
  }
}

const TEXT_EXT =
  /\.(ts|tsx|js|jsx|mjs|cjs|json|md|txt|yml|yaml|sql|sh|ps1|css|html|srt|env|example|toml)$/i;

for (const file of files) {
  if (!TEXT_EXT.test(file)) continue;
  let content;
  try {
    content = git(["show", `:${file}`]);
  } catch {
    continue; // not readable from the index (e.g. a submodule)
  }
  for (const { name, re } of SECRET_PATTERNS) {
    const match = content.match(re);
    if (!match) continue;
    if (PLACEHOLDER.test(match[0])) continue;
    const line = content.slice(0, match.index).split("\n").length;
    findings.push({ file, check: "content", detail: `${name} pattern near line ${line}` });
  }
}

if (findings.length === 0) {
  console.log(
    JSON.stringify({
      ok: true,
      trackedFiles: files.length,
      checks: ["forbidden-paths", "env-files", "secret-patterns"],
    }),
  );
  process.exit(0);
}

console.error(
  JSON.stringify({ ok: false, findings: findings.slice(0, 40), total: findings.length }, null, 1),
);
process.exit(1);
