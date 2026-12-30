/** Cross-lab Biosphere ↔ Universe bridge UI controller extracted from universe.js (`UniverseBridgeUI`). */
(function(global){
  "use strict";
  const cloneRecipe=r=>({...r,params:{...r.params},rules:{...r.rules}});

  /** @param {{
   *   $: (id:string)=>any, t: (zh:string,en:string)=>string, text: (id:string,val:string)=>void,
   *   opts: (id:string,keys:string[],fmt:(k:string)=>string,sel?:string)=>void,
   *   notify: (msg:string,err?:boolean)=>void,
   *   getCtx: ()=>any, replaceSession: (patch:object,keepUndo:boolean)=>void,
   *   stop: ()=>boolean, stopAtlas: ()=>void,
   *   syncAtlasAxes: (force?:boolean)=>void,
   *   setTab: (next:string)=>void, isEn: ()=>boolean
   * }} host */
  function create(host){
    const {$,t,text,opts,notify,getCtx,replaceSession,stop,stopAtlas,syncAtlasAxes,setTab,isEn}=host;
    const A=UniverseArena,Br=UniverseBridge;
    let pending=null,bridgeModel="planet",bridgeMode="idw";

    function dismiss(){
      pending=null;
      renderAudit();
    }
    function invalidate(timeline){
      if(pending&&pending.timeline!==timeline)dismiss();
    }
    function renderAudit(){
      const box=$("bridge-audit");if(!box)return;
      if(!pending){box.hidden=true;return;}
      box.hidden=false;
      const {env,audit,model}=pending;
      const source=Br.sourceNames(env,isEn());
      const sampled=env.originalMeans?" → "+audit.sampleCount:"";
      const detail=env.originalMeans?t("原均值由源台提供。括号为抽样漂移 / 投影漂移。","Source-reported means. Parentheses show sampling / projection drift."):
        env.resampled?t("旧文件仅比较样本与目标。","Legacy file, sample to target only."):"";
      text("bridge-audit-meta",`${env.from} ${audit.sourceTopology} (${audit.sourceCount}${sampled}) → ${audit.targetTopology} (${audit.targetCount}) · ${audit.mode.toUpperCase()} ${detail}`);
      text("bth-src",env.originalMeans?t("原场 → 样本","Original → sample"):env.resampled?t("样本","Sample"):t("源均值","Source"));
      $("bridge-audit-body").innerHTML=A.models[model].channels.map((channel,i)=>{
        const d=audit.drift[i];
        const origin=source[i].replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;");
        const mean=audit.sourceMeans[i].toFixed(4)+(env.originalMeans?" → "+audit.sampleMeans[i].toFixed(4):"");
        return `<tr><td>${origin} → ${t(...channel.label)}</td><td>${mean}</td><td>${audit.targetMeans[i].toFixed(4)}</td>`+
          `<td class="${Math.abs(d)<.01?"pos":"neg"}">${Br.driftText(env,i,audit.targetMeans[i],isEn())}</td></tr>`;
      }).join("");
    }

    function applyEnvelope(env,keepUndo=true){
      const model=env!==pending?.env&&Object.hasOwn(A.models,env.sourceModel)?env.sourceModel:bridgeModel;
      const res=Br.toUniverse(env,{model,mode:bridgeMode});
      if(!stop())return;
      stopAtlas();
      replaceSession({
        model:res.recipe.model,
        recipeA:cloneRecipe(res.recipe),
        recipeB:cloneRecipe(res.recipe),
        stateA:A.clone(res.state),
        stateB:res.state,
        view:{...getCtx().view,channel:res.recipe.model==="planet"?2:A.models[res.recipe.model].defaultView,
          probe:Math.floor(res.state.count/2),slice:res.state.topology==="voxel"?res.state.size-1:0}
      },keepUndo);
      bridgeModel=res.recipe.model;
      $("bridge-model").value=bridgeModel;
      pending={env:res.envelope,audit:res.audit,model:bridgeModel,timeline:getCtx().timeline};
      syncAtlasAxes(true);setTab("lab");renderAudit();
      notify(t("已按四通道映射创建新实验，请核对归一化均值变化。","New experiment created. Check the normalized channel means."));
    }

    function applyLabels(){
      text("bridge-title",t("跨台互通 · Biosphere 生态桥","Cross-Lab Bridge · Biosphere"));
      text("bridge-desc",t("通过 occ-bridge-1 信封与重采样误差账单，将当前四通道场送入 9 维生态演化或从生态台导入地形/气候。",
        "Exchange normalized 4-channel fields with the 9-field Biosphere via occ-bridge-1 and audit resampling drift."));
      text("to-bio",t("送入生态台 ↗","Send to Biosphere ↗"));
      text("bridge-save",t("导出 .bridge.json","Export .bridge.json"));
      text("bridge-load",t("导入桥接 JSON","Import bridge JSON"));
      text("bridge-audit-title",t("跨台归一化均值 · 目标减来源","Normalized means · target minus source"));
      text("bth-ch",t("通道","Ch"));text("bth-src",t("源均值","Source"));text("bth-dst",t("目标","Target"));text("bth-drift",t("漂移 Δμ","Drift Δμ"));
      text("bridge-dismiss",t("收起对账单","Dismiss"));
      opts("bridge-model",Object.keys(A.models),k=>t(...A.models[k].name.map(s=>s.split(" · ")[0])),bridgeModel);
      opts("bridge-mode",["idw","nearest"],k=>k==="idw"?t("IDW 平滑插值","IDW smooth"):t("最近邻保持","Nearest cell"),bridgeMode);
      renderAudit();
    }

    $("bridge-model").onchange=()=>{bridgeModel=$("bridge-model").value;if(pending)applyEnvelope(pending.env);};
    $("bridge-mode").onchange=()=>{bridgeMode=$("bridge-mode").value;if(pending)applyEnvelope(pending.env);};
    $("bridge-dismiss").onclick=dismiss;
    $("to-bio").onclick=()=>{
      if(!stop())return;
      const {stateB,recipeB,model}=getCtx();
      const env=Br.exportUniverse(stateB,recipeB);
      if(Br.stash(env,"biosphere")){
        location.href="biosphere.html?from=universe"+(isEn()?"&lang=en":"")+"#bridge";
      }else{
        experimentLog.download(new Blob([JSON.stringify(env,null,2)],{type:"application/json"}),"occ-bridge-"+model+".bridge.json");
        notify(t("当前环境禁用本地缓存，已改为导出 .bridge.json。","Storage restricted; exported .bridge.json instead."));
      }
    };
    $("bridge-save").onclick=()=>{
      if(!stop())return;
      const {stateB,recipeB,model}=getCtx();
      const env=Br.exportUniverse(stateB,recipeB);
      experimentLog.download(new Blob([JSON.stringify(env,null,2)],{type:"application/json"}),"occ-bridge-"+model+"-t"+stateB.tick+".bridge.json");
    };
    $("bridge-load").onclick=()=>{$("file-in").click();};

    return {invalidate,applyEnvelope,applyLabels};
  }

  global.UniverseBridgeUI={create};
})(typeof window!=="undefined"?window:globalThis);
