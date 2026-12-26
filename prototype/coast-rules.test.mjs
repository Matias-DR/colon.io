import test from 'node:test';
import assert from 'node:assert/strict';
import { createMatch } from './coast-rules.mjs';
import { longestRoadLength, updateAwards } from './coast-scoring.mjs';

function fixture() {
  const vertices = Array.from({length: 16}, (_, id) => ({id, edges: [], neighbors: [], tiles:[]}));
  const edges = Array.from({length: 16}, (_, id) => ({id, a:id, b:(id+1)%16, tiles:[]}));
  for (const e of edges) { vertices[e.a].edges.push(e.id); vertices[e.b].edges.push(e.id); vertices[e.a].neighbors.push(e.b); vertices[e.b].neighbors.push(e.a); }
  const tiles = [{id:0,resource:'wood',number:4,vertices:[0,1,2,3,4,5],edges:[0,1,2,3,4,5]}, {id:1,resource:'desert',number:0,vertices:[],edges:[]}];
  return {vertices,edges,tiles,ports:[]};
}
const passSetup = (m) => { const vertices=[0,4,8,12,14,10,6,2], edges=[0,4,8,12,14,10,6,2]; for(let i=0;i<vertices.length;i++){m.act({type:'settlement',vertex:vertices[i]});m.act({type:'road',edge:edges[i]});} };

test('configured victory points determine when the active player wins', () => {
 const m=createMatch(fixture(),{random:()=>0,settings:{victoryPoints:5}}); passSetup(m);
 for(const vertex of [0,4,8,12,14]) m.state.buildings[vertex]={owner:0,kind:'settlement'};
 assert.equal(m.act({type:'roll'}),true);
 assert.equal(m.state.winner,0); assert.equal(m.state.phase,'finished');
});

test('configured discard limit triggers only above the limit and discards half', () => {
 let rolling=false, i=0; const m=createMatch(fixture(),{settings:{discardLimit:3},random:()=>rolling?[0,5/6][i++%2]:0});
 passSetup(m); m.state.players[0].resources={wood:4,brick:0,sheep:0,wheat:0,ore:0};
 m.state.players[1].resources={wood:3,brick:0,sheep:0,wheat:0,ore:0}; rolling=true;
 assert.equal(m.act({type:'roll'}),true); assert.equal(m.state.phase,'discard');
 assert.deepEqual(m.state.discardQueue,[{seat:0,remaining:2}]);
});

test('disabled player trades reject both offer forms while retaining bank trades', () => {
 const m=createMatch(fixture(),{random:()=>0,settings:{playerTrades:false}}); passSetup(m); m.act({type:'roll'});
 m.state.players[0].resources.wood=4;
 assert(!m.legalActions().some(a=>a.type==='offer'));
 const before=structuredClone(m.state);
 for(const extra of [{},{player:1}]) assert.equal(m.act({type:'offer',give:{wood:1},get:{brick:1},...extra}),false);
 assert.deepEqual(m.state,before);
 assert(m.legalActions().some(a=>a.type==='bank'&&a.give==='wood'&&a.get==='brick'));
 assert.equal(m.act({type:'bank',give:'wood',get:'brick'}),true);
});

test('setup snake, production, legal graph constraints and atomic invalid action', () => {
 const m=createMatch(fixture(),{random:()=>0});
 assert.equal(m.state.actor,0); assert(m.legalActions().some(a=>a.type==='settlement'));
 passSetup(m); assert.equal(m.state.phase,'roll');
 assert.deepEqual(m.state.players[0].resources,{wood:1,brick:0,sheep:0,wheat:0,ore:0});
 const before=structuredClone(m.state); assert.equal(m.act({type:'road',edge:99}),false); assert.deepEqual(m.state,before);
 assert.equal(m.act({type:'roll'}),true); assert.equal(m.state.phase,'main');
});

test('production respects finite bank; offers require consent and malformed actors are atomic', () => {
 const m=createMatch(fixture(),{random:()=>0}); passSetup(m); m.state.bank.wood=1;
 m.act({type:'roll'}); assert.equal(m.state.bank.wood,1);
 const p=m.state.turn; m.state.players[(p+1)%4].resources.brick=1; const before=structuredClone(m.state);
 assert.equal(m.act({type:'offer',player:99,give:{wood:1},get:{brick:1}}),false); assert.deepEqual(m.state,before);
 assert.equal(m.act({type:'offer',player:(p+1)%4,give:{wood:1},get:{brick:1}}),true);
 assert.equal(m.state.players[p].resources.wood,1); assert.equal(m.act({type:'accept'}),true);
});

