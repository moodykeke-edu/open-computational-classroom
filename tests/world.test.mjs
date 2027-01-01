import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {test} from 'node:test';
import assert from 'node:assert/strict';

const read=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');
const source=read('world-lab.html').match(/<script id="world-model">([\s\S]*?)<\/script>/)[1];
const World=runInNewContext([read('world-grid.js'),read('world-wfc.js'),source,'World'].join('\n'));
const plain=value=>JSON.parse(JSON.stringify(value));
const presets=[['harbor','voronoi'],['terraces','hex'],['crossroads','square']];

function checkSolution(run){
  const {domains,neighbors,levels,allowed,solution}=run;
  assert.equal(solution.status,'solved');
  assert.equal(solution.domains.length,run.setup.size**2);
  solution.domains.forEach((mask,id)=>{
    const t=World.tile(mask);
    assert.ok(t>=0&&t<World.types.length);
    assert.equal(mask&domains[id],mask);
    assert.equal(t===0,levels[id]===0);
    for(const j of neighbors[id])assert.ok(allowed[t]&solution.domains[j]);
  });
}

function checkReplay(run){
  const {events,domains}=run.solution,frame=run.domains.slice();
  assert.deepEqual(World.replay(run,0),frame);
  events.forEach(({cell,before,after},i)=>{
    assert.equal(frame[cell],before);
    frame[cell]=after;
    assert.deepEqual(World.replay(run,i+1),frame);
  });
  assert.deepEqual(frame,domains);
  for(let i=events.length-1;i>=0;i--){
    const {cell,before,after}=events[i];
    assert.equal(frame[cell],after);
    frame[cell]=before;
    assert.deepEqual(World.replay(run,i),frame);
  }
  assert.deepEqual(frame,run.domains);
}

test('legacy worlds acquire the default strategy while version two requires an explicit valid policy',()=>{
  const next=World.preset('primer');
  const old={...plain(next),version:'occ-world-1'};
  delete old.strategy;
  const upgraded=World.validate(old);
  assert.equal(upgraded.version,'occ-world-2');
  assert.deepEqual(plain(upgraded.strategy),{order:'entropy',draw:'weighted'});
  assert.deepEqual(plain(upgraded),plain(next));
  assert.deepEqual(World.generate(old).solution,World.generate(next).solution);
  assert.equal(Object.hasOwn(old,'strategy'),false);
  for(const data of [{...old,version:'occ-world-2'},{...old,strategy:next.strategy},{...old,strategy:null},
    {...next,strategy:{}},{...next,strategy:{order:'scan',draw:'random'}},{...next,strategy:null}])
    assert.throws(()=>World.generate(data));
  const policy={order:'scan',draw:'first'};
  const changed=World.generate({...next,strategy:policy});
  policy.draw='uniform';
  assert.equal(changed.setup.strategy.draw,'first');
  assert.notDeepEqual(changed.solution.events,World.generate(next).solution.events);
  assert.deepEqual(World.generate(plain(changed.setup)).solution,changed.solution);
});

test('allowing two floors beside groves can either decrease or increase the actual count',()=>{
  const base=World.generate(World.preset('primer')),original=plain(base.setup);
  const allowed=base.setup.allowed.slice();
  allowed[2]|=32;allowed[5]|=4;
  for(const [seed,first,different,oldCount,newCount] of [[135,15,23,6,3],[136,16,17,1,4]]){
    const trial=World.compareRules(base,allowed,seed);
    const {a,b}=trial;
    assert.equal(trial.first,first);
    assert.equal(trial.different,different);
    checkSolution(a);checkSolution(b);
    assert.deepEqual(a.domains,b.domains);
    assert.deepEqual(a.levels,b.levels);
    assert.deepEqual(a.setup.strategy,b.setup.strategy);
    assert.equal(b.setup.seed,seed);
    assert.deepEqual(World.replay(a,first-1),World.replay(b,first-1));
    assert.notDeepEqual(World.replay(a,first),World.replay(b,first));
    if(seed===135)assert.deepEqual([a,b].map(r=>World.replay(r,first)[12]),[30,62]);
    for(const [r,count] of [[a,oldCount],[b,newCount]]){
      assert.equal(r.solution.domains.filter(mask=>mask===32).length,count);
      assert.deepEqual(World.generate(plain(r.setup)).solution,r.solution);
    }
  }
  assert.deepEqual(plain(base.setup),original);
  const counts=Array.from({length:12},(_,i)=>{
    const {a,b}=World.compareRules(base,allowed,135+i);
    return [a,b].map(world=>world.solution.domains.filter(m=>m===32).length);
  });
  assert.deepEqual(counts,[[6,3],[1,4],[0,3],[2,4],[6,3],[4,6],[1,3],[1,6],[1,2],[4,9],[2,5],[3,3]]);
});

