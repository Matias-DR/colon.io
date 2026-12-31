const { test } = require("node:test");
const assert = require("node:assert/strict");
const { resolve } = require("node:path");
const { chromium } = require("playwright-core");
const { serveStatic } = require("./serve-static.cjs");

const { roomFixture } = require("./coast-room-fixture.cjs");

test("Coast opens directly on a responsive private lobby without a text flash", { timeout: 15000 }, async t => {
  const { startPrivateRoomServer } = await import("../server/private-room-server.mjs");
  const web = await startPrivateRoomServer({
    webRoot: resolve(process.env.COLON_WEB_ROOT || "dist"), matchFactory: assert.fail,
  });
  const browser = await chromium.launch();
  t.after(async () => { await browser.close(); await web.close(); });
  const page = await browser.newPage({ reducedMotion: "reduce" });
  page.setDefaultTimeout(4500);
  const pending = Promise.withResolvers();
  await page.route(/\/coast-online-.*\.js$/, route => pending.resolve(route));
  await page.goto(web.origin + "/?lang=es", { waitUntil: "domcontentloaded" });
  const request = await pending.promise;
  assert.equal(await page.locator("body").innerText(), "");
  assert.equal(await page.locator('[aria-busy="true"]').count(), 1);
  await request.continue();
  await page.locator("#coast-create").waitFor();
  assert.equal(await page.locator(".ac-brand").innerText(), "COLONYWAR");
  assert.equal(await page.title(), "Sala privada — COLONYWAR");
  assert.equal(await page.locator(".ac-table-tag,.ac-topline,.ac-main .ac-sub,.ac-over,footer").count(), 0);
  assert.equal(await page.locator("html").evaluate(el => getComputedStyle(el).fontSize), "18px");
  assert.equal(await page.locator("header nav a").count(), 0);
  for (const width of [1280, 660, 390, 320]) {
    await page.setViewportSize({ width, height: 740 });
    assert.equal(await page.getByRole("combobox", { name: "Idioma" }).isVisible(), true);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);

    await page.setViewportSize({ width, height: 320 });
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    assert.ok(await page.evaluate(() => window.scrollY > 0));
    assert.equal((await page.locator(".ac-top").boundingBox()).y, 0, `Lobby header at ${width}px`);
    await page.evaluate(() => window.scrollTo(0, 0));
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
  await roomFixture(page);
  await page.goto(web.origin + "/?lang=es");
  await page.locator("#coast-seats [aria-current=true]").waitFor();
  assert.equal(await page.locator(".ac-brand").innerText(), "COLONYWAR");
  assert.equal(await page.title(), "Costa Ámbar — COLONYWAR");
  const map = await page.locator("#coast-map").boundingBox();
  const header = await page.locator("header.ac-bar").boundingBox();
  const seats = await page.locator("#coast-seats").boundingBox();
  assert.deepEqual(map, { x: 0, y: header.height, width: 320, height: 760 - header.height });
  assert.ok(seats.y >= map.y && seats.y + seats.height <= map.y + map.height);
  assert.equal(await page.locator("#coast-command").isVisible(), false);
  assert.equal(await page.locator("#amber-coast button:not([data-slot=button],[data-slot=select-trigger])").count(), 0);
  const removed = page.locator(".ac-suggestion, #coast-locations, #coast-site, [data-ui=site]");
  assert.equal(await removed.count(), 0);
  await page.locator('#coast-map [data-kind="vertex"]').nth(1).press("Enter");
  await page.locator('#amber-coast[data-phase="setup-road"]').waitFor();
  assert.equal(await removed.count(), 0);
  const piece = await page.locator(".piece-settlement.seat-0").evaluate(e => getComputedStyle(e).fill);
  const marker = await page.locator(".s0 .ac-marker").evaluate(e => getComputedStyle(e).backgroundColor);
  assert.equal(piece, marker, "the player's settlement and standings marker use the same chart color");
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
});

