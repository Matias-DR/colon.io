const assert = require("node:assert/strict");
const { resolve } = require("node:path");
const { test, before, after } = require("node:test");
const { pathToFileURL } = require("node:url");
const { chromium } = require("playwright-core");
const { serveStatic } = require("./serve-static.cjs");

const webRoot = resolve(process.env.COLON_WEB_ROOT || "dist");
let server;
let browser;
before(async () => {
  server = await serveStatic({ "/": webRoot });
  browser = await chromium.launch({ headless: process.env.COLON_HEADED !== "1" });
});
after(async () => {
  try {
    await browser?.close();
  } finally {
    await server?.close();
  }
});

async function openMatch(t, draws, viewport, reducedMotion = "reduce") {
  const page = await browser.newPage({ viewport, reducedMotion });
  page.setDefaultTimeout(3500);
  t.after(() => page.close());
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (entry) => {
    if (entry.type() === "error") errors.push(entry.text());
  });
  t.after(() => assert.deepEqual(errors, []));
  if (draws) {
    await page.addInitScript((sequence) => {
      let used = 0;
      // Framework initialization also uses Math.random. Start the deterministic
      // seat/die stream only when the game has rendered its first controls.
      const ready = new MutationObserver(() => {
        if (!document.querySelector("#controls button")) return;
        ready.disconnect();
        Math.random = () => {
          if (used >= sequence.length) throw new Error("Unexpected seat draw or tide roll");
          const value = sequence[used++];
          return (value - 0.5) / 6;
        };
      });
      ready.observe(document, { childList: true, subtree: true });
    }, draws);
  }
  const legacy = new URL(server.origin);
  legacy.searchParams.set("board", "estuary");
  await page.goto(legacy.href);
  return page;
}

const click = (page, name) => page.getByRole("button", { name, exact: true }).click();
const text = (page, selector) => page.locator(selector).textContent();
const routePin = (page, key) => page.locator(`#map-routes [data-route="${key}"]`);
const totals = (page) => page.locator("#crew li").evaluateAll((cards) => Object.fromEntries(
  cards.map((card) => [card.dataset.seat, [...card.querySelectorAll("dd")].map((stat) => Number(stat.textContent))])));
const cargo = (page, seat) => text(page, `#crew [data-seat="${seat}"] .crew-cargo span`);
const pickerIsOpen = (picker) => picker.evaluate((element) => element.matches(":open"));

async function changeLanguage(page, language) {
  const picker = page.getByRole("combobox");
  await picker.click();
  assert.equal(await pickerIsOpen(picker), true, "Click opens the native language list");
  await page.keyboard.press(language === "es" ? "ArrowDown" : "ArrowUp");
  await page.keyboard.press("Enter");
  assert.equal(await pickerIsOpen(picker), false);
  assert.equal(await picker.inputValue(), language);
  assert.equal(await page.locator("html").getAttribute("lang"), language);
  assert.equal(await picker.evaluate((element) => element === document.activeElement), true);
}

test("direct file launch shows bilingual preview instructions instead of inactive game controls", async (t) => {
  const page = await browser.newPage();
  t.after(() => page.close());
  await page.goto(pathToFileURL(resolve(webRoot, "index.html")).href);
  assert.equal(await page.title(), "Amber Coast — Riskon.io");
  assert.equal(await page.locator("[data-launch-title]").textContent(), "Amber Coast / Costa Ámbar");
  const instructions = page.getByRole("main");
  assert.equal(await instructions.getByText(/opening this HTML file directly/i).isVisible(), true);
  assert.equal(await instructions.locator('[lang="es"]').isVisible(), true);
  assert.deepEqual(await instructions.locator("code").allTextContents(),
    ["npm run build", "npm run preview", "npm run build", "npm run preview"]);
  assert.equal(await page.locator("#language").isVisible(), false);
  assert.equal(await page.locator(".tabletop").isVisible(), false);
});

