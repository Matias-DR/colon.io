import './coast.css';
import './coast-chart.css';
import { RESOURCES, tradeRate, randomStream } from './coast-shared.mjs';
import { generateIsland } from './coast-map.mjs';
import { createMatch } from './coast-rules.mjs';
import { createPilot } from './coast-bot.mjs';
import { renderIsland } from './coast-chart.mjs';
import { shell, drawInventory, commandPanel, rulesContent } from './coast-panels.mjs';
import { escapeText as esc, icon, label, seat, seatMarks } from './coast-ui-kit.mjs';

const sessionKey = 'riskon.coast.v1.shapes';
const freshSeed = () => Array.from(crypto.getRandomValues(new Uint16Array(2)), n=>n.toString(36).toUpperCase().padStart(4,'0')).join('-');
function seenShapes() {
  try { return new Set(JSON.parse(sessionStorage.getItem(sessionKey) || '[]').filter(s=>typeof s==='string')); }
  catch { return new Set(); }
}
function describe(entry,lang,table) {
  const t=(en,es)=>lang==='es'?es:en;
  const {a,dice,income={},rate} = entry;
  const bankDetail=a.type==='bank'&&a.give?' · '+rate+' '+label(a.give,lang)+' → 1 '+label(a.get,lang):'';
  const labels={
    settlement:t('Founded a settlement','Fundación de un poblado'),city:t('Upgraded a settlement to a city','Mejora de poblado a ciudad'),
    road:t('Built a road','Construcción de un camino'),end:t('Ended the turn','Fin del turno'),
    buy:t('Drew a development card','Compra de una carta de desarrollo'),accept:t('Accepted the trade','Intercambio aceptado'),
    decline:t('Declined the trade','Intercambio rechazado'),robber:t('Moved the robber','Movimiento del ladrón'),
    discard:t('Discarded one card','Descarte de una carta'),steal:t('Stole a card from ','Robo de una carta a ')+seat(a.player,lang,table),
    offer:t('Offered a trade to ','Propuesta de intercambio a ')+seat(a.player,lang,table),
    bank:t('Traded with the bank','Cambio con el banco')+bankDetail,
  };
  if(a.type==='roll'){
    const gains=RESOURCES.filter(r=>income[r]>0).map(r=>'+'+income[r]+' '+label(r,lang)).join(', ');
    return t('Rolled ','Tirada: ')+dice.join(' + ')+' = '+(dice[0]+dice[1])+(gains?' · '+t('your hand: ','tu mano: ')+gains:'');
  }
  return labels[a.type] || t('Played: ','Carta jugada: ')+label(a.type,lang);
}

