import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {runInNewContext} from 'node:vm';

const source=['coordinates','world-grid','world-space','world-habitat','world-timeline','world-paint','world-studio','world-sweep']
  .map(name=>readFileSync(new URL('../'+name+'.js',import.meta.url),'utf8')).join('\n');
const {S,T,U,W}=runInNewContext(source+'\n({S:WorldSpace,T:WorldTimeline,U:WorldStudio,W:WorldSweep})',
  {},{contextCodeGeneration:{strings:false,wasm:false}});
const settings=patch=>({x:{key:'rain',values:[.52,.9]},field:'grass',metric:'mean',cell:-1,steps:4,...patch});
const site=(kind='square',seed=77)=>T.make(S.make(kind,5,seed));
const rows=plan=>[...W.run(plan)].map(p=>p.row).filter(Boolean);
const save=book=>structuredClone(T.save(book));
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-12,a+' ≠ '+b);
const pair=({a,b,alpha,beta,animalsA,animalsB})=>structuredClone({a,b,alpha,beta,animalsA,animalsB});

test('rain sweep reverses the published comparison because the current B is the reference',()=>{
  const book=U.create('rain'),plan=W.prepare(book,settings({steps:48}));
  const progress=[...W.run(plan)];
  assert.equal(plan.total,3*48);
  assert.equal(progress.length,plan.total);
  progress.forEach(({done,total,row},index)=>{
    assert.equal(done,index+1);
    assert.equal(total,plan.total);
    assert.equal(Boolean(row),done===96||done===144);
  });
  const first=progress[95].row,same=progress.at(-1).row;
  assert.equal(first.reversal,18);
  assert.equal(first.samples[0].reversal,18);
  assert.equal(first.mean.toFixed(4),'0.3641');
  assert.equal(first.baseline.toFixed(4),'0.1540');
  assert.equal(first.sd,0);
  assert.equal(first.delta,first.mean-first.baseline);
  assert.equal(same.mean,first.baseline);
  assert.equal(same.delta,0);
  assert.equal(same.reversal,null);
  assert.equal(same.y,null);
  assert.equal(T.now(book).b.tick,0);
});

test('a cartesian scan matches every frame of a manual fork at the selected B cursor',()=>{
  const book=site('volume'),recipe=T.standard();
  recipe.knobs.rain=.31;
  recipe.rules.grass='(2*env+n+rain+sun+x+z+t/30)/8';
  T.edit(book,{type:'recipe',value:recipe});
  for(let t=0;t<3;t++)T.step(book);
  T.edit(book,{type:'release',species:'wolf',id:56});
  T.edit(book,{type:'paint',key:'grass',ids:[4,73],value:1});
  for(let t=0;t<2;t++)T.step(book);
  T.seek(book,3);
  const snapshot=save(book);
  const plan=W.prepare(book,settings({x:{key:'rain',values:[.7,.31]},y:{key:'sun',values:[1,.2,0]},metric:'max'}));
  assert.equal(plan.tick,3);
  assert.equal(plan.fresh,false);
  const result=rows(plan);
  assert.deepEqual(result.map(r=>[r.i,r.j,r.x,r.y]),
    [[0,0,.7,1],[1,0,.31,1],[0,1,.7,.2],[1,1,.31,.2],[0,2,.7,0],[1,2,.31,0]]);
  for(const row of result){
    const manual=T.restore(structuredClone(snapshot));
    T.branch(manual);
    const variant=T.recipe(T.now(manual).beta);
    Object.assign(variant.knobs,{rain:row.x,sun:row.y});
    T.edit(manual,{type:'recipe',value:variant});
    const reopened=W.open(plan,row.i,row.j,77);
    for(const [index,frame] of reopened.track.frames.entries()){
      assert.deepEqual(pair(frame),pair(index?T.step(manual):T.now(manual)));
    }
    assert.equal(row.mean,Math.max(...T.now(manual).b.grass));
    assert.equal(row.baseline,Math.max(...T.now(manual).a.grass));
    assert.deepEqual(pair(T.step(reopened)),pair(T.step(manual)));
  }
  assert.deepEqual(save(book),snapshot);
});

