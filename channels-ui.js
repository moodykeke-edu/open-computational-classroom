"use strict";

(()=>{
  const C=Channels,M=ChannelMap,T=Territory;
  const $=id=>document.getElementById(id),put=(id,text)=>$(id).textContent=text;
  const query=new URLSearchParams(location.search);
  const sourceSeed=query.get("seed");
  const original=/^[0-9]{1,4}$/.test(sourceSeed)?Number(sourceSeed):13;
  let edits=[];
  if(query.has("edits")){
    try{
      const raw=query.get("edits");
      if(raw.length>120)throw new RangeError("Map size");
      const value=JSON.parse(raw);
      M.create(original,value);
      edits=value;
    }catch{
      window.alert(query.get("lang")==="en"?"Invalid edits. Loading original map.":"改图数据有误，已载入原图。");
    }
  }
  const name=T.name,last=list=>list[list.length-1],keys=["bfs","dijkstra","astar"];
  const alg=k=>({bfs:"BFS",dijkstra:"Dijkstra",astar:"A*"}[k]);
  let en=query.get("lang")==="en",history=[],locked=[],side=0;
  let fixed=[],result,key,study=null,timer=null,tip="",handoff=false,draw;
  const s=()=>last(history),playing=()=>s().status==="playing";
  const t=(zh,english)=>en?english:zh;
  const team=i=>i?s().mode==="cpu"?t("电脑","CPU"):t("赤帆","Coral"):t("青帆","Teal");
  const modeLabel=m=>({solo:t("单人闯关","Solo"),coop:t("双人配合","Co-op"),duel:t("双人对抗","Duel"),cpu:t("挑战电脑","Vs CPU")}[m]);
  const color=i=>i?"#ffa18a":"#60f2cc";
  const energy=path=>M.energy(s().map,path);
  const race=()=>C.race(s().mode);
  const followMap=()=>{
    if(matchMedia("(max-width:950px)").matches)$("layout").scrollIntoView({block:"start"});
  };
  function begin(mode,seed){
    history=[C.create({seed,mode,edits:seed===original?edits:[]})];
    draw=WorldGrid.random(seed);
    $("seed").value=seed;
    resetPlan();
  }
  function resetPlan(){
    locked=[];
    side=s().mode==="duel"&&s().tick%2?1:0;
    pickBoat();
  }
  function pickBoat(){
    stop();
    study=null;tip="";key="astar";
    fixed=[s().pos[side]];
    aim(C.target(s(),side,locked));
  }
  function aim(id){
    result=M.plan(s().map,last(fixed),id);
    tip="";
    render();
  }
  function proposal(){
    const full=fixed.concat(result[key].path.slice(1));
    let left=s().fuel[side],k=1;
    while(k<full.length&&left>=s().map.costs[full[k]])left-=s().map.costs[full[k++]];
    return {full,path:full.slice(0,k),left,short:k<full.length};
  }
  const rule=()=>race()?
    t("各自的港口已得 1 分。首占普通格得 1 分，灯塔得 5 分。同轮累计耗能低的先到，同时到就平分。地盘永久保留，别人仍可经过。每轮补 8 点，最多结转 2 点。三轮后比分高的获胜。",
      "Each port starts with 1 point. First arrival wins 1 per cell or 5 per beacon. Compare energy spent this round. Ties split points. Anyone may cross claimed cells. Gain 8 each round and bank up to 2. Highest score after three rounds wins."):
    t("三轮内点亮所有灯塔。每艘船各有一箱能量，途中没有补给。经过灯塔即可点亮。用得最多的船达到最省值，全队就能拿到三星。",
      "Light every beacon in three rounds. Each boat has its own tank for the whole game. Crossing a beacon lights it. Try to minimize what the busiest boat spends.");
  const how=()=>t("点海图换终点。横竖走，每格消耗 1、3 或 5 点。可以加途经点，或逐格手绘路线。能量不够就停在最后能到的格子。",
    "Pick a destination. Move horizontally or vertically. Entering a cell costs 1, 3 or 5. Pin stops to draw your route. A short tank means stopping at the last affordable cell.");
  function dialog(pass){
    handoff=pass;
    put("modalTitle",pass?t("交给","Pass to ")+team(side):modeLabel(s().mode));
    put("modalText",pass?t("请上一位转身。两人的航线会一起揭晓。","The other player should look away. Both routes will be revealed together."):
      how()+" "+rule()+(s().mode==="cpu"?t(" 电脑只看回合开始时的公开海图，比较多条航线和对手可能的反制。"," The CPU compares routes and possible replies using the public map at the start of the round."):""));
    put("accept",pass?t("我来选航线","Plan my route"):t("明白了","Got it"));
    $("modal").showModal();
    if(pass)$("modal").focus();
  }
  function submit(path){
    locked[side]=path;
    if(["duel","coop"].includes(s().mode)&&!locked[1-side]){
      side=1-side;
      pickBoat();
      followMap();
      if(s().mode==="duel")dialog(true);
      return;
    }
    history.push(C.step(s(),locked));
    resetPlan();
    if(s().paths.some(p=>p.length>1))replay();
    followMap();
  }
  function labels(){
    document.documentElement.lang=en?"en":"zh-CN";
    $("home").href=en?"index.html?lang=en":"index.html";
    document.title=t("航道争夺战","Channel Race");
    const words={heading:document.title,yard:t("算法工坊 ↗","Workshop ↗"),lang:t("English","中文"),print:t("打印纸图","Paper chart"),rules:t("怎么玩","How to play"),
      seedLabel:t("海图","Map"),load:t("载入","Load"),next:t("下一张","Next map"),undo:t("撤回一轮","Undo round"),reset:t("重来","Reset"),
      inspect:t("逐格看搜索","Watch search"),detect:t("猜算法","Guess"),hint:t("提示一站","Hint"),pin:t("加途经点","Pin stop"),clear:t("清空航线","Clear"),
      wait:t("停航一轮","Stay"),logTitle:t("航行记录","Voyage log"),review:t("回看上轮","Replay"),advance:t("单步","Step")};
    for(const [id,value] of Object.entries(words))put(id,value);
    const link=new URLSearchParams({seed:s().map.seed,lang:en?"en":"zh"});
    if(s().map.spent)link.set("edits",JSON.stringify(edits));
    $("yard").href="shipyard.html?"+link;
    if(s().map.spent)put("seedLabel",t("改图","Edited"));
    $("chart").setAttribute("aria-label",t("航道海图，点击可通行的格子选终点","Channel map. Select a navigable cell to set the destination."));
    $("modes").innerHTML=T.modes.map(m=>`<button data-mode="${m}" aria-pressed="${m===s().mode}">${modeLabel(m)}</button>`).join("");
  }
  const xy=id=>[id%11*61+30,Math.floor(id/11)*59+29];
  const reef='<path d="M6 40 18 17 26 27 36 10 54 40Z" fill="#071f30" stroke="#7899a0" stroke-width="1.3"/><path d="M18 17 18 32 26 27ZM36 10 35 32 49 33Z" fill="#50778b"/><path d="M5 44q6-4 12 0t12 0t12 0t12 0" stroke="#9ccdd8" fill="none" stroke-width="2"/>';
  function lighthouse(lit){
    return `<g stroke="#382e25" stroke-width="1.3" stroke-linejoin="round"><path d="M16 47H44L41 41H19Z" fill="#a97942"/><path d="M20 41 25 20H35L40 41Z" fill="#fff7ce"/><path d="M23 30 36 25 38 32 21 37Z" fill="#f2714e"/><path d="M23 12H37V21H23Z" fill="${lit?"#72ffb1":"#ffdc57"}"/><path d="M18 12 30 3 42 12Z" fill="#f78551"/><path d="M19 21H41" stroke-width="3"/></g>`;
  }
  const sails=i=>`<g fill="${color(i)}" stroke="#062438" stroke-width="2" stroke-linejoin="round"><path d="M29 5V34H8Z"/><path d="M33 15V34H50Z" fill="#fff"/><path d="M5 36H55L47 47H14Z"/></g>`;
  const line=(path,ink,dashed=false)=>{
    if(path.length<2)return "";
    const dots=path.map(id=>xy(id).join(",")).join(" ");
    return `<g class="route"><polyline points="${dots}" stroke="#062737" stroke-width="7" opacity=".8"/><polyline points="${dots}" stroke="${ink}" stroke-width="4" ${dashed?'stroke-dasharray="3 8"':""}/></g>`;
  };
  function layers(){
    const review=study?.kind==="sail",scan=study?.kind==="search",mystery=study?.kind==="mystery";
    const state=review?history[study.round]:s();
    const order=mystery?M.evidence(result,study.secret,study.k).order:[];
    const frame=review?study.frames[study.k]:state;
    const {path,full,short}=proposal();
    const trace=scan?M.inspect(state.map,result,key,study.k):null;
    const decorate=playing()&&!study;
    const colors=["","#207d75","#af5044","url(#both)"];
    let grid='<defs><linearGradient id="both" x2="1" y2="1"><stop offset=".49" stop-color="#207d75"/><stop offset=".5" stop-color="#af5044"/></linearGradient></defs>';
    let figures="",routes="";
    for(let i=0;i<11;i++)grid+=`<text x="${xy(i)[0]}" y="-7" fill="#badddf" font-size="16" text-anchor="middle">${name(i)[0]}</text>`;
    for(let j=0;j<7;j++)grid+=`<text x="-14" y="${j*59+34}" fill="#badddf" font-size="16" text-anchor="middle">${j+1}</text>`;
    state.map.costs.forEach((cost,id)=>{
      const [x,y]=xy(id),at=`transform="translate(${x-30} ${y-28})"`;
      if(!cost){grid+=`<g ${at}>${reef}</g>`;return;}
      const owner=frame.owners[id],tower=state.goals.includes(id);
      const fill=trace?.current===id?"#9160b0":trace?.open[id]?"#29788d":trace?.closed[id]?"#455483":
        colors[owner]||(tower?"#9a7138":cost===5?"#874250":cost===3?"#6a5a80":"#18516a");
      const target=(decorate||mystery)&&result.options.goal===id;
      const stroke=target?"#fff":tower?"#ffda7a":owner===1?color(0):owner===2?color(1):"#80acbb75";
      const label=name(id)+(tower?t(" 灯塔"," beacon"):"")+t(" 耗能 "," cost ")+cost+
        (owner?" "+["",team(0),team(1),t("双方","shared")][owner]:"");
      const role=decorate?`role="button" tabindex="0" aria-label="${label}" aria-pressed="${target}"`:"";
      grid+=`<g class="tile" data-id="${id}" ${role} ${at}><title>${label}</title>
        <rect class="base" x="2" y="2" width="56" height="52" rx="9" fill="${fill}" stroke="${stroke}" stroke-width="${target?3:tower||owner?1.7:1}"/>`;
      if(trace?.open[id])grid+='<circle cx="30" cy="27" r="6" stroke="#a3f5ff" stroke-width="2.5" fill="none"/>';
      else if(trace?.closed[id])grid+='<circle cx="30" cy="28" r="5" fill="#dccdfa"/>';
      else if(!tower&&cost===1)grid+='<path d="M17 29q6-4 13 0t13 0" stroke="#9ddfe3" stroke-opacity=".38" stroke-width="2" fill="none"/>';
      if(cost>1){
        grid+='<path d="M11 16l5-4 5 4 5-4 5 4 5-4 5 4" fill="none" stroke="#ffc9b7" opacity=".65" stroke-width="2"/>';
        figures+=`<text x="${x+15}" y="${y+18}" font-size="19" text-anchor="middle" fill="#fff" stroke="#102b39" stroke-width="3" paint-order="stroke">${cost}</text>`;
      }
      grid+='</g>';
      if(tower)figures+=`<g ${at}>${lighthouse(owner)}</g>`;
      if(owner===3||owner&&cost>1)figures+=`<text x="${x-16}" y="${y-9}" text-anchor="middle" font-size="15" fill="white" stroke="#082b35" stroke-width="3" paint-order="stroke">${["","A","B","="][owner]}</text>`;
    });
    if(decorate){
      if(locked[0]&&state.mode==="coop")routes+=line(locked[0],color(0),true);
      routes+=line(path,color(side));
      if(short)routes+=line(full.slice(path.length-1),"#ffcf6a",true);
      if(fixed.length>1)routes+=line(fixed,"#ffffff",true);
    }else if(trace)routes=line(trace.path,"#faf2a4");
    else if(review)state.paths.forEach((p,i)=>{
      let fuel=frame.time;
      routes+=line(p.filter((id,k)=>!k||(fuel-=state.map.costs[id])>=0),color(i));
    });
    frame.pos.forEach((id,i)=>{
      const [x,y]=xy(id),pair=frame.pos[1]===frame.pos[0];
      const small=pair||state.goals.includes(id);
      const dx=small?(pair&&!i?-30:0):-30;
      figures+=`<g transform="translate(${x+dx} ${y+(small?-4:-28)}) scale(${small?.56:1})">${sails(i)}</g>`;
    });
    order.forEach((id,i)=>{
      const [x,y]=xy(id);
      figures+=`<circle cx="${x}" cy="${y}" r="15" fill="#ffdf8b" stroke="#062634" stroke-width="2"/><text x="${x}" y="${y+6}" font-size="18" text-anchor="middle" fill="#062634">${i+1}</text>`;
    });
    $("chart").innerHTML=grid+routes+`<g pointer-events="none">${figures}</g>`;
    const legend=scan?[["#dccdfa",t("已展开","Expanded")],["#73ddeb",t("待查","Frontier")],["#bc85db",t("当前","Current")],["#faf2a4",t("回溯路径","Parent path")]]:
      [["#33768c",t("水道 1","Open 1")],["#927ba7",t("浅滩 3","Shoal 3")],["#c56265",t("逆流 5","Current 5")],["#ffda7a",t("灯塔 1","Beacon 1")],["#061926",t("礁石禁行","Reef · blocked")]];
    $("legend").innerHTML=legend.map(([ink,text])=>`<span><b class="key" style="background:${ink}"></b>${text}</span>`).join("");
    return {frame,trace};
  }
  function displaySearch(){
    const {full,path,left,short}=proposal(),from=last(fixed),goal=result.options.goal;
    put("route",name(from)+" → "+name(goal));
    $("rows").innerHTML=`<div class="algo muted"><b>${t("算法","Search")}</b><span>${t("步数","Steps")}</span><span>${t("耗能","Cost")}</span><span>${t("展开","Seen")}</span></div>`+
      keys.map(k=>`<button class="algo" data-key="${k}" aria-pressed="${k===key}"><b>${alg(k)}</b><span>${result[k].path.length-1}</span><span>${result[k].cost}</span><span>${result[k].events.length}</span></button>`).join("");
    const saving=result.bfs.cost-result.astar.cost;
    const explanation=key==="bfs"?t("BFS 找步数最少的路。","BFS finds a fewest-step route."):
      key==="dijkstra"?t("Dijkstra 先查累计耗能最低的格子。","Dijkstra expands the cheapest arrival first."):
      t("A* 把已经花的能量和离终点的估算距离相加。","A* adds energy spent to estimated distance remaining.");
    put("details",explanation+(saving?t(` 这段用 A* 比 BFS 省 ${saving} 点。`,` A* saves ${saving} over BFS here.`):""));
    const active=path.length>1,cost=energy(path);
    $("sail").disabled=!active;
    put("sail",(!active?t("选择终点","Choose a cell"):s().mode==="duel"?t("锁定 ","Lock "):t("出航 ","Sail to "))+ (active?name(last(path))+" · "+t(`耗 ${cost}`,`cost ${cost}`):""));
    $("pin").disabled=short||from===goal||left===0;
    $("hint").hidden=race();
    $("clear").disabled=fixed.length===1&&from===goal;
    $("inspect").disabled=$("detect").disabled=from===goal;
    const prefix=fixed.length>1?t(`途经 ${name(from)} 已用 ${energy(fixed)} 点。`,`Pinned ${name(from)} costs ${energy(fixed)} so far. `):"";
    $("tip").className=short?"problem":"muted";
    put("tip",tip||prefix+(short?t(`全程要 ${energy(full)} 点，黄虚线超出预算，本轮最远到 ${name(last(path))}。`,`Full trip costs ${energy(full)}. Yellow dashes are out of reach. Stop at ${name(last(path))}.`):
      t(`这条航线共耗 ${cost} 点，还剩 ${left} 点。`,`This route costs ${cost}. You will have ${left} left.`)));
  }
  function mysteryView(){
    const {order,matches,answer}=M.evidence(result,study.secret,study.k);
    const reveal=!!study.guess,goal=name(result.options.goal);
    put("challenge",t(`目标 ${goal}，谁在找路？`,`Heading for ${goal}. Which search fits?`));
    put("cue",t("黄圈是格子被展开的先后顺序。只凭已经看到的几步，能锁定一种算法吗？","Gold numbers show the expansion order. Does the evidence identify one search?"));
    put("evidence",order.map(name).join(" → "));
    $("guesses").innerHTML=keys.concat("unknown").map(k=>
      `<button data-guess="${k}" aria-pressed="${k===study.guess}" ${reveal?"disabled":""}>${alg(k)||t("还不能确定","Not enough clues")}</button>`).join("");
    const match=matches.map(alg).join(" / ");
    const first=keys.map(k=>{
      const step=result[k].events[study.k-1];
      return alg(k)+" · "+(step?name(step.id):t("已结束","finished"));
    }).join("　");
    const title=study.guess===answer?t("推断正确。","Correct. "):t("再比一次。","Compare again. ");
    put("verdict",reveal?title+t(`符合全部线索的有 ${match}。第 ${study.k} 格，`,`Fits all clues — ${match}. At step ${study.k}, `)+first:
      t("有两种以上的算法符合，就选「还不能确定」。","If more than one search fits, pick “Not enough clues”."));
    put("more",t("再看一格","One more"));
    $("more").disabled=study.k===study.max;
    put("again",t("再猜一局","New case"));
    put("return",t("回到规划","Back to plan"));
  }
  function displayStudy(frame,trace){
    const {k,max}=study;
    $("track").max=max;
    $("track").value=k;
    put("studyTitle",trace?alg(key)+t(" · 搜索"," · Search"):t("航行回放","Voyage replay"));
    put("play",timer?t("暂停","Pause"):k===max?t("重播","Replay"):t("播放","Play"));
    $("advance").disabled=k===max;
    put("close",trace?t("回到规划","Back to plan"):t("完成","Done"));
    put("count",trace?`${k} / ${max}`:t("耗能 ","Time ")+frame.time+" / "+last(study.frames).time);
    $("track").setAttribute("aria-label",$("studyTitle").textContent);
    if(trace){
      const {current,g,h,open}=trace;
      const reading=(current<0?t("起点","Start"):name(current))+"　"+t("待查 ","Frontier ")+open.filter(Boolean).length;
      put("reading",reading+"　"+(key==="astar"?`g + h = ${g} + ${h} = ${g+h}`:key==="bfs"?t("深度 ","Depth ")+Math.max(0,trace.path.length-1):"g = "+g));
      put("cue",key==="astar"?t("h 取到终点的直线距离，向下取整。优先展开 g + h 最小的格子。","h is straight-line distance rounded down. Expand the smallest g + h."):
        key==="bfs"?t("按入队顺序取出，先查近处的格子。","Visit in queue order, nearest layer first."):t("g 记录从起点到这里的最低已知耗能。","g is the cheapest known energy cost to get here."));
    }else{
      const prev=study.frames[Math.max(0,k-1)];
      const gained=frame.owners.flatMap((owner,id)=>owner!==prev.owners[id]?[name(id)+" "+["",team(0),team(1),t("平分","split")][owner]]:[]);
      put("reading",frame.pos.map((id,i)=>team(i)+" "+name(id)).join("　"));
      put("cue",gained.join(" · ")||t("按累计耗能同时出发，观察谁先抵达。","Both boats start together. Watch the energy clock."));
    }
  }
  function displayResult(){
    const {status,par,fuel}=s();
    const used=par===null?0:par+2-Math.min(...fuel);
    const badge=status==="win"?"★".repeat(3+par-used):"";
    const summary=race()?breakdown():
      t(`最多用掉 ${used} 点。本图最省能走法只需 ${par} 点。`,`The busiest boat spent ${used}. The optimum for this map is ${par}.`);
    $("result").innerHTML=`<b>${badge} ${t("本局复盘","Debrief")}</b><p>${summary}</p>`;
    put("cue",t("可以回看最后一轮，或撤回一轮试另一条航线。","Replay the final round or undo it to try a different route."));
    put("tip",race()?t("打开航行记录，找出双方第一次争同一格的时刻。","Check the log. When did the boats first race for the same cell?"):
      status==="fail"?t("试试换个点灯顺序。点「提示一站」检查剩下的能量够不够。","Try a different order. Use Hint to see whether the beacons are still in reach."):
      t("换个点灯顺序，还能用同样的能量吗？","Can you light them in another order with the same energy?"));
  }
  function breakdown(){
    const {goals,owners}=s(),{points}=C.score(s());
    const lights=points.map((_,i)=>goals.reduce((n,g)=>n+(owners[g]===3?2.5:owners[g]===1<<i?5:0),0));
    const water=points.map((p,i)=>p-lights[i]);
    const split=t("灯塔分 ","Beacon points ")+lights.join(" ∶ ")+t("　水域分 "," · Water ")+water.join(" ∶ ");
    const center=goals[2];
    const claims=history.slice(1).flatMap(({paths},j)=>paths.flatMap((path,i)=>{
      const k=path.indexOf(center);
      return k>0?[{i,round:j+1,cost:energy(path.slice(0,k+1))}]:[];
    }));
    if(!claims.length)return split;
    const first=claims.sort((a,b)=>a.round-b.round||a.cost-b.cost)[0];
    const who=owners[center]===3?t("双方同时","Both boats"):team(first.i);
    return split+"<br>"+t(`第 ${first.round} 轮，${who}耗 ${first.cost} 点先到 ${name(center)}。`,
      `Round ${first.round} · ${who} first at ${name(center)} with ${first.cost} energy spent.`);
  }
  function render(){
    labels();
    const reviewing=study?.kind==="sail";
    const state=reviewing?history[study.round]:s(),active=playing()&&!study;
    const {frame,trace}=layers();
    const {points,lit}=C.score({...state,owners:frame.owners});
    const turn=Math.min(state.tick+(reviewing||!playing()?0:1),C.rounds);
    put("turn",t(`第 ${turn} / 3 轮`,`Round ${turn} / 3`)+" · "+(active?team(side)+t("选航线"," to plan"):modeLabel(state.mode)));
    put("objective",t("灯塔 ","Beacons ")+lit+" / "+state.goals.length);
    const mission=state.mode==="solo"?t("用一箱能量点亮三座灯塔","Light three beacons on one tank"):
      state.mode==="coop"?t("分头点亮五座灯塔","Split up to light five beacons"):
        t("抢灯塔，也抢沿途的水域","Race for beacons and water");
    const outcome={win:t("灯塔全亮了！","All beacons lit!"),fail:t("还有灯塔没亮","Some beacons are dark"),
      a:team(0)+t("获胜"," wins"),b:team(1)+t("获胜"," wins"),draw:t("平分秋色","A draw")};
    put("mission",playing()||reviewing?mission:outcome[state.status]);
    put("brief",race()?t("首占水域 1 分，灯塔 5 分，同时抵达平分。每轮补 8，最多留 2 点。","First claim earns 1 or 5 for a beacon. Ties split. Gain 8 per round and bank up to 2."):
      state.mode==="solo"?t("三轮内经过全部灯塔。每格耗 1、3 或 5 点，全程不补给。","Cross every beacon within three rounds. Cells cost 1, 3 or 5. No refill."):
      t("三轮内完成。两人各用一箱能量，青帆选好后，赤帆可以看着虚线来配合。","Three rounds. Each boat gets one tank. Coral can see Teal’s dotted route."));
    const previous=history[state.tick-1];
    $("teams").innerHTML=frame.pos.map((id,i)=>{
      const planned=state.mode==="coop"&&active&&locked[i];
      const tank=reviewing?previous.fuel[i]-Math.min(frame.time,energy(state.paths[i])):state.fuel[i]-(planned?energy(planned):0);
      const position=planned?name(id)+" → "+name(last(planned)):name(id);
      return `<div class="boat ${active&&i===side?"current":""}" data-side="${i}"><b>${team(i)} · ${position}</b><small>${t("能量 ","Energy ")}<strong>${tank}</strong>${race()?"　"+t("分数 ","Pts ")+`<strong>${points[i]}</strong>`:""}</small></div>`;
    }).join("");
    const pending=locked.length>0;
    $("undo").disabled=!!study||pending||!state.tick;
    $("review").hidden=!!study||pending||!state.tick;
    $("planning").hidden=$("tools").hidden=$("commit").hidden=!active;
    const mystery=study?.kind==="mystery";
    $("layout").classList.toggle("observing",!!study);
    $("study").hidden=!study||mystery;
    $("mystery").hidden=!mystery;
    $("result").hidden=playing()||!!study;
    $("tip").hidden=!!study;
    $("log").hidden=!state.tick||!!study;
    if(!study)$("entries").innerHTML=history.slice(1).map((h,j)=>
      `<p><button class="small" data-round="${j+1}">${t("回放第 "+(j+1)+" 轮","Replay round "+(j+1))}</button></p>`+
      h.paths.map((path,i)=>`<p>${team(i)} · ${energy(path)} ${t("点","energy")}<br>${path.map(name).join(" › ")}</p>`).join("")).join("");
    if(mystery)mysteryView();
    else if(study)displayStudy(frame,trace);
    else if(active){
      put("cue",t("点格子换终点。用「加途经点」串起多段航线，选好后出航。","Pick a cell. Pin a stop to join routes, then sail."));
      displaySearch();
    }else displayResult();
  }
  function stop(){
    clearInterval(timer);
    timer=null;
  }
  function advance(){
    if(study.k<study.max)study.k++;
    if(study.k===study.max){
      stop();
      if(study.auto)study=null;
    }
    render();
  }
  function play(){
    if(timer){stop();study.auto=false;}
    else{
      if(study.k===study.max)study.k=0;
      timer=setInterval(advance,study.kind==="sail"?330:360);
    }
    render();
  }
  function replay(auto=true,round=s().tick){
    const prev=history[round-1];
    const {frames}=C.timeline(prev,history[round].paths);
    study={kind:"sail",round,k:0,max:frames.length,frames:[{...prev,time:0},...frames],auto};
    if(auto)play();else render();
    followMap();
  }
  function paper(){
    const {map,goals,pos,mode,par}=s();
    const starts=map.starts.slice(0,pos.length);
    const row=(cells,tag)=>"<tr>"+cells.map(c=>`<${tag}>${c}</${tag}>`).join("")+"</tr>";
    const cells=map.costs.map((c,i)=>!c?"■":starts.includes(i)?(starts[0]===i?"A":"B"):goals.includes(i)?"★":c);
    const board=Array.from({length:7},(_,j)=>row([j+1,...cells.slice(11*j,11*j+11)],"td")).join("");
    const budget=par===null?C.income:par+2;
    $("paper").innerHTML=`<h2>${document.title} · ${modeLabel(mode==="cpu"?"duel":mode)} · ${map.seed}${map.spent?t(" 改图"," edited"):""}</h2>
      <p>${t(`每船起始 ${budget} 点。上下左右走，进格付能量，出发格免费。■ 禁行，★ 灯塔和港口进格耗 1。`,`Start with ${budget} per boat. Move one cell horizontally or vertically. Pay on entry. ■ is blocked. ★ beacons and ports cost 1. The starting cell is free.`)}</p>
      <p>${rule()}</p>
      <table>${row(["",..."ABCDEFGHIJK"],"th")}${board}</table>
      <h3>${t("三轮航海日志","Three-round log")}</h3>
      <p>${mode==="solo"?t("先写下想去的第一座塔。沿路给每个格子标上累计耗能，最后再决定要不要换个顺序。","Pick your first beacon. Mark the running cost on each cell you visit. Would a different order help?"):
        t("一人画路线，一人累加耗能，一人按到达时刻涂色。每轮交换任务。对抗时先各自写好，再同时亮出。","One charts, one totals the energy, one colours first arrivals. Rotate jobs. In a duel, write separately and reveal together.")}</p>
      <table class="log">${row(en?["Round","Route","Cost","Left","Pts / ★"]:["轮次","路线","耗能","剩余","分数 / ★"],"th")}${Array.from({length:3},(_,j)=>pos.map((_,i)=>row([(j+1)+(i?" B":" A"),"","","",""],"td")).join("")).join("")}</table>
      <p>${t("从 A4 到 F4，分别找一条步数最少和一条耗能最少的路。两条路在哪里分开，还是一路相同？","Go from A4 to F4. Where does a fewest-step route diverge from a least-energy route, if at all?")}</p>`;
  }
  $("setup").onsubmit=e=>{e.preventDefault();begin(s().mode,Number($("seed").value));};
  $("next").onclick=()=>begin(s().mode,(s().map.seed+1)%10000);
  $("modes").onclick=e=>{
    const mode=e.target.dataset.mode;
    if(mode&&mode!==s().mode)begin(mode,s().map.seed);
  };
  $("reset").onclick=()=>begin(s().mode,s().map.seed);
  $("lang").onclick=()=>{en=!en;tip="";render();};
  $("modal").oncancel=e=>{if(handoff)e.preventDefault();};
  $("accept").onclick=()=>{handoff=false;$("modal").close();};
  $("rules").onclick=()=>{stop();dialog(false);render();};
  $("print").onclick=()=>{stop();render();window.print();};
  window.addEventListener("beforeprint",paper);
  $("undo").onclick=()=>{history.pop();resetPlan();};
  $("review").onclick=()=>replay(false);
  $("entries").onclick=e=>{if(e.target.dataset.round)replay(false,Number(e.target.dataset.round));};
  function select(e){
    const cell=e.target.closest('[role="button"][data-id]');
    if(!cell)return;
    const id=Number(cell.dataset.id);
    aim(id);
    if(e.type==="keydown")$("chart").querySelector('[data-id="'+id+'"]').focus();
  }
  $("chart").onclick=select;
  $("chart").onkeydown=e=>{
    if(e.key===" "||e.key==="Enter"){e.preventDefault();select(e);}
  };
  $("rows").onclick=e=>{
    const choice=e.target.closest("[data-key]");
    if(choice){key=choice.dataset.key;tip="";render();}
  };
  $("pin").onclick=()=>{fixed=proposal().path;aim(last(fixed));followMap();};
  $("clear").onclick=()=>{fixed=[s().pos[side]];aim(last(fixed));};
  $("sail").onclick=()=>submit(proposal().path);
  $("wait").onclick=()=>submit([s().pos[side]]);
  $("hint").onclick=()=>{
    const plan=C.hint(s(),locked);
    const goal=plan.stops[side][0];
    tip=plan.par>s().par+2?t("剩余能量已经不够。撤回一轮，试试换个点灯顺序。","The tanks are too low. Undo a round and change the beacon order."):
      goal===undefined?t("可以停航，把剩下的灯塔交给搭档。","You can stay here and let the other boat finish."):
      t(`试试从本轮起点直奔 ${name(goal)}。最后一轮可加途经点。`,`Try ${name(goal)} from this round’s start. Pin stops in the last round.`);
    displaySearch();
  };
  $("inspect").onclick=()=>{
    study={kind:"search",k:0,max:result[key].events.length,auto:false};render();followMap();
  };
  $("detect").onclick=$("again").onclick=()=>{
    const options=keys.filter(k=>k!==study?.secret);
    const secret=options[Math.floor(draw()*options.length)];
    study={kind:"mystery",k:2,max:result[secret].events.length,secret,guess:null};
    render();followMap();
  };
  $("guesses").onclick=e=>{
    if(!e.target.dataset.guess)return;
    study.guess=e.target.dataset.guess;
    mysteryView();
  };
  $("more").onclick=()=>{study.k++;study.guess=null;render();};
  $("advance").onclick=()=>{stop();study.auto=false;advance();};
  $("play").onclick=play;
  $("return").onclick=$("close").onclick=()=>{stop();study=null;render();};
  $("track").oninput=()=>{stop();study.auto=false;study.k=Number($("track").value);render();};
  const raw=query.get("seed");
  begin(T.modes.includes(query.get("mode"))?query.get("mode"):"solo",/^[0-9]{1,4}$/.test(raw)?Number(raw):13);

  if(typeof window!=="undefined")window.occIdeaSample=()=>{
    if(handoff||study?.kind==="mystery"||study?.kind==="sail"||!playing()){
      const {map}=s();
      const owners=study?.kind==="sail"?study.frames[study.k].owners:s().owners;
      return {
        title:["哪种水域还值得争取？","Which waters are worth claiming?"],
        labels:[["未占格数","Unclaimed"],["已占格数","Claimed"],["每格耗能","Cost per cell"]],
        names:[["水道","Open"],["浅滩","Shoal"],["逆流","Current"]],
        rows:[1,3,5].map(cost=>{
          const cells=map.costs.flatMap((v,i)=>v===cost?[owners[i]]:[]);
          const claimed=cells.filter(Boolean).length;
          return [cells.length-claimed,claimed,cost];
        }),
        weight:[1,0,0],alternative:[1,0,-2]
      };
    }
    return {
      title:["这一段要少走几步，还是少耗能？","Fewer steps or less energy on this leg?"],
      labels:[["步数","Steps"],["耗能","Energy"],["展开格数","Expanded cells"]],
      names:keys.map(k=>[alg(k),alg(k)]),
      rows:keys.map(k=>[result[k].path.length-1,result[k].cost,result[k].events.length]),
      weight:[-1,0,0],alternative:[0,-1,-0.1]
    };
  };
})();
