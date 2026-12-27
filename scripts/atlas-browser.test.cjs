const assert = require("node:assert/strict");
const { test, before, after } = require("node:test");
const { resolve } = require("node:path");
const { chromium } = require("playwright-core");
const { serveStatic } = require("./serve-static.cjs");

let web;
let browser;
let keys;
before(async () => {
  const { sharedMatchStorageKey } = await import("../prototype/local-match.mjs");
  const { atlasSaveKey } = await import("../prototype/atlas-game.mjs");
  keys = { classic: sharedMatchStorageKey, atlas: atlasSaveKey };
  web = await serveStatic({ "/": resolve(process.env.COLON_WEB_ROOT || "dist") });
  browser = await chromium.launch();
});
after(async () => {
  try { await browser?.close(); } finally { await web?.close(); }
});

const button = (page, name) => page.getByRole("button", { name, exact: true });
const game = (page) => page.locator("#tidal-atlas");
const leg = (page, id) => page.locator('[data-leg="' + id + '"]');
const commit = (page) => page.locator("#atlas-commit").click();
const score = (page, seat) => page.locator('[data-seat="' + seat + '"] [data-deliveries]').textContent();
const save = (page, key) => page.evaluate((key) => localStorage.getItem(key), key);
const player = (page, seat) => page.locator('[data-caravan="' + seat + '"]');

async function open(t, { url = "?board=atlas", width = 1280, height = 850, mobile = false } = {}) {
  const page = await browser.newPage({ locale: "en-US", viewport: { width, height }, hasTouch: mobile, reducedMotion: "reduce" });
  page.setDefaultTimeout(5500);
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  t.after(async () => { await page.close(); assert.deepEqual(errors, []); });
  await page.addInitScript(() => { Math.random = () => 0.4; });
  await page.goto(web.origin + "/" + url);
  return page;
}

test("the log fold button only shows a background on hover", async t => {
  const page = await open(t);
  const toggle = page.locator(".atlas-log button");
  const background = () => toggle.evaluate(el => getComputedStyle(el).backgroundColor);
  await toggle.press("Enter");
  assert.equal(await toggle.getAttribute("aria-expanded"), "true");
  assert.equal(await background(), "rgba(0, 0, 0, 0)");
  await toggle.hover();
  assert.notEqual(await background(), "rgba(0, 0, 0, 0)");
});

async function approachPine(page, onChart = false) {
  const first = onChart ? page.locator('svg [data-site="amber-inner"] .atlas-touch') : leg(page, "amber-spoke-inner");
  await first.click();
  await leg(page, "amber-causeway").click();
  await commit(page);
  assert.equal(await player(page, "A").getAttribute("data-position"), "pine-inner");
  await button(page, "Recruit").click();
  await button(page, "Recruit").click();
  assert.equal(await game(page).getAttribute("data-active"), "A");
}

test("the option opens a large playable chart without replacing a classic save", async (t) => {
  const page = await open(t, { url: "?board=estuary" });
  await button(page, "Three Ports · 3 players").click();
  const legacy = await save(page, keys.classic);
  assert.ok(legacy, "legacy checkpoint must exist before opening the Atlas");
  await page.reload();
  await page.getByRole("link", { name: "The Tidal Atlas · 3 players" }).click();
  await page.locator("#tidal-atlas .atlas-chart").waitFor();
  assert.equal(await page.title(), "The Tidal Atlas — COLONYWAR");
  assert.equal(await page.locator(".atlas-kicker").first().textContent(), "COLONYWAR / Chart 03");
  assert.equal(await page.locator("svg [data-route-id]").count(), 69);
  assert.equal(await page.locator("svg [data-site]").count(), 42);
  assert.equal(await page.locator("svg [data-district]").count(), 6);
  await button(page, "Start local match").click();
  await approachPine(page, true);
  const announcement = page.getByRole("status");
  assert.ok(await announcement.textContent());
  assert.ok((await announcement.boundingBox()).width <= 1, "The last event is announced without a second visible row");
  await leg(page, "pine-spoke-inner").click();
  await commit(page);
  assert.equal(await score(page, "A"), "1");
  assert.equal(await player(page, "A").getAttribute("data-position"), "pine-center");
  const atlas = await save(page, keys.atlas);
  assert.ok(atlas);
  assert.equal(await save(page, keys.classic), legacy);
  await page.reload();
  await button(page, "Continue Atlas match").click();
  assert.equal(await score(page, "A"), "1");
  assert.equal(await save(page, keys.atlas), atlas);
  assert.equal(await player(page, "A").getAttribute("data-position"), "pine-center");
});

