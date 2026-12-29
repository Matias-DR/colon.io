const CAP_TILE = 10;
const CAP = {settlement:6, city:10};
const BONUS = {settlement:2, city:4};
const NODE = /^([vt])(0|[1-9]\d*)$/;
const integer = n => Number.isSafeInteger(n) && n >= 0;
const cache = new Map();
const distributions = new Map();
const record = value => value!==null&&typeof value==='object'&&Object.getPrototypeOf(value)===Object.prototype;
const keys = (value,names) => record(value)&&Object.keys(value).length===names.length
  &&names.every(name=>Object.hasOwn(value,name));

export function validBattle(b,board) {
  function validId(id) {
    if(typeof id!=='string') return false;
    const match=NODE.exec(id);
    return !!match && !!(match[1]==='v'?board.vertices:board.tiles)[Number(match[2])];
  }
  function dice(values,max) {
    return Array.isArray(values)&&values.length>0&&values.length<=max
      &&Array.from(values).every((v,i)=>integer(v)&&v>=1&&v<=6&&(i===0||values[i-1]>=v));
  }
  return keys(b,['from','to','sent','defenders','survivors','won','rounds'])
    &&validId(b.from)&&validId(b.to)&&b.from!==b.to
    &&integer(b.sent)&&b.sent>=1&&b.sent<=10&&integer(b.defenders)&&b.defenders>=1&&b.defenders<=14
    &&integer(b.survivors)&&b.survivors<=b.sent&&typeof b.won==='boolean'&&b.won===(b.survivors>0)
    &&Array.isArray(b.rounds)&&b.rounds.length>=1&&b.rounds.length<=24
    &&Array.from(b.rounds).every(r=>keys(r,['attack','defense'])&&dice(r.attack,3)&&dice(r.defense,2));
}

function outcomes(a,d) {
  const key = a+','+d;
  if (distributions.has(key)) return distributions.get(key);
  const counts = new Map();
  function roll(values, n) {
    if (values.length < n) {
      for (let face=1;face<=6;face++) roll([...values,face],n);
      return;
    }
    const attack=values.slice(0,a).sort((x,y)=>y-x);
    const defense=values.slice(a).sort((x,y)=>y-x);
    let lost=0;
    for(let i=0;i<Math.min(a,d);i++) if(attack[i]<=defense[i]) lost++;
    const k=lost+','+(Math.min(a,d)-lost);
    counts.set(k,(counts.get(k)??0)+1);
  }
  roll([],a+d);
  const result=[...counts].map(([k,n])=>[...k.split(',').map(Number),n/6**(a+d)]);
  distributions.set(key,result);
  return result;
}

export function winChance(attackers, defenders) {
  if(!integer(attackers)||!integer(defenders)||attackers>10||defenders>14) return 0;
  if(!attackers) return 0;
  if(!defenders) return 1;
  const key=attackers+','+defenders;
  if(!cache.has(key)) {
    const a=Math.min(3,attackers),d=Math.min(2,defenders);
    cache.set(key,outcomes(a,d).reduce((p,[al,dl,w])=>p+w*winChance(attackers-al,defenders-dl),0));
  }
  return cache.get(key);
}

export function createMilitary(board) {
  return {garrisons:Array(board.vertices.length).fill(0),tiles:Array(board.tiles.length).fill(null),
    sieges:Array(board.vertices.length).fill(null),orders:2,attacked:false,reinforcements:1,
    dominion:null,lastBattle:null};
}

