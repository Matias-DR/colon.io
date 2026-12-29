import test from 'node:test';
import assert from 'node:assert/strict';
import { createOnlineMatch, restoreOnlineMatch } from '../server/coast-match.mjs';
import { randomStream } from './coast-shared.mjs';
import { expireTurn } from './coast-turn.mjs';

function opening(match, players) {
  const sites = match.view(0).legal.filter(action => action.type === 'settlement');
  const used = new Set();
  for (let step = 0; step < players * 2; step += 1) {
    const seat = match.view(0).state.actor;
    const legal = match.view(seat).legal;
    const settlement = legal.find(action => action.type === 'settlement' && !used.has(action.vertex));
    assert(settlement, `seat ${seat} has a legal opening site`);
    assert.equal(match.act(seat, settlement), true);
    used.add(settlement.vertex);
    const road = match.view(seat).legal.find(action => action.type === 'road');
    assert(road, `seat ${seat} has a legal opening road`);
    assert.equal(match.act(seat, road), true);
  }
  assert.equal(match.view(0).state.phase, 'roll');
  assert.equal(sites.length > 0, true);
}

test('one reinforcement action places the selected count, preserves limits and restores old single placements', () => {
  const game = createOnlineMatch({ players:2, seed:'reinforcement', settings:{mode:'conquest'}, random:()=>0 });
  opening(game, 2);
  const saved = game.checkpoint();
  const [first, second] = game.view(0).legal.filter(a=>a.type==='reinforce');
  saved.state.military.reinforcements = 3;
  saved.state.military.garrisons[first.vertex] = 5;
  const match = restoreOnlineMatch(saved);
  const counts = site => match.view(0).legal.filter(a=>a.type==='reinforce' && a.vertex===site.vertex).map(a=>a.count ?? 1);
  assert.deepEqual(counts(first), [1]);
  assert.deepEqual(counts(second), [1,2,3]);
  const before = match.checkpoint();
  for (const count of [0,-1,1.5,'2',null,4]) assert.equal(match.act(0,{...second,count}),false);
  assert.equal(match.act(1,{...second,count:2}),false);
  assert.equal(match.act(0,{...first,count:2}),false);
  assert.deepEqual(match.checkpoint(),before);
  const place = {...second,count:2};
  assert.ok(match.act(0,place));
  const after = match.checkpoint();
  assert.equal(after.nextEvent,before.nextEvent+1);
  assert.equal(after.state.military.garrisons[second.vertex],4);
  assert.equal(after.state.military.reinforcements,1);
  assert.deepEqual(restoreOnlineMatch(after).view(1).journal.at(-1).a,place);
  assert.deepEqual(counts(second),[1]);
  assert.equal(match.act(0,place),false);
  assert.ok(match.act(0,{type:'reinforce',vertex:first.vertex}));
  const restored = restoreOnlineMatch(match.checkpoint()).view(0);
  assert.equal(restored.state.military.garrisons[first.vertex],6);
  assert.equal(restored.state.military.reinforcements,0);
  assert.equal(restored.legal.some(a=>a.type==='reinforce'),false);
  assert.equal(restored.state.phase,'roll');
});

