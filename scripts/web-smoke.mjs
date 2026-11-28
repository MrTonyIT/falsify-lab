import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import { withBrowserLab } from "./browser-lab.mjs";

await withBrowserLab("web-smoke", async (page, base) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(base);
  await page
    .getByRole("heading", { name: /Find the input your code/ })
    .waitFor();
  await page.locator(".monaco-editor").waitFor();
  await page.screenshot({ path: "artifacts/playground.png", fullPage: true });
  const creation = page.waitForResponse(
    (response) =>
      response.url().endsWith("/api/falsify") &&
      response.request().method() === "POST",
  );
  await page.getByTestId("falsify").click();
  const created = await creation;
  assert.equal(created.status(), 202);
  const { id: runId } = await created.json();
  const submitted = created.request().postDataJSON();
  await page.locator(".pipeline-step.running").first().waitFor();
  await page.screenshot({ path: "artifacts/running.png", fullPage: true });
  await page
    .getByRole("heading", { name: "Counterexample found." })
    .waitFor({ timeout: 30000 });
  await page
    .getByTestId("falsify")
    .filter({ hasText: "NEW EXPERIMENT" })
    .waitFor();
  assert.equal(submitted.mode, "demo");
  assert(submitted.statement && submitted.constraints && submitted.code);
  assert.equal(
    await page.locator(".output-panel.expected pre").innerText(),
    "-1\n",
  );
  assert.equal(
    await page.locator(".output-panel.different pre").innerText(),
    "1\n",
  );
  await page.screenshot({
    path: "artifacts/counterexample.png",
    fullPage: true,
  });
  await page.getByRole("button", { name: /^Runs/ }).first().click();
  await page
    .getByRole("button", { name: "The missing minus sign" })
    .first()
    .waitFor();
  await page.screenshot({ path: "artifacts/runs.png", fullPage: true });
  await page
    .getByRole("button", { name: "The missing minus sign" })
    .first()
    .click();
  await page.getByRole("heading", { name: "Counterexample found." }).waitFor();
  for (const [section, heading] of [
    ["Benchmarks", "How good is the adversary?"],
    ["Test Suites", "Fewer tests. More exposed bugs."],
    ["Analytics", "Understand what survives."],
    ["System", "Know what’s actually running."],
    ["Settings", "Your laboratory. Your controls."],
  ]) {
    await page
      .getByRole("button", { name: new RegExp("^" + section + "$") })
      .first()
      .click();
    await page.getByRole("heading", { name: heading, exact: true }).waitFor();
    await page.screenshot({
      path: "artifacts/" + section.toLowerCase().replace(" ", "-") + ".png",
      fullPage: true,
    });
    if (section === "Benchmarks") {
      const measured = await (
        await page.request.get(base + "/api/metrics")
      ).json();
      assert.equal(
        await page.locator(".dataset-banner .badge").innerText(),
        measured.officialStatus,
      );
      const demo = measured.runs.find(
        (r) => r.id === runId && r.kind === "demo",
      );
      assert(demo, "Metrics include the demo run just completed");
      await page.getByLabel("Results dataset").selectOption(demo.id);
      const summary = Object.values(demo.analysis.groups)[0];
      const expected = summary.kill_at_1.toFixed(1) + "%";
      await page
        .locator(".metric-card")
        .first()
        .getByText(expected, { exact: true })
        .waitFor();
      await page.screenshot({
        path: "artifacts/benchmarks-demo.png",
        fullPage: true,
      });
      await page.getByLabel("Results dataset").selectOption("official");
    }
  }
  await page
    .getByRole("button", { name: /Playground/ })
    .first()
    .click();
  await page.getByTestId("falsify").click(); // clear previous job
  await page.getByLabel("Load example").selectOption("last-maximum");
  await page
    .getByTestId("example-guide")
    .getByText("Show a hint", { exact: true })
    .click();
  await page
    .getByTestId("example-guide")
    .getByText(/indices visited by range/)
    .waitFor();
  const beforePractice = await (
    await page.request.get(base + "/api/runs")
  ).json();
  await page.getByText("Try your input", { exact: true }).click();
  const practice = page.getByRole("textbox", { name: "Practice input" });
  await practice.fill("2\n-8,4\n");
  await page.getByRole("button", { name: "Check input" }).click();
  await page.getByTestId("practice-error").waitFor();
  await practice.fill("2\n-8 4\n");
  await page.getByRole("button", { name: "Check input" }).click();
  const practiceResult = page.getByTestId("practice-result");
  await practiceResult.waitFor();
  assert.equal(
    (await practiceResult.locator(".practice-expected").textContent()).trim(),
    "4",
  );
  assert.equal(
    (await practiceResult.locator(".practice-actual").textContent()).trim(),
    "-8",
  );
  assert.equal(await page.getByTestId("practice-error").count(), 0);
  const desktop = page.viewportSize();
  await page.setViewportSize({ width: 390, height: 844 });
  // Monaco and the responsive panels remeasure after the viewport resize.
  await page
    .waitForFunction(
      () => document.documentElement.scrollWidth <= innerWidth + 1,
      undefined,
      { timeout: 5000 },
    )
    .catch(async (error) => {
      const overflow = await page.evaluate(() =>
        Array.from(document.querySelectorAll("main *"))
          .filter((el) => el.getBoundingClientRect().right > innerWidth + 1)
          .slice(0, 8)
          .map((el) => el.tagName + "." + el.className),
      );
      throw new Error(
        "Mobile practice layout overflow: " + overflow.join(", "),
        { cause: error },
      );
    });
  await page.locator(".toast").waitFor({ state: "hidden" });
  await page
    .getByTestId("example-guide")
    .screenshot({ path: "artifacts/practice-input.png" });
  await page.setViewportSize(desktop);
  const afterPractice = await (
    await page.request.get(base + "/api/runs")
  ).json();
  assert.deepEqual(
    afterPractice.map((r) => r.id),
    beforePractice.map((r) => r.id),
  );
  await page.getByTestId("falsify").click();
  await page
    .getByRole("heading", { name: "Counterexample found." })
    .waitFor({ timeout: 30000 });
  assert.equal(
    await page.locator(".output-panel.expected pre").textContent(),
    "9\n",
  );
  assert.equal(
    await page.locator(".output-panel.different pre").textContent(),
    "2\n",
  );
  assert.equal(
    await page.locator(".result-outputs pre").first().textContent(),
    "3\n2 2 9\n",
  );
  const explanation = page.getByTestId("attempt-explanation");
  await explanation.getByText(/Only the last element is 9/).waitFor();
  await page.getByRole("button", { name: /^Runs/ }).first().click();
  await page
    .getByRole("button", { name: "The last maximum", exact: true })
    .first()
    .click();
  await explanation.getByText(/Only the last element is 9/).waitFor();
  const locale = page.locator(".locale-picker select");
  const english = await explanation.innerText();
  await locale.selectOption("vi");
  const vietnamese = await explanation.innerText();
  assert.notEqual(vietnamese, english);
  assert(!vietnamese.includes("Only the last element"));
  assert(vietnamese.includes("range(1, n)"));
  await page.waitForFunction(() => {
    let element = document.querySelector('[data-testid="result"]');
    while (element) {
      if (Number(getComputedStyle(element).opacity) < 0.99) return false;
      element = element.parentElement;
    }
    return true;
  });
  await page
    .getByTestId("result")
    .screenshot({ path: "artifacts/maximum-result-vi.png" });
  await locale.selectOption("en");
  await page
    .getByRole("button", { name: /Playground/ })
    .first()
    .click();
  await page
    .getByRole("button", { name: "NEW EXPERIMENT", exact: true })
    .click();
  await page.getByLabel("Load example").selectOption("sum-survivor");
  await page.getByTestId("falsify").click();
  await page
    .getByRole("heading", {
      name: "No counterexample found within the configured attempt budget.",
    })
    .waitFor({ timeout: 30000 });
  assert(
    (await page.getByTestId("result").innerText()).includes(
      "does not establish that your code is correct",
    ),
  );
  await page
    .getByTestId("falsify")
    .filter({ hasText: "NEW EXPERIMENT" })
    .waitFor();
  await page.getByTestId("falsify").click();
  await page
    .getByRole("button", { name: "Live playground", exact: true })
    .click();
  await page.getByTestId("falsify").click();
  await page.locator('.error-card[role="alert"]').waitFor();
  assert(
    (await page.locator('.error-card[role="alert"]').innerText()).includes(
      "configured model provider",
    ),
  );
  await page.screenshot({
    path: "artifacts/live-configuration-error.png",
    fullPage: true,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: "artifacts/mobile.png", fullPage: true });
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
    true,
    "No horizontal page overflow on mobile",
  );
  await page.getByRole("button", { name: "Open navigation" }).click();
  await page.getByRole("button", { name: /^Runs/ }).first().click();
  await page
    .getByRole("heading", { name: "Every attempt tells a story." })
    .waitFor();
  assert.deepEqual(errors, [], "No browser runtime errors");
  await writeFile(
    "artifacts/web-smoke.json",
    JSON.stringify(
      {
        passed: true,
        checks: [
          "editor",
          "payload",
          "SSE pipeline",
          "counterexample",
          "selectable learning task and explanation in history",
          "invalid and valid practice inputs with independent run history",
          "history",
          "run detail",
          "benchmarks",
          "suites",
          "analytics",
          "system",
          "survivor wording",
          "API error",
          "mobile navigation",
        ],
        browserErrors: errors,
      },
      null,
      2,
    ),
  );
  console.log(
    "Web E2E passed: live API, streamed core events, demo kill/survive, history, all pages, errors and mobile.",
  );
});
