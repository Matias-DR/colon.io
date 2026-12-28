import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { generateIsland } from '../prototype/coast-map.mjs';
import { createMatch } from '../prototype/coast-rules.mjs';
import { validMilitary, winChance } from '../prototype/coast-military.mjs';
import { BUILD_COSTS, RESOURCES, randomStream, tradeRate } from '../prototype/coast-shared.mjs';

export const POLICIES = ['military', 'economy', 'trading', 'mixed'];
const MODES = ['classic', 'conquest'];
const total = hand => RESOURCES.reduce((n, r) => n + (hand[r] ?? 0), 0);
const pips = number => number ? 6 - Math.abs(7 - number) : 0;
const sum = values => values.reduce((a, b) => a + b, 0);

export function parseArgs(args) {
  const result = { seeds: 1, start: 0 };
  const seen = new Set();
  for (let i = 0; i < args.length; i += 2) {
    const key = args[i]?.replace(/^--/, '');
    const value = args[i + 1];
    if (!['--seeds', '--start'].includes(args[i]) || seen.has(key)
      || !/^\d+$/.test(value ?? '') || !Number.isSafeInteger(Number(value))
      || (key === 'seeds' && Number(value) < 1)) {
      throw new Error('Usage: node scripts/coast-balance.mjs [--seeds N] [--start N]');
    }
    seen.add(key);
    result[key] = Number(value);
  }
  if (!Number.isSafeInteger(result.start + result.seeds)) throw new Error('Seed range too large');
  return result;
}

// Run after every command, including forced responses. Missing data is a failure.
export function validateState(state, board) {
  if (!Array.isArray(state?.players) || !state.bank) throw new Error('Missing resource state');
  for (const r of RESOURCES) {
    const quantities = [state.bank[r], ...state.players.map(p => p.resources?.[r])];
    if (quantities.some(n => !Number.isInteger(n) || n < 0)
      || sum(quantities) !== 19) throw new Error('Resource conservation: ' + r);
  }
  const m = state.military;
  if (!m) return;
  if (!Array.isArray(m.garrisons) || !Array.isArray(m.tiles)
    || !Number.isInteger(m.orders) || m.orders < 0 || m.orders > 2
    || !Number.isInteger(m.reinforcements) || m.reinforcements < 0) {
    throw new Error('Invalid military state');
  }
  if (m.garrisons.some(n => !Number.isInteger(n) || n < 0 || n > 10)
    || m.tiles.some(t => t !== null && (!Number.isInteger(t.owner)
      || t.owner < 0 || t.owner >= state.players.length
      || !Number.isInteger(t.count) || t.count < 1 || t.count > 10))) {
    throw new Error('Invalid troop counts');
  }
  if (board && !validMilitary(m, board, state)) throw new Error('Military invariant failed');
}

function vertexValue(board, state, seat, id, policy) {
  const vertex = board.vertices[id];
  if (!vertex) return -100;
  const own = new Set();
  for (const v of board.vertices) {
    if (state.buildings[v.id]?.owner === seat) {
      for (const t of v.tiles) own.add(board.tiles[t].resource);
    }
  }
  let value = 0;
  for (const id of vertex.tiles) {
    const tile = board.tiles[id];
    if (tile.resource === 'desert') continue;
    const need = own.has(tile.resource) ? 0 : 1.2;
    const weight = policy === 'economy' && ['wheat', 'ore'].includes(tile.resource) ? 1.3 : 1;
    value += pips(tile.number) * weight + need;
  }
  return value;
}

// Diminishing marginal value discourages pointless reciprocal trades. Only the
// acting player's hand and public board/score are consulted.
function handValue(hand, policy, conquest) {
  const weights = policy === 'military' && conquest
    ? { wheat: 1.5, sheep: 1.3, ore: 1.3, wood: 1, brick: 1 }
    : { wheat: 1.3, sheep: 1, ore: 1.2, wood: 1.1, brick: 1.1 };
  return sum(RESOURCES.map(r => {
    let value = 0;
    for (let i = 0; i < (hand[r] ?? 0); i++) value += weights[r] / (1 + i * 0.8);
    return value;
  }));
}