test('longest road is edge-simple and cut at rival building; tie retains holder', () => {
 const board=fixture(), roads=Array(16).fill(null), buildings=Array(16).fill(null);
 roads[0]=roads[1]=roads[2]=roads[3]=roads[4]=0; roads[5]=roads[6]=roads[7]=roads[8]=roads[9]=1;
 assert.equal(longestRoadLength(board,roads,buildings,0),5);
 const state={players:[{id:0},{id:1},{id:2},{id:3}],longestRoad:0};
 updateAwards(board,state,roads,buildings); assert.equal(state.longestRoad,0);
 buildings[2]={owner:1,kind:'settlement'}; assert.equal(longestRoadLength(board,roads,buildings,0),3);
 updateAwards(board,state,roads,buildings); assert.equal(state.longestRoad,1);
});



test('bank trade is 4:1 and pre-roll Road Building returns to roll when no roads are legal', () => {
 const m=createMatch(fixture(),{random:()=>0}); passSetup(m); const p=m.state.turn;
 m.state.players[p].resources.wood=4; m.act({type:'roll'}); assert.equal(m.act({type:'bank',give:'wood',get:'brick'}),true);
 assert.equal(m.state.players[p].resources.wood,0); assert.equal(m.state.players[p].resources.brick,1);
 m.state.players[p].development['road-building']=1; m.state.phase='roll';
 m.state.roads.fill(p);
 assert.equal(m.act({type:'road-building'}),false); assert.equal(m.state.phase,'roll'); assert.equal(m.state.players[p].development['road-building'],1);
});

test('seven discards exactly half before moving the robber', () => {
 const sequence=[0,5/6]; let i=0; const m=createMatch(fixture(),{random:()=>sequence[i++%2]}); passSetup(m);
 m.state.players[0].resources.wood=8;
 assert.equal(m.act({type:'roll'}),true); assert.equal(m.state.phase,'discard');
 for(let n=0;n<4;n++)assert.equal(m.act({type:'discard',resource:'wood'}),true);
 assert.equal(m.state.players[0].resources.wood,4); assert.equal(m.state.phase,'robber');
 assert.equal(m.act({type:'robber',tile:0}),true); assert.equal(m.state.phase,'main');
});


test('city action pays the city cost, upgrades the owned settlement and frees its settlement piece', () => {
 const m=createMatch(fixture(),{random:()=>0}); passSetup(m); m.act({type:'roll'}); const p=m.state.turn,vertex=2;
 Object.assign(m.state.players[p].resources,{wheat:2,ore:3});
 assert(m.legalActions().some(a=>a.type==='city'&&a.vertex===vertex));
 const points=m.state.players[p].points; assert.equal(m.act({type:'city',vertex}),true);
 assert.deepEqual(m.state.buildings[vertex],{owner:p,kind:'city'});
 assert.equal(m.state.players[p].resources.ore,0); assert.equal(m.state.players[p].points,points+1);
});

test('newly bought development cards cannot be played until a later own turn', () => {
 const m=createMatch(fixture(),{random:()=>0}); passSetup(m); const p=m.state.turn;
 m.state.phase='main'; m.state.deck=['knight']; Object.assign(m.state.players[p].resources,{sheep:1,wheat:1,ore:1});
 assert.equal(m.act({type:'buy'}),true); assert.equal(m.state.players[p].development.knight,1);
 assert.equal(m.act({type:'knight'}),false);
 for(let seat=0;seat<4;seat++){if(seat===0&&m.state.phase==='main')m.act({type:'end'});else{m.act({type:'roll'});m.act({type:'end'});}}
 assert.equal(m.state.turn,p); assert(m.legalActions().some(a=>a.type==='knight'));
});


test('pre-roll Road Building resolves free roads, then returns to the roll phase', () => {
 const m=createMatch(fixture(),{random:()=>0}); passSetup(m); const p=m.state.turn;
 m.state.players[p].development['road-building']=1;
 assert(m.legalActions().some(a=>a.type==='road-building'));
 assert.equal(m.act({type:'road-building'}),true); assert.equal(m.state.phase,'free-road');
 let count=0; while(m.state.phase==='free-road'){const road=m.legalActions().find(a=>a.type==='road');assert(road);assert.equal(m.act(road),true);count++;}
 assert(count>0); assert.equal(m.state.phase,'roll');
});

