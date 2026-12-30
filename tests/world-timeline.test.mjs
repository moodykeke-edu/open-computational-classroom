import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {runInNewContext} from 'node:vm';

const read=name=>readFileSync(new URL('../'+name+'.js',import.meta.url),'utf8');
const {S,H,T,C}=runInNewContext(['coordinates','world-grid','world-space','world-habitat','world-timeline']
  .map(read).join('\n')+'\n({S:WorldSpace,H:WorldHabitat,T:WorldTimeline,C:occCoordinates})',
  {},{contextCodeGeneration:{strings:false,wasm:false}});
const fresh=(kind='square')=>T.make(S.make(kind,5,73));
const copy=value=>JSON.parse(JSON.stringify(value));
const file=book=>copy(T.save(book));
const run=(book,ticks)=>{for(let i=0;i<ticks;i++)T.step(book);};
const draw=(book,key,ids,value)=>T.edit(book,{type:'paint',key,ids,value});
const release=(book,species,id)=>T.edit(book,{type:'release',species,id});
const setRules=(book,rules)=>T.edit(book,{type:'recipe',value:{...T.standard(),rules}});
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-12,a+' ≠ '+b);

test('each observer follows its own old-frame preference and can explore with a reproducible seed',()=>{
  const {space}=fresh(),state=H.start(space),origin={grazer:12,wolf:12};
  for(const key of H.fields)state[key].fill(0);
  state.grass[7]=1;
  state.grass[11]=.9;
  state.grass[13]=.85;
  state.wolf[7]=1;
  state.toxin[11]=1;
  state.grazer[17]=1;
  assert.deepEqual(copy(H.animals(state)),{grazer:17,wolf:7});
  const expected={grazer:13,wolf:17};
  let greedy=0;
  for(let tick=0;tick<96;tick++){
    state.tick=tick;
    const pair=H.follow(space,state,origin,1);
    assert.deepEqual(pair,H.follow(space,state,origin,1));
    assert.deepEqual(copy(H.follow(space,state,origin,0)),origin);
    if(pair.grazer===expected.grazer&&pair.wolf===expected.wolf)greedy++;
    for(const key of ['grazer','wolf'])assert.ok(space.cells[12].neighbors.includes(pair[key]));
  }
  assert.ok(greedy>60&&greedy<96);
});

test('releasing both observers changes no field and persists through moves, synchronization and forks',()=>{
  for(const kind of ['square','hex','voronoi','sphere','volume']){
    const book=fresh(kind),control=fresh(kind),config=T.standard();
    config.knobs.migration=0;
    for(const b of [book,control]){
      T.edit(b,{type:'recipe',value:config});
      T.step(b);
    }
    const original=copy(T.now(book).animalsA);
    release(book,'grazer',12);
    assert.deepEqual(copy(T.now(book).animalsA),{grazer:12,wolf:original.wolf});
    release(book,'wolf',1);
    assert.deepEqual(file(book).track.steps[0].map(e=>e.species),['grazer','wolf']);
    let moved=false;
    for(let i=0;i<25;i++){
      const old=T.now(book),frame=T.step(book),plain=T.step(control);
      assert.deepEqual(copy(frame.animalsB),{grazer:12,wolf:1});
      assert.deepEqual(frame.animalsA,H.follow(book.space,old.a,old.animalsA,old.alpha.knobs.migration));
      assert.deepEqual(frame.a,plain.a);
      assert.deepEqual(frame.b,plain.b);
      for(const species of ['wolf','grazer']){
        const from=old.animalsA[species],to=frame.animalsA[species];
        if(from!==to){
          moved=true;
          assert.ok(book.space.cells[from].neighbors.includes(to));
        }
      }
    }
    assert.ok(moved);
    const old=file(book).track;
    T.branch(book);
    assert.deepEqual(T.now(book).animalsA,T.now(book).animalsB);
    release(book,'grazer',3);
    const reopened=T.restore(file(book));
    assert.deepEqual(copy(T.now(reopened)),copy(T.now(book)));
    T.swap(reopened);
    assert.deepEqual(file(reopened).track,old);
    T.seek(reopened,1);
    assert.deepEqual(copy(T.now(reopened).animalsA),{grazer:12,wolf:1});
  }
});

