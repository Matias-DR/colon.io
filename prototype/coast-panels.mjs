import { RESOURCES, BUILD_COSTS } from './coast-shared.mjs';
import { icon, label, seat, seatMarks, die, escapeText as esc } from './coast-ui-kit.mjs';
import { button, buttonLink, card } from './ui/primitives.jsx';

const dict = lang => (en, es) => lang === 'es' ? es : en;
const points = (n,t) => t(n===1?'point':'points',n===1?'punto':'puntos');
const variantFor = style => style.includes('ac-primary') || style.includes('ac-new') ? 'default' : style.includes('ac-alt') || style.includes('ac-build') || style.includes('ac-card') ? 'secondary' : 'ghost';
const btn = (key, text, style = '', attrs = {}) => button(text, {
  'data-ui': key, class: style, variant: variantFor(style), ...attrs,
});

export function shell(lang, onlineCount = 0, showPrivateLink = false) {
  const t=dict(lang);
  return `<header class="ac-top"><div class="ac-width ac-bar">
    <a class="ac-brand" href="?lang=${lang}">${icon('rose',31)}<strong>RISKON</strong></a>
    <nav aria-label="${t('Table controls','Controles de mesa')}">${btn('rules',icon('book',17)+t('Rules','Reglas'),'ac-nav') }
    ${btn('language',lang==='es'?'EN':'ES','ac-nav ac-lang',{'aria-label':lang==='es'?'English':'Español'})}
    ${showPrivateLink ? buttonLink(icon('crew',19)+t('Private multiplayer','Multijugador privado'), {
      href:'/online?lang='+lang, class:'ac-new ac-private-link', variant:'default',
    }) : ''}
    ${btn('new',icon('islands',19)+(onlineCount?t('Leave room','Salir de la sala'):t('New island','Nueva isla')),'ac-new')}</nav></div></header>
    <main class="ac-width ac-main"><h1 class="ac-intro">${t('Amber Coast','Costa Ámbar')}</h1>
      ${onlineCount?'<div id="coast-network" class="action-feedback" role="status" aria-atomic="true"></div>':''}
      <div class="ac-layout"><section class="ac-left" aria-label="${t('Island and hand','Isla y mano')}">
        <div class="ac-chartpane"><div class="ac-charthead">
          <div class="ac-seed-help">
            ${btn('seed',icon('question',18),'', {size:'icon', 'aria-label':t('Island seed','Semilla de la isla'), 'aria-describedby':'coast-seed'})}
            <span id="coast-seed" role="tooltip" hidden></span>
          </div>
          <span class="ac-zoom" aria-label="Zoom">${btn('zoom-out','−','',{'aria-label':t('Zoom out','Alejar mapa')})}${btn('zoom-in','+','',{'aria-label':t('Zoom in','Acercar mapa')})}</span></div>
          <div class="ac-mapwrap"><div class="ac-compass" aria-hidden="true"><span>N</span>${icon('rose',39)}</div><div id="coast-map"></div></div>
        </div>
        <section class="ac-hand-region" aria-label="${t('Resources','Recursos')}">${card(`<h2>${t('Your resources','Tus recursos')}</h2><div id="coast-hand"></div>`, { class:'ac-hand' })}</section>
      </section>
      <aside class="ac-side"><section class="ac-command-region" aria-label="${t('Turn desk','Puesto de mando')}">${card('<div id="coast-command"></div>', { class:'ac-command' })}</section>
        <section class="ac-players-region" aria-label="${t('Standings','Clasificación')}">${card(`<h2>${t('At the table','En la mesa')}</h2><ol id="coast-seats"></ol>`, { class:'ac-players' })}</section>
      </aside></div>
    </main>
    <div id="coast-dialog-host"></div>
    <div class="ac-vh" role="status" aria-live="polite" aria-atomic="true" id="coast-live"></div>`;
}

export function journalPanel(lang) {
  const title=dict(lang)('Voyage log','Bitácora');
  return `<section aria-label="${title}">${card(`<h2>${title}</h2><ol id="coast-log"></ol>`, { class:'ac-journal' })}</section>`;
}

