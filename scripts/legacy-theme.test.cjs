const { test } = require("node:test");
const assert = require("node:assert/strict");
const { resolve } = require("node:path");
const { chromium } = require("playwright-core");
const { serveStatic } = require("./serve-static.cjs");

test("the shared control layer survives language changes and starting Three Ports", async t => {
  const web = await serveStatic({ "/": resolve(process.env.COLON_WEB_ROOT || "dist") });
  let browser;
  t.after(async () => {
    try { await browser?.close(); } finally { await web.close(); }
  });
  browser = await chromium.launch();
  const page = await browser.newPage({ locale: "en-US", viewport: { width: 320, height: 740 }, colorScheme: "light" });
  page.setDefaultTimeout(5000);
  await page.goto(web.origin + "/?board=estuary");
  await require("./select-language.cjs").chooseLanguage(page, "es");
  await page.getByRole("button", { name: "Cómo jugar" }).press("Enter");
  assert.equal(await page.getByRole("dialog").getAttribute("data-slot"), "dialog-content");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: /Tres puertos/i }).click();
  assert.equal(await page.locator("#crew [data-slot=card]").count(), 3);
  assert.equal(await page.locator("button:not([data-slot=button],[data-slot=select-trigger])").count(), 0);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
});

test("legacy source shares material roles without private color definitions", () => {
  const fs = require("node:fs");
  const files = ["prototype/styles.css", "prototype/three-ports.css", "prototype/index.html"];
  const source = files.map(file => fs.readFileSync(file, "utf8")).join("\n");
  assert.doesNotMatch(source, /#[\da-f]{3,8}\b|\bhsl\(|--(?:ink|panel|sand|line)\s*:/i);
  assert.match(source, /var\(--player-0\)/);
  assert.match(source, /var\(--panel-face\)/);
});