test("opens the native picker by keyboard and click, and translates the interface", async (t) => {
  const page = await openMatch(t);
  assert.equal(await page.title(), "Colon.io — Estuary playtest");
  assert.equal(await page.locator("#startup").isVisible(), false);
  const picker = page.getByRole("combobox", { name: "Language" });
  await page.keyboard.press("Tab");
  assert.equal(await picker.evaluate((element) => element === document.activeElement), true);
  await page.keyboard.press("Space");
  assert.equal(await pickerIsOpen(picker), true, "Space opens the focused native language list");
  await page.keyboard.press("Escape");
  assert.equal(await pickerIsOpen(picker), false);
  assert.equal(await picker.inputValue(), "en");
  await page.locator(".rules summary").click();
  await changeLanguage(page, "es");
  assert.equal(await page.title(), "Colon.io — Prueba de juego en el estuario");
  assert.equal(await page.getByRole("combobox", { name: "Idioma" }).count(), 1);
  assert.equal(await text(page, "#command-title"), "Elige cómo jugar");
  assert.match(await text(page, "#map-title"), /Vado de Piedra/);
  assert.equal(await text(page, ".site-market"), "Mercado");
  assert.equal(await text(page, ".rules summary"), "Cómo jugar");
  assert.equal(await page.locator(".rules").getAttribute("open"), "");
  assert.equal(await page.getByRole("button", { name: "Jugar entre tres" }).count(), 1);
  await changeLanguage(page, "en");
  assert.equal(await text(page, ".rules summary"), "How to play");
  assert.equal(await page.getByRole("combobox", { name: "Language" }).count(), 1);
});

