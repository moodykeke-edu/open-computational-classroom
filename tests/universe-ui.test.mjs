import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import vm from "node:vm";

function lab(clock=performance,gpu=null,scheduler={}){
  const noop=()=>{},elements={},jobs=[],downloads=[],capt={};
  const ctx=new Proxy({
    createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),measureText:()=>({width:1}),
    putImageData(image){this.image=image;}
  },{get:(o,key)=>o[key]||noop});
  function element(id){
    return {
      id,value:"",width:12,height:8,tagName:id,children:[],dataset:{},style:{},getContext:()=>ctx,toDataURL:()=>"data:image/webp;base64,AA==",
      replaceChildren(...xs){
        this.children=xs;
        if(!xs.find(x=>x.value===this.value))this.value=xs[0]?.value||'';
      },
      setAttribute:noop,toggleAttribute:noop,removeAttribute:noop,setPointerCapture:noop,
      querySelectorAll:()=>[],querySelector:()=>null,append(...xs){this.children.push(...xs);},
      appendChild(x){this.children.push(x);},addEventListener:noop,
      getBoundingClientRect:()=>({width:100,height:100,left:0,top:0})
    };
  }
  const $=id=>elements[id]??=element(id);
  const c=vm.createContext({
    console,Math,Number,Array,Object,Float32Array,Uint16Array,Int32Array,URLSearchParams,
    location:{search:"",hash:""},URL,Blob,performance:clock,
    requestAnimationFrame:f=>jobs.push(f),cancelAnimationFrame:noop,
    ResizeObserver:class{observe(){}},setTimeout:noop,clearTimeout:noop,...scheduler,
    Option:class{constructor(k,v){this.value=v;}},
    document:{getElementById:$,createElement:element,documentElement:{},querySelectorAll:()=>[],addEventListener:noop},
    experimentLog:{download:(blob,name)=>downloads.push({blob,name})}
  });
  c.window=c;
  const use=file=>vm.runInContext(readFileSync(new URL('../'+file+'.js',import.meta.url),'utf8'),c,{filename:file+'.js'});
  for(const file of ['coordinates','universe-space','universe-arena','universe-shader','universe-atlas',
    'universe-session','universe-bridge','universe-atlas-ui','universe-bridge-ui','universe-information','universe-parallel'])use(file);
  const A=c.UniverseArena,At=c.UniverseAtlas,s=c.UniverseShader,createShader=s.create;
  s.create=canvas=>({
    gpuAvailable:Boolean(gpu),upload:noop,render(st){capt[canvas.id]=st;},renderVoxel(st){capt[canvas.id]=st;},clearBg:noop,
    ...gpu?.(canvas.id,A)
  });
  s.drawOverlay=noop;s.drawVoxelOverlay=noop;s.renderSphere=()=>[];
  const click=id=>$(id).onclick();
  const save=async()=>{
    const n=downloads.length;
    click('save-json');assert.equal(downloads.length,n+1);
    return JSON.parse(await downloads.at(-1).blob.text());
  };
  const run=()=>{while(jobs.length)jobs.shift()();};
  const load=async data=>{
    $('file-in').files=[new Blob([JSON.stringify(data)])];
    $('file-in').onchange();
    do{await new Promise(r=>setImmediate(r));run();await Promise.resolve();}while(jobs.length);
  };
  $('atlas-seeds').value=readFileSync(new URL('../universe.html',import.meta.url),'utf8').match(/id="atlas-seeds"[^>]*value="([^"]*)"/)[1];
  use('universe');
  return {A,At,$,click,save,load,run,frame:()=>jobs.shift()(),capt,downloads,createShader,session:c.UniverseSession,bridge:c.UniverseBridge};
}

function gpuLab(){
  const device={reads:0,fields:{},fault:null};
  const page=lab({now:()=>0},(id,A)=>({
    upload(state){device.beforeUpload?.(id);device.fields[id]=A.clone(state);},
    stepGPU(steps,recipe,tick){
      device.beforeStep?.(id);
      assert.equal(tick,device.fields[id].tick);
      for(let i=0;i<steps;i++)device.fields[id]=A.step(device.fields[id],recipe);
    },
    readback(){
      device.reads++;
      const rgba=A.packRGBA(device.fields[id]);
      return device.fault?.id===id?device.fault.read(rgba):rgba;
    }
  }));
  page.$("size").value="16";page.click("apply-space");
  return {...page,device};
}

test("coral inquiry starts only after a prediction, replays its pair and can undo back to the original experiment",async()=>{
  const {$,click,save,load,capt}=lab(performance,null,{location:{search:"?inquiry=1&model=planet&topology=icosphere&lens=ink&lang=en",hash:""}});
  assert.equal($("inquiry-panel").open,true);
  assert.match($("inquiry-title").textContent,/diffusion/);
  click("step1");
  const before=await save();
  assert.equal(before.recipeA.topology,"icosphere");
  assert.equal($("inquiry-run").disabled,true);
  click("inquiry-run");
  assert.deepEqual(await save(),before);
  click("inquiry-more");click("inquiry-run");
  const trial=await save();
  assert.equal(trial.steps,24);assert.equal(trial.view.lens,"ink");
  assert.deepEqual(trial.recipeA,{...trial.recipeB,rules:{}});
  assert.equal(trial.recipeB.rules.v,$("rule-v").value);
  const probe=trial.view.probe;
  assert.notEqual(capt["gl-a"].channels[1][probe]>=.2,capt["gl-b"].channels[1][probe]>=.2);
  assert.match($("inquiry-result").textContent,/A 34 · B 62 · Δ \+28/);
  assert.match($("inquiry-result").textContent,/Counts first differ at step 1\./);
  $("inquiry-cutoff").value="0.1";$("inquiry-cutoff").onchange();
  const counts=["gl-a","gl-b"].map(id=>capt[id].channels[1].filter(v=>v>=.1).length);
  assert.deepEqual(counts,[75,62]);
  assert.ok($("inquiry-frame").textContent.includes("A "+counts[0]+" · B "+counts[1]));
  assert.deepEqual(await save(),trial);
  $("inquiry-cutoff").value="0.2";$("inquiry-cutoff").onchange();
  assert.equal($("inquiry-frame").hidden,true);
  click("lang");
  assert.match($("inquiry-result").textContent,/预测「更多」，实测「更多」/);
  assert.equal($("timeline").max,"24");
  $("timeline").value="0";$("timeline").oninput();
  assert.equal($("inquiry-frame").hidden,false);
  assert.match($("inquiry-frame").textContent,/当前第 0 步 · A 62 · B 62 格/);
  assert.deepEqual(capt["gl-a"].channels,capt["gl-b"].channels);
  assert.notEqual(capt["gl-a"].channels[1],capt["gl-b"].channels[1]);
  click("inquiry-undo");
  assert.deepEqual(await save(),before);
  assert.equal($("inquiry-result").textContent,"");
  await load(trial);
  assert.deepEqual((await save()).expected,trial.expected);
});

