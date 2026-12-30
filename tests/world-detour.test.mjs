import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {test} from 'node:test';
import assert from 'node:assert/strict';

const read=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');
const {WorldGrid,WorldFlow,WorldNetwork,WorldSettlement,WorldResidence:R}=runInNewContext([
  read('coordinates.js'),...['grid','flow','eco','route','network','settlement'].map(id=>read('world-'+id+'.js')),
  '({WorldGrid,WorldFlow,WorldNetwork,WorldSettlement,WorldResidence})'
].join('\n'),{structuredClone});

function town({size=5,kind='square',source=7,duration=2,water=5,depth=2,wear=false,sea=false,reverse=false,steps=0}={}){
  const grid=WorldGrid.make(kind,size,37),levels=grid.cells.map((_,i)=>sea&&i<size?0:1);
  const neighbors=grid.cells.map(c=>reverse?c.neighbors.slice().reverse():c.neighbors);
  const run={grid,levels,neighbors,solution:{domains:levels.map(z=>z?2:1)}};
  let f=WorldFlow.start(levels,{source,rain:8,duration,route:'split',wear});
  for(let i=0;i<steps;i++)f=WorldFlow.step(f,neighbors);
  const net=WorldNetwork.build(run,f,null,{sites:[(size*size-1)/2],blocked:[],preferred:[],slope:1,water:1,plants:1,bridge:0});
  return WorldSettlement.build(run,f,null,net,net.events.length,{...WorldSettlement.defaults(),depth,water});
}
const options=(engineering,rule='0',rain=true)=>({...R.defaults(),demand:[12],budget:50,capacity:3,
  adaptive:{rain,rule,engineering}});
const start=(plan,{edits=[],lift=0,detour=true,rule='0',rain=true}={})=>R.start(plan,options({edits,lift,detour},rule,rain));
const steps=(p,t,n)=>Array.from({length:n},()=>R.advance(p,t));
const json=value=>JSON.parse(JSON.stringify(value));

test('a flooded lane diverts two dry homes while a disconnected house closes and all return as water falls',()=>{
  const p=town(),t=start(p);
  const [a,b,c]=steps(p,t,3),fixed=steps(p,start(p,{detour:false}),2)[1];
  assert.deepEqual([a,b,c].map(f=>f.adaptive.flow.water[7]),[4,7,5]);
  assert.deepEqual(b.adaptive.flow,fixed.adaptive.flow);
  assert.deepEqual([...b.adaptive.engineering.rerouted],[6,8]);
  assert.deepEqual([...b.adaptive.closed],[2]);
  assert.deepEqual([...R.path(p,b,2)],[2,7,12]);
  assert.deepEqual([...R.path(p,b,6)],[6,11,12]);
  assert.deepEqual([...R.path(p,b,8)],[8,13,12]);
  assert.deepEqual([...R.path(p,c,6)],[6,7,12]);
  assert.deepEqual([b.load[7],b.load[11],b.load[13],b.load[12]],[0,2,1,3]);
  assert.deepEqual([b.adaptive.evacuated,fixed.adaptive.evacuated],[1,3]);
  R.path(p,b,6).pop();
  assert.deepEqual([...R.path(p,b,6)],[6,11,12]);
  const direct=town({source:6}),wet=steps(direct,start(direct),2)[1];
  assert.ok(wet.adaptive.closed.includes(6));
  assert.ok(!wet.adaptive.engineering.rerouted.includes(6));
});

test('terrain edits affect the first incoming water, preserve the original map and serialize route evidence',()=>{
  const p=town(),before=structuredClone(p.flow),edits=[[7,8]];
  const t=start(p,{edits}),sunk=start(p,{edits:[[7,-8]]});
  edits[0][1]=4;
  const [a,b]=steps(p,t,2),[down]=steps(p,sunk,1);
  assert.deepEqual([a.adaptive.flow.water[7],b.adaptive.flow.water[7],down.adaptive.flow.water[7]],[0,1,8]);
  assert.deepEqual(structuredClone(p.flow),before);
  assert.equal(b.adaptive.evacuated,0);
  assert.equal(b.adaptive.flow.bed[7],16);
  assert.equal(down.adaptive.engineering.offset[7],-8);
  for(const [trial,id,expected] of [[t,7,['8','0','8','24','1','0','7 12']],[sunk,6,['0','0','0','16','1','1','6 11 12']]]){
    const [header,...rows]=R.csv(p,trial).trimEnd().split('\r\n').map(row=>row.split(','));
    assert.ok(rows.every(r=>r.length===header.length));
    const keys=['edit','lift','offset','effective_bed','detour','rerouted','current_path'];
    assert.deepEqual(keys.map(k=>rows[id][header.indexOf(k)]),expected);
  }
});

test('the raised exit affects water one step after construction and capacity is enforced when detours end',()=>{
  const p=town({duration:4,water:8});
  const a=steps(p,start(p,{rule:'x'}),5),b=steps(p,start(p,{rule:'x',lift:8}),5);
  assert.equal(b[1].adaptive.opened,7);
  assert.equal(b[1].adaptive.engineering.offset[7],8);
  assert.deepEqual(a[1].adaptive.flow,b[1].adaptive.flow);
  assert.deepEqual([a[2].adaptive.flow.water[7],b[2].adaptive.flow.water[7]],[9,5]);
  assert.deepEqual([a[3].served,b[3].served],[9,12]);
  assert.equal(a[4].adaptive.engineering.displaced,1);
  assert.equal(a[4].adaptive.evacuated,1);
  assert.deepEqual([a[4].occupied[6],a[4].occupied[8],a[4].load[7]],[2,1,3]);
  assert.ok([...a,...b].every(f=>f.load.every(n=>n<=3)));
});

