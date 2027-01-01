"use strict";
function buildProgram(){
  $("program-lines").replaceChildren();
  World.kinds.forEach((kind,i)=>{
    const button=document.createElement("button"),number=document.createElement("span");
    button.id="stop-"+kind;
    number.textContent="0"+(i+1);
    button.title=t("断点 · ","Break on ")+caption(kind);
    button.setAttribute("aria-label",button.title);
    button.append(number,t(patterns[kind][2],patterns[kind][3]));
    button.onclick=()=>{
      stop();
      if(probe.stops.includes(kind))probe.stops=probe.stops.filter(item=>item!==kind);
      else probe.stops.push(kind);
      debugView();
    };
    $("program-lines").append(button);
  });
}
function requirePane(id,water,route,network){
  if(id==="flow"&&!water)throw new Error("Missing water timeline");
  if(id==="eco"&&!water?.eco)throw new Error("Invalid vegetation session");
  if(id==="route"&&(!water||!route))throw new Error("Missing route data");
  if(id==="network"&&(!water||!network))throw new Error("Missing network data");
}
const briefQuestions={
  primer:["5 号格选定树林后，12 号格最多还能建几层？","When plot 5 is a grove, how tall can a house on plot 12 be?"],
  river:["山巅落下一滴雨，24 号格的水会沿哪几条边流走？","Rain falls on the ridge: which edges carry water out of cell 24?"],
  basin:["雨停之后，还有多少水留在六角梯田里？","After rain stops, how much water remains in the hex terraces?"],
  estuary:["对照冲淤和画作，河湾暮色中哪些河道仍有水流？","Comparing relief change and artwork, which river channels still flow?"],
  seedling:["一粒种子落下，哪块地会最先长出幼苗？","Starting from one seed, which plot sprouts the first seedling?"],
  meadow:["停雨以后，山地草甸哪一片最先退化？","When rain stops, which upland meadow recedes first?"],
  woodland:["改变树冠配色会影响生态演替结果吗？","Does changing the canopy color alter ecological succession?"],
  hops:["翻山还是绕行：步数最少的路线，代价也最低吗？","Over or around: does the fewest steps always mean the lowest cost?"],
  ford:["雨后积水出现，会让你改选另一条路吗？","Can pooled water after rain change the lowest-cost route?"],
  trail:["观察山海地形，现有道路能连通两座地点吗？","On the island terrain, can the roads connect both sites?"],
  knots:["五站连一网，加入哪条边会形成环？","Connecting five stations: which edge creates a cycle?"],
  strait:["架桥跨越海峡，最多能连通几座岛？","Bridging the strait: how many islands can the network connect?"],
  beacons:["规划灯塔群岛，共用一段路能节省多少代价？","In Beacon islands, how much cost can shared road segments save?"],
  slate:["用坐标、画笔和代价，亲手设计一张岛屿路网。","Design your own island road network with coordinates, brushes and costs."],
  courtyard:["给每座住宅留一条通往主路的巷子，哪些地块能建房？","Give every house a lane to a main road — which plots become buildable?"],
  hilltown:["山坡上的两座房子，为什么允许的层高不同？","Why do two houses on the hillside allow different heights?"],
  tideway:["雨后水位上升，潮湾新镇哪些地块还能建房？","When water rises after rain, which plots can still hold homes?"],
  doorstep:["建材明明还有剩余，为什么仍有住户在路口等候？","Why are households still waiting when building materials remain?"],
  switchback:["同样的建材，先给旧房加层还是先建新房更划算？","With fixed materials, add floors or start new houses first?"],
  inlet:["比较 A/B 两种安置规则，哪一案服务了更多住户？","Compare priority rules A and B: which houses more residents?"],
  artery:["四条备选巷道中，哪一条会最先被拓为新出口？","Among four candidate lanes, which becomes a new exit first?"],
  recede:["出口水深从 7 降到 5，撤离的住户能回家吗？","When exit water drops from 7 to 5, can residents return home?"],
  cascade:["雨水改写了回家的路，追踪是哪条积水巷道引发撤离？","Trace a household evacuation back to the exact flooded lane."],
  causeway:["比较通行量与水深：多修出口一定能安置更多人吗？","Compare traffic and water depth: do more exits always house more people?"],
  levee:["把出口垫高 6 格后，原本流出的水会转向哪里？","Raise the exit by 6: where does the diverted water flow?"],
  ditch:["开挖支渠让出口变浅后，支巷恢复通行了吗？","After digging a channel drains the exit, can the lane carry traffic again?"],
  embank:["新路建成后，如何反过来改变下一轮水流与建路需求？","How does a newly built exit change next round's water flow and demand?"],
  ridge:["沿着 54 号新出口，追踪山道积水被转移到了何处？","Trace where runoff from new exit 54 shifts across the hillside."],
  refuge:["从畅通出口反向搜索，哪条替代通道能绕开积水？","Search back from open exits to find an alternative dry route."],
  crossing:["排除积水与满载巷道，逐格找出能通往出口的路径。","Exclude flooded and full lanes to trace a feasible path to an exit."],
  junction:["三户共用一条通道，哪条巷道还有足够余量？","Three households share one route: which lane still has spare capacity?"],
  terrace:["道路不变，改换出口策略能多安置多少户居民？","Without new roads, how many extra households can a new exit policy serve?"],
  lagoon:["比较两步近路与三步远路，核对每格剩余容量。","Compare a 2-step route and a 3-step detour by checking lane capacity."],
  queue:["先为某户找到通道，全镇总入住数一定会增加吗？","Can finding a route for one household leave fewer residents housed overall?"],
  portfolio:["拖动巷道节点，比较最少步数与最低代价两条路线。","Drag a lane node and compare fewest-step vs lowest-cost routes."],
  lights:["让通行量决定海湾灯影，比较 A/B 两案的等候总量。","Map traffic to bay lights and compare waiting across plans A and B."],
  drift:["修改入住次序，用双色观察迁入与迁出地块的变化。","Edit priority order and distinguish newly arrived vs departed homes."],
  harbor:["观察多边形潮湾，哪些地块与海岸直接相接？","Inspect the polygonal coast: which plots touch the sea?"],
  terraces:["观察六角梯田，相邻两格的高差有多大？","On the hex terraces, how much do neighboring elevations differ?"],
  crossroads:["方格街区中，哪几种地块允许彼此共边相邻？","In the square district, which tile types are allowed to share an edge?"],
  triangle:["三块地两两相邻，只用两种颜色够涂满吗？","Three plots are pairwise adjacent: are two colors enough?"]
};
const paneBriefs={
  map:["改变拼接网格、水位或种子，观察共边约束如何重塑地貌。","Change tiling, sea level or seed to see how edge rules reshape the map."],
  algorithm:["调整选格顺序与抽选方式，观察每一步怎样缩小候选集合。","Change cell selection and draw order to see how candidates narrow step by step."],
  flow:["观察雨水如何沿高程流向低洼，核对水量与冲淤收支。","Watch rain flow downslope and verify the water and relief balance."],
  eco:["改变降雨与种源条件，追踪草地与乔木的演替节奏。","Vary rainfall and seed sources to track grass and forest succession."],
  route:["在同一张地形图上对比 BFS、Dijkstra 与 A* 的搜索路径。","Compare BFS, Dijkstra and A* routes on the exact same terrain."],
  network:["对比 A/B 两种路网或安置策略，观察谁服务的住户更多。","Compare road and housing plans A vs B to see which serves more residents."],
  material:["切换建筑与地形视觉素材，验证外观改变不影响底层约束。","Switch visual materials to confirm appearance never changes underlying rules."]
};
function updateBrief(){
  const qEl=$("brief-q");
  if(!qEl)return;
  const preset=$("examples")?.value;
  const pair=briefQuestions[preset]??paneBriefs[probe.pane]??paneBriefs.algorithm;
  qEl.textContent=t(pair[0],pair[1]);
}
function showPane(id){
  requirePane(id,river,journey,design);
  probe.pane=id;$("controls").dataset.pane=id;
  for(const el of document.querySelectorAll("#sections [data-pane]")){
    el.setAttribute("aria-pressed",String(el.dataset.pane===id));
    el.disabled=el.dataset.pane==="material"&&!!run.setup.study||["flow","route","network"].includes(el.dataset.pane)&&!River.ready(run)||
      el.dataset.pane==="eco"&&(!River.ready(run)||plantable()<0);
  }
  updateBrief();
  $("controls").scrollTop=0;
}
for(const el of document.querySelectorAll("#sections [data-pane]"))el.onclick=()=>{
  const active=waterMode(),target=el.dataset.pane;
  const linked=["flow","eco","route","network"].includes(target);
  const switching=active!==linked||linked&&!pane(target);
  if(switching){stop();clearNote();hover=-1;waterTour=false;}
  placing="";
  if(switching&&linked){
    if(!river)river=target==="eco"?River.start(run,rainPresets.seedling.options):River.start(run);
    if(target==="eco"&&!river.eco){
      River.plant(run,river,ecoDefault());
      if(river.frames[0].tick)warn("在回看窗口的起点播种。复位可从第 0 步播种。","Planted at the start of the retained window. Reset to sow at step 0.");
    }
    if(target==="network")design=updatedDesign();
    if(target==="route"&&!sameFrame(journey)){
      const options=journey?.result.options??{...WorldRoute.defaults(run),roads:false,slope:true,water:true,plants:true};
      journey=Trip.at(Trip.build(run,river,options),journey?.method,journey?.view);
    }
  }
  showPane(target);
  if(switching){
    if(linked){
      if(target==="network")syncDesign();
      const flat=target==="network"?design.view!=="atlas":target==="route"?journey.view==="search":target==="eco"?river.eco.view!=="forest":["head","change"].includes(river.view);
      if(flat&&[-28,-22].includes(camera.yaw))camera.yaw=0;
      if(!flat&&camera.yaw===0)camera.yaw=-28;
      syncRain();
    }else clearTrials();
    streamMode();viewLabels();window.occStream.restoreCount?.(String(clock()));
  }
  if(pane("material")&&!["landscape","town"].includes(camera.layer)){
    camera.auto=false;setLayer("town");
  }
  if(pane("algorithm")&&!run.setup.study&&tool!=="look"){tool="look";viewLabels();}
  render();
};
function findChange(dir,condition){
  const events=run.solution.events;
  for(let i=dir>0?cursor:cursor-2;i>=0&&i<events.length;i+=dir)if(condition(events[i]))return i+1;
  return -1;
}
function goToChange(dir,condition){
  const at=findChange(dir,condition);
  if(at<0)return;
  stop();seek(at);window.occStream.refresh();
}
const watchedEvent=event=>event.cell===probe.cell;
const isStop=event=>World.matches(event,probe);
const entropyText=mask=>mask?WorldWFC.entropy(mask,run.weights).toFixed(3):"—";
function debugView(){
  if(!pane("algorithm"))return;
  const event=run.solution.events[cursor-1];
  const info=World.explain(run,cursor,masks);
  const matched=event&&isStop(event);
  for(const kind of World.kinds){
    const line=$("stop-"+kind),active=event?.kind===kind;
    line.setAttribute("aria-pressed",String(probe.stops.includes(kind)));
    line.setAttribute("aria-current",active?"step":"false");
    line.dataset.stop=String(active&&matched);
  }
  const hasStop=probe.stops.length>0||probe.pause;
  $("reset-stops").disabled=!hasStop;
  $("next-stop").disabled=!hasStop||findChange(1,isStop)<0;
  $("depth").textContent=(matched?"● ":"")+t("第 ","Step ")+cursor+t(" 步 · 深度 "," · Depth ")+(event?.depth??0);
  let formula="",bits="";
  if(event&&info){
    const {cell,from,before,after,choices}=event;
    const target="D["+cell+"]";
    if(info.support!==null){
      formula="N(D["+from+"]) = "+info.support+"\n"+target+" = "+before+" & "+info.support+" = "+after;
      bits=t("排除 ","Removed ")+maskName(info.removed);
    }else if(choices!==undefined){
      formula=target+" ← "+tileName(World.tile(after))+"\n"+t("尚可选 ","Untried ")+maskName(choices);
      bits=t("可选掩码 ","Untried mask ")+choices;
    }else{
      formula=target+" = "+before+" → "+after;
      bits=info.restored?t("恢复 ","Restored ")+maskName(info.restored):t("无候选","No candidates");
    }
    bits+="\nH  "+entropyText(before)+" → "+(info.entropy===null?"—":info.entropy.toFixed(3))+" bit";
  }else formula=t("起点 · ","Start · ")+masks.length+t(" 个地块"," cells");
  const key=World.stepKey(run,cursor,masks);
  $("open-step").hidden=!key;
  if(key)$("open-step").href="editor.html"+t("","?lang=en")+"#world/"+key;
  else $("open-step").removeAttribute("href");
  $("formula").textContent=formula;$("bits").textContent=bits;
  const cell=probe.cell;
  $("on-change").disabled=cell<0;$("on-change").checked=probe.pause;
  $("watch-prev").disabled=cell<0||findChange(-1,watchedEvent)<0;
  $("watch-next").disabled=cell<0||findChange(1,watchedEvent)<0;
  $("follow-cell").disabled=selected<0&&!event;
  $("observed").textContent=cell<0?t("点选地块或输入编号。","Pick a cell or enter its ID."):
    "#"+cell+" · D = "+masks[cell]+" · H = "+entropyText(masks[cell])+" bit\n"+maskName(masks[cell]);
}
function watch(cell){
  if(!Number.isInteger(cell)||cell< -1||cell>=masks.length){
    $("watched").value=probe.cell<0?"":String(probe.cell);
    warn("地块编号范围为 0 至 "+(masks.length-1)+"。","Use a cell ID from 0 to "+(masks.length-1)+".");return;
  }
  clearNote();
  probe.cell=cell;
  if(cell<0)probe.pause=false;
  $("watched").value=cell<0?"":String(cell);
  debugView();paint();
}
$("watched").onchange=()=>watch($("watched").value===""?-1:$("watched").valueAsNumber);
$("watched").onkeydown=e=>{if(e.key==="Enter")$("watched").blur();};
$("follow-cell").onclick=()=>watch(selected>=0?selected:run.solution.events[cursor-1]?.cell??-1);
$("watch-prev").onclick=()=>goToChange(-1,watchedEvent);
$("watch-next").onclick=()=>goToChange(1,watchedEvent);
$("on-change").onchange=()=>{probe.pause=$("on-change").checked;debugView();};
$("reset-stops").onclick=()=>{probe.stops=[];probe.pause=false;debugView();};
$("next-stop").onclick=()=>goToChange(1,isStop);
function pendingStrategy(){
  const {order,draw}=run.setup.strategy;
  $("apply-strategy").disabled=$("order").value===order&&$("draw").value===draw;
}
$("order").onchange=$("draw").onchange=pendingStrategy;
function applyStrategy(strategy,index=0){
  const next=World.generate({...run.setup,strategy});
  remember();use(next,{camera,probe,selected:-1,tool,scope,cursor:Math.min(index,next.solution.events.length)});
}
$("apply-strategy").onclick=()=>applyStrategy({order:$("order").value,draw:$("draw").value});
const strategyName=(id,value)=>[...$(id).options].find(o=>o.value===value).textContent;
let comparisonID=0;
$("compare-close").onclick=()=>$("comparisons").close();
$("compare").onclick=async()=>{
  stop();
  const dialog=$("comparisons"),rows=$("comparison-rows"),base=run,token=++comparisonID;
  const policy=run.setup.strategy;
  $("baseline").textContent=t("当前基准　","Reference  ")+strategyName("order",policy.order)+" · "+
    strategyName("draw",policy.draw)+t("　种子 ","  Seed ")+run.setup.seed;
  rows.replaceChildren();$("comparison-csv").disabled=true;dialog.showModal();
  const data=["seed,order,draw,reference,status,events,conflicts,buildings,different_cells,first_change"];
  for(const cell of $("order").options)for(const value of $("draw").options){
    await new Promise(resolve=>requestAnimationFrame(resolve));
    if(!dialog.open||base!==run||token!==comparisonID)return;
    const strategy={order:cell.value,draw:value.value};
    const {reference,status,events,conflicts,buildings,different,first}=World.compare(base,strategy);
    data.push([base.setup.seed,cell.value,value.value,Number(reference),status,events,conflicts,buildings,different,first||""].join(","));
    const row=rows.insertRow();
    row.dataset.base=String(reference);
    const label=status==="solved"?t("有解","Solved"):status==="limit"?t("达上限","Limit"):t("无解","No solution");
    for(const item of [cell.textContent,value.textContent,label,events,conflicts,buildings,different])row.insertCell().textContent=item??"—";
    const last=row.insertCell();
    if(reference)last.textContent=t("当前","Current");
    else{
      const button=document.createElement("button");
      button.textContent=first?t("第 "+first+" 步","Step "+first):t("无差异","Identical");
      button.disabled=!first;
      button.onclick=()=>{dialog.close();applyStrategy(strategy,first);};
      last.append(button);
    }
  }
  $("comparison-csv").disabled=false;
  $("comparison-csv").onclick=()=>experimentLog.download(new Blob([data.join("\r\n")+"\r\n"],{type:"text/csv;charset=utf-8"}),"occ-world-comparison.csv");
};
const kit={
  roof:[["屋顶","Roofs"],{
    auto:["混合","Mixed","M2 16 12 7 22 16 30 10 39 17M6 16v10h13V16m5 1v9h12v-9"],
    gable:["坡顶","Gable","M2 17 17 5h8l13 12m-34 1h32M7 18v9h26v-9M17 27v-6h6v6"],
    terrace:["平顶","Flat","M4 12V7h5v4h8V7h6v4h8V7h5v8H4zm3 3v12h26V15M13 20h4m6 0h4"],
    spire:["尖塔","Spire","M20 2 9 18h22L20 2M12 18v10h16V18M20 10v7m0 5v5"]
  }],
  tree:[["树冠","Trees"],{
    mixed:["混合","Mixed","M9 28v-7M2 21 9 6l8 15ZM27 27v-7M27 21a8 8 0 1 1 .1 0Z"],
    pine:["松林","Pine","M20 2 11 14h4L8 23h24l-7-9h4ZM20 23v5"],
    round:["圆冠","Round","M20 28V16m-4-2 4 4 5-6M20 23a10 10 0 1 1 .1 0Z"],
    blossom:["花树","Bloom","M20 28V18m-6-2 6 5 6-5M10 19a5 5 0 1 1 2-10 5 5 0 0 1 9-3 6 6 0 0 1 10 5 5 5 0 1 1 0 8"]
  }],
  road:[["道路","Roads"],{
    plain:["砂土","Earth","M4 27 15 4m21 23L25 4m-5 3v3m0 3v4m0 4v6"],
    stone:["石板","Stone","M3 26 15 4h10l12 22ZM12 10h16M8 17h24M20 26v-9m-5 0 2-7m8 7-2-7m-3 0V4"],
    wood:["木板","Wood","M5 26 14 4h12l9 22ZM11 8h17M9 13h22M7 19h26M13 24h1m12 0h1"]
  }]
};
function buildKit(){
  $("kit").replaceChildren();
  for(const [key,[title,values]] of Object.entries(kit)){
    const group=document.createElement("fieldset"),legend=document.createElement("legend"),row=document.createElement("div");
    legend.textContent=t(...title);row.className="options";
    for(const [value,[zh,en,path]] of Object.entries(values)){
      const button=document.createElement("button");
      button.id=key+"-"+value;
      button.innerHTML='<svg aria-hidden="true" viewBox="0 0 40 30" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.7"><path d="'+path+'"/></svg>';
      button.append(t(zh,en));button.onclick=()=>material({[key]:value});row.append(button);
    }
    group.append(legend,row);$("kit").append(group);
  }
}
function kitLabels(){
  for(const [key,[,values]] of Object.entries(kit))for(const value of Object.keys(values)){
    $(key+"-"+value).setAttribute("aria-pressed",String(camera.materials[key]===value));
  }
  $("boats").checked=camera.materials.boats;
}
function material(patch){
  camera.materials=WorldView.materials({...camera.materials,...patch});
  if(!["landscape","town"].includes(camera.layer)){camera.auto=false;setLayer("town");}
  kitLabels();paint();
}
$("boats").onchange=()=>material({boats:$("boats").checked});
$("material-reset").onclick=()=>material(WorldView.materials());
$("picture").onclick=()=>$("occ-art-png").click();
$("reveal").onclick=()=>{
  stop();camera.auto=false;setLayer("town");$("finish").click();render();
};
function eventText(event){
  if(!event)return t("初始候选集","Initial domains");
  const verb=caption(event.kind);
  const at=(event.from>=0?"#"+event.from+" → ":"")+"#"+event.cell;
  const head=verb+"  "+at+"   ·   "+event.entropy.toFixed(3)+" bit\n";
  if(event.kind==="reduce")return head+t("排除 ","Remove ")+maskName(event.before&~event.after)+"\n"+t("保留 ","Keep ")+maskName(event.after);
  return head+maskName(event.before)+"  →  "+maskName(event.after);
}
function stats(){
  const {events,status}=run.solution,done=cursor===events.length;
  const count=masks.filter(mask=>World.tile(mask)>=0).length;
  const buildings=masks.filter(mask=>World.tile(mask)>=4).length;
  const text=status==="solved"?t("已完成","Solved"):status==="impossible"?t("无解","No solution"):t("达到预算","Limit reached");
  $("counts").textContent=t("确定 ","Fixed ")+count+" / "+masks.length+(run.setup.study?"":t("　建筑 ","   Buildings ")+buildings);
  if(pane("material")){
    const count=type=>masks.filter(mask=>World.tile(mask)===type).length;
    $("material-info").textContent=t("建筑 ","Buildings ")+buildings+t(" · 树林 "," · Groves ")+count(2)+t(" · 道路 "," · Paths ")+count(3);
    $("reveal").disabled=done&&camera.layer==="town";
  }
  $("bar").style.width=(100*count/masks.length)+"%";
  $("state-line").textContent=(done?text+" · ":"")+cursor+" / "+events.length;
  $("state-line").setAttribute("data-failed",String(done&&status!=="solved"));
  $("event").textContent=eventText(events[cursor-1]);
  if(done&&status!=="solved")$("event").textContent+="\n"+(status==="limit"?t("已用完事件预算，尚未判定。","Event budget exhausted. Result unknown."):
    run.setup.study?t("三块地两两相邻，需要三种颜色。","Three pairwise neighbors need three colors."):
    t("请撤销、修改固定条件或调整邻接规则。","Undo, change a pin or adjust the adjacency rules."));
  $("finish").disabled=done;
  $("replay").disabled=!events.length;
  $("decision").disabled=cursor>=lastChoice;
  $("tour").disabled=!events.length;
}
function inspector(){
  if(networking()){inspectDesign();return;}
  if(routing()){inspectRoute();return;}
  if(ecoMode()){inspectPlants();return;}
  if(waterMode()){inspectRain();return;}
  const event=run.solution.events[cursor-1];
  const at=hover>=0?hover:cursor<run.solution.events.length&&event?event.cell:selected>=0?selected:event?.cell??Math.floor(masks.length/2);
  const cell=run.grid.cells[at],mask=masks[at],type=World.tile(mask);
  $("site-title").textContent=t("地块 ","Cell ")+"#"+at+(run.fixed.has(at)?" ◆":"");
  const height=run.setup.study?"":t("高程 ","Height ")+run.levels[at]+t(" · 楼层 "," · Floors ")+(type<0?"—":Math.max(0,type-3))+" · ";
  const entropy=mask?t("熵 ","H ")+WorldWFC.entropy(mask,run.weights).toFixed(3)+" bit":t("冲突 · 无候选","Conflict · No candidates");
  $("inspect").textContent=height+entropy+"\n"+t("共边邻地 ","Neighbors ")+cell.neighbors.map(i=>"#"+i).join(" ");
  $("candidate").replaceChildren();
  for(let i=0;i<labels.length;i++)if(mask&(1<<i)){
    const el=document.createElement("span");el.className="tile-dot";el.style.setProperty("--dot",run.setup.study?WorldView.studyPalette[i]:colors[i]);
    el.textContent=tileName(i);
    el.title=t("权重 ","Weight ")+Number(run.weights[i].toFixed(2));
    $("candidate").append(el);
  }
  $("cursor-info").textContent=hover<0?"":"#"+at+" · "+(mask?tileName(type):"∅")+(run.setup.study?"":" · "+t("高程 ","Z ")+run.levels[at]);
}
function paint(){
  display.paint(run,waterMode()?run.solution.domains:masks,camera,window.occGrid??fallback,pane("algorithm")&&probe.cell>=0?probe.cell:selected,hover,cursor,0,waterView(),routeView(),networking()?networkOverlay(selected):null);
}
function setLayer(layer){
  const angled=layer=>["height","landscape","town"].includes(layer);
  if(!angled(camera.layer)&&angled(layer)&&camera.yaw===0)camera.yaw=-28;
  if(angled(camera.layer)&&!angled(layer)&&camera.yaw===-28)camera.yaw=0;
  camera.layer=layer;viewLabels();
}
function updateBiomeLink(){
  if(!run)return;
  const {kind,size,seed}=run.setup,water=waterView();
  const bed=water?.frame.bed??run.levels.map(h=>h*16);
  const depth=water?.frame.water.map(n=>Math.min(96,n))??[];
  const stage=water?.eco?.stage??[];
  $("biome-link").href="biosphere.html"+t("","?lang=en")+"#terrain="+[kind,size,seed,bed,depth,stage].join(":");
}
$("universe-link").onclick=()=>{
  if(!run)return;
  const {kind,size,seed}=run.setup,water=waterView();
  const bed=water?.frame.bed??run.levels.map(h=>h*16);
  const depth=water?.frame.water.map(n=>Math.min(96,n))??[];
  const stage=water?.eco?.stage??[];
  const grid=run.grid;
  const clamp01=v=>Math.max(0,Math.min(1,v));
  const r5=v=>Math.round(clamp01(v)*100000)/100000;
  const u=bed.map((z,i)=>r5(z===0?1:depth[i]?Math.min(1,.36+depth[i]/12):.24+.28*(1-z/96)));
  const s=bed.map(z=>r5(z/96));
  const v=bed.map((_,i)=>r5(.72-.21*s[i]-.13*u[i]));
  const w=bed.map((z,i)=>r5(z===0?0:stage.length?stage[i]/4:.38));
  const x=grid.cells.map(c=>r5(c.x/grid.width));
  const y=grid.cells.map(c=>r5(c.y/grid.height));
  const z=grid.cells.map(()=>0);
  const env=UniverseBridge.validate({
    version:"occ-bridge-1",from:"world",sourceTopology:kind,sourceSize:size,
    tick:water?water.frame.tick:0,seed,mapping:"water,heat,grass,height",
    channels:{u,v,w,s},coords:{x,y,z},resampled:false
  });
  if(UniverseBridge.stash(env,"universe")){
    location.href="universe.html?from=world"+t("","&lang=en")+"#bridge";
  }else{
    experimentLog.download(new Blob([JSON.stringify(env,null,2)],{type:"application/json"}),"occ-world-"+kind+"-"+seed+".bridge.json");
  }
};
function render(){
  updateBiomeLink();
  if(networking()){netStats();paint();return;}
  if(routing()){routeStats();paint();return;}
  if(ecoMode()){ecoStats();inspector();paint();return;}
  if(waterMode()){waterStats();inspector();paint();return;}
  if(camera.auto){
    const f=cursor/Math.max(1,run.solution.events.length);
    const layer=stages[f<.38?0:f<.54?1:f<.68?2:f<.82?3:4];
    if(camera.layer!==layer)setLayer(layer);
  }
  stats();debugView();inspector();paint();
}
function viewLabels(){
  for(const el of document.querySelectorAll("[data-view]"))el.setAttribute("aria-pressed",String(el.dataset.view===camera.layer));
  for(const el of document.querySelectorAll("[data-tool]")){
    el.setAttribute("aria-pressed",String(el.dataset.tool===tool));
    el.disabled=!!run.setup.study&&el.dataset.tool!=="look";
  }
  $("pitch").value=String(camera.tilt);
  $("pitch").disabled=["algorithm","tiles","entropy","graph"].includes(camera.layer)||!!run.setup.study;
  $("sequence").hidden=!!run.setup.study;
  $("tour").setAttribute("aria-pressed",String(camera.auto));
  $("legend").hidden=!!run.setup.study||!["algorithm","tiles"].includes(camera.layer);
  $("swatches").hidden=!!run.setup.study||!["landscape","town"].includes(camera.layer);
  for(const el of document.querySelectorAll("[data-finish]"))el.setAttribute("aria-pressed",String(camera.finish===el.dataset.finish));
  $("layers").hidden=!!run.setup.study;
  waterLabels();
  $("pitch-value").textContent=$("pitch").disabled?"0°":camera.tilt+"°";
  $("undo").disabled=!past.length;
  $("redo").disabled=!future.length;
  $("adj-open").hidden=$("rule-open").disabled=!!run.setup.study;
  $("release").disabled=!run.setup.boundary;
  $("scope").disabled=!!run.setup.study;
  $("study-switch").hidden=!run.setup.study;
  $("study-switch").textContent=run.setup.study===2?t("允许第三种颜色","Allow a third color"):t("只用两种颜色","Use two colors");
}
function sameResidents({other,roadB,worksB,...inputs}){
  const pair=occupiedNow(),opts={...WorldResidence.defaults(),...inputs};
  delete opts.round;
  return pair.b.options.policy===other&&pair.b.options.adaptive?.rule===roadB&&
    JSON.stringify(pair.b.options.adaptive?.engineering)===JSON.stringify(worksB)&&
    !!pair.a.options.adaptive===!!opts.adaptive&&Object.keys(opts).every(k=>JSON.stringify(opts[k])===JSON.stringify(pair.a.options[k]));
}
function sync(){
  const setup=run.setup;
  showPane(probe.pane);
  $("order").value=setup.strategy.order;$("draw").value=setup.strategy.draw;pendingStrategy();
  $("watched").max=masks.length-1;$("watched").value=probe.cell<0?"":String(probe.cell);
  kitLabels();
  $("examples").value=["primer","harbor","terraces","crossroads"].find(k=>JSON.stringify(World.validate(World.preset(k)))===JSON.stringify(setup))??(setup.study?"triangle":"custom");
  $("tiling").value=setup.kind;
  $("seed").value=String(setup.seed);
  $("scope").value=String(scope);
  for(const id of ["side","sea","density"]){
    $(id).value=String(id==="side"?setup.size:setup[id]);$(id).oninput();
  }
  if(river){
    const match=Object.entries(rainPresets).find(([,p])=>!!p.route===routing()&&!!p.network===networking()&&
      (!networking()||!!p.residents===!!occupiedNow()&&(!p.residents||sameResidents(p.residents))&&!!p.town===!!growing()&&(!p.town||Object.entries(p.town).every(([k,v])=>design.village.plan.options[k]===v)))&&
      (!p.network||Object.entries(p.network).every(([key,v])=>JSON.stringify(v)===JSON.stringify(design.result.options[key])))&&
      (!p.route||Object.entries(p.route).every(([key,v])=>v===journey.result.options[key]))&&JSON.stringify(World.validate(presetMap(p)))===JSON.stringify(setup)&&
      !!p.plants===!!river.eco&&(!p.plants||Object.entries(p.plants).every(([key,v])=>v===ecoFrame().options[key]))&&
      Object.entries(p.options).every(([key,v])=>v===flowFrame().options[key]));
    $("examples").value=match?match[0]:"custom";
    syncRain();
  }
  streamMode();syncDesign();
  updateBrief();
  viewLabels();render();
}
function language(){
  document.documentElement.lang=english?"en":"zh-CN";
  document.title=t("世界生成","World growth")+" · OCC";
  $("lang").textContent=t("English","中文");
  $("odd-link").href="world-lab.html?mode=demo&preset=triangle"+t("","&lang=en");
  for(const el of document.querySelectorAll("[data-method]"))el.href="index.html"+t("","?lang=en")+"#methods/"+el.dataset.method;
  for(const [key,query] of [["net","knots"],["slate","slate"],["ring","slate&drawing=rosette"],["coast","beacons&drawing=coast"]])
    $(key+"-link").href="world-lab.html?mode=demo&preset="+query+t("","&lang=en");
  for(const id of ["courtyard","hilltown","tideway","doorstep","switchback","inlet","artery","recede","cascade","causeway","levee","ditch","embank","ridge","refuge","crossing","junction","terrace","lagoon","queue","portfolio","lights","drift"])$(id+"-link").href="world-lab.html?mode=demo&preset="+id+t("","&lang=en");
  $("route-link").href="world-lab.html?mode=demo&preset=hops"+t("","&lang=en");
  $("plant-link").href="world-lab.html?mode=demo&preset=seedling"+t("","&lang=en");
  $("rain-link").href="world-lab.html?mode=demo&preset=river"+t("","&lang=en");
  $("study-link").href="world-lab.html"+t("","?lang=en")+"#guide";
  updateBiomeLink();
  for(const el of document.querySelectorAll("[data-en]")){
    if(!el.dataset.zh)el.dataset.zh=el.textContent;
    el.textContent=t(el.dataset.zh,el.dataset.en);
  }
  for(const [id,zh,en] of [["turn-left","向左旋转","Rotate left"],["turn-right","向右旋转","Rotate right"],
    ["smaller","缩小","Zoom out"],["larger","放大","Zoom in"],["scope","重算半径","Solve radius"],["examples","构型","Presets"],
    ["world-canvas","用方向键选择地块，回车应用工具","Choose a cell with arrow keys, press Enter to apply the tool"]]){
    $(id).setAttribute("aria-label",t(zh,en));$(id).title=t(zh,en);
  }
  for(const el of document.querySelectorAll("[data-label]")){
    if(!el.dataset.local)el.dataset.local=el.getAttribute("aria-label");
    el.setAttribute("aria-label",t(el.dataset.local,el.dataset.label));
  }
  if(river){draftRain();syncPlants();syncDesign();}
  buildProgram();buildKit();kitLabels();
  $("legend").replaceChildren();
  labels.forEach((pair,i)=>{
    const key=document.createElement("span"),code=document.createElement("b");
    code.textContent=i+1;
    key.style.setProperty("--dot",colors[i]);
    key.append(code,t(...pair));$("legend").append(key);
  });
  $("stamp-tools").replaceChildren();
  for(const [id,zh,en,color] of tools){
    const button=document.createElement("button");
    button.dataset.tool=id;button.id="tool-"+id;button.textContent=t(zh,en);
    if(color)button.style.setProperty("--dot",color);else button.className="plain";
    button.onclick=()=>{tool=id;viewLabels();clearNote();};
    $("stamp-tools").append(button);
  }
  updateBrief();
  viewLabels();render();
}
$("biome-link").onclick=()=>{
  stop();
  updateBiomeLink();
};
globalThis.occIdeaSample=()=>{
  const n=run.setup.size,rows=[];
  for(let i=0;i<masks.length && rows.length<64;i+=n){
    const line=Array.from(masks.slice(i,i+n),m=>World.tile(m));
    rows.push([line.filter(v=>v>=0).length,line.filter(v=>v===3).length,line.filter(v=>v>=4).length]);
  }
  return {
    title:["按土地数量还是分布来规划一座城？","Count tiles or balance their distribution?"],
    labels:[["已确定","Settled"],["道路","Paths"],["建筑","Buildings"]],
    rows:rows,
    weight:[0,0,1],alternative:[0,1,1]
  };
};

