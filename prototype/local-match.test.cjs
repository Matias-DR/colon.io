const assert = require("node:assert/strict");
const { test } = require("node:test");
const { createGame } = require("./game.mjs");
const { createSoloMatch } = require("./solo.mjs");

function record(game, history, action) {
  const { active, round } = game.view();
  const receipt = action();
  history.push({ receipt, seat: receipt.seat ?? active, round });
}

test("Three Ports reloads the exact route and rejects a different receipt destination", () => {
  const { encodeLocalMatch, decodeLocalMatch } = require("./local-match.mjs");
  const game = createGame({ board: "three-ports-v1", rollDie: () => 3 });
  const history = [];
  const seats = ["C", "A", "B"];
  for (const route of ["lockTrail", "upperFord", "harborFerry"]) {
    record(game, history, () => game.deliver(route));
    record(game, history, () => ({ type: "rolled", ...game.rollTide() }));
  }
  const raw = encodeLocalMatch({ mode: "shared", seats, game, history });
  assert.equal(JSON.parse(raw).version, 2);
  const restored = decodeLocalMatch(raw);
  assert.deepEqual(restored.game.view(), game.view());
  assert.deepEqual(restored.history, history);
  assert.equal(restored.game.deliver("lockTrail").destination, "lockWharf");
  assert.equal(restored.game.view().players.C.contracts, 1);
  const shifted = history.map((entry) => structuredClone(entry));
  shifted[2].receipt.destination = "lockWharf";
  assert.equal(decodeLocalMatch(encodeLocalMatch({ mode: "shared", seats, game, history: shifted })), null);
});

test("Three Ports reopens a paid arrival without charging the toll again", () => {
  const { encodeLocalMatch, decodeLocalMatch } = require("./local-match.mjs");
  const game = createGame({ board: "three-ports-v1", rollDie: () => 3 });
  const history = [];
  record(game, history, game.recruit);
  record(game, history, () => ({ type: "rolled", ...game.rollTide() }));
  record(game, history, () => game.deliver("upperFord"));
  record(game, history, () => ({ type: "rolled", ...game.rollTide() }));
  record(game, history, () => {
    game.quote("upperFord", 1);
    return { type: "quote", seat: "A", route: "upperFord", offer: 1 };
  });
  record(game, history, () => game.deliver("upperFord"));
  const raw = encodeLocalMatch({ mode: "shared", seats: ["C", "A", "B"], game, history });
  const loaded = decodeLocalMatch(raw);
  assert.equal(encodeLocalMatch(loaded), raw);
  const { players, crossings } = loaded.game.view();
  assert.deepEqual([players.A.coins, players.B.coins, players.B.contracts], [4, 2, 1]);
  assert.equal(crossings.find(({ key }) => key === "upperFord").owner, "A");
  assert.deepEqual(loaded.history.at(-1).receipt,
    { type: "delivery", seat: "B", route: "upperFord", destination: "grainMarket", toll: 1 });
});

test("hydrates a confirmed toll, paid delivery, tide and cargo without drawing or reapplying anything", () => {
  let rolls = 0;
  const draws = [1, 1, 5];
  const rollDie = () => draws[rolls++];
  const game = createGame({ rollDie });
  game.quote("ford", 1);
  game.deliver("ford");
  game.rollTide();
  game.deliver("road");
  game.rollTide();
  game.quote("ford", "refuse");

  const saved = game.checkpoint();
  const resumed = createGame({ checkpoint: JSON.parse(JSON.stringify(saved)), rollDie });
  assert.deepEqual(resumed.view(), game.view());
  assert.deepEqual(resumed.view().players.C, { contracts: 1, coins: 2, strength: 3, detour: false });
  assert.equal(resumed.view().players.A.detour, true);
  assert.equal(resumed.view().crossings[0].offer, "refuse");
  assert.equal(resumed.view().active, "B");
  assert.equal(resumed.view().tide, "Low");
  assert.equal(resumed.view().lastRoll, 1);
  assert.equal(rolls, 2);
  assert.throws(() => resumed.rollTide(), /not awaiting a tide roll/);
  assert.throws(() => resumed.quote("ford", 0), /already answered/);
  resumed.recruit();
  assert.equal(resumed.view().completedTurns, 3);
  assert.equal(resumed.view().crossings[0].offer, null);
  assert.deepEqual(game.checkpoint(), saved, "advancing the restored game cannot change its source");
  assert.deepEqual(resumed.rollTide(), { die: 5, tide: "Middle" });
  assert.equal(rolls, 3);
});

