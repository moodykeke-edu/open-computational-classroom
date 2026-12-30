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

function town(kind='square',size=5,reverse=false){
  const grid=WorldGrid.make(kind,size,37),levels=grid.cells.map(()=>1),center=(size*size-1)/2;
  const neighbors=grid.cells.map(c=>reverse?c.neighbors.slice().reverse():c.neighbors);
  const run={grid,levels,neighbors,solution:{domains:levels.map(()=>2)}};
  const f=WorldFlow.start(levels,{source:center-size,rain:8,duration:12,route:'split',wear:false});
  const net=WorldNetwork.build(run,f,null,{sites:[center],blocked:[],preferred:[],slope:1,water:1,plants:1,bridge:0});
  return WorldSettlement.build(run,f,null,net,net.events.length,{...WorldSettlement.defaults(),depth:size===5?2:4,water:8});
}
function options(p,patch={},overrides={}){
  const strategy={cost:'0',priority:'-x',weights:p.plots.map(()=>0),source:'throw Error("inert source")',...patch};
  const engineering={edits:[],lift:0,detour:true,spare:true,strategy};
  return {...R.defaults(),demand:[2],budget:50,capacity:3,adaptive:{rain:true,rule:'x',engineering},...overrides};
}

test('costs include the exit, use live reservations and can reroute a dry, unblocked path',()=>{
  for(const reverse of [true,false]){
    const p=town('square',5,reverse);
    for(const [cost,weight,lane,total] of [['0',0,7,2],['0',1,11,2],['2*x',0,11,4],['y',0,11,3],
      ['t+n+x+alive+env',0,7,13],['0.25',0,7,2.5]]){
      const weights=p.plots.map((_,id)=>id===7?weight:0);
      const t=R.start(p,options(p,{cost,weights}));
      weights[11]=999;
      const frame=R.advance(p,t),e=frame.adaptive.engineering;
      assert.equal(e.diversions.length,2);
      assert.deepEqual(json(e.diversions[1]),{id:6,from:[6,7,12],to:[6,lane,12],need:1,kept:1,blocked:-1,cost:total});
      assert.deepEqual([...e.rerouted],lane===7?[]:[6]);
      const trace=R.search(p,frame,3,1);
      assert.equal(trace.load[7],1);
      assert.deepEqual(json(trace.steps.at(-1)),{id:12,parent:lane,depth:2,free:2,state:'exit',cost:total});
      if(cost==='t+n+x+alive+env'){
        const trial=R.search(p,frame,3,1,2);
        assert.equal(trial.steps.at(-1).cost,15);
        assert.deepEqual([...R.search(p,frame,3,1,3).to],[]);
      }
    }
  }
});

test('priority takes the residence formula inputs and applies the bonus before any reservations',()=>{
  const p=town(),priority='2*x+3*y+5*t+7*n+11*alive+13*env',bonus=p.plots.map((_,id)=>id===16?999:0);
  const t=R.start(p,options(p,{priority},{policy:'random',formula:'-999',bonus,demand:[1,2]}));
  const first=R.advance(p,t),second=R.advance(p,t);
  assert.equal(first.occupied[16],1);
  assert.deepEqual([...second.adaptive.engineering.requests[0]],[16,1]);
  for(const [i,plot] of p.plots.entries())if(plot.limit){
    const expected=2*plot.distance+3*second.adaptive.flow.water[i]+10+7*first.occupied[i]+
      11*Number(first.heights[i]>0)+13*plot.rise+bonus[i];
    assert.equal(second.score[i],expected);
  }
});

test('a failed extension restores the old reservation and leaves an empty CSV cost field',()=>{
  const p=town(),opts=options(p,{cost:'1+env+alive+t'},{capacity:1});
  opts.adaptive.rule='0';
  opts.adaptive.rain=false;
  const t=R.start(p,opts);
  R.advance(p,t);
  const f=R.advance(p,t),e=f.adaptive.engineering;
  assert.deepEqual(json(e.diversions[1]),{id:2,from:[2,7,12],to:[],need:2,kept:1,blocked:7});
  assert.deepEqual([f.occupied[2],f.load[7],f.load[12],f.left,f.waiting],[1,1,1,0,1]);
  assert.equal(R.search(p,f,1,1).load[7],0);
  assert.equal(R.search(p,f,1,1,1).steps.at(-1).cost,11);
  const csv=R.csv(p,t),[header,...rows]=csv.trimEnd().split('\r\n').map(s=>s.split(','));
  assert.ok(rows.every(row=>row.length===header.length));
  assert.deepEqual(['search','blocked','requested','kept','route_weight','route_cost'].map(k=>rows[2][header.indexOf(k)]),
    ['1|2','|7','1|2','1|1','0','11|']);
  assert.doesNotMatch(csv,/inert source/);
});

// Independently relax costs from all exits back towards a single house on the current load snapshot.
function optimum(p,f,load,weights,start,need){
  const {roads,flow}=f.adaptive;
  const exit=i=>p.plots[i].distance===0||roads.includes(i);
  const entry=i=>1+weights[i]+2*load[i]+3*flow.water[i]+f.tick+3-load[i]+Number(exit(i))+need;
  const distance=p.plots.map((_,i)=>exit(i)?0:Infinity);
  for(let pass=0;pass<distance.length;pass++){
    let changed=false;
    for(const [i,plot] of p.plots.entries()){
      if(exit(i)||i!==start&&plot.kind!=='lane')continue;
      for(const j of p.neighbors[i]){
        if(3-load[j]<need||flow.water[j]>p.options.water)continue;
        const candidate=entry(j)+distance[j];
        if(candidate<distance[i]){distance[i]=candidate;changed=true;}
      }
    }
    if(!changed)break;
  }
  return distance[start];
}

