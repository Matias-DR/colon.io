(() => {
  "use strict";

  const { createGame, order } = globalThis.ColonGame;
  const byId = (id) => document.getElementById(id);
  const routeNames = { ford: "Stone Ford", ferry: "Harbor Ferry", road: "Ridge Road" };
  const choices = [["Allow free passage", 0], ["Charge 1 coin", 1], ["Charge 2 coins", 2], ["Refuse passage", "refuse"]];
  let game = createGame();
  let seats = [];
  let screen = { type: "setup" };
  let message = "";

  const playerName = (seat) => "Seat " + seat;
  const coinLabel = (coins) => coins + (coins === 1 ? " coin" : " coins");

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
    message = "Seats drawn. Player " + (seats.indexOf("C") + 1) + " takes the first turn.";
  }

  function pass(seat, next) {
    screen = { type: "pass", seat, next };
  }

  function announce(receipt) {
    const { seat, route, type } = receipt;
    if (type === "delivery") {
      message = playerName(seat) + " completed a contract via " + routeNames[route] +
        (receipt.toll ? " and paid " + coinLabel(receipt.toll) + "." : ".");
    } else if (type === "detour") {
      message = playerName(seat) + " started Ridge Road. No contract scored yet.";
    } else if (type === "contest") {
      message = playerName(seat) + " spent " + receipt.attack + "; " + playerName(receipt.defender) +
        " spent " + receipt.defense + ". " + playerName(receipt.owner) + " controls " + routeNames[route] + ".";
    } else {
      message = playerName(seat) + " recruited 2 strength.";
    }
    screen = null;
  }

  function routeStatus(route, state) {
    if (!route.open) return "Closed · " + playerName(route.owner) + " retains control";
    const controller = "Open · " + playerName(route.owner);
    if (route.offer === null) return controller;
    if (route.offer === "refuse") return controller + " refused passage";
    if (route.offer === 0) return controller + " allows free passage";
    const affordable = state.players[state.active].coins >= route.offer;
    return controller + " asks " + coinLabel(route.offer) + (affordable ? "" : " · unaffordable");
  }

  function renderBoard(state) {
    byId("tide").textContent = state.tide + " tide";
    const rows = state.crossings.map((route) => {
      byId("track-" + route.key).classList.toggle("closed", !route.open);
      const row = node("li", "");
      row.append(node("strong", route.name), node("span", routeStatus(route, state), route.open ? "" : "closed"));
      return row;
    });
    const road = node("li", "");
    road.append(node("strong", routeNames.road), node("span", "Always open · two actions"));
    byId("routes").replaceChildren(...rows, road);

    const ledger = order.map((seat) => {
      const data = state.players[seat];
      const row = node("tr", "", seats.length && state.active === seat ? "current" : "");
      const label = playerName(seat) + (seats.length ? " · P" + (seats.indexOf(seat) + 1) : "");
      const header = node("th", label);
      header.scope = "row";
      row.append(header, ...[data.contracts, data.coins, data.strength, data.detour ? "In transit" : "None"]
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
    if (byId("update").textContent !== message) byId("update").textContent = message;
    if (focus) heading.focus();
  }

  function render(focus = false) {
    const state = game.view();
    renderBoard(state);
    byId("turn").textContent = !seats.length ? "Before the first turn" : state.winner
      ? "Final score · " + state.completedTurns + " turns"
      : "Round " + state.round + " of " + state.rounds + " · " + playerName(state.active);

    if (screen?.type === "setup") {
      display("Draw your seats", "Share one device. Pick who is Player 1, 2, and 3; the draw assigns each a seat.",
        [button("Draw seats and start", drawSeats, true)], focus);
    } else if (screen?.type === "pass") {
      const { seat, next } = screen;
      display("Pass to " + playerName(seat), "Only the named player should look at the next screen.",
        [button("Continue as " + playerName(seat), () => { screen = next; }, true)], focus);
    } else if (screen?.type === "quote") {
      const { route } = screen;
      display(playerName(route.owner) + ": decide passage", playerName(state.active) + " requests " + route.name +
        ". Discuss the price before choosing one final reply.",
      choices.map(([label, offer]) => button(label, () => {
        game.quote(route.key, offer);
        message = playerName(route.owner) + (offer === "refuse" ? " refused passage at " : " offered " +
          (offer === 0 ? "free passage at " : "passage for " + coinLabel(offer) + " at ")) + route.name + ".";
        screen = null;
      })), focus, true);
    } else if (screen?.type === "attack" || screen?.type === "defense") {
      const { type, route, attack } = screen;
      const attacker = type === "attack";
      const seat = attacker ? state.active : route.owner;
      const min = attacker ? 1 : 0;
      const max = state.players[seat].strength;
      display(playerName(seat) + ": commit strength",
        "Private choice for " + route.name + ". Your choice locks immediately; both sides spend what they commit.",
        Array.from({ length: max - min + 1 }, (_, index) => {
          const amount = min + index;
          return button("Commit " + amount, () => {
            if (attacker) pass(route.owner, { type: "defense", route, attack: amount });
            else screen = { type: "reveal", route, attack, defense: amount };
          });
        }), focus, true);
    } else if (screen?.type === "reveal") {
      const { route, attack, defense } = screen;
      display("Both choices are locked", "Everyone can look now. Higher commitment takes control; the defender keeps a tie.",
        [button("Reveal both commitments", () => announce(game.contest(route.key, attack, defense)), true)], focus);
    } else if (state.winner) {
      const reasons = { contracts: "Most completed contracts.", coins: "Tied on contracts; most coins wins.",
        seat: "Tied on contracts and coins; seat order decides (C, A, B)." };
      display(playerName(state.winner.seat) + " wins", reasons[state.winner.reason],
        [button("Set up a new match", () => { game = createGame(); seats = []; screen = { type: "setup" }; message = ""; })], focus);
    } else if (state.phase === "roll") {
      display("Pass to " + playerName(state.active), "Reveal the tide before choosing this turn's action.",
        [button("Roll tide for " + playerName(state.active), () => {
          const result = game.rollTide();
          message = "Rolled " + result.die + ". " + result.tide + " tide.";
        }, true)], focus);
    } else {
      const next = [];
      const detour = state.players[state.active].detour;
      for (const route of state.crossings) {
        if (route.canDeliver) {
          const toll = route.offer > 0 ? " · pay " + coinLabel(route.offer) : "";
          next.push(button("Deliver via " + route.name + toll, () => announce(game.deliver(route.key)), true));
        }
        if (route.canAsk && !detour) next.push(button("Ask for " + route.name, () => { screen = { type: "quote", route }; }));
        if (route.canContest) next.push(button("Contest " + route.name, () => pass(state.active, { type: "attack", route })));
      }
      next.push(button(detour ? "Finish Ridge Road delivery" : "Start Ridge Road detour",
        () => announce(game.deliver("road")), detour));
      next.push(button("Recruit 2 strength", () => announce(game.recruit())));
      display(playerName(state.active) + ": choose an action",
        "Deliver, contest, or recruit. Asking for passage does not spend your turn.", next, focus);
    }
  }

  render();
})();
