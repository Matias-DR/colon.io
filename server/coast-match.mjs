import { randomBytes, randomInt } from 'node:crypto';
import { generateIsland } from '../prototype/coast-map.mjs';
import { createMatch } from '../prototype/coast-rules.mjs';
import { validBattle, validMilitary } from '../prototype/coast-military.mjs';
import { RESOURCES } from '../prototype/coast-shared.mjs';

const RESOURCE_SET = new Set(RESOURCES);
const DEVELOPMENT = ['knight', 'road-building', 'plenty', 'monopoly', 'vp'];
const DEVELOPMENT_SET = new Set(DEVELOPMENT);
const MAX_BUNDLE_AMOUNT = 19;
const JOURNAL_LIMIT = 24;
const CHECKPOINT_VERSION = 1;
const MATCH_PHASES = new Set(['setup-settlement', 'setup-road', 'roll', 'discard', 'robber', 'steal', 'free-road', 'offer', 'main', 'finished']);
const EVENT_TYPES = new Set(['settlement', 'city', 'road', 'roll', 'buy', 'knight', 'road-building', 'accept', 'decline',
  'cancel', 'end', 'discard', 'discard-set', 'robber', 'steal', 'confirm', 'pass', 'plenty', 'monopoly', 'bank',
  'offer', 'reinforce', 'recruit', 'muster', 'march', 'attack', 'siege']);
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

function validEventAction(action, board, players) {
  if (!isRecord(action) || !EVENT_TYPES.has(action.type)) return false;
  if (['reinforce', 'recruit', 'muster', 'march', 'attack', 'siege'].includes(action.type)) {
    return validAction(action, board.vertices.length, board.edges.length, board.tiles.length, players);
  }
  const keys = Object.keys(action);
  return keys.length === 1 && keys[0] === 'type' || keys.length === 2 && own(action, 'type')
    && own(action, 'player') && ['steal', 'confirm', 'pass', 'offer'].includes(action.type)
    && Number.isInteger(action.player) && action.player >= 0 && action.player < players;
}

function validAction(action, vertexCount, edgeCount, tileCount, playerCount) {
  if (!isRecord(action) || typeof action.type !== 'string') return false;
  const exact = keys => Object.keys(action).length === keys.length
    && keys.every(key => own(action, key));
  const index = (value, max) => Number.isInteger(value) && value >= 0 && value < max;
  const resource = value => RESOURCE_SET.has(value);
  const location = value => typeof value === 'string' && /^(v|t)(0|[1-9]\d*)$/.test(value)
    && (value[0] === 'v' ? index(Number(value.slice(1)), vertexCount) : index(Number(value.slice(1)), tileCount));
  switch (action.type) {
    case 'reinforce':
      return index(action.vertex, vertexCount) && (exact(['type','vertex']) ||
        (exact(['type','vertex','count']) && Number.isInteger(action.count) && action.count >= 1 && action.count <= 3));
    case 'settlement': case 'city': case 'recruit': case 'muster':
      return exact(['type', 'vertex']) && index(action.vertex, vertexCount);
    case 'march': case 'attack': case 'siege':
      return exact(['type', 'from', 'to', 'count']) && location(action.from) && location(action.to)
        && Number.isInteger(action.count) && action.count >= 1 && action.count <= 10;
    case 'road':
      return exact(['type', 'edge']) && index(action.edge, edgeCount);
    case 'roll': case 'buy': case 'knight': case 'road-building': case 'accept': case 'decline': case 'cancel': case 'end':
      return exact(['type']);
    case 'discard':
      return exact(['type', 'resource']) && resource(action.resource);
    case 'discard-set':
      return exact(['type', 'cards']) && validateBundle(action.cards);
    case 'robber':
      return exact(['type', 'tile']) && index(action.tile, tileCount);
    case 'steal': case 'confirm': case 'pass':
      return exact(['type', 'player']) && index(action.player, playerCount);
    case 'plenty':
      return exact(['type', 'first', 'second']) && resource(action.first) && resource(action.second);
    case 'monopoly':
      return exact(['type', 'resource']) && resource(action.resource);
    case 'bank':
      return exact(['type', 'give', 'get']) && resource(action.give) && resource(action.get);
    case 'offer':
      return (exact(['type', 'give', 'get'])
        || exact(['type', 'player', 'give', 'get']) && index(action.player, playerCount))
        && validateBundle(action.give) && validateBundle(action.get);
    default:
      return false;
  }
}

