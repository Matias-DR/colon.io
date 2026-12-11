import { randomBytes, randomInt } from 'node:crypto';
import { generateIsland } from '../prototype/coast-map.mjs';
import { createMatch } from '../prototype/coast-rules.mjs';
import { RESOURCES } from '../prototype/coast-shared.mjs';

const RESOURCE_SET = new Set(RESOURCES);
const DEVELOPMENT = ['knight', 'road-building', 'plenty', 'monopoly', 'vp'];
const DEVELOPMENT_SET = new Set(DEVELOPMENT);
const MAX_BUNDLE_AMOUNT = 19;
const JOURNAL_LIMIT = 24;
const own = (value, key) => Object.prototype.hasOwnProperty.call(value, key);
const isRecord = value => value !== null && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype;

function secureRandom() {
  return randomInt(0, 0x1000000) / 0x1000000;
}

function validateBundle(bundle) {
  if (!isRecord(bundle)) return false;
  const entries = Object.entries(bundle);
  return entries.every(([resource, amount]) => RESOURCE_SET.has(resource) && Number.isInteger(amount)
    && amount >= 0 && amount <= MAX_BUNDLE_AMOUNT) && entries.some(([, amount]) => amount > 0);
}

function validAction(action, vertexCount, edgeCount, tileCount, playerCount) {
  if (!isRecord(action) || typeof action.type !== 'string') return false;
  const exact = keys => Object.keys(action).length === keys.length
    && keys.every(key => own(action, key));
  const index = (value, max) => Number.isInteger(value) && value >= 0 && value < max;
  const resource = value => RESOURCE_SET.has(value);
  switch (action.type) {
    case 'settlement': case 'city':
      return exact(['type', 'vertex']) && index(action.vertex, vertexCount);
    case 'road':
      return exact(['type', 'edge']) && index(action.edge, edgeCount);
    case 'roll': case 'buy': case 'knight': case 'road-building': case 'accept': case 'decline': case 'end':
      return exact(['type']);
    case 'discard':
      return exact(['type', 'resource']) && resource(action.resource);
    case 'robber':
      return exact(['type', 'tile']) && index(action.tile, tileCount);
    case 'steal':
      return exact(['type', 'player']) && index(action.player, playerCount);
    case 'plenty':
      return exact(['type', 'first', 'second']) && resource(action.first) && resource(action.second);
    case 'monopoly':
      return exact(['type', 'resource']) && resource(action.resource);
    case 'bank':
      return exact(['type', 'give', 'get']) && resource(action.give) && resource(action.get);
    case 'offer':
      return exact(['type', 'player', 'give', 'get'])
        && index(action.player, playerCount)
        && validateBundle(action.give) && validateBundle(action.get);
    default:
      return false;
  }
}

function clone(value) {
  return structuredClone(value);
}

function safeEvent(action) {
  const event = { type: action.type };
  if (action.type === 'steal' || action.type === 'offer') event.player = action.player;
  return event;
}

function visibleOffer(state, seat) {
  if (!state.offer || (state.offer.from !== seat && state.offer.to !== seat)) return null;
  return {
    from: state.offer.from,
    to: state.offer.to,
    give: clone(state.offer.give),
    get: clone(state.offer.get),
  };
}

export function createOnlineMatch({ players, seed, random } = {}) {
  if (!Number.isInteger(players) || players < 2 || players > 4) {
    throw new TypeError('Invalid player count');
  }
  const publicSeed = seed === undefined ? randomBytes(4).readUInt32BE(0) : seed;
  if (!(typeof publicSeed === 'string' && publicSeed.length <= 128
    || Number.isSafeInteger(publicSeed) && publicSeed >= 0)) {
    throw new TypeError('Invalid seed');
  }
  if (random !== undefined && typeof random !== 'function') throw new TypeError('Invalid random source');
  const board = generateIsland(publicSeed);
  const engine = createMatch(board, { players, random: random ?? secureRandom });
  const journal = [];
  let nextEvent = 1;

  function view(seat) {
    const validSeat = Number.isInteger(seat) && seat >= 0 && seat < players;
    const state = engine.state;
    const projected = {
      turn: state.turn,
      actor: state.actor,
      turnNumber: state.turnNumber,
      phase: state.phase,
      buildings: clone(state.buildings),
      roads: clone(state.roads),
      robber: state.robber,
      dice: state.dice === null ? null : clone(state.dice),
      winner: state.winner,
      longestRoad: state.longestRoad,
      largestArmy: state.largestArmy,
      players: state.players.map(player => {
        const result = { id: player.id, publicPoints: player.publicPoints, knights: player.knights };
        if (validSeat && player.id === seat) {
          result.resources = clone(player.resources);
          result.development = clone(player.development);
          result.points = player.points;
        }
        return result;
      }),
    };
    if (state.winner !== null) projected.winnerPoints = state.players[state.winner].points;
    const offer = validSeat ? visibleOffer(state, seat) : null;
    if (offer) projected.offer = offer;
    const legal = validSeat && seat === state.actor ? clone(engine.legalActions()) : [];
    return {
      seed: publicSeed,
      state: projected,
      legal,
      journal: clone(journal),
    };
  }

  function act(seat, action) {
    if (!Number.isInteger(seat) || seat < 0 || seat >= players || seat !== engine.state.actor) return false;
    if (!validAction(action, board.vertices.length, board.edges.length, board.tiles.length, players)) return false;
    const actor = engine.state.actor;
    if (!engine.act(clone(action))) return false;
    const entry = { number: nextEvent++, actor, a: safeEvent(action) };
    if (action.type === 'roll') entry.dice = clone(engine.state.dice);
    journal.push(entry);
    if (journal.length > JOURNAL_LIMIT) journal.splice(0, journal.length - JOURNAL_LIMIT);
    return true;
  }

  return Object.freeze({ view, act });
}
