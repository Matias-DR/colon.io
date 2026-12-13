import test from 'node:test';
import assert from 'node:assert/strict';
import { renderIsland } from './coast-chart.mjs';

const board = {
  tiles: [
    { id: 0, q: 0, r: 0, x: 0, y: 0, resource: 'wood', number: 6, vertices: [0,1,2,3,4,5], edges: [0,1,2,3,4,5] },
    { id: 1, q: 1, r: 0, x: 75, y: 0, resource: 'brick', number: 4, vertices: [1,6,7,8,9,2], edges: [6,7,8,9,10,1] },
    { id: 2, q: 0, r: 1, x: 37.5, y: 65, resource: 'wheat', number: 9, vertices: [3,2,9,11,12,13], edges: [2,10,11,12,13,14] },
    { id: 3, q: -1, r: 1, x: -37.5, y: 65, resource: 'sheep', number: 5, vertices: [4,3,13,14,15,16], edges: [3,14,15,16,17,18] },
    { id: 4, q: -1, r: 0, x: -75, y: 0, resource: 'desert', number: 0, vertices: [5,4,16,17,18,19], edges: [4,18,19,20,21,22] }
  ],
  vertices: Array.from({ length: 20 }, (_, id) => ({ id, x: (id % 5) * 30 - 60, y: Math.floor(id / 5) * 28 - 42, tiles: [], edges: [], neighbors: [] })),
  edges: Array.from({ length: 23 }, (_, id) => ({ id, a: id % 20, b: (id + 1) % 20, tiles: [] })),
  ports: [{ edge: 4, resource: null }, { edge: 16, resource: 'sheep' }]
};
const state = { buildings: Array(20).fill(null), roads: Array(23).fill(null), robber: 4 };

test('renders a compact, accessible chart with illustrated land, number pips and ports', () => {
  const svg = renderIsland(board, state, { lang: 'en', kind: 'tile', targets: [4] });
  assert.match(svg, /^<svg[^>]+viewBox=/);
  assert.match(svg, /role="group"/);
  const sites = renderIsland(board, state, { lang: 'en', kind: 'vertex', targets: [0, 7] });
  assert.match(sites, /data-kind="vertex" data-id="0"[^>]*role="button"/);
  assert.doesNotMatch(sites, /is-hinted/);
  assert.match(svg, /aria-label="[^\"]+"/);
  assert.match(svg, /data-kind="tile" data-id="4"/);
  assert.match(svg, /6/);
  assert.match(svg, /class="number-pips"/);
  assert.match(svg, /class="port-rate"/);
  assert.match(svg, /class="terrain-pines"/);
  assert.match(svg, /class="terrain-kiln"/);
  assert.match(svg, /class="terrain-wheat"/);
  assert.match(svg, /class="terrain-sheep"/);
  assert.match(svg, /class="terrain-dunes"/);
  assert.match(svg, /<title>/);
});

test('renders owned roads and settlements/cities from state and marks legal targets', () => {
  const opening = { ...state, buildings: [...state.buildings], roads: [...state.roads] };
  opening.buildings[0] = { owner: 0, kind: 'settlement' };
  opening.buildings[7] = { owner: 2, kind: 'city' };
  opening.roads[0] = 1;
  const svg = renderIsland(board, opening, { lang: 'en', kind: 'edge', targets: [3] });
  assert.match(svg, /class="piece piece-settlement seat-0"/);
  assert.match(svg, /class="piece piece-city seat-2"/);
  assert.match(svg, /city-tier/);
  assert.match(svg, /class="piece-road seat-1"/);
  assert.match(svg, /data-kind="edge" data-id="3"/);
  assert.match(svg, /class="robber/);
  assert.doesNotMatch(svg, /--seat-\d+:/, "leave seat colors to the shared theme");
});

test('uses translated names and escapes untrusted text without admitting SVG markup', () => {
  const en = renderIsland(board, state, { lang: 'en', kind: 'tile', targets: [0] });
  const es = renderIsland(board, state, { lang: 'es', kind: 'tile', targets: [0] });
  assert.match(es, /Bosque/);
  assert.match(en, /Forest/);
  const hostile = { ...board, seed: '<script>alert(1)</script>' };
  const hostileState = { ...state, players: [{ id: 0, name: '<img src=x onerror=alert(1)>' }] };
  const safe = renderIsland(hostile, hostileState, { lang: 'en' });
  assert.doesNotMatch(safe, /<script|<img|onerror=|onload=/i);
  assert.doesNotMatch(safe, /script/i);
});
