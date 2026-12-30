import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {test} from 'node:test';
import assert from 'node:assert/strict';

const read=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');
const html=read('world-lab.html');
const models=[...html.matchAll(/<script id="(?:world|river)-model">([\s\S]*?)<\/script>/g)].map(m=>m[1]);
const {World,River}=runInNewContext([read('world-grid.js'),read('world-wfc.js'),read('world-flow.js'),read('world-eco.js'),...models,
  '({World,River})'].join('\n'),{structuredClone});
const plain=x=>JSON.parse(JSON.stringify(x));
const ridge=World.generate(World.preset('primer'));
const defaults={rain:12,source:24,duration:16,wear:true,route:'split'};

test('ridge lesson, first flow and four controlled trials have reproducible answers',()=>{
  const water=River.start(ridge);
  const before=River.forecast(ridge,River.current(water),24);
  assert.equal(before.key,'1-24-76-12-17-48-25-48-31-32-23-48');
  River.advance(ridge,water);
  assert.deepEqual(plain(River.current(water).flows),[[24,17,3],[24,23,3],[24,25,2],[24,31,4]]);
  for(const [route,wear,sea,loss] of [['split',true,187,108],['split',false,182,0],['steep',true,192,51],['steep',false,186,0]]){
    const f=River.current(River.start(ridge,{...defaults,route,wear},'change',32));
    const b=River.balance(ridge,f);
    assert.equal(f.rainTotal,192);
    assert.equal(f.drained,sea);
    assert.equal(b.loss,loss);
    assert.equal(b.loss,b.gain+b.suspended+f.siltOut);
    assert.equal(f.rainTotal,b.held+f.drained);
  }
});

test('next-step lessons account for rain on every neighbor before synchronous routing',()=>{
  for(const id of ['primer','terraces','harbor']){
    const run=World.generate(World.preset(id));
    const original=JSON.stringify(run);
    for(const route of ['steep','split']){
      const water=River.start(run,{...defaults,source:-1,route,duration:3});
      for(let step=0;step<7;step++){
        const f=River.current(water);
        const expected=f.bed.flatMap((z,i)=>z?River.forecast(run,f,i).flows.map(([to,q])=>[i,to,q]):[]);
        River.advance(run,water);
        assert.deepEqual(plain(River.current(water).flows),plain(expected));
      }
    }
    assert.equal(JSON.stringify(run),original);
  }
});

test('a single checkpoint restores both sides of a rewound window, then advances without a step cap',()=>{
  const run=World.generate(World.preset('harbor'));
  const water=River.start(run,{...defaults,source:112,duration:0},'delta');
  for(let i=0;i<222;i++)River.advance(run,water);
  assert.equal(water.frames.length,97);
  assert.equal(water.frames[0].tick,126);
  water.index=28;
  const data=River.snapshot(water);
  const copy=River.restore(run,plain(data));
  assert.deepEqual(plain(copy),plain(water));
  assert.equal(River.current(copy).tick,154);
  data.base.bed[112]++;
  assert.notEqual(copy.frames[0].bed[112],data.base.bed[112]);
  for(let i=0;i<90;i++){River.advance(run,water);River.advance(run,copy);}
  assert.equal(River.current(copy).tick,244);
  assert.deepEqual(plain(River.current(copy)),plain(River.current(water)));
});

test('a cross section uses the fewest shared edges even when the current flows elsewhere',()=>{
  for(const name of ['primer','terraces','harbor']){
    const run=World.generate(World.preset(name));
    for(const cell of run.grid.cells){
      const ids=River.section(run,cell.id);
      assert.equal(ids[0],cell.id);
      assert.equal(run.levels[ids.at(-1)],0);
      ids.slice(1).forEach((i,k)=>assert.ok(run.neighbors[ids[k]].includes(i)));
      if(ids.length>1)assert.ok([...World.ring(run.neighbors,cell.id,ids.length-2)].every(i=>run.levels[i]>0));
    }
  }
  assert.deepEqual(plain(River.section({...ridge,levels:ridge.levels.map(()=>1)},24)),[]);
});

test('water import rejects oversized histories, malformed conditions and non-terrain studies',()=>{
  const s=River.snapshot(River.start(ridge,defaults,'stream',20));
  for(const patch of [{span:97},{span:4},{span:-1},{index:21},{index:.5},{view:'town'},{base:{...s.base,rainTotal:1}}]){
    assert.throws(()=>River.restore(ridge,{...s,...patch}));
  }
  for(const study of [2,3]){
    const odd=World.generate({...World.preset('triangle'),study});
    assert.equal(River.ready(odd),false);
    assert.throws(()=>River.start(odd));
  }
  assert.equal(River.ready({...ridge,levels:ridge.levels.map(()=>0)}),false);
});

