import './coast.css';
import './coast-chart.css';
import './coast-orders.css';
import { orderEvent, battleReport } from './coast-orders.mjs';
import { RESOURCES } from './coast-shared.mjs';
import { generateIsland } from './coast-map.mjs';
import { renderIsland } from './coast-chart.mjs';
import { previewMove } from './coast-preview.mjs';
import { createCoastPan } from './coast-pan.mjs';
import { createZoomControls } from './coast-zoom.jsx';
import { mountMatchMenu } from './coast-match-menu.jsx';
import { mountPlacement } from './coast-placement.jsx';
import { createHarvestFlights } from './coast-harvest.mjs';
import { createTurnClock } from './coast-turn-clock.jsx';
import { DEFAULT_SETTINGS } from './coast-settings.mjs';
import { turnKey } from './coast-turn.mjs';
import { playSound, stopSounds } from './coast-audio.mjs';
import { matchSounds } from './coast-sound-events.mjs';
import { createCoastWidgets } from './coast-widgets.mjs';
import { coastLanguage } from './coast-language.mjs';
import { mountCoastLanguage } from './ui/language-picker.jsx';
import { shell, journalPanel, drawInventory, showDiscard, commandPanel, rulesContent } from './coast-panels.mjs';
import { escapeText as esc, icon, label, seat, seatMarks, tossDice } from './coast-ui-kit.mjs';
import { button, toasterHost } from './ui/primitives.jsx';
import { CardChoiceForm } from './coast-card-choice.jsx';
import { createElement } from 'react';
import { TradeForm } from './coast-trade.jsx';
import { createGameDialog } from './ui/game-dialog.jsx';

function describe(entry,lang,table) {
  const t=(en,es)=>lang==='es'?es:en;
  const {a,dice,rate} = entry;
  const bankDetail=a.type==='bank'&&a.give?' · '+rate+' '+label(a.give,lang)+' → 1 '+label(a.get,lang):'';
  const labels={
    settlement:t('Founded a settlement','Fundación de un poblado'),city:t('Upgraded a settlement to a city','Mejora de poblado a ciudad'),
    road:t('Built a road','Construcción de un camino'),end:t('Ended the turn','Fin del turno'),
    buy:t('Bought: ','Compra: ')+label('buy',lang),accept:t('Accepted the offer','Oferta aceptada'),
    decline:t('Declined the trade','Intercambio rechazado'),robber:t('Moved the pirate','Movimiento del pirata'),
    discard:t('Discarded one card','Descarte de una carta'),steal:t('Stole a card from ','Robo de una carta a ')+seat(a.player,lang,table),
    'discard-set':t('Discarded cards','Descarte de cartas'),
    offer:a.player===undefined?t('Offered a trade to the table','Oferta para toda la mesa'):t('Offered a trade to ','Propuesta de intercambio a ')+seat(a.player,lang,table),
    confirm:t('Confirmed a trade with ','Intercambio confirmado con ')+seat(a.player,lang,table),
    pass:t('Passed on ','Dejó pasar a ')+seat(a.player,lang,table),
    cancel:t('Withdrew the offer','Oferta retirada'),
    bank:t('Traded with the bank','Cambio con el banco')+bankDetail,
  };
  if(a.type==='roll'){
    return t('Rolled ','Tirada: ')+dice.join(' + ')+' = '+(dice[0]+dice[1]);
  }
  return labels[a.type] || orderEvent(entry,lang) || t('Played: ','Carta jugada: ')+label(a.type,lang);
}

function describeHarvest({harvest},lang,withIcons=false) {
  if(!harvest?.length) return '';
  const totals=new Map();
  for(const {resource,amount} of harvest) {
    if(!Number.isSafeInteger(amount) || amount<=0) continue;
    totals.set(resource,(totals.get(resource) ?? 0)+amount);
  }
  const gains=RESOURCES.filter(r=>totals.has(r)).map(resource=>{
    const count='+'+totals.get(resource);
    const name=label(resource,lang);
    if(!withIcons) return count+' '+name;
    return `<span class="ac-log-gain" role="img" aria-label="${count} ${esc(name)}" title="${esc(name)}">${count}${icon(resource,20)}</span>`;
  });
  if(!gains.length) return '';
  return (lang==='es'?' · tu mano: ':' · your hand: ')+gains.join(withIcons?' ':', ');
}

