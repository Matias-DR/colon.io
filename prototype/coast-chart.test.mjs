import test from 'node:test';
import assert from 'node:assert/strict';
import { renderIsland } from './coast-chart.mjs';
import { icon } from './coast-ui-kit.mjs';

const board = {
  tiles: [
    { id: 0, q: 0, r: 0, x: 0, y: 0, resource: 'wood', number: 6, vertices: [0,1,2,3,4,5], edges: [0,1,2,3,4,5] },
    { id: 1, q: 1, r: 0, x: 75, y: 0, resource: 'brick', number: 4, vertices: [1,6,7,8,9,2], edges: [6,7,8,9,10,1] },
    { id: 2, q: 0, r: 1, x: 37.5, y: 65, resource: 'wheat', number: 9, vertices: [3,2,9,11,12,13], edges: [2,10,11,12,13,14] },
    { id: 3, q: -1, r: 1, x: -37.5, y: 65, resource: 'sheep', number: 5, vertices: [4,3,13,14,15,16], edges: [3,14,15,16,17,18] },
    { id: 4, q: -1, r: 0, x: -75, y: 0, resource: 'desert', number: 0, vertices: [5,4,16,17,18,19], edges: [4,18,19,20,21,22] },
    { id: 5, resource: 'ore', number: 8, vertices: [0,1,2,3,4,5] }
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
  assert.match(svg, /<title>/);
});

test('each pier connects the port badge to both ends of its own edge beneath the playing pieces', () => {
  const svg = renderIsland(board, state);
  const harbors = svg.split('class="harbor"').slice(1);
  assert.equal(harbors.length, board.ports.length);
  assert.ok(svg.indexOf('class="board-ports"') < svg.indexOf('class="board-vertices"'));
  for (const [i, harbor] of harbors.entries()) {
    const { a, b } = board.edges[board.ports[i].edge];
    const [, x, y] = harbor.match(/class="port" transform="translate\(([-.\d]+) ([-.\d]+)\)"/);
    const start = board.vertices[a], end = board.vertices[b];
    for (const site of [start, end]) {
      const route = `M${site.x},${site.y}L${x},${y}`;
      assert.ok(harbor.includes(`class="pier-deck" d="${route}"`));
    }
    assert.ok(Number(y) < (start.y + end.y) / 2 - 22, 'leave space for the planks on open water');
  }
});

test('land, ports and the pirate use miniature artwork without obscuring the tile or port labels', () => {
  const svg = renderIsland(board, { ...state, robber: 0 }, { lang: 'es', kind: 'tile', targets: [0] });
  const tiles = svg.split('data-tile-id="').slice(1).map(tile => tile.split('class="board-edges"')[0]);
  for (const { id, resource } of board.tiles) {
    assert.match(tiles[id], /class="tile-art" aria-hidden="true"/);
    const size = id === 0 ? 32 : resource === 'desert' ? 72 : 48;
    assert.ok(tiles[id].includes(`width="${size}" height="${size}"><span class="map-good good-${resource}">`), resource);
  }
  assert.match(tiles[0], /class="robber"[^>]*aria-label="Pirata"/);
  assert.match(renderIsland(board, state, { lang: 'en' }), /class="robber"[^>]*aria-label="Pirate"/);
  assert.match(tiles[0], /class="board-mark mark-robber"/);
  assert.match(tiles[0], /data-kind="tile" data-id="0"[^>]*aria-label="Bosque, 6"/);
  const [, generic, specialty] = svg.split('class="port"');
  assert.match(generic, /class="board-mark mark-anchor"/);
  assert.match(generic, /<title>Puerto 3:1 Cualquier recurso<\/title>/);
  assert.match(specialty, /width="25" height="25"><span class="map-good good-sheep">/);
  assert.match(specialty, /<title>Puerto 2:1 Pradera de ovejas<\/title>/);
});

test('renders owned roads and settlements/cities from state and marks legal targets', () => {
  const opening = { ...state, buildings: [...state.buildings], roads: [...state.roads] };
  opening.buildings[0] = { owner: 0, kind: 'settlement' };
  opening.buildings[7] = { owner: 2, kind: 'city' };
  opening.roads[0] = 1;
  const svg = renderIsland(board, opening, { lang: 'en', kind: 'edge', targets: [3] });
  assert.match(svg, /class="piece piece-settlement seat-0"/);
  assert.match(svg, /class="piece piece-city seat-2"/);
  assert.ok(svg.includes(icon('settlement', 18)));
  assert.ok(svg.includes(icon('city', 23)));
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
