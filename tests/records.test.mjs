import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {attachNotebook} from './record-display.mjs';

const read = file => readFileSync(new URL('../'+file,import.meta.url),'utf8');
const script=read('records.js');
const log=runInNewContext(script.slice(0,script.indexOf('\n(() => {'))+'\nexperimentLog');
const plain=obj=>JSON.parse(JSON.stringify(obj));

test('late notebook reads cannot ask to replace a newer notebook or overwrite its feedback',async()=>{
  const restored=[],confirmations=[];
  const sample=n=>({version:'occ-golden-1',n});
  const book=attachNotebook('golden',{
    document:{getElementById:()=>({}),documentElement:{lang:'en'}},
    window:{confirm:msg=>{confirmations.push(msg);return true;},occNotebook:{
      readExperiment:()=>sample(0),restoreExperiment:v=>restored.push(v.n),
      validateExperiment:v=>v,experimentEvidence:()=>String(restored.at(-1))
    }}
  });
  const first=Promise.withResolvers(),broken=Promise.withResolvers();
  const a=book.load(()=>first.promise),error=book.load(()=>broken.promise);
  await book.load(async()=>log.encode('golden',sample(4),[sample(3)],'latest'));
  const message=book.message();
  assert.match(message,/Restored 1/);
  first.resolve(log.encode('golden',sample(2),[sample(1)],'stale'));
  broken.reject(new Error('old read failed'));
  await Promise.all([a,error]);
  assert.deepEqual(confirmations,[]);
  assert.deepEqual(restored,[3,4]);
  assert.equal(book.message(),message);
  assert.equal(book.note(),'latest');
});
const validators={life:'Life.validate',texture:'Texture.restore',noise:'Noise.validate',timber:'validateExperiment',
  ant:'validateExperiment',sierpinski:'validateExperiment',rules:'Rules.validate',
  polyhedra:'Polyhedra.validate',golden:'Golden.validate'};
const models={life:'Life',texture:'Texture',noise:'Noise',timber:'({measurePoint})',
  ant:'({boards,seek})',sierpinski:'({sampleChaos})',rules:'Rules',polyhedra:'Polyhedra',golden:'Golden'};

test('the workbench loads current and legacy world setups only in the matching experiment',()=>{
  const source=read('world-lab.html').match(/<script id="world-model">([\s\S]*?)<\/script>/)[1];
  const world=runInNewContext([read('world-grid.js'),read('world-wfc.js'),source,'World'].join('\n'));
  const setup={...world.preset('primer'),strategy:{order:'scan',draw:'uniform'}};
  const saved=JSON.stringify(world.validate(setup));
  assert.deepEqual(world.generate(log.setup(saved,'world')).solution,world.generate(setup).solution);
  const legacy={...setup,version:'occ-world-1'};
  delete legacy.strategy;
  const old=log.setup(JSON.stringify(legacy),'world');
  assert.deepEqual(world.generate(old).solution,world.generate(world.preset('primer')).solution);
  const rain={version:'occ-world-rain-1',setup,options:{source:24,rain:12,duration:16,route:'split',wear:true}};
  assert.deepEqual(plain(log.setup(JSON.stringify(rain),'world')),plain(rain));
  assert.throws(()=>log.setup(JSON.stringify(rain),'life'));
  const eco={...rain,version:'occ-world-eco-1',eco:{source:38,shade:12,spread:85,competition:true}};
  assert.deepEqual(plain(log.setup(JSON.stringify(eco),'world')),plain(eco));
  assert.throws(()=>log.setup(JSON.stringify(eco),'life'));
  const route={version:'occ-world-route-1',setup,river:{},route:{options:{start:21,goal:34}}};
  assert.deepEqual(plain(log.setup(JSON.stringify(route),'world')),plain(route));
  assert.throws(()=>log.setup(JSON.stringify(route),'life'));
  const network={version:'occ-world-network-1',setup,river:{},network:{options:{sites:[2,13,24,35,41]},index:0,view:'plan'}};
  assert.deepEqual(plain(log.setup(JSON.stringify(network),'world')),plain(network));
  assert.throws(()=>log.setup(JSON.stringify(network),'life'));
  assert.throws(()=>log.setup(JSON.stringify({...network,version:'occ-world-network-2'}),'world'));
  assert.throws(()=>log.setup(saved,'life'));
  assert.throws(()=>log.setup('{"version":"occ-world-3"}','world'));
  assert.throws(()=>log.setup('{"version":"occ-life-2"}','life'));
});

