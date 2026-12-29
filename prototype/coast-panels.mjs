import { RESOURCES, BUILD_COSTS } from './coast-shared.mjs';
import { soundControls } from './coast-sound-controls.mjs';
import { icon, label, seat, seatMarks, die, escapeText as esc } from './coast-ui-kit.mjs';
import { DEFAULT_SETTINGS } from './coast-settings.mjs';
import { armySummary, orderPanel, troopIcon } from './coast-orders.mjs';
import { RECRUIT_COST, MUSTER_COST } from './coast-military.mjs';
import { button, card, checkIcon, rightSidebar, tradeActionIcon } from './ui/primitives.jsx';

const dict = lang => (en, es) => lang === 'es' ? es : en;
const points = (n,t) => t(n===1?'point':'points',n===1?'punto':'puntos');
const variantFor = style => style.includes('ac-new') ? 'outline' : style.includes('ac-primary') ? 'default' : style.includes('ac-alt') || style.includes('ac-build') || style.includes('ac-card') ? 'secondary' : 'ghost';
const btn = (key, text, style = '', attrs = {}) => button(text, {
  'data-ui': key, class: style, variant: variantFor(style), ...attrs,
});

function widgetHeading(t, name, target, title = `<h2>${name}</h2>`) {
  return `<div class="ac-widget-heading">${title}
    ${button('<span aria-hidden="true"></span>', {
      class:'ac-fold aria-expanded:not-hover:bg-transparent', variant:'ghost', size:'icon', 'aria-controls':target,
      'aria-label':t('Show or hide: ','Mostrar u ocultar: ')+name, 'aria-expanded':'true',
    })}</div>`;
}

export function shell(lang) {
  const t=dict(lang);
  const resetLayout=t('Reset layout','Restablecer distribución');
  const players = `<section class="ac-players-region ac-players" data-panel="players" aria-label="${t('Standings','Clasificación')}">
    ${widgetHeading(t,t('Players','Jugadores'),'coast-seats',`<div class="ac-turn-heading">
      <h2 id="coast-turn-title" aria-live="polite"></h2><div id="coast-turn-clock"></div>
    </div>`)}<ol id="coast-seats"></ol>
  </section>`;
  return `<header class="ac-bar ac-match-bar">
    <div class="ac-identity"><a class="ac-brand" href="?lang=${lang}">${icon('rose',36)}<strong>COLONYWAR</strong></a>
      <h1>${t('Amber Coast','Costa Ámbar')}</h1></div>
    <nav aria-label="${t('Table controls','Controles de mesa')}">${btn('rules',icon('book',17)+t('Rules','Reglas'),'ac-nav') }
    ${btn('new',icon('islands',19)+t('Leave room','Salir de la sala'),'ac-new')}</nav>
      <div class="ac-charthead">
          <div class="ac-seed-help">
            ${btn('seed',icon('question',18)+checkIcon(),'relative', {size:'icon', 'aria-label':t('Copy island seed','Copiar semilla de la isla'), 'aria-describedby':'coast-seed'})}
            <span id="coast-seed" role="tooltip" hidden></span>
          </div>
          ${soundControls(lang)}
          <span class="ac-zoom" role="group" aria-label="Zoom"></span>
          ${btn('reset-layout',`<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M4 4v6h6M4 10a8.5 8.5 0 1 1 1 7"/>
          </svg>`, '', {size:'icon', title:resetLayout, 'aria-label':resetLayout})}
          <div data-language-picker></div>
      </div>
    </header>
    <main class="ac-main">
      <div class="ac-mapwrap"><div id="coast-map"></div></div>
      <section class="ac-hand-region" data-panel="hand" aria-label="${t('Resources','Recursos')}">
        ${card(widgetHeading(t,t('Your resources','Tus recursos'),'coast-hand')+'<div id="coast-hand"></div>', { class:'ac-hand' })}
      </section>
      <div class="ac-side">
        <div id="coast-command"></div>
        ${rightSidebar(players, { class:'ac-sidebar', 'aria-label': t('Match','Partida') })}
        <div id="coast-callout" aria-live="polite"></div>
      </div>
    </main>
    <div id="coast-dialog-host"></div>
    <div class="ac-vh" role="status" aria-live="polite" aria-atomic="true" id="coast-live"></div>`;
}

