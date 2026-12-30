import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {test} from 'node:test';
import assert from 'node:assert/strict';

const read=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');
const {WorldGrid,WorldFlow,WorldNetwork,WorldSettlement,WorldResidence:R}=runInNewContext([
  read('coordinates.js'),...['grid','flow','eco','route','network','settlement'].map(id=>read('world-'+id+'.js')),
  '({WorldGrid,WorldFlow,WorldNetwork,WorldSettlement,WorldResidence})'
].join('\n'),{structuredClone});
function planFor({kind='square',size=5,source=-1,rain=2,duration=0,water=6,depth=2,wear=false,offset=0,terrain}={}){
  const grid=WorldGrid.make(kind,size,37),levels=grid.cells.map((_,i)=>terrain?.(i)??1);
  const run={grid,levels,neighbors:grid.cells.map(c=>c.neighbors),solution:{domains:levels.map(z=>z?2:1)}};
  let f=WorldFlow.start(levels,{source,rain,duration,route:'split',wear});
  for(let i=0;i<offset;i++)f=WorldFlow.step(f,run.neighbors);
  const net=WorldNetwork.build(run,f,null,{sites:[(size*size-1)/2],blocked:[],preferred:[],slope:1,water:1,plants:1,bridge:0});
  return WorldSettlement.build(run,f,null,net,net.events.length,{...WorldSettlement.defaults(),depth,water});
}
const start=(plan,rule='(n>=2)*x',rain=false,patch={})=>R.start(plan,{
  ...R.defaults(),demand:[12],budget:50,capacity:3,adaptive:{rain,rule},...patch
});
const run=(plan,t,count)=>Array.from({length:count},()=>R.advance(plan,t));
const json=v=>JSON.parse(JSON.stringify(v));

test('the third round can relieve one shared exit, with stable ranking and an independent road budget',()=>{
  const p=planFor(),t=start(p),a=run(p,t,4),b=run(p,start(p,'0'),4);
  assert.deepEqual(a.map(f=>f.served),[3,3,6,8]);
  assert.deepEqual(b.map(f=>f.served),[3,3,3,3]);
  assert.deepEqual(a.map(f=>f.adaptive.streak[12]),[1,2,3,4]);
  assert.deepEqual(a.map(f=>f.adaptive.opened),[-1,-1,7,11]);
  assert.deepEqual(json(a[1].adaptive.candidates),[{id:7,usage:3,depth:0,pressure:1,score:0}]);
  assert.deepEqual(json(a[3].adaptive.candidates).map(c=>[c.id,c.score]),[[11,1],[13,1],[17,1]]);
  assert.deepEqual([a[2].adaptive.usage,a[2].adaptive.pressure,a[2].adaptive.value],[3,2,3]);
  assert.deepEqual([a[2].load[7],a[2].load[12],a[2].spent],[3,3,6]);
  assert.deepEqual([...R.path(p,a[1],2)],[2,7,12]);
  assert.deepEqual([...R.path(p,a[2],2)],[2,7]);
  assert.deepEqual([...R.path(p,a[2],7)],[7]);
  assert.equal(a[2].score[2],-1);
  assert.equal(a[2].score[10],-2);
  assert.equal(a[2].adaptive.flow,p.flow);
  const dipped=run(p,start(p,'(n>=2)*x',false,{demand:[10,3,10,10,10]}),5);
  assert.deepEqual(dipped.map(f=>f.adaptive.opened),[-1,-1,-1,-1,7]);
  assert.deepEqual(dipped.map(f=>f.adaptive.streak[12]),[1,0,1,2,3]);
  const belt=run(p,start(p,'x',false,{budget:2,capacity:1}),2)[1];
  assert.deepEqual([belt.adaptive.opened,belt.arrived,belt.spent],[7,1,2]);
});

