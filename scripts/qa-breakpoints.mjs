// Responsive sweep: every listed width × every public screen, checked for
// horizontal overflow, sub-24px targets and a wrong <h1> count.
//
// Usage: node scripts/qa-breakpoints.mjs [baseUrl]
// Exit 0 only when every width/screen pair was inspected and all three
// requirements held. Zero inspected states is a failure.
import { chromium } from "@playwright/test";

const base = (process.argv[2] ?? "http://127.0.0.1:3000").replace(/\/+$/, "");
const WIDTHS = [320, 375, 390, 430, 768, 1024, 1280, 1440, 1920];
const PATHS = ["/", "/audit", "/example", "/methodology", "/privacy", "/feedback"];
const SHARE_PATH = process.argv[3] ?? null;
if (SHARE_PATH) PATHS.push(SHARE_PATH);

const rows = [];
const failures = [];

const browser = await chromium.launch();
try {
  for (const width of WIDTHS) {
    const context = await browser.newContext({
      viewport: { width, height: 900 },
      isMobile: width <= 430,
      hasTouch: width <= 430,
      deviceScaleFactor: 1,
    });
    const page = await context.newPage();
    const consoleErrors = [];
    page.on("pageerror", (e) => consoleErrors.push(String(e).slice(0, 200)));

    for (const path of PATHS) {
      const res = await page.goto(base + path, { waitUntil: "load", timeout: 45_000 });
      const status = res?.status() ?? 0;
      const report = await page.evaluate(() => {
        const vw = window.innerWidth;
        // Anything wider than the viewport that is not inside a scrollable
        // container is a real horizontal overflow.
        const offenders = [];
        for (const el of Array.from(document.body.querySelectorAll("*"))) {
          const r = el.getBoundingClientRect();
          if (r.width === 0 && r.height === 0) continue;
          if (r.right <= vw + 1 && r.left >= -1) continue;
          let p = el.parentElement;
          let scrollable = false;
          while (p && p !== document.body) {
            const s = getComputedStyle(p);
            if (/auto|scroll/.test(s.overflowX)) {
              scrollable = true;
              break;
            }
            p = p.parentElement;
          }
          if (scrollable) continue;
          offenders.push({
            tag: el.tagName.toLowerCase(),
            cls: (typeof el.className === "string" ? el.className : "").slice(0, 50),
            right: Math.round(r.right),
            left: Math.round(r.left),
          });
        }
        const small = [];
        for (const el of Array.from(
          document.querySelectorAll("a, button, input, select, textarea, summary"),
        )) {
          const s = getComputedStyle(el);
          if (s.display === "none" || s.visibility === "hidden") continue;
          const label = el.closest("label");
          const target = label ? label.getBoundingClientRect() : el.getBoundingClientRect();
          if (target.width === 0) continue;
          if (target.height + 0.5 >= 24 && target.width + 0.5 >= 24) continue;
          if (
            el.tagName === "A" &&
            s.display.startsWith("inline") &&
            el.closest("p, li, figcaption, td")
          )
            continue;
          if ((el.className || "").includes("sr-only")) continue;
          small.push({
            tag: el.tagName.toLowerCase(),
            w: Math.round(target.width * 10) / 10,
            h: Math.round(target.height * 10) / 10,
          });
        }
        return {
          viewport: vw,
          scrollWidth: document.documentElement.scrollWidth,
          h1: document.querySelectorAll("h1").length,
          offenders: offenders.slice(0, 6),
          offenderCount: offenders.length,
          small: small.slice(0, 6),
          smallCount: small.length,
        };
      });

      const row = { width, path, status, ...report, consoleErrors: consoleErrors.length };
      rows.push(row);
      if (status >= 400) failures.push({ ...row, why: `HTTP ${status}` });
      if (report.offenderCount > 0) failures.push({ ...row, why: "horizontal overflow" });
      if (report.scrollWidth > report.viewport + 1)
        failures.push({ ...row, why: `scrollWidth ${report.scrollWidth} > ${report.viewport}` });
      if (report.h1 !== 1) failures.push({ ...row, why: `h1 count ${report.h1}` });
      if (report.smallCount > 0)
        failures.push({ ...row, why: `${report.smallCount} small targets` });
      if (consoleErrors.length > 0) failures.push({ ...row, why: "page error" });
    }
    await context.close();
  }
} finally {
  await browser.close();
}

const expected = WIDTHS.length * PATHS.length;
const ok = failures.length === 0 && rows.length === expected;
console.log(
  JSON.stringify(
    {
      ok,
      base,
      expected,
      inspected: rows.length,
      widths: WIDTHS,
      paths: PATHS,
      failures,
      summary: rows.map((r) => ({
        width: r.width,
        path: r.path,
        status: r.status,
        scrollWidth: r.scrollWidth,
        h1: r.h1,
        overflow: r.offenderCount,
        smallTargets: r.smallCount,
      })),
    },
    null,
    1,
  ),
);
process.exit(ok ? 0 : 1);
