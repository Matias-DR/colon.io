import assert from "node:assert/strict";
import { test } from "node:test";
import { createGame } from "../prototype/game.mjs";
import { openingWithout, play, scoreline, weightedTides } from "./opening-balance.mjs";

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