test("completes the 12-turn paper match across language switches without exposing commitments", async (t) => {
  const page = await openMatch(t, [3, 3, 5, 1, 5, 2, 1, 5, 3, 5, 2, 3, 5], { width: 360, height: 640 });
  const play = (name) => click(page, name);
  const roll = (seat) => play("Roll tide for Seat " + seat);
  const select = (route) => routePin(page, route).click();
  const status = () => text(page, "#update");
  const assertRouteLock = async () => {
    const pins = page.locator("#map-routes button");
    const states = () => pins.evaluateAll((buttons) =>
      buttons.map((pin) => ({ disabled: pin.disabled, pressed: pin.getAttribute("aria-pressed") })));
    const before = await states();
    const title = await text(page, "#command-title");
    assert.deepEqual(before.map((pin) => pin.disabled), [true, true, true]);
    await pins.first().evaluate((pin) => pin.dispatchEvent(new MouseEvent("click", { bubbles: true })));
    assert.deepEqual(await states(), before);
    assert.equal(await text(page, "#command-title"), title);
  };

  await play("Play with three people");
  const initialTotals = await totals(page);
  await select("ford");
  await play("Ask for Stone Ford");
  await changeLanguage(page, "es");
  assert.equal(await text(page, "#turn"), "Ronda 1 de 4 · Puesto C");
  assert.equal(await text(page, "#command-title"), "Puesto A: decidir sobre el paso");
  assert.match(await status(), /Puestos sorteados/);
  assert.deepEqual(await totals(page), initialTotals);
  await play("Cobrar 1 moneda");
  assert.match(await status(), /ofrece paso.*1 moneda/);
  await play("Entregar por Vado de Piedra · pagar 1 moneda");
  assert.match(await status(), /completó un contrato.*pagó 1 moneda/);
  await changeLanguage(page, "en");
  assert.match(await status(), /completed a contract.*paid 1 coin/);
  assert.equal(await text(page, "#turn"), "Round 1 of 4 · Seat A");

  await roll("A");
  assert.equal(await text(page, "#tide"), "High tide");
  assert.match(await routePin(page, "ford").innerText(), /Closed · Seat A/);
  await select("ferry");
  await play("Ask for Harbor Ferry");
  await play("Charge 2 coins");
  await select("road");
  await play("Start Ridge Road detour");
  assert.equal(await cargo(page, "A"), "In transit");
  await roll("B");
  await select("ferry");
  await play("Deliver via Harbor Ferry");

  await roll("C");
  await select("ferry");
  await play("Ask for Harbor Ferry");
  await play("Refuse passage");
  await play("Contest Harbor Ferry");
  await changeLanguage(page, "es");
  await play("Continuar como Puesto C");
  const secretTotals = await totals(page);
  const publicNotice = await status();
  await play("Comprometer 3");
  await changeLanguage(page, "en");
  assert.equal(await text(page, "#controls"), "Continue as Seat B");
  await assertRouteLock();
  assert.deepEqual(await totals(page), secretTotals);
  assert.equal(await status(), "Seat B refused passage at Harbor Ferry.");
  await play("Continue as Seat B");
  await changeLanguage(page, "es");
  assert.deepEqual(await page.locator("#controls button").evaluateAll((buttons) => buttons.map((button) => button.ariaLabel)),
    ["Comprometer 0", "Comprometer 1", "Comprometer 2", "Comprometer 3"]);
  await assertRouteLock();
  assert.equal(await status(), publicNotice);
  assert.deepEqual(await totals(page), secretTotals);
  await play("Comprometer 2");
  await changeLanguage(page, "en");
  assert.equal(await text(page, "#controls"), "Reveal both commitments");
  await assertRouteLock();
  assert.equal(await status(), "Seat B refused passage at Harbor Ferry.");
  assert.doesNotMatch(await page.locator("body").ariaSnapshot(), /spent 3|spent 2/);
  await changeLanguage(page, "es");
  assert.equal(await status(), publicNotice);
  assert.deepEqual(await totals(page), secretTotals);
  assert.equal(await text(page, "#controls"), "Revelar ambos compromisos");
  await play("Revelar ambos compromisos");
  assert.match(await status(), /Puesto C gastó 3; Puesto B gastó 2/);
  await changeLanguage(page, "en");
  assert.match(await status(), /Seat C spent 3; Seat B spent 2/);

  await roll("A");
  await select("road");
  await play("Finish Ridge Road delivery");
  await roll("B");
  await select("ford");
  await play("Ask for Stone Ford");
  await play("Refuse passage");
  await play("Recruit 2 strength");

  await roll("C");
  await select("ferry");
  await play("Deliver via Harbor Ferry");
  await roll("A");
  await select("ford");
  await play("Deliver via Stone Ford");
  await roll("B");
  await select("ferry");
  await play("Ask for Harbor Ferry");
  await play("Refuse passage");
  await play("Contest Harbor Ferry");
  await play("Continue as Seat B");
  await play("Commit 1");
  await play("Continue as Seat C");
  await play("Commit 0");
  await play("Reveal both commitments");

  await roll("C");
  await select("ford");
  await play("Ask for Stone Ford");
  await play("Refuse passage");
  await select("ferry");
  await play("Ask for Harbor Ferry");
  await play("Refuse passage");
  await play("Recruit 2 strength");
  await roll("A");
  await select("ford");
  await play("Deliver via Stone Ford");
  await roll("B");
  await select("ferry");
  await play("Deliver via Harbor Ferry");

  assert.equal(await text(page, "#turn"), "Final score · 12 turns");
  assert.equal(await text(page, "#command-title"), "Seat A wins");
  assert.deepEqual(await totals(page), { C: [2, 2, 2], A: [3, 4, 3], B: [2, 3, 2] });
  assert.equal(await text(page, "#crew [data-winner] [data-deciding] dd"), "3");
  await assertOutcomeInBoard(page);
  await changeLanguage(page, "es");
  assert.equal(await text(page, "#turn"), "Resultado · 12 turnos");
  assert.equal(await text(page, "#command-title"), "Gana el puesto A");
  assert.equal(await text(page, "#prompt"), "Más contratos: 3.");
  await assertOutcomeInBoard(page);
  await play("Preparar otra partida");
  assert.equal(await text(page, "#command-title"), "Elige cómo jugar");
  assert.equal(await status(), "");
  assert.equal(await page.locator("html").getAttribute("lang"), "es");
});

