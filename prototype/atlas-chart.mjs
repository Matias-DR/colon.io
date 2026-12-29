import { atlasMap as map, atlasSeats as seats } from "./atlas-map.mjs";

const [width, height] = map.size;
const { districts, sites, routes } = map;
const point = (angle, radius) => [
  Math.round(width / 2 + Math.cos(angle) * radius * 1.38),
  Math.round(height / 2 + Math.sin(angle) * radius * 0.91),
];
const radial = (index) => (-150 + index * 60) * Math.PI / 180;
const coords = (points) => points.map((position) => position.join(" ")).join("L");
const shape = (points) => "M" + coords(points) + "Z";

function coast(radius, scale, phase = 0) {
  return shape(Array.from({ length: 144 }, (_, index) => {
    const a = index / 144 * 2 * Math.PI;
    const contours = 10 * Math.sin(7 * a + phase) + 5 * Math.sin(13 * a - phase) + 2 * Math.cos(31 * a);
    return point(a, radius + scale * contours);
  }));
}

const land = coast(345, 1) + coast(159, 0.65, 2);
const colors = ["var(--wood)", "var(--leaf)", "var(--ore)", "var(--sand)", "var(--wool)", "var(--brick)"];
const gates = Object.values(routes).filter(({ kind }) => kind === "gate");

function tokenPoint(site, seat) {
  const [x, y] = sites[site].point;
  return [x + (seats.indexOf(seat) - 1) * 24, y - 19];
}