test('restoring with room settings enforces rules without changing checkpoint or view shapes', () => {
  const settings = { victoryPoints: 5, discardLimit: 3, playerTrades: false };
  const game = createOnlineMatch({ players: 2, seed: 'settings', settings, random: () => 0 });
  opening(game, 2);
  const saved = game.checkpoint();
  assert.deepEqual(Object.keys(saved).sort(), ['journal', 'nextEvent', 'players', 'seed', 'state', 'version']);
  assert.equal(Object.hasOwn(game.view(0), 'settings'), false);
  saved.state.players[0].resources = { wood: 4, brick: 0, sheep: 0, wheat: 0, ore: 0 };
  const rolls = [0, 5 / 6]; let i = 0;
  const restored = restoreOnlineMatch(saved, { settings, random: () => rolls[i++ % 2] });
  assert.equal(restored.act(0, { type: 'roll' }), true);
  assert.equal(restored.view(0).state.phase, 'discard');
  assert.equal(restored.view(0).state.discardRemaining, 2);

  const main = game.checkpoint(); main.state.phase = 'main';
  main.state.players[0].resources = { wood: 4, brick: 0, sheep: 0, wheat: 0, ore: 0 };
  const noTrades = restoreOnlineMatch(main, { settings });
  assert(!noTrades.view(0).legal.some(action => action.type === 'offer'));
  assert.equal(noTrades.act(0, { type: 'offer', give: { wood: 1 }, get: { brick: 1 } }), false);
  assert(noTrades.view(0).legal.some(action => action.type === 'bank'));

  const win = game.checkpoint();
  for (let vertex = 0; vertex < 5; vertex++) win.state.buildings[vertex] = { owner: 0, kind: 'settlement' };
  assert.equal(restoreOnlineMatch(win, { settings, random: () => 0 }).act(0, { type: 'roll' }), true);
  const winner = restoreOnlineMatch(win, { settings, random: () => 0 });
  winner.act(0, { type: 'roll' });
  assert.equal(winner.view(0).state.winner, 0);
});

test('2- and 4-seat matches complete legal openings and advance through server rolls', () => {
  for (const players of [2, 4]) {
    const match = createOnlineMatch({ players, seed: `opening-${players}`, random: () => 0 });
    assert.equal(match.view(0).seed, `opening-${players}`);
    opening(match, players);
    const actor = match.view(0).state.actor;
    assert.equal(match.act(actor, { type: 'roll' }), true);
    assert.deepEqual(match.view(actor).state.dice, [1, 1]);
    assert.equal(match.view(actor).state.phase, 'main');
    assert.equal(match.view(actor).journal.at(-1).dice instanceof Array, true);
  }
});

test('only the active discarder sees the remaining count, never the queue', () => {
  const game = createOnlineMatch({ players: 2, seed: 'discard-count', random: () => 0 });
  opening(game, 2);
  const saved = game.checkpoint();
  for (const p of saved.state.players) {
    p.resources = { wood: 8, brick: 0, sheep: 0, wheat: 0, ore: 0 };
  }
  const rolls = [0, .99];
  const match = restoreOnlineMatch(saved, { random: () => rolls.shift() });
  assert.ok(match.act(0, { type: 'roll' }));
  for (const seat of [0, 1]) {
    for (let remaining = 4; remaining; remaining--) {
      const { state } = match.view(seat);
      assert.equal(state.phase, 'discard');
      assert.equal(state.discardRemaining, remaining);
      assert.equal('discardQueue' in state, false);
      assert.equal('discardRemaining' in match.view(1-seat).state, false);
      assert.equal('discardRemaining' in match.view(null).state, false);
      assert.ok(match.act(seat, { type: 'discard', resource: 'wood' }));
    }
  }
  assert.equal(match.view(0).state.phase, 'robber');
  assert.equal('discardRemaining' in match.view(0).state, false);
});

test('a discard set is paid in full in one private move or not at all', () => {
  const game = createOnlineMatch({ players:2, seed:'discard-set' });
  opening(game, 2);
  const saved = game.checkpoint();
  for (const p of saved.state.players) p.resources = { wood:5, brick:3, sheep:0, wheat:0, ore:1 };
  const rolls = [0, .99];
  const match = restoreOnlineMatch(saved, { random:() => rolls.shift() });
  assert.ok(match.act(0, { type:'roll' }));
  const before = match.checkpoint();
  const action = { type:'discard-set', cards:{ wood:3, ore:1 } };
  assert.equal(match.act(1, action), false);
  for (const cards of [{ wood:3 }, { wood:5 }, { wood:2, ore:2 }, { wood:4, unknown:1 }, { wood:3.5, brick:.5 }]) {
    assert.equal(match.act(0, { ...action, cards }), false);
  }
  assert.deepEqual(match.checkpoint(), before);
  assert.ok(match.act(0, action));
  const after = match.checkpoint();
  assert.deepEqual(after.state.players[0].resources, { wood:2, brick:3, sheep:0, wheat:0, ore:0 });
  const bank = before.state.bank;
  assert.deepEqual(after.state.bank, { ...bank, wood:bank.wood + 3, ore:bank.ore + 1 });
  assert.equal(after.nextEvent, before.nextEvent + 1);
  assert.deepEqual(match.view(1).journal.at(-1).a, { type:'discard-set' });
  assert.equal(match.view(1).state.discardRemaining, 4);
  assert.ok(match.act(1, action));
  assert.equal(match.view(0).state.phase, 'robber');
  assert.equal(match.view(0).state.actor, 0);
});

