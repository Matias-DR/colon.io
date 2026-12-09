import { RESOURCES, BUILD_COSTS as COSTS, tradeRate, randomStream } from './coast-shared.mjs';
const PIPS = { 2: 1, 3: 2, 4: 3, 5: 4, 6: 5, 8: 5, 9: 4, 10: 3, 11: 2, 12: 1 };

const canAfford = (hand, cost) => RESOURCES.every(resource => (hand?.[resource] ?? 0) >= (cost[resource] ?? 0));
const verticesNear = (board, id) => board.vertices[id]?.neighbors ?? board.vertices[id]?.edges?.flatMap(edgeId => {
  const edge = board.edges[edgeId];
  return edge ? [edge.a === id ? edge.b : edge.a] : [];
}) ?? [];

function siteValue(board, vertexId) {
  const vertex = board.vertices[vertexId];
  if (!vertex) return -Infinity;
  const byResource = Object.fromEntries(RESOURCES.map(resource => [resource, 0]));
  let pips = 0;
  for (const tileId of vertex.tiles ?? []) {
    const tile = board.tiles[tileId];
    if (!tile || !RESOURCES.includes(tile.resource)) continue;
    pips += PIPS[tile.number] ?? 0;
    byResource[tile.resource] += PIPS[tile.number] ?? 0;
  }
  const variety = Object.values(byResource).filter(value => value > 0).length;
  const weightedCoverage = Object.values(byResource).reduce((sum, value) => sum + Math.min(value, 4), 0);
  const portAccess = (board.ports ?? []).some(port => {
    const edge = board.edges[port.edge];
    return edge && (edge.a === vertexId || edge.b === vertexId);
  }) ? 0.45 : 0;
  return pips + variety * 1.25 + weightedCoverage * 0.12 + portAccess;
}

function settlementOpen(board, state, vertexId) {
  return !state.buildings[vertexId] && verticesNear(board, vertexId).every(id => !state.buildings[id]);
}

function distanceMap(board, state, start) {
  const distance = new Map([[start, 0]]);
  const queue = [start];
  while (queue.length) {
    const from = queue.shift();
    for (const next of verticesNear(board, from)) {
      if (distance.has(next)) continue;
      if (state.buildings[next] && state.buildings[next].owner !== state.actor) continue;
      distance.set(next, distance.get(from) + 1);
      queue.push(next);
    }
  }
  return distance;
}

function expansionValue(board, state, edgeId) {
  const edge = board.edges[edgeId];
  if (!edge) return -Infinity;
  const goalIds = board.vertices.filter(vertex => settlementOpen(board, state, vertex.id)).map(vertex => vertex.id);
  let best = 0;
  for (const endpoint of [edge.a, edge.b]) {
    const distances = distanceMap(board, state, endpoint);
    for (const goal of goalIds) {
      const steps = distances.get(goal);
      if (steps === undefined) continue;
      const value = siteValue(board, goal) / (steps + 1);
      if (value > best) best = value;
    }
  }
  return best;
}

function deficits(hand, cost) {
  return RESOURCES.filter(resource => (hand[resource] ?? 0) < (cost[resource] ?? 0));
}

function chooseOfferResponse(match, actions) {
  const { state } = match;
  const offer = state.offer;
  if (!offer) return actions.find(action => action.type === 'decline') ?? actions[0] ?? null;
  const hand = state.players[state.actor].resources;
  const canPay = RESOURCES.every(resource => (hand[resource] ?? 0) >= (offer.get[resource] ?? 0));
  // Bundles are named from the proposer's perspective: their "give" comes to us.
  function value(resource, count) {
    const buildNeed = Math.max(...Object.values(COSTS).map(cost => cost[resource] ?? 0));
    return Math.min(count, 1) * 3 + Math.min(count, buildNeed) * 2 +
      Math.min(count, buildNeed + 1) + count * 0.5;
  }
  const improvement = canPay && RESOURCES.reduce((sum, r) => {
    const before = hand[r] ?? 0;
    const after = before + (offer.give[r] ?? 0) - (offer.get[r] ?? 0);
    return sum + value(r, after) - value(r, before);
  }, 0);
  const response = canPay && improvement > 0 ? 'accept' : 'decline';
  return actions.find(action => action.type === response) ?? actions[0] ?? null;
}