export function mountAtlasChart(viewport, selectLeg) {
  viewport.innerHTML = `<svg class="atlas-chart" viewBox="0 0 ${width} ${height}" role="img" aria-labelledby="atlas-chart-name">
    <title id="atlas-chart-name"></title>
    <defs>
      <radialGradient id="atlas-water"><stop stop-color="var(--sea)"/><stop offset="100%" stop-color="var(--sea-deep)"/></radialGradient>
      <pattern id="atlas-soundings" width="28" height="28" patternUnits="userSpaceOnUse">
        <circle cx="5" cy="5" r="1" fill="var(--sand)" opacity=".22"/>
        <path d="M18 16h6m-3-3v6" stroke="var(--foam)" opacity=".14"/>
      </pattern>
      <pattern id="atlas-grid" width="38" height="44" patternUnits="userSpaceOnUse">
        <path d="M19 0 38 11v22L19 44 0 33V11ZM0 11v22m38-22v22" stroke="var(--ink)" stroke-width=".8" opacity=".26" fill="none"/>
      </pattern>
      <clipPath id="atlas-coast"><path d="${land}" clip-rule="evenodd"/></clipPath>
    </defs>
    <rect width="100%" height="100%" fill="url(#atlas-water)"/>
    <rect width="100%" height="100%" fill="url(#atlas-soundings)"/>
    <g class="atlas-isobaths" aria-hidden="true">
      ${[152, 140, 128, 363, 376].map((radius) => `<path d="${coast(radius, .6, 1)}"/>`).join("")}
    </g>
    <path class="atlas-coastline" d="${land}" fill-rule="evenodd"/>
    <g clip-path="url(#atlas-coast)">
      ${districts.map(({ id, index }) => {
        const center = radial(index);
        const rim = Array.from({ length: 10 }, (_, i) => point(center + (i - 4.5) * Math.PI / 27, 470));
        return `<path data-district="${id}" d="${shape([[width / 2, height / 2], ...rim])}" fill="${colors[index]}"/>`;
      }).join("")}
      <rect width="100%" height="100%" fill="url(#atlas-grid)"/>
      ${[188, 204, 283, 311, 331].map((radius) => `<path class="atlas-contour" d="${coast(radius, 1, 3)}"/>`).join("")}
    </g>
    <path class="atlas-coastline-shore" d="${land}"/>
    <g class="atlas-map-type" aria-hidden="true">
      <g transform="translate(60 81)" class="atlas-compass">
        <circle r="22"/><path d="M0-19 5 3 0 0-5 3Z" class="atlas-north"/>
        <path d="M0-21v42M-21 0h42" /><text y="-29" text-anchor="middle">N</text>
      </g>
      <g class="atlas-district-titles">
        ${districts.map(({ id, index }) => {
          const [x, y] = point(radial(index), 376);
          return `<text data-district-label="${id}" x="${x}" y="${y}" text-anchor="middle"></text>`;
        }).join("")}
      </g>
      <text class="atlas-basin-title" x="550" y="368" text-anchor="middle" data-basin></text>
      <path class="atlas-basin-divider" d="M498 381h104M549 381l1 3 1-3"/>
    </g>
    <g class="atlas-links">
      ${Object.values(routes).map((route) => `<path data-route-id="${route.id}" data-type="${route.type ?? "road"}"
        d="M${coords([sites[route.from].point, sites[route.to].point])}"/>`).join("")}
    </g>
    <path class="atlas-draft-line" d=""/>
    <g class="atlas-crossing-marks">
      ${gates.map(({ id, from, to }) => {
        const [a, b] = [sites[from].point, sites[to].point];
        return `<g data-gate="${id}" transform="translate(${(a[0] + b[0]) / 2} ${(a[1] + b[1]) / 2})">
          <circle r="10"/><text text-anchor="middle" y="4"></text></g>`;
      }).join("")}
    </g>
    <g class="atlas-sites">
      ${Object.values(sites).map(({ id, market, seat, point: [x, y] }) => `<g data-site="${id}"
        data-kind="${market ? "market" : seat ? "home" : "junction"}" transform="translate(${x} ${y})">
        <circle class="atlas-touch" r="20"/><circle class="atlas-choice-ring" r="13"/>
        ${market ? '<path class="atlas-site-dot" d="M0-10 10 0 0 10-10 0Z"/>' : `<circle class="atlas-site-dot" r="${seat ? 8 : 4.5}"/>`}
        ${market || seat ? '<text y="28" text-anchor="middle" class="atlas-site-name"></text>' : ""}
        </g>`).join("")}
    </g>
    <g class="atlas-caravans" aria-hidden="true">
      ${seats.map((seat) => `<g data-caravan="${seat}" data-seat="${seat}"><circle r="12"/><text y="4.5" text-anchor="middle">${seat}</text></g>`).join("")}
    </g>
  </svg>`;
  const svg = viewport.querySelector("svg");
  const find = (key) => Object.fromEntries([...svg.querySelectorAll("[data-" + key + "]")]
    .map((node) => [node.getAttribute("data-" + key), node]));
  const routeEls = find("route-id");
  const gateEls = find("gate");
  const siteEls = find("site");
  const tokens = find("caravan");
  const regionLabels = find("district-label");
  const draftLine = svg.querySelector(".atlas-draft-line");
  let choicesBySite = new Map();

  svg.addEventListener("click", (event) => {
    const site = event.target.closest("[data-site]")?.dataset.site;
    if (choicesBySite.has(site)) selectLeg(choicesBySite.get(site));
  });

  function update(state, draft) {
    choicesBySite = new Map(draft?.choices.map(({ route, to }) => [to, route.id]) ?? []);
    svg.dataset.tide = state?.tide ?? "Middle";
    draftLine.setAttribute("d", draft?.sites.length > 1 ? "M" + coords(draft.sites.map((id) => sites[id].point)) : "");
    for (const route of gates) {
      const owner = state?.owners[route.id] ?? route.owner;
      const closed = state?.tide === route.closedAt;
      routeEls[route.id].dataset.owner = gateEls[route.id].dataset.owner = owner;
      routeEls[route.id].dataset.closed = gateEls[route.id].dataset.closed = closed;
      gateEls[route.id].querySelector("text").textContent = closed ? "×" : owner;
    }
    for (const [id, node] of Object.entries(siteEls)) node.dataset.choice = choicesBySite.has(id);
    for (const [seat, token] of Object.entries(tokens)) {
      const id = state?.players[seat].site ?? map.homes[seat];
      const [x, y] = tokenPoint(id, seat);
      token.dataset.active = state?.active === seat;
      token.dataset.position = id;
      token.style.transform = `translate(${x}px, ${y}px)`;
    }
  }

  function setLanguage(language, title, basin) {
    svg.querySelector("title").textContent = title;
    svg.querySelector("[data-basin]").textContent = basin;
    for (const district of districts) regionLabels[district.id].textContent = district.name[language];
    for (const site of Object.values(sites)) {
      const label = siteEls[site.id].querySelector("text");
      if (label) label.textContent = site.name[language];
    }
  }

  function resize(factor, center = null) {
    const x = center ? center[0] / width : (viewport.scrollLeft + viewport.clientWidth / 2) / svg.clientWidth;
    const y = center ? center[1] / height : (viewport.scrollTop + viewport.clientHeight / 2) / svg.clientHeight;
    svg.style.width = `${factor * 100}%`;
    viewport.scrollTo(x * svg.clientWidth - viewport.clientWidth / 2, y * svg.clientHeight - viewport.clientHeight / 2);
  }

  function animateTravel(event) {
    if (event.type !== "travel" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const frames = event.sites.map((site) => {
      const [x, y] = tokenPoint(site, event.seat);
      return { transform: `translate(${x}px, ${y}px)` };
    });
    const token = tokens[event.seat];
    for (const animation of token.getAnimations()) animation.cancel();
    token.animate(frames, { duration: 260 * (frames.length - 1) });
  }

  return { update, setLanguage, resize, animateTravel };
}
