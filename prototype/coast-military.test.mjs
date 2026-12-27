import test from 'node:test';
import assert from 'node:assert/strict';
import { createMatch } from './coast-rules.mjs';

function board() {
  const tiles = [
    {id:0,resource:'wood',number:4,vertices:[0,1,2,3,4,5]},
    {id:1,resource:'brick',number:4,vertices:[2,1,6,7,8,9]},
    {id:2,resource:'desert',number:0,vertices:[10,11,12,13,14,15]},
  ];
  const vertices=Array.from({length:16},(_,id)=>({id,edges:[],neighbors:[],tiles:[]}));
  const edges=[];
  for(const t of tiles) {
    t.edges=[];
    for(let i=0;i<6;i++){
      const a=t.vertices[i], b=t.vertices[(i+1)%6];
      let e=edges.find(e=>(e.a===a&&e.b===b)||(e.a===b&&e.b===a));
      if(!e){e={id:edges.length,a,b,tiles:[]};edges.push(e);vertices[a].edges.push(e.id);vertices[b].edges.push(e.id);vertices[a].neighbors.push(b);vertices[b].neighbors.push(a);}
      e.tiles.push(t.id);t.edges.push(e.id);vertices[a].tiles.push(t.id);
    }
  }
  return {vertices,edges,tiles,ports:[]};
}
function game(random=()=>0) {
  return createMatch(board(),{players:2,random,settings:{mode:'conquest'}});
}
test('conquest starts with two troops per setup building and pre-roll reinforcements',()=>{
  const m=game();
  assert(m.state.military);
  const a=m.legalActions().find(a=>a.type==='settlement');
  assert(m.act(a));assert.equal(m.state.military.garrisons[a.vertex],2);
  while(m.state.phase.startsWith('setup')) assert(m.act(m.legalActions()[0]));
  assert.equal(m.state.military.reinforcements,1);
  assert(m.legalActions().some(a=>a.type==='reinforce'));
  assert(m.act({type:'roll'}));
  assert.equal(m.state.military.reinforcements,0);
  assert.equal(m.state.phase,'main');
});
test('classic has no military state or actions',()=>{
  const m=createMatch(board(),{players:2,random:()=>0});
  assert.equal(m.state.military,undefined);
  assert.equal(m.act({type:'reinforce',vertex:0}),false);
});
test('exact combat odds and military checkpoint validation',async()=>{
  const {winChance,validMilitary}=await import('./coast-military.mjs');
  assert.equal(winChance(1,1),15/36);
  assert.equal(winChance(0,1),0);
  assert.equal(winChance(1,0),1);
  assert(winChance(3,2)>winChance(2,2));
  const m=game();
  assert(validMilitary(m.state.military,m.board,m.state));
  const bad=structuredClone(m.state.military);bad.garrisons[0]=-1;
  assert.equal(validMilitary(bad,m.board,m.state),false);
});
test('movement, attack and malformed orders are atomic and conserve troops',()=>{
  const m=game();const s=m.state;
  s.phase='main';s.turn=s.actor=0;s.buildings[0]={owner:0,kind:'settlement'};
  s.military.garrisons[0]=4;
  assert(m.act({type:'march',from:'v0',to:'t0',count:4}));
  assert.equal(s.military.garrisons[0],0);assert.deepEqual(s.military.tiles[0],{owner:0,count:4});
  assert(m.act({type:'march',from:'t0',to:'t1',count:2}));
  s.military.tiles[1]={owner:1,count:1};
  const before=structuredClone(s);
  for(const action of [{type:'attack',from:'t0',to:'t1',count:0},{type:'attack',from:'t0',to:'t1',count:2},{type:'march',from:'t0',to:'t1',count:1}]){
    assert.equal(m.act(action),false);assert.deepEqual(s,before);
  }
  assert.equal(m.act({type:'attack',from:'t0',to:'t1',count:1}),false);
  s.military.orders=1;
  assert(m.act({type:'attack',from:'t0',to:'t1',count:1}));
  assert.equal(s.military.tiles[0].count,1);
  assert.equal(s.military.attacked,true);
});

test('paid recruitment respects costs and capacity without spending orders',()=>{
  const m=game(),s=m.state;s.phase='main';s.buildings[0]={owner:0,kind:'city'};
  Object.assign(s.players[0].resources,{wheat:3,sheep:1,ore:1});
  assert(m.act({type:'muster',vertex:0}));
  assert.equal(s.military.garrisons[0],4);assert.equal(s.military.orders,2);
  assert.equal(s.players[0].resources.wheat,1);assert.equal(s.players[0].resources.ore,0);
  assert(m.act({type:'recruit',vertex:0}));assert.equal(s.military.garrisons[0],6);
  const before=structuredClone(s);assert.equal(m.act({type:'muster',vertex:0}),false);
  assert.deepEqual(s,before);
});