test('a student formula reads previous traffic and waiting, current water, and current distance after construction',()=>{
  const p=planFor({rain:1,water:5});
  const t=start(p,'x+10*y+100*n+1000*t+10000*env+alive',true,{policy:'formula',formula:'-10*x+y'});
  const [a,b]=run(p,t,2);
  assert.deepEqual(json(b.adaptive.candidates),[{id:7,usage:3,depth:2,pressure:1,score:92124}]);
  assert.deepEqual([a.score[2],b.score[2],b.score[10]],[-19,-8,-18]);
  const [header,...rows]=R.csv(p,t).trimEnd().split('\r\n').map(row=>row.split(','));
  assert.ok(rows.every(r=>r.length===header.length));
  const row=(i,...keys)=>keys.map(k=>rows[i][header.indexOf(k)]);
  assert.deepEqual(row(2,'path','current_path','current_distance','current_exit','water','current_water','flow_tick'),
    ['2 7 12','2 7','1','7','0','2','2']);
  assert.deepEqual(row(7,'road','opened','candidate_pressure','candidate_score','streak'),['1','7','1','92124','1']);
  assert.deepEqual(row(13,'candidate_score','road'),['','0']);
});

test('water above the threshold closes a house, lane or exit and releases its capacity until the water recedes',()=>{
  for(const source of [2,7,12]){
    const p=planFor({source,rain:8,duration:2,water:5});
    const [a,b,c]=run(p,start(p,'(n>=2)*x',true),3);
    const closed=source===2?[2]:source===7?[2,6,8]:[2,6,8,10,14,16,18,22];
    assert.deepEqual([a.adaptive.flow.water[source],b.adaptive.flow.water[source],c.adaptive.flow.water[source]],[4,7,5]);
    assert.deepEqual([...b.adaptive.closed],closed);
    assert.deepEqual([...c.adaptive.closed],[]);
    const out=source===2?1:3;
    assert.deepEqual([b.left,b.adaptive.evacuated,b.retired],[out,out,0]);
    assert.equal(b.adaptive.candidates.length,source===2?1:0);
    assert.ok(closed.every(i=>!b.occupied[i]&&b.heights[i]===a.heights[i]));
    if(source===12){
      assert.deepEqual([b.served,b.load[7],b.load[12],b.adaptive.streak[12]],[0,0,0,0]);
      assert.deepEqual([c.served,c.arrived,c.spent],[3,3,0]);
    }else assert.deepEqual([b.served,b.arrived],[3,out]);
  }
  const p=planFor({rain:2,water:2});
  const [a,b,c]=run(p,start(p,'x',true),3);
  assert.deepEqual([a.served,b.adaptive.evacuated,c.retired,c.floors],[3,3,3,0]);
});

test('an independent exit protects exactly the households whose routes now end before the flooded station',()=>{
  const p=planFor({source:12,rain:8,duration:3,water:7});
  const [,,a]=run(p,start(p,'0',true),3),[,open,b]=run(p,start(p,'x',true),3);
  assert.equal(open.adaptive.opened,7);
  assert.deepEqual(a.adaptive.flow,b.adaptive.flow);
  assert.deepEqual([b.adaptive.flow.water[7],b.adaptive.flow.water[12]],[3,9]);
  assert.deepEqual([a.served,b.served,b.load[7],b.load[12]],[0,3,3,0]);
  assert.deepEqual([...a.adaptive.closed].filter(i=>!b.adaptive.closed.includes(i)),[2,6,8]);
});

test('successive extensions preserve the physical road chain and truncate only the active route',()=>{
  const p=planFor({size:11,depth:4}),backup=json(p);
  const frames=run(p,start(p,'x',false,{demand:[100],capacity:4}),8);
  assert.deepEqual(frames.map(f=>f.adaptive.opened),[-1,49,71,59,58,61,62,57]);
  assert.deepEqual([...WorldSettlement.path(p,57)],[57,58,59,60]);
  assert.deepEqual([...R.path(p,frames[6],57)],[57,58]);
  assert.deepEqual([...R.path(p,frames[7],57)],[57]);
  assert.deepEqual(json(p),backup);
});