test('observer positions at the rolling origin are validated and every remaining release is replayed',()=>{
  const book=fresh();
  release(book,'grazer',2);
  release(book,'wolf',21);
  const roundZero=file(book);
  assert.deepEqual(copy(T.now(T.restore(roundZero)).animalsB),{grazer:2,wolf:21});
  const legacy=file(book);
  delete legacy.track.animalsA;
  delete legacy.track.animalsB;
  assert.deepEqual(T.now(T.restore(legacy)).animalsA,H.animals(T.now(book).a));
  run(book,25);
  release(book,'grazer',0);
  run(book,11);
  release(book,'wolf',22);
  run(book,84);
  const saved=file(book);
  assert.equal(saved.track.a.tick,25);
  assert.equal(saved.track.animalsA.grazer,0);
  const other=T.restore(saved);
  for(let i=0;i<96;i++){
    for(const side of ['animalsA','animalsB'])assert.deepEqual(other.track.frames[i][side],book.track.frames[i][side]);
  }
  assert.deepEqual(copy(T.step(other)),copy(T.step(book)));
  for(const mutate of [
    f=>delete f.track.animalsB,f=>f.track.animalsA.wolf=25,f=>f.track.animalsB.grazer=-1,
    f=>f.track.animalsA.wolf=.2,f=>f.track.animalsB.wolf='0',f=>f.track.animalsB.extra=3,
    f=>f.track.steps[10][0].species='grass',f=>f.track.steps[10][0].id=25
  ]){
    const invalid=copy(saved);
    mutate(invalid);
    assert.throws(()=>T.restore(invalid));
  }
});

test('rolling history retains 96 frames, replays edits and resumes from a nonzero origin',()=>{
  const book=fresh('hex');
  run(book,15);
  draw(book,'grass',[6],.75);
  setRules(book,{water:'(water+n)/2',toxin:'t%4/4'});
  run(book,42);
  draw(book,'toxin',[3,5],.875);
  run(book,53);
  assert.equal(book.track.frames.length,96);
  assert.equal(book.track.frames[0].b.tick,15);
  assert.equal(book.track.frames[0].b.grass[6],.75);
  assert.equal(T.now(book).b.tick,110);
  T.seek(book,42);
  const saved=file(book),restored=T.restore(saved);
  assert.deepEqual(file(restored),saved);
  assert.equal(T.now(restored).b.toxin[5],.875);
  const tip=book.track.frames.at(-1);
  run(book,53);
  assert.equal(T.now(book),tip);
  run(restored,53);
  assert.deepEqual(copy(T.now(restored)),copy(tip));
  run(book,97);
  run(restored,97);
  assert.deepEqual(file(restored),file(book));
  assert.equal(T.now(restored).b.tick,207);
  assert.equal(restored.track.frames[0].b.tick,112);
  assert.equal(restored.track.frames.length,96);
});

test('branch takes B as both origins and preserves the original pair and its future across an exchange',()=>{
  const book=fresh('voronoi');
  setRules(book,{grass:'.25'});
  run(book,8);
  T.seek(book,3);
  const original=file(book).track,atFork=copy(T.now(book).b);
  T.branch(book);
  assert.deepEqual(copy(T.now(book).a),atFork);
  assert.deepEqual(T.now(book).alpha,T.now(book).beta);
  setRules(book,{grass:'.75'});
  draw(book,'water',[2,3],1);
  assert.notEqual(T.now(book).a.water[2],1);
  run(book,7);
  assert.ok(T.now(book).a.grass.every(x=>x===.25));
  assert.ok(T.now(book).b.grass.every(x=>x===.75));
  const archive=file(book);
  assert.deepEqual(archive.other,original);
  const other=T.restore(archive);
  assert.deepEqual(file(other),file(book));
  T.swap(other);
  assert.deepEqual(file(other).track,original);
  run(other,5);
  assert.equal(T.now(other).b.tick,8);
  assert.ok(T.now(other).b.grass.every(x=>x===.25));
  T.swap(other);
  assert.equal(T.now(other).b.tick,10);
  assert.deepEqual(copy(T.now(other)),copy(T.now(book)));
  assert.deepEqual(copy(T.step(other)),copy(T.step(book)));
});

