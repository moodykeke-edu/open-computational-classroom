import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {test} from 'node:test';
import assert from 'node:assert/strict';

const read=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');
const model=read('world-lab.html').match(/<script id="world-model">([\s\S]*?)<\/script>/)[1];
const {World,WorldGrid:Grid,WorldFlow:Flow,WorldEco:Eco,WorldRoute:Route}=runInNewContext([
  read('world-grid.js'),read('world-wfc.js'),read('world-flow.js'),read('world-eco.js'),read('world-route.js'),
  model,'({World,WorldGrid,WorldFlow,WorldEco,WorldRoute})'
].join('\n'));
const rain={source:-1,rain:2,duration:0,route:'split',wear:false};
const plants={source:-1,spread:85,shade:12,competition:true};
const options={start:4,goal:34,roads:false,slope:true,water:true,plants:true};
const keys=['bfs','dijkstra','astar'];

function landscape(name='primer',steps=12){
  const run=World.generate(World.preset(name));
  let frame=Flow.start(run.levels,rain),eco=Eco.start(run,frame,plants);
  for(let i=0;i<steps;i++){
    frame=Flow.step(frame,run.neighbors);
    eco=Eco.step(run,frame,eco);
  }
  return {run,frame,eco};
}

function flat(size=5,kind='square'){
  const grid=Grid.make(kind,size,131);
  return {grid,neighbors:grid.cells.map(c=>c.neighbors),levels:grid.cells.map(()=>1),
    solution:{domains:grid.cells.map(()=>2)}};
}

test('one map, a short costly crossing and a longer cheaper detour',()=>{
  const {run,frame,eco}=landscape(),prior=structuredClone({run,frame,eco,options});
  const r=Route.build(run,frame,eco,options);
  assert.deepEqual([...r.bfs.path],[4,5,12,13,20,27,34]);
  assert.deepEqual([...r.dijkstra.path],[4,3,10,17,24,25,32,33,34]);
  assert.deepEqual(r.astar.path,r.dijkstra.path);
  assert.deepEqual(keys.map(k=>r[k].cost),[52,35,35]);
  assert.deepEqual(keys.map(k=>r[k].events.length),[25,33,29]);
  assert.deepEqual([r.reachable,r.total,r.components],[40,40,1]);
  assert.deepEqual(structuredClone(Route.build(prior.run,prior.frame,prior.eco,prior.options)),structuredClone(r));
  assert.deepEqual(structuredClone({run,frame,eco,options}),prior);
});

test('the cost charges the destination, includes vertical change in either direction, and caps deep water',()=>{
  const frame={tick:3,bed:[18,27],water:[2,100]},domains=[2,4];
  const edge=(stage,opts=options)=>Route.edge(frame,stage===null?null:{tick:3,stage:[0,stage]},domains,opts,0,1);
  assert.deepEqual({...edge(null)},{slope:2,water:8,plants:4,cost:15});
  assert.deepEqual({...Route.edge(frame,null,domains,options,1,0)},{slope:2,water:2,plants:0,cost:5});
  assert.deepEqual([0,1,2,3,4].map(i=>edge(i).cost),[11,11,12,13,15]);
  assert.deepEqual({...edge(null,{...options,slope:false,water:false,plants:false})},{slope:0,water:0,plants:0,cost:1});
});

test('road-only traversal admits both endpoints, counts isolated roads and reports an exhausted search',()=>{
  const run=flat(),frame=Flow.start(run.levels,rain),input={...options,start:0,goal:4,roads:true};
  for(const i of [1,2,3,17])run.solution.domains[i]=8;
  const joined=Route.build(run,frame,null,input);
  assert.deepEqual([joined.reachable,joined.total,joined.components],[5,6,2]);
  assert.deepEqual([...joined.bfs.path],[0,1,2,3,4]);
  run.solution.domains[2]=4;
  const split=Route.build(run,frame,null,input);
  assert.deepEqual([split.reachable,split.total,split.components],[2,5,3]);
  for(const key of keys){
    const {events,path,cost}=split[key],last=Route.replay(split,key,events.length);
    assert.deepEqual([events.length,path.length,cost],[2,0,0]);
    assert.deepEqual([last.current,last.path.length,last.open.some(Boolean)],[1,0,false]);
  }
  const land=Route.build(run,frame,null,{...input,roads:false});
  assert.deepEqual([land.reachable,land.total,land.components],[25,25,1]);
  assert.deepEqual([land.bfs.cost,land.astar.cost],[8,6]);
});