const rain={source:-1,rain:2,duration:0,route:'split',wear:true};
const plant={source:38,spread:85,shade:12,competition:true};
const seeded=n=>River.plant(ridge,River.start(ridge,rain,'head',n),plant);

test('a stage comparison isolates competition, identifies cell 39 and captures reconvergence',()=>{
  const a=seeded(48);
  const before=JSON.stringify(a);
  const {rows,first,cell}=River.comparePlants(ridge,a,{...plant,competition:false});
  assert.deepEqual([first,cell,rows[6].different,rows[12].different,rows[48].different],[6,39,1,0,2]);
  assert.deepEqual([rows[12].ageDiff,rows[12].fitnessDiff],[1,11]);
  assert.deepEqual(plain(rows[6].a),[14,1,3,2,0]);
  assert.deepEqual(plain(rows[6].b),[14,1,2,3,0]);
  assert.equal(JSON.stringify(a),before);
  assert.deepEqual(a.frames, River.start(ridge,rain,'head',48).frames);
  a.index=5;
  const v=River.predictPlant(ridge,a,39);
  assert.deepEqual([v.info.before,v.info.after,v.info.penalty,v.info.fitness],[2,2,6,50]);
  assert.equal(River.comparePlants(ridge,a,plant).first,-1);
  a.index=0;
  assert.equal(River.predictPlant(ridge,a,37).key,'37-1-0-0-50-2-1-16-1-1-85-12-1-41');
  assert.equal(River.predictPlant(ridge,a,0),null);
  assert.deepEqual(plain([0,1,3,6,10].map(i=>a.eco.frames[i].stage[37])),[0,1,2,3,4]);
});

test('hydrology and ecology share one window through a long rewind, a restore and further evolution',()=>{
  const a=seeded(0);
  for(let i=0;i<214;i++)River.advance(ridge,a);
  assert.equal(a.frames.length,97);
  assert.equal(a.eco.frames.length,a.frames.length);
  assert.equal(a.eco.frames[0].tick,118);
  a.index=30;
  a.eco.season='winter';a.eco.view='forest';
  const data=River.snapshot(a);
  const b=River.restore(ridge,plain(data));
  assert.deepEqual(plain(a),plain(b));
  for(let i=0;i<83;i++){
    River.advance(ridge,a);River.advance(ridge,b);
    assert.equal(River.current(b).tick,b.eco.frames[b.index].tick);
  }
  assert.equal(River.current(a).tick,231);
  assert.deepEqual(plain(a),plain(b));
  for(const change of [c=>c.eco.base.tick--,c=>c.eco.base.moisture[0]=1,c=>c.eco.base.stage[38]=6,
    c=>c.eco.view='head',c=>c.eco.season='ice',c=>c.eco.base.options.spread=101]){
    const bad=plain(data);
    change(bad);
    assert.throws(()=>River.restore(ridge,bad));
  }
});

test('the ecology layer can be added late without changing retained water frames or the selected tick',()=>{
  const a=River.start(ridge,rain,'head',2);
  for(let i=0;i<110;i++)River.advance(ridge,a);
  a.index=41;
  const original=JSON.stringify(a.frames);
  River.plant(ridge,a,plant);
  assert.equal(JSON.stringify(a.frames),original);
  assert.equal(a.index,41);
  const b=River.restore(ridge,plain(River.snapshot(a)));
  assert.deepEqual(plain(a),plain(b));
  assert.equal(a.eco.frames[0].tick,16);
  assert.equal(a.eco.frames[0].stage[38],4);
  assert.equal(a.eco.frames[0].age[38],0);
  assert.throws(()=>River.comparePlants(ridge,a,plant));
});

test('hex terraces after rain and the woodland plateau have exact classroom counts',()=>{
  for(const [name,patch,weather,settings,tick,result] of [
    ['terraces',{},{duration:18,wear:false},{source:-1},24,[27,16,45,19,12]],
    ['harbor',{seed:94,density:15,sea:30},{wear:false},{source:-1,spread:90,shade:8,competition:false},12,[12,0,3,12,71]]
  ]){
    const map=World.generate({...World.preset(name),...patch});
    const time=River.plant(map,River.start(map,{...rain,...weather},'delta',tick),{...plant,...settings},'forest','autumn');
    assert.deepEqual(plain(River.census(map,time.eco.frames[tick])),result);
    const check=River.restore(map,plain(River.snapshot(time)));
    assert.deepEqual(plain(time),plain(check));
  }
});