test('equal shortest bypasses choose the smaller next cell regardless of polygon edge order',()=>{
  for(const reverse of [false,true]){
    const p=town({kind:'voronoi',size:11,source:70,depth:4,water:4,reverse});
    const f=steps(p,start(p),2)[1];
    assert.deepEqual([...R.path(p,f,78)],[78,68,69,81,92,93,83,71,60]);
    assert.ok(p.neighbors[78].includes(79)&&p.neighbors[79].includes(69));
    assert.ok(f.adaptive.flow.water[79]<=4&&p.plots[79].kind==='lane');
    assert.equal(f.score[78],-8);
  }
});

test('a high-scoring detour cannot displace the current users of a dry lane',()=>{
  const p=town({duration:3,water:7});
  const t=R.start(p,{...options({lift:0,detour:true,edits:[]},'x'),capacity:1,
    policy:'formula',formula:'-x',bonus:p.plots.map((_,id)=>id===8?20:id===14?10:0)});
  const [,before,f]=steps(p,t,3);
  assert.deepEqual([before.occupied[8],before.occupied[14]],[1,1]);
  assert.deepEqual([...R.path(p,f,8)],[8,13]);
  assert.deepEqual([...R.path(p,f,14)],[14,13]);
  assert.ok(f.score[8]>f.score[14]);
  assert.deepEqual([f.load[13],f.occupied[8],f.occupied[14]],[1,0,1]);
  assert.deepEqual([f.adaptive.engineering.displaced,f.adaptive.evacuated,f.left],[1,1,1]);
});

test('mixed traffic preserves water, dwellings and every edge capacity across tilings and erosion',()=>{
  for(const kind of ['square','hex','voronoi']){
    const p=town({kind,size:11,source:49,duration:40,depth:4,water:5,wear:true,sea:true,steps:1});
    const t=start(p,{rule:'x',edits:[[38,6],[49,-5],[57,-16]],lift:8}),cap=t.options.capacity;
    let prior=R.current(t);
    for(let i=0;i<60;i++){
      const f=R.advance(p,t),a=f.adaptive,eng=a.engineering;
      assert.equal(f.served,prior.served+f.arrived-f.left);
      assert.equal(f.demand,f.served+f.waiting);
      assert.equal(f.floors,prior.floors+f.built-f.retired);
      assert.deepEqual(a.flow,WorldFlow.step(prior.adaptive.flow,p.neighbors,prior.adaptive.engineering.offset));
      assert.equal(a.evacuated,a.closed.reduce((s,id)=>s+prior.occupied[id],eng.displaced));
      const counts=p.plots.map(()=>0);
      for(const [id,plot] of p.plots.entries()){
        if(!plot.limit)continue;
        const route=R.path(p,f,id),last=route.at(-1);
        assert.equal(route[0],id);
        assert.ok(a.roads.includes(last)||p.plots[last].distance===0);
        assert.equal(new Set(route).size,route.length);
        assert.equal(a.closed.includes(id),route.some(j=>a.flow.water[j]>p.options.water));
        if(a.closed.includes(id))assert.equal(f.occupied[id],0);
        for(let k=1;k<route.length;k++){
          const j=route[k];
          assert.ok(p.neighbors[route[k-1]].includes(j));
          assert.ok(p.plots[j].kind==='lane'||p.plots[j].distance===0);
          counts[j]+=f.occupied[id];
        }
      }
      assert.ok(counts.every(v=>v<=cap));
      assert.deepEqual(f.load,counts);
      prior=f;
    }
    assert.deepEqual(json(R.restore(p,json(R.save(t)))),json(t));
  }
});

test('late replay restores the surface before the last opening, then recomputes both paths and water',()=>{
  const p=town({size:11,source:49,duration:4,depth:4,water:8});
  const t=start(p,{rule:'(t>=480)*x',lift:8});
  for(let i=0;i<577;i++)R.advance(p,t);
  R.seek(t,519);
  const saved=json(R.save(t)),copy=R.restore(p,saved);
  assert.equal(saved.base.tick,481);
  assert.equal(saved.base.prior.adaptive.opened,49);
  assert.equal((JSON.stringify(saved).match(/"rainTotal"/g)??[]).length,1);
  assert.deepEqual(json(copy),json(t));
  R.seek(t,577);R.seek(copy,577);
  assert.deepEqual(json(R.advance(p,t)),json(R.advance(p,copy)));
  for(const change of [d=>d.base.prior.adaptive.opened=71,d=>d.base.adaptive.engineering.rerouted.push(6),
    d=>d.base.prior.adaptive.flow.water[49]++,d=>d.base.prior.adaptive.streak[0]++]){
    const bad=json(saved);
    change(bad);
    assert.throws(()=>R.restore(p,bad));
  }
});

test('reject malformed engineering data, and omit the extension entirely for legacy sessions',()=>{
  const p=town({sea:true});
  const valid={edits:[],lift:0,detour:false};
  for(const edits of [[[5,0]],[[4,1]],[[7,-17]],[[7,17]],[[7,2],[7,3]],[[7,1],[6,2]],[[7,2,1]],[[7.5,1]],null]){
    assert.throws(()=>R.start(p,options({...valid,edits})));
  }
  for(const obj of [undefined,null,{...valid,lift:17},{...valid,lift:0.5},{...valid,detour:1},{...valid,extra:''}]){
    assert.throws(()=>R.start(p,options(obj)));
  }
  const legacy=options(valid);
  delete legacy.adaptive.engineering;
  const t=R.start(p,legacy);
  steps(p,t,5);
  assert.ok(!JSON.stringify(R.save(t)).includes('engineering'));
  assert.ok(!R.csv(p,t).includes('detour'));
});