test('defaults stay on the largest island and handle empty or singleton land',()=>{
  const run=flat();
  for(let i=0;i<25;i++)if(![0,1,15,16,17,18,19].includes(i)){
    run.levels[i]=0;
    run.solution.domains[i]=1;
  }
  assert.deepEqual({...Route.defaults(run)},{start:19,goal:15});
  const split=Route.build(run,Flow.start(run.levels,rain),null,{...options,start:0,goal:19});
  assert.deepEqual([split.reachable,split.total,split.components,split.astar.path.length],[2,7,2,0]);
  run.levels.fill(0);
  run.solution.domains.fill(1);
  assert.equal(Route.defaults(run),null);
  run.levels[8]=1;
  run.solution.domains[8]=2;
  const ends=Route.defaults(run);
  assert.deepEqual({...ends},{start:8,goal:8});
  const only=Route.build(run,Flow.start(run.levels,rain),null,{...options,...ends});
  for(const k of keys){
    assert.deepEqual([...only[k].path],[8]);
    assert.deepEqual([only[k].events.length,only[k].cost],[1,0]);
    assert.deepEqual([...Route.replay(only,k,1).path],[8]);
  }
});

test('replay follows the current parent even after a cheaper arrival, and stops on goal removal',()=>{
  const {run,frame,eco}=landscape(),r=Route.build(run,frame,eco,options);
  for(const key of keys){
    const {events,path}=r[key],closed=new Set(),open=new Set([options.start]),parent=new Map();
    let changes=0;
    const first=Route.replay(r,key,0);
    assert.deepEqual([first.current,first.path.length,first.closed.some(Boolean)],[-1,0,false]);
    assert.deepEqual(first.open,run.levels.map((_,i)=>i===options.start));
    for(const [index,{id,push}] of events.entries()){
      assert.ok(!closed.has(id)&&open.delete(id));
      closed.add(id);
      for(const next of push){
        assert.ok(run.neighbors[id].includes(next)&&r.passable[next]&&!closed.has(next));
        if(open.has(next))changes++;
        open.add(next);
        parent.set(next,id);
      }
      const state=Route.replay(r,key,index+1),chain=[];
      for(let i=id;i!==undefined;i=parent.get(i))chain.unshift(i);
      assert.equal(state.current,id);
      assert.deepEqual([...state.path],chain);
      assert.deepEqual(state.closed,run.levels.map((_,i)=>closed.has(i)));
      assert.deepEqual(state.open,run.levels.map((_,i)=>open.has(i)));
    }
    assert.equal(changes>0,key!=='bfs');
    assert.deepEqual([events.at(-1).id,events.at(-1).push.length],[options.goal,0]);
    assert.deepEqual(Route.replay(r,key,events.length).path,path);
  }
});

// Relax every directed edge in whole passes, independently of the three frontier orders.
function reference(run,frame,eco,o){
  const tiles=run.solution.domains;
  const allowed=i=>run.levels[i]>0&&(!o.roads||tiles[i]===8||i===o.start||i===o.goal);
  const cost=(i,j)=>1+(o.water?Math.min(8,frame.water[j]):0)+
    (o.slope?Math.floor((Math.abs(frame.bed[i]-frame.bed[j])+7)/8):0)+
    (o.plants?[0,0,1,2,4][eco?eco.stage[j]:tiles[j]===4?4:0]:0);
  const best=Array(tiles.length).fill(Infinity),steps=best.slice();
  best[o.start]=steps[o.start]=0;
  for(let k=1;k<tiles.length;k++){
    let improved=false;
    for(let i=0;i<tiles.length;i++)if(Number.isFinite(best[i]))for(const j of run.neighbors[i])if(allowed(j)){
      const alt=best[i]+cost(i,j);
      if(alt<best[j]){best[j]=alt;improved=true;}
      if(steps[i]+1<steps[j]){steps[j]=steps[i]+1;improved=true;}
    }
    if(!improved)break;
  }
  return {cost,allowed,steps:steps[o.goal],best:best[o.goal],count:best.filter(Number.isFinite).length};
}