test('seat authorization, malformed DTOs, and client dice fields are atomic', () => {
  const match = createOnlineMatch({ players: 2, seed: 'guards', random: () => 0 });
  const before = match.view(0);
  assert.equal(match.act(1, { type: 'settlement', vertex: 0 }), false);
  assert.equal(match.act(0, { type: 'settlement', vertex: 0, extra: true }), false);
  assert.equal(match.act(0, { type: 'roll', dice: [6, 6] }), false);
  assert.equal(match.act(0, ['roll']), false);
  assert.equal(match.act(0, { type: 'settlement', vertex: 1.5 }), false);
  assert.deepEqual(match.view(0), before);
});

test('returned projections and legal actions are detached and scoped to the acting seat', () => {
  const match = createOnlineMatch({ players: 2, seed: 'detached', random: () => 0 });
  const firstView = match.view(0);
  assert(firstView.legal.length > 0);
  assert.deepEqual(match.view(1).legal, []);
  firstView.state.buildings.fill({ owner: 1, kind: 'city' });
  firstView.legal[0].type = 'roll';
  firstView.journal.push({ number: 1, actor: 1, a: { type: 'end' } });
  assert.equal(match.view(0).state.buildings.every(building => building === null), true);
  assert.equal(match.view(0).legal[0].type, 'settlement');
  assert.deepEqual(match.view(0).journal, []);
});

test('journal retains only the newest 24 accepted actions with monotonic numbers', () => {
  const match = createOnlineMatch({ players: 2, seed: 'bounded-journal', random: () => 0 });
  opening(match, 2);
  for (let turn = 0; turn < 14; turn += 1) {
    let actor = match.view(0).state.actor;
    assert.equal(match.act(actor, { type: 'roll' }), true);
    actor = match.view(0).state.actor;
    assert.equal(match.act(actor, { type: 'end' }), true);
  }
  const entries = match.view(0).journal;
  assert.equal(entries.length, 24);
  assert.deepEqual(entries.map(entry => entry.number), entries.map((_, index) => entries[0].number + index));
  assert.equal(entries.at(-1).number, 36);
});

test('views isolate seat secrets, pending offers, future randomness, and event details', () => {
  const match = createOnlineMatch({ players: 2, seed: 'projection', random: () => 0 });
  opening(match, 2);
  const actor = match.view(0).state.actor;
  assert.equal(match.act(actor, { type: 'roll' }), true);
  assert.equal(match.act(actor, { type: 'end' }), true);
  const next = match.view(0).state.actor;
  // Fixture-only state cannot be exposed through the public adapter; progress via legal engine moves.
  assert.equal(match.act(next, { type: 'roll' }), true);
  const state = match.view(0).state;
  assert.equal(state.players.every(player => Object.hasOwn(player, 'id')
    && Object.hasOwn(player, 'publicPoints') && Object.hasOwn(player, 'knights')
    && (player.id === 0 || (!Object.hasOwn(player, 'resources')
      && !Object.hasOwn(player, 'development') && !Object.hasOwn(player, 'points')))), true);
  assert.deepEqual(Object.keys(state).sort(), [
    'actor', 'buildings', 'dice', 'longestRoad', 'largestArmy', 'phase', 'players',
    'robber', 'roads', 'turn', 'turnNumber', 'winner',
  ].sort());
  assert.equal(match.view(next).state.players[next].resources instanceof Object, true);
  assert.equal(match.view((next + 1) % 2).state.players[next].resources, undefined);
  assert.equal('bank' in state, false);
  assert.equal('deck' in state, false);
  assert.equal('offer' in state, false);
  assert.equal(match.view(next).journal.every(entry => !('give' in entry.a)
    && !('get' in entry.a) && !('resource' in entry.a)), true);
  assert.equal(match.view(next).journal.length <= 24, true);
});