test("coral inquiry changes only B's native V rule and always restarts from the same seed",async()=>{
  const {$,click,capt,save}=lab();
  assert.ok(!$("inquiry-panel").open);
  let baseline;
  for(const [rule,n] of [["same",34],["half",95],["double",0],["off",62],["custom",1024]]){
    click("inquiry-less");
    $("inquiry-rule").value=rule;$("inquiry-rule").onchange();
    assert.equal($("inquiry-run").disabled,true);
    if(rule==="custom"){
      assert.match($("inquiry-formula").value,/lapV/);
      click("inquiry-equal");
      $("inquiry-formula").value="v*0+0.25";$("inquiry-formula").oninput();
      assert.equal($("inquiry-run").disabled,true);
    }
    click("inquiry-equal");click("inquiry-run");
    const saved=await save();
    baseline??=saved.expected[0];
    assert.deepEqual(saved.expected[0],baseline);
    assert.equal(capt["gl-b"].channels[1].filter(x=>x>=.2).length,n);
    assert.ok($("inquiry-result").textContent.includes("A 34 · B "+n+" ·"));
    if(rule==="same")assert.deepEqual(capt["gl-a"].channels,capt["gl-b"].channels);
    else assert.notDeepEqual(capt["gl-a"].channels,capt["gl-b"].channels);
  }
});

test("invalid inquiry formulas leave the running experiment, timeline and undo history intact",async()=>{
  const {$,click,save,frame}=lab({now:()=>0});
  const original=await save();
  click("step1");const before=await save();
  $("inquiry-rule").value="custom";$("inquiry-rule").onchange();
  click("run");
  for(const source of ["","v + typo","1/(12-t)"]){
    $("inquiry-formula").value=source;$("inquiry-formula").oninput();
    click("inquiry-less");click("inquiry-run");
    assert.match($("inquiry-result").textContent,/未应用/);
    assert.equal($("timeline").max,"1");
    assert.match($("run").textContent,/暂停/);
  }
  frame();click("run");
  assert.equal($("clock").textContent,"t 2");
  $("timeline").value="1";$("timeline").oninput();
  assert.deepEqual(await save(),before);
  click("undo");assert.deepEqual(await save(),original);
});

test("slow frames keep a single pause action across language changes, waits and restarts",()=>{
  let now=0;
  const frames=[],waits=[],cancelled=[];
  const {$,click}=lab({now:()=>now+=80},null,{
    requestAnimationFrame:f=>frames.push(f)-1,cancelAnimationFrame:id=>cancelled.push(["frame",id]),
    setTimeout:(f,ms)=>waits.push({f,ms})-1,clearTimeout:id=>cancelled.push(["wait",id])
  });
  click("run");click("lang");
  assert.match($("run").textContent,/Pause/);
  click("run");click("run");
  assert.deepEqual(cancelled,[["frame",0]]);
  frames[0]();
  assert.equal($("clock").textContent,"t 0");
  frames[1]();
  assert.equal(waits[0].ms,50);
  click("lang");
  assert.match($("run").textContent,/暂停/);
  assert.match($("fx-note").textContent,/慢帧/);
  click("run");
  assert.deepEqual(cancelled.at(-1),["wait",0]);
  assert.match($("run").textContent,/运行/);
  assert.doesNotMatch($("fx-note").textContent,/慢帧/);
  click("run");waits[0].f();
  assert.equal(frames.length,3);
  frames[2]();waits[1].f();frames[3]();click("run");
  assert.equal($("clock").textContent,"t 3");
  assert.equal($("timeline").max,"2");
});

test("a new run takes ownership before its first frame even if an older file finishes reading",async()=>{
  const {$,click,save,frame}=lab({now:()=>0});
  const old=await save();
  click("step1");
  let resolve;
  $("file-in").files=[{size:32,text:()=>new Promise(f=>{resolve=f;})}];
  $("file-in").onchange();
  click("run");
  resolve(JSON.stringify(old));
  await new Promise(r=>setImmediate(r));
  assert.equal($("clock").textContent,"t 1");
  frame();click("run");
  assert.equal((await save()).steps,2);
});

test("only the latest rejected file can resume an interrupted experiment without replacing its data",async()=>{
  let next;
  const {$,click}=lab({now:()=>0},null,{
    requestAnimationFrame:f=>{next=f;return 1;},cancelAnimationFrame:()=>{next=null;}
  });
  const frame=()=>{const f=next;next=null;f();};
  click("run");frame();
  const reads=[];
  for(let i=0;i<2;i++){
    $("file-in").files=[{size:2,text:()=>new Promise(resolve=>reads.push(resolve))}];
    $("file-in").onchange();
  }
  reads[0]("{}");
  await new Promise(r=>setImmediate(r));
  assert.equal(next,null);
  reads[1]("{}");
  await new Promise(r=>setImmediate(r));
  assert.match($("status").textContent,/原现场保留/);
  assert.match($("run").textContent,/暂停/);
  assert.equal($("clock").textContent,"t 1");
  frame();click("run");
  assert.equal($("clock").textContent,"t 2");
  assert.equal(next,null);
});

test("a CPU rule error stops scheduling, then a corrected rule starts one fresh loop",()=>{
  const frames=[];
  const {$,click}=lab({now:()=>0},null,{requestAnimationFrame:f=>frames.push(f)});
  $("rule-u").value="1/(1-t)";click("apply-rules");
  click("run");frames[0]();frames[1]();
  assert.equal(frames.length,2);
  assert.equal($("clock").textContent,"t 1");
  assert.equal($("timeline").max,"1");
  assert.match($("run").textContent,/运行/);
  assert.match($("status").textContent,/推演失败/);
  $("rule-u").value="0.3";click("apply-rules");
  click("run");frames[1]();frames[2]();click("run");
  assert.equal($("clock").textContent,"t 2");
  assert.equal($("timeline").max,"2");
});