test('all cost switches and tilings agree with independent edge relaxation and consistent A* bounds',()=>{
  for(const name of ['primer','terraces','harbor']){
    const {run,frame,eco}=landscape(name),ends=Route.defaults(run);
    for(let bits=0;bits<16;bits++){
      const o={...ends,roads:!!(bits&8),water:!!(bits&4),slope:!!(bits&2),plants:!!(bits&1)};
      const vegetation=bits%3===0?null:eco;
      const r=Route.build(run,frame,vegetation,o),expected=reference(run,frame,vegetation,o);
      assert.equal(r.h[o.goal],0);
      assert.ok(r.h[o.start]>0);
      for(const [i,row] of run.neighbors.entries()){
        assert.ok(Number.isInteger(r.h[i])&&r.h[i]>=0);
        for(const j of row)assert.ok(r.h[i]<=1+r.h[j]);
      }
      assert.equal(r.reachable,expected.count);
      for(const k of keys){
        const {path,cost}=r[k];
        if(!Number.isFinite(expected.best)){
          assert.deepEqual([path.length,cost],[0,0]);
          continue;
        }
        assert.deepEqual([path[0],path.at(-1)],[o.start,o.goal]);
        assert.ok(path.every(expected.allowed));
        let sum=0;
        for(let i=1;i<path.length;i++){
          assert.ok(run.neighbors[path[i-1]].includes(path[i]));
          sum+=expected.cost(path[i-1],path[i]);
        }
        assert.equal(cost,sum);
        if(k==='bfs')assert.equal(path.length-1,expected.steps);
        else assert.equal(cost,expected.best);
      }
    }
  }
});

test('the full grid stores at most one expansion per reachable cell and one update per edge',()=>{
  for(const kind of ['square','hex','voronoi']){
    const run=flat(23,kind),frame=Flow.start(run.levels,rain);
    const r=Route.build(run,frame,null,{...options,start:0,goal:528});
    const edges=run.neighbors.reduce((s,row)=>s+row.length,0)/2;
    for(const k of keys){
      const {events,path,cost}=r[k];
      assert.equal(cost,r.bfs.cost);
      assert.equal(cost,path.length-1);
      assert.ok(events.length<=529);
      assert.equal(new Set(events.map(e=>e.id)).size,events.length);
      assert.ok(events.reduce((s,e)=>s+e.push.length,0)<=edges);
    }
    if(kind==='square'){
      assert.equal(r.bfs.events.length,529);
      assert.equal(r.h[0],31);
      assert.equal(r.h[23*22],22);
    }
  }
});

test('reject incomplete maps, invalid neighbors, malformed switches, inconsistent snapshots and invalid replay requests',()=>{
  const {run,frame,eco}=landscape(),r=Route.build(run,frame,eco,options);
  for(const patch of [{goal:0},{start:7.5},{start:'4'},{start:-1},{goal:49},{roads:1},{slope:'true'},{plants:null},{water:undefined},{unknown:1}]){
    assert.throws(()=>Route.build(run,frame,eco,{...options,...patch}));
  }
  for(const damage of [
    x=>{x.run.solution.status='conflict';},x=>{x.run.solution.domains[4]=6;},
    x=>{x.run.grid.cells[3].x=NaN;},x=>{x.run.neighbors[0].push(0);},
    x=>{x.run.neighbors[0].pop();},x=>{x.run.neighbors[1].push(0);},
    x=>{x.frame.bed[4]=0;},x=>{x.frame.water[4]=-1;},x=>{x.frame.water[4]=1.2;},
    x=>{x.frame.water.pop();},x=>{x.eco.tick++;},x=>{x.eco.stage[0]=2;},x=>{x.eco.stage[4]=5;}
  ]){
    const state=structuredClone({run,frame,eco});
    damage(state);
    assert.throws(()=>Route.build(state.run,state.frame,state.eco,options));
  }
  for(const i of [-1,.5,NaN,r.bfs.events.length+1,'1'])assert.throws(()=>Route.replay(r,'bfs',i));
  assert.throws(()=>Route.replay(r,'constructor',0));
});