test('new maps keep rules and knobs, group reversal uses the mean trajectory, CSV keeps every sample',()=>{
  const book=site(),recipe=T.standard();
  recipe.knobs.wind=.23;
  recipe.rules.grass='0.5+(rain-0.52)*(height-t/10)';
  T.edit(book,{type:'recipe',value:recipe});
  T.step(book);
  T.edit(book,{type:'paint',key:'height',ids:[12],value:0});
  const plan=W.prepare(book,settings({x:{key:'rain',values:[1]},seeds:[0,2,5],metric:'cell',cell:12,steps:12}));
  assert.equal(plan.fresh,true);
  assert.equal(plan.tick,0);
  const result=rows(plan),[row]=result;
  assert.deepEqual(Array.from(row.samples,s=>s.reversal),[4,7,7]);
  assert.equal(row.reversal,6);
  const observed=[];
  for(const sample of row.samples){
    const manual=site('square',sample.seed);
    T.edit(manual,{type:'recipe',value:recipe});
    T.edit(manual,{type:'sync'});
    const changed=T.recipe(recipe);
    changed.knobs.rain=1;
    T.edit(manual,{type:'recipe',value:changed});
    const reopened=W.open(plan,0,0,sample.seed);
    for(const [index,frame] of reopened.track.frames.entries()){
      assert.deepEqual(pair(frame),pair(index?T.step(manual):T.now(manual)));
    }
    assert.equal(sample.value,T.now(manual).b.grass[12]);
    assert.equal(sample.baseline,.5);
    assert.equal(sample.delta,sample.value-.5);
    observed.push(sample.value);
  }
  const mean=observed.reduce((s,v)=>s+v,0)/3;
  near(row.mean,mean);
  near(row.delta,mean-.5);
  near(row.sd,Math.sqrt(observed.reduce((s,v)=>s+(v-mean)**2,0)/3));
  assert.equal(row.min,Math.min(...observed));
  assert.equal(row.max,Math.max(...observed));
  const [header,...lines]=W.csv(plan,result).trimEnd().split('\r\n').map(line=>line.split(','));
  assert.equal(lines.length,3);
  for(const [i,line] of lines.entries()){
    assert.equal(line.length,header.length);
    const record=Object.fromEntries(header.map((k,j)=>[k,line[j]])),sample=row.samples[i];
    assert.equal(record.start,'seed');
    assert.equal(record.base_wind,'0.23');
    assert.equal(record.x_key,'rain');
    assert.equal(record.x_value,'1');
    assert.equal(record.y_key,'');
    assert.equal(record.cell,'12');
    assert.equal(Number(record.seed),sample.seed);
    assert.equal(Number(record.value),sample.value);
    assert.equal(Number(record.reversal_step),sample.reversal);
    assert.equal(Number(record.mean_reversal_step),6);
    assert.equal(Number(record.sd),row.sd);
  }
});

test('cancel, interleave and restart leave the source, its other branch and previous runs alone',()=>{
  const book=site('sphere');
  T.step(book);
  T.branch(book);
  T.edit(book,{type:'paint',key:'grass',ids:[0],value:.81});
  const options=settings({field:'water',seeds:[]}),before=save(book);
  const plan=W.prepare(book,options),reference=rows(plan);
  const task=W.run(plan),second=W.run(plan);
  for(let i=0;i<6;i++)assert.deepEqual(task.next(),second.next());
  task.return();
  assert.equal(task.next().done,true);
  const replay=W.replay(plan,1,0,77);
  assert.equal(replay.next().value,1);
  replay.return();
  assert.deepEqual(save(book),before);
  options.x.values[0]=.17;
  options.seeds.push(99);
  T.now(book).b.water[0]=1;
  T.now(book).beta.knobs.sun=0;
  T.now(book).animalsB.grazer=7;
  const first=W.open(plan,0,0,77);
  first.track.frames[0].a.water.fill(0);
  first.track.frames[0].alpha.knobs.sun=.2;
  first.track.frames[0].animalsB.grazer=8;
  const reopened=W.open(plan,0,0,77).track.frames[0];
  const original=T.now(T.restore(before));
  assert.deepEqual(structuredClone(reopened.a),structuredClone(original.b));
  assert.deepEqual(structuredClone(reopened.alpha),structuredClone(original.beta));
  assert.deepEqual(reopened.animalsA,original.animalsB);
  assert.deepEqual([...second].map(p=>p.row).filter(Boolean),reference);
  assert.deepEqual(rows(plan),reference);
});

