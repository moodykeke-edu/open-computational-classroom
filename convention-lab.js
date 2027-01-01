"use strict";

const conventionLab=(()=>{
  const version="occ-convention-1",model=occConvention;
  const fields=Object.keys(model.initial());
  const mark=["●","▲","■","✦"];
  const direction=["↑","→","↓","←"];
  const pct=v=>Number((v*100).toFixed(2))+"%";
  const last=run=>run.history[run.history.length-1];
  const inputs=o=>Object.fromEntries(fields.map(k=>[k,String(o[k])]));
  const fresh=()=>({values:inputs(model.initial()),prediction:"",revision:"",study:null,generation:0,mode:"pair"});
  let draft=fresh(),serial=0,dirty=false;
  globalThis.occIdeaSample=()=>{
    const sample=draft.study??model.compare(model.initial());
    return {
      title:["沟通效果好，是谁的功劳？","When does communication work well?"],
      labels:[["代次","Generation"],["代表命中率","Top pair"],["全群均值","Mean"]],
      example:!draft.study,
      rows:sample.history.slice(-64).map(row=>[row.generation,row.pair,row.mean]),
      weight:[0,1,0],alternative:[0,0,1]
    };
  };

  function sample(options){
    // Pairs overlap. Keep the seed range fixed when changing a single condition.
    return Array.from({length:16},(_,seed)=>{
      const trial=model.compare({...options,seed});
      return {seed,pair:last(trial).pair,other:trial.other.pair,swap:trial.swap};
    });
  }
  function study(options,scan){
    const result=model.compare(options);
    return {...result,scan:scan?sample(result.options):[]};
  }
  function notes({prediction,revision}){
    if(![prediction,revision].every(s=>typeof s==="string"&&s.length<=600))throw Error("Notes");
    return {prediction,revision};
  }
  function pack(state){
    const {study:trial,generation,mode}=state;
    if(!trial||!Number.isInteger(generation)||generation<0||generation>trial.options.generations||
      !["pair","cut","swap"].includes(mode)||mode!=="pair"&&generation!==trial.options.generations)
      throw Error("Invalid observation");
    const {options,...expected}=trial;
    return {version,options,...notes(state),generation,mode,expected};
  }
  function matches(actual,expected){
    if(actual===expected)return true;
    if(!actual||!expected||typeof expected!=="object"||typeof actual!=="object"||
       Array.isArray(actual)!==Array.isArray(expected))return false;
    const keys=Object.keys(expected);
    return Object.keys(actual).length===keys.length&&keys.every(k=>Object.hasOwn(actual,k)&&matches(actual[k],expected[k]));
  }
  function restore(data){
    if(data?.version!==version||!Array.isArray(data.expected?.scan)||![0,16].includes(data.expected.scan.length))throw Error("File");
    const trial=study(data.options,data.expected.scan.length>0);
    const state={values:inputs(trial.options),...notes(data),generation:data.generation,mode:data.mode,study:trial};
    if(!matches(data,pack(state)))throw Error("Experiment mismatch");
    return state;
  }
  function csv(trial){
    const {seed,generations,symbols,noise,cost}=trial.options;
    const rows=[["seed","generations","symbols","noise_pct","cost_pp","generation","target","signal","decoded","used","clean","pair","mean","cut","swap","other_seed","other_pair","other_mean","swap_mean"]];
    for(const row of trial.history){
      row.send.forEach((symbol,goal)=>rows.push([seed,generations,symbols,noise,cost,row.generation,goal,symbol,
        row.read[symbol],row.used,row.clean,row.pair,row.mean,...(row.generation===generations?
        [trial.cut,trial.swap,trial.otherSeed,trial.other.pair,trial.other.mean,trial.swapMean]:["","","","","",""])]));
    }
    return rows.map(r=>r.join(",")).join("\r\n")+"\r\n";
  }
  function parse(values){
    const entries=fields.map(key=>{
      if(!/^\d{1,10}$/.test(values[key]))throw Error("Integer required");
      return [key,Number(values[key])];
    });
    return model.validate(Object.fromEntries(entries));
  }
  function show(){
    serial++;
    const $=id=>document.getElementById("cv-"+id);
    const labels={
      seed:say("随机种子","Seed"),generations:say("演化代数","Generations"),symbols:say("可用符号数","Symbols available"),
      noise:say("随机替换率 %","Replacement %"),cost:say("每多用一种符号扣分","Cost per extra symbol")
    };
    const limits={seed:[0,4294967295],generations:[1,128],symbols:[1,4],noise:[0,100],cost:[0,30]};
    const modes={pair:say("原搭档","Original"),cut:say("切断信号","Disconnect"),swap:say("换群解读","Swap listener")};
    const names=say(["北","东","南","西"],["N","E","S","W"]);
    const markNames=say(["圆","三角","方块","星"],["Circle","Triangle","Square","Star"]);
    const input=key=>`<label>${labels[key]}<input id="cv-${key}" type="number" min="${limits[key][0]}" max="${limits[key][1]}" step="1" inputmode="numeric" required></label>`;
    content.innerHTML=`<div class="ev-lab cv-lab">
      <div class="ev-lead"><div><h1>${say("没有词典，能沟通吗？","Can a shared code evolve?")}</h1>
        <p>${say("发送者看到方向，只能发一个符号。接收者只看到符号，要猜出方向。双方共用符号表，却没约定含义，怎样才能彼此听懂？",
          "A sender sees a direction and sends one symbol. A listener sees just that symbol and guesses the direction. Both know the symbols but start with random meanings. Can they agree?")}</p></div>
        <a href="#evidence">${say("对照实验 · 旗与灯","Related · Flag and lamp")} ↗</a></div>
      <div class="ev-stage"><section class="ev-board cv-board">
        <div class="cv-heading"><h2 id="cv-time"></h2><span id="cv-origin"></span></div>
        <div class="cv-flow cv-head"><span>${say("目标","Goal")}</span><span>${say("收到的符号","Received")}</span><span>${say("猜测","Guess")}</span><span>${say("结果","Match")}</span></div>
        <div id="cv-flow"></div>
        <p class="cv-note" id="cv-key"></p>
        <div class="cv-control" role="group" aria-label="${say("冻结末代后对照","Final controls")}">
          ${Object.keys(modes).map(k=>`<button type="button" id="cv-${k}">${modes[k]}</button>`).join("")}
        </div>
        <div id="cv-result" aria-live="polite"></div>
        <div id="cv-timeline" hidden><div id="cv-chart"></div>
          <input type="range" id="cv-generation" min="0" step="1" aria-label="${say("查看代次","Inspect generation")}">
          <div class="cv-legend"><span>${say("原群代表","Home leaders")}</span><span>${say("原群均值","Home mean")}</span>
            <span>${say("拖动回看原搭档","Scrub original pairs")}</span></div>
        </div>
      </section>
      <div class="ev-side cv-settings">
        <label>${say("先预测，换一群接收者会怎样？","Predict what a new listener will do.")}
          <textarea rows="2" maxlength="600" id="cv-prediction" placeholder="${say("给出一个能推翻你预测的结果。","Name a result that would change your mind.")}"></textarea></label>
        <div class="cv-fields">${fields.map(input).join("")}</div>
        <small>${say("代数 1–128，符号 1–4 种，替换率 0–100%。发送者实际多用一种符号，扣 0–30 个百分点。","Use 1–128 generations and 1–4 symbols. Replacement 0–100%. Charge senders 0–30 percentage points per extra symbol used.")}</small>
        <div class="buttons"><button class="primary" id="cv-run">${say("开始演化","Run evolution")}</button>
          <button id="cv-reset">${say("还原条件","Reset settings")}</button></div>
        <output id="cv-msg" role="status"></output>
        <small>${say("保留默认条件，分别试种子 0 和 13。两群各自全对，换群后也会吗？","Try seeds 0 and 13 with default settings. Both pairs can score perfectly at home. Will they still agree?")}</small>
      </div></div>
      <div class="cv-investigate">
        <section><h2>${say("换一批起点，还成立吗？","Does it hold for other starts?")}</h2>
          <p>${say("固定其余条件，让 0 至 15 号群分别借用下一群的接收者。找出换群后命中率最高和最低的代表搭档。以现在的条件，最高能到多少？","Groups 0–15 each borrow the next group’s listener. Compare the best and worst swaps. What is the highest possible score under these settings?")}</p>
          <button id="cv-scan">${say("对照 16 组种子","Compare 16 seed pairs")}</button>
          <div id="cv-grid"></div></section>
        <section><h2>${say("留下你的证据","Share your evidence")}</h2>
          <label>${say("哪项结果改变了你的解释？","Which result changed your explanation?")}
            <textarea id="cv-revision" rows="3" maxlength="600" placeholder="${say("记录种子、代次与一条误读的消息，再设计一次检验。","Cite a seed, generation and misread message. Plan a further test.")}"></textarea></label>
          <div class="buttons"><button class="primary" id="cv-save">${say("保存复验包","Save trial")}</button>
          <button id="cv-load">${say("打开复验包","Open trial")}</button><input type="file" accept=".json" id="cv-file" hidden>
          <button id="cv-csv">${say("逐代 CSV","History CSV")}</button></div>
          <small>${say("切换语言保留草稿。刷新前请保存。复验包包含你的文字与计算结果。","Switch languages without losing notes. Save before refreshing. Files include your notes and results.")}</small>
          <output id="cv-file-msg" role="status"></output></section>
      </div>
      <details class="cv-method"><summary>${say("模型怎样选搭档、计算命中率？","How are partners selected and scores calculated?")}</summary>
        <p>${say("四个方向等可能。两群各 12 个个体，每代检查全部 144 种搭配。接收者按平均命中率排名，发送者还要扣符号成本。两侧各取排名第一的个体组成代表搭档。图中曲线均为扣费前的期望命中率。","Four directions are equally likely. Each generation tests all 144 pairings of 12 senders and 12 listeners. Listeners rank by average accuracy. Senders also pay for symbols. Each side’s leader forms the representative pair. Curves show expected accuracy before costs.")}</p>
        <p>${say("保留每群第一名。每个新个体从随机抽到的两条规则中继承较优者，有 25% 的机会改写一个映射，前提是有别的选择。改变可用符号数会改变初始规则的空间。","Keep each leader. For each offspring sample two rules, copy the better one and, with 25% probability, change one mapping if an alternative exists. Changing vocabulary size changes the space of initial rules.")}</p>
        <p>${say("发生替换时，从全部可用符号中均匀重抽，可能抽回原符号。切断时恒发圆形，换群时借用相邻种子独立演化出的接收者。两种干预都冻结末代，无须重新训练。","Replacement draws uniformly from all symbols, including the original. Disconnection always sends the circle. Swapping borrows the next seed’s independently evolved listener. Both controls freeze the last generation without retraining.")}</p>
        <p>${say("当成本为零、替换率低于 100% 时，噪声按相同比例缩小得分差，不改变排名。固定种子 42，把成本调到 5，再比较替换率 0% 和 50% 的结果。","With zero cost and replacement below 100%, noise scales all score differences equally, preserving ranks. Try seed 42 and cost 5, then compare replacement at 0% and 50%.")}</p>
        <p>${say("两群演化的是小型对照表。发出同一符号可以有不同解释。CSV 中方向依北东南西编号 0–3，符号依圆、三角、方块、星编号 0–3，比例按 0–1 记录。","The agents evolve small lookup tables. The same symbol may mean different things. CSV indices 0–3 denote N, E, S, W and circle, triangle, square, star. Rates are fractions from 0 to 1.")}</p>
      </details></div>`;
    const changed=()=>{serial++;dirty=true;$("file-msg").textContent="";};
    const trial=()=>draft.study;
    function conditions(){
      try{return parse(draft.values);}catch{return null;}
    }
    function status(){
      const valid=conditions(),pending=trial()&&!matches(valid,trial().options);
      const ready=!!trial()&&!pending;
      for(const b of $("grid").querySelectorAll("button"))b.disabled=!ready;
      $("run").disabled=!valid;
      for(const k of ["save","csv","scan"])$(k).disabled=!ready;
      $("msg").textContent=!valid?say("请按范围输入整数。种子范围为 0–4294967295。","Use integers in range. Seed range is 0–4294967295."):
        pending?say("条件已改，画面保留上次结果。请重新演化。","Settings changed. Run again to update the displayed trial."):"";
    }
    function graph(){
      const {history,options}=trial(),x=i=>i/options.generations*490+5;
      const line=(key,color,dash)=>`<polyline points="${history.map((v,i)=>x(i)+","+(65-v[key]*60)).join(" ")}" stroke="${color}" stroke-width="2.3" stroke-dasharray="${dash}" fill="none" vector-effect="non-scaling-stroke"/>`;
      $("chart").innerHTML=`<svg aria-hidden="true" viewBox="0 0 500 70" preserveAspectRatio="none">
        <path stroke="#526f79" d="M5 5H495M5 35H495M5 65H495"/>
        ${line("pair","#ffdc91","none")}${line("mean","#85e4d0","5 3")}
        <path stroke="white" d="M${x(draft.generation)} 0v70"/></svg>`;
    }
    function draw(){
      const result=trial(),g=draft.generation,mode=draft.mode;
      const row=result?result.history[g]:model.run({...model.initial(),generations:1}).history[0];
      const {seed,noise,generations}=result?.options??model.initial();
      const read=mode==="swap"?result.other.read:row.read;
      const current=mode==="pair"?row.pair:result[mode];
      const mean=mode==="pair"?row.mean:mode==="cut"?result.cut:result.swapMean;
      $("time").textContent=result?say("第 "+g+" 代","Generation "+g):say("初始示例","Initial example");
      $("origin").textContent=say("群 ","Group ")+seed+" → "+(mode==="swap"?result.otherSeed:seed);
      $("flow").innerHTML=row.send.map((s,i)=>{
        const signal=mode==="cut"?0:s,answer=read[signal];
        return `<div class="cv-flow"><span><i>${direction[i]}</i>${names[i]}</span><span class="cv-symbol"><b aria-label="${markNames[signal]}">${mark[signal]}</b></span>
          <span><i>${direction[answer]}</i>${names[answer]}</span><span class="${answer===i?"cv-hit":"cv-miss"}">${answer===i?say("命中","Hit"):say("误读","Miss")}</span></div>`;
      }).join("");
      $("key").textContent=say("上图展示无随机替换时的四条消息。","The four messages above show the mapping without random replacement. ")+
        (result?say("替换率 "+noise+"%。","Replacement "+noise+"%."):say("先写预测，再开始演化。","Predict, then run evolution."));
      for(const k of Object.keys(modes)){
        $(k).disabled=!result;
        $(k).setAttribute("aria-pressed",String(mode===k));
      }
      $("result").innerHTML=`<div class="cv-totals"><strong>${modes[mode]} · ${say("代表期望命中率","Expected hits")} ${pct(current)}</strong>
        <span>${say("144 对均值","Mean of 144 pairs")}　${pct(mean)}</span>
        <span>${say("原发送者用","Symbols used") } ${row.used}${say(" 种符号","")}</span></div>`+
        (result?`<p>${say("末代代表","Final leaders")} · ${say("群 ","Group ")}${seed} ${pct(last(result).pair)}　/　${say("群 ","Group ")}${result.otherSeed} ${pct(result.other.pair)}　/　${say("换群","Swap")} ${pct(result.swap)}　/　${say("切断","Cut")} ${pct(result.cut)}</p>`:"");
      $("timeline").hidden=!result;
      if(result){
        graph();
        $("generation").max=generations;$("generation").value=g;
        $("generation").setAttribute("aria-valuetext",say("第 "+g+" 代","Generation "+g));
      }
      status();
    }
    function comparison(){
      const scan=trial()?.scan;
      if(!scan?.length){$("grid").innerHTML="";return;}
      const complete=scan.filter(r=>r.pair===1&&r.other===1);
      const rates=scan.map(row=>row.swap);
      $("grid").innerHTML=`<p>${say("换群后代表命中率范围","Range after swapping")}　${pct(Math.min(...rates))} – ${pct(Math.max(...rates))}</p>
        <p>${complete.length?say("只看双方代表原本都全对的组合，共 "+complete.length+" 组，换群后全对 "+complete.filter(r=>r.swap===1).length+" 组，全错 "+complete.filter(r=>r.swap===0).length+" 组。",
        "Both sides initially perfect in "+complete.length+" pairs. Of those, "+complete.filter(r=>r.swap===1).length+" stayed perfect and "+complete.filter(r=>r.swap===0).length+" failed completely."):
        say("没有双方代表原本都全对的组合。换群成绩还可能受原有能力影响。","No pair started with perfect leaders on both sides. Consider each group's baseline ability.")}</p>
        <small>${say("相邻行共用一个群。点种子重做该组对照。","Consecutive rows share one group. Select a seed pair to inspect it.")}</small>
        <table><thead><tr><th>${say("种子","Seeds")}</th><th>${say("原群","Home")}</th><th>${say("另群","Other")}</th><th>${say("换群后","Swap")}</th></tr></thead>
        <tbody>${scan.map(r=>`<tr><td><button data-seed="${r.seed}">${r.seed} → ${r.seed+1}</button></td><td>${pct(r.pair)}</td><td>${pct(r.other)}</td><td>${pct(r.swap)}</td></tr>`).join("")}</tbody></table>`;
      for(const b of $("grid").querySelectorAll("button")){
        b.onclick=()=>{
          if(!matches(conditions(),trial().options))return;
          changed();
          const options={...trial().options,seed:Number(b.dataset.seed)};
          draft.study={...model.compare(options),scan};draft.generation=options.generations;draft.mode="swap";
          draft.values=inputs(options);populate();$("time").scrollIntoView({block:"center"});
        };
      }
    }
    function populate(){
      for(const key of fields)$(key).value=draft.values[key];
      for(const key of ["prediction","revision"])$(key).value=draft[key];
      comparison();draw();
    }
    for(const key of fields)$(key).oninput=()=>{
      changed();draft.values[key]=$(key).value;
      status();

    };
    for(const key of ["prediction","revision"])$(key).oninput=()=>{changed();draft[key]=$(key).value;};
    $("run").onclick=()=>{
      const options=conditions();if(!options)return;
      changed();draft.study=study(options,false);draft.generation=options.generations;draft.mode="pair";populate();
      $("time").scrollIntoView({block:"nearest"});
    };
    $("reset").onclick=()=>{
      changed();draft.values=inputs(model.initial());draft.generation=0;draft.mode="pair";draft.study=null;populate();
    };
    $("generation").oninput=()=>{changed();draft.generation=Number($("generation").value);draft.mode="pair";draw();};
    for(const key of Object.keys(modes))$(key).onclick=()=>{
      changed();draft.generation=trial().options.generations;draft.mode=key;draw();
    };
    $("scan").onclick=()=>{changed();trial().scan=sample(trial().options);comparison();};
    $("save").onclick=()=>{
      zgDownload("OCC-Convention-"+trial().options.seed+".json","application/json",JSON.stringify(pack(draft)));
      dirty=false;
    };
    $("csv").onclick=()=>zgDownload("OCC-Convention-"+trial().options.seed+".csv","text/csv",csv(trial()));
    $("load").onclick=()=>$("file").click();
    $("file").onchange=async()=>{
      const el=$("file"),file=el.files[0];el.value="";
      if(!file)return;
      const token=++serial;
      try{
        if(file.size>131072)throw Error("Size");
        const state=restore(JSON.parse(await file.text()));
        if(token!==serial||!el.isConnected)return;
        if(dirty&&!window.confirm(say("用复验结果替换当前草稿？","Replace your draft with the verified file?")))return;
        draft=state;dirty=false;populate();
        $("file-msg").textContent=say("两群的演化和对照已复算。","Evolution and control results verified.");
      }catch{
        if(token===serial&&el.isConnected)$("file-msg").textContent=say("复验失败，保留当前实验。","Verification failed. Kept your current trial.");
      }
    };
    populate();
  }
  return {show,study,pack,restore,csv,parse};
})();
