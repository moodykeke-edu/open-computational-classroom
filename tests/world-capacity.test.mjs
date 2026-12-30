import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {test} from 'node:test';
import assert from 'node:assert/strict';

const read=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');
const {WorldGrid,WorldFlow,WorldNetwork,WorldSettlement,WorldResidence:R}=runInNewContext([
  read('coordinates.js'),...['grid','flow','eco','route','network','settlement'].map(id=>read('world-'+id+'.js')),
  '({WorldGrid,WorldFlow,WorldNetwork,WorldSettlement,WorldResidence})'
].join('\n'),{structuredClone});
const json=value=>JSON.parse(JSON.stringify(value));

function town({kind='square',size=11,source=49,duration=3,water=6,depth=4,reverse=false}={}){
  const grid=WorldGrid.make(kind,size,37),levels=grid.cells.map(()=>1);
  const neighbors=grid.cells.map(c=>reverse?c.neighbors.slice().reverse():c.neighbors);
  const run={grid,levels,neighbors,solution:{domains:levels.map(()=>2)}};
  const f=WorldFlow.start(levels,{source,rain:8,duration,route:'split',wear:false});
  const net=WorldNetwork.build(run,f,null,{sites:[(size*size-1)/2],blocked:[],preferred:[],slope:1,water:1,plants:1,bridge:0});
  return WorldSettlement.build(run,f,null,net,net.events.length,{...WorldSettlement.defaults(),depth,water});
}
function start(p,{capacity=3,spare=true,rain=true,demand=[30],policy='near'}={}){
  const engineering={edits:[],lift:0,detour:true,...(spare?{spare:true}:{})};
  return R.start(p,{...R.defaults(),demand,budget:50,capacity,policy,adaptive:{rain,rule:'x',engineering}});
}
function at(p,t,tick){
  while(R.current(t).tick<tick)R.advance(p,t);
  return R.current(t);
}

test('a longer path can take the whole house, a failed extension preserves all previous places',()=>{
  const p=town({size:5,source:7,duration:4,water:8,depth:2}),t=start(p,{demand:[12]});
  const f=at(p,t,2),events=f.adaptive.engineering.diversions;
  assert.deepEqual(json(events.slice(0,2)),[
    {id:2,from:[2,7],to:[],need:2,kept:1,blocked:7},
    {id:6,from:[6,7],to:[6,11,12],need:2,kept:2,blocked:7}
  ]);
  assert.deepEqual([f.occupied[2],f.occupied[6],f.load[7],f.load[12]],[1,2,3,3]);
  const trace=R.search(p,f,3,1);
  assert.deepEqual(json(trace.steps),[
    {id:6,parent:-1,depth:0,free:3,state:'home'},
    {id:7,parent:6,depth:1,free:1,state:'full'},
    {id:11,parent:6,depth:1,free:3,state:'lane'},
    {id:12,parent:11,depth:2,free:3,state:'exit'}
  ]);
  assert.equal(trace.load[7],2);
  assert.equal(trace.load[12],0);
  trace.load[7]=99;trace.steps.pop();
  assert.equal(R.search(p,f,3,1).steps.length,4);
  assert.equal(R.search(p,f,3,1).load[7],2);
  for(const n of [-1,0.5,events.length])assert.throws(()=>R.search(p,f,3,n));
});

test('a flooded lane with spare capacity stays closed, identical shortest routes use lexical order',()=>{
  const wet=town({source:59,duration:12,water:4}),t=start(wet,{capacity:2});
  const f=at(wet,t,14);
  assert.deepEqual(json(R.search(wet,f,2,2).steps.map(s=>[s.id,s.state,s.free])),
    [[50,'home',2],[39,'full',0],[49,'water',2],[61,'exit',2]]);
  for(const reverse of [true,false]){
    const p=town({source:48,reverse}),g=at(p,start(p),5),trace=R.search(p,g,3,0);
    assert.deepEqual([...R.path(p,g,48)],[48,37,38]);
    assert.ok(p.neighbors[48].includes(59)&&p.neighbors[59].includes(60));
    assert.ok([59,60].every(i=>trace.load[i]<3&&g.adaptive.flow.water[i]<=6));
    assert.equal(p.plots[60].distance,0);
  }
});

test('old households keep the largest feasible group together when no route can take all of them',()=>{
  const p=town({source:50}),t=start(p),f=at(p,t,6),a=f.adaptive;
  assert.deepEqual([f.prior.occupied[72],f.occupied[72],a.evacuated,a.engineering.displaced],[3,2,1,1]);
  assert.deepEqual(json(a.engineering.diversions[2]),{id:72,from:[72,71],to:[72,61],need:3,kept:2,blocked:71});
  const trace=R.search(p,f,3,2);
  assert.equal(trace.threshold,2);
  assert.equal(trace.load[61],1);
  assert.deepEqual([...R.path(p,f,72)],[72,61]);
});

test('per-plot export keeps both requests in order, including a failed second move',()=>{
  const p=town(),t=start(p,{capacity:2}),f=at(p,t,4);
  const [header,...rows]=R.csv(p,t).trimEnd().split('\r\n').map(s=>s.split(','));
  assert.ok(rows.every(row=>row.length===header.length));
  assert.deepEqual(['spare','search','blocked','requested','kept','from_path','to_path','current_path']
    .map(k=>rows[50][header.indexOf(k)]),['1','1|3','49|61','2|3','2|2','50 49 60|50 61','50 61|','50 61']);
  assert.deepEqual([...R.path(p,f,50)],[50,61]);
  assert.equal(R.search(p,f,2,2).load[61],0);
});

