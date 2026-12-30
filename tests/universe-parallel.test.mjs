import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {runInNewContext} from "node:vm";

const src=["coordinates","universe-space","universe-arena","universe-atlas","universe-parallel"]
  .map(file=>readFileSync(new URL("../"+file+".js",import.meta.url),"utf8")).join("\n");
function load(overrides={}){
  return runInNewContext(src+"\n({A:UniverseArena,At:UniverseAtlas,P:UniverseParallel})",{Math,...overrides});
}
const {A,At,P}=load();
function make(topology="grid",size=16,steps=3,fork=false){
  const a=A.defaultRecipe("coral",size,42,false,topology);
  const b=A.defaultRecipe("coral",size,42,true,topology);
  const options={...At.defaultAxes("coral",3),channel:1,steps,seeds:fork?[]:[42,57]};
  const state=fork?A.step(A.start(a),a):null;
  return {plan:At.prepare(a,b,options,state),payload:{recipeA:a,recipeB:b,options,fork:state}};
}
const serialRows=plan=>Array.from(At.run(plan),v=>v.row).filter(Boolean);
function worker(payload){
  const messages=[];
  const w={onmessage:null,postMessage:data=>messages.push(data),Math};
  runInNewContext(P.workerSource(),w,{contextCodeGeneration:{strings:false,wasm:false}});
  w.onmessage({data:structuredClone(payload)});
  return messages;
}

test("offline worker shards match serial CSV and every preview on each topology",()=>{
  for(const [topology,size] of [["grid",16],["icosphere",1],["voxel",8]]){
    for(const fork of [true,false]){
      const {plan,payload}=make(topology,size,3,fork);
      const expected=serialRows(plan),rows=[];
      for(const lane of [2,1,0]){
        const messages=worker({...payload,lane,lanes:3});
        assert.equal(messages.pop().done,true);
        for(const {row} of messages)rows[row.j*3+row.i]=row;
      }
      assert.equal(At.csv(plan,rows),At.csv(plan,expected));
      for(const [i,r] of rows.entries())assert.deepEqual([...r.preview],[...expected[i].preview]);
    }
  }
});
test("the original planar coral API reports no measurement without an adapter",async()=>{
  const {payload:{recipeA:a}}=make();
  const st=A.start(a);
  assert.equal(await P.webCoral(st,a,10),null);
  for(const other of [{...a,rules:{u:"u"}},{...a,topology:"voxel"},{...a,model:"planet"}]){
    assert.ok(!P.supportsCoral(other));
    await assert.rejects(P.webCoral(st,other,10),/Unsupported/);
  }
});

test("WebGPU experiments fall back to exact CPU fields for every supported model and topology",async()=>{
  const {A,P}=load({performance});
  for(const model of ["coral","planet","nebula","custom"])for(const [topology,size] of [["grid",17],["voxel",9]]){
    const recipe=A.defaultRecipe(model,size,71,false,topology),state=A.start(recipe);
    const before=A.clone(state);
    assert.ok(P.supportsField(recipe));
    const result=await P.webField(state,recipe,3);
    assert.equal(result.backend,"cpu");assert.equal(result.reason,"unavailable");
    assert.equal(result.maxDiff,null);assert.equal(result.meanDiff,null);
    let cpu=state;
    for(let t=0;t<3;t++)cpu=A.step(cpu,recipe);
    assert.deepEqual(result.pixels,A.packRGBA(cpu));
    assert.equal(result.size,size);assert.equal(result.steps,3);
    assert.deepEqual(state,before);
  }
});

test("large batches resample cell centers in all axes, with no aliases in the source",async()=>{
  const {A,P}=load({performance});
  for(const [topology,size,dest] of [["grid",17,512],["voxel",9,64]]){
    const r=A.defaultRecipe("custom",size,42,false,topology);
    r.rules={u:"u",v:"v"};
    const st=A.start(r),volume=topology==="voxel";
    const original=A.packRGBA(st);
    for(let i=0;i<st.count;i++)st.channels[0][i]=i/st.count;
    const out=await P.webField(st,r,1,{size:dest});
    const n=volume?dest**3:dest**2;
    assert.equal(out.pixels.length,n*4);
    const at=k=>Math.floor((k+.5)*size/dest);
    let index=0;
    for(let z=0;z<(volume?dest:1);z++)for(let y=0;y<dest;y++)for(let x=0;x<dest;x++){
      const cell=(at(z)*size+at(y))*size+at(x);
      if(out.pixels[4*index]!==st.channels[0][cell]||out.pixels[4*index+3]!==original[4*cell+3])
        assert.fail("wrong source cell "+cell+" at "+index);
      index++;
    }
    out.pixels[0]=.75;
    assert.equal(st.channels[0][0],0);
  }
});