test('adjacency trials keep pins, release both boundaries and never score a partial solution',()=>{
  const setup=World.preset('primer');
  const pinned=World.generate({...setup,pins:[{id:5,tile:2,level:1}]});
  const local=World.generate({...pinned.setup,boundary:{center:12,radius:2,prior:pinned.solution.domains.map(World.tile)}});
  const pair=World.compareRules(local,local.setup.allowed,135);
  assert.equal(pair.first,0);assert.equal(pair.different,0);
  for(const r of [pair.a,pair.b]){
    assert.equal(r.setup.boundary,null);
    assert.deepEqual(r.setup.pins,pinned.setup.pins);
  }
  const impossible=World.compareRules(local,Array(7).fill(0),135);
  assert.equal(impossible.b.solution.status,'impossible');
  assert.equal(impossible.different,null);
  const bad=setup.allowed.slice();bad[2]^=32;
  assert.throws(()=>World.compareRules(local,bad,135));
  assert.throws(()=>World.compareRules(local,setup.allowed,-1));
  assert.throws(()=>World.compareRules(World.generate(World.preset('triangle')),setup.allowed,135));
  assert.equal(local.setup.boundary.center,12);
});

test('all nine strategies compare against separate seeded runs and only completed maps have a difference count',()=>{
  for(const name of ['primer','triangle']){
    const run=World.generate(World.preset(name));
    const original=plain(run.solution),base=run.solution.events.map(e=>JSON.stringify(e));
    for(const order of ['entropy','fewest','scan'])for(const draw of ['weighted','uniform','first']){
      const strategy={order,draw},summary=World.compare(run,strategy);
      const {solution}=World.generate({...run.setup,strategy});
      const other=solution.events.map(e=>JSON.stringify(e));
      const first=Array.from({length:Math.max(base.length,other.length)},(_,i)=>i).findIndex(i=>base[i]!==other[i])+1;
      assert.deepEqual(plain(summary.strategy),strategy);
      assert.equal(summary.reference,order==='entropy'&&draw==='weighted');
      assert.equal(summary.status,solution.status);
      assert.equal(summary.events,solution.events.length);
      assert.equal(summary.conflicts,solution.events.filter(e=>e.kind==='conflict').length);
      assert.equal(summary.first,first);
      if(name==='triangle'){
        assert.equal(summary.status,'impossible');
        assert.equal(summary.different,null);
        assert.equal(summary.buildings,null);
      }else{
        assert.equal(summary.status,'solved');
        assert.equal(summary.different,solution.domains.filter((mask,id)=>mask!==original.domains[id]).length);
        assert.equal(summary.buildings,solution.domains.filter(mask=>[16,32,64].includes(mask)).length);
        if(order==='fewest'&&draw==='weighted')assert.deepEqual([summary.first,summary.different],[62,10]);
      }
    }
    assert.deepEqual(plain(run.solution),original);
  }
});

test('breakpoints match an event kind or a change to the watched cell, independently of its source',()=>{
  const run=World.generate(World.preset('triangle')),count=run.domains.length;
  const input={pane:'algorithm',stops:['conflict'],cell:17,pause:true};
  const controls=World.probe(input,count);
  input.stops.push('reduce');
  const stops=probe=>Array.from(run.solution.events.keys()).filter(i=>World.matches(run.solution.events[i],probe)).map(i=>i+1);
  assert.deepEqual(stops(controls),[1,4,8,9,12]);
  assert.deepEqual(stops({...controls,pause:false}),[4,12]);
  assert.deepEqual(stops({...controls,stops:[]}),[1,8,9]);
  assert.equal(run.solution.events[1].from,17);
  assert.equal(World.matches(run.solution.events[1],controls),false);
  const off={pane:'map',cell:-1,stops:[],pause:false};
  assert.deepEqual(stops(World.probe(off,count)),[]);
  const all=World.probe({...off,pane:'material',stops:['select','reduce','conflict','backtrack']},count);
  assert.equal(stops(all).length,run.solution.events.length);
  for(const patch of [{pause:true},{pause:1},{cell:count},{cell:'0'},{cell:-2},{cell:.5},{pane:'terrain'},
    {stops:['select','select']},{stops:['unknown']},{stops:'reduce'},{stops:null}])
    assert.throws(()=>World.probe({...off,...patch},count));
});