test("Coast uses shared materials and separates primary actions from exits", { timeout: 15000 }, async t => {
  const { startPrivateRoomServer } = await import("../server/private-room-server.mjs");
  const web = await startPrivateRoomServer({ webRoot: resolve(process.env.COLON_WEB_ROOT || "dist"), matchFactory: assert.fail });
  const browser = await chromium.launch();
  t.after(async () => { await browser.close(); await web.close(); });
  const page = await browser.newPage({ viewport: { width: 390, height: 740 } });
  await page.goto(web.origin + "/?lang=en");
  await page.locator("#coast-create").waitFor();
  assert.equal(await page.locator("#coast-create").getAttribute("data-variant"), "default");
  const labelPaint = (el, token) => {
    const probe = document.createElement("span");
    probe.style.color = "var(--" + token + ")";
    el.append(probe);
    const matches = getComputedStyle(el).color === getComputedStyle(probe).color;
    probe.remove();
    return matches;
  };
  const create = page.locator("#coast-create:enabled");
  for (const width of [320, 1280, 390]) {
    await page.setViewportSize({ width, height: 740 });
    assert.ok(await create.evaluate(labelPaint, "ink"));
    assert.ok(await create.evaluate(el => {
      const swatch = document.createElement("span");
      swatch.style.backgroundImage = "var(--play-face)";
      el.append(swatch);
      const paint = getComputedStyle(swatch).backgroundImage;
      swatch.remove();
      return paint !== "none" && getComputedStyle(el).backgroundImage === paint;
    }), `enabled Create uses amber at ${width}px`);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  }
  assert.ok(await page.locator("#coast-join-submit:disabled").evaluate(labelPaint, "hint"));
  await page.locator("#coast-join-code").fill("A".repeat(24));
  assert.ok(await page.locator("#coast-join-submit:enabled").evaluate(labelPaint, "paper"));
  const art = (el) => getComputedStyle(el, "::before").backgroundImage;
  assert.match(await page.locator(".ac-lobby-card").evaluate(art), /coast-captain/);
  await page.locator("#coast-create").click();
  await page.locator("#coast-leave").waitFor();
  assert.ok(await page.locator("#coast-leave").evaluate(labelPaint, "warning-text"));
  const occupied = page.locator(".ac-lobby-seats li:not([data-empty]) i");
  assert.match(await occupied.evaluate(art), /coast-crew/);
  const lobbyMark = await occupied.innerText();
  const portrait = await occupied.evaluate(el => getComputedStyle(el, "::before").backgroundPosition);
  assert.equal(await page.locator(".ac-lobby-seats li[data-empty] i").first().evaluate(art), "none");
  assert.equal(await page.locator(".ac-lobby-seats li[data-empty] i").first().innerText(), "●");
  assert.notEqual(await page.locator("#coast-leave").getAttribute("data-variant"), "default");
  assert.equal(await page.locator("#coast-start").getAttribute("data-variant"), "default");

  await roomFixture(page);
  await page.goto(web.origin + "/?lang=en");
  await page.locator("#coast-seats .ac-marker").first().waitFor();
  const colors = await page.evaluate(() => {
    const root = document.querySelector("#amber-coast");
    const probe = document.createElement("span");
    root.append(probe);
    const color = token => {
      probe.style.color = "var(--" + token + ")";
      return getComputedStyle(probe).color;
    };
    const result = Array.from({ length: 4 }, (_, i) => ({
      expected: color("player-" + i),
      actual: getComputedStyle(root.querySelector(".s" + i + " .ac-marker")).backgroundColor,
    }));
    probe.remove();
    return result;
  });
  for (const { expected, actual } of colors) assert.equal(actual, expected);
  assert.deepEqual(await page.locator("#coast-seats .ac-marker").allInnerTexts(), ["◆", "●", "▲", "■"]);
  await page.setViewportSize({ width: 1280, height: 800 });
  const portraits = await page.locator("#coast-seats .ac-marker").evaluateAll(markers =>
    markers.map(el => {
      const style = getComputedStyle(el, "::before");
      return [style.backgroundImage, style.backgroundPosition, el.innerText.trim()];
    }));
  assert.ok(portraits.every(([image]) => image.includes("coast-crew")));
  assert.deepEqual([lobbyMark, ...portraits.map(([, , mark]) => mark)], ["", "", "", "", ""],
    "captain portraits replace the geometric seat marks in the lobby and standings");
  assert.equal(new Set(portraits.map(([, position]) => position)).size, 4);
  assert.equal(portrait, portraits[0][1], "the same captain follows the host into the match");
  assert.ok(await page.locator(".ac-seat div small").first().evaluate(labelPaint, "hint"));
  assert.notEqual(await page.locator('[data-ui="new"]').getAttribute("data-variant"), "default");
  assert.equal(await page.locator(".ac-main").evaluate(el => getComputedStyle(el).backgroundColor),
    await page.locator(".ac-main").evaluate(el => {
      const probe = document.createElement("span");
      el.append(probe);
      probe.style.backgroundColor = "var(--sea)";
      const value = getComputedStyle(probe).backgroundColor;
      probe.remove();
      return value;
    }));
});
