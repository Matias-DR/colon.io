import assert from "node:assert/strict";
import test from "node:test";
import { atlasMap, atlasSeats, atlasTides } from "./atlas-map.mjs";

const { districts, sites, routes, links, homes, markets } = atlasMap;
const dry = (route) => route.kind === "road";

function distances(start, allowed) {
  const result = new Map([[start, 0]]);
  const queue = [start];
  for (const from of queue) {
    for (const route of links[from]) {
      const to = route.from === from ? route.to : route.from;
      if (!allowed(route) || result.has(to)) continue;
      result.set(to, result.get(from) + 1);
      queue.push(to);
    }
  }
  return result;
}

test("the Atlas is a playable network of 42 sites and 69 distinct two-way connections", () => {
  assert.equal(districts.length, 6);
  assert.equal(Object.keys(sites).length, 42);
  assert.equal(Object.keys(routes).length, 69);
  assert.deepEqual(Object.keys(homes), atlasSeats);
  assert.equal(markets.length, 3);
  const pairs = new Set();
  for (const route of Object.values(routes)) {
    assert.notEqual(route.from, route.to);
    assert.ok(sites[route.from] && sites[route.to]);
    assert.ok(links[route.from].includes(route) && links[route.to].includes(route));
    pairs.add([route.from, route.to].sort().join(":"));
  }
  assert.equal(pairs.size, 69);
});

test("every site remains connected if every crossing and any one road are unavailable", () => {
  for (const route of Object.values(routes).filter(dry)) {
    assert.equal(distances(homes.A, (edge) => dry(edge) && edge !== route).size, 42, route.id);
  }
});

test("every tidal crossing saves legs and every seat has equivalent opening access", () => {
  const gates = Object.values(routes).filter((route) => !dry(route));
  assert.equal(gates.length, 9);
  for (const gate of gates) {
    assert.ok(distances(gate.from, dry).get(gate.to) > 1, gate.id);
  }
  for (const seat of atlasSeats) {
    assert.deepEqual(gates.filter(({ owner }) => owner === seat).map(({ closedAt }) => closedAt).sort(),
      [...atlasTides].sort());
    const roadOnly = distances(homes[seat], dry);
    assert.deepEqual(markets.map((market) => roadOnly.get(market)).sort((a, b) => a - b), [5, 5, 11]);
    for (const tide of atlasTides) {
      const reachable = distances(homes[seat], (route) => dry(route) || route.owner === seat && route.closedAt !== tide);
      assert.equal(Math.min(...markets.map((market) => reachable.get(market))), 3, seat + ":" + tide);
    }
  }
  assert.equal(distances(markets[0], dry).get(markets[1]), 8);
});

test("roads do not cross without a real junction", () => {
  const cross = ([ax, ay], [bx, by], [cx, cy]) => (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
  const segments = Object.values(routes);
  for (const [index, first] of segments.entries()) {
    const a = sites[first.from].point;
    const b = sites[first.to].point;
    for (const second of segments.slice(index + 1)) {
      if ([second.from, second.to].some((site) => site === first.from || site === first.to)) continue;
      const c = sites[second.from].point;
      const d = sites[second.to].point;
      const crosses = cross(a, b, c) * cross(a, b, d) < 0 && cross(c, d, a) * cross(c, d, b) < 0;
      assert.equal(crosses, false, first.id + " intersects " + second.id);
    }
  }
});
