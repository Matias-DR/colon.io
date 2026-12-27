import { BUILD_COSTS, RESOURCES, shuffled, tradeRate } from './coast-shared.mjs';
import { updateAwards } from './coast-scoring.mjs';
import {
  createMilitary, validMilitary, startMilitaryTurn, autoReinforce,
  militaryActions, applyMilitary, updateDominion,
} from './coast-military.mjs';

const COSTS = BUILD_COSTS;
const INITIAL_BANK = Object.fromEntries(RESOURCES.map(resource => [resource, 19]));
const DEVELOPMENT_DECK = [
  ...Array(14).fill('knight'),
  ...Array(2).fill('road-building'),
  ...Array(2).fill('plenty'),
  ...Array(2).fill('monopoly'),
  ...Array(5).fill('vp'),
];

function emptyResources() {
  return Object.fromEntries(RESOURCES.map(resource => [resource, 0]));
}

function validResource(resource) {
  return RESOURCES.includes(resource);
}

function resourceTotal(hand) {
  return RESOURCES.reduce((total, resource) =>
    total + (Number.isInteger(hand?.[resource]) ? hand[resource] : 0), 0);
}

function canAfford(hand, cost) {
  return Object.entries(cost).every(([resource, amount]) =>
    Number.isInteger(hand?.[resource]) && hand[resource] >= amount);
}

function transferResources(from, to, bundle) {
  for (const resource of RESOURCES) {
    const amount = bundle[resource] ?? 0;
    from[resource] -= amount;
    to[resource] += amount;
  }
}

function copyBundle(bundle) {
  return Object.fromEntries(RESOURCES.map(resource => [resource, bundle[resource] ?? 0]));
}

function validBundle(bundle) {
  return bundle !== null
    && typeof bundle === 'object'
    && !Array.isArray(bundle)
    && Object.keys(bundle).every(validResource)
    && RESOURCES.every(resource => {
      const amount = bundle[resource] ?? 0;
      return Number.isInteger(amount) && amount >= 0;
    })
    && RESOURCES.some(resource => (bundle[resource] ?? 0) > 0);
}

function adjacentVertices(board, vertexId) {
  const vertex = board.vertices[vertexId];
  if (Array.isArray(vertex?.neighbors)) return vertex.neighbors;
  return (vertex?.edges ?? []).flatMap(edgeId => {
    const edge = board.edges[edgeId];
    if (!edge) return [];
    return [edge.a === vertexId ? edge.b : edge.a];
  });
}

function incidentEdges(board, vertexId) {
  const vertex = board.vertices[vertexId];
  if (Array.isArray(vertex?.edges)) return vertex.edges;
  return board.edges
    .filter(edge => edge.a === vertexId || edge.b === vertexId)
    .map(edge => edge.id);
}

function edgeConnects(board, state, playerId, edgeId) {
  const edge = board.edges[edgeId];
  if (!edge) return false;
  return [edge.a, edge.b].some(vertexId => {
    const building = state.buildings[vertexId];
    if (building) return building.owner === playerId;
    return incidentEdges(board, vertexId).some(otherEdgeId =>
      otherEdgeId !== edgeId && state.roads[otherEdgeId] === playerId);
  });
}

function validRandom(random) {
  const value = random();
  return Number.isFinite(value) ? Math.min(Math.max(value, 0), 1 - Number.EPSILON) : 0;
}

