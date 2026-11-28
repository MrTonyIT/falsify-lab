import { chromium } from "playwright";
import { access, mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { once } from "node:events";
import { createLabServer } from "../server/index.js";
import { LabService } from "../server/service.js";

export async function assertViewportFits(page, label, tolerance = 1) {
  await page.evaluate(async () => {
    // Font changes, Monaco and ResizeObserver can affect the next layout pass.
    await document.fonts.ready;
    await new Promise(requestAnimationFrame);
    await new Promise(requestAnimationFrame);
  });
  try {
    await page.waitForFunction(
      (allowed) => document.documentElement.scrollWidth <= innerWidth + allowed,
      tolerance,
      { timeout: 5000 },
    );
  } catch (error) {
    const measurements = await page.evaluate(() => ({
      viewport: innerWidth,
      document: document.documentElement.scrollWidth,
      elements: Array.from(document.body.querySelectorAll("*"))
        .filter((element) => {
          const bounds = element.getBoundingClientRect();
          return bounds.right > innerWidth + 1 || bounds.left < -1;
        })
        .slice(0, 10)
        .map((el) => el.tagName + "." + el.className),
    }));
    throw new Error(
      label + " viewport overflow " + JSON.stringify(measurements),
      { cause: error },
    );
  }
}

async function launchBrowser() {
  if (process.env.CHROME_PATH)
    return chromium.launch({ executablePath: process.env.CHROME_PATH });
  try {
    return await chromium.launch();
  } catch (error) {
    if (!error.message.includes("Executable doesn't exist")) throw error;
    // A developer may already have Chrome installed in the standard OS location.
    try {
      return await chromium.launch({ channel: "chrome" });
    } catch (chromeError) {
      if (!chromeError.message.includes("distribution 'chrome' is not found"))
        throw chromeError;
      throw new Error(
        "Install Chromium with 'npx playwright install chromium' or set CHROME_PATH to your browser executable.",
        { cause: chromeError },
      );
    }
  }
}

export async function withBrowserLab(name, check) {
  await mkdir("artifacts", { recursive: true });
  let base = process.env.LAB_URL?.replace(/\/$/, "");
  let directory, server, browser, page;
  let passed = false;
  try {
    if (!base) {
      await access(new URL("../web/dist/index.html", import.meta.url)).catch(
        () => {
          throw new Error(
            "Build the web application with 'npm run build' before running browser checks.",
          );
        },
      );
      directory = await mkdtemp(join(tmpdir(), "falsify-browser-"));
      ({ server } = await createLabServer({
        service: new LabService({ root: directory }),
      }));
      server.listen(0, "127.0.0.1");
      await once(server, "listening");
      base = `http://127.0.0.1:${server.address().port}`;
    }
    browser = await launchBrowser();
    page = await browser.newPage({
      viewport: { width: 1512, height: 1100 },
      locale: "en-US",
      reducedMotion: "reduce",
    });
    const external = new Set();
    const origin = new URL(base).origin;
    await page.context().route(
      (url) =>
        ["http:", "https:"].includes(url.protocol) && url.origin !== origin,
      (route) => {
        external.add(new URL(route.request().url()).origin);
        return route.abort();
      },
    );
    await check(page, base);
    if (external.size)
      throw new Error(
        `Local demo requested external resources from ${[...external].join(", ")}`,
      );
    passed = true;
  } catch (error) {
    await page
      ?.screenshot({ path: `artifacts/${name}-failure.png`, timeout: 5000 })
      .catch(() => {});
    if (directory) console.error(`Browser check results: ${directory}`);
    throw error;
  } finally {
    await browser?.close();
    if (server?.listening)
      await new Promise((resolve, reject) =>
        server.close((error) => (error ? reject(error) : resolve())),
      );
    if (passed && directory)
      await rm(directory, { recursive: true, force: true });
  }
}