test('long replay is interruptible, survives the rolling window and continues after export',()=>{
  const plan=W.prepare(site('hex',0),settings({steps:T.limit+3,x:{key:'migration',values:[0]}}));
  const [row]=rows(plan),task=W.replay(plan,0,0,0);
  for(let t=1;t<=plan.steps;t++)assert.equal(task.next().value,t);
  const result=task.next(),book=result.value;
  assert.equal(result.done,true);
  assert.equal(book.track.frames.length,T.limit);
  assert.equal(book.track.frames[0].a.tick,4);
  assert.equal(T.now(book).a.tick,plan.steps);
  assert.equal(U.mean(T.now(book).b.grass),row.mean);
  const restored=T.restore(save(book));
  assert.deepEqual(pair(T.step(restored)),pair(T.step(book)));
});

test('ties and rounding noise preserve the last nonzero direction',()=>{
  assert.deepEqual([-1,-1e-12,0,1e-12,1].map(W.sign),[-1,0,0,0,1]);
  const book=site(),rule=T.standard();
  rule.rules.water='0.5+(rain-0.52)*(t=1)-(rain-0.52)*(t=3)';
  T.edit(book,{type:'recipe',value:rule});
  const [tie,change]=rows(W.prepare(book,settings({field:'water'})));
  assert.equal(tie.reversal,null);
  assert.equal(change.reversal,4);
});

test('identical readings across seeds have zero spread even for recurring binary fractions',()=>{
  const book=site(),recipe=T.standard();
  recipe.rules.grass='rain';
  T.edit(book,{type:'recipe',value:recipe});
  const [row]=rows(W.prepare(book,settings({x:{key:'rain',values:[.1]},seeds:[0,2,5],metric:'cell',cell:0})));
  assert.equal(row.sd,0);
  assert.equal(row.min,row.mean);
  assert.equal(row.max,row.mean);
  assert.equal(row.delta,row.samples[0].delta);
});

test('invalid axes, indices, clocks, duplicate seeds and excessive cost fail before running',()=>{
  const book=site();
  for(const patch of [
    {x:{key:'toString',values:[0]}},{x:{key:'rain',values:[]}},{x:{key:'sun',values:[0,0]}},
    {x:{key:'sun',values:[.5,NaN]}},{x:{key:'sun',values:['1']}},{x:{key:'sun',values:[1.01]}},
    {x:{key:'sun',values:Array.from({length:12},(_,i)=>i/12)}},{y:{key:'rain',values:[0]}},
    {steps:0},{steps:241},{steps:.5},{metric:'average'},{field:'toString'},{metric:'cell',cell:-1},
    {cell:25},{cell:2.1},{seeds:null},{seeds:77},{seeds:[1,1]},{seeds:[-1]},{seeds:[3.3]},
    {seeds:[1000000]},{seeds:[0,1,2,3,4,5,6,7,8]}
  ])assert.throws(()=>W.prepare(book,settings(patch)));
  const plan=W.prepare(book,settings());
  for(const args of [[-1,0,77],[2,0,77],[.5,0,77],[0,1,77],[0,0,0]])assert.throws(()=>W.open(plan,...args));
  const big=T.make(S.make('square',10,999999)),values=[0,.1,.2,.3,.4,.5,1];
  const exact=settings({x:{key:'rain',values},y:{key:'sun',values},steps:240,seeds:[0,1,2,3,999999]});
  assert.equal(W.prepare(big,exact).cost,W.budget);
  assert.throws(()=>W.prepare(big,{...exact,seeds:[0,1,2,3,4,5]}),/Budget/);
  T.now(book).b.tick=Number.MAX_SAFE_INTEGER-1;
  assert.throws(()=>W.prepare(book,settings()));
  assert.equal(W.prepare(book,settings({seeds:[77]})).tick,0);
});

test('a non-finite candidate formula aborts the run without publishing the failed row',()=>{
  const book=site(),recipe=T.standard();
  recipe.rules.grass='0.01/(1-rain)';
  T.edit(book,{type:'recipe',value:recipe});
  const before=save(book),plan=W.prepare(book,settings({x:{key:'rain',values:[0,1]},steps:1}));
  const task=W.run(plan);
  assert.equal(task.next().value.row,null);
  assert.equal(task.next().value.row.x,0);
  assert.throws(()=>task.next(),/Invalid grass/);
  assert.equal(task.next().done,true);
  assert.deepEqual(save(book),before);
});