function validOffer(state, owner) {
  const offer = state.offer;
  if (state.phase !== 'offer') return offer === null;
  if (!isRecord(offer) || offer.from !== state.turn
    || !validateBundle(offer.give) || !validateBundle(offer.get)) return false;
  const { from, to, replies } = offer;
  if (to !== undefined && (!owner(to) || to === from)) return false;
  if (!replies) return to !== undefined && state.actor === to && replies === undefined;
  return state.actor === from && Array.isArray(replies) && replies.length === state.players.length
    && replies.every((reply, seat) => seat === from || (to !== undefined && seat !== to)
      ? reply === null : ['pending', 'accepted', 'declined', 'passed'].includes(reply))
    && replies.some(reply => reply === 'pending' || reply === 'accepted');
}

function clone(value) {
  return structuredClone(value);
}

function validCheckpoint(checkpoint) {
  if (!isRecord(checkpoint) || Object.keys(checkpoint).length !== 6
    || checkpoint.version !== CHECKPOINT_VERSION
    || !(typeof checkpoint.seed === 'string' && checkpoint.seed.length <= 128
      || Number.isSafeInteger(checkpoint.seed) && checkpoint.seed >= 0)
    || !Number.isInteger(checkpoint.players) || checkpoint.players < 2 || checkpoint.players > 4
    || !isRecord(checkpoint.state) || !Array.isArray(checkpoint.journal)
    || checkpoint.journal.length > JOURNAL_LIMIT
    || !Number.isSafeInteger(checkpoint.nextEvent) || checkpoint.nextEvent < 1) return false;
  try {
    if (JSON.stringify(checkpoint) === undefined) return false;
    const state = checkpoint.state;
    const board = generateIsland(checkpoint.seed);
    const counts = (value, keys) => {
      const expected = [...keys];
      return isRecord(value) && Object.keys(value).length === expected.length
        && expected.every(key => own(value, key) && Number.isInteger(value[key]) && value[key] >= 0);
    };
    const owner = value => Number.isInteger(value) && value >= 0 && value < checkpoint.players;
    const keys = ['phase', 'turn', 'actor', 'turnNumber', 'players', 'buildings', 'roads', 'robber', 'dice',
      'bank', 'winner', 'longestRoad', 'largestArmy', 'offer', 'deck', 'newDevelopment', 'setupIndex',
      'setupVertex', 'discardQueue', 'robberReturnPhase', 'freeRoadReturnPhase', 'freeRoads', 'playedDevelopment'];
    if (own(state, 'military')) keys.push('military');
    if (Object.keys(state).length !== keys.length || !keys.every(key => own(state, key))
      || !MATCH_PHASES.has(state.phase)
      || !Number.isInteger(state.turn) || state.turn < 0 || state.turn >= checkpoint.players
      || !Number.isInteger(state.actor) || state.actor < 0 || state.actor >= checkpoint.players
      || !Number.isInteger(state.turnNumber) || state.turnNumber < 1
      || !Array.isArray(state.players) || state.players.length !== checkpoint.players
      || !Array.isArray(state.buildings) || state.buildings.length !== board.vertices.length
      || !Array.isArray(state.roads) || state.roads.length !== board.edges.length
      || !Array.isArray(state.newDevelopment) || state.newDevelopment.length !== checkpoint.players
      || !Array.isArray(state.deck) || !Array.isArray(state.discardQueue)
      || !state.deck.every(card => DEVELOPMENT_SET.has(card))
      || !state.buildings.every(building => building === null || isRecord(building)
        && owner(building.owner) && ['settlement', 'city'].includes(building.kind))
      || !state.roads.every(seat => seat === null || owner(seat))
      || !Number.isInteger(state.robber) || !board.tiles.some(tile => tile.id === state.robber)
      || state.dice !== null && (!Array.isArray(state.dice) || state.dice.length !== 2
        || !state.dice.every(value => Number.isInteger(value) && value >= 1 && value <= 6))
      || state.winner !== null && !owner(state.winner)
      || state.longestRoad !== null && !owner(state.longestRoad)
      || state.largestArmy !== null && !owner(state.largestArmy)
      || !counts(state.bank, RESOURCE_SET)
      || !Number.isInteger(state.setupIndex) || state.setupIndex < 0 || state.setupIndex > checkpoint.players * 2
      || state.setupVertex !== null && (!Number.isInteger(state.setupVertex) || !board.vertices[state.setupVertex])
      || !Number.isInteger(state.freeRoads) || state.freeRoads < 0 || state.freeRoads > 2
      || typeof state.playedDevelopment !== 'boolean') return false;
    if (own(state, 'military') && (!validMilitary(state.military, board, state)
      || state.military.lastBattle !== null && !validBattle(state.military.lastBattle, board))) return false;
    if (state.players.some((player, id) => !isRecord(player) || player.id !== id
      || !counts(player.resources, RESOURCE_SET) || !counts(player.development, DEVELOPMENT_SET)
      || !Number.isInteger(player.points) || !Number.isInteger(player.publicPoints)
      || !Number.isInteger(player.knights) || player.points < 0 || player.publicPoints < 0 || player.knights < 0)) return false;
    if (state.newDevelopment.some(values => !counts(values, DEVELOPMENT_SET))
      || state.discardQueue.some(entry => !isRecord(entry) || !owner(entry.seat)
        || !Number.isInteger(entry.remaining) || entry.remaining < 1)
      || !validOffer(state, owner)) return false;
    if (!checkpoint.journal.every(entry => isRecord(entry) && Number.isSafeInteger(entry.number)
      && Number.isInteger(entry.actor) && entry.actor >= 0 && entry.actor < checkpoint.players
      && Object.keys(entry).every(key => ['number', 'actor', 'a', 'dice', 'harvest', 'battle'].includes(key))
      && validEventAction(entry.a, board, checkpoint.players)
      && (entry.dice === undefined || entry.a.type === 'roll' && Array.isArray(entry.dice) && entry.dice.length === 2
        && entry.dice.every(die => Number.isInteger(die) && die >= 1 && die <= 6))
      && (entry.battle === undefined || ['attack', 'siege'].includes(entry.a.type) && validBattle(entry.battle, board)
        && entry.battle.from === entry.a.from && entry.battle.to === entry.a.to && entry.battle.sent === entry.a.count)
      && (entry.harvest === undefined || Array.isArray(entry.harvest) && entry.harvest.length <= board.tiles.length * checkpoint.players
        && entry.harvest.every(item => isRecord(item) && owner(item.owner)
          && Number.isInteger(item.tile) && board.tiles[item.tile]?.resource === item.resource
          && RESOURCE_SET.has(item.resource) && Number.isInteger(item.amount) && item.amount > 0 && item.amount <= 12)))) return false;
    const lastNumber = checkpoint.journal.at(-1)?.number ?? 0;
    return checkpoint.nextEvent > lastNumber;
  } catch {
    return false;
  }
}

