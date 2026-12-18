#!/usr/bin/env node
/**
 * Installs this repository's git hooks (no dependencies, no husky).
 *
 *   node scripts/install-git-hooks.mjs
 *
 * The pre-commit hook runs the secret/profile scan, so a cookie database or an
 * API key can never reach a commit even outside CI. Skipping it is possible
 * (`git commit --no-verify`) but CI runs the same check on every push.
 */
import { chmodSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const hooksDir = path.join(root, ".git", "hooks");
mkdirSync(hooksDir, { recursive: true });

const hook = `#!/bin/sh
# Installed by scripts/install-git-hooks.mjs — checks staged files only.
node scripts/scan-secrets.mjs || {
  echo ""
  echo "Commit blocked: the secret/browser-profile scan found the files above."
  echo "Remove them from the commit (git restore --staged <file>) and retry."
  exit 1
}
`;

const target = path.join(hooksDir, "pre-commit");
writeFileSync(target, hook, { mode: 0o755 });
try {
  chmodSync(target, 0o755);
} catch {
  /* Windows ignores the mode bit */
}
console.log(`installed ${path.relative(root, target)}`);
