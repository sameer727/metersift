# Demo integrity report — 2026-12-18

## The defect

The narrated demo burned a public share URL onto the screen:

```
https://metersift.vercel.app/share/ksrohsuHCdfFlefo
```

While the video's own narration and stat cards describe a $18,000 → $85 workload, that URL
served a completely different report:

| Field                 | Video (and the narration)          | What the URL returned             |
| --------------------- | ---------------------------------- | --------------------------------- |
| Current monthly spend | $18,000.00                         | $1,280.00                         |
| Optimised monthly     | $85.00                             | $13.44                            |
| Monthly savings       | $17,915.00                         | $1,266.56                         |
| Annual savings        | $214,980.00                        | $15,198.72                        |
| Workload              | 500,000 req/mo, 2,000 in / 500 out | 40,000 req/mo, 2,000 in / 400 out |
| Starting model        | gpt-6.3-astra                      | (different record)                |

A successful HTTP 200 was never evidence of correctness. This is exactly how the previous
session's "verified" claim went wrong: it confirmed the link resolved, not that it resolved to
the right report. Worse, it had been made to resolve by re-pointing an unrelated audit's
`public_id` at the ID on screen — a public identifier reassigned to a workload it did not belong
to.

## Root cause

Two separate faults:

1. **The demo workload was never persisted.** The recording drives the real app, but the share
   shown on screen was produced by an older, unrelated run. Nothing tied the video's numbers to a
   stored audit.
2. **A link was "fixed" by swapping its target.** Reassigning `public_id` made the 404 go away
   while making the content wrong. That is a worse failure than a 404, because it looks healthy.

## What the correct fix required

The workload had to be identified from the video itself, replayed through the real product, and
the video re-recorded so the on-screen URL is the report it narrates. No substitution, no
identifier reassignment.

### 1. Extract the demonstrated workload

The recording script that produced the video types the description into the live intake:

> "We run a customer-support chatbot on gpt-6.3-astra with about 500,000 requests a month, 2,000
> input tokens and 500 output tokens per request. A tenth of the prompt is a repeated prefix, and
> 30 percent of requests can wait up to 24 hours. Classification quality is fine, cheapest that
> works."

That maps to:

| Input            | Value                       |
| ---------------- | --------------------------- |
| Provider / model | `openai` / `gpt-6.3-astra`  |
| Requests / month | 500,000                     |
| Input tokens     | 2,000 per request           |
| Output tokens    | 500 per request             |
| Repeated prefix  | 10% (1,000 bp)              |
| Batchable        | 30% (3,000 bp)              |
| Task             | `classification_extraction` |
| Quality          | `cheapest_that_works`       |

### 2. Reproduce and verify the arithmetic independently

Baseline first, by hand, from the catalog's list prices ($8.00 in / $40.00 out per 1M tokens):

```
input   500,000 × 2,000 = 1,000,000,000 tokens = 1,000M × $8.00  =  $8,000.00
output  500,000 ×   500 =   250,000,000 tokens =   250M × $40.00 = $10,000.00
                                                          total  = $18,000.00
```

Then the lever chain, recomputed from scratch (independent BigInt arithmetic, one half-up
rounding) rather than by reading the engine's output:

```
downgrade → ministral-3-3b ($0.10 in / $0.10 out)
  1,000M × $0.10 + 250M × $0.10                                  = $125.00
batch → 30% of requests at the 50% batch rate ($0.05 / $0.05)
  350,000 × 2,000 × $0.10/1M + 350,000 × 500 × $0.10/1M
+ 150,000 × 2,000 × $0.05/1M + 150,000 × 500 × $0.05/1M          = $106.25
committed capacity → flat 20% off what remains
  20% × $106.25                                                  =  $21.25
                                                          total  =  $85.00
```

Caching and routing are correctly **not claimed**: ministral-3-3b publishes no cache-read price
and no eligible router beats it. Coverage of both is pinned in the test suite.

`runAudit` on this input returns exactly `$18,000.00 / $85.00 / $17,915.00 / $214,980.00` —
identical to every figure in the video, down to the per-lever bars ($17,875.00 downgrade,
$0.00 caching, $18.75 batch, $0.00 routing, $21.25 committed). So the engine was never wrong;
the stored record was.

### 3. Create the share through the real product