function createMatchAdapter({ players, seed, random, settings, state, journal: savedJournal = [], nextEvent: savedNextEvent = 1 }) {
  const board = generateIsland(seed);
  const engine = createMatch(board, { players, random: random ?? secureRandom, checkpointState: state, settings });
  const journal = clone(savedJournal);
  let nextEvent = savedNextEvent;

  function view(seat) {
    const validSeat = Number.isInteger(seat) && seat >= 0 && seat < players;
    const current = engine.state;
    const projected = {
      turn: current.turn,
      actor: current.actor,
      turnNumber: current.turnNumber,
      phase: current.phase,
      buildings: clone(current.buildings),
      roads: clone(current.roads),
      robber: current.robber,
      dice: current.dice === null ? null : clone(current.dice),
      winner: current.winner,
      longestRoad: current.longestRoad,
      largestArmy: current.largestArmy,
      players: current.players.map(player => {
        const result = { id: player.id, publicPoints: player.publicPoints, knights: player.knights };
        if (validSeat && player.id === seat) {
          result.resources = clone(player.resources);
          result.development = clone(player.development);
          result.points = player.points;
        }
        return result;
      }),
      ...(current.military && { military: clone(current.military) }),
    };
    if (current.winner !== null) projected.winnerPoints = current.players[current.winner].points;
    if (validSeat && current.phase === 'discard' && current.actor === seat && current.discardQueue[0]?.seat === seat) {
      projected.discardRemaining = current.discardQueue[0].remaining;
    }
    const offer = validSeat ? visibleOffer(current, seat) : null;
    if (offer) projected.offer = offer;
    const legal = validSeat ? clone(engine.legalActions(seat)) : [];
    const visibleJournal = journal.map(({ harvest, ...entry }) => {
      const ownHarvest = validSeat ? harvest?.filter(item => item.owner === seat)
        .map(({ tile, resource, amount }) => ({ tile, resource, amount })) : null;
      return ownHarvest?.length ? { ...entry, harvest: ownHarvest } : entry;
    });
    return { seed, state: projected, legal, journal: clone(visibleJournal) };
  }

  function act(seat, action) {
    if (!Number.isInteger(seat) || seat < 0 || seat >= players) return false;
    if (!validAction(action, board.vertices.length, board.edges.length, board.tiles.length, players)) return false;
    if (!engine.act(clone(action), seat)) return false;
    const entry = { number: nextEvent++, actor: seat, a: safeEvent(action) };
    if (action.type === 'roll') entry.dice = clone(engine.state.dice);
    if (['attack', 'siege'].includes(action.type) && engine.state.military?.lastBattle) {
      entry.battle = clone(engine.state.military.lastBattle);
    }
    const harvest = engine.harvest;
    if (harvest.length) entry.harvest = harvest;
    journal.push(entry);
    if (journal.length > JOURNAL_LIMIT) journal.splice(0, journal.length - JOURNAL_LIMIT);
    return true;
  }

  function checkpoint() {
    return clone({ version: CHECKPOINT_VERSION, seed, players, state: engine.state, journal, nextEvent });
  }

  return Object.freeze({ view, act, checkpoint });
}