test('recorded choices agree with exhaustive paths and independently counted loads on three tilings',()=>{
  for(const kind of ['square','hex','voronoi']){
    const p=town({kind,duration:12}),t=start(p,{policy:'random',demand:[5,20,25,18,30,3]});
    let previous=R.current(t),trials=0;
    for(let tick=1;tick<=24;tick++){
      const f=R.advance(p,t),a=f.adaptive,e=a.engineering,counts=p.plots.map(()=>0);
      assert.equal(f.served,previous.served+f.arrived-f.left);
      assert.equal(f.served+f.waiting,f.demand);
      assert.equal(a.evacuated,a.closed.reduce((total,id)=>total+previous.occupied[id],e.displaced));
      assert.equal(e.rerouted.length,new Set(e.rerouted).size);
      for(const [id,q] of f.occupied.entries())if(q){
        const path=R.path(p,f,id),end=path.at(-1);
        assert.equal(path[0],id);
        assert.equal(path.length,new Set(path).size);
        assert.ok(p.plots[end].distance===0||a.roads.includes(end));
        for(let k=1;k<path.length;k++){
          const j=path[k];
          assert.ok(p.neighbors[path[k-1]].includes(j)&&a.flow.water[j]<=p.options.water);
          if(j!==end)assert.ok(p.plots[j].kind==='lane'&&!a.roads.includes(j));
          counts[j]+=q;
        }
      }
      assert.deepEqual(f.load,counts);
      assert.ok(counts.every(q=>q<=3));
      for(const [index,d] of e.diversions.entries()){
        const {load,threshold,steps}=R.search(p,f,3,index);
        assert.equal(d.from.find(j=>3-load[j]<d.need),d.blocked);
        assert.equal(steps[0].id,d.id);
        assert.equal(new Set(steps.map(s=>s.id)).size,steps.length);
        assert.equal(threshold,d.to.length?d.kept:d.need);
        // Enumerate short simple paths independently to check ties and dead ends.
        const paths=[],limit=d.to.length||p.plots.length;
        function walk(path){
          const i=path.at(-1);
          if(p.plots[i].distance===0||a.roads.includes(i)){paths.push(path);return;}
          if(path.length===limit)return;
          for(const j of p.neighbors[i].slice().sort((x,y)=>x-y)){
            if(path.includes(j)||a.flow.water[j]>p.options.water||3-load[j]<threshold)continue;
            if(p.plots[j].distance===0||p.plots[j].kind==='lane')walk([...path,j]);
          }
        }
        walk([d.id]);
        paths.sort((x,y)=>x.length-y.length);
        assert.deepEqual([...d.to],paths[0]??[]);
        trials++;
      }
      previous=f;
    }
    assert.ok(trials>0);
    assert.deepEqual(json(R.restore(p,json(R.save(t)))),json(t));
  }
});

test('late windows replay previous reservations and reject inconsistent movements and entries',()=>{
  const p=town({duration:4,water:8}),t=start(p,{demand:[12],capacity:2});
  at(p,t,700);
  R.seek(t,633);
  const data=json(R.save(t)),copy=R.restore(p,data);
  assert.equal(data.base.tick,604);
  const {requests,diversions}=copy.frames[0].adaptive.engineering;
  // Home 72 keeps its dry route even though returning home 70 is ranked first by ID.
  assert.deepEqual(json(requests.slice(0,8)),[[48,2],[72,2],[50,2],[70,2],[48,3],[50,3],[70,3],[72,3]]);
  assert.deepEqual(json(diversions.filter(d=>d.id===70)),[
    {id:70,from:[70,71],to:[70,59],need:2,kept:2,blocked:71},
    {id:70,from:[70,59],to:[],need:3,kept:2,blocked:59}
  ]);
  assert.deepEqual([...R.path(p,copy.frames[0],72)],[72,71]);
  assert.deepEqual([...R.path(p,copy.frames[0],70)],[70,59]);
  assert.equal(R.search(p,copy.frames[0],2,4).load[59],0);
  assert.deepEqual(json(copy),json(t));
  for(const corrupt of [
    d=>delete d.base.prior.adaptive.requests,
    d=>d.base.prior.adaptive.requests=[],
    d=>d.base.prior.adaptive.requests[0]=[60,1],
    d=>d.base.prior.adaptive.requests[0][1]=0,
    d=>d.base.prior.adaptive.requests[0].push(2),
    d=>d.base.prior.adaptive.requests.splice(3,1),
    d=>d.base.prior.adaptive.requests[6][1]=2,
    d=>d.base.prior.adaptive.requests.push(...Array(243).fill([72,1])),
    d=>d.base.adaptive.engineering.diversions[0].to.push(0),
    d=>d.base.adaptive.engineering.diversions[0].kept++,
    d=>d.base.load[49]++
  ]){
    const bad=json(data);corrupt(bad);
    assert.throws(()=>R.restore(p,bad));
  }
  assert.deepEqual(json(at(p,t,701)),json(at(p,copy,701)));
});

test('capacity search is opt-in and requires water detours, old records and export columns stay unchanged',()=>{
  const p=town(),legacy=start(p,{spare:false});
  at(p,legacy,120);
  const saved=R.save(legacy);
  assert.doesNotMatch(JSON.stringify(saved),/spare|requests|diversions/);
  assert.doesNotMatch(R.csv(p,legacy),/spare|search/);
  assert.deepEqual(json(R.restore(p,json(saved))),json(legacy));
  assert.throws(()=>R.search(p,R.current(legacy),3,0));
  for(const patch of [{spare:false},{spare:1},{spare:'true'},{spare:undefined},{spare:true,detour:false}]){
    const opts=json(saved.options);
    Object.assign(opts.adaptive.engineering,patch);
    assert.throws(()=>R.start(p,opts));
  }
});
