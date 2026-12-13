export const escapeText = value => String(value).replace(/[&<>"']/g, ch =>
  ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[ch]);

const paths = {
  crew: '<circle cx="9" cy="8" r="3.5"/><path d="M2 20v-1a7 6 0 0 1 14 0v1M16 5a3.5 3.5 0 0 1 0 6.5M18 14q4 1 4 6"/>',
  rose: '<path d="m12 1 2.1 7.9L22 6l-5 6 5 6-7.9-2.9L12 23l-2.1-7.9L2 18l5-6-5-6 7.9 2.9z"/><circle cx="12" cy="12" r="2.5"/>',
  wood: '<path d="m8 2-5 8h3l-4 6h5v5h2v-5h5l-4-6h3z"/><path d="m17 6-3 5h2l-3 5h3v4h2v-4h4l-3-5h2z"/>',
  brick: '<path d="m2 10 11-5 9 4-11 5zM2 10v5l9 5 11-6V9M11 14v6M7 8l10 4"/>',
  sheep: '<path d="M4 16a3 3 0 0 1-1-5 4 4 0 0 1 5-4 4 4 0 0 1 7 0 4 4 0 0 1 3 4l3 1-2 4h-3a7 7 0 0 1-5 2H6zM6 17v4m7-4v4m4-11 3-2"/>',
  wheat: '<path d="m5 21 13-17M9 16c-4 0-5-3-5-5 4 0 6 2 5 5zm3-4c-3-1-3-4-2-7 3 1 4 4 2 7zm3-4c-1-3 1-5 3-7 1 3 0 5-3 7zM9 17c4 1 7-1 8-4-4-1-7 1-8 4zm4-6c4 1 7-1 8-4-4 0-6 1-8 4z"/>',
  ore: '<path d="m2 17 5-9 5 2 2-6 6 4 2 10-10 3zM7 8l4 8 3-12m-3 12 9-8m-9 8 1 5"/>',
  desert: '<path d="m2 18 9-12 11 12zM7 12l4 1 3-3"/>',
  road: '<path d="m3 18 14-14 4 4L7 22zM7 17l2-2m2-2 2-2m2-2 2-2"/>',
  settlement: '<path d="m2 12 10-9 10 9M5 10v11h14V10m-10 11v-7h5v7"/>',
  city: '<path d="M2 21h20M4 21V10l5-4 5 4v11m0-7 3-3 3 3v7M7 10h3m-2 4v3m9-12v6"/>',
  cards: '<path d="m4 6 10-3 4 14-10 3zM17 6l4 1-3 14-8-2"/><path d="m8 11 3-3 3 3-3 3z"/>',
  trade: '<path d="M2 8h17m-5-5 5 5-5 5M22 16H5m5-5-5 5 5 5"/>',
  dice: '<rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="8" cy="8" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="16" cy="16" r="1"/>',
  flag: '<path d="M6 22V3m1 1c5-4 7 4 14 0l-2 5 2 3c-6 4-9-4-14 0"/>',
  book: '<path d="M12 6C9 4 5 3 2 4v14c3-1 7 0 10 2 3-2 7-3 10-2V4c-3-1-7 0-10 2zm0 0v14"/>',
  islands: '<path d="m2 16 6-7 4 4 4-9 6 12M2 19q3-2 6 0t6 0 6 0"/><circle cx="5" cy="5" r="2"/>',
  bolt: '<path d="M14 2 5 14h6l-1 8 9-13h-7z"/>',
  target: '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 1v5m0 12v5M1 12h5m12 0h5"/>',
  crown: '<path d="m2 7 5 4 5-7 5 7 5-4-3 12H5zM6 22h12"/>',
};
export function icon(id, size=20) {
  return `<svg aria-hidden="true" focusable="false" class="ac-icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">${paths[id] || paths.flag}</svg>`;
}

const labels = {
  wood:['Timber','Madera'],brick:['Brick','Ladrillo'],sheep:['Wool','Lana'],wheat:['Grain','Trigo'],ore:['Ore','Mineral'],desert:['Dunes','Dunas'],
  settlement:['Settlement','Poblado'],city:['City','Ciudad'],road:['Road','Camino'],buy:['Development card','Carta de desarrollo'],
  knight:['Knight','Caballero'],'road-building':['Road building','Construcción de caminos'],plenty:['Year of plenty','Cosecha abundante'],
  monopoly:['Monopoly','Monopolio'],vp:['Victory point','Punto de victoria'],
};
export function label(id, lang) { return labels[id]?.[Number(lang==='es')] || id; }
export function seat(id, lang, table) {
  if (table?.online && Number.isInteger(id) && id >= 0 && id < seatMarks.length) {
    if (id === table.viewer) return lang === 'es' ? 'Tú' : 'You';
    return (lang === 'es' ? 'Puesto ' : 'Seat ') + (id + 1);
  }
  return [lang==='es'?'Tú':'You','Alba','Bruno','Vega'][id] ?? '—';
}
export const seatMarks = ['◆','●','▲','■'];
export const total = obj => Object.values(obj).reduce((s,n)=>s+n,0);
export function die(value) {
  const dots = {1:[4],2:[0,8],3:[0,4,8],4:[0,2,6,8],5:[0,2,4,6,8],6:[0,2,3,5,6,8]}[value] || [];
  return `<svg class="ac-die" aria-hidden="true" viewBox="0 0 30 30"><rect x="1" y="1" width="28" height="28" rx="6"/>${dots.map(i=>`<circle cx="${8+7*(i%3)}" cy="${8+7*Math.floor(i/3)}" r="2.1"/>`).join('')}</svg>`;
}
