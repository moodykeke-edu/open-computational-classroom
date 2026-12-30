import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { test } from "node:test";
import vm from "node:vm";

const read=file=>readFileSync(new URL("../"+file,import.meta.url),"utf8");
const context=vm.createContext({Math,performance,requestAnimationFrame:f=>setImmediate(f),Blob});
const {A,I,S}=vm.runInContext(
  ["coordinates","universe-space","universe-arena","universe-atlas","universe-session","universe-information"]
    .map(file=>read(file+".js")).join("\n")+"\n({A:UniverseArena,I:UniverseInformation,S:UniverseSession})",context
);
const unit={min:0,max:1},config={bits:4,copies:3,noise:8,seed:42};
const transmit=(values,overrides={})=>I.transmit(values,unit,{...config,...overrides});
const copy=data=>JSON.parse(JSON.stringify(data));
function complete(gen){
  let part=gen.next();
  while(!part.done)part=gen.next();
  return part.value;
}
function experiment(topology="grid"){
  const r=A.defaultRecipe("custom",topology==="grid"?16:topology==="voxel"?8:1,31,false,topology);
  const initial=A.start(r),log=S.origin(r,r);
  const state=A.step(initial,r);
  const session=S.pack({recipeA:r,recipeB:r,stateA:state,stateB:state,view:{channel:1},log});
  return {state,session};
}
const notes={prediction:"Maybe",explanation:"A < B?",tiles:9};

test("fixed-width coding packs the first cell in the high bits and never transmits padding",()=>{
  const values=[0,1/3,2/3,1,.4];
  const result=transmit(values,{bits:2,noise:0});
  assert.deepEqual([...result.packet],[0b00011011,0b01000000]);
  assert.deepEqual([...result.voted],[...result.packet]);
  assert.equal(result.single.length,10);assert.equal(result.recovered.length,30);
  assert.equal(result.single.errors,0);assert.equal(result.recovered.errors,0);
  assert.ok(result.recovered.mae>0);
  assert.deepEqual(values,[0,1/3,2/3,1,.4]);
  const signed=I.transmit([-1,0,1],{min:-1,max:1},{...config,bits:8,noise:0});
  assert.deepEqual([...signed.packet],[0,128,255]);
  assert.equal(signed.clean.field[0],-1);assert.equal(signed.clean.field[2],1);
  const flipped=transmit(values,{bits:2,noise:100});
  assert.deepEqual([...flipped.voted],[0b11100100,0b10000000]);
  assert.equal(flipped.recovered.errors,10);
});

test("the first reception is shared across repetition counts and the decoder votes per bit",()=>{
  const values=Array.from({length:511},(_,i)=>i/510);
  for(const bits of [1,2,4,8]){
    const one=transmit(values,{bits,copies:1});
    const three=transmit(values,{bits,copies:3});
    const five=transmit(values,{bits,copies:5});
    assert.deepEqual(one.voted,one.delivered[0]);
    assert.deepEqual(one.delivered[0],three.delivered[0]);
    assert.deepEqual(five.delivered.slice(0,3),three.delivered);
    assert.ok(three.recovered.errors<one.single.errors);
    assert.deepEqual(three.voted,three.delivered[0].map((a,i)=>{
      const b=three.delivered[1][i],c=three.delivered[2][i];
      return a&b|a&c|b&c;
    }));
    assert.deepEqual(five.voted,transmit(values,{bits,copies:5}).voted);
    assert.notDeepEqual(five.delivered[0],transmit(values,{bits,seed:43}).delivered[0]);
  }
});

test("equal empirical entropy does not specify positions and identical errors survive voting",()=>{
  const a=transmit([1,1,0,0],{bits:1,noise:100}),b=transmit([1,0,0,1],{bits:1,noise:100});
  assert.equal(a.entropy,1);assert.equal(b.entropy,1);assert.notDeepEqual(a.packet,b.packet);
  assert.equal(a.single.errors,4);assert.equal(a.recovered.errors,4);
  assert.equal(a.recovered.mae,1);
  assert.equal(transmit([.25,.25,.25,.25]).entropy,0);
});

