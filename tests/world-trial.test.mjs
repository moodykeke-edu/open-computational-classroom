import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {test} from 'node:test';
import assert from 'node:assert/strict';

const read=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');
const html=read('world-lab.html');
const models=[...html.matchAll(/<script id="(?:world|river|network)-model">([\s\S]*?)<\/script>/g)].map(m=>m[1]);
const {World,River,Studio,WorldResidence:R,WorldTrial:T,rainPresets,presetMap}=runInNewContext([
  read('coordinates.js'),...['grid','wfc','flow','eco','route','network','settlement','trial'].map(file=>read('world-'+file+'.js')),...models,
  read('world-presets.js'),
  '({World,River,Studio,WorldResidence,WorldTrial,rainPresets,presetMap})'
].join('\n'),{structuredClone});
const json=value=>JSON.parse(JSON.stringify(value));

function live(id){
  const p=rainPresets[id],run=World.generate(presetMap(p)),water=River.start(run,p.options,p.view,p.steps);
  if(p.plants)River.plant(run,water,p.plants,p.display,p.season);
  const work=Studio.make(run,water,p.network,p.mode,p.brush,p.rules,'',p.index);
  Studio.develop(work,p.town);
  const {other,round,roadB,worksB,...opts}=p.residents,v=work.village;
  const pair=v.pair=Studio.compare(v.plan,{...R.defaults(),...opts},other,'b','',roadB,worksB);
  pair.art=T.style(p.art);
  for(let i=0;i<round;i++)Studio.advance(v.plan,pair);
  return {run,water,work,plan:v.plan,pair};
}

function execute(source,bed){
  const calls=[];
  runInNewContext(source,{bed:json(bed),publishCells:result=>calls.push(json(result))},{timeout:1000});
  assert.equal(calls.length,1);
  return calls[0];
}

test('editable node weights survive program generation, repeated marks, erasure and custom code',()=>{
  const {plan,pair}=live('drift'),bed=plan.flow.bed;
  const rule=T.defaultRule(bed.length,'2*x + y','x - 2*n');
  assert.deepEqual(execute(rule.source,bed),{cost:rule.cost,priority:rule.priority,weights:json(rule.weights)});
  const weighted=rule.weights.slice();
  weighted[50]=17;
  weighted[71]=999;
  const program=T.program({...rule,weights:weighted});
  assert.equal(T.mark(T.mark(rule.source,71,999),50,17),program);
  assert.equal(T.mark(T.mark(program,71,0),50,0),rule.source);
  const changed=program.replace('nodes[id] ?? 0','nodes[id] ?? (id % 4)');
  const marked=T.mark(changed,50,6);
  assert.ok(marked.endsWith(changed.slice(changed.indexOf('\n'))));
  const published=execute(marked,bed);
  assert.deepEqual(published.weights,Array.from(bed,(_,i)=>i===50?6:i===71?999:i%4));
  const works=pair.b.options.adaptive.engineering;
  const graded=Studio.grade(plan,pair,{...works,strategy:{...published,source:marked}});
  assert.deepEqual(json(graded.b.options.adaptive.engineering.strategy),{...published,source:marked});
  assert.equal(R.current(graded.b).tick,R.current(pair.b).tick);
  assert.deepEqual(R.current(graded.a),R.current(pair.a));
  assert.deepEqual(execute(T.program(published),bed),published);
  assert.ok(works.strategy.weights.every(q=>!q));
  for(const bad of [NaN,1.5,-1,1000,'1'])assert.throws(()=>T.mark(program,5,bad));
  for(const bad of [NaN,-1,2.5,'0',Number.MAX_SAFE_INTEGER+1])assert.throws(()=>T.mark(program,bad,3));
  assert.throws(()=>T.mark('const nodes = {a:1};',2,2));
  assert.throws(()=>T.mark('publishCells({});',2,2));
  assert.throws(()=>T.mark(program+' '.repeat(8192),5,1));
});

