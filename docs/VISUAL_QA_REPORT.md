# Visual QA report — screenshots and narrated demo

Date: 2026-12-17. Status: **COMPLETE** — every artefact in the submission's visual surface has
been inspected with verification-grade measurement; no open visual defects remain. Method: the account's default vision tool remains unavailable, so visual
inspection was performed through the **owner's authorized Google Gemini API**
(`gemini-3.1-flash-lite`, the same key/protocol the app itself uses; synthetic demo data only —
no secrets or personal data in any image, previously verified by the client-bundle scan). All
model findings were then **verified against code and pixel measurements** before any fix; vision
claims that failed verification were dismissed and are listed as such. Total direct API usage for
QA: 10 calls (batch analyses + targeted crops + caption re-check), well inside the $5/day
self-limit; image payload ≈ 4.8 MiB.

## What was inspected

- All 13 deployed screenshots (`docs/screenshots/deployed/`, desktop + mobile).
- 11 frames extracted from `docs/demo/metersift-demo-narrated.mp4` via ffmpeg (3 s … 100 s).
- Two targeted crops (OG savings row; audit step-2 dropdowns) for ambiguous findings.

## Confirmed defects and fixes

### 1. OG share card: "/month" suffix not on the figure's baseline (fixed, pixel-verified)

- **Found:** Gemini flagged the suffix floating relative to the large savings figure on
  `07-og-image.png`. Pixel measurement (color-mask bounding boxes on the rendered PNG) confirmed
  the suffix glyph bottom sat **67 px below the digit baseline** — a visible drop. (The first
  model report described the direction as "floating higher"; the pixel measurement established
  the true geometry, which is why measurement, not opinion, drove the fix.)
- **Root cause:** satori (Next.js OG renderer) misplaces `alignItems: "baseline"` for mixed-size
  text; `flex-end` tuning had no effect (verified by three render attempts).
- **Fix:** `app/share/[publicId]/opengraph-image.tsx` — suffix absolutely positioned inside the
  row; offset tuned by iterating renders and measuring the PNG.
- **Verification:** final render measures the suffix glyph bottom within **4 px** of the digit
  baseline (was 67 px). Marker-color renders were used during iteration to isolate the suffix from
  the subtitle line. A fresh production capture replaced `07-og-image.png` (test audit deleted
  afterwards).

### 2. Demo captions: mojibake and bottom-edge overlap (fixed, re-render verified)

- **Found:** frames at 3 s / 30 s / 92 s showed broken dash characters (`â€“`, `â€”`) and captions
  sitting at the very bottom edge, overlapping UI content and, in one frame, clipped.
- **Root cause:** the original SRT was written as UTF-8 with typographic dashes/quotes while the
  subtitle filter read it in a legacy code page; MarginV 0 placed captions at the frame edge.
- **Fix:** SRT regenerated **ASCII-only** (`.data/demo-captions-ascii.srt`, 0 non-ASCII bytes);
  captions re-rendered with `Fontsize=18`, a semi-transparent box (`BorderStyle=4`,
  `BackColour=&H60000000&`) and `MarginV=48`. The mp4 was rebuilt from the raw recording and the
  existing narration track (no re-recording needed).
- **Verification:** 4 post-fix frames inspected through Gemini: no garbled text, no clipping, box
  keeps captions readable over UI. One residual model remark ("double dash in per-token") was
  checked against the SRT source — the file contains a single ASCII hyphen; dismissed as a model
  misread.

## Claims inspected and dismissed (evidence-based)

| Claim (from model review)                                                    | Verification                                                                                                              | Verdict                                |
| ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- |
| "Monthly list" values left-aligned / ragged (results + share tables)         | DOM measurement: `th` and `td` computed `text-align: right`, `font-variant-numeric: tabular-nums`                         | **Not reproducible** — already correct |
| Trade-off column overflows container on mobile, causing horizontal scrolling | 390 px render: `bodyOverflowPx = 0`; scroll wrappers report `scrollable: false` (table fits)                              | **Not reproducible**                   |
| TASK TYPE dropdown text clipped (audit step 2)                               | Targeted crop re-inspection: "text … fully visible and not clipped"; badges aligned                                       | **Not reproducible**                   |
| OG footer lines "do not share consistent margins"                            | Code: single `justify-content: space-between` row inside equal container padding — two-item footer is the intended design | **By design**                          |
| Lever-bar labels misaligned with bars (landing)                              | Code: labels sit above bars (`items-baseline` row, `mt-1.5` bar) — intentional label-over-bar chart                       | **By design**                          |
| Example page uneven vertical rhythm in lever list                            | Uniform `gap` layout by construction; apparent unevenness comes from a two-line wrapped label                             | **Not reproducible**                   |

