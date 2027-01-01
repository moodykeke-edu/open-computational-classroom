import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {test} from 'node:test';
import assert from 'node:assert/strict';

const read=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');
const source=read('life-lab.html').match(/<script id="life-model">([\s\S]*?)<\/script>/)[1];
const Life=runInNewContext(source+'\nLife');
const {block,blinker,glider,beacon,r,empty}=Life.presets;
const plain=v=>JSON.parse(JSON.stringify(v));
function evolve(seed,n){
  for(let i=0;i<n;i++)seed=Life.next(seed);
  return seed;
}

test('all 512 Moore neighborhoods agree with B3/S23 and the single-cell probe',()=>{
  for(let mask=0;mask<512;mask++){
    const cells=[];
    for(let i=0;i<9;i++)if(mask&(1<<i))cells.push([i%3-1,Math.floor(i/3)-1]);
    const live=Boolean(mask&16),count=cells.length-Number(live);
    const after=live?[2,3].includes(count):count===3;
    assert.deepEqual(plain(Life.inspect(cells,0,0)),{live,count,after});
    assert.equal(Life.next(cells).some(([x,y])=>!x&&!y),after);
  }
});

test('still life and oscillators distinguish counts, shapes and exact positions',()=>{
  assert.equal(Life.next(empty).length,0);
  assert.equal(Life.next([[0,0]]).length,0);
  assert.deepEqual(plain(Life.shift(block,Life.next(block))),[0,0]);
  assert.equal(Life.next(blinker).length,3);
  assert.equal(Life.shift(blinker,Life.next(blinker)),null);
  for(const seed of [blinker,beacon])assert.deepEqual(plain(Life.shift(seed,evolve(seed,2))),[0,0]);
  assert.equal(evolve(r,100).length,121);
});

test('the glider continues far outside the view and translates in four steps',()=>{
  const start=glider.map(([x,y])=>[x-2**32,y+2**34]);
  for(let n=1;n<4;n++)assert.equal(Life.shift(start,evolve(start,n)),null);
  assert.deepEqual(plain(Life.shift(start,evolve(start,4))),[1,-1]);
  assert.deepEqual(plain(Life.shift(start,evolve(start,400))),[100,-100]);
});

const coordinates=cells=>new Set(cells.map(String));
const translate=(cells,dx,dy)=>cells.map(([x,y])=>[x+dx,y+dy]);

// A separate B3/S23 tally checks the published examples without the model's bit masks.
function countNeighbors(cells){
  const live=coordinates(cells),counts=new Map();
  for(const [x,y] of cells){
    for(let i=x-1;i<=x+1;i++)for(let j=y-1;j<=y+1;j++){
      if(i===x&&j===y)continue;
      const key=i+','+j;
      counts.set(key,(counts.get(key)??0)+1);
    }
  }
  const next=[];
  for(const [key,n] of counts){
    if(n===3||(n===2&&live.has(key)))next.push(key.split(',').map(Number));
  }
  return next;
}

function difference(a,b){
  const existing=coordinates(b);
  return a.filter(p=>!existing.has(String(p)));
}

function checkpoints(id,steps){
  let expected=Life.presets[id],actual=expected;
  const samples=[];
  for(let i=0;i<=steps.at(-1);i++){
    if(i){
      expected=countNeighbors(expected);
      actual=Life.next(actual);
    }
    if(steps.includes(i)){
      assert.deepEqual(coordinates(actual),coordinates(expected),id+' at '+i);
      samples.push(actual);
    }
  }
  return samples;
}

test('two oscillators return in place, while the lightweight spaceship advances two cells',()=>{
  for(const [id,period,dx,population] of [
    ['pulsar',3,0,[48,56,72,48]],
    ['pentadecathlon',15,0,[12,22,18,40,18,18,20,28,20,20,22,18,22,20,16,12]],
    ['lwss',4,2,[9,12,9,12,9]]
  ]){
    const samples=checkpoints(id,population.map((_,i)=>i));
    assert.deepEqual(samples.map(s=>s.length),population);
    for(let i=1;i<period;i++)assert.equal(Life.shift(samples[0],samples[i]),null);
    assert.deepEqual(coordinates(samples[period]),coordinates(translate(samples[0],dx,0)));
  }
});

test('the gliders first interact at step 15 and disappear at 24, while Diehard lasts until 130',()=>{
  const [a,b,c,d]=checkpoints('collision',[14,15,23,24]);
  const independent=[-1,1].flatMap(sign=>evolve(Life.presets.collision.filter(([x])=>sign*x>0),14));
  assert.deepEqual(coordinates(a),coordinates(independent));
  assert.deepEqual([a.length,b.length,c.length,d.length],[10,8,4,0]);
  const stages=checkpoints('diehard',[0,60,120,129,130]);
  assert.deepEqual(stages.map(s=>s.length),[7,33,11,2,0]);
});

test('each 30-step Gosper cycle restores the gun and delivers another moving glider',()=>{
  const samples=checkpoints('gosper',[0,30,60,90,120]);
  const expected=[...Life.presets.gosper];
  assert.equal(expected.length,36);
  for(let n=1;n<samples.length;n++){
    expected.push(...translate(evolve(glider,3+30*(n-1)),6,-5));
    assert.deepEqual(coordinates(samples[n]),coordinates(expected));
  }
});

test('the ten-cell seed leaves eight more isolated blocks every 288 steps over the observed intervals',()=>{
  const samples=checkpoints('ten-cell',[0,576,864,1152]);
  assert.deepEqual(samples.map(s=>s.length),[10,109,141,173]);
  function blocks(cells){
    const live=coordinates(cells);
    return cells.filter(([x,y])=>{
      for(let i=-1;i<=2;i++)for(let j=-1;j<=2;j++){
        const square=i>=0&&i<=1&&j>=0&&j<=1;
        if(live.has((x+i)+','+(y+j))!==square)return false;
      }
      return true;
    });
  }
  const [first,second,third]=samples.slice(1).map(blocks);
  assert.deepEqual([first.length,second.length,third.length],[8,16,24]);
  // One transient square travels with the engine. Nine appear and one disappears.
  const added=difference(second,first),lost=difference(first,second);
  assert.deepEqual([added.length,lost.length],[9,1]);
  assert.deepEqual(coordinates(difference(third,second)),coordinates(translate(added,-24,24)));
  assert.deepEqual(coordinates(difference(second,third)),coordinates(translate(lost,-24,24)));
});

test('the star lattice repeats its counts in three steps and its full design in six',()=>{
  const frames=checkpoints('lattice',[0,1,2,3,4,5,6]);
  assert.deepEqual(frames.map(cells=>cells.length),[984,992,952,984,992,952,984]);
  assert.equal(difference(frames[0],frames[3]).length,64);
  for(let i=1;i<6;i++)assert.equal(Life.shift(frames[0],frames[i]),null);
  assert.deepEqual(coordinates(frames[6]),coordinates(frames[0]));
});

test('each classic preset has a unique bilingual button and loads its exact starting state',()=>{
  const html=read('life-lab.html');
  const ids=Array.from(html.matchAll(/\bid="([^"]+)"/g),([,id])=>id);
  const {api,get}=openLife();
  for(const [id,seed] of Object.entries(Life.presets)){
    assert.equal(ids.filter(key=>key===id).length,1,id);
    assert.ok(html.includes('<button id="'+id+'"'),id);
    get(id).click();
    assert.deepEqual(plain(api.readSetup()),{version:'occ-life-1',step:0,seed:plain(seed)});
    assert.ok(get(id).textContent?.trim(),id);
    const english=get(id).textContent;
    get('lang').click();
    assert.match(get(id).textContent,/[\u4e00-\u9fff]/,id);
    get('lang').click();
    assert.equal(get(id).textContent,english);
  }
});

