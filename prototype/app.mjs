import { createGame, order } from "./game.mjs";
import { translator } from "./i18n.mjs";
import { createSoloMatch } from "./solo.mjs";
import { createTurnPlayback } from "./turn-playback.mjs";
import { createTideRollWindow, tideRollTime } from "./tide-roll-window.mjs";
import { createVictoryStamp } from "./victory-stamp.mjs";
import { decodeLocalMatch, encodeLocalMatch, localMatchKey } from "./local-match.mjs";
import { estuaryVersion, paintEstuary } from "./estuary-terrain.mjs";
import { classicEstuary, threePorts } from "./board-maps.mjs";
import { mountThreePorts } from "./three-ports-view.mjs";
import { createGameDialog } from "./ui/game-dialog.jsx";
import { toast } from "sonner";
import { button as buttonMarkup, toasterHost } from "./ui/primitives.jsx";
import { createLegacyBadge, createLegacyButton, createLegacyCard, materializeLegacyControls } from "./legacy-controls.mjs";

(() => {
  "use strict";

  materializeLegacyControls();
  document.body.append(toasterHost());

  const byId = (id) => document.getElementById(id);
  const offers = [0, 1, 2, "refuse"];
  const match = byId("match");
  const crew = byId("crew");
  const chart = byId("estuary-chart");
  chart.dataset.mapVersion = estuaryVersion;
  paintEstuary(byId("estuary-terrain"));
  const map = byId("map-routes");
  const routePins = [...map.querySelectorAll("button")];
  const portsView = mountThreePorts(chart);
  const historyPanel = byId("match-history");
  const historyList = byId("history-entries");
  const historyEmpty = byId("history-empty");
  const history = [];
  const turn = byId("turn");
  const dialogHost = byId("legacy-dialog-host");
  const helpDialog = createGameDialog(dialogHost, { id: "help-dialog", className: "rules help-dialog" });
  const replaceDialog = createGameDialog(dialogHost, {
    id: "replace-dialog", className: "help-dialog replace-dialog", onClose: finishReplacement,
  });
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const rollWindow = createTideRollWindow(throwTideDie);
  const showVictoryStamp = createVictoryStamp(byId("victory-stamp"), motion);
  const playback = createTurnPlayback(byId("turn-motion"), motion, render, () => {
    const active = document.activeElement;
    render(match.contains(active) && !active.closest(".rules, .match-history"));
  }, (key, values) => t(key, values));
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
  let selectedPort = null;
  let choosingAttack = false;
  let historyLanguage;
  let slot = readSlot();
  let replacement = null;
  let saveToast;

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
      if (!replaceDialog.open && !playback.start()) render(true);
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

  function activateSolo() {
    solo = createSoloMatch(game, seats[0], { waitForHumanRoll: true });
    byId("base-" + solo.human).classList.add("human-base");
  }

  function readSlot() {
    try {
      const raw = window.localStorage.getItem(localMatchKey);
      return { raw, match: decodeLocalMatch(raw) };
    } catch {
      return { raw: undefined, match: null };
    }
  }

  function saveConfirmed() {
    try {
      const storage = window.localStorage;
      // Do not silently replace a slot that another tab has advanced or replaced.
      if (storage.getItem(localMatchKey) === slot.raw) {
        const raw = encodeLocalMatch({ mode: solo ? "solo" : "shared", seats, game, history });
        storage.setItem(localMatchKey, raw);
        slot.raw = raw;
        if (saveToast) toast.dismiss(saveToast);
        saveToast = undefined;
        return;
      }
    } catch {
      // Play remains available even when the browser refuses storage.
    }
    saveToast = toast.error(t("saveUnavailable"), { id: saveToast });
  }

  function startNewMatch(mode, approvedRaw, board = classicEstuary.id) {
    slot = readSlot();
    if (slot.match && approvedRaw !== slot.raw) {
      replacement = { mode, board, raw: slot.raw };
      replaceDialog.show({
        title: t("replaceMatchTitle"),
        html: `<p>${t("replaceMatchHint")}</p>
          <div class="flex flex-wrap justify-end gap-2 mt-4">
            ${buttonMarkup(t("cancelNewMatch"), { variant: "outline", "data-replace": "cancel" })}
            ${buttonMarkup(t("startNewMatch"), { "data-replace": "replace" })}
          </div>`,
      });
      return;
    }
    drawSeats();
    game = createGame({ board });
    if (mode === "solo") activateSolo();
    saveConfirmed();
    if (solo) finishSolo();
  }

  function continueMatch() {
    slot = readSlot();
    if (!slot.match) return;
    game = slot.match.game;
    seats = slot.match.seats;
    history.push(...slot.match.history);
    screen = null;
    if (slot.match.mode === "solo") {
      activateSolo();
      // A rival can derive a fresh private prompt from the board; prior receipts are never executed again.
      solo.advance(recordAction);
    }
  }

  function recordAction(receipt, before) {
    const historyCount = history.push({ receipt, seat: receipt.seat ?? before.active, round: before.round });
    saveConfirmed();
    if (receipt.type !== "quote") playback.enqueue({ receipt, before, after: game.view(), historyCount });
    return receipt;
  }

  function resolveAction(action) {
    const before = game.view();
    return recordAction(action(), before);
  }

  function finishSolo(action) {
    notice = action ? resolveAction(action) : null;
    selectedRoute = null;
    selectedPort = null;
    choosingAttack = false;
    solo.advance(recordAction);
  }

  function resetMatch() {
    rollWindow.close();
    if (solo) byId("base-" + solo.human).classList.remove("human-base");
    game = createGame();
    seats = [];
    screen = { type: "setup" };
    notice = null;
    solo = null;
    selectedRoute = null;
    selectedPort = null;
    choosingAttack = false;
    history.length = 0;
    slot = readSlot();
    if (saveToast) toast.dismiss(saveToast);
    saveToast = undefined;
  }

  function pass(seat, next) {
    screen = { type: "pass", seat, next };
  }

  function announce(action) {
    notice = resolveAction(action);
    screen = null;
    selectedRoute = null;
    selectedPort = null;
  }

  function throwTideDie() {
    const roll = () => ({ type: "rolled", ...game.rollTide() });
    // Once solo playback finishes, return to the human's last action receipt in the dock.
    if (solo) resolveAction(roll);
    else announce(roll);
    if (!playback.start()) render(true);
  }

  function renderTideRoll(state, focus) {
    const seat = state.active;
    const ticket = rollWindow.wait(state.completedTurns);
    const roll = createLegacyButton(document, t("rollFor", { seat }), { primary: true, className: "primary" });
    roll.dataset.tideRoll = "";
    roll.addEventListener("click", () => { if (roll.isConnected) rollWindow.take(ticket); });

    const remaining = Math.max(0, ticket.deadline - performance.now());
    const meter = node("span", "", "roll-meter");
    meter.setAttribute("aria-hidden", "true");
    meter.style.setProperty("--roll-left", remaining / tideRollTime);
    meter.style.setProperty("--roll-time", remaining + "ms");
    display(t(solo ? "soloYourTurn" : "passTo", { seat }),
      t("rollHint", { seconds: tideRollTime / 1000 }), [roll, meter], false);
    if (focus) roll.focus();
  }

  function localNotice(receipt = notice) {
    if (!receipt) return "";
    const { type, route, toll, offer, tide } = receipt;
    const values = { ...receipt, route: route && t(route) };
    if (receipt.destination) {
      const port = t(receipt.destination);
      if (type === "detour") return t("portStartedTrail", { ...values, port });
      if (toll) return t("portPaidDelivery", { ...values, port, coins: coinLabel(toll) });
      return t("portDelivered", { ...values, port });
    }
    if (type === "delivery" && toll) return t("paidDelivery", { ...values, coins: coinLabel(toll) });
    if (type === "quote") {
      if (offer === "refuse") return t("quoteRefused", values);
      if (offer === 0) return t("quoteFree", values);
      return t("quotePaid", { ...values, coins: coinLabel(offer) });
    }
    if (type === "rolled") return t(type, { ...values, tide: tideLabel(tide) });
    return t(type === "recruit" ? "recruited" : type, values);
  }

  function renderHistory(limit) {
    const shown = historyList.childElementCount;
    if (historyLanguage === t && shown === limit) return;
    const top = historyList.scrollTop;
    const followLatest = historyList.scrollHeight - historyList.clientHeight - top <= 2;
    if (historyLanguage !== t || shown > limit) historyList.replaceChildren();

    for (const { receipt, seat, round } of history.slice(historyList.childElementCount, limit)) {
      const row = node("li", "", "history-entry");
      row.dataset.event = receipt.type;
      row.dataset.seat = seat;
      const badge = createLegacyBadge(document, seat, "history-seat");
      badge.textContent = seat;
      badge.setAttribute("aria-hidden", "true");
      const message = receipt.type === "rolled"
        ? t("historyRolled", { seat, die: receipt.die, tide: tideLabel(receipt.tide) })
        : localNotice(receipt);
      const copy = node("p", "");
      copy.append(node("span", t("historyRound", { round }) + " ", "history-round"), node("span", message));
      row.append(badge, copy);
      historyList.append(row);
    }

    historyLanguage = t;
    historyEmpty.hidden = limit !== 0;
    historyList.hidden = limit === 0;
    historyList.scrollTop = followLatest ? historyList.scrollHeight : top;
  }

  function renderChart(state) {
    const ports = state.board === threePorts.id;
    chart.dataset.board = ports ? threePorts.id : classicEstuary.id;
    chart.closest(".chart").querySelector("h2").textContent = t(ports ? "threePorts" : "estuary");
    byId("map-title").textContent = t(ports ? "portsMapTitle" : "mapTitle");
    byId("help-copy").querySelector('[data-i18n="rulesPorts"]').hidden = !ports;
    byId("help-copy").querySelector('[data-i18n="rulesPortsTurn"]').hidden = !ports;
    byId("help-copy").querySelector('[data-i18n="rulesDetour"]').hidden = ports;
    byId("help-copy").querySelector('[data-i18n="rulesTurn"]').hidden = ports;
    byId("tide").textContent = tideLabel(state.tide);
    chart.dataset.tide = state.tide.toLowerCase();
    chart.dataset.activeSeat = seats.length && state.active ? state.active : "";
    for (const route of state.crossings) {
      byId("track-" + route.key).classList.toggle("closed", !route.open);
    }
  }

  function renderTurn(state) {
    const seat = seats.length ? state.active : null;
    const label = !seats.length ? t("beforeTurn") : state.winner
      ? t("finalTurns", { turns: state.completedTurns })
      : t("roundTurn", { round: state.round, rounds: state.rounds, seat });
    const current = turn.firstElementChild;
    if (!seat) turn.textContent = label;
    else if (current?.dataset.seat === seat) current.textContent = label;
    else {
      const next = node("span", label, current ? "turn-arrived" : "");
      next.dataset.seat = seat;
      turn.replaceChildren(next);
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
      if (crossing) {
        const owner = pin.querySelector(".route-owner");
        owner.dataset.seat = owner.textContent = crossing.owner;
      }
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

  function displayRouteActions(title, hint, actions, key, focus, pins = routePins) {
    display(title, hint, actions, false);
    if (!focus) return;
    const target = key ? (actions.length > 1 ? actions[0] : byId("command-title"))
      : pins.find((pin) => pin.dataset.state === "ready")
        ?? pins.find((pin) => pin.dataset.state === "open");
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
      display(t(defense ? "soloDefend" : "contestRoute", { route: t(key) }),
        t(defense ? "soloDefenseHint" : "soloAttackHint"), choices, focus, true);
      return;
    }

    const actions = [];
    let hint = t("selectRoute");
    if (key === "road") {
      hint = t(player.detour ? "cargoReady" : "roadStatus");
      actions.push(button(t(player.detour ? "finishRoad" : "startRoad"), () => finishSolo(() => solo.deliver(key)), true));
    } else if (route) {
      hint = crossingHint(state, route, solo.human);
      if (route.canDeliver) actions.push(button(route.offer > 0 ? t("deliverPaid", { coins: coinLabel(route.offer) }) : t("deliver"),
        () => finishSolo(() => solo.deliver(key)), true));
      if (route.canAsk && !player.detour) {
        actions.push(button(t("ask"), () => { notice = resolveAction(() => solo.ask(key)); }, true));
      }
      if (route.canContest) actions.push(button(t("contestAction"), () => { choosingAttack = true; }));
    }
    actions.push(button(t("recruit"), () => finishSolo(solo.recruit)));
    displayRouteActions(key ? t(key) : t("soloYourTurn"), hint, actions, key, focus);
  }

  function renderSharedActions(state, focus) {
    const actions = [];
    const { active: seat } = state;
    const key = selectedRoute;
    const route = state.crossings.find((crossing) => crossing.key === key);
    const detour = state.players[seat].detour;
    const ports = state.board === threePorts.id;
    const path = ports ? threePorts.routes[key] : null;
    const destination = path && t(path.destination);
    const pending = ports && detour ? t("portPending", { port: t(threePorts.routes[detour].destination) }) : "";
    let hint = t("actionHint");
    if (ports && !key && selectedPort) {
      const gate = state.crossings.find(({ key }) => threePorts.routes[key].destination === selectedPort);
      const preferTrail = !gate.open || Boolean(detour);
      for (const [routeKey, entry] of Object.entries(threePorts.routes)) {
        if (entry.destination !== selectedPort) continue;
        const trail = entry.kind === "trail";
        const name = !trail && !gate.open ? t("portInspectClosed", { route: t(routeKey) }) : t(routeKey);
        actions.push(button(name, () => { selectedRoute = routeKey; }, trail === preferTrail));
      }
      actions.push(button(t("recruit"), () => announce(game.recruit)));
      display(t(selectedPort), t("portChooseRoute"), actions, focus);
      return;
    }
    if (path?.kind === "trail") {
      const finishing = detour === key;
      hint = finishing ? t("portTrailReady") : pending || t("portTrailHint");
      if (!detour || finishing) {
        actions.push(button(t(finishing ? "portTrailFinish" : "portTrailStart", { port: destination }),
          () => announce(() => game.deliver(key)), true));
      }
    } else if (key === "road") {
      hint = t(detour ? "cargoReady" : "roadStatus");
      actions.push(button(t(detour ? "finishRoad" : "startRoad"), () => announce(() => game.deliver("road")), true));
    } else if (route) {
      hint = route.open && pending ? pending : crossingHint(state, route, seat);
      if (route.canDeliver) {
        const coins = coinLabel(route.offer ?? 0);
        const label = ports ? t(route.offer > 0 ? "portPaidAction" : "portDeliveryAction", { coins, port: destination })
          : route.offer > 0 ? t("deliverPaid", { coins }) : t("deliver");
        actions.push(button(label, () => announce(() => game.deliver(key)), true));
      }
      if (route.canAsk && !detour) actions.push(button(t("ask"), () => { screen = { type: "quote", route }; }));
      if (route.canContest) actions.push(button(t("contestAction"), () => pass(seat, { type: "attack", route })));
    }
    if (ports && !key) hint = pending || t("portChooseStart");
    actions.push(button(t("recruit"), () => announce(game.recruit)));
    const label = path ? t(key) + " → " + destination : key ? t(key) : t("actionTitle", { seat });
    displayRouteActions(label, hint, actions, key, focus, ports ? portsView.routes.map(({ button }) => button) : routePins);
  }

  for (const pin of [...routePins, ...portsView.routes.map(({ button }) => button)]) pin.addEventListener("click", () => {
    if (pin.disabled) return;
    selectedRoute = selectedRoute === pin.dataset.route && !choosingAttack ? null : pin.dataset.route;
    selectedPort = selectedRoute ? threePorts.routes[selectedRoute]?.destination ?? null : null;
    choosingAttack = false;
    render(true);
  });
  for (const { key, button } of portsView.ports) button.addEventListener("click", () => {
    selectedPort = selectedPort === key && !selectedRoute ? null : key;
    selectedRoute = null;
    render(true);
  });

  function render(focus = false) {
    const step = playback.current();
    const rolling = step?.receipt.type === "rolled";
    const state = step?.before ?? game.view();
    const ports = state.board === threePorts.id;
    const choosingMode = screen?.type === "setup";
    const defense = step ? null : solo?.pendingDefense();
    const waitingForRoll = !step && !screen && !defense && state.phase === "roll" &&
      (!solo || state.active === solo.human);
    if (!waitingForRoll) rollWindow.close();
    renderChart(state);
    renderTurn(state);

    match.classList.toggle("solo", Boolean(solo));
    match.classList.toggle("is-setup", choosingMode);
    match.classList.toggle("is-result", Boolean(state.winner));
    match.classList.toggle("is-playing", Boolean(step));
    showVictoryStamp(Boolean(state.winner));
    crew.hidden = historyPanel.hidden = choosingMode;
    map.hidden = choosingMode || ports;
    portsView.controls.hidden = choosingMode || !ports;
    // Solo resolves ahead; the current roll also stays out of history until its reveal is played or skipped.
    const historyCount = step?.historyCount ?? history.length;
    renderHistory(historyCount - Number(rolling));

    if (!choosingMode) {
      renderCrew(state);
      const locked = Boolean(step || screen || defense || state.winner || state.phase === "roll");
      const route = step ? step.receipt.route : defense?.route ?? selectedRoute;
      if (ports) {
        portsView.render({ state, selectedRoute: route,
          selectedPort: threePorts.routes[route]?.destination ?? selectedPort, locked,
          history: history.slice(0, historyCount - Number(Boolean(step))), t,
          describe: (crossing) => mapStatus(crossing, state.active, locked ? null : state.players[state.active]),
        });
      } else renderRoutePins(state, solo?.human ?? state.active, route, locked);
    }

    if (step) {
      skipPlayback.textContent = t("skipAnimation");
      const message = rolling ? "" : localNotice(step.receipt);
      display(t("turnPlayback"), "", [skipPlayback], focus, false, message);
    } else if (choosingMode) {
      const controls = [
        button(t("threePortsStart"), () => startNewMatch("shared", undefined, threePorts.id), !slot.match),
        button(t("soloStart"), () => startNewMatch("solo")),
        button(t("drawSeats"), () => startNewMatch("shared")),
      ];
      if (slot.match) controls.unshift(button(t("continueMatch"), continueMatch, true));
      display(t("setupTitle"), t("setupHint"), controls, focus);
    } else if (state.winner) {
      renderResult(state, focus);
    } else if (waitingForRoll) {
      renderTideRoll(state, focus);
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
            notice = resolveAction(() => {
              game.quote(route.key, offer);
              return { type: "quote", seat: route.owner, route: route.key, offer };
            });
            screen = null;
          });
        }), focus, true);
    } else if (screen?.type === "attack" || screen?.type === "defense") {
      const { type, route, attack } = screen;
      const attacker = type === "attack";
      const seat = attacker ? state.active : route.owner;
      const min = attacker ? 1 : 0;
      const max = state.players[seat].strength;
      display(t(attacker ? "attackTitle" : "defenseTitle", { seat }), t("commitHint", { route: t(route.key) }),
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
    byId("open-help").setAttribute("aria-label", t("rules"));
    for (const element of document.querySelectorAll("[data-i18n]")) {
      element.textContent = t(element.dataset.i18n);
    }
    playback.refreshCaptions();
    render();
  }

  picker.addEventListener("change", updateLanguage);
  byId("open-help").addEventListener("click", () => {
    helpDialog.show({ title: t("rules"), html: byId("help-copy").innerHTML, closeLabel: t("closeHelp") });
  });
  dialogHost.addEventListener("click", event => {
    const choice = event.target.closest("[data-replace]")?.dataset.replace;
    if (choice) replaceDialog.close(choice);
  });
  function finishReplacement(choice) {
    const confirmed = choice === "replace";
    const next = replacement;
    replacement = null;
    if (!confirmed || !next) return;
    startNewMatch(next.mode, next.raw, next.board);
    if (!replaceDialog.open && !playback.start()) render(true);
  }
  updateLanguage();
  byId("startup").hidden = true;
  byId("match").hidden = false;
  byId("masthead-controls").hidden = false;
})();