export function journalPanel(lang) {
  const t=dict(lang), title=t('Voyage log','Bitácora');
  return `<section data-panel="log" aria-label="${title}">${card(widgetHeading(t,title,'coast-log')+'<ol id="coast-log"></ol>', { class:'ac-journal' })}</section>`;
}

function turnAction(s,mode,t) {
  switch (mode) {
    case 'settlement': return t('Place a settlement','Ubica un poblado');
    case 'road': return t('Place a road','Ubica un camino');
    case 'city': return t('Place a city','Ubica una ciudad');
    case 'robber': return t('Place the orc','Coloca al orco');
  }
  switch (s.phase) {
    case 'roll': return t('Roll the dice','Lanza los dados');
    case 'discard': {
      const n=s.discardRemaining;
      if (!n) return t('Discard cards','Descarta cartas');
      return n===1 ? t('Discard 1 card','Descarta 1 carta') : t(`Discard ${n} cards`,`Descarta ${n} cartas`);
    }
    case 'steal': return t('Choose whom to rob','Elige a quién robar');
    case 'offer': return t('Respond to the offer','Responde a la oferta');
    case 'main': return t('Build, trade or end turn','Construye, comercia o termina el turno');
  }
}

function handFace(art,name,count) {
  return `<span class="ac-resource-art">${art}</span><span>${name}</span><b>${count}</b>`;
}

function developmentCard(type,count,lang,enabled) {
  const t=dict(lang), name=label(type,lang);
  const caption={
    'road-building':t('Roads','Caminos'),
    plenty:t('Plenty','Cosecha'),
    vp:t('Victory','Victoria'),
  }[type] ?? name;
  const art='<span class="ac-icon" aria-hidden="true"></span>';
  return btn('dev',handFace(art,caption,count),'ac-resource ac-card',{
    'data-card':type, disabled:!enabled, title:name, 'aria-label':`${name}: ${count}`,
  });
}

function resourceHand(cards,lang,discarding) {
  const t=dict(lang);
  const row=RESOURCES.map(r=>{
    const face=handFace(icon(r,37),label(r,lang),cards[r]);
    if(!discarding) return `<div class="ac-resource ac-${r}" data-resource="${r}">${face}</div>`;
    return btn('discard-add',face,`ac-resource ac-${r}`,{'data-resource':r});
  }).join('');
  if(!discarding) return row;
  const undo=RESOURCES.map(r=>btn('discard-remove','',`ac-remove ac-${r}`,{
    'data-remove':r, variant:'outline',
  })).join('');
  return `${row}${undo}
    <div class="ac-discard">
      <span role="status">${t('Selected','Seleccionadas')} <strong></strong></span>
      ${btn('discard-confirm',t('Discard','Descartar'),'ac-primary',{disabled:true})}
    </div>`;
}

// Keep focus on the card between taps instead of redrawing the board.
export function showDiscard(hand,cards,selected,required,lang) {
  const t=dict(lang);
  const count=Object.values(selected).reduce((sum,n)=>sum+n,0);
  for(const r of RESOURCES) {
    const add=hand.querySelector(`[data-resource="${r}"]`);
    const remove=hand.querySelector(`[data-remove="${r}"]`);
    const n=selected[r] ?? 0;
    const name=label(r,lang);
    add.disabled=count>=required || n>=cards[r];
    add.toggleAttribute('data-selected',n>0);
    add.setAttribute('aria-label',t(`Add ${name}, ${cards[r]-n} available`,`Añadir ${name}, disponibles: ${cards[r]-n}`));
    add.querySelector('b').textContent=cards[r]-n;
    remove.disabled=!n;
    remove.textContent=n ? '− '+n : '−';
    remove.setAttribute('aria-label',t(`Remove ${name}, ${n} selected`,`Quitar ${name}, seleccionadas: ${n}`));
  }
  hand.querySelector('[role=status] strong').textContent=`${count} / ${required}`;
  hand.querySelector('[data-ui=discard-confirm]').disabled=count!==required;
}