test('pre-roll Plenty and Monopoly keep the roll available with every choice represented', () => {
 const m=createMatch(fixture(),{random:()=>0}); passSetup(m); const p=m.state.turn,me=m.state.players[p];
 me.development.plenty=1; me.development.monopoly=1;
 const actions=m.legalActions(); assert.equal(actions.filter(a=>a.type==='plenty').length,25); assert.equal(actions.filter(a=>a.type==='monopoly').length,5);
 assert.equal(m.act({type:'plenty',first:'wood',second:'brick'}),true); assert.equal(m.state.phase,'roll');
 assert.equal(m.act({type:'roll'}),true); assert.equal(m.state.phase,'main');
});


test('a bank shortage suppresses only that resource, not other claims on the same roll', () => {
 const board=fixture(); board.tiles.push({id:2,resource:'brick',number:4,vertices:[7,8,9,10,11,12],edges:[7,8,9,10,11,12]});
 const m=createMatch(board,{random:()=>0.2}); m.state.phase='roll'; m.state.robber=1; m.state.buildings[0]={owner:0,kind:'settlement'}; m.state.buildings[7]={owner:1,kind:'settlement'};
 m.state.bank.wood=0; assert.equal(m.act({type:'roll'}),true);
 assert.equal(m.state.players[0].resources.wood,0); assert.equal(m.state.players[1].resources.brick,1);
});

test('a player may buy multiple affordable development cards in one turn', () => {
 const m=createMatch(fixture(),{random:()=>0}); m.state.phase='main'; m.state.deck=['knight','vp'];
 Object.assign(m.state.players[0].resources,{sheep:2,wheat:2,ore:2});
 assert(m.legalActions().some(a=>a.type==='buy')); assert.equal(m.act({type:'buy'}),true); assert(m.legalActions().some(a=>a.type==='buy'));
 assert.equal(m.act({type:'buy'}),true); assert.equal(m.state.players[0].development.knight,1); assert.equal(m.state.players[0].development.vp,1);
 assert.equal(m.state.players[0].resources.sheep,0);
});

test('accept is not advertised until the recipient can cover the requested bundle', () => {
 const m=createMatch(fixture(),{random:()=>0}); m.state.phase='main'; m.state.players[0].resources.wood=1;
 assert.equal(m.act({type:'offer',player:1,give:{wood:1},get:{brick:1}}),true);
 assert(!m.legalActions().some(a=>a.type==='accept')); const before=structuredClone(m.state);
 assert.equal(m.act({type:'accept'}),false); assert.deepEqual(m.state,before);
 m.state.players[1].resources.brick=1; assert(m.legalActions().some(a=>a.type==='accept'));
});

test('Plenty does not advertise or consume a card for a bank-short pair in roll or main', () => {
 const m=createMatch(fixture(),{random:()=>0}); m.state.players[0].development.plenty=1; m.state.bank.wood=0;
 for(const phase of ['roll','main']){m.state.phase=phase; const actions=m.legalActions().filter(a=>a.type==='plenty');
 assert(actions.length>0); assert(actions.every(a=>a.first!=='wood'&&a.second!=='wood'));
 assert.equal(m.act({type:'plenty',first:'wood',second:'brick'}),false); assert.equal(m.state.players[0].development.plenty,1); }
});

test('Road Building is not legal or consumable when no road can be placed', () => {
 const m=createMatch(fixture(),{random:()=>0}); m.state.phase='roll'; m.state.players[0].development['road-building']=1; m.state.roads.fill(0);
 assert(!m.legalActions().some(a=>a.type==='road-building')); assert.equal(m.act({type:'road-building'}),false); assert.equal(m.state.players[0].development['road-building'],1);
});

test('end checks the arriving player for victory and reveals victory points', () => {
 const m=createMatch(fixture(),{random:()=>0}); m.state.phase='main'; m.state.players[1].development.vp=10;
 assert.equal(m.act({type:'end'}),true); assert.equal(m.state.winner,1); assert.equal(m.state.phase,'finished'); assert.equal(m.state.players[1].publicPoints,10);
});