test("field checks reject stale requests, invalid model states and unbounded experiments before dispatch",async()=>{
  const {A,P}=load({performance});
  const r=A.defaultRecipe("coral",17),s=A.start(r);
  for(const model of ["gravity","swarm","atmosphere"])assert.equal(P.supportsField(A.defaultRecipe(model,17)),false);
  assert.equal(P.supportsField(A.defaultRecipe("planet",2,42,false,"icosphere")),false);
  for(const steps of [0,65,2.5])await assert.rejects(P.webField(s,r,steps),/Unsupported/);
  for(const size of [0,513,16.25])await assert.rejects(P.webField(s,r,2,{size}),/dimensions/);
  await assert.rejects(P.webField({...s,count:18},r,1),/dimensions/);
  await assert.rejects(P.webField({...s,tick:-1},r,1),/Unsupported/);
  await assert.rejects(P.webField(s,r,1,{current:()=>false}),{name:"AbortError"});
  let active=true;
  const pending=P.webField(s,r,1,{current:()=>active});
  active=false;
  await assert.rejects(pending,{name:"AbortError"});
  await assert.rejects(P.webField(s,{...r,rules:{u:"0/0"}},1),/Invalid U/);
  await assert.rejects(P.webField(s,{...r,rules:{u:"u; helper()"}},1),/Unexpected/);
  const bad=A.clone(s);bad.channels[0][12]=NaN;
  await assert.rejects(P.webField(bad,r,1),/values/);
});

test("offline CPU reference worker uses the identical tick and produces a transferable state",()=>{
  const messages=[];
  const w={onmessage:null,postMessage:(data,transfer)=>messages.push({data,transfer}),Math,performance};
  runInNewContext(P.workerSource(true),w,{contextCodeGeneration:{strings:false,wasm:false}});
  const target=A.defaultRecipe("custom",19);
  target.rules={u:"u + t/100",v:"n + env/100"};
  const input=A.step(A.start(target),target);
  w.onmessage({data:structuredClone({input,target,steps:4})});
  let ref=input;
  for(let t=0;t<4;t++)ref=A.step(ref,target);
  assert.equal(messages.length,1);
  const {data,transfer}=messages[0];
  assert.equal(transfer.length,4);
  assert.deepEqual(A.packRGBA(data.cpu),A.packRGBA(ref));
  assert.equal(data.cpu.tick,5);assert.equal(input.tick,1);
});

test("GPU setup failures and blocked blob workers keep CPU available, preserving the source",async()=>{
  const adapter={requestDevice:async()=>{throw new Error("device lost");}};
  class BlockedWorker{constructor(){throw new Error("blob unavailable");}}
  const {A,P}=load({navigator:{gpu:{requestAdapter:async()=>adapter}},performance,Worker:BlockedWorker,Blob,URL});
  const r=A.defaultRecipe("custom",16),s=A.start(r);
  const inFlight=P.webField(s,r,1,{verify:false});
  const expected=A.packRGBA(A.step(s,r));
  s.channels[1].fill(1);
  const result=await inFlight;
  assert.equal(result.backend,"cpu");assert.equal(result.reason,"failed");
  assert.match(result.detail,/device lost/);
  assert.equal(result.ms,result.cpuMs);assert.equal(result.meanDiff,null);
  assert.deepEqual(result.pixels,expected);
});

test("editing the live experiment cancels a pending reference and frees its worker and object URL",async()=>{
  let worker,frame,revoked=false,active=true;
  class SlowWorker{
    constructor(){worker=this;}
    postMessage(data){this.data=data;}
    terminate(){this.ended=true;}
  }
  const url={createObjectURL:()=>"blob:field",revokeObjectURL:key=>{revoked=key==="blob:field";}};
  const {A,P}=load({performance,Worker:SlowWorker,Blob,URL:url,
    requestAnimationFrame:fn=>{frame=fn;return 1;},cancelAnimationFrame:()=>{frame=null;}});
  const r=A.defaultRecipe("custom",16),s=A.start(r);
  const check=P.webField(s,r,4,{current:()=>active});
  assert.notEqual(worker.data.input.channels[0].buffer,s.channels[0].buffer);
  active=false;frame();
  await assert.rejects(check,{name:"AbortError"});
  assert.ok(revoked&&worker.ended);assert.equal(frame,null);
  assert.equal(s.tick,0);
});

