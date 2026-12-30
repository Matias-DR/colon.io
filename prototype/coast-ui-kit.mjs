export const escapeText = value => String(value).replace(/[&<>"']/g, ch =>
  ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[ch]);

// Row order in art/coast-icons.blend. The die is blank so the roll can supply its pips.
const sprites = [
  'wood', 'brick', 'sheep', 'wheat', 'ore',
  'road', 'settlement', 'city', 'cards', 'trade',
  'rose', 'book', 'crew', 'islands', 'question',
  'desert', 'bolt', 'flag', 'crown', 'dice',
];

function position(id) {
  const columns = 5, rows = sprites.length / columns;
  const index = sprites.indexOf(id);
  const cell = index < 0 ? sprites.indexOf('flag') : index;
  const x = (cell % columns) / (columns - 1);
  const y = Math.floor(cell / columns) / (rows - 1);
  return `${x * 100}% ${y * 100}%`;
}

export function icon(id, size = 20) {
  if (['road', 'settlement', 'city'].includes(id)) {
    return `<span aria-hidden="true" class="ac-icon ac-${id}" style="--ac-icon-size:${size}px"></span>`;
  }
  const style = `--ac-icon-size:${size}px; background-position:${position(id)}`;
  return `<span aria-hidden="true" class="ac-icon" style="${style}">${id === 'dice' ? pips(3) : ''}</span>`;
}

const labels = {
  wood:['Timber','Madera'],brick:['Brick','Ladrillo'],sheep:['Wool','Lana'],wheat:['Grain','Trigo'],ore:['Ore','Mineral'],desert:['Dunes','Dunas'],
  settlement:['Settlement','Poblado'],city:['City','Ciudad'],road:['Road','Camino'],buy:['Special','Especial'],
  knight:['Knight','Caballero'],'road-building':['Road building','Construcción de caminos'],plenty:['Year of plenty','Cosecha abundante'],
  monopoly:['Monopoly','Monopolio'],vp:['Victory point','Punto de victoria'],
};
export function label(id, lang) { return labels[id]?.[Number(lang==='es')] || id; }
export function seat(id, lang, table) {
  if (Number.isInteger(id) && id >= 0 && id < seatMarks.length) {
    if (table.nicknames?.[id]) return table.nicknames[id];
    if (id === table.viewer) return lang === 'es' ? 'Tú' : 'You';
    return (lang === 'es' ? 'Puesto ' : 'Seat ') + (id + 1);
  }
  return '—';
}
export const seatMarks = ['◆','●','▲','■'];

function pips(value) {
  const dots = {1:[4],2:[0,8],3:[0,4,8],4:[0,2,6,8],5:[0,2,4,6,8],6:[0,2,3,5,6,8]}[value] || [];
  return `<svg viewBox="0 0 30 30" focusable="false">${dots.map(i=>`<circle cx="${8+7*(i%3)}" cy="${8+7*Math.floor(i/3)}" r="2.3"/>`).join('')}</svg>`;
}

export function die(value) {
  return `<span class="ac-die" data-face="${value}" aria-hidden="true" style="background-position:${position('dice')}">${pips(value)}</span>`;
}

// As in the tide die, undoing a face's rotation brings its pips to the front.
const faceTurns = [[0,0], [0,90], [90,0], [-90,0], [0,-90], [0,180]];
const cube = faceTurns.map(([x,y], i) =>
  `<span class="ac-die-side" style="--turn:rotateX(${x}deg) rotateY(${y}deg)">${pips(i+1)}</span>`
).join('');

function faceUp(value, spin = 0) {
  const [x,y] = faceTurns[value-1];
  return `rotateX(${-x-720*spin}deg) rotateY(${-y+360*spin}deg)`;
}

export function tossDice(result, origins) {
  const dice = [...result.querySelectorAll('.ac-die')];
  const landings = dice.map(el => el.getBoundingClientRect());
  dice.forEach((el, i) => {
    const {rect:from, size, face} = origins[i], to = landings[i];
    el.style.setProperty('--dx', (from.left + from.width/2 - to.left - to.width/2) + 'px');
    el.style.setProperty('--dy', (from.top + from.height/2 - to.top - to.height/2) + 'px');
    el.style.setProperty('--launch-scale', size / to.width);
    el.style.setProperty('--start-face', faceUp(face));
    el.style.setProperty('--release', faceUp(face, i ? -1 : 1));
    el.style.setProperty('--landing', faceUp(el.dataset.face));
    el.insertAdjacentHTML('beforeend', cube);
    el.classList.add('is-tossed');
    el.addEventListener('animationend', () => {
      el.classList.remove('is-tossed');
      el.querySelectorAll('.ac-die-side').forEach(face => face.remove());
    }, { once:true });
  });
}
