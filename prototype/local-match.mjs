import { createGame, order } from "./game.mjs";

export const localMatchKey = "riskon.local-match";
const version = 1;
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

export function encodeLocalMatch({ mode, seats, game, history }) {
  const payload = { mode, seats, checkpoint: game.checkpoint(), history };
  return JSON.stringify({ format: localMatchKey, version, checksum: checksum(JSON.stringify(payload)), payload });
}

export function decodeLocalMatch(raw) {
  if (typeof raw !== "string" || raw.length > maxSaveLength) return null;
  try {
    const data = JSON.parse(raw);
    if (data.format !== localMatchKey || data.version !== version || !data.payload ||
      data.checksum !== checksum(JSON.stringify(data.payload))) return null;
    const { mode, seats, checkpoint, history } = data.payload;
    if (!["solo", "shared"].includes(mode) || !Array.isArray(seats) ||
      seats.length !== order.length || !order.every((seat) => seats.includes(seat)) || !checkpoint) return null;
    const game = createGame({ checkpoint });
    return historyMatches(history, game.view()) ? { mode, seats, game, history } : null;
  } catch {
    return null;
  }
}