export function validMilitary(m,board,state) {
  if(!keys(m,['garrisons','tiles','sieges','orders','attacked','reinforcements','dominion','lastBattle'])
    ||!Array.isArray(m.garrisons)||m.garrisons.length!==board.vertices.length
    ||!Array.isArray(m.tiles)||m.tiles.length!==board.tiles.length
    ||!Array.isArray(m.sieges)||m.sieges.length!==board.vertices.length) return false;
  const seat = x=>integer(x)&&x<state.players.length;
  if(!Array.from(m.garrisons).every((n,i)=>integer(n)&&n<=(CAP[state.buildings[i]?.kind]??0))) return false;
  if(!Array.from(m.tiles).every(t=>t===null||keys(t,['owner','count'])&&seat(t.owner)&&integer(t.count)&&t.count>0&&t.count<=CAP_TILE)) return false;
  if(!Array.from(m.sieges).every((s,i)=>s===null||keys(s,['owner','from','count'])&&seat(s.owner)&&integer(s.from)&&m.tiles[s.from]?.owner===s.owner
    &&integer(s.count)&&s.count>0&&m.tiles[s.from].count>=s.count+1
    &&state.buildings[i]&&state.buildings[i].owner!==s.owner
    &&state.buildings.filter(b=>b?.owner===state.buildings[i].owner).length>1
    &&board.tiles[s.from]?.vertices.includes(i))) return false;
  for(let i=0;i<m.tiles.length;i++){
    const reserved=m.sieges.reduce((n,s)=>n+(s?.from===i?s.count:0),0);
    if(reserved && reserved>=m.tiles[i].count) return false;
  }
  const b=m.lastBattle;
  if(b!==null&&!validBattle(b,board)) return false;
  return integer(m.orders)&&m.orders<=2&&typeof m.attacked==='boolean'
    &&integer(m.reinforcements)&&m.reinforcements<=3
    &&(m.dominion===null||seat(m.dominion));
}

export function startMilitaryTurn(m,state) {
  for(let i=0;i<m.sieges.length;i++) if(m.sieges[i]?.owner===state.turn) m.sieges[i]=null;
  m.orders=2;m.attacked=false;
  const territories=m.tiles.filter(t=>t?.owner===state.turn).length;
  m.reinforcements=Math.min(3,1+Math.floor(territories/3));
}

export function autoReinforce(m,state) {
  for(let i=0;i<m.garrisons.length&&m.reinforcements>0;i++) {
    const b=state.buildings[i];
    if(b?.owner!==state.turn) continue;
    const n=Math.min(m.reinforcements,CAP[b.kind]-m.garrisons[i]);
    m.garrisons[i]+=n;m.reinforcements-=n;
  }
  m.reinforcements=0;
}

function node(id,board,state,m) {
  if(typeof id!=='string') return null;
  const match=NODE.exec(id);
  if(!match) return null;
  const i=Number(match[2]);
  if(!integer(i)) return null;
  if(match[1]==='v') {
    const b=state.buildings[i];
    return b&&board.vertices[i]?{kind:'v',i,owner:b.owner,count:m.garrisons[i],cap:CAP[b.kind]}:null;
  }
  if(!board.tiles[i]) return null;
  const t=m.tiles[i];
  return {kind:'t',i,owner:t?.owner??null,count:t?.count??0,cap:CAP_TILE};
}

function adjacent(a,b,board,state) {
  if(a.kind==='v'&&b.kind==='t') return board.tiles[b.i].vertices.includes(a.i);
  if(a.kind==='t'&&b.kind==='v') return board.tiles[a.i].vertices.includes(b.i);
  if(a.kind==='t'&&b.kind==='t') return board.edges.some(e=>e.tiles?.includes(a.i)&&e.tiles?.includes(b.i));
  if(a.kind!=='v'||b.kind!=='v') return false;
  const seen=new Set([a.i]);let frontier=[a.i];
  for(let depth=0;depth<3;depth++){
    const next=[];
    for(const v of frontier) for(const e of board.vertices[v].edges??[]){
      if(state.roads[e]!==a.owner) continue;
      const edge=board.edges[e], w=edge.a===v?edge.b:edge.a;
      if(w===b.i) return true;
      if(seen.has(w)||state.buildings[w]&&state.buildings[w].owner!==a.owner) continue;
      seen.add(w);next.push(w);
    }
    frontier=next;
  }
  return false;
}

function canPay(state,seat,cost) {
  return Object.entries(cost).every(([r,n])=>state.players[seat].resources[r]>=n);
}
const COST2={wheat:1,sheep:1}, COST4={wheat:2,ore:1};
export { COST2 as RECRUIT_COST, COST4 as MUSTER_COST };

