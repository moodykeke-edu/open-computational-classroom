import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {test} from 'node:test';
import assert from 'node:assert/strict';

const read=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');
const {WorldGrid,WorldFlow}=runInNewContext([read('world-grid.js'),read('world-flow.js'),'({WorldGrid,WorldFlow})'].join('\n'));
const {start,step,share,restore,csv,relief}=WorldFlow;
const options={source:0,rain:4,duration:1,route:'split',wear:true};
const plain=value=>JSON.parse(JSON.stringify(value));
const sum=values=>values.reduce((a,b)=>a+b,0);
const line=n=>Array.from({length:n},(_,i)=>[i-1,i+1].filter(j=>j>=0&&j<n));

test('outlets use the largest remainders with stable ties and no uphill movement',()=>{
  const targets=[[3,2],[2,2],[1,0],[4,8],[5,9]];
  assert.deepEqual(plain(share(8,4,targets,'split')),[[1,2],[2,1],[3,1]]);
  assert.deepEqual(plain(share(8,4,targets,'steep')),[[1,4]]);
  assert.deepEqual(plain(share(8,2,[[5,0],[2,0],[1,0]],'split')),[[1,1],[2,1]]);
  assert.deepEqual(plain(share(8,8,[[5,0],[2,0],[1,0]],'steep')),[[1,4]]);
  assert.deepEqual(plain(share(9,3,[[0,8],[1,10]],'split')),[]);
  assert.deepEqual(plain(share(16,0,[[2,0]],'steep')),[]);
  assert.deepEqual(plain(share(90,50,[],'split')),[]);
  const h=Number.MAX_SAFE_INTEGER;
  assert.deepEqual(plain(share(h,40,[[0,1],[1,0],[2,1]],'split')),[[0,5],[1,6],[2,5]]);
  assert.deepEqual(plain(share(h,40,[[0,1],[1,0],[2,1]],'steep')),[[1,16]]);
});

test('incoming water and sediment wait one step before moving, with deposition on a gentle slope',()=>{
  const levels=[3,1,1],graph=line(3);
  const initial=start(levels,options),copy=plain(initial);
  const first=step(initial,graph);
  assert.deepEqual(plain(initial),copy);
  assert.deepEqual(plain(first.flows),[[0,1,4]]);
  assert.deepEqual(plain(first.water),[0,4,0]);
  assert.deepEqual(plain(first.load),[0,1,0]);
  assert.deepEqual(plain(first.bed),[47,16,16]);
  const second=step(first,graph);
  assert.deepEqual(plain(second.water),[0,2,2]);
  assert.deepEqual(plain(second.load),[0,0,0]);
  assert.deepEqual(plain(second.bed),[47,17,16]);
  assert.deepEqual(plain(second.flows),[[1,2,2]]);
  assert.deepEqual(plain(second.routes),[[0,1,4],[1,2,2]]);
  assert.equal(second.rainTotal,4);
  second.routes[0][2]=99;
  second.options.source=2;
  assert.equal(first.routes[0][2],4);
  assert.equal(first.options.source,0);
});

test('only land receives rain, a sea cell absorbs both materials and a closed pair settles',()=>{
  const graph=line(2);
  const sea=step(start([2,0],{...options,source:-1}),graph);
  assert.deepEqual(plain(sea.water),[0,0]);
  assert.deepEqual(plain(sea.load),[0,0]);
  assert.deepEqual([sea.rainTotal,sea.drained,sea.siltOut],[4,4,1]);
  const basin=step(start([1,1],{...options,rain:16,wear:false}),graph);
  assert.deepEqual(plain(basin.water),[8,8]);
  assert.deepEqual(plain(step(basin,graph).flows),[]);
  const flat=step(start([1,1],{...options,source:-1}),graph);
  assert.deepEqual(plain(flat.water),[4,4]);
  assert.deepEqual(plain(flat.flows),[]);
  const dry=step(start([0,0],{...options,source:-1}),graph);
  assert.equal(dry.rainTotal,0);
});

test('earthworks combine with raised roads before clamping, preserving the bed and coastline',()=>{
  const bed=Object.freeze([16,1,50,96,0,95]),edits=[[0,-16],[1,-8],[2,16],[3,-12],[5,11]];
  const roads=[5,3,2,1];
  assert.deepEqual(plain(relief(bed,edits,roads,16)),[-15,8,32,0,0,1]);
  assert.deepEqual(plain(relief(bed,edits,[],0)),[-15,0,16,-12,0,1]);
  assert.deepEqual(roads,[5,3,2,1]);
  for(const bad of [null,[[0,0]],[[0,-17]],[[0,17]],[[0,1.2]],[[0,'1']],[[0,2],[0,1]],[[1,2],[0,1]],
    [[-1,1]],[[6,2]],[[4,1]],[[1,2,3]],[null],Array(1)])assert.throws(()=>relief(bed,bad,[],1));
  for(const bad of [null,[0,0],[1.5],[-1],[6],[4],['1']])assert.throws(()=>relief(bed,[],bad,1));
  for(const bad of [-1,17,1.1,NaN,null])assert.throws(()=>relief(bed,[],[],bad));
  for(const bad of [null,[],[1,-1],[2,97],[1,2.1],Array(1)])assert.throws(()=>relief(bad,[],[],0));
});

