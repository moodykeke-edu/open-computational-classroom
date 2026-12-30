"use strict";
let earthBrush="look";
function setEarthBrush(tool){
  earthBrush=tool;
  for(const b of document.querySelectorAll("[data-earth]"))b.setAttribute("aria-pressed",String(b.dataset.earth===tool));
  surface.dataset.draw=String(tool!=="look"||networking()&&design.brush!=="look");
}
for(const b of document.querySelectorAll("[data-earth]"))b.onclick=()=>{
  stop();design.brush="look";netLabels();setEarthBrush(b.dataset.earth);
};
$("earth-edit").ontoggle=()=>{
  if($("earth-edit").open)stop();
  else setEarthBrush("look");
};
function earthInput(){
  const pair=occupiedNow();
  return pair?.[pair.side].options.adaptive?.engineering;
}
function editEarth(works,focus=selected){
  stop();
  const village=design.village,tool=earthBrush;
  try{
    const next=Studio.grade(village.plan,village.pair,works);
    remember();
    village.pair=next;selected=focus;hover=-1;
    $("examples").value="custom";
    redrawTown();setEarthBrush(tool);
  }catch{
    const previous=earthInput();
    $("earth-lift").value=previous.lift;
    $("earth-detour").checked=previous.detour;
    $("earth-spare").checked=!!previous.spare;
    $("earth-notice").textContent=t("无法重算。请检查路基高度或评分公式。","Check the road lift and score. The trial has been kept.");
  }
}
$("earth-lift").onchange=()=>editEarth({...earthInput(),lift:$("earth-lift").valueAsNumber});
for(const key of ["earth-detour","earth-spare"])$(key).onchange=()=>{
  const {edits,lift}=earthInput();
  const spare=key==="earth-spare"&&$("earth-spare").checked;
  editEarth({edits,lift,detour:spare||$("earth-detour").checked,...(spare?{spare:true}:{})});
};
$("earth-clear").onclick=()=>editEarth({...earthInput(),edits:[]});
function drawEarth(cells){
  const works=earthInput(),land=Array.from(cells).filter(id=>run.levels[id]);
  if(!works||earthBrush==="look")return;
  if(!land.length||earthBrush!=="erase"&&!$("earth-amount").checkValidity()){
    $("earth-notice").textContent=t("请在陆地绘制，高差取 1 至 16 的整数。","Paint on land with an integer from 1 to 16.");
    return;
  }
  const change=earthBrush==="erase"?0:$("earth-amount").valueAsNumber*(earthBrush==="dig"?-1:1);
  const next=Studio.sketch(works,land,change);
  if(JSON.stringify(next.edits)===JSON.stringify(works.edits)){
    $("earth-notice").textContent="";selectTownPlot(land.at(-1));return;
  }
  editEarth(next,land.at(-1));
}
for(const id of ["earth-diff","earth-paths"])$(id).onchange=()=>{
  setEarthBrush("look");selectTownPlot(Number($(id).value));
};
function earthStats(pair){
  const works=earthInput();
  $("earth-panel").hidden=!works;
  if(!works)return;
  const left=WorldResidence.current(pair.a).adaptive,right=WorldResidence.current(pair.b).adaptive;
  const d=pair.side==="a"?left:right,eng=d.engineering;
  const locked=pair.a.frames[0].tick>0;
  $("earth-choices").hidden=locked;
  $("earth-notice").textContent=locked?t("已移出第 0 轮。请先保存现场并复位，再编辑地形。","Save this session and reset before editing terrain. "):"";
  if(locked)setEarthBrush("look");
  $("earth-clear").disabled=!works.edits.length;
  $("earth-lift").value=works.lift;
  $("earth-detour").checked=works.detour;
  $("earth-spare").checked=!!works.spare;
  $("earth-marks").textContent=works.edits.map(([i,v])=>"#"+i+" "+(v>0?"+":"")+v).join("　");
  const menu=$("earth-diff"),paths=$("earth-paths");
  const diff=left.flow.water.flatMap((v,i)=>v===right.flow.water[i]?[]:[i]);
  diff.sort((i,j)=>Math.abs(left.flow.water[j]-right.flow.water[j])-Math.abs(left.flow.water[i]-right.flow.water[i])||i-j);
  menu.replaceChildren(new Option(t("水深差异 ","Depth gaps ")+diff.length,"-1"),...diff.map(i=>
    new Option("#"+i+"　"+left.flow.water[i]+" ↔ "+right.flow.water[i],String(i))));
  menu.disabled=!diff.length;
  paths.replaceChildren(new Option(t("绕行 ","Detours ")+eng.rerouted.length,"-1"),...eng.rerouted.map(i=>new Option("#"+i,String(i))));
  paths.disabled=!eng.rerouted.length;
}
let waterChart=false;
$("earth-graph").onclick=()=>{
  waterChart=!waterChart;
  residentChart(occupiedNow());
};
$("earth-log").onclick=()=>downloadCsv(Studio.profile(design.village.plan,occupiedNow(),selected),"occ-cell-"+selected+".csv");
function earthCell(pair){
  if(!earthInput())return;
  const track=pair[pair.side],d=WorldResidence.current(track).adaptive,eng=d.engineering;
  const id=selected,valid=id>=0&&run.levels[id],lesson=$("earth-program"),tag=pair.side.toUpperCase();
  $("earth-title").textContent=tag+t("　地形与水流","　Ground & flow")+(valid?"　#"+id:"");
  lesson.hidden=$("earth-graph").disabled=$("earth-log").disabled=!valid;
  if($("res-chart").dataset.cell!==String(selected))residentChart(pair);
  const title=t("路基 +","Lift +")+earthInput().lift+(earthInput().detour?t("　允许绕行","　Detours on"):t("　原通道","　Original paths"));
  if(!valid){
    lesson.removeAttribute("href");
    $("earth-values").textContent=title+"\n"+t("选择陆地查看水深和流向。","Select land to see depth and outflow.");
    return;
  }
  const {flows,key}=River.forecast(run,d.flow,id,eng.offset);
  lesson.href="editor.html"+t("","?lang=en")+"#flow/"+key;
  const depth=k=>WorldResidence.current(pair[k]).adaptive.flow.water[id];
  const flow=flows.map(([j,q])=>"#"+j+" × "+q).join("　")||t("无","None");
  const mark=eng.offset[id];
  const path=eng.rerouted.includes(id)?"\n"+t("绕行　","Detour　")+eng.paths[id].join(" → "):"";
  $("earth-values").textContent=title+"\n"+t("地表 ","Bed ")+d.flow.bed[id]+(mark<0?" − ":" + ")+Math.abs(mark)+" = "+(d.flow.bed[id]+mark)+
    t("　水深 ","　Depth ")+"A "+depth("a")+" / B "+depth("b")+"\n"+t("下步流出　","Next out　")+flow+path;
}
function worksFor(key){
  if($("ext-mode").value==="works")return occupiedNow()[key].options.adaptive?.engineering??grading();
}
function resOptions(){
  const pair=occupiedNow(),demand=$("res-demand").value.trim().replaceAll("，",",");
  if(!/^\d+(?:\s*,\s*\d+)*$/.test(demand))throw Error("demand");
  const options={demand:demand.split(",").map(Number),budget:$("res-budget").valueAsNumber,capacity:$("res-capacity").valueAsNumber,
    policy:$("res-rule-a").value,formula:$("res-formula").value.trim(),bonus:pair.a.options.bonus};
  const mode=$("ext-mode").value;
  if(mode!=="off")options.adaptive={rain:mode!=="dry",rule:$("ext-a").value.trim()};
  if(mode==="works")options.adaptive.engineering=worksFor("a");
  return options;
}
$("ext-mode").onchange=()=>{
  $("ext-rules").hidden=$("ext-mode").value==="off";
  $("res-rule-b").disabled=!!worksFor("b")?.strategy;
};
function syncResidents(){
  const pair=occupiedNow();
  $("town-panel").dataset.live=String(!!pair);
  $("res-panel").hidden=!pair;
  $("town-end").hidden=!!pair;
  $("res-toggle").textContent=pair?t("返回营建","Build view"):t("入住实验","Households");
  if(!pair)return;
  const {demand,budget,capacity,formula,bonus,adaptive}=pair.a.options;
  setEarthBrush("look");
  $("ext-mode").value=adaptive?.engineering?"works":adaptive?(adaptive.rain?"wet":"dry"):"off";
  $("ext-rules").hidden=!adaptive;
  $("ext-a").value=adaptive?.rule??"0";
  $("ext-b").value=pair.b.options.adaptive?.rule??"(n>=2)*x";
  $("res-demand").value=demand.join(", ");
  $("res-rule-b").disabled=!!pair.b.options.adaptive?.engineering?.strategy;
  $("res-budget").value=budget;$("res-capacity").value=capacity;
  $("res-formula").value=formula;
  $("res-formula").oninput=()=>{
    if($("res-rule-a").value!=="formula")$("res-rule-b").value="formula";
  };
  for(const key of ["a","b"]){
    const field=$("res-rule-"+key);
    field.replaceChildren(...Object.keys(policies).map(k=>new Option(planName(k),k)));
    field.value=pair[key].options.policy;
  }
  $("res-clear").hidden=!bonus.length;
  $("res-error").textContent="";
}
function residentChart(pair){
  const a=pair.a,frames=a.frames,chart=$("res-chart");
  const depth=!!(waterChart&&earthInput()&&run.levels[selected]);
  const limit=design.village.plan.options.water;
  chart.dataset.cell=String(selected);
  $("earth-graph").setAttribute("aria-pressed",String(depth));
  $("earth-graph").textContent=depth?t("显示入住曲线","Show households"):t("显示水深曲线","Show depth");
  $("res-depth-key").hidden=!depth;
  $("res-key").hidden=depth;
  $("res-depth-key").textContent="#"+selected+t("　水深 A / B · 上限 ","　Depth A / B · Limit ")+limit;
  const values=f=>depth?f.adaptive.flow.water[selected]:f.served;
  const series=[frames.map(f=>depth?limit:f.demand),frames.map(values),pair.b.frames.map(values)];
  const top=Math.max(1,...series.flat());
  const x=i=>4+304*i/Math.max(1,frames.length-1);
  const lines=chart.querySelectorAll("polyline");
  for(const [i,values] of series.entries()){
    lines[i].setAttribute("points",values.map((v,k)=>x(k).toFixed(1)+","+(60-54*v/top).toFixed(1)).join(" "));
  }
  const cursor=chart.querySelector("line");
  for(const k of ["x1","x2"])cursor.setAttribute(k,x(a.index));
  $("res-range").textContent=t("轮次 ","Rounds ")+frames[0].tick+" – "+frames.at(-1).tick;
}
function roadStats(track,s){
  const d=s.adaptive;
  $("ext-panel").hidden=!d;
  if(!d)return;
  const {rule,rain}=track.options.adaptive;
  const score=x=>Number(x.toPrecision(5));
  const event=d.opened<0?t("未拓路","No extension"):
    "#"+design.village.plan.plots[d.opened].parent+" → #"+d.opened+t("　得分 ","　Score ")+score(d.value);
  $("ext-status").textContent=event+"　"+(rain?t("水文步 ","Water step "):t("水位固定","Fixed water"))+(rain?d.flow.tick:"")+"\n"+
    t("暂停入住 ","Closed ")+d.closed.length+t(" 处　撤离 ","　Evacuated ")+d.evacuated+t(" 户","")+
    "\n"+t("拓路评分　","Lane score　")+rule;
  if(d.engineering?.displaced)$("ext-status").textContent+=t("\n其中通道满载撤离 ","\nDisplaced by capacity ")+d.engineering.displaced;
  const menu=$("ext-events"),events=[];
  for(let i=track.index;i>=0;i--){
    const f=track.frames[i],a=f.adaptive;
    if(a.opened<0&&!a.evacuated)continue;
    const text=t("第 ","Round ")+f.tick+t(" 轮　","　")+(a.opened>=0?"→ #"+a.opened:"")+
      (a.evacuated?t(" 撤离 "," Out ")+a.evacuated:"");
    events.push(new Option(text,String(i)));
  }
  menu.replaceChildren(new Option(t("拓路与撤离","Roads & moves"),"-1"),...events);
  menu.disabled=!events.length;
  const lesson=$("ext-program"),list=$("ext-scores");
  lesson.hidden=!d.candidates.length;
  list.replaceChildren();
  if(lesson.hidden){lesson.removeAttribute("href");return;}
  lesson.href="editor.html"+t("","?lang=en")+"#extension/"+Studio.extension(d);
  const header=document.createElement("div");
  header.textContent=t("格号　通行户数 / 水深 / 满载轮数　得分","Lane　Load / Depth / Streak　Score");
  list.append(header);
  for(const c of d.candidates){
    const b=document.createElement("button");
    b.className=c.id===d.opened?"winner":"";
    for(const val of ["#"+c.id,[c.usage,c.depth,c.pressure].join(" / "),score(c.score)]){
      const span=document.createElement("span");span.textContent=String(val);b.append(span);
    }
    b.onclick=()=>selectTownPlot(c.id);
    list.append(b);
  }
}
$("ext-events").onchange=()=>{
  const pair=occupiedNow(),track=pair[pair.side],i=Number($("ext-events").value);
  if(i<0)return;
  const f=track.frames[i],a=f.adaptive;
  const id=a.closed.find(j=>track.frames[i-1]?.occupied[j])??a.opened;
  stop();window.occStream.seek(f.tick);
  if(id>=0)selectTownPlot(id);
};
let searchView=null;
function spareStats(pair,frame){
  const events=frame.adaptive?.engineering?.diversions;
  const panel=$("spare-panel"),mode=pair[pair.side].options.adaptive?.engineering;
  panel.hidden=!mode?.spare;
  $("spare-program").hidden=!!mode?.strategy;
  if(searchView?.frame!==frame)searchView=null;
  if(panel.hidden)return;
  const count=events?.length??0;
  $("spare-title").textContent=pair.side.toUpperCase()+t("　寻路 ","　Searches ")+count+t(" 次","");
  $("spare-details").hidden=$("spare-toggle").hidden=!count;
  if(!count){
    $("spare-title").textContent=t("本轮无需另找通道","No capacity search this round");
    return;
  }
  if(!searchView){
    const preferred=events.findIndex(e=>e.id===selected&&e.to.length);
    const match=preferred>=0?preferred:events.findIndex(e=>e.id===selected);
    const first=events.findIndex(e=>e.to.length);
    searchView={frame,index:match>=0?match:Math.max(0,first),cursor:null,selected};
  }
  $("spare-event").replaceChildren(...events.map((q,i)=>new Option((i+1)+"　#"+q.id+t("　需 ","　Need ")+q.need+t(" 户","")+(q.blocked>=0?t("　受限 #","　Limit #")+q.blocked:""),String(i))));
  showSearch(pair);
}
function showSearch(pair,focus=selected){
  if(!searchView||searchView.frame!==WorldResidence.current(pair[pair.side]))return;
  const {frame}=searchView;
  if(searchView.selected!==focus){
    searchView.selected=focus;searchView.cursor=null;searchView.trial=undefined;
    const i=frame.adaptive.engineering.diversions.findIndex(q=>q.id===focus);
    if(i>=0)searchView.index=i;
  }
  const {index,trial}=searchView;
  if(!searchView.trace||searchView.trace.index!==index||searchView.trace.trial!==trial){
    searchView.trace={index,trial,...Studio.inspection(design.village.plan,pair[pair.side],index,trial)};
  }
  if(searchView.cursor==="end")searchView.cursor=searchView.trace.steps.length;
  const {cursor}=searchView;
  for(const btn of $("spare-need").children)btn.setAttribute("aria-pressed",String(Number(btn.dataset.need)===(trial??0)));
  const trace=searchView.trace;
  const {steps,from,to,kept,threshold,need}=trace,active=cursor!==null;
  $("spare-event").value=String(index);
  $("spare-program").href="editor.html"+t("","?lang=en")+"#spare/"+trace.key;
  $("spare-toggle").textContent=active?t("返回本轮","End trace"):t("逐步寻路","Trace search");
  $("spare-toggle").setAttribute("aria-pressed",String(active));
  $("spare-controls").hidden=!active;
  const result=to.length?(trial?t("试算 ","Trial "):t("路线 ","Via "))+to.join(" → "):t("未找到余量充足的通道","No route with enough space");
  $("spare-result").textContent=t("原路 ","Original ")+from.join(" → ")+
    (trial?t("　仅试算","　Trial only"):threshold===need?"":t("　改试 ","　Retry for ")+threshold+t(" 户",""))+
    (!active||cursor===steps.length?"\n"+result+(to.length&&steps.at(-1)?.cost!==undefined?t("　代价 ","　Cost ")+Number(steps.at(-1).cost.toFixed(2)):"")+(trial?"":t("　安置 ","　Housed ")+kept):"");
  if(!active)return;
  const step=steps[cursor-1],slider=$("spare-step");
  slider.max=steps.length;slider.value=cursor;
  $("spare-back").disabled=!cursor;$("spare-next").disabled=cursor===steps.length;
  const labels={home:t("住宅","Home"),water:t("积水超限","Flooded"),full:t("余量不足","Too little space"),lane:t("巷道","Lane"),exit:t("出口","Exit")};
  $("spare-status").textContent=cursor+" / "+steps.length+"　"+(step?
    (step.parent>=0?step.parent+" → ":"")+"#"+step.id+"　"+labels[step.state]+
    (step.state==="home"||step.state==="water"?"":t("　余 ","　Free ")+step.free)+(step.cost!==undefined?t("　累计 ","　Cost ")+Number(step.cost.toFixed(2)):""):t("从住宅出发","Start at the home"));
}
function activeSearch(){
  const pair=occupiedNow();
  return pair&&searchView?.frame===WorldResidence.current(pair[pair.side])&&searchView.cursor!==null&&searchView.selected===selected?
    {...searchView.trace,cursor:searchView.cursor}:null;
}
function seekSearch(cursor,index=searchView.index,trial=searchView.trial){
  stop();setEarthBrush("look");
  searchView.trial=cursor===null||index!==searchView.index?undefined:trial??undefined;
  searchView.index=index;
  searchView.cursor=cursor;
  const id=searchView.frame.adaptive.engineering.diversions[index].id;
  searchView.selected=id;
  showSearch(occupiedNow(),id);
  selectTownPlot(id);
  if(cursor!==null&&window.matchMedia("(max-width:900px) and (min-height:680px)").matches)
    $("spare-panel").scrollIntoView({block:"nearest"});
}
for(const btn of $("spare-need").children)btn.onclick=()=>seekSearch("end",searchView.index,Number(btn.dataset.need)||null);
$("spare-event").onchange=()=>seekSearch(searchView.cursor===null?null:0,Number($("spare-event").value));
$("spare-toggle").onclick=()=>seekSearch(searchView.cursor===null?0:null);
$("spare-back").onclick=()=>seekSearch(searchView.cursor-1);
$("spare-next").onclick=()=>seekSearch(searchView.cursor+1);
$("spare-step").oninput=()=>seekSearch($("spare-step").valueAsNumber);
$("spare-log").onclick=()=>{
  const pair=occupiedNow(),track=pair[pair.side],i=searchView.index;
  downloadCsv(Studio.searchLog(design.village.plan,track,i,searchView.trial),"occ-search-"+pair.side+"-"+clock()+"-"+(i+1)+(searchView.trial?"-trial-"+searchView.trial:"")+".csv");
};
function networkOverlay(focus){
  const map=Studio.overlay(design,design.view,focus),trace=activeSearch();
  if(trace&&map.village)map.village.residents.probe=trace;
  return map;
}
const inkIds=["ink-low","ink-mid","ink-high"];
const inkNames={
  traffic:["流量　少 → 多","Traffic · low to high"],
  pressure:["负载　空闲 → 满载","Load · free to full"],
  migration:["迁出 → 不变 → 迁入","Out · steady · in"]
};
function inkStatus(pair){
  const panel=$("strategy-tools");
  panel.hidden=!pair.b.options.adaptive?.engineering;
  if(panel.hidden)return;
  const art=pair.art;
  $("ink-mode").value=art?.mode??"";
  $("ink-settings").hidden=!art;
  for(const [i,id] of inkIds.entries()){
    $(id).hidden=!art;
    if(art)$(id).value=art.colors[i];
  }
  if(art){
    $("ink-label").textContent=t(...inkNames[art.mode])+"　ƒ(x) = "+art.curve;
    if(document.activeElement!==$("ink-curve"))$("ink-curve").value=art.curve;
  }
}
function tint(reset){
  const pair=occupiedNow(),mode=$("ink-mode").value;
  stop();
  try{
    const colors=reset?inks[mode]:inkIds.map(id=>$(id).value);
    const art=mode?WorldTrial.style({mode,colors,curve:reset?"x":$("ink-curve").value.trim()}):null;
    remember();
    if(art)pair.art=art;else delete pair.art;
    if(searchView)searchView.cursor=null;
    $("ink-error").textContent="";
    netStats();paint();
  }catch{
    $("ink-error").textContent=t("请检查色标函数，x 在 0 至 1 之间。","Check your curve for x from 0 to 1.");
  }
}
$("ink-graph").onclick=()=>{
  stop();
  const art=occupiedNow().art;
  occRuleGraph.open({kind:"ink",source:$("ink-curve").value,english,
    title:t(...inkNames[art.mode]),variables:{x:t("归一化值","Normalized")},
    cell:{x:.5,y:0,n:0,t:0,alive:false,env:0},output:t("色标函数","Color curve"),
    resolve:v=>Math.max(0,Math.min(1,v)),
    preview(curve){
      const map=WorldTrial.transform(WorldTrial.style({...art,curve}));
      return t("色标映射　","Color map　")+[0,.25,.5,.75,1].map(x=>x+" → "+Number(map(x).toFixed(3))).join("　");
    },
    commit(curve){
      WorldTrial.style({...art,curve});
      $("ink-curve").value=curve;
      $("ink-error").textContent=t("点“应用”更新色标。","Choose Apply to update the palette.");
    }
  });
};
$("ink-mode").onchange=$("ink-reset").onclick=()=>tint(true);
for(const id of inkIds)$(id).onchange=()=>tint(false);
$("ink-apply").onclick=()=>tint(false);
$("ink-curve").onkeydown=e=>{if(e.key==="Enter")tint(false);};
const raceRecords=new WeakMap();
function strategyB(pair){
  return pair.b.options.adaptive.engineering.strategy??WorldTrial.defaultRule(design.village.plan.plots.length);
}
function svgPart(parent,name,attrs,label){
  const el=document.createElementNS("http://www.w3.org/2000/svg",name);
  for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);
  if(label!==undefined)el.textContent=label;
  parent.append(el);
  return el;
}
const runners=()=>[t("积水绕行","Flood only"),t("余量寻路","Spare capacity"),t("最少步数","Fewest steps"),t("自编方案","Custom")];
function summaryTable(lines){
  return [[t("寻路","Routing"),t("末轮入住","Final housed"),t("累计等候户次","Total waiting"),t("迁入与迁出","Moves"),t("总耗材","Materials")],
    ...lines.map((q,i)=>[runners()[i],q.rows.at(-1)[2],q.wait,q.moves,q.spent])];
}
function paintTable(table,rows,colors=[]){
  table.replaceChildren();
  for(const [i,items] of rows.entries()){
    const tr=table.insertRow();
    for(const value of items){
      const cell=table.ownerDocument.createElement(i?"td":"th");
      tr.append(cell);cell.textContent=value;
    }
    if(colors[i-1])tr.firstChild.style.color=colors[i-1];
  }
}
{
  const box=$("trial-box"),chart=$("trial-chart"),rounds=$("trial-rounds"),status=$("trial-status");
  const colors=["#f59584","#62debc","#a5bfff","#ffd277"];
  let active=null,report;
  function inspectRound(){
    const series=raceRecords.get(occupiedNow()),round=Number($("trial-cursor").value);
    const metric=Number($("trial-metric").value),output=$("trial-values");
    output.textContent=t("第 ","Round ")+round+t(" 轮　","　");
    chart.querySelector("line")?.remove();
    const x=58+619*(round-1)/Math.max(1,series[0].rows.length-1);
    svgPart(chart,"line",{x1:x,x2:x,y1:12,y2:166,stroke:"#d2e5f4",opacity:.6});
    for(const [i,item] of series.entries()){
      const value=document.createElement("span");
      value.textContent=item.rows[round-1][metric]+"　";value.style.color=colors[i];
      value.title=runners()[i];value.setAttribute("aria-label",value.title+" "+value.textContent);
      output.append(value);
    }
  }
  $("trial-cursor").oninput=inspectRound;
  function showRace(reset=true){
    const result=raceRecords.get(occupiedNow());
    chart.toggleAttribute("hidden",!result);
    $("trial-actions").hidden=$("trial-inspect").hidden=!result;
    $("trial-table").replaceChildren();
    chart.replaceChildren();
    if(!result)return;
    $("trial-use").hidden=!result[3].run;
    const metric=Number($("trial-metric").value),count=result[0].rows.length;
    const top=Math.max(1,...result.flatMap(s=>s.rows.map(row=>row[metric])));
    for(const r of [0,0.5,1]){
      const y=159-140*r;
      svgPart(chart,"path",{d:"M58 "+y+"H677",stroke:"#284151"});
      svgPart(chart,"text",{fill:"#bbd2df",x:49,y:y+4,"text-anchor":"end","font-size":12},r*top);
    }
    for(const round of new Set([1,Math.ceil(count/2),count]))
      svgPart(chart,"text",{fill:"#bbd2df",x:58+619*(round-1)/Math.max(1,count-1),y:182,"text-anchor":"middle","font-size":12},round);
    for(const [i,series] of result.entries()){
      const points=series.rows.map((row,j)=>(58+619*j/Math.max(1,count-1)).toFixed(2)+","+(159-140*row[metric]/top).toFixed(2));
      svgPart(chart,"polyline",{points:points.join(" "),fill:"none",stroke:colors[i],"stroke-linejoin":"round","stroke-width":2,"stroke-dasharray":["none","10 3","5 3","2 2"][i]});
      svgPart(chart,"circle",{cx:count===1?58:677,cy:159-140*series.rows.at(-1)[metric]/top,r:3,fill:colors[i]});
    }
    $("trial-cursor").max=count;
    if(reset)$("trial-cursor").value=count;
    inspectRound();
    paintTable($("trial-table"),summaryTable(result),colors);
    status.textContent=count+t(" 轮"," rounds")+(result[3].run?"":t(" · 已存记录，重算后可载入"," · Saved log. Rerun to load."));
  }
  function finish(){
    active=null;
    $("trial-run").disabled=rounds.disabled=false;
    $("trial-stop").hidden=true;
  }
  box.onclose=()=>{finish();report=null;};
  $("trial-close").onclick=()=>box.close();
  $("trial-stop").onclick=()=>{
    finish();showRace();status.textContent=t("已停止，保留原结果。","Stopped. Prior results retained.");
  };
  $("trial-metric").onchange=()=>showRace(false);
  $("trial-open").onclick=()=>{
    stop();
    const rule=strategyB(occupiedNow());
    report=null;$("trial-bar").hidden=$("trial-use").hidden=false;
    $("trial-title").textContent=t("四种策略 · 同一起点","Four policies · same starting conditions");
    $("trial-note").textContent=t("沿用 B 案地形、水文、需求、预算、容量与拓路规则，从第 0 轮分别推演。前三组就近入住。每等候 1 户 1 轮，累计 1 户次。","Replay B from zero with identical terrain, water, demand, budget, capacity and road rule. First three use nearest-first priority. Waiting counts household-rounds.")+
      "\n"+t("自编方案　代价 ","Custom · Cost ")+"1 + weights[id] + ("+rule.cost+")　"+t("优先评分 ","Priority ")+rule.priority;
    status.textContent="";
    rounds.value=raceRecords.get(occupiedNow())?.[0].rows.length??rounds.value;
    showRace();box.showModal();
  };
  $("trial-run").onclick=()=>{
    if(!rounds.reportValidity()||active)return;
    const pair=occupiedNow(),plan=design.village.plan,count=rounds.valueAsNumber;
    const job=active={};
    let lines,done=0;
    rounds.disabled=$("trial-run").disabled=true;
    $("trial-stop").hidden=false;$("trial-actions").hidden=true;
    function batch(){
      if(active!==job||!box.open||pair!==occupiedNow())return;
      try{
        lines??=WorldTrial.start(plan,pair.b,strategyB(pair));
        const start=performance.now();
        do{WorldTrial.step(plan,lines);done++;}while(done<count&&performance.now()-start<18);
        status.textContent=done+" / "+count;
        if(done<count){setTimeout(batch,0);return;}
        raceRecords.set(pair,lines);finish();showRace();
      }catch{
        finish();showRace();
        status.textContent=t("无法计算第 ","Invalid rule at ")+(done+1)+t(" 轮，请检查代价与评分。"," · check cost and priority.");
      }
    }
    batch();
  };
  $("trial-bound").onclick=()=>{
    stop();
    const pair=occupiedNow(),track=pair[pair.side];
    report=WorldAllocation.report(design.village.plan,track,english);
    $("trial-title").textContent=pair.side.toUpperCase()+" · "+clock()+"　"+report.title;
    $("trial-note").textContent=report.summary;
    $("trial-bar").hidden=$("trial-use").hidden=$("trial-inspect").hidden=true;chart.toggleAttribute("hidden",true);
    $("trial-actions").hidden=false;
    paintTable($("trial-table"),report.rows);
    box.showModal();
  };
  $("trial-csv").onclick=()=>report?downloadCsv(report.csv,"occ-allocation-"+clock()+".csv"):
    downloadCsv(WorldTrial.csv(raceRecords.get(occupiedNow())),"occ-comparison.csv");
  $("trial-use").onclick=()=>{
    const pair=occupiedNow(),lines=raceRecords.get(pair);
    const next={a:lines[1].run,b:lines[3].run,source:pair.source,side:"b"};
    raceRecords.set(next,lines);
    setResidents(next);box.close();
  };
}
function residentStats(pair){
  inkStatus(pair);
  const run=pair[pair.side],s=WorldResidence.current(run);
  $("town-clock").textContent=t("入住 · 第 ","Households · ")+s.tick+t(" 轮","");
  const compareRoutes=pair.a.options.adaptive?.engineering?.spare||pair.b.options.adaptive?.engineering?.spare;
  $("res-panel").dataset.spare=String(!!compareRoutes);
  for(const k of ["a","b"]){
    const f=WorldResidence.current(pair[k]),b=$("res-"+k),opts=pair[k].options;
    b.setAttribute("aria-pressed",String(pair.side===k));
    const routeChoice=opts.adaptive?.engineering?.strategy?t("编程寻路","Weighted"):opts.adaptive?.engineering?.spare?t("余量寻路","Spare"):opts.adaptive?.engineering?.detour?t("积水绕行","Flood only"):t("原路","Original");
    b.querySelector("span").textContent=k.toUpperCase()+"　"+(compareRoutes?routeChoice:planName(opts.policy));
    b.querySelector("b").textContent=f.served+" / "+f.demand;
    b.querySelector("small").textContent=(compareRoutes&&pair.a.options.policy!==pair.b.options.policy?planName(opts.policy)+" · ":"")+t("等候 ","Waiting ")+f.waiting+
      (f.adaptive?t(" · 拓路 "," · New exits ")+f.adaptive.roads.length:t(" · 耗材 "," · Used ")+f.spent);
  }
  $("counts").textContent=pair.side.toUpperCase()+t("　入住 ","　Housed ")+s.served+t("　空层 ","　Vacant ")+s.vacant;
  $("res-totals").textContent=pair.side.toUpperCase()+t("　迁入 ","　In ")+s.arrived+t("　迁出 ","　Out ")+s.left+
    t("　新建 ","　Built ")+s.built+t("　退层 ","　Retired ")+s.retired+"\n"+
    t("楼栋 ","Buildings ")+s.houses+t("　总层数 ","　Floors ")+s.floors+t("　空层 ","　Vacant ")+s.vacant+
    t("　耗材 ","　Used ")+s.spent+"/"+run.options.budget;
  const {lots,first}=Studio.differences(pair);
  const menu=$("res-lot");
  $("res-first").hidden=first===undefined;
  $("res-first").textContent=t("最早差异 · ","First in range · ")+(first??"");
  $("res-first").disabled=first===undefined;
  const a=WorldResidence.current(pair.a),b=WorldResidence.current(pair.b);
  const summary=(f,i)=>f.occupied[i]+"/"+f.heights[i];
  menu.replaceChildren(new Option(t("差异住宅　","Different lots　")+lots.length,"-1"),...lots.map(i=>
    new Option("#"+i+"　"+summary(a,i)+" ↔ "+summary(b,i),String(i))));
  menu.disabled=!lots.length;
  $("res-program").href="editor.html"+t("","?lang=en")+"#residents/"+Studio.balance(run);
  spareStats(pair,s);earthStats(pair);roadStats(run,s);
  if(earthInput())routeLegend();
  residentChart(pair);
}
function inspectResidents(v,pair){
  const id=selected,p=v.plan.plots[id],track=pair[pair.side],s=WorldResidence.current(track),cap=track.options.capacity;
  $("town-house").value=p?.kind==="house"?String(id):"-1";
  const diff=$("res-lot");
  diff.value=String(id);
  if(diff.selectedIndex<0)diff.value="-1";
  if(!p)return v.plan.rounds?t("点选住宅或巷道，比较两案。","Select a home or lane to compare plans."):t("暂无可建地块。请检查站点和通道。","No plots. Check the sites and paths.");
  if(p.kind==="house"){
    const path=WorldResidence.path(v.plan,s,id),blocked=path.slice(1).find(j=>s.load[j]===cap);
    const line=k=>{
      const f=WorldResidence.current(pair[k]);
      const route=WorldResidence.path(v.plan,f,id),d=f.adaptive;
      const wet=d&&route.find(j=>d.flow.water[j]>v.plan.options.water);
      const info=d?"　"+route.join(" → ")+(wet===undefined?"":t("　水深超限 ","　Closed at ")+"#"+wet+" ("+d.flow.water[wet]+" > "+v.plan.options.water+")")+"\n":"";
      return k.toUpperCase()+info+t("　入住 ","　Housed ")+f.occupied[id]+" / "+f.heights[id]+
        t("　评分 ","　Score ")+(f.tick?Number(f.score[id].toPrecision(5)):"—");
    };
    return (s.adaptive?"#"+id:path.join(" → "))+t("　限高 ","　Cap ")+p.limit+"\n"+line("a")+"\n"+line("b")+"\n"+
      (s.adaptive?.closed.includes(id)?t("暂停入住","Closed"):blocked===undefined?t("通道有余量","Space on route"):"#"+blocked+t(" 通道已满"," at capacity"))+
      t(" · 空置计时 "," · Idle ")+s.idle[id]+t(" · 加分 "," · Weight ")+(track.options.bonus[id]??0);
  }
  if(p.root>=0){
    const used=k=>WorldResidence.current(pair[k]).load[id];
    const d=s.adaptive;
    return "#"+id+(d?.roads.includes(id)?t("　新增出口","　New exit"):p.kind==="lane"?t("　支巷","　Lane"):t("　出口","　Exit"))+
      "　A "+used("a")+"/"+cap+"　B "+used("b")+"/"+cap+
      (d?"\n"+pair.side.toUpperCase()+t("　水深 ","　Depth ")+d.flow.water[id]+
        t("　连续满载且有等候 ","　Full with queue ")+d.streak[id]+t(" 轮"," rounds"):"");
  }
  return "#"+id+"　"+plotDescription(v,p,id,v.plan.rounds);
}
function runResidents(tick){
  const v=design.village;
  try{Studio.advance(v.plan,v.pair,tick);}
  catch{
    stop();$("res-error").textContent=t("无法推演这一轮。请检查评分式是否出现除以零或非有限数。","Cannot advance. Check for division by zero or a non-finite score.");
    return false;
  }
  $("res-error").textContent="";
  netStats();paint();
  if(tick!==undefined)window.occStream.restoreCount?.(String(clock()));
  return true;
}
function setResidents(pair){
  stop();remember();
  if(pair){
    if(!pair.art&&pair.b.options.adaptive?.engineering&&design.village.pair?.art)pair.art=design.village.pair.art;
    design.village.pair=pair;
  }
  else delete design.village.pair;
  $("examples").value="custom";
  redrawTown();
}
$("res-toggle").onclick=()=>{
  const v=design.village;
  setResidents(v.pair?null:Studio.compare(v.plan,WorldResidence.defaults(),"compact"));
};
for(const k of ["a","b"])$("res-"+k).onclick=()=>{
  const pair=occupiedNow();
  if(!pair)return;
  setEarthBrush("look");pair.side=k;netStats();paint();
};
$("res-panel-rules").ontoggle=()=>{if($("res-panel-rules").open)stop();};
function applyResidents(clear){
  stop();
  const pair=occupiedNow();
  try{
    const options=resOptions();
    if(clear)options.bonus=[];
    setResidents(Studio.compare(design.village.plan,options,$("res-rule-b").value,pair.side,clear?"":pair.source,$("ext-b").value.trim(),worksFor("b")));
  }catch{
    $("res-error").textContent=t("请检查评分式和整数范围。需求 1 至 24 项，需求及建材 0 至 1587，容量 1 至 1587。","Check the score and limits. Enter 1–24 demands. Demand and materials 0–1587, capacity 1–1587.");
  }
}
$("res-apply").onclick=()=>applyResidents(false);
$("res-clear").onclick=()=>applyResidents(true);
$("res-lot").onchange=()=>selectTownPlot(Number($("res-lot").value));
$("res-first").onclick=()=>{
  const first=Studio.differences(occupiedNow()).first;
  if(first===undefined)return;
  stop();window.occStream.seek(first);
  selectTownPlot(Studio.differences(occupiedNow()).lots[0]);
};
$("res-table").onclick=()=>downloadCsv(Studio.series(occupiedNow()),"occ-residents-"+run.setup.seed+".csv");
let townReference=null;
function compareTown(){
  const ref=townReference;
  $("town-pin").textContent=ref?t("结束对照","Clear comparison"):t("留作对照","Compare plans");
  $("town-pin").setAttribute("aria-pressed",String(!!ref));
  $("town-diff").hidden=!ref;
  if(!ref)return;
  const {old,now,changes}=WorldSettlement.compare(ref.plan,design.village.plan);
  $("town-change").textContent=t("建成后 · 住宅 ","At completion · Homes ")+old.houses+" → "+now.houses+
    t("　总层数 ","　Floors ")+old.floors+" → "+now.floors;
  const menu=$("town-changes");
  menu.replaceChildren(new Option(t("住宅或通道变化　","Changed houses or routes　")+changes.length,"-1"),
    ...changes.map(({id,a,b})=>new Option("#"+id+"　"+(a===b?t("通道改线","Rerouted"):
      t("层数 ","Floors ")+a+" → "+b),String(id))));
  menu.disabled=!changes.length;
}
function selectTownPlot(id){
  stop();selected=id;hover=-1;design.brush="look";
  netLabels();inspectDesign();paint();
}
$("town-pin").onclick=()=>{
  stop();
  townReference=townReference?null:{plan:design.village.plan,map:JSON.stringify(run.setup)};
  compareTown();inspectTown();
};
$("town-changes").onchange=()=>selectTownPlot(Number($("town-changes").value));
function syncTown(){
  syncResidents();compareTown();
  const {plan:{options,plots}}=design.village;
  for(const key of ["depth","floors","water"])$("town-"+key).value=options[key];
  $("town-trees").checked=options.trees;
  const entries=plots.flatMap((p,i)=>p.kind==="house"?[new Option("#"+i+"　"+t("距路 ","Steps ")+p.distance+"　"+t("限高 ","Cap ")+p.limit,String(i))]:[]);
  $("town-house").replaceChildren(new Option(t("选择住宅 · 追溯通道","Choose a house · Trace path"),"-1"),...entries);
  $("town-house").disabled=!entries.length;
}
function inspectTown(){
  if(occupiedNow()){
    if(searchView&&searchView.selected!==selected){
      showSearch(occupiedNow());
      routeLegend();
    }
    earthCell(occupiedNow());
    $("town-why").textContent=inspectResidents(design.village,occupiedNow());
    return;
  }
  const v=design.village,{plan:{plots,rounds},state:{heights,round}}=v;
  const p=plots[selected],id=p?.kind==="house"?selected:plots.findIndex((x,i)=>x.kind==="house"&&heights[i]>0);
  const example=selected>=0&&p?.kind!=="house"?-1:id<0?plots.findIndex(x=>x.kind==="house"):id;
  if(townReference){
    const menu=$("town-changes");
    menu.value=String(selected);
    if(menu.selectedIndex<0)menu.value="-1";
    const old=townReference.plan,entry=old.plots[selected];
    $("town-previous").textContent=menu.value==="-1"?"":(entry.limit?
      t("原通道　","Previous　")+WorldSettlement.path(old,selected).join(" → "):t("原方案此处没有住宅","No previous house"))+
      t(" · 水深 "," · Water ")+entry.water+" → "+p.water;
  }
  $("town-house").value=p?.kind==="house"?String(selected):"-1";
  const link=$("town-program");
  link.hidden=example<0;
  if(example<0)link.removeAttribute("href");
  else{
    link.href="editor.html"+t("","?lang=en")+"#frontage/"+Studio.lesson(v,example);
    link.textContent=t("编辑并复算通道 #","Edit & run path #")+example+" ↗";
  }
  let report;
  if(!p){
    report=!rounds?t("暂无可建地块。试试设站或调整建房条件。","No building plots. Place a site or change the limits."):
      t("点选地块，查看用途和通往主路的路径。","Select a cell to inspect its use and path to the road.");
  }else if(p.kind==="house"){
    const reasons=[];
    if(p.distance>=3)reasons.push(t("距路 ≥ 3","distance ≥ 3"));
    if(p.rise>16)reasons.push(t("高差 > 16","rise > 16"));
    if(p.water>=4)reasons.push(t("水深 ≥ 4","water ≥ 4"));
    report=WorldSettlement.path(v.plan,selected).join(" → ")+t("　距路 ","　Steps ")+p.distance+"\n"+
      t("水深 ","Water ")+p.water+t(" · 入口高差 "," · Rise ")+p.rise+t(" · 起建轮 "," · Starts ")+p.first+"\n"+
      t("当前 ","Now ")+heights[selected]+t(" 层 · 限高 "," · Cap ")+p.limit+
      (reasons.length?"\n"+t("逐项减一层　","−1 each　")+reasons.join(" · "):"");
  }else report="#"+selected+"　"+plotDescription(v,p,selected,round);
  $("town-why").textContent=report;
}
function plotDescription(v,p,id,round){
  switch(p.kind){
    case "sea":return t("海面，留作水域。","Sea · Reserved for water.");
    case "site":return t("站点，通道在此接入。","Station · Access point.");
    case "road":return p.root<0?t("原路未接入，保留路面。","Disconnected road · Reserved."):t("主路 · 水深 ","Road · Water ")+p.water;
    case "lane":return (round<p.first?t("预留巷道","Reserved lane"):t("支巷已开通","Open lane"))+
      t(" · 第 "," · Round ")+p.first+t(" 轮","")+"\n"+WorldSettlement.path(v.plan,id).join(" → ");
    case "blocked":return t("禁行区，不开巷、不建房。","Blocked · No lanes or houses.");
    case "water":return t("水深 ","Water ")+p.water+t("，超过允许水深 "," exceeds ")+v.plan.options.water;
    case "tree":return t("保留乔木，地块留空。","Protected tree · Reserved.");
    default:return t("在 ","No road access within ")+v.plan.options.depth+t(" 步内无法沿可用地块通往主路或站点。"," steps.");
  }
}
function townStats(){
  if(occupiedNow())return residentStats(occupiedNow());
  const {plan,state}=design.village;
  $("town-clock").textContent=t("营建 ","Round ")+state.round+" / "+plan.rounds;
  $("town-houses").textContent=state.houses;
  $("town-levels").textContent=state.floors;
  $("town-lanes").textContent=state.lanes.length;
  $("town-new").textContent=state.changed.length;
  $("town-end").disabled=state.round===plan.rounds;
  $("counts").textContent=t("住宅 ","Houses ")+state.houses+t("　总层数 ","　Floors ")+state.floors;
}
function townSeek(round,restore=false){
  const v=design.village;
  if(!Number.isInteger(round)||round<0||round>v.plan.rounds)return false;
  v.state=WorldSettlement.replay(v.plan,round);
  if(restore)window.occStream.restoreCount?.(String(round));
  netStats();paint();return true;
}
function redrawTown(){
  streamMode();syncDesign();viewLabels();render();window.occStream.restoreCount(String(clock()));
}
function toggleTown(){
  stop();remember();
  const v=design.village;
  if(!v)Studio.develop(design,WorldSettlement.defaults());
  else v.active=!v.active;
  if(growing()){
    design.brush="look";
    if(design.view==="graph")design.view="plan";
  }
  hover=-1;$("examples").value="custom";
  redrawTown();
}
$("town-toggle").onclick=toggleTown;
$("town-end").onclick=()=>{stop();townSeek(design.village.plan.rounds,true);};
$("town-house").onchange=()=>selectTownPlot(Number($("town-house").value));
for(const key of ["depth","floors","water","trees"]){
  const input=$("town-"+key);
  input.onchange=()=>{
    const v=design.village;
    if(!input.checkValidity()){input.value=v.plan.options[key];$("town-why").textContent=t("水深请输入 0 至 30 的整数。","Enter a whole depth from 0 to 30.");return;}
    const value=key==="trees"?input.checked:Number(input.value);
    if(v.plan.options[key]===value)return;
    stop();remember();
    Studio.develop(design,{...v.plan.options,[key]:value});
    $("examples").value="custom";
    redrawTown();
  };
}
$("town-water").onkeydown=e=>{if(e.key==="Enter"){e.preventDefault();e.target.blur();}};
$("town-csv").onclick=()=>{
  const pair=occupiedNow(),plan=design.village.plan;
  const csv=pair?WorldResidence.csv(plan,pair[pair.side]):WorldSettlement.csv(run,plan,clock());
  downloadCsv(csv,"occ-town-"+run.setup.seed+(pair?"-"+pair.side+"-"+clock():"")+".csv");
};