function bundleGain(hand, give, get, policy, conquest) {
  const next = { ...hand };
  for (const r of RESOURCES) next[r] += (get[r] ?? 0) - (give[r] ?? 0);
  if (RESOURCES.some(r => next[r] < 0)) return -Infinity;
  return handValue(next, policy, conquest) - handValue(hand, policy, conquest);
}

function locationOwner(state, location) {
  const id = Number(String(location).slice(1));
  return String(location).startsWith('v') ? state.buildings[id]?.owner : state.military?.tiles[id]?.owner;
}

function troopCount(state, location) {
  const id = Number(String(location).slice(1));
  return String(location).startsWith('v') ? state.military?.garrisons[id] : state.military?.tiles[id]?.count;
}

function chooseAction(match, seat, policy, actions, memory, random, mode) {
  const { board, state } = match;
  const hand = state.players[seat].resources;
  const conquest = mode === 'conquest';
  const score = action => {
    switch (action.type) {
      case 'settlement': return (state.phase === 'setup-settlement' ? 0 : policy === 'economy' ? 19 : 16)
        + vertexValue(board, state, seat, action.vertex, policy) / 10;
      case 'city': return (policy === 'economy' ? 23 : 18)
        + vertexValue(board, state, seat, action.vertex, policy) / 20;
      case 'road': {
        const edge = board.edges[action.edge];
        const potential = Math.max(...[edge.a, edge.b].map(v => {
          const vertex = board.vertices[v];
          if (state.buildings[v] || vertex.neighbors.some(n => state.buildings[n])) return 0;
          return vertexValue(board, state, seat, v, policy);
        }));
        if (state.phase === 'setup-road') return potential;
        return 0.1 + potential / 10;
      }
      case 'buy': return policy === 'economy' ? 5 : 4.5;
      case 'knight': case 'road-building': case 'plenty': case 'monopoly': return 6;
      case 'roll': return 0;
      case 'discard': return -(hand[action.resource] ?? 0) * -1;
      case 'robber': {
        const tile = board.tiles[action.tile];
        return pips(tile.number) * sum(tile.vertices.map(v => {
          const b = state.buildings[v];
          return !b ? 0 : b.owner === seat ? -2 : 1 + (state.players[b.owner].publicPoints ?? 0) / 10;
        }));
      }
      case 'steal': return state.players[action.player].publicPoints ?? 0;
      case 'bank': {
        if (memory.trades.has(JSON.stringify(action))) return -100;
        const rate = tradeRate(board, state.buildings, seat, action.give);
        // A costly port/bank exchange can still be worth a complete build.
        for (const [kind, value] of [['city', 8], ['settlement', 7], ['road', 2]]) {
          const cost = BUILD_COSTS[kind];
          if (cost[action.get] !== hand[action.get] + 1) continue;
          if (Object.entries(cost).every(([r,n]) =>
            hand[r] + Number(action.get === r) - (action.give === r ? rate : 0) >= n)) return value;
        }
        const gain = bundleGain(hand, { [action.give]: rate }, { [action.get]: 1 }, policy, conquest);
        return gain > 0.05 ? 1 + gain : -100;
      }
      case 'offer': {
        const gain = bundleGain(hand, action.give, action.get, policy, conquest);
        const bonus = policy === 'trading' ? 1.4 : policy === 'mixed' ? 0.6 : 0;
        return bonus && !memory.offered && gain > 0.15 ? bonus + gain : -100;
      }
      case 'accept': {
        const offer = state.offer;
        const gain = bundleGain(hand, offer.get, offer.give, policy, conquest);
        return gain > 0 ? 5 + gain : -100;
      }
      case 'decline': return 0;
      case 'confirm': return 5;
      case 'pass': return -1;
      case 'cancel': return 0;
      case 'reinforce': return policy === 'military' ? 12 : policy === 'mixed' ? 8 : 3;
      case 'recruit': case 'muster': {
        const count = troopCount(state, 'v' + action.vertex) ?? 0;
        if (memory.recruited || count >= 4) return -10;
        return (policy === 'military' ? 3.5 : policy === 'mixed' ? 2 : 0.4) - count / 5;
      }
      case 'attack': case 'siege': {
        const vertex = String(action.to).startsWith('v') ? Number(action.to.slice(1)) : -1;
        const bonus = action.type === 'siege' ? (state.buildings[vertex]?.kind === 'city' ? 4 : 2) : 0;
        const defenders = troopCount(state, action.to) + bonus;
        const owner = locationOwner(state, action.to);
        const targetPoints = owner == null ? 0 : state.players[owner].publicPoints ?? 0;
        const chance = winChance(action.count, defenders);
        const threshold = policy === 'military' ? 0.70 : policy === 'mixed' ? 0.78 : 0.85;
        if (chance < threshold) return -10;
        const appetite = policy === 'military' ? 8 : policy === 'mixed' ? 5 : 3;
        return appetite + chance * 4 + targetPoints / 5
          + (action.type === 'siege' ? 1 : 0) + action.count / 100;
      }
      case 'march': {
        const owner = locationOwner(state, action.to);
        return owner == null && String(action.to).startsWith('t')
          ? (policy === 'military' ? 6 : policy === 'mixed' ? 4 : 1) + action.count / 100 : -5;
      }
      case 'end': return 0;
      default: return -10;
    }
  };
  let best = -Infinity;
  let choices = [];
  for (const action of actions) {
    const value = score(action);
    if (value > best) { best = value; choices = [action]; }
    else if (value === best) choices.push(action);
  }
  if (!choices.length) throw new Error('No legal action');
  return choices[Math.floor(random() * choices.length)];
}

