import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {test} from 'node:test';
import assert from 'node:assert/strict';

const read=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');
const {WorldGrid,WorldFlow,WorldNetwork,WorldSettlement,WorldResidence:R}=runInNewContext([
  read('coordinates.js'),...['grid','flow','eco','route','network','settlement'].map(id=>read('world-'+id+'.js')),
  '({WorldGrid,WorldFlow,WorldNetwork,WorldSettlement,WorldResidence})'
].join('\n'),{structuredClone});
const planFor=(size=5,kind='square',sites=[(size*size-1)/2])=>{
  const grid=WorldGrid.make(kind,size,37);
  const run={grid,levels:grid.cells.map(()=>1),neighbors:grid.cells.map(c=>c.neighbors),solution:{domains:grid.cells.map(()=>2)}};
  const frame=WorldFlow.start(run.levels,{source:-1,rain:2,duration:0,route:'split',wear:false});
  const net=WorldNetwork.build(run,frame,null,{sites,blocked:[],preferred:[],slope:1,water:1,plants:1,bridge:0});
  return WorldSettlement.build(run,frame,null,net,net.events.length,{...WorldSettlement.defaults(),depth:size===5?2:4});
};
const start=(plan,patch={})=>R.start(plan,{...R.defaults(),...patch});
const run=(plan,t,count)=>Array.from({length:count},()=>R.advance(plan,t));
const json=v=>JSON.parse(JSON.stringify(v));
const occupied=f=>Array.from(f.occupied,(q,id)=>q?id:-1).filter(id=>id>=0);

test('first floors, additional floors, free returns and two idle rounds use separate ledgers',()=>{
  const plan=planFor(),t=start(plan,{demand:[4,4,1,2,1,0,0,0],budget:2});
  const frames=run(plan,t,8);
  assert.deepEqual(frames.map(f=>[f.demand,f.served,f.waiting,f.arrived,f.left,f.spent,f.built,f.retired,f.floors]),[
    [4,1,3,1,0,2,1,0,1],
    [4,2,2,1,0,1,1,0,2],
    [1,1,0,0,1,0,0,0,2],
    [2,2,0,1,0,0,0,0,2],
    [1,1,0,0,1,0,0,0,2],
    [0,0,0,0,1,0,0,1,1],
    [0,0,0,0,0,0,0,0,1],
    [0,0,0,0,0,0,0,1,0]
  ]);
  assert.deepEqual(frames.map(f=>f.idle[2]),[0,0,1,0,1,0,1,0]);
  assert.deepEqual(frames.map(f=>f.occupied[2]),[1,2,1,2,1,0,0,0]);
  assert.equal(R.advance(plan,t).demand,4);
  assert.equal(R.advance(plan,start(plan,{budget:1})).served,0);
});

test('a shared exit charges each resident once and capacity is released when a household leaves',()=>{
  const plan=planFor(),t=start(plan,{capacity:3,demand:[8,2,8],budget:50});
  const [one,two,three]=run(plan,t,3);
  assert.deepEqual(occupied(one),[2,6,8]);
  assert.deepEqual([one.load[7],one.load[12],one.waiting],[3,3,5]);
  assert.deepEqual(occupied(two),[2,6]);
  assert.deepEqual([two.load[7],two.load[12],two.left],[2,2,1]);
  assert.deepEqual([three.load[7],three.load[12],three.arrived],[3,3,1]);
  assert.deepEqual([...three.changed],[2,8]);
  assert.deepEqual([three.heights[2],three.heights[8],three.retired],[2,0,1]);
  assert.ok(three.load.every((q,id)=>q===0||id===7||id===12));
});

test('formulas read the previous round, with fixed plot bonuses and deterministic ties',()=>{
  const plan=planFor(),bonus=plan.plots.map((_,i)=>i===6?50:0);
  plan.plots[6].water=1;
  plan.plots[6].rise=2;
  const t=start(plan,{demand:[1,2],budget:2,policy:'formula',formula:'x + y + t + n + alive + env',bonus});
  bonus[6]=-50;
  const [a,b]=run(plan,t,2);
  assert.deepEqual(occupied(a),[6]);
  assert.equal(a.score[6],56);
  assert.equal(b.score[6],59);
  assert.equal(b.score[2],4);
  assert.equal(b.occupied[6],2);
  const near=start(plan,{demand:[1],bonus});
  assert.deepEqual(occupied(R.advance(plan,near)),[2]);
  const bad=start(plan,{policy:'formula',formula:'1/(t-2)'});
  R.advance(plan,bad);
  const original=R.save(bad);
  assert.throws(()=>R.advance(plan,bad),/score/);
  assert.deepEqual(R.save(bad),original);
});