test("plays all 12 solo turns from the map after showing the passage price", async (t) => {
  const page = await openMatch(t, [3, 4, ...Array(11).fill(3)]);
  const play = (name) => click(page, name);
  const ford = page.locator('#map-routes [data-route="ford"]');
  const road = page.locator('#map-routes [data-route="road"]');

  await play("Play solo");
  assert.equal(await text(page, "#turn"), "Round 1 of 4 · Seat C");
  assert.deepEqual(await page.locator(".map-route-state").allTextContents(),
    ["Ask passage · Seat A", "Ask passage · Seat B", "Open · 2 actions"]);
  assert.equal(await ford.evaluate((element) => element === document.activeElement), true);
  await page.keyboard.press("Enter");
  assert.equal(await ford.getAttribute("aria-pressed"), "true");
  assert.equal(await text(page, "#command-title"), "Stone Ford");
  await play("Ask passage");
  assert.match(await ford.innerText(), /1 coin/);
  assert.equal(await text(page, "#turn"), "Round 1 of 4 · Seat C");
  assert.deepEqual((await totals(page)).C, [0, 3, 3]);
  assert.equal(await cargo(page, "C"), "None");

  await changeLanguage(page, "es");
  assert.equal(await ford.getAttribute("aria-pressed"), "true");
  assert.match(await ford.innerText(), /Vado de Piedra\s+.*1 moneda/);
  await page.setViewportSize({ width: 320, height: 740 });
  const pins = await page.locator(".map-route").evaluateAll((elements) => elements.map((element) => {
    const { left, right, top, bottom, height } = element.getBoundingClientRect();
    return { left, right, top, bottom, height };
  }));
  assert.ok(pins.every((pin, index) => pin.height >= 44 && pin.left >= 0 && pin.right <= 320 &&
    (index === 0 || pins[index - 1].bottom < pin.top)), "Narrow Spanish map targets fit without overlapping");
  assert.equal(await page.locator("#crew").evaluate((element) => element.scrollWidth <= element.clientWidth), true);
  await play("Pagar 1 moneda y entregar");
  assert.match(await text(page, "#update"), /pagó 1 moneda/);
  assert.equal(await text(page, "#turn"), "Ronda 2 de 4 · Puesto C");
  assert.deepEqual((await totals(page)).C, [1, 2, 3]);
  assert.equal(await cargo(page, "C"), "Sin carga");

  await road.click();
  await play("Iniciar desvío");
  assert.equal(await text(page, "#turn"), "Ronda 3 de 4 · Puesto C");
  await road.click();
  await play("Completar entrega");
  assert.equal(await text(page, "#turn"), "Ronda 4 de 4 · Puesto C");
  await play("Reclutar +2");

  assert.equal(await text(page, "#turn"), "Resultado · 12 turnos");
  await assertOutcomeInBoard(page);
  assert.equal(await text(page, "#command-title"), "Gana el rival A");
  assert.equal(await text(page, "#prompt"), "Empate en contratos: gana con 4 monedas.");
  assert.equal(await text(page, "#crew [data-winner] [data-deciding] dd"), "4");
  assert.deepEqual(await totals(page), { C: [2, 2, 5], A: [4, 4, 3], B: [4, 3, 3] });
  await changeLanguage(page, "en");
  assert.equal(await text(page, "#turn"), "Final score · 12 turns");
  assert.equal(await text(page, "#prompt"), "Won the contract tie with 4 coins.");
  await changeLanguage(page, "es");
  await play("Preparar otra partida");
  assert.equal(await ford.isVisible(), false);
  assert.equal(await page.getByRole("button", { name: "Jugar solo" }).count(), 1);
});

test("solo focuses the delivery-ready route after starting a detour", async (t) => {
  const page = await openMatch(t, [3, 4, 5, 3, 3, 3, 3, 3]);
  const road = page.locator('#map-routes [data-route="road"]');
  const ford = page.locator('#map-routes [data-route="ford"]');
  const ferry = page.locator('#map-routes [data-route="ferry"]');

  await changeLanguage(page, "es");
  await click(page, "Jugar solo");
  const initialFerry = await ferry.innerText();
  await road.click();
  await click(page, "Iniciar desvío");

  assert.equal(await text(page, "#turn"), "Ronda 2 de 4 · Puesto C");
  assert.match(await ford.innerText(), /Cerrado/);
  assert.match(await ferry.innerText(), /Desvío pendiente · Puesto [AB]/);
  assert.match(initialFerry, /Pedir paso · Puesto B/);
  assert.match(await road.innerText(), /Carga lista para entregar/);
  assert.equal(await page.locator("#map-routes button:focus").getAttribute("data-route"), "road");
  await page.keyboard.press("Enter");
  const finish = page.getByRole("button", { name: "Completar entrega", exact: true });
  assert.equal(await finish.evaluate((element) => element === document.activeElement), true);
  await page.keyboard.press("Enter");

  assert.match(await text(page, "#update"), /completó un contrato por Camino de la Cresta/);
  assert.deepEqual((await totals(page)).C, [1, 3, 3]);
  assert.equal(await cargo(page, "C"), "Sin carga");
  assert.equal(await page.locator(".rules").getAttribute("open"), null);
});

