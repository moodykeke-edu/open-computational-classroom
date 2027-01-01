"use strict";

const IdeaBench = (() => {
  const version="occ-ideas-1", maxRows=64, maxSteps=32;
  const valid=(ok)=>{ if (!ok) throw Error("Invalid inquiry"); };
  function number(value) {
    valid(Number.isFinite(value) && Math.abs(value)<=1e9);
    return value;
  }
  function string(value,max) {
    valid(typeof value==="string" && value.length<=max);
    return value;
  }
  function vector(row,n=4) {
    valid(Array.isArray(row) && row.length===n);
    return Array.from(row,number);
  }
  function pair(value) {
    valid(Array.isArray(value) && value.length===2);
    return Array.from(value,v=>string(v,120));
  }
  function rule(value) {
    const {weight,mode,watch,threshold,target,amount,source=-1,code}=value;
    valid(["score","change","js"].includes(mode));
    valid([watch,target].every(key=>Number.isInteger(key) && key>=0 && key<4));
    valid(Number.isInteger(source) && source>=-1 && source<4);
    const {method="sum"}=value;
    valid(method==="sum" || method==="min");
    return {weight:vector(weight),mode,watch,threshold:number(threshold),target,amount:number(amount),source,method,code:string(code,4096)};
  }
  function open(data,lab) {
    const {rows,names,labels,steps,field=-1,width=4}=data;
    valid(data.version===version && data.lab===lab && typeof lab==="string");
    valid(Number.isInteger(steps) && steps>=1 && steps<=maxSteps);
    valid(Number.isInteger(field) && field>=-1 && field<=3);
    valid(Number.isInteger(width) && width>=1 && width<=8);
    valid(Array.isArray(rows) && rows.length>=1 && rows.length<=maxRows);
    valid(Array.isArray(names) && names.length===rows.length && Array.isArray(labels) && labels.length===4);
    return {version,lab,title:pair(data.title),labels:Array.from(labels,pair),names:Array.from(names,pair),
      rows:Array.from(rows,r=>vector(r)),A:rule(data.A),B:rule(data.B),steps,field,width,
      claim:string(data.claim,320),peer:string(data.peer,320),revision:string(data.revision,320)};
  }
  function create(lab,sample) {
    const plan=weight=>({weight:[...vector(weight,3),0],mode:"score",watch:1,threshold:0,target:0,amount:1,
      code:"return [x + y, y, z, u]"});
    const {rows,names,labels,title}=sample;
    return open({version,lab,title,steps:6,claim:"",peer:"",revision:"",
      labels:[...labels,["我的变量","My factor"]],
      rows:rows.map(r=>[...vector(r,3),0]),names:names??rows.map((_,i)=>["第 "+(i+1)+" 行","Row "+(i+1)]),
      A:plan(sample.weight),B:plan(sample.alternative)},lab);
  }

  // Serialized inside the existing editor sandbox for a student-written transition.
  function evolve(initial,steps,transition) {
    let all=initial;
    const frames=[];
    for(let t=1;t<=steps;t++) {
      all.forEach(Object.freeze);
      Object.freeze(all);
      all=all.map(([x,y,z,u],i)=>transition(x,y,z,u,i,t,all));
      if(all.some(row=>!Array.isArray(row) || row.length!==4 ||
        !Array.from(row).every(n=>Number.isFinite(n) && Math.abs(n)<=1e9))) throw Error("Return four finite numbers per row");
      frames.push(all);
    }
    return frames;
  }
  function frames(draft,side) {
    valid(side==="A" || side==="B");
    draft=open(draft,draft.lab);
    const r=draft[side];
    valid(r.mode!=="js");
    return evolve(draft.rows.map(r=>r.slice()),draft.steps,(x,y,z,u)=>{
      const next=[x,y,z,u];
      if(r.mode==="change" && next[r.watch]>=r.threshold) next[r.target]+=r.amount*(r.source<0?1:next[r.source]);
      return next;
    });
  }
  function script(draft,side) {
    valid(side==="A" || side==="B");
    const d=open(draft,draft.lab);
    valid(d[side].mode==="js");
    return '"use strict";\nconst update=(x,y,z,u,i,t,all)=>{\n'+d[side].code+
      '\n};\npublishCells(('+evolve.toString()+')('+JSON.stringify(d.rows)+','+d.steps+',update));';
  }
  function verify(draft,values) {
    valid(Array.isArray(values) && values.length===draft.steps);
    return Array.from(values,rows=>{
      valid(Array.isArray(rows) && rows.length===draft.rows.length);
      return Array.from(rows,r=>vector(r));
    });
  }
  function compare(draft,left,right) {
    draft=open(draft,draft.lab);
    const run=(r,values)=>[draft.rows.map(row=>row.slice()),...verify(draft,values)].map(rows=>{
      const scores=rows.map(row=>{
        const terms=row.flatMap((x,i)=>r.weight[i]===0?[]:[x*r.weight[i]]);
        return r.method==="min" && terms.length?Math.min(...terms):terms.reduce((a,b)=>a+b,0);
      });
      const best=Math.max(...scores);
      const leaders=scores.flatMap((n,i)=>Math.abs(best-n)<=1e-10*Math.max(1,Math.abs(best),Math.abs(n))?[i]:[]);
      return {rows,scores,leaders};
    });
    const A=run(draft.A,left),B=run(draft.B,right);
    const split=A.findIndex((frame,t)=>frame.leaders.join()!==B[t].leaders.join());
    const changed=A.findIndex((frame,t)=>frame.rows.some((row,i)=>row.some((n,j)=>n!==B[t].rows[i][j])));
    return {A,B,split,changed};
  }
  return Object.freeze({create,open,frames,script,compare,maxRows,maxSteps,verify});
})();

