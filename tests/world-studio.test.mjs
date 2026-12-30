import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {test} from 'node:test';
import assert from 'node:assert/strict';

const read=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');
const html=read('world-lab.html');
const models=[...html.matchAll(/<script id="(?:world|river|network)-model">([\s\S]*?)<\/script>/g)].map(m=>m[1]);
const {World,River,Studio,WorldSettlement,WorldResidence,rainPresets,presetMap}=runInNewContext([
  read('coordinates.js'),...['grid','wfc','flow','eco','route','network','settlement'].map(file=>read('world-'+file+'.js')),read('world-trial.js'),...models,
  read('world-presets.js'),
  '({World,River,Studio,WorldSettlement,WorldResidence,rainPresets,presetMap})'
].join('\n'),{structuredClone});

function example(id){
  const p=rainPresets[id],run=World.generate(presetMap(p)),water=River.start(run,p.options,p.view,p.steps);
  if(p.plants)River.plant(run,water,p.plants,p.display,p.season);
  const work=Studio.make(run,water,p.network,p.mode,p.brush,p.rules,'',p.index);
  if(p.town)Studio.develop(work,p.town);
  return {run,water,work};
}
const metrics=({result,state})=>[result.events.length,state.groups,state.accepted,state.cost,state.built,state.segments.length];

test('the four studio presets connect, split and start empty at their published positions',()=>{
  for(const [name,view,index,values] of [
    ['knots','graph',4,[7,2,3,27,27,13]],
    ['strait','plan',5,[5,2,3,210,200,18]],
    ['beacons','atlas',8,[8,1,4,218,197,22]],
    ['slate','plan',0,[0,0,0,0,0,0]]
  ]){
    const {work}=example(name);
    assert.deepEqual([work.view,work.index,...metrics(work)],[view,index,...values]);
    assert.equal(work.frame.tick,rainPresets[name].steps);
    assert.equal(work.eco?.tick??null,rainPresets[name].plants?work.frame.tick:null);
  }
  const {run,work}=example('knots');
  assert.deepEqual([...Studio.defaults(run).sites],[2,13,24,35,41]);
  assert.deepEqual([...work.state.event.path].filter(i=>work.result.options.sites.includes(i)),[2,13]);
  assert.equal(work.state.event.accepted,false);
  Studio.seek(work,5);
  assert.equal(work.state.event.cost,13);
  assert.equal(work.state.event.added,12);
  assert.deepEqual(metrics(work),[7,1,4,40,39,17]);
  for(const mode of Studio.views){
    const overlay=Studio.overlay(work,mode);
    assert.deepEqual([overlay.view,overlay.index,overlay.candidates.length],[mode,5,7]);
    assert.deepEqual(overlay.segments,work.state.segments);
    assert.deepEqual(overlay.owner,work.result.owner);
  }
  assert.equal(work.view,'graph');
});

test('a bridge joins the separated islands and each terrain charge can be varied independently',()=>{
  for(const [id,bridge,metricsAfter,without] of [
    ['strait',12,[7,1,4,283,273,25],[198,101,147]],
    ['beacons',0,[3,2,3,153,146,17],[188,158,168]]
  ]){
    const {run,water,work}=example(id),input=structuredClone(work.result.options),environment=River.snapshot(water);
    const alter=patch=>Studio.make(run,water,{...input,...patch});
    const changed=alter({bridge});
    assert.deepEqual(metrics(changed),metricsAfter);
    const crossesSea=plan=>plan.state.segments.some(edge=>edge.some(i=>!run.levels[i]));
    assert.equal(crossesSea(work),bridge===0);
    assert.equal(crossesSea(changed),bridge>0);
    assert.deepEqual(['slope','water','plants'].map(key=>alter({[key]:0}).state.cost),without);
    assert.deepEqual(structuredClone(work.result.options),input);
    assert.deepEqual(River.snapshot(water),environment);
  }
});