No database edits, no identifier swaps. An audit was created with the production API against the
live deployment (`POST /api/audits`), returning a real access id, and a share was created with
`POST /api/audits/{id}/share`:

| What                | Value                                                          |
| ------------------- | -------------------------------------------------------------- |
| Audit created       | 2026-12-18T13:38:18Z                                           |
| Public report       | https://metersift.vercel.app/share/oDLcztLq1D1zybFL            |
| Page HTTP status    | 200                                                            |
| Figures on the page | `$18,000` · `$85` · `$17,915` · `$214,980`                     |
| `<h1>` count        | 1                                                              |
| OG image            | 200, `image/png`, 45,086 bytes                                 |
| OG card text        | "$17,915/month" · "$18,000 → $85 monthly · $214,980 a year"    |
| OG card verdict     | Visually inspected: correct figures, nothing clipped or broken |

A second share (`/share/dCwHjRaAFjmIT-dg`) was created first while validating the API contract;
it is the same workload and is left in place as a normal record.

### 4. Re-record the demo

The URL is rendered by the app inside the share panel, so the recording was redone end-to-end
against the deployed production build rather than patched. The new run created its own share
inside the flow and the video now shows:

```
https://metersift.vercel.app/share/oDLcztLq1D1zybFL
```

which was independently fetched and confirmed to serve the narrated workload (the four headline
figures appear in the page HTML, and the OG card renders them).

## Regression coverage

| Guard                                                              | What it pins                                                                                                                                                                                                                                               |
| ------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `tests/independent/demo-workload.test.ts`                          | The demo workload produces exactly $18,000 → $85 → $17,915 → $214,980, downgrades to `ministral-3-3b`, and its five lever values sum to the total. If the catalog or engine ever moves these numbers, the suite fails instead of the video silently lying. |
| `tests/independent/manual-reference.test.ts` (whole-catalog block) | Standard cost recomputed from scratch for every non-deprecated model across seven workload shapes, plus the demo workload's batch/committed chain by hand ($125.00 → $106.25 → $85.00).                                                                    |
| `scripts/qa-layout.mjs`                                            | Fails the run on `h1Count != 1`, skipped heading levels and any pointer target under 24×24 px.                                                                                                                                                             |

**Gap, stated plainly:** the automated suite pins the _numbers_, not the _pairing_ of a video to a
URL. That pairing is checked by the procedure above (extract workload → replay → re-fetch the
on-screen URL → compare). Automating it would mean decoding frames for the URL, which was not
attempted; the manual check is recorded step by step here so it can be repeated.

## Verification of the final video

Measured, not assumed:

| Check               | Result                                                                                                                                                                     |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Duration            | 112.4 s                                                                                                                                                                    |
| Frame               | 1280×830 (page 1280×720 + a measured **110 px** caption band)                                                                                                              |
| Codec               | H.264 + AAC, faststart                                                                                                                                                     |
| Captions            | 14, all ASCII (byte-checked before muxing)                                                                                                                                 |
| Caption sync        | Every caption starts 0.080–0.131 s **before** its speech onset (`silencedetect`, noise −45 dB, 0.25 s)                                                                     |
| Caption placement   | Glyphs occupy rows 721–801 of the 830 px frame; nothing but paper above them and ≥28 px of clear paper below — measured per frame, so captions cannot overlap page content |
| Share URL on screen | `/share/oDLcztLq1D1zybFL` — matches the narrated workload                                                                                                                  |
| Test count spoken   | 210, injected from an actual `vitest` run (not typed by hand)                                                                                                              |
| Broken characters   | None (an em dash had been corrupted to `??` by a Windows-locale read; fixed and re-verified)                                                                               |
| Email claim         | Narration now says the link is emailed _and_ the report stays on screen, matching the measured delivery limitation (see `PRODUCTION_VERIFICATION.md`)                      |

Frames inspected by eye (vision model) at 47 s, 56 s, 62 s, 80 s, 86 s, 92 s, 104 s.

## Prevention rules adopted

1. A public identifier is never re-pointed. If a link is wrong, the record is wrong; regenerate
   it and update the artefact that displays it.
2. Every claim about a URL is checked against its _content_, not its status code.
3. The demo's numbers live in the test suite, so the video cannot drift away from the engine.
4. Captions are generated and muxed in one script, with an ASCII byte check before rendering —
   the split pipeline is how a stale caption file reached a render.