test('all tilings conserve housing, water and traffic without changing the original terrain or an ineligible plot',()=>{
  for(const kind of ['square','hex','voronoi']){
    const p=planFor({kind,size:11,depth:4,source:60,rain:8,duration:10,water:4,wear:true,offset:2,
      terrain:i=>i<11?0:1+i%3});
    const backup=structuredClone([p,p.flow,p.levels,p.neighbors]);
    const t=start(p,'x*n-y',true,{policy:'random',budget:11,demand:[20,35,10,15,20]});
    let prev=R.current(t),water=p.flow;
    for(let k=0;k<30;k++){
      const f=R.advance(p,t),a=f.adaptive,load=p.plots.map(()=>0);
      water=WorldFlow.step(water,p.neighbors);
      assert.deepEqual(a.flow,water);
      assert.equal(f.demand,f.served+f.waiting);
      assert.equal(f.served,prev.served+f.arrived-f.left);
      assert.equal(f.floors,prev.floors+f.built-f.retired);
      assert.equal(f.vacant,f.floors-f.served);
      assert.ok(f.spent<=t.options.budget);
      assert.equal(a.evacuated,a.closed.reduce((s,i)=>s+prev.occupied[i],0));
      assert.equal(a.roads.length-prev.adaptive.roads.length,Number(a.opened>=0));
      for(const [i,plot] of p.plots.entries()){
        assert.ok(f.occupied[i]<=f.heights[i]&&f.heights[i]<=plot.limit);
        if(!plot.limit)continue;
        const chain=[i];
        for(let j=plot.parent;j>=0;j=p.plots[j].parent){
          chain.push(j);
          load[j]+=f.occupied[i];
          if(a.roads.includes(j))break;
        }
        assert.deepEqual([...R.path(p,f,i)],chain);
        assert.equal(a.closed.includes(i),chain.some(j=>water.water[j]>p.options.water));
        if(a.closed.includes(i))assert.equal(f.occupied[i],0);
      }
      assert.deepEqual(f.load,load);
      assert.ok(load.every(v=>v<=t.options.capacity));
      prev=f;
    }
    assert.deepEqual(structuredClone([p,p.flow,p.levels,p.neighbors]),backup);
  }
});

test('only one preceding flow is saved across the 96-round window, including long runs and rewound cursors',()=>{
  for(const rain of [false,true]){
    const p=planFor({source:12,rain:8,duration:2,water:5,offset:1}),t=start(p,'x',rain);
    for(const count of [0,9,97,109,4200]){
      while(R.current(t).tick<count)R.advance(p,t);
      R.seek(t,Math.max(0,count-6));
      const saved=json(R.save(t)),copy=R.restore(p,saved);
      assert.deepEqual(json(copy),json(t));
      assert.equal((JSON.stringify(saved).match(/"rainTotal"/g)??[]).length,Number(rain&&count>96));
      assert.equal(saved.span,Math.min(count,96));
      assert.deepEqual(json(R.restore(p,json(R.save(t,true)))),json(start(p,'x',rain)));
      while(R.current(t).tick<=count)assert.deepEqual(json(R.advance(p,copy)),json(R.advance(p,t)));
      if(count===4200){
        const bad=[s=>s.base.prior.adaptive.roads.push(7),s=>s.base.prior.adaptive.roads[0]=2,
          s=>s.base.prior.adaptive.streak[1]=1,s=>s.base.adaptive.opened=2,s=>s.base.adaptive.closed.push(2),
          s=>s.base.adaptive.streak[7]++,s=>s.base.adaptive.evacuated++,s=>s.base.adaptive.candidates.push({})];
        if(rain)bad.push(s=>s.base.prior.adaptive.flow.water[1]++,s=>s.base.prior.adaptive.flow.tick++);
        for(const mutate of bad){
          const corrupt=json(saved);
          mutate(corrupt);
          assert.throws(()=>R.restore(p,corrupt));
        }
      }
    }
  }
});

test('legacy settings keep their original fields, and invalid rules leave the previous history untouched',()=>{
  const p=planFor(),legacy=R.start(p);
  run(p,legacy,100);
  assert.ok(!Object.hasOwn(R.current(legacy),'adaptive'));
  assert.ok(!Object.hasOwn(R.save(legacy).options,'adaptive'));
  assert.ok(!R.csv(p,legacy).includes('candidate_score'));
  assert.deepEqual([...R.path(p,R.current(legacy),2)],[2,7,12]);
  for(const adaptive of [null,undefined,{rain:1,rule:'x'},{rain:true,rule:'a'},{rain:false,rule:'x',more:3}]){
    assert.throws(()=>R.start(p,{...R.defaults(),adaptive}));
  }
  const t=start(p,'1/(t-2)',true);
  R.advance(p,t);
  const before=json(t);
  assert.throws(()=>R.advance(p,t),/road score/);
  assert.deepEqual(json(t),before);
});
