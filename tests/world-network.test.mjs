import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {test} from 'node:test';
import assert from 'node:assert/strict';

const read=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');
const model=read('world-lab.html').match(/<script id="world-model">([\s\S]*?)<\/script>/)[1];
const {World,Grid,Flow,Eco,Net}=runInNewContext([
  ...['grid','wfc','flow','eco','route','network'].map(id=>read('world-'+id+'.js')),model,
  '({World,Grid:WorldGrid,Flow:WorldFlow,Eco:WorldEco,Net:WorldNetwork})'
].join('\n'));
const rain={source:-1,rain:2,duration:0,route:'split',wear:false};
const options={sites:[0,4,12,20,24],blocked:[],preferred:[],slope:0,water:0,plants:0,bridge:0};
const flat=(kind='square',size=5)=>{
  const grid=Grid.make(kind,size,37);
  return {grid,levels:grid.cells.map(()=>1),neighbors:grid.cells.map(c=>c.neighbors),solution:{domains:grid.cells.map(()=>2)}};
};

test('ties use the lower site ID, then the lower cell ID, independent of the order of inputs',()=>{
  const run=flat(),frame=Flow.start(run.levels,rain);
  const result=Net.build(run,frame,null,options);
  assert.equal(result.owner[2],0);
  assert.equal(result.distance[2],6);
  assert.deepEqual(structuredClone(result.events.map(e=>[e.from,e.to,e.accepted,e.groups,e.added])),[
    [0,4,true,4,12],[0,12,true,3,6],[0,20,true,2,12],[4,12,false,2,0],
    [4,24,true,1,12],[12,20,false,1,0],[12,24,false,1,0]
  ]);
  const sorted=structuredClone(result);
  const reverse={...run,neighbors:run.neighbors.map(row=>row.slice().reverse())};
  const reordered=Net.build(reverse,frame,null,{...options,sites:options.sites.slice().reverse()});
  assert.deepEqual(structuredClone(reordered),sorted);
  const end=Net.replay(result);
  assert.deepEqual([end.groups,end.accepted,end.cost,end.built,end.segments.length],[1,4,48,42,14]);
  assert.equal(end.event.accepted,false);
  assert.equal(Net.replay(result,0).event,null);
  assert.equal(Net.replay(result,0).groups,5);
  assert.deepEqual(structuredClone(result),sorted);
});

test('symmetric charges, local preferred paving, existing paths and exclusion cells',()=>{
  const run=flat(),tiles=run.solution.domains,frame=Flow.start(run.levels,rain);
  const plans={...options,preferred:[1],slope:3,water:2,plants:4};
  tiles[1]=4;tiles[2]=8;
  frame.bed[1]=25;frame.water[0]=10;frame.water[1]=2;
  const cost=(i,j,eco=null)=>Net.edge(frame,eco,tiles,plans,i,j);
  assert.deepEqual({...cost(0,1)},{base:1,slope:6,water:16,plants:16,bridge:0,cost:39});
  assert.deepEqual(cost(1,0),cost(0,1));
  assert.equal(cost(1,2).base,1);
  assert.equal(cost(2,3).base,3);
  assert.equal(cost(0,1,{stage:[2,1],tick:0}).plants,4);
  const paired={...options,sites:[0,4],preferred:[0,1,3]};
  const paved=Net.build(run,frame,null,paired);
  assert.equal(paved.events[0].cost,4);
  const detour=Net.build(run,frame,null,{...paired,blocked:[2]});
  assert.ok(!detour.events[0].path.includes(2));
  assert.equal(detour.owner[2],-1);
  assert.equal(detour.distance[2],Infinity);
  assert.ok(detour.events[0].cost>4);
});