export function createMatch(board, { players = 4, random = Math.random, checkpointState, settings = {} } = {}) {
  if (!board?.vertices || !board?.edges || !board?.tiles
    || !Number.isInteger(players) || players < 2 || players > 4) {
    throw new TypeError('Invalid board or player count');
  }
  const { victoryPoints = 10, discardLimit = 7, playerTrades = true } = settings;

  const playerStates = checkpointState?.players ?? Array.from({ length: players }, (_, id) => ({
    id,
    resources: emptyResources(),
    points: 0,
    publicPoints: 0,
    knights: 0,
    development: { knight: 0, 'road-building': 0, plenty: 0, monopoly: 0, vp: 0 },
  }));
  const desert = board.tiles.find(tile => tile.resource === 'desert');
  const state = checkpointState ?? {
    phase: 'setup-settlement',
    turn: 0,
    actor: 0,
    turnNumber: 1,
    players: playerStates,
    buildings: Array(board.vertices.length).fill(null),
    roads: Array(board.edges.length).fill(null),
    robber: desert?.id ?? board.tiles[0]?.id,
    dice: null,
    bank: { ...INITIAL_BANK },
    winner: null,
    longestRoad: null,
    largestArmy: null,
    offer: null,
    deck: shuffled(DEVELOPMENT_DECK, random),
    newDevelopment: Array.from({ length: players }, () => ({
      knight: 0, 'road-building': 0, plenty: 0, monopoly: 0, vp: 0,
    })),
    setupIndex: 0,
    setupVertex: null,
    discardQueue: [],
    robberReturnPhase: null,
    freeRoadReturnPhase: null,
    freeRoads: 0,
    playedDevelopment: false,
  };
  const conquest = settings.mode === 'conquest';
  if (conquest) {
    if (checkpointState && !validMilitary(state.military, board, state)) {
      throw new TypeError('Invalid military checkpoint');
    }
    if (!checkpointState) state.military = createMilitary(board);
  }

  function canBuildSettlement(playerId, vertexId, setup = false) {
    if (!Number.isInteger(vertexId) || !board.vertices[vertexId] || state.buildings[vertexId]) return false;
    const settlementPieces = state.buildings.filter(building =>
      building?.owner === playerId && building.kind === 'settlement').length;
    if (settlementPieces >= 5) return false;
    if (adjacentVertices(board, vertexId).some(neighbor => state.buildings[neighbor])) return false;
    return setup || incidentEdges(board, vertexId).some(edgeId => state.roads[edgeId] === playerId);
  }

  function canPlayDevelopment(playerId, kind) {
    return playerStates[playerId].development[kind] > state.newDevelopment[playerId][kind];
  }

  function roadChoices(playerId) {
    if (state.roads.filter(owner => owner === playerId).length >= 15) return [];
    return board.edges
      .filter(edge => state.roads[edge.id] === null && edgeConnects(board, state, playerId, edge.id))
      .map(edge => edge.id);
  }

  function canPlenty(first, second) {
    if (!validResource(first) || !validResource(second)) return false;
    if (first === second) return state.bank[first] >= 2;
    return state.bank[first] >= 1 && state.bank[second] >= 1;
  }

  function ownsPort(playerId, edgeId) {
    const edge = board.edges[edgeId];
    if (!edge) return false;
    return [edge.a, edge.b].some(vertexId => state.buildings[vertexId]?.owner === playerId);
  }

  function bankRate(playerId, resource) {
    return tradeRate(board, state.buildings, playerId, resource);
  }

  function canAcceptOffer(seat) {
    const proposer = playerStates[state.offer.from];
    const recipient = playerStates[seat];
    return RESOURCES.every(resource =>
      proposer.resources[resource] >= state.offer.give[resource]
      && recipient.resources[resource] >= state.offer.get[resource]);
  }

  function tradeActions(seat) {
    if (!playerTrades) return [];
    const { from, to, replies } = state.offer;
    if (seat === from && replies) {
      const actions = [{ type: 'cancel' }];
      replies.forEach((reply, player) => {
        if (reply !== 'accepted') return;
        if (canAcceptOffer(player)) actions.push({ type: 'confirm', player });
        actions.push({ type: 'pass', player });
      });
      return actions;
    }
    // Older directed offers name one recipient instead of a reply list.
    if (replies ? replies[seat] !== 'pending' : seat !== to) return [];
    return [...(canAcceptOffer(seat) ? [{ type: 'accept' }] : []), { type: 'decline' }];
  }

  function respond(seat, action) {
    if (!tradeActions(seat).some(a => a.type === action.type && a.player === action.player)) return false;
    const offer = state.offer;
    if (action.type === 'confirm') {
      const sender = playerStates[offer.from].resources;
      const receiver = playerStates[action.player].resources;
      transferResources(sender, receiver, offer.give);
      transferResources(receiver, sender, offer.get);
    } else if (action.type !== 'cancel') {
      offer.replies ??= Array(players).fill(null);
      if (action.type === 'pass') offer.replies[action.player] = 'passed';
      else offer.replies[seat] = action.type === 'accept' ? 'accepted' : 'declined';
      state.actor = state.turn;
      if (offer.replies.some(reply => reply === 'pending' || reply === 'accepted')) return true;
    }
    state.offer = null;
    state.phase = 'main';
    return true;
  }

  function legalActions(playerId = state.actor) {
    if (state.phase === 'offer') return tradeActions(playerId);
    if (playerId !== state.actor) return [];
    const player = playerStates[playerId];

    switch (state.phase) {
      case 'setup-settlement':
        return board.vertices
          .filter(vertex => canBuildSettlement(playerId, vertex.id, true))
          .map(vertex => ({ type: 'settlement', vertex: vertex.id }));
      case 'setup-road':
        return incidentEdges(board, state.setupVertex)
          .filter(edgeId => state.roads[edgeId] === null)
          .map(edge => ({ type: 'road', edge }));
      case 'roll': {
        const actions = [{ type: 'roll' }];
        if (conquest) actions.push(...militaryActions(board, state, state.military));
        if (canPlayDevelopment(playerId, 'knight') && !state.playedDevelopment) {
          actions.push({ type: 'knight' });
        }
        if (canPlayDevelopment(playerId, 'road-building')
          && !state.playedDevelopment && roadChoices(playerId).length > 0) {
          actions.push({ type: 'road-building' });
        }
        if (canPlayDevelopment(playerId, 'plenty') && !state.playedDevelopment) {
          for (const first of RESOURCES) {
            for (const second of RESOURCES) {
              if (canPlenty(first, second)) actions.push({ type: 'plenty', first, second });
            }
          }
        }
        if (canPlayDevelopment(playerId, 'monopoly') && !state.playedDevelopment) {
          for (const resource of RESOURCES) actions.push({ type: 'monopoly', resource });
        }
        return actions;
      }
      case 'discard': {
        const seat = state.discardQueue[0]?.seat;
        return RESOURCES
          .filter(resource => playerStates[seat]?.resources[resource] > 0)
          .map(resource => ({ type: 'discard', resource }));
      }
      case 'robber':
        return board.tiles
          .filter(tile => tile.id !== state.robber)
          .map(tile => ({ type: 'robber', tile: tile.id }));
      case 'steal':
        return robberTargets(playerId).map(player => ({ type: 'steal', player }));
      case 'free-road':
        return roadChoices(playerId).map(edge => ({ type: 'road', edge }));
      case 'main':
        return mainActions(playerId, player);
      default:
        return [];
    }
  }

  function mainActions(playerId, player) {
    const actions = [{ type: 'end' }];
    if (conquest) actions.push(...militaryActions(board, state, state.military));
    const cityCount = state.buildings.filter(building =>
      building?.owner === playerId && building.kind === 'city').length;

    for (const vertex of board.vertices) {
      if (canBuildSettlement(playerId, vertex.id)
        && canAfford(player.resources, COSTS.settlement)) {
        actions.push({ type: 'settlement', vertex: vertex.id });
      }
      if (cityCount < 4
        && state.buildings[vertex.id]?.owner === playerId
        && state.buildings[vertex.id].kind === 'settlement'
        && canAfford(player.resources, COSTS.city)) {
        actions.push({ type: 'city', vertex: vertex.id });
      }
    }

    if (canAfford(player.resources, COSTS.road)) {
      for (const edge of roadChoices(playerId)) actions.push({ type: 'road', edge });
    }
    if (state.deck.length > 0 && canAfford(player.resources, COSTS.buy)) {
      actions.push({ type: 'buy' });
    }
    if (!state.playedDevelopment) {
      if (canPlayDevelopment(playerId, 'knight')) actions.push({ type: 'knight' });
      if (canPlayDevelopment(playerId, 'road-building') && roadChoices(playerId).length > 0) {
        actions.push({ type: 'road-building' });
      }
      if (canPlayDevelopment(playerId, 'plenty')) {
        for (const first of RESOURCES) {
          for (const second of RESOURCES) {
            if (canPlenty(first, second)) actions.push({ type: 'plenty', first, second });
          }
        }
      }
      if (canPlayDevelopment(playerId, 'monopoly')) {
        for (const resource of RESOURCES) actions.push({ type: 'monopoly', resource });
      }
    }

    if (playerTrades) {
      for (const give of RESOURCES) {
        for (const get of RESOURCES) {
          if (give === get || player.resources[give] < 1) continue;
          actions.push({ type: 'offer', give: { [give]: 1 }, get: { [get]: 1 } });
        }
      }
    }

    for (const give of RESOURCES) {
      for (const get of RESOURCES) {
        if (give === get || player.resources[give] < bankRate(playerId, give)
          || state.bank[get] < 1) continue;
        actions.push({ type: 'bank', give, get });
      }
    }
    return actions;
  }

  function pay(playerId, cost) {
    transferResources(playerStates[playerId].resources, state.bank, cost);
  }

  // Receipts are transient: only actual bank payments can create a flight.
  let harvest = [];
  function grant(owner, tile, amount) {
    const resource = tile.resource;
    playerStates[owner].resources[resource] += amount;
    state.bank[resource] -= amount;
    const receipt = harvest.find(item => item.owner === owner && item.tile === tile.id);
    if (receipt) receipt.amount += amount;
    else harvest.push({ owner, tile: tile.id, resource, amount });
  }

  function produce(diceTotal) {
    const claimsByResource = Object.fromEntries(RESOURCES.map(resource => [resource, []]));
    for (const tile of board.tiles) {
      if (tile.id === state.robber || tile.number !== diceTotal || !validResource(tile.resource)) continue;
      for (const vertexId of tile.vertices) {
        const building = state.buildings[vertexId];
        if (!building) continue;
        const amount = state.military?.sieges[vertexId]
          ? (building.kind === 'city' ? 1 : 0) : (building.kind === 'city' ? 2 : 1);
        if (!amount) continue;
        claimsByResource[tile.resource].push({ owner: building.owner, tile, amount });
      }
      const controller = conquest && state.military.tiles[tile.id];
      if (controller) claimsByResource[tile.resource].push({ owner: controller.owner, tile, amount: 1 });
    }

    for (const resource of RESOURCES) {
      const claims = claimsByResource[resource];
      const requested = claims.reduce((sum, claim) => sum + claim.amount, 0);
      if (requested > state.bank[resource]) continue;
      for (const claim of claims) {
        grant(claim.owner, claim.tile, claim.amount);
      }
    }
  }

  function checkVictory() {
    updateAwards(board, state);
    if (conquest) {
      updateDominion(state.military, state);
      if (state.military.dominion !== null) {
        const holder = playerStates[state.military.dominion];
        holder.points += 2;
      }
    }
    for (const player of playerStates) {
      player.publicPoints = player.points - player.development.vp;
    }
    const activePlayer = playerStates[state.turn];
    if (activePlayer.points < victoryPoints) return;
    state.winner = activePlayer.id;
    state.phase = 'finished';
    for (const player of playerStates) player.publicPoints = player.points;
  }

  function endTurn() {
    state.turn = (state.turn + 1) % players;
    state.actor = state.turn;
    state.turnNumber += 1;
    state.phase = 'roll';
    state.dice = null;
    state.offer = null;
    state.playedDevelopment = false;
    if (conquest) startMilitaryTurn(state.military, state);
    for (const newlyBought of state.newDevelopment) {
      for (const kind of Object.keys(newlyBought)) newlyBought[kind] = 0;
    }
    checkVictory();
  }

  function returnAfterRobber() {
    state.phase = state.robberReturnPhase ?? 'main';
    state.robberReturnPhase = null;
  }

  function robberTargets(playerId) {
    const tile = board.tiles.find(candidate => candidate.id === state.robber);
    return [...new Set((tile?.vertices ?? [])
      .map(vertexId => state.buildings[vertexId]?.owner)
      .filter(owner => owner !== undefined && owner !== playerId
        && resourceTotal(playerStates[owner].resources) > 0))];
  }

  function stealFrom(player, victimId) {
    const victim = playerStates[victimId];
    const cards = RESOURCES.flatMap(resource =>
      Array(victim.resources[resource]).fill(resource));
    const stolenResource = cards[Math.floor(validRandom(random) * cards.length)];
    victim.resources[stolenResource] -= 1;
    player.resources[stolenResource] += 1;
    returnAfterRobber();
  }

  function rollDice() {
    const first = 1 + Math.floor(validRandom(random) * 6);
    const second = 1 + Math.floor(validRandom(random) * 6);
    const total = first + second;
    state.dice = [first, second];
    if (total !== 7) {
      produce(total);
      state.phase = 'main';
      checkVictory();
      return;
    }

    state.discardQueue = [];
    for (let offset = 0; offset < players; offset++) {
      const seat = (state.turn + offset) % players;
      const handSize = resourceTotal(playerStates[seat].resources);
      if (handSize > discardLimit) {
        state.discardQueue.push({ seat, remaining: Math.floor(handSize / 2) });
      }
    }
    if (state.discardQueue.length > 0) {
      state.actor = state.discardQueue[0].seat;
      state.phase = 'discard';
    } else {
      state.phase = 'robber';
    }
  }

  function act(action, playerId = state.actor) {
    if (action === null || typeof action !== 'object' || Array.isArray(action)
      || typeof action.type !== 'string' || state.phase === 'finished') return false;

    harvest = [];
    if (!Number.isInteger(playerId) || playerId < 0 || playerId >= players) return false;
    if (state.phase === 'offer') return respond(playerId, action);
    if (playerId !== state.actor) return false;
    const player = playerStates[playerId];
    if (conquest && ['reinforce', 'recruit', 'muster', 'march', 'attack', 'siege'].includes(action.type)) {
      if (!applyMilitary(action, board, state, state.military, random, pay)) return false;
      checkVictory();
      return true;
    }
    switch (action.type) {
      case 'settlement': {
        if (state.phase === 'setup-settlement') {
          if (!canBuildSettlement(playerId, action.vertex, true)) return false;
          state.buildings[action.vertex] = { owner: playerId, kind: 'settlement' };
          if (conquest) state.military.garrisons[action.vertex] = 2;
          player.points += 1;
          player.publicPoints = player.points;
          state.setupVertex = action.vertex;
          state.phase = 'setup-road';
          if (state.setupIndex >= players) {
            for (const tile of board.tiles) {
              if (!tile.vertices.includes(action.vertex) || !validResource(tile.resource)
                || state.bank[tile.resource] < 1) continue;
              grant(playerId, tile, 1);
            }
          }
          return true;
        }
        if (state.phase !== 'main' || !canBuildSettlement(playerId, action.vertex)
          || !canAfford(player.resources, COSTS.settlement)) return false;
        pay(playerId, COSTS.settlement);
        state.buildings[action.vertex] = { owner: playerId, kind: 'settlement' };
        checkVictory();
        return true;
      }
      case 'city': {
        if (state.phase !== 'main' || !Number.isInteger(action.vertex)
          || !board.vertices[action.vertex]
          || state.buildings.filter(building =>
            building?.owner === playerId && building.kind === 'city').length >= 4
          || state.buildings[action.vertex]?.owner !== playerId
          || state.buildings[action.vertex]?.kind !== 'settlement'
          || !canAfford(player.resources, COSTS.city)) return false;
        pay(playerId, COSTS.city);
        state.buildings[action.vertex] = { owner: playerId, kind: 'city' };
        checkVictory();
        return true;
      }
      case 'road': {
        if (state.phase === 'setup-road') {
          if (!Number.isInteger(action.edge)
            || !incidentEdges(board, state.setupVertex).includes(action.edge)
            || state.roads[action.edge] !== null) return false;
          state.roads[action.edge] = playerId;
          state.setupIndex += 1;
          if (state.setupIndex < players) {
            state.actor = state.setupIndex;
            state.phase = 'setup-settlement';
          } else if (state.setupIndex < players * 2) {
            state.actor = players * 2 - 1 - state.setupIndex;
            state.phase = 'setup-settlement';
          } else {
            state.actor = 0;
            state.turn = 0;
            state.phase = 'roll';
            if (conquest) startMilitaryTurn(state.military, state);
          }
          return true;
        }
        if (state.phase === 'free-road') {
          if (!roadChoices(playerId).includes(action.edge)) return false;
          state.roads[action.edge] = playerId;
          state.freeRoads -= 1;
          if (state.freeRoads <= 0 || roadChoices(playerId).length === 0) {
            state.phase = state.freeRoadReturnPhase ?? 'main';
            state.freeRoadReturnPhase = null;
            state.freeRoads = 0;
          }
          checkVictory();
          return true;
        }
        if (state.phase !== 'main' || !roadChoices(playerId).includes(action.edge)
          || !canAfford(player.resources, COSTS.road)) return false;
        pay(playerId, COSTS.road);
        state.roads[action.edge] = playerId;
        checkVictory();
        return true;
      }
      case 'roll':
        if (state.phase !== 'roll') return false;
        if (conquest) autoReinforce(state.military, state);
        rollDice();
        return true;
      case 'discard':
      case 'discard-set': {
        const currentDiscard = state.discardQueue[0];
        if (state.phase !== 'discard' || currentDiscard?.seat !== playerId) return false;
        // The turn clock and older clients still play one legal card at a time.
        const single = action.type === 'discard';
        if (single && !validResource(action.resource)) return false;
        const cards = single ? { [action.resource]:1 } : action.cards;
        if (!validBundle(cards) || !canAfford(player.resources, cards)) return false;
        const count = resourceTotal(cards);
        if (!single && count !== currentDiscard.remaining) return false;
        pay(playerId, cards);
        currentDiscard.remaining -= count;
        if (currentDiscard.remaining === 0) state.discardQueue.shift();
        if (state.discardQueue.length === 0) {
          state.phase = 'robber';
          state.actor = state.turn;
        } else {
          state.actor = state.discardQueue[0].seat;
        }
        return true;
      }
      case 'robber': {
        if (state.phase !== 'robber'
          || !board.tiles.some(tile => tile.id === action.tile)
          || action.tile === state.robber) return false;
        state.robber = action.tile;
        const targets = robberTargets(playerId);
        if (targets.length === 0) returnAfterRobber();
        else if (targets.length === 1) stealFrom(player, targets[0]);
        else state.phase = 'steal';
        checkVictory();
        return true;
      }
      case 'steal': {
        if (state.phase !== 'steal' || !robberTargets(playerId).includes(action.player)) return false;
        stealFrom(player, action.player);
        checkVictory();
        return true;
      }
      case 'buy': {
        if (state.phase !== 'main' || state.deck.length === 0
          || !canAfford(player.resources, COSTS.buy)) return false;
        pay(playerId, COSTS.buy);
        const kind = state.deck.pop();
        player.development[kind] += 1;
        state.newDevelopment[playerId][kind] += 1;
        checkVictory();
        return true;
      }
      case 'knight':
        if ((state.phase !== 'main' && state.phase !== 'roll')
          || !canPlayDevelopment(playerId, 'knight') || state.playedDevelopment) return false;
        player.development.knight -= 1;
        player.knights += 1;
        state.playedDevelopment = true;
        state.robberReturnPhase = state.phase;
        state.phase = 'robber';
        return true;
      case 'road-building':
        if ((state.phase !== 'main' && state.phase !== 'roll')
          || !canPlayDevelopment(playerId, 'road-building') || state.playedDevelopment
          || roadChoices(playerId).length === 0) return false;
        state.playedDevelopment = true;
        player.development['road-building'] -= 1;
        state.freeRoads = 2;
        state.freeRoadReturnPhase = state.phase;
        state.phase = 'free-road';
        return true;
      case 'plenty':
        if ((state.phase !== 'main' && state.phase !== 'roll')
          || !canPlayDevelopment(playerId, 'plenty') || state.playedDevelopment
          || !canPlenty(action.first, action.second)) return false;
        state.playedDevelopment = true;
        player.development.plenty -= 1;
        for (const resource of [action.first, action.second]) {
          player.resources[resource] += 1;
          state.bank[resource] -= 1;
        }
        return true;
      case 'monopoly':
        if ((state.phase !== 'main' && state.phase !== 'roll')
          || !canPlayDevelopment(playerId, 'monopoly') || state.playedDevelopment
          || !validResource(action.resource)) return false;
        state.playedDevelopment = true;
        player.development.monopoly -= 1;
        for (const opponent of playerStates) {
          if (opponent.id === playerId) continue;
          player.resources[action.resource] += opponent.resources[action.resource];
          opponent.resources[action.resource] = 0;
        }
        return true;
      case 'bank': {
        if (state.phase !== 'main' || !validResource(action.give)
          || !validResource(action.get) || action.give === action.get) return false;
        const rate = bankRate(playerId, action.give);
        if (player.resources[action.give] < rate || state.bank[action.get] < 1) return false;
        player.resources[action.give] -= rate;
        state.bank[action.give] += rate;
        state.bank[action.get] -= 1;
        player.resources[action.get] += 1;
        return true;
      }
      case 'offer': {
        const directed = Object.hasOwn(action, 'player');
        if (!playerTrades || state.phase !== 'main' || directed && (!Number.isInteger(action.player)
          || action.player < 0 || action.player >= players || action.player === playerId)
          || !validBundle(action.give) || !validBundle(action.get)) return false;
        if (RESOURCES.some(resource =>
          (action.give[resource] ?? 0) > player.resources[resource]
          || ((action.give[resource] ?? 0) > 0 && (action.get[resource] ?? 0) > 0))) return false;
        state.offer = {
          from: playerId,
          ...(directed ? { to: action.player } : {
            replies: playerStates.map(p => p.id === playerId ? null : 'pending'),
          }),
          give: copyBundle(action.give),
          get: copyBundle(action.get),
        };
        if (directed) state.actor = action.player;
        state.phase = 'offer';
        return true;
      }
      case 'end':
        if (state.phase !== 'main' || playerId !== state.turn) return false;
        endTurn();
        return true;
      default:
        return false;
    }
  }

  return { board, state, legalActions, act, get harvest() { return harvest.map(item => ({ ...item })); } };
}
