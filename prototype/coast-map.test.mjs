import test from 'node:test';
import assert from 'node:assert/strict';
import { generateIsland } from './coast-map.mjs';
import { RESOURCES } from './coast-shared.mjs';

const adjacent = (a,b) => Math.max(Math.abs(a.q-b.q),Math.abs(a.r-b.r),Math.abs(a.q+a.r-b.q-b.r)) === 1;

test('each island certifies eight nonadjacent, diverse, productive opening sites', () => {
  for (const seed of ['coastal-openings-58', ...Array.from({length:100}, (_,i)=>'harbor-'+i)]) {
    const b=generateIsland(seed), spots=new Set(b.openingSites);
    assert.equal(spots.size, 8);
    for (const v of spots) {
      const ts=b.vertices[v].tiles.map(n=>b.tiles[n]).filter(t=>t.number);
      assert.ok(new Set(ts.map(t=>t.resource)).size>=2);
      assert.ok(ts.reduce((sum,t)=>sum+6-Math.abs(7-t.number),0)>=8);
      assert.ok(b.vertices[v].neighbors.every(n=>!spots.has(n)));
    }
  }
});

test('roads meet across tile boundaries and four players can found useful settlements', () => {
  for (let i = 0; i < 200; i++) {
    const { tiles, vertices, edges, ports } = generateIsland('crossings-' + i);
    const pairs = tiles.flatMap(t => tiles.filter(u => t.id < u.id && adjacent(t, u)).map(u => [t,u]));
    assert.equal(edges.filter(e => e.tiles.length === 2).length, pairs.length, 'one shared edge per neighboring pair');
    for (const [a,b] of pairs) assert.equal(a.vertices.filter(v => b.vertices.includes(v)).length, 2);
    const seen = new Set([0]);
    for (const v of seen) for (const n of vertices[v].neighbors) seen.add(n);
    assert.equal(seen.size, vertices.length, 'roads span the island');
    const openings = [];
    for (const v of vertices.filter(v => v.tiles.filter(n => tiles[n].number).length >= 2)) {
      if (v.neighbors.every(n => !openings.includes(n))) openings.push(v.id);
    }
    assert.ok(openings.length >= 8, 'at least eight mutually legal productive opening sites');
    assert.equal(new Set(ports.flatMap(p => [edges[p.edge].a, edges[p.edge].b])).size, 18);
  }
});
const canonical = (tiles) => {
  const variants = [];
  for (let reflected=0; reflected<2; reflected++) for(let rot=0;rot<6;rot++) {
    const coords=tiles.map(({q,r})=> { let x=reflected ? -q-r : q, y=r; for(let i=0;i<rot;i++) [x,y]=[-y,x+y]; return [x,y]; });
    const minQ=Math.min(...coords.map(p=>p[0])), minR=Math.min(...coords.map(p=>p[1]));
    variants.push(coords.map(([q,r])=>`${q-minQ},${r-minR}`).sort().join(';'));
  }
  return variants.sort()[0];
};

test('generator is stable and makes a playable, varied connected island', () => {
  const signatures = new Set();
  for (let i=0;i<200;i++) {
    const board=generateIsland(`sëed-${i}`);
    assert.deepEqual(generateIsland(`sëed-${i}`),board,`seed ${i} repeats`);
    assert.equal(board.tiles.length,19);
    assert.equal(board.tiles.filter(t=>t.resource==='desert'&&t.number===0).length,1);
    assert.deepEqual(RESOURCES.map(r=>board.tiles.filter(t=>t.resource===r).length),[4,3,4,4,3]);
    assert.equal(board.tiles.filter(t=>t.number===6||t.number===8).length,4);
    for(const tile of board.tiles) for(const other of board.tiles) if(tile.id<other.id&&adjacent(tile,other)) assert.ok(!([6,8].includes(tile.number)&&[6,8].includes(other.number)));
    const seen=new Set([board.tiles[0].id]), queue=[board.tiles[0]];
    while(queue.length){const t=queue.shift(); for(const n of board.tiles) if(!seen.has(n.id)&&adjacent(t,n)){seen.add(n.id);queue.push(n);}}
    assert.equal(seen.size,19,'all playable land connected');
    assert.equal(board.ports.length,9);
    assert.equal(new Set(board.ports.map(p=>p.edge)).size,9);
    const generic=board.ports.filter(p=>p.resource===null).length;
    assert.equal(generic,4);
    assert.deepEqual(RESOURCES.map(r=>board.ports.filter(p=>p.resource===r).length),[1,1,1,1,1]);
    assert.ok(board.edges.length>0&&board.vertices.length>0);
    assert.ok(board.vertices.filter(v=>v.tiles.some(i=>board.tiles[i].resource!=='desert')&&v.tiles.length>0).length>=8);
    signatures.add(canonical(board.tiles));
    assert.equal(board.signature, canonical(board.tiles));
  }
  assert.ok(signatures.size>=20,`only ${signatures.size} distinct silhouettes`);
});

test('unusual seed strings are safe and stable', () => {
  for(const seed of ['', '🌊', '\u0000\ud800\n', 'x'.repeat(10000)]) assert.deepEqual(generateIsland(seed),generateIsland(seed));
});
