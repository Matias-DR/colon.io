const assert = require("node:assert/strict");
const { platform, release } = require("node:os");
const { resolve } = require("node:path");
const { chromium } = require("playwright-core");
const { version: playwright } = require("playwright-core/package.json");
const { serveStatic } = require("./serve-static.cjs");

const pairs = 12;
const network = {
  offline: false,
  latency: 100,
  downloadThroughput: 200_000,
  uploadThroughput: 93_750,
  connectionType: "cellular4g",
};
const cpuRate = 4;
const viewport = { width: 1280, height: 900 };
const firstMoveMark = "colon:first-move";

async function sample(browser, origin) {
  const context = await browser.newContext({ viewport, locale: "en-US", serviceWorkers: "block" });
  try {
    const page = await context.newPage();
    page.setDefaultTimeout(8000);
    const cdp = await context.newCDPSession(page);
    await cdp.send("Network.enable");
    await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
    await cdp.send("Network.emulateNetworkConditions", network);
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: cpuRate });

    const requests = [];
    const errors = [];
    page.on("request", (request) => requests.push(request.url()));
    page.on("response", (response) => { if (!response.ok()) errors.push(response.status()); });
    page.on("requestfailed", (request) => errors.push(request.failure().errorText));
    page.on("pageerror", (error) => errors.push(error.message));

    // Click immediately from the same in-browser probe, without driver polling
    // or player think time. Mark only after the accepted move updates public state.
    await page.addInitScript((mark) => {
      const labels = [
        ["3 players on one device", "Play with three people", "Draw seats and start"],
        ["Recruit (+2 strength)", "Recruit 2 strength"],
      ];
      let step = 0;
      const observer = new MutationObserver(() => {
        const buttons = Array.from(document.querySelectorAll("#controls button"))
          .filter((button) => !button.disabled);
        if (step < labels.length) {
          const button = buttons.find((candidate) => labels[step].includes(candidate.textContent));
          if (button) {
            step += 1;
            button.click();
          }
          return;
        }

        // Measure the accepted move, not the intentional playback hold.
        const skip = buttons.find((button) => button.textContent === "Skip animation");
        if (skip) {
          skip.click();
          return;
        }
        const strength = document.querySelector('#crew [data-seat="C"] [data-stat="strength"] dd')
          ?? document.querySelector("#totals tr")?.cells[3];
        const turn = document.querySelector("#turn")?.textContent;
        const receipt = document.querySelector("#update")?.textContent;
        if (["Round 1 of 4 · Player A", "Round 1 of 4 · Seat A"].includes(turn) &&
            strength?.textContent === "5" &&
            ["C recruited: +2 strength.", "Seat C recruited 2 strength."].includes(receipt)) {
          performance.mark(mark);
          observer.disconnect();
        }
      });
      observer.observe(document, { childList: true, subtree: true });
    }, firstMoveMark);
    await page.goto(origin + "/?board=estuary", { waitUntil: "load" });
    await page.waitForFunction((mark) => performance.getEntriesByName(mark).length === 1, firstMoveMark);
    const result = await page.evaluate((mark) => {
      const entries = [...performance.getEntriesByType("navigation"), ...performance.getEntriesByType("resource")]
        .filter((entry) => entry.name.startsWith(location.origin + "/"));
      return {
        requests: entries.length,
        transferredBytes: entries.reduce((sum, entry) => sum + entry.transferSize, 0),
        encodedBodyBytes: entries.reduce((sum, entry) => sum + entry.encodedBodySize, 0),
        firstMoveMs: Math.round(performance.getEntriesByName(mark)[0].startTime * 10) / 10,
      };
    }, firstMoveMark);
    assert.deepEqual(errors, []);
    assert.equal(requests.every((url) => url.startsWith(origin + "/")), true, "unexpected non-local request");
    assert.equal(result.requests, requests.length, "not all HTTP requests were counted by Resource Timing");
    assert.ok(result.transferredBytes >= result.encodedBodyBytes && result.encodedBodyBytes > 0);
    return result;
  } finally {
    await context.close();
  }
}

async function main(args) {
  const candidates = args.map((arg) => {
    const separator = arg.indexOf("=");
    assert.ok(separator > 0 && separator < arg.length - 1, "Expected label=dist-directory");
    return { label: arg.slice(0, separator), root: resolve(arg.slice(separator + 1)), samples: [] };
  });
  assert.ok(candidates.length && new Set(candidates.map(({ label }) => label)).size === candidates.length,
    "Provide one or more uniquely named builds: label=dist-directory");
  let browser;
  try {
    for (const candidate of candidates) candidate.server = await serveStatic({ "/": candidate.root });
    browser = await chromium.launch();
    for (const candidate of candidates) await sample(browser, candidate.server.origin); // discarded warm-up
    for (let index = 0; index < pairs; index++) {
      const order = index % 2 === 0 ? candidates : candidates.toReversed();
      for (const candidate of order) candidate.samples.push(await sample(browser, candidate.server.origin));
    }
    console.log(JSON.stringify({
      browser: browser.version(), playwright, node: process.version, os: platform() + " " + release(),
      viewport, network, cpuRate, samples: Object.fromEntries(candidates.map(({ label, samples }) => [label, samples])),
    }, null, 2));
  } finally {
    try {
      await browser?.close();
    } finally {
      await Promise.all(candidates.map(({ server }) => server?.close()));
    }
  }
}

main(process.argv.slice(2)).catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