test('editing in the past splits the active future and replays events in their exact order',()=>{
  const book=fresh();
  run(book,4);
  T.seek(book,2);
  const initial=file(book).track;
  draw(book,'water',[2,2,4],1);
  T.edit(book,{type:'sync'});
  draw(book,'water',[4],0);
  setRules(book,{heat:'0'});
  setRules(book,{heat:'water'});
  assert.deepEqual(file(book).other,initial);
  assert.equal(book.track.frames.length,3);
  assert.deepEqual(file(book).track.steps[1].map(e=>e.type),['paint','sync','paint','recipe']);
  const restored=T.restore(file(book));
  const {a,b}=T.step(restored);
  assert.ok(a.water[4]>0);
  assert.equal(b.heat[4],0);
  assert.equal(b.heat[2],1);
  assert.deepEqual(copy(T.now(restored)),copy(T.step(book)));
  T.swap(restored);
  assert.deepEqual(file(restored).track,initial);
});

test('brush follows graph distance across the seam, the poles and adjoining layers',()=>{
  for(const kind of ['square','hex','voronoi','sphere','volume']){
    const book=fresh(kind),{space}=book;
    const origin=kind==='sphere'?1:12;
    const first=new Set([origin,...space.cells[origin].neighbors]);
    const second=new Set([...first].flatMap(i=>[i,...space.cells[i].neighbors]));
    assert.deepEqual(Array.from(T.area(space,origin,0)),[origin]);
    assert.deepEqual(new Set(T.area(space,origin,1)),first);
    assert.deepEqual(new Set(T.area(space,origin,2)),second);
    if(kind==='square')assert.equal(second.size,13);
    if(kind==='hex')assert.equal(first.size,7);
    if(kind==='sphere')assert.ok(first.has(0)&&first.has(10)&&second.has(6));
    if(kind==='volume')assert.ok(first.has(37)&&!first.has(62)&&second.has(62));
    const before=copy(T.now(book).b);
    draw(book,'toxin',T.area(space,origin,2),1);
    const {a,b}=T.now(book);
    assert.deepEqual(copy(a),before);
    for(const {id} of space.cells)assert.equal(b.toxin[id],second.has(id)?1:before.toxin[id]);
  }
});

test('a full edit list cannot partially replace a branch, and invalid brush radii are rejected',()=>{
  const book=fresh();
  run(book,2);
  T.seek(book,1);
  for(let i=0;i<1024;i++)draw(book,'light',[0],i%2);
  const original=file(book);
  for(const change of [()=>T.branch(book),()=>draw(book,'light',[0],0),()=>release(book,'wolf',0)]){
    assert.throws(change);
    assert.deepEqual(file(book),original);
  }
  for(const radius of [-1,.5,NaN,Infinity,'1'])assert.throws(()=>T.area(book.space,0,radius));
});

test('field expressions, graph readouts and simulation all evaluate the same previous frame',()=>{
  const book=fresh('volume');
  T.step(book);
  const {space}=book,old=T.now(book).b;
  const expression='(x+y+z+t+n+env+height+water+light+heat+food+toxin+grass+grazer+wolf+'+
    'rain+sun+wind+diffusion+migration+hunt+symbiosis)/22';
  const model=C.graph(expression,T.variables);
  const readFormula=C.field(C.formula(model,T.variables),T.variables);
  setRules(book,{grass:expression,height:'1-height',water:'height',heat:'env',wolf:'n'});
  const beta=T.now(book).beta;
  const {a,b}=T.step(book);
  assert.deepEqual(a,H.step(space,old,H.defaults()));
  for(const {id,x,y,z,neighbors} of space.cells){
    const mean=field=>neighbors.reduce((n,j)=>n+old[field][j],0)/neighbors.length;
    const sum=names=>names.reduce((n,k)=>n+old[k][id],0);
    const controls=T.keys.reduce((n,k)=>n+beta.knobs[k],0);
    const expected=(x+y+z+old.tick+mean('grass')+old.grass[id]+sum(H.fields)+controls)/22;
    const input=T.sample(space,old,beta,'grass',id);
    near(readFormula(input),expected);
    near(C.trace(model,input,T.variables).get(model.root),expected);
    near(b.grass[id],expected);
    near(b.height[id],1-old.height[id]);
    near(b.water[id],old.height[id]);
    near(b.heat[id],old.heat[id]);
    near(b.wolf[id],mean('wolf'));
  }
  assert.throws(()=>C.numeric('grass+rain'));
  assert.throws(()=>C.graph('water+z',['x','y','t']));
});