export function drawInventory(s,lang,table = {}) {
  const { viewer = 0, online = false } = table;
  const t=dict(lang), cards=s.players[viewer].resources;
  return {
    hand: RESOURCES.map(r=>`<div class="ac-resource ac-${r}" data-resource="${r}"><span class="ac-resource-art">${icon(r,37)}</span><span>${label(r,lang)}</span><b>${cards[r]}</b></div>`).join(''),
    seats: s.players.map(p=>`<li class="ac-seat s${p.id} ${s.actor===p.id?'is-active':''}"><span class="ac-marker">${seatMarks[p.id]}</span><div><strong>${esc(seat(p.id,lang,table))}</strong><small>${p.id===viewer?t('Your seat','Tu puesto'):online?t('Guest seat','Otro puesto'):t('Local rival','Rival local')}</small></div><span class="ac-seat-score">${p.id===viewer||(!online&&s.phase==='finished')?p.points:p.publicPoints}<small> / 10</small></span></li>`).join('')
  };
}

export const commandKind = {settlement:'vertex',city:'vertex',road:'edge',robber:'tile'};
function cost(type,lang) {
  return Object.entries(BUILD_COSTS[type]).map(([r,n])=>`<span class="ac-cost ac-${r}" title="${n} ${label(r,lang)}" aria-label="${n} ${label(r,lang)}">${icon(r,12)}${n}</span>`).join('');
}
export function modeFor(s,mode,viewer=0) {
  if(s.actor!==viewer) return null;
  return ({'setup-settlement':'settlement','setup-road':'road','free-road':'road',robber:'robber'})[s.phase] || (s.phase==='main'?mode:null);
}
export function commandPanel(match,legal,mode,lang,table = {}) {
  const { viewer=0, online=false } = table;
  const t=dict(lang), {state:s}=match, p=s.players[viewer], phase=s.phase;
  const playerName=id=>esc(seat(id,lang,table));
  const available=type=>legal.some(a=>a.type===type);
  let title=t('YOUR TURN','TU TURNO'),desc='',controls='';
  const make=(a,text,css='ac-primary')=>btn('act',text,css,{'data-index':legal.indexOf(a)});
  const mapMode=modeFor(s,mode,viewer),kind=commandKind[mapMode];
  const choices=kind?legal.filter(a=>a.type===mapMode):[];
  const instruction=body=>body?`<p class="ac-instruction">${body}</p>`:'';
  if(phase==='finished') {
    title=s.winner===viewer?t('You won the island!','¡La isla es tuya!'):t(playerName(s.winner)+' wins', 'Victoria de '+playerName(s.winner));
    const score=s.winnerPoints ?? s.players[s.winner].points;
    desc=t('Victory at','Victoria con')+' '+score+' '+points(score,t)+'.';
    controls=btn('new',icon('islands')+(online?t('Leave room','Salir de la sala'):t('Play another island','Jugar otra isla')),'ac-primary');
  } else if(s.actor!==viewer) {
    title=t('Turn: ','Turno de ')+playerName(s.actor);
    if(!online)controls=btn('advance',icon('bolt',17)+t('Advance rival','Avanzar rival'),'ac-alt');
  } else if(kind && choices.length) {
    const directions = {
      settlement: t('Select a junction on the chart to found a settlement.', 'Elige un cruce en la carta para fundar un poblado.'),
      city: t('Select a settlement to upgrade it to a city.', 'Elige un poblado para convertirlo en ciudad.'),
      road: t('Select a highlighted edge to lay a road.', 'Elige un tramo marcado para construir un camino.'),
      robber: t('Select another tile to move the robber.', 'Elige otro terreno para mover al ladrón.'),
    };
    desc=directions[mapMode];
    if(phase==='main') controls=btn('cancel',t('Back','Volver'),'ac-text');
  } else if(phase==='roll') {
    desc=t('Everyone collects from matching hexes. A seven wakes the robber.','Todos cobran de los terrenos que coincidan. Un siete activa al ladrón.');
    controls=make(legal.find(a=>a.type==='roll'), icon('dice')+t('Roll dice','Lanzar dados'));
  } else if(phase==='discard') {
    desc=t('A seven was rolled. Return cards until you have discarded half your original hand.','Salió un siete. Devuelve cartas hasta descartar la mitad de tu mano original.');
    controls=legal.map(a=>make(a,icon(a.resource)+label(a.resource,lang),'ac-alt')).join('');
  } else if(phase==='steal') {
    desc=t('Choose a rival to take one random card.','Elige un rival para robarle una carta al azar.');
    controls=legal.map(a=>make(a,playerName(a.player),'ac-alt')).join('');
  } else if(phase==='offer') {
    const o=s.offer, bundle=b=>RESOURCES.filter(r=>b[r]).map(r=>b[r]+' '+label(r,lang)).join(', ');
    desc=t('Trade offer from ','Oferta de ')+playerName(o.from)+'. '+t('You receive ','Recibes ')+bundle(o.give)+t('; you give ','; entregas ')+bundle(o.get)+'.';
    const accept=legal.find(a=>a.type==='accept');
    if(accept && RESOURCES.every(r=>p.resources[r]>=(o.get[r]||0)))controls+=make(accept,t('Accept offer','Aceptar oferta'));
    controls+=make(legal.find(a=>a.type==='decline'),t('Decline','Rechazar'),'ac-alt');
  } else if(phase==='main') {
    desc=t('Build or trade in any order before ending your turn.','Construye o negocia en el orden que prefieras antes de terminar.');
    controls=`<div class="ac-builds">${['road','settlement','city','buy'].map(type=>btn('build',icon(type==='buy'?'cards':type,18)+`<span>${label(type,lang)}</span><small>${cost(type,lang)}</small>`,'ac-build',{'data-build':type,disabled:!available(type)})).join('')}</div>
      <div class="ac-actions">${btn('trade',icon('trade',16)+t('Trade','Comerciar'),'ac-alt')}${make(legal.find(a=>a.type==='end'),t('End turn','Terminar turno')+' →')}</div>`;
  }
  if(s.actor===viewer && (phase==='roll'||phase==='main') && !mapMode) {
    controls+=Object.keys(p.development).filter(k=>p.development[k]>0).map(k=>btn('dev',icon('cards',15)+label(k,lang)+' ×'+p.development[k],'ac-card',{'data-card':k,disabled:!available(k)})).join('');
  }
  return {choices,kind,html:
    `<h2>${title}</h2>${instruction(desc)}
    ${s.dice?`<div class="ac-dice" aria-label="${t('Last roll','Última tirada')} ${s.dice.join(' + ')}">${die(s.dice[0])}${die(s.dice[1])}<span>${t('Last roll','Última tirada')} <b>${s.dice[0]+s.dice[1]}</b></span></div>`:''}
    ${controls?`<div class="ac-controlset">${controls}</div>`:''}`};
}

