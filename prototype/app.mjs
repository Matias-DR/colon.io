import { createGame, order } from "./game.mjs";
import { translator } from "./i18n.mjs";
import { createSoloMatch } from "./solo.mjs";
import { createTurnPlayback } from "./turn-playback.mjs";

import { createLegacyBadge, createLegacyButton, createLegacyCard, materializeLegacyControls } from "./legacy-controls.mjs";

(() => {
  "use strict";

  materializeLegacyControls();
  const byId = (id) => document.getElementById(id);
  const offers = [0, 1, 2, "refuse"];
  const match = byId("match");
  const crew = byId("crew");
  const map = byId("map-routes");
  const routePins = [...map.querySelectorAll("button")];
  const rivalActivity = byId("solo-activity");
  const playback = createTurnPlayback(byId("turn-motion"), render, () => {
    const active = document.activeElement;
    render(match.contains(active) && !active.closest(".rules"));
  });
  const skipPlayback = createLegacyButton(document, "");
  skipPlayback.id = "skip-playback";
  skipPlayback.type = "button";
  skipPlayback.addEventListener("click", playback.skip);
  let t = translator("en");
  let game = createGame();
  let seats = [];
  let screen = { type: "setup" };
  let notice = null;
  let solo = null;
  let selectedRoute = null;
  let choosingAttack = false;
  let rivalMoves = [];

  const playerName = (seat) => t("seat", { seat });
  const coinLabel = (count) => t(count === 1 ? "coin" : "coins", { count });
  const tideLabel = (tide) => t("tide" + tide);

  function node(tag, content, className = "") {
    const element = document.createElement(tag);
    element.textContent = content;
    if (className) element.className = className;
    return element;
  }

  function button(label, action, primary = false) {
    const element = createLegacyButton(document, label, {
      primary,
      className: primary ? "primary" : "",
    });
    element.addEventListener("click", () => {
      if (!element.isConnected || playback.current()) return;
      action();
      if (!playback.start()) render(true);
    });
    return element;
  }

  function commitButton(amount, action) {
    const choice = button(String(amount), action);
    choice.classList.add("commitment");
    choice.setAttribute("aria-label", t("commit", { amount }));
    return choice;
  }

  function drawSeats() {
    seats = [...order];
    for (let index = seats.length - 1; index > 0; index -= 1) {
      const draw = Math.floor(Math.random() * (index + 1));
      [seats[index], seats[draw]] = [seats[draw], seats[index]];
    }
    screen = null;
    notice = { type: "seatsDrawn", player: seats.indexOf("C") + 1 };
  }

  function startSolo() {
    drawSeats();
    solo = createSoloMatch(game, seats[0]);
    byId("base-" + solo.human).classList.add("human-base");
    finishSolo();
  }

  function recordTurn(receipt, before) {
    playback.enqueue({ receipt, before, after: game.view() });
    return receipt;
  }

  function takeTurn(action) {
    const before = game.view();
    return recordTurn(action(), before);
  }

  function finishSolo(action) {
    notice = action ? takeTurn(action) : null;
    selectedRoute = null;
    choosingAttack = false;
    rivalMoves = solo.advance(recordTurn);
  }

  function resetMatch() {
    if (solo) byId("base-" + solo.human).classList.remove("human-base");
    game = createGame();
    seats = [];
    screen = { type: "setup" };
    notice = null;
    solo = null;
    selectedRoute = null;
    choosingAttack = false;
    rivalMoves = [];
    rivalActivity.open = false;
  }

  function pass(seat, next) {
    screen = { type: "pass", seat, next };
  }

  function announce(action) {
    notice = takeTurn(action);
    screen = null;
    selectedRoute = null;
  }

  function localNotice(receipt = notice) {
    if (!receipt) return "";
    const { type, route, toll, offer, tide } = receipt;
    const values = { ...receipt, route: route && t(route) };
    if (type === "delivery" && toll) return t("paidDelivery", { ...values, coins: coinLabel(toll) });
    if (type === "quote") {
      if (offer === "refuse") return t("quoteRefused", values);
      if (offer === 0) return t("quoteFree", values);
      return t("quotePaid", { ...values, coins: coinLabel(offer) });
    }
    if (type === "rolled") return t(type, { ...values, tide: tideLabel(tide) });
    return t(type === "recruit" ? "recruited" : type, values);
  }

  function renderChart(state) {
    byId("tide").textContent = tideLabel(state.tide);
    for (const route of state.crossings) {
      byId("track-" + route.key).classList.toggle("closed", !route.open);
    }
  }

  function display(title, hint, controls, focus, grouped = false, message = localNotice()) {
    const heading = byId("command-title");
    heading.textContent = title;
    byId("prompt").textContent = hint;
    const target = byId("controls");
    target.classList.toggle("choices", grouped);
    if (target.firstElementChild !== skipPlayback || controls[0] !== skipPlayback) {
      target.replaceChildren(...controls);
    }
    const update = byId("update");
    if (update.textContent !== message) update.textContent = message;
    if (focus) heading.focus();
  }

  function mapStatus(route, seat, player = null) {
    const own = route.owner === seat;
    const owner = own && solo ? t("soloOwned") : playerName(route.owner);
    if (!route.open) return t("mapClosed", { owner });
    if (player?.detour) return t("mapDetour", { owner });
    if (own || route.offer === 0) return t("mapFree", { owner });
    if (route.offer === "refuse") return t("mapRefused", { owner });
    if (route.offer === null) return t(player && route.canAsk ? "mapAsk" : "mapOpen", { owner });
    return t("mapToll", { owner, coins: coinLabel(route.offer) });
  }

  function renderCrew(state) {
    const displayOrder = solo ? [solo.human, ...order.filter((seat) => seat !== solo.human)] : order;
    const cards = displayOrder.map((seat) => {
      const data = state.players[seat];
      const own = seat === solo?.human;
      const item = node("li", "");
      item.dataset.seat = seat;
      if (own) item.dataset.player = "you";
      if (!state.winner && state.active === seat) item.setAttribute("aria-current", "true");
      const card = createLegacyCard(document, "", "crew-card");
      item.append(card);
      const stats = node("dl", "");
      for (const [name, label] of [["contracts", "contractHeading"], ["coins", "coinHeading"], ["strength", "strengthHeading"]]) {
        const stat = node("div", "");
        stat.dataset.stat = name;
        if (state.winner?.reason === name) stat.dataset.deciding = "";
        stat.append(node("dt", t(label)), node("dd", String(data[name])));
        stats.append(stat);
      }
      const cargo = t(data.detour ? "inTransit" : "noDetour");
      const label = solo ? t(own ? "soloYou" : "soloRival", { seat })
        : t("sharedPlayer", { seat, player: seats.indexOf(seat) + 1 });
      card.append(node("h3", label));
      if (state.winner?.seat === seat) {
        item.dataset.winner = "";
        const winner = createLegacyBadge(document, t("winnerTag"), "crew-winner");
        winner.textContent = t("winnerTag");
        card.append(winner);
      }
      const status = node("p", t("detourHeading") + ": ", "crew-cargo");
      status.append(node("span", cargo));
      card.append(stats, status);
      return item;
    });
    crew.setAttribute("aria-label", t("publicStandings"));
    crew.replaceChildren(...cards);
  }

  function renderRoutePins(state, seat, key, locked) {
    const player = state.players[seat];
    for (const pin of routePins) {
      const id = pin.dataset.route;
      const crossing = state.crossings.find((entry) => entry.key === id);
      pin.querySelector(".map-route-state").textContent = crossing ? mapStatus(crossing, seat, locked ? null : player)
        : t(player?.detour ? "cargoReady" : "mapRoad");
      pin.dataset.state = crossing && !crossing.open ? "closed"
        : !locked && (crossing?.canDeliver || (id === "road" && player?.detour)) ? "ready" : "open";
      pin.disabled = locked;
      pin.setAttribute("aria-pressed", String(id === key));
      byId("track-" + id).classList.toggle("marked", id === key);
    }
  }

  function renderResult(state, focus) {
    const { seat, reason } = state.winner;
    const score = state.players[seat];
    const explanation = reason === "contracts" ? t("winContracts", { count: score.contracts })
      : reason === "coins" ? t("winCoins", { coins: coinLabel(score.coins) }) : t("winSeat");
    const title = solo ? (seat === solo.human ? "soloWin" : "soloRivalWins") : "wins";
    display(t(title, { seat }), explanation, [button(t("newMatch"), resetMatch, true)], focus);
  }

  function crossingHint(state, route, seat) {
    return !route.open ? t("routeTideClosed", { tide: tideLabel(state.tide) })
      : state.players[seat].detour ? t("finishFirst")
      : typeof route.offer === "number" && !route.canDeliver ? t("needCoins", { coins: coinLabel(route.offer) })
      : mapStatus(route, seat);
  }

  function displayRouteActions(title, hint, actions, key, focus) {
    display(title, hint, actions, false);
    if (!focus) return;
    const target = key ? (actions.length > 1 ? actions[0] : byId("command-title"))
      : routePins.find((pin) => pin.dataset.state === "ready")
        ?? routePins.find((pin) => pin.dataset.state === "open");
    target.focus();
  }

  function renderSolo(state, defense, focus) {
    const key = defense?.route ?? selectedRoute;
    const player = state.players[solo.human];
    const route = state.crossings.find((crossing) => crossing.key === key);

    if (defense || choosingAttack) {
      const min = defense ? 0 : 1;
      const choices = Array.from({ length: player.strength - min + 1 }, (_, index) => {
        const amount = min + index;
        return commitButton(amount, () => finishSolo(() => defense ? solo.defend(amount) : solo.contest(key, amount)));
      });
      if (!defense) choices.push(button(t("soloBack"), () => { choosingAttack = false; }));
      display(t(defense ? "soloDefend" : "contestRoute", { route: t(key) }), t("soloChooseStrength"), choices, focus, true);
      return;
    }

    const actions = [];
    let hint = t("selectRoute");
    if (key === "road") {
      hint = t(player.detour ? "cargoReady" : "roadStatus");
      actions.push(button(t(player.detour ? "soloFinish" : "soloDetour"), () => finishSolo(() => solo.deliver(key)), true));
    } else if (route) {
      hint = crossingHint(state, route, solo.human);
      if (route.canDeliver) actions.push(button(route.offer > 0 ? t("soloPay", { coins: coinLabel(route.offer) }) : t("soloDeliver"),
        () => finishSolo(() => solo.deliver(key)), true));
      if (route.canAsk && !player.detour) actions.push(button(t("soloAsk"), () => { notice = solo.ask(key); }, true));
      if (route.canContest) actions.push(button(t("soloContest"), () => { choosingAttack = true; }));
    }
    actions.push(button(t("soloRecruit"), () => finishSolo(solo.recruit)));
    displayRouteActions(key ? t(key) : t("soloYourTurn"), hint, actions, key, focus);
  }

  function renderSharedActions(state, focus) {
    const actions = [];
    const { active: seat } = state;
    const key = selectedRoute;
    const route = state.crossings.find((crossing) => crossing.key === key);
    const detour = state.players[seat].detour;
    let hint = t("actionHint");
    if (key === "road") {
      hint = t(detour ? "cargoReady" : "roadStatus");
      actions.push(button(t(detour ? "finishRoad" : "startRoad"), () => announce(() => game.deliver("road")), true));
    } else if (route) {
      const name = t(key);
      hint = crossingHint(state, route, seat);
      if (route.canDeliver) {
        const label = route.offer > 0 ? t("deliverPaid", { route: name, coins: coinLabel(route.offer) })
          : t("deliver", { route: name });
        actions.push(button(label, () => announce(() => game.deliver(key)), true));
      }
      if (route.canAsk && !detour) actions.push(button(t("ask", { route: name }), () => { screen = { type: "quote", route }; }));
      if (route.canContest) actions.push(button(t("contestRoute", { route: name }), () => pass(seat, { type: "attack", route })));
    }
    actions.push(button(t("recruit"), () => announce(game.recruit)));
    displayRouteActions(key ? t(key) : t("actionTitle", { seat }), hint, actions, key, focus);
  }

  for (const pin of routePins) pin.addEventListener("click", () => {
    if (pin.disabled) return;
    selectedRoute = selectedRoute === pin.dataset.route && !choosingAttack ? null : pin.dataset.route;
    choosingAttack = false;
    render(true);
  });

  function render(focus = false) {
    const step = playback.current();
    const state = step?.before ?? game.view();
    const choosingMode = screen?.type === "setup";
    const defense = step ? null : solo?.pendingDefense();
    renderChart(state);
    byId("turn").textContent = !seats.length ? t("beforeTurn") : state.winner
      ? t("finalTurns", { turns: state.completedTurns })
      : t("roundTurn", { round: state.round, rounds: state.rounds, seat: state.active });

    match.classList.toggle("solo", Boolean(solo));
    match.classList.toggle("is-setup", choosingMode);
    match.classList.toggle("is-result", Boolean(state.winner));
    match.classList.toggle("is-playing", Boolean(step));
    map.hidden = crew.hidden = choosingMode;
    rivalActivity.hidden = Boolean(step) || !solo || rivalMoves.length === 0;
    if (!step) byId("solo-moves").replaceChildren(...rivalMoves.map((move) => node("li", localNotice(move))));

    if (!choosingMode) {
      renderCrew(state);
      const locked = Boolean(step || screen || defense || state.winner || state.phase === "roll");
      const route = step ? step.receipt.route : defense?.route ?? selectedRoute;
      renderRoutePins(state, solo?.human ?? state.active, route, locked);
    }

    if (step) {
      skipPlayback.textContent = t("skipAnimation");
      display(t("turnPlayback"), "", [skipPlayback], focus, false, localNotice(step.receipt));
    } else if (choosingMode) {
      display(t("setupTitle"), t("setupHint"), [button(t("soloStart"), startSolo, true), button(t("drawSeats"), drawSeats)], focus);
    } else if (state.winner) {
      renderResult(state, focus);
    } else if (solo) {
      renderSolo(state, defense, focus);
    } else if (screen?.type === "pass") {
      const { seat, next } = screen;
      display(t("passTo", { seat }), t("passHint"),
        [button(t("continueAs", { seat }), () => { screen = next; }, true)], focus);
    } else if (screen?.type === "quote") {
      const { route } = screen;
      display(t("quoteTitle", { seat: route.owner }), t("quoteHint", { seat: state.active, route: t(route.key) }),
        offers.map((offer) => {
          const label = offer === "refuse" ? t("refuse") : offer === 0 ? t("allowFree")
            : t("charge", { coins: coinLabel(offer) });
          return button(label, () => {
            game.quote(route.key, offer);
            notice = { type: "quote", seat: route.owner, route: route.key, offer };
            screen = null;
          });
        }), focus, true);
    } else if (screen?.type === "attack" || screen?.type === "defense") {
      const { type, route, attack } = screen;
      const attacker = type === "attack";
      const seat = attacker ? state.active : route.owner;
      const min = attacker ? 1 : 0;
      const max = state.players[seat].strength;
      display(t("commitTitle", { seat }), t("commitHint", { route: t(route.key) }),
        Array.from({ length: max - min + 1 }, (_, index) => {
          const amount = min + index;
          return commitButton(amount, () => {
            if (attacker) pass(route.owner, { type: "defense", route, attack: amount });
            else screen = { type: "reveal", route, attack, defense: amount };
          });
        }), focus, true);
    } else if (screen?.type === "reveal") {
      const { route, attack, defense } = screen;
      display(t("revealTitle"), t("revealHint"),
        [button(t("reveal"), () => announce(() => game.contest(route.key, attack, defense)), true)], focus);
    } else if (state.phase === "roll") {
      const { active: seat } = state;
      display(t("passTo", { seat }), t("rollHint"),
        [button(t("rollFor", { seat }), () => announce(() => ({ type: "rolled", ...game.rollTide() })), true)], focus);
    } else {
      renderSharedActions(state, focus);
    }
  }

  const picker = byId("language");
  function updateLanguage() {
    const language = picker.value;
    t = translator(language);
    document.documentElement.lang = language;
    document.title = t("pageTitle");
    for (const element of document.querySelectorAll("[data-i18n]")) {
      element.textContent = t(element.dataset.i18n);
    }
    render();
  }

  picker.addEventListener("change", updateLanguage);
  updateLanguage();
  byId("startup").hidden = true;
  byId("match").hidden = false;
  byId("language-picker").hidden = false;
})();
