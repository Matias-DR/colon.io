const { test } = require("node:test");
const assert = require("node:assert/strict");
const { createGame } = require("./game.mjs");
const { createSoloMatch } = require("./solo.mjs");

test("both opponents take legal turns before the human and the human's tide rolls once", () => {
  let rolls = 0;
  const game = createGame({ rollDie: () => { rolls += 1; return 3; } });
  const solo = createSoloMatch(game, "B");

  const steps = [];
  assert.deepEqual(solo.advance((receipt, before) => steps.push([receipt.type, before.active, before.completedTurns])), [
    { type: "detour", seat: "C", route: "road" },
    { type: "delivery", seat: "A", route: "ford", toll: 0 },
  ]);
  assert.deepEqual(steps, [["detour", "C", 0], ["rolled", "A", 1], ["delivery", "A", 1], ["rolled", "B", 2]]);
  assert.equal(rolls, 2);
  const state = game.view();
  assert.equal(state.active, "B");
  assert.equal(state.completedTurns, 2);
  assert.equal(state.phase, "act");
  assert.deepEqual(state.players.B, { strength: 3, coins: 3, contracts: 0, detour: false });
  assert.deepEqual(solo.advance(), []);
  assert.equal(rolls, 2);
  assert.deepEqual(game.view(), state);
});

test("an opponent challenges the human without revealing its commitment before defense", () => {
  const rolls = [3, 3, 3, 5, 3];
  const game = createGame({ rollDie: () => rolls.shift() });
  game.recruit(); // C, round 1
  game.rollTide();
  game.deliver("ford"); // A
  game.rollTide();
  game.deliver("ferry"); // B
  game.rollTide();
  game.recruit(); // C, round 2

  const solo = createSoloMatch(game, "B");
  const events = [];
  assert.deepEqual(solo.advance((receipt) => events.push(receipt)), []);
  assert.deepEqual(events, [{ type: "rolled", die: 5, tide: "High" }]);
  assert.deepEqual(solo.pendingDefense(), { attacker: "A", route: "ferry" });
  const locked = game.view();
  assert.equal(locked.tide, "High");
  assert.equal(locked.completedTurns, 4);
  assert.equal(locked.players.A.strength, 3);
  assert.equal(locked.players.B.strength, 3);
  assert.deepEqual(solo.advance(), []);
  assert.deepEqual(game.view(), locked);

  assert.deepEqual(solo.defend(1), {
    type: "contest", seat: "A", defender: "B", route: "ferry", attack: 3, defense: 1, owner: "A",
  });
  assert.equal(solo.pendingDefense(), null);
  assert.deepEqual(solo.advance(), []);
  assert.equal(game.view().active, "B");
  assert.equal(game.view().completedTurns, 5);
  assert.equal(game.view().players.A.strength, 0);
  assert.equal(game.view().players.B.strength, 2);
  assert.deepEqual(rolls, []);
});

test("the local UI can reserve the human roll without delaying either rival", () => {
  const draws = [3, 3, 5];
  const game = createGame({ rollDie: () => draws.shift() });
  const solo = createSoloMatch(game, "C", { waitForHumanRoll: true });
  assert.equal(game.view().phase, "act", "v0.1 has no opening roll");
  solo.recruit();
  const receipts = [];
  solo.advance((receipt, before) => receipts.push([receipt.type, before.active]));
  assert.deepEqual(receipts, [["rolled", "A"], ["delivery", "A"], ["rolled", "B"], ["delivery", "B"]]);
  assert.equal(game.view().active, "C");
  assert.equal(game.view().phase, "roll");
  assert.deepEqual(draws, [5]);
  assert.throws(() => solo.recruit(), /Wait for your turn/);
  assert.deepEqual(game.rollTide(), { die: 5, tide: "High" });
  assert.equal(game.view().phase, "act");
  assert.deepEqual(draws, []);
});
