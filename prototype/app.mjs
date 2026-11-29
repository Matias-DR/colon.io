import { createGame, order } from "./game.mjs";
import { translator } from "./i18n.mjs";

(() => {
  "use strict";

  const byId = (id) => document.getElementById(id);
  const offers = [0, 1, 2, "refuse"];
  const winReasons = { contracts: "winContracts", coins: "winCoins", seat: "winSeat" };
  let t = translator("en");
  let game = createGame();
  let seats = [];
  let screen = { type: "setup" };
  let notice = null;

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
    const element = node("button", label, primary ? "primary" : "");
    element.type = "button";
    element.addEventListener("click", () => {
      action();
      render(true);
    });
    return element;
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

  function pass(seat, next) {
    screen = { type: "pass", seat, next };
  }

  function announce(receipt) {
    notice = receipt;
    screen = null;
  }

  function localNotice() {
    if (!notice) return "";
    const { type, route, toll, offer, tide } = notice;
    const values = { ...notice, route: route && t(route) };
    if (type === "delivery" && toll) return t("paidDelivery", { ...values, coins: coinLabel(toll) });
    if (type === "quote") {
      if (offer === "refuse") return t("quoteRefused", values);
      if (offer === 0) return t("quoteFree", values);
      return t("quotePaid", { ...values, coins: coinLabel(offer) });
    }
    if (type === "rolled") return t(type, { ...values, tide: tideLabel(tide) });
    return t(type === "recruit" ? "recruited" : type, values);
  }

  function routeStatus(route, state) {
    const seat = route.owner;
    if (!route.open) return t("closed", { seat });
    if (route.offer === null) return t("open", { seat });
    if (route.offer === "refuse") return t("refused", { seat });
    if (route.offer === 0) return t("free", { seat });
    const affordable = state.players[state.active].coins >= route.offer;
    return t(affordable ? "toll" : "unaffordable", { seat, coins: coinLabel(route.offer) });
  }

  function renderBoard(state) {
    byId("tide").textContent = tideLabel(state.tide);
    const rows = state.crossings.map((route) => {
      byId("track-" + route.key).classList.toggle("closed", !route.open);
      const row = node("li", "");
      row.append(node("strong", t(route.key)), node("span", routeStatus(route, state), route.open ? "" : "closed"));
      return row;
    });
    const road = node("li", "");
    road.append(node("strong", t("road")), node("span", t("roadStatus")));
    byId("routes").replaceChildren(...rows, road);

    const ledger = order.map((seat) => {
      const data = state.players[seat];
      const row = node("tr", "", seats.length && state.active === seat ? "current" : "");
      const label = playerName(seat) + (seats.length ? " · P" + (seats.indexOf(seat) + 1) : "");
      const header = node("th", label);
      header.scope = "row";
      row.append(header, ...[data.contracts, data.coins, data.strength, t(data.detour ? "inTransit" : "noDetour")]
        .map((value) => node("td", value)));
      return row;
    });
    byId("totals").replaceChildren(...ledger);
  }

  function display(title, hint, controls, focus, grouped = false) {
    const heading = byId("command-title");
    heading.textContent = title;
    byId("prompt").textContent = hint;
    const target = byId("controls");
    target.classList.toggle("choices", grouped);
    target.replaceChildren(...controls);
    const update = byId("update");
    const message = localNotice();
    if (update.textContent !== message) update.textContent = message;
    if (focus) heading.focus();
  }

  function render(focus = false) {
    const state = game.view();
    renderBoard(state);
    byId("turn").textContent = !seats.length ? t("beforeTurn") : state.winner
      ? t("finalTurns", { turns: state.completedTurns })
      : t("roundTurn", { round: state.round, rounds: state.rounds, seat: state.active });

    if (screen?.type === "setup") {
      display(t("setupTitle"), t("setupHint"), [button(t("drawSeats"), drawSeats, true)], focus);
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
          return button(t("commit", { amount }), () => {
            if (attacker) pass(route.owner, { type: "defense", route, attack: amount });
            else screen = { type: "reveal", route, attack, defense: amount };
          });
        }), focus, true);
    } else if (screen?.type === "reveal") {
      const { route, attack, defense } = screen;
      display(t("revealTitle"), t("revealHint"),
        [button(t("reveal"), () => announce(game.contest(route.key, attack, defense)), true)], focus);
    } else if (state.winner) {
      display(t("wins", { seat: state.winner.seat }), t(winReasons[state.winner.reason]),
        [button(t("newMatch"), () => { game = createGame(); seats = []; screen = { type: "setup" }; notice = null; })], focus);
    } else if (state.phase === "roll") {
      const { active: seat } = state;
      display(t("passTo", { seat }), t("rollHint"),
        [button(t("rollFor", { seat }), () => { notice = { type: "rolled", ...game.rollTide() }; }, true)], focus);
    } else {
      const next = [];
      const detour = state.players[state.active].detour;
      for (const route of state.crossings) {
        const name = t(route.key);
        if (route.canDeliver) {
          const label = route.offer > 0 ? t("deliverPaid", { route: name, coins: coinLabel(route.offer) })
            : t("deliver", { route: name });
          next.push(button(label, () => announce(game.deliver(route.key)), true));
        }
        if (route.canAsk && !detour) next.push(button(t("ask", { route: name }), () => { screen = { type: "quote", route }; }));
        if (route.canContest) next.push(button(t("contestRoute", { route: name }), () => pass(state.active, { type: "attack", route })));
      }
      next.push(button(t(detour ? "finishRoad" : "startRoad"), () => announce(game.deliver("road")), detour));
      next.push(button(t("recruit"), () => announce(game.recruit())));
      display(t("actionTitle", { seat: state.active }), t("actionHint"), next, focus);
    }
  }

  const picker = byId("language");
  function updateLanguage() {
    const language = picker.value;
    t = translator(language);
    document.documentElement.lang = language;
    document.title = t("pageTitle");
    for (const element of document.querySelectorAll("[data-i18n]")) {
      const label = t(element.dataset.i18n);
      element.textContent = element.closest(".chart-labels") ? label.toLocaleUpperCase(language) : label;
    }
    render();
  }

  picker.addEventListener("change", updateLanguage);
  updateLanguage();
  byId("startup").hidden = true;
  byId("match").hidden = false;
  byId("language-picker").hidden = false;
})();
