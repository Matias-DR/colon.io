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

async function openMatch(t, draws) {
  const page = await browser.newPage();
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
      const values = sequence.values();
      Math.random = () => {
        const { value, done } = values.next();
        if (done) throw new Error("Unexpected seat draw or tide roll");
        return (value - 0.5) / 6;
      };
    }, draws);
  }
  await page.goto(server.origin);
  return page;
}

const click = (page, name) => page.getByRole("button", { name, exact: true }).click();
const text = (page, selector) => page.locator(selector).textContent();
const totals = (page) => page.locator("#totals tr").allTextContents();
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
  await page.locator("summary").click();
  await changeLanguage(page, "es");
  assert.equal(await page.title(), "Colon.io — Prueba de juego en el estuario");
  assert.equal(await page.getByRole("combobox", { name: "Idioma" }).count(), 1);
  assert.equal(await text(page, "#command-title"), "Sorteo de puestos");
  assert.match(await text(page, "#map-title"), /Vado de Piedra/);
  assert.match(await text(page, ".chart-labels"), /MERCADO/);
  assert.match(await text(page, "caption"), /contratos/);
  assert.equal(await text(page, "summary"), "Cómo jugar");
  assert.equal(await page.locator("details").getAttribute("open"), "");
  assert.equal(await page.getByRole("button", { name: "Sortear puestos y empezar" }).count(), 1);
  await changeLanguage(page, "en");
  assert.equal(await text(page, "summary"), "How to play");
  assert.equal(await page.getByRole("combobox", { name: "Language" }).count(), 1);
});

test("completes the 12-turn paper match across language switches without exposing commitments", async (t) => {
  const page = await openMatch(t, [3, 3, 5, 1, 5, 2, 1, 5, 3, 5, 2, 3, 5]);
  const play = (name) => click(page, name);
  const roll = (seat) => play("Roll tide for Seat " + seat);
  const status = () => text(page, "#update");

  await play("Draw seats and start");
  const initialTotals = await totals(page);
  await play("Ask for Stone Ford");
  await changeLanguage(page, "es");
  assert.equal(await text(page, "#turn"), "Ronda 1 de 4 · Puesto C");
  assert.equal(await text(page, "#command-title"), "Puesto A: decidir sobre el paso");
  assert.match(await status(), /Puestos sorteados/);
  assert.deepEqual((await totals(page)).map((row) => row.replace("Puesto", "Seat").replace("Sin carga", "None")), initialTotals);
  await play("Cobrar 1 moneda");
  assert.match(await status(), /ofrece paso.*1 moneda/);
  await play("Entregar por Vado de Piedra · pagar 1 moneda");
  assert.match(await status(), /completó un contrato.*pagó 1 moneda/);
  await changeLanguage(page, "en");
  assert.match(await status(), /completed a contract.*paid 1 coin/);
  assert.equal(await text(page, "#turn"), "Round 1 of 4 · Seat A");

  await roll("A");
  assert.equal(await text(page, "#tide"), "High tide");
  assert.match(await text(page, "#routes"), /Closed · Seat A retains control/);
  await play("Ask for Harbor Ferry");
  await play("Charge 2 coins");
  await play("Start Ridge Road detour");
  await roll("B");
  await play("Deliver via Harbor Ferry");

  await roll("C");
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
  assert.equal(await status(), "Seat B refused passage at Harbor Ferry.");
  await play("Continue as Seat B");
  await changeLanguage(page, "es");
  assert.deepEqual(await page.locator("#controls button").allTextContents(),
    ["Comprometer 0", "Comprometer 1", "Comprometer 2", "Comprometer 3"]);
  assert.equal(await status(), publicNotice);
  assert.deepEqual(await totals(page), secretTotals);
  await play("Comprometer 2");
  await changeLanguage(page, "en");
  assert.equal(await text(page, "#controls"), "Reveal both commitments");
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
  await play("Finish Ridge Road delivery");
  await roll("B");
  await play("Ask for Stone Ford");
  await play("Refuse passage");
  await play("Recruit 2 strength");

  await roll("C");
  await play("Deliver via Harbor Ferry");
  await roll("A");
  await play("Deliver via Stone Ford");
  await roll("B");
  await play("Ask for Harbor Ferry");
  await play("Refuse passage");
  await play("Contest Harbor Ferry");
  await play("Continue as Seat B");
  await play("Commit 1");
  await play("Continue as Seat C");
  await play("Commit 0");
  await play("Reveal both commitments");

  await roll("C");
  await play("Ask for Stone Ford");
  await play("Refuse passage");
  await play("Ask for Harbor Ferry");
  await play("Refuse passage");
  await play("Recruit 2 strength");
  await roll("A");
  await play("Deliver via Stone Ford");
  await roll("B");
  await play("Deliver via Harbor Ferry");

  assert.equal(await text(page, "#turn"), "Final score · 12 turns");
  assert.equal(await text(page, "#command-title"), "Seat A wins");
  assert.deepEqual(await page.locator("#totals tr").evaluateAll((rows) =>
    rows.map((row) => Array.from(row.cells).slice(1, 4).map((cell) => Number(cell.textContent)))),
  [[2, 2, 2], [3, 4, 3], [2, 3, 2]]);
  await changeLanguage(page, "es");
  assert.equal(await text(page, "#turn"), "Resultado · 12 turnos");
  assert.equal(await text(page, "#command-title"), "Gana el puesto A");
  assert.equal(await text(page, "#prompt"), "Mayor número de contratos completados.");
  await play("Preparar otra partida");
  assert.equal(await text(page, "#command-title"), "Sorteo de puestos");
  assert.equal(await status(), "");
  assert.equal(await page.locator("html").getAttribute("lang"), "es");
});