test('formulas act on the current terrain, keep only land and never modify the draft or the map',()=>{
  const {run,water,work}=example('slate'),options=work.result.options;
  const stamped=Studio.stamp(run,water,options,work.rules);
  assert.deepEqual([...stamped.sites],[12,16,20,56,60,64,100,104,108]);
  assert.deepEqual([...stamped.preferred],Array.from({length:11},(_,i)=>12*i));
  assert.deepEqual(metrics(Studio.make(run,water,stamped)),[12,1,8,96,96,32]);
  assert.equal(options.sites.length,0);
  const block=Studio.stamp(run,water,stamped,{sites:'',preferred:'x = y',blocked:'x = 2'});
  assert.ok(!block.preferred.includes(24)&&block.blocked.includes(24));
  assert.equal(block.sites.length,0);
  assert.ok(stamped.preferred.includes(24));
  const coast=example('beacons'),{frame}=coast.work;
  const rules={sites:'t = 10 && env > 16 && n >= 5',preferred:'alive',blocked:''};
  const result=Studio.stamp(coast.run,coast.water,coast.work.result.options,rules);
  assert.deepEqual([...result.sites],Array.from(coast.run.levels.keys()).filter(i=>frame.bed[i]>16&&coast.run.neighbors[i].length>=5));
  assert.deepEqual([...result.preferred],Array.from(coast.run.levels.keys()).filter(i=>coast.run.solution.domains[i]===8));
  assert.ok(result.sites.length&&result.preferred.length);
  const every=Studio.stamp(coast.run,coast.water,result,{...rules,sites:'1'});
  assert.equal(every.sites.length,coast.run.levels.filter(Boolean).length);
  River.advance(coast.run,coast.water);
  assert.equal(Studio.stamp(coast.run,coast.water,result,rules).sites.length,0);
});

test('drawing supports overlapping stations and paving, exclusions, repainting and erasing',()=>{
  const {run,water,work}=example('slate');
  const stations=Studio.draw(work.result.options,'sites',[9,3,9,7]);
  const paved=Studio.draw(stations,'preferred',[3,4,5,6,7]);
  const blocked=Studio.draw(paved,'blocked',[3,6,7]);
  assert.deepEqual([...stations.sites],[3,7,9]);
  assert.deepEqual([...paved.preferred],[3,4,5,6,7]);
  assert.deepEqual([...blocked.sites],[9]);
  assert.deepEqual([...blocked.preferred],[4,5]);
  const repainted=Studio.draw(Studio.draw(blocked,'sites',[3]),'preferred',[6]);
  assert.deepEqual([...repainted.blocked],[7]);
  const erased=Studio.draw(repainted,'erase',[3,4,7]);
  assert.deepEqual([...erased.sites],[9]);
  assert.deepEqual([...erased.preferred],[5,6]);
  assert.equal(erased.blocked.length,0);
  assert.equal(Studio.make(run,water,erased).state.groups,1);
  assert.throws(()=>Studio.draw(stations,'look',[1]));
  assert.throws(()=>Studio.draw(stations,'unknown',[1]));
});

test('CSV and runnable lesson cover each candidate including rejections, independent of replay position',()=>{
  for(const name of ['knots','strait','beacons','slate']){
    const {run,work}=example(name),{events,options}=work.result;
    const csv=Studio.csv(run,work),[header,...rows]=csv.trim().split('\r\n').map(s=>s.split(','));
    assert.equal(rows.length,events.length+1);
    if(options.sites.length){
      const [sites,...steps]=Studio.program(work.result).split('_');
      assert.deepEqual(sites.split('-').map(Number),[...options.sites]);
      assert.deepEqual(steps,Array.from(events,e=>[e.from,e.to,e.cost].join('-')));
    }
    for(const [index,values] of rows.entries()){
      assert.equal(values.length,header.length);
      const row=Object.fromEntries(header.map((key,i)=>[key,values[i]]));
      Studio.seek(work,index);
      const {event,groups,cost,built}=work.state;
      assert.deepEqual([+row.seed,row.grid,+row.tick,+row.step],[run.setup.seed,run.setup.kind,work.frame.tick,index]);
      assert.deepEqual([+row.components,+row.nominal_total,+row.unique_total],[groups,cost,built]);
      for(const key of Studio.layers)assert.equal(row[key],options[key].join(' '));
      for(const key of ['slope','water','plants','bridge'])assert.equal(+row[key],options[key]);
      if(!index){assert.equal(row.path,'');continue;}
      assert.deepEqual([+row.from,+row.to,+row.cost,+row.accepted,+row.added],[event.from,event.to,event.cost,+event.accepted,event.added]);
      assert.equal(row.path,event.path.join(' '));
    }
    assert.equal(Studio.csv(run,work),csv);
  }
});

