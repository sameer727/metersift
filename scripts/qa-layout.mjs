// DOM-based layout / console / network audit across key screens.
//
// Usage: node scripts/qa-layout.mjs [baseUrl]
//   baseUrl defaults to http://127.0.0.1:3000 and must point at a running app
//   (npm run build && npm run start -- -p 3000).
//
// Output: a single JSON document on stdout with a `summary` object and the raw
// per-state `results`. Exit code is 0 only when every expected state was
// actually inspected AND there were no horizontal-overflow elements, console
// errors, browser errors, failed navigations or unexpected network failures.
// Zero inspected states is always a failure (never a silent pass).
import { chromium } from "@playwright/test";

const base = (process.argv[2] ?? "http://127.0.0.1:3000").replace(/\/+$/, "");
const DESCRIPTION =
  "We run a support bot on GPT-4-class models, about 40k chats a month, long system prompt, and a nightly job that tags 200k tickets.";
const NOT_FOUND_PATH = "__layout-audit-not-found__";
const NOT_FOUND_URL = `${base}/${NOT_FOUND_PATH}`;

const VIEWPORTS = [
  { name: "desktop", width: 1280, height: 900, isMobile: false },
  { name: "mobile", width: 390, height: 844, isMobile: true },
];

// Every viewport must inspect every one of these screens.
const STATE_NAMES = [
  "landing",
  "audit-step1",
  "audit-step2",
  "audit-step3",
  "results",
  "share",
  "example",
  "methodology",
  "feedback",
  "privacy",
  "not-found",
  "audit-fallback",
];

const EXPECTED_LABELS = VIEWPORTS.flatMap((vp) => STATE_NAMES.map((name) => `${vp.name}:${name}`));

const results = [];
const consoleErrors = [];
const browserErrors = [];
const failedNavigations = [];
const failedStates = [];
const unexpectedNetworkFailures = [];
// Chromium logs a console error for the intentional 404 navigation in the
// not-found state; it is expected and tracked separately from real errors.
const expected404ConsoleErrors = [];

class NavigationError extends Error {}

function emitAndExit(status, extra = {}) {
  const expectedStates = EXPECTED_LABELS.length;
  const inspectedStates = results.length;
  const inspectedLabels = new Set(results.map((r) => r.label));
  const missingStates = EXPECTED_LABELS.filter((label) => !inspectedLabels.has(label));
  const overflowStates = results
    .filter((r) => r.overflowCount > 0)
    .map((r) => ({
      state: r.label,
      overflowCount: r.overflowCount,
      sample: r.overflow.slice(0, 3),
    }));
  const horizontalOverflow = results.reduce((sum, r) => sum + r.overflowCount, 0);
  const smallTargets = results.reduce((sum, r) => sum + r.smallTargetCount, 0);
  const ok =
    status === "pass" &&
    expectedStates > 0 &&
    inspectedStates === expectedStates &&
    missingStates.length === 0 &&
    failedNavigations.length === 0 &&
    failedStates.length === 0 &&
    horizontalOverflow === 0 &&
    consoleErrors.length === 0 &&
    browserErrors.length === 0 &&
    unexpectedNetworkFailures.length === 0;

  const summary = {
    ok,
    status: ok ? "pass" : "fail",
    baseUrl: base,
    viewports: VIEWPORTS.map((vp) => `${vp.name} ${vp.width}x${vp.height}`),
    expectedStates,
    inspectedStates,
    missingStates,
    failedNavigations,
    failedStates,
    horizontalOverflow,
    overflowStates,
    consoleErrors,
    expected404ConsoleErrors,
    browserErrors,
    unexpectedNetworkFailures,
    smallTargets,
    ...extra,
  };

  console.log(JSON.stringify({ summary, results }, null, 1));
  console.error(
    `[qa-layout] ${summary.status.toUpperCase()}: ${inspectedStates}/${expectedStates} states inspected, ` +
      `overflow=${horizontalOverflow}, consoleErrors=${consoleErrors.length}, ` +
      `browserErrors=${browserErrors.length}, failedNavigations=${failedNavigations.length}, ` +
      `failedStates=${failedStates.length}, networkFailures=${unexpectedNetworkFailures.length}`,
  );
  process.exitCode = ok ? 0 : 1;
}

async function preflight() {
  try {
    const response = await fetch(`${base}/api/health`, { signal: AbortSignal.timeout(10_000) });
    if (!response.ok) return `GET ${base}/api/health returned HTTP ${response.status}`;
    const body = await response.json();
    if (body?.status !== "ok") return `Health endpoint returned status "${String(body?.status)}"`;
    return null;
  } catch (error) {
    return (
      `Cannot reach ${base}: ${error instanceof Error ? error.message : String(error)}. ` +
      "Start the app server first (npm run build && npm run start -- -p 3000) or pass its URL."
    );
  }
}