test('three tilings conserve demand, households, floors, materials and entrance loads across policies',()=>{
  for(const kind of ['square','hex','voronoi']){
    const plan=planFor(11,kind,[16,60,104]),backup=structuredClone(plan);
    for(const policy of ['near','compact','random','formula']){
      const t=start(plan,{policy,formula:'2*alive-n-x-y+(t%3)',capacity:5});
      let old=R.current(t);
      for(let k=1;k<=39;k++){
        const f=R.advance(plan,t),loads=Array(plan.plots.length).fill(0),changed=[];
        let served=0,spent=0,floors=0,retired=0,built=0;
        assert.equal(f.tick,k);
        assert.equal(f.demand,t.options.demand[(k-1)%t.options.demand.length]);
        for(const [i,p] of plan.plots.entries()){
          const q=f.occupied[i],h=f.heights[i];
          assert.ok(0<=q&&q<=h&&h<=p.limit&&q-old.occupied[i]<=1);
          if(q!==old.occupied[i]||h!==old.heights[i])changed.push(i);
          if(h>old.heights[i]){spent+=old.heights[i]?1:2;built++;}
          if(h<old.heights[i]){assert.equal(old.idle[i],1);retired++;}
          if(q)for(const j of WorldSettlement.path(plan,i).slice(1))loads[j]+=q;
          served+=q;
          floors+=h;
        }
        assert.deepEqual([...f.changed],changed);
        assert.deepEqual([...f.load],loads);
        assert.ok(Math.max(...loads)<=t.options.capacity);
        assert.equal(f.houses,f.heights.filter(Boolean).length);
        assert.equal(f.demand,served+f.waiting);
        assert.equal(f.served,served);
        assert.equal(served,old.served+f.arrived-f.left);
        assert.equal(f.left,Math.max(0,old.served-f.demand));
        assert.equal(f.floors,old.floors+built-retired);
        assert.equal(f.vacant,floors-served);
        assert.ok(spent<=t.options.budget);
        assert.deepEqual([f.built,f.retired,f.spent],[built,retired,spent]);
        old=f;
      }
    }
    assert.deepEqual(structuredClone(plan),backup);
  }
});

test('one-station experiment reproduces the twelve-round trade-off between waiting and construction',()=>{
  const plan=planFor(11);
  const summary=['near','compact','random','formula'].map(policy=>{
    const frames=run(plan,start(plan,{policy}),12);
    return [frames[5].served,frames[5].waiting,frames.reduce((n,f)=>n+f.spent,0),frames.reduce((n,f)=>n+f.waiting,0)];
  });
  assert.deepEqual(summary,[[24,6,40,14],[24,6,43,13],[24,6,61,16],[24,6,40,14]]);
});

test('rolling 96-step replay restores both the cursor and future for short and distant windows',()=>{
  for(const count of [0,12,96,97,331,4200]){
    const plan=planFor(),t=start(plan,{policy:'random'});
    for(let i=0;i<count;i++)R.advance(plan,t);
    const first=Math.max(0,count-96),tick=first+Math.floor((count-first)/2);
    assert.equal(t.frames.length,count-first+1);
    assert.equal(R.seek(t,tick).tick,tick);
    assert.throws(()=>R.seek(t,first-1));
    assert.throws(()=>R.seek(t,count+1));
    assert.equal(R.current(t).tick,tick);
    const snap=json(R.save(t)),copy=R.restore(plan,snap);
    assert.deepEqual(json(copy),json(t));
    if(count===4200){
      const malformed=json(snap);
      malformed.base.prior.occupied[12]=1;
      assert.throws(()=>R.restore(plan,malformed));
      const inconsistent=json(snap);
      inconsistent.base.spent++;
      assert.throws(()=>R.restore(plan,inconsistent));
    }
    assert.deepEqual(json(R.restore(plan,json(R.save(t,true)))),json(start(plan,{policy:'random'})));
    snap.base.occupied.fill(99);
    snap.options.demand[0]=987;
    for(let i=tick;i<=count;i++)assert.deepEqual(json(R.advance(plan,copy)),json(R.advance(plan,t)));
  }
});

test('invalid options, stocks and inconsistent traffic are rejected without changing a running experiment',()=>{
  const plan=planFor(),t=start(plan),bad=plan.plots.map(()=>0);
  for(const patch of [{demand:[]},{demand:[2.5]},{demand:Array(25).fill(1)},{demand:[-1]},{demand:[1588]},
    {capacity:0},{capacity:1588},{budget:'3'},{budget:-1},{budget:1588},{policy:'other'},{formula:'new Date()'},
    {policy:'formula',formula:'sqrt(-1)'},{bonus:[1]},{bonus:[-1000,...bad.slice(1)]},{bonus:Array(25)},{extra:1}]){
    assert.throws(()=>start(plan,patch));
  }
  run(plan,t,104);
  const before=R.save(t);
  for(const change of [s=>s.index=-1,s=>s.span=97,s=>s.index=s.span+1,s=>s.span--,s=>s.options=undefined,
    s=>s.base.served++,s=>s.base.score[6]++,s=>s.base.prior=null,s=>s.base.heights[7]++,s=>s.base.idle[7]++,
    s=>s.base.load[12]++,s=>s.base.changed.push(99),s=>s.base.tick=Number.MAX_SAFE_INTEGER,
    s=>s.base.extra=1,s=>s.base.occupied.length--,s=>s.base.load.length++,s=>s.options.bonus=[-1],s=>s.extra={}]){
    const data=json(before);
    change(data);
    assert.throws(()=>R.restore(plan,data));
  }
  assert.deepEqual(R.save(t),before);
});

test('empty networks, the 529-cell limit and CSV report current use separately from plot eligibility',()=>{
  const empty=planFor(23,'square',[]),t=start(empty,{demand:[1587],capacity:1587,budget:1587});
  const none=R.advance(empty,t);
  assert.deepEqual([none.served,none.waiting,none.spent],[0,1587,0]);
  const plan=planFor(),full=start(plan,{capacity:3});
  R.advance(plan,full);
  const [header,...rows]=R.csv(plan,full).trimEnd().split('\r\n').map(r=>r.split(','));
  const get=(i,k)=>rows[i][header.indexOf(k)];
  assert.equal(rows.length,25);
  assert.ok(rows.every(r=>r.length===header.length));
  assert.deepEqual(['kind','height','occupied','path'].map(k=>get(2,k)),['house','1','1','2 7 12']);
  assert.deepEqual(['kind','height','occupied'].map(k=>get(10,k)),['house','0','0']);
  assert.deepEqual(['kind','load','served','spent','waiting'].map(k=>get(12,k)),['site','3','3','6','3']);
});
