import { icon, seatMarks } from './coast-ui-kit.mjs';
import { militaryRoadRoutes } from './coast-military.mjs';

const RESOURCE = {
  wood: { en: 'Forest', es: 'Bosque' }, brick: { en: 'Clay kiln', es: 'Horno de ladrillos' },
  sheep: { en: 'Sheep meadow', es: 'Pradera de ovejas' }, wheat: { en: 'Wheat terraces', es: 'Terrazas de trigo' },
  ore: { en: 'Quarry', es: 'Cantera' }, desert: { en: 'Dunes', es: 'Dunas' }
};
const WORDS = {
  en: { title: 'Amber Coast island board', robber: 'Pirate', port: 'Port', generic: 'Any resource', settlement: 'Settlement', city: 'City', road: 'Road', site: 'site', yourAccess: 'your access' },
  es: { title: 'Tablero de la isla Costa Ámbar', robber: 'Pirata', port: 'Puerto', generic: 'Cualquier recurso', settlement: 'Poblado', city: 'Ciudad', road: 'Camino', site: 'sitio', yourAccess: 'tu acceso' }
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

// Each square in the orthographic bake includes breathing room for the bevel.
function joinery(part, x, y, size) {
  return `<foreignObject class="joinery ${part}" aria-hidden="true" x="${fmt(x - size / 2)}" y="${fmt(y - size / 2)}" width="${fmt(size)}" height="${fmt(size)}"><span></span></foreignObject>`;
}

// Terrain and harbor goods share one atlas; playable pieces keep the UI kit fallback.
function chartIcon(id, x, y, size) {
  const mark = id === 'anchor' || id === 'robber'
    ? `<span class="board-mark mark-${id}"></span>`
    : Object.hasOwn(RESOURCE, id) ? `<span class="map-good good-${id}"></span>` : icon(id, size);
  return `<foreignObject class="chart-icon" aria-hidden="true" x="${fmt(x - size / 2)}" y="${fmt(y - size / 2)}" width="${size}" height="${size}">${mark}</foreignObject>`;
}

/** Render the supplied board topology; geometry and legality remain owned by the graph/controller. */
function armyLayer(board, state, orders, lang) {
  const m = state?.military;
  if (!m) return '';
  const t = (en, es) => lang === 'es' ? es : en;
  const sites = new Set(orders?.targets);
  const position = id => (id[0] === 'v' ? board.vertices : board.tiles)[Number(id.slice(1))];
  function marker(id, owner, count, siege = false) {
    const site = position(id);
    const fort = id[0] === 'v';
    const selected = orders?.from === id || orders?.to === id;
    const target = sites.has(id);
    const name = fort ? WORDS[lang][state.buildings[site.id].kind] : RESOURCE[site.resource][lang];
    const unit = count===1 ? t('troop','tropa') : t('troops','tropas');
    const hint = target && orders.placing ? t(' · Place troops here',' · Colocar tropas aquí') : '';
    const title = esc(`${name} #${site.id} · ${seatMarks[owner] ?? ''} ${count} ${unit}${siege ? t(' · Besieged',' · Bajo asedio') : ''}${hint}`);
    const role = target
      ? `data-ui="army-site" data-site="${id}" role="button" tabindex="0"`
      : 'role="img"';
    const border = fort ? '' : `<polygon class="army-border" points="${site.vertices.map(i => {
      const v = board.vertices[i];
      return coord({x: (v.x-site.x)*.89, y:(v.y-site.y)*.89});
    }).join(' ')}"/>`;
    const hit = target || selected
      ? `<circle class="army-ring" r="${orders.placing ? 24 : fort ? 19 : 32}"/>` : '';
    const add = target && orders.placing
      ? '<g class="army-add" transform="translate(-17 -17)" aria-hidden="true"><circle r="12"/><path d="M-6 0H6M0-6V6"/></g>' : '';
    // Leave the token, building and troop count visible when WebGL replaces the soldier.
    const besidePirate = !fort && state.robber === site.id;
    const offset = besidePirate ? '24 -15' : '23 -2';
    const countOffset = fort ? '13 19' : besidePirate ? '13 8' : '0 26';
    const unitMark = owner == null || !count ? '' : `<g transform="translate(${offset})">
      <g data-piece="troop-${id}">
        <path class="troop-detail" d="M-5-13H5L4-7H6V-5H-6V-7H-4ZM-5 6H5V12H8V14H-8V12H-5Z"/>
        <path class="troop-face" d="M-4-5H4V0H-4ZM-4-12H4V-10H-4Z"/>
        <path class="troop-shell" d="M-4-1H4L8 1V6L5 5V9H-5V5L-8 6V1Z"/>
        <path class="troop-belts" d="M-4 0L4 6M4 0L-4 6"/>
        <path class="troop-musket" d="M7 10L11-13"/>
      </g>
      <g transform="translate(${countOffset})"><text class="army-count">${count}</text></g>
    </g>`;
    return `<g class="army-pin ${owner == null ? 'neutral' : 'seat-'+owner}${selected ? ' selected' : ''}${target ? ' available' : ''}"
      data-army="${id}" transform="translate(${coord(site)})" ${role} aria-label="${title}">
      <title>${title}</title>${border}${hit}${unitMark}${add}
      ${siege ? '<text class="army-count" x="-15" y="-9">⚔</text>' : ''}</g>`;
  }
  const tiles = board.tiles.map(({id}) => {
    const army = m.tiles[id];
    return army || sites.has('t'+id) || orders?.to === 't'+id
      ? marker('t'+id, army?.owner, army?.count ?? 0) : '';
  });
  const forts = state.buildings.map((b,id) => b ? marker('v'+id,b.owner,m.garrisons[id],m.sieges[id]) : '');
  const route = orders?.to && (orders.from[0] === 't' || orders.to[0] === 't')
    ? `<path class="army-route" d="M${coord(position(orders.from))}L${coord(position(orders.to))}"/>` : '';
  const placing = orders?.placing && sites.size ? ' ac-placing' : '';
  return `<g class="army-layer${placing}">${tiles.join('')}${forts.join('')}${route}</g>`;
}

export function renderIsland(board, state, { lang = 'en', viewer = null, kind = null, targets = [], orders = null } = {}) {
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
  const shore = [];
  const tiles = (board.tiles || []).filter(t => numericId(t.id)).map(tile => {
    const pts = (tile.vertices || []).map(id => vertexById.get(id)).filter(Boolean);
    if (pts.length < 6) return '';
    const poly = pts.map(coord).join(' '), center = tileCenter(tile), resource = Object.hasOwn(RESOURCE, tile.resource) ? tile.resource : 'desert';
    const name = RESOURCE[resource][lang === 'es' ? 'es' : 'en'];
    const target = selectable('tile', tile.id, `${name}${tile.number ? `, ${tile.number}` : ''}`);
    const isRobber = state?.robber === tile.id;
    const token = tile.number ? `<g class="number-token${tile.number === 6 || tile.number === 8 ? ' number-hot' : ''}" transform="translate(${fmt(center.x)} ${fmt(center.y - 16)})" aria-hidden="true">
      ${joinery('counter', 0, 0, 38)}<text y="4.4">${esc(tile.number)}</text><g class="number-pips" transform="translate(0 9)">${pips(Number(tile.number))}</g></g>` : '';
    const y = center.y + (tile.number ? 16 : 0);
    const size = tile.number ? (isRobber ? 32 : 48) : (isRobber ? 50 : 72);
    const terrain = chartIcon(resource, center.x - (isRobber ? 14 : 0), y, size);
    const robber = isRobber
      ? `<g class="robber" data-piece="robber-${tile.id}" aria-label="${esc(w.robber)}">${chartIcon('robber', center.x + 15, y, tile.number ? 29 : 35)}</g>`
      : '';
    // Anchor the painted rim to the actual cell bounds, not to the map seed.
    // Extend the front below the rails to expose the cliff and waterline.
    const width = Math.max(...pts.map(p => p.x)) - Math.min(...pts.map(p => p.x));
    const height = Math.max(...pts.map(p => p.y)) - Math.min(...pts.map(p => p.y));
    shore.push({
      y: center.y,
      art: `<foreignObject class="tile-depth" x="${fmt(center.x - width * .59)}" y="${fmt(center.y - height * .66)}"
        width="${fmt(width * 1.2)}" height="${fmt(height * 1.72)}"><span></span></foreignObject>`,
    });
    return `<g class="tile tile-${resource}" data-tile-id="${tile.id}"><polygon points="${poly}" class="tile-ground"/>
      <foreignObject class="tile-art" aria-hidden="true" x="${fmt(center.x - width / 2)}" y="${fmt(center.y - height / 2)}"
        width="${fmt(width)}" height="${fmt(height)}"><span></span></foreignObject>
      <polygon points="${poly}" class="tile-etch"/>
      ${terrain}${token}${robber}${target ? `<polygon points="${poly}"${target}/>` : ''}</g>`;
  }).join('');
  const routeEdges = orders?.from?.startsWith('v') && orders.to?.startsWith('v')
    ? militaryRoadRoutes(board, state, Number(orders.from.slice(1))).get(Number(orders.to.slice(1)))
    : null;
  const roads = (board.edges || []).filter(e => numericId(e.id)).map(edge => {
    const a = vertexById.get(edge.a), b = vertexById.get(edge.b); if (!a || !b) return '';
    const owner = Array.isArray(state?.roads) ? state.roads[edge.id] : state?.roads?.[edge.id];
    const road = Number.isInteger(owner) && owner >= 0 && owner < 4 ? `<path d="M${coord(a)}L${coord(b)}" pathLength="1" class="piece-road seat-${owner}" data-piece="road-${edge.id}"/>` : '';
    const hit = selectable('edge', edge.id, `${w.road} ${edge.id}`);
    const dx = b.x - a.x, dy = b.y - a.y;
    const length = Math.hypot(dx, dy);
    // Keep the lit side up regardless of the order of the endpoints.
    const angle = (Math.atan2(dy, dx) * 180 / Math.PI + 270) % 180 - 90;
    const frame = `translate(${fmt((a.x + b.x) / 2)} ${fmt((a.y + b.y) / 2)}) rotate(${fmt(angle)})`;
    const rail = `<g transform="${frame}">${joinery('rail', 0, 0, length * 1.2)}</g>`;
    let target = '';
    if (hit) {
      // A stroked horizontal path has a zero-height box. Keep the selectable area
      // between the junctions equally wide in every direction.
      target = `<rect x="${fmt(-length * .35)}" y="-7" width="${fmt(length * .7)}" height="14" rx="5" transform="${frame}"${hit}/>`;
    }
    const highlight = routeEdges?.includes(edge.id) ? ' army-route' : '';
    return `<g class="edge${highlight}"><path d="M${coord(a)}L${coord(b)}" class="edge-ink"/>${rail}${road}${target}</g>`;
  }).join('');
  const buildings = vertices.map(v => {
    const building = Array.isArray(state?.buildings) ? state.buildings[v.id] : state?.buildings?.[v.id];
    let piece = '';
    if (building && Number.isInteger(building.owner) && building.owner >= 0 && building.owner < 4) {
      const city = building.kind === 'city';
      const type = city ? 'city' : 'settlement';
      const base = city ? '<rect x="-14" y="-14" width="28" height="28" rx="6"/>' : '<circle r="12"/>';
      piece = `<g class="piece piece-${type} seat-${building.owner}" transform="translate(${fmt(v.x)} ${fmt(v.y)})" aria-label="${w[type]}">
        <g data-piece="${type}-${v.id}">${base}${chartIcon(type, 0, 0, city ? 23 : 18)}</g></g>`;
    }
    const hit = selectable('vertex', v.id, `${building ? `${building.kind === 'city' ? w.city : w.settlement} ` : ''}${w.site} ${v.id}`);
    if (!hit && !piece) return joinery('joint', v.x, v.y, 13);
    const center = `cx="${fmt(v.x)}" cy="${fmt(v.y)}"`;
    const dot = hit && !building ? joinery('peg vertex-dot', v.x, v.y, 20) : '';
    const target = hit ? `<circle ${center} r="11"${hit}/>` : '';
    return `<g class="vertex">${dot}${piece}${target}</g>`;
  }).join('');
  const harbors = (board.ports || []).flatMap(port => {
    const edge = edgeById.get(port.edge);
    if (!edge) return [];
    const a = vertexById.get(edge.a), b = vertexById.get(edge.b);
    if (!a || !b) return [];
    const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
    const land = tileById.get((edge.tiles || [])[0]);
    const landCenter = land ? tileCenter(land) : { x: mx, y: my + 1 };
    const dx = mx - landCenter.x, dy = my - landCenter.y, distance = Math.hypot(dx, dy) || 1;
    const offshore = offset => ({ x: mx + dx / distance * offset, y: my + dy / distance * offset });
    return [{ port, a, b, offshore, center: offshore(34) }];
  });
  const ports = harbors.map(harbor => {
    const { port, a, b, center } = harbor;
    // Shorten both piers in a shared bay before the badges or rate tags collide.
    const neighbor = harbors.find(other => other !== harbor &&
      Math.hypot(center.x - other.center.x, center.y - other.center.y) < 38);
    const badge = neighbor ? harbor.offshore(21) : center;
    if (neighbor) {
      // Slide along the coast away from the other badge, leaving the rate above the rail.
      const dx = b.x - a.x, dy = b.y - a.y;
      const side = Math.sign((center.x - neighbor.center.x) * dx + (center.y - neighbor.center.y) * dy);
      const slide = side * .16;
      badge.x += dx * slide;
      badge.y += dy * slide - 4;
    }
    const piers = [a, b].map(site => {
      const building = state?.buildings?.[site.id];
      const owned = numericId(viewer) && building?.owner === viewer;
      const route = `M${coord(site)}L${coord(badge)}`;
      return {
        label: `${w.site} ${site.id}${owned ? ` (${w.yourAccess})` : ''}`,
        svg: `<g class="pier${owned ? ' is-owned' : ''}" data-pier-site="${site.id}">
          <path class="pier-base" d="${route}"/><path class="pier-deck" d="${route}"/>
        </g>
        <circle class="port-access" cx="${fmt(site.x)}" cy="${fmt(site.y)}" r="${building ? 18 : 8}"/>`
      };
    });
    const resource = Object.hasOwn(RESOURCE, port.resource) ? port.resource : null;
    const rate = resource ? '2:1' : '3:1';
    const title = esc(`${w.port} ${rate} ${resource ? RESOURCE[resource][lang === 'es' ? 'es' : 'en'] : w.generic}`);
    return `<g class="harbor">
      <g class="port-piers" aria-hidden="true">${piers.map(p => p.svg).join('')}</g>
      <g class="port" transform="translate(${fmt(badge.x)} ${fmt(badge.y)})" tabindex="0" role="img" aria-label="${title}, ${piers.map(p => p.label).join(', ')}">
        <title>${title}</title>
        <g${neighbor ? ' transform="scale(.88)"' : ''}><circle r="16"/>${joinery('counter', 0, -1, 42)}${chartIcon(resource || 'anchor', 0, -4, resource ? 25 : 19)}
        <rect class="port-tag" x="-15" y="8" width="30" height="13" rx="6"/><text class="port-rate" y="18.5">${rate}</text></g>
      </g></g>`;
  }).join('');
  return `<svg class="coast-chart" xmlns="http://www.w3.org/2000/svg" viewBox="${view}" role="group" aria-label="${esc(w.title)}" preserveAspectRatio="xMidYMid meet">
    <title>${esc(w.title)}</title><defs>
      <radialGradient id="tile-wash">
        <stop stop-color="var(--sand)" stop-opacity=".12"/>
        <stop offset=".72" stop-color="var(--sand)" stop-opacity=".06"/>
        <stop offset="1" stop-color="var(--ink)" stop-opacity=".18"/>
      </radialGradient>
    </defs>
    <g class="shore" aria-hidden="true">${shore.sort((a,b) => a.y - b.y).map(s => s.art).join('')}</g>
    <g class="board-tiles">${tiles}</g><g class="board-ports">${ports}</g>
    <g class="board-edges">${roads}</g><g class="board-vertices">${buildings}</g>
    ${armyLayer(board, state, orders, lang === 'es' ? 'es' : 'en')}
  </svg>`;
}