test('the supplied rosette program publishes three editable layers and imports cannot replace the weights',()=>{
  const {run,water,work}=example('slate'),base=work.result.options;
  const payload=runInNewContext(Studio.script(run,work,Studio.rosette),{publishCells:JSON.stringify});
  const options=Studio.redraw(base,payload);
  assert.deepEqual([...options.sites],[16,24,30,56,60,64,90,96,104]);
  assert.equal(options.preferred.length,49);
  assert.deepEqual(metrics(Studio.make(run,water,options)),[15,1,8,32,32,32]);
  assert.equal(base.sites.length,0);
  for(const bad of [null,{sites:[]},{...JSON.parse(payload),water:0},{...JSON.parse(payload),blocked:true}]){
    assert.throws(()=>Studio.redraw(base,JSON.stringify(bad)));
  }
  const saved={...Studio.save(work),source:'throw new Error("Opening a session must not run the draft")'};
  const draft=Studio.restore(run,water,saved);
  assert.deepEqual(structuredClone(Studio.save(draft)),structuredClone(saved));
  assert.equal(draft.result.options.sites.length,0);
});

test('the editable shore sketch regenerates the original seven sites and permits a different spacing',()=>{
  const {run,water,work}=example('beacons');
  const options=work.result.options;
  const sketch=source=>Studio.redraw(options,runInNewContext(Studio.script(run,work,source),{publishCells:JSON.stringify}));
  const drawn=sketch(Studio.coast);
  assert.deepEqual(structuredClone(drawn),structuredClone({...options,...Studio.shoreline(work.frame.bed,work.frame.water,run.neighbors)}));
  assert.deepEqual([...drawn.sites],[36,54,80,107,137,157,174]);
  assert.equal(drawn.preferred.length,40);
  assert.equal(drawn.blocked.length,10);
  assert.deepEqual(metrics(Studio.make(run,water,drawn)).slice(0,5),[10,1,6,178,178]);
  const denser=sketch(Studio.coast.replace('spacing = 6','spacing = 4'));
  assert.equal(denser.sites.length,10);
  assert.deepEqual([...drawn.blocked],[...denser.blocked]);
  assert.deepEqual([...drawn.preferred],[...denser.preferred]);
});

test('saved work restores its exact position and custom sketch by recomputing from the environmental frame',()=>{
  for(const name of ['knots','strait','beacons','slate']){
    const {run,water,work}=example(name);
    if(name==='slate'){
      const options=Studio.stamp(run,water,work.result.options,work.rules);
      Object.assign(work,Studio.make(run,water,Studio.draw(options,'blocked',[2,3]),'plan','erase',work.rules,'群星',3));
    }
    const state=Studio.save(work);
    assert.ok(!Object.hasOwn(state,'result')&&!Object.hasOwn(state,'state'));
    const json=JSON.parse(JSON.stringify({setup:run.setup,river:River.snapshot(water),network:state}));
    const next=World.generate(json.setup),timeline=River.restore(next,json.river);
    const restored=Studio.restore(next,timeline,json.network);
    assert.deepEqual(structuredClone(Studio.save(restored)),json.network);
    assert.deepEqual(structuredClone(restored.result),structuredClone(work.result));
    assert.deepEqual(structuredClone(restored.state),structuredClone(work.state));
    state.options.sites.push(-1);
    state.rules.sites='0';
    assert.ok(!work.result.options.sites.includes(-1));
    assert.notEqual(work.rules.sites,'0');
  }
});

test('invalid formulas and forged network sessions leave the selected frame and draft unchanged',()=>{
  const {run,water,work}=example('knots'),saved=Studio.save(work),options=work.result.options;
  for(const patch of [{sites:'x = 3',blocked:'x = 3'},{preferred:'1 / (x - x)'},{blocked:'wrong'},{preferred:2},{sites:'x'.repeat(513)}]){
    assert.throws(()=>Studio.stamp(run,water,options,{...Studio.blank(),...patch}));
  }
  for(const patch of [{view:'terrain'},{title:'A\nB'},{title:'a'.repeat(61)},{brush:'path'},{index:null},{index:1.5},
    {index:-1},{index:work.result.events.length+1},{rules:null},{rules:{...work.rules,extra:'x'}},
    {options:{...options,sites:[0]}},{result:work.result},{state:work.state},{source:12},{source:'x'.repeat(8193)}]){
    assert.throws(()=>Studio.restore(run,water,{...saved,...patch}));
  }
  assert.throws(()=>Studio.seek(work,99));
  assert.deepEqual(Studio.save(work),saved);
  assert.equal(work.state.event.accepted,false);
});

