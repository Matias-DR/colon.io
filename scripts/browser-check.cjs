const assert = require("node:assert/strict");
const { mkdtempDisposable, realpath } = require("node:fs/promises");
const { tmpdir } = require("node:os");
const { dirname, join, resolve } = require("node:path");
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

async function openMatch(t, draws, viewport, reducedMotion, {
  autoRollSolo = true, origin = server.origin, keepDrawsOnReload = false,
} = {}) {
  const page = await browser.newPage({ viewport, reducedMotion: reducedMotion ?? "reduce" });
  page.setDefaultTimeout(3500);
  t.after(() => page.close());
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (entry) => {
    if (entry.type() === "error") errors.push(entry.text());
  });
  t.after(() => assert.deepEqual(errors, []));
  if (draws) {
    await page.addInitScript(({ sequence, keepDrawsOnReload }) => {
      let used = keepDrawsOnReload ? Number(sessionStorage.getItem("test-draws-used")) : 0;
      // Framework initialization also uses Math.random. Start the deterministic
      // seat/die stream only when the game has rendered its first controls.
      const ready = new MutationObserver(() => {
        if (!document.querySelector("#controls button")) return;
        ready.disconnect();
        Math.random = () => {
          if (used >= sequence.length) throw new Error("Unexpected seat draw or tide roll");
          const value = sequence[used++];
          if (keepDrawsOnReload) sessionStorage.setItem("test-draws-used", String(used));
          return (value - 0.5) / 6;
        };
      });
      ready.observe(document, { childList: true, subtree: true });
    }, { sequence: draws, keepDrawsOnReload });
  }
  // Gameplay fixtures use the public Skip action; motion tests pass a preference to watch playback.
  if (reducedMotion === undefined) {
    await page.addInitScript((autoRollSolo) => {
      new MutationObserver(() => {
        const skip = document.querySelector("#skip-playback");
        if (skip) skip.click();
        else if (autoRollSolo) document.querySelector("#match.solo [data-tide-roll]")?.click();
      }).observe(document, { childList: true, subtree: true });
    }, autoRollSolo);
  }
  const legacy = new URL(origin);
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
  assert.equal(await page.getByRole("heading", { name: "Riskon.io", exact: true }).isVisible(), true);
  assert.equal(await text(page, '[data-launch-title]'), "Amber Coast / Costa Ámbar");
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
  assert.equal(await page.title(), "The Estuary — Riskon.io");
  assert.equal(await text(page, '[data-i18n="fieldTrial"]'), "Riskon.io field trial");
  assert.equal(await page.locator("#startup").isVisible(), false);
  const picker = page.getByRole("combobox", { name: "Language" });
  await page.keyboard.press("Tab");
  assert.equal(await picker.evaluate((element) => element === document.activeElement), true);
  await page.keyboard.press("Space");
  assert.equal(await pickerIsOpen(picker), true, "Space opens the focused native language list");
  await page.keyboard.press("Escape");
  assert.equal(await pickerIsOpen(picker), false);
  assert.equal(await picker.inputValue(), "en");
  await changeLanguage(page, "es");
  assert.equal(await page.title(), "El estuario — Riskon.io");
  assert.equal(await page.getByRole("heading", { name: "Riskon.io", exact: true }).isVisible(), true);
  assert.equal(await text(page, '[data-i18n="fieldTrial"]'), "Prueba de campo de Riskon.io");
  assert.equal(await page.getByRole("combobox", { name: "Idioma" }).count(), 1);
  assert.equal(await text(page, "#command-title"), "Elige cómo jugar");
  assert.match(await text(page, "#map-title"), /Vado de Piedra/);
  assert.equal(await text(page, ".site-market"), "Mercado");
  assert.equal(await page.getByRole("button", { name: "3 jugadores en un dispositivo" }).count(), 1);
  await changeLanguage(page, "en");
  assert.equal(await page.getByRole("combobox", { name: "Language" }).count(), 1);
});

test("does not render a rules strip at the bottom of the board", async (t) => {
  const page = await openMatch(t);
  assert.equal(await page.locator("#match details.rules").count(), 0);
});

test("opens localized help from the question-mark button beside the language picker", async (t) => {
  const viewport = { width: 320, height: 640 };
  const page = await openMatch(t, [6, 6], viewport);
  const picker = page.getByRole("combobox", { name: "Language" });
  const help = page.getByRole("button", { name: "How to play", exact: true });
  assert.equal(await help.count(), 1);
  assert.equal(await help.innerText(), "?");
  const [languageBox, helpBox] = await Promise.all([picker.boundingBox(), help.boundingBox()]);
  assert.ok(helpBox.x >= languageBox.x + languageBox.width);
  assert.ok(helpBox.x + helpBox.width <= viewport.width);
  assert.ok(Math.abs(helpBox.y + helpBox.height / 2 - languageBox.y - languageBox.height / 2) < 2);
  assert.equal(await page.getByRole("dialog").count(), 0);

  await picker.focus();
  await page.keyboard.press("Tab");
  assert.equal(await help.evaluate((element) => element === document.activeElement), true);
  await page.keyboard.press("Enter");
  const english = page.getByRole("dialog", { name: "How to play" });
  assert.equal(await english.isVisible(), true);
  assert.match(await english.locator("p").first().textContent(), /The first turn starts at middle tide/);
  assert.match(await english.locator('[data-i18n="rulesDetour"]').textContent(), /delivery counts when the cargo reaches the Market/);
  assert.match(await english.locator('[data-i18n="rulesFinish"]').textContent(), /whoever has the most deliveries wins/);
  const close = english.getByRole("button", { name: "Close", exact: true });
  assert.equal(await close.evaluate((element) => element === document.activeElement), true);
  await page.keyboard.press("Escape");
  assert.equal(await english.isVisible(), false);
  assert.equal(await help.evaluate((element) => element === document.activeElement), true);

  await click(page, "3 players on one device");
  await changeLanguage(page, "es");
  const turn = await text(page, "#turn");
  const [playedHelp, crew] = await Promise.all([
    page.getByRole("button", { name: "Cómo jugar", exact: true }).boundingBox(),
    page.locator("#crew").boundingBox(),
  ]);
  assert.ok(playedHelp.y + playedHelp.height <= crew.y, "The header controls stay clear of the player cards");
  await click(page, "Cómo jugar");
  const spanish = page.getByRole("dialog", { name: "Cómo jugar" });
  assert.equal(await spanish.isVisible(), true);
  assert.match(await spanish.locator("p").first().textContent(), /El primer turno empieza con marea media/);
  assert.match(await spanish.locator('[data-i18n="rulesDetour"]').textContent(), /La entrega cuenta cuando la carga llega al Mercado/);
  assert.match(await spanish.locator('[data-i18n="rulesFinish"]').textContent(), /gana quien haga más entregas/);
  await click(page, "Cerrar");
  assert.equal(await spanish.isVisible(), false);
  assert.equal(await text(page, "#turn"), turn);
});

test("shows the delivery goal, tally and toll timing in both languages on a phone", async (t) => {
  const page = await openMatch(t, [3, 3], { width: 320, height: 640 });
  const prompt = () => text(page, "#prompt");
  const headings = page.locator('#crew [data-stat="contracts"] dt');
  assert.equal(await prompt(), "Deliver cargo to the Market. The player with the most deliveries wins.");
  await changeLanguage(page, "es");
  assert.equal(await prompt(), "Lleva la carga al Mercado. Gana quien haga más entregas.");
  await click(page, "3 jugadores en un dispositivo");
  assert.deepEqual(await headings.allTextContents(), Array(3).fill("Entregas"));
  await routePin(page, "ford").click();
  const before = await totals(page);
  const turn = await text(page, "#turn");
  await click(page, "Pedir paso");
  assert.equal(await prompt(), "El jugador C pide paso por el Vado de Piedra. Responde para este turno. El peaje se paga solo al entregar.");
  await click(page, "Cobrar 1 moneda");
  assert.deepEqual(await totals(page), before);
  assert.equal(await text(page, "#turn"), turn);
  assert.equal(await text(page, "#command-title"), "Vado de Piedra");
  const paid = page.getByRole("button", { name: "Pagar 1 moneda y entregar", exact: true });
  assert.equal(await paid.isVisible(), true);
  assert.equal(await paid.evaluate((button) => button.scrollWidth <= button.clientWidth), true);
  await changeLanguage(page, "en");
  assert.deepEqual(await headings.allTextContents(), Array(3).fill("Deliveries"));
  await click(page, "Pay 1 coin and deliver");
  assert.deepEqual(await totals(page), { C: [1, 2, 3], A: [0, 4, 3], B: [0, 3, 3] });
  assert.equal(await text(page, "#update"), "C delivered via Stone Ford (+1 Delivery) and paid 1 coin.");
});

