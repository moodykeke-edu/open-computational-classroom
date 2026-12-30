"use strict";
function routeLegend(){
  const art=occupiedNow()?.art;
  if(art&&!activeSearch()){
    $("water-key").textContent=t(...inkNames[art.mode])+"　ƒ(x) = "+art.curve;
    return;
  }
  $("water-key").textContent=activeSearch()?
    t("虚线 原路　红杠 余量不足　蓝波 积水　青线 搜索　黄绿 新路","Dashed original · Red insufficient · Blue flooded · Teal search · Lime new route"):
    t("赭金 填高　青蓝 开挖　黄绿 绕行　蓝纹 超限","Ochre raised · Cyan cut · Lime detour · Blue closed");
}
function netLabels(){
  $("net-tools").hidden=!networking();
  $("town-toggle").setAttribute("aria-pressed",String(!!growing()));
  $("town-toggle").textContent=growing()?t("返回选边","Back to links"):t("沿路建镇","Grow town");
  $("town-panel").hidden=!growing();$("controls").dataset.town=String(!!growing());
  surface.dataset.draw=String(networking()&&design.brush!=="look");
  if(!networking())return;
  const {view,brush}=design,art=view==="atlas";
  $("layers").hidden=$("legend").hidden=true;
  $("pitch").disabled=!art;$("swatches").hidden=!art;
  $("eco-seasons").hidden=!(art&&river.eco);
  if(river.eco)for(const b of document.querySelectorAll("[data-season]"))b.setAttribute("aria-pressed",String(b.dataset.season===river.eco.season));
  for(const b of document.querySelectorAll("[data-network]"))b.setAttribute("aria-pressed",String(b.dataset.network===view));
  for(const b of document.querySelectorAll("[data-brush]"))b.setAttribute("aria-pressed",String(b.dataset.brush===brush));
  $("water-key").textContent=view==="graph"?t("青绿 入选　朱红 跳过　灰蓝 待选　数字为代价","Teal chosen · Red skipped · Gray pending · Edge labels show costs"):
    art?t("道路沿共边铺设 · 桥梁跨越海面","Shared edges form roads · Bridges span sea cells"):
    t("底色 最近站　× 禁行　双线 优先　金色 已建","Color nearest site · × blocked · Double preferred · Gold built");
  if(growing())$("water-key").textContent=art?t("点选住宅，追溯到主路的通道","Select a home to trace its way to the road"):t("数字为层数 · 金色主路 · 浅色支巷","Floors · Gold roads · Pale lanes");
  if(occupiedNow())$("water-key").textContent=art?t("亮窗为入住楼层 · 红灯标示满载巷道","Lit windows occupied · Red lanterns at capacity"):
    t("入住 / 层数 · 红圈为满载通道","Occupied / floors · Red rings at capacity");
  if(occupiedNow()?.a.options.adaptive&&view!=="graph")$("water-key").textContent=
    (art?t("亮窗 入住　红灯 满载","Lit windows occupied · Red lights full"):t("入住 / 层数　红圈 满载","Housed / floors · Red rings full"))+
    t("　金菱 新出口　蓝纹 暂停入住"," · Gold diamond new exit · Blue waves closed");
  if(earthInput())routeLegend();
  $("net-hint").textContent=brush==="look"?t("拖动画面，点击地块查看归属。","Pan or click to inspect a territory."):
    t("在陆地点击或拖画。选“观察”后可平移。","Paint on land. Select Pan to move the map.");
}
function syncDesign(){
  if(!networking())return;
  const {rules,title,result:{options,events},frame}=design;
  for(const key of netWeights)$("net-"+key).value=options[key];
  $("net-title").value=title;
  $("net-title").placeholder=t("给作品命名","Name your work");
  for(const key of Studio.layers)$("expr-"+key).value=rules[key];
  $("net-sample").value=Object.entries(templates()).find(([,r])=>Studio.layers.every(k=>rules[k]===r[k]))?.[0]??"custom";
  $("net-coords").textContent=t("列 x，行 y 均为 0 至 ","Column x, row y · 0–")+(run.setup.size-1)+
    t("。t 时间，n 邻格数，env 地表高度，alive 道路格。"," · t time, n neighbors, env bed height, alive road tile.");
  if(growing())syncTown();
  $("net-time").textContent=t("环境 · 第 ","Environment · ")+frame.tick+t(" 步","");
  $("net-sea").textContent=options.bridge?t("禁用架桥","No bridges"):t("允许架桥","Allow bridges");
  $("net-program").hidden=!options.sites.length;
  if(options.sites.length)$("net-program").href="editor.html"+t("","?lang=en")+"#network/"+Studio.program(design.result);
  else $("net-program").removeAttribute("href");
  $("net-problem").textContent="";
  $("net-events").replaceChildren(new Option(t("0　起始状态","0　Initial state"),"0"),...events.map((e,i)=>
    new Option((i+1)+"　#"+e.from+" → #"+e.to+t("　代价 ","　Cost ")+e.cost,String(i+1))));
}
function inspectDesign(){
  const id=hover>=0?hover:selected;
  if(growing())inspectTown();
  if(activeSearch()){
    $("cursor-info").textContent=$("spare-status").textContent;
    return;
  }
  const pair=occupiedNow();
  if(id>=0&&pair?.a.options.adaptive){
    const s=WorldResidence.current(pair[pair.side]),d=s.adaptive,plan=design.village.plan;
    const path=WorldResidence.path(plan,s,id),wet=path.find(j=>d.flow.water[j]>plan.options.water);
    const status=plan.plots[id].limit?t("　入住 ","　Housed ")+s.occupied[id]+"/"+s.heights[id]:
      plan.plots[id].root>=0?t("　通行 ","　Load ")+s.load[id]+"/"+pair.a.options.capacity:"";
    $("cursor-info").textContent=pair.side.toUpperCase()+"　#"+(path.length?path.join(" → "):id)+status+
      t("　水深 ","　Depth ")+d.flow.water[id]+(wet===undefined?"":t("　超限 #","　Closed #")+wet+" ("+d.flow.water[wet]+" > "+plan.options.water+")");
    return;
  }
  const {owner,distance}=design.result;
  $("cursor-info").textContent=id<0?"":"#"+id+"　("+id%run.setup.size+", "+Math.floor(id/run.setup.size)+")　"+
    (owner[id]>=0?t("最近站 #","Site #")+owner[id]+t(" · 代价 "," · Cost ")+distance[id]:t("未覆盖","Unserved"));
}
function netStats(){
  const {result:{options,events},state,index}=design,{groups,accepted,event,built,cost}=state;
  $("net-sites").textContent=options.sites.length;$("net-groups").textContent=groups;
  $("net-links").textContent=accepted;$("net-built").textContent=built;
  $("net-end").disabled=index===events.length;
  $("net-events").disabled=!events.length;
  $("net-events").value=index;
  $("counts").textContent=t("候选 ","Link ")+index+" / "+events.length+t("　分量 ","　Groups ")+groups;
  if(growing())townStats();
  $("net-ledger").textContent=t("站间合计 ","Link sum ")+cost+t("　共用抵减 ","　Shared ")+(cost-built)+t("　实铺 ","　Built ")+built;
  $("net-verdict").textContent=event?(event.accepted?
    t("入选 · 合并两个分量，新增代价 ","Joined two groups · Added cost ")+event.added:
    t("跳过 · 两站已连通，再连将形成环。","Skipped · Already connected. This link would form a cycle."))+
    (index===events.length&&groups>1?"\n"+t("仍有分量分离。可试调桥价或禁行区。","Still disconnected. Try changing bridges or blocked cells."):""):
    options.sites.length<2?t("请设置至少两个站点。","Place at least two stations."):
      !events.length?t("站点之间无法通行。","No stations can reach one another."):t("观察第一条候选边，预测它能否入选。","Will the first candidate join two groups?");
  inspectDesign();
}
function setDesign(options,record=true,source=design.source){
  const next=Studio.make(run,river,options,design.view,design.brush,design.rules,design.title,undefined,source);
  Studio.replan(design,next);
  if(record){stop();remember();}
  clearNote();design=next;selected=hover=-1;
  $("examples").value="custom";
  syncDesign();viewLabels();render();window.occStream.restoreCount(String(clock()));
}
function netSeek(index){
  if(!Number.isInteger(index)||index<0||index>design.result.events.length)return false;
  Studio.seek(design,index);selected=hover=-1;netStats();paint();return true;
}
function netView(mode){
  if(mode==="graph"&&growing())toggleTown();
  if(mode==="atlas"&&camera.yaw===0)camera.yaw=-22;
  if(mode!=="atlas"&&design.view==="atlas"&&[-28,-22].includes(camera.yaw))camera.yaw=0;
  design.view=mode;viewLabels();paint();
}
for(const b of document.querySelectorAll("[data-network]"))b.onclick=()=>netView(b.dataset.network);
for(const b of document.querySelectorAll("[data-brush]"))b.onclick=()=>{
  stop();design.brush=b.dataset.brush;
  if(design.brush!=="look"&&design.view==="graph")netView("plan");
  netLabels();
};
for(const key of netWeights){
  const field=$("net-"+key);
  field.onchange=()=>{
    if(!field.checkValidity()){field.value=design.result.options[key];$("net-problem").textContent=t("请输入 0 至 ","Enter an integer from 0 to ")+field.max+t(" 之间的整数。",".");return;}
    setDesign({...design.result.options,[key]:field.valueAsNumber});
  };
  field.onkeydown=e=>{if(e.key==="Enter"){e.preventDefault();field.blur();}};
}
$("net-sea").onclick=()=>setDesign({...design.result.options,bridge:design.result.options.bridge?0:12});
$("net-scatter").onclick=()=>setDesign({...design.result.options,sites:WorldNetwork.defaults(run).filter(id=>!design.result.options.blocked.includes(id))});
$("net-clear").onclick=()=>setDesign({...design.result.options,sites:[],preferred:[],blocked:[]});
$("net-sample").onchange=()=>{
  design.rules=templates()[$("net-sample").value];
  for(const key of Studio.layers)$("expr-"+key).value=design.rules[key];
};
for(const key of Studio.layers)$("expr-"+key).oninput=()=>{
  design.rules[key]=$("expr-"+key).value;$("net-sample").value="custom";
};
$("net-apply").onclick=()=>{
  let options;
  try{options=Studio.stamp(run,river,design.result.options,design.rules);}
  catch(e){
    $("net-problem").textContent=e instanceof SyntaxError?t("检查表达式，错误位置 ","Check expression at character ")+(e.position+1):
      e.message==="Blocked station"?t("站点与禁行区重叠，请调整表达式。","A site is blocked. Adjust the formulas."):
      t("表达式在部分地块无定义。","Undefined value on a land cell.");
    return;
  }
  setDesign(options);
  netView("plan");
};
{
  const box=$("net-code"),input=$("net-text"),info=$("net-status"),apply=$("net-run");
  let editor,loading=false,cancel;
  const read=()=>editor?editor.get():input.value;
  function mount(){
    if(!box.open||editor)return;
    if(window.OCCEditor){
      editor=OCCEditor.mount($("net-editor"),{value:input.value,javascript:true,lang:document.documentElement.lang});
      input.hidden=true;editor.focus();
    }else if(!loading){
      const lib=document.createElement("script");
      loading=true;lib.src="vendor/editor.js";
      lib.onload=()=>{loading=false;mount();};
      lib.onerror=()=>{loading=false;info.textContent=t("可继续使用文本框。","Use the text area.");};
      document.head.append(lib);
    }
  }
  const weights={
    river:"// Higher ground, less standing water\npublishCells(bed.map((height, id) =>\n  Math.max(-999, Math.min(999, height - depth[id]))\n));",
    center:"// Prefer sites close to the center\nconst mid = (size - 1) / 2;\npublishCells(bed.map((_, id) => {\n  const dx = id % size - mid;\n  const dy = Math.floor(id / size) - mid;\n  return -Math.round(dx*dx + dy*dy);\n}));"
  };
  let weighting=false,editing=false,values,drag;
  const graph=$("node-map"),nodeMenu=$("node-id"),fee=$("node-weight");
  function graphNodes(){
    const {plan,pair}=design.village,current=WorldResidence.current(pair.b);
    const exits=current.adaptive.roads;
    const nodes=plan.plots.flatMap((p,i)=>p.distance===0||p.kind==="lane"?[run.grid.cells[i]]:[]);
    if(!nodes.length)return;
    const left=Math.min(...nodes.map(c=>c.x)),top=Math.min(...nodes.map(c=>c.y));
    const scale=Math.min(420/Math.max(1,...nodes.map(c=>c.x-left)),315/Math.max(1,...nodes.map(c=>c.y-top)));
    const positions=new Map(nodes.map(c=>[c.id,{x:24+(c.x-left)*scale,y:24+(c.y-top)*scale}]));
    graph.setAttribute("viewBox","0 0 "+(24+Math.max(...Array.from(positions.values(),p=>p.x)))+" "+(24+Math.max(...Array.from(positions.values(),p=>p.y))));
    graph.replaceChildren();
    for(const {id,neighbors} of nodes){
      const a=positions.get(id);
      for(const j of neighbors)if(positions.has(j)&&j>id){
        const b=positions.get(j);
        svgPart(graph,"line",{x1:a.x,y1:a.y,x2:b.x,y2:b.y,stroke:"#456476","stroke-width":2.5});
      }
    }
    const radius=Math.max(7,Math.min(14,scale*.39));
    for(const {id} of nodes){
      const {x,y}=positions.get(id),value=values[id],chosen=id===Number(nodeMenu.value);
      const g=svgPart(graph,"g",{"data-node":id,transform:"translate("+x+" "+y+")"});
      const exit=plan.plots[id].distance===0||exits.includes(id);
      if(chosen)svgPart(g,"circle",{r:radius+4,stroke:"white",fill:"none","stroke-width":1.5});
      svgPart(g,"circle",{r:radius,fill:exit?"#f6ce80":"#8cd5d1",stroke:value?"#fa866d":"#122736","stroke-width":value?3:1});
      const label=svgPart(g,"text",{y:radius*.31},id);
      label.style.fontSize=Math.min(11,radius*.85)+"px";
      if(value){
        const tag=svgPart(g,"text",{y:-radius+1,stroke:"#0a1a28","stroke-width":3,"paint-order":"stroke"},"+"+value);
        tag.style.fill="#ffab91";
      }
      svgPart(g,"title",{},"#"+id+"　+"+value);
    }
    fee.value=values[Number(nodeMenu.value)];
  }
  function initGraph(rule){
    values=rule.weights.slice();
    const {plots}=design.village.plan;
    nodeMenu.replaceChildren(...plots.flatMap((p,i)=>p.distance===0||p.kind==="lane"?[new Option("#"+i,String(i))]:[]));
    fee.disabled=!nodeMenu.length;
    if(plots[selected]?.distance===0||plots[selected]?.kind==="lane")nodeMenu.value=selected;
    else if(plots[selected]?.kind==="house"){
      const next=WorldResidence.path(design.village.plan,WorldResidence.current(occupiedNow().b),selected)[1];
      if(next!==undefined)nodeMenu.value=next;
    }
    graph.replaceChildren();graphNodes();
  }
  function write(source){
    if(editor)editor.set(source);else input.value=source;
  }
  function markNode(value){
    const id=Number(nodeMenu.value);
    try{
      write(WorldTrial.mark(read(),id,value));
      values[id]=value;
      info.textContent="#"+id+"　+"+value+t("　试算后核对实际权重。","　Preview to verify the resulting weight.");
    }catch{
      info.textContent=t('请保留首行 const nodes = {}; 的格式。键为双引号内的格号。','Keep const nodes = {}; on line one with double-quoted IDs.');
    }
    graphNodes();
  }
  nodeMenu.onchange=graphNodes;
  fee.onchange=()=>{if(fee.reportValidity())markNode(fee.valueAsNumber);};
  graph.onpointerdown=e=>{
    const g=e.target.closest("[data-node]");
    if(!g||!e.isPrimary||e.button!==0||apply.disabled)return;
    nodeMenu.value=g.dataset.node;
    drag={y:e.clientY,id:e.pointerId,value:values[Number(nodeMenu.value)]};
    graph.setPointerCapture(e.pointerId);graphNodes();
  };
  graph.onpointermove=e=>{
    if(drag?.id!==e.pointerId)return;
    fee.value=Math.max(0,Math.min(999,drag.value+Math.round((drag.y-e.clientY)/5)));
    values[Number(nodeMenu.value)]=fee.valueAsNumber;graphNodes();
  };
  graph.onpointerup=e=>{
    if(drag?.id!==e.pointerId)return;
    if(fee.valueAsNumber!==drag.value){
      values[Number(nodeMenu.value)]=drag.value;markNode(fee.valueAsNumber);
    }
    drag=null;
  };
  graph.onlostpointercapture=()=>{
    if(drag){values[Number(nodeMenu.value)]=drag.value;graphNodes();drag=null;}
  };
  function openExpression(key){
    if(apply.disabled)return;
    const original=read(),{plan,pair}=design.village,frame=WorldResidence.current(pair.b);
    let rules;
    try{rules=WorldTrial.expressions(original);}
    catch{
      info.textContent=t("规则图需要模板前三行的 nodes、cost 和 priority 定义。自写程序可继续在代码区编辑。","Keep the template header for nodes, cost and priority to edit the graph. You can still edit custom code directly.");
      return;
    }
    const events=frame.adaptive.engineering.diversions??[];
    const index=searchView?.frame===frame&&events[searchView.index]?.to.length?searchView.index:
      events.findIndex(e=>e.id===selected&&e.to.length);
    const sample=WorldTrial.probe(plan,pair.b,index<0?undefined:index);
    const isCost=key==="cost";
    const variables=isCost?
      {x:t("已预约户数","Reserved"),y:t("水深","Depth"),n:t("余量","Free"),t:t("轮次","Round"),alive:t("是否出口","Exit"),env:t("同行户数","Group")}:
      {x:t("距路步数","Steps"),y:t("水深","Depth"),n:t("上轮户数","Previous"),t:t("轮次","Round"),alive:t("是否已建","Built"),env:t("高差","Rise")};
    const cell=sample?{...sample.cell}:{x:0,y:0,n:isCost?pair.b.options.capacity:0,t:frame.tick,alive:false,env:isCost?1:0};
    if(!isCost&&sample){
      const id=sample.home;
      cell.x=events.find(e=>e.id===id).from.length-1;
      cell.y=frame.adaptive.flow.water[id];cell.n=frame.prior.occupied[id];
      cell.alive=!!frame.prior.heights[id];cell.env=plan.plots[id].rise;
    }
    const output=isCost?t("附加代价","Extra cost"):t("优先评分","Priority");
    const tag=sample?"#"+sample.home+(isCost?" → #"+sample.id:""):t("示例输入","Example inputs");
    occRuleGraph.open({kind:"route-"+key,source:rules[key],english,variables,cell,output,
      title:"B　·　"+output+"　/　"+tag,
      preview(expression){
        const strategy={...rules,[key]:expression,weights:values.slice(),source:WorldTrial.rewrite(original,key,expression)};
        const engineering={...pair.b.options.adaptive.engineering,detour:true,spare:true,strategy};
        const trial=pair.b.frames[0].tick?Studio.restart(plan,pair):pair;
        const track=Studio.grade(plan,{...trial,side:"b"},engineering).b;
        if(!WorldResidence.current(track).tick)WorldResidence.advance(plan,track);
        const f=WorldResidence.current(track),event=f.adaptive.engineering.diversions.find(e=>e.id===sample?.home&&e.to.length);
        return t("按图中权重试算，第 ","With current node weights · Round ")+f.tick+t(" 轮入住 "," · Housed ")+f.served+"/"+f.demand+
          (event?"　"+event.to.join(" → ")+t("　路线总代价 ","　Route cost ")+Number(event.cost.toPrecision(6)):"");
      },
      commit(expression){
        write(WorldTrial.rewrite(original,key,expression));
        info.textContent=t("已写回代码。检查后试算或应用到 B。","Code updated. Review before previewing or applying to B.");
      }
    });
  }
  window.occOpenGraph=key=>{
    if(!occupiedNow()?.b.options.adaptive?.engineering)return;
    if(key==="cost"||key==="priority"){
      openCode(false,true);openExpression(key);
    }else if(key==="ink"&&occupiedNow().art){
      $("ink-settings").open=true;
      $("ink-graph").click();
    }
  };
  $("cost-graph").onclick=()=>openExpression("cost");
  $("priority-graph").onclick=()=>openExpression("priority");
  $("node-unset").onclick=()=>{
    const {plan,pair}=design.village;
    const {edits,lift}=pair.b.options.adaptive.engineering;
    const fresh=pair.b.frames[0].tick?Studio.restart(plan,pair):pair;
    setResidents(Studio.grade(plan,{...fresh,side:"b"},{edits,lift,detour:true,spare:true}));
    box.close();
  };
  $("node-load").onclick=()=>$("node-file").click();
  $("node-file").onchange=async e=>{
    const file=e.target.files[0];e.target.value="";
    if(!file)return;
    try{
      if(file.size>32768)throw new RangeError("Oversized");
      const code=await file.text();
      if(!box.open||!editing)return;
      if(code.length>8192)throw new RangeError("Oversized");
      write(code);
      info.textContent=t("已载入文本，尚未运行。审阅后按“试算”更新节点图。","Code loaded as text. Review before previewing the graph.");
    }catch{info.textContent=t("请使用 8192 字符以内的 UTF-8 文本。","Use UTF-8 text up to 8,192 characters.");}
  };
  $("node-save").onclick=()=>experimentLog.download(new Blob([read()],{type:"text/javascript;charset=utf-8"}),"occ-routing.js");
  for(const [id,cost] of [["node-base","0"],["node-flow","3*x + y"]])$(id).onclick=()=>{
    const rule=WorldTrial.defaultRule(values.length,cost);
    write(rule.source);initGraph(rule);info.textContent="";
  };
  function openCode(score,policy=false){
    stop();weighting=score;editing=policy;info.textContent="";
    box.dataset.strategy=String(policy);
    for(const id of ["policy-info","node-panel","node-base","node-flow","node-load","node-save"])$(id).hidden=!policy;
    $("net-variables").hidden=policy;
    $("node-unset").hidden=!policy||!occupiedNow().b.options.adaptive.engineering.strategy;
    if(policy){
      const rule=strategyB(occupiedNow());
      input.value=rule.source||WorldTrial.program(rule);
      initGraph(rule);
    }else input.value=score?occupiedNow().source||weights.river:design.source??Studio.rosette;
    $("net-code-title").textContent=policy?t("B 案 · 最低代价寻路","B · Least-cost routing"):score?t("用 JavaScript 设定地块加分","Lot weights in JavaScript"):t("用 JavaScript 绘图","Draw with JavaScript");
    apply.textContent=policy?t("隔离运行并应用到 B","Run in isolation & apply to B"):score?t("隔离运行并应用","Run in isolation & apply"):t("隔离运行并重绘","Run in isolation & redraw");
    for(const name of ["net-rosette","net-coast","net-publish-help"])$(name).hidden=score||policy;
    for(const name of ["res-info","res-river","res-center"])$(name).hidden=!score;
    box.showModal();mount();
  }
  $("policy-open").onclick=()=>openCode(false,true);
  $("net-js").onclick=()=>openCode(false);
  $("res-js").onclick=()=>openCode(true);
  $("net-code-close").onclick=()=>box.close();
  box.onclose=()=>{
    cancel?.();cancel=null;apply.disabled=false;
    editor?.destroy();editor=null;input.hidden=false;
  };
  for(const name of ["rosette","coast","river","center"])$((weights[name]?"res-":"net-")+name).onclick=()=>{
    const code=weights[name]??Studio[name];
    if(editor)editor.set(code);else input.value=code;
    info.textContent="";
  };
  apply.onclick=()=>execute(false);
  $("node-preview").onclick=()=>execute(true);
  function execute(preview){
    if(apply.disabled)return;
    const source=read(),work=design;
    if(source.length>8192){info.textContent=t("代码最多 8192 个字符。","Limit the code to 8,192 characters.");return;}
    info.textContent=t("正在运行…","Running…");apply.disabled=true;
    const failed=t("无法启动隔离环境。","Isolated execution unavailable.");
    try{
      cancel=occRunner.isolate(document.body,Studio.script(run,work,source),result=>{
        cancel=null;apply.disabled=false;
        if(!box.open||work!==design)return;
        if(source!==read()){info.textContent=t("代码已修改，请重新运行。","Code changed. Run again.");return;}
        if(result.status!=="done"){
          info.textContent=result.status==="timeout"?t("运行超时，请检查循环。","Timed out. Check your loops."):result.error||failed;
          return;
        }
        if(editing){
          try{
            const {plan,pair}=work.village;
            const strategy={...JSON.parse(result.payload),source};
            const engineering={...pair.b.options.adaptive.engineering,spare:true,detour:true,strategy};
            const fresh=pair.b.frames[0].tick?Studio.restart(plan,pair):pair;
            const next=Studio.grade(plan,{...fresh,side:"b"},engineering);
            if(!preview){setResidents(next);box.close();return;}
            const f=WorldResidence.current(next.b),events=f.adaptive.engineering.diversions;
            values=strategy.weights.slice();graphNodes();
            info.textContent=t("第 ","Round ")+f.tick+t(" 轮　入住 ","　Housed ")+f.served+"/"+f.demand+
              t("　成功申请 ","　Fulfilled ")+events.filter(e=>e.to.length).length+"/"+events.length+
              t("　改道住宅 ","　Rerouted homes ")+f.adaptive.engineering.rerouted.length;
          }catch{
            info.textContent=t("请核对 cost、priority 和 weights。通行代价非负，每格权重为 0 至 999 的整数。","Check cost, priority and weights. Nonnegative cost and one integer from 0 to 999 per cell.");
          }
          return;
        }
        if(weighting){
          try{
            const bonus=JSON.parse(result.payload),options=resOptions();
            if(!Array.isArray(bonus)||bonus.length!==work.village.plan.plots.length)throw Error("length");
            options.bonus=bonus;
            setResidents(Studio.compare(work.village.plan,options,"formula","b",source,$("ext-b").value.trim(),worksFor("b")));
            box.close();
          }catch{
            info.textContent=t("请核对规则，并用 publishCells 提交每格一个 −999 至 999 的整数。","Check your rules and publish one integer from −999 to 999 per cell with publishCells.");
          }
          return;
        }
        try{
          setDesign(Studio.redraw(work.result.options,result.payload),true,source);
        }catch(e){
          info.textContent=e.message==="Blocked network cell"?t("禁行格与站点或优先区重叠。","A blocked cell overlaps a site or preferred cell."):
            t("请用 publishCells 提交三个数组，每层只填互不重复的陆地编号。","Publish three arrays with distinct land IDs in each layer using publishCells.");
          return;
        }
        netView("plan");box.close();
      });
    }catch{
      apply.disabled=false;info.textContent=failed;
    }
  };
}
$("net-title").oninput=()=>{design.title=$("net-title").value;};
function chooseLink(index){
  stop();
  if(!growing())return window.occStream.seek(index);
  remember();Studio.seek(design,index);syncTown();netStats();paint();window.occStream.restoreCount(String(clock()));
}
$("net-events").onchange=()=>chooseLink(Number($("net-events").value));
$("net-end").onclick=()=>chooseLink(design.result.events.length);
$("net-csv").onclick=()=>downloadCsv(Studio.csv(run,design),"occ-network-"+run.setup.seed+".csv");
$("net-png").onclick=()=>$("occ-art-png").click();
function exhibit(){
  const {result:{options,events},state,index,view,title,frame}=design;
  const pair=occupiedNow();
  const page=document.implementation.createHTMLDocument(title.trim()||(growing()?t("我的聚落","My town"):t("我的路网","My network")));
  page.documentElement.lang=document.documentElement.lang;
  const style=page.createElement("style");
  style.textContent=`
*{box-sizing:border-box}body{background:#f6f3e9;color:#183334;font:15px/1.6 system-ui,"Microsoft YaHei",sans-serif;max-width:1640px;padding:0 clamp(16px,4vw,70px);margin:auto}
header,footer,nav{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
header,footer{border-bottom:1px solid #b9c7bd;padding:17px 0;font-size:13px;letter-spacing:.07em}
footer{border-top:1px solid #b9c7bd;margin-top:36px;border-bottom:0}
h1,h2,b{font-family:Georgia,SimSun,serif;font-weight:500;line-height:1.25}
h1{font-size:clamp(31px,3.7vw,62px);margin:24px 0;overflow-wrap:anywhere}h2{font-size:25px}
main{display:grid;grid-template-columns:minmax(0,1fr) minmax(270px,25%);gap:clamp(20px,3.5vw,66px);align-items:center}
figure{margin:0}img{display:none;width:100%;aspect-ratio:12/7;background:#24404b;margin-top:14px}
input{position:absolute;opacity:0;width:1px;height:1px}label{display:inline-block;padding:5px 12px;color:#386062;cursor:pointer;border-bottom:2px solid transparent}
input:checked+label{color:#983913;border-color:currentColor}input:focus-visible+label{outline:2px solid #176761}
#v0:checked~#p0,#v1:checked~#p1,#v2:checked~#p2{display:block}
a{color:inherit;text-underline-offset:4px}nav a:first-child{background:#1a514a;padding:9px 15px;color:white;text-decoration:none}
table{width:100%;font-variant-numeric:tabular-nums;font-size:14px;border-collapse:collapse;text-align:right}
th,td{border-bottom:1px solid #c7d1c8;padding:6px 5px}th{font-weight:500}th:first-child,td:first-child{text-align:left}
tr[data-state=skip]{color:#8e3f28}tr[data-state=wait]{color:#626e70}
p{font-size:14px}b{font-size:31px}small{color:#45615f}section{max-height:34vh;overflow:auto}
@media(max-width:960px){main{grid-template-columns:1fr}section{max-height:none}h2{margin-top:2px}}
@media print{nav,footer,input,label{display:none}main{display:block}section{overflow:visible;max-height:none}tr{break-inside:avoid}h1{font-size:25px}img{max-height:45vh;object-fit:contain}}
`;
  page.head.insertAdjacentHTML("afterbegin",'<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">');
  page.head.append(style);
  page.body.innerHTML=`<header><strong>OCC　 /　 ${t("路网作品","NETWORK STUDIO")}</strong>
    <span>${t("种子 ","Seed ")}${run.setup.seed}　·　${t("环境 ","Environment ")}${frame.tick}　/　${t("选边 ","Links ")}${index} · ${events.length}</span></header>
    <h1></h1><main><figure></figure><aside>
    <small>${t("站点 · 分量 · 入选","SITES · COMPONENTS · CHOSEN")}</small><br><b>${options.sites.length}　/　${state.groups}　/　${state.accepted}</b>
    <h2>${t("铺设代价","Construction cost")}　${state.built}</h2>
    <p>${t("站间合计 ","Link sum ")}${state.cost}　·　${t("共用抵减 ","Shared ")}${state.cost-state.built}</p>
    <section><table><thead><tr><th>${t("候选","Link")}</th><th>${t("代价","Cost")}</th><th>${t("决策","Decision")}</th><th>${t("新增","Added")}</th></tr></thead><tbody></tbody></table></section>
    <p>${t("高差 ","Slope ")}×${options.slope} · ${t("积水 ","Water ")}×${options.water} · ${t("植被 ","Plants ")}×${options.plants} · ${t("桥价 ","Bridge ")}${options.bridge}</p>
    <nav><a download="occ-network-session.json">${t("下载现场","Session")} ↓</a><a download="occ-network.csv">CSV ↓</a></nav>
    <p>${t("将现场文件拖入 OCC 世界生成，即可继续创作。","Drop the session into OCC World growth to continue creating.")}</p>
    </aside></main><footer><span>Open Computational Classroom</span><span>${t("按当前步骤展出 · CSV 含全部决策","Current step shown · CSV contains all decisions")}</span></footer>`;
  page.querySelector("h1").textContent=page.title;
  const names=[t("抽象图","Graph"),t("规划图","Plan"),t("实景图","Atlas")];
  const figure=page.querySelector("figure");
  function drawPlate(work,mode,alt,compact=false){
    const canvas=document.createElement("canvas");
    canvas.width=1200;canvas.height=700;
    const shot={...camera,dx:0,dy:0,zoom:1,yaw:mode==="atlas"?(view==="atlas"?camera.yaw:-22):0};
    WorldView.create(canvas).paint(run,run.solution.domains,shot,window.occGrid??fallback,-1,-1,cursor,1.6,waterView(work),null,Studio.overlay(work,mode));
    const img=page.createElement("img");
    img.alt=alt;img.src=compact?canvas.toDataURL("image/webp",.91):canvas.toDataURL();
    return img;
  }
  const plates=Studio.views.map((mode,i)=>{
    const radio=page.createElement("input"),label=page.createElement("label");
    radio.type="radio";radio.name="plate";radio.id="v"+i;radio.defaultChecked=view===mode;
    label.htmlFor=radio.id;label.textContent="0"+(i+1)+"　"+names[i];figure.append(radio,label);
    const img=drawPlate(design,mode,names[i]);
    img.id="p"+i;
    return img;
  });
  figure.append(...plates);
  const body=page.querySelector("tbody");
  if(!growing())events.forEach((e,i)=>{
    const row=body.insertRow(),waiting=i>=index;
    row.dataset.state=waiting?"wait":e.accepted?"join":"skip";
    for(const item of [e.from+" → "+e.to,e.cost,waiting?t("待选","Pending"):e.accepted?t("入选","Join"):t("跳过","Skip"),waiting?"—":e.added])
      row.insertCell().textContent=String(item);
  });
  const grid={...(window.occGrid??occPalette.preset(4))};
  delete grid.paint;
  const data=experimentLog.session("world",scene(),"",$("occ-speed").value,String(clock()),grid);
  const [file,table]=page.querySelectorAll("nav a");
  file.href="data:application/json;charset=utf-8,"+encodeURIComponent(JSON.stringify(data));
  table.href="data:text/csv;charset=utf-8,"+encodeURIComponent(Studio.csv(run,design));
  if(pair){
    const {plan}=design.village,run=pair[pair.side],s=WorldResidence.current(run);
    page.querySelector("header strong").textContent=t("OCC　/　入住实验","OCC　/　HOUSEHOLDS");
    page.querySelector("aside small").textContent=t("保存轮 · 需求 · 通道容量","ROUND · DEMAND · CAPACITY");
    page.querySelector("aside b").textContent=[s.tick,s.demand,run.options.capacity].join("　/　");
    page.querySelector("aside h2").textContent=t("每轮建材　","Materials per round　")+run.options.budget;
    page.querySelector("aside p").textContent=["a","b"].map(k=>{
      const opts=pair[k].options;
      const works=opts.adaptive?.engineering;
      const note=works?t(" · 路基 +"," · Lift +")+works.lift+(works.strategy?t(" · 最低代价"," · Weighted"):works.spare?t(" · 余量寻路"," · Spare capacity"):works.detour?t(" · 绕行"," · Detours"):"")+
        t(" · 挖填 "," · Edited ")+works.edits.length:"";
      return k.toUpperCase()+"　"+(works?.strategy?t("评分 ","Priority ")+works.strategy.priority:planName(opts.policy))+(opts.adaptive?t(" · 拓路 "," · Roads ")+opts.adaptive.rule:"")+note;
    }).join("　　　 ");
    if(s.adaptive){
      page.querySelector("header strong").textContent=t("OCC　/　道路与聚落","OCC　/　ROADS & HOMES");
      page.querySelector("aside p").style.overflowWrap="anywhere";
      page.querySelector("aside h2").textContent+=(run.options.adaptive.rain?t("　水文步 ","　Water step ")+s.adaptive.flow.tick:t("　水位固定","　Fixed water"));
    }
    page.querySelector("section + p").textContent=t("表中为两案的入住户数。浅色行对应所选画面。","The table shows households housed. The highlighted row matches the selected view.");
    page.querySelector("footer span:last-child").textContent=t("现场与地块表对应保存轮。","Session and lots match the saved round.");
    if(s.adaptive)page.querySelector("section + p").textContent=t("A、B 各列依次为入住户数、累计新增出口数与本轮撤离户数。","A and B show housed / total new exits / evacuated this round.");
    const labels=[t("轮","Round"),t("需求","Demand"),"A","B"];
    page.querySelectorAll("th").forEach((cell,i)=>cell.textContent=labels[i]);
    const caption=page.createElement("p");
    caption.textContent=t("三种视图 · 保存轮方案 ","Views at saved round · Plan ")+pair.side.toUpperCase();
    figure.prepend(caption);
    style.append(`
      h1{margin:16px 0;font-size:clamp(26px,3vw,46px)}
      main{align-items:start}figure p{margin:0 0 2px;color:#45615f}
      figure label{font-variant-numeric:tabular-nums;padding:5px 10px}
      input:checked+label{background:#f0e4d5;border-radius:4px 4px 0 0}
      tr[data-saved]{font-weight:700}main:has([id^=v]:checked) tr[data-saved]{background:#d5e6dc}
      .rounds{display:inline-block;min-width:6.5em;color:#20554d;font-size:14px;font-weight:600}
      .line{display:block;border-top:1px solid #d2d9ce;margin-top:6px}
      @media(min-width:961px){figure img{max-height:calc(100vh - 294px);min-height:340px;object-fit:contain;background:transparent}}
      @media print{.rounds,.line,figure p{display:none}h1{font-size:24px}}
    `);
    const start=Math.max(0,run.index-3);
    for(const k of ["a","b"]){
      const tag=page.createElement("span");
      tag.className="rounds";
      tag.textContent=k.toUpperCase()+"　"+(pair[k].options.adaptive?.engineering?.strategy?t("编程寻路","Weighted"):planName(pair[k].options.policy))+"　";
      const line=page.createElement("span");
      line.className="line";figure.insertBefore(line,plates[0]);figure.insertBefore(tag,plates[0]);
      for(let j=start;j<=run.index;j++){
        const tick=run.frames[j].tick,id="r"+k+j;
        const pick=page.createElement("input"),label=page.createElement("label");
        pick.type="radio";pick.name="plate";pick.id=id;label.htmlFor=id;label.textContent=String(tick);
        figure.insertBefore(pick,plates[0]);figure.insertBefore(label,plates[0]);
        let target="p2";
        if(k!==pair.side||j!==run.index){
          const preview={...pair,side:k,[k]:{...pair[k],index:j}};
          const work={...design,village:{...design.village,pair:preview}};
          const img=drawPlate(work,"atlas",k.toUpperCase()+" · "+tick,true);
          img.id=target="img"+k+j;figure.append(img);
        }
        style.append("#"+id+":checked~#"+target+"{display:block}main:has(#"+id+":checked) tbody tr:nth-child("+(run.index-j+1)+"){background:#d5e6dc}");
      }
    }
    for(let i=run.index;i>=0;i--){
      const a=pair.a.frames[i],b=pair.b.frames[i],row=body.insertRow();
      if(i===run.index)row.dataset.saved="true";
      const stat=f=>f.adaptive?[f.served,f.adaptive.roads.length,f.adaptive.evacuated].join(" / "):f.served;
      for(const x of [a.tick,a.demand,stat(a),stat(b)])row.insertCell().textContent=String(x);
    }
    const dataLink=(id,text,content)=>{
      const a=page.createElement("a");
      a.download="occ-"+id+".csv";a.textContent=text+" ↓";
      a.href="data:text/csv;charset=utf-8,"+encodeURIComponent(content);table.before(a);
    };
    dataLink("residents",t("两案 CSV","A/B CSV"),Studio.series(pair));
    for(const k of ["a","b"])dataLink("plots-"+k,k.toUpperCase()+t(" 地块表"," lots"),WorldResidence.csv(plan,pair[k]));
    if(run.options.adaptive?.engineering){
      const bound=WorldAllocation.report(plan,run,english),race=raceRecords.get(pair);
      const article=page.createElement("article");
      page.querySelector("footer").before(article);
      const add=(tag,text)=>{
        const el=page.createElement(tag);
        el.textContent=text;article.append(el);
        return el;
      };
      style.append("article{margin:24px 0;border-top:1px solid #b9c7bd}article p{white-space:pre-line;overflow-wrap:anywhere}article h2{font-size:22px;margin:18px 0 6px}article table{margin:12px 0}article td{white-space:pre-line}article details{margin:10px 0}article summary{cursor:pointer}article pre{white-space:pre-wrap;overflow-wrap:anywhere;padding:14px;background:#e5ebe4}article h2,article p{break-inside:avoid}article h2{break-after:avoid}article i{display:inline-block;width:36px;height:14px;vertical-align:middle}");
      if(pair.art){
        const {mode,curve,colors}=pair.art;
        const p=add("p",t(...inkNames[mode])+"　ƒ(x) = "+curve+"　");
        for(const color of colors){
          const dot=page.createElement("i");dot.style.background=color;dot.title=color;p.append(dot);
        }
      }
      add("h2",pair.side.toUpperCase()+" · "+bound.title);
      add("p",bound.summary);
      dataLink("allocation",t("全局分配","Allocation"),bound.csv);
      if(race){
        add("h2",t("同一起点 · ","Same start · ")+race[0].rows.length+t(" 轮"," rounds"));
        add("p",t("四种策略从 B 案的初始条件出发。累计等候按户次计算，迁移量为迁入和迁出之和。","Four policies from B at round zero. Waiting counts household-rounds. Moves include arrivals and departures."));
        paintTable(add("table",""),summaryTable(race));
        dataLink("comparison",t("四组逐轮 CSV","Four runs CSV"),WorldTrial.csv(race));
      }
      const rule=pair.b.options.adaptive.engineering.strategy??(race?strategyB(pair):null);
      if(rule){
        const code=rule.source||WorldTrial.program(rule);
        add("h2",t("自编方案","Custom policy"));
        add("p",t("通行代价 ","Cost ")+"1 + weights[id] + ("+rule.cost+")　"+t("优先评分 ","Priority ")+rule.priority);
        const detail=add("details",""),summary=page.createElement("summary"),pre=page.createElement("pre");
        summary.textContent=t("查看 JavaScript","View JavaScript");pre.textContent=code;detail.append(summary,pre);
        const link=page.createElement("a");
        link.download="occ-routing.js";link.textContent=t("策略代码 ↓","Policy code ↓");
        link.href="data:text/javascript;charset=utf-8,"+encodeURIComponent(code);table.before(link);
      }
    }
    table.textContent=t("选边 CSV ↓","Links CSV ↓");
  }else if(growing()){
    const {plan,state:s}=design.village,{depth,floors,water,trees}=plan.options;
    page.querySelector("header strong").textContent=t("OCC　/　沿路聚落","OCC　/　TOWN STUDIO");
    page.querySelector("aside small").textContent=t("保存轮 · 住宅 · 总层数","SAVED ROUND · HOMES · FLOORS");
    page.querySelector("aside b").textContent=[s.round,s.houses,s.floors].join("　/　");
    page.querySelector("aside h2").textContent=t("已开巷格　","Lane cells　")+s.lanes.length;
    page.querySelector("aside p").textContent=t("距路步数 ","Steps ")+depth+t(" · 限高 "," · Floor cap ")+floors+
      t(" · 允许水深 "," · Water limit ")+water+(trees?t(" · 保留乔木"," · Keep trees"):"");
    page.querySelector("section + p").textContent=t("主路代价 ","Road cost ")+state.built+t(" · 站点 "," · Sites ")+options.sites.length;
    page.querySelector("footer span:last-child").textContent=t("现场与地块表对应保存轮。","Session and plots match the saved round.");
    const labels=[t("轮","Round"),t("巷格","Lanes"),t("住宅","Homes"),t("总层数","Floors")];
    page.querySelectorAll("th").forEach((cell,i)=>cell.textContent=labels[i]);
    const heading=page.createElement("span");
    heading.textContent=t("逐轮回看　","Replay　");heading.className="rounds";
    figure.insertBefore(heading,plates[0]);
    style.append(".rounds{display:block;margin-top:12px;color:#436762}th,td{padding-block:4px}tr[data-saved]{font-weight:700} @media print{.rounds{display:none}}");
    for(let round=0;round<=plan.rounds;round++){
      const r=WorldSettlement.replay(plan,round),row=body.insertRow();
      if(round===s.round)row.dataset.saved="true";
      for(const value of [round,r.lanes.length,r.houses,r.floors])row.insertCell().textContent=String(value);
      const pick=page.createElement("input"),label=page.createElement("label");
      pick.type="radio";pick.name="plate";pick.id="r"+round;label.htmlFor=pick.id;label.textContent=String(round);
      figure.insertBefore(pick,plates[0]);figure.insertBefore(label,plates[0]);
      const mode=view==="atlas"?"atlas":"plan";
      let id=mode==="atlas"?"p2":"p1";
      if(round!==s.round){
        const snapshot={...design,village:{...design.village,state:r}};
        const img=drawPlate(snapshot,mode,t("第 ","Round ")+round+t(" 轮",""),true);
        img.id=id="step"+round;
        figure.append(img);
      }
      style.append(`#r${round}:checked~#${id}{display:block}main:has(#r${round}:checked) tbody tr:nth-child(${round+1}){background:#d5e6dc}`);
    }
    const plots=page.createElement("a");
    plots.download="occ-town.csv";plots.textContent=t("地块 CSV ↓","Plots CSV ↓");
    plots.href="data:text/csv;charset=utf-8,"+encodeURIComponent(WorldSettlement.csv(run,plan,s.round));
    table.textContent=t("选边 CSV ↓","Links CSV ↓");
    table.before(plots);
  }
  return "<!doctype html>"+page.documentElement.outerHTML;
}
$("net-publish").onclick=()=>{
  stop();
  experimentLog.download(new Blob([exhibit()],{type:"text/html;charset=utf-8"}),"occ-network-"+run.setup.seed+".html");
};
const routeFlags=["roads","slope","water","plants"];
const routeLength=()=>journey.result[journey.method].events.length;
function routeLabels(){
  $("route-tools").hidden=!routing();
  if(!routing())return;
  const {view,method}=journey,art=view==="atlas";
  $("layers").hidden=$("legend").hidden=true;
  $("pitch").disabled=!art;$("swatches").hidden=!art;
  $("eco-seasons").hidden=!(art&&river.eco);
  if(river.eco)for(const b of document.querySelectorAll("[data-season]"))b.setAttribute("aria-pressed",String(b.dataset.season===river.eco.season));
  for(const b of document.querySelectorAll("[data-route-view]"))b.setAttribute("aria-pressed",String(b.dataset.routeView===view));
  for(const b of document.querySelectorAll("[data-via]"))b.setAttribute("aria-pressed",String(b.dataset.via===method));
  $("water-key").textContent=art?t("旗帜标示起终点 · 路线沿共边通过","Flags mark endpoints · Routes cross shared edges"):
    t("青绿 已展开　赭黄 待展开　珊瑚红 路径　白环 当前格　深色 禁行","Teal visited · Gold pending · Coral path · Ring current · Dark blocked");
}
function routeFields(){
  const {options}=journey.result;
  for(const key of ["start","goal"]){
    const input=$(key+"-id");
    input.max=run.levels.length-1;input.value=options[key];
    $("route-"+key).setAttribute("aria-pressed",String(placing===key));
  }
  for(const key of routeFlags)$("use-"+key).checked=options[key];
  $("route-hint").textContent=placing?t("点选陆地设置","Select land for ")+(placing==="start"?"A":"B"):
    t("点击 A 或 B 后选地，或输入格号。","Choose A or B, then land. Or enter an ID.");
}
function inspectRoute(){
  const id=hover>=0?hover:selected;
  $("cursor-info").textContent=id<0?"":"#"+id+" · "+tileName(World.tile(run.solution.domains[id]))+
    (journey.result.passable[id]?t(" · 地表 "," · Bed ")+flowFrame().bed[id]+t(" · 积水 "," · Water ")+flowFrame().water[id]:t(" · 禁行"," · Blocked"));
}
function segmentChart(steps,active){
  const chart=$("route-bars");
  chart.toggleAttribute("hidden",!steps.length);
  if(!steps.length){chart.replaceChildren();return;}
  const w=280/steps.length,h=44/Math.max(...steps.map(s=>s.cost));
  const colors=["#8296ac","#eab273","#65c4ed","#6dd2a5"];
  chart.innerHTML=steps.map((s,i)=>{
    let y=49;
    const bars=[1,s.slope,s.water,s.plants].map((n,k)=>{
      y-=h*n;
      return n?`<rect x="${w*i+.06*w}" y="${y}" width="${.88*w}" height="${h*n}" fill="${colors[k]}"/>`:"";
    }).join("");
    return `<g><title>#${s.from} → #${s.to} · ${s.cost}</title>${bars}</g>`;
  }).join("")+`<rect x="${(active-1)*w+.5}" y="1" width="${Math.max(.5,w-1)}" height="51" rx="2" stroke="#fff6ca" fill="#ffffff10"/>`;
}
function routeSegment(){
  const {segment,steps}=journey,step=steps[(segment||steps.length)-1];
  segmentChart(steps,segment||steps.length);
  $("route-colors").hidden=$("route-step").hidden=$("route-editor").hidden=!step;
  $("route-entry").textContent=step?"#"+step.from+" → #"+step.to:"";
  if(!step){
    $("route-edge").textContent=journey.done?journey.path.length?t("起终点重合，代价为 0。","Same endpoint. Cost 0."):
      t("两地不连通。请调整通行条件或端点。","Disconnected. Change access or endpoints."):
      t("单步搜索，查看到当前格的路线。","Step to inspect the path to the current cell.");
    $("route-editor").removeAttribute("href");return;
  }
  $("route-step").max=steps.length;$("route-step").value=segment||steps.length;
  $("route-edge").textContent=(segment||steps.length)+" / "+steps.length+t(" 段 · 基础 1"," · Base 1")+
    t(" ＋ 高差 "," + slope ")+step.slope+t(" ＋ 积水 "," + water ")+step.water+t(" ＋ 植被 "," + plants ")+step.plants+
    "\n"+t("本段 ","Edge ")+step.cost+t(" · 累计 "," · Total ")+step.total;
  $("route-editor").href="editor.html"+t("","?lang=en")+"#route/"+step.args.join("-");
}
function routeStats(){
  const {result,method,index,open,done,current,steps,frame}=journey;
  const count=routeLength(),cost=steps.at(-1)?.total??0;
  routeFields();
  $("route-time").textContent=t("环境 · 第 ","Environment · ")+frame.tick+t(" 步","");
  $("route-area").textContent=t("起点可达 ","From A ")+result.reachable+" / "+result.total+
    t(" 格 · 连通分量 "," cells · Components ")+result.components;
  for(const key of Trip.methods){
    const line=$("via-"+key).closest("tr"),{path,cost,events}=result[key];
    line.dataset.active=String(key===method);
    line.cells[1].textContent=path.length?path.length-1:"—";
    line.cells[2].textContent=path.length?cost:t("不通","None");
    line.cells[3].textContent=events.length;
  }
  $("route-meter").max=count;$("route-meter").value=index;
  $("route-progress").textContent=t("已展开 ","Visited ")+index+" / "+count+t(" · 待选 "," · Open ")+open.filter(Boolean).length;
  $("route-end").disabled=done;
  const added=result[method].events[index-1]?.push??[];
  const score=method==="astar"?"g + h = "+cost+" + "+result.h[current]+" = "+(cost+result.h[current]):
    method==="dijkstra"?"g = "+cost:t("步数 ","Steps ")+steps.length;
  $("route-cell").textContent=index===0?t("起点已加入，等待展开。","Start in queue."):
    done&&!journey.path.length?t("待选集合为空，未到达终点。","Frontier empty. No route."):
    "#"+current+" · "+score+(done?t(" · 到达终点"," · Goal"):
    "\n"+t("新增或更新 ","Added or improved ")+(added.map(i=>"#"+i).join(" ")||"—"));
  $("counts").textContent=done?journey.path.length?steps.length+t(" 步 · 代价 "," steps · cost ")+cost:t("不连通","Disconnected"):
    t("已展开 ","Visited ")+index+" / "+count;
  routeSegment();inspectRoute();
}
function changeRoute(patch){
  const {result,method,view}=journey,options={...result.options,...patch};
  stop();clearNote();
  if(!run.levels[options.start]||!run.levels[options.goal]){
    routeFields();return warn("请选择陆地格。","Choose a land cell.");
  }
  const next=Trip.at(Trip.build(run,river,options),method,view);
  remember();journey=next;placing="";hover=-1;selected=-1;
  $("examples").value="custom";viewLabels();render();
  window.occStream.restoreCount(String(journey.index));
}
for(const key of ["start","goal"]){
  $("route-"+key).onclick=()=>{stop();clearNote();placing=placing===key?"":key;routeFields();};
  const input=$(key+"-id");
  input.onfocus=stop;
  input.onchange=()=>changeRoute({[key]:input.valueAsNumber});
  input.onkeydown=e=>{if(e.key==="Enter"){e.preventDefault();input.blur();}};
}
$("route-swap").onclick=()=>{const {start,goal}=journey.result.options;changeRoute({start:goal,goal:start});};
for(const key of routeFlags)$("use-"+key).onchange=()=>changeRoute({[key]:$("use-"+key).checked});
$("route-data").onclick=()=>downloadCsv(Trip.csv(run,journey),"occ-route-"+run.setup.seed+"-"+flowFrame().tick+".csv");
$("route-png").onclick=()=>$("occ-art-png").click();
$("route-bars").onclick=e=>{
  if(!journey.steps.length)return;
  const rect=$("route-bars").getBoundingClientRect();
  $("route-step").value=1+Math.floor((e.clientX-rect.left)*journey.steps.length/rect.width);
  $("route-step").oninput();
};
$("route-step").oninput=()=>{
  stop();journey.segment=Number($("route-step").value);selected=journey.steps[journey.segment-1].to;
  routeSegment();inspectRoute();paint();
};
function moveRoute(index,method=journey.method){
  if(!Number.isInteger(index)||index<0||index>journey.result[method].events.length)return false;
  journey=Trip.at(journey,method,journey.view,index);
  hover=selected=-1;placing="";clearNote();render();return true;
}
$("route-end").onclick=()=>{stop();moveRoute(routeLength());window.occStream.restoreCount(String(journey.index));};
for(const b of document.querySelectorAll("[data-via]"))b.onclick=()=>{
  stop();
  const key=b.dataset.via,n=journey.result[key].events.length;
  moveRoute(journey.done?n:Math.min(journey.index,n),key);
  viewLabels();window.occStream.restoreCount(String(journey.index));
};
for(const b of document.querySelectorAll("[data-route-view]"))b.onclick=()=>{
  journey.view=b.dataset.routeView;
  if(journey.view==="atlas"&&camera.yaw===0)camera.yaw=-22;
  if(journey.view==="search"&&[-22,-28].includes(camera.yaw))camera.yaw=0;
  viewLabels();paint();
};
function waterLabels(){
  const live=waterMode();
  for(const id of ["analysis","stamp-tools"])$(id).hidden=live;
  for(const id of ["water-views","water-tour","water-trials"])$(id).hidden=!live||ecoMode()||routing()||networking();
  $("water-key").hidden=!live;
  ecoLabels();routeLabels();netLabels();
  $("water-tour").setAttribute("aria-pressed",String(waterTour));
  $("water-tour").textContent=waterTour?t("固定此视图","Hold view"):t("分阶段播放","Play stages");
  if(!live||routing()||networking())return;
  if(ecoMode()){$("layers").hidden=$("legend").hidden=true;return;}
  const flat=["head","change"].includes(river.view);
  $("layers").hidden=$("legend").hidden=true;
  $("swatches").hidden=river.view!=="delta";
  $("pitch").disabled=flat;
  $("water-key").textContent=t(...waterLegend[river.view]);
  for(const el of document.querySelectorAll("[data-water]"))el.setAttribute("aria-pressed",String(el.dataset.water===river.view));
}
function streamMode(){
  const live=waterMode();
  window.occStream.label=occupiedNow()?["推演入住","Run households"]:growing()?["播放营建","Grow town"]:networking()?["播放选边","Play links"]:routing()?["播放搜索","Play search"]:ecoMode()?["推演植被","Grow plants"]:live?["推演水流","Run water"]:["播放求解","Play trace"];
  window.occStream.delay=occupiedNow()?750:growing()?1050:networking()?(design.result.events.length<20?850:150):routing()?run.setup.size<=9?235:85:live?run.setup.size<=9?450:180:run.setup.study?510:run.setup.size<=9?305:78;
}
function syncRain(){
  if(!river)return;
  const {options}=flowFrame();
  $("rain-route").value=options.route;
  $("rain-wear").checked=options.wear;
  $("rain-amount").value=options.rain;
  $("rain-steps").value=options.duration;
  $("rain-source").value=options.source<0?"all":"one";
  $("rain-cell").max=run.levels.length-1;
  $("rain-cell").value=options.source<0?River.peak(run):options.source;
  draftRain();syncPlants();
}
function rainOptions(){
  if(!$("rain-steps").checkValidity()||$("rain-source").value==="one"&&!$("rain-cell").checkValidity())throw new Error("Invalid rainfall");
  return {source:$("rain-source").value==="all"?-1:Number($("rain-cell").value),
    rain:Number($("rain-amount").value),duration:Number($("rain-steps").value),route:$("rain-route").value,wear:$("rain-wear").checked};
}
let trialToken=0;
function clearTrials(){
  trialToken++;
  $("trial-grid").replaceChildren();
  $("trials-csv").hidden=true;
  $("trials-csv").onclick=null;
  $("compare-rain").disabled=false;
}
function draftRain(){
  clearNote();clearTrials();
  $("rain-cell").disabled=$("rain-source").value==="all";
  $("rain-value").textContent=$("rain-amount").value;
  const {options:o}=flowFrame();
  let dirty=true;
  try{dirty=Object.entries(rainOptions()).some(([key,n])=>n!==o[key]);}catch{dirty=true;}
  $("rain-apply").disabled=!dirty;
  $("rain-advance").disabled=$("water-tour").disabled=$("water-trials").disabled=dirty;
  $("compare-rain").disabled=dirty;
  $("run-policy").textContent=dirty?t("修改待应用。单步仍按原条件推演。","Edits pending. Step uses the current settings."):"";
}
function setRiver(next){
  stop();remember();river=next;waterTour=false;
  if(!ecoMode())selected=flowFrame().options.source;
  hover=-1;$("examples").value="custom";syncRain();viewLabels();render();
  window.occStream.restoreCount(String(flowFrame().tick));
}
for(const input of $("rain-lab").querySelectorAll("input,select"))input.oninput=draftRain;
$("use-cell").onclick=()=>{
  if(selected<0||!run.levels[selected])return warn("请先选择一块陆地。","Select a land cell first.");
  $("rain-source").value="one";$("rain-cell").value=selected;draftRain();
};
$("rain-apply").onclick=()=>{
  let next;
  try{next=regrow(rainOptions());}
  catch{return warn("请选择陆地，持续步数为 0 至 256 的整数。","Pick land and enter 0–256 whole steps.");}
  setRiver(next);
};
function addRain(){
  try{River.advance(run,river);return true;}
  catch{warn("已到整数精度上限，请保存现场。","Integer limit reached. Save the session.");return false;}
}
$("rain-advance").onclick=()=>{
  stop();clearNote();
  waterTour=false;viewLabels();
  for(let i=0;i<16;i++)if(!addRain())break;
  window.occStream.restoreCount(String(flowFrame().tick));render();
};
const downloadCsv=(text,file)=>experimentLog.download(new Blob([text],{type:"text/csv;charset=utf-8"}),file);
$("rain-csv").onclick=()=>downloadCsv(WorldFlow.csv(flowFrame()),"occ-water-"+flowFrame().tick+".csv");
$("river-png").onclick=()=>$("occ-art-png").click();
function waterLayer(view){
  const flat=id=>id==="head"||id==="change";
  if(flat(river.view)&&!flat(view)&&camera.yaw===0)camera.yaw=-28;
  if(!flat(river.view)&&flat(view)&&camera.yaw===-28)camera.yaw=0;
  river.view=view;viewLabels();
}
for(const button of document.querySelectorAll("[data-water]"))button.onclick=()=>{
  waterTour=false;waterLayer(button.dataset.water);paint();
};
$("water-tour").onclick=()=>{
  stop();
  if(waterTour){waterTour=false;viewLabels();return;}
  const name=$("examples").value;
  setRiver(regrow(flowFrame().options,0,river.eco?ecoFrame().options:null,"head"));
  $("examples").value=name;
  waterTour=true;camera.yaw=0;viewLabels();paint();$("occ-run").click();
};
$("water-trials").onclick=()=>{
  stop();$("trials").open=true;$("compare-rain").click();
  $("trials").scrollIntoView({block:"center"});
};
function waterStats(){
  const f=flowFrame(),{rainTotal,drained,siltOut,tick,flows,options}=f;
  const {loss,gain,held,suspended}=River.balance(run,f);
  if(waterTour){
    const stage=tick<5?"head":tick<13?"stream":tick<21?"change":"delta";
    if(tick>=32){waterTour=false;stop();}
    if(river.view!==stage||!waterTour)waterLayer(stage);
  }
  const raining=!options.duration||tick<options.duration;
  $("wave-step").textContent=(raining?t("降雨","Rain"):t("雨停","Rain ended"))+" · "+t("第 ","Step ")+tick+t(" 步","");
  $("counts").textContent=t("流动边 ","Active edges ")+flows.length+"　"+t("存水 ","Stored ")+held;
  $("water-budget").textContent=t("总雨量 ","Rain ")+rainTotal+t(" = 存水 "," = stored ")+held+t(" + 入海 "," + sea ")+drained;
  $("earth-budget").textContent=t("冲刷区净减 ","Net loss ")+loss+t(" = 淤积 "," = gain ")+gain+t(" + 悬沙 "," + load ")+suspended+t(" + 入海 "," + sea ")+siltOut;
}
function crossSection(id,f){
  const ids=River.section(run,id);
  $("cut").hidden=ids.length<2;
  if(ids.length<2){
    $("cut-label").textContent=run.levels[id]?t("此图没有海面出口。","No sea outlet on this map."):t("海面接收水和泥沙。","The sea receives water and sediment.");return;
  }
  const peak=Math.max(...ids.map(i=>Math.max(f.bed[i]+f.water[i],run.levels[i]*16)));
  const width=256/ids.length,x=k=>12+width*k,scale=59/peak;
  const y=h=>74-scale*h;
  const shape=ids.map((i,k)=>{
    const bed=y(f.bed[i]),head=y(f.bed[i]+f.water[i]),old=y(run.levels[i]*16);
    return `<rect x="${x(k)}" y="${bed}" width="${width}" height="${74-bed}" fill="#a58563"/>
    <rect x="${x(k)}" y="${head}" width="${width}" height="${bed-head}" fill="#61dad5"/>
    <path d="M${x(k)} ${old}h${width}" stroke="#ffe2ac" stroke-dasharray="3 2" stroke-width="1.5"/>
    ${ids.length<11||!k||k===ids.length-1?`<text x="${x(k+.5)}" y="86" text-anchor="middle">${i}</text>`:""}`;
  }).join("");
  $("cut").innerHTML=`<g font-size="10" fill="#c6dae3"><text x="12" y="11">${peak}</text>${shape}
    <path d="M12 74h256" stroke="#7fbac8"/></g>`;
  $("cut-label").textContent=t("到海面最少跨 ","Shortest cut to sea · ")+(ids.length-1)+t(" 条边 · 虚线为原地表，青色为水深"," edges · Dashed original bed, teal water");
}
function inspectRain(){
  const f=flowFrame(),i=selected>=0?selected:f.options.source>=0?f.options.source:River.peak(run);
  const at=hover<0?i:hover;
  $("cursor-info").textContent=hover<0?"":"#"+at+t(" · 水头 "," · Head ")+(f.bed[at]+f.water[at])+t(" · 存水 "," · Water ")+f.water[at];
  $("transect").textContent=t("地块 ","Cell ")+"#"+i+t(" · 剖面"," · Section");
  $("river-inspect").textContent=t("地表 ","Bed ")+f.bed[i]+t(" + 水深 "," + depth ")+f.water[i]+t(" = 水头 "," = head ")+(f.bed[i]+f.water[i])+
    "\n"+t("悬沙 ","Load ")+f.load[i]+t(" · 累计流出 "," · Total outflow ")+f.traffic[i];
  const pastFlow=f.flows.filter(([from])=>from===i).map(([,to,q])=>"#"+to+" × "+q);
  if(pastFlow.length)$("river-inspect").textContent+="\n"+t("本步流向 ","Outflow ")+pastFlow.join("　");
  $("open-flow").hidden=$("forecast").hidden=!f.bed[i];
  if(f.bed[i]){
    const {head,flows,key,neighbors}=River.forecast(run,f,i);
    $("open-flow").href="editor.html"+t("","?lang=en")+"#flow/"+key;
    if($("forecast").open){
      const out=flows.reduce((s,p)=>s+p[1],0);
      $("prediction").textContent=t("雨后水头 ","Head after rain ")+head+t(" · 流出 "," · Outflow ")+out;
      const byID=new Map(flows);
      $("shares").innerHTML=neighbors.map(([id,h])=>`<tr><td>#${id}</td><td>${h}</td><td>${Math.max(0,head-h)}</td><td>${byID.get(id)??0}</td></tr>`).join("");
    }
  }
  crossSection(i,f);
}
$("forecast").ontoggle=()=>{if(waterMode())inspectRain();};
$("horizon").oninput=clearTrials;
$("compare-rain").onclick=async()=>{
  if(!$("horizon").reportValidity())return;
  clearTrials();$("compare-rain").disabled=true;
  const token=trialToken,count=Number($("horizon").value),options=flowFrame().options;
  const data=["seed,kind,size,source,rain,duration,route,wear,step,rain_total,stored,drained,loss,gain,load,silt_out"];
  for(const route of ["split","steep"])for(const wear of [true,false]){
    await new Promise(requestAnimationFrame);
    if(token!==trialToken)return;
    const trial=River.start(run,{...options,route,wear},"stream",count);
    const end=River.current(trial),{loss}=River.balance(run,end);
    const points=trial.frames.map((f,i)=>{
      const {held,loss,gain,suspended}=River.balance(run,f);
      data.push([run.setup.seed,run.setup.kind,run.setup.size,options.source,options.rain,options.duration,route,Number(wear),i,f.rainTotal,held,f.drained,loss,gain,suspended,f.siltOut].join(","));
      return [i*120/count,29-28*f.drained/Math.max(1,end.rainTotal)].join(",");
    });
    const button=document.createElement("button");
    const name=route==="split"?t("分流","Split"):t("最陡","Steepest");
    button.innerHTML=`<b>${name} · ${wear?t("冲淤","Erode"):t("固定","Fixed")}</b>
      <svg viewBox="0 0 120 30" aria-hidden="true"><path d="M0 29H120" stroke="#48657a"/><polyline points="${points.join(" ")}" stroke="#83e5dc" stroke-width="2" fill="none"/></svg>
      <span>${t("入海 ","Sea ")}${end.drained} · ${t("流失 ","Loss ")}${loss}</span>`;
    button.onclick=()=>{
      trial.view=river.view;
      if(river.eco)River.plant(run,trial,ecoFrame().options,river.eco.view,river.eco.season);
      setRiver(trial);$("controls").scrollTop=0;
    };
    $("trial-grid").append(button);
  }
  $("compare-rain").disabled=false;
  $("trials-csv").hidden=false;
  if($("trials").open)$("trials").scrollIntoView({block:"nearest"});
  $("trials-csv").onclick=()=>downloadCsv(data.join("\r\n")+"\r\n","occ-water-trials.csv");
};
function resetPair(){
  $("pair-result").hidden=true;
  $("pair-msg").textContent="";
}
function factor(){
  resetPair();
  const key=$("factor").value;
  $("other-label").hidden=key==="competition";
  $("other").value=ecoFrame().options[key]>50?0:100;
}
$("factor").onchange=factor;
$("other").oninput=$("pair-steps").oninput=resetPair;
$("eco-compare").onclick=()=>{
  stop();factor();$("eco-pair").showModal();$("pair-run").click();
};
$("pair-close").onclick=()=>$("eco-pair").close();
$("pair-run").onclick=()=>{
  resetPair();
  const key=$("factor").value,count=Number($("pair-steps").value);
  if(!$("pair-steps").reportValidity()||key!=="competition"&&!$("other").reportValidity())return;
  const a=ecoFrame().options,b={...a,[key]:key==="competition"?!a.competition:Number($("other").value)};
  if(a[key]===b[key]){
    $("pair-msg").textContent=t("请选择与 A 组不同的数值。","Use a different value for B.");return;
  }
  const baseline=regrow(flowFrame().options,count,a);
  const {rows,cell,first}=River.comparePlants(run,baseline,b);
  const position=$("pair-index");
  position.max=count;position.value=count;
  const label=value=>typeof value==="boolean"?value?t("开","On"):t("关","Off"):value+"%";
  const name=$("factor").selectedOptions[0].textContent;
  $("pair-groups").innerHTML=`<span style="color:#88e1c9">A　${name} · ${label(a[key])}</span><span style="color:#ffbd83">B　${name} · ${label(b[key])}</span>`;
  const peak=Math.max(1,...rows.flatMap(r=>[r.a[4],r.b[4]]));
  const x=i=>38+517*i/count,y=v=>136-116*v/peak;
  const path=k=>rows.map(r=>x(r.tick)+","+y(r[k][4])).join(" ");
  $("pair-chart").innerHTML=`<g fill="#b4c6d1" font-size="13" text-anchor="end">
    <text x="30" y="24">${peak}</text><text x="30" y="140">0</text>
    <text x="42" y="156">0</text><text x="562" y="156">${count}</text></g>
    <path d="M38 20H555M38 136H555" stroke="#364b5d"/>
    <polyline points="${path("a")}" stroke-width="3" fill="none" stroke="#88e1c9"/>
    <polyline points="${path("b")}" stroke-width="2.5" stroke-dasharray="6 4" fill="none" stroke="#ffbd83"/>
    <path id="pair-cursor" stroke="#f2f5dd"/>
    ${first<0?"":`<path d="M${x(first)} 8V138" stroke="#d7e6e8" stroke-dasharray="2 3"/>`}`;
  position.oninput=()=>{
    const at=Number(position.value),row=rows[at];
    $("pair-cursor").setAttribute("d","M"+x(at)+" 8V138");
    $("pair-head").innerHTML=[t("第 ","Step ")+at+t(" 步",""),...stageLabels.map((_,i)=>stageName(i))].map(s=>"<th>"+s+"</th>").join("");
    $("pair-body").innerHTML=["a","b"].map(k=>"<tr><th>"+k.toUpperCase()+"</th>"+row[k].map(n=>"<td>"+n+"</td>").join("")+"</tr>").join("");
    $("pair-diff").textContent=first<0?t("所选步数内，两组每格的阶段均相同。","No stage differences over this interval."):
      t("第 "+first+" 步首次出现差异，见 #"+cell+"。第 "+at+" 步有 "+row.different+" 格阶段不同。",
      "First difference at step "+first+", cell #"+cell+". At step "+at+", "+row.different+" cells differ.");
    $("pair-diff").textContent+="\n"+t("阶段龄不同 "+row.ageDiff+" 格，适宜度不同 "+row.fitnessDiff+" 格。",
      "Age differs in "+row.ageDiff+" cells, suitability in "+row.fitnessDiff+".");
  };
  position.oninput();
  function openTrial(options,index){
    const trial=options===a?baseline:River.plant(run,{...baseline},b,"growth",river.eco.season);
    trial.index=index;
    trial.eco.view="growth";
    $("eco-pair").close();setRiver(trial);selected=cell;ecoLayer("growth");inspector();paint();
  }
  $("pair-first").disabled=first<0;
  $("pair-first").onclick=()=>openTrial(b,first);
  $("pair-a").onclick=()=>openTrial(a,Number(position.value));
  $("pair-b").onclick=()=>openTrial(b,Number(position.value));
  $("pair-csv").onclick=()=>{
    const {seed,kind,size}=run.setup,weather=flowFrame().options;
    const data=["seed,kind,size,rain_source,rain,duration,route,wear,group,seed_source,spread,shade,competition,step,bare,shoot,grass,shrub,tree,different_cells,age_differences,suitability_differences"];
    for(const r of rows)for(const k of ["a","b"]){
      const opt=k==="a"?a:b;
      data.push([seed,kind,size,weather.source,weather.rain,weather.duration,weather.route,Number(weather.wear),k.toUpperCase(),
        opt.source,opt.spread,opt.shade,Number(opt.competition),r.tick,...r[k],r.different,r.ageDiff,r.fitnessDiff].join(","));
    }
    downloadCsv(data.join("\r\n")+"\r\n","occ-ecology-"+key+".csv");
  };
  $("pair-result").hidden=false;
};