test('save a town at any construction round, or reset only construction and keep the road step',()=>{
  for(const [name,houses,floors,lanes,rounds] of [['courtyard',24,52,16,7],['hilltown',21,46,12,6],['tideway',24,54,9,6]]){
    const {run,water,work}=example(name);
    const {plan,state}=work.village;
    assert.deepEqual([state.houses,state.floors,state.lanes.length,state.round],[houses,floors,lanes,rounds]);
    if(name!=='courtyard')Studio.seek(work,2);
    const saved=Studio.save(work);
    for(let i=0;i<=work.village.plan.rounds;i++){
      saved.village.round=i;
      const rebuilt=Studio.restore(run,water,JSON.parse(JSON.stringify(saved)));
      assert.deepEqual(Studio.save(rebuilt),saved);
      assert.deepEqual(rebuilt.village.state,WorldSettlement.replay(work.village.plan,i));
      const setup=Studio.save(rebuilt,true);
      assert.equal(setup.view,'plan');
      assert.equal(setup.index,work.index);
      assert.equal(Studio.restore(run,water,setup).village.state.houses,0);
    }
    assert.equal(Studio.overlay(work,'graph').village,undefined);
    assert.equal(Studio.overlay(work,'plan',3).village.focus,3);
    work.village.active=false;
    assert.equal(Studio.overlay(work).village,undefined);
    assert.equal(Studio.save(work,true).index,0);
    assert.equal(Studio.restore(run,water,Studio.save(work)).village.active,false);
    assert.equal(plan.rounds,rounds);
  }
});

test('closing one square displaces one house and reroutes two others without changing the reference',()=>{
  const {run,work,water}=example('courtyard');
  const before=work.village.plan;
  const saved=Studio.save(work);
  assert.equal(Studio.lesson(work.village,16),'16-27-38-49-60_2-2-6-7');
  const rows=WorldSettlement.csv(run,before).trimEnd().split('\r\n');
  assert.equal(rows[17].split(',').at(-1),'16 27 38 49 60');
  assert.equal(Studio.lesson(work.village,27),'');
  const next=Studio.replan(work,Studio.make(run,water,Studio.draw(work.result.options,'blocked',[27])));
  const diff=WorldSettlement.compare(before,next.village.plan);
  assert.deepEqual([diff.now.houses,diff.now.floors],[23,50]);
  assert.deepEqual(structuredClone(diff.changes).map(d=>[d.id,d.from[1],d.to[1],d.b]),[[16,27,undefined,0],[26,27,37,2],[28,27,39,2]]);
  assert.deepEqual(Studio.save(work),saved);
});

test('road trials use a common water clock, and CSV, overlay and lesson agree with the simulation',()=>{
  for(const [id,round,step,served,roads] of [
    ['artery',5,0,[16,22],[0,1]],['recede',3,3,[3,3],[0,0]],
    ['cascade',6,16,[21,23],[0,2]],['causeway',7,17,[9,9],[4,2]]
  ]){
    const {work,v,run,water}=live(id),{a,b}=v.pair;
    const frames=[a,b].map(WorldResidence.current);
    assert.deepEqual(frames.map(x=>x.served),served);
    assert.deepEqual(frames.map(x=>x.adaptive.roads.length),roads);
    assert.equal(frames[1].adaptive.flow.tick,step);
    a.frames.forEach((f,i)=>assert.deepEqual(f.adaptive.flow,b.frames[i].adaptive.flow));
    assert.equal(Studio.overlay(work).village.residents.adaptive,frames[1].adaptive);
    const rows=Studio.series(v.pair).trim().split('\r\n').map(row=>row.split(','));
    assert.equal(rows.length,2*(round+1)+1);
    assert.ok(rows.every(r=>r.length===24));
    assert.deepEqual(rows.at(-1).slice(15,17),[String(step),String(frames[1].adaptive.opened)]);
    if(id==='artery'){
      assert.equal(Studio.extension(frames[1].adaptive),'49-6-0-2_59-2-0-2_61-1-0-2_71-7-0-2');
      assert.match(rows.at(-1).at(-1),/71:7:0:2:7$/);
      assert.deepEqual([...WorldResidence.path(v.plan,frames[0],70)],[70,71,60]);
      assert.deepEqual([...WorldResidence.path(v.plan,frames[1],70)],[70,71]);
    }
    if(id==='recede'){
      assert.deepEqual(Array.from(b.frames,f=>f.adaptive.flow.water[60]),[0,4,7,5]);
      assert.deepEqual(Array.from(b.frames,f=>f.served),[0,3,0,3]);
      assert.equal(b.frames[2].adaptive.evacuated,3);
      assert.equal(b.frames[2].adaptive.closed.length,8);
      assert.equal(frames[1].spent,0);
    }
    const reset=Studio.restore(run,water,Studio.save(work,true)).village.pair;
    assert.deepEqual(reset,Studio.restart(v.plan,v.pair));
    assert.equal(reset.b.options.adaptive.rule,b.options.adaptive.rule);
    for(let i=0;i<round;i++)Studio.advance(v.plan,reset);
    assert.equal(Studio.series(reset),Studio.series(v.pair));
  }
});

