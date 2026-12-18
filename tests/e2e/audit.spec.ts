import { expect, test } from "@playwright/test";

const TWO_JOB_DESCRIPTION =
  "We run a support bot on GPT-4-class models, about 40k chats a month, long system prompt, and a nightly job that tags 200k tickets.";

test.describe("MeterSift end-to-end journeys", () => {
  test("cold visitor completes a plain-English audit, sees results, gets a public share link and submits an email", async ({
    page,
    browser,
  }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Cut your LLM bill");
    await page.getByRole("link", { name: "Audit my LLM spend" }).first().click();
    await expect(page).toHaveURL(/\/audit$/);

    await page.locator("#plain-english").fill(TWO_JOB_DESCRIPTION);
    await page.getByRole("button", { name: "Extract workload lines" }).click();

    // Step 2: extracted lines are shown for review with inferred fields marked.
    await expect(page.getByRole("heading", { name: "Check every workload line" })).toBeVisible({
      timeout: 20_000,
    });
    await expect(page.getByText("Inferred — check").first()).toBeVisible();
    await expect(page.getByText("LINE 01")).toBeVisible();
    await expect(page.getByText("LINE 02")).toBeVisible();
    await expect(
      page.getByText("2 inferred field(s)").or(page.getByText("inferred field(s)")).first(),
    ).toBeVisible();

    await page.getByRole("button", { name: "Review", exact: true }).click();

    // Step 3: preview shown before generating.
    await expect(
      page.getByRole("heading", { name: "Review before we generate the report" }),
    ).toBeVisible();
    await expect(page.getByText("Annual savings")).toBeVisible();

    await page.getByRole("button", { name: "Generate my full report" }).click();
    await expect(page).toHaveURL(/\/results\/[A-Za-z0-9_-]{20,}/);

    // Results are visible in full before any email field.
    await expect(page.getByText("Current monthly spend", { exact: true })).toBeVisible();
    await expect(page.getByText("Optimised monthly spend", { exact: true })).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Workload-by-workload breakdown" }),
    ).toBeVisible();
    await expect(page.getByText("Top 3 options that meet your quality bar").first()).toBeVisible();
    await expect(page.getByText("Assumptions, limitations and sources")).toBeVisible();

    // Interactive simulator: same engine, re-runs in the browser and changes savings.
    const simulator = page.getByRole("region", { name: "What if? Test your own assumptions" });
    await expect(simulator).toBeVisible();
    const simSavings = simulator.locator("dl dd").nth(2);
    const savingsWithCommitted = await simSavings.innerText();
    await simulator.getByRole("checkbox").uncheck();
    await expect(simSavings).not.toHaveText(savingsWithCommitted);
    await simulator.getByRole("checkbox").check();
    await expect(simSavings).toHaveText(savingsWithCommitted);

    const leadForm = page.getByRole("heading", { name: "Email me this report" });
    const headline = page.getByText("Current monthly spend", { exact: true });
    const headlineBox = await headline.boundingBox();
    const leadBox = await leadForm.boundingBox();
    expect(headlineBox && leadBox && leadBox.y > headlineBox.y).toBe(true);

    // Share: create public link, open in a clean browser context.
    await page.getByRole("button", { name: "Create public share link" }).click();
    const linkCode = page.locator("code").filter({ hasText: "/share/" }).first();
    await expect(linkCode).toBeVisible();
    const shareUrl = (await linkCode.innerText()).trim();
    expect(shareUrl).toMatch(/\/share\/[A-Za-z0-9_-]+$/);

    const publicContext = await browser.newContext();
    const publicPage = await publicContext.newPage();
    const publicResponse = await publicPage.goto(shareUrl);
    expect(publicResponse?.status()).toBe(200);
    await expect(publicPage.getByText("Public report").first()).toBeVisible();
    await expect(publicPage.getByRole("heading", { name: "Workload breakdown" })).toBeVisible();
    await expect(
      publicPage.getByRole("link", { name: "Audit my LLM spend" }).first(),
    ).toBeVisible();
    // Regression: a 99.5% saving used to render as "Up to 100% lower" next to a
    // non-zero optimised cost. Whatever percentage is shown must be under 100
    // unless the optimised figure really is $0.00.
    const optimisedText = (await publicPage
      .locator("dd")
      .filter({ hasText: /\$[\d,]+\.\d{2}/ })
      .nth(1)
      .innerText()) as string;
    const savingsLine = await publicPage
      .getByText(/lower \(estimate\)|At current volumes/)
      .first()
      .innerText();
    if (!/\$0\.00/.test(optimisedText)) {
      expect(savingsLine).not.toMatch(/\b100(\.0)?% lower/);
    }

    const publicHtml = await publicPage.content();
    expect(publicHtml).not.toContain("founder@example.com");
    expect(publicHtml).not.toContain("private-company");
    // Open Graph and X card metadata are present.
    expect(publicHtml).toContain('property="og:title"');
    expect(publicHtml).toContain('name="twitter:card"');
    expect(publicHtml).toMatch(/\/share\/[A-Za-z0-9_-]+\/(opengraph-image|twitter-image)/);
    // Dynamic OG image route responds with a PNG.
    const publicId = shareUrl.split("/share/")[1]!;
    const ogResponse = await publicPage.request.get(`/share/${publicId}/opengraph-image`);
    expect(ogResponse.status()).toBe(200);
    expect(ogResponse.headers()["content-type"]).toContain("image/png");
    await publicContext.close();

    // Lead form: submit and get an honest status (email is not configured in the test env).
    const uniqueEmail = `founder+${Date.now()}@example.com`;
    await page.locator("#lead-email").fill(uniqueEmail);
    await page.locator("#lead-company").fill("private-company");
    await page.getByRole("button", { name: "Email me the report link" }).click();
    // Honest status depends on deployment config: local runs have no email key,
    // while production may have Resend configured and refuse an arbitrary domain.
    await expect(page.getByRole("status")).toContainText(
      /not configured|Lead saved|Report link sent/,
      { timeout: 15_000 },
    );
  });

  test("manual form validates inputs, survives a reload, adds and removes lines", async ({
    page,
  }) => {
    await page.goto("/audit");
    await page.getByRole("button", { name: "Skip — enter manually" }).click();
    await expect(page.getByRole("heading", { name: "Check every workload line" })).toBeVisible();

    // Invalid inputs show inline errors and block progress.
    await page.getByRole("button", { name: "Review", exact: true }).click();
    await expect(page.getByText("Some fields need fixing")).toBeVisible();
    await expect(page.getByText("Choose a provider.").first()).toBeVisible();

    // Fill a valid line.
    await page.locator("#line-0-provider").selectOption("openai");
    await page.locator("#line-0-model").selectOption("gpt-6.2-sol");
    await page.locator("#line-0-requests").fill("100000");
    await page.locator("#line-0-input").fill("1000");
    await page.locator("#line-0-output").fill("500");
    await page.locator("#line-0-prefix").fill("50");
    await page.locator("#line-0-batch").fill("20");

    // Add and remove a second line.
    await page.getByRole("button", { name: "Add another line" }).click();
    await expect(page.getByText("LINE 02")).toBeVisible();
    await page.getByRole("button", { name: "Remove workload line 2" }).click();
    await expect(page.getByText("LINE 02")).toHaveCount(0);

    // Fix an invalid value: error appears, then clears when corrected.
    await page.locator("#line-0-requests").fill("abc");
    await page.getByRole("button", { name: "Review", exact: true }).click();
    await expect(
      page.getByText("Enter a whole number of requests per month").first(),
    ).toBeVisible();
    await page.locator("#line-0-requests").fill("100000");

    // Draft persists across a full page reload (localStorage).
    await page.waitForTimeout(600);
    await page.reload();
    await expect(page.getByRole("heading", { name: "Check every workload line" })).toBeVisible();
    await expect(page.locator("#line-0-provider")).toHaveValue("openai");
    await expect(page.locator("#line-0-model")).toHaveValue("gpt-6.2-sol");
    await expect(page.locator("#line-0-requests")).toHaveValue("100000");

    await page.getByRole("button", { name: "Review", exact: true }).click();
    await expect(
      page.getByRole("heading", { name: "Review before we generate the report" }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Generate my full report" }).click();
    await expect(page).toHaveURL(/\/results\/[A-Za-z0-9_-]{20,}/);
    await expect(page.getByText("Current monthly spend", { exact: true })).toBeVisible();
  });

  test("falls back to the manual form with a clear message when the parser endpoint fails", async ({
    page,
  }) => {
    await page.route("**/api/intake", async (route) => {
      await route.fulfill({
        status: 500,
        contentType: "application/json",
        body: JSON.stringify({ ok: false, error: { message: "Parser service unavailable" } }),
      });
    });

    await page.goto("/audit");
    await page
      .locator("#plain-english")
      .fill("Support chat on OpenAI, 30k requests a month, 1500 input tokens.");
    await page.getByRole("button", { name: "Extract workload lines" }).click();

    await expect(page.getByText("Plain-English parser unavailable")).toBeVisible();
    await expect(page.getByText("Parser service unavailable")).toBeVisible();
    await page.getByRole("button", { name: "Continue with the manual form" }).click();
    await expect(page.getByRole("heading", { name: "Check every workload line" })).toBeVisible();
  });

  test("keyboard users can reach and operate the main controls", async ({ page }) => {
    await page.goto("/audit");
    const seen = new Set<string>();
    for (let i = 0; i < 25; i += 1) {
      await page.keyboard.press("Tab");
      const tag = await page.evaluate(() => document.activeElement?.tagName ?? "");
      seen.add(tag);
    }
    expect([...seen].some((tag) => ["TEXTAREA", "BUTTON", "SELECT", "INPUT"].includes(tag))).toBe(
      true,
    );

    await page.locator("#plain-english").focus();
    await page.keyboard.type("support bot on OpenAI with 12k chats");
    await page.locator("#plain-english").press("Tab");
    // Tab lands on the skip/extract controls; activate a button with the keyboard.
    let activated = false;
    for (let i = 0; i < 6 && !activated; i += 1) {
      const text = await page.evaluate(
        () => (document.activeElement as HTMLElement | null)?.innerText ?? "",
      );
      if (text.includes("Extract workload lines")) {
        await page.keyboard.press("Enter");
        activated = true;
      } else {
        await page.keyboard.press("Tab");
      }
    }
    expect(activated).toBe(true);
    await expect(page.getByRole("heading", { name: "Check every workload line" })).toBeVisible({
      timeout: 20_000,
    });
  });

  test("the example report is clearly labelled demonstration data", async ({ page }) => {
    await page.goto("/example");
    await expect(page.getByText("Demonstration data").first()).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "What a finished report looks like" }),
    ).toBeVisible();
  });

  test("example page has exactly one h1 and the report headline steps down to h2", async ({
    page,
  }) => {
    // Regression: the example page used to ship two <h1>s because the embedded
    // PublicReportView always rendered its own h1.
    await page.goto("/example");
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.locator("main h2").first()).toBeVisible();
    expect(await page.locator(".prose h1, main h1").count()).toBe(1);
  });

  test("checkbox and radio targets are at least 24x24 px, label included", async ({ page }) => {
    // Regression: the questionnaire shipped 16x16 px checkboxes, which fails
    // WCAG 2.2 SC 2.5.8 even when the surrounding label text is clickable.
    for (const path of ["/feedback", "/audit"]) {
      await page.goto(path);
      const measured = await page.evaluate(() => {
        const out = [];
        for (const el of Array.from(
          document.querySelectorAll("input[type=checkbox], input[type=radio]"),
        )) {
          const wrapping = el.closest("label");
          const forLabel = el.id
            ? document.querySelector(`label[for="${CSS.escape(el.id)}"]`)
            : null;
          const label = wrapping ?? forLabel;
          const target = label ? label.getBoundingClientRect() : el.getBoundingClientRect();
          out.push({
            name: el.getAttribute("name") ?? el.id ?? "",
            w: Math.round(target.width * 10) / 10,
            h: Math.round(target.height * 10) / 10,
          });
        }
        return out;
      });
      for (const control of measured) {
        expect(control.h, `${path} ${control.name} height`).toBeGreaterThanOrEqual(24);
        expect(control.w, `${path} ${control.name} width`).toBeGreaterThanOrEqual(24);
      }
    }
  });

  test("methodology page shows the per-model price table with sources and preview flags", async ({
    page,
  }) => {
    await page.goto("/methodology");
    const table = page.getByRole("table", { name: /Per-model list prices/i });
    await expect(table).toBeVisible();
    await expect(table.getByRole("row")).toHaveCount(24); // header + 23 models
    await expect(table.getByText("groq-qwen3.8-27b")).toBeVisible();
    await expect(table.getByText("Preview", { exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: /platform\.openai\.com/ }).first()).toBeVisible();
  });

  test("feedback page accepts a completed questionnaire and confirms receipt", async ({ page }) => {
    await page.goto("/feedback");
    await page.locator("#fb-role").selectOption("saas_developer");
    await page.locator("#fb-payer").selectOption("company_pays");
    await page.getByLabel("OpenAI", { exact: true }).check();
    await page.locator("#fb-spend").selectOption("100_500");
    await page.locator("#fb-challenge").fill("Estimating feature cost before launch.");
    await page
      .locator("#fb-trust")
      .fill("Caching math looked right; the routing split felt optimistic for our traffic.");
    await page.locator("#fb-score").selectOption("4");
    await page.locator("#fb-reuse").selectOption("yes");
    await page.getByRole("button", { name: "Send feedback" }).click();
    await expect(page.getByRole("heading", { name: "Thank you — feedback received." })).toBeVisible(
      {
        timeout: 15_000,
      },
    );
  });
});