function actingSeat(match) {
  const { state } = match;
  if (state.phase !== 'offer') return state.actor;
  // Broadcast recipients respond before the proposer confirms or cancels.
  const pending = state.offer.replies?.findIndex(reply => reply === 'pending');
  return pending >= 0 ? pending : state.actor;
}

function progressKey(state) {
  return JSON.stringify([state.buildings, state.roads,
    state.players.map(p => p.publicPoints), state.military?.tiles?.map(t => t?.owner ?? null)]);
}

export function runMatch({ seed, mode, policies, maxTurns = 220, board = generateIsland(seed), create = createMatch }) {
  if (!MODES.includes(mode) || !Array.isArray(policies) || policies.length < 2 || policies.length > 4
    || policies.some(p => !POLICIES.includes(p)) || !Number.isInteger(maxTurns) || maxTurns < 1) {
    throw new Error('Invalid match options');
  }
  const match = create(board, {
    players: policies.length, settings: { mode }, random: randomStream('match:' + seed),
  });
  if (mode === 'conquest' && !match.state.military) throw new Error('Conquest rules unavailable');
  if (mode === 'classic' && match.state.military) throw new Error('Classic contains military state');
  const rng = policies.map((_, seat) => randomStream('bot:' + seed + ':' + seat));
  const memories = policies.map(() => ({ turn: -1, trades: new Set(), offered: false }));
  const hash = createHash('sha256');
  const failures = [];
  const counts = Object.fromEntries(policies.map(p => [p, {}]));
  const metrics = { stalledTurns: 0, maxStall: 0, attacks: 0, battleWins: 0, sieges: 0, firstBattleLoser: null,
    recoveries: 0, losses: 0, trades: 0, orders: 0 };
  const seats = policies.map(() => ({ attacks: 0, battleWins: 0, sieges: 0,
    recoveries: 0, losses: 0, trades: 0, orders: 0 }));
  const recovery = new Map();
  let actions = 0, lastTurn = 0, stall = 0, previousProgress = progressKey(match.state);
  try {
    validateState(match.state, board);
    while (match.state.phase !== 'finished' && match.state.turnNumber <= maxTurns && actions < maxTurns * 100) {
      const state = match.state;
      const seat = actingSeat(match);
      const memory = memories[seat];
      if (memory.turn !== state.turnNumber) {
        memory.turn = state.turnNumber;
        memory.trades.clear();
        memory.offered = false;
        memory.recruited = false;
      }
      const legal = match.legalActions(seat);
      if (!legal.length) throw new Error('No legal actions in ' + state.phase + ' for seat ' + seat);
      const action = chooseAction(match, seat, policies[seat], legal, memory, rng[seat], mode);
      const beforeTiles = state.military?.tiles?.map(t => t?.owner ?? null);
      const defender = action.to ? locationOwner(state, action.to) : null;
      const beforePoints = state.players.map(p => p.publicPoints);
      if (action.type === 'bank') memory.trades.add(JSON.stringify(action));
      if (action.type === 'offer') memory.offered = true;
      if (action.type === 'recruit' || action.type === 'muster') memory.recruited = true;
      if (!match.act(action, seat)) throw new Error('Rejected legal action ' + JSON.stringify(action));
      actions++;
      const policyCounts = counts[policies[seat]];
      policyCounts[action.type] = (policyCounts[action.type] ?? 0) + 1;
      if (action.type === 'attack' || action.type === 'siege') {
        metrics.firstBattleLoser ??= state.military.lastBattle.won ? defender : seat;
        metrics.attacks++; seats[seat].attacks++;
        if (action.type === 'siege') { metrics.sieges++; seats[seat].sieges++; }
        if (state.military?.lastBattle?.won) { metrics.battleWins++; seats[seat].battleWins++; }
      }
      if (['attack', 'siege', 'march', 'reinforce', 'recruit', 'muster'].includes(action.type)) {
        metrics.orders++; seats[seat].orders++;
      }
      if (action.type === 'confirm') { metrics.trades++; seats[seat].trades++; }
      if (beforeTiles && state.military?.tiles) {
        for (let i = 0; i < beforeTiles.length; i++) {
          const owner = beforeTiles[i];
          if (owner !== null && owner !== (state.military.tiles[i]?.owner ?? null)) {
            metrics.losses++;
            seats[owner].losses++;
            recovery.set(owner, beforePoints[owner] ?? 0);
          }
        }
      }
      for (const [owner, points] of recovery) {
        if (state.players[owner].publicPoints > points) {
          metrics.recoveries++;
          seats[owner].recoveries++;
          recovery.delete(owner);
        }
      }
      hash.update(JSON.stringify([seat, action]) + '\n');
      if (mode === 'conquest' && !state.military) throw new Error('Military state missing');
      validateState(state, board);
      if (state.turnNumber !== lastTurn) {
        if (lastTurn) {
          const key = progressKey(state);
          if (key === previousProgress) { stall++; metrics.stalledTurns++; }
          else stall = 0;
          metrics.maxStall = Math.max(metrics.maxStall, stall);
          previousProgress = key;
        }
        lastTurn = state.turnNumber;
      }
    }
    if (actions >= maxTurns * 100) throw new Error('Action limit exceeded');
  } catch (error) {
    failures.push({ message: error.message, seed, mode, seat: match.state.actor, turn: match.state.turnNumber });
  }
  hash.update(JSON.stringify(match.state));
  return {
    seed, mode, policies: [...policies], status: failures.length ? 'failed'
      : match.state.phase === 'finished' ? 'finished' : 'stalled',
    winner: match.state.winner, turns: match.state.turnNumber, actions, metrics, counts, seats,
    fingerprint: hash.digest('hex'), failures,
  };
}

