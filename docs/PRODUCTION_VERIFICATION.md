# Production verification — 2026-12-18

Every result below was produced by running the check against the live deployment
(<https://metersift.vercel.app>) or against production infrastructure. Anything that could not be
verified is stated as not verified.

## Deployment under test

| Item            | Value                                                                               |
| --------------- | ----------------------------------------------------------------------------------- |
| Commit deployed | `1b2be35` — _Fix the heading and target-size defects that never reached production_ |
| CI              | success (GitHub Actions run `50307264392`, 1 m 04 s)                                |
| Verified at     | 2026-12-18, ~19:30 IST                                                              |

## The two defects this session existed to fix

| Check                      | Before (live, 18:1x IST)                                                   | After (live, 19:2x IST)                                                                                         |
| -------------------------- | -------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `<h1>` count on `/example` | **2** — "What a finished report looks like" + the embedded report headline | **1**                                                                                                           |
| `qa:layout` on production  | **FAIL** — 2 h1 violations, 27 undersized targets                          | **PASS** — 24/24 states, 0 h1 violations, 0 target violations, 0 overflow, 0 console errors, 0 network failures |

The first row is the raw `grep -c '<h1'` from the served HTML; the second is the enforced gate, so
the improvement is in the thing that fails builds, not just in the markup.

## Layout, headings and target sizes (production)

`node scripts/qa-layout.mjs https://metersift.vercel.app`

```
[qa-layout] PASS: 24/24 states inspected, overflow=0, consoleErrors=0, browserErrors=0,
failedNavigations=0, failedStates=0, networkFailures=0,
h1Violations=0, headingSkips=0, targetViolations=0, exemptTargets=54
```

- 12 screens × 2 viewports (1280×900 desktop, 390×844 mobile) = 24 inspected states.
- Every interactive target ≥ 24×24 px, measured as the union of the control and its label.
- 54 documented exemptions: 24 visually-hidden skip links (each proven to expand to ~126×36 when
  focused) and 30 inline prose links (WCAG 2.2 SC 2.5.8 inline exception).

## Demo integrity

| Check                                | Result                                                                                                    |
| ------------------------------------ | --------------------------------------------------------------------------------------------------------- |
| Share URL shown in the video         | `https://metersift.vercel.app/share/oDLcztLq1D1zybFL`                                                     |
| Page status                          | 200                                                                                                       |
| Figures served                       | `$18,000` · `$85` · `$17,915` · `$214,980` — identical to the video's narration and cards                 |
| OG image                             | 200, `image/png`, 45,086 bytes; card text `$17,915/month`, `$18,000 → $85 monthly · $214,980 a year`      |
| Anonymous access                     | Fetched with no cookies or auth headers, in a fresh browser context                                       |
| Old link (`/share/ksrohsuHCdfFlefo`) | Left intact and unchanged; it belongs to a different workload and is not referenced by the video any more |

Detail and arithmetic: `docs/DEMO_INTEGRITY_REPORT.md`.

## Application behaviour

| Check                             | Command                                                                                   | Result                                                                                                                                                                                       |
| --------------------------------- | ----------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Health                            | `GET /api/health`                                                                         | 200, live AI provider `google`, database live                                                                                                                                                |
| Live AI intake                    | `npm run smoke:intake -- https://metersift.vercel.app`                                    | 5/5 cases, `liveProviderVerified: true`, 1.3–4.4 s, real token usage, prompt-injection case contained                                                                                        |
| Database + RLS                    | `npm run smoke:supabase`                                                                  | `status: success`; anon reads denied on every table; budget RPC reachable only by the service role                                                                                           |
| Internal links                    | crawl of `/`, `/audit`, `/example`, `/methodology`, `/privacy`, `/feedback`, `/share/...` | 19 internal links checked, 0 broken                                                                                                                                                          |
| Dependency audit                  | `npm audit --omit=dev`                                                                    | 0 vulnerabilities                                                                                                                                                                            |
| Secret/profile scan               | `npm run scan:secrets`                                                                    | clean — 221 tracked files, no browser-profile paths, no env files, no key patterns                                                                                                           |
| Security headers                  | `curl -I /`                                                                               | CSP `frame-ancestors 'none'`, COOP `same-origin`, HSTS 2 years + preload, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, Referrer-Policy, Permissions-Policy; no `X-Powered-By` |
| Lighthouse — `/` desktop          | Lighthouse 13.9.0, desktop preset                                                         | **100 / 100 / 100 / 100** (performance / accessibility / best practices / SEO)                                                                                                               |
| Lighthouse — public share, mobile | Lighthouse 13.9.0, mobile emulation                                                       | **99 / 100 / 100 / 100**                                                                                                                                                                     |

Unused-JavaScript and render-blocking suggestions are the only sub-1 performance audits; both are
Next.js framework overhead on a static page, not application code.

## Email — measured, not assumed

| Claim                           | Evidence                                                                                                                                                                                                                                                                     |
| ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Provider configured             | `EMAIL_FROM` is an `@resend.dev` address; `RESEND_API_KEY` present and send-capable                                                                                                                                                                                          |
| Verified sending domain         | **None.** The key is send-only, so `/domains` and `/api-keys` return 401 by design. `@resend.dev` is Resend's test sender.                                                                                                                                                   |
| Delivery to a non-owner address | **Blocked.** A lead submitted through the live API to `delivery-probe@example.com` returned `emailStatus: "failed"`; the stored delivery row records `Resend returned HTTP 422`                                                                                              |
| User-facing honesty             | The results page states delivery is best-effort while the sending domain is in test mode and that the report stays on screen either way; the success panel already distinguished `sent` / `failed` / `skipped_not_configured` and tells a failed visitor to bookmark the URL |
| Report access without email     | Always available: the private results URL, the public share URL and the downloadable figures never depend on email                                                                                                                                                           |

The demo narration was changed for the same reason: it now says the report link is emailed **and**
that the report stays on screen, instead of promising a mail that cannot reach a third party.

## What this verification does not cover

- **Vercel's own build log and commit badge** were not read (no Vercel token in this environment).
  The deployed commit is inferred from the served HTML changing exactly as the commit intends.
- **Production rate limiting** was not re-triggered live today; it is covered by unit tests and by
  the documented 429 observation from 2026-12-16. Deliberately exhausting the limit would have
  blocked the rest of the session's checks from this IP.
- **Email delivery to the account owner** was not re-sent today (the positive path was verified on
  2026-12-16: `sent` + `opened`). Only the third-party negative path was re-tested.
- **Lighthouse** was run on two representative pages, not all six; `/` and the public share page
  bound the range and both match or beat the 2026-12-16 baseline.

## 2026-12-18 late — savings percentage

The public report showed "$85 optimised" and "Up to 100% lower" in the same card. $17,915 of
$18,000 is 99.53%, and `Math.round` turned it into 100.

| Check                                     | Before                                                  | After                              |
| ----------------------------------------- | ------------------------------------------------------- | ---------------------------------- |
| Savings line on `/share/oDLcztLq1D1zybFL` | "Up to 100% lower (estimate)"                           | "Up to **99.5%** lower (estimate)" |
| Headline figures unchanged                | $18,000 / $85 / $17,915 / $214,980                      | same                               |
| Private results page                      | `(savingsBp/100).toFixed(1)` on the basis-point integer | formatter on the money values      |
| OG image                                  | no percentage shown (verified)                          | unchanged                          |

The percentage is now derived from the record's dollar values rather than a stored rounded number,
so reports created before the fix display correctly too. Verified with `curl` against production.
