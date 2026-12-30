"use strict";

const occRules=(()=>{
  const maxCells=40000;
  const life="n=3 || (alive && n=2)";
  const travel={mode:"expression",radius:16,domain:"active",source:life};
  const barrier={mode:"compare",radius:16,control:life,source:"(n=3 || (alive && n=2)) && env < 0.75",
    environment:"(x+4)/12"};
  const ripple={mode:"expression",radius:38,source:"env > 0.68",
    environment:"0.5 + 0.25*cos(sqrt((x-12)^2+y^2)-t/3) + 0.25*cos(sqrt((x+12)^2+y^2)-t/3)"};
  function checkSize(n){
    if(n>maxCells)throw new RangeError("Expected at most "+maxCells+" cells");
  }
  function prepare(data){
    if(!data||!["plot","expression","compare","js"].includes(data.mode)||
      typeof data.source!=="string"||!data.source.trim()||data.source.length>32768||
      !Number.isInteger(data.radius)||data.radius<1||data.radius>96)throw new Error("Invalid rule");
    const {mode,source,radius,control,environment,domain}=data;
    const settings={mode,source,radius};
    if(domain!==undefined){
      if(domain!=="active"||!["expression","compare"].includes(mode))throw new Error("Invalid domain");
      settings.domain=domain;
    }
    function compile(key,formula,numeric=false){
      try{return numeric?occCoordinates.numeric(formula,["x","y","t"]):occCoordinates.compile(formula);}
      catch(error){error.field=key;throw error;}
    }
    const match=mode==="js"?null:compile("source",source);
    let compare=null,field=null;
    if(mode==="compare"){
      compare=compile("control",control);
      settings.control=control;
    }else if(control!==undefined)throw new Error("Unexpected second rule");
    if(environment!==undefined){
      if(!["compare","expression"].includes(mode))throw new Error("Unexpected field");
      field=compile("environment",environment,true);
      settings.environment=environment;
    }
    return {data:settings,match,compare,field,armed:false};
  }
  function timeOf(state){
    const time=Number(BigInt(state.origin??0)+BigInt(state.step));
    if(!Number.isSafeInteger(time))throw new Error("Generation exceeds exact expression range");
    return time;
  }
  function valueAt(rule,x,y,time){
    if(!rule?.field)return 0;
    const result=rule.field(x,y,time);
    return Number.isFinite(result)?Math.min(1,Math.max(0,result)):NaN;
  }
  function neighborhood(cells,radius){
    const counts=new Map();
    for(const [x,y] of cells){
      if(Math.abs(x)>radius+1||Math.abs(y)>radius+1)continue;
      for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++){
        const key=(x+dx)+","+(y+dy);
        counts.set(key,(counts.get(key)??0)+(dx||dy?1:16));
      }
    }
    return counts;
  }
  function scan(rule,state,control=false){
    const {radius,domain}=rule.data;
    const time=timeOf(state),match=control?rule.compare:rule.match;
    const cells=control?state.reference:state.seed;
    function test(x,y,n,alive){
      const env=valueAt(rule,x,y,time);
      if(!Number.isFinite(env))throw new RangeError("env ("+x+", "+y+"), t="+time);
      return match(x,y,time,n,alive,env);
    }
    if(domain==="active"){
      checkSize(cells.length);
      let population=0;
      return Life.next(cells,(x,y,n,alive)=>{
        if(!test(x,y,n,alive))return false;
        checkSize(++population);
        return true;
      });
    }
    const counts=neighborhood(cells,radius);
    const out=[];
    for(let y=radius;y>=-radius;y--)for(let x=-radius;x<=radius;x++){
      const value=counts.get(x+","+y)??0;
      if(test(x,y,value&15,value>=16))out.push([x,y]);
    }
    return out;
  }
  function script(rule,state){
    const cells=JSON.stringify(state.seed);
    if(cells.length>1048576)throw new RangeError("Input exceeds 1 MiB");
    return '"use strict";\npublishCells((function(cells,t){\n'+rule.data.source+
      '\n})('+cells+','+JSON.stringify(state.step)+'));';
  }
  function batch(rule,remaining,report,read,commit,fail){
    if(remaining!==null&&remaining<=0n)return null;
    let active=true,timer,stop;
    function cancel(){
      active=false;
      clearTimeout(timer);
      stop?.();
    }
    function reject(error){
      if(!active)return;
      cancel();
      fail(error);
      report(0,true);
    }
    function accept(cells,reference){
      if(!active)return;
      try{
        if(!Array.isArray(cells))throw new TypeError("Expected an array of cells");
        checkSize(cells.length);
        commit(cells,reference);
        if(remaining!==null)remaining--;
        report(1,remaining===0n);
        const speed=document.getElementById("occ-speed").value;
        if(active&&remaining!==0n)timer=setTimeout(step,speed==="max"||remaining!==null?16:180/Number(speed));
      }catch(error){reject(error);}
    }
    function step(){
      if(!active)return;
      try{
        if(rule.match){
          const state=read();
          return accept(scan(rule,state),rule.compare?scan(rule,state,true):undefined);
        }
        if(!rule.armed)throw new Error("Review JavaScript first");
        stop=occRunner.isolate(document.body,script(rule,read()),result=>{
          if(!active)return;
          if(result.status!=="done")return reject(new Error(result.error||result.status));
          try{accept(JSON.parse(result.payload));}catch(error){reject(error);}
        });
      }catch(error){reject(error);}
    }
    timer=setTimeout(step,0);
    return cancel;
  }
  function sampler(rule,state,source){
    const shade=occCoordinates.numeric(source);
    const radius=rule?.data.domain==="active"?Infinity:rule?.data.radius??48;
    const time=timeOf(state);
    const counts=neighborhood(state.seed,radius);
    return {radius,sample(x,y){
      const packed=counts.get(x+","+y)??0;
      const env=valueAt(rule,x,y,time);
      return shade(x,y,time,packed&15,packed>=16,env);
    }};
  }
  return {prepare,scan,script,batch,life,barrier,ripple,travel,maxCells,timeOf,valueAt,sampler};
})();