export function mountCoast({ network, lang: initialLanguage } = {}) {
  const query = new URLSearchParams(location.search);
  let lang=initialLanguage ?? coastLanguage(query.get('lang'));
  let board, match, mode, panel, legal, journal=[], logLimit=6;
  let suspended=false, pan;
  let viewer=0, revision=-1, networkLocked=false;
  let preview=null, pendingFocus=null;
  let discard=null;
  let selection=null;
  const table={ viewer };
  if (!network) throw new Error('A private room connection is required.');
  const root=document.createElement('div');
  const t=(en,es)=>lang==='es'?es:en;
  const $=id=>document.getElementById(id);
  let gameDialog;
  root.id='amber-coast';
  document.documentElement.classList.add('ac-page');
  document.body.className='ac-body';
  document.body.replaceChildren(root, toasterHost());
  const widgets = createCoastWidgets(root);
  const flights = createHarvestFlights(root);
  let models, disposed = false;
  // A slow asset must never delay joining a room or target a subsequent match.
  import('./coast-models.mjs').then(module => !disposed ? module.createLayer() : null).then(layer => {
    if (disposed) return layer?.dispose();
    models = layer;
    models?.sync(root.querySelector('#coast-map'));
  }).catch(error => console.warn('Using SVG pieces:', error));
  const robber = document.createElement('span');
  robber.className='ac-robber-pointer';
  robber.setAttribute('aria-hidden','true');
  robber.hidden=true;
  // Remember the mouse position even if the phase changes under a stationary pointer.
  let pointerX, pointerY;
  function positionRobber() {
    const hide=pointerX==null || panel?.kind!=='tile' || networkLocked || suspended;
    if (robber.hidden!==hide) robber.hidden=hide;
    if (!hide) robber.style.transform=`translate(${pointerX}px, ${pointerY}px)`;
  }
  root.addEventListener('pointermove',event=>{
    pointerX=event.pointerType==='touch'?null:event.clientX;
    pointerY=event.clientY;
    if (panel?.kind==='tile') positionRobber();
  });
  root.addEventListener('pointerleave',()=>{pointerX=null;positionRobber();});
  const clock = createTurnClock(t, seconds => {
    const { phase, actor, turn } = match.state;
    // Setup follows the placement order. Discards and offers don't transfer the turn.
    const owner = phase.startsWith('setup-') ? actor : turn;
    if (owner === viewer) playSound(seconds === 10 ? 'warning' : 'tick');
  });

  function dismissSeed(event) {
    if(event.key==='Escape') hideSeed();
  }
  function hideSeed() {
    const tooltip=root.querySelector('#coast-seed');
    if(tooltip) tooltip.hidden=true;
    document.removeEventListener('keydown',dismissSeed);
  }
  async function copySeed() {
    try { await navigator.clipboard.writeText(String(board.seed)); return true; }
    catch { return false; }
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
    const question = trigger.querySelector('.ac-icon');
    const check = trigger.querySelector('svg');
    trigger.addEventListener('click', async () => {
      trigger.focus({preventScroll:true});
      showSeed();
      for (const part of [question, check]) part.getAnimations().forEach(animation => animation.cancel());
      if (!await copySeed()) return;
      question.animate({ visibility: ['hidden', 'hidden'] }, 1500);
      check.animate({ visibility: ['visible', 'visible'] }, 1500);
    });
  }
  const zoom = createZoomControls(setZoom);
  let languageRoot, placementRoot, unmountMenu;
  function openSettings(selector, source) {
    const panel = root.querySelector(selector);
    panel.showPopover({ source });
    panel.querySelector('input').focus({ preventScroll: true });
  }
  function frame() {
    unmountMenu?.();
    placementRoot?.unmount();
    placementRoot=null;
    languageRoot?.unmount();
    zoom.unmount();
    clock.unmount();
    hideSeed();
    document.documentElement.lang=lang;
    document.title=t('Amber Coast','Costa Ámbar')+' — COLONYWAR';
    root.innerHTML=shell(lang);
    languageRoot = mountCoastLanguage(root, lang, changeLanguage, { 'data-ui': 'language' });
    root.append(robber);
    clock.mount($('coast-turn-clock'));
    bindRoomSeed();
    widgets.newFrame();
    pan=createCoastPan(root.querySelector('.ac-mapwrap'),$('coast-map'));
    gameDialog=createGameDialog($('coast-dialog-host'), {
      id:'coast-dialog', className:'ac-game-dialog',
      onClose:()=>{ suspended=false; positionRobber(); },
    });
    zoom.mount(root.querySelector('.ac-zoom'), lang);
    unmountMenu = mountMatchMenu(root.querySelector('[data-match-menu]'), {
      lang, seed: board.seed, copySeed, changeLanguage, showRules, confirmLeave,
      showSound: source => openSettings('.ac-sound-panel', source),
      showZoom: source => openSettings('.ac-zoom-panel', source),
    });
  }
  function setZoom(percent) {
    const field=root.querySelector('.ac-mapwrap'),surface=$('coast-map');
    const cx=(field.scrollLeft+field.clientWidth/2)/Math.max(1,field.scrollWidth);
    const cy=(field.scrollTop+field.clientHeight/2)/Math.max(1,field.scrollHeight);
    pan.reset(percent / 100);
    surface.style.setProperty('--map-scale', percent / 100);
    surface.style.width=surface.style.height=percent+'%';
    field.scrollLeft=cx*field.scrollWidth-field.clientWidth/2;
    field.scrollTop=cy*field.scrollHeight-field.clientHeight/2;
  }
  // Each render replaces the SVG. Keep the original start time across redraws
  // so a quick second move neither cuts off nor replays the first one.
  let pieceStarts = new Map();
  function showPlacements(animateNew) {
    const duration = 1400;
    const now = performance.now();
    const newStart = animateNew ? now : null;
    const next = new Map();
    for (const piece of $('coast-map').querySelectorAll('[data-piece]')) {
      const key = piece.dataset.piece;
      const start = pieceStarts.has(key) ? pieceStarts.get(key) : newStart;
      next.set(key, start);
      if (start === null || now - start >= duration) continue;
      piece.classList.add('is-placing');
      piece.style.animationDuration = duration + 'ms';
      piece.style.animationDelay = (start - now) + 'ms';
    }
    pieceStarts = next;
  }
  function refreshDiscard() {
    const s=match.state;
    showDiscard($('coast-hand'),s.players[viewer].resources,discard,s.discardRemaining,lang);
  }
  function render(remaining, animateNew = false) {
    const s=preview ?? match.state;
    clock.sync(match.state,remaining);
    // Animate only the transition from this viewer's roll control to a confirmed result.
    const launch=s.dice && s.turn===viewer && root.querySelector('.ac-roll');
    const origins=launch && launch.offsetWidth
      ? [...launch.querySelectorAll('.ac-die')].map(die=>({
          rect:die.getBoundingClientRect(), size:die.offsetWidth, face:die.dataset.face,
        })) : null;
    const focus=document.activeElement;
    const focusKey=pendingFocus ?? (focus?.closest?.('#coast-command, #coast-map') ?
      (focus.dataset.ui?['ui',focus.dataset.ui]:focus.dataset.kind?['kind',focus.dataset.kind,focus.dataset.id]:null):null);
    pendingFocus=preview ? focusKey : null;
    root.dataset.phase=match.state.phase;root.dataset.actor=s.actor;root.dataset.shape=board.signature;root.dataset.seed=board.seed;
    legal=match.legalActions();
    const display=preview ? { ...match, state:s } : match;
    panel=commandPanel(display,preview && s.offer ? [] : legal,mode,lang,table,selection);
    $('coast-map').innerHTML=renderIsland(board,s,{lang,viewer,orders:panel.orders,kind:preview ? null : panel.kind,targets:panel.choices.map(a=>a[panel.kind])});
    showPlacements(animateNew);
    models?.sync($('coast-map'));
    placementRoot?.unmount();
    $('coast-command').innerHTML=panel.html;
    placementRoot=panel.orders?.placement
      ? mountPlacement($('coast-command').querySelector('[data-placement]'), {
          ...panel.orders.placement, t, onChange:selectTroopCount,
        }) : null;
    const inv=drawInventory(s,lang,table,mode,Boolean(discard && !preview));
    const placing=panel.orders?.placing && panel.orders.targets.length;
    $('coast-turn-title').textContent=preview ? t('Sending move…','Enviando jugada…')
      : s.phase==='roll' && panel.orders?.from ? t('Place troops','Colocar tropas')+' · +'+s.military.reinforcements
      : placing ? t('Choose a base or roll','Elige una base o tira')+' · +'+s.military.reinforcements : inv.turnTitle;
    $('coast-turn-title').toggleAttribute('data-action',legal.length>0);
    $('coast-hand-title').textContent=inv.handTitle;
    $('coast-hand').innerHTML=inv.hand+panel.specials; $('coast-seats').innerHTML=inv.seats;
    widgets.requireHand(Boolean(discard));
    if(discard && !preview) refreshDiscard();
    widgets.showCallout(panel.callout);
    if(origins) tossDice($('coast-result'),origins);
    if(journal.length) {
      if(!$('coast-log')) {
        root.querySelector('.ac-sidebar [data-sidebar=content]').insertAdjacentHTML('beforeend',journalPanel(lang));
        widgets.restore();
      }
      $('coast-log').innerHTML=journal.slice(-logLimit).reverse().map(e=>`<li class="s${e.actor}">
        <span class="ac-log-id">${String(e.number).padStart(2,'0')}</span><i>${seatMarks[e.actor]}</i><b>${esc(seat(e.actor,lang,table))}</b>
        <span>${esc(describe(e,lang,table))}${describeHarvest(e,lang,true)}${battleReport(e,t)}</span></li>`).join('')+
        (journal.length>logLimit?`<li>${button(t('Earlier moves','Jugadas anteriores'),{type:'button','data-ui':'more',class:'ac-text',variant:'ghost'})}</li>`:'');
    }
    paintNetwork();
    if(focusKey && s.actor===viewer && !suspended && !networkLocked) {
      const candidate=focusKey[0]==='ui'?root.querySelector('[data-ui="'+CSS.escape(focusKey[1])+'"]:not(:disabled)'):
        $('coast-map').querySelector('[data-kind="'+CSS.escape(focusKey[1])+'"][data-id="'+CSS.escape(focusKey[2])+'"]');
      (candidate || $('coast-command').querySelector('button:not(:disabled)'))?.focus({preventScroll:true});
    }
  }
  function paintNetwork() {
    positionRobber();
    $('coast-command').setAttribute('aria-busy',String(networkLocked));
    $('coast-command').querySelector('.ac-controlset')?.toggleAttribute('inert',networkLocked);
    $('coast-hand').toggleAttribute('inert',Boolean((discard || panel?.specials) && networkLocked));
    $('coast-incoming')?.toggleAttribute('inert',networkLocked);
  }
  function feedback(entries,previousKey,harvest,quiet=false) {
    const flightDelayMs=flights.show(harvest,lang,viewer);
    if(quiet) return;
    const sounds=matchSounds({entries,viewer,state:match.state,previousKey,harvested:harvest.length>0,flightDelayMs});
    for(const sound of sounds) playSound(sound.name,sound.delay);
  }
  function update(room,{locked,quiet,pendingMove}) {
    networkLocked=locked;
    if(revision===room.revision) {
      // A rejected or unconfirmed write also ends the preview, even if the
      // connection stays locked until a fresh read resolves the uncertainty.
      if(Boolean(pendingMove)!==Boolean(preview)) {
        preview=pendingMove ? previewMove(match,viewer,pendingMove) : null;
        render(room.turnRemainingMs, Boolean(preview) && !quiet);
        return;
      }
      clock.sync(match.state,room.turnRemainingMs);
      paintNetwork();
      return;
    }
    preview=null;
    const first=!board;
    const previousHand=match?.state.players[viewer].resources;
    const previousKey=turnKey(match?.state);
    if(first) {
      board=generateIsland(room.match.seed);
      table.settings=room.settings ?? DEFAULT_SETTINGS;
      clock.setDuration(table.settings.turnSeconds);
    }
    const lastEntry=journal.at(-1)?.number ?? 0;
    revision=room.revision;
    table.viewer=viewer=room.seat;
    table.host=room.host;
    table.nicknames=room.nicknames;
    match={state:room.match.state, board, legalActions:()=>room.match.legal};
    discard=match.state.phase==='discard' && match.state.actor===viewer && match.state.discardRemaining ? {} : null;
    journal=room.match.journal;
    selection=null;
    mode=null;
    if(first) frame();
    else if(gameDialog.open && gameDialog.element.querySelector('form')) gameDialog.close();
    root.dataset.roomRevision=revision;
    render(room.turnRemainingMs, !first && !quiet);
    if(!first) {
      const fresh=journal.filter(entry=>entry.number>lastEntry);
      const order=fresh.at(-1)?.a;
      if(order?.to && !quiet) {
        const pin=$('coast-map').querySelector(`[data-army="${CSS.escape(order.to)}"]`);
        pin?.classList.add(order.type==='march'?'marched':'fought');
      }
      feedback(fresh,previousKey,fresh.flatMap(entry=>entry.harvest || []),quiet);
      // A theft is private, not production: the card can differ from the tile.
      // Only attribute a hand change to a single confirmed move.
      const [move]=fresh;
      if(fresh.length===1 && move.actor===viewer && ['robber','steal'].includes(move.a.type)) {
        const hand=match.state.players[viewer].resources;
        const resource=RESOURCES.find(key=>hand[key]===previousHand[key]+1);
        if(resource) flights.show([{tile:match.state.robber,resource,amount:1}],lang,viewer);
      }
    }
    const latest=journal.at(-1);
    if(latest && latest.number!==lastEntry) {
      $('coast-live').textContent=seat(latest.actor,lang,table)+' · '+describe(latest,lang,table)+describeHarvest(latest,lang);
    }
  }
  const canPlay=()=>legal.length>0 && !networkLocked && !clock.expired();
  function play(action) {
    return action && canPlay() ? network.move(action) : Promise.resolve(false);
  }
  function popup(title,html) {
    suspended=true;
    positionRobber();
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
    popup(label(kind,lang), createElement(CardChoiceForm, { choices, legal, lang, t }));
  }
  function pick(id) { return play(panel.choices.find(a=>a[panel.kind]===Number(id))); }
  function pickArmySite(id) {
    if(!canPlay() || suspended || !panel.orders?.targets.includes(id) || selection?.to===id) return;
    if(panel.orders.placing) selection={board,from:id};
    else if(selection.from) selection={board,from:selection.from,to:id};
    else selection.from=id;
    render();
  }
  function selectTroopCount(count) {
    if(!selection?.from || !canPlay() || suspended) return;
    if(selection.to) {
      selection.count=count;
      return;
    }
    const index=legal.findIndex(a=>a.type==='reinforce' && 'v'+a.vertex===selection.from && (a.count ?? 1)===count);
    if(index<0) return;
    selection.count=count;
    const confirm=$('coast-command').querySelector('[data-order="reinforce"]');
    confirm.dataset.index=index;
    confirm.querySelector('[data-amount]').textContent='+'+count;
  }
  function cancelBoardAction() {
    selection=null;
    mode=null;
    render();
  }
  function backArmy() {
    if(!selection.recruiting || !selection.from) return cancelBoardAction();
    selection={board,recruiting:true};
    render();
  }
  function showRules() {
    popup(t('How to play','Cómo se juega'),rulesContent(lang,table.settings));
  }
  function confirmLeave() {
    const warning=table.host
      ? t('You can leave on your own or close the room for everyone.', 'Puedes salir por tu cuenta o cerrar la sala para todos.')
      : t('You won’t be able to rejoin.', 'No podrás volver a entrar.');
    popup(t('Leave the private room?','¿Salir de la sala privada?'),
      `<p>${warning} ${t('The room closes when the last player leaves. To come back later, close the tab instead.', 'La sala se cierra cuando sale la última persona. Si quieres volver, cierra la pestaña en lugar de salir.')}</p>
      ${button(t('Leave match','Salir de la partida'),{'data-ui':'leave-room',variant:table.host ? 'secondary' : 'destructive'})}
      ${table.host ? button(t('Leave and close room','Salir y cerrar la sala'),{'data-ui':'close-room',variant:'destructive'}) : ''}`);
  }
  root.addEventListener('click',event=>{
    const target=event.target.closest?.('[data-ui], #coast-map [data-kind][data-id]');
    if((selection || mode) && event.target.closest('.ac-mapwrap')) {
      if(pan.dragged || suspended || !canPlay()) return;
      if(!target && !event.target.closest('.army-pin.selected, .army-route')) return cancelBoardAction();
    }
    if(!target)return;
    if(!target.dataset.ui){
      if(!suspended && target.dataset.kind===panel.kind && canPlay())pick(target.dataset.id);
      return;
    }
    const ui=target.dataset.ui;
    if(ui==='new'){confirmLeave();return;}
    if(ui==='leave-room'){gameDialog.close();void network.leave({individual:true});return;}
    if(ui==='close-room'){gameDialog.close();void network.leave();return;}
    if(ui==='rules'){showRules();return;}
    if(ui==='more'){logLimit+=12;render();return;}
    if(!canPlay()||suspended)return;
    if(discard && (ui==='discard-add' || ui==='discard-remove')) {
      if(target.disabled) return;
      const r=target.dataset.resource ?? target.dataset.remove;
      const next=(discard[r] ?? 0)+(ui==='discard-add'?1:-1);
      if(next) discard[r]=next;
      else delete discard[r];
      refreshDiscard();
    }
    else if(discard && ui==='discard-confirm' && !target.disabled) play({type:'discard-set',cards:{...discard}});
    else if(ui==='army'||ui==='recruit'){selection={board,recruiting:ui==='recruit'};render();}
    else if(ui==='army-site')pickArmySite(target.dataset.site);
    else if(ui==='army-cancel' && selection?.to)cancelBoardAction();
    else if(ui==='army-back' && selection)backArmy();
    else if(ui==='act')play(legal[Number(target.dataset.index)]);
    else if(ui==='cancel')cancelBoardAction();
    else if(ui==='build'){const type=target.dataset.build;if(type==='buy')play(legal.find(a=>a.type==='buy'));else{ mode=type;render();}}
    else if(ui==='trade')trade();
    else if(ui==='dev')card(target.dataset.card);
  });
  function changeLanguage(next) {
    lang = next;
    frame(); network.changeLanguage(lang); render();
    const trigger = root.querySelector('[data-match-menu] button') ?? root.querySelector('[data-ui="language"]');
    trigger.focus({preventScroll:true});
  }
  root.addEventListener('keydown',e=>{
    const army=e.target.closest?.('[data-ui="army-site"]');
    if(army && ['Enter',' '].includes(e.key)){
      e.preventDefault();
      pickArmySite(army.dataset.site);
      return;
    }
    if(selection && e.key==='Escape' && !suspended){cancelBoardAction();return;}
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
      a={type:'offer',give:bundle('give'),get:bundle('get')};
    }
    void play(a).then(ok => { if (ok) gameDialog?.close(); });
  });
  return {
    update,
    dispose() {
      disposed = true;
      unmountMenu?.();
      placementRoot?.unmount();
      languageRoot?.unmount();
      zoom.unmount();
      models?.dispose();
      hideSeed();
      stopSounds();
      widgets.dispose();
      flights.dispose();
      clock.unmount();
      // Unmount the modal before replacing the board so the lobby is interactive.
      gameDialog?.close();
    },
  };
}