test("a bad pending GPU pair aborts its dependent command before mutation or export",async()=>{
  for(const action of ["step1","save-json","save-csv","save-exhibit","save-png","bridge-save",
    "reset","undo","sync-ab","apply-space","atlas-run","verify-webgpu"]){
    const {$,click,device,frame,downloads,save}=gpuLab();
    click("step1");
    const original=await save();
    click("run");frame();
    device.fault={id:"gl-b",read:()=>{device.fault=null;return null;}};
    await click(action);
    assert.match($("status").textContent,/推演失败/,action);
    assert.match($("run").textContent,/运行/,action);
    assert.equal($("clock").textContent,"t 1",action);
    assert.equal($("timeline").max,"1",action);
    assert.equal(downloads.length,1,action);
    assert.deepEqual(await save(),original,action);
    click("step1");
    assert.equal((await save()).steps,2,action);
  }
});

test("WebGL without float targets falls back to a drawable canvas for grids and selected voxel slices",()=>{
  const {createShader}=lab();
  for(const supportsGL of [true,false]){
    const gl={getExtension:()=>null,getParameter:()=>128};
    const colors=[];
    const ctx={
      createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
      clearRect(){},drawImage(source){colors.push(Array.from(source.getContext("2d").image.data));}
    };
    const rect=()=>({width:24,height:24});
    const fresh={getBoundingClientRect:rect,getContext:type=>type==="2d"?ctx:null};
    const canvas={getBoundingClientRect:rect,cloneNode:()=>fresh,
      getContext:type=>type==="webgl2"?(supportsGL?gl:null):(supportsGL?null:ctx),
      replaceWith(next){assert.equal(next,fresh);}};
    const shader=createShader(canvas);
    assert.equal(shader.gpuAvailable,false);
    assert.equal(shader.caps.webgl2,supportsGL);
    const options={channel:0,min:0,max:1,lens:"grid",palette:"lagoon"};
    const row=[0,1,0,1];
    shader.render({size:2,channels:[row]},options);
    shader.renderVoxel({size:2,channels:[[1,1,1,1,...row]]},{...options,slice:1});
    assert.equal(colors.length,2);
    assert.equal(colors[0][3],255);
    assert.notDeepEqual(colors[0].slice(0,4),colors[0].slice(4,8));
    assert.deepEqual(colors[1],colors[0]);
  }
});

test("both sides need floating point targets before offering GPU simulation",()=>{
  for(const missing of ["gl-a","gl-b"]){
    const {$,click}=lab(performance,id=>({gpuAvailable:id!==missing}));
    assert.deepEqual(Array.from($("backend").children,o=>o.value),["cpu"]);
    click("lang");click("step1");
    assert.deepEqual(Array.from($("backend").children,o=>o.value),["cpu"]);
    assert.equal($("clock").textContent,"t 1");
  }
});

test("GPU readback distinguishes unwritten pixels and a lost WebGL context from a valid zero field",()=>{
  const {A,createShader}=lab();
  const noop=()=>{};
  const gl={
    getExtension:()=>true,getParameter:()=>16,isContextLost:()=>false,
    createTexture:()=>({}),bindTexture:noop,texParameteri:noop,texImage2D:noop,texSubImage2D:noop,
    createFramebuffer:()=>({}),bindFramebuffer:noop,framebufferTexture2D:noop,
    FRAMEBUFFER_COMPLETE:1,checkFramebufferStatus:()=>1,readPixels:noop
  };
  const shader=createShader({getContext:()=>gl});
  shader.upload(A.start(A.defaultRecipe("coral",16)));
  assert.throws(()=>shader.readback(),/readback/);
  gl.readPixels=(...args)=>args.at(-1).fill(0);
  assert.deepEqual(shader.readback(),new Float32Array(16*16*4));
  gl.isContextLost=()=>true;
  assert.throws(()=>shader.readback(),/context lost/);
});

test("GPU readback rejects either bad field before changing the pair, clock, replay log or undo",async()=>{
  const {$,click,save,device,capt}=gpuLab();
  click("tool-paint");
  $("gl-b").onpointerdown({button:0,clientX:5,clientY:5,pointerId:1});$("gl-b").onpointerup({});
  const original=await save();
  assert.equal(original.actions[0].kind,"paint");
  for(const [id,read] of [
    ["gl-b",rgba=>{rgba[1]=NaN;return rgba;}],["gl-a",()=>null],
    ["gl-b",rgba=>rgba.subarray(4)],["gl-a",()=>{throw new Error("readback failed");}]
  ]){
    device.fault={id,read};
    click("step1");
    assert.match($("status").textContent,/推演失败/);
    assert.equal($("clock").textContent,"t 0");assert.equal($("timeline").max,"0");
    assert.equal(capt["gl-a"].tick,0);assert.equal(capt["gl-b"].tick,0);
    for(const side of ["gl-a","gl-b"])assert.deepEqual(device.fields[side],capt[side]);
    assert.deepEqual(await save(),original);
  }
  click("undo");assert.equal((await save()).actions.length,0);
});

test("GPU batches commit together at the third frame and recover the last good pair on failure",async()=>{
  const {$,click,frame,device,save,load,A,At}=gpuLab();
  click("run");frame();frame();
  assert.equal(device.reads,0);
  frame();assert.equal(device.reads,2);assert.equal($("clock").textContent,"t 12");
  const expected=["gl-a","gl-b"].map(id=>A.clone(device.fields[id]));
  device.fault={id:"gl-b",read:()=>null};
  frame();frame();frame();
  assert.match($("status").textContent,/推演失败/);assert.match($("run").textContent,/运行/);
  assert.equal($("clock").textContent,"t 12");assert.equal($("timeline").max,"1");
  device.fault=null;
  const saved=await save();
  assert.equal(saved.steps,12);
  assert.deepEqual(saved.expected,JSON.parse(JSON.stringify(expected.map(At.serializeState))));
  click("reset");await load(saved);assert.deepEqual(await save(),saved);
  click("step1");assert.equal((await save()).steps,13);
});

test("GPU pause flushes pending steps once and discards the entire batch on a bad read",async()=>{
  for(const fail of [true,false]){
    const {$,click,frame,device,save}=gpuLab();
    const before=await save();
    if(fail)device.fault={id:"gl-b",read:rgba=>{rgba[2]=Infinity;return rgba;}};
    click("run");frame();frame();click("run");
    assert.equal(device.reads,2);
    assert.equal($("timeline").max,fail?"0":"1");
    if(fail){
      assert.match($("status").textContent,/推演失败/);
      assert.deepEqual(await save(),before);
    }else assert.equal((await save()).steps,8);
  }
});

