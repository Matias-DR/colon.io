import { turnKey } from './coast-turn.mjs';

const physical = new Set(['roll', 'road', 'settlement', 'city', 'buy', 'robber', 'steal']);

// Only confirmed actions, never speculative clicks. A poll can bring multiple
// entries at once: keep one foreground action and one batch of incoming cards.
export function matchSounds({ entries, viewer, state, previousKey, harvested, flightDelayMs }) {
  const sounds = [];
  let foreground;
  for (const { actor, a } of entries) {
    const mine = actor === viewer;
    if (mine && physical.has(a.type)) foreground = a.type;
    if (a.type === 'steal' && a.player === viewer) foreground = 'steal';
    if (a.type === 'offer' && (a.player === undefined || mine || a.player === viewer)) foreground = 'offer';
    if (a.type === 'confirm' && (mine || a.player === viewer)) foreground = 'accept';
    if (a.type === 'pass' && (mine || a.player === viewer)) foreground = 'decline';
    if (['accept', 'decline'].includes(a.type) && (mine || state.turn === viewer)) foreground = a.type;
    if (mine && a.type === 'bank') foreground = 'accept';
  }
  if (foreground) sounds.push({ name: foreground });
  // A knight can also enter this phase, even after a seven in the same turn.
  const lastAction = entries.at(-1)?.a.type;
  if (state.phase === 'robber' && state.actor === viewer &&
      ['roll', 'discard', 'discard-set'].includes(lastAction)) {
    sounds.push({ name: 'robberPrompt', delay: foreground === 'roll' ? .70 : 0 });
  }
  if (harvested) {
    const delay = flightDelayMs ? flightDelayMs / 1000 : foreground === 'roll' ? .70 : .16;
    sounds.push({ name: 'harvest', delay });
  }
  if (state.winner === viewer) sounds.push({ name: 'victory', delay: .24 });
  else if (state.phase !== 'finished' && state.actor === viewer && previousKey !== turnKey(state)) {
    sounds.push({ name: 'turn', delay: foreground ? .18 : 0 });
  }
  return sounds;
}

export function roomSound(before, room, operation) {
  if (!before) {
    if (room && (operation === 'join' || operation === 'create')) return 'join';
    return;
  }
  if (!room) return 'leave';
  if (before.status === 'lobby' && room.status === 'match') return 'start';
  if (room.playerCount > before.playerCount) return 'join';
  if (room.playerCount < before.playerCount) return 'leave';
}
