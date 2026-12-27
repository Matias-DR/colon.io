import test from 'node:test';
import assert from 'node:assert/strict';
import { createOnlineMatch, restoreOnlineMatch } from '../server/coast-match.mjs';
import { generateIsland } from './coast-map.mjs';
import { DEFAULT_SETTINGS } from './coast-settings.mjs';

function enterMain(game, players) {
  for (let i = 0; i < players * 2; i++) {
    const seat = game.view(null).state.actor;
    for (const type of ['settlement', 'road']) {
      const action = game.view(seat).legal.find(a => a.type === type);
      assert.ok(action);
      assert.equal(game.act(seat, action), true);
    }
  }
  assert.equal(game.act(0, { type: 'roll' }), true);
}

test('Classic and Conquest checkpoints remain distinct and reject mismatched modes', () => {
  for (const mode of ['classic', 'conquest']) {
    const settings = { ...DEFAULT_SETTINGS, mode };
    const game = createOnlineMatch({ players: 2, seed: 'mode-restore', settings, random: () => 0 });
    enterMain(game, 2);
    const checkpoint = JSON.parse(JSON.stringify(game.checkpoint()));
    assert.equal(Object.hasOwn(game.view(null).state, 'military'), mode === 'conquest');
    const restored = restoreOnlineMatch(checkpoint, { settings, random: () => 0 });
    assert.deepEqual(restored.view(0), game.view(0));
    assert.deepEqual(restoreOnlineMatch(checkpoint).view(1), game.view(1));
    assert.throws(() => restoreOnlineMatch(checkpoint, { settings: { mode: mode === 'classic' ? 'conquest' : 'classic' } }), /mode/i);
  }
});

test('military commands and public battle receipts survive a JSON restore without exposing hands', () => {
  const seed = 'battle-receipt';
  const settings = { ...DEFAULT_SETTINGS, mode: 'conquest' };
  const game = createOnlineMatch({ players: 2, seed, settings, random: () => 0 });
  enterMain(game, 2);
  const saved = game.checkpoint();
  const vertex = saved.state.buildings.findIndex(b => b?.owner === 0);
  const tile = generateIsland(seed).tiles.find(t => t.vertices.includes(vertex)).id;
  saved.state.military.garrisons[vertex] = 3;
  saved.state.military.tiles[tile] = { owner: 1, count: 2 };
  const restored = restoreOnlineMatch(saved, { settings, random: () => 0 });
  const action = { type: 'attack', from: 'v' + vertex, to: 't' + tile, count: 2 };
  assert.ok(restored.view(0).legal.some(a => JSON.stringify(a) === JSON.stringify(action)));
  assert.equal(restored.act(1, action), false);
  assert.equal(restored.act(0, { ...action, extra: 1 }), false);
  assert.equal(restored.act(0, action), true);
  assert.equal(restored.act(0, action), false);
  for (const seat of [null, 0, 1]) {
    const view = restored.view(seat);
    assert.deepEqual(view.journal.at(-1).a, action);
    assert.deepEqual(view.journal.at(-1).battle, view.state.military.lastBattle);
    assert.equal(view.state.players.filter(p => p.resources).length, seat === null ? 0 : 1);
  }
  const checkpoint = restored.checkpoint();
  assert.deepEqual(restoreOnlineMatch(checkpoint, { settings }).view(1), restored.view(1));
  checkpoint.journal.at(-1).battle.rounds[0].attack = ['hidden'];
  assert.throws(() => restoreOnlineMatch(checkpoint, { settings }), /checkpoint/i);
});