test("completes the 12-turn paper match across language switches without exposing commitments", async (t) => {
  const page = await openMatch(t, [3, 3, 5, 1, 5, 2, 1, 5, 3, 5, 2, 3, 5], { width: 360, height: 640 });
  const play = (name) => click(page, name);
  const roll = (seat) => play("Roll tide for " + seat);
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

  await play("3 players on one device");
  const initialTotals = await totals(page);
  await select("ford");
  await play("Ask for passage");
  await changeLanguage(page, "es");
  assert.equal(await text(page, "#turn"), "Ronda 1 de 4 · Jugador C");
  assert.equal(await text(page, "#command-title"), "Jugador A: ¿dejas pasar?");
  assert.match(await status(), /Letras sorteadas/);
  assert.ok((await page.locator("#update").boundingBox()).width <= 1, "Receipts do not occupy space in the command panel");
  assert.deepEqual(await totals(page), initialTotals);
  await play("Cobrar 1 moneda");
  assert.match(await status(), /ofreció paso.*1 moneda/);
  await play("Pagar 1 moneda y entregar");
  assert.match(await status(), /entregó.*\+1 Entrega.*pagó 1 moneda/);
  await changeLanguage(page, "en");
  assert.match(await status(), /delivered.*\+1 Delivery.*paid 1 coin/);
  assert.equal(await text(page, "#turn"), "Round 1 of 4 · Player A");

  await roll("A");
  assert.equal(await text(page, "#tide"), "High tide");
  assert.match(await routePin(page, "ford").innerText(), /Closed · Player A/);
  await select("ferry");
  await play("Ask for passage");
  await play("Charge 2 coins");
  await select("road");
  await play("Start delivery");
  assert.equal(await cargo(page, "A"), "In transit");
  await roll("B");
  await select("ferry");
  await play("Deliver");

  await roll("C");
  await select("ferry");
  await play("Ask for passage");
  await play("Refuse passage");
  await play("Contest crossing");
  await changeLanguage(page, "es");
  await play("Continuar como C");
  assert.equal(await text(page, "#command-title"), "C: elige tu fuerza de ataque");
  const secretTotals = await totals(page);
  const publicNotice = await status();
  await play("Gastar 3 de fuerza");
  await changeLanguage(page, "en");
  assert.equal(await text(page, "#controls"), "Continue as B");
  await assertRouteLock();
  assert.deepEqual(await totals(page), secretTotals);
  assert.equal(await status(), "B refused passage at Harbor Ferry.");
  await play("Continue as B");
  await changeLanguage(page, "es");
  assert.equal(await text(page, "#command-title"), "B: elige tu fuerza de defensa");
  assert.deepEqual(await page.locator("#controls button").evaluateAll((buttons) => buttons.map((button) => button.ariaLabel)),
    ["Gastar 0 de fuerza", "Gastar 1 de fuerza", "Gastar 2 de fuerza", "Gastar 3 de fuerza"]);
  await assertRouteLock();
  assert.equal(await status(), publicNotice);
  assert.deepEqual(await totals(page), secretTotals);
  await play("Gastar 2 de fuerza");
  await changeLanguage(page, "en");
  assert.equal(await text(page, "#controls"), "Reveal both choices");
  await assertRouteLock();
  assert.equal(await status(), "B refused passage at Harbor Ferry.");
  assert.doesNotMatch(await page.locator("body").ariaSnapshot(), /spent 3|spent 2/);
  await changeLanguage(page, "es");
  assert.equal(await status(), publicNotice);
  assert.deepEqual(await totals(page), secretTotals);
  assert.equal(await text(page, "#controls"), "Revelar ambas elecciones");
  await play("Revelar ambas elecciones");
  assert.match(await status(), /C gastó 3 de fuerza; B gastó 2/);
  await changeLanguage(page, "en");
  assert.match(await status(), /C spent 3 strength; B spent 2/);

  await roll("A");
  await select("road");
  await play("Finish delivery");
  await roll("B");
  await select("ford");
  await play("Ask for passage");
  await play("Refuse passage");
  await play("Recruit (+2 strength)");

  await roll("C");
  await select("ferry");
  await play("Deliver");
  await roll("A");
  await select("ford");
  await play("Deliver");
  await roll("B");
  await select("ferry");
  await play("Ask for passage");
  await play("Refuse passage");
  await play("Contest crossing");
  await play("Continue as B");
  await play("Spend 1 strength");
  await play("Continue as C");
  await play("Spend 0 strength");
  await play("Reveal both choices");

  await roll("C");
  await select("ford");
  await play("Ask for passage");
  await play("Refuse passage");
  await select("ferry");
  await play("Ask for passage");
  await play("Refuse passage");
  await play("Recruit (+2 strength)");
  await roll("A");
  await select("ford");
  await play("Deliver");
  await roll("B");
  await select("ferry");
  await play("Deliver");

  assert.equal(await text(page, "#turn"), "Match over · 12 turns");
  assert.equal(await text(page, "#command-title"), "Player A wins");
  assert.deepEqual(await totals(page), { C: [2, 2, 2], A: [3, 4, 3], B: [2, 3, 2] });
  assert.equal(await text(page, "#crew [data-winner] [data-deciding] dd"), "3");
  await assertOutcomeInBoard(page);
  await changeLanguage(page, "es");
  assert.equal(await text(page, "#turn"), "Fin de partida · 12 turnos");
  assert.equal(await text(page, "#command-title"), "Gana el jugador A");
  assert.equal(await text(page, "#prompt"), "Más entregas: 3.");
  await assertOutcomeInBoard(page);
  await play("Nueva partida");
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
  assert.equal(await text(page, "#turn"), "Round 1 of 4 · Player C");
  assert.deepEqual(await page.locator(".map-route-state").allTextContents(),
    ["Ask to cross · Player A", "Ask to cross · Player B", "Open · 2 actions"]);
  assert.equal(await ford.evaluate((element) => element === document.activeElement), true);
  await page.keyboard.press("Enter");
  assert.equal(await ford.getAttribute("aria-pressed"), "true");
  assert.equal(await text(page, "#command-title"), "Stone Ford");
  await play("Ask for passage");
  assert.match(await ford.innerText(), /1 coin/);
  assert.equal(await text(page, "#turn"), "Round 1 of 4 · Player C");
  assert.deepEqual((await totals(page)).C, [0, 3, 3]);
  assert.equal(await cargo(page, "C"), "No cargo");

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
  assert.equal(await text(page, "#turn"), "Ronda 2 de 4 · Jugador C");
  assert.deepEqual((await totals(page)).C, [1, 2, 3]);
  assert.equal(await cargo(page, "C"), "Sin carga");

  await road.click();
  await play("Iniciar entrega");
  assert.equal(await text(page, "#turn"), "Ronda 3 de 4 · Jugador C");
  await road.click();
  await play("Completar entrega");
  assert.equal(await text(page, "#turn"), "Ronda 4 de 4 · Jugador C");
  await play("Reclutar (+2 de fuerza)");

  assert.equal(await text(page, "#turn"), "Fin de partida · 12 turnos");
  await assertOutcomeInBoard(page);
  assert.equal(await text(page, "#command-title"), "Gana el rival A");
  assert.equal(await text(page, "#prompt"), "Empató en entregas y ganó con 4 monedas.");
  assert.equal(await text(page, "#crew [data-winner] [data-deciding] dd"), "4");
  assert.deepEqual(await totals(page), { C: [2, 2, 5], A: [4, 4, 3], B: [4, 3, 3] });
  await changeLanguage(page, "en");
  assert.equal(await text(page, "#turn"), "Match over · 12 turns");
  assert.equal(await text(page, "#prompt"), "Tied on deliveries; won with 4 coins.");
  await changeLanguage(page, "es");
  await play("Nueva partida");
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
  await click(page, "Iniciar entrega");

  assert.equal(await text(page, "#turn"), "Ronda 2 de 4 · Jugador C");
  assert.match(await ford.innerText(), /Cerrado/);
  assert.match(await ferry.innerText(), /Desvío pendiente · Jugador [AB]/);
  assert.match(initialFerry, /Pide paso · Jugador B/);
  assert.match(await road.innerText(), /Carga lista para entregar/);
  assert.equal(await page.locator("#map-routes button:focus").getAttribute("data-route"), "road");
  await page.keyboard.press("Enter");
  const finish = page.getByRole("button", { name: "Completar entrega", exact: true });
  assert.equal(await finish.evaluate((element) => element === document.activeElement), true);
  await page.keyboard.press("Enter");

  assert.match(await text(page, "#update"), /entregó por el Camino de la Cresta: \+1 Entrega/);
  assert.deepEqual((await totals(page)).C, [1, 3, 3]);
  assert.equal(await cargo(page, "C"), "Sin carga");
  assert.equal(await page.getByRole("dialog").count(), 0);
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
    explanation: "Tied on deliveries and coins. Turn order breaks the tie: C, A, B.",
  },
  { reason: "deliveries", roll: 5, winner: "B", contracts: [1, 2, 3], explanation: "Most deliveries: 3." },
]) {
  test("solo reports a final win by " + result.reason, async (t) => {
    const page = await openMatch(t, [3, 4, ...Array(11).fill(result.roll)]);
    const road = page.locator('#map-routes [data-route="road"]');
    await click(page, "Play solo");
    await road.click();
    await click(page, "Start delivery");
    await road.click();
    await click(page, "Finish delivery");
    await click(page, "Recruit (+2 strength)");
    await click(page, "Recruit (+2 strength)");

    assert.equal(await text(page, "#turn"), "Match over · 12 turns");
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
    assert.equal(await page.getByRole("dialog").count(), 0);
  });
}

