const { test } = require("node:test");
const assert = require("node:assert/strict");
const { createGame } = require("./game.mjs");

const gameWithRolls = (...dice) => createGame({ rollDie: () => dice.shift() ?? 3 });
const crossing = (game, key) => game.view().crossings.find((route) => route.key === key);

test("Three Ports gives every seat one crossing and every destination two real paths", () => {
  const { junction, threePorts } = require("./board-maps.mjs");
  assert.equal(threePorts.id, "three-ports-v1");
  assert.equal(threePorts.ports.length, 3);
  const routes = Object.values(threePorts.routes);
  assert.equal(routes.length, 6);
  for (const port of threePorts.ports) {
    const approaches = routes.filter(({ destination }) => destination === port.key);
    assert.deepEqual(approaches.map(({ kind }) => kind).sort(), ["crossing", "trail"]);
    for (const { points } of approaches) {
      assert.deepEqual(points[0], junction);
      assert.deepEqual(points.at(-1), port.point);
    }
  }
  for (const [die, blocked] of [[1, "B"], [3, "C"], [5, "A"]]) {
    const game = createGame({ board: threePorts.id, rollDie: () => die });
    const state = game.view();
    assert.equal(state.board, threePorts.id);
    assert.deepEqual(state.crossings.map(({ owner }) => owner).sort(), ["A", "B", "C"]);
    assert.deepEqual(state.crossings.filter(({ open }) => !open).map(({ owner }) => owner), [blocked]);
  }
});

test("Three Ports binds a two-action load to its destination and keeps rival passage and control", () => {
  const game = createGame({ board: "three-ports-v1", rollDie: () => 3 });
  const play = (action) => { const result = action(); game.rollTide(); return result; };
  assert.throws(() => game.deliver("lockBridge"), /closed/);
  assert.deepEqual(play(() => game.deliver("lockTrail")),
    { type: "detour", seat: "C", route: "lockTrail", destination: "lockWharf" });
  assert.equal(game.view().players.C.contracts, 0);
  assert.equal(play(() => game.deliver("upperFord")).destination, "grainMarket");
  assert.equal(play(() => game.deliver("harborFerry")).destination, "harborDepot");
  const pending = game.checkpoint();
  assert.throws(() => game.deliver("marketTrail"), /finish/);
  assert.throws(() => game.deliver("upperFord"), /finish/);
  assert.deepEqual(game.checkpoint(), pending);
  assert.deepEqual(play(() => game.deliver("lockTrail")),
    { type: "delivery", seat: "C", route: "lockTrail", destination: "lockWharf", toll: 0 });

  game.quote("harborFerry", 2);
  assert.equal(play(() => game.deliver("harborFerry")).toll, 2);
  assert.equal(game.view().players.A.coins, 1);
  assert.equal(game.view().players.B.coins, 5);
  play(() => game.contest("upperFord", 2, 1));
  assert.equal(crossing(game, "upperFord").owner, "B");
});

test("sets up three seats and requires one action per turn after the tide roll", () => {
  const game = gameWithRolls();
  const initial = game.view();
  assert.equal(initial.active, "C");
  assert.equal(initial.round, 1);
  assert.equal(initial.tide, "Middle");
  assert.equal(initial.lastRoll, null);
  assert.deepEqual(initial.players, Object.fromEntries(["C", "A", "B"].map((seat) => [
    seat, { strength: 3, coins: 3, contracts: 0, detour: false },
  ])));
  assert.deepEqual(initial.crossings.map(({ key, owner, open }) => [key, owner, open]), [
    ["ford", "A", true], ["ferry", "B", true],
  ]);
  assert.throws(() => game.rollTide(), /not awaiting a tide roll/);
  assert.deepEqual(game.recruit(), { type: "recruit", seat: "C" });
  assert.equal(game.view().players.C.strength, 5);
  assert.equal(game.view().active, "A");
  assert.equal(game.view().completedTurns, 1);
  assert.throws(() => game.recruit(), /roll the tide/);
  assert.equal(game.view().players.A.strength, 3);
});

test("clamps the tide at both ends and never changes crossing ownership", () => {
  const game = gameWithRolls(1, 2, 6, 5, 6, 4);
  const expected = ["Low", "Low", "Middle", "High", "High", "High"];
  for (const tide of expected) {
    game.recruit();
    game.rollTide();
    assert.equal(game.view().tide, tide);
    assert.equal(crossing(game, "ford").open, tide !== "High");
    assert.equal(crossing(game, "ferry").open, tide !== "Low");
    assert.equal(crossing(game, "ford").owner, "A");
    assert.equal(crossing(game, "ferry").owner, "B");
  }
  assert.throws(() => game.contest("ford", 1, 0), /closed/);
});

test("an offer is final for one turn and a toll is paid only for a completed delivery", () => {
  const game = gameWithRolls();
  assert.throws(() => game.deliver("ford"), /passage/);
  game.quote("ford", 2);
  assert.equal(game.view().players.C.coins, 3);
  assert.throws(() => game.quote("ford", 1), /already answered/);
  assert.deepEqual(game.deliver("ford"), { type: "delivery", seat: "C", route: "ford", toll: 2 });
  assert.equal(game.view().players.C.coins, 1);
  assert.equal(game.view().players.A.coins, 5);
  assert.equal(game.view().players.C.contracts, 1);
  assert.equal(crossing(game, "ford").offer, null);
  game.rollTide();
  game.recruit();
  game.rollTide();
  game.recruit();
  game.rollTide();
  game.quote("ford", 2);
  assert.equal(crossing(game, "ford").canDeliver, false);
  assert.throws(() => game.deliver("ford"), /afford/);
  game.quote("ferry", 0);
  game.deliver("ferry");
  assert.equal(game.view().players.C.coins, 1);
  assert.equal(game.view().players.A.coins, 5);
  assert.equal(game.view().players.B.coins, 3);
  assert.equal(game.view().players.C.contracts, 2);
});

