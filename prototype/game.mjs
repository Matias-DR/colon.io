const order = Object.freeze(["C", "A", "B"]);
const tides = ["Low", "Middle", "High"];
const rounds = 4;
const turnLimit = order.length * rounds;
const passageOffers = [0, 1, 2, "refuse"];
const routes = {
  ford: { name: "Stone Ford", closedAt: "High" },
  ferry: { name: "Harbor Ferry", closedAt: "Low" },
};

const rollIsValid = (die) => Number.isInteger(die) && die >= 1 && die <= 6;
const inRange = (value, max) => Number.isInteger(value) && value >= 0 && value <= max;
const record = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const hasFields = (value, fields) => record(value) && Object.keys(value).length === fields.length &&
  fields.every((key) => Object.hasOwn(value, key));
const copyPlayers = (players) => Object.fromEntries(order.map((seat) => [seat, { ...players[seat] }]));

function readCheckpoint(value) {
  const invalid = () => { throw new Error("Invalid checkpoint."); };
  if (!hasFields(value, ["phase", "completedTurns", "tideIndex", "lastRoll", "players", "owners", "offers"])) invalid();
  const { phase, completedTurns, tideIndex, lastRoll, players, owners, offers } = value;
  if (!inRange(completedTurns, turnLimit) || !inRange(tideIndex, tides.length - 1)) invalid();
  if (completedTurns === turnLimit ? phase !== "ended" :
    phase !== "act" && !(phase === "roll" && completedTurns > 0)) invalid();
  const hasRolled = completedTurns > (phase === "roll" ? 1 : 0);
  if (hasRolled ? !rollIsValid(lastRoll) : lastRoll !== null || tideIndex !== 1) invalid();

  if (!hasFields(players, order)) invalid();
  for (const [index, seat] of order.entries()) {
    const player = players[seat];
    const turns = Math.floor((completedTurns + order.length - 1 - index) / order.length);
    if (!hasFields(player, ["strength", "coins", "contracts", "detour"]) ||
      !inRange(player.strength, 3 + 2 * turns) || !inRange(player.coins, 3 * order.length) ||
      !inRange(player.contracts, turns) || typeof player.detour !== "boolean") invalid();
  }
  if (order.reduce((sum, seat) => sum + players[seat].coins, 0) !== 3 * order.length) invalid();
  if (!hasFields(owners, Object.keys(routes)) || !Object.values(owners).every((seat) => order.includes(seat))) invalid();
  if (!record(offers) || Object.entries(offers).some(([key, offer]) =>
    phase !== "act" || !Object.hasOwn(routes, key) || !passageOffers.includes(offer) ||
    owners[key] === order[completedTurns % order.length] || routes[key].closedAt === tides[tideIndex])) invalid();

  return { ...value, players: copyPlayers(players), owners: { ...owners }, offers: { ...offers } };
}