test('a knight steals once from the only eligible rival and returns to the roll', () => {
 const m = createMatch(fixture(), {random:()=>0});
 m.state.phase = 'roll';
 const [actor, rival, empty] = m.state.players;
 actor.development.knight = 1;
 actor.resources.ore = 1;
 rival.resources.wood = 2;
 m.state.buildings[0] = {owner:1, kind:'settlement'};
 m.state.buildings[2] = {owner:1, kind:'city'};
 m.state.buildings[4] = {owner:2, kind:'settlement'};
 m.state.buildings[5] = {owner:0, kind:'settlement'};
 assert.equal(m.act({type:'knight'}), true);
 assert.equal(m.act({type:'robber', tile:0}), true);
 assert.equal(m.state.robber, 0);
 assert.equal(m.state.phase, 'roll');
 assert.equal(m.act({type:'steal', player:1}), false);
 assert.equal(actor.resources.wood, 1);
 assert.equal(rival.resources.wood, 1);
 assert.equal(empty.resources.wood, 0);
});

test('two eligible rivals require a choice and only the selected rival loses a card', () => {
 const m = createMatch(fixture(), {random:()=>0});
 m.state.phase = 'robber';
 const [actor, first, second] = m.state.players;
 first.resources.wood = second.resources.wood = 1;
 m.state.buildings[0] = {owner:1, kind:'settlement'};
 m.state.buildings[2] = {owner:2, kind:'settlement'};
 assert.equal(m.act({type:'robber', tile:0}), true);
 assert.equal(m.state.phase, 'steal');
 assert.deepEqual(m.legalActions(), [{type:'steal', player:1}, {type:'steal', player:2}]);
 assert.equal(actor.resources.wood, 0);
 assert.equal(m.act({type:'steal', player:2}), true);
 assert.equal(m.state.phase, 'main');
 assert.equal(actor.resources.wood, 1);
 assert.equal(first.resources.wood, 1);
 assert.equal(second.resources.wood, 0);
});

test('the robber draws one random card from the selected hand, counting duplicate cards', () => {
 for (const [draw, resource] of [[0, 'wood'], [0.6, 'wood'], [0.99, 'ore']]) {
  const m = createMatch(fixture(), {random:()=>draw});
  m.state.phase = 'robber';
  const [actor, rival, selected] = m.state.players;
  rival.resources.brick = 1;
  Object.assign(selected.resources, {wood:2, ore:1});
  m.state.buildings[0] = {owner:1, kind:'settlement'};
  m.state.buildings[2] = {owner:2, kind:'city'};
  const expected = structuredClone(m.state.players.map(p => p.resources));
  const bank = {...m.state.bank};
  assert.equal(m.act({type:'robber', tile:0}), true);
  assert.deepEqual(m.state.players.map(p => p.resources), expected);
  assert.equal(m.act({type:'steal', player:selected.id}), true);
  expected[actor.id][resource]++;
  expected[selected.id][resource]--;
  assert.deepEqual(m.state.players.map(p => p.resources), expected);
  assert.deepEqual(m.state.bank, bank);
  assert.equal(m.state.phase, 'main');
 }
});

test('placing the robber next to an empty rival takes nothing, even with development cards', () => {
 const m = createMatch(fixture(), {random:()=>0});
 m.state.phase = 'robber';
 m.state.players[1].development.knight = 1;
 m.state.buildings[0] = {owner:1, kind:'settlement'};
 const before = structuredClone(m.state.players);
 assert.equal(m.act({type:'robber', tile:0}), true);
 assert.equal(m.state.robber, 0);
 assert.equal(m.state.phase, 'main');
 for (const player of m.state.players) {
  assert.deepEqual(player.resources, before[player.id].resources);
  assert.deepEqual(player.development, before[player.id].development);
 }
});

