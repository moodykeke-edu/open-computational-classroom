import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {test} from 'node:test';
import assert from 'node:assert/strict';

const read=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');
const source=read('world-lab.html').match(/<script id="world-model">([\s\S]*?)<\/script>/)[1];
const {World,WorldFlow:Flow,WorldEco:Eco}=runInNewContext([
  read('world-grid.js'),read('world-wfc.js'),read('world-flow.js'),read('world-eco.js'),source,
  '({World,WorldFlow,WorldEco})'
].join('\n'));
const plain=value=>JSON.parse(JSON.stringify(value));
const rain={source:-1,rain:2,duration:0,route:'split',wear:false};
const plants={source:0,spread:100,shade:0,competition:false};
const line={setup:{seed:2},levels:[1,1,1,0],neighbors:[[1,3],[0,2,3],[1,3],[0,1,2]],solution:{domains:[2,2,2,1]}};

test('a single seed crosses only one edge at a time and stage age restarts at every transition',()=>{
  let water=Flow.start(line.levels,rain),eco=Eco.start(line,water,plants);
  const expected=[[4,1,0],[4,1,0],[4,2,0],[4,2,1],[4,2,1],[4,3,2],[4,3,2],[4,3,2],[4,3,3],[4,4,3]];
  for(const stages of expected){
    const previous=plain(eco),oldWater=plain(water);
    water=Flow.step(water,line.neighbors);
    const next=Eco.step(line,water,eco);
    assert.deepEqual(plain(eco),previous);
    assert.deepEqual([...next.stage],[...stages,0]);
    for(const i of next.stage.keys()){
      const same=next.stage[i]===eco.stage[i];
      assert.equal(next.age[i],same&&next.stage[i]?previous.age[i]+1:0);
      const preview=Eco.explain(line,water,eco,i);
      assert.deepEqual([preview.after,preview.age,preview.fitness,preview.moisture],
        [next.stage[i],next.age[i],next.fitness[i],next.moisture[i]]);
      if(preview.input)assert.deepEqual(Eco.predict(plain(preview.input)),preview);
      else assert.equal(preview.rule,'blocked');
    }
    assert.deepEqual(plain(water),plain(Flow.step(oldWater,line.neighbors)));
    assert.deepEqual(Eco.restore(line,water,plain(next)),next);
    eco=next;
  }
});

test('the classroom grid reproduces germination, competition and mixed stages without changing the runoff',()=>{
  const run=World.generate(World.preset('primer')),options={...rain,wear:true};
  const config={source:38,spread:85,shade:12,competition:true};
  let water=Flow.start(run.levels,options),control=Flow.start(run.levels,options);
  let eco=Eco.start(run,water,config),open=Eco.start(run,water,{...config,competition:false});
  const trees=Eco.start(run,water,{...config,source:-1});
  assert.deepEqual([...trees.stage],Array.from(run.solution.domains,m=>m===4?4:0));
  for(let tick=1;tick<=13;tick++){
    water=Flow.step(water,run.neighbors);
    control=Flow.step(control,run.neighbors);
    if(tick===1){
      const trial=Eco.explain(run,water,eco,39);
      assert.deepEqual([trial.rule,trial.fitness,trial.chance,trial.draw],['seed',68,57,13]);
      const other=Eco.explain(run,water,open,39);
      assert.equal(other.draw,trial.draw);
      assert.equal(other.fitness-trial.fitness,6);
      assert.equal(Eco.predict({...trial.input,draw:57}).after,0);
      assert.equal(Eco.predict({...trial.input,draw:56}).after,1);
    }
    eco=Eco.step(run,water,eco);
    open=Eco.step(run,water,open);
    assert.deepEqual(water,control);
    const counts=[0,0,0,0,0];
    for(const [id,stage] of eco.stage.entries()){
      if(Eco.eligible(run,id))counts[stage]++;
      else assert.deepEqual([stage,eco.age[id],eco.fitness[id],eco.moisture[id]],[0,0,0,0]);
    }
    if(tick===10)assert.deepEqual(counts,[9,2,5,3,1]);
    if(tick===13)assert.deepEqual(counts,[10,1,3,3,3]);
  }
  assert.notDeepEqual(open.stage,eco.stage);
});

