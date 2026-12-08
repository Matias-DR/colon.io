import test from 'node:test';
import assert from 'node:assert/strict';
import { RESOURCES, BUILD_COSTS, tradeRate, randomStream, shuffled } from './coast-shared.mjs';

test('board and match streams can be replayed independently, without mutating the resource order', () => {
  const draw = seed => shuffled(RESOURCES, randomStream(seed));
  assert.deepEqual(draw('chart/amber'), draw('chart/amber'));
  assert.notDeepEqual(draw('chart/amber'), draw('turns/amber'));
  assert.deepEqual(RESOURCES, ['wood', 'brick', 'sheep', 'wheat', 'ore']);
});

test('port rates use the owning endpoint and the best applicable offer', () => {
  const board={edges:[{a:0,b:1},{a:2,b:3}],ports:[{edge:0,resource:null},{edge:1,resource:'wood'}]};
  const buildings=[{owner:2},null,null,{owner:2}];
  assert.equal(tradeRate(board,buildings,2,'wood'),2);
  assert.equal(tradeRate(board,buildings,2,'ore'),3);
  assert.equal(tradeRate(board,buildings,0,'wood'),4);
  assert.deepEqual(BUILD_COSTS.city,{wheat:2,ore:3});
});