test("GPU draw failure during a pending batch keeps the last session even if the device rejects recovery",async()=>{
  const {$,click,frame,device,save}=gpuLab();
  click("step1");const original=await save();
  click("run");frame();
  device.beforeStep=id=>{if(id==="gl-b")throw new Error("B draw failed");};
  device.beforeUpload=()=>{throw new Error("device lost");};
  frame();
  assert.match($("run").textContent,/运行/);
  assert.match($("status").textContent,/B draw failed/);
  assert.equal($("timeline").max,"1");assert.equal($("clock").textContent,"t 1");
  assert.deepEqual(await save(),original);
  device.beforeStep=device.beforeUpload=null;
  click("step1");assert.equal((await save()).steps,2);
});

test("field preview is discarded after a channel change or session replacement",async()=>{
  const {$,click,save,load}=lab();
  const start=await save();
  $("webgpu-steps").value="1";$("webgpu-size").value="same";$("webgpu-compare").checked=true;
  click("step1");
  const before=await save();
  await click("verify-webgpu");
  assert.equal($("webgpu-image").hidden,false);
  assert.match($("webgpu-report").textContent,/CPU/);
  assert.deepEqual(await save(),before);
  $("channel").value="2";$("channel").onchange();
  assert.equal($("webgpu-image").hidden,true);
  await click("verify-webgpu");
  assert.equal($("webgpu-image").hidden,false);
  await load(start);
  assert.equal($("webgpu-image").hidden,true);
  assert.equal($("webgpu-report").textContent,"");
});

test('a saved Universe experiment replays paint, mid-run formulas and a branch', async()=>{
  const {A,$,click,save,load,capt}=lab();
  click('step24');click('tool-paint');
  $('gl-b').onpointerdown({button:0,clientX:7,clientY:7,pointerId:1});$('gl-b').onpointerup({});
  $('rule-u').value='0.1';click('apply-rules');click('step1');
  const expected=A.clone(capt['gl-b']),data=await save();
  click('reset');await load(data);
  assert.deepEqual(capt['gl-b'].channels,expected.channels);
  assert.equal((await save()).steps,25);
  $('timeline').value='0';$('timeline').oninput();
  assert.equal($('rule-u').value,'');
  click('step1');assert.equal((await save()).steps,1);
});

test('invalid ordinary and study imports leave the whole experiment intact',async()=>{
  const {A,At,$,click,save,load,capt}=lab();
  click('step24');
  const prior=await save(),broken=structuredClone(prior);
  broken.steps=4;broken.view.curve='x+';
  await load(broken);assert.deepEqual(await save(),prior);
  const a=A.defaultRecipe('coral',16,40),b=A.defaultRecipe('coral',16,40,true);
  const plan=At.prepare(a,b,{...At.defaultAxes("coral",3),steps:4,channel:1,seeds:[40]});
  const study=At.pack(plan,Array.from(At.run(plan),r=>r.row).filter(Boolean));
  await load({...study,csv:study.csv+'mismatch'});
  assert.deepEqual(await save(),prior);
  await load(study);
  assert.match($('status').textContent,/复验通过/);
  assert.equal(capt['gl-b'].size,64);
});

test('A and B fail as a pair and the difference label measures absolute difference',async()=>{
  const {$,click,capt}=lab();
  $('rule-u').value='1/(1-t)';click('apply-rules');click('step1');click('step1');click('step1');
  $('rule-u').value='0.3';click('apply-rules');click('step1');
  assert.equal(capt['gl-b'].tick,2);assert.equal(capt['gl-a'].tick,2);
  click('sync-ab');click('diff-btn');
  assert.match($('cap-b').textContent,/μ 0\.0000/);
});

test('long experiments produced by this version reopen and default phase scan runs',async()=>{
  const {$,click,save,load,run}=lab();
  click('tab-atlas');click('atlas-run');run();
  assert.match($('status').textContent,/25 格/);
  $('size').value='16';$('boundary').value='torus';$('seed').value='42';click('apply-space');
  for(let i=0;i<84;i++)click('step24');
  const data=await save();click('reset');await load(data);
  assert.equal((await save()).steps,2016);
});

test('rule practice compares descendants without editing the parent and reproduces the selected recipe',async()=>{
  const {$,click,run,save,load}=lab();
  $('model').value='custom';$('model').onchange();
  $('rule-u').value='u + 0.1 * lapU';click('apply-rules');
  const parent=await save();
  $('practice-seed').value='45';$('practice-steps').value='4';
  click('practice-run');run();
  assert.deepEqual(await save(),parent);
  const buttons=$('practice-results').children.filter(el=>el.tagName==='button');
  assert.equal(buttons.length,2);buttons[0].onclick();
  assert.equal($('rule-u').value,parent.recipeA.rules.u);
  click('step1');
  const chosen=await save();
  assert.notDeepEqual(chosen.recipeB,parent.recipeB);
  click('reset');await load(chosen);
  assert.deepEqual(await save(),chosen);
});

function completePopulation(iterator){
  let result=iterator.next();
  while(!result.done)result=iterator.next();
  return result.value;
}

test('lineage compares matched siblings from a common field and verifies all three spaces',()=>{
  const {A,At}=lab();
  const options={seed:95,steps:3,generations:4,goal:"diverse",pressure:100};
  for(const [topology,size] of [["grid",16],["icosphere",1],["voxel",8]]){
    const a=A.defaultRecipe("custom",size,17,false,topology),b=A.defaultRecipe("custom",size,17,true,topology);
    a.rules={u:"u",v:"v"};b.rules={u:"u",v:"v"};
    const start=A.step(A.start(b),b),before=At.serializeState(start);
    const result=completePopulation(At.population(start,a,b,options));
    assert.deepEqual(At.serializeState(start),before);
    assert.equal(result.origin.tick,1);
    assert.equal(result.rounds.length,4);
    let previous=["A","B"],widest=0;
    for(const round of result.rounds){
      assert.deepEqual([...round.parents],previous);
      assert.equal(round.gap,round.spread);
      assert.ok(round.gap>=widest);
      widest=round.gap;
      previous=[...round.selected];
      assert.equal(round.offspring.length,4);
      for(const offset of [0,2]){
        const c=round.offspring[offset],m=round.offspring[offset+1];
        assert.deepEqual(c.parents,m.parents);
        assert.deepEqual(c.recipe.params,m.recipe.params);
        const field=m.mutation.field.toLowerCase(),other=field==="u"?"v":"u";
        assert.equal(c.recipe.rules[other],m.recipe.rules[other]);
        assert.notEqual(c.recipe.rules[field],m.recipe.rules[field]);
        let left=start,right=start;
        for(let k=0;k<options.steps;k++){
          left=A.step(left,c.recipe);right=A.step(right,m.recipe);
        }
        let delta=0;
        for(let i=0;i<start.count;i++)delta+=Math.abs(left.channels[0][i]-right.channels[0][i])+
          Math.abs(left.channels[1][i]-right.channels[1][i]);
        assert.equal(m.pairedError,delta/(2*start.count));
      }
    }
    assert.ok(widest>0);
    const data=JSON.parse(JSON.stringify(At.packPopulation(result)));
    assert.deepEqual(completePopulation(At.replayPopulation(data)).rounds,result.rounds);
    data.rounds[1].selected[0]="changed";
    assert.throws(()=>completePopulation(At.replayPopulation(data)),/mismatch/);
  }
});