async function assertOutcomeInBoard(page) {
  const board = await page.locator(".estuary-map svg").boundingBox();
  const title = await page.locator("#command-title").boundingBox();
  const reason = await page.locator("#prompt").boundingBox();
  const height = page.viewportSize().height;
  assert.ok(title.y >= Math.max(0, board.y) && reason.y + reason.height <= Math.min(height, board.y + board.height),
    "Winner and deciding reason are visible together on the board without scrolling");
}

for (const result of [
  {
    reason: "seat order", roll: 3, winner: "A", contracts: [1, 4, 4],
    explanation: "Tied on contracts and coins; seat order decides (C, A, B).",
  },
  { reason: "contracts", roll: 5, winner: "B", contracts: [1, 2, 3], explanation: "Most contracts: 3." },
]) {
  test("solo reports a final win by " + result.reason, async (t) => {
    const page = await openMatch(t, [3, 4, ...Array(11).fill(result.roll)]);
    const road = page.locator('#map-routes [data-route="road"]');
    await click(page, "Play solo");
    await road.click();
    await click(page, "Start detour");
    await road.click();
    await click(page, "Finish delivery");
    await click(page, "Recruit +2");
    await click(page, "Recruit +2");

    assert.equal(await text(page, "#turn"), "Final score · 12 turns");
    await page.setViewportSize({ width: 360, height: 640 });
    await assertOutcomeInBoard(page);
    assert.equal(await text(page, "#command-title"), "Rival " + result.winner + " wins");
    assert.equal(await text(page, "#prompt"), result.explanation);
    const winningCard = page.locator("#crew [data-winner]");
    assert.equal(await winningCard.getAttribute("data-seat"), result.winner);
    assert.equal(await winningCard.locator(".crew-winner").textContent(), "Winner");
    const scoreboard = await totals(page);
    assert.deepEqual(["C", "A", "B"].map((seat) => scoreboard[seat].slice(0, 2)),
      result.contracts.map((contracts) => [contracts, 3]));
    assert.equal(await page.locator(".rules").getAttribute("open"), null);
  });
}

test("solo pauses for private defense and marks a tide-closed route on a narrow board", async (t) => {
  const page = await openMatch(t, [1, 4, 3, 3, 3, 5, 3]);
  await page.setViewportSize({ width: 360, height: 780 });
  await click(page, "Play solo");
  assert.equal(await text(page, "#turn"), "Round 1 of 4 · Seat B");
  const ferry = page.locator('#map-routes [data-route="ferry"]');
  assert.match(await ferry.innerText(), /Free · Your route/);
  await ferry.click();
  await click(page, "Deliver");
  assert.equal(await text(page, "#command-title"), "Defend Harbor Ferry");
  assert.doesNotMatch(await page.locator("body").ariaSnapshot(), /spent 3/);
  assert.deepEqual((await totals(page)).B, [1, 3, 3]);
  assert.equal(await cargo(page, "B"), "None");

  await changeLanguage(page, "es");
  assert.equal(await text(page, "#command-title"), "Defender: Transbordador del Puerto");
  assert.doesNotMatch(await page.locator("body").ariaSnapshot(), /gastó 3/);
  await click(page, "Comprometer 1");
  assert.match(await text(page, "#update"), /Puesto A gastó 3; Puesto B gastó 1/);
  assert.equal(await text(page, "#turn"), "Ronda 2 de 4 · Puesto B");
  const ford = page.locator('#map-routes [data-route="ford"]');
  assert.match(await ford.innerText(), /Cerrado/);
  assert.match(await ferry.innerText(), /Pedir paso · Puesto A/);
  assert.equal(await page.locator("#map-routes button:focus").getAttribute("data-route"), "ferry");
  assert.equal(await ferry.getAttribute("aria-pressed"), "false");
  const afterDefense = await totals(page);
  await page.keyboard.press("Enter");
  assert.equal(await text(page, "#command-title"), "Transbordador del Puerto");
  assert.equal(await text(page, "#controls button:focus"), "Pedir paso");
  await page.keyboard.press("Enter");
  assert.match(await ferry.innerText(), /1 moneda · Puesto A/);
  assert.equal(await text(page, "#controls button:focus"), "Pagar 1 moneda y entregar");
  assert.deepEqual(await totals(page), afterDefense);
  assert.equal(await text(page, "#turn"), "Ronda 2 de 4 · Puesto B");
  await ford.click();
  assert.match(await text(page, "#prompt"), /Cerrado · Marea alta/);
  assert.deepEqual(await page.locator("#controls button").allTextContents(), ["Reclutar +2"]);
});