// A missing count is the original single-troop order.
const placementCount = a => a.type==='reinforce' ? (Object.hasOwn(a,'count') ? a.count : 1)
  : a.type==='recruit' ? 2 : 4;

function legalOrder(a,board,state,m) {
  const seat=state.turn;
  if(a.type==='reinforce'||a.type==='recruit'||a.type==='muster'){
    const counted=a.type==='reinforce' && Object.hasOwn(a,'count');
    if(!keys(a,counted ? ['type','vertex','count'] : ['type','vertex'])) return false;
    if(!integer(a.vertex)) return false;
    const b=state.buildings[a.vertex];
    if(b?.owner!==seat) return false;
    const count=placementCount(a);
    if(!integer(count)||count<1||m.garrisons[a.vertex]+count>CAP[b.kind]) return false;
    if(a.type==='reinforce') return state.phase==='roll'&&count<=m.reinforcements;
    return state.phase==='main'&&(a.type!=='muster'||b.kind==='city')
      &&canPay(state,seat,a.type==='recruit'?COST2:COST4);
  }
  if(!keys(a,['type','from','to','count'])||!['march','attack','siege'].includes(a.type)||state.phase!=='main'||m.orders<=0
    ||!integer(a.count)||a.count<1||a.count>10||a.from===a.to) return false;
  const from=node(a.from,board,state,m),to=node(a.to,board,state,m);
  const reserved=from?.kind==='t'
    ? m.sieges.reduce((n,s)=>n+(s?.from===from.i?s.count:0),0) : 0;
  if(!from||!to||from.owner!==seat||from.count<a.count+(from.kind==='t'?1+reserved:0)
    ||!adjacent(from,to,board,state)) return false;
  if(a.type==='march') return (to.owner===seat||to.kind==='t'&&to.owner===null)
    &&to.count+a.count<=to.cap;
  if(m.attacked||to.owner===null||to.owner===seat) return false;
  if(a.type==='attack') return to.kind==='t';
  return from.kind==='t'&&to.kind==='v'&&!m.sieges[to.i]
    &&state.buildings.filter(b=>b?.owner===to.owner).length>1;
}

export function militaryActions(board,state,m) {
  const actions=[];
  if(state.phase==='roll') {
    for(const {id:vertex} of board.vertices) {
      for(let count=1;count<=m.reinforcements;count++) {
        const a=count===1 ? {type:'reinforce',vertex} : {type:'reinforce',vertex,count};
        if(!legalOrder(a,board,state,m)) break;
        actions.push(a);
      }
    }
    return actions;
  }
  if(state.phase==='main') {
    for(const v of board.vertices) for(const type of ['recruit','muster']){
      const a={type,vertex:v.id};
      if(legalOrder(a,board,state,m)) actions.push(a);
    }
  }
  if(state.phase!=='main'||m.orders<=0) return actions;
  const sources=[
    ...board.vertices.filter(v=>state.buildings[v.id]?.owner===state.turn&&m.garrisons[v.id]>0).map(v=>'v'+v.id),
    ...board.tiles.filter(t=>m.tiles[t.id]?.owner===state.turn).map(t=>'t'+t.id),
  ];
  for(const from of sources){
    const src=node(from,board,state,m);
    const targets=new Set();
    if(src.kind==='t'){
      for(const v of board.tiles[src.i].vertices) targets.add('v'+v);
      for(const e of board.tiles[src.i].edges??[]){
        for(const t of board.edges[e]?.tiles??[]) if(t!==src.i) targets.add('t'+t);
      }
    } else {
      for(const t of board.vertices[src.i].tiles??[]) targets.add('t'+t);
      let frontier=[src.i];const seen=new Set(frontier);
      for(let depth=0;depth<3;depth++){
        const next=[];
        for(const v of frontier) for(const e of board.vertices[v].edges??[]){
          if(state.roads[e]!==state.turn) continue;
          const edge=board.edges[e],w=edge.a===v?edge.b:edge.a;
          if(seen.has(w)||state.buildings[w]&&state.buildings[w].owner!==state.turn) continue;
          seen.add(w);next.push(w);
          if(state.buildings[w]?.owner===state.turn) targets.add('v'+w);
        }
        frontier=next;
      }
    }
    for(const to of targets){
      const dest=node(to,board,state,m);
      if(!dest) continue;
      const type=dest.owner===null||dest.owner===state.turn?'march':dest.kind==='t'?'attack':'siege';
      const a={type,from,to,count:1};
      if(!legalOrder(a,board,state,m)) continue;
      const reserved=src.kind==='t'?m.sieges.reduce((n,s)=>n+(s?.from===src.i?s.count:0),0):0;
      const limit=Math.min(src.count-(src.kind==='t'?1+reserved:0),type==='march'?dest.cap-dest.count:10);
      for(let count=1;count<=limit;count++) actions.push({type,from,to,count});
    }
  }
  return actions;
}