test('empty, single, separated and bridged sites keep distinct group counts',()=>{
  const run=flat(),tiles=run.solution.domains;
  for(let i=2;i<25;i+=5){run.levels[i]=0;tiles[i]=1;}
  const frame=Flow.start(run.levels,rain);
  const build=(sites,bridge=0)=>Net.build(run,frame,null,{...options,sites,bridge,slope:5});
  const empty=build([]);
  assert.equal(Net.replay(empty).groups,0);
  assert.ok(empty.owner.every(v=>v===-1));
  assert.ok(empty.distance.every(v=>v===Infinity));
  assert.equal(Net.replay(build([0])).groups,1);
  assert.deepEqual([0,1,2,3,4].map(id=>build([0,4]).owner[id]),[0,0,-1,4,4]);
  assert.equal(Net.replay(build([0,4])).groups,2);
  assert.equal(Net.edge(frame,null,tiles,options,1,2).cost,Infinity);
  const over=build([0,4],4);
  assert.deepEqual([...over.events[0].path],[0,1,2,3,4]);
  assert.equal(over.events[0].cost,14);
  assert.deepEqual({...Net.edge(frame,null,tiles,over.options,1,2)},{base:0,slope:0,water:0,plants:0,bridge:4,cost:4});
  assert.equal(Net.replay(over).groups,1);
  run.levels.fill(0);tiles.fill(1);
  assert.deepEqual([...Net.defaults(run)],[]);
  run.levels[6]=run.levels[8]=1;
  tiles[6]=tiles[8]=2;
  assert.deepEqual([...Net.defaults(run)],[6,8]);
});

// A separate check uses repeated edge relaxation and Prim on all pairs of sites.
function reference(run,frame,eco,o){
  const tiles=run.solution.domains;
  const land=i=>tiles[i]!==1;
  const paved=i=>tiles[i]===8||o.sites.includes(i)||o.preferred.includes(i);
  const cover=i=>[0,0,1,2,4][eco?eco.stage[i]:tiles[i]===4?4:0];
  function fee(i,j){
    if(o.blocked.includes(i)||o.blocked.includes(j))return Infinity;
    if(!land(i)||!land(j))return o.bridge||Infinity;
    return (paved(i)&&paved(j)?1:3)+o.slope*Math.floor((Math.abs(frame.bed[i]-frame.bed[j])+7)/8)+
      o.water*Math.min(8,Math.max(frame.water[i],frame.water[j]))+o.plants*Math.max(cover(i),cover(j));
  }
  const weights=run.neighbors.map((row,i)=>row.map(j=>[j,fee(i,j)]));
  const paths=new Map();
  for(const src of o.sites){
    const dist=Array(tiles.length).fill(Infinity);
    paths.set(src,dist);dist[src]=0;
    for(let pass=1;pass<tiles.length;pass++){
      let again=false;
      for(let i=0;i<tiles.length;i++)if(Number.isFinite(dist[i]))for(const [j,c] of weights[i]){
        if(dist[j]>dist[i]+c){dist[j]=dist[i]+c;again=true;}
      }
      if(!again)break;
    }
  }
  const left=new Set(o.sites),cheapest=Array(tiles.length).fill(Infinity);
  let cost=0,groups=0;
  while(left.size){
    let next=left.values().next().value;
    for(const i of left)if(cheapest[i]<cheapest[next])next=i;
    if(cheapest[next]===Infinity)groups++;
    else cost+=cheapest[next];
    left.delete(next);
    for(const i of left)cheapest[i]=Math.min(cheapest[i],paths.get(next)[i]);
  }
  return {cost,groups,paths,fee};
}