export function rulesContent(lang) {
  const t=dict(lang);
  return [
    [t('Found','Fundar'),t('Place two settlements, each with one adjoining road. The second round runs in reverse order. Your second settlement gives you starting supplies.','Coloca dos poblados con un camino cada uno. La segunda ronda va en orden inverso. Tu segundo poblado te da recursos iniciales.')],
    [t('Produce','Producir'),t('Two dice activate numbered tiles for everyone. A settlement earns one card; a city earns two. On seven, hands over seven discard half, and the robber blocks a tile and steals a card.','Dos dados activan los terrenos numerados para todos. Un poblado recibe una carta; una ciudad, dos. Con un siete, quien tenga más de siete descarta la mitad. El ladrón bloquea un terreno y puede robar una carta.')],
    [t('Trade and build','Negociar y construir'),t('Offer a rival a trade they may refuse, or exchange with the bank at 4:1. Ports improve that to 3:1 or 2:1. Roads follow your network. Leave at least one empty junction between settlements.','Ofrece un trato que el rival puede rechazar o cambia con el banco a 4:1. Un puerto ofrece 3:1 o 2:1. Extiende tus caminos y deja al menos un cruce vacío entre poblados.')],
    [t('Win','Ganar'),t('Reach 10 points on your turn. Settlements count 1, cities 2. The longest route (at least 5) and largest army (at least 3 knights) are worth 2 each. Development cards add tactics or hidden points.','Llega a 10 puntos en tu turno. Cada poblado vale 1 y cada ciudad, 2. La ruta más larga (mínimo 5) y el mayor ejército (mínimo 3 caballeros) valen 2 cada uno. Las cartas de desarrollo aportan acciones o puntos secretos.')],
  ].map(([h,b])=>`<h3>${esc(h)}</h3><p>${esc(b)}</p>`).join('');
}
