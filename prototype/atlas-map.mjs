export const atlasSeats = Object.freeze(["A", "B", "C"]);
export const atlasTides = Object.freeze(["Low", "Middle", "High"]);

const districts = [
  ["amber", "Amber Reach", "Costa Ámbar", "A", "Amber Base", "Base Ámbar"],
  ["pine", "Pine March", "Marca del Pinar", null, "Timber Exchange", "Lonja de Madera"],
  ["storm", "Storm Cape", "Cabo Tormenta", "B", "Storm Base", "Base Tormenta"],
  ["salt", "Saltshore", "Costa Salina", null, "Salt Market", "Mercado de Sal"],
  ["reed", "Reed Delta", "Delta de Juncos", "C", "Reed Base", "Base del Delta"],
  ["stone", "Stone Bay", "Bahía de Piedra", null, "Stone Wharf", "Muelle de Piedra"],
].map(([id, en, es, seat, centerEn, centerEs], index) => Object.freeze({
  id, index, seat, name: Object.freeze([en, es]), center: Object.freeze([centerEn, centerEs]),
}));

// Each district has the same travel budget, but its own landmarks and compass bearing.
const sitesInDistrict = [
  ["inner", -72, 0, "Inlet", "Ensenada"],
  ["shorePrev", -44, -65, "Shoal", "Bajío"],
  ["outerPrev", 36, -73, "Bluff", "Peñasco"],
  ["rim", 80, 0, "High Road", "Camino Alto"],
  ["outerNext", 36, 73, "Lookout", "Mirador"],
  ["shoreNext", -44, 65, "Quay", "Embarcadero"],
  ["center", 0, 0],
];
const sites = {};
const routes = {};
const links = {};
const homes = {};
const markets = [];

const siteId = (district, role) => district.id + "-" + role;
for (const district of districts) {
  const bearing = (-150 + district.index * 60) * Math.PI / 180;
  const cos = Math.cos(bearing);
  const sin = Math.sin(bearing);
  for (const [role, radial, tangential, en, es] of sitesInDistrict) {
    const id = siteId(district, role);
    const center = role === "center";
    const point = [
      Math.round(550 + 1.38 * (cos * (245 + radial) - sin * tangential)),
      Math.round(370 + 0.91 * (sin * (245 + radial) + cos * tangential)),
    ];
    sites[id] = Object.freeze({ id, district: district.id, role, point: Object.freeze(point),
      name: center ? district.center : Object.freeze([en, es]),
      seat: center ? district.seat : null, market: center && !district.seat });
    links[id] = [];
    if (center && district.seat) homes[district.seat] = id;
    if (center && !district.seat) markets.push(id);
  }
}

function connect(id, from, to, crossing) {
  const route = Object.freeze({ id, from, to, kind: crossing ? "gate" : "road", ...crossing });
  routes[id] = route;
  links[from].push(route);
  links[to].push(route);
}

function crossing(kind, seat, offset) {
  const ownerIndex = atlasSeats.indexOf(seat);
  return { type: kind, owner: seat, closedAt: atlasTides[(ownerIndex + offset) % atlasTides.length] };
}

const ring = sitesInDistrict.slice(0, -1).map(([role]) => role);
for (const district of districts) {
  const { id, index, seat } = district;
  const here = (role) => siteId(district, role);
  const next = districts[(index + 1) % districts.length];
  for (const [leg, role] of ring.entries()) {
    connect(id + "-ring-" + leg, here(role), here(ring[(leg + 1) % ring.length]));
  }
  for (const role of ["inner", "rim"]) connect(id + "-spoke-" + role, here("center"), here(role));
  connect(id + "-shore-road", here("shoreNext"), siteId(next, "shorePrev"));
  connect(id + "-ridge-road", here("outerNext"), siteId(next, "outerPrev"));
  connect(id + "-causeway", here("inner"), siteId(next, "inner"), crossing("causeway", seat ?? next.seat, seat ? 0 : 1));
  if (!seat) {
    const port = districts[(index + 2) % districts.length];
    connect(id + "-ferry", here("inner"), siteId(port, "inner"), crossing("ferry", districts[index - 1].seat, 2));
  }
}

export const atlasMap = Object.freeze({
  id: "tidal-atlas-v1",
  size: Object.freeze([1100, 740]),
  districts: Object.freeze(districts),
  sites: Object.freeze(sites),
  routes: Object.freeze(routes),
  links: Object.freeze(Object.fromEntries(Object.entries(links).map(([id, edges]) => [id, Object.freeze(edges)]))),
  homes: Object.freeze(homes),
  markets: Object.freeze(markets),
  rules: Object.freeze({ stride: 2, rounds: 12, startCoins: 3, startStrength: 3, recruitStrength: 2, maxStrength: 6 }),
});