test('the two saved snapshots reproduce the same glider under independent evolution',()=>{
  const sample=JSON.parse(read('examples/life.json'));
  const [a,b]=sample.trials.map(Life.validate);
  assert.deepEqual(plain(Life.validate(sample.current)),plain(b));
  assert.deepEqual(plain(Life.shift(a.seed,b.seed)),[1,-1]);
  assert.deepEqual(plain(Life.shift(evolve(a.seed,b.step-a.step),b.seed)),[0,0]);
  a.seed[0][0]=9;
  assert.equal(sample.trials[0].seed[0][0],0);
});

test('invalid snapshots are rejected before replay',()=>{
  const state={version:'occ-life-1',step:0,seed:[]};
  assert.deepEqual(plain(Life.validate(state)),state);
  for(const patch of [{version:'future'},{extra:1},{step:-1},{step:.2},{step:2**53},{step:'1'},
    ...[null,{},-1,[[1]],[[0,0,0]],[[1,1],[1,1]],[[1,2.1]],[[false,0]],[[NaN,0]],
        [[0,Life.maxCoord+1]]].map(seed=>({seed}))])
    assert.throws(()=>Life.validate({...state,...patch}));
});

test('large sparse populations, signed coordinates and long generation labels remain exact',()=>{
  const seed=Array.from({length:4000},(_,i)=>block.map(([x,y])=>[x+i*4-2**48,y+2**45])).flat();
  const snapshot=Life.validate({version:'occ-life-1',seed,step:Number.MAX_SAFE_INTEGER});
  assert.equal(snapshot.seed.length,16000);
  assert.deepEqual(plain(Life.shift(seed,Life.next(snapshot.seed))),[0,0]);
  const step=Life.increment(snapshot.step);
  assert.equal(step,'9007199254740992');
  assert.equal(Life.increment(Life.validate({...snapshot,step}).step),'9007199254740993');
  assert.throws(()=>Life.next([[Life.maxCoord,0],[Life.maxCoord,1],[Life.maxCoord,2]]));
});

const start=(seed,step=0)=>Life.timeline(Life.validate({version:'occ-life-1',seed,step}));

test('exact full-world recurrence finds the shortest period, including after a transient',()=>{
  for(const [seed,period,offset] of [[block,1,[0,0]],[beacon,2,[0,0]],[blinker,2,[0,0]],[glider,4,[1,-1]]]){
    const trace=start([...seed,[5000,-6000]],120);
    assert.equal(trace.current.growth,null);
    for(let n=1;n<=period*3+1;n++){
      const count=trace.current.state.seed.length;
      assert.ok(trace.advance());
      assert.equal(trace.current.growth,trace.current.state.seed.length-count);
      if(n<=period)assert.equal(trace.current.cycle,null);
      else assert.deepEqual(plain(trace.current.cycle),{from:120+n-period,period,offset});
      assert.equal(trace.current.offset,null);
    }
  }
});

test('the most recent match agrees with sorted coordinates for all nonempty 3 × 3 starts',()=>{
  for(let mask=1;mask<512;mask++){
    const seed=[];
    for(let i=0;i<9;i++)if(mask&(1<<i))seed.push([i%3-1,Math.floor(i/3)-1]);
    const trace=start(seed),seen=new Map();
    for(let n=0;n<20&&trace.current.state.seed.length;n++){
      const {state,cycle}=trace.current;
      const left=Math.min(...state.seed.map(([x])=>x));
      const bottom=Math.min(...state.seed.map(([,y])=>y));
      const shape=state.seed.map(([x,y])=>(x-left)+','+(y-bottom)).sort().join(';');
      const last=seen.get(shape);
      assert.deepEqual(plain(cycle),last?{
        from:last.n,period:n-last.n,offset:[left-last.left,bottom-last.bottom]
      }:null);
      seen.set(shape,{n,left,bottom});
      trace.advance();
    }
  }
});

test('a local repeat, equal population and a matching bounding box do not suffice',()=>{
  const distant=block.map(([x,y])=>[x+2**38,y+2**38]);
  const trace=start([...glider,...distant]);
  for(let n=0;n<16;n++){
    trace.advance();
    assert.equal(trace.current.cycle,null);
  }
  const seed=[[0,0],[0,1],[1,1],[2,2]];
  const changed=[[0,0],[0,1],[1,2],[2,2]];
  assert.equal(Life.shift(seed,changed),null);
  assert.deepEqual(plain(Life.shift(seed,[...seed].reverse())),[0,0]);
  const clear=start([[0,0]]);
  clear.advance();
  assert.equal(clear.current.growth,-1);
  assert.equal(clear.current.cycle,null);
  assert.equal(clear.advance(),false);
});

test('scrubbing retains the latest generation until play branches, including beyond safe integer steps',()=>{
  const base=BigInt(Number.MAX_SAFE_INTEGER);
  const trace=start(glider,Number(base));
  for(let n=1;n<=530;n++)trace.advance();
  assert.deepEqual({...trace.history()},{min:base+19n,current:base+530n,max:base+530n});
  const last=plain(trace.current);
  assert.ok(trace.seek(base+19n));
  assert.equal(trace.seek(base+18n),false);
  assert.equal(trace.seek(base+531n),false);
  assert.equal(trace.history().current,base+19n);
  assert.ok(trace.seek(base+530n));
  assert.deepEqual(plain(trace.current),last);
  assert.ok(trace.seek(base+66n));
  assert.equal(trace.current.state.step,String(base+66n));
  trace.advance();
  assert.deepEqual({...trace.history()},{min:base+19n,current:base+67n,max:base+67n});
  assert.equal(trace.seek(base+68n),false);
  assert.deepEqual(plain(trace.current.cycle),{from:String(base+63n),period:4,offset:[1,-1]});
  assert.deepEqual(plain(Life.shift(evolve(glider,67),trace.current.state.seed)),[0,0]);
});

test('reopening generation 530 rebuilds all 512 retained glider positions and the earlier cursor',()=>{
  const base=Life.validate({version:'occ-life-1',step:0,seed:glider});
  const run=Life.timeline(base);
  for(let i=0;i<530;i++)run.advance();
  assert.ok(run.seek(67n));
  const saved=plain(run.checkpoint());
  assert.equal(saved.first.step,19);
  assert.equal(saved.count,512);
  assert.equal(saved.cursor,48);
  const copy=Life.reopen(base,saved);
  assert.deepEqual({...copy.history()},{min:19n,current:67n,max:530n});
  assert.deepEqual(plain(copy.current),plain(run.current));
  assert.equal(copy.seek(18n),false);
  let expected=glider;
  for(let i=0;i<=530;i++){
    if(i>=19){
      assert.ok(copy.seek(BigInt(i)));
      assert.equal(copy.current.state.step,i);
      assert.deepEqual(coordinates(copy.current.state.seed),coordinates(expected));
    }
    expected=countNeighbors(expected);
  }
  assert.deepEqual(plain(copy.current.cycle),{from:526,period:4,offset:[1,-1]});
  copy.advance();
  assert.deepEqual({...copy.history()},{min:20n,current:531n,max:531n});
  assert.deepEqual(coordinates(copy.current.state.seed),coordinates(expected));
  assert.equal(run.history().current,67n);
});