test('invalid edits and failed evaluations leave both histories, cursors and choices unchanged',()=>{
  const book=fresh();
  run(book,5);
  T.seek(book,1);
  T.branch(book);
  run(book,2);
  T.seek(book,0);
  const intact=file(book);
  for(const fail of [
    ()=>setRules(book,{heat:'1/(t-0)'}),()=>setRules(book,{grass:'alive'}),
    ()=>setRules(book,{grass:'water+'}),()=>setRules(book,{pressure:'1'}),
    ()=>draw(book,'water',[-1],.5),()=>draw(book,'wolf',[],1),
    ()=>draw(book,'grass',[25],0),()=>draw(book,'water',[0],NaN),
    ()=>release(book,'wolf',-1),()=>release(book,'grazer',25),()=>release(book,'toxin',1),
    ()=>release(book,'grazer',.5),()=>release(book,'wolf',NaN),
    ()=>T.seek(book,-1),()=>T.seek(book,book.track.frames.length),()=>T.seek(book,.5)
  ]){
    assert.throws(fail,String(fail));
    assert.deepEqual(file(book),intact);
  }
  const delayed=fresh();
  release(delayed,'wolf',15);
  setRules(delayed,{heat:'1/(t-1)'});
  T.step(delayed);
  const before=file(delayed);
  assert.throws(()=>T.step(delayed),e=>e.field==='heat'&&e.id===0);
  assert.deepEqual(file(delayed),before);
  setRules(delayed,{heat:'env'});
  assert.equal(T.step(delayed).b.tick,2);
});

test('corrupt files cannot introduce unknown fields, executable rules or forged replay events',()=>{
  const book=fresh('sphere');
  run(book,3);
  T.branch(book);
  run(book,2);
  draw(book,'height',[1,2],.125);
  const valid=file(book);
  for(const change of [
    f=>f.seed=-1,f=>f.size=0,f=>f.kind='line',f=>f.version='missing',f=>f.extra={},
    f=>f.track.b.tick++,f=>f.track.a.light.pop(),f=>f.other.a.grazer[1]=2,
    f=>f.track.cursor=99,f=>f.other.steps=Array.from({length:96},()=>[]),
    f=>f.track.b.height[7]=null,f=>f.track.b.grass[2]='.5',f=>f.track.a.snow=[],
    f=>f.track.beta.knobs.rain=-1,f=>f.track.alpha.knobs.wind=NaN,
    f=>f.track.alpha.rules.grass='globalThis.x=5',f=>f.track.alpha.rules.height='constructor',
    f=>f.track.beta.rules=JSON.parse('{"__proto__":"1"}'),f=>f.track.beta.rules.water=1,
    f=>f.other.steps[0]=[{type:'paint',ids:[-1],key:'water',value:.5}],
    f=>f.track.steps[0]=[{type:'script',value:'alert(1)'}],f=>f.track.steps[0]=null,
    f=>f.track.steps[0]=Array.from({length:1025},()=>({type:'sync'})),
    f=>f.track.steps.at(-1)[0].value=2,f=>f.track.steps.at(-1)[0].key='__proto__'
  ]){
    const broken=copy(valid);
    change(broken);
    assert.throws(()=>T.restore(broken),String(change));
  }
  assert.deepEqual(file(T.restore(valid)),file(book));
});
