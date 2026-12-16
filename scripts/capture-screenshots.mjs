// Captures local screenshots for visual QA.
// Usage: node scripts/capture-screenshots.mjs [baseUrl] [outDir]
import { chromium } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";

const base = process.argv[2] ?? "http://127.0.0.1:3000";
const outDir = process.argv[3] ?? "docs/screenshots/local";
await mkdir(outDir, { recursive: true });

const DESCRIPTION =
  "We run a support bot on GPT-4-class models, about 40k chats a month, long system prompt, and a nightly job that tags 200k tickets.";

const browser = await chromium.launch();

async function shot(page, name, fullPage = false) {
  await page.screenshot({ path: `${outDir}/${name}.png`, fullPage });
  console.log("saved", `${outDir}/${name}.png`);
}

// Desktop
const desktop = await browser.newContext({
  viewport: { width: 1366, height: 900 },
  deviceScaleFactor: 1,
});
const page = await desktop.newPage();
await page.goto(base + "/", { waitUntil: "load" });
await shot(page, "01-landing-desktop");
await page.goto(base + "/audit", { waitUntil: "load" });
await page.locator("#plain-english").fill(DESCRIPTION);
await shot(page, "02-audit-step1-desktop");
await page.getByRole("button", { name: "Extract workload lines" }).click();
await page.getByRole("heading", { name: "Check every workload line" }).waitFor();
await shot(page, "03-audit-step2-desktop", true);
await page.getByRole("button", { name: "Review", exact: true }).click();
await page.getByRole("heading", { name: "Review before we generate the report" }).waitFor();
await shot(page, "04-audit-step3-desktop", true);
await page.getByRole("button", { name: "Generate my full report" }).click();
await page.waitForURL(/\/results\//);
await page.getByText("Current monthly spend", { exact: true }).waitFor();
await page.waitForTimeout(1200);
await shot(page, "05-results-desktop", true);

// Share page
await page.getByRole("button", { name: "Create public share link" }).click();
const code = page.locator("code").filter({ hasText: "/share/" }).first();
await code.waitFor();
const shareUrl = (await code.innerText()).trim();
const publicId = shareUrl.split("/share/")[1];
await page.goto(shareUrl, { waitUntil: "load" });
await shot(page, "06-share-desktop", true);
const og = await page.request.get(`${base}/share/${publicId}/opengraph-image`);
await writeFile(`${outDir}/07-og-image.png`, await og.body());

await page.goto(base + "/example", { waitUntil: "load" });
await shot(page, "08-example-desktop");
await page.goto(base + "/methodology", { waitUntil: "load" });
await shot(page, "09-methodology-desktop");
await desktop.close();

// Mobile
const mobile = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
});
const m = await mobile.newPage();
await m.goto(base + "/", { waitUntil: "load" });
await shot(m, "10-landing-mobile", true);
await m.goto(base + "/audit", { waitUntil: "load" });
await m.locator("#plain-english").fill(DESCRIPTION);
await m.getByRole("button", { name: "Extract workload lines" }).click();
await m.getByRole("heading", { name: "Check every workload line" }).waitFor();
await shot(m, "11-audit-step2-mobile", true);
await m.getByRole("button", { name: "Review", exact: true }).click();
await m.getByRole("button", { name: "Generate my full report" }).click();
await m.waitForURL(/\/results\//);
await m.getByText("Current monthly spend", { exact: true }).waitFor();
await m.waitForTimeout(1200);
await shot(m, "12-results-mobile", true);
await mobile.close();

await browser.close();
console.log("done");