test('reopening rejects impossible replay lengths and invalid cursors before returning a timeline',()=>{
  const base=Life.validate({version:'occ-life-1',step:17,seed:[[0,0]]});
  const saved={first:base,count:2,cursor:1};
  assert.equal(Life.reopen(base,saved).current.state.seed.length,0);
  for(const patch of [{first:{...base,step:16}},{first:{...base,seed:[]}},
    {first:paired(glider,glider,17,17)},{cursor:-1},{cursor:2},{cursor:0.5},{cursor:'1'},
    {count:0},{count:1.5},{count:3},{count:513}]){
    assert.throws(()=>Life.reopen(base,{...saved,...patch}));
  }
});

test('history adapts to the live cell count without stopping the world',()=>{
  const seed=Array.from({length:1024},(_,i)=>block.map(([x,y])=>[4*i+x,y])).flat();
  const trace=start(seed);
  for(let n=0;n<33;n++)assert.equal(trace.advance(),true);
  assert.deepEqual({...trace.history()},{min:2n,current:33n,max:33n});
  assert.equal(trace.current.cycle.period,1);
  assert.ok(trace.seek(2n));
  assert.equal(trace.current.state.seed.length,4096);
});

const paired=(reference,seed,origin=0,step=0)=>Life.validate({
  version:'occ-life-1',reference,seed,origin,step
});

test('the overlay counts exact coordinate differences even for equally sized populations',()=>{
  const trace=Life.timeline(paired(blinker,Life.next(blinker)));
  assert.deepEqual(plain(trace.current.layer.both),[[0,0]]);
  assert.equal(trace.current.layer.difference,4);
  assert.equal(trace.current.layer.growth,null);
  const a=glider,b=[...glider,[0,0]];
  const run=Life.timeline(paired(a,b));
  let gap;
  for(let n=0;n<=25;n++){
    const {state,layer,growthA,growth}=run.current;
    const left=evolve(a,n),right=evolve(b,n);
    assert.deepEqual(plain(state.reference),plain(left));
    assert.deepEqual(plain(state.seed),plain(right));
    const unique=(p,q)=>p.filter(([x,y])=>!q.some(([u,v])=>x===u&&y===v));
    const onlyA=unique(left,right),onlyB=unique(right,left);
    assert.deepEqual(plain(layer.onlyA),plain(onlyA));
    assert.deepEqual(plain(layer.onlyB),plain(onlyB));
    assert.equal(layer.both.length,left.length-onlyA.length);
    const difference=onlyA.length+onlyB.length;
    assert.equal(layer.difference,difference);
    assert.equal(layer.growth,n?difference-gap:null);
    assert.equal(growthA,n?left.length-evolve(a,n-1).length:null);
    assert.equal(growth,n?right.length-evolve(b,n-1).length:null);
    gap=difference;
    assert.ok(run.advance());
  }
});

test('the chart follows the current cursor and excludes the future of a discarded branch',()=>{
  const run=Life.timeline(paired(beacon,block));
  for(let n=0;n<4;n++)run.advance();
  assert.equal(run.series().length,5);
  assert.ok(run.seek(1n));
  assert.deepEqual(plain(run.series()),[
    {step:0,a:8,b:4,difference:8},
    {step:1,a:6,b:4,difference:10}
  ]);
  run.advance();
  const points=run.series();
  assert.equal(points.length,3);
  points[0].b=42;
  assert.equal(run.series()[0].b,4);
  const solitary=start(block);
  assert.deepEqual(plain(solitary.series()),[{step:0,a:null,b:4,difference:null}]);
});

test('both sides share one history budget and either side can keep evolving alone',()=>{
  const seed=Array.from({length:512},(_,i)=>block.map(([x,y])=>[4*i+x,y])).flat();
  const trace=Life.timeline(paired(seed,seed));
  for(let n=0;n<33;n++)assert.ok(trace.advance());
  assert.deepEqual({...trace.history()},{min:2n,current:33n,max:33n});
  for(const [left,right] of [[[],glider],[glider,[]]]){
    const run=Life.timeline(paired(left,right,Number.MAX_SAFE_INTEGER));
    for(let i=0;i<4;i++)assert.ok(run.advance());
    assert.deepEqual(plain(run.current.state.reference),plain(evolve(left,4)));
    assert.deepEqual(plain(run.current.state.seed),plain(evolve(right,4)));
    assert.equal(run.current.layer.difference,5);
    assert.equal(Life.absolute(run.current.state),'9007199254740995');
  }
  const gone=Life.timeline(paired([[0,0]],[[1,0]]));
  assert.ok(gone.advance());
  assert.equal(gone.current.layer.growth,-2);
  assert.equal(gone.advance(),false);
  const boundary=[[Life.maxCoord,0],[Life.maxCoord,1],[Life.maxCoord,2]];
  for(const [left,right] of [[glider,boundary],[boundary,glider]]){
    const run=Life.timeline(paired(left,right));
    const first=run.current;
    assert.throws(()=>run.advance());
    assert.equal(run.current,first);
    assert.equal(run.history().max,0n);
  }
});

function openLife(host={}){
  const html=read('life-lab.html');
  const ui=html.match(/<script>([\s\S]*?)<\/script>/)[1];
  const nodes=new Map(Array.from(html.matchAll(/\bid="([^"]+)"/g),([,key])=>[
    key,{style:{setProperty(){}},focus(){},replaceChildren(...items){this.children=items;},setAttribute(name,value){this[name]=value;},click(){this.onclick();}}
  ]));
  nodes.set('occ-speed',{value:'1'});
  const get=id=>nodes.get(id);
  get('life-model').textContent=source;
  get('split-pause').checked=true;
  const grid=get('world');
  const ctx={canvas:grid,setTransform(){},fillRect(){},beginPath(){},moveTo(){},lineTo(){},stroke(){},strokeRect(){}};
  Object.assign(grid,{getContext:()=>ctx,clientWidth:480,clientHeight:384});
  const window={};
  const document={getElementById:get,documentElement:{}};
  const core=read('life-rules.js');
  const api=runInNewContext([read('coordinates.js'),read('field.js'),source,ui,core,'({readSetup,restoreSetup,writeCells,frame,occViewport,seriesCsv,activateRule,occRules,probeCsv,edit,switchBranch,occIdeaSample})'].join('\n'),{
    window,document,performance,URLSearchParams,Option:class{constructor(text,value){Object.assign(this,{text,value});}},location:{search:'?lang=en'},ResizeObserver:class{observe(){}},...host
  });
  return {window,api,get,grid,document,stream:window.occStream};
}

test('life inquiry uses observed neighbours and only the preceding step of the visible timeline',()=>{
  const {window,api,stream}=openLife();
  window.occPresets.blinker();
  const before=plain(api.occIdeaSample());
  assert.equal(before.names[1][0],'(0,-1)');
  assert.deepEqual(before.rows[1],[0,1,2]);
  stream.step();
  const snapshot=plain(window.occSession.capture());
  assert.deepEqual(plain(api.occIdeaSample().rows[1]),[0,3,1]);
  assert.deepEqual(plain(window.occSession.capture()),snapshot);
  assert.ok(stream.seek(0n));
  assert.deepEqual(plain(api.occIdeaSample()),before);
});

function ruleLab(host={}){
  const timers=new Set();
  const app=openLife({...host,setTimeout(fn){timers.add(fn);return fn;},clearTimeout(fn){timers.delete(fn);}});
  const {stream}=app;
  stream.refresh=()=>{};
  function run(n){
    let steps=0;
    const cancel=stream.batch(BigInt(n),m=>{steps+=m;});
    stream.pause=()=>cancel?.();
    for(const fn of timers){
      timers.delete(fn);
      fn();
      assert.ok(steps<=n);
    }
    return steps;
  }
  return {...app,run};
}

