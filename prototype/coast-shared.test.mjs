import test from 'node:test';
import assert from 'node:assert/strict';
import { RESOURCES, randomStream, shuffled } from './coast-shared.mjs';

test('board and match streams can be replayed independently, without mutating the resource order', () => {
  const draw = seed => shuffled(RESOURCES, randomStream(seed));
  assert.deepEqual(draw('chart/amber'), draw('chart/amber'));
  assert.notDeepEqual(draw('chart/amber'), draw('turns/amber'));
  assert.deepEqual(RESOURCES, ['wood', 'brick', 'sheep', 'wheat', 'ore']);
});