test("solo keeps a viewport-wide board, public player cards and one action dock", async (t) => {
  const page = await openMatch(t, [3, 4]);
  await page.setViewportSize({ width: 1280, height: 760 });
  await click(page, "Play solo");
  const cards = page.locator("#crew li");
  assert.deepEqual(await cards.locator("h3").allTextContents(), ["You · C", "Rival · A", "Rival · B"]);
  assert.deepEqual(await cards.first().locator("dd").allTextContents(), ["0", "3", "3"]);
  assert.equal(await page.locator(".ledger").isVisible(), false);
  await page.locator('#map-routes [data-route="ford"]').click();
  assert.deepEqual(await page.locator("#controls button").allTextContents(), ["Ask passage", "Contest", "Recruit +2"]);

  for (const [width, height] of [[1280, 760], [320, 740]]) {
    await page.setViewportSize({ width, height });
    await page.evaluate(() => window.scrollTo(0, 0));
    const bounds = async (selector) => page.locator(selector).boundingBox();
    const stage = await bounds(".solo .tabletop");
    const board = await bounds(".estuary-map svg");
    const hud = await bounds("#crew");
    const dock = await bounds(".solo .command");
    assert.ok(stage.height >= height && board.width >= width - 2, "The board fills the game stage");
    assert.ok(hud.y >= 0 && hud.y + hud.height <= board.y && dock.y + dock.height <= height,
      "Stats and actions stay visible without covering the map");
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
  }
});

for (const viewport of [{ width: 1334, height: 595 }, { width: 360, height: 640 }]) {
  test(`opens on the full estuary at ${viewport.width}×${viewport.height} before choosing a mode`, async (t) => {
    const page = await openMatch(t, undefined, viewport);
    const map = page.locator(".estuary-map svg");
    for (const surface of [map, map.locator(".water")]) {
      const box = await surface.boundingBox();
      assert.ok(box && Math.abs(box.x) < 1 && Math.abs(box.y) < 1 &&
        box.width >= viewport.width - 1 && box.height >= viewport.height - 1,
      `Actual map surface does not fill the viewport: ${JSON.stringify(box)}`);
    }

    const chooser = page.locator(".command");
    const box = await chooser.boundingBox();
    assert.ok(box.x >= 0 && box.y >= 0 && box.x + box.width <= viewport.width &&
      box.y + box.height <= viewport.height, "The chooser floats inside the map viewport");
    assert.equal(await page.getByRole("button", { name: "Play solo", exact: true }).isVisible(), true);
    assert.equal(await page.getByRole("button", { name: "Play with three people", exact: true }).isVisible(), true);
    assert.equal(await page.locator("#map-routes").isVisible(), false);
    assert.equal(await page.evaluate(() => window.scrollY), 0);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), viewport.width);
  });
}

test("shared play keeps public player cards and route actions on the board", async (t) => {
  const viewport = { width: 1334, height: 595 };
  const page = await openMatch(t, [6, 6], viewport);
  await click(page, "Play with three people");
  const cards = page.locator("#crew li");
  assert.equal(await cards.count(), 3, "Three player cards replace the separate ledger");
  assert.deepEqual(await cards.locator("h3").allTextContents(), ["Seat C · P1", "Seat A · P2", "Seat B · P3"]);
  assert.deepEqual(await cards.first().locator("dd").allTextContents(), ["0", "3", "3"]);
  assert.equal(await cards.first().getAttribute("aria-current"), "true");
  assert.deepEqual(await page.locator("#controls button").allTextContents(), ["Recruit 2 strength"]);

  await page.locator('[data-route="ford"]').click();
  assert.deepEqual(await page.locator("#controls button").allTextContents(),
    ["Ask for Stone Ford", "Contest Stone Ford", "Recruit 2 strength"]);
  const map = await page.locator(".estuary-map svg").boundingBox();
  const dock = await page.locator(".command").boundingBox();
  const hud = await page.locator("#crew").boundingBox();
  assert.equal(map.width, viewport.width);
  assert.ok(hud.y >= 0 && hud.y + hud.height <= map.y && dock.y + dock.height <= viewport.height);
  assert.equal(await page.locator(".command").count(), 1);
});