function graphLab(){
  const graphs=[],files=[];
  const app=ruleLab({occRuleGraph:{open(config){graphs.push(config);}},Blob,
    experimentLog:{download(file,name){files.push({file,name});}}});
  const {document,get,stream}=app;
  document.createElement=()=>({});
  document.head={append(lib){assert.equal(lib.src,'vendor/editor.js');lib.onerror();}};
  stream.pause=()=>{};
  get('formula-mode').options=[{},{}];
  get('formula-mode').value='plot';
  get('formula-radius').value='24';
  get('formula-examples').append=()=>{};
  get('formula-box').showModal=function(){this.open=true;};
  get('formula-box').close=function(){this.open=false;};
  return {...app,graphs,files};
}

test('rule graph previews do not mutate the board and drafts stay separate from applied rules',async()=>{
  const {api,get,window,graphs,files,run}=graphLab();
  get('blinker').click();
  const initial=plain(window.occSession.capture());
  get('life-graph').click();
  const graph=graphs[0];
  assert.equal(graph.kind,'life-rule');
  assert.deepEqual(plain(graph.cell),{x:0,y:0,t:0,n:2,alive:true,env:0});
  assert.match(graph.preview(graph.source),/Next live 3.*Added 2.*Removed 2/);
  graph.commit('n=3');
  assert.equal(get('formula-source').value,'n=3');
  get('formula-save').click();
  assert.equal(files[0].name,'occ-life-rule.json');
  const file=JSON.parse(await files[0].file.text());
  assert.equal(file.rule.domain,'active');
  assert.equal(file.rule.source,'n=3');
  get('formula-close').click();
  assert.deepEqual(plain(window.occSession.capture()),initial);
  window.occReadRule(file.rule);
  get('formula-graph').click();
  assert.equal(graphs.at(-1).source,'n=3');
  get('formula-apply').click();
  assert.equal(run(1),1);
  assert.equal(api.readSetup().seed.length,2);
  const saved=plain(window.occSession.capture());
  window.occSession.restore(saved);
  get('life-graph').click();
  assert.equal(graphs.at(-1).source,'n=3');
  assert.equal(graphs.at(-1).cell.t,1);
  assert.deepEqual(plain(window.occSession.capture()),saved);
});

test('comparison graphs read the pinned cell from each board and restrict field inputs',()=>{
  const {api,get,window,graphs,run}=graphLab();
  window.occPresets.barrier();
  assert.equal(run(15),15);
  get('measure-toggle').click();
  get('measure-pick').click();
  api.edit(5,-4);
  const before=plain(window.occSession.capture());
  get('life-graph').click();
  get('formula-graph-a').click();
  const [b,a]=graphs;
  for(const graph of [a,b]){
    assert.equal(graph.cell.t,15);
    assert.equal(graph.cell.env,.75);
    assert.equal(graph.cell.n,Life.inspect(graph===a?api.readSetup().reference:api.readSetup().seed,5,-4).count);
    assert.match(graph.preview(graph.source),/Next on current boards.*Different cells/);
  }
  assert.equal(a.cell.alive,true);
  assert.equal(b.cell.alive,false);
  a.commit('alive');
  get('formula-graph-env').click();
  const field=graphs.at(-1);
  assert.equal(field.kind,'life-env');
  assert.deepEqual(Object.keys(field.variables),['x','y','t']);
  assert.throws(()=>field.preview('alive'),/Variable/);
  field.commit('x+1');
  get('formula-graph').click();
  assert.equal(graphs.at(-1).cell.env,1);
  assert.equal(get('formula-a').value,'alive');
  assert.equal(get('formula-env').value,'x+1');
  assert.equal(get('formula-source').value,b.source);
  assert.deepEqual(plain(window.occSession.capture()),before);
  get('formula-apply').click();
  assert.equal(api.readSetup().step,0);
  assert.equal(window.occSession.capture().rule.environment,'x+1');
  assert.equal(window.occSession.capture().rule.control,'alive');
});

test('plot graphs respect the chosen radius and JavaScript cannot use the graph shortcut',()=>{
  const {api,get,window,graphs}=graphLab();
  get('formula-open').click();
  get('formula-radius').value='2';
  get('formula-graph').click();
  assert.match(graphs[0].preview('x=y'),/Initial live 5/);
  graphs[0].commit('x=y');
  get('formula-apply').click();
  assert.equal(api.readSetup().seed.length,5);
  assert.ok(api.readSetup().seed.every(([x,y])=>x===y));
  api.activateRule(api.occRules.prepare({mode:'js',source:'return cells',radius:2}));
  assert.equal(get('life-graph').disabled,true);
  get('formula-open').click();
  assert.equal(get('formula-output').hidden,true);
  get('formula-graph').click();
  assert.equal(graphs.length,1);
  assert.equal(window.occSession.capture().rule.source,'return cells');
});

test('a pinned station reports fixed coordinates, first visits and a prefix-only CSV through a tile crossing',()=>{
  const {window,api,get,run,stream}=ruleLab();
  window.occPresets.travel();
  assert.equal(run(80),80);
  const rows=api.probeCsv().trim().split('\r\n').slice(1).map(r=>r.split(','));
  assert.equal(rows.length,81);
  assert.equal(rows.findIndex(row=>Number(row[13])>0),52);
  assert.equal(rows.findIndex(row=>row[11]==='1'),60);
  assert.deepEqual(rows.slice(73,77).map(row=>Number(row[13])),[1,0,1,0]);
  assert.deepEqual(rows[64].slice(11,16),['0','5','5','0','0 0 0 1 0']);
  assert.equal(api.readSetup().seed.every(([x,y])=>x>=19&&y<=-19),true);
  get('measure-core').click();
  assert.equal(api.readSetup().step,60);
  get('measure-first').click();
  assert.equal(api.readSetup().step,52);
  assert.equal(get('measure-core').disabled,true);
  assert.equal(api.probeCsv().trim().split('\r\n').length,54);
  const initial=plain(api.readSetup());
  get('measure-pick').click();
  api.edit(2**40,-(2**40));
  assert.equal(get('measure-fields')['data-wide'],'true');
  assert.equal(get('measure-y-label').textContent,'Δx');
  assert.match(get('measure-range').title,/1099511627778/);
  get('measure-pick').click();
  api.edit(-15,13);
  assert.equal(get('measure-fields')['data-wide'],'false');
  assert.deepEqual(plain(api.readSetup()),initial);
  assert.deepEqual(plain(window.occSession.capture().probe),{x:-15,y:13,radius:2});
  get('measure-radius').value='97';
  get('measure-apply').click();
  assert.match(get('measure-error').textContent,/96/);
  assert.equal(window.occSession.capture().probe.radius,2);
  assert.equal(stream.history().max,80n);
});

