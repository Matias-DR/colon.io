import { RESOURCES, randomStream, shuffled } from './coast-shared.mjs';

const RADIUS = 50;
const DIRECTIONS = [[1,0],[1,-1],[0,-1],[-1,0],[-1,1],[0,1]];
const key = (q,r) => `${q},${r}`;
const distance = (a,b) => Math.max(Math.abs(a.q-b.q),Math.abs(a.r-b.r),Math.abs(a.q+a.r-b.q-b.r));
const neighbors = ({q,r}) => DIRECTIONS.map(([dq,dr])=>({q:q+dq,r:r+dr}));
const coordTransform = (q,r,rotation,reflect) => {
  let x=reflect ? -q-r : q, y=r;
  for(let i=0;i<rotation;i++) [x,y]=[-y,x+y];
  return [x,y];
};
function signatureOf(tiles) {
  const forms=[];
  for(let reflect=0;reflect<2;reflect++) for(let rotation=0;rotation<6;rotation++) {
    const points=tiles.map(t=>coordTransform(t.q,t.r,rotation,reflect));
    const minQ=Math.min(...points.map(p=>p[0])), minR=Math.min(...points.map(p=>p[1]));
    forms.push(points.map(([q,r])=>`${q-minQ},${r-minR}`).sort().join(';'));
  }
  return forms.sort()[0];
}

function makeShape(random) {
  const candidates=[];
  for(let q=-3;q<=3;q++) for(let r=-3;r<=3;r++) if(distance({q,r},{q:0,r:0})<=3)candidates.push({q,r});
  for(let attempt=0;attempt<48;attempt++) {
    const chosen=[{q:0,r:0}], used=new Set([key(0,0)]);
    while(chosen.length<19) {
      const frontier=new Map();
      for(const cell of chosen) for(const n of neighbors(cell)) if(candidates.some(c=>c.q===n.q&&c.r===n.r)&&!used.has(key(n.q,n.r))) frontier.set(key(n.q,n.r),n);
      const options=[...frontier.values()];
      // Prefer compact silhouettes without forcing the same radial outline.
      const weighted=[];
      for(const option of options) {
        const contact=neighbors(option).filter(n=>used.has(key(n.q,n.r))).length;
        const weight=1+contact*contact;
        for(let i=0;i<weight;i++) weighted.push(option);
      }
      const next=weighted[Math.floor(random()*weighted.length)];
      if(!next) break;
      chosen.push(next); used.add(key(next.q,next.r));
    }
    if(chosen.length===19) return chosen;
  }
  return candidates.slice(0,19);
}

function assignNumbers(tiles, random) {
  const numbers=shuffled([2,3,3,4,4,5,5,6,6,8,8,9,9,10,10,11,11,12],random);
  const reds=[6,8,6,8];
  // Find four non-adjacent sites; sorted by constrained degree avoids pathological retries.
  const order=shuffled(tiles.filter(t=>t.resource!=='desert'),random).sort((a,b)=>neighbors(b).filter(n=>tiles.some(t=>t.q===n.q&&t.r===n.r)).length-neighbors(a).filter(n=>tiles.some(t=>t.q===n.q&&t.r===n.r)).length);
  const pick=[];
  function choose(start) {
    if(pick.length===4) return true;
    for(let i=start;i<=order.length-(4-pick.length);i++) {
      if(pick.some(t=>distance(t,order[i])===1)) continue;
      pick.push(order[i]); if(choose(i+1)) return true; pick.pop();
    }
    return false;
  }
  choose(0);
  const redTiles=shuffled(pick,random);
  const redNumbers=shuffled(reds,random);
  redTiles.forEach((tile,i)=>tile.number=redNumbers[i]);
  const remaining=shuffled(order.filter(t=>!pick.includes(t)),random);
  const ordinary=numbers.filter(n=>n!==6&&n!==8);
  remaining.forEach((tile,i)=>tile.number=ordinary[i]);
}