test("shared result shows the seat-order tiebreaker over the map without scrolling", async (t) => {
  const page = await openMatch(t, Array(13).fill(3), { width: 360, height: 640 });
  await click(page, "Play with three people");
  for (let round = 0; round < 4; round += 1) {
    for (const seat of ["C", "A", "B"]) {
      if (round !== 0 || seat !== "C") await click(page, "Roll tide for Seat " + seat);
      await click(page, "Recruit 2 strength");
    }
  }

  assert.equal(await text(page, "#turn"), "Final score · 12 turns");
  assert.equal(await text(page, "#command-title"), "Seat C wins");
  assert.equal(await text(page, "#prompt"), "Tied on contracts and coins; seat order decides (C, A, B).");
  assert.equal(await page.evaluate(() => window.scrollY), 0);
  await assertOutcomeInBoard(page);
  assert.equal(await page.locator("#crew [data-winner]").getAttribute("data-seat"), "C");
});

async function motionStep(page, type) {
  const step = page.locator(`#turn-motion[data-event="${type}"]`);
  await step.waitFor({ timeout: 1600 });
  return step;
}

const finishMotion = (step) =>
  step.evaluate((layer) => layer.getAnimations({ subtree: true }).forEach((animation) => animation.finish()));

test("turn playback moves a detour on the map and shows a crossing close after the tide roll", async (t) => {
  const page = await openMatch(t, [6, 6, 5], { width: 360, height: 640 }, "no-preference");
  await click(page, "Play with three people");
  await routePin(page, "road").click();
  await click(page, "Start Ridge Road detour");
  const step = await motionStep(page, "detour");
  const cargoPiece = step.locator('[data-effect="cargo"]');
  const movement = await cargoPiece.evaluate((piece) => {
    const [animation] = piece.getAnimations();
    animation.pause();
    const duration = animation.effect.getTiming().duration;
    animation.currentTime = duration * .1;
    const start = piece.getBoundingClientRect().x;
    animation.currentTime = duration * .7;
    const middle = piece.getBoundingClientRect().x;
    animation.play();
    return middle - start;
  });
  assert.ok(movement > 35, "The cargo visibly moves across the mobile board");
  assert.equal(await cargo(page, "C"), "None");
  assert.match(await text(page, "#update"), /No contract scored/);
  await page.getByRole("button", { name: "Roll tide for Seat A" }).waitFor();
  assert.equal(await cargo(page, "C"), "In transit");
  assert.equal((await totals(page)).C[0], 0);

  await click(page, "Roll tide for Seat A");
  const wave = await motionStep(page, "rolled");
  assert.equal(await wave.locator('[data-effect="gate-closed"]').count(), 1);
  assert.match(await text(page, "#update"), /Rolled 5. High tide./);
  await page.getByRole("button", { name: "Recruit 2 strength" }).waitFor();
  assert.equal(await text(page, "#tide"), "High tide");
  assert.equal(await page.locator("#track-ford").evaluate((track) => track.classList.contains("closed")), true);
});