function openWorkbench(stream,lab="texture",params="",presets={}){
  const controls=new Map(), classes=new Set(), keys=[],loads=[],drops=[];
  const classList={
    contains:name=>classes.has(name), remove:name=>classes.delete(name),
    toggle(name,on=!classes.has(name)){if(on)classes.add(name);else classes.delete(name);}
  };
  const node=()=>({
    set id(name){controls.set(name,this);},
    add(option){this.option=option;},
    classList, value:'1',blur(){},select(){},append(){},prepend(){},before(){},insertBefore(){},addEventListener(){},
    closest:()=>null,contains:()=>false,querySelector:s=>get(s.slice(1)),
    setAttribute(key,value){this[key]=value;},click(){if(!this.disabled)this.onclick();}
  });
  function get(id){
    if(!controls.has(id))controls.set(id,node());
    return controls.get(id);
  }
  const document={
    currentScript:{dataset:{lab}},documentElement:{lang:'en',classList},body:node(),
    createElement:node,createComment:node,querySelector:s=>s==='dialog[open]'?null:get(s),querySelectorAll:()=>[],getElementById:get,
    addEventListener(type,fn){if(type==='keydown')keys.push(fn);if(type==='drop')drops.push(fn);}
  };
  let scheduled=0;
  runInNewContext(script,{
    window:{occStream:stream,occPresets:presets,addEventListener(){},dispatchEvent(){}},document,location:{search:'?mode=demo'+params},
    Option:class{constructor(text,value){this.textContent=text;this.value=value;}},
    URLSearchParams,Event,restoreSetup:data=>loads.push(data),setTimeout(){return ++scheduled;},clearTimeout(){scheduled--;}
  });
  function press(key,options={}){
    const event={key,target:document.body,preventDefault(){this.defaultPrevented=true;},...options};
    for(const listener of keys)listener(event);
  }
  function drop(files){
    for(const listener of drops)listener({dataTransfer:{types:['Files'],files},preventDefault(){}});
  }
  return {get,press,classes,scheduled:()=>scheduled,drop,loads};
}

test('failed setup reads keep playback and a manual step supersedes a slow import',async()=>{
  const stream={label:['推演水流','Run water'],delay:180,step:()=>true};
  const {drop,get,loads,scheduled}=openWorkbench(stream,'world');
  get('occ-run').click();
  assert.equal(scheduled(),1);
  drop([{size:1,text:async()=>'{'}]);
  await new Promise(setImmediate);
  assert.equal(get('occ-run')['aria-pressed'],'true');
  assert.equal(scheduled(),1);
  assert.equal(stream.readCount(),'1');
  const pending=Promise.withResolvers();
  const raw=JSON.stringify({version:'occ-bridge-1',seed:39});
  drop([{size:raw.length,text:()=>pending.promise}]);
  get('occ-once').click();
  pending.resolve(raw);
  await new Promise(setImmediate);
  assert.equal(loads.length,0);
  assert.equal(stream.readCount(),'2');
  get('occ-run').click();
  drop([{size:raw.length,text:async()=>raw}]);
  await new Promise(setImmediate);
  assert.equal(loads.length,1);
  assert.equal(scheduled(),0);
  assert.equal(stream.readCount(),'0');
});