function topology(tiles) {
  const vertices=[], edges=[], vertexIds=new Map(), edgeIds=new Map();
  // Flat-top hexes share exact integer lattice corners; pixels never identify a road.
  const corners = [[2,0],[1,1],[-1,1],[-2,0],[-1,-1],[1,-1]];
  const half = RADIUS/2, halfHeight = Math.sqrt(3)*half;
  const vertex = (gx, gy) => {
    const id = key(gx,gy);
    if (!vertexIds.has(id)) {
      vertexIds.set(id, vertices.length);
      vertices.push({id:vertices.length,x:gx*half,y:gy*halfHeight,tiles:[],edges:[],neighbors:[]});
    }
    return vertexIds.get(id);
  };
  for(const tile of tiles) {
    const cx=3*tile.q, cy=2*tile.r+tile.q;
    tile.x=cx*half; tile.y=cy*halfHeight;
    tile.vertices=corners.map(([dx,dy])=>vertex(cx+dx,cy+dy));
    for(const id of tile.vertices) vertices[id].tiles.push(tile.id);
    tile.edges=[];
    for(let i=0;i<6;i++) {
      const a=tile.vertices[i], b=tile.vertices[(i+1)%6], k=a<b?`${a}:${b}`:`${b}:${a}`;
      if(!edgeIds.has(k)){edgeIds.set(k,edges.length);edges.push({id:edges.length,a,b,tiles:[]});}
      const edgeId=edgeIds.get(k); edges[edgeId].tiles.push(tile.id); tile.edges.push(edgeId);
    }
  }
  for(const edge of edges) { vertices[edge.a].edges.push(edge.id); vertices[edge.b].edges.push(edge.id); vertices[edge.a].neighbors.push(edge.b); vertices[edge.b].neighbors.push(edge.a); }
  vertices.forEach(v=>{v.neighbors=[...new Set(v.neighbors)];});
  return {vertices,edges};
}

function placePorts(edges, vertices, random) {
  const coast=edges.filter(e=>e.tiles.length===1);
  const candidates=shuffled(coast,random);
  const chosen=[];
  function select(start) {
    if(chosen.length===9)return true;
    if(candidates.length-start<9-chosen.length)return false;
    for(let i=start;i<candidates.length;i++) {
      const edge=candidates[i];
      if(chosen.some(other=>[edge.a,edge.b].some(v=>v===other.a||v===other.b)))continue;
      chosen.push(edge);if(select(i+1))return true;chosen.pop();
    }
    return false;
  }
  if(!select(0)) {
    // As a bounded fallback, maximize spacing greedily; standard 19-hex coast has ample candidates.
    for(const edge of candidates) if(chosen.length<9&&!chosen.some(other=>[edge.a,edge.b].some(v=>v===other.a||v===other.b))) chosen.push(edge);
  }
  const resources=shuffled([...RESOURCES,null,null,null,null],random);
  return chosen.map((edge,i)=>({edge:edge.id,resource:resources[i]}));
}

function candidateIsland(seed, random) {
  const cells=shuffled(makeShape(random),random);
  const desertIndex=Math.floor(random()*cells.length);
  const tiles=cells.map((cell,id)=>({id,q:cell.q,r:cell.r,resource:'',number:0,vertices:[],edges:[]}));
  tiles[desertIndex].resource='desert';
  const resources=shuffled([...RESOURCES.flatMap(resource=>Array(resource==='brick'||resource==='ore'?3:4).fill(resource))],random);
  let cursor=0; for(const tile of tiles) if(tile.resource!=='desert')tile.resource=resources[cursor++];
  assignNumbers(tiles,random);
  const {vertices,edges}=topology(tiles);
  const ports=placePorts(edges,vertices,random);
  return {seed:String(seed),signature:signatureOf(tiles),tiles,vertices,edges,ports};
}

function openingWitness(board) {
  // A witness certifies eight mutually legal choices; it never restricts a player's placement.
  const candidates = board.vertices.filter(v => {
    const tiles=v.tiles.map(id=>board.tiles[id]).filter(t=>t.number);
    const production=tiles.reduce((sum,t)=>sum+6-Math.abs(7-t.number),0);
    return production>=8 && new Set(tiles.map(t=>t.resource)).size>=2;
  });
  const available=new Set(candidates.map(v=>v.id)), sites=[];
  const neighborsLeft=id=>board.vertices[id].neighbors.filter(n=>available.has(n)).length;
  while(available.size && sites.length<8){
    const next=[...available].reduce((best,id)=>neighborsLeft(id)<neighborsLeft(best)?id:best);
    sites.push(next); available.delete(next);
    for(const adjacent of board.vertices[next].neighbors)available.delete(adjacent);
  }
  return sites;
}

export function generateIsland(seed) {
  const random=randomStream(seed);
  for(let attempt=0;attempt<24;attempt++){
    const board=candidateIsland(seed,random);
    board.openingSites=openingWitness(board);
    if(board.openingSites.length===8 && board.ports.length===9)return board;
  }
  // Fixed, tested last resort: no endless regeneration on a pathological random stream.
  const fallback=candidateIsland(seed,randomStream('coastal-openings-0'));
  fallback.openingSites=openingWitness(fallback);
  return fallback;
}
