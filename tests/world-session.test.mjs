import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {createContext,runInContext,runInNewContext} from 'node:vm';

const read=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');
const html=read('world-lab.html');
const plain=value=>JSON.parse(JSON.stringify(value));
const bridge=plain(runInNewContext([
  ...['coordinates','world-grid','world-space','world-habitat','world-timeline','universe-bridge'].map(f=>read(f+'.js')),
  'UniverseBridge.exportBiosphere(WorldTimeline.make(WorldSpace.make("square",13,39)))'
].join('\n')));

function lab(){
  const elements=new Map(),downloads=[],noop=()=>{},display={paint:noop};
  const node=()=>({
    dataset:{},style:{setProperty:noop},parentElement:{},children:[],options:[{},{}],value:'',
    setAttribute:noop,toggleAttribute:noop,removeAttribute:noop,addEventListener:noop,
    replaceChildren:noop,append:noop,closest:()=>({dataset:{},cells:[{},{},{},{}]}),
    querySelector:node,querySelectorAll:key=>key==='polyline'?[node(),node(),node()]:[]
  });
  function $(id){
    if(!elements.has(id))elements.set(id,node());
    return elements.get(id);
  }
  const tabs=Array.from(html.matchAll(/<button data-pane="(\w+)"/g),([,pane])=>({...node(),dataset:{pane}}));
  const select=pane=>tabs.find(tab=>tab.dataset.pane===pane).onclick();
  const ctx=createContext({
    structuredClone,URLSearchParams,Blob,location:{search:''},Option:class{},ResizeObserver:class{observe(){}},
    document:{readyState:'loading',currentScript:{dataset:{}},documentElement:{},getElementById:$,
      createElement:node,createElementNS:node,querySelectorAll:key=>key==='#sections [data-pane]'?tabs:[],addEventListener:noop}
  });
  ctx.window=ctx;
  for(const [,attrs,body] of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)){
    const file=attrs.match(/src="([^"]+)"/)?.[1];
    runInContext(file?read(file):body,ctx,{filename:file??'world-lab.html'});
    if(file==='world-view.js')runInContext('WorldView',ctx).create=()=>display;
  }
  const {experimentLog:log,occPalette}=runInContext('({experimentLog,occPalette})',ctx);
  log.download=blob=>downloads.push(blob);
  const session=ctx.occSession;
  const save=()=>plain(log.session('world',session.capture(),'','1',String(ctx.occStream.history().current),occPalette.preset(4)));
  const load=data=>session.restore(log.readSession(plain(data),'world').state);
  const importMap=data=>ctx.restoreSetup(log.setup(plain(data),'world'));
  function roundTrip(id){
    const data=save();
    assert.equal(data.version,'occ-session-1');
    $('turn-left').onclick();
    assert.doesNotThrow(()=>load(data),id);
    assert.deepEqual(save(),data,id);
    return data.state;
  }
  return {ctx,$,save,load,importMap,roundTrip,downloads,display,select,presets:ctx.occPresets};
}

test('rule comparison is a preview until applied and can undo back into a water scene',async()=>{
  const ids=Array.from(html.matchAll(/\bid="([\w-]+)"/g),m=>m[1]);
  assert.equal(new Set(ids).size,ids.length);
  const {$,save,presets,roundTrip,ctx}=lab();
  ctx.requestAnimationFrame=cb=>cb();
  const dialog=$('rules-panel');
  dialog.showModal=()=>{dialog.open=true;};
  dialog.close=()=>{dialog.open=false;dialog.onclose();};
  $('adj-seed').reportValidity=()=>true;
  for(const name of ['primer','seedling','knots']){
    presets[name]();
    const original=save();
    $('adj-open').onclick();
    assert.equal($('adj-results').hidden,true);
    $('adj-run').onclick();
    if(name==='primer'){
      assert.equal($('adj-step').value,15);
      $('adj-end').onclick();
      assert.match($('adj-a').textContent,/6 座/);
      assert.match($('adj-b').textContent,/3 座/);
      await $('adj-scan').onclick();
      assert.match($('adj-total').textContent,/增 9　平 1　减 2/);
      const pending=$('adj-scan').onclick();
      $('adj-target').value='2';
      $('adj-target').onchange();
      await pending;
      assert.equal($('adj-total').textContent,'');
      assert.doesNotMatch($('adj-question').textContent,/二层楼/);
    }
    $('adj-next').onclick();
    assert.equal($('adj-results').hidden,true);
    assert.deepEqual(save(),original);
    $('matrix-apply').onclick();
    const changed=roundTrip(name+' paired rules');
    assert.equal(changed.setup.seed,original.state.setup.seed+1);
    assert.equal(changed.setup.allowed[2],original.state.setup.allowed[2]^32);
    presets[name]();
    const current=save();
    $('adj-open').onclick();$('matrix-apply').onclick();
    $('undo').onclick();
    assert.deepEqual(save(),current);
  }
});