test('a fork at an earlier cursor can change a cell without losing the source future, clock or probe',()=>{
  const {window,api,get,run,stream}=ruleLab();
  window.occPresets.travel();
  assert.equal(run(80),80);
  const end=plain(api.readSetup());
  assert.ok(stream.seek(60n));
  const start=plain(api.readSetup());
  get('branch-new').click();
  assert.equal(stream.history().max,60n);
  get('branch-name').value='Remove the center';
  get('branch-rename').click();
  api.edit(16,-16);
  assert.equal(api.readSetup().step,60);
  assert.equal(api.readSetup().seed.length,4);
  assert.equal(run(4),4);
  const child=plain(api.readSetup());
  const file=plain(window.occSession.capture());
  assert.equal(file.branches.active,1);
  assert.equal(file.branches.items[1].at,'60');
  assert.equal(file.branches.items[1].name,'Remove the center');
  assert.equal(file.branches.items[0].state.states.length,80);
  const single=plain(window.occSession.capture(true));
  assert.deepEqual(single.branches,{active:0,items:[{name:'Remove the center',parent:null,at:'60'}]});
  const copy=ruleLab();
  copy.window.occSession.restore(single);
  assert.equal(copy.window.occSession.hasBranches(),false);
  assert.deepEqual(plain(copy.window.occSession.capture()),single);
  copy.api.edit(16,-16);
  assert.equal(copy.api.readSetup().step,64);
  api.switchBranch(0);
  assert.deepEqual(plain(api.readSetup()),start);
  assert.equal(stream.history().max,80n);
  assert.ok(stream.seek(80n));
  assert.deepEqual(plain(api.readSetup()),end);
  api.switchBranch(1);
  assert.deepEqual(plain(api.readSetup()),child);
  assert.equal(run(1),1);
  window.occSession.restore(file);
  assert.deepEqual(plain(window.occSession.capture()),file);
  assert.equal(run(1),0);
  api.switchBranch(0);
  assert.equal(run(1),0);
  assert.deepEqual(plain(api.readSetup()),start);
  api.activateRule(api.occRules.prepare(file.rule));
  assert.equal(run(1),1);
  api.switchBranch(1);
  assert.equal(run(1),0);
});

test('a paired probe uses the shared clock and each branch recalculates its own split',()=>{
  const {window,get,api,run,stream}=ruleLab();
  window.occPresets.barrier();
  assert.equal(run(20),15);
  get('measure-toggle').click();
  for(const [id,value] of [['x','5'],['y','-4'],['radius','0']])get('measure-'+id).value=value;
  get('measure-apply').click();
  const rows=api.probeCsv().trim().split('\r\n');
  const before=rows.at(-2).split(',');
  assert.deepEqual([before[0],before[7],before[12]],['14','3','3']);
  assert.deepEqual(rows.at(-1).split(','),['15','15','5','-4','0','0.75','1','2','1','1','1','0','2','0','0','0','1']);
  assert.ok(stream.seek(14n));
  get('branch-new').click();
  assert.equal(get('split-evidence').textContent,'');
  assert.equal(stream.history().max,14n);
  assert.equal(run(4),1);
  const data=plain(window.occSession.capture());
  for(const mutate of [
    f=>f.probe.radius=1.5,f=>f.branches.active=3,f=>f.branches.items[1].parent=1,
    f=>f.branches.items[0].state.probe.radius=-1,f=>f.branches.items[0].state.branches={},
    f=>f.branches.items[0].steps='01',f=>f.branches.items[0].state.states[0].reference.push([0,0],[0,0])
  ]){
    const bad=plain(data);
    mutate(bad);
    assert.throws(()=>window.occSession.restore(bad));
    assert.deepEqual(plain(window.occSession.capture()),data);
  }
  api.switchBranch(0);
  assert.ok(stream.seek(15n));
  assert.equal(get('split-step').textContent,'+15');
});

test('forking a pair starts changed rules at the current B frame even in a standalone file',()=>{
  const {window,api,get,run}=ruleLab();
  window.occPresets.barrier();
  assert.equal(run(14),14);
  get('branch-new').click();
  const start=plain(api.readSetup());
  const single=plain(window.occSession.capture(true));
  const changed={...api.occRules.barrier,source:api.occRules.barrier.source.replace('<','<=')};
  for(const app of [{window,api,run},ruleLab()]){
    if(app.api!==api)app.window.occSession.restore(single);
    app.api.activateRule(app.api.occRules.prepare(changed));
    const state=plain(app.api.readSetup());
    assert.equal(state.origin,14);
    assert.equal(state.step,0);
    assert.deepEqual(state.reference,start.seed);
    assert.deepEqual(state.seed,start.seed);
    assert.equal(app.run(15),5);
    const hit=app.window.occSession.capture().current.history.firstDifference;
    assert.deepEqual([hit.step,hit.x,hit.y],[5,6,-5]);
  }
  api.switchBranch(0);
  assert.deepEqual(plain(api.readSetup()),start);
  assert.equal(run(10),1);
});

test('rule pair pauses on the first difference, rewinds, branches and reopens without authorization',()=>{
  const {stream,api,get,window,run}=ruleLab();
  window.occPresets.barrier();
  assert.equal(run(50),15);
  const file=plain(window.occSession.capture());
  const hit={step:15,x:5,y:-4,a:true,b:false,nA:3,nB:3,count:1};
  assert.deepEqual(file.current.history.firstDifference,hit);
  assert.match(get('split-evidence').textContent,/0\.750/);
  get('split-before').click();
  assert.equal(api.readSetup().step,14);
  assert.equal(get('split-evidence').textContent,'');
  assert.equal(get('split-links').hidden,false);
  assert.match(get('probe').textContent,/A · 3 live neighbors.*\nB · 3 live neighbors/);
  get('split-jump').click();
  assert.equal(api.readSetup().step,15);
  assert.equal(run(3),3);
  assert.equal(stream.seek(13n),true);
  assert.equal(run(1),1);
  assert.equal(get('split-links').hidden,true);
  assert.equal(stream.history().max,14n);
  assert.equal(run(4),1);
  window.occSession.restore(file);
  assert.equal(run(1),0);
  assert.deepEqual(plain(window.occSession.capture()),file);
  const changed=plain(file);
  changed.states[0].seed.push([99,99]);
  changed.states[0].reference.push([99,99]);
  assert.throws(()=>window.occSession.restore(changed),/outside rule window/);
  assert.deepEqual(plain(window.occSession.capture()),file);
  api.activateRule(api.occRules.prepare(file.rule));
  assert.equal(run(1),1);
  stream.reset();
  assert.equal(get('split-links').hidden,true);
  assert.equal(run(20),15);
});

test('leaving a pair restores the prior program, history and absolute clock while colors stay independent',()=>{
  const {window,api,get,run}=ruleLab();
  window.occPresets.ripples();
  const first=plain(api.readSetup());
  assert.equal(run(1),1);
  assert.notDeepEqual(plain(api.readSetup().seed),first.seed);
  const original=plain(window.occSession.capture()),style=plain(window.occGrid);
  const field={...api.occRules.barrier,control:'t=1 && x=y',source:'x=y && env=1',environment:'t'};
  api.activateRule(api.occRules.prepare(field));
  assert.deepEqual(plain(window.occGrid),style);
  assert.equal(run(1),1);
  const pair=plain(api.readSetup());
  assert.equal(pair.origin,1);
  assert.equal(pair.seed.length,33);
  assert.deepEqual(pair.reference,pair.seed);
  const saved=plain(window.occSession.capture());
  get('shade-toggle').click();
  assert.deepEqual(plain(window.occSession.capture()),saved);
  assert.equal(run(8),1);
  assert.equal(get('split-step').textContent,'+2');
  window.occSession.restore(saved);
  get('contrast').click();
  assert.deepEqual(plain(window.occSession.capture()),original);
  assert.equal(run(1),0);
  api.activateRule(api.occRules.prepare(original.rule));
  assert.equal(run(1),1);
});

