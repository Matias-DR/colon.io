import test from 'node:test';
import assert from 'node:assert/strict';
import { previewMove } from './coast-preview.mjs';

function seatView(phase) {
  const resources = { wood:4, brick:1, wheat:2, ore:3, sheep:1 };
  return {
    board:{ ports:[{ edge:0, resource:'wood' }], edges:[{ a:0, b:1 }] },
    state:{
      phase, actor:1, turn:1, robber:0, roads:[null], buildings:[{ owner:1, kind:'settlement' }, null],
      players:[{ id:0 }, { id:1, resources, development:{ plenty:1 }, points:1 }],
    },
  };
}

test('preview uses the acting seat and charges only paid placements', () => {
  for (const phase of ['setup-road', 'free-road', 'main']) {
    const match = seatView(phase);
    const before = structuredClone(match);
    const next = previewMove(match, 1, { type:'road', edge:0 });
    assert.deepEqual(next.roads, [1]);
    const hand = next.players[1].resources;
    assert.equal(hand.wood, phase === 'main' ? 3 : 4);
    assert.equal(hand.brick, phase === 'main' ? 0 : 1);
    assert.deepEqual(match, before);
  }
  const match = seatView('robber');
  const next = previewMove(match, 1, { type:'robber', tile:3 });
  assert.deepEqual(next, { ...match.state, robber:3 });
  assert.equal(match.state.robber, 0);
});

test('only the visible hand previews known payments and receipts', () => {
  const match = seatView('main');
  const before = structuredClone(match);
  const preview = action => previewMove(match, 1, action).players[1];
  const hand = match.state.players[1].resources;
  assert.deepEqual(preview({ type:'bank', give:'wood', get:'ore' }).resources, { ...hand, wood:2, ore:4 });
  assert.deepEqual(preview({ type:'buy' }).resources, { ...hand, sheep:0, wheat:1, ore:2 });
  assert.deepEqual(preview({ type:'buy' }).development, { plenty:1 });
  const plenty = preview({ type:'plenty', first:'brick', second:'brick' });
  assert.equal(plenty.resources.brick, 3);
  assert.equal(plenty.development.plenty, 0);
  assert.deepEqual(match, before);
  const discard = previewMove(seatView('discard'), 1, { type:'discard', resource:'wood' });
  assert.deepEqual(discard.players[1].resources, { ...hand, wood:3 });
  const original = seatView('discard');
  const set = previewMove(original, 1, { type:'discard-set', cards:{ wood:3, ore:2 } });
  assert.deepEqual(set.players[1].resources, { ...hand, wood:1, ore:1 });
  assert.deepEqual(original.state.players[1].resources, hand);
});

test('a proposed reply does not transfer cards, reveal rival hands or change the offer', () => {
  const match = seatView('offer');
  match.state.offer = { from:0, give:{ wood:1 }, get:{ brick:1 }, replies:[null, 'pending'] };
  const before = structuredClone(match);
  const next = previewMove(match, 1, { type:'accept' });
  assert.deepEqual(next.offer.replies, [null, 'accepted']);
  assert.deepEqual(next.players, before.state.players);
  assert.deepEqual(match, before);
});