test('light, slope and moisture affect fitness, while a flood or drought regresses only one stage',()=>{
  const x={id:0,tick:9,stage:3,age:4,moisture:50,rain:2,water:1,slope:0,
    seeds:3,mature:2,spread:80,shade:0,competition:false,draw:10};
  const best=Eco.predict(x);
  assert.deepEqual([best.rule,best.after,best.fitness],['grow',4,100]);
  assert.equal(Eco.predict({...x,slope:38}).fitness,81);
  assert.equal(Eco.predict({...x,competition:true}).fitness,88);
  assert.ok(Eco.predict({...x,shade:80}).fitness<best.fitness);
  for(const [patch,reason] of [[{moisture:90,water:16},'wet'],[{moisture:10,rain:0,water:0},'dry'],
    [{slope:96,shade:100},'stress']]){
    const result=Eco.predict({...x,...patch});
    assert.deepEqual([result.rule,result.after,result.age],[reason,2,0]);
  }
  const bare={...x,stage:0,age:0,draw:0};
  assert.equal(Eco.predict({...bare,spread:0}).after,0);
  assert.equal(Eco.predict({...bare,seeds:0,mature:0}).chance,0);
});

test('restored vegetation on a nonzero water clock is deterministic on every tiling',()=>{
  for(const name of ['crossroads','terraces','harbor']){
    const run=World.generate(World.preset(name));
    let water=Flow.start(run.levels,{...rain,wear:true,route:'steep',duration:4});
    for(let i=0;i<5;i++)water=Flow.step(water,run.neighbors);
    const initial=Eco.start(run,water,{...plants,source:-1,competition:true});
    assert.equal(initial.tick,5);
    assert.ok(initial.age.every(age=>age===0));
    let eco=Eco.restore(run,water,plain(initial));
    const reversed={...run,neighbors:run.neighbors.map(row=>row.slice().reverse())};
    for(let i=0;i<14;i++){
      water=Flow.step(water,run.neighbors);
      const next=Eco.step(run,water,eco);
      assert.deepEqual(Eco.step(reversed,water,eco),next);
      assert.deepEqual(Eco.restore(run,water,plain(next)),next);
      eco=next;
    }
  }
});

test('long runs preserve growth age, use the high clock bits and retain a tabular record for every cell',()=>{
  let water=Flow.start(line.levels,rain),eco=Eco.start(line,water,plants);
  for(let i=0;i<5000;i++){
    water=Flow.step(water,line.neighbors);
    eco=Eco.step(line,water,eco);
  }
  assert.deepEqual([...eco.age],[5000,4990,4987,0]);
  assert.deepEqual(Eco.restore(line,water,plain(eco)),eco);
  assert.notEqual(Eco.draw(1,1,2),Eco.draw(1,2**32+1,2));
  const [header,...rows]=Eco.csv(line,water,eco).trim().split('\r\n');
  assert.equal(header,'tick,cell,tile,eligible,bed,rain,water,slope,moisture,fitness,stage,age,source,spread,shade,competition');
  assert.equal(rows.length,line.levels.length);
  assert.equal(rows[1],'5000,1,1,1,16,2,0,16,44,80,4,4990,0,100,0,0');
  assert.equal(rows[3],'5000,3,0,0,0,0,0,16,0,0,0,0,0,100,0,0');
});

test('invalid clocks, seeds, growth fields, blocked terrain and impossible histories are rejected',()=>{
  const first=Flow.start(line.levels,rain),initial=Eco.start(line,first,plants);
  const next=Flow.step(first,line.neighbors),eco=Eco.step(line,next,initial);
  const file=plain(eco),restored=Eco.restore(line,next,file);
  file.options.source=2;
  file.age[0]=999;
  assert.deepEqual(restored,eco);
  for(const patch of [{source:-2},{source:3},{source:4},{source:.5},{spread:-1},{spread:101},{spread:'0'},
    {shade:NaN},{shade:101},{competition:1},{unknown:1}])assert.throws(()=>Eco.start(line,first,{...plants,...patch}));
  assert.throws(()=>Eco.step(line,first,initial));
  assert.throws(()=>Eco.explain(line,next,initial,4));
  assert.throws(()=>Eco.restore(line,first,eco));
  assert.throws(()=>Eco.csv(line,next,initial));
  assert.throws(()=>Eco.start({...line,solution:{domains:[2,6,2,1]}},first,plants));
  for(const change of [
    f=>f.tick++,f=>f.stage[1]=5,f=>f.stage[2]=1,f=>f.stage[3]=1,f=>f.age[0]=0,f=>f.age[1]=1,f=>f.age[2]=1,
    f=>f.age[0]=2**53,f=>f.fitness[0]++,f=>f.fitness[3]=1,f=>f.moisture[1]=-1,f=>f.moisture[0]=100,
    f=>f.options.shade=200,f=>f.options.extra=true,f=>f.stage.pop(),f=>f.extra={},f=>f.fitness=null
  ]){
    const data=plain(eco);
    change(data);
    assert.throws(()=>Eco.restore(line,next,data));
  }
  const example=Eco.explain(line,next,initial,1).input;
  for(const patch of [{tick:0},{tick:2**53},{slope:97},{draw:100},{draw:.5},{stage:0,age:1},{mature:2,seeds:1}])
    assert.throws(()=>Eco.predict({...example,...patch}));
});