function readSetup(){
  const setup=World.validate(run.setup);
  if(networking())return {version:"occ-world-network-1",setup,river:River.snapshot(river),network:Studio.save(design,true)};
  if(routing())return {version:"occ-world-route-1",setup,river:River.snapshot(river),route:{...Trip.save(journey),index:0,segment:0,view:"search"}};
  if(waterMode()&&river.eco)return {version:"occ-world-eco-1",setup,options:{...flowFrame().options},eco:{...ecoFrame().options}};
  return waterMode()?{version:"occ-world-rain-1",setup,options:{...flowFrame().options}}:setup;
}
function scene(){
  const comparison=raceRecords.get(occupiedNow());
  return {...comparison&&{comparison:comparison.map(line=>line.rows)},setup:World.validate(run.setup),cursor,camera:{...camera,materials:{...camera.materials}},selected,scope,tool,
    ...(design?{network:Studio.save(updatedDesign())}:{}),
    probe:World.probe(probe,masks.length),...(routing()?{route:Trip.save(journey)}:{}),...(river?{river:River.snapshot(river)}:{}),...(river?.eco?{pausePlants}:{})};
}
function remember(){
  past.push(scene());
  if(past.length>60)past.shift();
  future.length=0;
}
function installWorld(next,options){
  clearNote();
  river=options.river??null;waterTour=options.waterTour??false;
  journey=options.journey??null;placing=options.placing??"";
  design=options.network??null;
  if(townReference&&(!design||townReference.map!==JSON.stringify(next.setup)))townReference=null;
  pausePlants=options.pausePlants??false;
  run=next;
  lastChoice=run.solution.events.findLastIndex(e=>e.kind==="select")+1;
  const primer=!options.camera&&JSON.stringify(next.setup)===JSON.stringify(World.validate(World.preset("primer")));
  cursor=options.cursor??(primer?0:next.solution.events.length);
  masks=World.replay(next,cursor);
  camera=options.camera??(primer?primerCamera():baseCamera());
  if(options.appearance){camera.finish=options.appearance.finish;camera.materials=options.appearance.materials;}
  probe=options.probe??defaultProbe(primer?"algorithm":"map");
  selected=options.selected??-1;hover=options.hover??-1;
  tool=options.tool??(next.setup.study||primer?"look":"stack");
  scope=options.scope??2;
  if(next.setup.study&&!options.camera){camera.layer="graph";camera.yaw=0;}
  sync();
}
function use(next,options={}){
  installWorld(next,options);
  clearTrials();
  window.occStream.invalidate?.();
  if(waterMode())window.occStream.restoreCount?.(String(clock()));
}
function replaceWorld(next,options={}){
  // Retain the live caches as well as the exported scene until the new canvas paints.
  const previous=run,reference=townReference,notice=$("notice").textContent;
  const before={camera,probe,selected,scope,cursor,tool,river,journey,network:design,pausePlants,waterTour,placing,hover};
  try{
    townReference=null;
    use(next,options);
  }catch(error){
    townReference=reference;
    installWorld(previous,before);
    $("notice").textContent=notice;
    throw error;
  }
  past.length=0;future.length=0;
  viewLabels();
}
function applyBridgeToWorld(raw){
  const env=UniverseBridge.validate(raw);
  const kind=["square","hex","voronoi"].includes(env.sourceTopology)?env.sourceTopology:"square";
  const size=Math.max(5,Math.min(19,env.sourceTopology==="icosphere"||env.sourceTopology==="sphere"?13:11));
  const grid=WorldGrid.make(kind,size,env.seed);
  const target={
    x:grid.cells.map(c=>c.x/grid.width),
    y:grid.cells.map(c=>c.y/grid.height),
    z:grid.cells.map(()=>0)
  };
  const mapped=UniverseBridge.resample(env,target,"idw");
  const pins=grid.cells.map((_,id)=>{
    const elev=mapped.s[id];
    const level=elev<.28?0:Math.max(1,Math.min(6,Math.round(elev*6)));
    return {id,level,tile:level===0?0:-1};
  });
  const base=World.preset("harbor");
  const setup={
    version:"occ-world-2",kind,seed:env.seed,size,
    sea:Math.max(0,Math.min(75,Math.round(pins.filter(p=>p.level===0).length*100/pins.length))),
    density:45,allowed:base.allowed.slice(),study:0,pins,boundary:null,strategy:base.strategy
  };
  const next=World.generate(setup);
  const targetMean=pins.reduce((sum,p)=>sum+p.level/6,0)/pins.length;
  const drift=UniverseBridge.driftText(env,3,targetMean,english);
  const label=UniverseBridge.sourceNames(env,english)[3];
  const detail=env.originalMeans?t("（原均值由源台提供，括号为抽样 / 投影）"," (source-reported mean, sampling / projection)"):"";
  replaceWorld(next,{camera:{...baseCamera(),layer:"landscape",yaw:-22},probe:defaultProbe("map"),tool:"look"});
  $("notice").textContent=`${env.from} ${env.sourceTopology}(${env.coords.x.length}) → ${kind}(${pins.length}) · ${label} → `+
    t("高程等级 ÷ 6，目标减来源","elevation level ÷ 6, target minus source")+" Δμ="+drift+detail;
}
function restoreSetup(input){
  if(input?.version==="occ-bridge-1"){applyBridgeToWorld(input);return;}
  if(input.version==="occ-world-network-1"){
    const next=World.generate(input.setup),water=River.restore(next,input.river);
    const network=Studio.restore(next,water,input.network);
    if(network.village?.pair&&network.village.pair.a.frames.at(-1).tick!==0)throw new Error("Invalid household setup");
    if(network.view!=="plan"||(network.village?!network.village.active||network.village.state.round!==0:network.index!==0))throw new Error("Invalid network setup");
    replaceWorld(next,{camera:{...baseCamera(),yaw:0},probe:defaultProbe("network"),river:water,network,tool:"look"});
    return;
  }
  if(input.version==="occ-world-route-1"){
    const next=World.generate(input.setup),water=River.restore(next,input.river);
    const trip=Trip.restore(next,water,input.route);
    if(trip.index!==0||trip.view!=="search")throw new Error("Invalid route setup");
    replaceWorld(next,{camera:{...baseCamera(),yaw:0},probe:defaultProbe("route"),river:water,journey:trip,tool:"look"});
    return;
  }
  const plants=input.version==="occ-world-eco-1",rain=plants||input.version==="occ-world-rain-1";
  const result=World.generate(rain?input.setup:input);
  if(rain&&!input.options)throw new Error("Missing rain options");
  const settings=rain?{camera:{...baseCamera(),yaw:0},probe:defaultProbe(plants?"eco":"flow"),river:River.start(result,input.options)}:{};
  if(plants)River.plant(result,settings.river,input.eco);
  replaceWorld(result,settings);
}
function restoreScene(data,install=use){
  const {selected,scope,cursor,tool,camera,setup}=data;
  const next=World.generate(setup);
  const {yaw,tilt,zoom,dx,dy,layer,finish="coast",auto=false}=camera;
  if(!Number.isInteger(cursor)||cursor<0||cursor>next.solution.events.length||!Number.isInteger(selected)||selected< -1||
     selected>=next.grid.cells.length||!Number.isInteger(scope)||scope<0||scope>3||!tools.some(t=>t[0]===tool)||
     ![yaw,tilt,zoom,dx,dy].every(Number.isFinite)||Math.abs(yaw)>360||tilt<0||tilt>62||
     zoom<.3||zoom>8||Math.abs(dx)>5||Math.abs(dy)>5||![...stages,"graph","entropy"].includes(layer)||
     !["coast","indigo","ink"].includes(finish)||typeof auto!=="boolean"||auto&&next.setup.study)throw new Error("Invalid view");
  const restored=data.probe===undefined?defaultProbe("map"):World.probe(data.probe,next.domains.length);
  if(next.setup.study&&restored.pane==="material")throw new Error("Invalid study view");
  const materials=WorldView.materials(camera.materials);
  const water=data.river===undefined?null:River.restore(next,data.river);
  requirePane(restored.pane,water,data.route,data.network);
  if(data.pausePlants!==undefined&&(typeof data.pausePlants!=="boolean"||!water?.eco))
    throw new Error("Invalid vegetation session");
  if(data.route!==undefined&&restored.pane!=="route")throw new Error("Unexpected route data");
  const trip=data.route===undefined?null:Trip.restore(next,water,data.route);
  if(data.network!==undefined&&!water)throw new Error("Missing network data");
  const network=data.network===undefined?null:Studio.restore(next,water,data.network);
  if(Object.hasOwn(data,"comparison")){
    const pair=network?.village?.pair;
    if(restored.pane!=="network"||!network?.village?.active||!pair)throw new TypeError("Missing comparison setup");
    raceRecords.set(pair,WorldTrial.restore(pair.b,data.comparison));
  }
  install(next,{selected,scope,cursor,tool,probe:restored,river:water,journey:trip,network,pausePlants:data.pausePlants,camera:{yaw,tilt,zoom,dx,dy,layer,finish,auto,materials}});
}
function undo(from,to){
  if(!from.length)return;
  const current=scene(),target=from.pop();
  to.push(current);
  restoreScene(target);
}
$("undo").onclick=()=>undo(past,future);
$("redo").onclick=()=>undo(future,past);
$("lang").onclick=()=>{english=!english;language();};
window.occAppearance={theme:4,redraw:paint,canvases:()=>[surface],exportPlot(){
  const image=document.createElement("canvas");
  image.width=surface.clientWidth;image.height=surface.clientHeight;
  const quality=Math.min(4,4096/Math.max(image.width,image.height));
  WorldView.create(image).paint(run,waterMode()?run.solution.domains:masks,camera,window.occGrid??fallback,-1,-1,cursor,quality,waterView(),routeView(),networking()?networkOverlay(design.view==="plan"?selected:-1):null);
  return image;
}};
window.occSession={capture:scene,restore:data=>restoreScene(data,replaceWorld)};
window.occPresets=Object.fromEntries(["primer","harbor","terraces","crossroads","triangle"].map(id=>[id,()=>{
  remember();use(World.generate(World.preset(id)));
}]));
for(const [id,p] of Object.entries(rainPresets))window.occPresets[id]=()=>{
  const next=World.generate(presetMap(p));
  const view={...baseCamera(),yaw:p.view==="head"||p.display==="fitness"?0:-22,finish:id==="estuary"?"indigo":"coast"};
  const timeline=River.start(next,p.options,p.view,p.steps);
  if(p.plants)River.plant(next,timeline,p.plants,p.display,p.season);
  const params=new URLSearchParams(location.search);
  const trip=p.route?Trip.launch(Trip.build(next,timeline,p.route),p.method,p.atlas?"atlas":"search",
    params.get("preset")===id?params:new URLSearchParams()):null;
  const drawing=params.get("preset")===id?params.get("drawing"):null;
  let network=null;
  if(id==="beacons"&&drawing==="coast"){
    const {bed,water}=River.current(timeline);
    const options={...p.network,...Studio.shoreline(bed,water,next.neighbors)};
    timeline.eco.season="spring";view.finish="ink";
    network=Studio.make(next,timeline,options,p.mode,p.brush,p.rules,t("潮汐邮路","Coastal mail"),undefined,Studio.coast);
  }else if(id==="slate"&&drawing==="rosette"){
    const options={...p.network,...Studio.ring(next.setup.size,River.current(timeline).bed)};
    network=Studio.make(next,timeline,options,p.mode,p.brush,p.rules,t("环形放射网","Ring & spokes"),undefined,Studio.rosette);
  }else if(p.network)network=Studio.make(next,timeline,p.network,p.mode,p.brush,p.rules,"",p.index);
  if(p.town)Studio.develop(network,p.town);
  if(p.residents){
    const {round,other,roadB,worksB,...options}=p.residents,v=network.village;
    v.pair=Studio.compare(v.plan,{...WorldResidence.defaults(),...options},other,options.adaptive?"b":"a","",roadB,worksB);
    if(p.art)v.pair.art=WorldTrial.style(p.art);
    for(let i=0;i<round;i++)Studio.advance(v.plan,v.pair);
  }
  if(id==="inlet"||id==="causeway"||id==="refuge"||id==="lagoon"||id==="lights"||id==="portfolio")view.finish="indigo";
  if(network||trip){view.yaw=p.atlas||p.mode==="atlas"?-22:0;view.tilt=42;}
  remember();use(next,{camera:view,tool:"look",selected:trip?.segment?trip.path[trip.segment]:p.pick??-1,probe:defaultProbe(network?"network":trip?"route":p.plants?"eco":"flow"),river:timeline,journey:trip,network});
};
$("examples").onchange=()=>window.occPresets[$("examples").value]();
for(const id of ["side","sea","density"])$(id).oninput=()=>$(id+"-value").textContent=$(id).value;
function generate(){
  if(!$("seed").value.trim()||!$("seed").checkValidity())return warn("种子为 0 至 999999 的整数。","Use an integer seed from 0 to 999999.");
  const next=World.generate({...run.setup,seed:Number($("seed").value),kind:$("tiling").value,size:Number($("side").value),
    sea:Number($("sea").value),density:Number($("density").value),study:0,pins:[],boundary:null});
  remember();use(next,{scope,appearance:camera});
}
$("generate").onclick=generate;
$("shuffle").onclick=()=>{$("seed").value=String((Number($("seed").value)+1)%1000000);generate();};
$("scope").onchange=()=>{scope=Number($("scope").value);};
$("release").onclick=()=>{
  remember();use(World.generate({...run.setup,boundary:null}),{camera,probe,selected,tool,scope});
};
$("study-switch").onclick=()=>{
  remember();use(World.generate({...run.setup,study:run.setup.study===2?3:2}));
};
function markLand(ids,stroke){
  const land=ids.filter(i=>i>=0&&run.levels[i]);
  if(!land.length){
    if(!stroke)warn("请在陆地上绘制。","Paint on land.");
    return;
  }
  const options=design.result.options,next=Studio.draw(options,design.brush,land);
  if(Studio.layers.every(k=>options[k].length===next[k].length))return;
  setDesign(next,!stroke?.recorded);
  if(stroke)stroke.recorded=true;
}
function choose(id){
  if(id<0){selected=-1;inspector();paint();return;}
  stop();clearNote();selected=id;
  if(earthInput()&&earthBrush!=="look"){drawEarth([id]);return;}
  if(networking()&&design.brush!=="look"){markLand([id]);return;}
  if(routing()){
    if(placing)return changeRoute({[placing]:id});
    const segment=journey.path.indexOf(id);
    if(segment>0){journey.segment=segment;routeSegment();}
  }
  if(waterMode()){inspector();paint();return;}
  if(tool==="look"||run.setup.study){
    if(pane("algorithm"))watch(id);
    inspector();paint();return;
  }
  if(cursor!==run.solution.events.length){
    warn("回放中可观察地块。请先查看结果，再改动条件。","Inspect during replay. Go to Result before editing.");
    inspector();paint();return;
  }
  try{
    const next=World.edit(run,id,tool,scope);
    remember();use(next,{camera,probe,selected:id,scope,tool});
    if(next.solution.status==="impossible")warn("此组合无解，请撤销或调整邻接规则。","No solution for these constraints. Undo or adjust the rules.");
  }catch{warn("请先修正原地块、撤销或全图重算。","Correct the original pin, undo or solve globally.");}
}

