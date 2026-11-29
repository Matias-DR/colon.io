export function createSoloMatch(game, human) {
  let pending = null;

  // An opponent's defense depends on public strength, never on the attack bid.
  const botDefense = (player) => Math.min(2, player.strength);

  function humanTurn() {
    const state = game.view();
    if (pending || state.active !== human || state.phase !== "act") throw new Error("Wait for your turn.");
    return state;
  }

  function advance() {
    const actions = [];
    while (!pending) {
      const state = game.view();
      if (state.winner) break;
      if (state.phase === "roll") {
        game.rollTide();
        continue;
      }
      if (state.active === human) break;

      const player = state.players[state.active];
      const delivery = state.crossings.find((route) => route.canDeliver);
      if (player.detour || delivery) {
        actions.push(game.deliver(player.detour ? "road" : delivery.key));
        continue;
      }

      const target = state.crossings.find((route) => route.canContest);
      if (target && player.strength >= 2 && state.round > 1 && state.round < state.rounds) {
        const defender = state.players[target.owner];
        const attack = Math.min(player.strength, defender.strength + 1);
        if (target.owner === human) {
          pending = { attacker: state.active, route: target.key, attack };
          break;
        }
        actions.push(game.contest(target.key, attack, botDefense(defender)));
      } else {
        actions.push(state.round < state.rounds ? game.deliver("road") : game.recruit());
      }
    }
    return actions;
  }

  function ask(key) {
    const state = humanTurn();
    const route = state.crossings.find((crossing) => crossing.key === key);
    if (!route?.canAsk) throw new Error("Passage cannot be requested here.");
    const offer = state.players[human].contracts > state.players[route.owner].contracts ? "refuse" : 1;
    game.quote(key, offer);
    return { type: "quote", route: key, seat: route.owner, offer };
  }

  function contest(key, attack) {
    const state = humanTurn();
    const route = state.crossings.find((crossing) => crossing.key === key);
    if (!route?.canContest) throw new Error("This crossing cannot be contested.");
    return game.contest(key, attack, botDefense(state.players[route.owner]));
  }

  function defend(amount) {
    if (!pending) throw new Error("No challenge to defend.");
    const result = game.contest(pending.route, pending.attack, amount);
    pending = null;
    return result;
  }

  return Object.freeze({
    human, advance, ask, contest, defend,
    pendingDefense: () => pending && { route: pending.route, attacker: pending.attacker },
    deliver: (key) => { humanTurn(); return game.deliver(key); },
    recruit: () => { humanTurn(); return game.recruit(); },
  });
}
