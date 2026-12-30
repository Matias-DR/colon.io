const assert = require('node:assert/strict');

// Serve a single seat's projection at a known point in a four-person game.
// Other seats never take a turn in response to a browser action.
async function roomFixture(page, stage = 'opening') {
  const { createOnlineMatch, restoreOnlineMatch } = await import('../server/coast-match.mjs');
  const { randomStream } = await import('../prototype/coast-shared.mjs');
  const seed = 'COBRE-27';
  const viewer = stage === 'guest-harvest' ? 2 : stage === 'guest-discard' ? 1 : 0;
  const random = randomStream('match/v1/' + seed);
  const settings = stage.startsWith('conquest') ? { mode:'conquest' } : undefined;
  let game = createOnlineMatch({ players: 4, seed, random, settings });
  let revision = 1;
  function move(seat, action) {
    assert.ok(game.act(seat, action), JSON.stringify({ seat, action }));
    revision++;
  }
  if (stage !== 'opening') {
    const placements = [[0,31,34], [1,37,41], [2,0,0], [3,43,72], [3,41,46], [2,33,52], [1,6,53], [0,54,67]];
    if (stage === 'harvest' || stage === 'conquest-final-setup') placements.pop();
    for (const [seat, vertex, edge] of placements) {
      move(seat, { type:'settlement', vertex });
      move(seat, { type:'road', edge });
    }
  }
  if (stage === 'paying-roll' || stage === 'guest-harvest') {
    // Double threes pay wood to both the viewer and a rival.
    game = restoreOnlineMatch(game.checkpoint(), { random:()=>.4 });
  }
  if (settings) {
    const saved = game.checkpoint();
    if (stage === 'conquest-roads') {
      // Connect the opening bases via junction 26; both starting roads branch off.
      saved.state.roads[33] = saved.state.roads[71] = 0;
    }
    if (stage === 'conquest-reinforce') {
      saved.state.military.reinforcements = 3;
      saved.state.military.garrisons[54] = 5;
    }
    if (stage === 'conquest-reserve') {
      saved.state.military.tiles[6] = { owner:0, count:4 };
    }
    if (stage === 'conquest-battle') {
      saved.state.military.tiles[6] = { owner:1, count:2 };
      saved.state.military.garrisons[31] = 5;
    }
    if (stage === 'conquest-hand') {
      Object.assign(saved.state.players[0].development, {
        knight: 2, 'road-building': 1, plenty: 1, monopoly: 1, vp: 1,
      });
    }
    saved.state.players[0].resources.wheat = 1;
    saved.state.players[0].resources.sheep = 1;
    if (stage === 'conquest-city') {
      saved.state.buildings[31].kind = 'city';
      Object.assign(saved.state.players[0].resources, { wheat:2, ore:1, sheep:0 });
    }
    game = restoreOnlineMatch(saved, { settings, random:()=>.4 });
  }
  if (['roll-to-discard', 'discard', 'waiting-for-discard', 'guest-discard'].includes(stage)) {
    const saved = game.checkpoint();
    const discarder = stage === 'discard' || stage === 'roll-to-discard' ? 0 : 1;
    saved.state.players[discarder].resources = { wood:4, brick:1, sheep:0, wheat:2, ore:2 };
    game = restoreOnlineMatch(saved, { random });
    if (stage !== 'roll-to-discard') move(0, { type:'roll' });
  }
  if (['main', 'build', 'expansion', 'monopoly', 'offer', 'short-offer', 'trading'].includes(stage)) {
    move(0, { type:'roll' });
    move(0, { type:'robber', tile:18 });
    if (stage === 'monopoly') {
      const saved = game.checkpoint();
      Object.assign(saved.state.players[0].development, {
        knight: 2, 'road-building': 1, plenty: 1, monopoly: 1, vp: 1,
      });
      game = restoreOnlineMatch(saved, { random });
    }
    if (stage === 'build') {
      const saved = game.checkpoint();
      Object.assign(saved.state.players[0].resources, { wheat:3, ore:4, sheep:1 });
      game = restoreOnlineMatch(saved, { random });
    }
    if (stage === 'expansion') {
      const saved = game.checkpoint();
      Object.assign(saved.state.players[0].resources, { wood:2, brick:2, wheat:1, sheep:1 });
      game = restoreOnlineMatch(saved, { random });
      move(0, { type:'road', edge:19 });
    }
    if (stage === 'trading') {
      const saved = game.checkpoint();
      Object.assign(saved.state.players[0].resources, { wood:2, brick:0 });
      for (const seat of [1, 2]) saved.state.players[seat].resources.brick = 1;
      game = restoreOnlineMatch(saved, { random });
    }
    if (stage === 'offer' || stage === 'short-offer') {
      move(0, { type:'end' });
      move(1, { type:'roll' });
      move(1, { type:'end' });
      move(2, { type:'roll' });
      const saved = game.checkpoint();
      Object.assign(saved.state.players[0].resources, { sheep:0, brick:1 });
      if (stage === 'short-offer') Object.assign(saved.state.players[0].resources, { wood:0, ore:1 });
      saved.state.players[2].resources.sheep = 1;
      game = restoreOnlineMatch(saved, { random });
      const get = stage === 'short-offer' ? { brick:1, wood:1, ore:2 } : { brick:1 };
      move(2, { type:'offer', give:{ sheep:1 }, get });
    }
  }
  await page.route(url => url.pathname === '/api/v1/private-room', route => {
    if (route.request().method() === 'POST') {
      const body = route.request().postDataJSON();
      assert.equal(body.type, 'move');
      assert.equal(body.revision, revision);
      move(viewer, body.action);
    }
    const room = { id:'fixture', revision, status:'match', seat:viewer, playerCount:4,
      nicknames:[null, 'Mar', 'Sol', 'Luz'], turnRemainingMs:90_000, match:game.view(viewer) };
    return route.fulfill({ json:{ room, csrf:'fixture' } });
  });
  return move;
}

module.exports = { roomFixture };