test('restored custom frames preserve their own history without evaluating the shared program',()=>{
  const {window,api,get,stream}=openLife();
  window.occPresets.glider();
  const file=plain(window.occSession.capture());
  file.current.selected='';
  file.rule={mode:'js',source:'throw new Error("not enabled")',radius:10};
  file.states=[1,2].map(step=>({...file.current.base,step,seed:[[step,1]]}));
  Object.assign(file.current.history,{cursor:1,count:3});
  window.occSession.restore(file);
  assert.deepEqual(plain(api.readSetup()),file.states[0]);
  assert.ok(stream.custom());
  assert.equal(stream.batch(1n,()=>assert.fail('unexpected step')),null);
  assert.match(get('feedback').textContent,/Review/);
  assert.ok(stream.seek(2n));
  assert.deepEqual(plain(api.readSetup()),file.states[1]);
  assert.ok(stream.seek(1n));
  assert.deepEqual(plain(window.occSession.capture()),file);
  for(const invalid of [[],[file.states[1],file.states[0]],[file.states[0],{...file.states[1],seed:[[1,2],[1,2]]}]]){
    assert.throws(()=>window.occSession.restore({...file,states:invalid}));
    assert.deepEqual(plain(window.occSession.capture()),file);
  }
  window.occPresets.block();
  assert.equal(stream.custom(),false);
});

test('color by first continuous survival and spatial masks never change cells or measurements',()=>{
  const run=Life.timeline({version:'occ-life-1',seed:blinker,step:0});
  run.advance();run.advance();
  assert.equal(run.births().get('0,0'),0);
  assert.equal(run.births().get('1,0'),2);
  assert.equal(run.births().has('0,1'),false);
  run.seek(1n);
  assert.equal(run.births().get('0,1'),1);
  const {window,api,stream,grid}=openLife();
  window.occPresets.blinker();
  for(let i=0;i<8;i++)stream.step();
  const before=plain(window.occSession.capture()),csv=api.seriesCsv(),paints=[];
  const ctx=grid.getContext();
  ctx.fillRect=()=>paints.push(ctx.fillStyle);
  window.occGrid={visible:false,shape:'square',primary:'#aefaaa',background:'#000000',birth:true,
    temporal:true,colors:['red','yellow','blue','cyan','green','violet'],paint:(x,y,t)=>x===1&&t===8?'orange':undefined};
  stream.seek(8n);
  assert.deepEqual(paints.sort(),['#000000','blue','orange','red']);
  assert.deepEqual(plain(window.occSession.capture()),before);
  assert.equal(api.seriesCsv(),csv);
  stream.step();
  assert.deepEqual(coordinates(api.readSetup().seed),coordinates(Life.next(blinker)));
});

test('a paired session restores both scrubbed timelines and the original camera on exit',()=>{
  const left=openLife();
  left.get('follow').click();
  for(let i=0;i<20;i++)left.stream.step();
  const latest=plain(left.api.readSetup());
  left.stream.seek(8n);
  const prior=plain(left.api.readSetup()),view=plain(left.api.frame());
  left.get('contrast').click();
  left.get('beacon').click();
  left.get('ghost').checked=true;
  left.get('morePatterns').open=true;
  for(let i=0;i<16;i++)left.stream.step();
  const end=plain(left.api.readSetup());
  left.stream.seek(3n);
  const saved=plain(left.window.occSession.capture());
  const {window,get,api,stream}=openLife();
  window.occSession.restore(saved);
  assert.deepEqual(plain(window.occSession.capture()),saved);
  assert.deepEqual({...stream.history()},{min:0n,current:3n,max:16n});
  assert.deepEqual(plain(api.readSetup().reference),plain(evolve(glider,11)));
  assert.deepEqual(plain(api.readSetup().seed),plain(evolve(beacon,3)));
  assert.equal(api.seriesCsv(),left.api.seriesCsv());
  assert.equal(get('difference').textContent,left.get('difference').textContent);
  assert.equal(get('beacon')['aria-pressed'],'true');
  assert.equal(get('ghost').checked,true);
  assert.equal(get('morePatterns').open,true);
  assert.ok(stream.seek(16n));
  assert.deepEqual(plain(api.readSetup()),end);
  stream.seek(3n);
  stream.step();
  assert.equal(stream.history().max,4n);
  get('contrast').click();
  assert.deepEqual({...stream.history()},{min:0n,current:8n,max:20n});
  assert.deepEqual(plain(api.readSetup()),prior);
  assert.deepEqual(plain(api.frame()),view);
  assert.equal(get('follow')['aria-pressed'],'true');
  assert.ok(stream.seek(20n));
  assert.deepEqual(plain(api.readSetup()),latest);
  stream.reset();
  assert.deepEqual(plain(api.readSetup().seed),plain(glider));
});

test('a bad session never replaces either side, the original history or the display settings',()=>{
  const source=openLife(),target=openLife();
  source.window.occPresets['r-plus']();
  source.get('ghost').checked=true;
  source.get('morePatterns').open=true;
  source.stream.step();
  const input=plain(source.window.occSession.capture());
  target.stream.step();
  target.get('contrast').click();
  target.get('lwss').click();
  target.stream.step();
  const session=target.window.occSession;
  const before=plain(session.capture()),current=plain(target.api.readSetup());
  let invalidated=0;
  target.stream.invalidate=()=>{invalidated++;};
  for(const damage of [
    s=>{s.more=1;},s=>{s.ghost='false';},s=>{s.current.cx=Infinity;},
    s=>{s.current.u=0;},s=>{s.current.follow=0;},s=>{s.current.selected='__proto__';},
    s=>{s.current.history.first.reference.push([0,0]);},s=>{s.current.history.cursor=2;},
    s=>{s.current.history.first.origin=1;},s=>{s.original=null;},s=>{s.original=s.current;},
    s=>{s.original.selected='glider';},s=>{s.original.history.count=513;}
  ]){
    const broken=plain(input);
    damage(broken);
    assert.throws(()=>session.restore(broken));
    assert.deepEqual(plain(session.capture()),before);
    assert.deepEqual(plain(target.api.readSetup()),current);
    assert.equal(invalidated,0);
  }
  session.restore(input);
  assert.equal(invalidated,1);
  assert.deepEqual(plain(session.capture()),input);
});

// Run the page's generated worker in a second realm. Deliver replies explicitly, even after cancellation.
function batchLife(allowWorker=true){
  const replies=[],timers=new Set();
  let terminated=0;
  class Blob{
    constructor(parts){this.text=parts.join('');}
  }
  class Worker{
    constructor(script){
      if(!allowWorker)throw new Error('Worker blocked');
      const self={postMessage:data=>replies.push(()=>this.onmessage({data:structuredClone(data)}))};
      runInNewContext(script,{self,performance:{now:()=>0}});
      this.postMessage=data=>self.onmessage({data:structuredClone(data)});
    }
    terminate(){terminated++;}
  }
  const host={Blob,Worker,URL:{createObjectURL:blob=>blob.text,revokeObjectURL(){}},
    setTimeout(fn){timers.add(fn);return fn;},clearTimeout(fn){timers.delete(fn);}};
  function deliver(){
    const fn=replies.shift()??timers.values().next().value;
    assert.equal(typeof fn,'function');
    timers.delete(fn);
    fn();
  }
  return {...openLife(host),deliver,stops:()=>terminated,pending:()=>timers.size+replies.length};
}