test('the hillside toll changes one occupied route and courtyard demand cycles beyond the first rain',()=>{
  const {pair,plan}=live('portfolio'),before=R.current(pair.b);
  const works=json(pair.b.options.adaptive.engineering);
  works.strategy.weights[185]=7;
  works.strategy.source=T.mark(works.strategy.source,185,7);
  const after=R.current(Studio.grade(plan,pair,works).b);
  assert.deepEqual([before.served,after.served],[25,25]);
  assert.deepEqual([...R.path(plan,before,169)],[169,185]);
  assert.deepEqual([...R.path(plan,after,169)],[169,170]);
  const town=live('drift'),b=town.pair.b;
  for(let i=6;i<=30;i++)R.advance(town.plan,b);
  assert.equal(R.current(b).served,30);
  assert.equal(R.seek(b,7).left,5);
  assert.equal(R.seek(b,11).arrived,6);
});

test('four controls replay the same inputs from round zero for 300 rounds with 1,200 auditable rows',()=>{
  const {plan,pair}=live('portfolio'),initial=R.save(pair.b),opts=pair.b.options;
  const works=opts.adaptive.engineering,series=T.start(plan,pair.b,works.strategy);
  assert.deepEqual(json(series.map(s=>s.index)),[0,1,2,3]);
  assert.deepEqual(json(series.map(s=>s.run.options.adaptive.engineering.spare??false)),[false,true,true,true]);
  assert.deepEqual(json(series.map(s=>s.run.options.adaptive.engineering.strategy?.cost??null)),[null,null,'0',works.strategy.cost]);
  for(const {run} of series){
    assert.equal(R.current(run).tick,0);
    assert.deepEqual(run.options.demand,opts.demand);
    assert.equal(run.options.budget,opts.budget);
    assert.equal(run.options.capacity,opts.capacity);
    assert.deepEqual(run.options.bonus,opts.bonus);
    assert.equal(run.options.adaptive.rain,opts.adaptive.rain);
    assert.equal(run.options.adaptive.rule,opts.adaptive.rule);
    assert.deepEqual(run.options.adaptive.engineering.edits,works.edits);
    assert.equal(run.options.adaptive.engineering.lift,works.lift);
    assert.equal(run.options.adaptive.engineering.detour,true);
  }
  const expected=Array.from(series,()=>({wait:0,moves:0,spent:0,served:0}));
  const columns=['flood','spare','distance','custom'],csv=columns.map(()=>[]);
  for(let tick=1;tick<=300;tick++){
    T.step(plan,series);
    for(const {run,index} of series){
      const f=R.current(run),q=expected[index];
      assert.equal(f.tick,tick);
      assert.equal(f.demand,opts.demand[(tick-1)%opts.demand.length]);
      assert.equal(f.served+f.waiting,f.demand);
      assert.equal(f.served,q.served+f.arrived-f.left);
      assert.ok(f.spent<=opts.budget&&f.load.every(value=>value<=opts.capacity));
      assert.equal(f.adaptive.flow.rainTotal,R.current(series[0].run).adaptive.flow.rainTotal);
      q.wait+=f.waiting;
      q.moves+=f.left+f.arrived;
      q.spent+=f.spent;
      q.served=f.served;
      csv[index].push([columns[index],tick,f.demand,f.served,f.waiting,f.arrived,f.left,f.spent,f.adaptive.roads.length,q.wait].join(','));
    }
  }
  for(const {index,wait,moves,spent,run,rows} of series){
    const q=expected[index];
    assert.deepEqual([wait,moves,spent],[q.wait,q.moves,q.spent]);
    assert.equal(rows.length,300);
    assert.equal(run.frames.length,97);
  }
  const [header,...rows]=T.csv(series).trimEnd().split('\r\n');
  assert.equal(header,'strategy,round,demand,housed,waiting,arrivals,departures,materials,new_exits_total,waiting_total');
  assert.deepEqual(rows,csv.flat());
  assert.equal(rows.length,1200);
  const data=json(series.map(q=>q.rows));
  const restored=T.restore(pair.b,data);
  assert.equal(T.csv(restored),T.csv(series));
  assert.deepEqual(json(restored),json(series.map(({index,rows,wait,moves,spent})=>({index,rows,wait,moves,spent}))));
  for(const change of [
    q=>q.pop(),q=>q[0].pop(),q=>q[3][2][8]++,q=>q[0][0][6]=9999,q=>q[1][1][7]=6,
    q=>q[2][4][2]++,q=>q[1][3][5]=-1,q=>q[3][1][6]="1",q=>q[0][1][0]=1
  ]){
    const invalid=json(data);change(invalid);
    assert.throws(()=>T.restore(pair.b,invalid));
  }
  assert.deepEqual(R.save(pair.b),initial);
});