test('selection pressure, stable ranking, seeded drift and population work limits are explicit',()=>{
  const {A,At}=lab(),a=A.defaultRecipe("custom",16,17),b=A.defaultRecipe("custom",16,17,true),state=A.start(b);
  const options={seed:42,steps:4,generations:5,goal:"stable",pressure:100};
  const simulate=changes=>completePopulation(At.population(state,a,b,{...options,...changes}));
  const stable=simulate({}),members=new Map(stable.founders.map(m=>[m.id,m]));
  for(const round of stable.rounds){
    assert.ok(round.guided);
    for(const row of round.offspring)members.set(row.id,row);
    const available=[...round.parents.map(id=>members.get(id)),...round.offspring].map(x=>x.change).sort((a,b)=>a-b);
    assert.deepEqual([...round.selected].map(id=>members.get(id).change).sort((a,b)=>a-b),available.slice(0,2));
  }
  const drift=simulate({pressure:0});
  assert.ok(drift.rounds.every(r=>!r.guided));
  assert.deepEqual(simulate({pressure:0}).rounds,drift.rounds);
  assert.notDeepEqual(simulate({pressure:0,seed:43}).rounds,drift.rounds);
  assert.notDeepEqual(drift.rounds.map(r=>r.selected),stable.rounds.map(r=>r.selected));
  const pkg=JSON.parse(JSON.stringify(At.packPopulation(drift)));
  pkg.final[0].channels[0][0]+=.01;
  assert.throws(()=>completePopulation(At.replayPopulation(pkg)),/mismatch/);
  for(const options of [{steps:0},{generations:33},{pressure:101},{goal:"unknown"},{seed:NaN}]){
    assert.throws(()=>simulate(options));
  }
  const large=A.defaultRecipe("custom",256,42);
  assert.throws(()=>At.population(A.start(large),large,large,{...options,steps:64}).next(),/budget/);
  assert.throws(()=>At.population(state,a,{...b,boundary:"clamp"},options).next(),/Mismatched/);
});

test('two niches assign distinct members by the best two means with a rotating demand on every topology',()=>{
  const {A,At}=lab();
  for(const [topology,size] of [["grid",16],["icosphere",1],["voxel",8]]){
    const a=A.defaultRecipe("custom",size,42,false,topology),b=A.defaultRecipe("custom",size,42,true,topology);
    const start=A.start(b),before=At.serializeState(start);
    const options={seed:11,steps:2,generations:4,goal:"seasons",pressure:100,variation:"wiring"};
    const result=completePopulation(At.population(start,a,b,options));
    assert.deepEqual(before,At.serializeState(start));
    const all=new Map(result.founders.map(row=>[row.id,row]));
    for(const round of result.rounds){
      const {field,low,high,score,best}=round.assignment;
      assert.equal(field,round.generation%2?"U":"V");
      assert.notEqual(low,high);
      assert.deepEqual([low,high].sort(),[...round.selected].sort());
      const pool=round.parents.map(id=>all.get(id)).concat(round.offspring);
      for(const row of pool){
        all.set(row.id,row);
        for(const w of [0,1]){
          let trial=A.clone(start);trial.channels[2].fill(w);
          for(let i=0;i<options.steps;i++)trial=A.step(trial,row.recipe);
          assert.equal(row.niches[w].U,A.stats(trial,0).mean);
          assert.equal(row.niches[w].V,A.stats(trial,1).mean);
        }
      }
      const total=(l,h)=>l.niches[0][field]+h.niches[1][field];
      assert.equal(score,total(all.get(low),all.get(high)));
      assert.equal(best,score);
      assert.equal(score,Math.max(...pool.flatMap(l=>pool.filter(h=>h!==l).map(h=>total(l,h)))));
    }
    const data=JSON.parse(JSON.stringify(At.packPopulation(result)));
    assert.deepEqual(completePopulation(At.replayPopulation(data)).rounds,result.rounds);
    data.rounds[0].offspring[0].niches[1].V+=.01;
    assert.throws(()=>completePopulation(At.replayPopulation(data)),/mismatch/);
  }
});

test('heritable link edits stay bounded, preserve paired controls and cannot exceed the work budget',()=>{
  const {A,At}=lab(),a=A.defaultRecipe("custom",16,42),b=A.defaultRecipe("custom",16,42,true);
  const start=A.start(b),options={seed:42,steps:1,generations:32,goal:"niches",pressure:0,variation:"wiring"};
  const run=changes=>completePopulation(At.population(start,a,b,{...options,...changes}));
  const result=run({}),reference=run({goal:"diverse",variation:"diffusion"});
  const all=new Map(result.founders.map(row=>[row.id,row]));
  let inherited=0,removed=0;
  for(const [i,round] of result.rounds.entries()){
    assert.equal(round.assignment.field,"U");
    assert.equal(round.guided,false);
    assert.deepEqual(round.selected,reference.rounds[i].selected);
    assert.equal(reference.rounds[i].assignment,undefined);
    for(const offset of [0,2]){
      const control=round.offspring[offset],child=round.offspring[offset+1];
      const {field,from,to}=child.mutation,key=field.toLowerCase(),other=key==="u"?"v":"u";
      assert.notEqual(from,to);
      assert.deepEqual(control.recipe.params,child.recipe.params);
      assert.deepEqual(control.recipe.params,reference.rounds[i].offspring[offset].recipe.params);
      assert.equal(control.recipe.rules.u,all.get(control.parents[0]).recipe.rules.u);
      assert.equal(control.recipe.rules.v,all.get(control.parents[1]).recipe.rules.v);
      assert.equal(control.recipe.rules[other],child.recipe.rules[other]);
      assert.notEqual(control.recipe.rules[key],child.recipe.rules[key]);
      if(from!==null)inherited++;
      if(to===null){removed++;assert.equal(child.recipe.rules[key],a.rules[key]);}
      else assert.ok(child.recipe.rules[key].endsWith("("+to+" - 0.5)"));
      all.set(control.id,control);all.set(child.id,child);
    }
  }
  assert.ok(inherited>0&&removed>0);
  assert.equal(reference.options.variation,undefined);
  assert.throws(()=>run({variation:"other"}),/mutation/);
  const r=A.defaultRecipe("custom",128);
  assert.ok(At.populationCost(128*128,{...options,goal:"diverse",steps:2}).cost<At.BUDGET);
  assert.throws(()=>At.population(A.start(r),r,r,{...options,steps:2}).next(),/budget/);
});

