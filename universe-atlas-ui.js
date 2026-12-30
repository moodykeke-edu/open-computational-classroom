/** Living Phase Atlas UI controller extracted from universe.js (`UniverseAtlasUI`). */
(function(global){
  "use strict";
  /** @param {{
   *   $: (id:string)=>any, t: (zh:string,en:string)=>string, text: (id:string,val:string)=>void,
   *   opts: (id:string,keys:string[],fmt:(k:string)=>string,sel?:string)=>void,
   *   notify: (msg:string,err?:boolean)=>void,
   *   getCtx: ()=>any, replaceSession: (patch:object)=>void,
   *   stop: ()=>boolean,
   *   isEn: ()=>boolean
   * }} host */
  function create(host){
    const {$,t,text,opts,notify,getCtx,replaceSession,stop,isEn}=host;
    const A=UniverseArena,S=UniverseShader,At=UniverseAtlas;
    let plan=null,rows=[],running=false,cancelSweep=null,style="lens",selected=-1;

    function syncAxes(force=false){
      const {model,recipeA,stateB}=getCtx();
      const meta=A.models[model].paramMeta,keys=Object.keys(meta);
      const defs=At.defaultAxes(model,Number($("atlas-grid-size").value||5));
      const prevX=$("atlas-x-key").value,prevY=$("atlas-y-key").value;
      opts("atlas-x-key",keys,k=>"X: "+t(meta[k][0],meta[k][1]),force||!keys.includes(prevX)?defs.x.key:prevX);
      opts("atlas-y-key",keys,k=>"Y: "+t(meta[k][0],meta[k][1]),force||!keys.includes(prevY)||prevY===$("atlas-x-key").value?defs.y.key:prevY);
      if(force||!$("atlas-x-lo").value){
        const xk=$("atlas-x-key").value,yk=$("atlas-y-key").value;
        const xDef=xk===defs.x.key?defs.x.values:[meta[xk][2],meta[xk][3]];
        const yDef=yk===defs.y.key?defs.y.values:[meta[yk][2],meta[yk][3]];
        $("atlas-x-lo").value=String(xDef[0]);$("atlas-x-hi").value=String(xDef[xDef.length-1]);
        $("atlas-y-lo").value=String(yDef[0]);$("atlas-y-hi").value=String(yDef[yDef.length-1]);
        $("atlas-steps").value=recipeA.topology==="voxel"?"20":"48";
      }
      const isFork=($("atlas-origin").value||"fresh")==="fork";
      $("atlas-seeds").disabled=isFork;
      const origOpt=$("atlas-origin").querySelector('option[value="fork"]');
      if(origOpt)origOpt.textContent=t("从当前游标分叉 (t "+stateB.tick+")","Fork at cursor (t "+stateB.tick+")");
    }

    function stopSweep(){
      running=false;
      if(cancelSweep){cancelSweep();cancelSweep=null;}
      $("atlas-progress").hidden=true;
      text("atlas-run",t("▶ 测绘相图","▶ Run Atlas"));
    }

    function reset(){
      stopSweep();
      plan=null;rows=[];selected=-1;
      practiceId++;$("practice-results").replaceChildren();
      text("practice-run",practiceCaption());
      clearPopulation();
    }

    function renderLegend(){
      const el=$("atlas-legend");if(!el)return;
      const counts={extinct:0,uniform:0,spots:0,labyrinth:0,waves:0};
      let revs=0;
      for(const r of rows){counts[r.phase]++;if(r.reversal!==null)revs++;}
      el.innerHTML=Object.entries(At.phaseLabels).map(([k,lbl])=>
        `<span><i style="background:${At.phaseColors[k]}"></i>${t(...lbl)}${rows.length?" "+counts[k]:""}</span>`
      ).join("")+(revs?`<span>★ ${t("反转","Rev")} ${revs}</span>`:"");
    }

    function fmtTick(v,lo,hi){
      const span=Math.abs(hi-lo);
      return Number(v).toFixed(span<.08?3:span<.5?3:2);
    }

    function drawTile(cv,row){
      const ctx=cv.getContext("2d");if(!ctx)return;
      const {view}=getCtx();
      const W=cv.width,H=cv.height;
      const spec=A.models[plan.model].channels[plan.channel];
      const span=Math.max(1e-6,spec.max-spec.min);
      if(style==="delta"){
        const maxAbs=Math.max(.02,...rows.map(r=>Math.abs(r.delta)));
        const d=Math.max(-1,Math.min(1,row.delta/maxAbs));
        const stops=["#1f548f","#2b7ea1","#dce5e8","#e89f4e","#b83b2a"];
        const [r,g,b]=S.sampleRamp(stops,(d+1)*.5);
        ctx.fillStyle=`rgb(${Math.round(r*255)},${Math.round(g*255)},${Math.round(b*255)})`;
        ctx.fillRect(0,0,W,H);
        ctx.fillStyle=Math.abs(d)>.5?"rgba(255,255,255,.96)":"rgba(15,28,36,.92)";
        ctx.font=`700 ${Math.round(W*.22)}px Consolas,monospace`;ctx.textAlign="center";ctx.textBaseline="middle";
        ctx.fillText((row.delta>=0?"+":"")+row.delta.toFixed(2),W/2,H/2);
        return;
      }
      if(row.previewTopology==="icosphere"){
        const bg=view.lens==="ink"||view.lens==="engraving"?"#f3ede0":"#07121e";
        ctx.fillStyle=bg;ctx.fillRect(0,0,W,H);
        const fakeState={topology:"icosphere",size:row.previewSize,count:row.preview.length,channels:[row.preview,row.preview,row.preview,row.preview]};
        S.renderSphere(ctx,W,H,fakeState,{
          model:"custom",channel:0,min:spec.min,max:spec.max,
          lens:view.lens,palette:view.palette,curve:view.curve,
          diff:false,other:null,grid:false,probe:-1,yaw:view.yaw,pitch:view.pitch
        });
        return;
      }
      const sz=row.previewSize,data=row.preview;
      const isInk=view.lens==="ink",isEng=view.lens==="engraving",isRelief=view.lens==="relief",isAurora=view.lens==="aurora";
      const stops=S.palettes[view.palette]||S.palettes.lagoon;
      const curveFn=occCoordinates.numeric(view.curve||"x",["x"]);
      const img=ctx.createImageData(W,H);
      const sample=(px,py)=>{
        const sx=Math.max(0,Math.min(sz-1,Math.floor(px*sz/W)));
        const sy=Math.max(0,Math.min(sz-1,Math.floor(py*sz/H)));
        const raw=Math.max(0,Math.min(1,(data[sy*sz+sx]-spec.min)/span));
        const m=curveFn(raw,0);
        return Number.isFinite(m)?Math.max(0,Math.min(1,m)):raw;
      };
      for(let y=0;y<H;y++)for(let x=0;x<W;x++){
        const v=sample(x,y);
        let r,g,b;
        if(isInk){
          const edge=Math.min(1,Math.hypot(sample(x+1,y)-sample(x-1,y),sample(x,y+1)-sample(x,y-1))*4.2);
          const ink=Math.min(1,edge*.75+v*.55);
          r=.955*(1-ink)+.10*ink;g=.935*(1-ink)+.16*ink;b=.885*(1-ink)+.19*ink;
        }else if(isEng){
          const h1=Math.sin((x+y)*1.25)*.5+.5;
          const hatch=v>.35&&h1>.55?1:0;
          const shade=Math.min(1,v*.6+hatch*.35);
          r=.95*(1-shade)+.14*shade;g=.92*(1-shade)+.18*shade;b=.85*(1-shade)+.21*shade;
        }else{
          [r,g,b]=S.sampleRamp(stops,v);
          if(isRelief){
            const gx=(sample(x+1,y)-sample(x-1,y))*3.2;
            const gy=(sample(x,y+1)-sample(x,y-1))*3.2;
            const l=Math.max(.35,Math.min(1.25,.65-(gx+gy)*.65));
            r*=l;g*=l;b*=l;
          }else if(isAurora){
            const glow=Math.pow(v,2.2)*.35;
            r+=glow*.35;g+=glow*.95;b+=glow*.92;
          }
        }
        const o=(y*W+x)*4;
        img.data[o]=Math.max(0,Math.min(255,Math.round(r*255)));
        img.data[o+1]=Math.max(0,Math.min(255,Math.round(g*255)));
        img.data[o+2]=Math.max(0,Math.min(255,Math.round(b*255)));
        img.data[o+3]=255;
      }
      ctx.putImageData(img,0,0);
    }

    function recolorTiles(){
      if(!plan||!rows.length)return;
      const tiles=$("atlas-grid").querySelectorAll(".atlas-tile");
      for(const btn of tiles){
        const row=rows[Number(btn.dataset.idx)];
        const cv=btn.querySelector("canvas");
        if(row&&cv)drawTile(cv,row);
        const bar=btn.querySelector(".atlas-delta");
        if(bar)bar.hidden=style==="delta";
      }
    }

    function planAxisStr(key){
      const m=A.models[plan.model].paramMeta[key];
      return m?t(m[0],m[1]).split(" ")[0]:key;
    }

    function renderDetail(){
      const box=$("atlas-detail");if(!box)return;
      const row=rows[selected];
      if(!row||!plan){box.hidden=true;return;}
      box.hidden=false;
      const ph=t(...At.phaseLabels[row.phase]);
      const revStr=row.reversal!==null?` · ★ ${t("反转","Rev")} t ${row.reversal}`:"";
      box.innerHTML=`<strong>${ph}</strong> (${planAxisStr(plan.x.key)} ${row.x}`+
        (plan.y?`, ${planAxisStr(plan.y.key)} ${row.y}`:"")+`)${revStr}<br>`+
        `μ <b>${row.mean.toFixed(4)}</b> · Δ <b>${(row.delta>=0?"+":"")+row.delta.toFixed(4)}</b> · `+
        `σ<sub>s</sub> ${row.sdSpace.toFixed(3)} · E<sub>∇</sub> ${row.gradEnergy.toFixed(3)}`+
        (plan.seeds.length>1?` · σ<sub>seed</sub> ${row.sdSeed.toFixed(4)}`:"");
    }

    function complete(){return plan&&rows.length===plan.x.values.length*(plan.y?plan.y.values.length:1)&&!running;}
    function renderMatrix(){
      const el=$("atlas-grid"),foot=$("atlas-axis-foot");
      if(!el)return;
      el.replaceChildren();
      if(!plan){
        foot.textContent="";
        $("atlas-exhibit").disabled=$("atlas-csv").disabled=$("atlas-save").disabled=true;
        renderLegend();renderDetail();return;
      }
      const nx=plan.x.values.length,ny=plan.y?plan.y.values.length:1;
      el.style.gridTemplateColumns=`44px repeat(${nx}, minmax(0, 1fr))`;
      const byKey=new Map(rows.map((r,idx)=>[r.i+","+r.j,[r,idx]]));
      const maxAbs=Math.max(.02,...rows.map(r=>Math.abs(r.delta)));
      const xVals=plan.x.values,yVals=plan.y?plan.y.values:[0];
      const xLo=xVals[0],xHi=xVals[xVals.length-1],yLo=yVals[0],yHi=yVals[yVals.length-1];
      for(let j=ny-1;j>=0;j--){
        const yl=document.createElement("div");yl.className="atlas-y-label";
        yl.textContent=plan.y?fmtTick(yVals[j],yLo,yHi):"";
        el.append(yl);
        for(let i=0;i<nx;i++){
          const entry=byKey.get(i+","+j);
          const btn=document.createElement("button");
          btn.type="button";btn.className="atlas-tile";
          btn.setAttribute("aria-selected",String(entry&&entry[1]===selected));
          if(entry){
            const [row,idx]=entry;
            btn.dataset.idx=String(idx);
            const cv=document.createElement("canvas");cv.width=96;cv.height=96;
            drawTile(cv,row);btn.append(cv);
            const dot=document.createElement("span");dot.className="atlas-dot";
            dot.style.background=At.phaseColors[row.phase];btn.append(dot);
            if(row.reversal!==null){
              const st=document.createElement("span");st.className="atlas-star";st.textContent="★";btn.append(st);
            }
            const bar=document.createElement("span");bar.className="atlas-delta";
            bar.hidden=style==="delta";
            const fill=document.createElement("i");
            const frac=Math.min(100,Math.round(Math.abs(row.delta)/maxAbs*100));
            fill.style.width=frac+"%";fill.style.background=row.delta>=0?"#6ef0d2":"#ffd187";
            bar.append(fill);btn.append(bar);
            btn.title=`${t(...At.phaseLabels[row.phase])} · ${plan.x.key}=${row.x}`+(plan.y?`, ${plan.y.key}=${row.y}`:"")+
              ` · μ=${row.mean.toFixed(4)} · Δ=${(row.delta>=0?"+":"")+row.delta.toFixed(4)}`+(row.reversal!==null?` · ★t${row.reversal}`:"");
            btn.onclick=()=>dissectCell(idx);
          }else{
            btn.disabled=true;
          }
          el.append(btn);
        }
      }
      const corner=document.createElement("div");el.append(corner);
      for(let i=0;i<nx;i++){
        const xl=document.createElement("div");xl.className="atlas-x-label";
        xl.textContent=fmtTick(xVals[i],xLo,xHi);
        el.append(xl);
      }
      foot.textContent=`X: ${planAxisStr(plan.x.key)}`+(plan.y?`  ·  Y: ${planAxisStr(plan.y.key)}`:"")+
        `  ·  ${plan.fresh?t("多种子 t 0","Fresh t 0"):t("分叉 t "+plan.forkTick,"Fork t "+plan.forkTick)}`;
      $("atlas-exhibit").disabled=$("atlas-save").disabled=!complete();
      $("atlas-csv").disabled=!rows.length;
      renderLegend();renderDetail();
    }

    function dissectCell(idx){
      const row=rows[idx];if(!row||!plan)return;
      if(!stop())return;
      selected=idx;
      const rCand=At.candidate(plan,row.i,row.j);
      const seed=plan.seeds[0];
      const rA={...plan.recipeA,seed:plan.fresh?seed:plan.recipeA.seed};
      const rB={...rCand,seed:plan.fresh?seed:rCand.seed};
      let nA=plan.startState(seed),nB=plan.startState(seed);
      const log=UniverseSession.origin(rA,rB,nA,nB);
      const meta={recipeA:rA,recipeB:rB,log};
      const nextTl=A.createTimeline(nA,nB,64,meta);
      const stride=Math.max(1,Math.ceil(plan.steps/24));
      for(let s=0;s<plan.steps;s++){
        nA=A.step(nA,rA);nB=A.step(nB,rB);
        if((s+1)%stride===0||s+1===plan.steps)nextTl.record(nA,nB,meta);
      }
      const view={...getCtx().view,side:"both",channel:plan.channel,probe:0,slice:nB.topology==="voxel"?nB.size-1:0};
      replaceSession({model:rA.model,recipeA:rA,recipeB:rB,stateA:nA,stateB:nB,timeline:nextTl,log,view});
      syncAxes(true);renderMatrix();
      notify(t("已注入 B 案："+planAxisStr(plan.x.key)+"="+row.x+(plan.y?", "+planAxisStr(plan.y.key)+"="+row.y:""),
        "Dissecting in B: "+plan.x.key+"="+row.x+(plan.y?", "+plan.y.key+"="+row.y:"")));
    }

    function startSweep(refStudy=null){
      if(running&&!refStudy){stopSweep();return;}
      if(!stop())return;
      stopSweep();
      const {recipeA,recipeB,stateB,view}=getCtx();
      let nextPlan;
      try{
        if(refStudy){
          nextPlan=refStudy.plan;
        }else{
          const n=Number($("atlas-grid-size").value);
          const xk=$("atlas-x-key").value,yk=$("atlas-y-key").value;
          const xLo=Number($("atlas-x-lo").value),xHi=Number($("atlas-x-hi").value);
          const yLo=Number($("atlas-y-lo").value),yHi=Number($("atlas-y-hi").value);
          if(!Number.isFinite(xLo)||!Number.isFinite(xHi)||xLo>=xHi)throw new RangeError(t("X 范围无效","Invalid X range"));
          if(!Number.isFinite(yLo)||!Number.isFinite(yHi)||yLo>=yHi)throw new RangeError(t("Y 范围无效","Invalid Y range"));
          const lin=(a,b)=>Array.from({length:n},(_,i)=>Number((a+(b-a)*i/(n-1)).toFixed(4)));
          const steps=Number($("atlas-steps").value);
          const isFork=$("atlas-origin").value==="fork";
          const seeds=isFork?[]:$("atlas-seeds").value.split(/[,，\s]+/).filter(Boolean).map(Number);
          if(!isFork&&!seeds.length)throw new RangeError(t("请输入至少一颗种子","Provide at least one seed"));
          nextPlan=At.prepare(recipeA,recipeB,{
            x:{key:xk,values:lin(xLo,xHi)},
            y:{key:yk,values:lin(yLo,yHi)},
            seeds,channel:view.channel,steps
          },isFork?stateB:null);
        }
      }catch(e){
        notify(t("相图参数无效或超预算：","Invalid sweep / budget: ")+(e.message||e),true);
        return;
      }
      running=true;
      if(!refStudy){plan=nextPlan;rows=[];selected=-1;renderMatrix();}
      text("atlas-run",t("■ 停止扫描","■ Stop sweep"));
      const prog=$("atlas-progress");prog.hidden=false;prog.value=0;
      cancelSweep=UniverseParallel.sweep(nextPlan,{
        update(part,progress,lanes,changed){
          prog.value=progress;
          prog.title=lanes>1?t(lanes+" 个并行任务",lanes+" workers"):t("分帧计算","Time slicing");
          if(!refStudy&&changed){rows=part;renderMatrix();}
        },
        finish(nextRows,lanes){
          stopSweep();
          if(refStudy){
            const line=At.compare(refStudy.csv,At.csv(nextPlan,nextRows));
            if(line!==0){
              notify(t("研究包第 "+line+" 行有差异，原实验保留。","Study differs on line "+line+". Experiment retained."),true);
              return;
            }
            notify(t("研究包复验通过，逐行一致。选择相格可另作对照。","Study verified row by row. Pick a cell to start a comparison."));
          }else{
            const mode=lanes>1?t("，"+lanes+" 个并行任务",", "+lanes+" workers"):"";
            notify(t("相图测绘完成（"+nextRows.length+" 格"+mode+"）。","Atlas complete ("+nextRows.length+" tiles"+mode+")."));
          }
          plan=nextPlan;rows=nextRows;selected=-1;
          renderMatrix();
        },
        fail(e){
          stopSweep();
          notify(t("相图计算失败。","Sweep failed. ")+e.message,true);
        }
      });
    }

    let practiceId=0;
    const practiceCaption=()=>t("生成并比较","Generate & compare");
    const inputNumber=id=>$(id).value===""?NaN:Number($(id).value);
    function ruleCode(recipe){
      const code=document.createElement("code");
      code.textContent="U = "+recipe.rules.u+"\nV = "+recipe.rules.v+"\n"+
        Object.entries(recipe.params).map(([k,v])=>k+"="+v).join(" · ");
      return code;
    }
    function practice(){
      if(!stop())return;
      const {model,recipeA,recipeB,stateB,revision}=getCtx();
      if(model!=="custom"||!recipeA.rules.u||!recipeA.rules.v||!recipeB.rules.u||!recipeB.rules.v){
        notify(t("请选自由公式，确认 A、B 都有 U 和 V 公式。","Select Custom formula and provide U and V on both sides."),true);return;
      }
      const current=()=>getCtx().revision===revision&&
        $("rule-u").value.trim()===recipeB.rules.u&&$("rule-v").value.trim()===recipeB.rules.v;
      if(!current()){notify(t("请先编译并应用草稿。","Apply your draft first."),true);return;}
      const id=++practiceId,box=$("practice-results"),seed=inputNumber("practice-seed"),steps=inputNumber("practice-steps");
      const run=At.practice(stateB,recipeA,recipeB,seed,steps);
      box.replaceChildren();
      const names=["A","B","Aᵤ × Bᵥ","Bᵤ × Aᵥ"],results=[];
      const stale=()=>!current()||!Object.is(seed,inputNumber("practice-seed"))||!Object.is(steps,inputNumber("practice-steps"));
      const refresh=()=>notify(t("条件已改变，请重新比较。","Conditions changed. Run the comparison again."),true);
      function display(){
        const note=document.createElement("p");
        note.textContent=t("共同起点 B · t ","Common start B · t ")+stateB.tick+" → "+(stateB.tick+steps)+
          t("，变体种子 "," · variant seed ")+seed+t("。MAE 是 U、V 相对 A 的平均绝对差。"," · MAE compares U and V with A.");
        box.append(note);
        results.forEach(({recipe,u,v,error,first},i)=>{
          const p=document.createElement("p");
          p.textContent=names[i]+" · μU "+u.toFixed(5)+" · μV "+v.toFixed(5)+" · MAE "+error.toFixed(5)+
            (first<0?t(" · 逐格一致"," · identical"):t(" · 首差 #"," · first difference #")+first);
          p.append(ruleCode(recipe));box.append(p);
          if(i<2)return;
          const button=document.createElement("button");
          button.textContent=t("用于 B 案","Use in B")+" · "+names[i];
          button.onclick=()=>{
            if(stale()){refresh();return;}
            if(!stop())return;
            host.chooseRule(recipe);
            box.replaceChildren();
            notify(t("已从同一起点建立新对照。运行后可保存现场，或继续生成变体。","New pair from a common start. Run and save, or breed another generation."));
          };
          box.append(button);
        });
      }
      function step(){
        if(practiceId!==id)return;
        text("practice-run",practiceCaption());
        if(stale()){refresh();return;}
        try{
          const start=performance.now();
          do{
            const part=run.next();
            if(part.done){display();return;}
            if(part.value)results.push(part.value);
          }while(performance.now()-start<10);
          text("practice-run",t("比较中","Comparing")+" "+results.length+"/4");
          requestAnimationFrame(step);
        }catch(e){notify(t("无法比较，请检查公式、种子和步数。","Check formulas, seed and steps. ")+e.message,true);}
      }
      step();
    }
    $("practice-run").onclick=practice;
    let populationJob=null,lineage=null;
    const policies={
      diverse:["保留差异最大的两案","Widest difference"],
      stable:["保留最接近起点的两案","Closest to the start"],
      novelty:["跨代新颖性 · 探索新结果","Novelty across generations"],
      niches:["双生态位 · U 分工","Two niches · U"],
      seasons:["双生态位 · U / V 轮换","Two niches · alternate U / V"]
    };
    const policyName=k=>t(...policies[k]);
    const variations={
      diffusion:["微调扩散系数","Vary diffusion"],
      wiring:["改变通道连接","Change input links"],
      graph:["改写公式图","Edit expression graph"]
    };
    const variationName=k=>t(...variations[k??"diffusion"]);
    function populationControls(){
      const busy=Boolean(populationJob);
      $("population-progress").hidden=!busy;
      $("population-save").disabled=busy||!lineage;
      $("population-retry").disabled=busy||!lineage;
      $("practice-run").disabled=busy;
      text("population-run",busy?t("停止","Stop"):t("从当前 B 推演","Evolve current B"));
      populationConditions();
    }
    function clearPopulation(){
      populationJob=null;lineage=null;
      $("population-results").replaceChildren();
      $("population-history").hidden=true;
      populationControls();
    }
    const settings=()=>({
      seed:inputNumber("practice-seed"),steps:inputNumber("practice-steps"),
      generations:inputNumber("population-generations"),goal:$("population-goal").value,
      pressure:inputNumber("population-pressure"),variation:$("population-variation").value
    });
    function environment(){
      return JSON.stringify([getCtx().revision,$("rule-u").value,$("rule-v").value,settings()]);
    }
    function populationConditions(){
      const options=settings();
      const hint=options.variation==="graph"
        ?t("在 U 或 V 的公式图上添加、替换或剪去一个运算节点。后代继承改写后的公式。","Add, replace or prune an operator in U or V. Descendants inherit the edited formula.")
        :options.variation==="wiring"
        ?t("每个通道可遗传一条附加输入。再选中同一输入就删除，选别的就替换。","Each channel can inherit one extra input. Picking it again removes it. Another replaces it.")
        :t("每对后代只改变一项扩散系数。","Siblings differ by one diffusion coefficient.");
      const demand=options.goal==="seasons"?t("奇数代看 U，偶数代看 V。","Score U in odd generations and V in even ones."):t("每代看 U。","Score U every generation.");
      const habitat=options.goal==="novelty"
        ?t("逐格比较 U、V 终场。每案取与历代留选者（含初代）及搭档的最小平均绝对差，选两案之和最大的一对。",
          "Each rule scores its smallest final U/V mean absolute difference from a founder, past survivor or partner. Seek the highest pair sum.")
        :options.goal==="seasons"||options.goal==="niches"
        ?t("另测 W=0、W=1，各派一案，取两地终场均值之和最大的组合。","Also test W=0 and W=1. Assign a different rule to each for the highest sum of final means.")+" "+demand:"";
      text("population-pressure-hint",[hint,habitat,t("选择压力是按目标留选的概率，0% 时随机留两案。","Pressure is the chance of selecting by goal. At 0% the pair is random.")].filter(Boolean).join(" "));
      const work=count=>{
        const {cost}=At.populationCost(count,options);
        return cost.toLocaleString(isEn()?"en-US":"zh-CN")+(cost>At.BUDGET?t("（超限）"," (over limit)"):"");
      };
      let status;
      try{
        const count=getCtx().stateB.count,n=lineage?.study.origin.count;
        status=t("格步 ","Cell steps ")+work(count)+(n&&n!==count?t("，重试 "," · retry ")+work(n):"")+t("，上限 "," · limit ")+At.BUDGET.toLocaleString("en-US");
      }catch{status=t("请检查代数和比较步数。","Check generations and steps.");}
      if(lineage&&lineage.context!==environment())status+=t(" 条件已变，下方和保存仍是上次结果。"," Changes pending. View and save use the last run.");
      text("population-conditions",status);
    }
    for(const id of ["practice-seed","practice-steps","population-generations","population-pressure","population-goal","population-variation"]){
      $(id).oninput=populationConditions;
    }
    function mutationName(m){
      if(!m)return t("交叉对照","Control");
      if(m.edit){
        const node=m.field+" #"+m.node+" · "+m.from;
        if(m.edit==="grow")return node+t(" 后接 "," then ")+m.to+" ("+m.input+")";
        if(m.edit==="prune")return node+t(" 剪至 #"," prune to #")+m.to;
        return node+" → "+m.to;
      }
      if(m.delta!==undefined)return m.field+" "+(m.delta>0?"+":"")+m.delta.toFixed(2)+" × lap"+m.field;
      return m.field+t(" 的附加输入 "," extra input ")+(m.from??"∅")+" → "+(m.to??"∅");
    }
    function showRound(){
      if(!lineage)return;
      const study=lineage.study;
      const {rounds,founders,options,origin}=study;
      const index=Number($("population-round").value),round=rounds[index];
      const chart=$("population-chart"),box=$("population-results");
      const peak=Math.max(...rounds.map(r=>r.diversity));
      const all=new Map([...founders,...rounds.flatMap(r=>r.offspring)].map(row=>[row.id,row]));
      chart.replaceChildren();
      rounds.forEach((r,i)=>{
        const bar=document.createElement("i");
        bar.style.height=(peak?r.diversity/peak*100:0)+"%";
        bar.title="G"+r.generation+" · "+r.diversity.toFixed(6);
        if(i===index)bar.className="active";
        chart.append(bar);
      });
      const info=document.createElement("p");
      info.textContent=(round.guided?policyName(options.goal):t("随机保留","Random retention"))+" · "+round.selected.join(" + ")+
        t("，两案差 "," · pair MAE ")+round.gap.toFixed(6)+t("。全组平均差 "," · pool MAE ")+round.diversity.toFixed(6)+
        t("，最大差 "," · maximum ")+round.spread.toFixed(6);
      box.replaceChildren(info);
      const nearestLabel=id=>{
        const {prior,error}=round.novelty.nearest.find(entry=>entry.id===id);
        return t("最近记录 ","nearest record ")+prior+" · "+error.toFixed(6);
      };
      if(round.novelty){
        const {score,best}=round.novelty;
        const audit=document.createElement("p");
        audit.className="roles";
        audit.textContent=round.selected.map(id=>id+" · "+nearestLabel(id)).concat(
          t("两案新颖性之和 ","Pair novelty ")+score.toFixed(6)+t("，本代最优 "," · best ")+best.toFixed(6)).join("\n");
        box.append(audit);
      }
      const assignment=round.assignment;
      if(assignment){
        const roles=document.createElement("p");
        roles.className="roles";
        const {low,high,field,score,best}=assignment;
        const place=(w,id)=>"W="+w+" → "+id+" · μ"+field+" "+all.get(id).niches[w][field].toFixed(5);
        roles.textContent=[place(0,low),place(1,high),t("两地均值之和 ","Sum of means ")+
          score.toFixed(5)+t("，本代最优 "," · best ")+best.toFixed(5)].join("\n");
        box.append(roles);
      }
      for(const row of [...round.parents.map(id=>all.get(id)),...round.offspring]){
        const item=document.createElement("details"),title=document.createElement("summary");
        const kept=round.selected.includes(row.id),m=row.mutation;
        if(kept)item.className="kept";
        const role=round.parents.includes(row.id)?t("亲本","Parent"):mutationName(m);
        title.textContent=(kept?"✓ ":"")+row.id+" · "+role+(row.parents.length?" ← "+row.parents.join(" × "):"");
        item.append(title);box.append(item);
        const p=document.createElement("p");item.append(p);
        if(row.rejected){p.textContent=t("公式无法完成推演，已排除。","Invalid trial, excluded from selection.");continue;}
        p.textContent="μU "+row.u.toFixed(5)+" · μV "+row.v.toFixed(5)+
          t(" · 相对 A "," · MAE vs A ")+row.error.toFixed(5)+t(" · 相对起点 "," · vs start ")+row.change.toFixed(5)+
          (row.pairedError!=null?t(" · 相对配对对照 "," · vs paired control ")+row.pairedError.toFixed(5):"");
        if(round.novelty)p.textContent+=" · "+nearestLabel(row.id);
        const adopt=w=>{
          if(populationJob||lineage?.study!==study||lineage.context!==environment()){
            notify(t("条件已改变，请重新推演或复验谱系。","Conditions changed. Run or verify the lineage again."),true);return;
          }
          if(!stop())return;
          const stateA=w==null?A.clone(origin):At.nicheOrigin(origin,w);
          const channel=w!=null&&assignment.field==="V"?1:0;
          const view={...getCtx().view,probe:0,channel,slice:origin.topology==="voxel"?origin.size-1:0,diff:false,side:"both"};
          replaceSession({model:"custom",recipeA:founders[0].recipe,recipeB:row.recipe,
            stateA,stateB:A.clone(stateA),view});
          reset();syncAxes(true);renderMatrix();
          notify((w==null?"":"W="+w+" · ")+t("共同起点，A 为原亲本，B 为 ","Same start. A is the founder, B is ")+row.id+t("。用 CPU 复验步数 ",". Replay on CPU for this many steps ")+options.steps);
        };
        item.append(ruleCode(row.recipe));
        for(const w of assignment?[null,0,1]:[null]){
          const btn=document.createElement("button");
          btn.textContent=w==null?t("从共同起点用于 B 案","Use in B from shared start")+" · "+row.id:
            t("用于 B","Use in B")+" · W="+w+" · μ"+assignment.field+" "+row.niches[w][assignment.field].toFixed(5);
          btn.onclick=()=>adopt(w);
          item.append(btn);
        }
      }
    }
    function showPopulation(study,index=study.rounds.length-1){
      const {origin,options,rounds}=study;
      $("population-panel").open=true;
      $("population-history").hidden=false;
      text("population-summary",t("起点 ","Start ")+origin.topology+" "+origin.size+" · t "+origin.tick+" → "+(origin.tick+options.steps)+
        t(" · 变体种子 "," · variant seed ")+options.seed+" · "+variationName(options.variation)+" · "+policyName(options.goal)+" "+options.pressure+"%"+
        t("。柱高为原场各代两两 U、V 终场平均绝对差，最高柱 ",". Bars show mean pairwise U/V MAE in the original field. Peak ")+
        Math.max(...rounds.map(r=>r.diversity)).toFixed(6));
      opts("population-round",rounds.map((_,i)=>String(i)),i=>"G"+rounds[i].generation+" · "+rounds[i].selected.join(" + "),String(index));
      showRound();
    }
    function runPopulation(iterator,options,current,importing){
      const job={},context=environment(),progress=$("population-progress");
      populationJob=job;progress.value=0;populationControls();
      practiceId++;text("practice-run",practiceCaption());
      const total=options?.generations;
      return new Promise((resolve,reject)=>{
        function finish(error){
          if(job===populationJob){populationJob=null;populationControls();}
          if(error)reject(error);else resolve();
        }
        function pump(){
          if(job!==populationJob||!current()||context!==environment()){finish();return;}
          try{
            const start=performance.now();
            do{
              const part=iterator.next();
              if(part.done){
                const study=part.value;
                if(importing){
                  $("practice-seed").value=String(options.seed);$("practice-steps").value=String(options.steps);
                  $("population-goal").value=options.goal;$("population-pressure").value=String(options.pressure);
                  $("population-variation").value=options.variation??"diffusion";
                  $("population-generations").value=String(options.generations);
                  host.setTab("code");
                }
                lineage={study,context:environment()};
                showPopulation(study);
                if(importing)$("population-panel").scrollIntoView?.({block:"start"});
                notify(importing?t("谱系复验通过，原实验保留。","Lineage verified. Experiment retained."):
                  t("多代完成，勾选的两案留作下一代亲本。","Complete. Ticks mark the next parents."));
                finish();return;
              }
              if(part.value)progress.value=part.value.generation/total;
            }while(performance.now()-start<10);
            requestAnimationFrame(pump);
          }catch(e){finish(e);}
        }
        pump();
      });
    }
    function importPopulation(data,current){
      return runPopulation(At.replayPopulation(data),data.options,current,true);
    }
    $("population-round").onchange=showRound;
    $("population-run").onclick=()=>{
      if(populationJob){populationJob=null;populationControls();return;}
      if(!stop())return;
      const {model,recipeA,recipeB,stateB}=getCtx();
      if(model!=="custom"||!recipeA.rules.u||!recipeA.rules.v||
         $("rule-u").value.trim()!==recipeB.rules.u||$("rule-v").value.trim()!==recipeB.rules.v){
        notify(t("请先选择自由公式，确认 U 和 V 均已应用。","Select Custom and apply both U and V."),true);return;
      }
      const options=settings();
      return runPopulation(At.population(stateB,recipeA,recipeB,options),options,()=>true,false)
        .catch(e=>notify(t("请检查公式或缩小规模。","Check rules or reduce the workload. ")+e.message,true));
    };
    $("population-retry").onclick=()=>{
      if(populationJob||!lineage)return;
      if(!stop())return;
      const {origin,founders}=lineage.study;
      const options=settings();
      const rerun=At.population(origin,founders[0].recipe,founders[1].recipe,options);
      return runPopulation(rerun,options,()=>true,false)
        .catch(e=>notify(t("请检查参数或缩小规模。","Check settings or reduce the workload. ")+e.message,true));
    };
    $("population-load").onclick=()=>$("file-in").click();
    $("population-save").onclick=()=>{
      if(populationJob||!lineage)return;
      const data=At.packPopulation(lineage.study);
      experimentLog.download(new Blob([JSON.stringify(data)],{type:"application/json"}),"occ-population-"+data.options.seed+".json");
    };
    function applyLabels(){
      practiceId++;$("practice-results").replaceChildren();
      text("practice-title",t("规则演练","Rule practice"));
      text("practice-prompt",t("选用自由公式，先修改并应用 B。将两案的 U、V 公式交叉组合，再用种子混合并微调参数。四组都从当前 B 出发。哪种变化会让你的预测失效？",
        "Select Custom formula and apply an edit to B. Cross U and V and vary the blended parameters by seed. All four runs begin at B. Which change could overturn your prediction?"));
      text("practice-seed-label",t("变体种子","Variant seed"));
      text("practice-steps-label",t("比较步数 1–64","Steps 1–64"));
      text("practice-run",practiceCaption());
      text("population-title",t("多代演练 · 规则谱系","Multiple generations · Lineage"));
      text("population-prompt",t("沿用上方种子与步数。两名亲本交叉出两对后代，每对各有一个变体。重试沿用原场和初代亲本。","Use the seed and steps above. Two parents produce two pairs with one mutant each. Retry keeps the starting field and founders."));
      text("population-generations-label",t("代数 1–32","Generations 1–32"));
      text("population-pressure-label",t("选择压力 0–100%","Pressure 0–100%"));
      text("population-goal-label",t("保留规则","Selection goal"));
      opts("population-goal",Object.keys(policies),policyName,$("population-goal").value||"diverse");
      text("population-variation-label",t("变异方式","Mutation"));
      opts("population-variation",Object.keys(variations),variationName,$("population-variation").value||"diffusion");
      text("population-retry",t("固定起点重试","Retry same founders"));
      text("population-save",t("保存谱系","Save"));
      text("population-load",t("载入复验","Verify"));
      text("population-round-label",t("查看代次与留选者","Generation and survivors"));
      populationControls();
      if(lineage)showPopulation(lineage.study,Number($("population-round").value));
      const {stateB}=getCtx();
      text("atlas-title",t("跨时间轴相空间图谱","Timeline-Forked Phase Atlas"));
      text("atlas-desc",t("沿一对参数扫出活相图矩阵。点选任意一格即刻注入主舞台 B 案并拆账；星标 ★ 表示曾发生 B−A 符号反转。",
        "Sweep two parameters into living phase tiles. Click any tile to dissect in B; ★ marks a B−A sign reversal."));
      text("lbl-ax-lo",t("X 起点","X min"));text("lbl-ax-hi",t("X 终点","X max"));
      text("lbl-ay-lo",t("Y 起点","Y min"));text("lbl-ay-hi",t("Y 终点","Y max"));
      text("lbl-atlas-steps",t("推演步数","Steps"));text("lbl-atlas-seeds",t("多种子 (逗号)","Seeds (comma)"));
      text("atlas-run",running?t("■ 停止扫描","■ Stop sweep"):t("▶ 测绘相图","▶ Run Atlas"));
      text("atlas-style",style==="lens"?t("配色：跟随透镜","Tiles: Lens"):t("配色：净差热图 Δ","Tiles: Δ Heatmap"));
      text("atlas-exhibit",t("相图展页 HTML","Atlas Exhibit"));
      text("atlas-save",t("研究包 JSON","Study JSON"));text("atlas-load",t("载入复验","Verify JSON"));
      opts("atlas-origin",["fork","fresh"],k=>k==="fork"?t("从当前游标分叉 (t "+stateB.tick+")","Fork at cursor (t "+stateB.tick+")"):t("从第 0 步全新起跑","Fresh from t 0"),$("atlas-origin").value||"fresh");
      opts("atlas-grid-size",["3","5","7"],k=>k+" × "+k,$("atlas-grid-size").value||"5");
      syncAxes();renderLegend();renderDetail();
    }

    $("atlas-origin").onchange=()=>{$("atlas-seeds").disabled=$("atlas-origin").value==="fork";};
    $("atlas-x-key").onchange=()=>{
      const {model}=getCtx(),meta=A.models[model].paramMeta,xk=$("atlas-x-key").value;
      if($("atlas-y-key").value===xk){
        const other=Object.keys(meta).find(k=>k!==xk);if(other)$("atlas-y-key").value=other;
      }
      const [,,lo,hi]=meta[xk];$("atlas-x-lo").value=String(lo);$("atlas-x-hi").value=String(hi);
    };
    $("atlas-y-key").onchange=()=>{
      const {model}=getCtx(),meta=A.models[model].paramMeta,yk=$("atlas-y-key").value;
      if($("atlas-x-key").value===yk){
        const other=Object.keys(meta).find(k=>k!==yk);if(other)$("atlas-x-key").value=other;
      }
      const [,,lo,hi]=meta[yk];$("atlas-y-lo").value=String(lo);$("atlas-y-hi").value=String(hi);
    };
    $("atlas-run").onclick=()=>startSweep(null);
    $("atlas-style").onclick=()=>{
      style=style==="lens"?"delta":"lens";
      text("atlas-style",style==="lens"?t("配色：跟随透镜","Tiles: Lens"):t("配色：净差热图 Δ","Tiles: Δ Heatmap"));
      recolorTiles();
    };
    $("atlas-exhibit").onclick=()=>{
      if(!complete())return;
      const {view}=getCtx(),prevStyle=style;
      const shots=rows.map(row=>{
        const cv=document.createElement("canvas");cv.width=128;cv.height=128;
        style="lens";drawTile(cv,row);
        const wp=cv.toDataURL("image/webp",.88);
        return wp.startsWith("data:image/webp;")?wp:cv.toDataURL("image/png");
      });
      style=prevStyle;
      try{
        const html=At.exhibit({plan,rows,shots,english:isEn(),theme:$("app").dataset.theme,lens:view.lens});
        experimentLog.download(new Blob([html],{type:"text/html;charset=utf-8"}),"occ-universe-atlas-"+plan.model+"-exhibit.html");
        notify(t("已导出交互式相图离线展页（"+rows.length+" 格）。","Exported interactive phase atlas exhibit ("+rows.length+" tiles)."));
      }catch(e){notify(t("展页导出失败：","Exhibit failed: ")+(e.message||e),true);}
    };
    $("atlas-csv").onclick=()=>{
      if(!plan||!rows.length)return;
      experimentLog.download(new Blob([At.csv(plan,rows)],{type:"text/csv;charset=utf-8"}),"occ-universe-atlas-"+plan.model+".csv");
    };
    $("atlas-save").onclick=()=>{
      if(!complete())return;
      try{
        const pkg=At.pack(plan,rows);
        experimentLog.download(new Blob([JSON.stringify(pkg)],{type:"application/json"}),"occ-universe-study-"+plan.model+".json");
      }catch(e){notify(t("无法打包研究包：","Cannot pack study: ")+(e.message||e),true);}
    };
    $("atlas-load").onclick=()=>{$("file-in").click();};

    return {syncAxes,stopSweep,reset,recolorTiles,renderMatrix,startSweep,applyLabels,importPopulation,populationContext:environment};
  }

  global.UniverseAtlasUI={create};
})(typeof window!=="undefined"?window:globalThis);
