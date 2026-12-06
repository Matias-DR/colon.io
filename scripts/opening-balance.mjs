import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { createGame, order } from "../prototype/game.mjs";

const profiles = {
  delivery: { toll: 1, defenseCap: 2, captureBeforeAsking: false },
  crossing: { toll: 2, defenseCap: Infinity, captureBeforeAsking: true },
};
const rollsPerMatch = 11;
const soloSeed = [1, 3, 5, 5, 3, 1, 3, 1, 5, 3, 5];
const sharedSeed = [4, 5, 1, 3, 6, 6, 2, 4, 1, 5, 3];
const perSeat = (value) => Object.fromEntries(order.map((seat) => [seat, value()]));

export function weightedTides() {
  const paths = [];
  function extend(tide, rolls, weight) {
    if (rolls.length === rollsPerMatch) {
      paths.push({ rolls, weight });
      return;
    }
    const steps = new Map();
    for (const [die, delta] of [[1, -1], [3, 0], [5, 1]]) {
      const next = Math.max(0, Math.min(2, tide + delta));
      const step = steps.get(next) ?? { die, count: 0 };
      step.count++;
      steps.set(next, step);
    }
    for (const [next, { die, count }] of steps) {
      extend(next, [...rolls, die], weight * count);
    }
  }
  extend(1, [], 1);
  return paths;
}

export async function openingWithout(seat) {
  assert(order.includes(seat), "Unknown seat");
  if (seat === "C") return createGame;
  const engine = await readFile(new URL("../prototype/game.mjs", import.meta.url), "utf8");
  const initializer = 'const owners = { ford: "A", ferry: "B" };';
  const ford = seat === "A" ? "C" : "A";
  const ferry = seat === "B" ? "C" : "B";
  assert.equal(engine.split(initializer).length, 2, "Engine setup changed; review the counterfactual");
  const isolated = engine.replace(initializer, `const owners = { ford: "${ford}", ferry: "${ferry}" };`);
  return (await import("data:text/javascript;base64," + Buffer.from(isolated).toString("base64"))).createGame;
}

// These policies use public state only. In particular the defense never reads the attack bid.
function chooseAction(game, state, policy, paid, received, cashBlocked) {
  const { active, players, round, rounds, crossings } = state;
  const player = players[active];
  if (player.detour) return game.deliver("road");
  const owned = crossings.find((route) => route.canDeliver && route.owner === active);
  if (owned) return game.deliver(owned.key);

  const capture = round < rounds && crossings
    .filter((route) => route.canContest)
    .map((route) => ({ route, defense: Math.min(policy.defenseCap, players[route.owner].strength) }))
    .filter(({ defense }) => player.strength > defense)
    .sort((left, right) => left.defense - right.defense)[0];
  const contest = () => game.contest(capture.route.key, capture.defense + 1, capture.defense);
  if (capture && policy.captureBeforeAsking) return contest();

  for (const route of crossings.filter((route) => route.canAsk)) {
    game.quote(route.key, player.contracts > players[route.owner].contracts ? "refuse" : policy.toll);
  }
  const quoted = game.view().crossings.filter((route) => typeof route.offer === "number");
  const priced = quoted.filter((route) => route.canDeliver).sort((left, right) => left.offer - right.offer)[0];
  if (priced) {
    const receipt = game.deliver(priced.key);
    paid[active] += receipt.toll;
    received[priced.owner] += receipt.toll;
    return receipt;
  }
  if (quoted.length) cashBlocked[active]++;
  if (capture) return contest();
  return round < rounds ? game.deliver("road") : game.recruit();
}

export function scoreline(score, countTolls = true) {
  const most = Math.max(...order.map((seat) => score[seat][0]));
  const contracts = order.filter((seat) => score[seat][0] === most);
  const richest = Math.max(...contracts.map((seat) => score[seat][1]));
  const coins = countTolls ? contracts.filter((seat) => score[seat][1] === richest) : contracts;
  return { contracts, coins };
}

