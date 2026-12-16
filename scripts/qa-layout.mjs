// DOM-based layout / console / network audit across key screens.
// Usage: node scripts/qa-layout.mjs [baseUrl]
import { chromium } from "@playwright/test";

const base = process.argv[2] ?? "http://127.0.0.1:3000";
const DESCRIPTION =
  "We run a support bot on GPT-4-class models, about 40k chats a month, long system prompt, and a nightly job that tags 200k tickets.";

const browser = await chromium.launch();
const results = [];

async function audit(page, label) {
  const report = await page.evaluate(() => {
    const vw = document.documentElement.clientWidth;
    const overflow = [];
    for (const el of Array.from(document.querySelectorAll("body *"))) {
      const style = getComputedStyle(el);
      if (style.display === "none" || style.visibility === "hidden" || style.position === "fixed")
        continue;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      // Ignore elements inside an explicitly scrollable container.
      let p = el.parentElement;
      let scrollable = false;
      while (p) {
        const ps = getComputedStyle(p);
        if (["auto", "scroll", "hidden"].includes(ps.overflowX)) {
          scrollable = true;
          break;
        }
        p = p.parentElement;
      }
      if (scrollable) continue;
      if (r.right > vw + 1 || r.left < -1) {
        overflow.push({
          tag: el.tagName.toLowerCase(),
          cls: (el.className && typeof el.className === "string" ? el.className : "").slice(0, 80),
          text: (el.textContent ?? "").trim().slice(0, 50),
          left: Math.round(r.left),
          right: Math.round(r.right),
        });
      }
    }
    const smallTargets = [];
    for (const el of Array.from(document.querySelectorAll("a, button, input, select, textarea"))) {
      const r = el.getBoundingClientRect();
      const style = getComputedStyle(el);
      if (style.display === "none" || style.visibility === "hidden" || r.width === 0) continue;
      if (r.height < 24 || r.width < 24) {
        smallTargets.push({
          tag: el.tagName.toLowerCase(),
          text: (el.textContent ?? el.getAttribute("aria-label") ?? "").trim().slice(0, 40),
          w: Math.round(r.width),
          h: Math.round(r.height),
        });
      }
    }
    const headings = Array.from(document.querySelectorAll("h1,h2,h3")).map((h) => ({
      level: h.tagName,
      text: (h.textContent ?? "").trim().slice(0, 60),
    }));
    return {
      viewport: vw,
      docScrollWidth: document.documentElement.scrollWidth,
      pageHeight: document.documentElement.scrollHeight,
      overflow: overflow.slice(0, 12),
      overflowCount: overflow.length,
      smallTargets: smallTargets.slice(0, 10),
      smallTargetCount: smallTargets.length,
      h1Count: headings.filter((h) => h.level === "H1").length,
      headings: headings.slice(0, 14),
      svgCount: document.querySelectorAll("svg").length,
      rechartsBars: document.querySelectorAll(".recharts-rectangle, .recharts-bar-rectangle path")
        .length,
    };
  });
  results.push({ label, ...report });
}

const consoleErrors = [];
const pageErrors = [];
const failedRequests = [];

async function newPage(context) {
  const page = await context.newPage();
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(`[${msg.text().slice(0, 200)}]`);
  });
  page.on("pageerror", (err) => pageErrors.push(String(err).slice(0, 300)));
  page.on("response", (res) => {
    if (res.status() >= 400 && !res.url().includes("favicon"))
      failedRequests.push(`${res.status()} ${res.url()}`);
  });
  return page;
}

for (const [name, viewport] of [
  ["desktop", { width: 1280, height: 900 }],
  ["mobile", { width: 390, height: 844 }],
]) {
  const context = await browser.newContext({
    viewport,
    isMobile: name === "mobile",
    hasTouch: name === "mobile",
    deviceScaleFactor: 1,
  });
  const page = await newPage(context);

  await page.goto(`${base}/`, { waitUntil: "load" });
  await audit(page, `${name}:landing`);
  await page.goto(`${base}/audit`, { waitUntil: "load" });
  await audit(page, `${name}:audit-step1`);
  await page.locator("#plain-english").fill(DESCRIPTION);
  await page.getByRole("button", { name: "Extract workload lines" }).click();
  await page.getByRole("heading", { name: "Check every workload line" }).waitFor();
  await audit(page, `${name}:audit-step2`);
  await page.getByRole("button", { name: "Review", exact: true }).click();
  await page.getByRole("heading", { name: "Review before we generate the report" }).waitFor();
  await audit(page, `${name}:audit-step3`);
  await page.getByRole("button", { name: "Generate my full report" }).click();
  await page.waitForURL(/\/results\//);
  await page.getByText("Current monthly spend", { exact: true }).waitFor();
  await page.waitForTimeout(1500);
  await audit(page, `${name}:results`);

  await page.getByRole("button", { name: "Create public share link" }).click();
  const code = page.locator("code").filter({ hasText: "/share/" }).first();
  await code.waitFor();
  await page.goto((await code.innerText()).trim(), { waitUntil: "load" });
  await audit(page, `${name}:share`);

  await page.goto(`${base}/example`, { waitUntil: "load" });
  await audit(page, `${name}:example`);
  await page.goto(`${base}/methodology`, { waitUntil: "load" });
  await audit(page, `${name}:methodology`);
  await page.goto(`${base}/privacy`, { waitUntil: "load" });
  await audit(page, `${name}:privacy`);
  await context.close();
}

await browser.close();
console.log(
  JSON.stringify(
    {
      results,
      consoleErrors: [...new Set(consoleErrors)],
      pageErrors: [...new Set(pageErrors)],
      failedRequests: [...new Set(failedRequests)],
    },
    null,
    1,
  ),
);