function seek(index){
  if(!Number.isInteger(index)||index<0||index>run.solution.events.length)return false;
  cursor=index;
  masks=World.replay(run,cursor);
  hover=-1;selected=-1;clearNote();render();
  return true;
}
window.occStream={
  label:["播放求解","Play trace"],delay:78,
  history:()=>occupiedNow()?{min:BigInt(occupiedNow().a.frames[0].tick),current:BigInt(clock()),max:BigInt(occupiedNow().a.frames.at(-1).tick),unit:["轮","Round"]}:growing()?{min:0n,current:BigInt(clock()),max:BigInt(design.village.plan.rounds),unit:["轮","Round"]}:networking()?{min:0n,current:BigInt(design.index),max:BigInt(design.result.events.length),unit:["步","Link"]}:routing()?{min:0n,current:BigInt(journey.index),max:BigInt(routeLength()),unit:["步","Step"]}:waterMode()?{min:BigInt(river.frames[0].tick),current:BigInt(flowFrame().tick),max:BigInt(river.frames.at(-1).tick),unit:["步","Step"]}:
    {min:0n,current:BigInt(cursor),max:BigInt(run.solution.events.length),unit:["步","Step"]},
  seek(index){
    if(occupiedNow())return runResidents(Number(index));
    if(growing())return townSeek(Number(index),true);
    if(networking()){
      if(!netSeek(Number(index)))return false;
      window.occStream.restoreCount?.(String(design.index));return true;
    }
    if(routing()){
      if(!moveRoute(Number(index)))return false;
      window.occStream.restoreCount?.(String(journey.index));return true;
    }
    if(!waterMode())return seek(Number(index));
    const n=Number(index)-river.frames[0].tick;
    if(!Number.isInteger(n)||n<0||n>=river.frames.length)return false;
    waterTour=false;river.index=n;hover=-1;viewLabels();render();window.occStream.restoreCount?.(String(flowFrame().tick));return true;
  },
  reset(){
    if(occupiedNow()){
      const v=design.village;
      v.pair=Studio.restart(v.plan,v.pair);$("res-error").textContent="";netStats();paint();return true;
    }
    if(growing())return townSeek(0);
    if(networking())return netSeek(0);
    if(routing())return moveRoute(0);
    if(!waterMode())return seek(0);
    waterTour=false;river=regrow();clearNote();viewLabels();render();
  },
  step(){
    if(occupiedNow())return runResidents();
    if(growing()){
      const n=design.village.plan.rounds;
      if(!n)return false;
      if(clock()===n)window.occStream.restoreCount?.("0");
      townSeek(clock()===n?1:clock()+1);
      if(clock()===n)stop();
      return true;
    }
    if(networking()){
      const n=design.result.events.length;
      if(!n)return false;
      if(design.index===n)window.occStream.restoreCount?.("0");
      netSeek(design.index===n?1:design.index+1);
      if(design.index===n)stop();
      return true;
    }
    if(routing()){
      if(journey.done)window.occStream.restoreCount?.("0");
      moveRoute(journey.done?1:journey.index+1);
      if(journey.done)stop();
      return true;
    }
    if(waterMode()){
      const watch=ecoMode()&&pausePlants?ecoCell():-1;
      const last=watch<0?null:ecoFrame().stage[watch];
      if(!addRain())return false;
      if(watch>=0&&ecoFrame().stage[watch]!==last)stop();
      render();return true;
    }
    const {events}=run.solution;
    if(!events.length)return false;
    if(cursor===events.length){seek(0);window.occStream.restoreCount?.("0");}
    const event=events[cursor++];
    masks[event.cell]=event.after;
    selected=-1;hover=-1;
    render();
    if(cursor===events.length||isStop(event)){
      stop();
      if(isStop(event)&&!pane("algorithm")){showPane("algorithm");debugView();paint();}
    }
  }
};
$("decision").onclick=()=>{
  const next=run.solution.events.findIndex((e,i)=>i>=cursor&&e.kind==="select");
  if(next<0)return;
  stop();seek(next+1);window.occStream.refresh();
};
$("tour").onclick=()=>{
  camera={...primerCamera(),finish:camera.finish,materials:camera.materials};
  viewLabels();$("replay").click();
};
$("replay").onclick=()=>{
  stop();seek(0);window.occStream.invalidate();
  if(run.solution.events.length)$("occ-run").click();
};
$("finish").onclick=()=>{stop();seek(run.solution.events.length);window.occStream.refresh();};
$("trace").onclick=()=>{
  const text=World.csv(run);
  experimentLog.download(new Blob([text],{type:"text/csv;charset=utf-8"}),"occ-world-trace.csv");
};
let pending=[],ruleTrial=null,scanTicket=0;
function clearRuleScan(){
  scanTicket++;
  $("adj-cases").replaceChildren();
  $("adj-total").textContent="";
}
function clearRuleTrial(){
  ruleTrial=null;
  clearRuleScan();
  $("adj-results").hidden=$("adj-tools").hidden=true;
  $("adj-status").textContent=t("先想一想，再同场推演。可换种子检验你的判断。","Predict before running. Try another seed to test your claim.");
}
function drawMatrix(){
  clearRuleTrial();
  const edits=[],host=$("matrix");host.replaceChildren(document.createElement("span"));
  for(let i=0;i<labels.length;i++){
    const title=document.createElement("span");title.textContent=i+1;title.title=tileName(i);host.append(title);
  }
  for(let i=0;i<labels.length;i++){
    const title=document.createElement("b");title.textContent=(i+1)+" "+tileName(i);host.append(title);
    for(let j=0;j<labels.length;j++){
      const cell=document.createElement("button");
      cell.id="pair-"+i+"-"+j;
      cell.title=tileName(i)+" ↔ "+tileName(j);
      cell.setAttribute("aria-label",cell.title);
      const yes=Boolean(pending[i]&(1<<j));
      cell.textContent=yes?"✓":"–";cell.setAttribute("aria-pressed",String(yes));
      if((pending[i]^run.setup.allowed[i])&(1<<j)){
        cell.dataset.changed="yes";
        if(j>=i)edits.push((yes?t("允许 ","Allow "):t("禁止 ","Block "))+cell.title);
      }
      cell.onclick=()=>{
        pending[i]^=1<<j;if(i!==j)pending[j]^=1<<i;
        drawMatrix();$(cell.id).focus();
      };
      host.append(cell);
    }
  }
  $("adj-edits").textContent=edits.join("　")||t("甲乙规则相同","Identical rules");
  ruleQuestion();
}
function ruleQuestion(){
  const original=run.setup.allowed;
  const groveOnly=pending.every((m,i)=>m===(original[i]^(i===2?32:i===5?4:0)));
  $("adj-question").textContent=$("adj-target").value==="5" && groveOnly && (pending[2]&32)
    ?t("允许树林旁建二层楼，二层楼一定会增多吗？","Will allowing two floors beside groves guarantee more two-storey houses?")
    :t("改动邻接规则，整座村庄会变多少？","How much will the village change under these rules?");
}
const pairViews={};
const tally=(world,field)=>world.solution.status==="solved"?
  world.solution.domains.filter(mask=>mask===(1<<field)).length:null;