export function play(factory, rolls, profile, toll = profiles[profile]?.toll) {
  assert(Object.hasOwn(profiles, profile), "Unknown policy");
  assert(toll === 1 || toll === 2, "Use a legal paid quote");
  const policy = { ...profiles[profile], toll };
  assert.equal(rolls.length, rollsPerMatch);
  let drawn = 0;
  const game = factory({ rollDie: () => rolls[drawn++] });
  const paid = perSeat(() => 0);
  const received = perSeat(() => 0);
  const cashBlocked = perSeat(() => 0);
  let opening;
  let state = game.view();
  while (!state.winner) {
    if (state.phase === "roll") {
      game.rollTide();
      state = game.view();
    }
    const action = chooseAction(game, state, policy, paid, received, cashBlocked);
    opening ??= action;
    state = game.view();
  }
  assert.equal(drawn, rollsPerMatch);
  assert.equal(state.completedTurns, rollsPerMatch + 1);
  const score = perSeat(() => null);
  for (const seat of order) {
    score[seat] = [state.players[seat].contracts, state.players[seat].coins];
    assert.equal(score[seat][1], 3 - paid[seat] + received[seat], "Toll ledger mismatch");
  }
  const leaders = scoreline(score);
  const reason = leaders.contracts.length === 1 ? "contracts" : leaders.coins.length === 1 ? "coins" : "seat";
  assert.equal(state.winner.seat, leaders.coins[0]);
  assert.equal(state.winner.reason, reason);
  return { score, winner: state.winner, paid, received, cashBlocked, opening };
}

function summarize(factory, paths, profile, toll) {
  const seats = perSeat(() => ({
    contracts: 0, coins: 0, paid: 0, received: 0, cashBlocked: 0,
    contractLead: 0, lostTiedLeadOnCoins: 0, coinOrContractLead: 0, twoBehind: 0,
    wins: { contracts: 0, coins: 0, seat: 0 },
  }));
  let matches = 0;
  let paidMatches = 0;
  for (const { rolls, weight } of paths) {
    const { score, winner, paid, received, cashBlocked } = play(factory, rolls, profile, toll);
    const leaders = scoreline(score);
    matches += weight;
    paidMatches += weight * Number(order.some((seat) => paid[seat] > 0));
    seats[winner.seat].wins[winner.reason] += weight;
    for (const seat of order) {
      const totals = seats[seat];
      totals.contracts += weight * score[seat][0];
      totals.coins += weight * score[seat][1];
      totals.paid += weight * paid[seat];
      totals.received += weight * received[seat];
      totals.cashBlocked += weight * cashBlocked[seat];
      if (leaders.contracts.includes(seat)) {
        totals.contractLead += weight;
        if (!leaders.coins.includes(seat)) totals.lostTiedLeadOnCoins += weight;
      }
      if (leaders.coins.includes(seat)) totals.coinOrContractLead += weight;
      if (score[leaders.contracts[0]][0] - score[seat][0] >= 2) totals.twoBehind += weight;
    }
  }
  assert.equal(matches, 3 ** rollsPerMatch);
  assert.equal(order.reduce((sum, seat) => sum + Object.values(seats[seat].wins).reduce((a, b) => a + b), 0), matches);
  return { matches, paidMatches, seats };
}

async function main(command) {
  if (command === "--help") {
    console.log("Usage: node scripts/opening-balance.mjs [baseline]\nPrint weighted v0.1 and ownership-swap results as JSON.");
    return;
  }
  assert.equal(command, "baseline", "Use --help for valid commands");
  const paths = weightedTides();
  const report = { tidePaths: paths.length, profiles: {} };
  const without = { C: createGame, A: await openingWithout("A"), B: await openingWithout("B") };
  for (const profile of Object.keys(profiles)) {
    const scenarios = Object.fromEntries(order.map((seat) => [seat, summarize(without[seat], paths, profile)]));
    report.profiles[profile] = {
      without: scenarios,
      replays: [soloSeed, sharedSeed].map((rolls) => ({ rolls, ...play(createGame, rolls, profile) })),
    };
  }
  report.priceOnly = { profile: "delivery", toll: 2, ...summarize(createGame, paths, "delivery", 2) };
  console.log(JSON.stringify(report, null, 2));
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  await main(process.argv[2] ?? "baseline");
}