export function mountCoast({ network, lang: initialLanguage } = {}) {
  const query = new URLSearchParams(location.search);
  let lang=initialLanguage ?? (query.get('lang')==='es'?'es':query.get('lang')==='en'?'en':navigator.language.startsWith('es')?'es':'en');
  let board, match, pilot, mode, panel, legal, timer, tradeError='', journal=[], logLimit=6;
  let fast=false, suspended=false, zoom=1;
  let viewer=0, revision=-1, networkLocked=false, networkMessage='';
  const table={ viewer, online:Boolean(network) };
  const seen=network?null:seenShapes(), root=document.createElement('div');
  const t=(en,es)=>lang==='es'?es:en;
  const $=id=>document.getElementById(id);
  const dialog=()=>$('coast-dialog');
  root.id='amber-coast';
  document.documentElement.classList.add('ac-page');
  document.body.className='ac-body';
  document.body.replaceChildren(root);

  function frame() {
    document.documentElement.lang=lang;
    document.title=t('Amber Coast','Costa Ámbar')+' — Riskon.io';
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content','#142f31');
    const showPrivateLink=!network && Boolean(document.querySelector('meta[name="riskon-room-service"]'));
    root.innerHTML=shell(lang,network?match.state.players.length:0,showPrivateLink);
    dialog().addEventListener('close',()=>{suspended=false; schedule();});
    zoom=1; setZoom(1);
  }
  function setZoom(level) {
    const field=root.querySelector('.ac-mapwrap'),surface=$('coast-map');
    const cx=(field.scrollLeft+field.clientWidth/2)/Math.max(1,field.scrollWidth);
    const cy=(field.scrollTop+field.clientHeight/2)/Math.max(1,field.scrollHeight);
    zoom=Math.max(1,Math.min(2.5,level));
    surface.style.width=zoom*100+'%';surface.style.height=zoom*100+'%';
    field.scrollLeft=cx*field.scrollWidth-field.clientWidth/2;
    field.scrollTop=cy*field.scrollHeight-field.clientHeight/2;
    root.querySelector('[data-ui="zoom-out"]').disabled=zoom===1;
    root.querySelector('[data-ui="zoom-in"]').disabled=zoom===2.5;
  }
  function address() {
    if(network){network.changeLanguage(lang);return;}
    // file: documents have opaque origins in some browsers; the portable edition
    // remains a game, not a navigation. A user-supplied ?seed still works on load.
    if(location.protocol==='file:')return;
    const url=new URL(location.href);
    url.searchParams.set('seed', board.seed);
    url.searchParams.set('lang',lang);
    history.replaceState(null,'',url);
  }
  function start(pinned) {
    clearTimeout(timer);
    let candidate;
    if(pinned!=null) candidate=generateIsland(String(pinned).slice(0,70));
    else for(let i=0;i<128;i++) {
      const b=generateIsland(freshSeed());
      if(!seen.has(b.signature)){ candidate=b;break; }
    }
    // Never silently return a duplicate when a novel coastline was requested.
    if(!candidate){ $('coast-live').textContent=t('Could not find a new island. Try again.','No se encontró una isla nueva. Inténtalo otra vez.'); schedule();return; }
    board=candidate;seen.add(board.signature);
    try { sessionStorage.setItem(sessionKey,JSON.stringify([...seen])); } catch { /* The in-memory set still works. */ }
    match=createMatch(board,{players:4,random:randomStream('match/v1/'+board.seed)});
    pilot=createPilot(); mode=null; suspended=false; journal=[]; logLimit=6;
    frame();address();render();schedule();
  }
  function render() {
    const {state:s}=match;
    const focus=document.activeElement;
    const focusKey=focus?.closest?.('#coast-command, #coast-map') ?
      (focus.dataset.ui?['ui',focus.dataset.ui]:focus.dataset.kind?['kind',focus.dataset.kind,focus.dataset.id]:null):null;
    root.dataset.phase=s.phase;root.dataset.actor=s.actor;root.dataset.shape=board.signature;root.dataset.seed=board.seed;
    legal=s.actor===viewer?match.legalActions():[];
    const hint=!network && s.actor===viewer && ['setup-settlement','setup-road','free-road','robber'].includes(s.phase)?createPilot({offers:false})(match):null;
    panel=commandPanel(match,legal,mode,hint,lang,table);
    $('coast-map').innerHTML=renderIsland(board,s,{lang,kind:panel.kind || null,targets:panel.choices.map(a=>a[panel.kind]),hint:panel.hintId});
    $('coast-map-guide').textContent=panel.guide;
    $('coast-seed').textContent=t('SEED / ','SEMILLA / ')+board.seed;
    $('coast-command').innerHTML=panel.html;
    $('coast-round').textContent=s.phase.startsWith('setup')?t('Setup','Fundación'):t('Turn ','Turno ')+s.turnNumber;
    const inv=drawInventory(s,lang,table);
    $('coast-hand').innerHTML=inv.hand; $('coast-count').textContent=inv.count; $('coast-seats').innerHTML=inv.seats;
    $('coast-log').innerHTML=journal.length?journal.slice(-logLimit).reverse().map(e=>`<li class="s${e.actor}"><span class="ac-log-id">${String(e.number).padStart(2,'0')}</span><i>${seatMarks[e.actor]}</i><b>${seat(e.actor,lang,table)}</b><span>${esc(describe(e,lang,table))}</span></li>`).join('')+
      (journal.length>logLimit?`<li><button type="button" data-ui="more" class="ac-text">${t('Earlier moves','Jugadas anteriores')}</button></li>`:''):
      `<li class="ac-log-empty">${t('The island is ready. Your first settlement starts the log.','La isla está lista. Tu primer poblado abre la bitácora.')}</li>`;
    $('coast-speed')?.setAttribute('aria-pressed',String(fast));
    if(network) paintNetwork();
    if(focusKey && s.actor===viewer && !suspended && !networkLocked) {
      const candidate=focusKey[0]==='ui'?root.querySelector('[data-ui="'+CSS.escape(focusKey[1])+'"]:not(:disabled)'):
        $('coast-map').querySelector('[data-kind="'+CSS.escape(focusKey[1])+'"][data-id="'+CSS.escape(focusKey[2])+'"]');
      (candidate || $('coast-command').querySelector('button:not(:disabled)'))?.focus({preventScroll:true});
    }
  }
  function paintNetwork() {
    const status=$('coast-network');
    if(status.textContent!==networkMessage) status.textContent=networkMessage;
    $('coast-command').querySelector('.ac-controlset').toggleAttribute('inert',networkLocked);
  }
  function update(room,{locked,message}) {
    networkLocked=locked;
    networkMessage=message;
    if(revision===room.revision) { paintNetwork(); return; }
    const first=!board;
    if(first) board=generateIsland(room.match.seed);
    const lastEntry=journal.at(-1)?.number;
    revision=room.revision;
    table.viewer=viewer=room.seat;
    match={state:room.match.state, board, legalActions:()=>room.match.legal};
    journal=room.match.journal;
    mode=null;
    if(first) frame();
    else if(dialog().open && dialog().querySelector('form')) dialog().close();
    root.dataset.roomRevision=revision;
    render();
    const latest=journal.at(-1);
    if(latest && latest.number!==lastEntry) $('coast-live').textContent=seat(latest.actor,lang,table)+' · '+describe(latest,lang,table);
  }
  const canPlay=()=>match?.state.actor===viewer && !networkLocked;
  function play(a) {
    if(network) return a && canPlay()?network.move(a):Promise.resolve(false);
    if(!a) return false;
    const s=match.state,actor=s.actor,hand={...s.players[0].resources},ownBefore=a.type==='bank'?s.players[actor].resources[a.give]:0;
    if(!match.act(a)) return false;
    const entry={actor,a,number:journal.length+1,dice:match.state.dice?.slice()||[],rate:a.type==='bank'?ownBefore-s.players[actor].resources[a.give]:0,
      income:Object.fromEntries(RESOURCES.map(r=>[r,match.state.players[0].resources[r]-hand[r]]))};
    journal.push(entry);mode=null;
    render();$('coast-live').textContent=seat(actor,lang)+' · '+describe(entry,lang);
    schedule();return true;
  }
  function advance() {
    if(network) return;
    clearTimeout(timer);
    if(suspended||match.state.actor===0||match.state.phase==='finished') return;
    const action=pilot(match);
    if(!play(action)) {
      const fallback=match.legalActions().find(a=>['decline','end'].includes(a.type));
      if(!play(fallback)) $('coast-live').textContent=t('No legal rival move was found.','No se encontró una jugada legal para el rival.');
    }
  }
  function schedule() {
    if(network) return;
    clearTimeout(timer);
    if(!suspended && match?.state.actor!==0 && match?.state.phase!=='finished')
      timer=setTimeout(advance,fast?45:match.state.phase.startsWith('setup')?410:580);
  }
  function popup(title,html) {
    clearTimeout(timer);suspended=true;
    const d=dialog();
    d.innerHTML=`<header><span class="ac-kicker">RISKON / ${t('TABLE NOTES','CUADERNO DE MESA')}</span><button type="button" data-ui="close" aria-label="${t('Close','Cerrar')}">×</button></header><h2 id="coast-dialog-title">${title}</h2>${html}`;
    if(!d.open) d.showModal();
  }
  function trade() {
    const options=(selected)=>RESOURCES.map(r=>`<option value="${r}" ${r===selected?'selected':''}>${label(r,lang)}</option>`).join('');
    const me=match.state.players[viewer], off=legal.find(a=>a.type==='offer'), bank=legal.filter(a=>a.type==='bank');
    const usefulGive=RESOURCES.find(r=>me.resources[r]>0)||'wood', usefulGet=RESOURCES.find(r=>r!==usefulGive && !me.resources[r])||RESOURCES.find(r=>r!==usefulGive);
    popup(t('Trade','Comerciar'),`<p>${t('Send a voluntary offer. No cards move unless the rival accepts.','Envía una oferta. Las cartas solo cambian de mano si el rival acepta.')}</p>
      <form id="coast-offer"${network?' method="post"':''}><label>${t('Trade with','Negociar con')}<select name="partner">${match.state.players.filter(p=>p.id!==viewer).map(p=>`<option value="${p.id}">${seat(p.id,lang,table)}</option>`).join('')}</select></label>
      <table class="ac-trades"><thead><tr><th>${t('Resource','Recurso')}</th><th>${t('Give','Dar')}</th><th>${t('Ask','Pedir')}</th></tr></thead><tbody>
      ${RESOURCES.map(r=>`<tr><th scope="row">${icon(r,16)} ${label(r,lang)}</th><td><input type="number" min="0" max="${me.resources[r]}" step="1" value="${r===usefulGive && me.resources[r]?1:0}" name="give-${r}" aria-label="${t('Give ','Dar ')+label(r,lang)}"></td><td><input type="number" min="0" max="19" step="1" value="${r===usefulGet?1:0}" name="get-${r}" aria-label="${t('Ask ','Pedir ')+label(r,lang)}"></td></tr>`).join('')}</tbody></table>
      <div id="coast-trade-error" role="alert">${esc(tradeError)}</div><button class="ac-primary" type="submit" ${off||RESOURCES.some(r=>me.resources[r])?'':'disabled'}>${t('Send offer','Enviar oferta')}</button></form>
      <h3>${t('Bank & ports','Banco y puertos')}</h3><p>${t('4:1 normally; an owned port improves your rate.','Normalmente 4:1; un puerto propio mejora la tasa.')}</p>
      ${bank.length?`<form id="coast-bank"${network?' method="post"':''}><label>${t('Available exchanges','Cambios disponibles')}<select name="action">${bank.map(a=>`<option value="${legal.indexOf(a)}">${tradeRate(board,match.state.buildings,viewer,a.give)} ${label(a.give,lang)} → 1 ${label(a.get,lang)}</option>`).join('')}</select></label><button class="ac-alt">${t('Make exchange','Cambiar')}</button></form>`:
      `<p class="ac-muted">${t('No bank exchanges available with your current hand.','Tu mano todavía no alcanza para cambiar con el banco.')}</p>`}`);
  }
  function card(kind) {
    const choices=legal.filter(a=>a.type===kind);
    if(!choices.length)return;
    if(choices.length===1 && !['plenty','monopoly'].includes(kind)){play(choices[0]);return;}
    popup(label(kind,lang),`<form id="coast-card"${network?' method="post"':''}><label>${t('Choose resources','Elige recursos')}<select name="action">${choices.map(a=>`<option value="${legal.indexOf(a)}">${a.first?label(a.first,lang)+' + '+label(a.second,lang):label(a.resource||a.type,lang)}</option>`).join('')}</select></label><button class="ac-primary">${t('Play card','Jugar carta')}</button></form>`);
  }
  function pick(id) { return play(panel.choices.find(a=>a[panel.kind]===Number(id))); }
  root.addEventListener('click',event=>{
    const target=event.target.closest?.('[data-ui], #coast-map [data-kind][data-id]');
    if(!target)return;
    if(!target.dataset.ui){
      if(!suspended && target.dataset.kind===panel.kind && canPlay())pick(target.dataset.id);
      return;
    }
    const ui=target.dataset.ui;
    if(ui==='new'){
      if(!network) start();
      else popup(t('Leave the private room?','¿Salir de la sala privada?'),
        `<p>${t('This closes the room for everyone. Close the tab instead if you want to come back.', 'Esto cierra la sala para todos. Cierra la pestaña si quieres volver más tarde.')}</p>
        <button type="button" class="ac-alt" data-ui="leave-room">${t('Leave and close room','Salir y cerrar la sala')}</button>`);
      return;
    }
    if(ui==='leave-room'){dialog().close();void network.leave();return;}
    if(ui==='zoom-in'||ui==='zoom-out'){setZoom(zoom+(ui==='zoom-in'?.5:-.5));return;}
    if(ui==='language'){lang=lang==='es'?'en':'es';frame();address();render();schedule();return;}
    if(ui==='rules'){popup(t('How to play','Cómo se juega'),rulesContent(lang));return;}
    if(ui==='close'){dialog().close();return;}
    if(ui==='speed'){fast=!fast;target.setAttribute('aria-pressed',String(fast));schedule();return;}
    if(ui==='advance'){advance();return;}
    if(ui==='more'){logLimit+=12;render();return;}
    if(!canPlay()||suspended)return;
    if(ui==='suggest')pick(panel.hintId);
    else if(ui==='site')pick($('coast-site').value);
    else if(ui==='act')play(legal[Number(target.dataset.index)]);
    else if(ui==='cancel'){mode=null;render();}
    else if(ui==='build'){const type=target.dataset.build;if(type==='buy')play(legal.find(a=>a.type==='buy'));else{ mode=type;render();}}
    else if(ui==='trade'){tradeError='';trade();}
    else if(ui==='dev')card(target.dataset.card);
  });
  root.addEventListener('keydown',e=>{
    const site=e.target.closest?.('#coast-map [data-kind][data-id]');
    if(site && ['Enter',' '].includes(e.key)){e.preventDefault();if(canPlay() && !suspended && site.dataset.kind===panel.kind)pick(site.dataset.id);}
  });
  root.addEventListener('submit',e=>{
    const form=e.target; if(!form.matches('#coast-offer,#coast-bank,#coast-card'))return;
    e.preventDefault();
    if(!canPlay())return;
    const data=new FormData(form);
    let a=legal[Number(data.get('action'))];
    if(form.id==='coast-offer'){
      const bundle=k=>Object.fromEntries(RESOURCES.map(r=>[r,Number(data.get(k+'-'+r))]).filter(([,v])=>v));
      a={type:'offer',player:Number(data.get('partner')),give:bundle('give'),get:bundle('get')};
    }
    const finish=ok=>{
      if(ok) dialog()?.close();
      else if($('coast-trade-error')) $('coast-trade-error').textContent=t('Offer something you own and ask for different resources.','Ofrece recursos que tengas y pide otros distintos.');
    };
    const result=play(a);
    if(network) void result.then(finish);
    else finish(result);
  });
  if(network) return {update};
  start(query.get('seed'));
}