test('step details distinguish initial state, choice, support, contradiction, recovery and retry',()=>{
  const basic=World.generate(World.preset('primer')),odd=World.generate(World.preset('triangle'));
  const info=(run,i)=>World.explain(run,i,World.replay(run,i));
  const key=(run,i)=>World.stepKey(run,i,World.replay(run,i));
  assert.equal(info(basic,0),null);
  assert.equal(key(basic,0),'');
  assert.deepEqual(plain(info(basic,14)),{cell:5,source:null,support:null,choices:14,removed:10,restored:0,entropy:0});
  assert.equal(key(basic,14),'');
  const spread=info(basic,15);
  assert.deepEqual([spread.cell,spread.source,spread.support,spread.removed,spread.restored],[12,4,31,96,0]);
  assert.equal(126&spread.support,30);
  assert.equal(key(basic,15),[15,0,5,12,4,126,...basic.allowed].join('-'));
  assert.deepEqual(plain(info(odd,4)),{cell:12,source:16,support:111,removed:16,restored:0,entropy:null});
  assert.equal(key(odd,4),[4,2,13,12,16,16,...odd.allowed].join('-'));
  assert.equal(key(odd,12),[12,2,13,12,32,32,...odd.allowed].join('-'));
  assert.equal(key(odd,5),'');
  assert.deepEqual(plain(info(odd,5)),{cell:12,source:null,support:null,removed:0,restored:16,entropy:0});
  assert.equal(info(odd,8).entropy,1);
  assert.equal(World.replay(odd,8)[17],48);
  assert.equal(info(odd,9).choices,16);
  assert.equal(key(odd,9),'');
  assert.equal(info(odd,12).entropy,null);
});

test('the CSV preserves the seven legacy fields and supports replay of each explanation without the UI',()=>{
  const primer=World.preset('primer');
  for(const setup of [primer,World.preset('triangle'),{...primer,strategy:{order:'fewest',draw:'uniform'}}]){
    const run=World.generate(setup),live=run.domains.slice();
    const lines=World.csv(run).split('\r\n');
    assert.equal(lines.pop(),'');
    assert.equal(lines.shift(),'step,event,cell,from,before_mask,after_mask,entropy_bits,depth,untried_mask,source_mask,allowed_mask,entropy_after_bits,order,draw');
    assert.equal(lines.length,run.solution.events.length);
    lines.forEach((line,i)=>{
      const fields=line.split(','),e=run.solution.events[i];
      assert.equal(fields.length,14);
      assert.equal(fields.slice(0,7).join(','),[i+1,e.kind,e.cell,e.from,e.before,e.after,e.entropy].join(','));
      const [,kind,cell,from,before,after,,depth,retry,sourceMask,support,bits,order,draw]=fields;
      assert.deepEqual([depth,retry,order,draw],[String(e.depth),String(e.choices??''),setup.strategy.order,setup.strategy.draw]);
      assert.equal(live[Number(cell)],Number(before));
      if(kind==='select')assert.equal(Number(retry)&Number(after),Number(after));
      if(Number(from)<0)assert.deepEqual([sourceMask,support],['','']);
      else{
        const mask=live[Number(from)];
        const union=run.allowed.reduce((sum,m,t)=>mask&(1<<t)?sum|m:sum,0);
        assert.deepEqual([sourceMask,support],[String(mask),String(union)]);
        assert.equal(Number(before)&union,Number(after));
      }
      if(!Number(after))assert.equal(bits,'');
      else{
        const weights=run.weights.filter((_,t)=>Number(after)&(1<<t));
        const sum=weights.reduce((a,b)=>a+b,0);
        const h=weights.reduce((total,w)=>total-w/sum*Math.log2(w/sum),0);
        assert.ok(bits!==''&&Math.abs(Number(bits)-h)<1e-12);
      }
      live[Number(cell)]=Number(after);
    });
    assert.deepEqual(live,run.solution.domains);
  }
});

