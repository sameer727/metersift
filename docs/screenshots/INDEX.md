# Screenshot index

Captured 2026-12-16 from the local production build (`npm run build && npm run start`) against `http://127.0.0.1:3000` with `AI_PROVIDER=mock` and the local JSON store. Scripts: `scripts/capture-screenshots.mjs` (images) and `scripts/qa-layout.mjs` (DOM audit).

**Production set:** `docs/screenshots/deployed/` contains 13 captures taken from <https://metersift.vercel.app> on 2026-12-16 (desktop flow 01–10 plus mobile audit step 2, results and share 11–13). See the deployed table below; the live parser occasionally timed out on the mobile capture script, so mobile shots 11–13 use the manual form path (documented in `docs/PRODUCTION_VERIFICATION_2026-12-16.md`).

**Visual inspection status:** `look_at_image` is unavailable on this account (requires a linked GitHub + Freepi account at least 7 days old, or credits), so **no vision model has inspected these screenshots**. They were checked programmatically (11 screens at 1280 px and 390 px = 22 renders: 0 horizontal overflow, 0 console errors, 0 browser errors, 0 failed navigations, 0 unexpected network failures; see `scripts/qa-layout.mjs`) and by Lighthouse mobile audits. A human must still look at them before submission.

## Committed copies (in `docs/screenshots/`)

| File                    | Route                                | Viewport   | State                                                                                |
| ----------------------- | ------------------------------------ | ---------- | ------------------------------------------------------------------------------------ |
| `01-landing.png`        | `/`                                  | 1366 × 900 | Cold visitor, hero + how it works                                                    |
| `02-audit-review.png`   | `/audit`                             | 1366 × 900 | Step 2 after plain-English extraction, inferred badges, full page                    |
| `03-results-report.png` | `/results/<private-id>`              | 1366 × 900 | Full report: headline, charts, simulator, per-line breakdown, lead form, assumptions |
| `04-public-share.png`   | `/share/<public-id>`                 | 1366 × 900 | Sanitized public report, full page                                                   |
| `05-og-image.png`       | `/share/<public-id>/opengraph-image` | 1200 × 630 | Dynamic Open Graph / X card image                                                    |

## Full local capture set (`docs/screenshots/local/`, gitignored)

| File                         | Route                                | Viewport          | State                                                       |
| ---------------------------- | ------------------------------------ | ----------------- | ----------------------------------------------------------- |
| `01-landing-desktop.png`     | `/`                                  | 1366 × 900        | Above the fold                                              |
| `02-audit-step1-desktop.png` | `/audit`                             | 1366 × 900        | Step 1: plain-English description filled in                 |
| `03-audit-step2-desktop.png` | `/audit`                             | 1366 × 900        | Step 2: parsed lines and inferred markers (full page)       |
| `04-audit-step3-desktop.png` | `/audit`                             | 1366 × 900        | Step 3: review before generating (full page)                |
| `05-results-desktop.png`     | `/results/<private-id>`              | 1366 × 900        | Full results report (full page)                             |
| `06-share-desktop.png`       | `/share/<public-id>`                 | 1366 × 900        | Public share page (full page)                               |
| `07-og-image.png`            | `/share/<public-id>/opengraph-image` | 1200 × 630        | Dynamic OG image PNG                                        |
| `08-example-desktop.png`     | `/example`                           | 1366 × 900        | Labelled demonstration report                               |
| `09-methodology-desktop.png` | `/methodology`                       | 1366 × 900        | Methodology; per-model price table is further down the page |
| `10-landing-mobile.png`      | `/`                                  | 390 × 844 (DPR 2) | Full page                                                   |
| `11-audit-step2-mobile.png`  | `/audit`                             | 390 × 844 (DPR 2) | Step 2 parsed lines (full page)                             |
| `12-results-mobile.png`      | `/results/<private-id>`              | 390 × 844 (DPR 2) | Full results report (full page)                             |

## Page states covered by the DOM audit (`scripts/qa-layout.mjs`)