test("time-dependent formulas fall back to exact integer steps outside the GPU clock range",async()=>{
  const {A,P}=load({performance,navigator:{gpu:{requestAdapter:async()=>({})}}});
  const r=A.defaultRecipe("custom",16),s=A.start(r);
  s.tick=2**24;
  r.rules={u:"t%2"};
  const result=await P.webField(s,r,2,{verify:false});
  assert.equal(result.backend,"cpu");
  assert.match(result.detail,/Float32 ticks/);
  assert.equal(result.pixels[0],1);
});

function gpuLab(){
  const records={dispatch:[],tick:[],inputs:[],outputs:[],copies:0,submits:0,devices:[],buffers:[],
    compiled:[],scopes:0,adapters:0,events:{}};
  async function requestDevice(){
    if(records.request)await records.request();
    const loss=Promise.withResolvers();
    const device={
      lost:loss.promise,lose:loss.resolve,
      limits:{minUniformBufferOffsetAlignment:256},
      createShaderModule({code}){records.code=code;return {};},
      async createComputePipelineAsync(){
        records.compiled.push(records.code);
        if(records.failCompile)throw new Error("bad pipeline");
        return {getBindGroupLayout:()=>({})};
      },
      createBuffer({size}){
        const buffer={size,unmap(){},mapAsync:()=>records.map?.(),getMappedRange:(offset,bytes)=>{
          assert.equal(offset,0);assert.ok(bytes<=size);return new ArrayBuffer(bytes);
        },destroy(){this.freed=true;}};
        records.buffers.push(buffer);
        return buffer;
      },
      createBindGroup:({entries})=>entries.map(x=>x.resource),
      pushErrorScope(){records.scopes++;},async popErrorScope(){records.scopes--;return records.validation;},
      queue:{writeBuffer(dst,offset,data){assert.ok(!dst.freed);dst.data=data;},submit(){
        if(records.failSubmit)throw new Error("bad submission");
        records.submits++;
      }},
      createCommandEncoder:()=>({
        beginComputePass:()=>({
          setPipeline(){},end(){},
          setBindGroup(id,[src,dst,params]){
            records.inputs.push(src.buffer);records.outputs.push(dst.buffer);
            records.tick.push(new Float32Array(params.buffer.data,params.offset+24,1)[0]);
            records.uniforms=params.buffer.data;
            records.fieldBytes=src.size;
          },
          dispatchWorkgroups(...dims){records.dispatch.push(dims);}
        }),
        copyBufferToBuffer(actual){records.copies++;records.last=actual;},finish(){}
      }),
      destroy(){this.destroyed=true;loss.resolve();}
    };
    records.devices.push(device);
    return device;
  }
  const gpu={async requestAdapter(){
    records.adapters++;
    return records.unavailable?null:{requestDevice};
  }};
  const {A,P}=load({navigator:{gpu},addEventListener:(event,fn)=>{records.events[event]=fn;},
    performance,GPUBufferUsage:{STORAGE:1,COPY_SRC:2,COPY_DST:4,UNIFORM:8,MAP_READ:16},GPUMapMode:{READ:1}});
  return {A,P,records};
}