test('the robber blocks every owner on its tile only, until it moves', () => {
 const board = fixture();
 board.tiles.push({id:2, resource:'brick', number:4, vertices:[7,8,9,10,11,12], edges:[7,8,9,10,11,12]});
 const m = createMatch(board, {random:()=>0.2});
 const {players, buildings, bank} = m.state;
 m.state.phase = 'roll';
 players[0].development.knight = players[1].development.knight = 1;
 buildings[0] = {owner:0, kind:'settlement'};
 buildings[2] = {owner:1, kind:'city'};
 buildings[7] = {owner:2, kind:'settlement'};
 const initial = {...bank};
 assert.equal(m.act({type:'knight'}), true);
 assert.equal(m.act({type:'robber', tile:0}), true);
 assert.equal(m.act({type:'roll'}), true);
 assert.deepEqual(players.map(p => p.resources.wood), [0,0,0,0]);
 assert.equal(bank.wood, initial.wood);
 assert.equal(players[2].resources.brick, 1);
 assert.deepEqual(m.harvest, [{owner:2, tile:2, resource:'brick', amount:1}]);
 assert.equal(m.act({type:'end'}), true);
 assert.equal(m.act({type:'knight'}), true);
 assert.equal(m.act({type:'robber', tile:1}), true);
 assert.equal(m.act({type:'roll'}), true);
 assert.deepEqual(players.map(p => p.resources.wood), [1,2,0,0]);
 assert.equal(bank.wood, initial.wood - 3);
});

test('steal cannot overwrite a victory reached by award scoring', () => {
 const m=createMatch(fixture(),{random:()=>0}); m.state.turn=0; m.state.actor=0; m.state.phase='steal'; m.state.robber=0;
 m.state.buildings[0]={owner:1,kind:'settlement'}; m.state.players[1].resources.wood=1; m.state.players[0].development.vp=10;
 assert.equal(m.act({type:'steal',player:1}),true); assert.equal(m.state.phase,'finished'); assert.equal(m.state.winner,0); assert.equal(m.state.players[0].publicPoints,10);
});
test('specific port rate is shared by legal actions and bank trade mutation', () => {
  const board = {
    vertices: Array.from({ length: 16 }, (_, id) => ({ id, edges: [], neighbors: [] })),
    edges: Array.from({ length: 16 }, (_, id) => ({ id, a: id, b: (id + 1) % 16 })),
    tiles: [{ id: 0, resource: 'desert', number: 0, vertices: [], edges: [] }],
    ports: [{ edge: 15, resource: 'wood' }],
  };
  for (const edge of board.edges) {
    board.vertices[edge.a].edges.push(edge.id);
    board.vertices[edge.b].edges.push(edge.id);
    board.vertices[edge.a].neighbors.push(edge.b);
    board.vertices[edge.b].neighbors.push(edge.a);
  }
  const match = createMatch(board, { random: () => 0 });
  match.state.phase = 'main';
  match.state.buildings[0] = { owner: 0, kind: 'settlement' };
  match.state.players[0].resources.wood = 2;
  const exchange = { type: 'bank', give: 'wood', get: 'brick' };
  assert(match.legalActions().some(action => JSON.stringify(action) === JSON.stringify(exchange)));
  assert.equal(match.act(exchange), true);
  assert.equal(match.state.players[0].resources.wood, 0);
  assert.equal(match.state.players[0].resources.brick, 1);
});

test('harvest receipts identify only paid tile production and starting grants', () => {
 const board=fixture(), m=createMatch(board,{random:()=>0.2});
 m.act({type:'settlement',vertex:0});
 assert.deepEqual(m.harvest,[]);
 m.act({type:'road',edge:0});
 m.act({type:'settlement',vertex:8}); m.act({type:'road',edge:8});
 m.act({type:'settlement',vertex:12}); m.act({type:'road',edge:12});
 m.act({type:'settlement',vertex:10}); m.act({type:'road',edge:10});
 m.act({type:'settlement',vertex:6}); m.act({type:'road',edge:6});
 m.act({type:'settlement',vertex:2});
 assert.deepEqual(m.harvest,[{owner:2,tile:0,resource:'wood',amount:1}]);
 m.act({type:'road',edge:2});
 m.act({type:'settlement',vertex:4}); m.act({type:'road',edge:4});
 m.act({type:'settlement',vertex:14}); m.act({type:'road',edge:14});
 m.state.buildings[0].kind='city';
 m.act({type:'roll'});
 assert.deepEqual(m.harvest,[
  {owner:0,tile:0,resource:'wood',amount:2},
  {owner:2,tile:0,resource:'wood',amount:1},
  {owner:1,tile:0,resource:'wood',amount:1},
 ]);
 m.state.phase='roll'; m.state.bank.wood=1; m.act({type:'roll'});
 assert.deepEqual(m.harvest,[]);
});