function openTrade() {
  const match = createOnlineMatch({ players: 4, seed: 'open', random: () => 0 });
  opening(match, 4);
  assert.ok(match.act(0, { type: 'roll' }));
  const saved = match.checkpoint();
  for (const p of saved.state.players) Object.assign(p.resources, { wood: 2, brick: p.id === 3 ? 0 : 1 });
  const game = restoreOnlineMatch(saved);
  assert.ok(game.act(0, { type: 'offer', give: { wood: 2 }, get: { brick: 1 } }));
  return game;
}

test('the whole table can reply independently; only the author can settle once', () => {
  const game = openTrade();
  const before = game.checkpoint().state.players;
  assert.equal(game.view(null).state.offer, undefined);
  for (const seat of [0, 1, 2, 3]) {
    const { state, legal, journal } = game.view(seat);
    assert.equal(state.actor, 0);
    assert.equal(state.offer.give.wood, 2);
    assert.equal(state.offer.get.brick, 1);
    assert.equal(state.players.filter(p => p.resources).length, 1);
    assert.equal(legal.some(a => a.type === 'accept'), seat === 1 || seat === 2);
    assert.deepEqual(journal.at(-1).a, { type: 'offer' });
  }
  assert.equal(game.act(3, { type: 'accept' }), false);
  assert.ok(game.act(3, { type: 'decline' }));
  assert.ok(game.act(2, { type: 'accept' }));
  assert.equal(game.act(2, { type: 'accept' }), false);
  assert.equal(game.act(1, { type: 'confirm', player: 2 }), false);
  assert.equal(game.act(0, { type: 'confirm', player: 1 }), false);
  assert.ok(game.act(1, { type: 'accept' }));
  assert.deepEqual(game.checkpoint().state.players, before);
  assert.equal(game.view(0).journal.at(-1).actor, 1);
  const restored = restoreOnlineMatch(JSON.parse(JSON.stringify(game.checkpoint())));
  assert.deepEqual(restored.view(0), game.view(0));
  assert.ok(restored.act(0, { type: 'pass', player: 1 }));
  assert.equal(restored.act(0, { type: 'confirm', player: 1 }), false);
  assert.ok(restored.act(0, { type: 'confirm', player: 2 }));
  assert.equal(restored.act(0, { type: 'confirm', player: 2 }), false);
  const after = restored.checkpoint().state;
  assert.equal(after.phase, 'main');
  assert.equal(after.offer, null);
  Object.assign(before[0].resources, { wood: 0, brick: 2 });
  Object.assign(before[2].resources, { wood: 4, brick: 0 });
  assert.deepEqual(after.players, before);
});

test('cancel, unanimous rejection and expiry never exchange resources', () => {
  for (const outcome of ['cancel', 'decline', 'expire']) {
    const game = openTrade();
    const before = game.checkpoint().state.players;
    assert.ok(game.act(1, { type: outcome === 'decline' ? 'decline' : 'accept' }));
    if (outcome === 'expire') {
      assert.ok(expireTurn(() => game.view(0), (action, seat) => game.act(seat, action)));
    } else if (outcome === 'decline') {
      for (const seat of [2, 3]) assert.ok(game.act(seat, { type: 'decline' }));
    } else assert.ok(game.act(0, { type: 'cancel' }));
    const { state } = game.checkpoint();
    assert.equal(state.offer, null);
    assert.equal(state.phase, outcome === 'expire' ? 'roll' : 'main');
    assert.deepEqual(state.players, before);
  }
});

