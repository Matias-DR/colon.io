import test from 'node:test';
import assert from 'node:assert/strict';
import { longestRoadLength, updateAwards } from './coast-scoring.mjs';
test('longest road does not reuse edges',()=>{
 const board={vertices:[0,1,2,3].map(id=>({id,edges:[]})),edges:[{id:0,a:0,b:1},{id:1,a:1,b:2},{id:2,a:1,b:3}]};
 const buildings=[null,null,null,null], roads=[0,0,0];
 assert.equal(longestRoadLength(board,roads,buildings,0),2);
});

test('the largest army needs three played knights, retains ties, and transfers at a clear lead', () => {
  const board={vertices:[],edges:[]};
  const state={roads:[],buildings:[],longestRoad:null,largestArmy:null,
    players:[0,1].map(id=>({id,knights:0,development:{vp:0}}))};
  const score=(a,b)=>{state.players[0].knights=a;state.players[1].knights=b;updateAwards(board,state);};
  score(2,1);assert.equal(state.largestArmy,null);
  score(3,2);assert.equal(state.largestArmy,0);assert.equal(state.players[0].publicPoints,2);
  score(3,3);assert.equal(state.largestArmy,0);
  score(3,4);assert.equal(state.largestArmy,1);assert.deepEqual(state.players.map(p=>p.publicPoints),[0,2]);
});

test('Longest Road requires five edges and counts a lone edge blocked at both ends', () => {
 const board={vertices:[0,1,2,3,4,5].map(id=>({id,edges:[]})),edges:[0,1,2,3,4].map(id=>({id,a:id,b:id+1}))};
 const roads=[0,0,0,0,null], buildings=[null,null,null,null,null,null];
 const state={players:Array.from({length:4},(_,id)=>({id,knights:0,development:{vp:0}})),roads,buildings,longestRoad:null,largestArmy:null};
 updateAwards(board,state); assert.equal(state.longestRoad,null);
 roads[4]=0; updateAwards(board,state); assert.equal(state.longestRoad,0);
 roads.fill(null); roads[0]=0; buildings[0]={owner:1,kind:'settlement'}; buildings[1]={owner:2,kind:'settlement'}
 assert.equal(longestRoadLength(board,roads,buildings,0),1);
});
