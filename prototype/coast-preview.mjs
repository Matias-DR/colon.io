import { BUILD_COSTS, tradeRate } from './coast-shared.mjs';

// Render only the known part of a submitted move. The seat view is deliberately
// incomplete: it cannot be used to run the rules engine or generate legal moves.
export function previewMove({ state, board }, viewer, action) {
  const next = structuredClone(state);
  const player = next.players[viewer];
  const hand = player.resources;
  const { type } = action;
  if (state.phase === 'main' && Object.hasOwn(BUILD_COSTS, type)) {
    for (const [resource, amount] of Object.entries(BUILD_COSTS[type])) {
      hand[resource] -= amount;
    }
  }
  switch (type) {
    case 'settlement':
    case 'city':
      next.buildings[action.vertex] = { owner:viewer, kind:type };
      break;
    case 'road':
      next.roads[action.edge] = viewer;
      break;
    case 'robber':
      next.robber = action.tile;
      break;
    case 'discard':
      hand[action.resource]--;
      break;
    case 'discard-set':
      for (const [resource, count] of Object.entries(action.cards)) hand[resource] -= count;
      break;
    case 'bank':
      hand[action.give] -= tradeRate(board, state.buildings, viewer, action.give);
      hand[action.get]++;
      break;
    case 'knight':
    case 'road-building':
    case 'monopoly':
    case 'plenty':
      player.development[type]--;
      if (type === 'plenty') {
        hand[action.first]++;
        hand[action.second]++;
      }
      break;
    case 'offer':
      next.offer = { from:viewer, give:action.give, get:action.get };
      break;
    case 'accept':
    case 'decline':
    case 'pass': {
      const replies = next.offer.replies ??= Array(next.players.length).fill(null);
      if (type === 'pass') replies[action.player] = 'passed';
      else replies[viewer] = type === 'accept' ? 'accepted' : 'declined';
      break;
    }
    case 'cancel':
    case 'confirm':
      // The other seat may have changed the offer. Never transfer cards locally.
      next.offer = null;
      break;
  }
  return next;
}