test("solo pauses for private defense and marks a tide-closed route on a narrow board", async (t) => {
  const page = await openMatch(t, [1, 4, 3, 3, 3, 5, 3]);
  await page.setViewportSize({ width: 360, height: 780 });
  await click(page, "Play solo");
  assert.equal(await text(page, "#turn"), "Round 1 of 4 · Player B");
  const ferry = page.locator('#map-routes [data-route="ferry"]');
  assert.match(await ferry.innerText(), /No toll · Your crossing/);
  await ferry.click();
  await click(page, "Deliver");
  assert.equal(await text(page, "#command-title"), "Defend Harbor Ferry");
  assert.doesNotMatch(await page.locator("body").ariaSnapshot(), /spent 3/);
  assert.deepEqual((await totals(page)).B, [1, 3, 3]);
  assert.equal(await cargo(page, "B"), "No cargo");

  await changeLanguage(page, "es");
  assert.equal(await text(page, "#command-title"), "Defiende el Transbordador del Puerto");
  assert.match(await text(page, "#prompt"), /Puedes gastar 0 puntos de fuerza/);
  assert.doesNotMatch(await page.locator("body").ariaSnapshot(), /gastó 3/);
  await click(page, "Gastar 1 de fuerza");
  assert.match(await text(page, "#update"), /A gastó 3 de fuerza; B gastó 1/);
  assert.equal(await text(page, "#turn"), "Ronda 2 de 4 · Jugador B");
  const ford = page.locator('#map-routes [data-route="ford"]');
  assert.match(await ford.innerText(), /Cerrado/);
  assert.match(await ferry.innerText(), /Pide paso · Jugador A/);
  assert.equal(await page.locator("#map-routes button:focus").getAttribute("data-route"), "ferry");
  assert.equal(await ferry.getAttribute("aria-pressed"), "false");
  const afterDefense = await totals(page);
  await page.keyboard.press("Enter");
  assert.equal(await text(page, "#command-title"), "Transbordador del Puerto");
  assert.equal(await text(page, "#controls button:focus"), "Pedir paso");
  await page.keyboard.press("Enter");
  assert.match(await ferry.innerText(), /1 moneda · Jugador A/);
  assert.equal(await text(page, "#controls button:focus"), "Pagar 1 moneda y entregar");
  assert.deepEqual(await totals(page), afterDefense);
  assert.equal(await text(page, "#turn"), "Ronda 2 de 4 · Jugador B");
  await ford.click();
  assert.match(await text(page, "#prompt"), /Cerrado · Marea alta/);
  assert.deepEqual(await page.locator("#controls button").allTextContents(), ["Reclutar (+2 de fuerza)"]);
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
  assert.deepEqual(await page.locator("#controls button").allTextContents(), ["Ask for passage", "Contest crossing", "Recruit (+2 strength)"]);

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
    assert.equal(await page.getByRole("button", { name: "3 players on one device", exact: true }).isVisible(), true);
    assert.equal(await page.locator("#map-routes").isVisible(), false);
    assert.equal(await page.evaluate(() => window.scrollY), 0);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), viewport.width);
  });
}

test("Three Ports lets three people deliver to distinct ports, reload a trail and finish", async (t) => {
  const page = await openMatch(t, [6, 6, ...Array(12).fill(3)], { width: 320, height: 740 }, undefined,
    { keepDrawsOnReload: true });
  const chart = page.locator(".estuary-map");
  const port = (key) => chart.locator(`button[data-port="${key}"]`);
  const lane = (key) => chart.locator(`button[data-route="${key}"]`);
  const cargoAt = (key) => chart.locator(`.port-cargo[data-seat="C"][data-route="${key}"]`);
  const roll = (seat) => click(page, "Roll tide for " + seat);
  const deliveries = () => page.locator(".port-count").allTextContents();
  await click(page, "Three Ports · 3 players");
  assert.equal(await chart.getAttribute("data-board"), "three-ports-v1");
  assert.deepEqual(await deliveries(), ["0", "0", "0"]);
  assert.equal(await lane("lockBridge").getAttribute("data-state"), "closed");

  await port("lockWharf").click();
  assert.equal(await port("lockWharf").getAttribute("aria-pressed"), "true");
  assert.equal(await text(page, "#command-title"), "Lock Wharf");
  assert.equal(await chart.locator(".port-track.is-related").count(), 2);
  await lane("lockTrail").click();
  await click(page, "Start trail to Lock Wharf");
  assert.equal((await totals(page)).C[0], 0);
  assert.equal(await cargoAt("lockTrail").isVisible(), true);

  await roll("A");
  await lane("upperFord").click();
  await click(page, "Deliver to Grain Market");
  await roll("B");
  await lane("harborFerry").focus();
  await page.keyboard.press("Enter");
  await click(page, "Deliver to Harbor Depot");
  assert.deepEqual(await deliveries(), ["1", "1", "0"]);
  assert.equal(await cargoAt("lockTrail").isVisible(), true);
  await roll("C");
  await page.reload();
  await click(page, "Continue");
  assert.equal(await chart.getAttribute("data-board"), "three-ports-v1");
  assert.deepEqual(await deliveries(), ["1", "1", "0"]);
  await lane("marketTrail").click();
  assert.match(await text(page, "#prompt"), /Lock Wharf/);
  assert.deepEqual(await page.locator("#controls button").allTextContents(), ["Recruit (+2 strength)"]);
  await lane("lockTrail").click();
  await click(page, "Finish trail to Lock Wharf");
  assert.deepEqual(await deliveries(), ["1", "1", "1"]);
  assert.equal(await cargoAt("lockTrail").isVisible(), false);
  assert.match(await text(page, "#update"), /delivered to Lock Wharf/);

  await changeLanguage(page, "es");
  await page.setViewportSize({ width: 320, height: 640 });
  const targets = await chart.locator(".three-ports-controls button").evaluateAll((elements) =>
    elements.map((element) => {
      const { x, y, width, height } = element.getBoundingClientRect();
      return [x, y, width, height];
    }));
  assert.equal(targets.length, 9);
  assert.ok(targets.every(([x, , width, height]) => x >= 0 && x + width <= 320 && width >= 44 && height >= 44));
  const anyOverlap = targets.some(([x, y, w, h], index) => targets.slice(index + 1).some(([a, b, c, d]) =>
    x < a + c && a < x + w && y < b + d && b < y + h));
  assert.equal(anyOverlap, false, JSON.stringify(targets));
  await changeLanguage(page, "en");
  for (const seat of ["A", "B", "C", "A", "B", "C", "A", "B"]) {
    await roll(seat);
    await click(page, "Recruit (+2 strength)");
  }
  assert.match(await text(page, "#turn"), /12 turns/);
  assert.deepEqual(await deliveries(), ["1", "1", "1"]);
  assert.equal(await page.locator("#history-entries [data-event=delivery]").count(), 3);
});

test("Three Ports accepts a board-path click and animates the cargo to the selected port", async (t) => {
  const page = await openMatch(t, [6, 6, 1], { width: 1366, height: 768 }, "reduce");
  await click(page, "Three Ports · 3 players");
  const crossing = page.locator("#track-lockBridge");
  const at = await crossing.evaluate((path) => {
    const point = path.getPointAtLength(path.getTotalLength() * .79).matrixTransform(path.getScreenCTM());
    return { x: point.x, y: point.y };
  });
  await page.mouse.click(at.x, at.y);
  assert.equal(await text(page, "#command-title"), "Lock Bridge → Lock Wharf");
  await click(page, "Deliver to Lock Wharf");
  const step = await motionStep(page, "delivery");
  const token = step.locator('[data-effect="cargo"]');
  await token.evaluate(async (piece) => {
    const port = document.querySelector('.port-marker[data-destination="lockWharf"]');
    const endpoint = new DOMPoint(port.cx.baseVal.value, port.cy.baseVal.value).matrixTransform(port.getScreenCTM());
    const deadline = performance.now() + 1600;
    while (performance.now() < deadline && piece.isConnected) {
      const { x, y, width, height } = piece.getBoundingClientRect();
      if (Math.hypot(x + width / 2 - endpoint.x, y + height / 2 - endpoint.y) < 3) return;
      await new Promise((resolve) => requestAnimationFrame(resolve));
    }
    throw new Error("The cargo did not land at Lock Wharf");
  });
  await finishMotion(step);
  assert.deepEqual(await page.locator(".port-count").allTextContents(), ["0", "0", "1"]);
});

