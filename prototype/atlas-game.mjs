import { atlasMap as map, atlasSeats as seats, atlasTides as tides } from "./atlas-map.mjs";

export const atlasSaveKey = "riskon.tidal-atlas.v1";

const { routes, sites, links, homes, rules } = map;
const turnLimit = seats.length * rules.rounds;
const startingOwners = Object.fromEntries(Object.values(routes).filter(({ owner }) => owner)
  .map(({ id, owner }) => [id, owner]));
const dieIsValid = (die) => Number.isInteger(die) && die >= 1 && die <= 6;
const between = (value, min, max) => Number.isInteger(value) && value >= min && value <= max;
const otherEnd = (route, site) => route.from === site ? route.to : route.from;
const defaultRoll = () => 1 + Math.floor(Math.random() * 6);

export function createAtlasGame({ rollDie = defaultRoll, checkpoint } = {}) {
  if (checkpoint !== undefined && (checkpoint?.board !== map.id ||
    !Array.isArray(checkpoint.turns) || checkpoint.turns.length > turnLimit)) throw new Error("Invalid Atlas save.");
  const openingDie = checkpoint === undefined ? rollDie() : checkpoint.openingDie;
  if (!dieIsValid(openingDie)) throw new Error("Expected a six-sided tide die.");
  let tideIndex = Math.floor((openingDie - 1) / 2);
  let players = Object.fromEntries(seats.map((seat) => [seat, {
    site: homes[seat], deliveries: 0, lastMarket: null, coins: rules.startCoins, strength: rules.startStrength,
  }]));
  let owners = { ...startingOwners };
  const turnRecords = [];
  const history = [];
  const complete = () => turnRecords.length === turnLimit;
  const tide = () => tides[tideIndex];
  const seatToPlay = () => {
    if (complete()) throw new Error("The Atlas match is over.");
    return seats[turnRecords.length % seats.length];
  };
  const isOpen = (route) => route.closedAt !== tide();

  function plan(path = []) {
    if (!Array.isArray(path) || path.length > rules.stride) throw new Error("Choose up to two legs.");
    const visited = [players[seatToPlay()].site];
    let crossing = null;
    for (const id of path) {
      const from = visited.at(-1);
      const route = links[from].find((edge) => edge.id === id);
      if (!route) throw new Error("Each leg must connect to the caravan.");
      const to = otherEnd(route, from);
      if (visited.includes(to)) throw new Error("A journey cannot backtrack.");
      if (route.kind === "gate") {
        if (crossing) throw new Error("Choose at most one crossing per journey.");
        if (!isOpen(route)) throw new Error("That crossing is closed at this tide.");
        crossing = { route, owner: owners[route.id] };
      }
      visited.push(to);
    }
    const last = visited.at(-1);
    const choices = path.length >= rules.stride ? [] : links[last]
      .filter((route) => !visited.includes(otherEnd(route, last)) &&
        (route.kind === "road" || !crossing && isOpen(route)))
      .map((route) => ({ route, to: otherEnd(route, last), owner: owners[route.id] ?? null }));
    return { sites: visited, crossing, choices };
  }

  function advance(input, nextDie) {
    const seat = seatToPlay();
    const nextPlayers = Object.fromEntries(seats.map((player) => [player, { ...players[player] }]));
    const player = nextPlayers[seat];
    const nextOwners = { ...owners };
    const type = input?.type;
    let action;
    let event = { type, seat };

    if (type === "travel") {
      const { path, passage } = input;
      if (!Array.isArray(path) || !path.length) throw new Error("Choose a route.");
      const journey = plan(path);
      const owner = journey.crossing?.owner;
      let toll = null;
      if (owner && owner !== seat) {
        if (!between(passage, 0, 2)) throw new Error("The rival must authorize passage.");
        if (passage > player.coins) throw new Error("You cannot afford that toll.");
        player.coins -= passage;
        nextPlayers[owner].coins += passage;
        toll = { seat: owner, amount: passage };
      } else if (passage !== undefined) {
        throw new Error("Passage is not required for that journey.");
      }
      player.site = journey.sites.at(-1);
      const market = sites[player.site].market && player.lastMarket !== player.site ? player.site : null;
      if (market) {
        player.deliveries += 1;
        player.lastMarket = market;
      }
      action = { type, path: [...path], ...(toll && { passage }) };
      event = { ...event, sites: journey.sites, market, toll };
    } else if (type === "contest") {
      const { route: id, attack, defense } = input;
      const route = links[player.site].find((edge) => edge.id === id && edge.kind === "gate");
      if (!route || owners[id] === seat || !isOpen(route)) throw new Error("Choose an adjacent open rival crossing.");
      const defender = owners[id];
      const rival = nextPlayers[defender];
      if (!between(attack, 1, player.strength) || !between(defense, 0, rival.strength)) {
        throw new Error("A strength commitment is out of range.");
      }
      player.strength -= attack;
      rival.strength -= defense;
      if (attack > defense) nextOwners[id] = seat;
      action = { type, route: id, attack, defense };
      event = { ...event, route: id, defender, attack, defense, owner: nextOwners[id] };
    } else if (type === "recruit") {
      const gained = Math.min(rules.recruitStrength, rules.maxStrength - player.strength);
      if (!gained) throw new Error("This caravan is already at full strength.");
      player.strength += gained;
      action = { type };
      event = { ...event, gained };
    } else {
      throw new Error("Choose an Atlas action.");
    }

    const finalTurn = turnRecords.length + 1 === turnLimit;
    const die = nextDie(finalTurn);
    if (finalTurn ? die !== null : !dieIsValid(die)) throw new Error("Invalid tide roll.");
    if (die !== null) {
      const change = die <= 2 ? -1 : die >= 5 ? 1 : 0;
      tideIndex = Math.min(tides.length - 1, Math.max(0, tideIndex + change));
    }
    players = nextPlayers;
    owners = nextOwners;
    turnRecords.push({ action, die });
    const receipt = { ...event, die, tide: tide() };
    history.push(receipt);
    return structuredClone(receipt);
  }

  function result() {
    let leaders = [...seats];
    const counts = Object.values(owners);
    for (const [reason, value] of [
      ["deliveries", (seat) => players[seat].deliveries],
      ["coins", (seat) => players[seat].coins],
      ["control", (seat) => counts.filter((owner) => owner === seat).length],
    ]) {
      const best = Math.max(...leaders.map(value));
      leaders = leaders.filter((seat) => value(seat) === best);
      if (leaders.length === 1) return { seats: leaders, reason };
    }
    return { seats: leaders, reason: "shared" };
  }

  if (checkpoint) {
    for (const { action, die } of checkpoint.turns) advance(action, () => die);
  }

  return Object.freeze({
    plan,
    play: (action) => advance(action, (finalTurn) => finalTurn ? null : rollDie()),
    view: () => structuredClone({
      active: complete() ? null : seatToPlay(), players, owners, tide: tide(), history,
      completed: turnRecords.length, round: Math.min(rules.rounds, Math.floor(turnRecords.length / seats.length) + 1),
      die: history.at(complete() ? -2 : -1)?.die ?? openingDie, result: complete() ? result() : null,
    }),
    save: () => JSON.stringify({ board: map.id, openingDie, turns: turnRecords }),
  });
}

export function restoreAtlasGame(raw, options) {
  if (typeof raw !== "string" || raw.length > 16_000) return null;
  try {
    return createAtlasGame({ ...options, checkpoint: JSON.parse(raw) });
  } catch {
    return null;
  }
}