test('the same rain feeds different channels, and only hydraulic gradients change erosion',()=>{
  const graph=line(3),levels=[1,1,1],base=start(levels,{...options,source:1});
  const a=step(base,graph),b=step(base,graph,relief(base.bed,[[0,-8]],[],0));
  const c=step(base,graph,relief(base.bed,[[0,-8]],[0],16));
  assert.deepEqual(plain([a.flows,b.flows,c.flows]),[
    [[1,0,1],[1,2,1]],[[1,0,3],[1,2,1]],[[1,2,2]]
  ]);
  assert.deepEqual([a.bed[1],b.bed[1],c.bed[1]],[16,15,16]);
  assert.deepEqual(plain(b.load),[1,0,0]);
  for(const f of [a,b,c])checkBalance(levels,graph,f);
  assert.throws(()=>restore(levels,graph,plain(b),[8,0,0]));
  assert.deepEqual(step(base,graph,[0,0,0]),a);
  const dry=step(base,graph,[32,-15,0]);
  assert.deepEqual(plain(dry.water),[0,4,0]);
  assert.deepEqual(plain(base.bed),[16,16,16]);
  assert.deepEqual(plain(base.water),[0,0,0]);
});

test('restoring a changing hydraulic surface checks both ledgers and the last active road',()=>{
  const levels=[1,1,1],graph=line(3);
  const origin=start(levels,{...options,source:1,wear:false,duration:0});
  const first=step(origin,graph,[-8,0,0]),second=step(first,graph,[8,0,0]);
  assert.deepEqual(restore(levels,graph,plain(second),[8,0,0]),second);
  assert.throws(()=>restore(levels,graph,plain(second),[-8,0,0]));
  assert.throws(()=>restore(levels,graph,plain(second)));
  for(const change of [s=>s.water[1]++,s=>s.load[0]++,s=>s.bed[2]--,s=>s.routes[0][2]++,s=>s.drained++]){
    const bad=plain(second);
    change(bad);
    assert.throws(()=>restore(levels,graph,bad,[8,0,0]));
  }
  const edge=[6,1,0],bank=start(edge,options),edits=[[0,16],[1,-16]];
  const f=step(bank,graph,relief(bank.bed,edits,[],0));
  assert.deepEqual(plain(f.bed),[95,16,0]);
  const offset=relief(f.bed,edits,[],0);
  assert.deepEqual(plain(offset),[1,-15,0]);
  assert.deepEqual(restore(edge,graph,plain(f),offset),f);
  for(const bad of [null,[],[0,0],[0,0,1],[2,0,0],[0,-16,0],[1,1.2,0],[0,NaN,0]]){
    assert.throws(()=>step(f,graph,bad));
    assert.throws(()=>restore(edge,graph,plain(f),bad));
  }
  for(const value of [-17,33])assert.throws(()=>step(start([3],options),[[]],[value]));
});

function checkBalance(levels,graph,f){
  const {tick,options:o,bed,water,load,traffic,flows,routes}=f;
  const rain=o.rain*Math.min(tick,o.duration||tick);
  const input=levels.map((z,i)=>z&&(o.source===-1||o.source===i)?rain:0);
  const incoming=levels.map(()=>0),outgoing=levels.map(()=>0);
  for(const [a,b,q] of routes){
    assert.ok(q>0&&Number.isSafeInteger(q)&&graph[a].includes(b));
    incoming[b]+=q;
    outgoing[a]+=q;
  }
  assert.equal(f.rainTotal,sum(input));
  assert.equal(sum(water)+f.drained,f.rainTotal);
  assert.equal(sum(bed)+sum(load)+f.siltOut,16*sum(levels));
  assert.equal(f.drained,sum(incoming.filter((_,i)=>!levels[i])));
  for(const [i,z] of levels.entries()){
    assert.equal(outgoing[i],traffic[i]);
    if(z){
      assert.equal(input[i]+incoming[i]-outgoing[i],water[i]);
      assert.ok(bed[i]>=1&&bed[i]<=96);
    }else assert.deepEqual([bed[i],water[i],load[i],traffic[i]],[0,0,0,0]);
    if(!o.wear)assert.deepEqual([bed[i],load[i]],[z*16,0]);
    for(const value of [water[i],load[i],bed[i],traffic[i]])assert.ok(Number.isSafeInteger(value)&&value>=0);
  }
  for(const [a,b,q] of flows)assert.ok(q>0&&q<=16&&graph[a].includes(b));
}