test('batch workers stop at the exact target and ignore an in-flight reply after cancellation',()=>{
  const {stream,deliver,api,get,stops,pending}=batchLife();
  const reports=[];
  const report=(n,done)=>reports.push([n,done]);
  const finish=stream.batch(131n,report);
  assert.equal(get('fast-state').textContent,'Worker');
  deliver();
  deliver();
  assert.deepEqual(reports,[[128,false],[3,true]]);
  assert.equal(pending(),0);
  assert.deepEqual(plain(api.readSetup().seed),plain(evolve(glider,131)));
  finish();
  assert.equal(stops(),1);
  stream.seek(4n);
  const cancel=stream.batch(null,report);
  deliver();
  assert.deepEqual({...stream.history()},{min:0n,current:132n,max:132n});
  cancel();
  assert.equal(stops(),2);
  assert.equal(get('fast-state').textContent,'');
  get('block').click();
  deliver();
  assert.equal(pending(),0);
  assert.equal(reports.length,3);
  assert.equal(stream.history().max,0n);
  assert.deepEqual(plain(api.readSetup().seed),plain(block));
});

test('a batch stops on extinction and continues while the reference alone survives',()=>{
  const {stream,deliver,api,get,pending}=batchLife();
  get('diehard').click();
  const reports=[];
  const report=(n,done)=>reports.push([n,done]);
  const finish=stream.batch(1000n,report);
  deliver();
  deliver();
  assert.deepEqual(reports,[[128,false],[2,true]]);
  assert.deepEqual({...stream.history()},{min:0n,current:130n,max:130n});
  assert.equal(api.readSetup().seed.length,0);
  assert.equal(pending(),0);
  finish();
  assert.equal(stream.batch(null,report),null);
  stream.seek(129n);
  assert.equal(api.readSetup().seed.length,2);
  api.restoreSetup(paired(glider,[[0,0]],23));
  const pairedFinish=stream.batch(8n,report);
  deliver();
  pairedFinish();
  assert.deepEqual(reports.at(-1),[8,true]);
  assert.deepEqual(plain(api.readSetup().reference),plain(evolve(glider,8)));
  assert.equal(api.readSetup().seed.length,0);
  assert.equal(get('difference').textContent,5);
});

test('when workers are blocked the fallback can finish, cancel or stop at the coordinate limit',()=>{
  const {stream,deliver,get,api,pending}=batchLife(false);
  const reports=[];
  const report=(n,done)=>reports.push([n,done]);
  const finish=stream.batch(3n,report);
  assert.equal(get('fast-state').textContent,'On this page');
  for(let n=0;n<3;n++)deliver();
  assert.deepEqual(reports,[[1,false],[1,false],[1,true]]);
  assert.equal(pending(),0);
  finish();
  const cancel=stream.batch(null,report);
  deliver();
  cancel();
  assert.equal(pending(),0);
  assert.equal(stream.history().max,4n);
  const boundary={version:'occ-life-1',step:12,seed:[0,1,2].map(y=>[Life.maxCoord,y])};
  api.restoreSetup(boundary);
  const end=stream.batch(2n,report);
  deliver();
  end();
  assert.deepEqual(reports.at(-1),[0,true]);
  assert.deepEqual(plain(api.readSetup()),boundary);
  assert.match(get('feedback').textContent,/precision/);
  assert.equal(pending(),0);
});

test('classic observation buttons advance or review without dropping later observations',()=>{
  const {stream,window,get}=openLife();
  const calls=[];
  Object.assign(stream,{pause(){},refresh(){},fast(n){
    calls.push(n);
    for(let i=0n;i<n;i++)stream.step();
  }});
  window.occPresets.collision();
  get('stage2').click();
  assert.equal(get('pop').textContent,0);
  get('stage0').click();
  assert.equal(stream.history().current,14n);
  assert.equal(stream.history().max,24n);
  get('stage1').click();
  assert.equal(stream.history().current,15n);
  assert.deepEqual(calls,[24n]);
  get('contrast').click();
  assert.equal(get('milestones').hidden,true);
  get('contrast').click();
  assert.equal(get('milestones').hidden,false);
  window.occPresets.glider();
  assert.equal(get('milestones').hidden,true);
});

test('two one-cell trials link the plot and the CSV to the exact states being viewed',()=>{
  const {window,get,stream,api}=openLife();
  window.occPresets['r-minus']();
  assert.equal(get('population-chart').hidden,true);
  for(let i=0;i<4;i++)stream.step();
  assert.equal(get('population-chart').hidden,false);
  const data=()=>api.seriesCsv().trim().split('\r\n');
  assert.equal(data().at(-1),'4,4,8,8,12');
  assert.equal(data()[1],'0,0,5,4,1');
  assert.equal(get('series-gap').d.split('L').length,5);
  stream.seek(1n);
  assert.deepEqual(data().slice(1),['0,0,5,4,1','1,1,6,6,4']);
  assert.equal(get('series-gap').d.split('L').length,2);
  get('contrast').click();
  assert.equal(data()[0],'generation,live');
  window.occPresets['r-plus']();
  for(let i=0;i<32;i++)stream.step();
  assert.equal(data()[9],'8,8,18,16,18');
  assert.equal(data().at(-1),'32,32,32,85,107');
  api.restoreSetup({...api.readSetup(),origin:'9007199254740993'});
  stream.step();
  assert.equal(data()[2].split(',')[0],'9007199254741026');
});

test('scrub, inspect, branch and load use the viewed generation in the notebook and on screen',()=>{
  const {stream,get,api,window,grid}=openLife();
  assert.deepEqual(Object.keys(window.occPresets).sort(),[...Object.keys(Life.presets),'r-minus','r-plus','barrier','ripples','travel'].sort());
  window.occPresets.glider();
  for(let i=0;i<12;i++)stream.step();
  assert.equal(get('result').textContent,'Translation period 4 · Δ (1, -1)');
  assert.match(get('pair').textContent,/8 → 12/);
  const saved=window.occNotebook.captureEvidence();
  assert.equal(stream.seek(4n),true);
  assert.equal(api.readSetup().step,4);
  assert.match(window.occNotebook.experimentEvidence(),/0 → 4/);
  assert.match(saved(),/8 → 12/);
  assert.deepEqual({...stream.history()},{min:0n,current:4n,max:12n});
  assert.equal(stream.seek(13n),false);
  assert.equal(stream.seek(12n),true);
  get('lang').click();
  assert.equal(get('result').textContent,'平移周期 4 · 位移 (1, -1)');
  assert.match(saved(),/平移周期 4/);
  stream.seek(5n);
  const snapshot=plain(api.readSetup());
  assert.throws(()=>api.restoreSetup({...snapshot,seed:[[0,0],[0,0]]}));
  assert.equal(stream.history().max,12n);
  stream.step();
  assert.equal(stream.history().max,6n);
  api.restoreSetup(snapshot);
  assert.deepEqual({...stream.history()},{min:5n,current:5n,max:5n});
  assert.equal(get('pair').textContent,'');
  stream.step();
  stream.seek(5n);
  grid.onclick({offsetX:240,offsetY:192});
  assert.deepEqual({...stream.history()},{min:0n,current:0n,max:0n});
  assert.equal(get('growth').textContent,'');
  window.occPresets.block();
  stream.step();
  assert.match(get('result').textContent,/静止/);
  window.occPresets.beacon();
  stream.step();
  assert.equal(get('growth').textContent,' (-2)');
  stream.step();
  assert.equal(get('growth').textContent,' (+2)');
  assert.match(get('result').textContent,/振荡 · 周期 2/);
  stream.reset();
  assert.equal(get('pair').textContent,'');
  assert.equal(stream.history().max,0n);
});

