import test from 'node:test';
import assert from 'node:assert/strict';
import { generateIsland } from './coast-map.mjs';
import { renderIsland } from './coast-chart.mjs';
import { matchSounds } from './coast-sound-events.mjs';

test('Conquest overlays only the legal military targets and leaves production and Classic intact', () => {
  const board = generateIsland('COBRE-27');
  const state = { buildings: [], roads: [], robber: 6 };
  state.buildings[31] = { owner: 0, kind: 'settlement' };
  const classic = renderIsland(board, state);
  assert.doesNotMatch(classic, /data-army/);
  state.military = { tiles: [], garrisons: [], sieges: [] };
  state.military.garrisons[31] = 2;
  state.military.tiles[6] = { owner: 1, count: 4 };
  const map = renderIsland(board, state, { lang:'es', orders:{ targets:['t6'], from:'v31' } });
  assert.match(map, /data-army="v31"/);
  assert.match(map, /data-army="t6"/);
  assert.match(map, /data-piece="troop-v31"/);
  assert.match(map, /data-piece="troop-t6"/);
  assert.equal(map.match(/class="troop-musket"/g)?.length, 2, 'one fallback musket per militiaman');
  assert.doesNotMatch(map, /army-badge/);
  assert.match(map, /data-ui="army-site" data-site="t6"/);
  assert.equal(map.match(/data-ui="army-site"/g).length, 1);
  assert.match(map, /4 tropas/);
  assert.match(map, /robber-6/);
  assert.equal(map.match(/class="number-token/g).length, classic.match(/class="number-token/g).length);
  state.military.garrisons[31] = 0;
  const empty = renderIsland(board, state, { orders:{ targets:['v31','t7'] } });
  assert.doesNotMatch(empty, /data-piece="troop-(v31|t7)"/);
  assert.match(empty, /data-site="v31"/);
  assert.match(empty, /data-site="t7"/);
});

test('army sounds follow confirmed events without replaying an empty poll', () => {
  const sounds = entries => matchSounds({ entries, state: { phase:'main', turn:0, actor:0, turnNumber:1, winner:null }, viewer:0, previousKey:'turn:1' });
  for (const [type, name] of [['march','march'], ['attack','battle'], ['siege','battle'], ['recruit','march']]) {
    assert.deepEqual(sounds([{ a:{type}, actor:0 }]), [{name}]);
  }
  assert.deepEqual(sounds([]), []);
});