test("the versioned shared estuary keeps its terrain while public tide, control and turn marks change", async (t) => {
  const page = await openMatch(t, [6, 6, 5, 1, 1], { width: 320, height: 640 });
  const chart = page.locator(".estuary-map");
  const terrain = chart.locator("#estuary-terrain");
  assert.equal(await chart.getAttribute("data-map-version"), "estuary-v1");
  const geometry = () => terrain.locator("path").evaluateAll((paths) => paths.map((path) => path.getAttribute("d")));
  const opening = await geometry();
  assert.ok(opening.length >= 21);
  await page.reload();
  await terrain.waitFor({ state: "attached" });
  assert.deepEqual(await geometry(), opening);

  const owners = () => page.locator(".map-route .route-owner").allTextContents();
  const tide = () => chart.getAttribute("data-tide");
  const active = () => chart.getAttribute("data-active-seat");
  const shoal = () => terrain.locator('[data-biome="shoal"]').first().evaluate((tile) => getComputedStyle(tile).fill);
  await click(page, "3 players on one device");
  assert.deepEqual(await owners(), ["A", "B"]);
  assert.equal(await tide(), "middle");
  assert.equal(await active(), "C");
  const middleShoal = await shoal();

  await routePin(page, "ford").click();
  await click(page, "Contest crossing");
  await click(page, "Continue as C");
  await click(page, "Spend 1 strength");
  await click(page, "Continue as A");
  await click(page, "Spend 0 strength");
  assert.deepEqual(await owners(), ["A", "B"], "Unrevealed contests do not change public control");
  await click(page, "Reveal both choices");
  assert.deepEqual(await owners(), ["C", "B"]);
  assert.equal(await active(), "A");

  await click(page, "Roll tide for A");
  assert.equal(await tide(), "high");
  assert.notEqual(await shoal(), middleShoal);
  assert.deepEqual(await owners(), ["C", "B"], "The tide changes access, not control");
  assert.ok(await page.locator("#track-ford").evaluate((route) => route.classList.contains("closed")));
  assert.equal(await routePin(page, "ford").getAttribute("data-state"), "closed");
  for (const seat of ["B", "C"]) {
    await click(page, "Recruit (+2 strength)");
    await click(page, "Roll tide for " + seat);
  }
  assert.equal(await tide(), "low");
  assert.equal(await routePin(page, "ferry").getAttribute("data-state"), "closed");
  assert.notEqual(await shoal(), middleShoal);
  assert.deepEqual(await geometry(), opening, "A tide only changes paint, not the board geometry");

  await changeLanguage(page, "es");
  for (const viewport of [{ width: 320, height: 640 }, { width: 1334, height: 595 }]) {
    await page.setViewportSize(viewport);
    const bounds = (selector) => page.locator(selector).evaluateAll((elements) => elements.map((button) => {
      const { left, top, right, bottom, height } = button.getBoundingClientRect();
      return { left, top, right, bottom, height };
    }));
    const pins = await bounds(".map-route");
    const labels = await bounds(".chart-head > *");
    assert.ok(pins.every(({ left, right, height }) => left >= 0 && right <= viewport.width && height >= 44));
    assert.ok(pins.slice(1).every(({ top }, index) => top >= pins[index].bottom), JSON.stringify(pins));
    assert.ok(pins.every((pin) => labels.every((label) =>
      pin.top >= label.bottom || pin.bottom <= label.top || pin.right <= label.left || pin.left >= label.right)),
    "The chart title and tide badge do not obscure route targets");
  }
  await routePin(page, "road").focus();
  await page.keyboard.press("Enter");
  assert.equal(await routePin(page, "road").getAttribute("aria-pressed"), "true");
  assert.equal(await text(page, "#command-title"), "Camino de la Cresta");
});

test("shared play keeps public player cards and route actions on the board", async (t) => {
  const viewport = { width: 1334, height: 595 };
  const page = await openMatch(t, [6, 6], viewport);
  await click(page, "3 players on one device");
  const cards = page.locator("#crew li");
  assert.equal(await cards.count(), 3, "Three player cards replace the separate ledger");
  assert.deepEqual(await cards.locator("h3").allTextContents(), ["C · Player 1", "A · Player 2", "B · Player 3"]);
  assert.deepEqual(await cards.first().locator("dd").allTextContents(), ["0", "3", "3"]);
  assert.equal(await cards.first().getAttribute("aria-current"), "true");
  assert.deepEqual(await page.locator("#controls button").allTextContents(), ["Recruit (+2 strength)"]);

  await page.locator('[data-route="ford"]').click();
  assert.deepEqual(await page.locator("#controls button").allTextContents(),
    ["Ask for passage", "Contest crossing", "Recruit (+2 strength)"]);
  const assertOnBoard = async () => {
    const map = await page.locator(".estuary-map svg").boundingBox();
    const dock = await page.locator(".command").boundingBox();
    const hud = await page.locator("#crew").boundingBox();
    assert.equal(map.width, viewport.width);
    assert.ok(hud.y >= 0 && hud.y + hud.height <= map.y && dock.y + dock.height <= viewport.height);
  };
  await assertOnBoard();
  await changeLanguage(page, "es");
  await routePin(page, "ferry").click();
  assert.equal(await text(page, "#command-title"), "Transbordador del Puerto");
  assert.deepEqual(await page.locator("#controls button").allTextContents(),
    ["Pedir paso", "Disputar el paso", "Reclutar (+2 de fuerza)"]);
  await assertOnBoard();
  assert.equal(await page.locator(".command").count(), 1);
});