test('every world preset round-trips before and after a Biosphere bridge replaces its map',()=>{
  const {presets,roundTrip,importMap}=lab();
  assert.ok(Object.keys(presets).length>=41);
  for(const id of Object.keys(presets).sort()){
    presets[id]();
    roundTrip(id);
    importMap(bridge);
    const state=roundTrip(id+' after bridge');
    assert.equal(state.setup.seed,bridge.seed,id);
    assert.deepEqual(state.probe,{pane:'map',stops:[],cell:-1,pause:false},id);
  }
});

test('editing the same map keeps its watch, replacing the map clears an out-of-range watch',()=>{
  const {ctx,presets,roundTrip,importMap,$}=lab();
  presets.harbor();
  ctx.showPane('algorithm');
  ctx.watch(224);
  $('on-change').checked=true;
  $('on-change').onchange();
  $('apply-strategy').onclick();
  assert.deepEqual(roundTrip('edit').probe,{pane:'algorithm',stops:[],cell:224,pause:true});
  importMap(bridge);
  const state=roundTrip('smaller map');
  assert.equal(state.setup.size,11);
  assert.equal(state.probe.cell,-1);
});

test('rejected bridges and sessions leave the live map and both history directions intact',()=>{
  const {presets,save,load,importMap,$,display}=lab();
  presets.river();
  const before=save();
  presets.hops();
  const current=save();
  presets.knots();
  const after=save();
  $('undo').onclick();
  assert.throws(()=>importMap({...bridge,seed:-1}),/Invalid seed/);
  assert.deepEqual(save(),current);
  const invalid=plain(current);
  delete invalid.state.route;
  assert.throws(()=>load(invalid),/Missing route data/);
  assert.deepEqual(save(),current);
  const {paint}=display;
  display.paint=()=>{display.paint=paint;throw new Error('Paint failed');};
  assert.throws(()=>importMap(bridge),/Paint failed/);
  assert.deepEqual(save(),current);
  $('redo').onclick();
  assert.deepEqual(save(),after);
  $('undo').onclick();
  $('undo').onclick();
  assert.deepEqual(save(),before);
});

test('the World export button records the actual water tick',async()=>{
  const {ctx,$,presets,downloads}=lab();
  $('universe-link').onclick();
  assert.equal(JSON.parse(await downloads.shift().text()).tick,0);
  presets.river();
  for(const tick of [0,7]){
    for(let i=0;i<tick;i++)assert.ok(ctx.occStream.step());
    assert.equal(ctx.occStream.history().current,BigInt(tick));
    $('universe-link').onclick();
    const data=JSON.parse(await downloads.shift().text());
    assert.equal(data.version,'occ-bridge-1');
    assert.equal(data.tick,tick);
  }
});

test('a stale pane attribute cannot change the live route, its clock or its exported setup',()=>{
  const {ctx,presets,$,save,roundTrip}=lab();
  presets.hops();
  assert.ok(ctx.occStream.seek(3n));
  const before=save(), setup=plain(ctx.readSetup()), step=ctx.occStream.history().current;
  $('controls').dataset.pane='map';
  assert.deepEqual(save(),before);
  assert.deepEqual(plain(ctx.readSetup()),setup);
  assert.ok(ctx.occStream.step());
  assert.equal(ctx.occStream.history().current,step+1n);
  assert.equal(roundTrip('route').probe.pane,'route');
  assert.equal($('controls').dataset.pane,'route');
});

