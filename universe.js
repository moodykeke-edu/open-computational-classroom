"use strict";

(()=>{
  const $=id=>document.getElementById(id);
  const A=UniverseArena,S=UniverseShader,Sp=UniverseSpace,At=UniverseAtlas,Br=UniverseBridge,Session=UniverseSession;
  const query=new URLSearchParams(location.search);
  let en=query.get("lang")==="en";
  const t=(zh,eng)=>en?eng:zh;
  const text=(id,val)=>{$(id).textContent=val;};
  const press=(id,on)=>$(id).setAttribute("aria-pressed",String(on));
  const opts=(id,keys,format,selected=$(id).value)=>{
    const el=$(id);el.replaceChildren(...keys.map(k=>new Option(format(k),String(k))));
    if(keys.map(String).includes(String(selected)))el.value=String(selected);
  };

  let model=Object.hasOwn(A.models,query.get("model"))?query.get("model"):"coral";
  const initTopo=(query.get("topology")==="icosphere"||query.get("topology")==="voxel")&&A.models[model].allowSphere?query.get("topology"):undefined;
  let recipeA=A.defaultRecipe(model,undefined,42,false,initTopo);
  let recipeB=A.defaultRecipe(model,undefined,42,true,initTopo);
  let stateA=A.start(recipeA),stateB=A.start(recipeB);
  let log=Session.origin(recipeA,recipeB);
  const meta=()=>({recipeA,recipeB,log});
  let timeline=A.createTimeline(stateA,stateB,64,meta());
  let revision=0,probeCache=null;
  function intervention(event){
    if(Session.needsCheckpoint(log,stateA))log=Session.origin(recipeA,recipeB,stateA,stateB);
    log=Session.append(log,{...event,tick:stateB.tick});
    probeCache=null;revision++;
  }
  function setB(next){
    intervention({kind:"recipe",recipe:next});
    recipeB=next;
  }
  function brush(){
    intervention({kind:"paint",channel:view.channel,id:view.probe});
    Session.paint(stateB,recipeB,view.channel,view.probe);
  }
  const allLenses=["grid","field","relief","aurora","ink","engraving"];
  let view={
    lens:allLenses.includes(query.get("lens"))?query.get("lens"):(model==="gravity"?"aurora":"relief"),
    channel:A.models[model].defaultView,
    side:"both",diff:false,tool:"probe",
    palette:model==="gravity"?"aurora":model==="nebula"?"nebula":"lagoon",
    curve:"x",grid:true,vectors:true,fx:.55,
    probe:stateB.topology==="icosphere"?0:stateB.topology==="voxel"?Math.floor(stateB.count/2):Math.floor(stateB.size/2)*stateB.size+Math.floor(stateB.size/2),
    yaw:.45,pitch:.28,slice:stateB.topology==="voxel"?stateB.size-1:0
  };
  let focusMode=false;
  const readPref=k=>{try{return window.localStorage?.getItem(k)??null;}catch{return null;}};
  const writePref=(k,v)=>{try{window.localStorage?.setItem(k,v);}catch{}};
  const validTheme=v=>v==="auto"||v==="light"||v==="dark";
  let themePref=validTheme(query.get("theme"))?query.get("theme"):(validTheme(readPref("occ-theme"))?readPref("occ-theme"):"auto");
  let projectorOn=query.get("stage")==="large"?true:query.get("stage")==="normal"?false:readPref("occ-projector")==="on";
  let simpleOn=!query.get("panel")&&query.get("research")!=="1"&&readPref("occ-simple-universe")!=="off";
  const colorQuery=typeof window.matchMedia==="function"?window.matchMedia("(prefers-color-scheme: dark)"):null;
  function isPaperTheme(){
    if(themePref==="light")return true;
    if(themePref==="dark")return false;
    if(view.lens==="ink"||view.lens==="engraving")return true;
    return colorQuery?!colorQuery.matches:false;
  }
  function applyDisplayPrefs(){
    const paper=isPaperTheme();
    $("app").dataset.theme=paper?"paper":"cosmos";
    const root=document.documentElement;
    if(root.dataset)root.dataset.theme=paper?"light":"dark";
    root.setAttribute?.("data-theme",paper?"light":"dark");
    root.classList?.toggle("occ-projector",projectorOn);
    root.classList?.toggle("occ-simple",simpleOn);
  }
  colorQuery?.addEventListener?.("change",()=>{if(themePref==="auto"){applyDisplayPrefs();render();}});
  let shA=S.create($("gl-a")),shB=S.create($("gl-b"));
  const pairedGPU=shA.gpuAvailable&&shB.gpuAvailable;
  // Keep the two sides visually comparable even when only one supports a floating point target.
  if(!pairedGPU){
    if(shA.gpuAvailable)shA=S.create($("gl-a"),true);
    if(shB.gpuAvailable)shB=S.create($("gl-b"),true);
  }
  let backend=pairedGPU?"gpu":"cpu";
  let activity=null;
  let gpuBatch=4,lastFrameMs=0,tab="lab",pendingGpuSteps=0,focusedRule=$("rule-u");
  let kymoSide="b";
  let projectedA=[],projectedB=[];
  const past=[],future=[];
  let statusTimer;
  let atlasUI=null,bridgeUI=null,infoUI=null,fieldUI=null;

  function notify(msg,err=false){
    clearTimeout(statusTimer);
    text("status",msg);$("status").toggleAttribute("data-error",err);
    statusTimer=setTimeout(()=>text("status",""),err?6500:3200);
  }
  globalThis.occIdeaSample=()=>{
    return {
      title:["平均值一样，极值也相近吗？","Do similar means hide extremes?"],
      labels:[["通道均值","Mean"],["最低","Min"],["最高","Max"]],
      names:[["A","A"],["B","B"]],
      rows:[stateA,stateB].map(s=>{const a=A.stats(s,view.channel);return [a.mean,a.min,a.max];}),
      weight:[1,0,0],alternative:[0,-1,1]
    };
  };

  function snapshot(){
    return {model,recipeA:{...recipeA,params:{...recipeA.params},rules:{...recipeA.rules}},recipeB:{...recipeB,params:{...recipeB.params},rules:{...recipeB.rules}},
      stateA:A.clone(stateA),stateB:A.clone(stateB),view:{...view},
      log,timeline:timeline.snapshot()};
  }
  function pushUndo(before){
    past.push(before);future.length=0;
    if(past.length>24)past.shift();
    undoState();
  }
  function undoState(){
    $("undo").disabled=!past.length;$("redo").disabled=!future.length;
    $("inquiry-undo").disabled=!past.length;
  }
  function restoreSnapshot(item){
    ({model,recipeA,recipeB,stateA,stateB,view,log}=item);
    timeline=A.createTimeline(stateA,stateB,64,meta());
    timeline.restore(item.timeline);
    pendingGpuSteps=0;probeCache=null;
    uploadBoth();syncControls();render();undoState();
  }
  function travel(from,to){
    if(!from.length||!stop())return;
    atlasUI.stopSweep();revision++;to.push(snapshot());
    restoreSnapshot(from.pop());
    atlasUI.reset();atlasUI.syncAxes(true);atlasUI.renderMatrix();
  }
  function replaceSession(next,keepUndo=true){
    const old=snapshot();
    try{
      ({model,recipeA,recipeB,stateA,stateB}=next);
      log=next.log||Session.origin(recipeA,recipeB,stateA,stateB);
      timeline=next.timeline||A.createTimeline(stateA,stateB,64,meta());
      view=next.view||{...view,channel:A.models[model].defaultView,probe:0,slice:stateB.topology==="voxel"?stateB.size-1:0};
      pendingGpuSteps=0;probeCache=null;
      uploadBoth();syncControls();render();
    }catch(e){restoreSnapshot(old);throw e;}
    if(keepUndo)pushUndo(old);
    revision++;fieldUI.clear();
  }
  function uploadBoth(){
    if(stateA.topology!=="grid")return;
    shA.upload(stateA);shB.upload(stateB,stateA);
  }
  function discardGpuBatch(error){
    pendingGpuSteps=0;
    pause();
    let message=t("推演失败：","Step error: ")+(error.message||error);
    try{uploadBoth();render(true);}
    catch(e){message+=t("。原现场已保留，画面恢复失败：",". Session retained. Redraw failed: ")+(e.message||e);}
    notify(message,true);
    return false;
  }
  function syncFromGPU(){
    if(!pendingGpuSteps)return true;
    try{
      A.unpackPairRGBA(stateA,stateB,shA.readback(),shB.readback());
    }catch(e){return discardGpuBatch(e);}
    stateA.tick+=pendingGpuSteps;stateB.tick+=pendingGpuSteps;
    pendingGpuSteps=0;log=null;probeCache=null;
    return true;
  }
  function canUseGPU(){
    return backend==="gpu"&&pairedGPU&&stateA.topology==="grid"&&!stateA.agents;
  }
  function advance(steps,recordFrame=true){
    const gpu=canUseGPU();
    try{
      if(gpu){
        if(!pendingGpuSteps)uploadBoth();
        shA.stepGPU(steps,recipeA,stateA.tick+pendingGpuSteps);
        shB.stepGPU(steps,recipeB,stateB.tick+pendingGpuSteps);
        pendingGpuSteps+=steps;
        const checkNow=recordFrame||view.diff||recipeA.rules.u||recipeA.rules.v||recipeB.rules.u||recipeB.rules.v;
        if(checkNow&&!syncFromGPU())return false;
      }else{
        if(!syncFromGPU())return false;
        ({stateA,stateB}=Session.advance(stateA,stateB,recipeA,recipeB,steps));
      }
      revision++;
      if(recordFrame)timeline.record(stateA,stateB,meta());
      render(gpu);
      return true;
    }catch(e){
      if(gpu)return discardGpuBatch(e);
      stop();
      notify(t("推演失败：","Step error: ")+(e.message||e),true);
      return false;
    }
  }
  function playing(){
    return activity?.kind==="frame"||activity?.kind==="delay";
  }
  function runLabels(){
    text("run",playing()?t("Ⅱ 暂停","Ⅱ Pause"):t("▶ 运行","▶ Run"));
    text("fx-note",activity?.bypassFx
      ?t("检测到慢帧 (>42ms)，已自动旁路后处理以保障流畅度。","Slow frame (>42ms): Post-FX auto-bypassed.")
      :t("双层 Bloom 辉光 / 宣纸纤维微凹凸 / 晕影，仅作用于屏幕 RGBA。","Dual-ring Bloom, paper grain & vignette — screen RGBA only."));
  }
  function pause(){
    if(activity?.kind==="frame")cancelAnimationFrame(activity.id);
    if(activity?.kind==="delay")clearTimeout(activity.id);
    activity=null;
    runLabels();
  }
  function stop(){
    if(!playing())return true;
    pause();
    if(!syncFromGPU())return false;
    if(timeline.frameAt(timeline.cursor).tick!==stateB.tick)timeline.record(stateA,stateB,meta());
    render();
    return true;
  }
  function toggleRun(){
    if(playing()){stop();return;}
    let framesSinceRec=0;
    const schedule=(delay=0,bypassFx=false)=>{
      const ticket={kind:delay?"delay":"frame",bypassFx};
      const dispatch=()=>{
        if(activity!==ticket)return;
        if(delay)schedule(0,bypassFx);
        else loop();
      };
      ticket.id=delay?setTimeout(dispatch,delay):requestAnimationFrame(dispatch);
      const previous=activity;
      activity=ticket;
      if(previous?.bypassFx!==bypassFx)runLabels();
    };
    const loop=()=>{
      const t0=performance.now();
      framesSinceRec++;
      const useGpu=canUseGPU();
      const steps=useGpu?gpuBatch:1;
      if(!advance(steps,framesSinceRec%3===0))return;
      lastFrameMs=performance.now()-t0;
      const pacing=S.stepBudget(lastFrameMs,gpuBatch,useGpu);
      gpuBatch=pacing.batch;
      updateVisibility();
      schedule(pacing.delayMs,pacing.bypassFx);
    };
    schedule();
  }
  function prepOverlay(side){
    const glCanvas=$("gl-"+side),ov=$("ov-"+side);
    const w=glCanvas.clientWidth||300,h=glCanvas.clientHeight||300;
    const dpr=Math.min(2,window.devicePixelRatio||1);
    const pw=Math.round(w*dpr),ph=Math.round(h*dpr);
    if(ov.width!==pw||ov.height!==ph){ov.width=pw;ov.height=ph;}
    const ctx=ov.getContext("2d");
    ctx.setTransform(dpr,0,0,dpr,0,0);
    return {ctx,w,h};
  }
  function render(skipUpload=false){
    bridgeUI?.invalidate(timeline);
    fieldUI?.invalidate(revision);
    if(!skipUpload&&!syncFromGPU())return;
    const spec=A.models[model].channels[view.channel];
    const common={model,channel:view.channel,lens:view.lens,palette:view.palette,curve:view.curve,
      min:spec.min,max:spec.max,grid:view.grid,vectors:view.vectors,fx:view.fx,fxBypass:Boolean(activity?.bypassFx),
      probe:view.probe,yaw:view.yaw,pitch:view.pitch,
      skipUpload};
    if(stateA.topology==="icosphere"){
      const isPaper=$("app").dataset.theme==="paper";
      if(view.side!=="b"){
        shA.clearBg(isPaper);
        const {ctx,w,h}=prepOverlay("a");
        projectedA=S.renderSphere(ctx,w,h,stateA,{...common,diff:false,other:null});
      }
      if(view.side!=="a"){
        shB.clearBg(isPaper);
        const {ctx,w,h}=prepOverlay("b");
        projectedB=S.renderSphere(ctx,w,h,stateB,{...common,diff:view.diff,other:view.diff?stateA:null});
      }
    }else if(stateA.topology==="voxel"){
      projectedA=[];projectedB=[];
      const vOpts={...common,slice:view.slice};
      if(view.side!=="b"){
        shA.renderVoxel(stateA,{...vOpts,diff:false,other:null});
        const {ctx,w,h}=prepOverlay("a");
        S.drawVoxelOverlay(ctx,w,h,stateA,{model,lens:view.lens,vectors:view.vectors,probe:view.probe,slice:view.slice,yaw:view.yaw,pitch:view.pitch});
      }
      if(view.side!=="a"){
        shB.renderVoxel(stateB,{...vOpts,diff:view.diff,other:view.diff?stateA:null});
        const {ctx,w,h}=prepOverlay("b");
        S.drawVoxelOverlay(ctx,w,h,stateB,{model,lens:view.lens,vectors:view.vectors,probe:view.probe,slice:view.slice,yaw:view.yaw,pitch:view.pitch});
      }
    }else{
      projectedA=[];projectedB=[];
      if(view.side!=="b"){
        shA.render(pendingGpuSteps?{...stateA,tick:stateA.tick+pendingGpuSteps}:stateA,{...common,diff:false,other:null});
        const {ctx,w,h}=prepOverlay("a");
        S.drawOverlay(ctx,w,h,stateA,{model,probe:view.probe,vectors:view.vectors,lens:view.lens});
      }
      if(view.side!=="a"){
        shB.render(pendingGpuSteps?{...stateB,tick:stateB.tick+pendingGpuSteps}:stateB,{...common,diff:view.diff,other:view.diff?stateA:null});
        const {ctx,w,h}=prepOverlay("b");
        S.drawOverlay(ctx,w,h,stateB,{model,probe:view.probe,vectors:view.vectors,lens:view.lens});
      }
    }
    if(pendingGpuSteps)return;
    const sA=A.stats(stateA,view.channel),sB=A.stats(stateB,view.channel);
    const extraA=stateA.agents?" · "+stateA.agents.x.length+t("个体"," agents"):"";
    const extraB=stateB.agents?" · "+stateB.agents.x.length+t("个体"," agents"):"";
    text("cap-a","A · "+t(...spec.label)+"  μ "+sA.mean.toFixed(4)+extraA);
    let displayed=sB.mean;
    if(view.diff){
      const a=stateA.channels[view.channel],b=stateB.channels[view.channel];
      let delta=0;
      for(let i=0;i<a.length;i++)delta+=Math.abs(b[i]-a[i]);
      displayed=delta/a.length;
    }
    text("cap-b",(view.diff?"|B − A| · ":"B · ")+t(...spec.label)+"  μ "+displayed.toFixed(4)+extraB);
    text("clock","t "+stateB.tick);
    if(inquiryReport&&inquiryReport.log!==log)resetInquiry();
    else if(inquiryReport)showInquiryFrame();
    updateTimelineUI();
    updateProbe();
  }
  function updateTimelineUI(){
    const tl=$("timeline"),len=timeline.length,cur=timeline.cursor;
    tl.max=String(Math.max(0,len-1));
    tl.value=String(cur);
    tl.disabled=len<=1;
    const {ticks,a,b}=timeline.series(view.channel);
    text("timeline-range",len>1?`t ${ticks[0]}–${ticks[len-1]}`:`t ${ticks[0]}`);
    const svg=$("trend");
    const isPaper=$("app").dataset.theme==="paper";
    const colA=isPaper?"#2e6e68":"#6ef0d2",colB=isPaper?"#b8422b":"#ffd187",gridCol=isPaper?"#cfc4ab":"#223a4a";
    const vals=[...a,...b];
    let lo=Math.min(...vals),hi=Math.max(...vals);
    if(hi-lo<1e-4){lo-=.05;hi+=.05;}
    const xOf=i=>len>1?8+264*i/(len-1):140;
    const yOf=v=>60-50*(v-lo)/(hi-lo);
    const poly=arr=>arr.map((v,i)=>xOf(i).toFixed(1)+","+yOf(v).toFixed(1)).join(" ");
    const cx=xOf(cur).toFixed(1);
    svg.innerHTML=`<path d="M8 10H272M8 35H272M8 60H272" stroke="${gridCol}" stroke-width="1"/>`+
      (len>1?`<polyline fill="none" stroke="${colA}" stroke-width="2" points="${poly(a)}"/>
      <polyline fill="none" stroke="${colB}" stroke-width="2" points="${poly(b)}"/>`:"")+
      `<line x1="${cx}" y1="6" x2="${cx}" y2="64" stroke="${isPaper?"#1b2c34":"#e5f1f5"}" stroke-width="1.2" stroke-dasharray="2 2"/>
      <circle cx="${cx}" cy="${yOf(a[cur]).toFixed(1)}" r="3.2" fill="${colA}"/>
      <circle cx="${cx}" cy="${yOf(b[cur]).toFixed(1)}" r="3.2" fill="${colB}"/>`;
    text("trend-legend",t("青线 A 基准 · 金/红线 B 实验（点曲线或拖滑块回看，继续操作自动分叉）",
      "Teal = A control · Amber/red = B experiment (click curve or scrub to fork)"));
    renderKymo();
  }
  function renderKymo(){
    const cv=$("kymo");if(!cv)return;
    const len=timeline.length,cur=timeline.cursor;
    const W=cv.width,H=cv.height,ctx=cv.getContext("2d");
    if(!ctx)return;
    const isPaper=$("app").dataset.theme==="paper";
    ctx.fillStyle=isPaper?"#e8e0cc":"#081523";
    ctx.fillRect(0,0,W,H);
    const spec=A.models[model].channels[view.channel];
    const span=Math.max(1e-6,spec.max-spec.min);
    const stops=S.palettes[view.palette]||S.palettes.lagoon;
    const diffStops=["#0b1d2e","#246b82","#6ef0d2","#ffd187","#ff5e57"];
    const curveFn=occCoordinates.numeric(view.curve||"x",["x"]);
    const bins=stateB.topology==="icosphere"?72:stateB.size;
    const img=ctx.createImageData(W,H);
    const slices=[];
    for(let i=0;i<len;i++){
      const slice=side=>timeline.sliceAt(i,side,view.channel,bins,view.slice);
      if(kymoSide==="a")slices.push(slice("a"));
      else if(kymoSide==="b")slices.push(slice("b"));
      else{
        const sa=slice("a"),sb=slice("b");
        const diff=new Float32Array(sa.length);
        for(let k=0;k<sa.length;k++)diff[k]=Math.min(1,Math.abs(sb[k]-sa[k])/span*2.5);
        slices.push(diff);
      }
    }
    const useDiff=kymoSide==="d";
    for(let y=0;y<H;y++){
      const fi=len>1?Math.min(len-1,Math.floor(y*len/H)):0;
      const line=slices[fi],sn=line.length;
      for(let x=0;x<W;x++){
        const si=Math.min(sn-1,Math.floor(x*sn/W));
        const raw=useDiff?line[si]:Math.max(0,Math.min(1,(line[si]-spec.min)/span));
        const mapped=useDiff?raw:curveFn(raw,0);
        const v=Number.isFinite(mapped)?Math.max(0,Math.min(1,mapped)):raw;
        const [r,g,b]=S.sampleRamp(useDiff?diffStops:stops,v);
        const off=(y*W+x)*4;
        img.data[off]=Math.round(r*255);img.data[off+1]=Math.round(g*255);
        img.data[off+2]=Math.round(b*255);img.data[off+3]=255;
      }
    }
    ctx.putImageData(img,0,0);
    // Dashed horizontal cursor tracking timeline position
    const cy=len>1?Math.round((cur+.5)*H/len):Math.round(H/2);
    ctx.strokeStyle=isPaper?"#1b2c34":"#f4fbff";
    ctx.lineWidth=1.4;ctx.setLineDash([4,3]);
    ctx.beginPath();ctx.moveTo(0,cy);ctx.lineTo(W,cy);ctx.stroke();
    ctx.setLineDash([]);
    const axisDesc=stateB.topology==="icosphere"
      ?t("赤道环剖面（−180°→+180°）· 纵轴为时间 t，点击跳转","Equatorial slice (−180°→+180°) · Y = time t, click to scrub")
      :stateB.topology==="voxel"
      ?t("体素中心射线 X · 纵轴为时间 t，点击跳转","Central voxel X-ray · Y = time t, click to scrub")
      :t("水平中轴线 x · 纵轴为时间 t，点击跳转","Horizontal midline x · Y = time t, click to scrub");
    text("kymo-legend",axisDesc);
  }
  function updateProbe(){
    const id=Math.max(0,Math.min(stateB.count-1,view.probe));
    view.probe=id;
    const chs=A.models[model].channels;
    let loc="";
    if(stateB.topology==="icosphere"){
      const mesh=Sp.icosphere(stateB.size);
      const deg=mesh.deg[id];
      const latDeg=Math.round(mesh.lat[id]*180/Math.PI);
      const lonDeg=Math.round(mesh.lon[id]*180/Math.PI);
      loc=" ("+deg+t("邻","nbr")+" · "+Math.abs(latDeg)+"°"+(latDeg>=0?"N":"S")+", "+Math.abs(lonDeg)+"°"+(lonDeg>=0?"E":"W")+")";
    }else if(stateB.topology==="voxel"){
      const D=stateB.size,p=D*D,vz=Math.floor(id/p),rem=id%p;
      loc=" ("+(rem%D)+", "+Math.floor(rem/D)+", z="+vz+")";
    }else{
      const N=stateB.size;
      loc=" ("+(id%N)+", "+Math.floor(id/N)+")";
    }
    text("probe-title",t("单胞收支拆账 · B #","Single-cell budget · B #")+id+loc);
    $("probe-values").innerHTML="<small>"+chs.map((c,i)=>
      t(...c.label)+": <b>"+stateB.channels[i][id].toFixed(4)+"</b> (A "+stateA.channels[i][id].toFixed(4)+")"
    ).join(" · ")+"</small>";
    const body=$("explain-body");
    body.replaceChildren();
    try{
      if(probeCache?.state!==stateB||probeCache.recipe!==recipeB||probeCache.id!==id||probeCache.tick!==stateB.tick)
        probeCache={state:stateB,recipe:recipeB,id,tick:stateB.tick,info:A.explain(stateB,recipeB,id)};
      const {info}=probeCache;
      for(const term of info.terms){
        const tr=document.createElement("tr");
        const td1=document.createElement("td"),td2=document.createElement("td");
        td1.textContent=t(...term.label);
        td2.textContent=(term.amount>=0?"+":"")+term.amount.toFixed(6);
        td2.className=term.amount>=0?"pos":"neg";
        tr.append(td1,td2);body.append(tr);
      }
      const sumTr=document.createElement("tr");
      sumTr.innerHTML="<th>"+t("单步净变化 (t→t+1)","Net Δ (t→t+1)")+"</th><th>"+
        (info.delta>=0?"+":"")+info.delta.toFixed(6)+"</th>";
      body.append(sumTr);
    }catch(e){
      const tr=document.createElement("tr");
      tr.innerHTML="<td colspan='2'>"+(e.message||"Error")+"</td>";
      body.append(tr);
    }
  }
  function renderKnobs(){
    const host=$("knobs"),meta=A.models[model].paramMeta;
    host.replaceChildren();
    for(const [k,[zh,eng,lo,hi,step]] of Object.entries(meta)){
      const row=document.createElement("label"),inp=document.createElement("input"),out=document.createElement("output");
      row.className="knob";inp.type="range";inp.min=lo;inp.max=hi;inp.step=step;inp.value=recipeB.params[k];
      out.textContent=Number(recipeB.params[k]).toFixed(3);
      inp.oninput=()=>{out.textContent=inp.valueAsNumber.toFixed(3);};
      inp.onchange=()=>{
        if(!syncFromGPU()){inp.value=recipeB.params[k];out.textContent=Number(inp.value).toFixed(3);return;}
        pushUndo(snapshot());
        setB({...recipeB,params:{...recipeB.params,[k]:inp.valueAsNumber}});
        notify(t("已更新 B 参数 "+zh,"Updated B "+eng));
        render();
      };
      row.append(t(zh,eng),inp,out);host.append(row);
    }
  }
  function updateVisibility(){
    $("scene-a").hidden=view.side==="b";
    $("scene-b").hidden=view.side==="a";
    press("side-a",view.side==="a");press("side-b",view.side==="b");press("both",view.side==="both");
    press("diff-btn",view.diff);
    press("tool-probe",view.tool==="probe");press("tool-paint",view.tool==="paint");
    const badge=canUseGPU()?"WebGL2 GPU"+(gpuBatch<4?" ×"+gpuBatch:"")
      :stateA.topology==="icosphere"?t("Icosphere 测地核","Geodesic CPU")
      :stateA.topology==="voxel"?(pairedGPU?t("3D 体素 Raymarch","3D Voxel Raymarch"):t("CPU 体素切片","CPU voxel slice"))
      :stateA.agents?t("CPU 集群耦合","CPU coupled")
      :t("CPU 精确模式","CPU exact");
    $("backend-badge").textContent=badge;
    const a=shA.caps,b=shB.caps;
    $("backend-badge").title=`WebGL2: ${a?.webgl2&&b?.webgl2?"OK":"no"} · Float32 FBO: ${pairedGPU?"OK":"no"} · 2D max ${Math.min(a?.maxTex||0,b?.maxTex||0)} · 3D max ${Math.min(a?.max3D||0,b?.max3D||0)}`+(lastFrameMs>0?` · ${lastFrameMs.toFixed(1)} ms/f`:"");
    const isSphere=recipeA.topology==="icosphere",isVoxel=recipeA.topology==="voxel";
    $("boundary").hidden=isSphere;
    $("slice-row").hidden=!isVoxel;
    if(isVoxel){
      $("slice-z").max=String(recipeA.size-1);
      view.slice=Math.max(0,Math.min(recipeA.size-1,view.slice));
      $("slice-z").value=String(view.slice);
      $("slice-out").textContent=String(view.slice);
    }
    const hasAgents=model==="swarm"||model==="atmosphere"||model==="gravity";
    $("agent-count").hidden=!hasAgents;
    applyDisplayPrefs();
    $("app").dataset.focus=String(focusMode);
    press("focus-btn",focusMode);
    press("simple-btn",!simpleOn);
    press("stage-btn",projectorOn);
    press("theme-btn",themePref!=="auto");
    for(const b of $("lens-pills").querySelectorAll("button"))b.setAttribute("aria-pressed",String(b.dataset.lens===view.lens));
    atlasUI&&atlasUI.recolorTiles();
  }
  // Imported experiments can use any validated size or population.
  function includeCurrent(presets,value){
    return presets.includes(value)?presets:presets.concat(value).sort((a,b)=>a-b);
  }
  function syncSizeOptions(topo,selectedSize){
    if(topo==="icosphere"){
      opts("size",[1,2,3,4],lvl=>"L"+lvl+" · "+(10*Math.pow(4,lvl)+2)+t(" 胞"," cells"),selectedSize);
    }else if(topo==="voxel"){
      opts("size",includeCurrent([12,16,20,24],selectedSize),d=>d+"³ · "+(d*d*d)+t(" 体素"," voxels"),selectedSize);
    }else{
      opts("size",includeCurrent([16,32,64,128,256],selectedSize),n=>n+" × "+n,selectedSize);
    }
  }
  function syncControls(){
    const spec=A.models[model];
    $("model").value=model;
    const topoKeys=spec.allowSphere?(spec.allowVoxel===false?["grid","icosphere"]:["grid","icosphere","voxel"]):["grid"];
    opts("topology",topoKeys,k=>k==="icosphere"?t("均匀球面 · Ico","Geodesic sphere"):k==="voxel"?t("3D 体素立方","3D Voxel volume"):t("平面网格 · 2D","2D Grid"),recipeA.topology);
    syncSizeOptions(recipeA.topology,recipeA.size);
    $("boundary").value=recipeA.boundary;
    if(model==="swarm"||model==="gravity"){
      opts("agent-count",includeCurrent([128,512,1024,2048],recipeA.agentCount),n=>n+(model==="gravity"?t(" 颗星尘"," stars"):t(" 只个体"," agents")),recipeA.agentCount);
    }else if(model==="atmosphere"){
      opts("agent-count",includeCurrent([32,64,128,256],recipeA.agentCount),n=>n+t(" 只浮标"," buoys"),recipeA.agentCount);
    }
    $("seed").value=String(recipeA.seed);
    $("lens").value=view.lens;
    $("palette").value=view.palette;
    $("curve").value=view.curve;
    $("show-grid").checked=view.grid;
    $("show-vectors").checked=view.vectors;
    $("fx-strength").value=String(view.fx);
    $("fx-out").textContent=Number(view.fx).toFixed(2);
    press("fx-toggle",view.fx>0.01);
    text("fx-toggle",view.fx>0.01?t("后处理：开启 (零状态改动)","Post-FX: ON (Read-only)"):t("后处理：关闭","Post-FX: OFF"));
    $("backend").value=backend;
    $("rule-u").value=recipeB.rules.u||"";
    $("rule-v").value=recipeB.rules.v||"";
    opts("channel",spec.channels.map((_,i)=>i),i=>t(...spec.channels[i].label),view.channel);
    text("q-title",t(...spec.question));
    text("q-prompt",t(...spec.prompt));
    renderKnobs();updateVisibility();
  }
  function applyLabels(){
    document.documentElement.lang=t("zh-CN","en");
    inquiryLabels();
    document.title="OCC · "+t("多维场与着色器演化","Multi-field & Shader Lab");
    const langSuffix=en?"?lang=en":"";
    $("home").href="index.html"+langSuffix+"#demo";
    $("link-bio").href="biosphere.html"+langSuffix;
    $("link-world").href="world-lab.html?mode=demo"+(en?"&lang=en":"");
    $("link-life").href="life-lab.html?mode=demo"+(en?"&lang=en":"");
    text("title-name",t("多维场与着色器","Universe & Shaders"));
    text("simple-btn",simpleOn?t("完整研究","Full lab"):t("回精简课堂","Simple view"));
    text("stage-btn",projectorOn?t("退出大屏","Normal text"):t("大屏字号","Large text"));
    text("theme-btn",themePref==="light"?t("亮屏投影","Bright"):themePref==="dark"?t("暗光机房","Dark"):t("外观:自动","Theme: Auto"));
    text("focus-btn",focusMode?t("退出专注","Exit focus"):t("专注画布","Focus"));
    text("lang",t("English","中文"));
    text("diff-btn",t("差异 |B−A|","Diff |B−A|"));
    text("tool-probe",t("观测拆账","Probe"));
    text("tool-paint",t("扰动画笔","Perturb"));
    runLabels();
    text("reset",t("复位","Reset"));
    text("tab-lab",t("实验","Lab"));text("tab-atlas",t("相图","Atlas"));
    text("tab-code",t("公式","Rules"));text("tab-info",t("信息","Signal"));
    infoUI&&infoUI.applyLabels();
    text("tab-art",t("透镜","Lens"));text("tab-work",t("作品","Work"));
    text("kymo-title",t("时空剖面 (Kymograph)","Space-Time Kymograph"));
    atlasUI&&atlasUI.applyLabels();
    bridgeUI&&bridgeUI.applyLabels();
    text("seed-label",t("种子","Seed"));
    text("slice-label",t("Z 剖切层","Z Slice"));
    text("apply-space",t("重建空间","Rebuild"));
    text("param-title",t("B 案参数（A 保持基准）","B Parameters (A stays control)"));
    text("sync-ab",t("同步 B 到 A","Sync B → A"));
    text("default-b",t("恢复默认 B","Reset B"));
    text("trend-title",t("双轨演化趋势与分叉回放","A/B Trend & Branch Scrub"));
    text("th-term",t("作用项","Term"));text("th-val",t("增量 Δ","Delta"));
    text("rule-title",t("双后端公式 · 覆写 B 案（留空用内置模型）","Dual-compiled rules · Override B (blank = built-in)"));
    text("graph-u",t("规则图","Graph"));text("graph-v",t("规则图","Graph"));
    text("apply-rules",t("编译并应用到 B","Compile & Apply B"));
    text("clear-rules",t("恢复内置演化","Built-in model"));
    text("var-hint",t("同一公式同步编译为 CPU 精确函数与 WebGL2 GLSL 着色器。点击插入变量：","One expression compiles to both CPU exact math and WebGL2 GLSL. Click to insert:"));
    text("parity-title",t("GPU vs CPU 数值一致性核验","GPU vs CPU Parity Check"));
    text("parity-desc",t("平面无粒子模型可在支持 WebGL2 浮点计算的设备上比较当前通道的十步偏差。其他模式仅测 CPU。","Compare the current channel over ten steps on a particle-free grid with WebGL2 float support. Other modes measure CPU only."));
    text("verify-parity",t("核验 10 步偏差","Verify 10-step parity"));
    fieldUI.applyLabels();
    text("lens-title",t("着色透镜与画风（零状态改动）","Stylized Lens (Read-only)"));
    text("lbl-grid",t("显示离散网格/测地边界（网格透镜）","Show discrete/geodesic grid lines"));
    text("lbl-vectors",t("叠加矢量风箭头与集群个体","Overlay wind vectors & swarm agents"));
    text("lbl-fx",t("后处理强度","Post-FX"));
    text("curve-title",t("可编程色标着色器曲线","Programmable Color Curve"));
    text("curve-graph",t("规则图","Graph"));
    text("curve-apply",t("编译色标","Apply curve"));text("curve-reset",t("线性 x","Linear x"));
    text("curve-hint",t("色标表达式仅改变呈现，绝不改变演化状态。","Color curve changes visuals without altering simulation state."));
    text("export-title",t("现场保存与数据导出","Session & Data Export"));
    text("export-desc",t("保存双轨起点、干预记录和核对数据。GPU 或长程实验保留精确检查点，从该步核验接续。","Save both runs, edits and reference data. GPU and long runs resume from an exact checkpoint with a local verification step."));
    text("save-json",t("保存现场 JSON","Save JSON"));text("load-json",t("载入复验 JSON","Load JSON"));
    text("save-exhibit",t("离线展页 HTML","Offline Exhibit"));
    text("tour-start",t("启动跨台教学剧本 (4 步)","Start Cross-Lab Tour (4 steps)"));
    text("links-title",t("关联实验台","Related labs"));
    text("link-bio",t("生态演化 ↗","Living worlds ↗"));
    text("link-world",t("世界生成 ↗","World growth ↗"));
    text("link-life",t("生命游戏 ↗","Conway’s Life ↗"));
    opts("model",Object.keys(A.models),k=>t(...A.models[k].name),model);
    const lensNames={
      grid:["离散网格","Grid"],field:["物理场","Field"],relief:["3D浮雕","Relief"],
      aurora:["星云极光","Aurora"],ink:["东方水墨","Ink"],engraving:["铜版蚀刻","Engraving"]
    };
    opts("lens",allLenses,k=>t(...lensNames[k]),view.lens);
    $("lens-pills").replaceChildren(...allLenses.map(k=>{
      const b=document.createElement("button");b.type="button";b.dataset.lens=k;
      b.textContent=t(...lensNames[k]);
      b.onclick=()=>{view.lens=k;$("lens").value=k;updateVisibility();render();};
      return b;
    }));
    opts("boundary",["torus","clamp"],k=>k==="torus"?t("周期环面 (Torus)","Torus wrap"):t("反射边界 (Clamp)","Clamped edges"),recipeA.boundary);
    opts("palette",Object.keys(S.palettes),k=>t({lagoon:"晴湾",dusk:"暮色",ink:"水墨",nebula:"星云",aurora:"极光",vermilion:"朱砂金箔"}[k],
      {lagoon:"Lagoon",dusk:"Dusk",ink:"Ink",nebula:"Nebula",aurora:"Aurora",vermilion:"Vermilion & gold"}[k]),view.palette);
    opts("backend",pairedGPU?["gpu","cpu"]:["cpu"],k=>k==="gpu"?t("WebGL2 GPU 加速","WebGL2 GPU"):t("CPU Float32 精确","CPU Float32 exact"),backend);
    const presets=[
      {id:"turing-sphere",zh:"球面图灵斑图",en:"Spherical Turing",model:"coral",topo:"icosphere",size:3,lens:"aurora",steps:90},
      {id:"global-slime",zh:"球面黏菌航线",en:"Global slime web",model:"swarm",topo:"icosphere",size:3,agents:1024,lens:"aurora",steps:36},
      {id:"sphere-galaxy",zh:"球面双星潮汐环",en:"Orbital sphere ring",model:"gravity",topo:"icosphere",size:3,agents:1024,lens:"aurora",steps:30},
      {id:"voxel-coral",zh:"3D 体素海绵",en:"3D Voxel sponge",model:"coral",topo:"voxel",size:16,lens:"relief",steps:48},
      {id:"voxel-slime",zh:"3D 立体黏菌",en:"3D Voxel slime",model:"swarm",topo:"voxel",size:12,agents:512,lens:"aurora",steps:24},
      {id:"voxel-galaxy",zh:"3D 引力星团",en:"3D Voxel galaxy",model:"gravity",topo:"voxel",size:12,agents:512,lens:"aurora",steps:24},
      {id:"rain-shadow",zh:"行星地形雨影",en:"Planet rain shadow",model:"planet",topo:"icosphere",size:3,lens:"relief",steps:24},
      {id:"binary-galaxy",zh:"双星引力星系",en:"Binary galaxy",model:"gravity",topo:"grid",size:64,agents:1024,lens:"aurora",steps:30},
      {id:"slime-maze",zh:"千体黏菌寻路",en:"1024-agent maze",model:"swarm",topo:"grid",size:64,agents:1024,lens:"engraving",steps:36},
      {id:"antipode-wave",zh:"球面波对跖干涉",en:"Antipode waves",model:"nebula",topo:"icosphere",size:3,lens:"aurora",steps:18}
    ];
    $("presets").replaceChildren(...presets.map(p=>{
      const b=document.createElement("button");b.type="button";b.dataset.preset=p.id;
      b.textContent=t(p.zh,p.en);
      b.onclick=()=>{
        if(!rebuild(p.model,p.topo,p.size,42,"torus",p.agents))return;
        view.lens=p.lens;
        const chunks=Math.min(12,Math.max(4,Math.round(p.steps/6)));
        const stepSize=Math.max(1,Math.floor(p.steps/chunks));
        let left=p.steps;
        while(left>0){const s=Math.min(stepSize,left);if(!advance(s,true))return;left-=s;}
        syncControls();render();
        notify(t("已载入探究课例：","Loaded inquiry preset: ")+t(p.zh,p.en));
      };
      return b;
    }));
    $("vars").replaceChildren();
    for(const v of A.variables){
      const b=document.createElement("button");b.type="button";b.textContent=v;
      b.onclick=()=>{focusedRule.setRangeText(v,focusedRule.selectionStart,focusedRule.selectionEnd,"end");focusedRule.focus();};
      $("vars").append(b);
    }
    syncControls();
  }
  const tabIds=["lab","atlas","code","art","info","work"];
  function setTab(next){
    if(tab!==next)$("scroll").scrollTop=0;
    tab=next;
    for(const k of tabIds){
      $("pane-"+k).hidden=tab!==k;press("tab-"+k,tab===k);
    }
    if(next==="info"&&infoUI)infoUI.refresh();
    if(next==="atlas"&&atlasUI){atlasUI.syncAxes();atlasUI.renderMatrix();}
  }
  function rebuild(newModel,newTopo,newSize,newSeed,newBoundary,newAgents){
    if(!stop()){$("model").value=model;return false;}
    atlasUI&&atlasUI.stopSweep();pushUndo(snapshot());
    model=newModel;
    recipeA=A.defaultRecipe(model,newSize,newSeed,false,newTopo,newAgents);
    recipeA.boundary=recipeA.topology==="icosphere"?"torus":newBoundary;
    recipeB=A.defaultRecipe(model,newSize,newSeed,true,newTopo,newAgents);
    recipeB.boundary=recipeA.boundary;
    stateA=A.start(recipeA);stateB=A.start(recipeB);
    log=Session.origin(recipeA,recipeB);revision++;
    timeline=A.createTimeline(stateA,stateB,64,meta());
    atlasUI&&atlasUI.reset();
    view.channel=A.models[model].defaultView;
    view.probe=stateB.topology==="icosphere"?0:stateB.topology==="voxel"?Math.floor(stateB.count/2):Math.floor(stateB.size/2)*stateB.size+Math.floor(stateB.size/2);
    if(stateB.topology==="voxel")view.slice=stateB.size-1;
    if(model==="gravity"){view.palette="aurora";view.lens="aurora";}
    else if(model==="nebula"||model==="swarm")view.palette="nebula";
    else if(view.palette==="nebula"||view.palette==="aurora")view.palette="lagoon";
    pendingGpuSteps=0;uploadBoth();syncControls();atlasUI&&atlasUI.syncAxes(true);atlasUI&&atlasUI.renderMatrix();render();
    return true;
  }

  for(const k of tabIds)$("tab-"+k).onclick=()=>setTab(k);
  for(const [id,val] of [["kymo-b","b"],["kymo-a","a"],["kymo-d","d"]]){
    $(id).onclick=()=>{
      kymoSide=val;
      press("kymo-b",val==="b");press("kymo-a",val==="a");press("kymo-d",val==="d");
      renderKymo();
    };
  }
  $("kymo").onclick=e=>{
    if(timeline.length<=1)return;
    const rect=$("kymo").getBoundingClientRect();
    const ratio=Math.max(0,Math.min(1,(e.clientY-rect.top)/Math.max(1,rect.height)));
    scrubTo(Math.min(timeline.length-1,Math.floor(ratio*timeline.length)));
  };

  /* ── Modular Atlas & Bridge UI Controllers ── */
  const uiHost={
    $,t,text,opts,notify,stop,setTab,
    isEn:()=>en,sessionData,
    getCtx:()=>({model,recipeA,recipeB,stateA,stateB,view,timeline,revision}),
    replaceSession,
    chooseRule(next){
      replaceSession({model,recipeA,recipeB:next,stateA:A.clone(stateB),stateB:A.clone(stateB),view:{...view,side:"both",diff:false}});
      atlasUI.reset();atlasUI.syncAxes(true);atlasUI.renderMatrix();
    }
  };
  fieldUI=UniverseParallel.create(uiHost);
  infoUI=UniverseInformation.create(uiHost);
  atlasUI=UniverseAtlasUI.create(uiHost);
  bridgeUI=UniverseBridgeUI.create({...uiHost,stopAtlas:()=>atlasUI.reset(),syncAtlasAxes:f=>atlasUI.syncAxes(f)});
  $("model").onchange=()=>{
    const nextModel=$("model").value;
    const nextTopo=A.models[nextModel].defaultTopology||"grid";
    const nextSize=nextTopo==="icosphere"?3:64;
    rebuild(nextModel,nextTopo,nextSize,recipeA.seed,recipeA.boundary,undefined);
  };
  $("topology").onchange=()=>{
    const nextTopo=$("topology").value;
    syncSizeOptions(nextTopo,nextTopo==="icosphere"?3:nextTopo==="voxel"?16:64);
    $("boundary").hidden=nextTopo==="icosphere";
  };
  $("slice-z").oninput=()=>{
    view.slice=Number($("slice-z").value);
    $("slice-out").textContent=String(view.slice);
    render();
  };
  $("apply-space").onclick=()=>{
    const topo=$("topology").value,sz=Number($("size").value),sd=Number($("seed").value),bd=$("boundary").value;
    const ac=$("agent-count").hidden?undefined:Number($("agent-count").value);
    if(!Number.isInteger(sd)||sd<0||sd>999999){notify(t("种子须为 0 至 999999 整数。","Seed must be 0–999999."),true);return;}
    if(!rebuild(model,topo,sz,sd,bd,ac))return;
    notify(t("空间已重建。","Space rebuilt."));
  };
  $("run").onclick=toggleRun;
  function manualStep(steps){
    if(!stop())return;
    const before=snapshot();
    if(advance(steps))pushUndo(before);
  }
  $("step1").onclick=()=>manualStep(1);
  $("step24").onclick=()=>manualStep(24);
  $("reset").onclick=()=>{
    if(!stop())return;
    pushUndo(snapshot());
    stateA=A.start(recipeA);stateB=A.start(recipeB);
    log=Session.origin(recipeA,recipeB);revision++;
    timeline=A.createTimeline(stateA,stateB,64,meta());
    pendingGpuSteps=0;uploadBoth();render();
  };
  function scrubTo(idx){
    if(!stop())return;
    const res=timeline.seek(idx);
    stateA=res.stateA;stateB=res.stateB;revision++;
    if(res.meta)({recipeA,recipeB,log}=res.meta);
    else log=Session.origin(recipeA,recipeB,stateA,stateB);
    syncControls();
    pendingGpuSteps=0;uploadBoth();render();
  }
  $("timeline").oninput=()=>scrubTo(Number($("timeline").value));
  $("trend").onclick=e=>{
    if(timeline.length<=1)return;
    const rect=$("trend").getBoundingClientRect();
    const ratio=Math.max(0,Math.min(1,(e.clientX-rect.left-8)/Math.max(1,rect.width-16)));
    scrubTo(Math.round(ratio*(timeline.length-1)));
  };
  $("undo").onclick=()=>travel(past,future);
  $("redo").onclick=()=>travel(future,past);
  const inquiryChoices={off:0,half:.2,double:.8,same:.4};
  const guesses={more:["更多","More"],equal:["一样多","Same"],less:["更少","Fewer"]};
  let inquiryGuess="",inquiryReport=null,inquiryError="",draftFormula=null;
  function inquiryFormula(){
    const choice=$("inquiry-rule").value;
    return choice==="custom"?$("inquiry-formula").value.trim():
      "v + rate*(1-s)*"+inquiryChoices[choice]+"*lapV + rate*u*v*v - rate*(feed+kill)*v";
  }
  function inquiryLabels(){
    text("inquiry-title",t("珊瑚里的 V 不扩散，高浓度区会缩小吗？","Would stopping diffusion shrink the coral’s dense patches?"));
    text("inquiry-setup",t("同一片珊瑚，32×32 格，种子 42。A 的 V 扩散系数是 0.4。B 只改每格下一步的 V 浓度公式。","Start both corals on the same 32×32 grid, seed 42. A uses a diffusion coefficient of 0.4. Change only the rule for each cell’s next V concentration in B."));
    text("inquiry-label",t("① 改 B 的规则","① Change B’s rule"));
    const rules={off:t("停止扩散 · 0","No diffusion · 0"),half:t("扩散减半 · 0.2","Half diffusion · 0.2"),same:t("保持原样 · 0.4","Unchanged · 0.4"),double:t("扩散加倍 · 0.8","Double diffusion · 0.8"),custom:t("自己写 V 的公式","Write a V formula")};
    text("inquiry-measure-label",t("只改统计门槛，再数一次　V ≥","Recount the same state at V ≥"));
    opts("inquiry-rule",Object.keys(rules),key=>rules[key]);
    text("inquiry-help",t("下一步的 V。v 是本格浓度，lapV 是四邻平均浓度减去 v。试把 lapV 前的系数改成 0.2。","Next V. v is this cell’s concentration. lapV is the four neighbours’ mean minus v. Try 0.2 before lapV."));
    text("inquiry-question",t("② 先猜第 24 步，B 中 V ≥ 0.2 的格子比 A……","② Predict how many cells will have V ≥ 0.2 in B at step 24, compared with A."));
    for(const [key,label] of Object.entries(guesses))text("inquiry-"+key,t(...label));
    text("inquiry-run",t("③ 对照跑 24 步","③ Compare 24 steps"));
    text("inquiry-undo",t("撤销改动","Undo"));
    showInquiry();
  }
  function inquiryCount(state,cutoff=.2){
    return state.channels[1].reduce((total,v)=>total+(v>=cutoff?1:0),0);
  }
  function showInquiryFrame(){
    const frame=$("inquiry-frame"),cutoff=Number($("inquiry-cutoff").value)||.2;
    $("inquiry-measure").hidden=!inquiryReport;
    frame.hidden=!inquiryReport||(stateB.tick===24&&cutoff===.2);
    if(!frame.hidden)frame.textContent=t(`当前第 ${stateB.tick} 步`,`Viewing step ${stateB.tick}`)+" · A "+inquiryCount(stateA,cutoff)+" · B "+inquiryCount(stateB,cutoff)+t(" 格"," cells");
  }
  $("inquiry-cutoff").onchange=showInquiryFrame;
  function showInquiry(){
    showInquiryFrame();
    for(const key of Object.keys(guesses))press("inquiry-"+key,key===inquiryGuess);
    $("inquiry-run").disabled=!inquiryGuess;
    $("inquiry-editor").hidden=$("inquiry-rule").value!=="custom";
    $("inquiry-result").toggleAttribute("data-error",Boolean(inquiryError));
    if(inquiryReport){
      const {a,b,first,guess}=inquiryReport,delta=b-a;
      const result=t(...guesses[delta>0?"more":delta<0?"less":"equal"]);
      const counts="A "+a+" · B "+b+" · Δ "+(delta>0?"+":"")+delta;
      const prediction=t(...guesses[guess]);
      text("inquiry-result",t(`第 24 步 · CPU · V ≥ 0.2\n${counts} 格\n预测「${prediction}」，实测「${result}」。`,`Step 24 · CPU · V ≥ 0.2\n${counts} cells\nPrediction “${prediction}” · observed “${result}”. `)+
        (first?t(`第 ${first} 步格数首次不同。拖动时间轴回看。`,`Counts first differ at step ${first}. Rewind the timeline to inspect.`):t("24 步内格数始终相同。","Counts match through step 24.")));
    }else text("inquiry-result",inquiryError?t("B 公式未应用，请检查。","Check B’s formula. No changes applied. ")+inquiryError:"");
  }
  function resetInquiry(guess=""){
    inquiryGuess=guess;inquiryReport=null;inquiryError="";showInquiry();
  }
  $("inquiry-rule").onchange=()=>{
    if($("inquiry-rule").value==="custom")$("inquiry-formula").value=draftFormula??$("inquiry-formula").value;
    else $("inquiry-formula").value=inquiryFormula();
    resetInquiry();
  };
  $("inquiry-formula").oninput=()=>{draftFormula=$("inquiry-formula").value;resetInquiry();};
  for(const key of Object.keys(guesses))$("inquiry-"+key).onclick=()=>resetInquiry(key);
  $("inquiry-undo").onclick=$("undo").onclick;
  $("inquiry-run").onclick=()=>{
    if(!inquiryGuess)return;
    try{
      // Finish the trial off-screen before pausing or replacing the current experiment.
      const a=A.defaultRecipe("coral",32,42),b=A.validateRecipe({...a,rules:{v:inquiryFormula()}});
      if(backend==="gpu")S.buildSimShader(b);
      const context={recipeA:a,recipeB:b,log:Session.origin(a,b)};
      let left=A.start(a),right=A.start(b);
      const frames=A.createTimeline(left,right,64,context);
      const report={log:context.log,guess:inquiryGuess,first:null};
      for(let tick=1;tick<=24;tick++){
        ({stateA:left,stateB:right}=Session.advance(left,right,a,b,1));
        frames.record(left,right,context);
        report.a=inquiryCount(left);report.b=inquiryCount(right);
        if(!report.first&&report.a!==report.b)report.first=tick;
      }
      let probe=right.channels[1].findIndex((v,i)=>(v>=.2)!==(left.channels[1][i]>=.2));
      if(probe<0)probe=left.channels[1].findIndex(v=>v>=.2);
      if(!stop())return;
      atlasUI.stopSweep();
      replaceSession({...context,model:a.model,stateA:left,stateB:right,timeline:frames,
        view:{...view,channel:1,side:"both",diff:false,tool:"probe",probe:Math.max(0,probe),slice:0}});
      atlasUI.reset();atlasUI.syncAxes(true);atlasUI.renderMatrix();
      $("inquiry-cutoff").value="0.2";
      inquiryReport=report;inquiryGuess="";inquiryError="";
    }catch(e){inquiryError=e.message;}
    showInquiry();
  };
  $("backend").onchange=()=>{
    if(!stop()){$("backend").value=backend;return;}
    backend=$("backend").value;uploadBoth();updateVisibility();render();
  };
  $("lens").onchange=()=>{view.lens=$("lens").value;updateVisibility();render();};
  $("focus-btn").onclick=()=>{
    focusMode=!focusMode;
    text("focus-btn",focusMode?t("退出专注","Exit focus"):t("专注画布","Focus"));
    updateVisibility();render();
  };
  $("simple-btn").onclick=()=>{
    simpleOn=!simpleOn;
    writePref("occ-simple-universe",simpleOn?"on":"off");
    applyDisplayPrefs();
    text("simple-btn",simpleOn?t("完整研究","Full lab"):t("回精简课堂","Simple view"));
    press("simple-btn",!simpleOn);
    render();
  };
  $("stage-btn").onclick=()=>{
    projectorOn=!projectorOn;
    writePref("occ-projector",projectorOn?"on":"off");
    applyDisplayPrefs();
    text("stage-btn",projectorOn?t("退出大屏","Normal text"):t("大屏字号","Large text"));
    press("stage-btn",projectorOn);
    render();
  };
  $("theme-btn").onclick=()=>{
    themePref=themePref==="auto"?"light":themePref==="light"?"dark":"auto";
    writePref("occ-theme",themePref);
    applyDisplayPrefs();
    text("theme-btn",themePref==="light"?t("亮屏投影","Bright"):themePref==="dark"?t("暗光机房","Dark"):t("外观:自动","Theme: Auto"));
    press("theme-btn",themePref!=="auto");
    render();
  };
  $("channel").onchange=()=>{fieldUI.clear();view.channel=Number($("channel").value);render();};
  $("palette").onchange=()=>{view.palette=$("palette").value;render();};
  $("show-grid").onchange=()=>{view.grid=$("show-grid").checked;render();};
  $("show-vectors").onchange=()=>{view.vectors=$("show-vectors").checked;render();};
  $("fx-strength").oninput=()=>{
    view.fx=Number($("fx-strength").value);
    $("fx-out").textContent=view.fx.toFixed(2);
    press("fx-toggle",view.fx>0.01);
    text("fx-toggle",view.fx>0.01?t("后处理：开启 (零状态改动)","Post-FX: ON (Read-only)"):t("后处理：关闭","Post-FX: OFF"));
    render();
  };
  $("fx-toggle").onclick=()=>{
    view.fx=view.fx>0.01?0:.55;
    $("fx-strength").value=String(view.fx);
    $("fx-out").textContent=view.fx.toFixed(2);
    press("fx-toggle",view.fx>0.01);
    text("fx-toggle",view.fx>0.01?t("后处理：开启 (零状态改动)","Post-FX: ON (Read-only)"):t("后处理：关闭","Post-FX: OFF"));
    render();
  };
  $("side-a").onclick=()=>{view.side="a";updateVisibility();render();};
  $("side-b").onclick=()=>{view.side="b";updateVisibility();render();};
  $("both").onclick=()=>{view.side="both";updateVisibility();render();};
  $("diff-btn").onclick=()=>{view.diff=!view.diff;updateVisibility();render();};
  $("tool-probe").onclick=()=>{view.tool="probe";updateVisibility();};
  $("tool-paint").onclick=()=>{view.tool="paint";updateVisibility();};
  $("sync-ab").onclick=()=>{
    if(!stop())return;
    pushUndo(snapshot());
    intervention({kind:"sync"});
    recipeA={...recipeB,params:{...recipeB.params},rules:{...recipeB.rules}};stateA=A.clone(stateB);
    pendingGpuSteps=0;uploadBoth();render();
    notify(t("已将 B 案参数与状态同步至 A。","Synced B settings & state to A."));
  };
  $("default-b").onclick=()=>{
    if(!stop())return;
    pushUndo(snapshot());
    setB({...A.defaultRecipe(model,recipeA.size,recipeA.seed,true,recipeA.topology,recipeA.agentCount),boundary:recipeA.boundary});
    syncControls();render();
  };
  for(const el of [$("rule-u"),$("rule-v")])el.onfocus=()=>{focusedRule=el;};
  $("apply-rules").onclick=()=>{
    if(!stop())return;
    try{
      const nextRules={};
      if($("rule-u").value.trim())nextRules.u=$("rule-u").value.trim();
      if($("rule-v").value.trim())nextRules.v=$("rule-v").value.trim();
      const validated=A.validateRecipe({...recipeB,rules:nextRules});
      if(canUseGPU())S.buildSimShader(validated);
      pushUndo(snapshot());
      setB(validated);
      render();
      notify(t("公式已通过检查并应用到 B。","Formulas checked and applied to B."));
    }catch(e){notify(t("表达式检查失败：","Formula error: ")+(e.message||e),true);}
  };
  $("clear-rules").onclick=()=>{
    if(!stop())return;
    pushUndo(snapshot());
    setB({...recipeB,rules:{}});$("rule-u").value="";$("rule-v").value="";render();
    notify(t("已恢复内置演化方程。","Restored built-in equations."));
  };
  function openRuleGraph(which){
    if(!stop())return;
    const id=view.probe;
    const cell=A.ruleInputs(stateB,recipeB,id,which);
    const vars=Object.fromEntries(A.variables.map(k=>[k,k]));
    const box=$("rule-"+which);
    occRuleGraph.open({
      kind:"universe",source:box.value.trim()||(which==="u"?"u + feed * lapU":"v + 0.14 * lapV"),
      english:en,title:which.toUpperCase()+" · #"+id,variables:vars,output:which.toUpperCase(),cell,
      preview(src){
        const r=A.validateRecipe({...recipeB,rules:{...recipeB.rules,[which]:src}});
        const next=A.step(stateB,r);
        const idx=which==="u"?0:1;
        return "#"+id+"  "+stateB.channels[idx][id].toFixed(4)+" → "+next.channels[idx][id].toFixed(4);
      },
      commit(src){box.value=src;notify(t("已写回表达式，点击编译应用。","Expression updated. Click Compile & Apply."));}
    });
  }
  $("graph-u").onclick=()=>openRuleGraph("u");
  $("graph-v").onclick=()=>openRuleGraph("v");
  $("curve-graph").onclick=()=>{
    if(!stop())return;
    occRuleGraph.open({
      kind:"ink",source:$("curve").value||"x",english:en,title:t("色标曲线","Color curve"),
      variables:{x:t("归一化值","Normalized value")},output:t("输出位置","Ramp position"),cell:{x:.5},
      preview(src){const f=occCoordinates.numeric(src,["x"]);return [0,.25,.5,.75,1].map(x=>x+"→"+Math.max(0,Math.min(1,f(x,0))).toFixed(2)).join("  ");},
      commit(src){$("curve").value=src;}
    });
  };
  $("curve-apply").onclick=()=>{
    try{
      occCoordinates.glsl($("curve").value,["x"]);
      view.curve=$("curve").value;render();
      notify(t("着色器色标已更新（底层状态未变）。","Shader curve updated (state unchanged)."));
    }catch(e){notify(t("色标公式无效：","Invalid curve: ")+(e.message||e),true);}
  };
  $("curve-reset").onclick=()=>{$("curve").value=view.curve="x";render();};
  function measureParity(){
    if(!stop())return;
    if(stateB.topology==="voxel"){
      const t0=performance.now();
      let st=A.clone(stateB);
      for(let i=0;i<10;i++)st=A.step(st,recipeB);
      const ms=performance.now()-t0;
      text("parity-box",
        t("3D 立方体素空间（"+stateB.size+"³ = "+stateB.count+" 体素 · 6 邻域）：\n",
          "3D Voxel volume ("+stateB.size+"³ = "+stateB.count+" voxels · 6-neighbor):\n")+
        t("10 步 CPU Float32 精确推演：","10-step CPU Float32 exact: ")+ms.toFixed(2)+" ms\n"+
        t("仅测 CPU 演化，未测 GPU 偏差。","CPU simulation only. GPU drift was not measured.")
      );
      return;
    }
    if(stateB.topology==="icosphere"){
      const mesh=Sp.icosphere(stateB.size);
      const t0=performance.now();
      let st=A.clone(stateB);
      for(let i=0;i<10;i++)st=A.step(st,recipeB);
      const ms=performance.now()-t0;
      text("parity-box",
        t("均匀二十面体球面（L"+stateB.size+" · "+mesh.count+"胞，欧拉 V−E+F="+(mesh.count-mesh.edgeCount+mesh.faceCount)+"）：\n",
          "Geodesic icosphere (L"+stateB.size+" · "+mesh.count+" cells, Euler V−E+F="+(mesh.count-mesh.edgeCount+mesh.faceCount)+"):\n")+
        t("10 步测地精确推演：","10-step geodesic exact: ")+ms.toFixed(2)+" ms\n"+
        t("12 个五边形 + "+(mesh.count-12)+" 个六边形 · 未测 GPU 偏差","12 pentagons + "+(mesh.count-12)+" hexagons · GPU drift not measured")
      );
      return;
    }
    if(!shB.gpuAvailable||stateB.agents){
      if(stateB.agents){
        const t0=performance.now();
        let st=A.clone(stateB);
        for(let i=0;i<10;i++)st=A.step(st,recipeB);
        const ms=performance.now()-t0;
        text("parity-box",
          t("双向耦合集群（"+stateB.agents.x.length+" 个体，空间分桶 O(M)）：\n","Coupled swarm ("+stateB.agents.x.length+" agents, O(M) binning):\n")+
          t("10 步 CPU Float32 精确推演：","10-step CPU Float32 exact: ")+ms.toFixed(2)+" ms\n"+
          t("仅测本机 CPU，未测跨设备偏差。","Local CPU only. Cross-device drift was not measured.")
        );
      }else{
        text("parity-box",t("当前设备未启用 WebGL2 浮点纹理，使用 CPU 精确模式。","WebGL2 float FBO unavailable; running exact CPU mode."));
      }
      return;
    }
    const t0=performance.now();
    let cpuSt=A.clone(stateB);
    for(let i=0;i<10;i++)cpuSt=A.step(cpuSt,recipeB);
    const cpuMs=performance.now()-t0;
    shB.upload(stateB);
    const t1=performance.now();
    shB.stepGPU(10,recipeB,stateB.tick);
    const gpuRgba=shB.readback();
    const gpuMs=performance.now()-t1;
    uploadBoth();
    const {maxDiff,meanDiff}=A.compareBackends(cpuSt,gpuRgba,view.channel);
    text("parity-box",
      t("10 步对比（"+stateB.size+"×"+stateB.size+"）：\n","10-step parity ("+stateB.size+"×"+stateB.size+"):\n")+
      "CPU Float32: "+cpuMs.toFixed(2)+" ms\n"+
      "WebGL2 GPU:  "+gpuMs.toFixed(2)+" ms\n"+
      t("通道 ","Channel ")+A.models[model].channels[view.channel].name+"\n"+
      "max |GPU−CPU|:  "+maxDiff.toExponential(2)+"\n"+
      "mean |GPU−CPU|: "+meanDiff.toExponential(2)
    );
  }
  $("verify-parity").onclick=()=>{
    try{measureParity();}
    catch(e){uploadBoth();text("parity-box",t("核验失败，未取得偏差。","Check failed. No measured drift. ")+e.message);}
  };

  for(const side of ["a","b"]){
    const canvas=$("gl-"+side);
    let dragging=false,rotating=false,startX=0,startY=0,baseYaw=0,basePitch=0,moved=false;
    function actGrid(e){
      const rect=canvas.getBoundingClientRect();
      const N=stateB.size;
      const cx=Math.max(0,Math.min(N-1,Math.floor((e.clientX-rect.left)/rect.width*N)));
      const cy=Math.max(0,Math.min(N-1,Math.floor((e.clientY-rect.top)/rect.height*N)));
      view.probe=cy*N+cx;
      if(view.tool==="paint"&&side==="b"){
        if(!syncFromGPU())return;
        brush();
        uploadBoth();
      }
      render();
    }
    function actSphere(e){
      const rect=canvas.getBoundingClientRect();
      const x=e.clientX-rect.left,y=e.clientY-rect.top;
      const hit=Sp.pick(side==="a"?projectedA:projectedB,x,y);
      if(hit<0)return;
      view.probe=hit;
      if(view.tool==="paint"&&side==="b"){
        brush();
      }
      render();
    }
    canvas.onpointerdown=e=>{
      if(e.button!==0)return;
      if(view.tool==="paint"&&side==="b"&&(stateB.topology!=="voxel"||view.lens==="grid")){
        if(!stop())return;
        pushUndo(snapshot());dragging=true;canvas.setPointerCapture(e.pointerId);
      }
      if(stateB.topology==="icosphere"||(stateB.topology==="voxel"&&view.lens!=="grid")){
        startX=e.clientX;startY=e.clientY;baseYaw=view.yaw;basePitch=view.pitch;moved=false;
        if(stateB.topology==="icosphere"&&view.tool==="paint"&&side==="b"){
          actSphere(e);
        }else{
          rotating=true;canvas.setPointerCapture(e.pointerId);
        }
        return;
      }
      if(stateB.topology==="voxel"&&view.lens==="grid"){
        const rect=canvas.getBoundingClientRect(),D=stateB.size;
        const cx=Math.max(0,Math.min(D-1,Math.floor((e.clientX-rect.left)/rect.width*D)));
        const cy=Math.max(0,Math.min(D-1,Math.floor((e.clientY-rect.top)/rect.height*D)));
        view.probe=(view.slice*D+cy)*D+cx;
        if(view.tool==="paint"&&side==="b"){
          brush();
        }
        render();
        return;
      }
      actGrid(e);
    };
    canvas.onpointermove=e=>{
      if(stateB.topology==="icosphere"||(stateB.topology==="voxel"&&view.lens!=="grid")){
        if(rotating){
          const dx=e.clientX-startX,dy=e.clientY-startY;
          if(Math.hypot(dx,dy)>4)moved=true;
          if(moved){
            view.yaw=baseYaw+dx*.009;
            view.pitch=Math.max(-1.45,Math.min(1.45,basePitch+dy*.009));
            render();
          }
        }else if(dragging){
          actSphere(e);
        }
        return;
      }
      if(dragging&&stateB.topology==="voxel"){
        const rect=canvas.getBoundingClientRect(),D=stateB.size;
        const cx=Math.max(0,Math.min(D-1,Math.floor((e.clientX-rect.left)/rect.width*D)));
        const cy=Math.max(0,Math.min(D-1,Math.floor((e.clientY-rect.top)/rect.height*D)));
        view.probe=(view.slice*D+cy)*D+cx;
        brush();
        render();
        return;
      }
      if(dragging)actGrid(e);
    };
    canvas.onpointerup=canvas.onpointercancel=e=>{
      if(rotating&&!moved&&stateB.topology==="icosphere")actSphere(e);
      dragging=false;rotating=false;
    };
    canvas.ondblclick=()=>{
      if(stateB.topology==="icosphere"||stateB.topology==="voxel"){view.yaw=.45;view.pitch=.28;render();}
    };
  }

  function sessionData(){
    return Session.pack({recipeA,recipeB,stateA,stateB,view,log});
  }
  $("save-json").onclick=()=>{
    if(!stop())return;
    try{
      const payload=sessionData();
      const file=new Blob([JSON.stringify(payload)],{type:"application/json"});
      if(file.size>Session.maxBytes)throw new RangeError("Session too large");
      experimentLog.download(file,"occ-universe-"+model+"-t"+stateB.tick+".json");
      const start=payload.origin.states?.[0].tick||0;
      notify(t("现场保存范围 t ","Saved interval t ")+start+" → "+stateB.tick);
    }catch(e){notify(t("保存失败，请检查公式。","Save failed. Check the rules.")+" "+e.message,true);}
  };
  $("load-json").onclick=()=>$("file-in").click();
  function validatedView(raw,state,model){
    const v={...view,channel:A.models[model].defaultView,probe:0,slice:0};
    if(raw===undefined)return v;
    if(!raw||typeof raw!=="object"||Array.isArray(raw))throw new Error("View");
    for(const k of Object.keys(v)){
      if(!Object.hasOwn(raw,k))continue;
      if(typeof raw[k]!==typeof v[k]||typeof v[k]==="number"&&!Number.isFinite(raw[k]))throw new Error(k);
      v[k]=raw[k];
    }
    if(!allLenses.includes(v.lens)||!Object.hasOwn(S.palettes,v.palette)||!["a","b","both"].includes(v.side)||
      !["probe","paint"].includes(v.tool)||![0,1,2,3].includes(v.channel)||
      !Number.isInteger(v.probe)||v.probe<0||v.probe>=state.count||
      !Number.isInteger(v.slice)||v.slice<0||state.topology==="voxel"&&v.slice>=state.size||
      v.fx<0||v.fx>1||Math.abs(v.pitch)>Math.PI/2)throw new Error("Invalid view");
    occCoordinates.glsl(v.curve,["x"]);
    return v;
  }
  async function readUniverseFile(f){
    if(!f)return;
    const interrupted=activity?.kind==="read"?activity.revision===revision&&activity.interrupted:playing();
    if(!stop())return;
    const request={kind:"read",revision,interrupted},draft=infoUI.revision(),population=atlasUI.populationContext();
    activity=request;
    const current=()=>activity===request&&revision===request.revision;
    try{
      if(f.size>Session.maxBytes)throw new RangeError("File too large");
      const data=JSON.parse(await f.text());
      if(!current())return;
      if(data.version==="occ-bridge-1"){
        bridgeUI.applyEnvelope(Br.validate(data),true);
        return;
      }
      if(data.version==="occ-universe-information-1"){
        if(draft!==infoUI.revision()){
          notify(t("读入期间已编辑信息实验，保留当前内容。","Study edited during file read. Your changes were kept."));
          return;
        }
        if(await infoUI.restore(data,current))setTab("info");
        return;
      }
      if(data.version==="occ-universe-population-1"){
        if(population!==atlasUI.populationContext()){
          notify(t("读入期间条件已变，保留当前演练。","Conditions changed during file read. Current practice kept."));
          return;
        }
        await atlasUI.importPopulation(data,current);
        return;
      }
      if(data.version==="occ-universe-study-1"){
        const unpacked=At.unpack(data);
        setTab("atlas");
        atlasUI.startSweep(unpacked);
        return;
      }
      const replay=Session.restore(data);
      let result=replay.next(),startTime=performance.now();
      while(!result.done){
        if(performance.now()-startTime>12){
          await new Promise(resolve=>requestAnimationFrame(resolve));
          if(!current())return;
          startTime=performance.now();
        }
        result=replay.next();
      }
      const next=result.value;
      next.view=validatedView(data.view,next.stateB,next.model);
      replaceSession(next);
      atlasUI.reset();atlasUI.syncAxes(true);atlasUI.renderMatrix();
      notify(next.legacy?t("旧版仅按最终配方重算，缺少干预记录和原始核对数据。","Legacy recipe only. Original changes and reference data unavailable."):
        t("已按本地模型核验 t ","Verified locally from t ")+next.start+" → "+stateB.tick+
        (data.origin.states&&next.start===stateB.tick?t("，已核对下一步。"," including the next step."):""));
    }catch(e){
      if(current()){
        if(request.interrupted)toggleRun();
        notify(t("文件或复验数据无效，原现场保留。","File or replay mismatch. Current session retained."),true);
      }
    }finally{
      if(activity===request)activity=null;
    }
  }
  $("file-in").onchange=()=>{const f=$("file-in").files[0];$("file-in").value="";readUniverseFile(f);};
  $("app").ondragover=e=>e.preventDefault();
  $("app").ondrop=e=>{e.preventDefault();readUniverseFile(e.dataTransfer.files[0]);};
  $("save-csv").onclick=()=>{
    if(!stop())return;
    experimentLog.download(new Blob([A.csv(stateA,stateB,recipeA,recipeB)],{type:"text/csv;charset=utf-8"}),"occ-universe-"+model+".csv");
  };
  function captureComposite(side,maxDim=0){
    const gl=$("gl-"+side),ov=$("ov-"+side);
    const out=document.createElement("canvas");
    const scale=maxDim>0?Math.min(1,maxDim/Math.max(1,gl.width,gl.height)):1;
    out.width=Math.max(1,Math.round(gl.width*scale));out.height=Math.max(1,Math.round(gl.height*scale));
    const ctx=out.getContext("2d");
    ctx.drawImage(gl,0,0,out.width,out.height);
    ctx.drawImage(ov,0,0,out.width,out.height);
    return out;
  }
  function encodeExhibitShot(canvas){
    const webp=canvas.toDataURL("image/webp",.86);
    return webp.startsWith("data:image/webp;")?webp:canvas.toDataURL("image/png");
  }
  function exhibitFrames(){
    const saved={stateA,stateB,view};
    const last=timeline.cursor,count=Math.min(last+1,6),frames=[];
    try{
      view={...view,side:"both",diff:false};updateVisibility();
      for(let i=0;i<count;i++){
        const idx=count===1?last:Math.round(i*last/(count-1));
        const f=idx===last?null:timeline.frameAt(idx);
        stateA=f?f.a:saved.stateA;stateB=f?f.b:saved.stateB;
        uploadBoth();render();
        frames.push({
          tick:stateB.tick,
          shotA:encodeExhibitShot(captureComposite("a",460)),
          shotB:encodeExhibitShot(captureComposite("b",460)),
          meanA:A.stats(stateA,view.channel).mean,
          meanB:A.stats(stateB,view.channel).mean
        });
      }
      return frames;
    }finally{
      ({stateA,stateB,view}=saved);
      updateVisibility();uploadBoth();render();
    }
  }
  $("save-exhibit").onclick=()=>{
    if(!stop())return;
    try{
      const session=sessionData(),frames=exhibitFrames(),last=frames[frames.length-1];
      const doc=A.exhibit({
        stateA,stateB,recipeA,recipeB,view,session,
        shotA:last.shotA,shotB:last.shotB,english:en,
        theme:$("app").dataset.theme,frames
      });
      experimentLog.download(new Blob([doc],{type:"text/html;charset=utf-8"}),"occ-universe-"+model+"-t"+stateB.tick+"-exhibit.html");
      notify(t("已导出可回放离线展页（"+frames.length+" 帧）。","Exported interactive offline exhibit ("+frames.length+" frames)."));
    }catch(e){notify(t("展页导出失败。","Exhibit export failed. ")+e.message,true);}
  };
  $("save-png").onclick=()=>{
    if(!stop())return;
    render();
    captureComposite("b").toBlob(blob=>{if(blob)experimentLog.download(blob,"occ-universe-"+model+"-t"+stateB.tick+".png");});
  };
  $("tour-start").onclick=()=>{
    if(typeof OccTour!=="undefined")OccTour.start(OccTour.defaultTour(),0);
  };
  $("lang").onclick=()=>{
    en=!en;
    try{
      const url=new URL(location.href);
      if(en)url.searchParams.set("lang","en");else url.searchParams.delete("lang");
      history.replaceState(null,"",url);
    }catch{}
    applyLabels();render();
  };
  document.addEventListener("keydown",e=>{
    if(e.defaultPrevented||e.isComposing||e.altKey||document.querySelector("dialog[open]"))return;
    if((e.ctrlKey||e.metaKey)&&!e.target.closest("textarea,input")){
      const k=e.key.toLowerCase();
      if(k==="z"||k==="y"){e.preventDefault();$(k==="y"||e.shiftKey?"redo":"undo").click();}
      return;
    }
    if(e.target.closest("input,textarea,select,summary,a,[contenteditable=true],[role=slider],.cm-editor")||e.key===" "&&e.target.closest("button"))return;
    if(e.key==="PageDown"||e.key==="PageUp"){
      e.preventDefault();
      if(e.repeat)return;
      if(e.key==="PageDown")$("step1").click();
      else if(timeline.cursor>0)scrubTo(timeline.cursor-1);
      return;
    }
    if(e.key===" "){e.preventDefault();toggleRun();}
    else if(e.key==="ArrowRight"){e.preventDefault();$("step1").click();}
    else if(e.key.toLowerCase()==="f"){e.preventDefault();$("focus-btn").click();}
    else if(e.key==="Escape"&&focusMode){e.preventDefault();$("focus-btn").click();}
  });
  new ResizeObserver(()=>render()).observe($("stage"));
  applyLabels();uploadBoth();render();
  $("inquiry-formula").value=inquiryFormula();
  if(query.get("inquiry")==="1"&&location.hash!=="#bridge"){
    $("inquiry-panel").open=true;
    if(!query.get("panel")||query.get("panel")==="lab")$("inquiry-panel").scrollIntoView?.({block:"nearest"});
  }
  if(location.hash==="#bridge"){
    const stashed=Br.takeStashed("universe");
    if(stashed){
      bridgeUI.applyEnvelope(stashed,false);
    }
  }else if(tabIds.includes(query.get("panel"))){
    setTab(query.get("panel"));
    if(query.get("panel")==="code"&&query.get("practice")==="population"){
      $("population-panel").open=true;
      $("population-panel").scrollIntoView?.({block:"start"});
    }
  }
})();