for(const [id,kind] of presets)test(id+' repeats the same terrain, decisions and reversible local reconstruction',()=>{
  const setup=World.preset(id),run=World.generate(setup);
  assert.equal(setup.kind,kind);
  const again=World.generate(plain(setup));
  assert.deepEqual(again.levels,run.levels);
  assert.deepEqual(again.solution,run.solution);
  checkSolution(run);
  checkReplay(run);
  const center=Math.floor(run.domains.length/2);
  const distance=Array(run.domains.length).fill(Infinity);
  distance[center]=0;
  const queue=[center];
  for(const i of queue)for(const j of run.neighbors[i]){
    if(distance[j]!==Infinity)continue;
    distance[j]=distance[i]+1;
    queue.push(j);
  }
  for(const radius of [1,2,3]){
    const edited=World.edit(run,center,'path',radius);
    checkSolution(edited);
    assert.equal(edited.solution.domains[center],1<<World.types.indexOf('path'));
    assert.deepEqual(edited.setup.boundary.prior,run.solution.domains.map(World.tile));
    assert.deepEqual(World.generate(plain(edited.setup)).solution,edited.solution);
    for(const [i,d] of distance.entries()){
      assert.equal(edited.region.has(i),d<=radius);
      if(d<=radius)continue;
      assert.equal(edited.domains[i],run.solution.domains[i]);
      assert.equal(edited.solution.domains[i],run.solution.domains[i]);
      assert.equal(edited.levels[i],run.levels[i]);
    }
  }
  assert.deepEqual(run.setup,setup);
  assert.deepEqual(run.solution,again.solution);
});

test('first grid explains propagation from the grove at step 14 to its southern neighbor at step 15',()=>{
  const run=World.generate(World.preset('primer'));
  assert.equal(run.setup.kind,'square');
  assert.equal(run.setup.size,7);
  checkSolution(run);
  checkReplay(run);
  const [pick,propagation]=run.solution.events.slice(13,15);
  assert.deepEqual([pick.kind,pick.cell,pick.before,pick.after],['select',5,14,4]);
  assert.deepEqual([propagation.kind,propagation.from,propagation.cell,propagation.before,propagation.after],
    ['reduce',5,12,126,30]);
  assert.equal(propagation.after,propagation.before&run.allowed[2]);
  assert.ok(run.solution.domains.includes(64));
});

test('the triangular odd cycle exhausts two colors and accepts exactly three distinct colors',()=>{
  const setup=World.preset('triangle');
  const two=World.generate(setup);
  assert.equal(two.loop.length,3);
  for(const i of two.loop)for(const j of two.loop)if(i!==j)assert.ok(two.neighbors[i].includes(j));
  assert.equal(two.solution.status,'impossible');
  for(const [step,color] of [[1,32],[9,16]]){
    const event=two.solution.events[step-1];
    assert.equal(event.kind,'select');
    assert.equal(event.cell,17);
    assert.equal(event.after,color);
    assert.equal(two.solution.events[step+2].kind,'conflict');
  }
  assert.ok(two.solution.events.some(e=>e.kind==='conflict'));
  assert.ok(two.solution.events.some(e=>e.kind==='backtrack'));
  assert.throws(()=>World.edit(two,0,'raise',0));
  checkReplay(two);
  const three=World.generate({...setup,study:3});
  checkSolution(three);
  checkReplay(three);
  assert.equal(new Set(three.loop.map(id=>three.solution.domains[id])).size,3);
});

test('raising and lowering terrain respects the shoreline and stacking changes the building independently',()=>{
  const id=12;
  const original=World.generate({...World.preset('crossroads'),size:5,allowed:Array(7).fill(127)});
  let run=World.edit(original,id,'water',0);
  assert.equal(run.levels[id],0);
  assert.equal(run.fixed.get(id).tile,0);
  for(let i=1;i<=7;i++){
    const previous=World.tile(run.solution.domains[id]);
    run=World.edit(run,id,'raise',0);
    assert.equal(run.levels[id],Math.min(i,6));
    assert.equal(run.fixed.get(id).tile,i===1?-1:previous);
    checkSolution(run);
  }
  for(let i=5;i>=-1;i--){
    run=World.edit(run,id,'lower',0);
    assert.equal(run.levels[id],Math.max(0,i));
    checkSolution(run);
  }
  for(const name of ['cottage','hall','tower','tower']){
    run=World.edit(run,id,'stack',0);
    checkSolution(run);
    assert.equal(run.levels[id],1);
    assert.equal(World.types[World.tile(run.solution.domains[id])],name);
    assert.equal(run.setup.pins.length,1);
  }
  const reset=World.edit(run,id,'free',0);
  assert.deepEqual(reset.setup,original.setup);
  assert.deepEqual(reset.solution,original.solution);
  assert.equal(original.fixed.size,0);
});

