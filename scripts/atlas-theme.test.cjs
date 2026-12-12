const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { chromium } = require("playwright-core");
const { serveStatic } = require("./serve-static.cjs");

test("the public Atlas route renders dark semantic panels and usable mobile dialogs", async () => {
  const web = await serveStatic({ "/": path.resolve(process.env.COLON_WEB_ROOT || "dist") });
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 360, height: 760 } });
    page.setDefaultTimeout(5000);
    await page.goto(`${web.origin}/?board=atlas&lang=es`);
    await page.locator("#tidal-atlas .atlas-panel").waitFor();
    const panelLuminance = await page.locator("#tidal-atlas .atlas-panel").evaluate((panel) => {
      const [r, g, b] = getComputedStyle(panel).backgroundColor.match(/[.\d]+/g).map(Number);
      return (r * 299 + g * 587 + b * 114) / 1000;
    });
    assert.ok(panelLuminance < 100, `Atlas panel should use dark card tokens, got luminance ${panelLuminance}`);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    await page.getByRole("button", { name: "Reglas", exact: true }).click();
    const dialog = page.getByRole("dialog");
    assert.equal(await dialog.isVisible(), true);
    assert.equal(await dialog.getAttribute("data-slot"), "dialog-content");
    assert.ok(await dialog.getByRole("button", { name: "Cerrar", exact: true }).count());
    await page.keyboard.press("Escape");
    assert.equal(await dialog.count(), 0);
    await page.close();
  } finally {
    await browser.close();
    await web.close();
  }
});