function rosters(size, start = 0, chosen = []) {
  if (chosen.length === size) return [chosen];
  return POLICIES.slice(start).flatMap((policy, offset) =>
    rosters(size, start + offset + 1, [...chosen, policy]));
}

function summarize(results) {
  const rows = new Map();
  for (const result of results) {
    for (const [seat, policy] of result.policies.entries()) {
      const key = [result.mode, result.policies.length, policy].join(':');
      if (!rows.has(key)) rows.set(key, {
        mode: result.mode, players: result.policies.length, policy,
        games: 0, finished: 0, wins: 0, firstSeatGames: 0, firstSeatWins: 0, turns: 0,
        stalledTurns: 0, maxStall: 0, attacks: 0, battleWins: 0, sieges: 0, losses: 0, recoveries: 0, trades: 0,
        orders: 0, holdoutGames: 0, holdoutWins: 0,
      });
      const row = rows.get(key);
      row.games++;
      if (seat === 0) row.firstSeatGames++;
      if (result.seed % 5 === 4) row.holdoutGames++;
      if (result.status !== 'finished') continue;
      row.finished++;
      if (result.winner === seat) {
        row.wins++;
        if (seat === 0) row.firstSeatWins++;
        if (result.seed % 5 === 4) row.holdoutWins++;
      }
      row.turns += result.turns;
      row.maxStall = Math.max(row.maxStall, result.metrics.maxStall);
      row.stalledTurns += result.metrics.stalledTurns;
      for (const metric of ['attacks', 'battleWins', 'sieges', 'losses', 'recoveries', 'trades', 'orders']) {
        row[metric] += result.seats[seat][metric];
      }
    }
  }
  return [...rows.values()].map(row => ({
    ...row, winRate: row.finished ? row.wins / row.finished : null,
    meanTurns: row.finished ? row.turns / row.finished : null,
  }));
}