test('only offer participants see pending terms and journal never records them', () => {
  const match = createOnlineMatch({ players: 3, seed: 'offer', random: () => 0 });
  opening(match, 3);
  const first = match.view(0).state.actor;
  assert.equal(match.act(first, { type: 'roll' }), true);
  const current = match.view(first);
  // No resources are exposed to opponents; the server accepts bounded multi-resource offers
  // only when the active seat can cover the offered bundle.
  const hand = current.state.players[first].resources;
  const bundle = Object.fromEntries(Object.keys(hand).map(resource => [resource, 0]));
  const giveResource = Object.keys(hand).find(resource => hand[resource] > 0);
  const getResource = Object.keys(hand).find(resource => resource !== giveResource);
  assert(giveResource && getResource);
  const requested = { ...bundle, [getResource]: 1 };
  const offered = { ...bundle, [giveResource]: 1 };
  const recipient = (first + 1) % 3;
  const spectator = (first + 2) % 3;
  assert.equal(match.act(first, { type: 'offer', player: recipient, give: { ...offered, [getResource]: null }, get: requested }), false);
  assert.deepEqual(match.view(first), current);
  assert.equal(match.act(first, { type: 'offer', player: recipient, give: offered, get: requested }), true);
  const terms = { from: first, to: recipient, give: offered, get: requested };
  assert.deepEqual(match.view(first).state.offer, terms);
  assert.deepEqual(match.view(recipient).state.offer, terms);
  assert.equal(match.view(spectator).state.offer, undefined);
  assert.equal('give' in match.view(first).journal.at(-1).a, false);
});

test('a complete match exposes the winner total but never the other seats’ hidden scores', () => {
  const seed = 'COBRE-27';
  const players = 4;
  const match = createOnlineMatch({ players, seed, random: randomStream('match/v1/' + seed) });
  // Recorded legal action indices for this seed; no automated opponent runs.
  const actions = [
    31, 2, 33, 1, 0, 0, 32, 2, 29, 0, 24, 2, 3, 2, 30, 1, 0, 17, 0, 0, 0,
    0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 6, 0, 0, 0, 0, 0, 0, 0, 13, 0,
    1, 0, 0, 0, 0, 0, 0, 0, 0, 1, 2, 1, 0, 17, 0, 0, 1, 0, 0, 0, 0,
    12, 1, 0, 0, 1, 0, 0, 0, 0, 13, 1, 0, 0, 1, 16, 1, 0, 0, 13, 4, 0, 0,
    0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 11, 8, 4, 0, 1, 0,
    0, 4, 3, 1, 12, 1, 0, 0, 14, 6, 0, 0, 14, 1, 0, 0, 0, 0, 1, 5, 0, 0,
    0, 5, 0, 0, 0, 0, 15, 1, 0, 0, 2, 0, 1, 0, 0, 0, 0, 0, 0, 4, 1,
    12, 1, 0, 0, 1, 5, 0, 0, 0, 13, 5, 0, 0, 13, 0, 0, 0, 1, 0, 0, 0,
    0, 0, 8, 0, 0, 1, 0, 0, 13, 1, 0, 0, 1, 0, 0, 0, 0, 5, 0, 0, 0, 0,
    0, 0, 0, 10, 5, 0, 0, 14, 1, 0, 0, 1, 14, 1,
  ];
  for (const index of actions) {
    const { state } = match.view(0);
    const action = match.view(state.actor).legal[index];
    assert.ok(action);
    assert.equal(match.act(state.actor, action), true);
  }
  const { state } = match.view(0);
  assert.equal(state.phase, 'finished');
  for (let seat = 0; seat < players; seat++) {
    const view = match.view(seat);
    assert.equal(view.state.winnerPoints, match.view(state.winner).state.players[state.winner].points);
    assert.ok(view.state.winnerPoints >= 10);
    assert.equal(view.state.players.filter(player => Object.hasOwn(player, 'points')).length, 1);
    assert.deepEqual(view.legal, []);
  }
});