/** Create one local rival policy. It reads only the acting seat's private hand. */
export function createPilot({ offers = true } = {}) {
  let random = null;
  let randomKey = '';
  let lastOfferTurn = -1;
  return function pick(match) {
    const board = match?.board;
    const state = match?.state;
    const actions = match?.legalActions?.() ?? [];
    if (!state || !board || state.phase === 'finished' || !actions.length) return null;
    const seat = state.actor;
    const hand = state.players[seat].resources;
    const key = `${board.signature ?? 'board'}:${seat}`;
    if (!random || randomKey !== key) { random = randomStream(key); randomKey = key; }
    const first = type => actions.find(action => action.type === type) ?? null;
    const best = (type, score) => {
      const candidates = actions.filter(action => action.type === type);
      if (!candidates.length) return null;
      const values = candidates.map(score);
      const maximum = Math.max(...values);
      const tied = candidates.filter((_, index) => values[index] === maximum);
      return tied[Math.floor(random() * tied.length)];
    };

    if (state.phase === 'offer') return chooseOfferResponse(match, actions);
    if (state.phase === 'discard') {
      return best('discard', action => {
        const available = hand[action.resource] ?? 0;
        const production = board.tiles.filter(tile => tile.resource === action.resource && tile.id !== state.robber).reduce((sum, tile) => sum + (PIPS[tile.number] ?? 0), 0);
        const keepForBuild = Math.max(...Object.values(COSTS).map(cost => (cost[action.resource] ?? 0)));
        return available * 0.7 + production * 0.15 - (available <= keepForBuild ? 0.7 : 0);
      });
    }
    if (state.phase === 'robber') {
      return best('robber', action => {
        const tile = board.tiles[action.tile];
        if (!tile) return -Infinity;
        return board.vertices.filter(vertex => vertex.tiles.includes(tile.id)).reduce((score, vertex) => {
          const building = state.buildings[vertex.id];
          if (!building || building.owner === seat) return score;
          return score + (PIPS[tile.number] ?? 0) * (1 + (state.players[building.owner].publicPoints ?? 0) * 0.025);
        }, 0);
      });
    }
    if (state.phase === 'steal') {
      return best('steal', action => state.players[action.player]?.publicPoints ?? 0);
    }
    if (state.phase === 'setup-settlement') return best('settlement', action => siteValue(board, action.vertex));
    if (state.phase === 'setup-road' || state.phase === 'free-road') return best('road', action => expansionValue(board, state, action.edge));
    if (state.phase === 'roll') return first('roll');
    if (state.phase !== 'main') return actions[0] ?? null;

    const settlement = best('settlement', action => siteValue(board, action.vertex));
    if (settlement) return settlement;
    const city = best('city', action => siteValue(board, action.vertex));
    if (city && siteValue(board, city.vertex) >= 8) return city;

    const development = state.players[seat].development;
    const knight = first('knight');
    if (knight && development.knight > 0) return knight;
    const roadBuilding = first('road-building');
    if (roadBuilding && development['road-building'] > 0 && actions.some(action => action.type === 'road')) return roadBuilding;
    const plenty = actions.filter(action => action.type === 'plenty');
    if (plenty.length && development.plenty > 0) {
      const targetCosts = [COSTS.settlement, COSTS.road, COSTS.city, COSTS.buy];
      const useful = plenty.map(action => ({ action, value: targetCosts.reduce((score, cost) => {
        const before = RESOURCES.filter(resource => (hand[resource] ?? 0) < (cost[resource] ?? 0)).length;
        const after = RESOURCES.filter(resource => (hand[resource] ?? 0) + Number(action.first === resource) + Number(action.second === resource) < (cost[resource] ?? 0)).length;
        return score + Math.max(0, before - after) * 4;
      }, 0) })).sort((a, b) => b.value - a.value);
      if (useful[0]?.value > 0) return useful[0].action;
    }
    const monopoly = actions.filter(action => action.type === 'monopoly');
    if (monopoly.length && development.monopoly > 0) {
      const publicYield = resource => board.vertices.reduce((score, vertex) => {
        const building = state.buildings[vertex.id];
        if (!building || building.owner === seat) return score;
        return score + (vertex.tiles ?? []).reduce((sum, id) => sum + (board.tiles[id]?.resource === resource ? PIPS[board.tiles[id].number] ?? 0 : 0), 0);
      }, 0);
      const target = [...monopoly].sort((a, b) => publicYield(b.resource) - publicYield(a.resource))[0];
      if (target && publicYield(target.resource) > 0) return target;
    }
    const road = best('road', action => expansionValue(board, state, action.edge));
    const roadScore = road ? expansionValue(board, state, road.edge) : 0;
    if (road && roadScore >= 2.8) return road;

    const buy = first('buy');
    if (buy) return buy;

    const bankTrade = actions.filter(action => action.type === 'bank').find(action => {
      const rate = tradeRate(board, state.buildings, seat, action.give);
      const after = { ...hand, [action.give]: hand[action.give] - rate, [action.get]: hand[action.get] + 1 };
      return canAfford(after, COSTS.settlement) || canAfford(after, COSTS.road) || canAfford(after, COSTS.buy) || canAfford(after, COSTS.city);
    });
    if (bankTrade) return bankTrade;

    if (offers && lastOfferTurn !== state.turnNumber) {
      const needed = RESOURCES.filter(resource => [COSTS.settlement, COSTS.road, COSTS.city, COSTS.buy].some(cost => (hand[resource] ?? 0) < (cost[resource] ?? 0)));
      const give = RESOURCES.find(resource => (hand[resource] ?? 0) >= 2 && !needed.includes(resource));
      const get = needed[0];
      const offer = actions.find(action => action.type === 'offer' && action.give?.[give] === 1 && action.get?.[get] === 1);
      if (give && get && offer) { lastOfferTurn = state.turnNumber; return offer; }
    }

    if (city) return city;
    if (road && roadScore >= 1.6) return road;
    return first('end');
  };
}