test('branching from a past generation, editing B and exiting preserve the entire original timeline',()=>{
  const {stream,api,get,grid,window}=openLife();
  const initial=plain(api.readSetup());
  for(let n=0;n<12;n++)stream.step();
  const latest=plain(api.readSetup());
  get('follow').click();
  stream.seek(4n);
  const selected=plain(api.readSetup()),camera=plain(api.frame());
  get('contrast').click();
  assert.equal(get('contrast')['aria-pressed'],'true');
  assert.equal(get('gapRead').hidden,false);
  assert.deepEqual(plain(api.readSetup()),{...selected,step:0,origin:4,reference:selected.seed});
  assert.equal(get('difference').textContent,0);
  grid.onclick({offsetX:240,offsetY:192});
  assert.equal(get('difference').textContent,1);
  assert.deepEqual(plain(api.readSetup().reference),selected.seed);
  assert.equal(api.writeCells([]),true);
  let pauses=0;
  stream.pause=()=>{pauses++;};
  for(let n=0;n<8;n++)stream.step();
  assert.equal(pauses,0);
  assert.equal(get('popA').textContent,5);
  assert.equal(get('pop').textContent,0);
  assert.equal(get('difference').textContent,5);
  const record=window.occNotebook.captureEvidence();
  const end=plain(api.readSetup());
  assert.deepEqual(end.reference,latest.seed);
  assert.ok(stream.seek(3n));
  assert.equal(get('gen').textContent,3);
  assert.ok(stream.seek(8n));
  assert.deepEqual(plain(api.readSetup()),end);
  assert.ok(stream.seek(3n));
  stream.step();
  assert.equal(stream.history().max,4n);
  assert.equal(stream.seek(5n),false);
  get('beacon').click();
  assert.deepEqual({...stream.history()},{min:0n,current:0n,max:0n});
  const branch=plain(api.readSetup());
  assert.deepEqual(branch.reference,plain(evolve(glider,8)));
  assert.equal(branch.origin,8);
  assert.deepEqual(branch.seed,plain(beacon));
  stream.step();
  assert.equal(get('growth').textContent,' (-2)');
  assert.equal(get('growthA').textContent,' (0)');
  assert.equal(get('gapChange').textContent,' (0)');
  get('lang').click();
  assert.match(record(),/起点 4 · \+8 · A 5 · B 0 · 差异格 5/);
  assert.equal(get('contrast').textContent,'退出对照');
  stream.reset();
  assert.deepEqual(plain(api.readSetup()),branch);
  assert.equal(get('gapChange').textContent,'');
  get('contrast').click();
  assert.equal(get('gapRead').hidden,true);
  assert.equal(get('follow')['aria-pressed'],'true');
  assert.deepEqual(plain(api.frame()),camera);
  assert.deepEqual(plain(api.readSetup()),selected);
  assert.deepEqual({...stream.history()},{min:0n,current:4n,max:12n});
  assert.ok(stream.seek(12n));
  assert.deepEqual(plain(api.readSetup()),latest);
  stream.reset();
  assert.deepEqual(plain(api.readSetup()),initial);
});

test('paired imports, failed edits and very large offsets preserve the prior experiment',()=>{
  const {stream,api,get,window}=openLife();
  const initial=plain(api.readSetup());
  const input=plain(paired(beacon,glider,'9007199254740993',4));
  const expected=plain(input);
  api.restoreSetup(input);
  input.seed.pop();
  input.reference.pop();
  assert.deepEqual(plain(api.readSetup()),expected);
  const exported=window.occNotebook.readExperiment();
  exported.reference[0][0]=8;
  assert.deepEqual(plain(api.readSetup()),expected);
  for(const patch of [{origin:1},{reference:[]},{origin:-1,reference:[]},
    {origin:0,reference:[[1,2],[1,2]]},{origin:0,reference:[[1,'x']]},{...expected,extra:0}]){
    assert.throws(()=>api.restoreSetup({...initial,...patch}));
    assert.deepEqual(plain(api.readSetup()),expected);
  }
  stream.step();
  assert.equal(get('growthA').textContent,' (-2)');
  const before=plain(api.readSetup());
  assert.equal(api.writeCells([[0,0],[0,0]]),false);
  assert.deepEqual(plain(api.readSetup()),before);
  assert.equal(stream.history().min,4n);
  assert.equal(api.writeCells(block),true);
  const edited=plain(api.readSetup());
  assert.deepEqual(edited.reference,before.reference);
  assert.equal(edited.origin,'9007199254740998');
  assert.equal(edited.step,0);
  get('contrast').click();
  assert.deepEqual(plain(api.readSetup()),initial);
  api.restoreSetup(expected);
  api.restoreSetup(initial);
  assert.equal(get('contrast')['aria-pressed'],'false');
  assert.deepEqual(plain(api.readSetup()),initial);
});

test('the shared editor writes only B and mixed notebook trials retain both formats',()=>{
  const {stream,api,get,window}=openLife();
  const initial=plain(api.readSetup());
  let editor;
  api.occViewport.compose=source=>{editor=source;};
  window.occEdit();
  assert.equal(editor.locked,false);
  assert.deepEqual(plain(editor.boards),[initial.seed]);
  assert.equal(editor.apply([beacon]),true);
  stream.step();
  const reference=plain(api.readSetup().seed);
  get('contrast').click();
  window.occEdit();
  assert.equal(editor.locked,true);
  assert.deepEqual(plain(editor.boards),[reference,reference]);
  assert.equal(editor.apply([[],block]),true);
  const pair=plain(api.readSetup());
  assert.deepEqual(pair.reference,reference);
  assert.deepEqual(pair.seed,plain(block));
  const script=read('records.js');
  const log=runInNewContext(script.slice(0,script.indexOf('\n(() => {'))+'\nexperimentLog');
  const encoded=log.encode('life',pair,[initial,pair],'B stays still.');
  const notebook=log.decode(encoded,'life',window.occNotebook.validateExperiment);
  assert.deepEqual(plain(notebook.trials),[initial,pair]);
  assert.deepEqual(plain(notebook.current),pair);
  assert.deepEqual(plain(log.setup(encoded,'life')),pair);
  assert.deepEqual(plain(api.readSetup()),pair);
});

test('editing, following, restoring and resetting use one live model, independent of the camera',()=>{
  const {stream,api,get,grid,document}=openLife();
  const initial=plain(api.readSetup());
  assert.equal(document.documentElement.lang,'en');
  for(let i=0;i<32;i++)stream.step();
  assert.equal(get('visible').textContent,0);
  assert.equal(get('pop').textContent,5);
  assert.match(get('compare').textContent,/8, -8/);
  get('follow').click();
  assert.equal(get('visible').textContent,5);
  const snapshot=plain(api.readSetup());
  stream.reset();
  assert.deepEqual(plain(api.readSetup()),initial);
  api.restoreSetup(snapshot);
  assert.throws(()=>api.restoreSetup({...snapshot,seed:[[1,'x']]}));
  assert.deepEqual(plain(api.readSetup()),snapshot);
  stream.step();
  assert.equal(api.readSetup().step,33);
  stream.reset();
  assert.deepEqual(plain(api.readSetup()),snapshot);
  get('empty').click();
  assert.equal(stream.step(),false);
  grid.onclick({offsetX:240,offsetY:192});
  assert.deepEqual(plain(api.readSetup().seed),[[0,0]]);
  stream.step();
  assert.equal(api.readSetup().seed.length,0);
  stream.reset();
  assert.deepEqual(plain(api.readSetup()),{version:'occ-life-1',step:0,seed:[[0,0]]});
  const boundary={version:'occ-life-1',step:0,seed:[0,1,2].map(y=>[Life.maxCoord,y])};
  api.restoreSetup(boundary);
  assert.equal(stream.step(),false);
  assert.deepEqual(plain(api.readSetup()),boundary);
});
