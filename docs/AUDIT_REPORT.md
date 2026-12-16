# Code and security audit — 2026-12-16

Method: direct source review of every route handler, security helper, storage adapter and migration, plus the Ponytail audit checklist (map flows, look for bugs/risk/scale/missing tests/lean) and Lighthouse. CodeRabbit CLI was started (`coderabbit review --agent --base-commit ea811e9`) but had not returned findings at the time of writing; its result will be recorded separately if it completes.

Assumed load: a public marketing + self-serve audit site on Vercel serverless, peak a few requests per second, up to a few hundred audits/day, one LLM call per intake (hard-capped at 83/day).

## Must fix — found and fixed in this pass

1. **Expired audits could still be shared and capture leads** (`app/api/audits/[id]/share/route.ts`, `app/api/leads/route.ts`)
   - What this is: audits expire after 180 days, and the results page and GET route enforced that, but the share and lead endpoints did not.
   - Problem: a visitor holding an old link could create a new public share or submit a lead for an audit that should be gone; the report email would point at a 404.
   - Fix: both routes now return 404 when `expiresAt` is in the past. Covered by a new integration test that rewrites the stored expiry and asserts 404 for both endpoints.
   - If skipped: expired data stays reachable indirectly and users receive broken report emails.

2. **Supabase lead dedupe could recurse forever on a case-different email** (`lib/database/supabase-store.ts`)
   - What this is: the DB has a unique index on `(audit_id, lower(email))`, while the app lookup compared the raw email and retried recursively on error 23505.
   - Problem: if a stored row matched case-insensitively but not literally, the lookup missed, the insert failed with 23505, and the retry repeated the same miss indefinitely.
   - Fix: one `findExistingLead` helper (lookup by idempotency key or by `(audit_id, email)` — the schema lowercases emails), and the 23505 path retries the lookup exactly once before throwing.
   - If skipped: a duplicate lead with different letter case could hang the request until timeout.

3. **Concurrent share requests could return a public URL that was never stored, or create two links** (`app/api/audits/[id]/share/route.ts`, `supabase/migrations/0001_init.sql`, `supabase-store.ts`)
   - What this is: two simultaneous "create public link" requests both saw "no share yet" and both inserted.
   - Problem: neither row was unique, and the loser could return a URL whose row lost a race (not actually the case before the unique index — both rows existed, giving two public links for one audit).
   - Fix: a partial unique index (`shared_reports_one_active_per_audit ... where revoked_at is null`), `createShare` tolerates 23505, and the route re-reads `getShareByAuditId` before responding so every caller gets the persisted link.
   - If skipped: one audit can accumulate active public links, which cannot be revoked together.

4. **Rate limiter key map grew without bound** (`lib/security/rate-limit.ts`)
   - What this is: the in-memory sliding-window limiter keeps an array per `bucket:ip` key.
   - Problem: a public endpoint hit from many IPs (bots, scanners) accumulates keys forever for the life of the server process.
   - Fix: when the map reaches 2,048 keys, idle keys older than the longest window (10 minutes) are removed, then the oldest keys are evicted until the map is under the cap. Unit test covers 3,000 unique IPs and a fresh request afterwards.
   - If skipped: slow memory growth on long-lived instances.

5. **Client IP taken from the spoofable end of `x-forwarded-for`** (`lib/security/rate-limit.ts`)
   - What this is: `getClientIp` preferred the first `x-forwarded-for` entry, which a client can prepend.
   - Problem: an attacker could rotate fake IPs to bypass per-IP limits where the proxy does not overwrite the header.
   - Fix: prefer the platform-set single-value `x-real-ip`, then fall back to `x-forwarded-for`. Note: per-IP limits are still best-effort; the hard LLM spend cap is enforced atomically in the database, so key exposure stays bounded even if IP limits are bypassed.

## Should fix — found and fixed in this pass

6. **Dead schema** (`supabase/migrations/0001_init.sql`): an unused `rate_limits` table was defined but never read or written. Removed.
7. **Email duplicate check differed between adapters** (`lib/database/local-store.ts`): the local adapter compared emails case-sensitively while Postgres dedupes on `lower(email)`. Local adapter now compares case-insensitively.
8. **Invalid `<dl>` structure failed Lighthouse accessibility on `/example` and `/results`**: a `<p>` caption sat inside a wrapper `<div>` in the `<dl>`. Moved inside the `<dd>`. Accessibility score went 96 → 100 on `/example`, 97 → 100 on `/results`.
9. **Chart library made the results page borderline on mobile Lighthouse**: Recharts cost ~500 ms TBT and scored 84–85. Replaced both charts with native HTML/CSS bars (same data, `role="img"` labels, server-rendered). Results page went to 95–96 with TBT ~150 ms; the `recharts` dependency was removed.
10. **Missing favicon**: `/favicon.ico` 404 lowered Best Practices to 96 and logged a console error. Added `app/icon.png` and `app/favicon.ico`; Best Practices is 100 on all measured pages.

## Nice to have — noted, not changed

11. The share `opengraph-image` route does a database read per request; an in-memory LRU or CDN cache would cut repeat reads. Not a correctness risk.
12. Per-IP rate limiting is per server instance. On multi-instance serverless it is approximate; the LLM budget reservation is atomic in Postgres (`reserve_llm_budget`), which is the layer that actually protects money.
13. `LocalStore` is a development adapter (single-process JSON file); it is documented as such and never used when Supabase credentials are present.

## Verification performed

- `npx vitest run`: 10 files, 99 tests passing (includes the new expired-audit integration test and rate-limit pruning test).
- `npm run verify` (format check, lint, typecheck, tests, production build): passing.
- Lighthouse 12 (mobile emulation, local production build):
  - `/`: Performance 97, Accessibility 100, Best Practices 100, SEO 100
  - `/audit`: 96 / 100 / 100 / 100
  - `/results/<id>`: 95–96 / 100 / 100 (SEO 60 is intentional: private reports are `noindex`)
  - `/share/<id>`: 99 / 100 / 100 / 100
  - `/example`: 98 / 100 / 100 / 100
  - `/methodology`: 98 / 100 / 100 / 100
- DOM layout audit at 1280 px and 390 px across 22 page states: zero horizontal overflow, zero console errors, zero page errors, zero failed requests.
- `npm audit --omit=dev`: 0 vulnerabilities.
- Secret scan of tracked non-test files: no key material in app code. Raw third-party HTML snapshots (which embed a vendor analytics token from the fetched public page) are now gitignored; only text extracts are committed.

## Not checked

- `SupabaseStore` against a live Supabase project and `ResendEmailSender` against a live Resend key — no credentials are configured yet. Their logic was reviewed by reading; the local adapters and mock email sender are what the tests exercise.
- Visual inspection by a vision model: `look_at_image` is unavailable on this account. Layout was checked with DOM measurements and automated screenshots saved under `docs/screenshots/local/` (gitignored).
- Real-device testing (iOS Safari, Android Chrome); Playwright mobile emulation (Pixel 7) is the closest substitute so far.
