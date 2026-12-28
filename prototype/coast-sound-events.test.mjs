import test from 'node:test';
import assert from 'node:assert/strict';
import { matchSounds, roomSound } from './coast-sound-events.mjs';

const action = (type, actor = 0, player = 1) => ({ actor, a: { type, player } });
const state = { phase: 'main', turn: 0, actor: 0, turnNumber: 3, winner: null };
const cues = (entries, options = {}) => matchSounds({
  entries, viewer: 0, state, previousKey: 'turn:3', ...options,
}).map(sound => sound.name);

test('confirmed physical actions have distinct cues; one collection per paid batch', () => {
  for (const type of ['roll','road','settlement','city','buy','robber','steal']) {
    assert.deepEqual(cues([action(type)]), [type]);
  }
  assert.deepEqual(cues([action('roll')], { harvested: true }), ['roll', 'harvest']);
  const batch = matchSounds({ entries:[action('roll')], viewer:0, state, previousKey:'turn:3', harvested:true, flightDelayMs:2100 });
  assert.deepEqual(batch, [{ name:'roll' }, { name:'harvest', delay:2.1 }]);
  assert.deepEqual(cues([action('roll', 1)], { harvested: true }), ['harvest']);
  assert.deepEqual(cues([action('road', 1), action('buy', 1)]), []);
  assert.deepEqual(cues([action('steal', 1, 0)]), ['steal']);
  assert.deepEqual(cues([]), []);
});

test('only the next discarder gets a prompt, not a repeat for each card', () => {
  const discard = { ...state, phase:'discard', dice:[4, 3] };
  const guest = { ...discard, actor:1 };
  assert.deepEqual(cues([action('roll')], { state:discard }), ['roll', 'discardPrompt']);
  assert.deepEqual(cues([action('roll')], { state:guest, viewer:1 }), ['discardPrompt']);
  for (const type of ['discard', 'discard-set']) {
    assert.deepEqual(cues([action(type)], { state:guest, viewer:1 }), ['discardPrompt']);
    assert.deepEqual(cues([action(type)], { state:guest }), []);
  }
  assert.deepEqual(cues([action('discard')], { state:discard }), []);
  assert.deepEqual(cues([], { state:discard }), []);
});

test('a seven prompts only the player placing the robber, after any required discards', () => {
  const robber = { ...state, phase:'robber', dice:[4, 3] };
  const roll = action('roll');
  assert.deepEqual(cues([roll], { state:robber }), ['roll', 'robberPrompt']);
  assert.deepEqual(cues([roll], { state:robber, viewer:1 }), []);
  assert.deepEqual(cues([roll], { state:{ ...robber, phase:'discard', actor:1 } }), ['roll']);
  for (const type of ['discard', 'discard-set']) {
    assert.deepEqual(cues([action(type, 1)], { state:robber }), ['robberPrompt']);
  }
  assert.deepEqual(cues([action('knight')], { state:robber }), ['robberPrompt']);
  assert.deepEqual(cues([action('knight')], { state:robber, viewer:1 }), []);
  assert.deepEqual(matchSounds({ entries:[roll], viewer:0, state:robber, previousKey:'turn:3' }),
    [{ name:'roll' }, { name:'robberPrompt', delay:.70 }]);
  assert.deepEqual(matchSounds({ entries:[action('knight')], viewer:0, state:robber, previousKey:'turn:3' }),
    [{ name:'robberPrompt', delay:0 }]);
  assert.deepEqual(cues([], { state:robber }), []);
});

test('trade notifications concern the participants only', () => {
  assert.deepEqual(cues([{ actor:0, a:{ type:'offer' } }], { viewer:2 }), ['offer']);
  assert.deepEqual(cues([action('confirm', 0, 2)], { viewer:2 }), ['accept']);
  assert.deepEqual(cues([action('bank')]), ['accept']);
  for (const type of ['offer', 'accept', 'decline']) {
    const event = type === 'offer' ? action(type, 0, 1) : action(type, 1);
    for (const viewer of [0, 1]) assert.deepEqual(cues([event], { viewer }), [type]);
    assert.deepEqual(cues([event], { viewer: 2 }), []);
  }
});

test('only the next player hears a new turn, only the winner gets the fanfare', () => {
  assert.deepEqual(cues([action('end', 3)], {previousKey:'turn:2'}), ['turn']);
  assert.deepEqual(cues([action('end', 3)], {previousKey:'turn:2', viewer:1}), []);
  const win = { ...state, phase:'finished', winner:0 };
  assert.deepEqual(cues([action('city')], {state:win}), ['city','victory']);
  assert.deepEqual(cues([action('city')], {state:win, viewer:1}), []);
});

test('room sounds mark arrivals, departures and start, not refresh or invitation changes', () => {
  const lobby = {status:'lobby', playerCount:1}, pair = {...lobby, playerCount:2};
  assert.equal(roomSound(null, lobby, 'create'), 'join');
  assert.equal(roomSound(null, pair, 'join'), 'join');
  assert.equal(roomSound(lobby, pair), 'join');
  assert.equal(roomSound(pair, lobby), 'leave');
  assert.equal(roomSound(pair, null), 'leave');
  assert.equal(roomSound(pair, {...pair, status:'match'}), 'start');
  assert.equal(roomSound(lobby, {...lobby, revision:5}), undefined);
  assert.equal(roomSound(null, pair), undefined);
});