test("a signal file replays its source model and checks the entire bitstream on all topologies",()=>{
  for(const space of ["grid","icosphere","voxel"]){
    const {state,session}=experiment(space);
    const sample=I.source(session,state);
    const before=state.channels[1].slice();
    const payload=copy(I.pack(I.trial(sample,config),notes));
    assert.deepEqual(state.channels[1],before);
    assert.equal(payload.version,"occ-universe-information-1");
    state.channels[1].fill(0);
    assert.deepEqual(sample.values,before);
    const restored=complete(I.replay(payload));
    assert.deepEqual(copy(restored.notes),notes);
    assert.deepEqual(restored.study.sample.values,before);
    assert.deepEqual(copy(I.pack(restored.study,restored.notes)),payload);
    for(const change of [
      doc=>doc.session.expected[1].channels[1][0]+=.01,
      doc=>doc.session.view.channel=2,
      doc=>doc.expected.received[2]="",
      doc=>doc.expected.rows[1][2]=99,
      doc=>doc.notes.tiles=16,
      doc=>doc.settings.bits=3,
      doc=>doc.notes.prediction="a".repeat(601)
    ]){
      const altered=copy(payload);change(altered);
      assert.throws(()=>complete(I.replay(altered)));
    }
  }
});

test("M04 teacher readings reproduce the clean, noisy and fully inverted transmissions",()=>{
  const guide=read("CURRICULUM.md").replaceAll("\r\n","\n");
  const recipe=A.defaultRecipe("custom",64,42,true),input=A.start(recipe).channels[0];
  const rows=[0,8,100].map(noise=>{
    const {single,recovered}=transmit(input,{noise});
    assert.equal(single.length,16384);assert.equal(recovered.length,49152);
    return "| "+noise+"% | "+single.errors+" | "+recovered.errors+" | "+
      single.mae.toFixed(5)+" | "+recovered.mae.toFixed(5)+" |";
  });
  assert.ok(guide.includes(rows.join("\n")));
});

test("M04 replay rechecks earlier packets, keeps the latest eight trials and reads single-trial files",()=>{
  const {state,session}=experiment(),sample=I.source(session,state);
  let study=I.trial(sample,{...config,noise:0});
  const legacy=copy(I.pack(study,notes));
  assert.ok(!("history" in legacy)&&!("history" in legacy.expected));
  assert.deepEqual(copy(I.pack(complete(I.replay(legacy)).study,notes)),legacy);
  for(const noise of [8,100,100])study=I.trial(sample,{...config,noise},study);
  const file=copy(I.pack(study,notes));
  assert.deepEqual(file.history.map(h=>h.noise),[0,8]);
  assert.equal(file.settings.noise,100);
  assert.deepEqual(file.expected.rows[2].slice(0,2),[3072,1024]);
  assert.deepEqual(copy(I.pack(complete(I.replay(file)).study,notes)),file);
  for(const change of [
    data=>data.history[0].seed++,
    data=>data.expected.history[0].rows[2][2]+=.1,
    data=>data.expected.history[1].received[2]="",
    data=>data.history.pop(),
    data=>data.history=Array(8).fill(config)
  ]){
    const altered=copy(file);change(altered);
    assert.throws(()=>complete(I.replay(altered)));
  }
  for(let noise=1;noise<=12;noise++)study=I.trial(sample,{...config,noise},study);
  const last=copy(I.pack(study,notes));
  assert.deepEqual(last.history.map(h=>h.noise),[5,6,7,8,9,10,11]);
  assert.equal(last.settings.noise,12);
  assert.deepEqual(copy(I.pack(complete(I.replay(last)).study,notes)),last);
  const newStudy=I.trial(I.source(session,state),config,study);
  assert.equal(newStudy.history.length,0);
});

test("invalid experimental settings fail before transmission",()=>{
  for(const invalid of [{noise:-1},{noise:101},{noise:.5},{copies:2},{copies:0},{bits:5},{seed:Infinity},{seed:1000000}]){
    assert.throws(()=>transmit([1],invalid));
  }
  for(const input of [[],[NaN],[Infinity],["0"],{length:65537}])assert.throws(()=>transmit(input));
  assert.throws(()=>I.transmit([1],{min:1,max:1},config));
});