test('graph edits accumulate on the inherited channel while controls keep the parental formula',()=>{
  const {A,At}=lab(),a=A.defaultRecipe("custom",16),b=A.defaultRecipe("custom",16,42,true);
  const state=A.start(b),before=At.serializeState(state);
  const options={seed:42,steps:1,generations:32,goal:"novelty",pressure:0,variation:"graph"};
  const run=changes=>completePopulation(At.population(state,a,b,{...options,...changes}));
  const result=run({}),drift=run({variation:"diffusion",goal:"stable"});
  assert.deepEqual(At.serializeState(state),before);
  assert.deepEqual(result.rounds.map(r=>r.selected),drift.rounds.map(r=>r.selected));
  const edits=new Set(),all=new Map(result.founders.map(row=>[row.id,row]));
  let inherited=0;
  for(const round of result.rounds){
    assert.ok(!round.guided);
    for(const offset of [0,2]){
      const control=round.offspring[offset],child=round.offspring[offset+1];
      const {edit,field}=child.mutation,key=field.toLowerCase(),other=key==="u"?"v":"u";
      edits.add(edit);
      const [u,v]=control.parents.map(id=>all.get(id).recipe.rules);
      assert.equal(control.recipe.rules.u,u.u);
      assert.equal(control.recipe.rules.v,v.v);
      assert.equal(control.recipe.rules[other],child.recipe.rules[other]);
      assert.deepEqual(control.recipe.params,child.recipe.params);
      assert.notEqual(control.recipe.rules[key],child.recipe.rules[key]);
      if(control.recipe.rules[key]!==a.rules[key])inherited++;
      assert.ok(child.recipe.rules[key].length<=512);
      all.set(control.id,control);all.set(child.id,child);
    }
  }
  assert.deepEqual([...edits].sort(),["grow","prune","swap"]);
  assert.ok(inherited>0);
  const large=A.defaultRecipe("custom",256);
  assert.throws(()=>At.population(A.start(large),large,large,options).next(),/budget/);
  const long=Array(256).fill("u").join("+");
  a.rules=b.rules={u:long,v:long};
  const [round]=run({generations:1,pressure:100}).rounds;
  const rejected=round.offspring.find(row=>row.rejected);
  assert.ok(rejected);
  assert.ok(!round.selected.includes(rejected.id));
  assert.ok(!round.novelty.nearest.some(n=>n.id===rejected.id));
});

test("novelty compares full outcomes against previous selections and the partner on every topology",()=>{
  const {A,At}=lab();
  const options={seed:42,steps:2,generations:5,goal:"novelty",pressure:100,variation:"graph"};
  for(const [topology,size] of [["grid",16],["icosphere",1],["voxel",8]]){
    const a=A.defaultRecipe("custom",size,42,false,topology),b=A.defaultRecipe("custom",size,42,true,topology);
    const state=A.start(b),result=completePopulation(At.population(state,a,b,options));
    const all=new Map(),history=new Set(["A","B"]);
    function replay(row){
      let next=state;
      for(let i=0;i<options.steps;i++)next=A.step(next,row.recipe);
      all.set(row.id,next.channels);
    }
    function diff(x,y){
      const [u,v]=all.get(x),[p,q]=all.get(y);
      let sum=0;
      for(let i=0;i<u.length;i++)sum+=Math.abs(u[i]-p[i])+Math.abs(v[i]-q[i]);
      return sum/(2*u.length);
    }
    result.founders.forEach(replay);
    for(const round of result.rounds){
      const {nearest,score,best}=round.novelty;
      round.offspring.forEach(replay);
      const pool=[...round.parents,...round.offspring.map(r=>r.id)];
      assert.deepEqual(Array.from(nearest,r=>r.id),pool);
      const distance=new Map();
      for(const {id,prior,error} of nearest){
        assert.ok(history.has(prior));
        assert.equal(error,diff(id,prior));
        assert.equal(error,Math.min(...Array.from(history,p=>diff(id,p))));
        distance.set(id,error);
      }
      const sum=(x,y)=>Math.min(distance.get(x),diff(x,y))+Math.min(distance.get(y),diff(x,y));
      assert.equal(score,sum(...round.selected));
      assert.equal(score,best);
      assert.equal(best,Math.max(...pool.flatMap((x,i)=>pool.slice(i+1).map(y=>sum(x,y)))));
      round.selected.forEach(id=>history.add(id));
    }
    const copy=JSON.parse(JSON.stringify(At.packPopulation(result)));
    assert.deepEqual(completePopulation(At.replayPopulation(copy)).rounds,result.rounds);
    copy.rounds[0].offspring[1].mutation.node+=1;
    assert.throws(()=>completePopulation(At.replayPopulation(copy)),/mismatch/);
  }
});

test("graph trial results show the selection evidence and refuse a false archive without replacing the run",async()=>{
  const {$,click,save,load,downloads,A,At}=lab();
  const a=A.defaultRecipe("custom",16),b=A.defaultRecipe("custom",16,42,true);
  const options={seed:42,steps:2,generations:3,goal:"novelty",pressure:100,variation:"graph"};
  const study=completePopulation(At.population(A.start(b),a,b,options));
  const data=JSON.parse(JSON.stringify(At.packPopulation(study))),before=await save();
  await load(data);
  assert.equal($("population-variation").value,"graph");
  assert.equal($("population-goal").value,"novelty");
  assert.match($("population-results").children[1].textContent,/最近记录 .*本代最优/s);
  assert.match($("population-summary").textContent,/改写公式图/);
  const bad=structuredClone(data);
  bad.rounds[0].novelty.nearest[2].prior="unseen";
  await load(bad);
  assert.match($("status").textContent,/原现场保留/);
  assert.deepEqual(await save(),before);
  click("population-save");
  assert.deepEqual(JSON.parse(await downloads.at(-1).blob.text()),data);
});

