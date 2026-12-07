import assert from "node:assert/strict";
import test from "node:test";
import { atlasMap } from "./atlas-map.mjs";
import { createAtlasGame, restoreAtlasGame } from "./atlas-game.mjs";

const middle = () => 3;
const atMiddle = () => createAtlasGame({ rollDie: middle });
const throughAmber = ["amber-spoke-inner", "amber-causeway"];
const rivalPass = ["pine-causeway", "storm-spoke-inner"];
const travel = (game, path, passage) => game.play({ type: "travel", path, passage });
const contest = (game, route, attack, defense) => game.play({ type: "contest", route, attack, defense });

function nextPlayerTravels(game) {
  travel(game, [game.plan().choices.find(({ route }) => route.kind === "road").route.id]);
}

function backToA(game) {
  nextPlayerTravels(game);
  nextPlayerTravels(game);
  assert.equal(game.view().active, "A");
}

function noEffect(game, operation, message) {
  const before = game.view();
  const saved = game.save();
  assert.throws(operation, message);
  assert.deepEqual(game.view(), before);
  assert.equal(game.save(), saved);
}

test("travel follows connected legs and refuses impossible drafts without using a turn", () => {
  const game = atMiddle();
  assert.deepEqual(game.plan().choices.map(({ to }) => to).sort(), ["amber-inner", "amber-rim"]);
  noEffect(game, () => travel(game, ["salt-ferry"]), /connect/);
  noEffect(game, () => travel(game, ["amber-spoke-inner", "amber-spoke-inner"]), /backtrack/);
  noEffect(game, () => travel(game, [...throughAmber, "pine-spoke-inner"]), /two/);
  noEffect(game, () => travel(game, ["amber-spoke-inner"], 0), /not required/);
  const event = travel(game, throughAmber);
  assert.deepEqual(event.sites, ["amber-center", "amber-inner", "pine-inner"]);
  assert.equal(game.view().players.A.site, "pine-inner");
  assert.equal(game.view().players.A.deliveries, 0);
  assert.equal(game.view().active, "B");
  backToA(game);
  noEffect(game, () => travel(game, ["pine-ferry", "salt-ferry"]), /one crossing/);
});

test("tide blocks gates without changing ownership or dry movement", () => {
  const rolls = [1, 6];
  const game = createAtlasGame({ rollDie: () => rolls.shift() });
  const owners = game.view().owners;
  assert.equal(game.view().tide, "Low");
  noEffect(game, () => travel(game, throughAmber), /tide/);
  assert.deepEqual(game.plan(["amber-spoke-inner"]).choices.map(({ route }) => route.id).sort(),
    ["amber-ring-0", "amber-ring-5", "stone-causeway"]);
  const event = travel(game, ["amber-spoke-inner", "amber-ring-0"]);
  assert.equal(game.view().players.A.site, "amber-shorePrev");
  assert.deepEqual(game.view().owners, owners);
  assert.equal(event.die, 6);
  assert.equal(game.view().tide, "Middle");
});

test("only arriving at a different market credits a delivery", () => {
  const game = atMiddle();
  travel(game, throughAmber);
  backToA(game);
  let event = travel(game, ["pine-spoke-inner"]);
  assert.equal(event.market, "pine-center");
  backToA(game);
  travel(game, ["pine-spoke-rim"]);
  backToA(game);
  event = travel(game, ["pine-spoke-rim"]);
  assert.equal(event.market, null);
  assert.equal(game.view().players.A.deliveries, 1);
  backToA(game);
  travel(game, ["pine-spoke-inner", "pine-ferry"]);
  backToA(game);
  assert.equal(travel(game, ["salt-spoke-inner"]).market, "salt-center");
  assert.equal(game.view().players.A.deliveries, 2);
});

test("passage charges the controlling rival once and a replay preserves the public state", () => {
  const game = atMiddle();
  travel(game, throughAmber);
  backToA(game);
  assert.equal(game.plan(rivalPass).crossing.owner, "B");
  noEffect(game, () => travel(game, rivalPass), /passage/);
  const event = travel(game, rivalPass, 2);
  assert.deepEqual(event.toll, { seat: "B", amount: 2 });
  assert.equal(game.view().players.A.coins, 1);
  assert.equal(game.view().players.B.coins, 5);
  assert.equal(game.view().players.A.site, "storm-center");
  const saved = game.save();
  const restored = restoreAtlasGame(saved, { rollDie: () => { throw Error("Unexpected replay roll"); } });
  assert.deepEqual(restored.view(), game.view());
  assert.equal(restored.save(), saved);
  const tampered = JSON.parse(saved);
  tampered.turns.at(-1).action.passage = 3;
  assert.equal(restoreAtlasGame(JSON.stringify(tampered)), null);
  tampered.board = "three-ports-v1";
  assert.equal(restoreAtlasGame(JSON.stringify(tampered)), null);
  assert.equal(restoreAtlasGame("invalid"), null);
});

test("contesting an open adjacent crossing spends strength, keeps ties, and changes control on a win", () => {
  const game = atMiddle();
  noEffect(game, () => contest(game, "amber-causeway", 1, 0), /adjacent/);
  travel(game, throughAmber);
  backToA(game);
  const tied = contest(game, "pine-causeway", 1, 1);
  assert.equal(tied.owner, "B");
  assert.equal(game.view().players.A.strength, 2);
  assert.equal(game.view().players.B.strength, 2);
  assert.equal(game.view().players.A.site, "pine-inner");
  backToA(game);
  const won = contest(game, "pine-causeway", 2, 1);
  assert.equal(won.owner, "A");
  assert.equal(game.view().owners["pine-causeway"], "A");
  assert.equal(game.view().players.A.strength, 0);
  backToA(game);
  assert.equal(travel(game, rivalPass).toll, null);
});

test("a 36-turn match ends, resolves a shared result, and reloads without another roll", () => {
  let rolls = 0;
  const game = createAtlasGame({ rollDie: () => { rolls += 1; return 3; } });
  for (let turn = 0; turn < 3 * atlasMap.rules.rounds; turn++) nextPlayerTravels(game);
  const state = game.view();
  assert.equal(state.completed, 36);
  assert.equal(state.history.length, 36);
  assert.equal(state.history.at(-1).die, null);
  assert.equal(rolls, 36);
  assert.equal(state.active, null);
  assert.deepEqual(state.result, { seats: ["A", "B", "C"], reason: "shared" });
  noEffect(game, () => game.play({ type: "recruit" }), /over/);
  assert.deepEqual(restoreAtlasGame(game.save()).view(), state);
});

test("recruiting is capped and an unactionable tide roll cannot partially update a turn", () => {
  let die = 3;
  const game = createAtlasGame({ rollDie: () => die });
  const recruit = () => game.play({ type: "recruit" });
  die = 7;
  noEffect(game, recruit, /tide roll/);
  die = 4;
  assert.equal(recruit().gained, 2);
  backToA(game);
  assert.equal(recruit().gained, 1);
  backToA(game);
  noEffect(game, recruit, /full strength/);
  assert.equal(game.view().die, 4);
  assert.equal(game.view().players.A.strength, 6);
});