test("shared result shows the seat-order tiebreaker over the map without scrolling", async (t) => {
  const page = await openMatch(t, Array(13).fill(3), { width: 360, height: 640 });
  await click(page, "3 players on one device");
  for (let round = 0; round < 4; round += 1) {
    for (const seat of ["C", "A", "B"]) {
      if (round !== 0 || seat !== "C") await click(page, "Roll tide for " + seat);
      await click(page, "Recruit (+2 strength)");
    }
  }

  assert.equal(await text(page, "#turn"), "Match over · 12 turns");
  assert.equal(await text(page, "#command-title"), "Player C wins");
  assert.equal(await text(page, "#prompt"), "Tied on deliveries and coins. Turn order breaks the tie: C, A, B.");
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

const historyRows = (page) => page.locator("#history-entries > li");
const historyEvents = (page) =>
  historyRows(page).evaluateAll((rows) => rows.map((row) => [row.dataset.event, row.dataset.seat]));

async function timedMatch(t, draws) {
  const page = await openMatch(t, draws, { width: 320, height: 640 }, undefined, { autoRollSolo: false });
  const epoch = Date.UTC(2026, 0, 1);
  await page.clock.install({ time: epoch });
  await page.clock.pauseAt(epoch + 1000);
  return page;
}

const timedPress = (page, name) =>
  page.getByRole("button", { name, exact: true }).evaluate((button) => button.click());

test("the shared tide rolls at eight seconds without restarting on a language change", async (t) => {
  const page = await timedMatch(t, [6, 6, 5]);
  await timedPress(page, "3 players on one device");
  assert.equal(await page.getByRole("button", { name: /Roll tide for/ }).count(), 0);
  await timedPress(page, "Recruit (+2 strength)");
  assert.equal(await page.getByRole("button", { name: "Roll tide for A", exact: true }).isVisible(), true);
  await page.clock.runFor(3999);
  assert.deepEqual(await historyEvents(page), [["recruit", "C"]]);
  await page.locator("#language").selectOption("es");
  assert.equal(await page.getByRole("button", { name: "Tirar el dado de marea (A)", exact: true }).isVisible(), true);
  await page.clock.runFor(4000);
  assert.deepEqual(await historyEvents(page), [["recruit", "C"]]);
  await page.clock.runFor(1);
  assert.deepEqual(await historyEvents(page), [["recruit", "C"], ["rolled", "A"]]);
  assert.match(await historyRows(page).last().textContent(), /A sacó 5/);
  assert.equal(await text(page, "#tide"), "Marea alta");
  await page.clock.runFor(8000);
  assert.deepEqual(await historyEvents(page), [["recruit", "C"], ["rolled", "A"]]);
  assert.equal(await page.getByRole("button", { name: "Reclutar (+2 de fuerza)", exact: true }).isVisible(), true);
});

for (const manual of [true, false]) {
  const label = manual ? "a manual roll beats its timeout" : "its own timeout rolls automatically";
  test("solo hands the die to the human and " + label + " exactly once", async (t) => {
    const page = await timedMatch(t, [6, 6, 3, 3, 5]);
    await timedPress(page, "Play solo");
    await timedPress(page, "Recruit (+2 strength)");
    const rolls = async () => (await historyEvents(page)).filter(([type]) => type === "rolled");
    const rivals = [["rolled", "A"], ["rolled", "B"]];
    assert.deepEqual(await rolls(), rivals);
    const roll = page.getByRole("button", { name: "Roll tide for C", exact: true });
    assert.equal(await roll.isVisible(), true);
    await page.clock.runFor(7999);
    assert.deepEqual(await rolls(), rivals);
    if (manual) await roll.evaluate((button) => { button.click(); button.click(); });
    await page.clock.runFor(1);
    const expected = [...rivals, ["rolled", "C"]];
    assert.deepEqual(await rolls(), expected);
    assert.match(await historyRows(page).last().textContent(), /C rolled 5/);
    assert.equal(await text(page, "#tide"), "High tide");
    await page.clock.runFor(8000);
    assert.deepEqual(await rolls(), expected);
    assert.equal(await page.getByRole("button", { name: "Recruit (+2 strength)", exact: true }).isVisible(), true);
  });
}

const soloPlaytestRolls = [1, 3, 5, 5, 3, 1, 3, 1, 5, 3, 5];
for (const opening of ["pay", "capture"]) {
  test(`replays the paired solo playtest when C chooses to ${opening}`, async (t) => {
    const page = await openMatch(t, [6, 6, ...soloPlaytestRolls]);
    const play = (name) => click(page, name);
    const select = (route) => routePin(page, route).click();
    const payForFord = async () => {
      await select("ford");
      await play("Ask for passage");
      await play("Pay 1 coin and deliver");
    };
    await play("Play solo");
    assert.equal(await text(page, "#turn"), "Round 1 of 4 · Player C");

    let winner;
    let verdict;
    let scores;
    if (opening === "pay") {
      await payForFord();
      assert.deepEqual((await totals(page)).C, [1, 2, 3]);
      await payForFord();
      for (const route of ["ford", "ferry"]) {
        await select(route);
        await play("Ask for passage");
        assert.match(await text(page, "#update"), /A refused passage/);
      }
      await select("road");
      await play("Start delivery");
      await select("road");
      await play("Finish delivery");
      winner = "Rival A wins";
      verdict = "Tied on deliveries; won with 5 coins.";
      scores = { A: [3, 5, 0], B: [2, 3, 1], C: [3, 1, 3] };
    } else {
      await select("ford");
      await play("Contest crossing");
      await play("Spend 3 strength");
      assert.deepEqual((await totals(page)).C, [0, 3, 0]);
      for (let turn = 0; turn < 2; turn += 1) {
        await select("ford");
        await play("Deliver");
      }
      await play("Spend 0 strength");
      await play("Recruit (+2 strength)");
      winner = "You win · Player C";
      verdict = "Tied on deliveries and coins. Turn order breaks the tie: C, A, B.";
      scores = { A: [2, 3, 1], B: [2, 3, 2], C: [2, 3, 2] };
    }

    await page.getByRole("heading", { name: winner, exact: true }).waitFor();
    assert.equal(await text(page, "#turn"), "Match over · 12 turns");
    assert.equal(await text(page, "#prompt"), verdict);
    assert.deepEqual(await totals(page), scores);
    const rolls = await page.locator('#history-entries li[data-event="rolled"]').allTextContents();
    assert.deepEqual(rolls.map((row) => Number(row.match(/rolled ([1-6])\./)?.[1])), soloPlaytestRolls);
  });
}

test("match history keeps public actions in order through the result and clears for a new match", async (t) => {
  const page = await openMatch(t, [6, 6, ...Array(11).fill(3), 6, 6], { width: 1334, height: 595 });
  const panel = page.getByRole("complementary", { name: "Match history" });
  const list = page.locator("#history-entries");
  await click(page, "3 players on one device");
  await panel.waitFor({ timeout: 1000 });
  assert.equal(await panel.getByText("Moves and tide rolls will appear here.").isVisible(), true);
  const dock = await page.locator(".command").boundingBox();
  const bounds = await panel.boundingBox();
  assert.ok(bounds.x > dock.x + dock.width && bounds.x + bounds.width <= 1334 && bounds.y + bounds.height <= 595);
  await routePin(page, "ferry").click();
  await click(page, "Ask for passage");
  assert.deepEqual(await historyEvents(page), []);
  await click(page, "Let them pass for free");
  await click(page, "Deliver");

  const expected = [["quote", "B"], ["delivery", "C"]];
  for (let turn = 1; turn < 12; turn += 1) {
    const seat = ["C", "A", "B"][turn % 3];
    await click(page, "Roll tide for " + seat);
    await click(page, "Recruit (+2 strength)");
    expected.push(["rolled", seat], ["recruit", seat]);
    if (turn === 5) {
      assert.ok(await list.evaluate((el) => el.scrollTop > 0 && el.scrollHeight > el.clientHeight));
      await list.evaluate((el) => { el.scrollTop = 0; });
    }
    if (turn === 6) assert.equal(await list.evaluate((el) => el.scrollTop), 0);
  }
  await page.getByRole("heading", { name: "Player C wins", exact: true }).waitFor();
  assert.deepEqual(await historyEvents(page), expected);
  assert.match(await historyRows(page).first().textContent(), /Round 1.*B offered free passage/);
  assert.match(await historyRows(page).last().textContent(), /Round 4.*B recruited: \+2 strength/);
  await changeLanguage(page, "es");
  assert.match(await historyRows(page).nth(1).textContent(), /Ronda 1.*C entregó por el Transbordador del Puerto: \+1 Entrega/);
  assert.deepEqual(await historyEvents(page), expected);

  await page.setViewportSize({ width: 360, height: 640 });
  const mobile = await page.getByRole("complementary", { name: "Historial de la partida" }).boundingBox();
  const stage = await page.locator(".tabletop").boundingBox();
  assert.ok(mobile.y >= stage.y + stage.height && mobile.x >= 0 && mobile.x + mobile.width <= 360);
  await click(page, "Nueva partida");
  assert.equal(await page.locator("#match-history").isVisible(), false);
  await click(page, "3 jugadores en un dispositivo");
  await click(page, "Iniciar nueva partida");
  assert.deepEqual(await historyEvents(page), []);
});

test("skipping a solo sequence records every action exactly once without exposing later steps early", async (t) => {
  const page = await openMatch(t, [6, 6, 3, 3, 3], undefined, "no-preference");
  await click(page, "Play solo");
  await click(page, "Recruit (+2 strength)");
  await motionStep(page, "recruit");
  assert.deepEqual(await historyEvents(page), [["recruit", "C"]]);
  await click(page, "Skip animation");
  const expected = [
    ["recruit", "C"], ["rolled", "A"], ["delivery", "A"], ["rolled", "B"], ["delivery", "B"],
  ];
  assert.deepEqual(await historyEvents(page), expected);
  assert.match(await historyRows(page).nth(1).textContent(), /A rolled 3\. Middle tide/);
  await click(page, "Roll tide for C");
  await click(page, "Skip animation");
  await routePin(page, "road").click();
  assert.deepEqual(await historyEvents(page), [...expected, ["rolled", "C"]]);
});

test("each seat shares one color across its card, base, turn and animation", async (t) => {
  const page = await openMatch(t, [6, 6, 3, 3], { width: 360, height: 640 }, "no-preference");
  await click(page, "3 players on one device");
  const accents = [];
  for (const seat of ["C", "A", "B"]) {
    if (seat !== "C") {
      await click(page, "Roll tide for " + seat);
      await finishMotion(await motionStep(page, "rolled"));
    }
    await click(page, "Recruit (+2 strength)");
    const step = await motionStep(page, "recruit");
    const colors = await step.locator('[data-effect="reinforce"]').evaluate((piece, id) => {
      const style = (selector) => getComputedStyle(document.querySelector(selector));
      const card = style('#crew [data-seat="' + id + '"] h3').color;
      const base = style("#base-" + id).stroke;
      const turn = style("#turn [data-seat]").color;
      const token = getComputedStyle(piece).backgroundColor;
      return { card, base, turn, token, letter: piece.querySelector(".motion-seat")?.textContent };
    }, seat);
    assert.deepEqual(colors, { card: colors.card, base: colors.card, turn: colors.card, token: colors.card, letter: seat });
    accents.push(colors.card);
    await finishMotion(step);
  }
  assert.equal(new Set(accents).size, 3);
});

test("recruitment names the gained strength in both languages without replaying the cue", async (t) => {
  const page = await openMatch(t, [6, 6], { width: 320, height: 640 }, "no-preference");
  await click(page, "3 players on one device");
  await click(page, "Recruit (+2 strength)");
  const step = await motionStep(page, "recruit");
  const label = step.locator('[data-effect="reinforce"] .motion-label');
  assert.equal(await label.textContent({ timeout: 700 }), "+2 strength");
  const sizes = await label.evaluate((copy) => {
    window.recruitCue = copy;
    const [animation] = copy.parentElement.getAnimations();
    animation.pause();
    animation.currentTime = animation.effect.getTiming().delay + 300;
    return {
      text: parseFloat(getComputedStyle(copy).fontSize),
      icon: copy.parentElement.querySelector(".motion-seat").getBoundingClientRect().height,
    };
  });
  assert.ok(sizes.text >= 17 && sizes.icon >= 23, `Readable badge text and icon: ${JSON.stringify(sizes)}`);
  await changeLanguage(page, "es");
  assert.equal(await label.textContent(), "+2 fuerza");
  assert.equal(await label.evaluate((copy) => {
    const bounds = copy.parentElement.getBoundingClientRect();
    const base = document.querySelector("#base-C").getBoundingClientRect();
    const gap = bounds.left - base.right;
    return copy === window.recruitCue && bounds.right <= innerWidth && gap >= 4 && gap <= 18;
  }), true, "The updated cue stays alongside the player's base on the narrow board");
  await click(page, "Omitir animación");
  assert.deepEqual((await totals(page)).C, [0, 3, 5]);
});

test("the next seat and resolved tide are announced with CSS motion", async (t) => {
  const page = await openMatch(t, [6, 6, 5], undefined, "no-preference");
  await click(page, "3 players on one device");
  await click(page, "Recruit (+2 strength)");
  await finishMotion(await motionStep(page, "recruit"));
  await page.getByRole("button", { name: "Roll tide for A" }).waitFor();
  const turn = page.locator("#turn .turn-arrived");
  assert.match(await turn.textContent({ timeout: 500 }), /Player A/);
  assert.equal(await turn.evaluate((label) => getComputedStyle(label).animationName), "turn-handoff");

  await click(page, "Roll tide for A");
  const tide = await motionStep(page, "rolled");
  const effects = tide.locator("[data-effect]");
  assert.deepEqual(await effects.evaluateAll((pieces) => pieces.map((piece) => [
    piece.dataset.effect, piece.getAnimations().some((motion) => motion instanceof CSSAnimation),
  ])), [["wave", true], ["die", true], ["gate-closed", true]]);
  assert.equal(await tide.locator('[data-effect="die"] .motion-label').count(), 0);
  const timings = await tide.evaluate((layer) => {
    const getTiming = (selector) => layer.querySelector(selector).getAnimations()[0].effect.getTiming();
    return [getTiming(".motion-die-cube").duration, getTiming('[data-effect="wave"]').delay,
      getTiming('[data-effect="gate-closed"]').delay];
  });
  assert.ok(timings[0] > 0);
  assert.deepEqual(timings.slice(1), [timings[0], timings[0]]);
  assert.equal(await tide.locator('[data-effect="gate-closed"] .motion-label').textContent(), "Closed");
  assert.equal(await text(page, "#update"), "");
  assert.deepEqual(await historyEvents(page), [["recruit", "C"]]);
  await page.getByRole("button", { name: "Recruit (+2 strength)" }).waitFor();
  assert.equal(await text(page, "#update"), "Rolled 5. High tide.");
  assert.deepEqual(await historyEvents(page), [["recruit", "C"], ["rolled", "A"]]);
  assert.equal(await text(page, "#tide"), "High tide");
  assert.equal(await page.locator("#track-ford").evaluate((track) => track.classList.contains("closed")), true);
});

async function assertTideThrows(t, results, { origin, reducedMotion, viewport = { width: 320, height: 640 } }) {
  for (const result of results) {
    const page = await openMatch(t, [6, 6, result], viewport, reducedMotion, { origin });
    try {
      assert.equal(await page.evaluate(() => matchMedia("(prefers-reduced-motion: reduce)").matches),
        reducedMotion === "reduce");
      await click(page, "3 players on one device");
      await click(page, "Recruit (+2 strength)");
      await finishMotion(await motionStep(page, "recruit"));
      await click(page, "Roll tide for A");
      const effect = (await motionStep(page, "rolled")).locator('[data-effect="die"]');
      const die = effect.locator(".motion-die-cube");
      assert.equal(await die.count(), 1);
      assert.equal(await effect.locator(".motion-die-flight").count(), 1);
      const pose = await effect.evaluate((piece) => {
        const cube = piece.querySelector(".motion-die-cube");
        const flight = piece.querySelector(".motion-die-flight");
        const hop = piece.querySelector(".motion-die-hop");
        const number = piece.querySelector(".motion-die-result");
        const faces = [...cube.children];
        const animations = [cube, flight, hop, number].map((element) => element.getAnimations()[0]);
        if (animations.some((animation) => !animation)) {
          return { animations: animations.map((animation) => animation?.animationName ?? "none") };
        }
        const matrix = (element) => new DOMMatrix(getComputedStyle(element).transform);
        const sample = (progress) => {
          for (const animation of animations) {
            animation.pause();
            animation.currentTime = animation.effect.getTiming().duration * progress;
          }
          return {
            spin: matrix(cube).toString(),
            x: matrix(flight).m41,
            y: matrix(hop).m42,
            numeral: Number(getComputedStyle(number).opacity),
          };
        };
        const [start, lift, hit, rebound, hitAgain, lastBounce, moving, landed] =
          [0, .16, .47, .61, .77, .88, .96, 1].map(sample);
        const settled = matrix(cube);
        const front = faces.filter((face) => settled.multiply(new DOMMatrix(getComputedStyle(face).transform)).m33 > .999);
        const box = cube.getBoundingClientRect();
        const coversRoute = front.some((face) => {
          const visible = face.getBoundingClientRect();
          return [...document.querySelectorAll("#map-routes button")].some((button) => {
            const route = button.getBoundingClientRect();
            return visible.left < route.right && visible.right > route.left &&
              visible.top < route.bottom && visible.bottom > route.top;
          });
        });
        return {
          style: getComputedStyle(cube).transformStyle,
          tumbles: start.spin !== lift.spin && lift.spin !== landed.spin,
          travels: landed.x - start.x > 35 && lift.x > start.x && landed.x > lift.x,
          bounces: lift.y < rebound.y && rebound.y < lastBounce.y && lastBounce.y < landed.y &&
            Math.abs(hit.y - landed.y) < 1 && Math.abs(hitAgain.y - landed.y) < 1,
          hiddenWhileMoving: moving.numeral === 0,
          landedNumber: landed.numeral === 1 ? number.textContent : null,
          pips: faces.map((face) => face.children.length),
          front: front.map((face) => face.children.length),
          insideViewport: box.left >= 0 && box.right <= innerWidth && box.top >= 0 && box.bottom <= innerHeight,
          coversRoute,
        };
      });
      assert.deepEqual(pose, { style: "preserve-3d", tumbles: true, travels: true, bounces: true,
        hiddenWhileMoving: true, landedNumber: String(result), pips: [1, 2, 3, 4, 5, 6],
        front: [result], insideViewport: true, coversRoute: false });
      await click(page, "Skip animation");
      assert.equal(await die.count(), 0);
      assert.deepEqual(await historyEvents(page), [["recruit", "C"], ["rolled", "A"]]);
      assert.match(await historyRows(page).last().textContent(), new RegExp("A rolled " + result + "\\b"));
    } finally {
      await page.close();
    }
  }
}

test("the 3D tide die travels, bounces and reveals every seeded result at rest", (t) =>
  assertTideThrows(t, [1, 2, 3, 4, 5, 6], { origin: server.origin, reducedMotion: "no-preference" }));

test("the opted-in tide die preview throws in 3D with reduced motion requested", async (t) => {
  const tempRoot = await realpath(tmpdir());
  const output = await mkdtempDisposable(join(tempRoot, "riskon-tide-preview-test-"));
  assert.equal(dirname(await realpath(output.path)), tempRoot);
  try {
    const { build } = await import("vite");
    await build({ mode: "tide-die-preview", logLevel: "silent", build: { outDir: output.path, emptyOutDir: false } });
    const preview = await serveStatic({ "/": output.path });
    try {
      await assertTideThrows(t, [5], { origin: preview.origin, reducedMotion: "reduce", viewport: { width: 1280, height: 720 } });
    } finally {
      await preview.close();
    }
  } finally {
    await output.remove();
  }
});

test("the detour token follows the actual SVG route to its midpoint on mobile", async (t) => {
  const page = await openMatch(t, [6, 6, 5], { width: 360, height: 640 }, "no-preference");
  await click(page, "3 players on one device");
  await routePin(page, "road").click();
  await click(page, "Start delivery");
  const step = await motionStep(page, "detour");
  const cargoPiece = step.locator('[data-effect="cargo"]');
  assert.equal(await cargo(page, "C"), "No cargo");
  assert.match(await text(page, "#update"), /No delivery yet/);
  assert.equal(await step.locator('[data-effect="waypoint"] .motion-label').textContent({ timeout: 700 }), "In transit");
  const trace = await cargoPiece.evaluate(async (piece) => {
    const track = document.querySelector("#track-road");
    const toMap = track.getScreenCTM().inverse();
    const half = track.getTotalLength() / 2;
    const end = track.getPointAtLength(half);
    const line = Array.from({ length: Math.ceil(half) + 1 }, (_, i) => track.getPointAtLength(Math.min(i, half)));
    const direct = Boolean(piece.style.transform);
    const points = [];
    const started = performance.now();
    while (piece.isConnected && performance.now() - started < 2400) {
      const { x, y, width, height } = piece.getBoundingClientRect();
      points.push(new DOMPoint(x + width / 2, y + height / 2).matrixTransform(toMap));
      await new Promise((resolve) => requestAnimationFrame(resolve));
    }
    const onRoad = points.filter((p) => p.x >= 153);
    return {
      direct,
      travel: points.at(-1).x - points[0].x,
      nearRoute: onRoad.every((p) => line.some((q) => Math.hypot(p.x - q.x, p.y - q.y) < 2)),
      endError: Math.hypot(points.at(-1).x - end.x, points.at(-1).y - end.y),
    };
  });
  assert.equal(trace.direct, true, "Token coordinates are updated outside its CSS fade");
  assert.ok(trace.travel > 65 && trace.nearRoute && trace.endError < 2, JSON.stringify(trace));
  await page.getByRole("button", { name: "Roll tide for A" }).waitFor();
  assert.equal(await cargo(page, "C"), "In transit");
  assert.equal((await totals(page)).C[0], 0);
});

test("the trip to Market runs by default even when the browser requests reduced motion", async (t) => {
  const page = await openMatch(t, [6, 6, 3, 5], { width: 360, height: 640 }, "reduce");
  assert.equal(await page.getByRole("checkbox", { name: "Enable animations" }).count(), 0);
  assert.equal(await page.evaluate(() => matchMedia("(prefers-reduced-motion: reduce)").matches), true);
  await click(page, "3 players on one device");
  await click(page, "Recruit (+2 strength)");
  await finishMotion(await motionStep(page, "recruit"));
  await click(page, "Roll tide for A");
  await finishMotion(await motionStep(page, "rolled"));
  await routePin(page, "ford").click();

  // Anchor the journey to the action, not to when the browser probe starts sampling it.
  await page.locator("#controls").evaluate((controls) =>
    controls.addEventListener("click", () => performance.mark("test:delivery-click"), { capture: true, once: true }));
  await click(page, "Deliver");
  const delivery = await motionStep(page, "delivery");
  assert.equal((await totals(page)).A[0], 0);
  const reward = delivery.locator('[data-effect="reward"]');
  const timing = await reward.evaluate((piece) => {
    const [animation] = piece.getAnimations();
    const { delay, duration } = animation.effect.getTiming();
    const originalTime = animation.currentTime;
    animation.currentTime = delay + duration * .13;
    const first = Number(getComputedStyle(piece).opacity);
    animation.currentTime = delay + duration * .87;
    const last = Number(getComputedStyle(piece).opacity);
    animation.currentTime = originalTime;
    return { hold: duration * .74, first, last };
  });
  assert.ok(timing.hold >= 1000 && timing.first >= .95 && timing.last >= .95, JSON.stringify(timing));
  assert.equal(await reward.locator(".motion-label").textContent({ timeout: 700 }), "+1 Delivery");
  const journey = await delivery.locator('[data-effect="cargo"]').evaluate(async (piece) => {
    const route = document.querySelector("#track-ford");
    const market = route.getPointAtLength(route.getTotalLength()).matrixTransform(route.getScreenCTM());
    const box = piece.getBoundingClientRect();
    const start = box.x + box.width / 2;
    const started = performance.getEntriesByName("test:delivery-click", "mark")[0].startTime;
    let arrived;
    let end = start;
    while (piece.isConnected) {
      const next = piece.getBoundingClientRect();
      end = next.x + next.width / 2;
      if (arrived === undefined && Math.abs(end - market.x) < 2) arrived = performance.now() - started;
      await new Promise((resolve) => requestAnimationFrame(resolve));
    }
    return [end - start, Math.abs(end - market.x), arrived];
  });
  assert.ok(journey[0] > 60 && journey[1] < 2 && journey[2] > 830, JSON.stringify(journey));
  assert.equal((await totals(page)).A[0], 1);
  assert.deepEqual((await totals(page)).C, [0, 3, 5]);

  await click(page, "Roll tide for B");
  const tide = await motionStep(page, "rolled");
  const stillDie = await tide.locator(".motion-die-cube").evaluate((cube) => {
    const settled = new DOMMatrix(getComputedStyle(cube).transform);
    const front = [...cube.children].filter((face) =>
      settled.multiply(new DOMMatrix(getComputedStyle(face).transform)).m33 > .999);
    const piece = cube.closest('[data-effect="die"]');
    const moving = [...piece.querySelectorAll(".motion-die-cube, .motion-die-flight, .motion-die-hop")]
      .reduce((amount, part) => amount + part.getAnimations().length, 0);
    return { moving, pips: front.map((face) => face.children.length),
      result: piece.querySelector(".motion-die-result").textContent };
  }, undefined, { timeout: 700 });
  assert.deepEqual(stillDie, { moving: 0, pips: [5], result: "5" });
  const cue = await tide.locator('[data-effect="wave"]').evaluate((wave) => {
    const [signal] = wave.getAnimations();
    signal.pause();
    signal.currentTime = 160;
    const first = getComputedStyle(wave).transform;
    signal.currentTime = 420;
    return { name: signal.animationName, moves: first !== getComputedStyle(wave).transform };
  });
  assert.deepEqual(cue, { name: "board-cue-fade", moves: false });
  await click(page, "Skip animation");
  assert.equal(await page.locator("#turn-motion[data-event]").count(), 0);
  assert.equal(await text(page, "#tide"), "High tide");
  await page.getByRole("button", { name: "Recruit (+2 strength)", exact: true }).waitFor();
});

test("turn playback waits for contest reveal and keeps the same effect across language and skip", async (t) => {
  const page = await openMatch(t, [6, 6, 3], undefined, "no-preference");
  await click(page, "3 players on one device");
  await routePin(page, "ford").click();
  await click(page, "Contest crossing");
  await click(page, "Continue as C");
  await click(page, "Spend 3 strength");
  await click(page, "Continue as A");
  await click(page, "Spend 2 strength");
  assert.equal(await page.locator("#turn-motion[data-event]").count(), 0);
  assert.deepEqual(await historyEvents(page), []);
  assert.doesNotMatch(await page.locator("body").ariaSnapshot(), /spent 3|spent 2/);
  const before = await totals(page);

  await click(page, "Reveal both choices");
  const contest = await motionStep(page, "contest");
  assert.deepEqual(await historyEvents(page), [["contest", "C"]]);
  assert.equal(await contest.locator('[data-effect="challenger"]').count(), 2);
  assert.deepEqual(await contest.locator('[data-effect="challenger"] .motion-label').allTextContents(), ["Attack: 3", "Defense: 2"]);
  await contest.evaluate((layer) => {
    window.observedMotion = layer.getAnimations({ subtree: true });
    window.observedMotion.forEach((animation) => animation.pause());
  });
  assert.deepEqual(await totals(page), before);
  await changeLanguage(page, "es");
  assert.match(await text(page, "#update"), /C gastó 3 de fuerza; A gastó 2/);
  assert.deepEqual(await contest.locator('[data-effect="challenger"] .motion-label').allTextContents(), ["Ataque: 3", "Defensa: 2"]);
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
  assert.deepEqual(transition, ["Omitir animación", true, "Tirar el dado de marea (A)"]);
  assert.equal(await routePin(page, "ford").innerText().then((status) => status.includes("Jugador C")), true);
  assert.deepEqual(await totals(page), { C: [0, 3, 0], A: [0, 3, 1], B: [0, 3, 3] });
  const tide = await motionStep(page, "rolled");
  assert.deepEqual(await historyEvents(page), [["contest", "C"]]);
  assert.equal(await text(page, "#update"), "");
  assert.equal(await tide.evaluate((layer) => layer.getAnimations({ subtree: true }).length > 0), true);
  await click(page, "Omitir animación");
  assert.deepEqual(await historyEvents(page), [["contest", "C"], ["rolled", "A"]]);
  assert.equal(await text(page, "#update"), "Salió 3. Marea media.");
});

test("turn playback shows both solo rivals in order before returning to the human", async (t) => {
  const page = await openMatch(t, [6, 6, 3, 3, 3], undefined, "no-preference");
  await click(page, "Play solo");
  await click(page, "Recruit (+2 strength)");
  for (const [type, seat, phrase] of [
    ["recruit", "C", /C recruited/], ["rolled", "A", /^$/],
    ["delivery", "A", /A delivered/], ["rolled", "B", /^$/],
    ["delivery", "B", /B delivered/], ["rolled", "C", /^$/],
  ]) {
    if (type === "rolled" && seat === "C") await click(page, "Roll tide for C");
    const step = await motionStep(page, type);
    assert.match(await text(page, "#turn"), new RegExp("Player " + seat));
    assert.match(await text(page, "#update"), phrase);
    if (type === "rolled") assert.equal(await step.locator(".motion-die-cube").count(), 1);
    assert.equal(await routePin(page, "road").isDisabled(), true);
    assert.equal(await page.getByRole("button", { name: "Recruit (+2 strength)", exact: true }).count(), 0);
    if (type === "rolled" && seat === "C") {
      await page.emulateMedia({ reducedMotion: "reduce" });
    } else {
      await finishMotion(step);
    }
  }
  await page.getByRole("button", { name: "Recruit (+2 strength)", exact: true }).waitFor();
  assert.equal(await text(page, "#turn"), "Round 2 of 4 · Player C");
  assert.deepEqual(await totals(page), { C: [0, 3, 5], A: [1, 3, 3], B: [1, 3, 3] });
  assert.equal(await page.locator("#turn-motion[data-event]").count(), 0);
});

test("the victory seal plays by default after the last action without replay on a locale change", async (t) => {
  const page = await openMatch(t, [6, 6, ...Array(11).fill(3)], { width: 360, height: 640 }, "reduce");
  await click(page, "3 players on one device");
  for (let turn = 0; turn < 12; turn += 1) {
    if (turn) {
      await click(page, "Roll tide for " + ["C", "A", "B"][turn % 3]);
      await finishMotion(await motionStep(page, "rolled"));
    }
    await click(page, "Recruit (+2 strength)");
    const recruit = await motionStep(page, "recruit");
    if (turn < 11) await finishMotion(recruit);
  }
  assert.equal(await page.locator("#crew [data-winner]").count(), 0);
  const stamp = page.locator("#victory-stamp");
  assert.equal(await stamp.isVisible(), false);
  assert.equal((await totals(page)).B[2], 9);
  await page.getByRole("heading", { name: "Player C wins", exact: true }).waitFor();
  await assertOutcomeInBoard(page);
  assert.equal(await text(page, "#turn"), "Match over · 12 turns");
  assert.deepEqual(await totals(page), { C: [0, 3, 11], A: [0, 3, 11], B: [0, 3, 11] });

  const illustration = stamp.locator("svg");
  await illustration.waitFor({ timeout: 2000 });
  const frame = await illustration.evaluate((svg) => {
    window.resultIllustration = svg;
    return {
      markup: svg.innerHTML,
      transforms: [...svg.querySelectorAll("[transform]")].map((element) => element.getAttribute("transform")),
    };
  });
  await page.waitForFunction((before) => window.resultIllustration.innerHTML !== before, frame.markup);
  assert.deepEqual(await illustration.evaluate((svg) =>
    [...svg.querySelectorAll("[transform]")].map((element) => element.getAttribute("transform"))), frame.transforms);
  await changeLanguage(page, "es");
  assert.equal(await illustration.evaluate((svg) => svg === window.resultIllustration), true);

  await click(page, "Nueva partida");
  await illustration.waitFor({ state: "detached" });
  assert.equal(await stamp.isVisible(), false);
});

const recoveryKey = "riskon.local-match";
const savedMatch = (page) => page.evaluate((key) => localStorage.getItem(key), recoveryKey);
const drawsUsed = (page) => page.evaluate(() => Number(sessionStorage.getItem("test-draws-used")));
const publicCheckpoint = async (page) => ({
  turn: await text(page, "#turn"),
  tide: await text(page, "#tide"),
  totals: await totals(page),
  history: await historyRows(page).allTextContents(),
});

test("local recovery: shared play restores a toll and a resolved tide, then completes all 12 turns", async (t) => {
  const page = await openMatch(t, [6, 6, 5, ...Array(10).fill(3)], undefined, undefined, { keepDrawsOnReload: true });
  await click(page, "3 players on one device");
  await routePin(page, "ford").click();
  await click(page, "Ask for passage");
  await click(page, "Charge 1 coin");
  const quoted = await publicCheckpoint(page);
  const quotedSave = await savedMatch(page);
  await page.reload();
  await click(page, "Continue");
  assert.equal(await savedMatch(page), quotedSave, "reading a confirmed checkpoint must not rewrite it");
  assert.deepEqual(await publicCheckpoint(page), quoted);
  assert.equal(await drawsUsed(page), 2, "resume must not redraw seats");
  await routePin(page, "ford").click();
  assert.equal(await page.getByRole("button", { name: "Ask for passage", exact: true }).count(), 0);
  await click(page, "Pay 1 coin and deliver");
  await click(page, "Roll tide for A");
  const rolled = await publicCheckpoint(page);
  assert.equal(rolled.tide, "High tide");
  assert.deepEqual(rolled.totals, { C: [1, 2, 3], A: [0, 4, 3], B: [0, 3, 3] });
  assert.match(rolled.history.at(-1), /A rolled 5/);
  await page.reload();
  await click(page, "Continue");
  assert.deepEqual(await publicCheckpoint(page), rolled);
  assert.equal(await drawsUsed(page), 3, "resume must not reroll A's confirmed tide");
  assert.equal(await page.locator("[data-tide-roll]").count(), 0);

  const expected = [["quote", "A"], ["delivery", "C"], ["rolled", "A"]];
  for (let turn = 1; turn < 12; turn += 1) {
    const seat = ["C", "A", "B"][turn % 3];
    if (turn > 1) {
      await click(page, "Roll tide for " + seat);
      expected.push(["rolled", seat]);
    }
    await click(page, "Recruit (+2 strength)");
    expected.push(["recruit", seat]);
  }
  await page.getByRole("heading", { name: "Player C wins", exact: true }).waitFor();
  assert.equal(await text(page, "#turn"), "Match over · 12 turns");
  assert.deepEqual(await historyEvents(page), expected);
  assert.equal(await drawsUsed(page), 13);
  const finished = await publicCheckpoint(page);
  await page.reload();
  await click(page, "Continue");
  assert.deepEqual(await publicCheckpoint(page), finished);
  assert.equal(await page.getByRole("heading", { name: "Player C wins", exact: true }).isVisible(), true);
  assert.equal(await drawsUsed(page), 13);
});

test("local recovery: solo restores standings, history and the human seat in Spanish and finishes", async (t) => {
  const page = await openMatch(t, [3, 4, ...Array(11).fill(3)], undefined, undefined, {
    autoRollSolo: false, keepDrawsOnReload: true,
  });
  await click(page, "Play solo");
  await routePin(page, "ford").click();
  await click(page, "Ask for passage");
  await click(page, "Pay 1 coin and deliver");
  await click(page, "Roll tide for C");
  await changeLanguage(page, "es");
  const before = await publicCheckpoint(page);
  await page.reload();
  await changeLanguage(page, "es");
  await click(page, "Continuar");
  assert.deepEqual(await publicCheckpoint(page), before);
  assert.equal(await page.locator("#crew [data-player=you]").getAttribute("data-seat"), "C");
  assert.equal(await drawsUsed(page), 5, "resolved rival turns and the human roll must not run again");

  for (let round = 2; round <= 4; round += 1) {
    if (round > 2) await click(page, "Tirar el dado de marea (C)");
    await click(page, "Reclutar (+2 de fuerza)");
  }
  await page.getByRole("heading", { name: "Gana el rival A", exact: true }).waitFor();
  assert.equal(await text(page, "#turn"), "Fin de partida · 12 turnos");
  assert.deepEqual(await totals(page), { C: [1, 2, 9], A: [4, 4, 3], B: [4, 3, 3] });
  const expected = [["quote", "A"], ["delivery", "C"]];
  for (let turn = 1; turn < 12; turn += 1) {
    const seat = ["C", "A", "B"][turn % 3];
    expected.push(["rolled", seat], [seat === "C" ? "recruit" : "delivery", seat]);
  }
  assert.deepEqual(await historyEvents(page), expected);
  assert.equal(await drawsUsed(page), 13);
});

test("local recovery: a shared contest discards unrevealed bids but keeps the public reveal even during playback", async (t) => {
  const page = await openMatch(t, [6, 6, 3], undefined, "no-preference", { keepDrawsOnReload: true });
  const contest = async (attack, defense) => {
    await routePin(page, "ford").click();
    await click(page, "Contest crossing");
    await click(page, "Continue as C");
    await click(page, "Spend " + attack + " strength");
    await click(page, "Continue as A");
    await click(page, "Spend " + defense + " strength");
  };
  await click(page, "3 players on one device");
  const safe = await savedMatch(page);
  assert.deepEqual(Object.keys(JSON.parse(safe).payload).sort(), ["checkpoint", "history", "mode", "seats"]);
  await contest(3, 2);
  assert.equal(await savedMatch(page), safe, "neither private choice may reach storage");
  assert.deepEqual(await historyEvents(page), []);
  await page.reload();
  await click(page, "Continue");
  assert.equal(await savedMatch(page), safe);
  assert.equal(await page.getByRole("button", { name: "Reveal both choices" }).count(), 0);
  assert.deepEqual(await totals(page), { C: [0, 3, 3], A: [0, 3, 3], B: [0, 3, 3] });
  assert.deepEqual(await historyEvents(page), []);

  await contest(1, 0);
  await click(page, "Reveal both choices");
  await motionStep(page, "contest");
  await page.reload();
  await click(page, "Continue");
  assert.equal(await page.locator("#turn-motion[data-event]").count(), 0);
  assert.deepEqual(await historyEvents(page), [["contest", "C"]]);
  assert.match(await historyRows(page).first().textContent(), /C spent 1 strength; A spent 0/);
  assert.deepEqual(await totals(page), { C: [0, 3, 2], A: [0, 3, 3], B: [0, 3, 3] });
  assert.equal(await page.getByRole("button", { name: "Roll tide for A" }).isVisible(), true);
  assert.equal(await drawsUsed(page), 2);
});

test("local recovery: restores a solo defense prompt without storing the rival bid or repeating its roll", async (t) => {
  const page = await openMatch(t, [1, 4, 3, 3, 3, 5, 3], undefined, undefined, { keepDrawsOnReload: true });
  await click(page, "Play solo");
  await routePin(page, "ferry").click();
  await click(page, "Deliver");
  assert.equal(await text(page, "#command-title"), "Defend Harbor Ferry");
  const before = await publicCheckpoint(page);
  const safe = await savedMatch(page);
  await page.reload();
  await click(page, "Continue");
  assert.ok(safe, "public turns are saved before the rival asks for defense");
  assert.doesNotMatch(safe, /"(attack|defense|pendingDefense)"\s*:/);
  assert.equal(await savedMatch(page), safe);
  assert.deepEqual(await publicCheckpoint(page), before);
  assert.equal(await text(page, "#command-title"), "Defend Harbor Ferry");
  assert.equal(await drawsUsed(page), 6);
  await click(page, "Spend 1 strength");
  assert.deepEqual((await historyEvents(page)).slice(before.history.length), [["contest", "A"], ["rolled", "B"]]);
  assert.equal(await drawsUsed(page), 7);
});

test("local recovery: replacing a valid save requires confirmation in either language", async (t) => {
  const page = await openMatch(t, [6, 6, 3, 4], undefined, undefined, { keepDrawsOnReload: true });
  await click(page, "3 players on one device");
  await click(page, "Recruit (+2 strength)");
  const saved = await savedMatch(page);
  await page.reload();
  await click(page, "Play solo");
  const alert = page.getByRole("dialog", { name: "Start a new match?" });
  assert.equal(await alert.isVisible(), true);
  assert.equal(await page.locator(":focus").textContent(), "Cancel");
  await page.keyboard.press("Escape");
  await alert.waitFor({ state: "hidden" });
  assert.equal(await page.locator(":focus").textContent(), "Play solo");
  assert.equal(await savedMatch(page), saved);
  assert.equal(await drawsUsed(page), 2);

  await changeLanguage(page, "es");
  await click(page, "Jugar solo");
  const aviso = page.getByRole("dialog", { name: "¿Iniciar una partida nueva?" });
  assert.equal(await aviso.isVisible(), true);
  await click(page, "Cancelar");
  assert.equal(await savedMatch(page), saved);
  await click(page, "Jugar solo");
  await click(page, "Iniciar nueva partida");
  await page.locator("#crew [data-player=you]").waitFor();
  assert.notEqual(await savedMatch(page), saved);
  assert.deepEqual(await historyEvents(page), []);
  assert.equal(await drawsUsed(page), 4);
});

test("local recovery: an invalid save does not block a fresh playable match", async (t) => {
  const page = await openMatch(t, [6, 6, 6, 6], undefined, undefined, { keepDrawsOnReload: true });
  await page.evaluate((key) => localStorage.setItem(key, "{invalid"), recoveryKey);
  await page.reload();
  assert.equal(await page.getByRole("button", { name: "Continue", exact: true }).count(), 0);
  await click(page, "3 players on one device");
  assert.equal(await page.getByRole("dialog").count(), 0);
  await click(page, "Recruit (+2 strength)");
  await page.reload();
  await click(page, "Continue");
  assert.deepEqual(await historyEvents(page), [["recruit", "C"]]);
  assert.deepEqual((await totals(page)).C, [0, 3, 5]);
  assert.equal(await page.getByRole("button", { name: "Roll tide for A" }).isVisible(), true);
  assert.equal(await drawsUsed(page), 2);

  // Even well-formed JSON above the slot size bound must be ignored.
  const oversized = (await savedMatch(page)).padEnd(17_000);
  await page.evaluate(({ key, raw }) => localStorage.setItem(key, raw), { key: recoveryKey, raw: oversized });
  await page.reload();
  assert.equal(await page.getByRole("button", { name: "Continue", exact: true }).count(), 0);
  await click(page, "3 players on one device");
  assert.equal(await page.getByRole("dialog").count(), 0);
  assert.deepEqual(await historyEvents(page), []);
  assert.equal(await drawsUsed(page), 4);
});