test('a failed cross cannot be selected and a uniform field reports zero behavioral diversity',()=>{
  const {A,At}=lab(),a=A.defaultRecipe("custom",16,42),b=A.defaultRecipe("custom",16,42,true);
  const state=A.start(a);
  for(const field of state.channels)field.fill(.5);
  const options={seed:23,steps:4,generations:3,goal:"diverse",pressure:100};
  a.rules={u:"u",v:"v"};b.rules={u:"u",v:"v"};
  const same=completePopulation(At.population(state,a,b,options));
  assert.ok(same.rounds.every(r=>r.diversity===0&&r.gap===0));
  a.rules={u:"1 / v",v:"1"};b.rules={u:"u",v:"0"};
  const trial=completePopulation(At.population(state,a,b,options));
  assert.ok(trial.rounds[0].offspring[0].rejected);
  for(const round of trial.rounds){
    for(const row of round.offspring)if(row.rejected)assert.ok(!round.selected.includes(row.id));
  }
});

test('cancelled and stale population work cannot publish partial results',async()=>{
  let clock=0;
  const {$,click,save,run}=lab({now:()=>clock+=12});
  $("model").value="custom";$("model").onchange();
  $("practice-seed").value="33";$("practice-steps").value="3";
  $("population-generations").value="3";$("population-pressure").value="0";
  const before=await save(),pending=click("population-run");
  assert.equal($("population-progress").hidden,false);
  click("population-run");run();await pending;
  assert.equal($("population-save").disabled,true);
  const stale=click("population-run");
  $("population-generations").value="4";run();await stale;
  assert.equal($("population-progress").hidden,true);
  assert.equal($("population-save").disabled,true);
  assert.deepEqual(await save(),before);
});

test('population UI verifies before replacing a lineage and adopts the chosen descendant only on request',async()=>{
  const {$,click,run,save,load,downloads}=lab();
  $("model").value="custom";$("model").onchange();
  $("size").value="16";$("seed").value="42";$("boundary").value="torus";click("apply-space");
  click("step1");
  $("practice-seed").value="31";$("practice-steps").value="3";
  $("population-generations").value="3";$("population-pressure").value="100";
  const before=await save();
  const calculation=click("population-run");run();await calculation;
  assert.equal($("population-save").disabled,false);
  assert.equal($("population-chart").children.length,3);
  assert.deepEqual(await save(),before);
  click("population-save");
  const saved=JSON.parse(await downloads.at(-1).blob.text());
  assert.equal(saved.version,"occ-universe-population-1");
  $("model").value="coral";$("model").onchange();click("step24");
  const current=await save();
  await load(saved);
  assert.match($("status").textContent,/谱系复验通过/);
  assert.deepEqual(await save(),current);
  assert.equal($("population-retry").disabled,false);
  $("population-pressure").value="0";
  const retry=click("population-retry");run();await retry;
  click("population-save");
  const retried=JSON.parse(await downloads.at(-1).blob.text());
  assert.equal(retried.options.pressure,0);
  assert.deepEqual(retried.origin,saved.origin);
  assert.deepEqual(retried.founders,saved.founders);
  assert.deepEqual(await save(),current);
  await load(saved);
  const changed=structuredClone(saved);
  changed.rounds[0].diversity+=.01;
  await load(changed);
  assert.match($("status").textContent,/原现场保留/);
  click("population-save");
  assert.deepEqual(JSON.parse(await downloads.at(-1).blob.text()),saved);
  $("population-round").value="0";$("population-round").onchange();
  const member=$("population-results").children.filter(el=>el.tagName==="details")[3];
  const adopt=member.children.find(el=>el.tagName==="button");
  $("practice-steps").value="8";adopt.onclick();
  assert.deepEqual(await save(),current);
  $("practice-steps").value="3";adopt.onclick();
  const picked=await save();
  assert.equal(picked.steps,1);
  assert.deepEqual(picked.recipeA,saved.founders[0].recipe);
  assert.deepEqual(picked.recipeB,saved.rounds[0].offspring[1].recipe);
  assert.deepEqual(picked.expected[0],saved.origin);
  assert.deepEqual(picked.expected[1],saved.origin);
  click("undo");assert.deepEqual(await save(),current);
});

test("seasonal lineage reloads its own options, rejects tampered roles and can reproduce either niche in B",async()=>{
  const {$,click,save,load,run,downloads,A,At}=lab();
  const a=A.defaultRecipe("custom",16),b=A.defaultRecipe("custom",16,42,true);
  const study=completePopulation(At.population(A.start(b),a,b,
    {seed:12,steps:3,generations:2,goal:"seasons",pressure:100,variation:"wiring"}));
  const data=JSON.parse(JSON.stringify(At.packPopulation(study))),before=await save();
  await load(data);
  assert.equal($("population-variation").value,"wiring");
  assert.equal($("population-goal").value,"seasons");
  assert.match($("population-results").children[1].textContent,/W=0 .*μV.*\nW=1 .*μV/);
  const bad=structuredClone(data);
  bad.rounds[1].assignment.low=bad.rounds[1].assignment.high;
  await load(bad);
  assert.match($("status").textContent,/原现场保留/);
  assert.deepEqual(await save(),before);
  click("population-save");assert.deepEqual(JSON.parse(await downloads.at(-1).blob.text()),data);
  $("population-goal").value="niches";$("population-goal").oninput();
  assert.match($("population-conditions").textContent,/条件已变/);
  const retry=click("population-retry");run();await retry;
  click("population-save");
  const replay=JSON.parse(await downloads.at(-1).blob.text());
  assert.deepEqual(replay.origin,data.origin);assert.deepEqual(replay.founders,data.founders);
  assert.equal(replay.rounds[1].assignment.field,"U");
  for(const w of [0,1]){
    await load(data);
    const mutant=$("population-results").children.filter(el=>el.tagName==="details")[3];
    mutant.children.filter(el=>el.tagName==="button")[w+1].onclick();
    const adopted=await save(),member=data.rounds[1].offspring[1];
    assert.equal(adopted.view.channel,1);
    assert.deepEqual(adopted.recipeB,member.recipe);
    assert.deepEqual(adopted.expected[0],adopted.expected[1]);
    assert.ok(adopted.expected[1].channels[2].every(value=>value===w));
    assert.deepEqual(adopted.expected[1].channels[0],data.origin.channels[0]);
    for(let i=0;i<data.options.steps;i++)click("step1");
    const end=await save();
    assert.equal(A.stats(At.deserializeState(end.expected[1],end.recipeB),1).mean,member.niches[w].V);
  }
});

