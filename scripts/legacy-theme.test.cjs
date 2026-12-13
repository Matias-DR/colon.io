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
  const page = await browser.newPage({ viewport: { width: 320, height: 740 }, colorScheme: "light" });
  page.setDefaultTimeout(5000);
  await page.goto(web.origin + "/?board=estuary");
  const picker = page.getByRole("combobox", { name: "Language" });
  assert.equal(await picker.getAttribute("data-slot"), "native-select");
  await picker.selectOption("es");
  await page.getByRole("button", { name: "Cómo jugar" }).press("Enter");
  assert.equal(await page.getByRole("dialog").getAttribute("data-slot"), "dialog-content");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: /Tres puertos/i }).click();
  assert.equal(await page.locator("#crew [data-slot=card]").count(), 3);
  assert.equal(await page.locator("button:not([data-slot=button])").count(), 0);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
});