test('rewinding a wet town retains both road histories and failed rules cannot advance either side',()=>{
  const {run,water,work,v}=live('cascade');
  for(let i=0;i<116;i++)Studio.advance(v.plan,v.pair);
  Studio.advance(v.plan,v.pair,117);
  const before=Studio.save(work),restored=Studio.restore(run,water,before);
  assert.deepEqual(Studio.save(restored),before);
  for(let i=0;i<10;i++){
    Studio.advance(v.plan,v.pair);
    Studio.advance(restored.village.plan,restored.village.pair);
  }
  assert.equal(Studio.series(restored.village.pair),Studio.series(v.pair));
  const flat=live('artery'),pair=flat.v.pair;
  const mismatch=Studio.save(flat.work);
  mismatch.village.pair.b.options.adaptive.rain=true;
  assert.throws(()=>Studio.restore(flat.run,flat.water,mismatch),/Mismatched/);
  flat.v.pair=Studio.compare(flat.v.plan,pair.a.options,'near','b','','x/(t-5)');
  for(let i=1;i<5;i++)Studio.advance(flat.v.plan,flat.v.pair);
  const saved=Studio.save(flat.work);
  assert.throws(()=>Studio.advance(flat.v.plan,flat.v.pair));
  assert.deepEqual(Studio.save(flat.work),saved);
});

test('water limits and the next rainfall frame change different locations',()=>{
  const {run,work,water}=example('tideway');
  const original=work.village.plan;
  const stricter=WorldSettlement.build(run,work.frame,work.eco,work.result,work.index,{...original.options,water:4});
  assert.equal(WorldSettlement.replay(stricter).houses,12);
  assert.deepEqual([original.plots[109].kind,stricter.plots[109].kind,stricter.plots[109].water],['house','lane',0]);
  River.advance(run,water);
  const next=Studio.replan(work,Studio.make(run,water,work.result.options));
  const {plan,state}=next.village;
  assert.deepEqual([plan.tick,state.houses,state.floors],[11,14,36]);
  assert.deepEqual([original.plots[117].kind,original.plots[117].water,plan.plots[117].kind,plan.plots[117].water],['house',6,'road',5]);
  assert.deepEqual([original.plots[50].kind,plan.plots[50].kind],['house','water']);
});

test('reject altered town layers and forged construction counters',()=>{
  const {run,work,water}=example('courtyard'),saved=Studio.save(work);
  for(const patch of [{round:-1},{round:8},{round:0.5},{active:'yes'},{heights:[3]},{options:null},
    {options:{...saved.village.options,depth:5}}]){
    assert.throws(()=>Studio.restore(run,water,{...saved,village:{...saved.village,...patch}}));
  }
  for(const patch of [{village:null},{village:[]},{view:'graph'}])
    assert.throws(()=>Studio.restore(run,water,{...saved,...patch}));
  assert.deepEqual(Studio.save(work),saved);
});

function live(id) {
  const {run,water,work}=example(id);
  const {other,round,roadB,worksB,...opts}=rainPresets[id].residents;
  const v=work.village;
  v.pair=Studio.compare(v.plan,{...WorldResidence.defaults(),...opts},other,opts.adaptive?'b':'a','',roadB,worksB);
  for(let i=0;i<round;i++)Studio.advance(v.plan,v.pair);
  return {run,water,work,v};
}

