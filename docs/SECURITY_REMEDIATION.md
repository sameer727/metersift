# Security remediation status — 2026-12-18

## The incident (recorded, not repeated)

On 2026-12-17 at ~13:10 IST a Chrome argument-path mangling bug created literal directories named
`UsersLenovospendlens.dataagent-profile` and `UsersLenovospendlens.datachrome-copy` **inside the
repository**. Commit `cdbcba0` pushed them: 573 files including `Cookies`, `Login Data`,
`Local State` and Web Data stores. It was detected within about 15 minutes and the history was
rewritten with `git filter-branch` across all 43 commits and force-pushed.

That rewrite was authorised at the time. **Nothing in this session rewrote history.**

## What was verified today, against the repository itself

History rewrites fail silently when a backup ref survives, so each claim below is a command
result, not a recollection.

| Claim                                          | Check                                                                                                        | Result                                                              |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------- |
| The incident commit is gone from this clone    | `git cat-file -t cdbcba0`                                                                                    | `fatal: Not a valid object name` — the object does not exist        |
| No reflog still points at it                   | `git reflog --all \| grep -c cdbcba0`                                                                        | `0`                                                                 |
| No browser-profile path was ever re-added      | `git log --all --diff-filter=A --name-only`, filtered for `Cookies`, `Login Data`, `Local State`, `Network/` | no matches                                                          |
| No profile directory is tracked now            | `git ls-files .data`                                                                                         | empty (0 files)                                                     |
| The only tracked env-ish file is the template  | `git ls-files \| grep -iE "\.env\|cookie\|token\|secret\|credential"`                                        | `.env.example` only                                                 |
| Nothing sensitive is buried in history objects | largest 12 objects in `git rev-list --objects --all`                                                         | demo videos and pricing-page HTML snapshots; no cookie or key blobs |
| The working tree is clean of profile data      | `find . -name "Cookies" -o -name "Login Data" -o -name "Local State"` inside the repo                        | no results (after the move described below)                         |

Residual risk that is **not** eliminated: GitHub keeps unreachable objects fetchable by SHA until
its own garbage collection runs. This clone cannot see them; a third party holding the old SHA
could still fetch the old objects from GitHub if they were never collected. The cookie databases
in question are Chrome app-bound encrypted (DPAPI), so they are not portable to another machine or
user account — but that is a mitigation, not an erasure.

## Remediation performed today

1. **Browser automation state moved out of the repository.** Two profile directories lived under
   `.data/` (201 MB and 122 MB, both gitignored). They are now at
   `C:\Users\Lenovo\AppData\Local\metersift-automation\profiles\agent` and `…\profiles\legacy-copy`,
   outside any repository path. The launcher script that opened them
   (`.data/launch-agent-browser.mjs`) now points at the external location and carries a comment
   explaining why. Verified: the in-repo path no longer exists, the external one does.
2. **`.gitignore` already covered the recurrence** (`.data/`, `.data/agent-profile/`,
   `.data/chrome-copy/`, the mangled `UsersLenovospendlens*` prefixes, `.env*`, `.vercel/`,
   `*.log`). Added `.kilo/` for local agent tooling that was polluting `format:check`.
3. **Automated safeguard added — the important change.** `scripts/scan-secrets.mjs`
   (`npm run scan:secrets`) fails on:
   - any tracked path that looks like a browser profile, credential store or env file
   - any tracked file matching a provider key shape (`sk-`, `re_`, `AIza`, `ghp_`, `xox?-`, a
     Supabase service-role JWT), ignoring obvious placeholders
   - It reads the **index**, so a newly staged file is caught too, not just committed history.

   It is wired into **CI** (`.github/workflows/ci.yml`) and into `npm run verify`, and a
   dependency-free pre-commit hook installer (`scripts/install-git-hooks.mjs`) makes the same check
   block a local commit. Both directions were proven, not assumed:
   - a staged file under `…/agent-profile/Default/Cookies` → exit 1 with that path named;
   - a staged file containing a `re_…` shaped key → exit 1 naming the pattern and line;
   - a real commit attempt with the profile staged → **blocked** by the hook;
   - the clean tree → exit 0 across 221 tracked files.

## Credential and session revocation

| Item                                  | Status                                                                                                                                                                                                                                          |
| ------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Supabase service-role key             | Unchanged. It was never in git; it lives in `.env.local` and Vercel env vars only. Rotation is an owner action and is not required by this incident.                                                                                            |
| Resend API key                        | Same — never committed, send-only scope.                                                                                                                                                                                                        |
| Google Gemini API key                 | Same — restricted to the Generative Language API, no billing.                                                                                                                                                                                   |
| Chrome sessions in the leaked profile | **Not revoked.** They are app-bound encrypted and unusable off this machine/user. Signing out of those sessions is the owner's decision. Recommended: sign out of any Google/GitHub session in that profile once the pending form task is done. |
| GitHub token                          | None was ever committed.                                                                                                                                                                                                                        |

## GitHub Support

Not requested. Reachable-object scans are clean and the incident commit is not fetchable from this
clone. The only remaining exposure is GitHub's own unreachable-object retention, which a support
request could accelerate. Whether to ask is an owner decision, and it is only worth doing if the
owner also wants certainty about the 2026-12-17 objects. Evidence for such a request is the section
above.

## Honest status

- Recurrence prevention: **done and proven** (path + content scan in CI and in a pre-commit hook).
- Current exposure from this repository: **none found**, verified by object-level scans.
- Residual exposure at GitHub's retention layer: **unknown and unverifiable from here**.
- Session revocation: **not done** and cannot be done without the owner.

This is not "completely resolved". It is: not reachable from this repository, protected against
recurrence, with one known unknown that depends on GitHub's garbage collection and one owner-only
action.