(() => {
  if(typeof document==="undefined" || !document.currentScript || !document.addEventListener) return;
  document.addEventListener("DOMContentLoaded",mount,{once:true});

  function mount() {
    const model=IdeaBench, lab=location.pathname.split("/").pop().replace(/\.html$/,"") || "index";
    const host=document.createElement("div");
    host.id="occ-ideas";
    const root=host.attachShadow({mode:"open"});
    const launch=document.createElement("button");
    launch.type="button";
    launch.id="occ-try";
    launch.setAttribute("aria-haspopup","dialog");
    const en=()=>document.documentElement.lang.startsWith("en");
    const t=(zh,eng)=>en()?eng:zh;
    const local=pair=>pair[Number(en())];
    const attach=()=>{
      const name=t("改规则","Remix");
      if(launch.textContent!==name) launch.textContent=name;
      if(launch.isConnected) return;
      const tool=document.querySelector("header #lang, header button[data-go='lang'], header button[data-act='lang']");
      if(tool) tool.before(launch);
      else (document.querySelector("header")??document.body).append(launch);
    };
    const style=document.createElement("style");
    style.textContent=`
      #occ-try{display:inline-flex;align-items:center;justify-content:center;vertical-align:middle;flex-shrink:0;position:relative;
        width:auto;min-width:0;min-height:30px;line-height:1.3;white-space:nowrap;border-radius:6px;background:#ffedc6;
        border:1px solid #bf925e;color:#633813;padding:4px 9px;font:650 14px/1.4 system-ui,"Microsoft YaHei",sans-serif;cursor:pointer}
      #occ-try:hover{background:#ffda8a;color:#3e2413}
      #occ-try:focus-visible{outline:3px solid #c77331;outline-offset:2px}
      #occ-ideas{display:contents}
      @media print{#occ-try{display:none!important}body.occ-print-ideas>:not(#occ-ideas){display:none!important}
        body.occ-print-ideas{display:block!important;height:auto!important;overflow:visible!important}}
    `;
    document.head.append(style);
    document.body.append(host);
    attach();
    const monitor=new MutationObserver(attach);
    monitor.observe(document.documentElement,{attributes:true,attributeFilter:["lang"]});
    const bar=document.querySelector("header");
    if(bar) monitor.observe(bar,{childList:true,subtree:true});
    const $=id=>root.getElementById(id);
    const text=(id,value)=>{$(id).textContent=value;};
    const create=(tag,content)=>{const el=document.createElement(tag);if(content!==undefined)el.textContent=content;return el;};
    const keys=["x","y","z","u"], sides=["A","B"];
    let d,base,run,frame=0,job=null,imported=false,sample=false,dirty=false;
    const printNames=["claim","peer","revision"];
    const skin=`
      :host{--ink:#15383d;--paper:#f6f4eb;--card:#fffef9;--line:#c0cdc5;--hint:#476263;--leaf:#06645d;--gold:#984413}
      *{box-sizing:border-box}
      [hidden]{display:none!important}
      dialog{width:min(1120px,96vw);max-width:96vw;max-height:94dvh;overflow:auto;overscroll-behavior:contain;
       padding:0;border:0;border-radius:12px;background:var(--paper);color:var(--ink);box-shadow:0 14px 75px #0a222c66;
       font:15px/1.5 system-ui,"Microsoft YaHei",sans-serif;text-align:left;letter-spacing:normal;color-scheme:light}
      dialog::backdrop{background:#082531a8}
      dialog.dark{color-scheme:dark;--ink:#eef8eb;--paper:#102b36;--card:#183945;--line:#48656a;--hint:#c5dbd8;--leaf:#8fe0ce;--gold:#ffc18e}
      h2,h3,p{margin:0}
      h2{font-size:clamp(21px,2.2vw,29px);line-height:1.32;text-wrap:balance}
      h3{font-size:17px}
      p{color:var(--hint);font-size:14px;margin:5px 0}
      header,.row{display:flex;align-items:center;gap:7px;flex-wrap:wrap}
      header{background:#143746;color:#fff9eb;padding:10px 20px;position:sticky;top:0;z-index:2}
      header strong{font-size:17px;margin-right:auto}
      header button{color:#edf7f0;background:#224b57;border-color:#587078}
      header #close{background:#ffe5b5;color:#593516;border-color:#ffe5b5}
      main{padding:17px 22px}
      section{padding:13px 0;border-bottom:1px solid var(--line)}
      input,button,select,textarea{font:inherit;color:inherit;min-width:0;border-radius:5px;border:1px solid var(--line);
        background:var(--card);padding:6px 8px;accent-color:var(--leaf)}
      input,textarea{width:100%}
      textarea{resize:vertical;display:block;font-size:14px}
      label{font-size:14px;font-weight:650}
      label input,label textarea{font-weight:400}
      label textarea{margin-top:5px}
      button,select{cursor:pointer;min-height:33px;font-size:14px;font-weight:650}
      button:hover,select:hover{border-color:var(--leaf);box-shadow:inset 0 0 0 1px currentColor}
      :focus-visible{outline:3px solid #ca7b2d;outline-offset:2px}
      button:disabled{opacity:.5;cursor:default}
      .primary{background:var(--leaf);color:var(--card);border-color:var(--leaf);padding:8px 19px}
      .spread{justify-content:space-between}
      .pair{display:grid;grid-template-columns:1fr 1fr;gap:16px}
      .pair>*{min-width:0}
      #start{grid-template-columns:1.4fr 1fr;align-items:center;padding-bottom:12px}
      #start p{margin-bottom:0}
      #origin{color:var(--gold);font-weight:620}
      .scroll{overflow:auto;max-height:205px}
      table{width:100%;border-collapse:collapse;font:14px/1.5 system-ui;font-variant-numeric:tabular-nums}
      th,td{padding:3px 5px;text-align:left;border-bottom:1px solid var(--line);overflow-wrap:anywhere}
      th{font-size:13px;color:var(--hint);background:var(--paper);position:sticky;top:0;z-index:1}
      td:first-child{width:23%}
      td input{padding:4px 6px;min-width:84px;font:14px/1.5 Consolas,monospace}
      td:first-child input{font-family:inherit}
      td button{padding:1px 8px;font-size:18px;min-height:28px}
      th input{width:calc(100% - 24px);padding:4px;font-size:13px}
      .view{margin:9px 0}
      #width{width:58px}
      #brush{width:86px}
      #paint{max-width:480px;margin:9px auto}
      #paintTitle{cursor:pointer;font-weight:650;color:var(--leaf)}
      #paint button{min-width:0;font-size:13px;overflow-wrap:anywhere;padding:3px}
      #paint button.positive{background:var(--leaf);color:var(--card)}
      #paint button.negative{background:var(--gold);color:var(--card)}
      .field{display:grid;gap:2px;align-content:start}
      .field span{min-width:0;text-align:center;padding:8px 1px;border-radius:3px;
        font:650 14px/1.2 Consolas,monospace;overflow-wrap:anywhere;border:1px solid var(--line)}
      .field span.diff{outline:2px solid var(--gold);outline-offset:-2px}
      #maps{grid-template-columns:1fr 1fr;gap:12px;max-width:850px;margin:auto}
      #maps b{display:block;margin-bottom:4px}
      #maps>div:first-child b{color:var(--leaf)}
      #maps>div:last-child b{color:var(--gold)}
      .plan{padding:11px 13px;border:1px solid var(--line);border-top:3px solid var(--tone);border-radius:5px;background:var(--card)}
      .plan b{font-size:16px;color:var(--tone)}
      #A{--tone:var(--leaf)}#B{--tone:var(--gold)}
      .weights{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:7px;margin-top:8px}
      .weights label{display:grid;grid-template-rows:1fr auto;overflow-wrap:anywhere;font-size:13px}
      .weights input{margin-top:4px;background:var(--paper)}
      .extra{margin-top:9px;border-top:1px solid var(--line);padding-top:7px}
      .extra input{width:72px}
      .extra textarea{background:#12333e;color:#d8f6e0;font:14px/1.5 Consolas,monospace}
      #steps{width:73px}
      #notice{color:var(--gold);min-height:20px}
      #output{border-left:3px solid var(--leaf);padding:5px 14px;margin:6px 0 14px}
      #seek{flex:1;width:90px;padding:2px}
      #chart{max-height:260px;overflow:auto}
      .measure{display:grid;grid-template-columns:1fr 2fr 2fr;gap:10px;padding:6px 0;align-items:start;border-bottom:1px solid var(--line)}
      .measure div{min-width:0;overflow-wrap:anywhere}
      .measure b{display:block;line-height:1.6}
      .measure span{display:block;background:var(--tone);height:6px;border-radius:2px;margin-bottom:3px}
      .measure small{color:var(--hint);font:12px/1.3 Consolas,monospace}
      .paper{display:none}
      @media(max-width:740px){
        #start,.pair{grid-template-columns:1fr;gap:9px}
        dialog{font-size:14px}
        header,main{padding:10px 11px}
        header{gap:5px}
        header strong{font-size:15px}
        header button{font-size:13px;padding:4px 6px}
        h3{font-size:15px}
        .plan{padding:8px}
        table{min-width:640px}
        #maps{grid-template-columns:1fr}
        .field span{font-size:12px}
        .weights input{font-size:14px;padding:5px 4px}
        .measure{grid-template-columns:1fr 1.8fr 1.8fr;gap:5px}
      }
      @media print{
        dialog[open],dialog.dark[open]{position:static;display:block;max-height:none;overflow:visible;width:100%;max-width:none;
          background:white;color:#193940;--paper:white;--card:white;--line:#adbbb6;--ink:#193940;--leaf:#01675b;
          --hint:#405959;--gold:#9f4110;box-shadow:none;font-size:10pt;color-scheme:light}
        dialog::backdrop,button,header,#notice,#runbar,#seek,textarea,.noprint{display:none!important}
        #maps{grid-template-columns:1fr 1fr;break-inside:avoid;print-color-adjust:exact}
        .paper{display:block;white-space:pre-wrap;overflow-wrap:anywhere}
        .scroll,#chart{max-height:none;overflow:visible}
        main{padding:0}
        .plan,.measure,tr{break-inside:avoid}
        select,input{appearance:none;border:none;padding:0}
        .pair{grid-template-columns:1fr 1fr}
        table{min-width:0}
      }`;

    function layout(){
      const plan=k=>`<section class="plan" id="${k}">
        <div class="row spread"><b>${k}　${k==="A"?t("原来的想法","First idea"):t("另一种想法","Alternative")}</b>
          <select id="method${k}" aria-label="${k} ${t("评价方式","Scoring")}">
            <option value="sum">${t("加总","Sum")}</option><option value="min">${t("看短板","Weakest link")}</option>
          </select>
          <select id="mode${k}" aria-label="${k} ${t("模式","Mode")}">
            <option value="score">${t("只改权重","Weights")}</option>
            <option value="change">${t("如果…就…","If … then …")}</option>
            <option value="js">${t("自编程序","JavaScript")}</option>
          </select>
        </div>
        <div class="weights" id="weights${k}"></div>
        <div id="change${k}" class="row extra">
          ${t("每轮若","At each step, if")} <select id="watch${k}" aria-label="${t("条件","If")} ${k}"></select> ≥
          <input id="threshold${k}" aria-label="${t("门槛","Threshold")} ${k}" type="number" step="any">
          ${t("则给","add to")} <select id="target${k}" aria-label="${t("改变的量","Target")} ${k}"></select> +
          <input id="amount${k}" type="number" step="any" aria-label="${t("变化量","Change")} ${k}">
          × <select id="source${k}" aria-label="${t("乘以","Multiply by")} ${k}"></select>
        </div>
        <div id="js${k}" class="extra">
          <p>${t("每行执行一次，返回下一轮的 [x,y,z,u]。i 是从 0 开始的行号，t 从 1 开始，all 是上一轮所有行。","Return next [x,y,z,u] for each row. i starts at 0, t at 1. all contains all rows from the previous step.")}</p>
          <textarea id="code${k}" spellcheck="false" maxlength="4096" rows="4" aria-label="${k} JavaScript"></textarea>
          <pre class="paper" id="printCode${k}"></pre>
        </div>
      </section>`;
      const note=(id,name,hint)=>`<label>${name}<textarea id="${id}" rows="2" maxlength="320" placeholder="${hint}"></textarea><span class="paper" id="print${id}"></span></label>`;
      root.innerHTML=`<style>${skin}</style>
      <dialog aria-labelledby="question">
        <header>
          <strong>${t("我的规则实验","Rule lab")}</strong>
          <button id="save">${t("保存","Save")}</button>
          <button id="read">${t("读取","Open")}</button><input type="file" accept=".json" id="file" hidden>
          <button id="print">${t("打印","Print")}</button>
          <button id="close">${t("回原实验","Back")}</button>
        </header>
        <main>
          <section id="start" class="pair">
            <div><h2 id="question"></h2><p id="origin"></p></div>
            ${note("claim",t("我想试一试","My question"),t("如果取消一个限制，或者加一条新规则……","What if I remove a limit or add a rule?"))}
          </section>
          <section>
            <div class="row spread">
              <h3>${t("01　共用一份起点数据","01　Same initial data")}</h3>
              <div class="row">
                <button id="refresh">${t("从原实验取数","Read lab")}</button>
                <button id="reset">${t("还原数据","Reset inputs")}</button>
                <button id="add">${t("＋ 新情况","+ Add case")}</button>
              </div>
            </div>
            <p>${t("每行是一种情况。表头和数值都能改。给 u 起个名字，加入一个原来没考虑的因素。","Edit the column names and values. Name u and add a new factor to your model.")}</p>
            <div class="scroll"><table><thead><tr id="heading"></tr></thead><tbody id="rows"></tbody></table></div>
          </section>
          <section>
            <div class="row spread">
              <h3>${t("02　你想怎样改变规则？","02　Change the rules")}</h3>
              <button id="copy">${t("复制 A 到 B","Copy A to B")}</button>
            </div>
            <p id="scoreHelp">${t("先把每项乘以权重。奖励填正数，代价填负数，忽略填 0。加总看总分，看短板只比参与项中最小的一项。分数越高越优先。","Multiply by weights. Positive rewards, negative costs, zero ignores. Compare sums or the smallest included term. Highest score leads.")}</p>
            <div class="pair">${sides.map(plan).join("")}</div>
          </section>
          <div class="row view">
            <label>${t("怎样看结果","View")}
              <select id="field">
                <option value="-1">${t("比较得分","Scores")}</option>
                ${keys.map((key,i)=>`<option value="${i}">${t("方格看 ","Grid · ")+key}</option>`).join("")}
              </select>
            </label>
            <label id="span">${t("每排格数","Columns")} <input id="width" type="number" min="1" max="8"></label>
            <p id="gridHelp">${t("每行数据放一格，从左往右排。只观察变化，描边标出两组不同的格子。","One cell per row, left to right. Compare values without ranking. Outlines mark differences.")}</p>
          </div>
          <details id="initial" class="noprint">
            <summary id="paintTitle"></summary>
            <div class="row">
              <label>${t("点格子填入","Click to set")} <input id="brush" type="number" value="1" step="any" required min="-1000000000" max="1000000000"></label>
              <button id="square">${t("用 0 补齐方阵","Pad square with zeros")}</button>
              <p>${t("再点相同的数就清零。两组共用这份起点。","Click the same value to clear it. This changes both starting grids.")}</p>
            </div>
            <div id="paint" class="field"></div>
          </details>
          <section id="runbar" class="row">
            <label id="limit">${t("迭代轮数","Steps")} <input id="steps" type="number" min="1" max="32" step="1"></label>
            <button id="run" class="primary">${t("同场试验","Compare")}</button>
            <button id="stop" hidden>${t("停止","Stop")}</button>
            <span id="notice" role="status"></span>
          </section>
          <div id="output" hidden>
            <div class="row"><h3 id="moment"></h3><input type="range" id="seek" min="0" step="1" aria-label="${t("轮次","Step")}"><button id="jump"></button></div>
            <p id="reason"></p>
            <div id="chart"></div>
            <div id="maps" class="pair"><div><b id="nameA"></b><div id="mapA" class="field"></div></div><div><b id="nameB"></b><div id="mapB" class="field"></div></div></div>
          </div>
          <section class="pair">
            ${note("peer",t("同伴想怎样反驳？","A peer’s challenge"),t("能否找一组数，让原结论失效？","Can you find inputs that break the claim?"))}
            ${note("revision",t("我愿意修改哪句话？","My revised claim"),t("第几轮，哪一行，发生了什么？","Which step and row changed your mind?"))}
          </section>
          <p>${t("这是独立运行的学生模型。取数后与原实验分开。只保存条件、规则和文字，读取后请检查再运行。","This is a separate student model. Only inputs, rules and notes are saved. Check imported rules before running.")}</p>
        </main>
      </dialog>`;
      const dialog=root.querySelector("dialog");
      dialog.classList.toggle("dark",document.documentElement.classList.contains("dark") || document.body.classList.contains("dark") ||
        document.documentElement.dataset.theme==="dark" || document.body.dataset.theme==="dark");
      for(const type of ["keydown","keyup","click","change","input","pointerdown","wheel"])
        dialog.addEventListener(type,e=>e.stopPropagation());
      dialog.onclose=()=>{if(dialog.isConnected)cancel();};
      $("close").onclick=()=>dialog.close();
      for(const id of printNames){
        $(id).value=d[id];
        $(id).oninput=()=>{dirty=true;d[id]=$(id).value;};
      }
      $("steps").value=d.steps;
      $("square").onclick=()=>{
        while(d.rows.length<d.width*d.width){
          d.rows.push([0,0,0,0]);
          d.names.push(["第 "+d.rows.length+" 格","Cell "+d.rows.length]);
        }
        table();invalidate();
      };
      $("initial").ontoggle=paint;
      $("field").value=d.field;
      $("width").value=d.width;
      const view=()=>{
        $("initial").hidden=$("span").hidden=$("gridHelp").hidden=d.field<0;
        paint();
        $("scoreHelp").hidden=d.field>=0;
        for(const k of sides){
          $("weights"+k).hidden=$("method"+k).hidden=d.field>=0;
          $("mode"+k).options[0].textContent=d.field>=0?t("保持原值","Hold values"):t("只改权重","Weights");
        }
        if(run)show();
      };
      $("field").onchange=()=>{d.field=Number($("field").value);dirty=true;view();};
      $("width").onchange=()=>{
        if($("width").validity.valid && $("width").value)d.width=$("width").valueAsNumber;
        $("width").value=d.width;dirty=true;view();
      };
      $("steps").oninput=()=>{d.steps=$("steps").valueAsNumber;invalidate();};
      $("copy").onclick=()=>{d.B={...d.A,weight:d.A.weight.slice()};settings("B");invalidate();};
      $("add").onclick=()=>{
        if(d.rows.length>=model.maxRows) return;
        d.rows.push([0,0,0,0]);
        d.names.push(["新情况 "+d.rows.length,"New "+d.rows.length]);
        table();invalidate();
        $("rows").lastElementChild.querySelector("input").focus();
      };
      $("reset").onclick=()=>{
        if(!window.confirm(t("恢复取数时的表格？保留两组规则。","Restore the initial table and keep both rules?")))return;
        d.rows=base.rows.map(r=>r.slice());d.names=base.names.map(n=>n.slice());d.labels=base.labels.map(n=>n.slice());
        table();sides.forEach(settings);invalidate();
      };
      $("refresh").onclick=()=>{
        if(!window.confirm(t("重新从原实验取数？保留规则和笔记，替换当前表格。","Read new data and replace this table? Rules and notes stay.")))return;
        try{
          const fresh=globalThis.occIdeaSample(),data=model.create(lab,fresh);
          base=model.open(data,lab); sample=!!fresh.example; imported=false;
          d={...data,A:d.A,B:d.B,steps:d.steps,field:d.field,width:d.width,claim:d.claim,peer:d.peer,revision:d.revision};
          table();sides.forEach(settings);invalidate();origin();
        }catch{message(t("请先回原实验检查输入。","Check the original lab inputs first."));}
      };
      $("run").onclick=experiment;
      $("stop").onclick=()=>{cancel();message(t("已停止。","Stopped."));};
      $("seek").oninput=()=>{frame=Number($("seek").value);show();};
      $("jump").onclick=()=>{frame=Number($("jump").value);show();};
      $("save").onclick=save;
      $("read").onclick=()=>$("file").click();
      $("file").onchange=load;
      $("print").onclick=()=>{
        for(const id of printNames)text("print"+id,d[id]);
        for(const k of sides)text("printCode"+k,d[k].code);
        document.body.classList.add("occ-print-ideas");
        try{window.print();}finally{document.body.classList.remove("occ-print-ideas");}
      };
      table();
      sides.forEach(settings);
      origin();
      view();
      dialog.showModal();
    }

    function origin(){
      text("question",local(d.title));
      text("origin",imported?t("同伴的输入 · 请复核假设","Shared inputs · Check the assumptions"):
        sample?t("起步样例 · 可改写","Starter example · Remix it"):
        t("独立副本 · 原实验有变化时，可重新取数","Independent copy · Read the lab again to update"));
    }
    const message=value=>text("notice",value);
    function numeric(label,row,i) {
      const input=create("input");
      input.type="number";input.step="any";input.value=row[i];
      input.setAttribute("aria-label",label);
      input.oninput=()=>{row[i]=input.valueAsNumber;invalidate();if(i===d.field)paint();};
      return input;
    }
    function paint(){
      if(d.field<0)return;
      text("paintTitle",t("点格子改起点","Edit starting cells")+" · "+keys[d.field]+" "+local(d.labels[d.field]));
      if(!$("initial").open)return;
      $("square").disabled=d.rows.length>=d.width*d.width;
      const board=$("paint");
      board.style.gridTemplateColumns="repeat("+d.width+",minmax(0,1fr))";
      board.replaceChildren(...d.rows.map((row,i)=>{
        const n=row[d.field],cell=create("button",Number.isFinite(n)?String(n):"?");
        cell.className=n>0?"positive":n<0?"negative":"";
        cell.title=local(d.names[i])+" · "+keys[d.field]+" "+cell.textContent;
        cell.setAttribute("aria-label",cell.title);
        cell.onclick=()=>{
          if(!$("brush").reportValidity())return;
          const value=$("brush").valueAsNumber;
          const input=$("rows").children[i].cells[d.field+1].querySelector("input");
          input.value=n===value?0:value;
          input.dispatchEvent(new Event("input"));
          board.children[i].focus({preventScroll:true});
        };
        return cell;
      }));
    }
    function table(){
      const head=$("heading"),body=$("rows");
      head.replaceChildren(create("th",t("情况","Case")));
      d.labels.forEach((pair,i)=>{
        const col=create("th",keys[i]+"　");
        const input=create("input");
        input.maxLength=60;input.value=local(pair);
        input.setAttribute("aria-label",keys[i]+t(" 变量名"," variable name"));
        input.oninput=()=>{
          d.labels[i]=[input.value,input.value];
          for(const k of sides) text(keys[i]+k,keys[i]+" "+input.value);
          if(i===d.field)paint();
          invalidate();
        };
        col.append(input);
        head.append(col);
      });
      head.append(create("th",""));
      body.replaceChildren();
      d.rows.forEach((row,i)=>{
        const line=create("tr"),name=create("input");
        name.value=local(d.names[i]);name.maxLength=80;
        name.setAttribute("aria-label",t("行名 ","Row ")+(i+1));
        name.oninput=()=>{d.names[i]=[name.value,name.value];invalidate();paint();};
        line.insertCell().append(name);
        row.forEach((_,j)=>line.insertCell().append(numeric((i+1)+" "+keys[j],row,j)));
        const del=create("button","−");
        del.disabled=d.rows.length===1;
        del.setAttribute("aria-label",t("删除行 ","Remove row ")+(i+1));
        del.onclick=()=>{d.rows.splice(i,1);d.names.splice(i,1);table();invalidate();};
        line.insertCell().append(del);
        body.append(line);
      });
      $("add").disabled=d.rows.length>=model.maxRows;
      paint();
    }
    function settings(k){
      const r=d[k],group=$("weights"+k);
      group.replaceChildren();
      r.weight.forEach((_,i)=>{
        const name=keys[i]+" "+local(d.labels[i]);
        const label=create("label"),caption=create("span",name);
        caption.id=keys[i]+k;
        label.append(caption,numeric(k+" "+name,r.weight,i));
        group.append(label);
      });
      const mode=$("mode"+k);
      const method=$("method"+k);
      method.value=r.method;
      method.onchange=()=>{r.method=method.value;invalidate();};
      mode.value=r.mode;
      const visibility=()=>{
        $("js"+k).hidden=r.mode!=="js";
        $("change"+k).hidden=r.mode!=="change";
        $("limit").hidden=sides.every(side=>d[side].mode==="score");
        if($("limit").hidden && (!$("steps").validity.valid || !d.steps)){
          d.steps=6;$("steps").value=d.steps;
        }
      };
      mode.onchange=()=>{r.mode=mode.value;visibility();invalidate();};
      visibility();
      for(const key of ["watch","target","source"]){
        const field=$(key+k);
        field.replaceChildren(...keys.map((v,i)=>new Option(v,String(i))));
        if(key==="source")field.prepend(new Option("1","-1"));
        field.value=r[key];
        field.onchange=()=>{r[key]=Number(field.value);invalidate();};
      }
      for(const key of ["threshold","amount","code"]){
        const field=$(key+k);
        field.value=r[key];
        field.oninput=()=>{r[key]=key==="code"?field.value:field.valueAsNumber;invalidate();};
      }
    }
    function cancel(){
      if(job){job.stop?.();job=null;}
      $("stop").hidden=true;
      $("run").disabled=false;
    }
    function invalidate(){
      cancel();dirty=true;run=null;
      $("output").hidden=true;
      message("");
    }
    function experiment(){
      cancel();run=null;
      $("output").hidden=true;
      let draft;
      try{draft=model.open(d,lab);}
      catch{message(t("请填好所有数字，轮数为 1 到 32 的整数。","Fill all numbers and choose 1–32 whole steps."));return;}
      const token=job={};
      $("stop").hidden=false;
      $("run").disabled=true;
      message(t("两组从同一份数据出发…","Starting both rules with identical inputs…"));
      const fail=error=>{
        if(job!==token)return;
        cancel();
        message(t("本次未完成。","No result. ")+String(error).slice(0,200));
      };
      const values=[];
      function next(){
        if(job!==token)return;
        try{
          if(values.length===2){
            run=model.compare(draft,...values);
            frame=draft.steps;
            cancel();message("");show();
            $("output").scrollIntoView({block:"nearest"});
            return;
          }
          const k=sides[values.length];
          if(draft[k].mode!=="js"){
            values.push(model.frames(draft,k));
            next();
            return;
          }
          token.stop=occRunner.isolate(document.body,model.script(draft,k),result=>{
            if(job!==token)return;
            if(result?.status!=="done")return fail(k+" · "+(result?.status==="timeout"?
              t("已超过 1.5 秒。","Stopped at 1.5 seconds."):result?.error??t("无法运行。","Unavailable.")));
            try{
              values.push(model.verify(draft,JSON.parse(result.payload)));
              next();
            }catch{fail(t("程序应为每行返回四个有限数。","Return four finite numbers per row."));}
          });
        }catch(err){fail(err.message);}
      }
      next();
    }
    function show(){
      const {split,changed}=run;
      const label=i=>local(d.names[i]) || "#"+(i+1);
      const fmt=n=>Number(n.toPrecision(6)).toString();
      $("output").hidden=false;
      $("seek").max=d.steps;
      $("seek").value=frame;
      const fixed=$("limit").hidden;
      $("seek").hidden=fixed;
      text("moment",fixed?t("同一份数据，两种选择","Two choices, same inputs"):t("第 "+frame+" 轮","Step "+frame)+" / "+d.steps);
      const grid=d.field>=0;
      $("maps").hidden=!grid;
      $("chart").hidden=grid;
      const differs=(t,i)=>run.A[t].rows[i][d.field]!==run.B[t].rows[i][d.field];
      const jump=grid?run.A.findIndex((f,t)=>f.rows.some((_,i)=>differs(t,i))):split>=0?split:changed;
      $("jump").hidden=fixed || jump<0;
      $("jump").value=jump;
      text("jump",t("对照第 "+jump+" 轮","Inspect step "+jump));
      if(grid){
        const count=d.rows.filter((_,i)=>differs(frame,i)).length;
        if(fixed)text("moment",t("共同起点","Shared initial state"));
        text("reason",(jump<0?t("这一项始终相同。","No difference for this field. "):
          t("第 "+jump+" 轮首次不同。本轮有 "+count+" 格不同。","First difference at step "+jump+". "+count+" cells differ now. "))+
          t("数字是格内的值，色深表示绝对值。","Numbers show values. Intensity shows magnitude."));
        const peak=Math.max(...sides.flatMap(k=>run[k].flatMap(f=>f.rows.map(r=>Math.abs(r[d.field])))))||1;
        for(const k of sides){
          text("name"+k,k+"　"+local(d.labels[d.field]));
          const board=$("map"+k);
          board.style.gridTemplateColumns="repeat("+d.width+",minmax(0,1fr))";
          board.replaceChildren(...run[k][frame].rows.map((r,i)=>{
            const n=r[d.field],tile=create("span",fmt(n));
            tile.title=label(i)+" · "+n;
            tile.setAttribute("aria-label",tile.title);
            tile.classList.toggle("diff",differs(frame,i));
            const a=Math.abs(n)/peak;
            tile.style.background="color-mix(in srgb, "+(n<0?"#984413":"#096762")+" "+(a*100)+"%, #fffdf2)";
            tile.style.color=a>.62?"white":"#0d2429";
            return tile;
          }));
        }
        return;
      }
      text("reason",fixed?(split<0?t("两组的优先项相同。改一个数，能让它们分开吗？","Same leaders. Can you change one value to separate them?"):
        t("两组选出了不同的优先项。是权重，还是比较方法改变了选择？","Different leaders. Did the weights or the scoring method change the choice?")):
        (split<0?t("这次优先项始终相同。","Same leaders throughout. "):
        t("第 "+split+" 轮首次选出不同的优先项。","The leaders first differ at step "+split+". "))+
        (changed===-1?t("两组各行数值相同。","Both rules have identical row values."):
        t("第 "+changed+" 轮起出现数据差异。","Row values first differ at step "+changed+".")));
      const chart=$("chart");
      chart.replaceChildren();
      const bound=Math.max(...sides.flatMap(k=>run[k][frame].scores.map(Math.abs)));
      d.rows.forEach((row,i)=>{
        const line=create("div");
        line.className="measure";
        line.append(create("div",label(i)));
        for(const k of sides){
          const {rows,scores,leaders}=run[k][frame];
          const col=create("div"),bar=create("span");
          col.style.setProperty("--tone",k==="A"?"var(--leaf)":"var(--gold)");
          const lead=leaders.includes(i);
          bar.style.width=(bound===0?0:100*Math.abs(scores[i])/bound)+"%";
          if(scores[i]<0)bar.style.background="repeating-linear-gradient(110deg,var(--tone) 0 5px,transparent 5px 7px)";
          const terms=rows[i].flatMap((n,j)=>d[k].weight[j] && n*d[k].weight[j]===scores[i]?[keys[j]]:[]);
          const weak=d[k].method==="min" && terms.length?t("　短板 "," · Min ")+terms.join(" + "):"";
          col.append(create("b",k+"　"+fmt(scores[i])+(lead?t("　优先"," · Top"):"")+weak),bar,
            create("small",rows[i].map((n,j)=>keys[j]+" "+fmt(n)).join(" / ")));
          line.append(col);
        }
        chart.append(line);
      });
    }
    function save(){
      let raw;
      try{raw=JSON.stringify(model.open(d,lab));}
      catch{message(t("请检查空白数字和轮数。","Check empty numbers and steps."));return;}
      const a=create("a");
      a.href=URL.createObjectURL(new Blob([raw],{type:"application/json"}));
      a.download="occ-ideas-"+lab+".json";
      a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
      dirty=false;
      message(t("已导出。分享前请检查程序和文字。","Exported. Review code and notes before sharing."));
    }
    async function load(){
      const input=$("file"),file=input.files[0];
      input.value="";
      if(!file)return;
      try{
        if(file.size>196608)throw Error("Size");
        const data=model.open(JSON.parse(await file.text()),lab);
        if(!input.isConnected || !root.querySelector("dialog").open)return;
        if(dirty && !window.confirm(t("替换当前草稿？","Replace the draft?")))return;
        cancel();
        base=data;d=model.open(data,lab);
        run=null;imported=true;dirty=false;
        root.querySelector("dialog").close();
        layout();
        message(t("已读取条件，尚未运行。先查看两组规则。","Inputs loaded. Review both rules before running."));
      }catch{message(t("未读取。请使用本实验的规则文件，原数据已保留。","Use a file from this lab. Your inputs are unchanged."));}
    }

    launch.onclick=event=>{
      event.stopPropagation();
      if(!d){
        try{
          const snapshot=globalThis.occIdeaSample();
          sample=!!snapshot.example;
          base=model.create(lab,snapshot);
          d=model.open(base,lab);
        }catch{
          window.alert(t("当前条件不完整，请先检查原实验。","Check the original experiment inputs first."));
          return;
        }
      }
      layout();
    };
  }
})();