test('two policies serve one demand series on three maps, with a reusable per-frame lesson',()=>{
  for(const [id,tick,A,B] of [['doorstep',5,16,16],['switchback',6,30,28],['inlet',7,18,18]]){
    const {v,work}=live(id),{a,b}=v.pair;
    assert.equal(WorldResidence.current(a).tick,tick);
    assert.equal(WorldResidence.current(a).served,A);
    assert.equal(WorldResidence.current(b).served,B);
    const diff=Studio.differences(v.pair);
    assert.equal(diff.first,1);
    assert.equal(diff.lots.length,{doorstep:12,switchback:13,inlet:11}[id]);
    if(id==='switchback'){
      assert.equal(Studio.balance(a),'30-26-4-0-4-0-26');
      assert.equal(Studio.balance(b),'30-23-5-0-5-0-23');
    }
    for(const key of ['a','b']){
      v.pair.side=key;
      const visible=Studio.overlay(work,'plan').village;
      const s=WorldResidence.current(v.pair[key]);
      assert.equal(visible.heights,s.heights);
      assert.equal(visible.residents.occupied,s.occupied);
      assert.equal(visible.residents.load,s.load);
      assert.equal(visible.residents.capacity,v.pair[key].options.capacity);
      assert.equal(visible.lanes.length,WorldSettlement.replay(v.plan).lanes.length);
      assert.ok(!Studio.overlay(work,'graph').village);
    }
    const rows=Studio.series(v.pair).trim().split('\r\n').slice(1);
    assert.equal(rows.length,2*(tick+1));
    rows.forEach((row,i)=>{
      const [r,k,rule,want,housed,waiting]=row.split(',');
      assert.equal(+r,Math.floor(i/2));
      assert.equal(k,i%2?'B':'A');
      assert.equal(rule,(i%2?b:a).options.policy);
      assert.equal(+want,+housed+(+waiting));
      assert.equal(+want,a.frames[+r].demand);
    });
  }
});

test('household plans restore a shared rolling window, including a rewind, and never execute an imported sketch',()=>{
  const {v,run,water,work}=live('switchback');
  const weights=run.levels.map((_,i)=>i%7-3);
  v.pair=Studio.compare(v.plan,{...v.pair.a.options,bonus:weights},'formula','b','throw Error("Must never run");');
  for(let i=0;i<127;i++)Studio.advance(v.plan,v.pair);
  Studio.advance(v.plan,v.pair,110);
  const saved=Studio.save(work),restored=Studio.restore(run,water,saved);
  assert.equal(restored.village.pair.b.frames.at(-1).tick,127);
  assert.equal(WorldResidence.current(restored.village.pair.a).tick,110);
  assert.deepEqual(Studio.save(restored),saved);
  assert.equal(Studio.series(restored.village.pair),Studio.series(v.pair));
  for(let i=0;i<20;i++){
    Studio.advance(v.plan,v.pair);
    Studio.advance(restored.village.plan,restored.village.pair);
  }
  assert.deepEqual(Studio.save(restored),Studio.save(work));
  const setup=Studio.restore(run,water,Studio.save(work,true));
  assert.equal(setup.village.pair.a.frames.length,1);
  assert.equal(WorldResidence.current(setup.village.pair.b).tick,0);
  assert.equal(setup.index,work.index);
  Studio.seek(work,0);
  assert.equal(WorldResidence.current(work.village.pair.a).tick,0);
  assert.deepEqual([...work.village.pair.b.options.bonus],[...weights]);
});

test('a rejected score is atomic across both policies, and mixed comparison histories are rejected',()=>{
  const {v,run,water,work}=live('inlet');
  v.pair=Studio.compare(v.plan,{...v.pair.a.options,formula:'1/(t-3)'},'formula');
  Studio.advance(v.plan,v.pair);
  Studio.advance(v.plan,v.pair);
  const saved=Studio.save(work);
  assert.throws(()=>Studio.advance(v.plan,v.pair));
  assert.deepEqual(Studio.save(work),saved);
  for(const mutate of [p=>p.side='c',p=>p.b.index=0,p=>p.a.options.capacity++,p=>p.source=3,
    p=>p.b.options.demand.push(5),p=>p.b.options.formula='x',p=>p.a.span++,p=>p.extra=0,p=>p.b.base.tick++]) {
    const bad=structuredClone(saved);
    mutate(bad.village.pair);
    assert.throws(()=>Studio.restore(run,water,bad));
  }
  assert.deepEqual(Studio.save(work),saved);
});

