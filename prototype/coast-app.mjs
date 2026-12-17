import './coast.css';
import './coast-chart.css';
import { RESOURCES, randomStream } from './coast-shared.mjs';
import { generateIsland } from './coast-map.mjs';
import { createMatch } from './coast-rules.mjs';
import { createPilot } from './coast-bot.mjs';
import { renderIsland } from './coast-chart.mjs';
import { createCoastPan } from './coast-pan.mjs';
import { createHarvestFlights } from './coast-harvest.mjs';
import { createTurnClock } from './coast-turn-clock.jsx';
import { expireTurn, turnKey } from './coast-turn.mjs';
import { playSound, stopSounds } from './coast-audio.mjs';
import { matchSounds } from './coast-sound-events.mjs';
import { createCoastWidgets } from './coast-widgets.mjs';
import { coastLanguage } from './coast-language.mjs';
import { shell, journalPanel, drawInventory, commandPanel, rulesContent } from './coast-panels.mjs';
import { escapeText as esc, icon, label, seat, seatMarks, tossDice } from './coast-ui-kit.mjs';
import { button, label as uiLabel, nativeSelect, toasterHost } from './ui/primitives.jsx';
import { toast } from 'sonner';
import { createElement } from 'react';
import { TradeForm } from './coast-trade.jsx';
import { mountIslandMenu } from './coast-island-menu.jsx';
import { createGameDialog } from './ui/game-dialog.jsx';

