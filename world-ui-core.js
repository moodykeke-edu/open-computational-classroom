"use strict";
const $=id=>document.getElementById(id);
let english=new URLSearchParams(location.search).get("lang")==="en";
const t=(zh,en)=>english?en:zh;
const labels=[["水面","Water"],["草地","Grass"],["树林","Grove"],["道路","Path"],["一层","1 floor"],["二层","2 floors"],["三层","3 floors"]];
const tools=[
  ["look","观察","Inspect"],["stack","加层","Build","#f89468"],["down","减层","Unstack"],
  ["path","道路","Path","#f1cf8d"],["grove","树林","Grove","#74b878"],["water","水面","Water","#65ccda"],
  ["raise","升地","Raise"],["lower","降地","Lower"],["free","解锁","Release"]
];
const studyLabels={1:["背景","Background"],3:["青色","Teal"],4:["橙色","Orange"],5:["紫色","Violet"]};
const tileName=tile=>tile<0?t("待定","Open"):t(...(run.setup.study?studyLabels[tile]:labels[tile]));
const maskName=mask=>labels.map((_,i)=>mask&(1<<i)?tileName(i):"").filter(Boolean).join(" · ")||"∅";
const surface=$("world-canvas"),display=WorldView.create(surface);
const stages=["algorithm","tiles","height","landscape","town"];
const baseCamera=()=>({materials:WorldView.materials(),yaw:-22,tilt:48,zoom:1,dx:0,dy:0,layer:"town",finish:"coast",auto:false});
const primerCamera=()=>({...baseCamera(),yaw:0,auto:true,layer:"algorithm"});
const colors=WorldView.palette;
const fallback={visible:false,color:"#234652",width:1,opacity:.45,background:"#0d1b29",primary:"#7dd6af",secondary:"#6ebacf",accent:"#ed906a"};
let camera=primerCamera(),tool="look",scope=2,selected=-1,hover=-1;
let run=World.generate(World.preset("primer")),cursor=0,masks=run.domains.slice();
let lastChoice=run.solution.events.findLastIndex(e=>e.kind==="select")+1;
const past=[],future=[];
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function stop(){window.occStream.pause?.();}
function clearNote(){$("notice").textContent="";}
function warn(zh,en){$("notice").textContent=t(zh,en);}
const defaultProbe=panel=>({pane:panel,stops:[],cell:-1,pause:false});
let probe=defaultProbe("algorithm");
const pane=id=>probe.pane===id;
const patterns={
  reduce:["传播","Reduce","D[v] ← D[v] ∩ N(D[u])","D[v] ← D[v] ∩ N(D[u])"],
  conflict:["冲突","Conflict","D[v] = ∅ → 冲突","D[v] = ∅ → conflict"],
  backtrack:["回退","Backtrack","D[v] ← 恢复上次状态","D[v] ← restore(v)"],
  select:["选定","Select","D[v] ← 取值(剩余[v])","D[v] ← draw(untried[v])"]
};
const caption=kind=>t(patterns[kind][0],patterns[kind][1]);
let river=null,waterTour=false,pausePlants=false;
$("eco-stop").onchange=()=>{pausePlants=!!river?.eco&&$("eco-stop").checked;};
const flowFrame=()=>River.current(river);
const ecoMode=()=>pane("eco")&&!!river?.eco;
const ecoFrame=()=>river.eco.frames[river.index];
const stageLabels=[["裸地","Bare"],["幼苗","Shoot"],["草甸","Grass"],["灌木","Shrub"],["乔木","Tree"]];
const stageName=n=>t(...stageLabels[n]);
const tones=["#c69c79","#dfed93","#89c565","#39a479","#5e9990"];
const plantable=()=>run.solution.domains.findIndex((_,id)=>River.land(run,id));
const ecoCell=()=>selected>=0?selected:ecoFrame().options.source>=0?ecoFrame().options.source:
  run.solution.domains.includes(4)?run.solution.domains.indexOf(4):plantable();