test('earthworks reproduce depth, housing, exit feedback and a route on all five teaching maps',()=>{
  for(const [id,served,exits] of [
    ['levee',[3,3],[0,0]],['ditch',[3,3],[0,0]],['embank',[10,12],[4,3]],
    ['ridge',[30,27],[1,1]],['refuge',[20,29],[0,0]]
  ]){
    const {v,work,water,run}=live(id),{a,b}=v.pair;
    const last=[a,b].map(WorldResidence.current);
    assert.deepEqual(last.map(f=>f.served),served);
    assert.deepEqual(last.map(f=>f.adaptive.roads.length),exits);
    const restored=Studio.restore(run,water,Studio.save(work));
    assert.deepEqual(Studio.save(restored),Studio.save(work));
    const reset=Studio.restore(run,water,Studio.save(work,true)).village.pair;
    assert.deepEqual(reset,Studio.restart(v.plan,v.pair));
    for(let j=0;j<a.index;j++)Studio.advance(v.plan,reset);
    assert.equal(Studio.series(reset),Studio.series(v.pair));
    const csv=Studio.series(v.pair).trim().split('\r\n');
    assert.equal(csv.length,1+2*a.frames.length);
    assert.ok(csv.every(row=>row.split(',').length===30));
    for(const tr of [a,b])for(let j=0;j<tr.index;j++){
      const s=tr.frames[j].adaptive,next=tr.frames[j+1].adaptive.flow;
      assert.equal(s.flow.rainTotal,a.frames[j].adaptive.flow.rainTotal);
      for(const [k,z] of run.levels.entries())if(z){
        const {flows}=River.forecast(run,s.flow,k,s.engineering.offset);
        const actual=next.flows.filter(([i])=>i===k).map(([,i,q])=>[i,q]);
        assert.equal(JSON.stringify(flows),JSON.stringify(actual));
      }
    }
    if(id==='levee'||id==='ditch'){
      assert.deepEqual([a,b].map(t=>t.frames[2].adaptive.flow.water[60]),[7,2]);
      assert.equal(b.frames[2].adaptive.evacuated,id==='levee'?0:3);
    }
    if(id==='embank'){
      assert.deepEqual(a.frames[2].adaptive.flow,b.frames[2].adaptive.flow);
      assert.deepEqual([a,b].map(t=>t.frames[3].adaptive.flow.water[49]),[9,5]);
      assert.deepEqual([a,b].map(t=>t.frames[4].served),[9,12]);
      const rows=Studio.profile(v.plan,v.pair,49).trim().split('\r\n').map(x=>x.split(','));
      assert.deepEqual(rows[6].slice(4,8),['16','8','24','7']);
      assert.equal(rows[6][14],'1');
      assert.equal(rows[8][15],'38:2 48:3 50:3 60:2');
      assert.throws(()=>Studio.profile(v.plan,v.pair,-1));
    }
    if(id==='ridge')assert.deepEqual(last.map(f=>f.adaptive.flow.water[69]),[5,7]);
    if(id==='refuge'){
      assert.deepEqual(last[0].adaptive.flow,last[1].adaptive.flow);
      assert.deepEqual([...WorldResidence.path(v.plan,last[1],109)],[109,110,125]);
      assert.equal(last[1].adaptive.engineering.rerouted.length,5);
    }
  }
});

test('capacity lessons replay the reservations and both editor programs return the chosen path at every search',()=>{
  const material=runInNewContext(read('editor-material.js')+'\noccMaterial');
  const states=new Set();
  for(const [id,totals,path] of [
    ['crossing',[5,5],[4,11,18,17]],['junction',[12,18],[70,59,60]],['terrace',[15,25],[69,70]],
    ['lagoon',[21,28],[171,187,188,189]],['queue',[24,23],[50,61]]
  ]){
    const {v,run,water,work}=live(id),{a,b}=v.pair;
    assert.deepEqual([a,b].map(t=>WorldResidence.current(t).served),totals);
    assert.deepEqual(structuredClone(b.options),structuredClone({...a.options,adaptive:{...a.options.adaptive,engineering:{...a.options.adaptive.engineering,spare:true}}}));
    const rows=Studio.series(v.pair).trim().split('\r\n').map(row=>row.split(','));
    assert.ok(rows.every(r=>r.length===33));
    const final=WorldResidence.current(b);
    assert.deepEqual([...WorldResidence.path(v.plan,final,path[0])],path);
    const checkpoint=Studio.save(work);
    const replay=Studio.restore(run,water,checkpoint).village.pair;
    assert.equal(Studio.series(replay),Studio.series(v.pair));
    for(let tick=0;tick<b.frames.length;tick++){
      Studio.advance(v.plan,replay,tick);
      const frame=WorldResidence.current(replay.b),events=frame.adaptive.engineering.diversions;
      assert.deepEqual(rows[2*tick+2].slice(-3).map(Number),[1,events.length,events.filter(q=>q.to.length).length]);
      assert.throws(()=>Studio.inspection(v.plan,replay.b,events.length));
      for(const [i,event] of events.entries()){
        const q=Studio.inspection(v.plan,replay.b,i);
        const csv=Studio.searchLog(v.plan,replay.b,i).trim().split('\r\n').slice(1);
        assert.equal(csv.length,q.steps.length);
        assert.ok(csv.every((line,j)=>line.split(',')[9]===String(j+1)&&line.split(',')[1]===String(i+1)));
        for(const step of q.steps)states.add(step.state);
        for(const en of [true,false]){
          const doc=material.make('spare',q.key,en);
          const js=doc.match(/\x60{3}js\n([\s\S]*?)\n\x60{3}/)?.[1];
          assert.ok(js,q.key);
          const output=[];
          runInNewContext(js,{console:{log:value=>output.push(value)}});
          assert.deepEqual(output,[JSON.stringify(event.to)],id+' '+tick+' '+i);
        }
      }
    }
    assert.deepEqual(Studio.save(work),checkpoint);
  }
  assert.deepEqual([...states].sort(),['exit','full','home','lane','water']);
});

