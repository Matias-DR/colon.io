import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { createGame } from "../prototype/game.mjs";
import {
  extraStartingStrength, openingRoadShortcut, openingWithout, play, ridgeRoadEscort, scoreline, weightedTides,
} from "./opening-balance.mjs";

test("weighted tide paths represent every equiprobable fall/stay/rise sequence", () => {
  const paths = weightedTides();
  assert.equal(paths.length, 19_601);
  assert.equal(paths.reduce((sum, path) => sum + path.weight, 0), 177_147);
  const traces = paths.map(({ rolls }) => {
    const game = createGame({ rollDie: () => rolls[game.view().completedTurns - 1] });
    return rolls.map(() => { game.recruit(); return game.rollTide().tide; }).join("/");
  });
  assert.equal(new Set(traces).size, paths.length);
  assert.equal(paths.find(({ rolls }) => rolls.every((roll) => roll === 1)).weight, 1024);
});

test("steady Middle tide transfers actual tolls and resolves an engine win on coins", () => {
  const rolls = Array(11).fill(3);
  const match = play(createGame, rolls, "delivery");
  assert.deepEqual(match.winner, { seat: "A", reason: "coins" });
  assert.deepEqual(match.score, { C: [3, 0], A: [4, 6], B: [4, 3] });
  assert.deepEqual(match.paid, { C: 3, A: 0, B: 0 });
  assert.deepEqual(match.received, { C: 0, A: 3, B: 0 });
  assert.equal(match.cashBlocked.C, 1);
  assert.deepEqual(scoreline(match.score), { contracts: ["A", "B"], coins: ["A"] });
  assert.deepEqual(scoreline(match.score, false), { contracts: ["A", "B"], coins: ["A", "B"] });
});

test("swapping Ford access preserves turn positions but moves the exposure to tolls", async () => {
  const alternate = await openingWithout("A");
  const match = play(alternate, Array(11).fill(3), "delivery");
  assert.equal(alternate().view().active, "C");
  assert.deepEqual(alternate().view().crossings.map(({ owner }) => owner), ["C", "B"]);
  assert.deepEqual(match.score, { C: [4, 6], A: [3, 0], B: [4, 3] });
  assert.deepEqual(match.winner, { seat: "C", reason: "coins" });
  const other = await openingWithout("B");
  assert.deepEqual(other().view().crossings.map(({ owner }) => owner), ["A", "C"]);
});

test("changing only the requested price can block delivery and prompt a contest", () => {
  const rolls = Array(11).fill(3);
  const match = play(createGame, rolls, "delivery", 2);
  assert.deepEqual(match.opening, { type: "delivery", seat: "C", route: "ford", toll: 2 });
  assert.equal(match.cashBlocked.C, 1);
  assert.deepEqual(match.score, { C: [3, 5], A: [3, 1], B: [4, 3] });
  assert.deepEqual(match.winner, { seat: "B", reason: "contracts" });
});

test("extra opening strength can win the 4–3 contest and pays the full bid", async () => {
  const trial = await extraStartingStrength();
  const game = trial({ rollDie: () => 5 });
  const control = createGame({ rollDie: () => 5 });
  const start = control.view();
  assert.deepEqual(game.view(), { ...start, players: {
    ...start.players, C: { ...start.players.C, strength: 4 },
  } });

  assert.equal(control.contest("ford", 3, 3).owner, "A");
  assert.equal(game.contest("ford", 4, 3).owner, "C");
  const { players } = game.view();
  assert.deepEqual(players.C, { strength: 0, coins: 3, contracts: 0, detour: false });
  assert.deepEqual(players.A, { strength: 0, coins: 3, contracts: 0, detour: false });
  assert.deepEqual(game.rollTide(), control.rollTide());
  assert.equal(game.view().crossings[0].open, false);
});

test("extra opening strength does not change the right to refuse or the paid quote", async () => {
  const trial = await extraStartingStrength();
  const game = trial();
  game.quote("ford", "refuse");
  game.quote("ferry", 2);
  assert.deepEqual(game.view().crossings.map(({ canDeliver }) => canDeliver), [false, true]);
  assert.equal(game.view().players.C.coins, 3);
  assert.equal(game.deliver("ferry").toll, 2);
  assert.equal(game.view().players.C.coins, 1);
  assert.equal(game.view().players.B.coins, 5);
  assert.equal(game.view().players.C.contracts, 1);
});

test("the opening detour can be finished early by paying strength, but is optional and cannot repeat", async () => {
  const trial = await openingRoadShortcut();
  const game = trial({ rollDie: () => 3 });
  assert.equal(game.view().openingRoadCost, 2);
  assert.deepEqual(game.deliver("road", true), { type: "delivery", seat: "C", route: "road", toll: 0 });
  assert.deepEqual(game.view().players.C, { strength: 1, coins: 3, contracts: 1, detour: false });
  assert.deepEqual(game.view().crossings.map(({ owner }) => owner), ["A", "B"]);
  game.rollTide();
  assert.equal(game.view().openingRoadCost, null);
  assert.throws(() => game.deliver("road", true), /opening shortcut/i);
  assert.equal(game.deliver("road").type, "detour");
  assert.equal(game.view().players.A.contracts, 0);
  assert.equal(game.view().players.A.detour, true);

  const normal = trial();
  assert.equal(normal.deliver("road").type, "detour");
  assert.deepEqual(normal.view().players.C, { strength: 3, coins: 3, contracts: 0, detour: true });
});