export function drawInventory(s,lang,table = {},mode,discarding=false) {
  const { viewer = 0 } = table;
  const t=dict(lang), cards=s.players[viewer].resources;
  const actor=s.phase==='finished'?null:s.actor;
  let turnTitle=t('At the table','En la mesa');
  if(actor!==null) {
    const name=seat(actor,lang,table);
    turnTitle=actor===viewer?turnAction(s,modeFor(s,mode,viewer),t):t(`${name}’s turn`,`Turno de ${name}`);
  }
  if(s.offer?.from===viewer) {
    turnTitle=s.offer.replies?.includes('accepted') ? t('Choose a trade','Elige un intercambio') : t('Waiting for replies','Esperando respuestas');
  } else if(s.offer?.replies?.[viewer]==='pending') {
    turnTitle=t('Respond to the offer','Responde a la oferta');
  }
  return {
    turnTitle,
    hand: resourceHand(cards,lang,discarding),
    seats: s.players.map(p=>{
      const current=actor===p.id;
      const role=s.military ? armySummary(s,p.id,t) : p.id===viewer?t('Your seat','Tu puesto'):t('Guest seat','Otro puesto');
      const score=p.id===viewer?p.points:p.publicPoints;
      const player=card(`<span class="ac-marker">${seatMarks[p.id]}</span>
        <div><strong>${esc(seat(p.id,lang,table))}</strong><small${s.military?' class="ac-force"':''}>${role}</small></div>
        <span class="ac-seat-score">${score}<small> / ${(table.settings ?? DEFAULT_SETTINGS).victoryPoints}</small></span>`, { class:'ac-seat ring-0' });
      return `<li class="s${p.id}"${current?' aria-current="true"':''}>${player}</li>`;
    }).join('')
  };
}

export const commandKind = {settlement:'vertex',city:'vertex',road:'edge',robber:'tile'};
function cost(resources,lang) {
  return Object.entries(resources).map(([r,n])=>`<span class="ac-cost ac-${r}" title="${n} ${label(r,lang)}" aria-label="${n} ${label(r,lang)}">${icon(r,18)}${n}</span>`).join('');
}
export function modeFor(s,mode,viewer=0) {
  if(s.actor!==viewer) return null;
  return ({'setup-settlement':'settlement','setup-road':'road','free-road':'road',robber:'robber'})[s.phase] || (s.phase==='main'?mode:null);
}

function rollResult(dice, name, lang) {
  if(!dice) return '';
  const [first,second]=dice;
  const description=name+' · '+dict(lang)('Roll','Tirada');
  return `<span id="coast-result" role="img" aria-label="${description}: ${first} + ${second} = ${first+second}">
    ${die(first)}${die(second)}<b>${first+second}</b>
  </span>`;
}