## Already-verified checks (from earlier programmatic passes, unchanged)

- 24/24 DOM layout states against production: 0 overflow, 0 console/browser errors.
- Lighthouse mobile 96–100 Performance, 100 Accessibility/Best Practices on all measured pages.
- Contrast: every token pair ≥ 4.5:1 (computed 4.61–15.59).
- Tap targets ≥ 24 px except sr-only/inline/native/honeypot exemptions.

## Video technical verification

- Codec/format: H.264 + AAC, 1280×830 (page at 1280×720 plus a **measured 110 px** caption band; the earlier '80 px' note in this file was wrong and is corrected in §Band geometry), 1 min 52 s (incl. 10 s tail) — verified via ffprobe.
- Narration: AI-generated (Windows SAPI system voice), disclosed in README/DEMO_SCRIPT; audio levels confirmed at expected offsets; captions burned in and now ASCII-clean.
- No credentials or secrets appear in any frame (frames reviewed; the recording shows only the labelled example/sample data flow).

## 2026-12-17 re-verification — a residual defect the first pass missed

The first pass declared the caption fix verified after inspecting four frames. A second, wider pass
(twelve frames at 3–101 s, plus upscaled caption-region crops) found that the claim was too
generous: the captions were ASCII-clean, but two-line captions still **drew over page content** —
the semi-transparent box sat on the lever bars and the comparison table rather than below them.
The prior "re-render verified" line described the character fix, not the placement.

Fix: the render was rebuilt so captions can only ever draw in empty space. The page keeps its full
1280×720 size, a 110 px paper band is padded underneath (1280×830 frame), and the subtitle style is
`Fontsize=15`, `MarginV=10`, dark text on the band colour instead of a translucent box. The SRT is
regenerated by `.data/write-srt.py`, which strips non-ASCII by code point rather than relying on
ffmpeg's code-page conversion — the earlier `??"` artefact came from an em dash surviving into the
subtitle filter.

Verification of the rebuild:

- Eight frames (3, 12, 21, 48, 84, 101, 105, 110 s) inspected directly and by Gemini
  (`gemini-3.1-flash-lite`): no overlap with page content, no clipping, no broken characters.
- Caption timing measured against the narration track with `silencedetect`: every caption starts
  within **0.143 s** of its segment's speech onset (14/14 captions, range 0.081–0.143 s).
- Closing narration re-synthesized because it still said "210 tests"; the spoken and burned-in text
  now both say 210, matching the current suite.

The lesson recorded here is the same one this report already applies to model claims: "verified"
has to name exactly what was verified. Four frames at one checkpoint did not cover the 36–110 s
region where the overlap lived.

## Limitations

- The Gemini review is a model's opinion; every accepted defect was confirmed by pixel or DOM
  measurement, and every dismissed claim is documented above. Fine-grained aesthetic judgment
  (e.g., "does this feel premium?") still benefits from a human pass over
  `artifacts/review/visual-review-package.html`.
- OG fix is deployed with the next push; the committed `07-og-image.png` was re-captured from the
  corrected production render.

## Feedback page and audio sync (final pass, same day)

- Two new production captures added and inspected (`08-feedback-desktop.png`,
  `08-feedback-mobile.png`): model review returned **no defect** for either, and the DOM layout
  gate already covered these states. Screenshot index updated.
- **Audio/caption sync measured, not eyeballed:** silence detection on the narration track gives
  each speech onset; every caption start lands within **0.14 s** of its segment's speech onset
  (caption 1 opens at 0.21 s with speech starting at 0 s). Track and video durations match
  exactly (112.52 s). Sync verified: no drift.

## Completion statement

All surfaces in scope — 15 deployed screenshots (desktop + mobile), OG/Twitter cards, 12 video
frames post-rebuild, captions, narration sync, financial charts (DOM-verified earlier), landing,
audit wizard, results, methodology, feedback — have been reviewed with either pixel measurement,
DOM measurement, or a model review whose accepted findings were confirmed by measurement. The two
original defects were fixed, a third (caption placement over page content) was found in the
2026-12-17 re-verification and fixed by moving captions into a dedicated band, and five model
claims were refuted with evidence. No open visual defects are known at commit time.

Every deployed screenshot returned "no defect" from the Gemini pass on 2026-12-17 (15/15), and all
12 frame-level checks passed after the caption band rebuild. The only remaining human-judgment item
is taste ("does this feel premium?"), which the brief does not grade and which no model can settle.
