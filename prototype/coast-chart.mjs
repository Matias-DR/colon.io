const RESOURCE = {
  wood: { en: 'Forest', es: 'Bosque' }, brick: { en: 'Clay kiln', es: 'Horno de ladrillos' },
  sheep: { en: 'Sheep meadow', es: 'Pradera de ovejas' }, wheat: { en: 'Wheat terraces', es: 'Terrazas de trigo' },
  ore: { en: 'Quarry', es: 'Cantera' }, desert: { en: 'Dunes', es: 'Dunas' }
};
const WORDS = {
  en: { title: 'Amber Coast island board', robber: 'Robber', port: 'Port', generic: 'Any resource', settlement: 'Settlement', city: 'City', road: 'Road', site: 'site' },
  es: { title: 'Tablero de la isla Costa Ámbar', robber: 'Ladrón', port: 'Puerto', generic: 'Cualquier recurso', settlement: 'Poblado', city: 'Ciudad', road: 'Camino', site: 'sitio' }
};
const esc = (value) => String(value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c]);
const numericId = (value) => Number.isSafeInteger(value) && value >= 0;
const fmt = (n) => Number.isFinite(n) ? Number(n.toFixed(2)) : 0;
const coord = (vertex) => `${fmt(vertex.x)},${fmt(vertex.y)}`;
const point = (vertex, radius) => {
  const x = vertex.x, y = vertex.y;
  return Array.from({ length: 6 }, (_, i) => {
    const angle = (Math.PI / 180) * (60 * i - 30);
    return `${fmt(x + radius * Math.cos(angle))},${fmt(y + radius * Math.sin(angle))}`;
  }).join(' ');
};
const pips = (n) => Array.from({ length: Math.max(0, Math.min(5, 6 - Math.abs(7 - n))) }, (_, i) =>
  `<circle cx="${(i - (Math.max(0, Math.min(5, 6 - Math.abs(7 - n))) - 1) / 2) * 4}" cy="0" r="1.15"/>`).join('');

function terrain(resource, x, y, id) {
  const seed = (Number(id) || 0) % 3;
  if (resource === 'wood') return `<g class="terrain-pines" transform="translate(${fmt(x)} ${fmt(y)})">
    <path d="M-15 9h30" class="ground-line"/><path d="M-9 8V1m9 8V-2m9 10V0" class="pine-trunk"/>
    <path d="M-9 -8l-7 11h14zM0 -12l-8 13h16zM9 -9L2 3h14z" class="pine"/>
    <path d="M-6 -6v7m6-9v9m9-7v8" class="pine-mark"/></g>`;
  if (resource === 'brick') return `<g class="terrain-kiln" transform="translate(${fmt(x)} ${fmt(y)})">
    <path d="M-17 10h34V-2l-6-4H-9l-8 5z" class="kiln"/><path d="M-11 -2h23M-4 3v5m11-5v5" class="kiln-mark"/>
    <path d="M-5 -8v-5h8v5m4-2q4-4 0-7" class="kiln-smoke"/></g>`;
  if (resource === 'wheat') return `<g class="terrain-wheat" transform="translate(${fmt(x)} ${fmt(y)})">
    <path d="M-19 9q10-8 19 0t19 0M-17 3q9-8 17 0t17 0M-12-3q6-6 12 0t12 0" class="terrace"/>
    <path d="M-5 8l-2-9m9 9 2-11M1 4l4-5M-7 2l-4-4" class="wheat-stalk"/>
    <path d="M-9 -2l2-2m2 4 2-2m8-2 2-2m-3 5 3-2" class="wheat-head"/></g>`;
  if (resource === 'sheep') return `<g class="terrain-sheep" transform="translate(${fmt(x)} ${fmt(y)})">
    <path d="M-18 9q10-7 18 0t18 0" class="meadow"/>
    <g class="lamb" transform="translate(${seed * 3 - 2} 0)"><circle cx="-7" cy="-1" r="5"/><circle cx="-2" cy="-3" r="5"/><circle cx="3" cy="-1" r="5"/><ellipse cx="-2" cy="2" rx="10" ry="6"/><path d="M7-3l5-2 2 5-5 3M-8 6v5m9-5v5" class="lamb-detail"/><circle cx="10" cy="-1" r=".8" class="lamb-eye"/></g>
    <path d="M-18-8q4-3 7 0m21 12q4-3 7 0" class="grass"/></g>`;
  if (resource === 'ore') return `<g class="terrain-quarry" transform="translate(${fmt(x)} ${fmt(y)})">
    <path d="M-19 10l4-13 7 5 7-14 8 12 7-5 5 15z" class="quarry-rock"/>
    <path d="M-15 3l6-1 3-5 4 6 5-8 5 9 7-2M-4 8l4-5 4 5" class="ore-vein"/></g>`;
  return `<g class="terrain-dunes" transform="translate(${fmt(x)} ${fmt(y)})">
    <path d="M-20 8q12-19 25-2 7 7 15 0M-20 12q11-13 20-4 8 7 20 0" class="dune"/>
    <path d="M-10 2q4-4 8-3m7 9q4-4 9-3" class="dune-mark"/></g>`;
}