function tradeCallout({ offer, players }, table, lang, legal, result) {
  const t=dict(lang);
  const { viewer=0 }=table;
  const playerName=id=>seat(id,lang,table);
  const mine=offer.from===viewer;
  const action=(type,text,player)=>{
    const index=legal.findIndex(a=>a.type===type && a.player===player);
    if(index<0)return '';
    const name=player===undefined?text:text+': '+playerName(player);
    return btn('act',tradeActionIcon(type),'ac-trade-action', {
      variant: type==='accept' || type==='confirm' ? 'default' : 'outline',
      'data-index':index, 'data-trade-action':type, 'aria-label':name, title:name,
    });
  };
  const status={
    pending:t('Waiting','Pendiente'), accepted:t('Waiting for confirmation','Esperando confirmación'),
    declined:t('Declined','Rechazada'), passed:t('Passed','Sin intercambio'),
  };
  let replies='', actions='';
  if(mine) {
    replies=(offer.replies || []).map((reply,id)=>{
      if(!reply)return '';
      const choice=reply==='accepted'
        ? action('confirm',t('Confirm','Confirmar'),id)+action('pass',t('Pass','Pasar'),id)
        : `<small>${status[reply]}</small>`;
      return `<div class="ac-reply s${id}"><bdi>${esc(playerName(id))}</bdi>${choice}</div>`;
    }).join('');
    actions=action('cancel',t('Withdraw offer','Retirar oferta'));
  } else {
    actions=action('accept',t('Accept offer','Aceptar oferta'))+
      action('decline',t('Decline','Rechazar'));
    if(!actions)replies=`<p class="ac-reply-status">${status[offer.replies[viewer]]}</p>`;
    else if(!legal.some(a=>a.type==='accept'))replies=`<p class="ac-reply-status">${t('Not enough resources','No tienes suficientes recursos')}</p>`;
  }
  const bundle=(heading, cards, stock)=>`<div class="ac-bundle">
    <span>${heading}</span>
    ${RESOURCES.filter(r=>cards[r]).map(r=>`<div class="ac-lot ac-${r}"${stock && stock[r]<cards[r]?' data-short':''}>
      ${icon(r,26)}<b>${cards[r]}</b> ${label(r,lang)}
    </div>`).join('')}
  </div>`;
  return `<div id="coast-incoming" class="ac-seat-note s${offer.from}" data-from="${offer.from}">
    <strong class="ac-trader"><i aria-hidden="true">${seatMarks[offer.from]}</i><bdi>${esc(playerName(offer.from))}</bdi>${result}</strong>
    <div class="ac-terms">
      ${bundle(mine?t('You give','Entregas'):t('You receive','Recibes'),offer.give)}
      ${icon('trade',22)}
      ${bundle(mine?t('You ask for','Pides'):t('You give','Entregas'),offer.get,mine?null:players[viewer].resources)}
    </div>
    ${replies}
    ${actions?`<div class="ac-actions">${actions}</div>`:''}
  </div>`;
}

export function commandPanel(match,legal,mode,lang,table = {},selection = null) {
  const { viewer=0 } = table;
  const t=dict(lang), {state:s}=match, p=s.players[viewer];
  const phase=s.actor===viewer || s.phase==='finished' ? s.phase : null;
  const playerName=id=>esc(seat(id,lang,table));
  const available=type=>legal.some(a=>a.type===type);
  let title='',details='',controls='',callout='';
  const result=rollResult(s.dice,playerName(s.turn),lang);
  if(result) callout=`<div class="ac-seat-note s${s.turn}" data-from="${s.turn}">${result}</div>`;
  const make=(a,text,css='ac-primary')=>btn('act',text,css,{'data-index':legal.indexOf(a)});
  const mapMode=modeFor(s,mode,viewer),kind=commandKind[mapMode];
  const choices=kind?legal.filter(a=>a.type===mapMode):[];
  const army = s.military && !kind && (phase==='main'||phase==='roll')
    ? orderPanel(s,legal,selection,lang,t,btn) : null;
  if (army?.html != null) return {choices:[],html:army.html,callout,specials:'',orders:army};
  if(phase==='finished') {
    title=s.winner===viewer?t('You won the island!','¡La isla es tuya!'):t(playerName(s.winner)+' wins', 'Victoria de '+playerName(s.winner));
    const score=s.winnerPoints ?? s.players[s.winner].points;
    details=t('Victory at','Victoria con')+' '+score+' '+points(score,t)+'.';
    controls=btn('new',icon('islands')+t('Leave room','Salir de la sala'),'ac-new');
  } else if(kind && choices.length) {
    if(phase==='main') controls=`<div class="ac-actions">${btn('cancel',t('Back','Volver'),'ac-alt')}</div>`;
  } else if(phase==='roll') {
    controls=make(legal.find(a=>a.type==='roll'), die(3)+die(5)+`<span class="ac-vh">${t('Roll dice','Lanzar dados')}</span>`, 'ac-roll');
  } else if(phase==='steal') {
    controls=`<div class="ac-actions ac-robber-targets">${legal.map(a=>make(a,playerName(a.player),'ac-alt')).join('')}</div>`;
  } else if(s.offer) {
    callout=tradeCallout(s,table,lang,legal,result);
  } else if(phase==='main') {
    const builds=['road','settlement','city','buy'].map(type=>btn('build',
      icon(type==='buy'?'cards':type,37)+`<span>${label(type,lang)}</span><small>${cost(BUILD_COSTS[type],lang)}</small>`,
      'ac-build',{'data-build':type,disabled:!available(type)}));
    if (army) {
      const recruit=available('recruit'), muster=available('muster');
      const price=!recruit && muster ? MUSTER_COST : RECRUIT_COST;
      builds.push(btn('recruit',troopIcon(37)+`<span>${t('Recruit','Reclutar')}</span><small>${cost(price,lang)}</small>`,
        'ac-build',{'data-build':'recruit',disabled:!recruit && !muster}));
    }
    controls=`<div class="ac-builds">${builds.join('')}</div>
      <div class="ac-actions">
        ${btn('trade',icon('trade',16)+`<span class="truncate">${t('Trade','Comerciar')}</span>`,'ac-alt',{disabled:!available('offer') && !available('bank')})}
        ${army?.launcher ?? ''}
        ${make(legal.find(a=>a.type==='end'),`<span class="truncate">${t('End turn','Terminar turno')} →</span>`)}
      </div>`;
  }
  let specials='';
  if((phase==='roll'||phase==='main') && !mapMode) {
    const cards=Object.keys(p.development).filter(k=>p.development[k]>0);
    if(cards.length) specials=`<div class="ac-specials">${cards.map(k=>
      developmentCard(k,p.development[k],lang,available(k))).join('')}</div>`;
  }
  const html=[
    title && `<h2>${title}</h2>`,
    details && `<p class="ac-turn-details">${details}</p>`,
    controls && `<div class="ac-controlset">${controls}</div>`,
  ].join('');
  return {choices,kind,html,callout,specials,orders:army?.placing ? army : undefined};
}

