export const RESOURCES = Object.freeze(['wood', 'brick', 'sheep', 'wheat', 'ore']);

export const BUILD_COSTS = Object.freeze({
  road: Object.freeze({wood:1, brick:1}),
  settlement: Object.freeze({wood:1, brick:1, sheep:1, wheat:1}),
  city: Object.freeze({wheat:2, ore:3}),
  buy: Object.freeze({sheep:1, wheat:1, ore:1}),
});

export function tradeRate(board, buildings, owner, give) {
  let best = 4;
  for (const port of board.ports || []) {
    const edge = board.edges[port.edge];
    if (!edge || (buildings[edge.a]?.owner !== owner && buildings[edge.b]?.owner !== owner)) continue;
    if (port.resource === give) return 2;
    if (port.resource === null) best = 3;
  }
  return best;
}

// Independent named streams keep a map reproducible even when the bots change.
export function randomStream(seed) {
  let state = 2166136261;
  for (const char of String(seed)) state = Math.imul(state ^ char.codePointAt(0), 16777619);
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let n = Math.imul(state ^ (state >>> 15), state | 1);
    n ^= n + Math.imul(n ^ (n >>> 7), n | 61);
    return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffled(values, random) {
  const copy = [...values];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