test('the same reservation may require a longer route or be impossible as the group grows',()=>{
  const {v,work}=live('lagoon'),t=v.pair.b;
  const saved=Studio.save(work),frame=structuredClone(WorldResidence.current(t));
  const actual=Studio.inspection(v.plan,t,3);
  assert.deepEqual([actual.id,actual.blocked,actual.threshold],[171,155,2]);
  for(const [n,route,blocked] of [[1,[171,155,140],154],[2,[171,187,188,189],155],[3,[],155]]){
    const q=Studio.inspection(v.plan,t,3,n);
    assert.deepEqual([...q.to],route);
    assert.equal(q.blocked,blocked);
    assert.equal(q.key,n+actual.key.slice(1));
    const rows=Studio.searchLog(v.plan,t,3,n).trim().split('\r\n').slice(1);
    assert.ok(rows.every(row=>row.endsWith(',trial')&&row.split(',')[8]===''));
    assert.deepEqual(structuredClone(WorldResidence.current(t)),frame);
  }
  for(const n of [0,4,1.1,'1'])assert.throws(()=>Studio.inspection(v.plan,t,3,n));
  assert.deepEqual(Studio.save(work),saved);
});

test('the queue case changes the next extension even while both plans still house the same total',()=>{
  const {v:{pair:{a,b}}}=live('queue');
  for(const t of [a,b])assert.equal(t.frames[4].served,18);
  assert.deepEqual([a,b].map(t=>[t.frames[4].load[59],t.frames[4].load[61]]),[[4,2],[2,4]]);
  assert.deepEqual([a,b].map(t=>[t.frames[5].adaptive.opened,t.frames[5].arrived]),[[59,6],[61,5]]);
});

test('a brush stroke edits one trial at the replay cursor and rejects invalid terrain atomically',()=>{
  const {work,v,water,run}=live('levee');
  Studio.advance(v.plan,v.pair,2);
  const original=Studio.save(work),works=v.pair.b.options.adaptive.engineering;
  const remove=Studio.sketch(works,[60],0),stroke=Studio.sketch(remove,[49,49],-8);
  assert.equal(JSON.stringify(stroke.edits),'[[49,-8]]');
  assert.deepEqual(Studio.sketch(stroke,[49],-8),stroke);
  assert.throws(()=>Studio.grade(v.plan,v.pair,Studio.sketch(works,[45],-17)));
  assert.deepEqual(Studio.save(work),original);
  const changed=Studio.grade(v.plan,v.pair,stroke);
  assert.deepEqual(Studio.save(work),original);
  assert.equal(changed.a.frames.length,3);
  assert.equal(changed.a.frames.length,changed.b.frames.length);
  assert.equal(changed.b.frames[2].adaptive.flow.water[49],6);
  assert.equal(changed.b.frames[2].adaptive.evacuated,3);
  v.pair=changed;
  const restored=Studio.restore(run,water,Studio.save(work));
  assert.deepEqual(Studio.save(restored),Studio.save(work));
  for(let i=0;i<105;i++)Studio.advance(v.plan,v.pair);
  assert.throws(()=>Studio.grade(v.plan,v.pair,works));
  assert.deepEqual(Studio.save(Studio.restore(run,water,Studio.save(work))),Studio.save(work));
});

test('road lift permits different runoff histories across a saved window with the same rainfall',()=>{
  const {run,water,work,v}=live('ridge');
  for(let i=0;i<300;i++)Studio.advance(v.plan,v.pair);
  Studio.advance(v.plan,v.pair,275);
  const saved=Studio.save(work),pair=Studio.restore(run,water,saved).village.pair;
  assert.equal(Studio.series(pair),Studio.series(v.pair));
  const corrupted=structuredClone(saved);
  corrupted.village.pair.b.options.adaptive.engineering.lift=17;
  assert.throws(()=>Studio.restore(run,water,corrupted));
});