test('three tilings agree with reverse relaxation and independent counts after each request',()=>{
  for(const kind of ['square','hex','voronoi']){
    const p=town(kind,11),weights=p.plots.map((_,i)=>i*29%11);
    const t=R.start(p,options(p,{cost:'2*x+3*y+t+n+alive+env',weights},{demand:[5,20,25,18,30,3]}));
    let successes=0,failures=0;
    for(let tick=1;tick<=10;tick++){
      const f=R.advance(p,t),a=f.adaptive,e=a.engineering,load=p.plots.map(()=>0),held=p.plots.map(()=>0);
      assert.equal(e.diversions.length,e.requests.length);
      for(const [index,d] of e.diversions.entries()){
        assert.deepEqual([...e.requests[index]],[d.id,d.need]);
        for(const i of d.from.slice(1))load[i]-=held[d.id];
        const limit=held[d.id]?d.need:1;
        let best=Infinity,target=d.need;
        for(;target>=limit;target--){
          best=optimum(p,f,load,weights,d.id,target);
          if(Number.isFinite(best))break;
        }
        if(Number.isFinite(best)){
          assert.equal(d.cost,best);
          assert.equal(d.kept,target);
          assert.equal(d.to[0],d.id);
          assert.equal(new Set(d.to).size,d.to.length);
          let sum=0;
          for(const [k,j] of d.to.slice(1).entries()){
            const exit=p.plots[j].distance===0||a.roads.includes(j);
            assert.equal(exit,k===d.to.length-2);
            assert.ok(exit||p.plots[j].kind==='lane');
            assert.ok(p.neighbors[d.to[k]].includes(j)&&a.flow.water[j]<=p.options.water);
            sum+=1+weights[j]+2*load[j]+3*a.flow.water[j]+tick+3-load[j]+Number(exit)+target;
          }
          assert.equal(sum,best);
          successes++;
        }else{
          assert.equal(d.cost,undefined);
          assert.equal(d.to.length,0);
          assert.equal(d.kept,held[d.id]);
          failures++;
        }
        for(const i of (d.to.length?d.to:d.from).slice(1))load[i]+=d.kept;
        held[d.id]=d.kept;
        assert.ok(load.every(q=>q>=0&&q<=3));
      }
      assert.deepEqual(f.load,load);
      assert.deepEqual(f.occupied,held);
      assert.equal(f.served+f.waiting,f.demand);
    }
    assert.ok(successes&&failures);
    assert.deepEqual(json(R.restore(p,json(R.save(t)))),json(t));
  }
});

test('late checkpoints replay strategy costs and reject altered reservations or path prices',()=>{
  const p=town('square',11),weights=p.plots.map((_,i)=>i%7);
  const t=R.start(p,options(p,{weights,cost:'x+t+y+env',priority:'-x+alive'},{demand:[12],capacity:2}));
  for(let i=0;i<700;i++)R.advance(p,t);
  R.seek(t,633);
  const data=json(R.save(t)),copy=R.restore(p,data);
  assert.equal(data.base.tick,604);
  assert.deepEqual(json(copy),json(t));
  for(const corrupt of [
    d=>d.base.adaptive.engineering.diversions[0].cost++,
    d=>d.base.prior.adaptive.requests=[],
    d=>d.options.adaptive.engineering.strategy.cost='0',
    d=>d.options.adaptive.engineering.strategy.weights.fill(999)
  ]){
    const bad=json(data);corrupt(bad);
    assert.throws(()=>R.restore(p,bad));
  }
  for(let i=0;i<68;i++)assert.deepEqual(json(R.advance(p,copy)),json(R.advance(p,t)));
});

test('invalid strategies are rejected without advancing, legacy reservations keep their old shape',()=>{
  const p=town(),legacy=options(p);
  delete legacy.adaptive.engineering.strategy;
  const old=R.start(p,legacy);
  R.advance(p,old);
  assert.doesNotMatch(JSON.stringify(R.save(old)),/strategy/);
  assert.doesNotMatch(R.csv(p,old),/route_weight|route_cost/);
  assert.deepEqual(json(R.restore(p,json(R.save(old)))),json(old));
  for(const change of [
    e=>delete e.spare,e=>e.spare=false,e=>e.detour=false,e=>e.strategy=null,
    e=>e.strategy.script='',e=>delete e.strategy.source,e=>e.strategy.source=1,
    e=>e.strategy.source='x'.repeat(8193),e=>e.strategy.cost='alert(1)',e=>e.strategy.cost='-1',
    e=>e.strategy.cost='1e99',e=>e.strategy.priority='sqrt(-1)',e=>e.strategy.priority='x'.repeat(513),
    e=>e.strategy.weights.pop(),e=>e.strategy.weights[0]=-1,e=>e.strategy.weights[1]=1000,
    e=>e.strategy.weights[2]=1.1,e=>e.strategy.weights[3]='1',e=>e.strategy.weights[4]=NaN,
    e=>e.strategy.weights.extra=1,e=>delete e.strategy.weights[5]
  ]){
    const data=options(p);change(data.adaptive.engineering);
    assert.throws(()=>R.start(p,data));
  }
  for(const patch of [{cost:'1-t'},{cost:'1/(2-t)'},{priority:'sqrt(1-t)'}]){
    const t=R.start(p,options(p,patch));
    R.advance(p,t);
    const before=JSON.stringify(t);
    assert.throws(()=>R.advance(p,t));
    assert.equal(JSON.stringify(t),before);
  }
});
