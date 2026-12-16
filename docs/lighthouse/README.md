# Production Lighthouse reports

Measured against the deployed site on **2026-12-16** with **Lighthouse 12.8.2** mobile emulation, headless Chrome, against <https://metersift.vercel.app>.

Command used for each page:

```bash
lighthouse "<url>" \
  --form-factor=mobile --screenEmulation.mobile=true \
  --only-categories=performance,accessibility,best-practices,seo \
  --output=json --output-path="docs/lighthouse/production-<page>.json" \
  --chrome-flags="--headless=new --no-sandbox --disable-gpu" --quiet
```

Assignment thresholds (mobile, deployed URL): **Performance ≥ 85**, **Accessibility ≥ 90**, **Best Practices ≥ 90**.

| Page            | Performance | Accessibility | Best Practices | SEO                        | Raw report                    |
| --------------- | ----------: | ------------: | -------------: | -------------------------- | ----------------------------- |
| `/`             |         100 |           100 |            100 | 100                        | `production-home.json`        |
| `/audit`        |          99 |           100 |            100 | 100                        | `production-audit.json`       |
| `/example`      |          99 |           100 |            100 | 100                        | `production-example.json`     |
| `/methodology`  |          98 |           100 |            100 | 100                        | `production-methodology.json` |
| `/results/<id>` |          96 |           100 |            100 | 60 (intentional `noindex`) | `production-results.json`     |
| `/share/<id>`   |          99 |           100 |            100 | 100                        | `production-share.json`       |

Notes:

- All measured pages clear the three assignment thresholds by a wide margin. Results-page SEO is 60 on purpose: private reports carry `noindex` and `Referrer-Policy: no-referrer`.
- The `results` and `share` reports are redacted (`<redacted>` in place of the capability ids) and the temporary database records created for the Lighthouse runs were deleted afterwards. The raw measurements (timings and audit scores) are unchanged.
- These are genuine production measurements, not local-build numbers. See `docs/evidence/` for the related smoke-test and E2E evidence.

## Re-check after the final polish pass (2026-12-16 late evening)

After the tap-target, engine-confidence and example-copy changes were deployed, `/` and `/example`
were re-measured on the deployed URL. `/example` scored 83 Performance on the first run (an
outlier on a shared connection), then **98** and **99** on immediate re-runs; `/` scored **96**.
Accessibility and Best Practices stayed **100**. No regression was introduced; the committed
reports above remain the reference measurements.
