"use strict";

const UniverseParallel=(()=>{
  function lanesFor(plan,cores){
    const cells=plan.x.values.length*(plan.y?.values.length||1);
    // Reserve a core for the lesson UI. Tiny sweeps run faster without starting workers.
    const work=plan.total*(plan.cells+plan.recipeA.agentCount);
    return Math.max(1,Math.min(4,Math.floor(cores||1)-1,Math.floor(cells/3),Math.ceil(work/1200000)));
  }
  function work({data}){
    const {recipeA,recipeB,options,fork,lane,lanes}=data;
    try{
      const plan=UniverseAtlas.prepare(recipeA,recipeB,options,fork);
      for(const item of UniverseAtlas.run(plan,lane,lanes)){
        if(item.row)postMessage({row:item.row});
      }
      postMessage({done:true});
    }catch(e){postMessage({error:e.message||String(e)});}
  }
  function workerSource(field=false){
    // Only repository-owned factories enter the program. Learner formulas travel as data.
    const modules=[
      ["occCoordinates",createOccCoordinates],["UniverseSpace",createUniverseSpace],
      ["UniverseArena",createUniverseArena]
    ];
    if(!field)modules.push(["UniverseAtlas",createUniverseAtlas]);
    return '"use strict";\n'+modules.map(([name,f])=>"const "+name+"=("+f.toString()+")();").join("\n")+
      "\nonmessage="+(field?cpuWork:work).toString()+";";
  }

  function sweep(plan,{update,finish,fail}){
    const nx=plan.x.values.length,count=nx*(plan.y?.values.length||1);
    const rows=[],pending=new Map(),workers=[];
    let lanes=typeof Worker==="function"?lanesFor(plan,globalThis.navigator?.hardwareConcurrency):1;
    let closed=false,raf=0,completed=0;
    const terminate=()=>{
      for(const worker of workers)worker.terminate();
      workers.length=0;
      if(raf)cancelAnimationFrame(raf);
      raf=0;
    };
    const cancel=()=>{closed=true;terminate();};
    const reject=e=>{if(!closed){cancel();fail(e);}};
    const resolve=()=>{
      if(closed)return;
      if(rows.length!==count)return reject(new Error("Incomplete atlas"));
      cancel();finish(rows,lanes);
    };
    function serial(){
      terminate();lanes=1;pending.clear();rows.length=0;
      const gen=UniverseAtlas.run(plan);
      const tick=()=>{
        if(closed)return;
        try{
          const start=performance.now(),prior=rows.length;
          let item;
          do{
            const result=gen.next();
            if(result.done){resolve();return;}
            item=result.value;
            if(item.row)rows.push(item.row);
          }while(performance.now()-start<12);
          update(rows,item.done/item.total,1,rows.length!==prior);
          raf=requestAnimationFrame(tick);
        }catch(e){reject(e);}
      };
      update(rows,0,1,true);
      raf=requestAnimationFrame(tick);
    }
    function parallel(){
      const url=URL.createObjectURL(new Blob([workerSource()],{type:"text/javascript"}));
      try{
        const {recipeA,recipeB,x,y,seeds,fresh,steps,channel,forkState:fork}=plan;
        const options={x,y,seeds:fresh?seeds:[],steps,channel};
        for(let lane=0;lane<lanes;lane++){
          const worker=new Worker(url);
          workers.push(worker);
          worker.onerror=e=>{
            if(closed||lanes===1)return;
            e.preventDefault();serial();
          };
          worker.onmessageerror=()=>{if(!closed&&lanes>1)serial();};
          worker.onmessage=({data})=>{
            if(closed||lanes===1)return;
            if(data.error){reject(new Error(data.error));return;}
            if(data.done){
              if(++completed===lanes)resolve();
              return;
            }
            const row=data.row,index=row?.j*nx+row?.i;
            if(!Number.isInteger(index)||index<rows.length||index>=count||index%lanes!==lane||pending.has(index)){
              reject(new Error("Unexpected tile"));return;
            }
            pending.set(index,row);
            while(pending.has(rows.length)){
              const i=rows.length;rows.push(pending.get(i));pending.delete(i);
            }
            if(!raf)raf=requestAnimationFrame(()=>{
              raf=0;
              if(!closed&&lanes>1)update(rows,(rows.length+pending.size)/count,lanes,true);
            });
          };
          worker.postMessage({recipeA,recipeB,options,fork,lane,lanes});
        }
      }finally{URL.revokeObjectURL(url);}
    }
    if(lanes>1){
      try{parallel();}catch{serial();}
    }else serial();
    return cancel;
  }

  function supportsField(recipe){
    return ["grid","voxel"].includes(recipe.topology)&&["coral","planet","nebula","custom"].includes(recipe.model);
  }
  function supportsCoral(recipe){
    return recipe.model==="coral"&&recipe.topology==="grid"&&!recipe.rules.u&&!recipe.rules.v;
  }

  // Walk the shared expression graph. No characters from a learner's formula
  // enter WGSL except normalized, finite numeric literals and known operators.
  function expression(source,channel){
    const {nodes,root}=occCoordinates.graph(source,UniverseArena.variables);
    const inputs={x:"xy.x",y:"xy.y",t:"p.tick",u:"s.x",v:"s.y",w:"s.z",s:"s.w",
      nu:"avg.x",nv:"avg.y",nw:"avg.z",lapU:"d.x",lapV:"d.y",wx:"s.z",wy:"s.w",
      feed:"p.feed",kill:"p.kill",rate:"p.rate",env:"s."+channel,n:"avg."+channel};
    let budget=2048;
    function emit(id){
      // Chained comparisons can share a large subexpression several times.
      if(--budget<0)throw new RangeError("WebGPU expression too large");
      const {op,args,value}=nodes[id];
      if(op==="number"){
        if(!Number.isFinite(Math.fround(value)))throw new RangeError("WebGPU literal out of range");
        return String(value)+"f";
      }
      if(!args.length&&Object.hasOwn(inputs,op))return inputs[op];
      const [a,b]=args.map(emit);
      if(op==="pos")return a;
      if(op==="neg")return "(-"+a+")";
      const flag=cond=>"select(0.0f,1.0f,"+cond+")";
      if(op==="!")return flag(a+" == 0.0");
      if(op==="&&"||op==="||")return flag("("+a+" != 0.0) "+op+" ("+b+" != 0.0)");
      if(["=","!=","<",">","<=",">="].includes(op))return flag(a+" "+(op==="="?"==":op)+" "+b);
      if(["abs","sin","cos","floor"].includes(op))return op+"("+a+")";
      if(op==="sqrt")return "occSqrt("+a+")";
      if(["+","-","*"].includes(op))return "checked("+a+" "+op+" "+b+")";
      const fn=({"/":"occDiv","%":"occRem","^":"occPow",min:"min",max:"max"})[op];
      if(!fn)throw new RangeError("Unsupported WebGPU operation");
      return fn+"("+a+","+b+")";
    }
    return emit(root);
  }

  const formulaHelpers=`
var<private> fault:bool;
fn checked(a:f32)->f32 {
  if ((bitcast<u32>(a) & 0x7f800000u)==0x7f800000u) { fault=true; return 0.0; }
  return a;
}
fn occSqrt(a:f32)->f32 {
  if(a<0.0){ fault=true; return 0.0; }
  return sqrt(a);
}
fn occDiv(a:f32,b:f32)->f32 {
  if(b==0.0){ fault=true; return 0.0; }
  return checked(a/b);
}
fn occRem(a:f32,b:f32)->f32 { return checked(a-b*trunc(occDiv(a,b))); }
fn occPow(a:f32,b:f32)->f32 {
  if(b==0.0){return 1.0;}
  if(a==0.0){if(b<0.0){fault=true;}return 0.0;}
  if(a<0.0 && b!=trunc(b)){fault=true;return 0.0;}
  let mag=checked(pow(abs(a),b));
  return select(mag,-mag,a<0.0 && occRem(abs(b),2.0)==1.0);
}`;

  function fieldKernel({model,topology,rules}){
    const volume=topology==="voxel";
    const custom=rules.u||rules.v;
    let core;
    if(model==="coral"){
      core=`
  let react=p.rate*s.x*s.y*s.y;
  let m=p.rate*(1.0-s.w);
  outU=s.x+m*${volume?"0.64":"0.8"}*d.x-react+p.rate*p.feed*(1.0-s.x);
  outV=s.y+m*${volume?"0.30":"0.4"}*d.y+react-p.rate*(p.feed+p.kill)*s.y;
  outW=s.z+0.02*d.z;`;
    }else if(model==="nebula"){
      core=`
  let speed=p.wave*(1.0-0.55*s.z);
  outV=(s.y+${volume?"3.0":"4.0"}*speed*d.x)*(1.0-p.kill);
  outU=s.x+outV;
  outS=outU*outU+outV*outV;`;
    }else if(model==="planet"){
      // Float32(0.45) is just below the CPU's double-precision land threshold.
      core=`
  let land=s.w>0.45;
  let sun=p.feed*pow(max(0.0,cos((0.5-xy.y)*3.14159265)),1.15);
  let temp=clamp(sun-0.24*max(0.0,s.w-0.45)-0.14*s.x,0.0,1.0);
  outV=s.y+p.rate*0.24*d.y+0.09*(temp-s.y);
  outU=s.x+p.rate*0.28*d.x+select(0.08*s.y*(1.0-s.x),0.0,land)
       -p.kill*s.x*(1.0+1.5*max(0.0,s.w-0.45));
  let suit=max(0.0,1.0-3.0*(s.y-0.52)*(s.y-0.52))*s.x;
  outW=select(0.0,s.z+0.06*d.z+0.12*suit*(1.0-s.z)-0.05*s.z*(1.0-suit),land);`;
    }else{
      core="outU=s.x+p.feed*d.x; outV=s.y+0.14*d.y;";
    }
    const low=UniverseArena.models[model].channels.map(ch=>ch.min+".0").join(",");
    return `
struct Params { n:u32, wrap:u32, feed:f32, kill:f32, rate:f32, wave:f32, tick:f32 }
@group(0) @binding(0) var<storage,read> src: array<vec4f>;
@group(0) @binding(1) var<storage,read_write> dst: array<vec4f>;
@group(0) @binding(2) var<uniform> p: Params;
${custom?formulaHelpers:""}
fn sampleAt(pos:vec3i) -> vec4f {
  let n=vec3i(i32(p.n));
  let c=select(clamp(pos,vec3i(0),n-vec3i(1)),(pos+n)%n,p.wrap==1u);
  return src[(u32(c.z)*p.n+u32(c.y))*p.n+u32(c.x)];
}
@compute @workgroup_size(${volume?"4,4,4":"8,8,1"})
fn step(@builtin(global_invocation_id) id:vec3u) {
  if(any(id>=vec3u(p.n))){return;}
  let pos=vec3i(id);
  let index=(id.z*p.n+id.y)*p.n+id.x;
  let s=src[index];
  let xy=(vec2f(id.xy)+vec2f(0.5))/f32(p.n);
  let avg=(sampleAt(pos-vec3i(1,0,0))+sampleAt(pos+vec3i(1,0,0))+
           sampleAt(pos-vec3i(0,1,0))+sampleAt(pos+vec3i(0,1,0))${volume?"+sampleAt(pos-vec3i(0,0,1))+sampleAt(pos+vec3i(0,0,1))":""})/${volume?"6.0":"4.0"};
  let d=avg-s;
  var outU=s.x; var outV=s.y; var outW=s.z; var outS=s.w;
  ${core}
  ${rules.u?"outU="+expression(rules.u,"x")+";":""}
  ${rules.v?"outV="+expression(rules.v,"y")+";":""}
  ${custom?"if(fault || s.x>1.0){dst[index]=vec4f(2.0);return;}":""}
  dst[index]=clamp(vec4f(outU,outV,outW,outS),vec4f(${low}),vec4f(1.0));
}`;
  }

  function ensureCurrent(current){
    if(!current())throw Object.assign(new Error("Experiment changed"),{name:"AbortError"});
  }
  let gpuPool=null,pageRevision=0;
  function freeBuffers(buffers){
    for(const buffer of Object.values(buffers))buffer.destroy();
  }
  function retire(pool){
    if(gpuPool===pool)gpuPool=null;
    pool.pipelines.clear();
    if(pool.idle)freeBuffers(pool.idle);
    pool.idle=null;
  }
  globalThis.addEventListener?.("pagehide",()=>{
    pageRevision++;
    if(!gpuPool)return;
    const pool=gpuPool;
    retire(pool);
    pool.device?.destroy();
  });
  function acquireGPU(){
    if(gpuPool)return gpuPool.ready;
    const pool=gpuPool={pipelines:new Map(),idle:null};
    pool.ready=(async()=>{
      const adapter=await globalThis.navigator.gpu.requestAdapter();
      if(!adapter||gpuPool!==pool)return null;
      const device=await adapter.requestDevice();
      if(gpuPool!==pool){device.destroy();return null;}
      pool.device=device;
      device.lost.then(()=>retire(pool));
      return pool;
    })().finally(()=>{if(!pool.device)retire(pool);});
    return pool.ready;
  }
  function pipelineFor({device,pipelines},code){
    // WGSL includes topology, model and formulas. Dimensions and parameters are uniforms.
    let job=pipelines.get(code);
    if(job)pipelines.delete(code);
    else{
      const module=device.createShaderModule({code});
      job=device.createComputePipelineAsync({layout:"auto",compute:{module,entryPoint:"step"}});
      job.catch(()=>{if(pipelines.get(code)===job)pipelines.delete(code);});
    }
    pipelines.set(code,job);
    if(pipelines.size>8)pipelines.delete(pipelines.keys().next().value);
    return job;
  }
  async function submitBatch(device,pipeline,buffers,state,recipe,steps,timed){
    const n=recipe.size,input=UniverseArena.packRGBA(state),size=input.byteLength;
    const usage=GPUBufferUsage;
    function reserve(key,size,usage){
      const old=buffers[key];
      if(old?.size>=size)return old;
      old?.destroy();
      return buffers[key]=device.createBuffer({size,usage});
    }
    // Scope push and pop must stay in the same turn even for concurrent trials.
    device.pushErrorScope("validation");
    let output;
    try{
      const fields=[0,1].map(i=>reserve(i,size,usage.STORAGE|usage.COPY_SRC|usage.COPY_DST));
      output=reserve("output",size,usage.COPY_DST|usage.MAP_READ);
      // Per-dispatch uniforms must survive until this single command buffer has run.
      const stride=Math.max(32,device.limits.minUniformBufferOffsetAlignment);
      const values=new ArrayBuffer(stride*(timed?steps:1));
      const {feed,kill,rate}=recipe.params;
      const wave=recipe.model==="nebula"?UniverseArena.waveSpeedSq(feed,rate):0;
      for(let i=0;i<values.byteLength;i+=stride){
        new Uint32Array(values,i,2).set([n,Number(recipe.boundary==="torus")]);
        new Float32Array(values,i+8,5).set([feed,kill,rate,wave,state.tick+i/stride]);
      }
      const params=reserve("params",values.byteLength,usage.UNIFORM|usage.COPY_DST);
      device.queue.writeBuffer(params,0,values);
      device.queue.writeBuffer(fields[0],0,input);
      const groups=Array.from({length:timed?steps:2},(_,i)=>device.createBindGroup({
        layout:pipeline.getBindGroupLayout(0),
        entries:[{binding:0,resource:{buffer:fields[i%2],size}},
          {binding:1,resource:{buffer:fields[1-i%2],size}},
          {binding:2,resource:{buffer:params,offset:timed?stride*i:0,size:32}}]
      }));
      const encoder=device.createCommandEncoder();
      const pass=encoder.beginComputePass();
      const volume=recipe.topology==="voxel",width=Math.ceil(n/(volume?4:8));
      pass.setPipeline(pipeline);
      for(let i=0;i<steps;i++){
        pass.setBindGroup(0,groups[i%groups.length]);
        pass.dispatchWorkgroups(width,width,volume?width:1);
      }
      pass.end();
      encoder.copyBufferToBuffer(fields[steps%2],0,output,0,size);
      device.queue.submit([encoder.finish()]);
    }finally{
      const error=await device.popErrorScope();
      if(error)throw new Error(error.message);
    }
    return output;
  }
  async function deviceBatch(state,recipe,steps,current){
    if(!globalThis.navigator?.gpu)return null;
    const code=fieldKernel(recipe),timed=code.includes("p.tick");
    if(timed&&state.tick+steps-1>2**24)throw new RangeError("Clock exceeds exact Float32 ticks");
    const pool=await acquireGPU();
    ensureCurrent(current);
    if(!pool)return null;
    if(pool!==gpuPool)throw new Error("WebGPU device lost");
    const pipeline=await pipelineFor(pool,code);
    ensureCurrent(current);
    if(pool!==gpuPool)throw new Error("WebGPU device lost");
    // A running batch owns its scratch buffers exclusively, including during readback.
    const buffers=pool.idle||{},start=performance.now();
    pool.idle=null;
    let reusable=false;
    try{
      const output=await submitBatch(pool.device,pipeline,buffers,state,recipe,steps,timed);
      ensureCurrent(current);
      const bytes=state.count*4*Float32Array.BYTES_PER_ELEMENT;
      await output.mapAsync(GPUMapMode.READ,0,bytes);
      const pixels=new Float32Array(output.getMappedRange(0,bytes)).slice();
      output.unmap();
      ensureCurrent(current);
      if(pool!==gpuPool)throw new Error("WebGPU device lost");
      for(let i=0;i<pixels.length;i++){
        if(!(pixels[i]>=-1&&pixels[i]<=1))throw new RangeError("Invalid GPU batch");
      }
      reusable=true;
      return {pixels,ms:performance.now()-start};
    }finally{
      if(reusable&&pool===gpuPool&&!pool.idle)pool.idle=buffers;
      else freeBuffers(buffers);
    }
  }

  function experiment(state,recipe,steps,size){
    if(!supportsField(recipe)||state.topology!==recipe.topology||state.size!==recipe.size||
       state.agents||!Number.isSafeInteger(state.tick)||state.tick<0||!Number.isSafeInteger(state.tick+steps)||
       !Number.isInteger(steps)||steps<1||steps>64)throw new RangeError("Unsupported WebGPU experiment");
    const validated=UniverseArena.validateRecipe(recipe);
    const volume=state.topology==="voxel",dim=volume?3:2,n=state.size,count=size**dim;
    const spec=UniverseArena.models[validated.model].channels;
    if(!Number.isInteger(size)||size<(volume?8:16)||size>(volume?64:512)||
       state.count!==n**dim||state.channels.length!==4||
       !state.channels.every((row,k)=>row.length===state.count&&row.every(v=>v>=spec[k].min&&v<=spec[k].max)))
      throw new RangeError("Field dimensions or values");
    const target={...validated,size};
    if(n===size)return {input:UniverseArena.clone(state),target};
    const axis=Uint32Array.from({length:size},(_,i)=>Math.floor((i+.5)*n/size));
    const channels=state.channels.map(()=>new Float32Array(count));
    for(let z=0,i=0;z<(volume?size:1);z++){
      for(let y=0;y<size;y++){
        const base=((volume?axis[z]:0)*n+axis[y])*n;
        for(let x=0;x<size;x++,i++){
          const j=base+axis[x];
          for(let c=0;c<4;c++)channels[c][i]=state.channels[c][j];
        }
      }
    }
    return {input:{...state,size,count,channels},target};
  }

  function cpuWork({data:{input,target,steps}}){
    try{
      const start=performance.now();
      let cpu=input;
      for(let i=0;i<steps;i++)cpu=UniverseArena.step(cpu,target);
      postMessage({cpu,cpuMs:performance.now()-start},cpu.channels.map(c=>c.buffer));
    }catch(e){postMessage({error:e.message||String(e)});}
  }

  async function reference(input,target,steps,current){
    if(typeof Worker==="function"){
      let worker,url,frame;
      try{
        url=URL.createObjectURL(new Blob([workerSource(true)],{type:"text/javascript"}));
        worker=new Worker(url);
        const result=await new Promise((resolve,reject)=>{
          worker.onmessage=e=>resolve(e.data);
          worker.onerror=e=>{e.preventDefault();reject(new Error("Worker unavailable"));};
          worker.onmessageerror=()=>reject(new Error("Worker result unreadable"));
          worker.postMessage({input,target,steps});
          function poll(){
            if(!current())resolve(null);
            else frame=requestAnimationFrame(poll);
          }
          poll();
        });
        ensureCurrent(current);
        if(result.error)throw new RangeError(result.error);
        return result;
      }catch(e){
        if(e.name==="AbortError"||e instanceof RangeError)throw e;
        // Local file policy can block blob workers independently of WebGPU.
      }finally{
        if(frame)cancelAnimationFrame(frame);
        worker?.terminate();
        if(url)URL.revokeObjectURL(url);
      }
    }
    let cpu=input,cpuMs=0;
    for(let i=0;i<steps;i++){
      ensureCurrent(current);
      const start=performance.now();
      cpu=UniverseArena.step(cpu,target);
      cpuMs+=performance.now()-start;
      if(i+1<steps&&typeof requestAnimationFrame==="function")
        await new Promise(resolve=>requestAnimationFrame(resolve));
    }
    return {cpu,cpuMs};
  }

  async function webField(state,recipe,steps,{size=state.size,current:valid=()=>true,verify=true}={}){
    const revision=pageRevision,current=()=>revision===pageRevision&&valid();
    ensureCurrent(current);
    const {input,target}=experiment(state,recipe,steps,size);
    const [gpu,compared]=await Promise.all([
      deviceBatch(input,target,steps,current).catch(error=>({error})),
      verify===false?null:reference(input,target,steps,current)
    ]);
    ensureCurrent(current);
    const meta={size,steps,cpuMs:null,maxDiff:null,meanDiff:null};
    if(!gpu||"error" in gpu){
      const {cpu,cpuMs}=compared||await reference(input,target,steps,current);
      ensureCurrent(current);
      return {...meta,pixels:UniverseArena.packRGBA(cpu),backend:"cpu",reason:gpu?"failed":"unavailable",
        detail:gpu?.error?.message||"",ms:cpuMs,cpuMs};
    }
    if(!compared)return {...meta,...gpu,backend:"webgpu",reason:null};
    const {cpu,cpuMs}=compared;
    const readings=cpu.channels.map((_,ch)=>UniverseArena.compareBackends(cpu,gpu.pixels,ch));
    const maxDiff=Math.max(...readings.map(r=>r.maxDiff));
    const channel=readings.findIndex(r=>r.maxDiff===maxDiff),index=readings[channel].index;
    const worst={channel,index,cpu:cpu.channels[channel][index],gpu:gpu.pixels[index*4+channel]};
    return {...meta,...gpu,backend:"webgpu",reason:null,cpuMs,worst,maxDiff,meanDiff:readings.reduce((n,r)=>n+r.meanDiff,0)/4};
  }

  async function webCoral(state,recipe,steps){
    if(!supportsCoral(recipe))throw new RangeError("Unsupported WebGPU experiment");
    const {input,target}=experiment(state,recipe,steps,state.size);
    const revision=pageRevision;
    return deviceBatch(input,target,steps,()=>revision===pageRevision);
  }

  function create(host){
    const {$,text,t,opts,getCtx,stop}=host;
    const A=UniverseArena,S=UniverseShader;
    function applyLabels(){
      text("webgpu-title",t("WebGPU · 独立试算","WebGPU · Field experiment"));
      text("webgpu-note",t("从 B 复制，按最近格放大后重新计算。预览显示所选通道，体素取中央切片。设备耗时含传输，不含编译。","Copy B, resample nearest cells, then evolve. Preview shows the selected channel or middle slice. Device time includes transfers, excluding compilation."));
      text("webgpu-scale-label",t("每边采样","Samples per axis"));
      text("webgpu-step-label",t("步数","Steps"));
      opts("webgpu-size",["same","double","max"],k=>({same:t("原尺寸","Original"),double:t("两倍，最高至上限","Double, capped"),max:"512² / 64³"})[k],$("webgpu-size").value||"same");
      text("webgpu-check-label",t("用 CPU 逐格核对四通道","Verify all four channels on CPU"));
      batchLabel();
    }
    let batchJob=null,batchRevision=null;
    function batchLabel(){
      text("verify-webgpu",batchJob?t("停止本次计算","Stop calculation"):t("从 B 场试算","Run from B"));
    }
    function clearBatch(){
      batchJob=null;batchRevision=null;batchLabel();
      $("webgpu-image").hidden=true;
      text("webgpu-report","");
    }
    function fieldPreview(result,channel,model,voxel){
      const {pixels,size}=result,canvas=$("webgpu-image");
      const {min,max}=A.models[model].channels[channel],count=size*size;
      const offset=voxel?Math.floor(size/2)*count:0;
      const colors=Array.from({length:256},(_,i)=>S.sampleRamp(S.palettes.lagoon,i/255).map(c=>Math.round(c*255)));
      canvas.width=size;canvas.height=size;
      const ctx=canvas.getContext("2d"),img=ctx.createImageData(size,size);
      for(let i=0;i<count;i++){
        const v=(pixels[(offset+i)*4+channel]-min)/(max-min);
        const rgb=colors[Math.max(0,Math.min(255,Math.round(255*v)))];
        img.data.set(rgb,4*i);img.data[4*i+3]=255;
      }
      ctx.putImageData(img,0,0);
      canvas.hidden=false;
    }
    for(const id of ["webgpu-size","webgpu-steps","webgpu-compare"])$(id).oninput=clearBatch;
    $("verify-webgpu").onclick=async()=>{
      const report=msg=>text("webgpu-report",msg);
      if(batchJob){clearBatch();report(t("已停止，保留原场。","Stopped. Stage retained."));return;}
      if(!stop())return;
      clearBatch();
      const {stateB,recipeB,revision,view}=getCtx();
      if(!supportsField(recipeB)){
        report(t("请选择平面或体素的珊瑚、行星、波动或自由公式。","Choose grid or voxel Coral, Planet, Waves or Custom."));return;
      }
      const steps=Number($("webgpu-steps").value);
      if(!Number.isInteger(steps)||steps<1||steps>64){
        report(t("请输入 1 至 64 的整数步数。","Enter an integer from 1 to 64."));return;
      }
      const voxel=stateB.topology==="voxel",limit=voxel?64:512,mode=$("webgpu-size").value;
      const size=mode==="max"?limit:mode==="double"?Math.min(limit,2*stateB.size):stateB.size;
      const ref=A.clone(stateB),recipe=recipeB,channel=view.channel,verify=$("webgpu-compare").checked;
      const job={},rev=revision,current=()=>job===batchJob&&getCtx().revision===rev;
      batchJob=job;batchRevision=rev;batchLabel();
      report(verify?t("计算并逐格核对四通道…","Computing and checking four channels…"):t("计算预览…","Computing preview…"));
      try{
        const result=await webField(ref,recipe,steps,{size,verify,current});
        if(!current())return;
        const field=A.models[recipe.model].channels[channel];
        const heading=t(...field.label)+" · "+size+(voxel?"³ · z="+Math.floor(size/2):"²")+" · t "+ref.tick+" → "+(ref.tick+steps);
        fieldPreview(result,channel,recipe.model,voxel);
        const timing=result.backend==="webgpu"?"WebGPU "+result.ms.toFixed(2)+" ms":
          t("WebGPU 未完成，已用 CPU 计算。","WebGPU unavailable or failed. CPU used. ")+result.ms.toFixed(2)+" ms";
        const diff=result.maxDiff===null?t("未核对 GPU 偏差。","GPU error not measured."):
          "CPU "+result.cpuMs.toFixed(2)+" ms · "+t("最大绝对差 ","Max error ")+result.maxDiff.toExponential(3)+
          " · "+t("平均绝对差 ","Mean error ")+result.meanDiff.toExponential(3);
        const lines=[heading,timing,diff];
        if(result.worst&&result.maxDiff>0){
          const w=result.worst;
          lines.push(t("偏差最大处 ","Largest difference at ")+A.models[recipe.model].channels[w.channel].name+" #"+w.index+
            " · CPU "+w.cpu.toPrecision(8)+" / WebGPU "+w.gpu.toPrecision(8));
        }
        if(result.backend==="webgpu"&&Object.values(recipe.rules).some(rule=>/%|[<>]|\b(?:floor|ceil|round|sign|step)\b/.test(rule)))
          lines.push(t("取余、取整和阈值可能放大舍入差异。请用 CPU 复验。","Remainders, rounding and thresholds may amplify differences. Replay on CPU."));
        report(lines.join("\n"));
        $("webgpu-image").setAttribute("aria-label",heading);
      }catch(e){
        if(current())report(e.name==="AbortError"?t("已停止，保留原场。","Stopped. Stage retained."):
          t("计算未完成，原实验保留。","Calculation failed. Original stage retained. ")+e.message);
      }finally{
        if(batchJob===job){batchJob=null;batchLabel();}
      }
    };
    return {applyLabels,clear:clearBatch,invalidate(revision){
      if(batchRevision!==null&&batchRevision!==revision)clearBatch();
    }};
  }

  return {create,lanesFor,sweep,workerSource,supportsCoral,webCoral,supportsField,webField};
})();
if(typeof window!=="undefined")Object.assign(window,{UniverseParallel});