test("non-preset sizes and counts survive a file import and rebuilding the same space",async()=>{
  const {A,session,load,save,$,click}=lab();
  const {view}=await save();
  for(const [model,topo,size,n] of [["custom","voxel",8,0],["swarm","grid",21,57]]){
    const r=A.defaultRecipe(model,size,42,false,topo,n),s=A.start(r);
    const data=session.pack({recipeA:r,recipeB:r,stateA:s,stateB:s,view:{...view,probe:0,slice:0},log:session.origin(r,r)});
    await load(data);
    assert.equal($("size").value,String(size));
    if(n)assert.equal($("agent-count").value,String(n));
    click("apply-space");
    const {recipeA}=await save();
    assert.equal(recipeA.size,size);
    assert.equal(recipeA.agentCount,n);
  }
});

test("a note typed during an asynchronous study read takes priority over the file",async()=>{
  const {$}=lab();
  let resolve;
  const file={size:32,text:()=>new Promise(f=>{resolve=f;})};
  $("file-in").files=[file];$("file-in").onchange();
  $("info-predict").value="new draft";$("info-predict").oninput();
  resolve(JSON.stringify({version:"occ-universe-information-1"}));
  await new Promise(r=>setImmediate(r));
  assert.match($("status").textContent,/保留当前内容/);
  assert.equal($("info-predict").value,"new draft");
});

test('each model can resume a checkpoint on each supported topology, with and without later steps',()=>{
  const {A,session}=lab();
  for(const model of Object.keys(A.models)){
    for(const [topology,size] of [["grid",16],["icosphere",2],["voxel",8]]){
      const r=A.defaultRecipe(model,size,42,false,topology);
      let st=A.start(r);
      for(let n=0;n<4;n++)st=A.step(st,r);
      const log=session.origin(r,r,st,st);
      for(const lag of [0,2]){
        for(let i=0;i<lag;i++)st=A.step(st,r);
        const data=session.pack({recipeA:r,recipeB:r,stateA:st,stateB:st,log});
        const gen=session.restore(JSON.parse(JSON.stringify(data)));
        let part=gen.next();while(!part.done)part=gen.next();
        assert.equal(part.value.stateA.tick,4+lag,model+" "+topology);
        for(let i=0;i<4;i++)assert.deepEqual(part.value.stateB.channels[i],st.channels[i]);
      }
    }
  }
});

test('a zero-span checkpoint verifies the saved cells even when the next step erases them',()=>{
  const {A,session}=lab();
  const r=A.defaultRecipe("custom",16,42);r.rules={u:"0",v:"0"};
  const state=A.start(r);
  const data=session.pack({recipeA:r,recipeB:r,stateA:state,stateB:state,log:null});
  assert.equal(session.restore(data).next().value.stateB.tick,0);
  const changed=structuredClone(data);
  changed.origin.states[1].channels[0][0]=0.875;
  assert.throws(()=>session.restore(changed).next(),/Replay mismatch/);
  data.next[1].channels[0][0]=0.875;
  assert.throws(()=>session.restore(data).next(),/transition mismatch/);
});

test('exhibits stop at the cursor, include live brush edits and preserve the current display',async()=>{
  const {A,$,click,capt,downloads,save}=lab();
  click('step24');click('step24');
  $('timeline').value='1';$('timeline').oninput();
  click('tool-paint');
  $('gl-b').onpointerdown({button:0,clientX:7,clientY:7,pointerId:1});$('gl-b').onpointerup({});
  click('diff-btn');
  const before=await save(),mean=A.stats(capt['gl-b'],before.view.channel).mean;
  click('save-exhibit');
  const doc=await downloads.at(-1).blob.text();
  const frames=JSON.parse(doc.match(/id="occ-frames" type="application\/json">([^<]+)/)[1]);
  const data=JSON.parse(doc.match(/id="occ-session" type="application\/json">([^<]+)/)[1]);
  assert.deepEqual(frames.map(f=>f.tick),[0,24]);
  assert.equal(frames.at(-1).meanB,mean);
  assert.deepEqual(data,before);
  assert.deepEqual(await save(),before);
  $('timeline').value='2';$('timeline').oninput();
  assert.equal(capt['gl-b'].tick,48);
});

test('a bridge can be remapped only while its session is active',async()=>{
  const {A,$,click,save,load,bridge}=lab();
  const recipe=A.defaultRecipe('coral',32,42),env=bridge.exportUniverse(A.start(recipe),recipe);
  const change=(id,value)=>{$(id).value=value;$(id).onchange();};
  click('step24');
  const original=await save();
  for(const action of ['undo','load','reset','rebuild']){
    await load(env);
    assert.equal($('bridge-audit').hidden,false);
    assert.equal((await save()).recipeB.size,32);
    if(action==='load')await load(original);
    else if(action==='rebuild')change('model','planet');
    else click(action);
    const current=await save();
    if(action==='undo'||action==='load')assert.deepEqual(current,original);
    assert.equal($('bridge-audit').hidden,true,action);
    change('bridge-mode','nearest');
    change('bridge-model','coral');
    assert.deepEqual(await save(),current,action);
    await load(original);
  }
  await load(env);
  await load({...env,channels:null});
  assert.equal($('bridge-audit').hidden,false);
  change('bridge-mode','idw');
  assert.match($('bridge-audit-meta').textContent,/IDW/);
  change('bridge-model','planet');
  assert.equal((await save()).model,'planet');
  click('bridge-dismiss');
  change('bridge-model','coral');
  assert.equal((await save()).model,'planet');
});

test('a checkpoint survives a cross-lab transfer, rejects changed evidence and accepts legacy recipes',async()=>{
  const {A,$,click,save,load,capt,bridge}=lab();
  const r=A.defaultRecipe('coral',32,42);
  const st=A.start(r);A.paint(st,0,2,5,4,0,'torus');
  const env=bridge.exportUniverse(st,r);
  await load(env);click('step1');
  const expected=A.clone(capt['gl-b']),data=await save();
  assert.ok(data.origin.states);
  click('reset');await load(data);
  assert.deepEqual(capt['gl-b'].channels,expected.channels);
  const wrong=structuredClone(data);wrong.expected[0].channels[0][0]+=0.1;
  await load(wrong);assert.match($('status').textContent,/原现场保留/);
  assert.deepEqual(await save(),data);
  await load({version:'occ-universe-1',recipeA:r,recipeB:r,steps:3});
  assert.match($('status').textContent,/旧版/);assert.equal((await save()).steps,3);
});