const ecoDefault=()=>({source:River.seedSource(run),spread:85,shade:12,competition:true});
let design=null;
const networking=()=>pane("network")&&!!design;
const sameFrame=work=>work?.frame===flowFrame()&&work.eco===(river.eco?ecoFrame():null);
function updatedDesign(){
  if(sameFrame(design))return design;
  const next=Studio.make(run,river,design?.result.options??Studio.defaults(run),design?.view,design?.brush,design?.rules,design?.title,undefined,design?.source);
  if(design?.village){
    if(design.index!==design.result.events.length)Studio.seek(next,Math.min(design.index,next.result.events.length));
    Studio.replan(design,next);
  }
  return next;
}
let journey=null,placing="";
const routing=()=>pane("route")&&!!journey;
const growing=()=>networking()&&design.village?.active;
const occupiedNow=()=>growing()?design.village.pair:null;
// Explicit Stage Registry (ordered from highest-layer coupled stage down to base WFC solver)
const stageRegistry=[
  {active:occupiedNow,usesWater:true,tick:()=>WorldResidence.current(occupiedNow().a).tick},
  {active:growing,usesWater:true,tick:()=>design.village.state.round},
  {active:networking,usesWater:true,tick:()=>design.index},
  {active:routing,usesWater:true,tick:()=>journey.index},
  {active:ecoMode,usesWater:true,tick:()=>flowFrame().tick},
  {active:()=>river!==null&&pane("flow"),usesWater:true,tick:()=>flowFrame().tick},
  {active:()=>true,usesWater:false,tick:()=>cursor}
];
const activeStage=()=>stageRegistry.find(s=>s.active());
const waterMode=()=>river!==null&&activeStage().usesWater;
const clock=()=>activeStage().tick();
function waterView(work=design){
  if(!waterMode())return null;
  const pair=networking()&&work?.village?.active&&work.village.pair;
  const frame=(pair&&WorldResidence.current(pair[pair.side]).adaptive?.flow)||flowFrame();
  if(networking()||routing()||ecoMode()){
    if(!river.eco)return {frame,view:"delta"};
    return {frame,eco:ecoFrame(),view:ecoMode()?river.eco.view:"forest",season:river.eco.season};
  }
  return {frame,view:river.view};
}
function routeView(){
  if(!routing())return null;
  const {view,current,open,closed,path,done,result:{options:{start,goal},passable}}=journey;
  return {view,start,goal,passable,current,open,closed,path,done};
}
const ecoLegends={
  growth:["0 裸地　1 幼苗　2 草甸　3 灌木　4 乔木","0 Bare　1 Shoot　2 Grass　3 Shrub　4 Tree"],
  fitness:["适宜度　0 深紫　50 青绿　100 浅黄","Suitability　0 purple　50 teal　100 gold"],
  forest:["四季只改变画面 · 植被与水流同步推演","Season changes the artwork only · Vegetation follows water"]
};
function ecoLabels(){
  const active=ecoMode();
  $("eco-stop").checked=pausePlants;
  for(const id of ["eco-views","eco-tour","eco-compare","eco-png"])$(id).hidden=!active;
  const art=active&&river.eco.view==="forest";
  $("eco-seasons").hidden=!art;
  if(!active)return;
  $("pitch").disabled=!art;$("swatches").hidden=!art;
  $("water-key").textContent=t(...ecoLegends[river.eco.view]);
  $("eco-tour").setAttribute("aria-pressed",String(waterTour));
  $("eco-tour").textContent=waterTour?t("固定此视图","Hold view"):t("分阶段播放","Play stages");
  for(const b of document.querySelectorAll("[data-eco]"))b.setAttribute("aria-pressed",String(b.dataset.eco===river.eco.view));
  for(const b of document.querySelectorAll("[data-season]"))b.setAttribute("aria-pressed",String(b.dataset.season===river.eco.season));
}
function ecoLayer(view){
  if(view==="forest"&&camera.yaw===0)camera.yaw=-28;
  if(view!=="forest"&&[-28,-22].includes(camera.yaw))camera.yaw=0;
  river.eco.view=view;
  viewLabels();
}
for(const b of document.querySelectorAll("[data-eco]"))b.onclick=()=>{
  waterTour=false;ecoLayer(b.dataset.eco);paint();
};
for(const b of document.querySelectorAll("[data-season]"))b.onclick=()=>{
  river.eco.season=b.dataset.season;viewLabels();paint();
};
function readPlants(){
  if(!$("seed-cell").checkValidity())throw new Error("Invalid source");
  return {source:$("seed-mode").value==="groves"?-1:Number($("seed-cell").value),
    spread:Number($("spread").value),shade:Number($("shade").value),competition:$("compete").checked};
}
function draftPlants(){
  clearNote();
  $("seed-cell").parentElement.hidden=$("seed-cell").disabled=$("seed-mode").value==="groves";
  for(const id of ["spread","shade"])$(id+"-value").textContent=$(id).value+"%";
  let changed=true;
  const options=ecoFrame().options;
  try{changed=Object.entries(readPlants()).some(([k,v])=>v!==options[k]);}catch{changed=true;}
  $("eco-apply").disabled=!changed;
  $("eco-add").disabled=$("eco-tour").disabled=$("eco-compare").disabled=changed;
  $("eco-note").textContent=changed?t("条件待应用。单步仍按原条件运行。","Pending changes. Step uses the current settings."):"";
}
function syncPlants(){
  if(!river?.eco)return;
  const {source,shade,spread,competition}=ecoFrame().options;
  $("seed-cell").max=run.levels.length-1;
  $("seed-cell").value=source<0?plantable():source;
  $("seed-mode").value=source<0?"groves":"single";
  $("seed-mode").options[1].disabled=!run.solution.domains.includes(4)&&source!==-1;
  $("shade").value=shade;$("spread").value=spread;$("compete").checked=competition;
  draftPlants();
}
function regrow(options=flowFrame().options,steps=0,plants=river.eco?ecoFrame().options:null,view=river.view){
  const next=River.start(run,options,view,steps);
  return plants?River.plant(run,next,plants,river.eco.view,river.eco.season):next;
}
for(const input of $("eco-settings").querySelectorAll("input,select"))input.oninput=draftPlants;
$("plant-here").onclick=()=>{
  if(selected<0||!River.land(run,selected))return warn("请点选草地或树林。","Select grassland or a grove.");
  $("seed-mode").value="single";$("seed-cell").value=selected;draftPlants();
};
$("eco-apply").onclick=()=>{
  let next;
  try{next=regrow(flowFrame().options,0,readPlants());}
  catch{return warn("种源须设在草地或树林。","Choose a grassland or grove for the source.");}
  setRiver(next);
};
$("eco-add").onclick=()=>$("rain-advance").click();
$("eco-rain").onclick=()=>document.querySelector("#sections [data-pane=flow]").click();
$("eco-png").onclick=()=>$("occ-art-png").click();
$("eco-data").onclick=()=>downloadCsv(WorldEco.csv(run,flowFrame(),ecoFrame()),"occ-vegetation-"+flowFrame().tick+".csv");
$("eco-tour").onclick=()=>{
  stop();
  if(waterTour){waterTour=false;viewLabels();return;}
  const name=$("examples").value;
  setRiver(regrow());
  $("examples").value=name;
  waterTour=true;camera.yaw=0;ecoLayer("growth");paint();$("occ-run").click();
};
function ecoStats(){
  const {frames,index,eco}=river;
  const {tick,options}=flowFrame();
  if(waterTour){
    const view=tick<6?"growth":tick<12?"fitness":"forest";
    if(tick>=24){waterTour=false;stop();}
    if(eco.view!==view||!waterTour)ecoLayer(view);
  }
  const rain=options.source<0?t("全陆地","All land"):"#"+options.source;
  const period=options.duration?t("共 ","for ")+options.duration+t(" 步"," steps"):t("持续","ongoing");
  $("eco-weather").textContent=rain+" · "+options.rain+t(" 单位/步 · "," / step · ")+period;
  $("eco-tick").textContent=t("第 ","Step ")+tick+t(" 步","")+
    (options.duration&&tick>=options.duration?t(" · 雨停"," · Dry"):t(" · 降雨"," · Rain"));
  const counts=River.census(run,ecoFrame()),area=counts.reduce((s,n)=>s+n,0),living=area-counts[0];
  $("cover").textContent=living+" / "+area+"　"+(100*living/area).toFixed(1)+"%";
  $("counts").textContent=t("植被 ","Cover ")+living+"　"+t("乔木 ","Trees ")+counts[4];
  $("eco-pop").innerHTML=counts.map((n,i)=>`<span style="--tone:${tones[i]}">${stageName(i)}<b>${n}</b></span>`).join("");
  const values=eco.frames.map(f=>River.census(run,f));
  const x=i=>4+272*i/Math.max(1,values.length-1);
  const line=(tree,color)=>{
    const p=values.map((c,i)=>[x(i),58-52*(tree?c[4]:area-c[0])/area].join(",")).join(" ");
    return `<polyline stroke="${color}" stroke-width="1.8" fill="none" points="${p}"/>`;
  };
  $("eco-trend").innerHTML=`<path d="M4 6H276M4 32H276M4 58H276" stroke="#263c51"/>
    ${line(false,"#99de94")}${line(true,"#f2bd76")}<path d="M${x(index)} 3V61" stroke="#bdd4e7"/>
    <circle cx="${x(index)}" cy="${58-52*living/area}" r="3" fill="#99de94"/>`;
  $("eco-range").textContent=frames[0].tick+"–"+frames.at(-1).tick+t(" 步 · 绿为植被，金为乔木"," · Cover in green, trees in gold");
}
function previousStage(id){
  const {eco,index}=river;
  const cells=eco.frames;
  for(let i=index-1;i>=0;i--){
    if(i>0&&cells[i].stage[id]!==cells[i-1].stage[id])return i;
    if(!i&&cells[0].stage[id]!==cells[index].stage[id])return 0;
  }
  return -1;
}
function inspectPlants(){
  const i=ecoCell(),e=ecoFrame(),at=hover<0?i:hover,ok=River.land(run,i);
  $("cursor-info").textContent=hover<0?"":"#"+at+" · "+(River.land(run,at)?stageName(e.stage[at])+t(" · 适宜度 "," · Fitness ")+e.fitness[at]:tileName(World.tile(run.solution.domains[at])));
  $("eco-at").textContent="#"+i+" · "+(ok?stageName(e.stage[i]):tileName(World.tile(run.solution.domains[i])));
  $("eco-local").textContent=ok?t("阶段龄 ","Age ")+e.age[i]+t("　湿度 ","　Moisture ")+e.moisture[i]+t("　适宜度 ","　Fitness ")+e.fitness[i]:
    t("水面、道路和建筑不参与演替。","Water, paths and buildings are excluded.");
  $("eco-editor").hidden=$("eco-next").hidden=!ok;
  $("eco-stop").disabled=!ok;
  $("eco-back").disabled=!ok||previousStage(i)<0;
  $("eco-forward").disabled=!ok;
  if(!ok)return;
  const {info:v,key}=River.predictPlant(run,river,i);
  $("eco-editor").href="editor.html"+t("","?lang=en")+"#eco/"+key;
  if(!$("eco-next").open)return;
  const why={dry:["干旱","Dry"],wet:["积水过多","Waterlogged"],stress:["适宜度偏低","Low suitability"],seed:["萌发","Germination"],grow:["晋级","Growth"],stay:["维持","Stable"]};
  $("eco-compute").textContent=t("雨量 ","Rain ")+v.rain+t("　水深 ","　Depth ")+v.water+t("　最大高差 ","　Relief ")+v.slope+"\n"+
    t("种源邻格 ","Seed neighbors ")+v.seeds+t("　竞争扣分 ","　Penalty ")+v.penalty+"\n"+
    t("湿度 ","Moisture ")+v.moisture+t("　适宜度 ","　Fitness ")+v.fitness+"\n"+
    (v.before===0?t("萌发机会 ","Chance ")+v.chance+t("%　抽样 ","%　Draw ")+v.draw+"\n":"")+
    stageName(v.before)+" → "+stageName(v.after)+" · "+t(...why[v.rule]);
}
$("eco-next").ontoggle=()=>{if(ecoMode())inspectPlants();};
$("eco-back").onclick=()=>{
  const i=previousStage(ecoCell());
  if(i>=0){stop();window.occStream.seek(river.frames[i].tick);}
};
$("eco-forward").onclick=()=>{
  stop();clearNote();waterTour=false;
  const id=ecoCell(),before=ecoFrame().stage[id];
  for(let i=0;i<River.spanLimit;i++){
    if(!addRain()||ecoFrame().stage[id]!==before)break;
    if(i+1===River.spanLimit)warn("已推演 96 步，该格阶段未变。","No stage change within the next 96 steps.");
  }
  window.occStream.restoreCount(String(flowFrame().tick));viewLabels();render();
};
function templates(){
  const n=run.setup.size,m=Math.floor(n/2),d=Math.max(2,m-1);
  return {
    lines:{sites:"x % "+d+" = 1 && y % "+d+" = 1",preferred:"x = y",blocked:""},
    ring:{sites:"abs(x-"+m+") + abs(y-"+m+") = "+d+" && (x = "+m+" || y = "+m+")",
      preferred:"abs(x-"+m+") + abs(y-"+m+") = "+d,blocked:"x = "+m+" && y = "+m},
    waves:{sites:"x % 2 = 0 && y = floor("+m+" + 2 * sin(x))",preferred:"abs(y-"+m+" - 2 * sin(x)) <= 1",blocked:""}
  };
}
const planName=key=>t(...policies[key]);
