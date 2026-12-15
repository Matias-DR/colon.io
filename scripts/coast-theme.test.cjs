const { test } = require("node:test");
const assert = require("node:assert/strict");
const { resolve } = require("node:path");
const { chromium } = require("playwright-core");
const { serveStatic } = require("./serve-static.cjs");

test("Coast opens without a text flash and groups both island actions in the header", { timeout: 15000 }, async t => {
  const { startPrivateRoomServer } = await import("../server/private-room-server.mjs");
  const web = await startPrivateRoomServer({
    webRoot: resolve(process.env.COLON_WEB_ROOT || "dist"), matchFactory: assert.fail,
  });
  const browser = await chromium.launch();
  t.after(async () => { await browser.close(); await web.close(); });
  const page = await browser.newPage({ reducedMotion: "reduce" });
  page.setDefaultTimeout(4500);
  const pending = Promise.withResolvers();
  await page.route(/\/coast-app-.*\.js$/, route => pending.resolve(route));
  await page.goto(web.origin + "/?lang=es", { waitUntil: "domcontentloaded" });
  const request = await pending.promise;
  assert.equal(await page.locator("body").innerText(), "");
  assert.equal(await page.locator('[aria-busy="true"]').count(), 1);
  await request.continue();
  await page.locator("#coast-seats [aria-current=true]").waitFor();
  assert.equal(await page.locator(".ac-brand").innerText(), "RISKON");
  assert.equal(await page.locator(".ac-table-tag,.ac-topline,.ac-main .ac-sub,.ac-over,footer").count(), 0);
  assert.equal(await page.locator("html").evaluate(el => getComputedStyle(el).fontSize), "18px");
  const link = page.locator("header nav").getByRole("link", { name: "Multijugador privado", exact: true });
  assert.equal(await link.getAttribute("href"), "/online?lang=es");
  const newIsland = page.getByRole("button", { name: "Nueva isla", exact: true });
  const style = el => [getComputedStyle(el).backgroundColor, getComputedStyle(el).fontSize, el.offsetHeight];
  for (const width of [1280, 660, 390, 320]) {
    await page.setViewportSize({ width, height: 740 });
    assert.deepEqual(await link.evaluate(style), await newIsland.evaluate(style));
    assert.equal((await link.boundingBox()).y, (await newIsland.boundingBox()).y);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    assert.equal(await page.locator(".ac-resource").evaluateAll(items =>
      items.every(item => item.scrollWidth <= item.clientWidth)), true);
  }
});

test("Coast keeps the mobile chart keyboard accessible without a location picker", async t => {
  const web = await serveStatic({ "/": resolve(process.env.COLON_WEB_ROOT || "dist") });
  let browser;
  t.after(async () => {
    try { await browser?.close(); } finally { await web.close(); }
  });
  browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 320, height: 760 }, colorScheme: "light" });
  page.setDefaultTimeout(5000);
  await page.goto(web.origin + "/?lang=es&seed=COBRE-27");
  await page.locator("#coast-seats [aria-current=true]").waitFor();
  const map = await page.locator("#coast-map").boundingBox();
  const seats = await page.locator("#coast-seats").boundingBox();
  assert.deepEqual(map, { x: 0, y: 0, width: 320, height: 760 });
  assert.ok(seats.y >= map.y && seats.y + seats.height <= map.height);
  assert.equal(await page.locator(".ac-command-region").isVisible(), false);
  assert.equal(await page.locator("#amber-coast button:not([data-slot=button])").count(), 0);
  const removed = page.locator(".ac-suggestion, #coast-locations, #coast-site, [data-ui=site]");
  assert.equal(await removed.count(), 0);
  await page.locator('#coast-map [data-kind="vertex"]').nth(1).press("Enter");
  assert.equal(await page.locator("#amber-coast").getAttribute("data-phase"), "setup-road");
  assert.equal(await removed.count(), 0);
  const piece = await page.locator(".piece-settlement.seat-0").evaluate(e => getComputedStyle(e).fill);
  const marker = await page.locator(".s0 .ac-marker").evaluate(e => getComputedStyle(e).backgroundColor);
  assert.equal(piece, marker, "the player's settlement and standings marker use the same chart color");
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
});