(()=>{
  const box=$("formula-box"),mode=$("formula-mode"),input=$("formula-source"),radius=$("formula-radius");
  const help=$("formula-help"),info=$("formula-info"),examples=$("formula-examples");
  const samples={
    plot:[
      ["对角线","Diagonal","x=y"],
      ["同心环","Rings","floor(sqrt(x^2+y^2)) % 5 = 0"],
      ["正弦曲线","Sine wave","abs(y - 9*sin(x/4)) < 0.8"],
      ["菱形花格","Lattice","(abs(x) + abs(y)) % 7 = 0"]
    ],
    expression:[
      ["生命游戏","Life","n=3 || (alive && n=2)"],
      ["种子","Seeds","!alive && n=2"],
      ["移动的波","Moving wave","abs(y - 9*sin((x-t)/4)) < 0.8"],
      ["扩散","Spread","alive || n=1"]
    ],
    compare:[
      ["环境阈值","Threshold",occRules.barrier.source],
      ["禁用新生","No births","alive && (n=2 || n=3)"],
      ["相同规则","Same rule",occRules.life]
    ],
    js:[
      ["向右平移","Move right","return cells.map(([x,y]) => [x+1,y])"],
      ["绕原点旋转","Rotate","return cells.map(([x,y]) => [-y,x])"],
      ["十字扩散","Spread",`const next = new Map()
for (const [x,y] of cells) {
  for (const p of [[x+1,y],[x-1,y],[x,y+1],[x,y-1]]) {
    next.set(p.join(","), p)
  }
}
return [...next.values()]`]
    ]
  };
  const drafts=Object.fromEntries(Object.entries(samples).map(([id,choices])=>[id,choices[0][2]]));
  const control=$("formula-a"),environment=$("formula-env");
  const fields={expression:"",compare:occRules.barrier.environment};
  const active=$("formula-active"),domains={expression:false,compare:false};
  control.value=occRules.life;
  environment.oninput=()=>{fields[editing]=environment.value;};
  let editor,load,editing;
  function range(){
    const local=active.checked;
    $("formula-bounds").hidden=editing==="js"||local;
    if(!Object.hasOwn(domains,editing))return;
    help.textContent=t("n 为活邻居数，alive 表示存活，t 为绝对代数。环境只读取 x、y、t。",
      "n counts live neighbors, alive marks live cells, t is the absolute generation. The field uses only x, y and t.")+
      (local?t("只计算活格和相邻八格，其余位置保持空白。每盘最多 40,000 格。",
        " Only live cells and their eight neighbors are evaluated. Other cells stay empty. Up to 40,000 live cells per board."):
        t("两轴均取 −R 至 R，可在空白区域生成新格。"," Both axes span −R to R. Births can occur in empty regions."));
  }
  active.onchange=()=>{domains[editing]=active.checked;range();};
  function mount(){
    if(editor)return editor.set(drafts.js);
    if(!load){
      const lib=document.createElement("script");
      lib.src="vendor/editor.js";
      lib.onload=()=>{
        editor=OCCEditor.mount($("formula-code"),{value:drafts.js,javascript:true,lang:document.documentElement.lang,
          onChange:s=>{drafts.js=s;}});
        if(mode.value==="js")input.hidden=true;
      };
      lib.onerror=()=>{load=null;info.textContent=t("编辑器未加载，可继续用文本框。","Editor unavailable. Use the text area.");};
      load=lib;
      document.head.append(lib);
    }
  }
  function configure(){
    const id=mode.value,js=id==="js",plot=id==="plot",paired=id==="compare";
    $("formula-field").hidden=js||plot;
    $("formula-control").hidden=!paired;
    $("formula-output").hidden=js;
    $("formula-env-label").textContent=t("环境 env(x, y, t) · 取值限定在 0 至 1","Environment env(x, y, t) · Clamped to 0–1");
    $("formula-a-label").textContent=t("A · 基准规则","A · Control");
    $("formula-b-label").textContent=paired?t("B · 对照规则","B · Comparison"):
      plot?t("初态条件","Initial pattern"):t("下一代","Next generation");
    for(const [id,label] of [["formula-graph","b"],["formula-graph-a","a"],["formula-graph-env","env"]]){
      $(id).textContent=t("规则图","Rule graph");
      $(id).setAttribute("aria-label",$("formula-"+label+"-label").textContent+" · "+$(id).textContent);
    }
    environment.placeholder=t("留空时为 0","Defaults to 0");
    environment.value=fields[id]??"";
    editing=id;
    info.textContent="";
    $("formula-domain").hidden=js||plot;
    $("formula-domain-label").textContent=t("随活格扩展","Expand with live cells");
    active.checked=domains[id]??false;
    $("formula-code").hidden=!js;
    input.hidden=js&&!!editor;
    input.value=drafts[id];
    if(js)mount();
    help.textContent=js?t("函数体接收 cells 和 t，返回下一代的 [[x,y],…]。t 超过安全整数时为字符串。请先检查代码。","Use cells and t. Return the next [[x,y],…]. Large t is a decimal string. Review before enabling."):
      t("x 向右，y 向上。t 为当前代，n 为八邻居中的活格数，alive 表示当前格是否存活。取值范围为 −R 至 R。","x increases right, y up. t is the current generation, n counts live neighbors, alive is 0 or 1. Both axes span −R to R.");
    range();
    $("formula-apply").textContent=paired?t("启用双规则","Apply A/B"):plot?t("生成初态","Plot cells"):js?t("确认启用 JavaScript","Enable JavaScript"):t("应用规则","Apply rule");
    examples.replaceChildren();
    for(const [zh,eng,source] of samples[id]){
      const button=document.createElement("button");
      button.type="button";button.textContent=t(zh,eng);
      button.onclick=()=>{
        drafts[id]=paired&&source===occRules.life?control.value:source;
        if(paired&&source===occRules.barrier.source){
          control.value=occRules.life;fields[id]=environment.value=occRules.barrier.environment;
        }
        input.value=drafts[id];if(js)editor?.set(source);
      };
      examples.append(button);
    }
  }
  input.oninput=()=>{drafts[editing]=input.value;};
  mode.onchange=configure;
  function open(data){
    window.occStream.pause();
    mode.disabled=!!program?.compare;
    if(data){
      if(data.control)control.value=data.control;
      if(Object.hasOwn(fields,data.mode)){
        domains[data.mode]=data.domain==="active";
        fields[data.mode]=data.environment??"";
      }
      drafts[data.mode]=data.source;mode.value=data.mode;radius.value=data.radius;
    }
    $("formula-title").textContent=t("坐标与规则","Coordinates & rules");
    $("formula-close").textContent=t("关闭","Close");
    $("formula-save").textContent=t("下载规则","Save rule");
    $("formula-compare").textContent=t("双规则对照","Compare rules");
    $("formula-default").textContent=program?.compare?t("退出对照","Exit A/B"):t("恢复 B3 / S23","Use B3 / S23");
    $("formula-default").disabled=!program;
    mode.setAttribute("aria-label",t("编辑模式","Editor mode"));
    input.setAttribute("aria-label",t("表达式","Expression"));
    [mode.options[0].textContent,mode.options[1].textContent]=[t("坐标点亮","Plot cells"),t("逐格规则","Cell rule")];
    configure();
    box.showModal();
  }
  $("formula-open").onclick=()=>open(program?.data);
  window.occReadRule=data=>{
    if(base.reference&&(!program?.compare||data?.mode!=="compare"))throw new Error("Exit comparison first");
    open(occRules.prepare(data).data);
    info.textContent=t("已载入文件，请先审阅。","Review the file before applying.");
  };
  $("formula-close").onclick=()=>box.close();
  $("formula-default").onclick=()=>{
    if(program?.compare)$("contrast").click();
    else replaceState(readSetup(),"",false);
    box.close();
  };
  function draft(patch){
    const r=Number(radius.value);
    return occRules.prepare({source:drafts[editing],mode:editing,
      radius:active.checked&&(!Number.isInteger(r)||r<1||r>96)?occRules.travel.radius:r,
      ...(active.checked?{domain:"active"}:{}),
      ...(editing==="compare"?{control:control.value}:{}),
      ...(fields[editing]?.trim()?{environment:fields[editing]}:{}),...patch});
  }
  function previewCells(target,x,y,left,right,a,b){
    for(const [cells,name] of [[left,a],[right,b]]){
      const tile=document.createElement("div"),canvas=document.createElement("canvas");
      canvas.width=canvas.height=140;
      canvas.setAttribute("aria-label",name+t(" · 观察格周围 7 × 7"," · 7 × 7 around the probe"));
      const ctx=canvas.getContext("2d");
      ctx.fillStyle="#263e4d";
      for(let i=0;i<7;i++)for(let j=0;j<7;j++)ctx.fillRect(i*20+1,j*20+1,18,18);
      ctx.fillStyle="#7ae2c7";
      for(const [u,v] of cells)if(Math.abs(u-x)<=3&&Math.abs(v-y)<=3)ctx.fillRect((u-x+3)*20+1,(y-v+3)*20+1,18,18);
      ctx.strokeStyle="#ffc682";ctx.lineWidth=2;ctx.strokeRect(60,60,20,20);
      tile.append(canvas,name);target.append(tile);
    }
  }
  function graph(field){
    if(editing==="js")return;
    const env=field==="environment",a=field==="control",plot=editing==="plot";
    const target=env?environment:a?control:input;
    const state=track.current.state;
    const [x,y]=station?[station.x,station.y]:point||[Math.round(cx),Math.round(cy)];
    const {live,count}=Life.inspect(a&&state.reference?state.reference:state.seed,x,y);
    let time,value;
    try{time=occRules.timeOf(state);}
    catch{
      info.textContent=t("当前代数已超出规则图的精确计算范围。","The generation exceeds the graph's exact range.");
      return;
    }
    try{
      const source=fields[editing];
      const read=!env&&source?.trim()?occCoordinates.numeric(source,["x","y","t"]):null;
      value=occRules.valueAt({field:read},x,y,time);
      if(!Number.isFinite(value))throw new RangeError("env");
    }catch{
      info.textContent=t("请先检查观察格的环境值。","Check the field at the probe first.");
      environment.focus();
      return;
    }
    const variables={x:t("横坐标","Column"),y:t("纵坐标","Row"),t:t("代数","Generation")};
    if(!env)Object.assign(variables,{n:t("活邻居数","Live neighbors"),alive:t("当前存活","Alive now"),env:t("环境值","Field")});
    const label=env?t("环境","Field"):$("formula-"+(a?"a":"b")+"-label").textContent;
    info.textContent="";
    occRuleGraph.open({
      kind:env?"life-env":"life-rule",english:en,source:target.value.trim()?target.value:"0",variables,
      title:label+" · ("+x+", "+y+")",
      cell:{x,y,t:time,n:count,alive:live,env:value},
      output:env?t("环境值","Field"):plot?t("点亮","Plot"):t("下一代存活","Alive next"),
      resolve:env?v=>Number.isFinite(v)?Math.max(0,Math.min(1,v)):NaN:v=>Number(Boolean(v)),
      preview(source,visual){
        const next=draft({[field]:source}),seed=occRules.scan(next,state);
        let result;
        if(next.compare){
          const reference=occRules.scan(next,state.reference?state:{...state,reference:state.seed},true);
          if(visual)previewCells(visual,x,y,reference,seed,"A","B");
          result=t("当前盘下一代","Next on current boards")+"　A "+reference.length+"　B "+seed.length+
            t("　差异格 ","　Different cells ")+Life.overlay({...state,seed,reference}).difference;
        }else{
          const changes=Life.overlay({...state,reference:state.seed,seed});
          if(visual)previewCells(visual,x,y,state.seed,seed,t("当前","Now"),plot?t("初态","Plot"):t("下一代","Next"));
          result=(plot?t("初态活格 ","Initial live "):t("下一代活格 ","Next live "))+seed.length+
            t("　新增 ","　Added ")+changes.onlyB.length+t("　消失 ","　Removed ")+changes.onlyA.length;
        }
        const outside=next.data.domain==="active"?!live&&!count:Math.max(Math.abs(x),Math.abs(y))>next.data.radius;
        return result+(outside?t("　观察格在计算范围外","　Probe outside domain"):"");
      },
      commit(source){
        target.value=source;
        target.oninput?.();
        info.textContent=program?.compare&&!isFork()?
          t("已写入草稿。应用改动后从对照起点推演。","Draft updated. Changes restart the comparison at its origin."):
          t("已写入草稿，请核对后应用。","Draft updated. Review before applying.");
      }
    });
  }
  $("formula-graph").onclick=()=>graph("source");
  $("formula-graph-a").onclick=()=>graph("control");
  $("formula-graph-env").onclick=()=>graph("environment");
  window.occOpenGraph=key=>{
    if(key==="life")$("life-graph").click();
    else if(key==="field"&&program?.data.environment){
      open(program.data);graph("environment");
    }
  };
  $("life-graph").onclick=()=>{
    open(program?.data??occRules.travel);
    graph("source");
  };
  function submit(save){
    try{
      const next=draft();
      if(save){
        const file={version:"occ-life-rule-1",rule:next.data};
        experimentLog.download(new Blob([JSON.stringify(file,null,2)],{type:"application/json"}),"occ-life-rule.json");
        return;
      }
      if(editing==="plot"){
        const cells=occRules.scan(next,readSetup());
        if(!writeCells(cells,"",true))throw new Error("Invalid coordinates");
      }else{
        activateRule(next);
      }
      box.close();
    }catch(error){
      const field=error.field==="control"?control:error.field==="environment"?environment:input;
      if(Number.isInteger(error.position)){
        field.focus();
        field.setSelectionRange(error.position,error.position+1);
      }
      info.textContent=error.message==="Expected at most 40000 cells"?
        t("每盘最多 40,000 个活格。","Up to 40,000 live cells per board."):Number.isInteger(error.position)?
        t("请检查第 "+(error.position+1)+" 个字符。","Check character "+(error.position+1)+"."):
        t("请填写有效规则，R 取 1 至 96 的整数。","Enter a valid rule and integer R from 1 to 96.");
    }
  }
  $("formula-apply").onclick=()=>submit(false);
  $("formula-save").onclick=()=>submit(true);
})();