test('a runtime error on the fourth strategy preserves all four clocks, frames, counters and CSV rows',()=>{
  const {plan,pair}=live('drift'),rule=T.defaultRule(plan.plots.length,'1 - t');
  const series=T.start(plan,pair.b,rule);
  T.step(plan,series);
  const before=JSON.stringify(series),csv=T.csv(series);
  assert.throws(()=>T.step(plan,series));
  assert.equal(JSON.stringify(series),before);
  assert.equal(T.csv(series),csv);
});

test('all three palettes restore and display the corresponding series without changing future allocation',()=>{
  for(const [id,mode] of [['portfolio','pressure'],['lights','traffic'],['drift','migration']]){
    const {run,water,work,plan,pair}=live(id),original=Studio.save(work),data=json(original);
    assert.equal(pair.art.mode,mode);
    const rule=pair.b.options.adaptive.engineering.strategy;
    assert.deepEqual(execute(rule.source,plan.flow.bed),{cost:rule.cost,priority:rule.priority,weights:json(rule.weights)});
    const restored=Studio.restore(run,water,data),v=restored.village;
    assert.deepEqual(json(Studio.save(restored)),data);
    const reset=Studio.restore(run,water,json(Studio.save(work,true))).village;
    assert.deepEqual(reset.pair.art,pair.art);
    assert.equal(R.current(reset.pair.b).tick,0);
    while(R.current(reset.pair.b).tick<R.current(pair.b).tick)Studio.advance(reset.plan,reset.pair);
    assert.deepEqual(R.current(reset.pair.b),R.current(pair.b));
    const colors=['#123456','#abcdef','#998877'];
    v.pair.art=T.style({mode,colors,curve:'2*x*x'});
    colors[0]='#000000';
    assert.equal(v.pair.art.colors[0],'#123456');
    const visible=Studio.overlay(restored,'atlas').village.residents;
    assert.equal(visible.art.mode,mode);
    assert.equal(visible.art.map(0.5),0.5);
    assert.equal(visible.art.map(0.75),1);
    assert.equal(visible.art.map(0.25),0.125);
    assert.equal(visible.art.previous,R.current(v.pair.b).prior.occupied);
    assert.equal(visible.load,R.current(v.pair.b).load);
    assert.equal(T.transform({...pair.art,curve:'x - 0.5'})(0.25),0);
    assert.equal(T.transform(T.style({...pair.art,curve:'1/(x-0.125)'}))(0.125),0.125);
    for(let i=0;i<8;i++){
      Studio.advance(plan,pair);
      Studio.advance(v.plan,v.pair);
      for(const side of ['a','b'])assert.deepEqual(R.current(v.pair[side]),R.current(pair[side]));
    }
    assert.equal(Studio.series(v.pair),Studio.series(pair));
    assert.deepEqual(Studio.restart(v.plan,v.pair).art,v.pair.art);
  }
});

test('bad palettes, inconsistent inputs and malformed policy payloads fail without replacing the original session',()=>{
  const {run,water,work,plan,pair}=live('drift'),saved=Studio.save(work);
  for(const mutate of [
    p=>p.art.mode='unsupported',p=>p.art.colors[0]='#123',p=>p.art.colors.push('#333333'),
    p=>p.art.curve='1/(x-0.5)',p=>p.art.curve='alert(1)',p=>p.art.curve='y',p=>p.art.extra=true,
    p=>delete p.art.curve,p=>delete p.art.colors[1],
    p=>p.b.options.adaptive.engineering.strategy.weights[0]=1000,
    p=>p.b.options.adaptive.engineering.strategy.source='x'.repeat(8193),
    p=>p.a.options.budget++,p=>p.b.options.demand.push(8)
  ]){
    const bad=json(saved);
    mutate(bad.village.pair);
    assert.throws(()=>Studio.restore(run,water,bad));
  }
  const inert=json(saved),rule=inert.village.pair.b.options.adaptive.engineering.strategy;
  rule.source='throw new Error("Never evaluate on restore")';
  const restored=Studio.restore(run,water,inert);
  assert.deepEqual(json(Studio.save(restored)),inert);
  assert.equal(Studio.series(restored.village.pair),Studio.series(pair));
  assert.throws(()=>T.start(plan,R.start(plan),rule));
  assert.deepEqual(Studio.save(work),saved);
});