test('siege preserves buildings, locks survivors and temporarily blocks settlement harvest',async()=>{
  let rolls=[.99,.99,.99,0,0,.99,.99,0], index=0, rolling=false;
  const m=game(()=>rolling?.2:rolls[index++%rolls.length]),s=m.state;
  index=0;
  s.phase='main';s.buildings[1]={owner:1,kind:'settlement'};
  s.buildings[8]={owner:1,kind:'city'};s.military.garrisons[1]=1;
  s.military.tiles[0]={owner:0,count:6};
  assert(m.act({type:'siege',from:'t0',to:'v1',count:4}));
  assert.equal(s.military.lastBattle.won,true);assert.equal(s.buildings[1].owner,1);
  assert.equal(s.military.sieges[1].owner,0);assert.equal(s.military.garrisons[1],0);
  const before=structuredClone(s);
  assert.equal(m.act({type:'march',from:'t0',to:'v1',count:2}),false);assert.deepEqual(s,before);
  const {validMilitary}=await import('./coast-military.mjs');
  assert(validMilitary(s.military,m.board,s));
  s.phase='roll';rolling=true;assert(m.act({type:'roll'}));
  assert.equal(s.players[1].resources.wood,0);
  assert.equal(s.players[0].resources.wood,1);
  assert(m.act({type:'end'}));assert(m.act({type:'roll'}));assert(m.act({type:'end'}));
  assert.equal(s.military.sieges[1],null);
});

test('road movement stops at rivals and respects the three-edge limit',()=>{
  const m=game(),s=m.state;s.phase='main';
  s.buildings[0]={owner:0,kind:'settlement'};
  s.buildings[3]={owner:0,kind:'settlement'};
  s.military.garrisons[0]=3;
  const edge=(a,b)=>m.board.edges.find(e=>e.a===a&&e.b===b||e.a===b&&e.b===a).id;
  for(const [a,b] of [[0,1],[1,2],[2,3]]) s.roads[edge(a,b)]=0;
  assert(m.legalActions().some(a=>a.type==='march'&&a.from==='v0'&&a.to==='v3'&&a.count===3));
  s.buildings[2]={owner:1,kind:'settlement'};
  const before=structuredClone(s);
  assert.equal(m.act({type:'march',from:'v0',to:'v3',count:1}),false);
  assert.deepEqual(s,before);
});

test('knights remain separate from troops and return to the pre-roll phase',()=>{
  const m=game(),s=m.state;s.phase='roll';s.players[0].development.knight=1;
  s.buildings[0]={owner:0,kind:'settlement'};s.military.garrisons[0]=2;
  assert(m.act({type:'knight'}));assert.equal(s.players[0].knights,1);
  assert(m.act({type:'robber',tile:0}));assert.equal(s.phase,'roll');
  assert.equal(s.military.garrisons[0],2);assert(m.act({type:'roll'}));
  assert.equal(s.military.garrisons[0],3);
});

test('siege rejects the last building and corrupted battle records',async()=>{
  const m=game(),s=m.state;s.phase='main';s.buildings[1]={owner:1,kind:'city'};
  s.military.tiles[0]={owner:0,count:5};
  const before=structuredClone(s);
  assert.equal(m.act({type:'siege',from:'t0',to:'v1',count:4}),false);
  assert.deepEqual(s,before);
  const {validMilitary}=await import('./coast-military.mjs');
  const bad=structuredClone(s.military);bad.lastBattle={from:'t0',to:'v1'};
  assert.equal(validMilitary(bad,m.board,s),false);
});

test('dominion requires five tiles and a tied incumbent keeps the award',()=>{
  const b=board();
  while(b.tiles.length<10) b.tiles.push({id:b.tiles.length,resource:'desert',number:0,vertices:[],edges:[]});
  const m=createMatch(b,{players:2,random:()=>0,settings:{mode:'conquest'}}),s=m.state;
  s.phase='roll';
  for(let i=0;i<5;i++) s.military.tiles[i]={owner:0,count:1};
  assert(m.act({type:'roll'}));assert.equal(s.military.dominion,0);assert.equal(s.players[0].points,2);
  for(let i=5;i<10;i++) s.military.tiles[i]={owner:1,count:1};
  s.phase='roll';assert(m.act({type:'roll'}));assert.equal(s.military.dominion,0);
  s.military.tiles[0]={owner:1,count:1};
  s.phase='roll';assert(m.act({type:'roll'}));assert.equal(s.military.dominion,1);
  assert.equal(s.players[0].points,0);assert.equal(s.players[1].points,2);
});
