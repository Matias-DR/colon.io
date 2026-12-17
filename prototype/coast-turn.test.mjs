import test from 'node:test';
import assert from 'node:assert/strict';
import { TURN_MS, turnKey, expireTurn } from './coast-turn.mjs';

test('setup keys survive settlement but distinguish adjacent placements for the same seat', () => {
  const state = { phase: 'setup-settlement', actor: 1, roads: [0, null] };
  const key = turnKey(state);
  state.phase = 'setup-road';
  assert.equal(turnKey(state), key);
  state.roads[1] = 1;
  state.phase = 'setup-settlement';
  assert.notEqual(turnKey(state), key);
  assert.equal(TURN_MS, 90_000);
});

test('expiry resolves mandatory phases for one turn without optional purchases or accepting offers', () => {
  const phases = ['roll', 'discard', 'discard', 'robber', 'steal', 'free-road', 'free-road', 'offer', 'main', 'roll'];
  const types = ['roll', 'discard', 'discard', 'robber', 'steal', 'road', 'road', 'decline', 'end', 'roll'];
  let index = 0;
  const played = [];
  const read = () => ({
    state: { phase: phases[index], turnNumber: index === 9 ? 2 : 1, actor: index % 2 },
    legal: [{ type: 'buy' }, { type: 'accept' }, { type: types[index] }],
  });
  assert.equal(expireTurn(read, action => { played.push(action.type); index++; return true; }), true);
  assert.deepEqual(played, types.slice(0, 9));
  assert.equal(index, 9);
});

test('expiry stops if the adapter refuses an action or the game is finished', () => {
  let attempts = 0;
  const read = () => ({ state: { phase: 'main', turnNumber: 4 }, legal: [{ type: 'end' }] });
  assert.equal(expireTurn(read, () => { attempts++; return false; }), false);
  assert.equal(attempts, 1);
  assert.equal(expireTurn(() => ({ state: { phase: 'finished' }, legal: [] }), () => assert.fail()), false);
});