test('world bridge JSON uses the same single dispatcher for drop and file picker',async()=>{
  const {drop,get,classes,loads}=openWorkbench(null,'world');
  const bridge={version:'occ-bridge-1',seed:39};
  const raw=JSON.stringify(bridge);
  let reads=0;
  const file={name:'world.bridge.json',size:raw.length,text:async()=>{reads++;return raw;}};
  drop([file,file]);
  assert.equal(reads,0);
  drop([file]);
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(get('occ-status').textContent,'');
  assert.deepEqual(plain(loads),[bridge]);
  get('occ-data').files=[file];
  get('occ-data').onchange();
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(loads.length,2);
  classes.delete('occ-demo');
  drop([file]);
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(reads,3);
  assert.equal(loads.length,3);
  assert.throws(()=>log.setup(raw,'life'));
  assert.doesNotMatch(read('world-ui.js'),/addEventListener\(\s*["']drop["']/);
});

test('a session carries only one lab, exact counts, optional notes and a bounded grid palette',()=>{
  const palette=runInNewContext(script.slice(0,script.indexOf('\n(() => {'))+'\noccPalette');
  for(const i of [0,1,2,3]){
    const style=palette.preset(i),steps='9007199254740993';
    const file=log.session('life',{current:1},'第 864 代','max',steps,style);
    assert.deepEqual(plain(log.readSession(plain(file),'life')),plain(file));
    assert.throws(()=>log.readSession(file,'ant'));
    for(const bad of [{steps:-1},{steps:'01'},{steps:'9'.repeat(101)},{speed:2},{note:'a'.repeat(1001)},
      {lab:'ant'},{version:'occ-life-1'},{state:[]},{extra:true},{grid:null}]){
      assert.throws(()=>log.readSession({...file,...bad},'life'));
    }
    for(const bad of [{shape:'bad'},{width:0},{opacity:2},{background:'url(bad)'},{primary:'#fff'},
      {visible:1},{gradient:'true'},{scale:NaN},{extra:1}]){
      assert.throws(()=>log.readSession({...file,grid:{...style,...bad}},'life'));
    }
  }
});

test('only a complete numeric color field can round-trip through the appearance file',()=>{
  const coord=readFileSync(new URL('../coordinates.js',import.meta.url),'utf8');
  const palette=runInNewContext(coord+'\n'+script.slice(0,script.indexOf('const experimentLog'))+'\noccPalette',{window:{}});
  const shader={source:'env + n/8',visible:true,low:'#204070',high:'#ffe8a0',opacity:.65};
  const style={...palette.preset(0),shader};
  assert.deepEqual(plain(palette.validate(style)),plain(style));
  for(const patch of [{opacity:1.1},{low:'red'},{high:'#fff'},{visible:1},{source:''},{source:'3+'},
    {source:'x'.repeat(513)},{source:'location.href'},{extra:true}]){
    assert.throws(()=>palette.validate({...style,shader:{...shader,...patch}}));
  }
});

test('maximum speed counts batches, cancels on pause and stops at the requested generation',()=>{
  let report,remaining,cancelled=0;
  const stream={label:['连续推演','Run'],delay:100,batch(n,accept){
    remaining=n;report=accept;return ()=>{cancelled++;};
  }};
  const {get,scheduled}=openWorkbench(stream,'life');
  const run=get('occ-run'),speed=get('occ-speed');
  assert.equal(speed.option.value,'max');
  speed.value='max';
  run.click();
  assert.equal(remaining,null);
  report(121,false);
  run.click();
  assert.equal(cancelled,1);
  stream.fast(8000n);
  assert.equal(remaining,8000n);
  report(8000,true);
  assert.equal(get('occ-total').textContent,'8,121');
  assert.equal(run['aria-pressed'],'false');
  assert.equal(cancelled,2);
  assert.equal(scheduled(),0);
});

test('workbench shortcuts preserve the simulation on view changes and pause exactly once',()=>{
  let position=0;
  const stream={label:['旋转','Rotate'],delay:100,step(){position++;},reset(){position=0;}};
  const {get,press,classes,scheduled}=openWorkbench(stream);
  press(' ');
  press(' ',{repeat:true});
  press('f');
  assert.ok(classes.has('occ-focus'));
  assert.equal(scheduled(),1);
  press('p');
  assert.ok(!classes.has('occ-focus')&&!classes.has('occ-fold'));
  press(' ');
  assert.equal(scheduled(),0);
  assert.equal(position,1);
  press('ArrowRight');
  assert.equal(get('occ-total').textContent,'2');
  press('r',{target:{closest:()=>true}});
  press('r',{ctrlKey:true});
  assert.equal(position,2);
  press('r');
  assert.equal(position,0);
  assert.equal(get('occ-total').textContent,'0');
});

test('history uses relative distances for an exact integer beyond the safe Number range',()=>{
  const max=2n**60n;
  let current=max,visible=true;
  const stream={label:['推演','Run'],history:()=>visible?{min:0n,current,max}:null,seek:n=>{current=n;}};
  const {get,press,classes}=openWorkbench(stream,'life');
  const track=get('occ-track'),input=get('occ-position');
  assert.equal(track.max,'512');
  assert.equal(input.value,String(max));
  press('ArrowLeft');
  assert.equal(current,max-1n);
  assert.equal(track.value,'511');
  track.value='3';
  track.oninput();
  assert.equal(current,max-509n);
  input.value='37';
  input.onkeydown({key:'Enter',preventDefault(){}});
  assert.equal(current,37n);
  assert.equal(track.value,'37');
  for(const invalid of ['3.2','-10',String(max+1n),'1e5','']){
    input.value=invalid;
    get('occ-jump').click();
    assert.match(get('occ-status').textContent,/whole number/);
    assert.equal(current,37n);
  }
  press('End');
  assert.equal(current,max);
  assert.equal(get('occ-status').textContent,'');
  visible=false;
  stream.refresh();
  press('ArrowLeft');
  assert.ok(get('occ-history').hidden&&!classes.has('occ-history'));
});

test('only own preset names in a demo URL may load initial conditions',()=>{
  let applied=0;
  const presets=Object.assign(Object.create({constructor(){applied++;}}),{glider(){applied++;}});
  openWorkbench(undefined,'life','&preset=glider',presets);
  const {get}=openWorkbench(undefined,'life','&preset=constructor',presets);
  assert.equal(applied,1);
  assert.match(get('occ-status').textContent,/Unknown pattern/);
});

for(const [lab,validator] of Object.entries(validators)){
  const source=read(lab+'-lab.html').match(/<script id="[\w-]+-model">([\s\S]*?)<\/script>/)[1];
  const code=source+'\n({model:'+models[lab]+',validate:'+validator+'})';
  const {model,validate}=runInNewContext(code,{Math,Float32Array,Uint8ClampedArray});
  const example=read('examples/'+lab+'.json');
  test(lab+' loads parameters from standalone setups and extracts only current settings from notebooks',()=>{
    const current=JSON.parse(example).current;
    assert.deepEqual(plain(log.setup(example,lab)),current);
    assert.deepEqual(plain(log.setup(JSON.stringify(current),lab)),current);
    assert.throws(()=>log.setup(example,'other'));
    assert.throws(()=>log.setup(JSON.stringify(current),'other'));
    assert.throws(()=>log.setup('{}',lab));
  });
  test(lab+' sample notebook is reproducible from parameters alone',()=>{
    const data=log.decode(example,lab,validate);
    const raw=log.encode(lab,data.current,data.trials,data.conclusion);
    assert.deepEqual(JSON.parse(raw),JSON.parse(example));
    const trials=plain(data.trials);
    if(lab==='life'){
      let cells=trials[0].seed;
      for(let n=0;n<4;n++)cells=model.next(cells);
      assert.deepEqual(plain(cells).sort(),trials[1].seed.slice().sort());
    }
    if(lab==='texture'){
      const scores=trials.map(({seed,channel,zoom,u,v})=>{
        const map=model.shade(model.sample(seed),channel);
        const target=model.shade(model.sample(seed,zoom,u,v),channel);
        return model.compare(model.bilinear(map,zoom,u,v),target).toFixed(2);
      });
      assert.deepEqual(scores,['9.21','7.41']);
    }
    if(lab==='noise'){
      assert.deepEqual(trials.map(({seed,scale})=>{
        const {A,B}=model.experiment(seed,scale);
        return [A.count,B.count];
      }),[[29,112],[101,112],[118,92]]);
    }
    if(lab==='timber') assert.deepEqual(trials.map(q=>model.measurePoint(q).band),[5,3]);
    if(lab==='ant') assert.deepEqual(trials.map(q=>Array.from(model.boards,b=>{
      model.seek(b,q.step);
      return [b.x,b.y,b.d];
    })),[[[3,14,3],[3,14,3]],[[3,13,2],[3,15,0]]]);
    if(lab==='sierpinski') assert.deepEqual(trials.map(q=>
      model.sampleChaos(q.seed,q.samples,q.ratio,q.depth).central),[78,0,0]);
    if(lab==='rules') assert.deepEqual(trials.map(q=>
      model.compare(q.rule,q.seed,q.limit).differences),[431,0,601]);
    if(lab==='polyhedra') assert.deepEqual(trials.map(q=>{
      const m=model.measure(q.shape,q.scale);
      return [m.V,m.E,m.F,m.dualE,Math.round(m.total)];
    }),[[8,12,6,12,720],[6,12,8,12,720],[20,30,12,30,720]]);
    if(lab==='golden') assert.deepEqual(trials.map(q=>{
      const m=model.compare(q);
      return [m.gap,m.within];
    }),[[0,true],[0.2,false],[0.2,true]]);
  });
  test(lab+' validates the whole notebook including the last run before replay',()=>{
    const original=JSON.parse(example);
    const bad={...original.current,seed:-1};
    for(const patch of [
      {version:'future'}, {lab:'wrong'}, {current:bad}, {trials:null},
      {trials:[...original.trials,bad]}, {trials:Array(log.limit+1).fill(original.current)},
      {conclusion:'x'.repeat(481)}, {conclusion:42}, {current:{...original.current,version:'future'}}
    ]) assert.throws(()=>log.decode(JSON.stringify({...original,...patch}),lab,validate));
    assert.throws(()=>log.decode('bad json',lab,validate));
    const userText='<img src=x> & 1 < 2';
    const valid=log.encode(lab,original.current,Array(log.limit).fill(original.current),userText);
    assert.equal(log.decode(valid,lab,validate).conclusion,userText);
  });
}

test('csvCell preserves numeric values while guarding formula-like strings and quoting delimiters',()=>{
  assert.equal(log.csvCell(null),'');
  assert.equal(log.csvCell(-0.051),'-0.051');
  assert.equal(log.csvCell('-12.5'),'-12.5');
  assert.equal(log.csvCell('=SUM(A1:A2)'),"'=SUM(A1:A2)");
  assert.equal(log.csvCell('+cmd|x'),"'+cmd|x");
  assert.equal(log.csvCell('@alert'),"'@alert");
  assert.equal(log.csvCell('a,"b"\nc'),'"a,""b""\nc"');
});
