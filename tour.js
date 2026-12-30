/** OCC cross-lab deterministic lesson replay bar (`occ-tour-1`).
 * Zero external requests, zero teacher answers; persists active tour across local HTML labs via sessionStorage. */
(function(global){
  "use strict";
  const VERSION="occ-tour-1";
  const STORAGE_KEY="occ-tour-state-1";
  const ALLOWED_PAGES=new Set(["world-lab.html","biosphere.html","universe.html"]);
  const MAX_STEPS=20;

  /** Validate a relative local lab href (no remote schemes, no parent traversal, no backslashes).
   * @param {string} href */
  function safeHref(href){
    if(typeof href!=="string"||!href||href.length>180)throw new RangeError("Invalid tour href");
    if(/[\\]|^[a-z]+:/i.test(href)||href.startsWith("/")||href.includes(".."))
      throw new RangeError("Unsafe tour href: "+href);
    const page=href.split(/[?#]/)[0];
    if(!ALLOWED_PAGES.has(page))throw new RangeError("Unsupported tour page: "+page);
    return href;
  }

  /** @param {any} pair @param {string} field */
  function pairText(pair,field){
    if(!Array.isArray(pair)||pair.length!==2||typeof pair[0]!=="string"||typeof pair[1]!=="string")
      throw new RangeError("Invalid bilingual "+field);
    return [pair[0].slice(0,180),pair[1].slice(0,180)];
  }

  /** Validate an `occ-tour-1` envelope strictly. @param {any} raw */
  function validate(raw){
    if(!raw||typeof raw!=="object"||raw.version!==VERSION)throw new RangeError("Invalid tour version");
    const title=pairText(raw.title,"title");
    if(!Array.isArray(raw.steps)||raw.steps.length<1||raw.steps.length>MAX_STEPS)
      throw new RangeError("Invalid tour steps");
    const steps=raw.steps.map((s,i)=>{
      if(!s||typeof s!=="object")throw new RangeError("Invalid step #"+i);
      return {
        page:safeHref(s.page),
        title:pairText(s.title,"step.title"),
        prompt:pairText(s.prompt,"step.prompt")
      };
    });
    return {version:VERSION,title,steps};
  }

  /** Built-in student-safe 4-step Lesson 12 cross-lab observation tour (zero teacher answers). */
  function defaultTour(){
    return validate({
      version:VERSION,
      title:["第 12 课 · 从地形到多维宇宙","Lesson 12 · Terrain to Multiverse"],
      steps:[
        {
          page:"world-lab.html?mode=demo",
          title:["1 / 4 · 潮湾地形与岸线约束","1 / 4 · Tidal terrain & shoreline"],
          prompt:["观察海湾地形，指出一处限制岸线走向的条件。点“下一步”进入独立的生态示例。若想带走当前地形，先退出剧本再用跨台按钮。","Find one constraint on the shoreline. Choose Next for a separate ecology example. To transfer your own terrain, close the tour before using the transfer controls."]
        },
        {
          page:"biosphere.html",
          title:["2 / 4 · 生态水热演替与时空剖面","2 / 4 · Hydro-thermal succession & Kymograph"],
          prompt:["运行 24–48 轮，在时空剖面中选择 |Δ|，寻找两案出现差异的位置。点“下一步”打开独立的双星示例。","Run 24–48 ticks. Select |Δ| in the kymograph to locate a difference between the two runs. Choose Next for a separate binary-star example."]
        },
        {
          page:"universe.html?model=gravity&topology=icosphere",
          title:["3 / 4 · 球面双星潮汐环与后处理","3 / 4 · Spherical binary ring & Post-FX"],
          prompt:["拖动球面观察赤道星尘。暂停后切换两种透镜，核对同一通道的均值 μ 是否变化。","Drag the sphere to inspect the equatorial stars. Pause, switch lenses and check the mean μ for the same channel."]
        },
        {
          page:"universe.html?model=coral&panel=atlas",
          title:["4 / 4 · 相空间图谱与 ★ 反转","4 / 4 · Phase Atlas & ★ reversals"],
          prompt:["用种子 42 推演 48 步，测绘 5×5 珊瑚相图。记录带 ★ 的反转格数，选一格查看收支，再导出相图展页。","Run the 5×5 Coral Atlas for 48 steps with seed 42. Count the ★ reversal tiles, inspect one cell budget and export the Atlas exhibit."]
        }
      ]
    });
  }

  /** @returns {{tour:ReturnType<typeof validate>,index:number}|null} */
  function readState(){
    try{
      if(typeof sessionStorage==="undefined")return null;
      const raw=sessionStorage.getItem(STORAGE_KEY);
      if(!raw)return null;
      const parsed=JSON.parse(raw);
      const tour=validate(parsed.tour);
      const index=parsed.index;
      if(!Number.isInteger(index)||!tour.steps[index])return null;
      return {tour,index};
    }catch{return null;}
  }

  /** @param {ReturnType<typeof validate>} tour @param {number} index */
  function writeState(tour,index){
    try{
      if(typeof sessionStorage==="undefined")return;
      sessionStorage.setItem(STORAGE_KEY,JSON.stringify({tour,index}));
    }catch{}
  }

  function clearState(){
    try{if(typeof sessionStorage!=="undefined")sessionStorage.removeItem(STORAGE_KEY);}catch{}
  }

  function isEnglish(){
    try{return new URLSearchParams(location.search).get("lang")==="en";}catch{return false;}
  }

  /** Append lang=en cleanly if current page is English. @param {string} href */
  function withLang(href){
    if(!isEnglish())return href;
    const url=new URL(href,location.href);
    if(!url.searchParams.has("lang"))url.searchParams.set("lang","en");
    return url.href;
  }

  function stepAddress(href){
    const url=new URL(href,location.href);
    url.searchParams.delete("lang");
    url.searchParams.delete("tour");
    url.searchParams.sort();
    return url.href;
  }

  /** Start a tour and navigate to its target step. @param {any} [rawTour] @param {number} [index] */
  function start(rawTour,index=0){
    const tour=validate(rawTour||defaultTour());
    const idx=Math.max(0,Math.min(tour.steps.length-1,Math.trunc(Number(index)||0)));
    writeState(tour,idx);
    if(typeof location!=="undefined"){
      location.href=withLang(tour.steps[idx].page);
    }
    return {tour,index:idx};
  }

  function stop(){
    clearState();
    const el=typeof document!=="undefined"?document.getElementById("occ-tour-bar"):null;
    if(el)el.remove();
  }

  function renderBar(state){
    if(typeof document==="undefined")return;
    let bar=document.getElementById("occ-tour-bar");
    if(!bar){
      bar=document.createElement("aside");
      bar.id="occ-tour-bar";
      bar.setAttribute("role","region");
      bar.setAttribute("aria-label","Cross-lab tour");
      bar.style.cssText="position:fixed;right:14px;bottom:14px;z-index:9999;max-width:min(360px,calc(100vw - 28px));background:rgba(10,24,36,.95);color:#e7f4f7;border:1px solid #48b8a4;border-radius:14px;padding:12px 14px;box-shadow:0 16px 40px rgba(0,0,0,.45);font:13px/1.5 system-ui,'Microsoft YaHei',sans-serif;backdrop-filter:blur(8px)";
      document.body.appendChild(bar);
    }
    const en=isEnglish()?1:0;
    const step=state.tour.steps[state.index];
    const hasPrev=state.index>0,hasNext=state.index<state.tour.steps.length-1;
    bar.replaceChildren();
    const head=document.createElement("div");
    head.style.cssText="display:flex;align-items:center;gap:8px;margin-bottom:4px";
    const ttl=document.createElement("strong");
    ttl.style.cssText="font-size:13px;color:#7af2d6;flex:1";
    ttl.textContent=step.title[en];
    const closeBtn=document.createElement("button");
    closeBtn.type="button";closeBtn.textContent="×";closeBtn.title=en?"Close tour":"退出剧本";
    closeBtn.style.cssText="background:transparent;border:0;color:#9eb9c6;font-size:17px;line-height:1;cursor:pointer;padding:0 3px";
    closeBtn.onclick=stop;
    head.append(ttl,closeBtn);

    const body=document.createElement("p");
    body.style.cssText="margin:0 0 9px;color:#d6e8ef;font-size:12.5px";
    body.textContent=step.prompt[en];

    const row=document.createElement("div");
    row.style.cssText="display:flex;gap:6px;flex-wrap:wrap";
    const mkBtn=(label,pri,disabled,fn)=>{
      const b=document.createElement("button");
      b.type="button";b.textContent=label;b.disabled=disabled;
      b.style.cssText="padding:5px 10px;border-radius:8px;border:1px solid "+(pri?"transparent":"#365466")+";background:"+(pri?"#6ef0d2":"#152c3d")+";color:"+(pri?"#072026":"#dcecf2")+";font:600 12px system-ui;cursor:"+(disabled?"not-allowed":"pointer")+";opacity:"+(disabled?".45":"1");
      b.onclick=fn;return b;
    };
    row.append(
      mkBtn(en?"← Prev":"← 上一步",false,!hasPrev,()=>start(state.tour,state.index-1)),
      mkBtn(en?"Next →":"下一步 →",true,!hasNext,()=>start(state.tour,state.index+1)),
      mkBtn(en?"Export JSON":"导出剧本",false,false,()=>{
        const blob=new Blob([JSON.stringify(state.tour,null,2)],{type:"application/json"});
        const a=document.createElement("a");
        a.href=URL.createObjectURL(blob);
        a.download="occ-lesson12.tour.json";
        a.click();
        setTimeout(()=>URL.revokeObjectURL(a.href),1000);
      })
    );
    bar.append(head,body,row);
  }

  /** Parse and strictly validate a `.tour.json` string without mutating active state on failure.
   * @param {string} jsonText @returns {ReturnType<typeof validate>} */
  function parseTour(jsonText){
    if(typeof jsonText!=="string"||!jsonText.trim()||jsonText.length>65536)
      throw new RangeError("Invalid tour payload size");
    return validate(JSON.parse(jsonText));
  }

  /** Show a brief non-destructive toast message without interrupting the running lab. @param {string} msg @param {boolean} [err] */
  function toast(msg,err=false){
    if(typeof document==="undefined")return;
    let el=document.getElementById("occ-tour-toast");
    if(!el){
      el=document.createElement("div");
      el.id="occ-tour-toast";
      el.style.cssText="position:fixed;right:14px;bottom:14px;z-index:10000;max-width:340px;padding:8px 12px;border-radius:10px;font:600 12.5px/1.4 system-ui,'Microsoft YaHei',sans-serif;box-shadow:0 10px 28px rgba(0,0,0,.4)";
      document.body.appendChild(el);
    }
    el.style.background=err?"#4f1d1d":"#12323d";
    el.style.border="1px solid "+(err?"#e07a7a":"#5be0c2");
    el.style.color=err?"#ffd9d9":"#d8f7ef";
    el.textContent=msg;
    clearTimeout(el.__t);
    el.__t=setTimeout(()=>{el.remove();},3200);
  }

  /** Attach a non-intrusive drag-and-drop listener that accepts `.tour.json` files on any host lab. */
  function bindDrop(){
    if(typeof document==="undefined"||document.__occTourDrop)return;
    document.__occTourDrop=true;
    const hasFiles=e=>e.dataTransfer&&Array.from(e.dataTransfer.types||[]).includes("Files");
    document.addEventListener("dragover",e=>{
      if(hasFiles(e))e.preventDefault();
    });
    document.addEventListener("drop",e=>{
      if(!hasFiles(e))return;
      const file=Array.from(e.dataTransfer.files||[]).find(f=>/\.tour\.json$/i.test(f.name));
      if(!file)return;
      e.preventDefault();
      e.stopPropagation();
      const en=isEnglish();
      file.text().then(txt=>{
        const tour=parseTour(txt);
        start(tour,0);
      }).catch(err=>{
        toast((en?"Invalid tour file: ":"无效剧本文件：")+(err&&err.message?err.message:"schema"),true);
      });
    },true);
  }

  function autoInit(){
    if(typeof document==="undefined")return;
    bindDrop();
    const state=readState();
    if(!state){
      if(new URLSearchParams(location.search).get("tour")==="1")start();
      else document.getElementById("occ-tour-bar")?.remove();
      return;
    }
    if(stepAddress(location.href)!==stepAddress(state.tour.steps[state.index].page)){
      stop();
      return;
    }
    renderBar(state);
  }

  if(typeof document!=="undefined"){
    if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",autoInit);
    else autoInit();
    global.addEventListener?.("pageshow",event=>{if(event.persisted)autoInit();});
    global.addEventListener?.("hashchange",autoInit);
  }

  global.OccTour={VERSION,safeHref,validate,parseTour,defaultTour,readState,start,stop,renderBar};
})(typeof window!=="undefined"?window:globalThis);
