import { createGame, order } from "./game.mjs";
import { threePorts } from "./board-maps.mjs";

export const localMatchKey = "riskon.local-match";
export const sharedMatchStorageKey = "riskon.shared-match";
const version = 1;
const portsVersion = 2;
const maxSaveLength = 16_384;
const receiptFields = {
  rolled: ["die", "tide"],
  quote: ["seat", "route", "offer"],
  delivery: ["seat", "route", "toll"],
  detour: ["seat", "route"],
  contest: ["seat", "defender", "route", "attack", "defense", "owner"],
  recruit: ["seat"],
};

// Detect accidental corruption; this is not a signature or a trust boundary.
function checksum(json) {
  let hash = 2166136261;
  for (let index = 0; index < json.length; index += 1) {
    hash = Math.imul(hash ^ json.charCodeAt(index), 16777619);
  }
  return (hash >>> 0).toString(16);
}

function historyMatches(history, state) {
  const crossings = state.crossings.map((route) => route.key);
  const limit = state.rounds * order.length;
  if (!Array.isArray(history) || history.length > limit * 4 - 1) return false;
  const offers = new Map();
  const deliveries = Object.fromEntries(order.map((seat) => [seat, 0]));
  let completedTurns = 0;
  let phase = "act";
  let lastRoll = null;
  let tide = "Middle";

  for (const entry of history) {
    const { receipt, seat, round } = entry;
    const { type, route } = receipt;
    if (!Object.hasOwn(receiptFields, type) || Object.keys(entry).length !== 3 ||
      Object.keys(receipt).length !== receiptFields[type].length + 1 ||
      !receiptFields[type].every((key) => Object.hasOwn(receipt, key)) ||
      round !== 1 + Math.floor(completedTurns / order.length)) return false;
    const active = order[completedTurns % order.length];
    if (type === "rolled") {
      if (phase !== "roll" || seat !== active || ![1, 2, 3, 4, 5, 6].includes(receipt.die) ||
        !["Low", "Middle", "High"].includes(receipt.tide)) return false;
      lastRoll = receipt.die;
      tide = receipt.tide;
      phase = "act";
      continue;
    }
    if (phase !== "act" || receipt.seat !== seat) return false;
    if (type === "quote") {
      if (seat === active || !order.includes(seat) || !crossings.includes(route) || offers.has(route) ||
        ![0, 1, 2, "refuse"].includes(receipt.offer)) return false;
      offers.set(route, receipt.offer);
      continue;
    }
    if (seat !== active) return false;
    if (type === "detour" && route !== "road") return false;
    if (type === "delivery") {
      const { toll } = receipt;
      if (route === "road" ? toll !== 0 : !crossings.includes(route) ||
        toll !== 0 && (![1, 2].includes(toll) || offers.get(route) !== toll)) return false;
      deliveries[seat] += 1;
    }
    if (type === "contest") {
      const { defender, attack, defense, owner } = receipt;
      if (!crossings.includes(route) || !order.includes(defender) || seat === defender ||
        !Number.isInteger(attack) || attack < 1 || attack > 11 ||
        !Number.isInteger(defense) || defense < 0 || defense > 11 ||
        owner !== (attack > defense ? seat : defender)) return false;
    }
    completedTurns += 1;
    phase = completedTurns === limit ? "ended" : "roll";
    offers.clear();
  }

  return state.completedTurns === completedTurns && state.phase === phase &&
    state.lastRoll === lastRoll && state.tide === tide &&
    order.every((seat) => state.players[seat].contracts === deliveries[seat]) &&
    state.crossings.every(({ key, offer }) => offer === (offers.get(key) ?? null));
}

function sameSnapshot(actual, expected) {
  return actual === expected || (actual && expected && typeof actual === "object" &&
    typeof expected === "object" && Object.keys(actual).length === Object.keys(expected).length &&
    Object.keys(actual).every((key) => Object.hasOwn(expected, key) && sameSnapshot(actual[key], expected[key])));
}

// The map version has new receipt and cargo fields. Validate against the actual rule
// engine so a stored route, destination, toll or tide cannot disagree with its replay.
function portsHistoryMatches(history, checkpoint) {
  if (!Array.isArray(history) || history.length > 4 * order.length * 5 - 1) return false;
  let die = checkpoint.openingDie;
  const replay = createGame({ board: threePorts.id, rollDie: () => die });
  for (const entry of history) {
    const { receipt, seat } = entry;
    const { active, round, crossings } = replay.view();
    const { type, route } = receipt;
    let result;
    switch (type) {
      case "rolled":
        die = receipt.die;
        result = { type, ...replay.rollTide() };
        break;
      case "quote": {
        const owner = crossings.find(({ key }) => key === route)?.owner;
        replay.quote(route, receipt.offer);
        result = { type, seat: owner, route, offer: receipt.offer };
        break;
      }
      case "detour":
      case "delivery":
        result = replay.deliver(route);
        break;
      case "contest":
        result = replay.contest(route, receipt.attack, receipt.defense);
        break;
      case "recruit":
        result = replay.recruit();
        break;
      default:
        return false;
    }
    if (seat !== (result.seat ?? active) || !sameSnapshot(entry, { receipt: result, seat, round })) return false;
  }
  return sameSnapshot(replay.checkpoint(), checkpoint);
}

export function encodeLocalMatch({ mode, seats, game, history }) {
  if (mode !== "shared") throw new TypeError("Only shared matches can be saved.");
  const board = game.view().board;
  const payload = { mode, seats, checkpoint: game.checkpoint(), history, ...(board && { board }) };
  return JSON.stringify({ format: localMatchKey, version: board ? portsVersion : version,
    checksum: checksum(JSON.stringify(payload)), payload });
}

export function decodeLocalMatch(raw) {
  if (typeof raw !== "string" || raw.length > maxSaveLength) return null;
  try {
    const data = JSON.parse(raw);
    if (data.format !== localMatchKey || ![version, portsVersion].includes(data.version) || !data.payload ||
      data.checksum !== checksum(JSON.stringify(data.payload))) return null;
    const { mode, seats, checkpoint, history, board } = data.payload;
    if (mode !== "shared" || !Array.isArray(seats) ||
      seats.length !== order.length || !order.every((seat) => seats.includes(seat)) || !checkpoint) return null;
    if (data.version === portsVersion) {
      if (board !== threePorts.id) return null;
      const game = createGame({ board, checkpoint });
      return portsHistoryMatches(history, game.checkpoint()) ? { mode, seats, game, history } : null;
    }
    const game = createGame({ checkpoint });
    return historyMatches(history, game.view()) ? { mode, seats, game, history } : null;
  } catch {
    return null;
  }
}