// These are investigation triggers, not independent statistical samples or proof of fairness.
export function balanceSignals(results) {
  const groups = new Map();
  for (const game of results) {
    const key = game.mode + ':' + game.policies.length;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(game);
  }
  return [...groups.values()].map(games => {
    const mode = games[0].mode, players = games[0].policies.length;
    const finished = games.filter(g=>g.status==='finished');
    const firstSeatWins = finished.filter(g=>g.winner===0).length;
    const battles = finished.filter(g=>Number.isInteger(g.metrics.firstBattleLoser));
    const comebackWins = battles.filter(g=>g.winner===g.metrics.firstBattleLoser).length;
    const flags = [];
    if (finished.length < 60) flags.push('small-sample');
    else {
      if (Math.abs(firstSeatWins / finished.length - 1 / players) > .08) flags.push('first-seat');
      for (const policy of POLICIES) {
        const played = finished.filter(g=>g.policies.includes(policy));
        const wins = played.filter(g=>g.policies[g.winner]===policy).length;
        if (played.length >= 60 && Math.abs(wins / played.length - 1 / players) > .10) {
          flags.push('strategy:'+policy);
        }
      }
    }
    return { mode, players, finished:finished.length, firstSeatWins, gamesWithCombat:battles.length, comebackWins, flags };
  });
}

export function runSeries({ seeds = 1, start = 0, modes = MODES, players = [2, 3, 4] } = {}) {
  if (!Number.isSafeInteger(seeds) || seeds < 1 || !Number.isSafeInteger(start) || start < 0
    || !Number.isSafeInteger(start + seeds) || !modes.length || modes.some(m => !MODES.includes(m))
    || !players.length || players.some(n => ![2, 3, 4].includes(n))) throw new Error('Invalid series options');
  const results = [];
  for (let seed = start; seed < start + seeds; seed++) {
    const board = generateIsland(seed);
    for (const mode of modes) for (const size of players) {
      for (const roster of rosters(size)) {
        // Rotate each distinct policy combination through every seat.
        for (let shift = 0; shift < size; shift++) {
          const policies = [...roster.slice(shift), ...roster.slice(0, shift)];
          results.push(runMatch({ seed, mode, policies, board }));
        }
      }
    }
  }
  return {
    results,
    signals: balanceSignals(results),
    summary: summarize(results),
    failures: results.flatMap(result => result.failures),
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const options = parseArgs(process.argv.slice(2));
    const report = runSeries(options);
    const finished = report.results.filter(result => result.status === 'finished').length;
    const incomplete = report.results.filter(result => result.status === 'stalled')
      .map(({ seed, mode, policies, turns, fingerprint }) => ({ seed, mode, policies, turns, fingerprint }));
    console.log(JSON.stringify({
      ...options, requested: report.results.length, finished, stalled: incomplete.length, incomplete,
      failures: report.failures, signals: report.signals, summary: report.summary,
    }, null, 2));
    if (report.failures.length || finished !== report.results.length || !finished) process.exitCode = 1;
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