test('JSON checkpoint restores a pending private offer and continues like the live match', () => {
  const create = () => createOnlineMatch({ players: 3, seed: 'checkpoint-offer', random: () => 0 });
  const live = create();
  opening(live, 3);
  const first = live.view(0).state.actor;
  assert.equal(live.act(first, { type: 'roll' }), true);
  const hand = live.view(first).state.players[first].resources;
  const giveResource = Object.keys(hand).find(resource => hand[resource] > 0);
  const getResource = Object.keys(hand).find(resource => resource !== giveResource);
  assert(giveResource && getResource);
  const recipient = (first + 1) % 3;
  assert.equal(live.act(first, {
    type: 'offer', player: recipient,
    give: { [giveResource]: 1 }, get: { [getResource]: 1 },
  }), true);

  const checkpoint = live.checkpoint();
  const encoded = JSON.stringify(checkpoint);
  let restoreRandomCalls = 0;
  const restored = restoreOnlineMatch(JSON.parse(encoded), { random: () => { restoreRandomCalls += 1; return 0; } });
  assert.equal(restoreRandomCalls, 0, 'restore must not reshuffle or consume future random values');
  assert.deepEqual(restored.view(first), live.view(first));
  assert.deepEqual(restored.view(recipient), live.view(recipient));
  assert.deepEqual(restored.view((first + 2) % 3), live.view((first + 2) % 3));
  assert.deepEqual(Object.keys(restored.view(recipient).state.offer).sort(), ['from', 'get', 'give', 'to']);
  assert.equal('bank' in restored.view(recipient).state, false);
  assert.equal('deck' in restored.view(recipient).state, false);
  assert.equal('checkpoint' in restored.view(recipient), false);

  assert.equal(live.act(recipient, { type: 'decline' }), true);
  assert.equal(restored.act(recipient, { type: 'decline' }), true);
  for (let seat = 0; seat < 3; seat += 1) assert.deepEqual(restored.view(seat), live.view(seat));
  assert.deepEqual(restored.checkpoint(), live.checkpoint());

  checkpoint.state.players[0].resources.wood = 999;
  assert.notEqual(live.view(0).state.players[0].resources.wood, 999);
  assert.throws(() => restoreOnlineMatch({ ...JSON.parse(encoded), version: 999 }), /checkpoint/i);
});

test('harvest receipts are projected only to their owner and survive checkpoint restore', () => {
 const seed='harvest-projection', match=createOnlineMatch({players:2,seed,random:()=>0});
 opening(match,2);
 const guestGrant=match.view(1).journal.find(e=>e.actor===1 && e.harvest?.length);
 assert(guestGrant);
 const otherEntry=match.view(0).journal.find(e=>e.number===guestGrant.number);
 assert(otherEntry && !Object.hasOwn(otherEntry,'harvest'));
 const before=[0,1].map(seat=>({...match.view(seat).state.players[seat].resources}));
 const actor=match.view(0).state.actor;
 assert.equal(match.act(actor,{type:'roll'}),true);
 const checkpoint=match.checkpoint();
 const restored=restoreOnlineMatch(checkpoint,{random:()=>0});
 assert(match.view(null).journal.every(event=>!Object.hasOwn(event,'harvest')));
 for(const seat of [0,1]) {
  for(const event of match.view(seat).journal) {
   const paid=checkpoint.journal.find(item=>item.number===event.number).harvest ?? [];
   const own=paid.filter(item=>item.owner===seat).map(({tile,resource,amount})=>({tile,resource,amount}));
   assert.deepEqual(event.harvest ?? [],own);
  }
  const entry=match.view(seat).journal.at(-1);
  const gains=entry.harvest || [];
  const after=match.view(seat).state.players[seat].resources;
  for(const resource of Object.keys(after)) {
   assert.equal(gains.filter(g=>g.resource===resource).reduce((n,g)=>n+g.amount,0),after[resource]-before[seat][resource]);
  }
  assert(gains.every(g=>Number.isInteger(g.tile)&&g.amount>0&&!Object.hasOwn(g,'owner')));
  assert.deepEqual(restored.view(seat).journal,match.view(seat).journal);
 }
 assert(match.view(0).journal.some(e=>e.harvest?.length));
});
