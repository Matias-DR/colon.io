import { icon, label, seatMarks } from './coast-ui-kit.mjs';
import { winChance } from './coast-military.mjs';
import { backIcon } from './ui/primitives.jsx';

const names = {
  march: ['March','Marcha'], attack:['Attack','Ataque'], siege:['Siege','Asedio'],
  reinforce:['Troops','Tropas'], recruit:['Recruit','Reclutar'], muster:['Muster','Movilizar'],
};
export const troopIcon = size => `<span aria-hidden="true" class="ac-icon ac-troops" style="--ac-icon-size:${size}px"></span>`;
const fromSite = a => a.from ?? 'v'+a.vertex;
const orderName = (type,lang) => names[type]?.[Number(lang==='es')];

export function armySummary(state, seat, t) {
  const m = state.military;
  const tiles = m.tiles.filter(a=>a?.owner===seat);
  const total = m.garrisons.reduce((sum,n,i)=>sum+(state.buildings[i]?.owner===seat?n:0),0)
    + tiles.reduce((sum,a)=>sum+a.count,0);
  return (m.dominion===seat ? '★ ' : '')+total+t(' troops · ',' tropas · ')+tiles.length+t(' hexes',' zonas');
}

export function orderEvent(entry, lang) {
  const { a, battle } = entry;
  const name = orderName(a.type,lang);
  if (!name) return '';
  if (!a.from) return name+' · #'+a.vertex+' +'+({reinforce:a.count ?? 1,recruit:2,muster:4})[a.type];
  const route = a.from.toUpperCase()+' → '+a.to.toUpperCase();
  const outcome = battle?.won ? ['Won','Victoria'] : ['Repelled','Rechazado'];
  return name+' · '+route+' · '+a.count+(battle
    ? ' vs '+battle.defenders+' · '+outcome[Number(lang==='es')]+' (−'+(battle.sent-battle.survivors)+')' : '');
}

export function battleReport(entry, t) {
  if (!entry.battle) return '';
  const {rounds} = entry.battle;
  return `<details class="ac-rounds"><summary>${t('Battle rolls','Tiradas de combate')} · ${rounds.length}</summary>
    ${rounds.map(({attack,defense})=>`<div>${attack.join(' · ')} <span>vs</span> ${defense.join(' · ')}</div>`).join('')}</details>`;
}

export function orderPanel(state, legal, selection, lang, t, btn) {
  const recruiting = selection?.recruiting ?? false;
  const actions = legal.filter(a=>Object.hasOwn(names,a.type) &&
    (a.type==='recruit' || a.type==='muster')===recruiting);
  const m = state.military;
  if (!selection) {
    if (state.phase==='roll') {
      return { targets:[...new Set(actions.map(fromSite))], placing:true };
    }
    const text = t('Army','Ejército')+' · '+m.orders+'/2';
    return { launcher:btn('army',troopIcon(20)+`<span class="truncate">${text}</span>`,'ac-alt ac-army-open',{disabled:!actions.length}) };
  }
  const {from,to,count} = selection;
  const choices = actions.filter(a=>fromSite(a)===from);
  const routes = choices.filter(a=>a.to);
  const targets = [...new Set(from ? routes.map(a=>a.to) : actions.map(fromSite))];
  const owned = a => a.startsWith('t') ? m.tiles[+a.slice(1)]?.count ?? 0 : m.garrisons[+a.slice(1)];
  if (!recruiting && state.phase==='main') {
    if (!to) {
      const cancel = t('Cancel order','Cancelar orden');
      const html = btn('army-back',backIcon(),'ac-alt ac-army-back',{
        size:'icon-lg', 'aria-label':cancel, title:cancel,
      });
      return { targets, from, html };
    }

    const moves = routes.filter(a=>a.to===to).sort((a,b)=>a.count-b.count);
    const { type, count:max } = moves.at(-1);
    const reserve = owned(from)-max;
    const defense = owned(to)+(type==='siege' ? state.buildings[+to.slice(1)].kind==='city' ? 4 : 2 : 0);
    const options = moves.map(a=>({ count:a.count, index:legal.indexOf(a) }));
    const placement = {
      amounts:options.map(o=>o.count), initial:count ?? max,
      title:t('Troops to send','Tropas a enviar')+(reserve ? ' · '+reserve+t(' reserved',' en reserva') : ''),
      movement:{
        type, label:orderName(type,lang), options,
        preview(sent) {
          const odds = (winChance(sent,defense)*100).toLocaleString(lang,{minimumFractionDigits:1,maximumFractionDigits:1});
          return sent+' vs '+defense+' · '+odds+'% '+t('to win','de victoria');
        },
      },
    };
    return { targets,from,to,placement,html:'<div class="ac-controlset ac-orders"><div data-placement></div></div>' };
  }
  const back = btn('army-back',t('Back','Volver'),'ac-alt');
  const act = (a,text) => btn('act',text,'ac-primary',{'data-order':a.type,'data-index':legal.indexOf(a)});
  const place = id => {
    const i = +id.slice(1);
    const owner = id[0]==='v'?state.buildings[i].owner:m.tiles[i]?.owner;
    const mark = owner==null ? '' : seatMarks[owner]+' ';
    return mark+label(id[0]==='v'?state.buildings[i].kind:selection.board.tiles[i].resource,lang)+' #'+i;
  };
  let prompt = t('Select a base to recruit','Elige una base para reclutar');
  let controls = back, info = '', placement;
  if (from) {
    prompt = place(from)+' · '+owned(from)+(owned(from)===1?t(' troop',' tropa'):t(' troops',' tropas'));
    if (state.phase==='roll') {
      const amounts = choices.map(a=>a.count ?? 1);
      const max = Math.max(...amounts);
      const amount = count ?? max;
      const chosen = choices.find(a=>(a.count ?? 1)===amount);
      placement = { amounts, initial:amount, title:t('Troops to place','Tropas a colocar') };
      info = '<div data-placement></div>';
      controls += act(chosen, troopIcon(20)+t('Place','Colocar')+` <span data-amount>+${amount}</span>`);
    } else if (recruiting) {
      for (const a of choices) {
        const cost = a.type==='muster' ? ' +4 · 2'+icon('wheat',17)+icon('ore',17)
          : ' +2 · '+icon('wheat',17)+icon('sheep',17);
        controls += act(a,orderName(a.type,lang)+cost);
      }
    }
  }
  return { targets,from,to,placement,html:`<div class="ac-controlset ac-orders">
    <strong>${prompt}</strong><div aria-live="polite">${info}</div>
    <div class="ac-actions">${controls}</div></div>` };
}