test("device batches ping-pong in one submission and read once, binding the correct uniform per tick",async()=>{
  for(const [topology,size,groups] of [["grid",17,[3,3,1]],["voxel",9,[3,3,3]]]){
    const {A,P,records}=gpuLab();
    const r=A.defaultRecipe("custom",size,42,false,topology);
    r.rules={u:"(t < 8 && x >= 0) * max(0, env + (n-u)/4)",v:"(abs(sin(y)) + sqrt(v^2)) % 1"};
    const s=A.start(r);s.tick=4;
    const result=await P.webField(s,r,3);
    assert.equal(result.backend,"webgpu",result.detail);
    assert.ok(result.maxDiff>0&&result.meanDiff>0);
    const {channel,index,cpu,gpu}=result.worst;
    assert.equal(Math.abs(cpu-gpu),result.maxDiff);
    assert.equal(result.pixels[4*index+channel],gpu);
    assert.deepEqual(records.dispatch,[groups,groups,groups]);
    assert.deepEqual(records.tick,[4,5,6]);
    assert.match(records.code,/p\.tick/);
    assert.match(records.code,/occRem\(checked\(/);
    assert.doesNotMatch(records.code,/\benv\b/);
    assert.notEqual(records.inputs[0],records.outputs[0]);
    assert.equal(records.inputs[1],records.outputs[0]);
    assert.equal(records.outputs[1],records.inputs[0]);
    assert.equal(records.outputs[2],records.last);
    assert.equal(records.copies,1);assert.equal(records.submits,1);assert.ok(!records.devices[0].destroyed);
    A.step=()=>assert.fail("Preview should not run a CPU reference");
    const preview=await P.webField(s,r,2,{verify:false});
    assert.equal(preview.backend,"webgpu");
    assert.equal(preview.reason,null);
    assert.equal(preview.cpuMs,null);
    assert.equal(preview.maxDiff,null);assert.equal(preview.meanDiff,null);
    assert.equal(preview.pixels.length,s.count*4);
    assert.equal(records.copies,2);assert.equal(records.submits,2);
    assert.equal(records.adapters,1);assert.equal(records.devices.length,1);
    assert.equal(records.compiled.length,1);assert.equal(records.buffers.length,4);
    assert.deepEqual(records.tick,[4,5,6,4,5]);
    records.events.pagehide();
    assert.ok(records.devices[0].destroyed&&records.buffers.every(b=>b.freed));
  }
});

test("a reused device refreshes all uniforms and field data and binds only the requested size",async()=>{
  const {A,P,records:r}=gpuLab();
  const recipe=A.defaultRecipe("coral",17),s=A.start(recipe);
  await P.webField(s,recipe,3,{size:31,verify:false});
  const next=A.clone(s);next.channels[0][0]=.125;
  const target={...recipe,boundary:"clamp",params:{...recipe.params,feed:.045}};
  const pixels=(await P.webCoral(next,target,1)).pixels;
  assert.equal(pixels.byteLength,17*17*16);
  assert.equal(r.fieldBytes,pixels.byteLength);
  assert.equal(r.inputs.at(-1).data[0],.125);
  assert.deepEqual([...new Uint32Array(r.uniforms,0,2)],[17,0]);
  assert.equal(new Float32Array(r.uniforms,8,1)[0],Math.fround(.045));
  assert.equal(r.buffers.length,4);
  assert.equal(r.compiled.length,1);
  const voxel=A.defaultRecipe("coral",9,42,false,"voxel");
  assert.equal((await P.webField(A.start(voxel),voxel,1,{verify:false})).backend,"webgpu");
  assert.equal(r.compiled.length,2);
  assert.match(r.compiled.at(-1),/workgroup_size\(4,4,4\)/);
  assert.equal(r.devices.length,1);
});

test("the shader cache distinguishes formulas and evicts the least recently used of eight entries",async()=>{
  const {A,P,records:r}=gpuLab();
  const base=A.defaultRecipe("custom",16),s=A.start(base);
  async function run(i){
    const recipe={...base,rules:{u:"u + "+i+"/100"}};
    assert.equal((await P.webField(s,recipe,1,{verify:false})).backend,"webgpu");
  }
  for(let i=1;i<=8;i++)await run(i);
  assert.equal(new Set(r.compiled).size,8);
  await run(1);await run(9);await run(1);
  assert.equal(r.compiled.length,9);
  await run(2);
  assert.equal(r.compiled.length,10);
  assert.equal(r.compiled.at(-1),r.compiled[1]);
});

test("overlapping trials share device setup but a cancelled readback cannot damage the next trial",async()=>{
  const {A,P,records:r}=gpuLab();
  const recipe=A.defaultRecipe("coral",16),s=A.start(recipe);
  const blocked=Promise.withResolvers();
  let active=true;
  r.map=()=>{r.map=null;return blocked.promise;};
  const first=P.webField(s,recipe,1,{verify:false,current:()=>active});
  const second=await P.webField(s,recipe,1,{verify:false});
  assert.equal(second.backend,"webgpu");
  assert.equal(r.adapters,1);assert.equal(r.compiled.length,1);
  assert.notEqual(r.inputs[0],r.inputs[1]);
  assert.equal(r.buffers.length,8);
  active=false;blocked.resolve();
  await assert.rejects(first,{name:"AbortError"});
  assert.ok(r.inputs[0].freed);assert.ok(!r.inputs[1].freed);
  await P.webField(s,recipe,1,{verify:false});
  assert.equal(r.inputs[2],r.inputs[1]);
  assert.equal(r.scopes,0);
  assert.equal(r.buffers.filter(b=>!b.freed).length,4);
});

test("device loss, failed compilation and invalid submissions allow a clean retry",async()=>{
  const {A,P,records:r}=gpuLab();
  const recipe=A.defaultRecipe("coral",16),s=A.start(recipe);
  const run=()=>P.webField(s,recipe,1,{verify:false});
  r.unavailable=true;
  assert.equal((await run()).reason,"unavailable");
  r.unavailable=false;r.failCompile=true;
  assert.equal((await run()).detail,"bad pipeline");
  r.failCompile=false;
  for(const [key,value,message] of [["failSubmit",true,"bad submission"],["validation",{message:"bad output"},"bad output"]]){
    r[key]=value;
    const result=await run();
    assert.equal(result.backend,"cpu");assert.equal(result.detail,message);
    assert.deepEqual(result.pixels,A.packRGBA(A.step(s,recipe)));
    assert.equal(r.scopes,0);
    assert.ok(r.buffers.every(b=>b.freed));
    r[key]=null;
  }
  assert.equal((await run()).backend,"webgpu");
  assert.equal(r.compiled.length,2);
  r.devices[0].lose();
  await r.devices[0].lost;
  assert.ok(r.buffers.every(b=>b.freed));
  assert.equal((await run()).backend,"webgpu");
  assert.equal(r.devices.length,2);assert.equal(r.compiled.length,3);
  r.events.pagehide();
  assert.ok(r.devices[1].destroyed);
  assert.equal((await run()).backend,"webgpu");
  assert.equal(r.devices.length,3);
});

test("late device creation after pagehide is discarded without starting a reference or evicting the new device",async()=>{
  const {A,P,records:r}=gpuLab();
  const recipe=A.defaultRecipe("coral",16),s=A.start(recipe);
  A.step=()=>assert.fail("A stale preview must not start CPU fallback");
  const pending=Promise.withResolvers(),started=Promise.withResolvers();
  r.request=()=>{started.resolve();return pending.promise;};
  const stale=P.webField(s,recipe,1,{verify:false});
  await started.promise;
  r.events.pagehide();r.request=null;
  assert.equal((await P.webField(s,recipe,1,{verify:false})).backend,"webgpu");
  pending.resolve();
  await assert.rejects(stale,{name:"AbortError"});
  assert.ok(r.devices[1].destroyed&&!r.devices[0].destroyed);
  assert.equal((await P.webField(s,recipe,1,{verify:false})).backend,"webgpu");
  assert.equal(r.devices.length,2);
  assert.equal(r.compiled.length,1);
});

test("readback from a lost device falls back to CPU without recycling its buffers on a replacement",async()=>{
  const {A,P,records:r}=gpuLab();
  const recipe=A.defaultRecipe("coral",16),s=A.start(recipe);
  const pending=Promise.withResolvers(),started=Promise.withResolvers();
  r.map=()=>{started.resolve();return pending.promise;};
  const old=P.webField(s,recipe,1,{verify:false});
  await started.promise;
  r.devices[0].lose();await r.devices[0].lost;r.map=null;
  assert.equal((await P.webField(s,recipe,1,{verify:false})).backend,"webgpu");
  pending.resolve();
  const result=await old;
  assert.equal(result.backend,"cpu");
  assert.deepEqual(result.pixels,A.packRGBA(A.step(s,recipe)));
  assert.ok(r.buffers.slice(0,4).every(b=>b.freed));
  assert.ok(r.buffers.slice(4).every(b=>!b.freed));
  await P.webField(s,recipe,1,{verify:false});
  assert.equal(r.inputs[2],r.inputs[1]);
  assert.equal(r.compiled.length,2);
});

test("invalid lanes fail closed and small sweeps run locally",()=>{
  const {plan}=make();
  assert.equal(P.lanesFor(plan,24),1);
  assert.equal(P.lanesFor(make("grid",64,45).plan,1),1);
  assert.throws(()=>At.run(plan,2,2).next(),/lane/);
});

test("sparse paired steps match two independent full steps on wrapped and clamped boundaries",()=>{
  for(const model of ["custom","coral"])for(const boundary of ["torus","clamp"]){
    const r={...A.defaultRecipe(model,21,45),boundary};
    let a=A.start(r),b=A.clone(a);
    const identical=A.stepPair(a,b,r,A.validateRecipe(r));
    assert.equal(identical.reusedRows,21);
    assert.deepEqual(identical.stateA,identical.stateB);
    assert.notEqual(identical.stateA.channels[0].buffer,identical.stateB.channels[0].buffer);
    b.channels[0][0]=.38;
    b.channels[2][20]=.76;
    for(let j=0;j<7;j++){
      const pair=A.stepPair(a,b,r,A.validateRecipe(r));
      if(j===0)assert.equal(pair.reusedRows,boundary==="torus"?18:19);
      assert.deepEqual(pair.stateA,A.step(a,r));
      assert.deepEqual(pair.stateB,A.step(b,r));
      a=pair.stateA;b=pair.stateB;
    }
  }
});

test("sparse reuse rejects different clocks, parameters, formulas, boundaries, dense changes and particles",()=>{
  const r=A.defaultRecipe("custom",16),a=A.start(r);
  const variants=[A.defaultRecipe("custom",16,42,true),{...r,boundary:"clamp"},{...r,rules:{u:"w"}}];
  for(const s of variants){
    const pair=A.stepPair(a,a,r,s);
    assert.equal(pair.reusedRows,0);
    assert.deepEqual(pair.stateB,A.step(a,s));
  }
  assert.equal(A.stepPair(a,{...a,tick:1},r,r).reusedRows,0);
  const b=A.clone(a);b.channels[1].fill(0);
  assert.equal(A.stepPair(a,b,r,r).reusedRows,0);
  const s=A.defaultRecipe("swarm",16,42,false,"grid",32),p=A.start(s);
  const pair=A.stepPair(p,p,s,s);
  assert.equal(pair.reusedRows,0);
  assert.deepEqual(pair.stateB,A.step(p,s));
});

function harness(){
  const jobs=new Map(),workers=[];
  let seq=0;
  class TestWorker{
    constructor(){workers.push(this);}
    postMessage(message){this.message=message;}
    terminate(){this.ended=true;}
  }
  const {P}=load({
    Worker:TestWorker,navigator:{hardwareConcurrency:12},performance,Blob,URL,
    requestAnimationFrame:f=>{jobs.set(++seq,f);return seq;},cancelAnimationFrame:id=>jobs.delete(id)
  });
  const {plan}=make("grid",64,40);
  const results=[];
  const cancel=P.sweep(plan,{update(){},finish:(rows,n)=>results.push([rows,n]),fail:e=>results.push(e)});
  const drain=()=>{for(const [key,job] of jobs){jobs.delete(key);job();}};
  return {workers,plan,cancel,results,drain};
}

test("out of order messages commit once in canonical order, cancelled messages are inert",()=>{
  const {workers,results}=harness();
  assert.equal(workers.length,3);
  for(const worker of workers.reverse()){
    const {lane,lanes}=worker.message;
    for(let k=lane;k<9;k+=lanes)worker.onmessage({data:{row:{i:k%3,j:Math.floor(k/3)}}});
    worker.onmessage({data:{done:true}});
  }
  assert.equal(results.length,1);
  assert.equal(results[0][1],3);
  assert.deepEqual(Array.from(results[0][0],r=>r.j*3+r.i),[0,1,2,3,4,5,6,7,8]);
  assert.ok(workers.every(w=>w.ended));
  const other=harness();
  other.cancel();
  for(const w of other.workers)w.onmessage({data:{error:"late"}});
  other.drain();assert.equal(other.results.length,0);
});

test("blocked worker falls back to one deterministic calculation, model errors abort",()=>{
  const {workers,plan,results,drain}=harness();
  workers[0].onerror({preventDefault(){}});
  workers[1].onmessage({data:{error:"late"}});
  drain();
  assert.equal(results[0][1],1);
  assert.equal(At.csv(plan,results[0][0]),At.csv(plan,serialRows(plan)));
  const other=harness();
  other.workers[0].onmessage({data:{error:"Invalid rule"}});
  assert.match(other.results[0].message,/Invalid rule/);
  assert.ok(other.workers.every(w=>w.ended));
});
