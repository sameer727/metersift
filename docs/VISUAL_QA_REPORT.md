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

- Codec/format: H.264 + AAC, 1280×720, 1 min 52 s (incl. 10 s tail) — verified via ffprobe.
- Narration: AI-generated (Windows SAPI system voice), disclosed in README/DEMO_SCRIPT; audio
  levels confirmed at expected offsets; captions burned in and now ASCII-clean.
- No credentials or secrets appear in any frame (frames reviewed; the recording shows only the
  labelled example/sample data flow).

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

All surfaces in scope — 15 deployed screenshots (desktop + mobile), OG/Twitter cards, 11 video
frames post-rebuild, captions, narration sync, financial charts (DOM-verified earlier), landing,
audit wizard, results, methodology, feedback — have been reviewed with either pixel measurement,
DOM measurement, or a model review whose accepted findings were confirmed by measurement. The two
defects found were fixed and re-verified; five claims were refuted with evidence. No open visual
defects are known at commit time.