const countLabel=field=>field>=4?tileName(field)+t("楼",""):tileName(field);
function showRuleTrial(){
  if(!ruleTrial || !$("rules-panel").open)return;
  const {first,different}=ruleTrial;
  const step=Number($("adj-step").value),end=step===Number($("adj-step").max);
  const final=end && different!==null;
  const view=final?baseCamera():primerCamera();
  $("adj-count").textContent=t("第 "+step+" 步","Step "+step);
  for(const side of ["a","b"]){
    const world=ruleTrial[side],s=world.solution;
    const n=Math.min(step,s.events.length),m=World.replay(world,n),e=s.events[n-1];
    const pic=pairViews[side]??=WorldView.create($("adj-map-"+side));
    pic.paint(world,m,view,window.occGrid??fallback,final?-1:e?.cell??-1,-1,n);
    const target=Number($("adj-target").value);
    const verdict=s.status==="solved"?t("已解","Solved"):s.status==="limit"?t("达到上限，尚未判定","Search limit reached"):t("无解","No solution");
    const trace=e?(e.from>=0?"#"+e.from+" → ":"")+"#"+e.cell+"　"+maskName(e.after):t("初始候选","Starting options");
    $("adj-"+side).textContent=end?verdict+" · "+n+t(" 步"," steps")+
      (s.status==="solved"?" · "+countLabel(target)+" "+tally(world,target)+t(target>=4?" 座":" 格",""):""):trace;
  }
  const where=first?t("第 "+first+" 步首次分歧。","First difference at step "+first+". "):t("两条求解记录相同。","Identical traces. ");
  $("adj-status").textContent=where+(end?(different===null?
    t("至少一组没有完整解，不比较终图。","A complete solution is missing."):
    t("终图有 "+different+" 格不同。换个种子还成立吗？",different+" different tiles. Try another seed.")):
    t("对照两边的候选。共用步数按求解事件计。","Compare candidates. The slider counts solver events."));
}
function openRules(challenge){
  stop();pending=run.setup.allowed.slice();
  $("adj-seed").value=run.setup.seed;
  $("adj-target").replaceChildren(...labels.map((_,i)=>new Option(countLabel(i),i)));
  $("adj-target").value="5";
  if(challenge){pending[2]^=32;pending[5]^=4;}
  drawMatrix();$("rules-panel").showModal();
}
$("rule-open").onclick=()=>openRules(false);
$("adj-open").onclick=()=>openRules(true);
$("adj-grove").onclick=()=>$("pair-2-5").click();
$("adj-original").onclick=()=>{pending=run.setup.allowed.slice();drawMatrix();};
$("adj-seed").oninput=clearRuleTrial;
$("adj-next").onclick=()=>{
  if(!$("adj-seed").reportValidity())return;
  $("adj-seed").value=(Number($("adj-seed").value)+1)%1000000;
  clearRuleTrial();
};
$("adj-run").onclick=()=>{
  if(!$("adj-seed").reportValidity())return;
  ruleTrial=World.compareRules(run,pending,Number($("adj-seed").value));
  const {a,b,first}=ruleTrial;
  $("adj-results").hidden=$("adj-tools").hidden=false;
  $("adj-first").disabled=!first;
  $("adj-step").max=Math.max(a.solution.events.length,b.solution.events.length);
  $("adj-step").value=first||$("adj-step").max;
  for(const el of $("adj-cases").children)el.setAttribute("aria-current",String(el.value===$("adj-seed").value));
  showRuleTrial();
};
$("adj-target").onchange=()=>{clearRuleScan();ruleQuestion();showRuleTrial();};
$("adj-scan").onclick=async()=>{
  if(!$("adj-seed").reportValidity())return;
  clearRuleScan();
  const ticket=scanTicket,start=Number($("adj-seed").value),target=Number($("adj-target").value);
  const counts=[0,0,0,0],source=run;
  for(let i=0;i<12;i++){
    $("adj-total").textContent=t("推演中　","Testing  ")+(i+1)+" / 12";
    await new Promise(resolve=>requestAnimationFrame(resolve));
    if(ticket!==scanTicket||!$("rules-panel").open||source!==run)return;
    const seed=(start+i)%1000000;
    const {a,b}=World.compareRules(source,pending,seed);
    const x=tally(a,target),y=tally(b,target);
    const idx=x===null||y===null?3:Math.sign(y-x)+1;
    counts[idx]++;
    const button=document.createElement("button");
    button.value=String(seed);
    button.textContent="#"+seed+"\n"+(x??"—")+" → "+(y??"—");
    button.setAttribute("aria-current",String(seed===ruleTrial?.a.setup.seed));
    button.onclick=()=>{
      $("adj-seed").value=seed;
      $("adj-run").onclick();
      $("adj-end").onclick();
      $("adj-status").scrollIntoView({block:"nearest"});
    };
    $("adj-cases").append(button);
  }
  const [less,same,more,incomplete]=counts;
  $("adj-total").textContent=countLabel(target)+t(" · 甲 → 乙　增 "+more+"　平 "+same+"　减 "+less,
    " · A → B　↑ "+more+"　= "+same+"　↓ "+less)+
    (incomplete?t("　未解 ","　Incomplete ")+incomplete:"")+t("。点种子复看。",". Pick a seed to replay.");
};
$("adj-step").oninput=showRuleTrial;
$("adj-first").onclick=()=>{$("adj-step").value=ruleTrial.first;showRuleTrial();};
$("adj-end").onclick=()=>{$("adj-step").value=$("adj-step").max;showRuleTrial();};
new ResizeObserver(showRuleTrial).observe($("adj-results"));
$("matrix-close").onclick=()=>$("rules-panel").close();
$("rules-panel").onclose=clearRuleTrial;
$("matrix-reset").onclick=()=>{pending=World.links.slice();drawMatrix();};
$("matrix-apply").onclick=()=>{
  if(!$("adj-seed").reportValidity())return;
  const next=World.generate({...run.setup,seed:Number($("adj-seed").value),allowed:pending,boundary:null});
  remember();use(next,{camera,probe:waterMode()?defaultProbe("map"):probe,selected,scope,tool});$("rules-panel").close();
};
for(const button of document.querySelectorAll("[data-view]"))button.onclick=()=>{
  camera.auto=false;
  setLayer(button.dataset.view);render();
};
for(const button of document.querySelectorAll("[data-finish]"))button.onclick=()=>{
  camera.finish=button.dataset.finish;viewLabels();paint();
};
$("pitch").oninput=()=>{camera.tilt=Number($("pitch").value);viewLabels();paint();};
function zoom(factor,x=0,y=0){
  const unit=clamp(camera.zoom*factor,.3,8);
  camera.dx=clamp(x+(camera.dx-x)*unit/camera.zoom,-5,5);
  camera.dy=clamp(y+(camera.dy-y)*unit/camera.zoom,-5,5);
  camera.zoom=unit;paint();
}
$("turn-left").onclick=()=>{camera.yaw=(camera.yaw-30)%360;paint();};
$("turn-right").onclick=()=>{camera.yaw=(camera.yaw+30)%360;paint();};
$("smaller").onclick=()=>zoom(.8);
$("larger").onclick=()=>zoom(1.25);
$("fit").onclick=()=>{camera={...camera,zoom:1,dx:0,dy:0,yaw:$("pitch").disabled?0:-28,tilt:48};viewLabels();paint();};
const pointers=new Map();
let moved=false;
function xy(e){
  const rect=surface.getBoundingClientRect();
  return [e.clientX-rect.left,e.clientY-rect.top];
}
surface.onpointerdown=e=>{
  if(e.button!==0)return;
  surface.setPointerCapture(e.pointerId);
  const p=xy(e);
  const ink=networking()&&design.brush!=="look"&&!e.shiftKey;
  const soil=earthInput()&&earthBrush!=="look"&&!e.shiftKey?new Set([display.pick(...p)]):null;
  if(soil)stop();
  pointers.set(e.pointerId,{p,start:p,ink,soil});
  if(pointers.size>1)for(const pointer of pointers.values()){pointer.ink=false;pointer.soil=null;}
  moved=pointers.size>1;
};
surface.onpointermove=e=>{
  const [x,y]=xy(e),mouse=pointers.get(e.pointerId);
  if(!mouse){
    const cell=display.pick(x,y);
    if(cell!==hover){hover=cell;inspector();paint();}
    return;
  }
  if(!moved&&Math.hypot(x-mouse.start[0],y-mouse.start[1])<4)return;
  moved=true;
  const [a,b]=mouse.p;mouse.p=[x,y];hover=-1;
  if(mouse.soil||mouse.ink&&networking()&&design.brush!=="look"){
    const count=Math.ceil(Math.hypot(x-a,y-b)/4);
    const cells=Array.from({length:count+1},(_,i)=>display.pick(a+(x-a)*i/(count||1),b+(y-b)*i/(count||1)));
    if(mouse.soil){
      for(const id of cells)if(run.levels[id])mouse.soil.add(id);
      $("earth-notice").textContent=t("松开应用　","Release to apply　")+Array.from(mouse.soil).filter(i=>run.levels[i]).map(i=>"#"+i).join(" ");
    }else markLand(cells,mouse);
    return;
  }
  if(pointers.size===2){
    const [u,v]=Array.from(pointers.values()).find(p=>p!==mouse).p;
    zoom(Math.hypot(x-u,y-v)/Math.max(1,Math.hypot(a-u,b-v)),(x+u)/2/surface.clientWidth-.5,(y+v)/2/surface.clientHeight-.5);
  }else if(e.shiftKey)camera.yaw=(camera.yaw+(x-a)*.35)%360;
  else{
    camera.dx=clamp(camera.dx+(x-a)/surface.clientWidth,-5,5);
    camera.dy=clamp(camera.dy+(y-b)/surface.clientHeight,-5,5);
  }
  inspector();paint();
};
surface.onpointerup=e=>{
  const stroke=pointers.get(e.pointerId);
  if(!pointers.delete(e.pointerId))return;
  if(stroke.soil){
    stroke.soil.add(display.pick(...xy(e)));
    drawEarth(stroke.soil);
    return;
  }
  if(!moved)choose(display.pick(...xy(e)));
};
surface.onlostpointercapture=surface.onpointercancel=e=>pointers.delete(e.pointerId);
surface.onpointerleave=()=>{hover=-1;inspector();paint();};
surface.addEventListener("wheel",e=>{
  e.preventDefault();
  const [x,y]=xy(e);
  zoom(Math.exp(-clamp(e.deltaY,-150,150)*.002),x/surface.clientWidth-.5,y/surface.clientHeight-.5);
},{passive:false});
surface.onkeydown=e=>{
  const n=run.setup.size;
  if(selected<0)selected=Math.floor(masks.length/2);
  if(e.key==="Enter"){e.preventDefault();choose(selected);return;}
  const delta={ArrowLeft:-1,ArrowRight:1,ArrowUp:-n,ArrowDown:n}[e.key];
  if(!delta)return;
  e.preventDefault();
  selected=clamp(selected+delta,0,masks.length-1);hover=-1;inspector();debugView();paint();
};
new ResizeObserver(paint).observe(surface);
language();sync();
if(location.hash==="#bridge"){
  const stashed=UniverseBridge.takeStashed("world");
  if(stashed){try{applyBridgeToWorld(stashed);}catch(e){warn("桥接信封无效，保留原地图。","Invalid bridge envelope.");}}
}
if(new URLSearchParams(location.search).get("inquiry")==="1" && !location.hash)
  document.addEventListener("DOMContentLoaded",()=>{if(!run.setup.study)openRules(true);},{once:true});