export function restoreOnlineMatch(checkpoint, { random, settings } = {}) {
  if (!validCheckpoint(checkpoint)) throw new TypeError('Invalid match checkpoint');
  if (random !== undefined && typeof random !== 'function') throw new TypeError('Invalid random source');
  const mode = own(checkpoint.state, 'military') ? 'conquest' : 'classic';
  if (settings?.mode !== undefined && settings.mode !== mode) throw new TypeError('Invalid match checkpoint mode');
  settings = { ...settings, mode };
  return createMatchAdapter({ players: checkpoint.players, seed: checkpoint.seed, random, settings,
    state: clone(checkpoint.state), journal: checkpoint.journal, nextEvent: checkpoint.nextEvent });
}

function safeEvent(action) {
  const event = { type: action.type };
  if (action.player !== undefined) event.player = action.player;
  if (['reinforce', 'recruit', 'muster'].includes(action.type)) event.vertex = action.vertex;
  if (action.type === 'reinforce' && own(action, 'count')) event.count = action.count;
  if (['march', 'attack', 'siege'].includes(action.type)) {
    Object.assign(event, { from: action.from, to: action.to, count: action.count });
  }
  return event;
}

function visibleOffer(state, seat) {
  if (!state.offer) return null;
  const { from, to, replies } = state.offer;
  if (to !== undefined && from !== seat && to !== seat) return null;
  return {
    from,
    ...(to !== undefined && { to }),
    ...(replies && { replies: [...replies] }),
    give: clone(state.offer.give),
    get: clone(state.offer.get),
  };
}

export function createOnlineMatch({ players, seed, random, settings } = {}) {
  if (!Number.isInteger(players) || players < 2 || players > 4) {
    throw new TypeError('Invalid player count');
  }
  const publicSeed = seed === undefined ? randomBytes(4).readUInt32BE(0) : seed;
  if (!(typeof publicSeed === 'string' && publicSeed.length <= 128
    || Number.isSafeInteger(publicSeed) && publicSeed >= 0)) {
    throw new TypeError('Invalid seed');
  }
  if (random !== undefined && typeof random !== 'function') throw new TypeError('Invalid random source');
  if (settings?.mode !== undefined && !['classic', 'conquest'].includes(settings.mode)) throw new TypeError('Invalid match mode');
  return createMatchAdapter({ players, seed: publicSeed, random, settings });
}