test("the starting player without a crossing may escort denied loads only while eligible", async () => {
  const trial = await ridgeRoadEscort();
  const steady = () => trial({ rollDie: () => 3 });
  const escort = (game) => game.deliver("road", true);
  const advance = (game) => {
    for (const seat of ["A", "B"]) {
      game.rollTide();
      assert.equal(game.view().active, seat);
      game.recruit();
    }
    game.rollTide();
    assert.equal(game.view().active, "C");
  };
  const reject = (game) => {
    const before = game.view();
    assert.throws(() => escort(game), /escort is unavailable/i);
    assert.deepEqual(game.view(), before);
  };
  const game = steady();
  for (let delivered = 1; delivered <= 3; delivered++) {
    game.quote("ford", "refuse");
    game.quote("ferry", "refuse");
    const before = game.view();
    assert.equal(before.escortCost, 1);
    assert.deepEqual(escort(game), { type: "delivery", seat: "C", route: "road", toll: 0 });
    const after = game.view();
    assert.deepEqual(after.players, { ...before.players,
      C: { strength: 3 - delivered, coins: 3, contracts: delivered, detour: false },
    });
    assert.deepEqual(after.crossings.map(({ owner, offer }) => [owner, offer]), [["A", null], ["B", null]]);
    assert.equal(after.completedTurns, before.completedTurns + 1);
    assert.equal(after.phase, "roll");
    advance(game);
  }
  reject(game);
  assert.deepEqual(game.deliver("road"), { type: "detour", seat: "C", route: "road" });
  assert.equal(game.view().players.C.contracts, 3);

  const normal = steady();
  assert.equal(normal.deliver("road").type, "detour");
  advance(normal);
  reject(normal);
  assert.equal(normal.deliver("road").type, "delivery");
  assert.deepEqual(normal.view().players.C, { strength: 3, coins: 3, contracts: 1, detour: false });

  const contested = steady();
  assert.equal(contested.contest("ford", 1, 0).owner, "C");
  contested.rollTide();
  assert.equal(contested.view().active, "A");
  reject(contested);
  contested.recruit();
  contested.rollTide();
  contested.recruit();
  contested.rollTide();
  assert.equal(contested.view().active, "C");
  reject(contested);
});

const harnessPath = fileURLToPath(new URL("./opening-balance.mjs", import.meta.url));
function runReport(command) {
  const result = spawnSync(process.execPath, [harnessPath, command], { encoding: "utf8", timeout: 45_000 });
  assert.ifError(result.error);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stderr, "");
  const report = JSON.parse(result.stdout);
  assert.equal(report.tidePaths, 19_601);
  assert.deepEqual(Object.keys(report.profiles), ["delivery", "crossing"]);
  return report;
}

for (const command of ["baseline", "strength", "road"]) {
  test(`the ${command} command keeps its original weighted result`, () => {
    const report = runReport(command);
    const crossing = report.profiles.crossing;
    const control = command === "baseline" ? crossing.without.C : crossing.control;
    assert.equal(control.matches, 177_147);
    assert.equal(control.seats.C.contracts, 2 * control.matches);
    if (command === "baseline") {
      assert.equal(crossing.without.A.seats.A.contracts, 2 * control.matches);
      assert.equal(crossing.without.B.seats.B.contracts, 2 * control.matches);
    } else {
      const trial = crossing.trial;
      assert.equal(trial.matches, control.matches);
      assert.deepEqual(trial.seats.C.wins, { contracts: 0, coins: 0, seat: 0 });
      if (command === "road") assert.equal(trial.seats.C.contracts, 3 * control.matches);
      else assert.equal(trial.seats.C.contractLead, 26_595);
    }
  });
}

test("the escort comparison includes a paid opening and an outright delivery win", async () => {
  const help = spawnSync(process.execPath, [harnessPath, "--help"], { encoding: "utf8", timeout: 5000 });
  assert.ifError(help.error);
  assert.equal(help.status, 0);
  assert.equal(help.stderr, "");
  assert.match(help.stdout, /^escort: .*Ridge Road escort\./m);
  const report = runReport("escort");
  const { control, trial } = report.profiles.crossing;
  assert.equal(trial.matches, 177_147);
  assert.equal(control.seats.C.wins.contracts, 0);
  assert.ok(trial.seats.C.wins.contracts > 0);
  const rolls = [1, 1, 1, 1, 1, 1, 1, 1, 5, 5, 1];
  const replay = play(await ridgeRoadEscort(), rolls, "crossing");
  assert.deepEqual(play(createGame, rolls, "crossing").score, { C: [2, 1], A: [3, 7], B: [3, 1] });
  assert.deepEqual(replay.opening, { type: "delivery", seat: "C", route: "ford", toll: 2 });
  assert.deepEqual(replay.score, { C: [4, 1], A: [3, 7], B: [3, 1] });
  assert.deepEqual(replay.winner, { seat: "C", reason: "contracts" });
});