/** Render the supplied board topology; geometry and legality remain owned by the graph/controller. */
export function renderIsland(board, state, { lang = 'en', kind = null, targets = [] } = {}) {
  const w = WORDS[lang === 'es' ? 'es' : 'en'];
  const vertices = Array.isArray(board?.vertices) ? board.vertices.filter(v => numericId(v.id) && Number.isFinite(v.x) && Number.isFinite(v.y)) : [];
  const vertexById = new Map(vertices.map(v => [v.id, v]));
  if (!vertices.length) return `<svg class="coast-chart" viewBox="0 0 1 1" role="group" aria-label="${esc(w.title)}"><title>${esc(w.title)}</title></svg>`;
  const minX = Math.min(...vertices.map(v => v.x)), maxX = Math.max(...vertices.map(v => v.x));
  const minY = Math.min(...vertices.map(v => v.y)), maxY = Math.max(...vertices.map(v => v.y));
  const margin = 64;
  const view = `${fmt(minX - margin)} ${fmt(minY - margin)} ${fmt(Math.max(1, maxX - minX + margin * 2))} ${fmt(Math.max(1, maxY - minY + margin * 2))}`;
  const targetsSet = new Set((Array.isArray(targets) ? targets : []).filter(numericId));
  const tileById = new Map((board.tiles || []).filter(t => numericId(t.id)).map(t => [t.id, t]));
  const edgeById = new Map((board.edges || []).filter(e => numericId(e.id)).map(e => [e.id, e]));
  const tileCenter = (tile) => {
    const pts = (tile.vertices || []).map(id => vertexById.get(id)).filter(Boolean);
    if (pts.length) return { x: pts.reduce((s, p) => s + p.x, 0) / pts.length, y: pts.reduce((s, p) => s + p.y, 0) / pts.length };
    return { x: Number(tile.x) || 0, y: Number(tile.y) || 0 };
  };
  const selectable = (itemKind, id, label) => {
    const isTarget = kind === itemKind && targetsSet.has(id);
    return isTarget ? ` data-kind="${itemKind}" data-id="${id}" role="button" tabindex="0" aria-label="${esc(label)}" class="target target-${itemKind}"` : '';
  };
  const tiles = (board.tiles || []).filter(t => numericId(t.id)).map(tile => {
    const pts = (tile.vertices || []).map(id => vertexById.get(id)).filter(Boolean);
    if (pts.length < 6) return '';
    const poly = pts.map(coord).join(' '), center = tileCenter(tile), resource = RESOURCE[tile.resource] ? tile.resource : 'desert';
    const name = RESOURCE[resource][lang === 'es' ? 'es' : 'en'];
    const target = selectable('tile', tile.id, `${name}${tile.number ? `, ${tile.number}` : ''}`);
    const isRobber = state?.robber === tile.id;
    const token = tile.number ? `<g class="number-token${tile.number === 6 || tile.number === 8 ? ' number-hot' : ''}" transform="translate(${fmt(center.x)} ${fmt(center.y - 14)})" aria-hidden="true">
      <circle r="12.5"/><text y="3.6">${esc(tile.number)}</text><g class="number-pips" transform="translate(0 7)">${pips(Number(tile.number))}</g></g>` : '';
    const robber = isRobber ? `<g class="robber" transform="translate(${fmt(center.x)} ${fmt(center.y + 16)})" aria-label="${esc(w.robber)}"><path d="M-7 9l1-9q1-4 3-4 2-1 3 2l2 4q3-2 4 1l1 8z"/><circle cx="-2" cy="-7" r="3.5"/><path d="M-7 11h17"/></g>` : '';
    return `<g class="tile tile-${resource}" data-tile-id="${tile.id}"><polygon points="${poly}" class="tile-ground"/><polygon points="${poly}" class="tile-etch"/>
      ${terrain(resource, center.x, center.y + 10, tile.id)}${token}${robber}${target ? `<polygon points="${poly}"${target}/>` : ''}</g>`;
  }).join('');
  const roads = (board.edges || []).filter(e => numericId(e.id)).map(edge => {
    const a = vertexById.get(edge.a), b = vertexById.get(edge.b); if (!a || !b) return '';
    const owner = Array.isArray(state?.roads) ? state.roads[edge.id] : state?.roads?.[edge.id];
    const road = Number.isInteger(owner) && owner >= 0 && owner < 4 ? `<path d="M${coord(a)}L${coord(b)}" class="piece-road seat-${owner}"/>` : '';
    const hit = selectable('edge', edge.id, `${w.road} ${edge.id}`);
    let target = '';
    if (hit) {
      // A stroked horizontal path has a zero-height box. Keep the selectable area
      // between the junctions equally wide in every direction.
      const dx = b.x - a.x, dy = b.y - a.y;
      const length = Math.hypot(dx, dy) * .7;
      const angle = Math.atan2(dy, dx) * 180 / Math.PI;
      target = `<rect x="${fmt(-length / 2)}" y="-7" width="${fmt(length)}" height="14" rx="5" transform="translate(${fmt((a.x + b.x) / 2)} ${fmt((a.y + b.y) / 2)}) rotate(${fmt(angle)})"${hit}/>`;
    }
    return `<g class="edge"><path d="M${coord(a)}L${coord(b)}" class="edge-ink"/>${road}${target}</g>`;
  }).join('');
  const buildings = vertices.map(v => {
    const building = Array.isArray(state?.buildings) ? state.buildings[v.id] : state?.buildings?.[v.id];
    let piece = '';
    if (building && Number.isInteger(building.owner) && building.owner >= 0 && building.owner < 4) {
      const label = building.kind === 'city' ? w.city : w.settlement;
      piece = building.kind === 'city'
        ? `<g class="piece piece-city seat-${building.owner}" aria-label="${label}"><path d="M${fmt(v.x - 9)} ${fmt(v.y + 6)}v-9l5-4 5 4v9zm10 0V${fmt(v.y - 16)}l5-4 5 4v16z"/><path class="city-tier" d="M${fmt(v.x + 6)} ${fmt(v.y - 13)}h8M${fmt(v.x - 4)} ${fmt(v.y - 5)}h8"/></g>`
        : `<path d="M${fmt(v.x)} ${fmt(v.y - 9)}l8 6v9h-16v-9z" class="piece piece-settlement seat-${building.owner}" aria-label="${label}"/>`;
    }
    const hit = selectable('vertex', v.id, `${building ? `${building.kind === 'city' ? w.city : w.settlement} ` : ''}${w.site} ${v.id}`);
    return `<g class="vertex"><circle cx="${fmt(v.x)}" cy="${fmt(v.y)}" r="4.8" class="vertex-dot"/>${piece}${hit ? `<circle cx="${fmt(v.x)}" cy="${fmt(v.y)}" r="11"${hit}/>` : ''}</g>`;
  }).join('');
  const ports = (board.ports || []).filter(p => numericId(p.edge) && edgeById.has(p.edge)).map((port, i) => {
    const edge = edgeById.get(port.edge), a = vertexById.get(edge.a), b = vertexById.get(edge.b); if (!a || !b) return '';
    const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
    const land = tileById.get((edge.tiles || [])[0]);
    const landCenter = land ? tileCenter(land) : { x: mx, y: my + 1 };
    const dx = mx - landCenter.x, dy = my - landCenter.y, distance = Math.hypot(dx, dy) || 1;
    const cx = mx + dx / distance * 33, cy = my + dy / distance * 33;
    const resource = port.resource && RESOURCE[port.resource] ? port.resource : null;
    const rate = resource ? '2:1' : '3:1', glyph = resource ? ({wood:'♣',brick:'◆',sheep:'♧',wheat:'✦',ore:'⬟'}[resource]) : '⚓';
    return `<g class="port" transform="translate(${fmt(cx)} ${fmt(cy)})"><path class="port-rope" d="M0 15v-11"/><circle r="14"/><text class="port-icon" y="3">${glyph}</text><text class="port-rate" y="22">${rate}</text><title>${esc(w.port)} ${rate} ${esc(resource ? RESOURCE[resource][lang === 'es' ? 'es' : 'en'] : w.generic)}</title></g>`;
  }).join('');
  return `<svg class="coast-chart" xmlns="http://www.w3.org/2000/svg" viewBox="${view}" role="group" aria-label="${esc(w.title)}" preserveAspectRatio="xMidYMid meet">
    <title>${esc(w.title)}</title><defs><pattern id="chart-sea-lines" width="38" height="26" patternUnits="userSpaceOnUse"><path d="M2 8q8-4 16 0t16 0M-8 21q8-4 16 0t16 0"/></pattern>
    <pattern id="chart-paper" width="9" height="9" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r=".45"/><circle cx="7" cy="6" r=".35"/></pattern></defs>
    <rect x="${fmt(minX-margin)}" y="${fmt(minY-margin)}" width="${fmt(maxX-minX+margin*2)}" height="${fmt(maxY-minY+margin*2)}" class="sea"/>
    <rect x="${fmt(minX-margin)}" y="${fmt(minY-margin)}" width="${fmt(maxX-minX+margin*2)}" height="${fmt(maxY-minY+margin*2)}" class="sea-grain"/>
    <g class="board-tiles">${tiles}</g><g class="board-edges">${roads}</g><g class="board-vertices">${buildings}</g><g class="board-ports">${ports}</g>
  </svg>`;
}
