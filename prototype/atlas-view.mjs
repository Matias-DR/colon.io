import { atlasMap as map, atlasSeats as seats } from "./atlas-map.mjs";
import { atlasSaveKey, createAtlasGame, restoreAtlasGame } from "./atlas-game.mjs";
import { mountAtlasChart } from "./atlas-chart.mjs";
import { translateAtlas } from "./atlas-copy.mjs";
import { badge, button, buttonLink, card, label, nativeSelect } from "./ui/primitives.jsx";
import { createDisclosure } from "./ui/game-disclosure.jsx";
import { createGameDialog } from "./ui/game-dialog.jsx";
import { setFeedback } from "./ui/feedback.mjs";
import "./atlas.css";

const { sites, routes, rules } = map;
const districts = Object.fromEntries(map.districts.map((district) => [district.id, district]));
const zoomLevels = [1, 1.5, 2.2, 3.2];

function loadAtlas() {
  try { return restoreAtlasGame(window.localStorage.getItem(atlasSaveKey)); } catch { return null; }
}

export function mountAtlas() {
  let language = Number(new URLSearchParams(window.location.search).get("lang") === "es");
  const t = (key, values) => translateAtlas(language, key, values);
  const place = (id, qualified = false) => {
    const site = sites[id];
    return qualified && site.role !== "center"
      ? `${districts[site.district].name[language]} · ${site.name[language]}` : site.name[language];
  };
  const copy = (key) => `<span data-copy="${key}"></span>`;
  const action = (command, html, attrs = {}) => button(html, {
    type: "button", "data-command": command, ...attrs,
  });
  let saved = loadAtlas();
  let game = null;
  let draft = [];
  let quotes = new Map();
  let zoom = 0;
  let storageError = false;
  let ruleError = false;
  let modalAction;

  const root = document.createElement("main");
  root.className = "atlas";
  root.id = "tidal-atlas";
  root.innerHTML = `
    <a class="atlas-skip" href="#atlas-turn-title">${copy("skip")}</a>
    <header class="atlas-mast">
      <nav class="atlas-nav">
        ${buttonLink('<span aria-hidden="true">←</span> ' + copy("back"), { href: "./", class: "atlas-back", variant: "ghost" })}
        <div class="atlas-nav-actions">
          ${action("rules", copy("rules"), { "aria-haspopup": "dialog", variant: "outline" })}
          ${action("language", '<span data-language-label aria-hidden="true"></span>', { variant: "ghost", size: "sm" })}
        </div>
      </nav>
      <div class="atlas-title-row">
        <div><p class="atlas-kicker">${copy("series")}</p><h1>${copy("title")}</h1><p class="atlas-intro">${copy("intro")}</p></div>
        <dl class="atlas-index">
          <div><dt>${copy("districts")}</dt><dd>${map.districts.length}</dd></div>
          <div><dt>${copy("sites")}</dt><dd>${Object.keys(sites).length}</dd></div>
          <div><dt>${copy("routes")}</dt><dd>${Object.keys(routes).length}</dd></div>
        </dl>
      </div>
    </header>
    <div class="atlas-table">
      ${card(`<figure class="atlas-board-content">
        <div class="atlas-tools">
          <p class="atlas-tide" data-tide-strip></p>
          <div class="atlas-zoom">
            ${["zoomOut", "fit", "zoomIn", "center"].map((key, index) => action(key,
              '<span aria-hidden="true">' + ["−", "⛶", "+", "⌖"][index] + "</span>",
              { "data-tool": key, variant: "outline", size: "icon" })).join("")}
          </div>
        </div>
        <div class="atlas-viewport" tabindex="0" role="region"></div>
        <figcaption class="atlas-legend">
          ${["road", "causeway", "ferry", "closed", "market"].map((key) =>
            `<span><i class="atlas-key atlas-key-${key}" aria-hidden="true"></i>${copy(key)}</span>`).join("")}
        </figcaption>
      </figure>`, { class: "atlas-board" })}
      ${card(`<aside class="atlas-panel-content">
        <ul class="atlas-crews" aria-label="Players"></ul>
        <div class="atlas-turn">
          <p class="atlas-kicker" data-turn-context></p>
          <h2 id="atlas-turn-title" tabindex="-1"></h2>
          <div data-dock></div>
          <div class="atlas-announcement sr-only" role="status"></div>
          <div class="action-feedback" role="alert"></div>
        </div>
        <div class="atlas-log"></div>
      </aside>`, { class: "atlas-panel" })}
    </div>
    `;
  document.body.classList.add("atlas-body");
  document.body.replaceChildren(root);
  const el = (selector) => root.querySelector(selector);
  const viewport = el(".atlas-viewport");
  const chart = mountAtlasChart(viewport, (id) => addLeg(id, false));
  const dock = el("[data-dock]");
  const dialog = createGameDialog(root, { id: "atlas-dialog", className: "atlas-modal", onClose: () => { modalAction = undefined; } });
  const title = el("#atlas-turn-title");
  const log = createDisclosure();

  function eventLine(event) {
    const placeId = event.market ?? event.sites?.at(-1);
    let line = event.type === "travel"
      ? t(event.market ? "deliveryLog" : "journeyLog", { seat: event.seat, place: place(placeId, true) })
      : t(event.type === "contest" ? "contestLog" : "recruitLog", event);
    if (event.toll) line += " " + t("tollLog", event.toll);
    return line;
  }

  function localize() {
    document.documentElement.lang = language ? "es" : "en";
    document.title = t("title") + " — Riskon.io";
    for (const node of root.querySelectorAll("[data-copy]")) node.textContent = t(node.dataset.copy);
    for (const node of root.querySelectorAll("[data-tool]")) {
      node.setAttribute("aria-label", t(node.dataset.tool));
      node.title = t(node.dataset.tool);
    }
    viewport.setAttribute("aria-label", t("chart"));
    el(".atlas-crews").setAttribute("aria-label", t("local"));
    el("[data-language-label]").textContent = language ? "EN" : "ES";
    el('[data-command="language"]').setAttribute("aria-label", t("changeLanguage"));
    chart.setLanguage(language, t("mapTitle"), t("basin"));
  }

  function travelControls(state, preview) {
    const active = state.active;
    const caravan = state.players[active];
    const crossing = preview.crossing;
    const rival = crossing && crossing.owner !== active;
    const quote = rival ? quotes.get(crossing.route.id) : undefined;
    const affordable = typeof quote === "number" && caravan.coins >= quote;
    const allowed = draft.length && (!rival || affordable);
    const rivals = game.plan().choices.filter(({ owner }) => owner && owner !== active);
    const hints = !rival ? "" : quote === "refuse" ? t("refused")
      : affordable ? t("passageReady", { amount: quote })
      : quote === undefined ? t("owner", { seat: crossing.owner }) : t("cannotAfford");
    return `<p class="atlas-guidance">${t("steps", rules)}</p>
      <ol class="atlas-journey" aria-label="${t("selected")}">${preview.sites.map((site) => `<li>${place(site, true)}</li>`).join("")}</ol>
      ${preview.choices.length ? `<div class="atlas-choice-label">${t("next")}</div><ul class="atlas-options">
        ${preview.choices.map(({ route, to, owner }) => `<li>${button(`
          <strong>${place(to, true)}</strong><small>${t(route.type ?? "road")}${owner ? " · " + t("owner", { seat: owner }) : ""}</small>
        `, { "data-leg": route.id, "data-kind": route.kind, variant: "outline" })}</li>`).join("")}</ul>` : ""}
      ${hints ? `<p class="atlas-passage">${hints}</p>` : ""}
      <div class="atlas-main-actions">
        ${rival && quote === undefined ? action("ask", t("ask"), { variant: "secondary" }) : ""}
        ${action("travel", t("travel"), { id: "atlas-commit", disabled: !allowed })}
        ${action("undo", t("undo"), { variant: "outline", disabled: !draft.length })}
      </div>
      <div class="atlas-secondary">
        ${action("recruit", t("recruit"), { variant: "secondary", disabled: caravan.strength >= rules.maxStrength })}
        ${caravan.strength ? rivals.map(({ route, to }) => action("contest", t("contest", { place: place(to, true) }),
          { "data-contest": route.id, variant: "outline" })).join("") : ""}
      </div>`;
  }

  function render(focusSelector) {
    const state = game?.view();
    const preview = state?.active ? game.plan(draft) : null;
    root.dataset.active = state?.active ?? "";
    root.dataset.turn = state?.completed ?? 0;
    root.dataset.tide = state?.tide ?? "";
    el("[data-turn-context]").textContent = state?.active
      ? `${t("round", { round: state.round, rounds: rules.rounds })} · ${t("player", { seat: state.active })}` : t("local");
    el("[data-tide-strip]").innerHTML = state
      ? `${badge(`${t("tide")} · ${t(state.tide)}`, { variant: "outline" })}<span>${t("die", { die: state.die })}</span>` : badge(t("basin"), { variant: "outline" });
    syncZoom(Boolean(state?.active));
    chart.update(state, preview);
    el(".atlas-crews").innerHTML = seats.map((seat) => {
      const player = state?.players[seat];
      return `<li data-seat="${seat}" data-active="${state?.active === seat}">
        <p><b aria-hidden="true">${seat}</b>${place(map.homes[seat])}</p>
        <dl><div><dt>${t("deliveries")}</dt><dd data-deliveries>${player?.deliveries ?? 0}</dd></div>
        <div><dt>${t("coins")}</dt><dd>${player?.coins ?? rules.startCoins}</dd></div>
        <div><dt>${t("strength")}</dt><dd>${player?.strength ?? rules.startStrength}</dd></div></dl></li>`;
    }).join("");
    if (!state) {
      title.textContent = t("launch");
      dock.innerHTML = `<p class="atlas-guidance">${t("preview")}</p><div class="atlas-main-actions">
        ${saved ? action("resume", t("resume")) : ""}
        ${action("start", t(saved ? "newGame" : "start"))}
      </div>`;
    } else if (state.result) {
      const { seats: winners, reason } = state.result;
      const deciding = { deliveries: "byDeliveries", coins: "byCoins", control: "byControl" }[reason];
      title.textContent = t("final");
      dock.innerHTML = `<p class="atlas-winner">${deciding
        ? t("winner", { seat: t("player", { seat: winners[0] }) }) : t("shared", { seats: winners.join(" / ") })}</p>
        ${deciding ? `<p>${t(deciding)}</p>` : ""}${action("start", t("newGame"))}`;
    } else {
      title.textContent = t("plan");
      dock.innerHTML = travelControls(state, preview);
    }
    const history = state?.history ?? [];
    const entries = history.length ? history.toReversed().map((event) => `<li>
      ${eventLine(event)}${event.die === null ? "" : `<small>${t("nextTideLog", { die: event.die, tide: t(event.tide) })}</small>`}</li>`).join("")
      : `<li>${t("noHistory")}</li>`;
    log.render(el(".atlas-log"), {
      title: t("history"), count: history.length,
      html: `<ol id="atlas-history" reversed>${entries}</ol>`,
    });
    const announcement = el(".atlas-announcement");
    const message = history.length ? eventLine(history.at(-1)) : "";
    if (announcement.textContent !== message) announcement.textContent = message;
    setFeedback(el(".action-feedback"), ruleError ? t("refusedAction") : storageError ? t("unsaved") : "");
    if (focusSelector) (el(focusSelector) ?? title).focus({ preventScroll: true });
  }

  function syncZoom(active) {
    el('[data-tool="center"]').disabled = !active;
    el('[data-tool="zoomOut"]').disabled = zoom === 0;
    el('[data-tool="fit"]').disabled = zoom === 0;
    el('[data-tool="zoomIn"]').disabled = zoom === zoomLevels.length - 1;
  }

  function persist() {
    saved = game;
    try { window.localStorage.setItem(atlasSaveKey, game.save()); storageError = false; } catch { storageError = true; }
  }

  function pickLegFocus() {
    const choice = el("[data-leg]") ?? el('[data-command="ask"]') ?? el("#atlas-commit:not(:disabled)");
    (choice ?? title).focus({ preventScroll: true });
  }

  function addLeg(id, fromControl) {
    if (!game?.view().active || !game.plan(draft).choices.some(({ route }) => route.id === id)) return;
    draft.push(id);
    ruleError = false;
    render();
    if (fromControl) pickLegFocus();
  }

  function begin(reuse = false) {
    game = reuse ? saved : createAtlasGame();
    draft = [];
    quotes.clear();
    ruleError = false;
    if (!reuse) persist();
    render("#atlas-turn-title");
  }

  function play(move) {
    try {
      const event = game.play(move);
      draft = [];
      quotes.clear();
      ruleError = false;
      persist();
      render("#atlas-turn-title");
      chart.animateTravel(event);
    } catch {
      ruleError = true;
      render("#atlas-turn-title");
    }
  }

  function showModal(heading, content, handle) {
    modalAction = handle;
    dialog.show({ title: heading, html: content });
    dialog.element.querySelector("h2")?.focus();
  }

  const modalButton = (key, command = key) => button(t(key), { type: "button", "data-modal": command, variant: command === "cancel" || command === "close" ? "outline" : "default" });
  root.addEventListener("click", (event) => {
    const command = event.target.closest("[data-modal]")?.dataset.modal;
    if (command === "close" || command === "cancel") dialog.close(command);
    else if (command) modalAction?.(command);
  });

  function advocate(id) {
    const state = game.view();
    const defender = state.owners[id];
    function commitment(seat, low, key, heading, hint, answer) {
      const options = Array.from({ length: state.players[seat].strength - low + 1 }, (_, i) => `<option>${low + i}</option>`);
      showModal(t(heading, { seat: t("player", { seat }) }), `<p>${t(hint)}</p>
        ${label(t("commitment"), { class: "atlas-field-label", for: "atlas-commitment" })} ${nativeSelect(options.join(""), { id: "atlas-commitment", class: "atlas-select", "aria-label": t("commitment") })}
        <div class="atlas-modal-actions">${modalButton("cancel")}${modalButton(key)}</div>`,
      () => answer(Number(dialog.element.querySelector("select").value)));
    }
    commitment(state.active, 1, "pass", "attacker", "chooseAttack", (attack) =>
      commitment(defender, 0, "reveal", "defender", "chooseDefense", (defense) => {
        dialog.close();
        play({ type: "contest", route: id, attack, defense });
      }));
  }

  root.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button) return;
    const { command, leg, contest } = button.dataset;
    if (leg) return addLeg(leg, true);
    if (command === "language") {
      language = 1 - language;
      const url = new URL(window.location.href);
      if (language) url.searchParams.set("lang", "es"); else url.searchParams.delete("lang");
      window.history.replaceState(null, "", url);
      localize();
      render();
    } else if (command === "rules") {
      showModal(t("rules"), ["ruleRoad", "ruleCargo", "ruleTide", "ruleResult"].map((key) => `<p>${t(key)}</p>`).join("")
        + `<div class="atlas-modal-actions">${modalButton("close")}</div>`);
    } else if (command === "zoomIn" || command === "zoomOut" || command === "fit" || command === "center") {
      if (command === "center") {
        const state = game.view();
        if (!state.active) return;
        zoom = Math.max(1, zoom);
        chart.resize(zoomLevels[zoom], sites[state.players[state.active].site].point);
      } else {
        zoom = command === "fit" ? 0 : zoom + (command === "zoomIn" ? 1 : -1);
        chart.resize(zoomLevels[zoom]);
      }
      syncZoom(Boolean(game?.view().active));
    } else if (command === "start") {
      if (!saved) return begin();
      showModal(t("replace"), `<p>${t("replaceText")}</p><div class="atlas-modal-actions">
        ${modalButton("cancel")}${modalButton("start")}</div>`, () => { dialog.close(); begin(); });
    } else if (command === "resume") begin(true);
    else if (command === "undo") {
      draft.pop();
      render();
      pickLegFocus();
    } else if (command === "recruit") play({ type: "recruit" });
    else if (command === "contest") advocate(contest);
    else if (command === "ask") {
      const { owner, route } = game.plan(draft).crossing;
      showModal(t("quote", { seat: t("player", { seat: owner }) }), `<p>${t("quoteText")}</p><div class="atlas-modal-actions">
        ${[["free", "0"], ["toll1", "1"], ["toll2", "2"], ["refuse", "refuse"], ["cancel", "cancel"]]
          .map(([label, value]) => modalButton(label, value)).join("")}</div>`, (quote) => {
        quotes.set(route.id, quote === "refuse" ? quote : Number(quote));
        dialog.close();
        render("#atlas-commit:not(:disabled), [data-command='undo']:not(:disabled)");
      });
    } else if (command === "travel") {
      const crossing = game.plan(draft).crossing;
      const passage = crossing && crossing.owner !== game.view().active ? quotes.get(crossing.route.id) : undefined;
      play({ type: "travel", path: draft, passage });
    }
  });

  localize();
  render();
}
