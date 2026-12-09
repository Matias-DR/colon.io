import test from 'node:test';
import assert from 'node:assert/strict';
import { createPilot } from './coast-bot.mjs';
import { createMatch } from './coast-rules.mjs';
import { generateIsland } from './coast-map.mjs';
import { randomStream } from './coast-shared.mjs';

test('a rival accepts scarce grain for spare timber, not the reverse', () => {
  const hand={ wood:4,brick:0,sheep:0,wheat:1,ore:0 };
  const response=(give,get)=>createPilot()({
    board:{signature:'negotiation'},
    state:{phase:'offer',actor:1,players:[{}, {resources:hand}],offer:{from:0,to:1,give,get}},
    legalActions:()=>[{type:'accept'},{type:'decline'}],
  }).type;
  assert.equal(response({wheat:1},{wood:1}),'accept');
  assert.equal(response({wood:1},{wheat:1}),'decline');
  assert.equal(response({wood:3},{ore:1}),'decline');
});

function run(seed, offers=true) {
  const random=randomStream(seed);
  const match=createMatch(generateIsland(seed),{random});
  const pilots=Array.from({length:4},()=>createPilot({offers}));
  let actions=0;
  while(match.state.phase!=='finished'&&match.state.turnNumber<1800&&actions<40000) {
    const legal=match.legalActions();
    const action=pilots[match.state.actor](match);
    assert.ok(action===null ? legal.length===0 : legal.some(candidate=>JSON.stringify(candidate)===JSON.stringify(action)),`seed=${seed}, phase=${match.state.phase}, action=${JSON.stringify(action)}`);
    if(action===null) break;
    assert.equal(match.act(action),true,`seed=${seed}, phase=${match.state.phase}, action=${JSON.stringify(action)}`);
    actions++;
  }
  return {match,actions};
}

test('pilot returns a public legal command in every phase and respects offers:false',()=>{
  const match=createMatch(generateIsland('pilot-phase'),{random:randomStream('rules')});
  const pilot=createPilot({offers:false});
  for(let i=0;i<8;i++){const action=pilot(match);assert.ok(match.legalActions().some(item=>JSON.stringify(item)===JSON.stringify(action)));assert.equal(match.act(action),true);}
  const noOffer=createMatch(generateIsland('pilot-no-offers'),{random:randomStream('setup')});
  const noOfferPilot=createPilot({offers:false});
  while(noOffer.state.phase==='setup-settlement'||noOffer.state.phase==='setup-road') noOffer.act(noOfferPilot(noOffer));
  noOffer.state.phase='main'; noOffer.state.turn=noOffer.state.actor=0;
  noOffer.state.players[0].resources.wood=3;
  assert.notEqual(noOfferPilot(noOffer).type,'offer');
});

test('all-bot match finishes naturally through legal public actions',()=>{
  for(const seed of ['pilot-match-a','pilot-match-b','pilot-match-c']) {
    const {match,actions}=run(seed);
    assert.equal(match.state.phase,'finished',`${seed}: stopped at ${match.state.turnNumber}, ${actions} actions`);
    assert.ok(match.state.players[match.state.winner].points>=10);
    assert.ok(match.state.turnNumber<1800);
  }
});