function fight(attackers,defenders,random) {
  let a=attackers,d=defenders;const rounds=[];
  const die=()=>{const r=random();return 1+Math.floor((Number.isFinite(r)?Math.max(0,Math.min(r,1-Number.EPSILON)):0)*6);};
  while(a&&d){
    const attack=Array.from({length:Math.min(3,a)},die).sort((x,y)=>y-x);
    const defense=Array.from({length:Math.min(2,d)},die).sort((x,y)=>y-x);
    rounds.push({attack,defense});
    for(let i=0;i<Math.min(attack.length,defense.length);i++){
      if(attack[i]>defense[i]) d--;else a--;
    }
  }
  return {attackers:a,defenders:d,rounds,won:d===0};
}

function cleanSieges(m) {
  const reserved=new Map();
  for(let i=0;i<m.sieges.length;i++){
    const s=m.sieges[i];
    if(!s) continue;
    const n=reserved.get(s.from)??0;
    if(m.tiles[s.from]?.owner!==s.owner||m.tiles[s.from].count<=n+s.count) m.sieges[i]=null;
    else reserved.set(s.from,n+s.count);
  }
}

export function applyMilitary(a,board,state,m,random,pay) {
  if(!legalOrder(a,board,state,m)) return false;
  if(['reinforce','recruit','muster'].includes(a.type)){
    const count=placementCount(a);
    if(a.type==='reinforce') m.reinforcements-=count;
    else pay(state.turn,a.type==='recruit'?COST2:COST4);
    m.garrisons[a.vertex]+=count;
    return true;
  }
  const from=node(a.from,board,state,m),to=node(a.to,board,state,m);
  const setCount=(n,count,owner)=> {
    if(n.kind==='v') m.garrisons[n.i]=count;
    else m.tiles[n.i]=count?{owner,count}:null;
  };
  setCount(from,from.count-a.count,from.owner);
  if(a.type==='march') setCount(to,to.count+a.count,state.turn);
  else {
    m.attacked=true;
    const bonus=a.type==='siege'?BONUS[state.buildings[to.i].kind]:0;
    const defenders=to.count+bonus;
    const result=fight(a.count,defenders,random);
    const remaining=Math.min(to.count,result.defenders);
    if(a.type==='siege'){
      setCount(to,remaining,to.owner);
      if(result.won){
        setCount(from,from.count-a.count+result.attackers,from.owner);
        m.sieges[to.i]={owner:state.turn,from:from.i,count:result.attackers};
      }
    } else if(result.won) setCount(to,result.attackers,state.turn);
    else setCount(to,remaining,to.owner);
    m.lastBattle={from:a.from,to:a.to,sent:a.count,defenders,survivors:result.attackers,
      won:result.won,rounds:result.rounds};
  }
  m.orders--;
  cleanSieges(m);
  return true;
}

export function updateDominion(m,state) {
  const counts=state.players.map(p=>m.tiles.filter(t=>t?.owner===p.id).length);
  const high=Math.max(...counts),leaders=counts.flatMap((n,i)=>n===high?[i]:[]);
  if(high<5) m.dominion=null;
  else if(leaders.length===1) m.dominion=leaders[0];
  else if(!leaders.includes(m.dominion)) m.dominion=null;
}
