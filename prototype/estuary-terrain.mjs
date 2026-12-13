export const estuaryVersion = "estuary-v1";

const width = 640;
const height = 244;
const radius = 9;
const column = Math.sqrt(3) * radius;
const row = 1.5 * radius;
const svgNamespace = "http://www.w3.org/2000/svg";

function seedHash(seed) {
  let hash = 0x811c9dc5;
  for (let index = 0; index < seed.length; index++) {
    hash = Math.imul(hash ^ seed.charCodeAt(index), 0x01000193);
  }
  return hash;
}

function cellHash(seed, q, r) {
  let hash = seed ^ Math.imul(q, 0x9e3779b1) ^ Math.imul(r, 0x85ebca77);
  hash = Math.imul(hash ^ (hash >>> 16), 0x7feb352d);
  return (hash ^ (hash >>> 15)) >>> 0;
}

function sample(seed, x, y, period) {
  const q = Math.floor(x / period);
  const r = Math.floor(y / period);
  const smooth = (t) => t * t * (3 - 2 * t);
  const u = smooth(x / period - q);
  const v = smooth(y / period - r);
  const lerp = (a, b, t) => a + (b - a) * t;
  return lerp(
    lerp(cellHash(seed, q, r), cellHash(seed, q + 1, r), u),
    lerp(cellHash(seed, q, r + 1), cellHash(seed, q + 1, r + 1), u), v,
  ) / 0x100000000 - 0.5;
}

const swell = (value, center, reach) => Math.max(0, 1 - ((value - center) / reach) ** 2);

function biomeAt(seed, x, y) {
  const west = (183 + 25 * swell(y, 55, 53) - 11 * swell(y, 121, 41) - x) / 37;
  const east = (x - 456 + 30 * swell(y, 59, 56) - 10 * swell(y, 122, 39)) / 40;
  const ridge = (y - 169 + 11 * swell(x, 320, 177)) / 21;
  const fordShelf = 0.08 - ((y - 58) / 17) ** 2 - ((x - 320) / 154) ** 2;
  const island = 0.52 - ((y - 88) / 14) ** 2 - ((x - 358) / 70) ** 2;
  const coast = Math.max(west, east, ridge, fordShelf, island);
  const relief = coast + 0.54 * sample(seed, x, y, 49) + 0.20 * sample(seed ^ 0x79a6, x, y, 17);

  if (relief < -0.86) return "deep";
  if (relief < -0.42) return "channel";
  if (relief < -0.08) return "shoal";
  if (relief < 0.36) return "marsh";

  const texture = sample(seed ^ 0x1ca7, x, y, 57) + 0.4 * sample(seed ^ 0xba8, x, y, 25);
  if (ridge > 0.69 && x > 175 && x < 484 && y > 169) return "ridge";
  if (texture > 0.035 && relief > 0.65) return "forest";
  return "grass";
}

// Only cartography is generated. Crossing topology, access, and moves belong to the game engine.
export function generateEstuary(seed = estuaryVersion) {
  const tiles = [];
  const base = seedHash(seed);
  for (let r = -1; r <= Math.ceil(height / row); r++) {
    const start = Math.ceil(-1 - r / 2);
    const end = Math.floor(width / column + 1 - r / 2);
    for (let q = start; q <= end; q++) {
      const x = column * (q + r / 2);
      const y = row * r;
      tiles.push({ q, r, x, y, biome: biomeAt(base, x, y), variant: cellHash(base ^ 0x53a9, q, r) % 3 });
    }
  }
  return tiles;
}

const coord = (value) => value.toFixed(2);

function hex({ x, y }) {
  const left = coord(x - column / 2);
  const right = coord(x + column / 2);
  return `M${coord(x)} ${coord(y - radius)} ${right} ${coord(y - radius / 2)} ${right} ${coord(y + radius / 2)} ${coord(x)} ${coord(y + radius)} ${left} ${coord(y + radius / 2)} ${left} ${coord(y - radius / 2)}Z`;
}

// Batch tiles by paint; the tide repaints existing paths rather than regenerating them.
export function paintEstuary(layer) {
  const batches = new Map();
  const trees = [];
  const outcrops = [];
  for (const tile of generateEstuary()) {
    const { q, r, x, y, biome, variant } = tile;
    const label = `${biome}:${variant}`;
    if (!batches.has(label)) batches.set(label, []);
    batches.get(label).push(hex(tile));
    if (cellHash(0xcb47, q, r) % 5 !== 0) continue;
    if (biome === "forest") trees.push(`M${coord(x - 4)} ${coord(y + 2)}l4-8 4 8z m6 1 3-6 3 6z`);
    if (biome === "ridge") outcrops.push(`M${coord(x - 5)} ${coord(y + 2)}l4-5 3 3 2-2 4 4`);
  }

  const path = (d, attributes) => {
    const element = layer.ownerDocument.createElementNS(svgNamespace, "path");
    element.setAttribute("d", d.join(""));
    for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
    return element;
  };
  layer.replaceChildren(...Array.from(batches, ([label, d]) => {
    const [biome, variant] = label.split(":");
    return path(d, { "data-biome": biome, "data-variant": variant });
  }), path(trees, { class: "atlas-trees" }), path(outcrops, { class: "atlas-outcrops" }));
}