for(const kind of ['square','hex','voronoi'])test(kind+' preserves both ledgers and resumes independently of neighbor order',()=>{
  const {cells}=WorldGrid.make(kind,9,104);
  const graph=cells.map(c=>c.neighbors),reverse=graph.map(row=>row.slice().reverse());
  const levels=cells.map(c=>c.x<1?0:Math.min(6,Math.floor(c.x)+1));
  for(const route of ['split','steep']){
    let f=start(levels,{...options,source:-1,rain:8,duration:17,route});
    for(let i=1;i<=38;i++){
      f=step(f,graph);
      assert.equal(f.tick,i);
      checkBalance(levels,graph,f);
    }
    assert.ok(f.drained>0&&f.siltOut>0);
    const data=plain(f),restored=restore(levels,reverse,data);
    assert.deepEqual(restored,f);
    data.options.rain=16;
    data.routes[0][2]=0;
    data.water[0]=100;
    assert.deepEqual(restored,f);
    assert.deepEqual(step(restored,reverse),step(f,graph));
  }
});

test('three tessellations keep water and sediment balanced as new embankments appear',()=>{
  for(const kind of ['square','hex','voronoi']){
    const {cells}=WorldGrid.make(kind,7,23),graph=cells.map(c=>c.neighbors);
    const reverse=graph.map(row=>row.slice().reverse());
    const levels=cells.map((_,i)=>i%7?1+i%6:0);
    const edits=[[1,-16],[2,-8],[4,12],[5,16]];
    for(const route of ['split','steep'])for(const wear of [false,true]){
      let f=start(levels,{...options,rain:12,duration:9,source:-1,route,wear});
      const roads=[];
      for(let i=1;i<=16;i++){
        if(levels[i])roads.push(i);
        const offset=relief(f.bed,edits,roads,11),next=step(f,graph,offset);
        assert.deepEqual(step(f,reverse,offset),next);
        checkBalance(levels,graph,next);
        const latest=relief(next.bed,edits,roads,11);
        assert.deepEqual(restore(levels,reverse,plain(next),latest),next);
        f=next;
      }
    }
  }
});

test('continuous rain runs past the replay budget while integer overflow is rejected',()=>{
  const levels=[6,4,2,0],graph=line(4);
  for(const wear of [false,true]){
    let f=start(levels,{...options,rain:7,duration:0,wear});
    for(let i=0;i<5000;i++)f=step(f,graph);
    checkBalance(levels,graph,f);
    assert.equal(f.rainTotal,35000);
    assert.deepEqual(restore(levels,graph,plain(f)),f);
    assert.throws(()=>restore(levels,graph,{...f,tick:Number.MAX_SAFE_INTEGER}));
  }
  const terminal={...start([1],options),tick:Number.MAX_SAFE_INTEGER,water:[4],rainTotal:4};
  assert.throws(()=>restore([1],[[]],terminal));
  assert.throws(()=>step(terminal,[[]]));
});

test('CSV separates per-step fluxes from cumulative traffic, including the sea receipt',()=>{
  const graph=line(2);
  const base=start([2,0],{...options,duration:2});
  const frame=step(step(base,graph),graph);
  const [header,land,sea]=csv(frame).trim().split('\r\n');
  assert.equal(header,'tick,cell,bed,water,head,load,rain,inflow,outflow,traffic,flows,routes,rain_total,drained,silt_out');
  assert.equal(land,'2,0,30,0,30,0,4,0,4,8,1:4,1:8,8,8,2');
  assert.equal(sea,'2,1,0,0,0,0,0,4,0,0,,,8,8,2');
  assert.equal(csv(base).split('\r\n')[1].split(',')[6],'0');
});

test('malformed sources, terrain, topology, targets and inconsistent imported history are rejected',()=>{
  const levels=[3,1,1],graph=line(3);
  for(const z of [[],[-1],[7],[1.2],[NaN],[Infinity],['2']])assert.throws(()=>start(z,options));
  for(const patch of [{source:1},{source:2},{source:-2},{source:0.5},{rain:0},{rain:17},{duration:-1},{duration:257},
    {duration:.5},{route:'left'},{wear:'on'},{extra:1}])assert.throws(()=>start([1,0],{...options,...patch}));
  for(const bad of [[[0],[0,2],[1]],[[1,1],[0,2],[1]],[[1],[2],[1]],[[1],[0,3],[1]],[[],[]]])
    assert.throws(()=>step(start(levels,options),bad));
  for(const bad of [[[0,0],[0,2]],[[1,-1]],[[1,Infinity]],[[0]],[['1',0]]])
    assert.throws(()=>share(8,4,bad,'split'));
  assert.throws(()=>share(1,2,[],'split'));
  assert.throws(()=>share(2,1,[],'unknown'));
  const frame=step(step(start(levels,options),graph),graph);
  for(const change of [
    f=>f.tick=-1,f=>f.water.pop(),f=>f.water[0]=1.5,f=>f.water[0]=2**53,f=>f.traffic[1]++,
    f=>f.bed[0]=97,f=>f.bed[1]=0,f=>f.load[1]=-1,f=>f.rainTotal++,f=>f.drained++,f=>f.siltOut++,
    f=>f.flows.push(f.flows[0]),f=>f.flows[0][2]++,f=>f.routes[0][1]=2,f=>f.routes.reverse(),
    f=>f.options.route='other',f=>f.extra=0,f=>{f.bed[0]++;f.bed[1]--;}
  ]){
    const data=plain(frame);
    change(data);
    assert.throws(()=>restore(levels,graph,data));
  }
});