Landing, audit step 1, audit step 2 (parsed lines), audit step 3 (review), results, share, example, methodology (including the price table), privacy, not-found (HTTP 404), audit parser-fallback — **11 screens × 2 viewports = 22 renders**. The script fails (non-zero exit) if fewer than 22 are inspected or any overflow / console / browser / navigation / network failure occurs; zero inspected states is never a pass.

## Lighthouse 12 mobile (local production build, 2026-12-16)

| Route                   | Performance | Accessibility | Best Practices | SEO | Notes                                                                   |
| ----------------------- | ----------- | ------------- | -------------- | --- | ----------------------------------------------------------------------- |
| `/`                     | 99          | 100           | 100            | 100 | LCP 2.05 s, TBT 21 ms, CLS 0                                            |
| `/audit`                | 100         | 100           | 100            | 100 | LCP 1.67 s, TBT 42 ms                                                   |
| `/example`              | 100         | 100           | 100            | 100 |                                                                         |
| `/methodology`          | 100         | 100           | 100            | 100 | Includes the 22-model price table                                       |
| `/results/<private-id>` | 98          | 100           | 100            | 60  | SEO 60 is intentional (`noindex` private report); LCP 2.36 s, TBT 47 ms |

Deployed Lighthouse was measured on <https://metersift.vercel.app> on 2026-12-16 (Lighthouse 12.8.2, mobile, reports in `docs/lighthouse/`):

| Route                   | Performance | Accessibility | Best Practices | SEO | Notes                                         |
| ----------------------- | ----------- | ------------- | -------------- | --- | --------------------------------------------- |
| `/`                     | 100         | 100           | 100            | 100 |                                               |
| `/audit`                | 99          | 100           | 100            | 100 |                                               |
| `/example`              | 99          | 100           | 100            | 100 |                                               |
| `/methodology`          | 98          | 100           | 100            | 100 | 23-model price table                          |
| `/results/<private-id>` | 96          | 100           | 100            | 60  | SEO 60 intentional (`noindex` private report) |
| `/share/<public-id>`    | 99          | 100           | 100            | 100 |                                               |

## Deployed capture set (`docs/screenshots/deployed/`)

| File                         | Route                                | Viewport          | State                                |
| ---------------------------- | ------------------------------------ | ----------------- | ------------------------------------ |
| `01-landing-desktop.png`     | `/`                                  | 1366 × 900        | Landing                              |
| `02-audit-step1-desktop.png` | `/audit`                             | 1366 × 900        | Step 1 with live text entry          |
| `03-audit-step2-desktop.png` | `/audit`                             | 1366 × 900        | Step 2 live AI parse, inferred marks |
| `04-audit-step3-desktop.png` | `/audit`                             | 1366 × 900        | Step 3 review                        |
| `05-results-desktop.png`     | `/results/<private-id>`              | 1366 × 900        | Full results report                  |
| `06-share-desktop.png`       | `/share/<public-id>`                 | 1366 × 900        | Public share page                    |
| `07-og-image.png`            | `/share/<public-id>/opengraph-image` | 1200 × 630        | Dynamic OG image                     |
| `08-example-desktop.png`     | `/example`                           | 1366 × 900        | Example report                       |
| `09-methodology-desktop.png` | `/methodology`                       | 1366 × 900        | Methodology + price table            |
| `10-landing-mobile.png`      | `/`                                  | 390 × 844 (DPR 2) | Landing mobile                       |
| `11-audit-step2-mobile.png`  | `/audit`                             | 390 × 844 (DPR 2) | Step 2 via manual-form path          |
| `12-results-mobile.png`      | `/results/<private-id>`              | 390 × 844 (DPR 2) | Results mobile                       |
| `13-share-mobile.png`        | `/share/<public-id>`                 | 390 × 844 (DPR 2) | Share mobile                         |

Demo recording: `docs/demo/metersift-demo-narrated.mp4` (1280 × 720, H.264 + AAC, burned-in captions, AI-generated SAPI narration per `docs/DEMO_SCRIPT.md`). **Not watched back or visually reviewed by the agent** (verified programmatically: codec, duration, and narration audio levels at expected offsets).
| `08-feedback-desktop.png` | /feedback form, desktop 1366px, production | 2026-12-17 |
| `08-feedback-mobile.png` | /feedback form, mobile 390px, production | 2026-12-17 |