test("turn playback waits for contest reveal and keeps the same effect across language and skip", async (t) => {
  const page = await openMatch(t, [6, 6, 3], undefined, "no-preference");
  await click(page, "Play with three people");
  await routePin(page, "ford").click();
  await click(page, "Contest Stone Ford");
  await click(page, "Continue as Seat C");
  await click(page, "Commit 3");
  await click(page, "Continue as Seat A");
  await click(page, "Commit 2");
  assert.equal(await page.locator("#turn-motion[data-event]").count(), 0);
  assert.doesNotMatch(await page.locator("body").ariaSnapshot(), /spent 3|spent 2/);
  const before = await totals(page);

  await click(page, "Reveal both commitments");
  const contest = await motionStep(page, "contest");
  assert.equal(await contest.locator('[data-effect="challenger"]').count(), 2);
  await contest.evaluate((layer) => {
    window.observedMotion = layer.getAnimations({ subtree: true });
    window.observedMotion.forEach((animation) => animation.pause());
  });
  assert.deepEqual(await totals(page), before);
  await changeLanguage(page, "es");
  assert.match(await text(page, "#update"), /Puesto C gastó 3; Puesto A gastó 2/);
  assert.equal(await contest.evaluate((layer) =>
    layer.getAnimations({ subtree: true }).every((animation) => window.observedMotion.includes(animation))), true);
  const transition = await page.evaluate(() => {
    const skip = document.querySelector("#skip-playback");
    skip.click();
    const cleared = !document.querySelector("#turn-motion[data-event]");
    // Start the next action before cancellation callbacks can run.
    const roll = document.querySelector("#controls button");
    roll.click();
    return [skip.textContent, cleared, roll.textContent];
  });
  assert.deepEqual(transition, ["Omitir animación", true, "Tirar el dado de marea para el puesto A"]);
  assert.equal(await routePin(page, "ford").innerText().then((status) => status.includes("Puesto C")), true);
  assert.deepEqual(await totals(page), { C: [0, 3, 0], A: [0, 3, 1], B: [0, 3, 3] });
  const tide = await motionStep(page, "rolled");
  assert.match(await text(page, "#update"), /Salió 3/);
  assert.equal(await tide.evaluate((layer) => layer.getAnimations({ subtree: true }).length > 0), true);
});

test("turn playback shows both solo rivals in order before returning to the human", async (t) => {
  const page = await openMatch(t, [6, 6, 3, 3, 3], undefined, "no-preference");
  await click(page, "Play solo");
  await click(page, "Recruit +2");
  for (const [type, seat, phrase] of [
    ["recruit", "C", /Seat C recruited/], ["rolled", "A", /Rolled 3/],
    ["delivery", "A", /Seat A completed/], ["rolled", "B", /Rolled 3/],
    ["delivery", "B", /Seat B completed/], ["rolled", "C", /Rolled 3/],
  ]) {
    const step = await motionStep(page, type);
    assert.match(await text(page, "#turn"), new RegExp("Seat " + seat));
    assert.match(await text(page, "#update"), phrase);
    assert.equal(await routePin(page, "road").isDisabled(), true);
    assert.equal(await page.getByRole("button", { name: "Recruit +2", exact: true }).count(), 0);
    if (type === "rolled" && seat === "C") {
      await page.emulateMedia({ reducedMotion: "reduce" });
    } else {
      await finishMotion(step);
    }
  }
  await page.getByRole("button", { name: "Recruit +2", exact: true }).waitFor();
  assert.equal(await text(page, "#turn"), "Round 2 of 4 · Seat C");
  assert.deepEqual(await totals(page), { C: [0, 3, 5], A: [1, 3, 3], B: [1, 3, 3] });
  assert.equal(await page.locator("#turn-motion[data-event]").count(), 0);
});

test("turn playback shows the final result only after the last action settles", async (t) => {
  const page = await openMatch(t, [6, 6, ...Array(11).fill(3)], { width: 360, height: 640 }, "no-preference");
  await click(page, "Play with three people");
  for (let turn = 0; turn < 12; turn += 1) {
    if (turn) {
      await click(page, "Roll tide for Seat " + ["C", "A", "B"][turn % 3]);
      await finishMotion(await motionStep(page, "rolled"));
    }
    await click(page, "Recruit 2 strength");
    const recruit = await motionStep(page, "recruit");
    if (turn < 11) await finishMotion(recruit);
  }
  assert.equal(await page.locator("#crew [data-winner]").count(), 0);
  assert.equal((await totals(page)).B[2], 9);
  await page.getByRole("heading", { name: "Seat C wins", exact: true }).waitFor();
  await assertOutcomeInBoard(page);
  assert.equal(await text(page, "#turn"), "Final score · 12 turns");
  assert.deepEqual(await totals(page), { C: [0, 3, 11], A: [0, 3, 11], B: [0, 3, 11] });
});