const sessionKey = 'riskon.coast.v1.shapes';
const seedLimit = 70;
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
  let lang=initialLanguage ?? coastLanguage(query.get('lang'));
  let board, match, pilot, mode, panel, legal, timer, journal=[], logLimit=6;
  let suspended=false, zoom=1, pan;
  let viewer=0, revision=-1, networkLocked=false;
  const table={ viewer, online:Boolean(network) };
  const seen=network?null:seenShapes(), root=document.createElement('div');
  const t=(en,es)=>lang==='es'?es:en;
  const $=id=>document.getElementById(id);
  let gameDialog, tradeToast, islandMenu;
  root.id='amber-coast';
  document.documentElement.classList.add('ac-page');
  document.body.className='ac-body';
  document.body.replaceChildren(root, toasterHost());
  const widgets = createCoastWidgets(root);
  const flights = createHarvestFlights(root);
  const clock = createTurnClock(t, network ? null : finishExpiredTurn, () => {
    if(match.state.actor === viewer) playSound('warning');
  });

  function clearTradeError() {
    if (tradeToast) toast.dismiss(tradeToast);
    tradeToast = undefined;
  }

  function dismissSeed(event) {
    if(event.key==='Escape') hideSeed();
  }
  function hideSeed() {
    const tooltip=root.querySelector('#coast-seed');
    if(tooltip) tooltip.hidden=true;
    document.removeEventListener('keydown',dismissSeed);
  }
  function bindRoomSeed() {
    const help = root.querySelector('.ac-seed-help');
    const trigger = help.querySelector('button');
    const tooltip = $('coast-seed');
    tooltip.textContent=t('SEED / ','SEMILLA / ')+board.seed;
    const showSeed = () => {
      tooltip.hidden = false;
      tooltip.classList.toggle('ac-above', help.getBoundingClientRect().bottom + tooltip.offsetHeight > root.clientHeight);
      document.addEventListener('keydown',dismissSeed);
    };
    help.addEventListener('pointerenter', event => {
      if (event.pointerType === 'mouse') showSeed();
    });
    help.addEventListener('pointerleave', event => {
      if (event.pointerType === 'mouse' && !trigger.matches(':focus-visible')) hideSeed();
    });
    trigger.addEventListener('focus', showSeed);
    trigger.addEventListener('blur', hideSeed);
    trigger.addEventListener('click', () => {
      trigger.focus({preventScroll:true});
      showSeed();
    });
  }
  function frame() {
    islandMenu?.unmount();
    clock.unmount();
    hideSeed();
    document.documentElement.lang=lang;
    document.title=t('Amber Coast','Costa Ámbar')+' — Riskon.io';
    const showPrivateLink=!network && Boolean(document.querySelector('meta[name="riskon-room-service"]'));
    root.innerHTML=shell(lang,network?match.state.players.length:0,showPrivateLink);
    clock.mount($('coast-turn-clock'));
    if(network) bindRoomSeed();
    else islandMenu=mountIslandMenu($('coast-island-menu'),{lang,getSeed:()=>board.seed,seedLimit,start});
    widgets.newFrame();
    pan=createCoastPan(root.querySelector('.ac-mapwrap'),$('coast-map'));
    gameDialog=createGameDialog($('coast-dialog-host'), {
      id:'coast-dialog', className:'ac-game-dialog',
      onClose:()=>{ clearTradeError(); suspended=false; schedule(); },
    });
    setZoom(1);
  }
  function setZoom(level) {
    const field=root.querySelector('.ac-mapwrap'),surface=$('coast-map');
    const cx=(field.scrollLeft+field.clientWidth/2)/Math.max(1,field.scrollWidth);
    const cy=(field.scrollTop+field.clientHeight/2)/Math.max(1,field.scrollHeight);
    zoom=Math.max(1,Math.min(2.5,level));
    pan.reset(zoom);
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
    stopSounds();
    clock.reset();
    flights.clear();
    let candidate;
    if(pinned!=null) candidate=generateIsland(String(pinned).slice(0,seedLimit));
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
    if(!islandMenu) frame();
    else {
      // Reset the match without replacing the open menu or its focused control.
      root.querySelector('[data-widget=log]')?.remove();
      $('coast-live').textContent='';
      setZoom(1);
    }
    address();render();schedule();
  }
  function render(remaining) {
    const {state:s}=match;
    clock.sync(s,remaining);
    // Animate only the transition from this viewer's roll control to a confirmed result.
    const launch=s.dice && s.turn===viewer && root.querySelector('.ac-roll');
    const origins=launch && launch.offsetWidth
      ? [...launch.querySelectorAll('.ac-die')].map(die=>({
          rect:die.getBoundingClientRect(), size:die.offsetWidth, face:die.dataset.face,
        })) : null;
    const focus=document.activeElement;
    const focusKey=focus?.closest?.('#coast-command, #coast-map') ?
      (focus.dataset.ui?['ui',focus.dataset.ui]:focus.dataset.kind?['kind',focus.dataset.kind,focus.dataset.id]:null):null;
    root.dataset.phase=s.phase;root.dataset.actor=s.actor;root.dataset.shape=board.signature;root.dataset.seed=board.seed;
    legal=s.actor===viewer?match.legalActions():[];
    panel=commandPanel(match,legal,mode,lang,table);
    $('coast-map').innerHTML=renderIsland(board,s,{lang,viewer,kind:panel.kind || null,targets:panel.choices.map(a=>a[panel.kind])});
    $('coast-command').innerHTML=panel.html;
    const inv=drawInventory(s,lang,table);
    $('coast-turn-title').textContent=inv.turnTitle;
    $('coast-hand').innerHTML=inv.hand; $('coast-seats').innerHTML=inv.seats;
    widgets.showCallout(panel.callout);
    if(origins) tossDice($('coast-result'),origins);
    if(journal.length) {
      if(!$('coast-log')) {
        root.querySelector('.ac-main').insertAdjacentHTML('beforeend',journalPanel(lang));
        widgets.restore();
      }
      $('coast-log').innerHTML=journal.slice(-logLimit).reverse().map(e=>`<li class="s${e.actor}"><span class="ac-log-id">${String(e.number).padStart(2,'0')}</span><i>${seatMarks[e.actor]}</i><b>${esc(seat(e.actor,lang,table))}</b><span>${esc(describe(e,lang,table))}</span></li>`).join('')+
        (journal.length>logLimit?`<li>${button(t('Earlier moves','Jugadas anteriores'),{type:'button','data-ui':'more',class:'ac-text',variant:'ghost'})}</li>`:'');
    }
    if(network) paintNetwork();
    if(focusKey && s.actor===viewer && !suspended && !networkLocked) {
      const candidate=focusKey[0]==='ui'?root.querySelector('[data-ui="'+CSS.escape(focusKey[1])+'"]:not(:disabled)'):
        $('coast-map').querySelector('[data-kind="'+CSS.escape(focusKey[1])+'"][data-id="'+CSS.escape(focusKey[2])+'"]');
      (candidate || $('coast-command').querySelector('button:not(:disabled)'))?.focus({preventScroll:true});
    }
  }
  function paintNetwork() {
    $('coast-command').setAttribute('aria-busy',String(networkLocked));
    $('coast-command').querySelector('.ac-controlset')?.toggleAttribute('inert',networkLocked);
    $('coast-incoming')?.toggleAttribute('inert',networkLocked);
  }
  function feedback(entries,previousKey,harvest,quiet=false) {
    flights.show(harvest,lang);
    if(quiet) return;
    const sounds=matchSounds({entries,viewer,state:match.state,previousKey,harvested:harvest.length>0});
    for(const sound of sounds) playSound(sound.name,sound.delay);
  }
  function update(room,{locked,quiet}) {
    networkLocked=locked;
    if(revision===room.revision) {
      clock.sync(match.state,room.turnRemainingMs);
      paintNetwork();
      return;
    }
    const first=!board;
    const previousKey=turnKey(match?.state);
    if(first) board=generateIsland(room.match.seed);
    const lastEntry=journal.at(-1)?.number ?? 0;
    revision=room.revision;
    table.viewer=viewer=room.seat;
    table.nicknames=room.nicknames;
    match={state:room.match.state, board, legalActions:()=>room.match.legal};
    journal=room.match.journal;
    mode=null;
    if(first) frame();
    else if(gameDialog.open && gameDialog.element.querySelector('form')) gameDialog.close();
    root.dataset.roomRevision=revision;
    render(room.turnRemainingMs);
    if(!first) {
      const fresh=journal.filter(entry=>entry.number>lastEntry);
      feedback(fresh,previousKey,fresh.flatMap(entry=>entry.harvest || []),quiet);
    }
    const latest=journal.at(-1);
    if(latest && latest.number!==lastEntry) $('coast-live').textContent=seat(latest.actor,lang,table)+' · '+describe(latest,lang,table);
  }
  const canPlay=()=>match?.state.actor===viewer && !networkLocked && !clock.expired();
  function finishExpiredTurn() {
    if(!clock.expired()) return;
    if(gameDialog.open && gameDialog.element.querySelector('form')) gameDialog.close();
    expireTurn(() => ({state:match.state, legal:match.legalActions()}), applyLocal);
  }
  function play(a) {
    if(network) return a && canPlay()?network.move(a):Promise.resolve(false);
    if(clock.expired()) { finishExpiredTurn(); return false; }
    return applyLocal(a);
  }
  function applyLocal(a) {
    if(!a) return false;
    const previousKey=turnKey(match.state);
    const s=match.state,actor=s.actor,hand={...s.players[0].resources},ownBefore=a.type==='bank'?s.players[actor].resources[a.give]:0;
    if(!match.act(a)) return false;
    const entry={actor,a,number:journal.length+1,dice:match.state.dice?.slice()||[],rate:a.type==='bank'?ownBefore-s.players[actor].resources[a.give]:0,
      income:Object.fromEntries(RESOURCES.map(r=>[r,match.state.players[0].resources[r]-hand[r]]))};
    journal.push(entry);mode=null;
    render();
    feedback([entry],previousKey,match.harvest.filter(item=>item.owner===viewer));
    $('coast-live').textContent=seat(actor,lang)+' · '+describe(entry,lang);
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
      timer=setTimeout(advance,match.state.phase.startsWith('setup')?410:580);
  }
  function popup(title,html) {
    clearTimeout(timer);suspended=true;
    gameDialog.show({title,html,closeLabel:t('Close','Cerrar')});
  }
  function trade() {
    popup(t('Trade','Comerciar'), createElement(TradeForm, {
      state: match.state, board, legal, lang, table, t,
    }));
  }
  function card(kind) {
    const choices=legal.filter(a=>a.type===kind);
    if(!choices.length)return;
    if(choices.length===1 && !['plenty','monopoly'].includes(kind)){play(choices[0]);return;}
    popup(label(kind,lang),`<form id="coast-card"${network?' method="post"':''}>${uiLabel(t('Choose resources','Elige recursos'),{class:'ac-form-label',for:'coast-choices-choice'})}${nativeSelect(`<option disabled selected value="">${t('Choose resources','Elige recursos')}</option>`+choices.map(a=>`<option value="${legal.indexOf(a)}">${a.first?label(a.first,lang)+' + '+label(a.second,lang):label(a.resource||a.type,lang)}</option>`).join(''),{id:'coast-choices-choice',name:'action',required:true})}${button(t('Play card','Jugar carta'),{class:'ac-primary',type:'submit',variant:'default'})}</form>`);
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
        ${button(t('Leave and close room','Salir y cerrar la sala'),{type:'button',class:'ac-alt','data-ui':'leave-room',variant:'secondary'})}`);
      return;
    }
    if(ui==='leave-room'){gameDialog.close();void network.leave();return;}
    if(ui==='reset-layout'){widgets.resetLayout();return;}
    if(ui==='zoom-in'||ui==='zoom-out'){setZoom(zoom+(ui==='zoom-in'?.5:-.5));return;}
    if(ui==='rules'){popup(t('How to play','Cómo se juega'),rulesContent(lang));return;}
    if(ui==='more'){logLimit+=12;render();return;}
    if(!canPlay()||suspended)return;
    if(ui==='act')play(legal[Number(target.dataset.index)]);
    else if(ui==='cancel'){mode=null;render();}
    else if(ui==='build'){const type=target.dataset.build;if(type==='buy')play(legal.find(a=>a.type==='buy'));else{ mode=type;render();}}
    else if(ui==='trade')trade();
    else if(ui==='dev')card(target.dataset.card);
  });
  root.addEventListener('change', event => {
    if (event.target.dataset.ui !== 'language' || event.target.value === lang) return;
    lang = event.target.value;
    frame(); address(); render(); schedule();
    root.querySelector('[data-ui="language"]').focus({preventScroll:true});
  });
  root.addEventListener('keydown',e=>{
    const site=e.target.closest?.('#coast-map [data-kind][data-id]');
    if(site && ['Enter',' '].includes(e.key)){e.preventDefault();if(canPlay() && !suspended && site.dataset.kind===panel.kind)pick(site.dataset.id);}
  });
  root.addEventListener('click',e=>{
    if(tradeToast && e.target.closest('.ac-trade button[type=button]')) clearTradeError();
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
      if(ok) gameDialog?.close();
      else if(!network && form.id==='coast-offer') {
        clearTradeError();
        tradeToast = toast.error(t('Offer something you own and ask for different resources.','Ofrece recursos que tengas y pide otros distintos.'));
      }
    };
    const result=play(a);
    if(network) void result.then(finish);
    else finish(result);
  });
  if(network) return {
    update,
    dispose() {
      hideSeed();
      widgets.dispose();
      flights.dispose();
      clock.unmount();
      // Unmount the modal before replacing the board so the lobby is interactive.
      gameDialog?.close();
    },
  };
  start(query.get('seed'));
}
