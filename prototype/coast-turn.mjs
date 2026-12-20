export const TURN_MS = 90_000;

// Setup has no turn number yet. Roads advance the snake order, even when
// consecutive placements belong to the same seat.
export function turnKey(state) {
  if (!state || state.phase === 'finished') return null;
  if (state.phase === 'setup-settlement' || state.phase === 'setup-road') {
    return 'setup:' + state.roads.filter(road => road !== null).length;
  }
  return Number.isInteger(state.turnNumber) ? 'turn:' + state.turnNumber : null;
}

// Resolve only obligations of the expired turn. The caller owns the clock and
// must apply actions through the same legal transition as ordinary input.
export function expireTurn(read, play) {
  let current = read();
  const key = turnKey(current.state);
  if (key === null) return false;
  let changed = false;
  const required = {
    'setup-settlement': 'settlement', 'setup-road': 'road', roll: 'roll',
    discard: 'discard', robber: 'robber', steal: 'steal', 'free-road': 'road',
    offer: 'decline', main: 'end',
  };
  // A finite bank bounds discard actions; guard against a broken adapter.
  for (let count = 0; count < 128 && turnKey(current.state) === key; count++) {
    const type = current.state.phase === 'offer' && current.state.offer?.replies
      ? 'cancel' : required[current.state.phase];
    const action = current.legal.find(candidate => candidate.type === type);
    if (!action || !play(action, current.state.actor)) break;
    changed = true;
    current = read();
  }
  return changed;
}