test('changing dry land elevation preserves every generated building at the edited site',()=>{
  const run=World.generate(World.preset('harbor'));
  let houses=0;
  for(const [id,mask] of run.solution.domains.entries()){
    if(World.tile(mask)<4)continue;
    houses++;
    const raised=World.edit(run,id,'raise',2);
    const back=World.edit(raised,id,'lower',2);
    assert.equal(raised.levels[id],run.levels[id]+1);
    assert.equal(back.levels[id],run.levels[id]);
    for(const step of [raised,back]){
      checkSolution(step);
      assert.equal(step.solution.domains[id],mask);
      assert.equal(step.fixed.get(id).tile,World.tile(mask));
    }
  }
  assert.ok(houses>0);
});

test('repairing a local conflict keeps the previous boundary until an explicit global rebuild',()=>{
  const root=World.generate({...World.preset('crossroads'),size:5,density:0});
  const water=12,center=root.neighbors[water][0];
  const lake=World.edit(root,water,'water',1);
  checkSolution(lake);
  const conflict=World.edit(lake,center,'tower',1);
  assert.equal(conflict.solution.status,'impossible');
  checkReplay(conflict);
  const loaded=World.generate(plain(conflict.setup));
  assert.throws(()=>World.edit(loaded,water,'path',1));
  const repaired=World.edit(loaded,center,'path',2);
  checkSolution(repaired);
  assert.deepEqual(plain(repaired.setup.boundary),plain(conflict.setup.boundary));
  for(const [id,mask] of lake.solution.domains.entries()){
    if(!conflict.region.has(id))assert.equal(repaired.solution.domains[id],mask);
  }
  const globalRun=World.edit(loaded,center,'path',0);
  assert.equal(globalRun.setup.boundary,null);
  checkSolution(globalRun);
});

test('scene parameters are copied on validation and malformed grids, pins and studies are rejected',()=>{
  const base=plain(World.preset('crossroads'));
  const pin={id:0,tile:4,level:1};
  const source={...plain(base),pins:[{...pin}]},copy=World.validate(source);
  source.allowed[0]=0;
  source.pins[0].level=4;
  assert.deepEqual(plain(copy),{...base,pins:[pin]});
  for(const seed of [0,999999])for(const sea of [0,75])for(const density of [0,100])
    assert.equal(World.validate({...base,seed,sea,density}).seed,seed);
  const asymmetric=base.allowed.slice();
  asymmetric[0]^=2;
  for(const patch of [{version:'unknown'},{kind:'circle'},{seed:-1},{seed:1000000},{seed:2.5},
    {size:4},{size:24},{size:'5'},{sea:-1},{sea:76},{sea:NaN},{density:-1},{density:101},
    {density:.1},{allowed:asymmetric},{allowed:[1]},{allowed:Array(7).fill(128)},
    {study:1},{study:2},{pins:null},{pins:[pin,pin]}])assert.throws(()=>World.validate({...base,...patch}));
  for(const patch of [{id:-1},{id:base.size**2},{id:'1'},{level:-1},{level:7},{level:0},{level:.5},
    {tile:0},{tile:-2},{tile:7},{tile:'3'}])assert.throws(()=>World.validate({...base,pins:[{...pin,...patch}]}));
  const study=World.preset('triangle');
  for(const patch of [{kind:'square'},{size:6},{pins:[pin]}])assert.throws(()=>World.validate({...study,...patch}));
});

test('invalid edits, replay offsets and inconsistent frozen boundaries leave the earlier solution intact',()=>{
  const root=World.generate(World.preset('crossroads')),initial=plain(root.solution);
  const n=root.domains.length;
  for(const [id,tool,radius] of [[-1,'lower',0],[n,'raise',0],[1,'bad',1],[1,'path',4],[1,'path',.5]])
    assert.throws(()=>World.edit(root,id,tool,radius));
  for(const index of [-1,1.5,'0',root.solution.events.length+1])assert.throws(()=>World.replay(root,index));
  const local=World.edit(root,0,'path',1),boundary=plain(local.setup.boundary);
  for(const patch of [{center:n},{center:-1},{radius:4},{radius:0},{prior:null},{prior:[0]},{prior:Array(n).fill(7)}])
    assert.throws(()=>World.validate({...local.setup,boundary:{...boundary,...patch}}));
  const outside=root.domains.findIndex((_,i)=>!local.region.has(i));
  boundary.prior[outside]=root.levels[outside]===0?1:0;
  assert.throws(()=>World.generate({...local.setup,boundary}));
  assert.deepEqual(plain(root.solution),initial);
});