test("the bilingual lab freezes its input, retains its original result after rejected imports and exports usable notes",async()=>{
  const html=read("universe.html");
  const el=()=>({
    children:[],value:"",get valueAsNumber(){return Number(this.value);},
    append(...nodes){this.children.push(...nodes);},replaceChildren(...nodes){this.children=nodes;},setAttribute(){},
    getContext(){return {createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(){}};}
  });
  const fields=new Map([...html.matchAll(/id="(info-[^"]+)"/g)].map(m=>[m[1],el()]));
  const $=id=>{assert.ok(fields.has(id),id);return fields.get(id);};
  let english=false,download;
  const {state,session}=experiment();
  const host={$,stop:()=>true,getCtx:()=>({stateB:state,model:session.model,view:session.view}),
    isEn:()=>english,t:(zh,en)=>english?en:zh,text:(id,value)=>$(id).textContent=value,
    opts:(id,keys,fmt,selected)=>{$(id).value=String(selected);},
    notify:msg=>assert.fail(msg),sessionData:()=>session};
  context.document={createElement:el};context.experimentLog={download:blob=>{download=blob;}};
  const ui=I.create(host);
  ui.applyLabels();assert.match($("info-title").textContent,/多少位/);
  english=true;ui.applyLabels();assert.match($("info-title").textContent,/How many bits/);
  $("info-noise").value="8";$("info-seed").value="42";
  $("info-run").onclick();
  assert.equal($("info-pictures").children.length,4);assert.equal($("info-table").children.length,3);
  $("info-answer").children[0].onclick();$("info-answer").children[3].onclick();
  assert.match($("info-feedback").textContent,/Equal means/);
  $("info-explain").value="<strong>literal</strong>";
  const save=async()=>{$("info-save").onclick();return JSON.parse(await download.text());};
  const payload=await save();
  assert.equal(payload.notes.tiles,9);
  $("info-noise").value="100";$("info-noise").oninput();
  assert.equal($("info-save").disabled,true);
  english=false;ui.applyLabels();
  assert.equal($("info-save").disabled,true);
  $("info-noise").value="8";$("info-noise").oninput();
  assert.equal($("info-save").disabled,false);
  state.channels[1].fill(0);
  $("info-retry").onclick();
  assert.deepEqual(await save(),payload);
  const broken=copy(payload);broken.expected.voted="0";
  await assert.rejects(ui.restore(broken));
  assert.deepEqual(await save(),payload);
  const another=copy(payload);another.notes.explanation="revised";
  assert.equal(await ui.restore(another,()=>false),false);
  assert.deepEqual(await save(),payload);
  assert.equal(await ui.restore(another),true);
  assert.deepEqual(await save(),another);
  assert.ok(state.channels[1].every(v=>v===0));
  const oldRevision=ui.revision();
  $("info-explain").oninput();
  assert.ok(ui.revision()>oldRevision);
  for(const value of ["0","100"]){
    $("info-noise").value=value;$("info-noise").oninput();
    $("info-retry").onclick();
  }
  const three=await save();
  assert.deepEqual(three.history.map(h=>h.noise),[8,0]);
  assert.equal(three.settings.noise,100);
  assert.match($("info-source").textContent,/场种子 31/);
  assert.match($("info-meaning").textContent,/分母均为 1024 位/);
  assert.equal($("info-table").children[2].children[1].textContent,"3072");
  assert.equal($("info-table").children[2].children[2].textContent,"1024");
  assert.match($("info-history").children[0].children[0].textContent,/最近 3 组/);
  const badEarlier=copy(three);badEarlier.expected.history[0].voted="";
  await assert.rejects(ui.restore(badEarlier));
  assert.deepEqual(await save(),three);
  $("info-run").onclick();assert.equal($("info-history").children.length,0);
  assert.equal(await ui.restore(three),true);
  assert.deepEqual(await save(),three);
  assert.match($("info-history").children[0].children[0].textContent,/最近 3 组/);
});