test('boundary candidates preserve the complete shortest-path metric forest across 3 tilings and 48 plans',()=>{
  for(const name of ['primer','terraces','harbor']){
    const run=World.generate(World.preset(name));
    let frame=Flow.start(run.levels,rain),plants=Eco.start(run,frame,{source:-1,spread:90,shade:8,competition:false});
    for(let k=0;k<12;k++){
      frame=Flow.step(frame,run.neighbors);
      plants=Eco.step(run,frame,plants);
    }
    const sites=Net.defaults(run);
    assert.equal(new Set(sites).size,5);
    const rest=run.levels.flatMap((z,i)=>z&&!sites.includes(i)?[i]:[]);
    for(let bits=0;bits<16;bits++){
      const o={sites,slope:bits&1?4:0,water:bits&2?6:0,plants:bits&4?9:0,bridge:bits&8?7:0,
        blocked:rest.filter((_,k)=>k%5===bits%5),preferred:rest.filter((_,k)=>k%5===(bits+2)%5)};
      const eco=bits%3?plants:null,prior=structuredClone({run,frame,eco,o});
      const result=Net.build(run,frame,eco,o),end=Net.replay(result),expected=reference(run,frame,eco,o);
      assert.deepEqual([end.cost,end.groups],[expected.cost,expected.groups]);
      assert.deepEqual(structuredClone({run,frame,eco,o}),prior);
      for(const [i,d] of result.distance.entries()){
        const best=Math.min(...sites.map(s=>expected.paths.get(s)[i]));
        assert.equal(d,best);
        assert.equal(result.owner[i],Number.isFinite(best)?sites.find(s=>expected.paths.get(s)[i]===best):-1);
      }
      const used=new Set();
      let built=0;
      for(const [index,event] of result.events.entries()){
        const {path,from,to,cost,accepted}=event;
        assert.deepEqual([path[0],path.at(-1)],[from,to]);
        if(accepted)assert.equal(cost,expected.paths.get(from)[to]);
        let sum=0,added=0;
        for(let k=1;k<path.length;k++){
          const i=path[k-1],j=path[k],key=[Math.min(i,j),Math.max(i,j)].join('-');
          assert.ok(run.neighbors[i].includes(j));
          const fee=expected.fee(i,j);
          sum+=fee;
          if(accepted&&!used.has(key)){used.add(key);added+=fee;}
        }
        built+=added;
        const at=Net.replay(result,index+1);
        assert.deepEqual([sum,added,at.built,at.segments.length,at.groups],[cost,event.added,built,used.size,event.groups]);
      }
    }
  }
});

test('all 529 cells can be sites and candidates stay bounded by graph edges',()=>{
  for(const kind of ['square','hex','voronoi']){
    const run=flat(kind,23),frame=Flow.start(run.levels,rain),sites=run.levels.map((_,i)=>i);
    const result=Net.build(run,frame,null,{...options,sites});
    assert.equal(result.events.length,run.neighbors.reduce((n,row)=>n+row.length,0)/2);
    assert.deepEqual(result.owner,sites);
    assert.ok(result.events.every(e=>e.cost===1&&e.path.length===2));
    const end=Net.replay(result);
    assert.deepEqual([end.accepted,end.cost,end.built,end.groups,end.segments.length],[528,528,528,1,528]);
  }
});

test('reject invalid snapshots, non-land placements, malformed weights, conflicts and invalid cursors',()=>{
  const run=flat(),tiles=run.solution.domains;
  run.levels[1]=0;tiles[1]=1;
  const frame=Flow.start(run.levels,rain),build=o=>Net.build(run,frame,null,o);
  const result=build(options);
  for(const patch of [{bridge:100},{bridge:true},{bridge:-1},{slope:-1},{slope:1.2},{water:10},{plants:NaN},
    {plants:'3'},{blocked:[0]},{blocked:[1]},{blocked:[3],preferred:[3]},{preferred:[1]},{sites:[1]},
    {sites:undefined},{sites:[0,0]},{preferred:[2,2]},{sites:[25]},{blocked:[2.5]},{unknown:1}]){
    assert.throws(()=>build({...options,...patch}));
  }
  for(const i of [-1,NaN,0.5,'2',null,result.events.length+1])assert.throws(()=>Net.replay(result,i));
  assert.throws(()=>Net.build(run,frame,{stage:run.levels,tick:1},options));
  assert.throws(()=>Net.build(run,{...frame,bed:[]},null,options));
  run.neighbors[0].pop();
  assert.throws(()=>build(options));
});