test('plant breakpoints depend on explicit changes and survive a failed bridge and undo',()=>{
  const {ctx,presets,$,save,importMap,roundTrip,display,select}=lab();
  presets.seedling();
  const box=$('eco-stop');
  box.checked=true;
  assert.equal(save().state.pausePlants,false);
  box.onchange();
  box.checked=false;
  assert.equal(save().state.pausePlants,true);
  let paused=false;
  ctx.occStream.pause=()=>{paused=true;};
  for(let i=0;i<96&&!paused;i++)assert.ok(ctx.occStream.step());
  assert.equal(paused,true);
  const {paint}=display;
  display.paint=()=>{display.paint=paint;throw new Error('Paint failed');};
  assert.throws(()=>importMap(bridge),/Paint failed/);
  assert.equal(box.checked,true);
  select('flow');
  assert.equal(roundTrip('retained plants').pausePlants,true);
  presets.hops();
  assert.equal(box.checked,false);
  $('undo').onclick();
  assert.equal(box.checked,true);
  select('eco');
  box.checked=false;
  box.onchange();
  assert.equal(save().state.pausePlants,false);
});

test('tabs preserve inactive networks but the active pane requires its own data',()=>{
  const {ctx,select,presets,save,roundTrip,load}=lab();
  presets.harbor();
  const map=save();
  for(const pane of ['flow','eco','route','network']){
    assert.throws(()=>ctx.showPane(pane));
    assert.deepEqual(save(),map);
    select(pane);
    assert.equal(roundTrip(pane).probe.pane,pane);
    presets.harbor();
  }
  presets.knots();
  for(const pane of ['map','flow','route','network']){
    select(pane);
    const state=roundTrip(pane);
    assert.equal(state.probe.pane,pane);
    assert.ok(state.network&&state.river);
    assert.equal('route' in state,pane==='route');
  }
  const before=save();
  for(const pane of ['flow','eco','route','network']){
    const broken=plain(before);
    broken.state.probe.pane=pane;
    delete broken.state.network;
    delete broken.state.river;
    assert.throws(()=>load(broken));
    assert.deepEqual(save(),before);
  }
  presets.hops();
  const stray=save();
  stray.state.probe.pane='flow';
  assert.throws(()=>load(stray),/Unexpected route data/);
  presets.courtyard();
  const hidden=save();
  hidden.state.probe.pane='map';
  hidden.state.comparison=[];
  assert.throws(()=>load(hidden),/Missing comparison setup/);
});

test('a failed bridge preserves an inactive route even though it is omitted from the saved map',()=>{
  const {ctx,select,presets,save,display,importMap}=lab();
  presets.hops();
  assert.ok(ctx.occStream.seek(3n));
  const route=save().state.route;
  select('map');
  assert.equal('route' in save().state,false);
  const {paint}=display;
  display.paint=()=>{display.paint=paint;throw new Error('Paint failed');};
  assert.throws(()=>importMap(bridge),/Paint failed/);
  select('route');
  assert.deepEqual(save().state.route,route);
});

test('a paint failure during a session or setup load preserves the current scene and both history directions',()=>{
  for(const kind of ['session','setup']){
    const {ctx,presets,save,load,importMap,$,display}=lab();
    presets.knots();
    const before=save(),setup=plain(ctx.readSetup());
    presets.seedling();
    const current=save();
    presets.hops();
    const after=save();
    $('undo').onclick();
    const interruptions=[];
    ctx.occStream.pause=()=>interruptions.push('pause');
    ctx.occStream.invalidate=()=>interruptions.push('invalidate');
    ctx.occStream.restoreCount=()=>interruptions.push('count');
    const {paint}=display;
    display.paint=()=>{display.paint=paint;throw new Error('Paint failed');};
    assert.throws(()=>kind==='session'?load(before):importMap(setup),/Paint failed/);
    assert.deepEqual(interruptions,[],kind);
    assert.deepEqual(save(),current,kind);
    $('redo').onclick();
    assert.deepEqual(save(),after,kind);
    $('undo').onclick();
    $('undo').onclick();
    assert.deepEqual(save(),before,kind);
  }
});