export function rulesContent(lang,settings = DEFAULT_SETTINGS) {
  const { turnSeconds, victoryPoints, discardLimit, playerTrades } = settings;
  const time = Math.floor(turnSeconds / 60) + ':' + String(turnSeconds % 60).padStart(2, '0');
  const t=dict(lang);
  return [
    ...settings.mode==='conquest' ? [
      [t('Conquest','Conquista'),t('Start with two troops per base. Before rolling, gain one free troop plus one per three territories (up to three). Select a highlighted base, swipe or use the arrows to choose a number and confirm. Roll to place any remaining troops automatically. After rolling, select Recruit and a highlighted base. Confirm two troops for grain and wool, or four in a city for two grain and ore. Capacity: six in a settlement, ten in a city or hex.',
        'Empiezas con dos tropas por base. Antes de tirar, recibes una tropa gratis más una por cada tres territorios (máximo tres). Elige una base resaltada, desliza el carrusel o usa las flechas para elegir la cantidad y confirma. Al tirar se reparten las tropas restantes. Después de tirar, pulsa Reclutar y elige una base resaltada. Confirma dos tropas por trigo y lana o cuatro en una ciudad por dos trigos y un mineral. Caben seis en un poblado y diez en una ciudad o terreno.')],
      [t('Orders','Órdenes'),t('Open Army and choose a base or army, then a highlighted destination. March twice per turn or replace one march with an attack. Move between neighboring hexes, adjacent bases and land, or between bases up to three connected roads apart. Leave one troop on land. Occupied land pays an extra card when it produces. Most territories (five or more) earns two points; ties favor the holder.',
        'Abre Ejército, elige una base o tropas y luego un destino resaltado. Haz dos marchas por turno o sustituye una por un ataque. Avanza a un terreno vecino, entre base y terreno contiguo o entre bases por hasta tres caminos propios. Deja una tropa en cada terreno. Al producir, el terreno ocupado paga una carta extra. Quien domine más terrenos (mínimo cinco) gana dos puntos y los conserva en caso de empate.')],
      [t('Battle','Combate'),t('Compare the highest dice in pairs (up to three vs two). The lower die loses one troop; ties favor defense. Repeat until one side falls. Siege from a hex adds two settlement or four city defenders. A successful siege reduces production by one until your next turn or loss of the source. The last base is safe.',
        'Compara los dados de mayor a menor por parejas (hasta tres contra dos). El menor pierde una tropa; en empate gana la defensa. Se repite hasta vencer. Al asediar desde un terreno, el poblado suma dos defensores y la ciudad cuatro. Un asedio exitoso reduce la producción en uno hasta tu siguiente turno o hasta perder el origen. La última base está protegida.')],
    ] : [],
    [t('Arrange the board','Organizar el tablero'),t('Table and map controls stay at the top. Players and the voyage log are on the right. Your resources stay in the bottom-left corner. Use the chevron to fold a panel. This browser remembers which panels you fold. Choose Reset layout next to the zoom controls to restore the defaults.','Los controles de la mesa y del mapa están arriba. Los jugadores y la bitácora están a la derecha. Tus recursos permanecen en la esquina inferior izquierda. Usa la flecha del panel para plegarlo. Este navegador recuerda qué paneles pliegas. Usa Restablecer distribución junto al zoom para volver a la distribución predeterminada.')],
    ['Zoom',t('Select the magnifying glass to adjust map zoom from 100% to 250% with the slider. This browser remembers your zoom and sound settings.','Selecciona la lupa y usa el deslizador para ajustar el zoom del mapa del 100 % al 250 %. Este navegador recuerda el zoom y la configuración de sonido.')],
    [t('Found','Fundar'),t('Place two settlements, each with one adjoining road. The second round runs in reverse order. Your second settlement gives you starting supplies.','Coloca dos poblados con un camino cada uno. La segunda ronda va en orden inverso. Tu segundo poblado te da recursos iniciales.')],
    [t('Turn clock','Tiempo del turno'),t(`Each turn lasts up to ${time}. A starting settlement and its road share that time. At zero, the game declines open offers, completes required moves and passes the turn.`,`Cada turno dura hasta ${time}. Cada poblado inicial y su camino comparten ese tiempo. Al llegar a cero, el juego rechaza las ofertas pendientes, completa las jugadas obligatorias y pasa el turno.`)],
    [t('Produce','Producir'),t(`Two dice activate numbered tiles for everyone. A settlement earns one card; a city earns two. On seven, hands over ${discardLimit} discard half, and the orc blocks a tile and can steal a card.`,`Dos dados activan los terrenos numerados para todos. Un poblado recibe una carta; una ciudad, dos. Con un siete, quien tenga más de ${discardLimit} descarta la mitad. El orco bloquea un terreno y puede robar una carta.`)],
    [t('Discard','Descartar'),t('In Your resources, tap a card to select one or its − button to take one back. Choose Discard when the count is complete.','En Tus recursos, toca una carta para seleccionarla o el botón − para quitarla de la selección. Cuando completes la cantidad, pulsa Descartar.')],
    [t('Trade and build','Negociar y construir'),playerTrades ? t('Tap cards to add and selected quantities to subtract. Offer to everyone, then confirm one acceptance, pass or withdraw. Only confirmation moves cards. The bank trades at 4:1 and ports at 3:1 or 2:1. Roads follow your network. Leave at least one empty junction between settlements.','Toca cartas para sumar y cantidades para restar. Ofrece a toda la mesa y confirma una respuesta, déjala pasar o retira la oferta. Solo se intercambian cartas al confirmar. El banco cambia a 4:1 y los puertos a 3:1 o 2:1. Extiende tus caminos y deja al menos un cruce vacío entre poblados.')
      : t('Player trades are off. Trade at the bank at 4:1 or at ports at 3:1 or 2:1. Roads follow your network. Leave at least one empty junction between settlements.','El comercio entre jugadores está desactivado. El banco cambia a 4:1 y los puertos a 3:1 o 2:1. Extiende tus caminos y deja al menos un cruce vacío entre poblados.')],
    [t('Win','Ganar'),t(`Reach ${victoryPoints} points on your turn. Settlements count 1, cities 2. The longest route (at least 5) and largest army (at least 3 knights) are worth 2 each. Choose Special for tactics or hidden points.`,`Llega a ${victoryPoints} puntos en tu turno. Cada poblado vale 1 y cada ciudad, 2. La ruta más larga (mínimo 5) y el mayor ejército (mínimo 3 caballeros) valen 2 cada uno. Elige Especial para obtener acciones o puntos secretos.`)],
  ].map(([h,b])=>`<h3>${esc(h)}</h3><p>${esc(b)}</p>`).join('');
}
