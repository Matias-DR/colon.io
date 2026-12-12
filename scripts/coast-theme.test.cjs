const { test } = require("node:test");
const assert = require("node:assert/strict");
const { resolve } = require("node:path");
const { chromium } = require("playwright-core");
const { serveStatic } = require("./serve-static.cjs");

test("Coast keeps the island above the mobile turn desk and the location list works by keyboard", async t => {
  const web = await serveStatic({ "/": resolve(process.env.COLON_WEB_ROOT || "dist") });
  let browser;
  t.after(async () => {
    try { await browser?.close(); } finally { await web.close(); }
  });
  browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 320, height: 760 }, colorScheme: "light" });
  page.setDefaultTimeout(5000);
  await page.goto(web.origin + "/?lang=es&seed=COBRE-27");
  await page.locator("#coast-command").waitFor();
  const map = await page.locator("#coast-map").boundingBox();
  const desk = await page.locator("#coast-command").boundingBox();
  assert.ok(map.y + map.height <= desk.y);
  assert.equal(await page.locator("#amber-coast button:not([data-slot=button],[data-slot=collapsible-trigger])").count(), 0);
  const choose = page.getByRole("button", { name: "Elegir de una lista" });
  await choose.press("Enter");
  const location = page.getByRole("combobox", { name: "Ubicación" });
  assert.equal(await location.getAttribute("data-slot"), "native-select");
  await location.selectOption({ index: 1 });
  await page.getByRole("button", { name: "Elegir aquí" }).press("Enter");
  assert.equal(await page.locator("#amber-coast").getAttribute("data-phase"), "setup-road");
  const piece = await page.locator(".piece-settlement.seat-0").evaluate(e => getComputedStyle(e).fill);
  const marker = await page.locator(".s0 .ac-marker").evaluate(e => getComputedStyle(e).backgroundColor);
  assert.equal(piece, marker, "the player's settlement and standings marker use the same chart color");
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
});