async function gotoOk(page, url, expectedStatus = 200) {
  let response;
  try {
    response = await page.goto(url, { waitUntil: "load", timeout: 30_000 });
  } catch (error) {
    throw new NavigationError(
      `Navigation to ${url} failed: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
  if (!response) throw new NavigationError(`No response received for ${url}`);
  if (response.status() !== expectedStatus) {
    throw new NavigationError(
      `GET ${url} returned HTTP ${response.status()} (expected ${expectedStatus})`,
    );
  }
  return response;
}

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

const preflightError = await preflight();
if (preflightError) {
  failedNavigations.push({ state: "preflight", error: preflightError });
  emitAndExit("fail", { error: preflightError });
  process.exit();
}

let browser;
try {
  browser = await chromium.launch();
} catch (error) {
  const message = `Could not launch Chromium: ${error instanceof Error ? error.message : String(error)}`;
  failedNavigations.push({ state: "browser-launch", error: message });
  emitAndExit("fail", { error: message });
  process.exit();
}

try {
  for (const vp of VIEWPORTS) {
    const context = await browser.newContext({
      viewport: { width: vp.width, height: vp.height },
      isMobile: vp.isMobile,
      hasTouch: vp.isMobile,
      deviceScaleFactor: 1,
    });
    const page = await context.newPage();
    const stateRef = { label: `${vp.name}:pending` };

    page.on("console", (msg) => {
      if (msg.type() !== "error") return;
      const text = msg.text().slice(0, 240);
      if (stateRef.label.endsWith(":not-found") && /status of 404/i.test(text)) {
        expected404ConsoleErrors.push({ state: stateRef.label, text });
        return;
      }
      consoleErrors.push({ state: stateRef.label, text });
    });
    page.on("pageerror", (err) => {
      browserErrors.push({ state: stateRef.label, text: String(err).slice(0, 300) });
    });
    page.on("response", (res) => {
      if (res.status() < 400) return;
      const url = res.url();
      if (url.includes("favicon")) return;
      if (url.includes(NOT_FOUND_PATH) && res.status() === 404) return; // intentional 404 state
      unexpectedNetworkFailures.push({ state: stateRef.label, status: res.status(), url });
    });
    page.on("requestfailed", (req) => {
      const reason = req.failure()?.errorText ?? "request failed";
      if (/ERR_ABORTED|NS_BINDING_ABORTED/.test(reason)) return; // navigation cancellation
      unexpectedNetworkFailures.push({ state: stateRef.label, url: req.url(), error: reason });
    });

    async function runState(name, fn) {
      const label = `${vp.name}:${name}`;
      stateRef.label = label;
      try {
        await fn(label);
      } catch (error) {
        const message =
          error instanceof Error ? error.message.slice(0, 400) : String(error).slice(0, 400);
        if (error instanceof NavigationError) {
          failedNavigations.push({ state: label, error: message });
        } else {
          failedStates.push({ state: label, error: message });
        }
      }
    }

    await runState("landing", async (label) => {
      await gotoOk(page, `${base}/`);
      await audit(page, label);
    });

    await runState("audit-step1", async (label) => {
      await gotoOk(page, `${base}/audit`);
      await page.locator("#plain-english").waitFor({ timeout: 15_000 });
      await audit(page, label);
    });

    await runState("audit-step2", async (label) => {
      await page.locator("#plain-english").fill(DESCRIPTION);
      await page.getByRole("button", { name: "Extract workload lines" }).click();
      await page
        .getByRole("heading", { name: "Check every workload line" })
        .waitFor({ timeout: 20_000 });
      await audit(page, label);
    });

    await runState("audit-step3", async (label) => {
      await page.getByRole("button", { name: "Review", exact: true }).click();
      await page
        .getByRole("heading", { name: "Review before we generate the report" })
        .waitFor({ timeout: 15_000 });
      await audit(page, label);
    });

    let shareUrl = null;
    await runState("results", async (label) => {
      await page.getByRole("button", { name: "Generate my full report" }).click();
      await page.waitForURL(/\/results\//, { timeout: 20_000 });
      await page.getByText("Current monthly spend", { exact: true }).waitFor({ timeout: 15_000 });
      await page.waitForTimeout(1200);
      await audit(page, label);
    });

    await runState("share", async (label) => {
      await page.getByRole("button", { name: "Create public share link" }).click();
      const code = page.locator("code").filter({ hasText: "/share/" }).first();
      await code.waitFor({ timeout: 15_000 });
      const raw = (await code.innerText()).trim();
      shareUrl = raw.startsWith("http") ? raw : `${base}${raw.startsWith("/") ? "" : "/"}${raw}`;
      await gotoOk(page, shareUrl);
      await page.getByText("Public report").first().waitFor({ timeout: 15_000 });
      await audit(page, label);
    });

    await runState("example", async (label) => {
      await gotoOk(page, `${base}/example`);
      await audit(page, label);
    });

    await runState("methodology", async (label) => {
      await gotoOk(page, `${base}/methodology`);
      await audit(page, label);
    });

    await runState("feedback", async (label) => {
      await gotoOk(page, `${base}/feedback`);
      await page.getByRole("heading", { name: "Tell us what the numbers got wrong" }).waitFor();
      await audit(page, label);
    });

    await runState("privacy", async (label) => {
      await gotoOk(page, `${base}/privacy`);
      await audit(page, label);
    });

    await runState("not-found", async (label) => {
      await gotoOk(page, NOT_FOUND_URL, 404);
      await page
        .getByRole("heading", { name: "We could not find that page." })
        .waitFor({ timeout: 10_000 });
      await audit(page, label);
    });

    await runState("audit-fallback", async (label) => {
      await page.route("**/api/intake", async (route) => {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            ok: false,
            code: "provider_error",
            message: "Layout audit simulated parser failure",
            fallbackAvailable: true,
            provider: "anthropic",
          }),
        });
      });
      try {
        await gotoOk(page, `${base}/audit`);
        await page
          .locator("#plain-english")
          .fill("Support bot on OpenAI, about 20k chats a month.");
        await page.getByRole("button", { name: "Extract workload lines" }).click();
        await page.getByText("Plain-English parser unavailable").waitFor({ timeout: 15_000 });
        await audit(page, label);
      } finally {
        await page.unroute("**/api/intake");
      }
    });

    await context.close();
  }
  emitAndExit("pass");
} catch (error) {
  failedStates.push({
    state: "audit-runner",
    error: error instanceof Error ? error.message.slice(0, 400) : String(error).slice(0, 400),
  });
  emitAndExit("fail");
} finally {
  await browser.close().catch(() => {});
}