test("a refusal does not prevent a contest, and tied commitments cost both sides strength", () => {
  const game = gameWithRolls();
  game.quote("ford", "refuse");
  assert.throws(() => game.deliver("ford"), /passage/);
  assert.throws(() => game.contest("ford", 0, 2), /commitment/);
  assert.throws(() => game.contest("ford", 2, 4), /commitment/);
  assert.equal(game.view().players.C.strength, 3);
  assert.equal(game.view().players.A.strength, 3);
  assert.deepEqual(game.contest("ford", 2, 2), {
    type: "contest", seat: "C", defender: "A", route: "ford", attack: 2, defense: 2, owner: "A",
  });
  assert.equal(game.view().players.C.strength, 1);
  assert.equal(game.view().players.A.strength, 1);
  assert.equal(game.view().players.C.contracts, 0);
  assert.equal(game.view().players.A.coins, 3);
  assert.equal(crossing(game, "ford").owner, "A");
  assert.equal(game.view().active, "A");
  game.rollTide();
  game.recruit();
  assert.equal(game.view().players.A.strength, 3);
});

test("Ridge Road needs two deliveries, survives recruitment, and ignores the tide", () => {
  const game = gameWithRolls(5, 5, 5, 5, 5, 5);
  assert.deepEqual(game.deliver("road"), { type: "detour", seat: "C", route: "road" });
  assert.equal(game.view().players.C.contracts, 0);
  assert.equal(game.view().players.C.detour, true);
  for (let turn = 0; turn < 5; turn += 1) {
    game.rollTide();
    game.recruit();
  }
  game.rollTide();
  game.quote("ferry", 0);
  assert.throws(() => game.deliver("ferry"), /finish Ridge Road/);
  game.deliver("road");
  assert.equal(game.view().tide, "High");
  assert.equal(game.view().players.C.strength, 5);
  assert.equal(game.view().players.C.detour, false);
  assert.equal(game.view().players.C.contracts, 1);
});

test("a scoreless game ends after twelve turns; tied delivery leaders compare coins first", () => {
  const playOut = (game) => {
    while (game.view().phase !== "ended") {
      if (game.view().phase === "roll") game.rollTide();
      game.recruit();
    }
    return game.view();
  };
  const scoreless = gameWithRolls();
  const finish = playOut(scoreless);
  assert.equal(finish.completedTurns, 12);
  assert.deepEqual(finish.winner, { seat: "C", reason: "seat" });
  assert.throws(() => scoreless.rollTide(), /not awaiting a tide roll/);
  assert.throws(() => scoreless.recruit(), /match is over/);
  assert.deepEqual(scoreless.view(), finish);

  const coinTie = gameWithRolls();
  coinTie.quote("ford", 1);
  coinTie.deliver("ford");
  coinTie.rollTide();
  coinTie.deliver("ford");
  const paid = playOut(coinTie);
  assert.equal(paid.players.A.contracts, 1);
  assert.equal(paid.players.C.contracts, 1);
  assert.equal(paid.players.A.coins, 4);
  assert.equal(paid.players.C.coins, 2);
  assert.deepEqual(paid.winner, { seat: "A", reason: "coins" });
});

test("replays the complete v0.1 match including C's forced change of plan", () => {
  const game = gameWithRolls(5, 1, 5, 2, 1, 5, 3, 5, 2, 3, 5);
  game.quote("ford", 1);
  game.deliver("ford");
  game.rollTide();
  game.quote("ferry", 2);
  game.deliver("road");
  game.rollTide();
  game.deliver("ferry");
  game.rollTide();
  assert.equal(crossing(game, "ford").canDeliver, false);
  game.quote("ferry", "refuse");
  assert.equal(crossing(game, "ferry").canDeliver, false);
  game.contest("ferry", 3, 2);
  assert.equal(crossing(game, "ferry").owner, "C");
  assert.equal(game.view().players.C.strength, 0);
  game.rollTide();
  game.deliver("road");
  game.rollTide();
  game.quote("ford", "refuse");
  game.recruit();
  game.rollTide();
  game.deliver("ferry");
  game.rollTide();
  game.deliver("ford");
  game.rollTide();
  game.quote("ferry", "refuse");
  game.contest("ferry", 1, 0);
  game.rollTide();
  game.quote("ford", "refuse");
  game.quote("ferry", "refuse");
  assert.equal(crossing(game, "ferry").canContest, false);
  game.recruit();
  game.rollTide();
  game.deliver("ford");
  game.rollTide();
  game.deliver("ferry");
  const result = game.view();
  assert.equal(result.phase, "ended");
  assert.equal(result.completedTurns, 12);
  assert.deepEqual(result.players, {
    C: { contracts: 2, coins: 2, strength: 2, detour: false },
    A: { contracts: 3, coins: 4, strength: 3, detour: false },
    B: { contracts: 2, coins: 3, strength: 2, detour: false },
  });
  assert.deepEqual(result.winner, { seat: "A", reason: "contracts" });
});