test("round-trips a real match and its public receipts, including an ended checkpoint", () => {
  const { encodeLocalMatch, decodeLocalMatch } = require("./local-match.mjs");
  const game = createGame({ rollDie: () => 3 });
  const history = [];
  const seats = ["A", "C", "B"];
  record(game, history, () => {
    game.quote("ford", 1);
    return { type: "quote", seat: "A", route: "ford", offer: 1 };
  });
  record(game, history, () => game.deliver("ford"));
  for (let turn = 1; turn < 12; turn += 1) {
    record(game, history, () => ({ type: "rolled", ...game.rollTide() }));
    record(game, history, () => game.recruit());
  }

  const input = { mode: "shared", seats, game, history };
  const raw = encodeLocalMatch(input);
  const recovered = decodeLocalMatch(raw);
  assert.equal(recovered.mode, input.mode);
  assert.deepEqual(recovered.seats, seats);
  assert.deepEqual(recovered.history, history);
  assert.deepEqual(recovered.game.view(), game.view());
  assert.deepEqual(recovered.game.view().winner, { seat: "C", reason: "contracts" });
  assert.throws(() => recovered.game.recruit(), /match is over/);
  assert.equal(encodeLocalMatch(recovered), raw);
});

test("solo restores a rival defense prompt from public state without persisting a bid or repeating a roll", () => {
  const { encodeLocalMatch, decodeLocalMatch } = require("./local-match.mjs");
  let rolls = 0;
  const draws = [3, 3, 3, 5];
  const game = createGame({ rollDie: () => draws[rolls++] });
  const history = [];
  const roll = () => ({ type: "rolled", ...game.rollTide() });
  record(game, history, () => game.recruit()); // C
  record(game, history, roll);
  record(game, history, () => game.deliver("ford")); // A
  record(game, history, roll);
  record(game, history, () => game.deliver("ferry")); // B
  record(game, history, roll);
  record(game, history, () => game.recruit()); // C
  const solo = createSoloMatch(game, "B", { waitForHumanRoll: true });
  solo.advance((receipt, before) => history.push({ receipt, seat: receipt.seat ?? before.active, round: before.round }));
  assert.deepEqual(solo.pendingDefense(), { route: "ferry", attacker: "A" });

  const raw = encodeLocalMatch({ mode: "solo", seats: ["B", "C", "A"], game, history });
  assert.doesNotMatch(raw, /"(attack|defense|pendingDefense)"\s*:/);
  const recovered = decodeLocalMatch(raw);
  const resumed = createSoloMatch(recovered.game, recovered.seats[0], { waitForHumanRoll: true });
  resumed.advance(() => assert.fail("Continuing an unresolved defense must not emit a receipt"));
  assert.equal(rolls, 4);
  assert.deepEqual(resumed.pendingDefense(), solo.pendingDefense());
  assert.deepEqual(recovered.game.view(), game.view());
  assert.deepEqual(recovered.history, history);
  assert.deepEqual(resumed.defend(1), {
    type: "contest", seat: "A", defender: "B", route: "ferry", attack: 3, defense: 1, owner: "A",
  });
  assert.equal(recovered.game.view().completedTurns, 5);
});

test("rejects malformed, unknown-version, tampered and inconsistent saves without affecting a new game", () => {
  const { encodeLocalMatch, decodeLocalMatch } = require("./local-match.mjs");
  const game = createGame();
  const input = { mode: "shared", seats: ["C", "A", "B"], game, history: [] };
  const raw = encodeLocalMatch(input);
  assert.ok(decodeLocalMatch(raw));
  for (const bad of [
    "{broken",
    raw.replace('"version":1', '"version":99'),
    raw.replace('"coins":3', '"coins":2'),
    encodeLocalMatch({ ...input, seats: ["C", "A", "A"] }),
    encodeLocalMatch({ ...input, history: [{ receipt: { type: "recruit", seat: "C" }, seat: "C", round: 1 }] }),
  ]) assert.equal(decodeLocalMatch(bad), null);
  assert.throws(() => createGame({ checkpoint: { ...game.checkpoint(), phase: "roll" } }), /invalid checkpoint/i);
  assert.deepEqual(createGame().recruit(), { type: "recruit", seat: "C" });
});