test("save failures stay outside the game layout on each board", async (t) => {
  const page = await open(t, { width: 360 });
  for (const [board, start, message] of [
    ["atlas", "Start local match", "could not save this Atlas match"],
    ["estuary", "3 players on one device", "could not be saved"],
    ["ports", "Three Ports · 3 players", "could not be saved"],
  ]) {
    await page.goto(web.origin + "/?board=" + board);
    await page.evaluate(() => { Storage.prototype.setItem = () => { throw new Error("Storage unavailable"); }; });
    await button(page, start).click();
    const warning = page.locator("[data-sonner-toast]").filter({ hasText: message });
    await warning.waitFor();
    assert.equal(await warning.getAttribute("data-type"), "error", board);
    assert.equal(await page.locator("[data-sonner-toaster]").evaluate(el => getComputedStyle(el).position), "fixed", board);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  }
});

test("a rival can refuse passage and the players can contest the same crossing in private", async (t) => {
  const page = await open(t);
  await button(page, "Start local match").click();
  await approachPine(page);
  await leg(page, "pine-causeway").click();
  await button(page, "Ask for passage").click();
  await button(page, "Refuse").click();
  assert.equal(await commitIsUnavailable(page), true);
  assert.equal(await game(page).getAttribute("data-active"), "A");
  await page.locator('[data-contest="pine-causeway"]').click();
  assert.equal(await page.getByLabel("Strength to spend").getAttribute("data-slot"), "select-trigger");
  await page.getByRole("combobox", { name: "Strength to spend" }).click();
  await page.getByRole("option", { name: "3", exact: true }).click();
  await button(page, "Pass to defender").click();
  assert.doesNotMatch(await page.getByRole("dialog").textContent(), /committed 3/);
  assert.equal(await page.getByLabel("Strength to spend").textContent(), "0");
  await page.getByRole("combobox", { name: "Strength to spend" }).click();
  await page.getByRole("option", { name: "0", exact: true }).click();
  await button(page, "Reveal contest").click();
  assert.equal(await page.locator('svg [data-route-id="pine-causeway"]').getAttribute("data-owner"), "A");
  assert.equal(await game(page).getAttribute("data-active"), "B");
  assert.match(await page.locator("#atlas-history").textContent(), /3.+0/);
});

const commitIsUnavailable = (page) => page.locator("#atlas-commit").isDisabled();

test("a 320 px Spanish match can zoom, center, and travel using keyboard controls", async (t) => {
  const page = await open(t, { url: "?board=atlas&lang=es", width: 320, height: 700, mobile: true });
  await button(page, "Iniciar partida local").click();
  assert.equal(await page.locator("html").getAttribute("lang"), "es");
  await button(page, "Acercar").click();
  const view = page.locator(".atlas-viewport");
  assert.ok(await view.evaluate((node) => node.scrollWidth > node.clientWidth));
  await button(page, "Centrar caravana").click();
  assert.ok(await view.evaluate((node) => node.scrollTop > 0 || node.scrollLeft > 0));
  await button(page, "Ver tablero completo").click();
  assert.equal(await view.evaluate((node) => node.scrollWidth), await view.evaluate((node) => node.clientWidth));
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
  await leg(page, "amber-spoke-inner").focus();
  await page.keyboard.press("Enter");
  await button(page, "Viajar").focus();
  await page.keyboard.press("Space");
  assert.equal(await player(page, "A").getAttribute("data-position"), "amber-inner");
});

test("an Atlas match reaches the result after 36 turns and reopens at the result", async (t) => {
  const page = await open(t);
  await button(page, "Start local match").click();
  await approachPine(page);
  await leg(page, "pine-spoke-inner").click();
  await commit(page);
  for (let i = 4; i < 36; i++) {
    await page.locator('[data-leg][data-kind="road"]').first().click();
    await commit(page);
  }
  assert.equal(await game(page).getAttribute("data-turn"), "36");
  assert.equal(await page.getByRole("heading", { name: "Final result" }).isVisible(), true);
  assert.match(await page.locator("[data-dock]").textContent(), /Player A wins/);
  await page.reload();
  await button(page, "Continue Atlas match").click();
  assert.equal(await page.getByRole("heading", { name: "Final result" }).isVisible(), true);
  assert.equal(await game(page).getAttribute("data-turn"), "36");
});
