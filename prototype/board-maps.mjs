const point = (x, y) => Object.freeze([x, y]);
const route = (fields) => Object.freeze(fields);

export const junction = point(153, 122);
export const classicEstuary = Object.freeze({
  id: "classic-estuary",
  routes: Object.freeze({
    ford: route({ kind: "crossing", name: "Stone Ford", closedAt: "High", owner: "A" }),
    ferry: route({ kind: "crossing", name: "Harbor Ferry", closedAt: "Low", owner: "B" }),
    road: route({ kind: "trail" }),
  }),
});

// Repeat the same approach budget for each port. Terrain is not an input to legality.
const lanes = [
  ["grainMarket", "upperFord", "marketTrail", "Upper Ford", 47, "A", "High"],
  ["harborDepot", "harborFerry", "harborTrail", "Harbor Ferry", 122, "B", "Low"],
  ["lockWharf", "lockBridge", "lockTrail", "Lock Bridge", 197, "C", "Middle"],
];
const ports = [];
const routes = {};
for (const [key, crossing, trail, name, y, owner, closedAt] of lanes) {
  const end = point(561, y);
  ports.push(Object.freeze({ key, point: end }));
  const approach = (offset) => Object.freeze([
    junction, point(224, y + offset), point(479, y + offset), end,
  ]);
  routes[crossing] = route({ kind: "crossing", name, owner, closedAt, destination: key, points: approach(-12) });
  routes[trail] = route({ kind: "trail", destination: key, points: approach(12) });
}

export const threePorts = Object.freeze({
  id: "three-ports-v1",
  ports: Object.freeze(ports),
  routes: Object.freeze(routes),
});

export function boardMap(id) {
  if (id === classicEstuary.id) return classicEstuary;
  if (id === threePorts.id) return threePorts;
  throw new Error("Unknown board.");
}