function createGame({ rollDie = () => 1 + Math.floor(Math.random() * 6), checkpoint: saved } = {}) {
  const initial = saved === undefined ? null : readCheckpoint(saved);
  const players = initial?.players ?? Object.fromEntries(order.map((seat) => [
    seat, { strength: 3, coins: 3, contracts: 0, detour: false },
  ]));
  const owners = initial?.owners ?? { ford: "A", ferry: "B" };
  const offers = new Map(Object.entries(initial?.offers ?? {}));
  let tideIndex = initial?.tideIndex ?? 1;
  let completedTurns = initial?.completedTurns ?? 0;
  let lastRoll = initial?.lastRoll ?? null;
  let phase = initial?.phase ?? "act";

  const active = () => order[completedTurns % order.length];
  const tide = () => tides[tideIndex];

  function checkAction() {
    if (phase === "ended") throw new Error("The match is over.");
    if (phase !== "act") throw new Error("First roll the tide.");
  }

  function describe(key) {
    if (!Object.hasOwn(routes, key)) throw new Error("Choose a contested crossing.");
    const { name, closedAt } = routes[key];
    return { key, name, owner: owners[key], open: tide() !== closedAt, offer: offers.get(key) ?? null };
  }

  function deliveryProblem(route) {
    const seat = active();
    if (players[seat].detour) return "You must finish Ridge Road on your next delivery.";
    if (!route.open) return "That crossing is closed.";
    if (route.owner === seat) return null;
    if (typeof route.offer !== "number") return "You do not have passage.";
    if (players[seat].coins < route.offer) return "You cannot afford this toll.";
    return null;
  }

  function contestProblem(route) {
    if (!route.open) return "That crossing is closed.";
    if (route.owner === active()) return "You already control that crossing.";
    if (!players[active()].strength) return "You need at least 1 strength.";
    return null;
  }

  function resolveWinner() {
    const contracts = Math.max(...order.map((seat) => players[seat].contracts));
    const leaders = order.filter((seat) => players[seat].contracts === contracts);
    if (leaders.length === 1) return { seat: leaders[0], reason: "contracts" };
    const coins = Math.max(...leaders.map((seat) => players[seat].coins));
    const tied = leaders.filter((seat) => players[seat].coins === coins);
    return { seat: tied[0], reason: tied.length === 1 ? "coins" : "seat" };
  }

  function finish(result) {
    completedTurns += 1;
    offers.clear();
    phase = completedTurns === turnLimit ? "ended" : "roll";
    return result;
  }

  function view() {
    return {
      phase, completedTurns, tide: tide(), lastRoll, rounds,
      round: Math.min(rounds, 1 + Math.floor(completedTurns / order.length)),
      active: phase === "ended" ? null : active(),
      players: copyPlayers(players),
      crossings: Object.keys(routes).map((key) => {
        const route = describe(key);
        return {
          ...route,
          canAsk: phase === "act" && route.open && route.owner !== active() && route.offer === null,
          canDeliver: phase === "act" && !deliveryProblem(route),
          canContest: phase === "act" && !contestProblem(route),
        };
      }),
      winner: phase === "ended" ? resolveWinner() : null,
    };
  }

  function checkpoint() {
    return {
      phase, completedTurns, tideIndex, lastRoll,
      players: copyPlayers(players), owners: { ...owners }, offers: Object.fromEntries(offers),
    };
  }

  function rollTide() {
    if (phase !== "roll") throw new Error("The match is not awaiting a tide roll.");
    const die = rollDie();
    if (!rollIsValid(die)) throw new Error("Roll a six-sided die.");
    lastRoll = die;
    const step = die <= 2 ? -1 : die >= 5 ? 1 : 0;
    tideIndex = Math.max(0, Math.min(tides.length - 1, tideIndex + step));
    phase = "act";
    return { die, tide: tide() };
  }

  function quote(key, offer) {
    checkAction();
    const route = describe(key);
    if (!route.open || route.owner === active()) throw new Error("Choose an open rival crossing.");
    if (offers.has(key)) throw new Error("The controller has already answered this turn.");
    if (!passageOffers.includes(offer)) throw new Error("Choose free, 1 coin, 2 coins, or refuse.");
    offers.set(key, offer);
  }

  function deliver(key) {
    checkAction();
    const seat = active();
    const player = players[seat];
    let toll = 0;
    if (key === "road") {
      player.detour = !player.detour;
      if (player.detour) return finish({ type: "detour", seat, route: key });
    } else {
      const route = describe(key);
      const problem = deliveryProblem(route);
      if (problem) throw new Error(problem);
      if (route.owner !== seat) {
        toll = route.offer;
        player.coins -= toll;
        players[route.owner].coins += toll;
      }
    }
    player.contracts += 1;
    return finish({ type: "delivery", seat, route: key, toll });
  }

  function contest(key, attack, defense) {
    checkAction();
    const route = describe(key);
    const problem = contestProblem(route);
    if (problem) throw new Error(problem);
    const seat = active();
    const defender = route.owner;
    if (!Number.isInteger(attack) || attack < 1 || attack > players[seat].strength ||
        !Number.isInteger(defense) || defense < 0 || defense > players[defender].strength) {
      throw new Error("A strength commitment is out of range.");
    }
    players[seat].strength -= attack;
    players[defender].strength -= defense;
    if (attack > defense) owners[key] = seat;
    return finish({ type: "contest", seat, defender, route: key, attack, defense, owner: owners[key] });
  }

  function recruit() {
    checkAction();
    const seat = active();
    players[seat].strength += 2;
    return finish({ type: "recruit", seat });
  }

  return Object.freeze({ view, checkpoint, rollTide, quote, deliver, contest, recruit });
}

export { createGame, order };
