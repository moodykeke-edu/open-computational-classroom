"use strict";
(() => {
  const G=Territory, $=id=>document.getElementById(id);
  const params=new URLSearchParams(location.search);
  const option=(key,choices,fallback)=>choices.includes(params.get(key))?params.get(key):fallback;
  const seed=params.get("seed");
  const setup={
    mode:option("mode",G.modes,"solo"), strategy:option("strategy",G.algorithms,"bfs"),
    rival:option("rival",G.algorithms,"greedy"), seed:/^[0-9]{1,4}$/.test(seed)?Number(seed):13
  };
  let en=params.get("lang")==="en", history=[G.create(setup)], pending=[], timer=null;
  const readPref=k=>{try{return window.localStorage?.getItem(k)??null;}catch{return null;}};
  const writePref=(k,v)=>{try{window.localStorage?.setItem(k,v);}catch{}};
  const validTheme=v=>v==="auto"||v==="light"||v==="dark";
  let themePref=validTheme(params.get("theme"))?params.get("theme"):(validTheme(readPref("occ-theme"))?readPref("occ-theme"):"auto");
  let projectorOn=params.get("stage")==="large"?true:params.get("stage")==="normal"?false:readPref("occ-projector")==="on";
  const colorQuery=typeof window.matchMedia==="function"?window.matchMedia("(prefers-color-scheme: dark)"):null;
  function applyDisplay(){
    const resolved=themePref==="light"||themePref==="dark"?themePref:(colorQuery?.matches?"dark":"light");
    const root=document.documentElement;
    if(root.dataset)root.dataset.theme=resolved;
    root.setAttribute?.("data-theme",resolved);
    root.classList?.toggle("occ-projector",projectorOn);
  }
  colorQuery?.addEventListener?.("change",()=>{if(themePref==="auto"){applyDisplay();labels();}});
  const tr=(zh,english)=>en?english:zh;
  const state=()=>history[history.length-1];
  const put=(id,text)=>$(id).textContent=text;
  const modeName=mode=>({
    solo:tr("单人闯关","Solo quest"),coop:tr("双人配合","Co-op"),
    duel:tr("双人对抗","Two rivals"),cpu:tr("挑战电脑","Vs computer")
  })[mode];
  const team=i=>!i?tr("青帆","Teal"):setup.mode==="cpu"?tr("电脑","Computer"):tr("赤帆","Coral");
  const algo=key=>({
    bfs:tr("广度优先 BFS","Breadth-first (BFS)"),
    dfs:tr("深度优先 DFS","Depth-first (DFS)"),
    greedy:tr("贪心搜索","Greedy search")
  })[key];
  const describe=key=>({
    bfs:tr("按离起点的步数逐层扩张。同层的岛任选。","Expand in layers of steps from home. Choose any island in the nearest layer."),
    dfs:tr("从最新登陆的岛向前探。遇到死路就沿原路退到岔口，回退不耗拍。","Explore from the latest island. At a dead end, backtrack to a fork for free."),
    greedy:tr("先占离任一未亮灯塔最近的岛。横竖距离相加，暂不考虑礁石。灯全亮后朝对岸港口推进。","Minimize horizontal plus vertical distance to an unlit beacon, ignoring reefs. Once all are lit, head for the far port.")
  })[key];
  const mission=s=>({
    solo:tr("28 拍内点亮三座灯塔。每拍占一座岛，先猜哪座塔会最早亮。","Light all three beacons in 28 ticks. Claim one island per tick. Which beacon will light first?"),
    coop:tr(s.limit+" 拍内合力点亮五座灯塔。青帆从左、赤帆从右，各选一座岛，可以商量。","Light all five beacons together in "+s.limit+" ticks. Teal starts left, Coral right. Plan together."),
    duel:tr("18 拍比总分。每拍轮换谁先选，另一人请转身。两人选好一起揭晓。","Highest score after 18 ticks wins. Alternate who picks first. Look away during the other turn. Reveal together."),
    cpu:tr("18 拍比总分。电脑只看上拍的海图，同优先级时偏爱灯塔、争议岛和出口多的岛。","Outscore the computer in 18 ticks. It uses the previous map, breaking ties by beacons, contested land and exits.")
  })[s.mode];
  const compete=s=>s.mode==="cpu"||s.mode==="duel";
  const pointsRule=()=>tr("普通岛 1 分，灯塔 5 分。两队同拍抵达则平分，共同向外扩张。","1 point per island, 5 per beacon. Arrive together to share points and expand from the same island.");
  function actor(s){
    const order=s.mode==="duel"&&s.tick%2?[1,0]:s.teams===2&&s.mode!=="cpu"?[0,1]:[0];
    return order.find(i=>pending[i]===undefined&&G.frontier(s,i).length);
  }
  function outcome(s){
    if(s.status==="playing") return modeName(s.mode);
    if(s.status==="win") return tr("所有灯塔都亮了！","All beacons lit!");
    if(s.status==="fail") return tr("还有灯塔没亮","Beacons still dark");
    if(s.status==="draw") return tr("双方平局","A draw");
    return team(s.status==="a"?0:1)+tr("胜出"," wins");
  }
  function labels(){
    document.documentElement.lang=en?"en":"zh-CN";
    $("home").href=en?"index.html?lang=en":"index.html";
    document.title=tr("算法占岛","Island Race");
    put("title",document.title);
    put("lang",tr("English","中文"));
    put("stageBtn",projectorOn?tr("退出大屏","Normal text"):tr("大屏字号","Large text"));
    $("stageBtn").setAttribute("aria-pressed",String(projectorOn));
    put("themeBtn",themePref==="light"?tr("亮屏投影","Bright"):themePref==="dark"?tr("暗光机房","Dark"):tr("外观:自动","Theme: Auto"));
    $("themeBtn").setAttribute("aria-pressed",String(themePref!=="auto"));
    put("printView",tr("不插电 · 纸图","Paper game"));
    put("compare",tr("三算法同图赛","Compare searches"));
    put("channels",tr("航道争夺战 ↗","Channel Race ↗"));
    $("channels").href=`channels.html?mode=${setup.mode}&seed=${setup.seed}&lang=${en?"en":"zh"}`;
    put("step",tr("下一拍","Step"));
    put("back",tr("退一拍","Undo"));
    put("reset",tr("重来","Retry"));
    put("seedLabel",tr("种子","Seed"));
    put("apply",tr("载入","Load"));
    put("another",tr("换张图","New map"));
    put("leftLabel",team(0));
    put("rightLabel",team(1));
    put("trailLabel",tr("查看完整占岛顺序","Full search order"));
    put("closePaper",tr("回到对局","Back to game"));
    put("print",tr("打印空白海图","Print blank map"));
    put("restartHint",tr("更换算法会从本图起点重来。","Changing an algorithm restarts this map."));
    for(const [i,id] of ["left","right"].entries()){
      $(id).replaceChildren(...G.algorithms.map(key=>new Option(algo(key),key)));
      $(id).value=i?setup.rival:setup.strategy;
    }
    $("rightRow").hidden=setup.mode==="solo";
    $("modes").replaceChildren(...G.modes.map(mode=>{
      const button=document.createElement("button");
      button.textContent=modeName(mode);
      button.setAttribute("aria-pressed",String(mode===setup.mode));
      button.onclick=()=>{if(setup.mode!==mode) restart({mode});};
      return button;
    }));
    $("legend").innerHTML=tr("<b>★ 灯塔</b><span>▲ 暗礁</span><span>数字是登陆的拍数</span><span>亮边是可选岛</span>",
      "<b>★ Beacon</b><span>▲ Reef</span><span>Number = arrival tick</span><span>Bright rim = choice</span>");
    $("board").setAttribute("aria-label",tr("四邻接岛屿海图","Island chart with four-way links"));
  }
  const reef='<svg viewBox="0 0 48 36" aria-hidden="true"><path d="M4 28 14 9 22 19 29 5 44 28Z" fill="#072331" stroke="#67909f"/><path d="m14 9 4 11-7 6m18-21 3 13-8 7" fill="#547889"/><path d="M2 30q6-3 12 0t12 0t12 0t8 0" stroke="#94b8bb" fill="none"/></svg>';
  function board(s,who,cells){
    const area=$("board"),possible=new Set(cells.map(c=>c.id));
    area.className=who===1?"coral":"";
    let html="<span></span>";
    for(let x=0;x<G.width;x++) html+='<span class="axis">'+String.fromCharCode(65+x)+'</span>';
    s.owners.forEach((owner,i)=>{
      if(i%G.width===0) html+='<span class="axis">'+(Math.floor(i/G.width)+1)+'</span>';
      if(owner<0){html+='<span class="reef">'+reef+'</span>';return;}
      const beacon=s.goals.includes(i),can=possible.has(i),start=owner&&!s.order[i];
      const chosen=s.mode==="coop"&&pending.includes(i);
      const extra=(s.order[i]&&s.order[i]===s.tick?" last":"")+(can?" edge":"")+(chosen?" chosen":"");
      const cls=["", "a","b","both"][owner]+(beacon&&!owner?" goal":"")+extra;
      const label=G.name(i)+(beacon?tr(" 灯塔"," beacon"):"")+(can?tr(" 可占"," available"):"");
      const mark=owner?(start?(owner===1?"A":"B"):s.order[i])+(beacon?"<em>★</em>":""):
        chosen?"A":beacon?"★":can?"●":"";
      html+='<button class="isle '+cls+'" data-cell="'+i+'" aria-label="'+label+'" title="'+label+'" '+
        (can?"":"disabled")+'>'+mark+'</button>';
    });
    area.innerHTML=html;
  }
  function render(){
    const s=state(),who=actor(s),cells=who===undefined?[]:G.frontier(s,who);
    const active=s.status==="playing", {lit,points,islands}=G.score(s);
    board(s,who,cells);
    put("target",tr("灯塔 ","Beacons ")+lit+"/"+s.goals.length+tr("　已占岛 ","　Islands ")+islands);
    put("turn",tr("拍数 ","Tick ")+s.tick+" / "+s.limit);
    put("missionTitle",outcome(s));
    put("mission",mission(s));
    put("summary",compete(s)?pointsRule():tr("只走上下左右，避开暗礁。","Move up, down, left or right around the reefs."));
    $("readings").innerHTML=s.visits.map((list,i)=>'<div class="reading '+(i?"coral":"teal")+'">'+team(i)+' <strong>'+
      (compete(s)?points[i]:list.length)+'</strong> '+(compete(s)?tr("分","pts"):tr("岛","islands"))+"</div>").join("");
    const status=active?(timer?tr("正在演示。暂停后可手选亮边岛。","Running. Pause to pick a highlighted island."):
      who===undefined?tr("没有出口了，点下一拍让对方继续。","No exits. Step to let the other side continue."):
      team(who)+tr("选一座亮边岛。按「下一拍」让算法代选。"," picks a bright island. Step lets the algorithm choose.")):
      outcome(s)+(s.status==="win"?" ":tr("。",". "))+
        tr("换一种算法，第一处变化在哪一拍？","Try another algorithm. Which tick changes first?");
    put("cue",status);
    put("auto",timer?tr("暂停","Pause"):tr("演示","Run"));
    $("auto").disabled=!active||pending.length>0;
    $("back").disabled=!s.tick||pending.length>0;
    $("step").disabled=!active;
    const current=who===undefined?null:s.algorithms[who];
    if(current){
      const first=cells[0];
      const priority=current==="dfs"?tr("栈顶 ","top ")+G.name(first.from):
        current==="greedy"?tr("距目标 ","distance ")+first.priority:tr("第 ","layer ")+first.depth+tr(" 层","");
      put("trackLabel",team(who)+tr("前沿 · "," frontier · ")+priority);
      put("front",cells.map(c=>G.name(c.id)).join(" · "));
    }else{
      put("trackLabel",tr("本局海图","This map"));
      put("front",tr("种子 ","Seed ")+s.seed);
    }
    put("reason",current?describe(current):tr("复看占岛顺序，找出改变结果的选择。","Check the search order for a decision that changed the result."));
    $("trail").innerHTML=s.visits.map((v,i)=>'<p class="route"><b class="'+(i?"coral":"teal")+'">'+team(i)+'</b>　'+
      v.map(c=>G.name(c.id)).join(" → ")+"</p>").join("");
  }
  function stop(){
    if(timer!==null) clearInterval(timer);
    timer=null;
  }
  function restart(patch={}){
    stop();
    Object.assign(setup,patch);
    history=[G.create(setup)];
    pending=[];
    $("seed").value=setup.seed;
    labels();
    render();
  }
  function step(){
    if(state().status!=="playing") return;
    history.push(G.step(state(),pending));
    pending=[];
    if(state().status!=="playing") stop();
    render();
  }
  $("board").onclick=e=>{
    const button=e.target.closest("button[data-cell]");
    if(!button||button.disabled) return;
    stop();
    const s=state(), who=actor(s);
    if(who===undefined) return;
    pending[who]=Number(button.dataset.cell);
    const next=actor(s);
    if(next===undefined){step();return;}
    render();
    if(s.mode==="duel"){
      put("passTitle",tr("轮到","Pass to ")+team(next));
      put("passHint",tr("上家已选好，请转身。两人都选完才会揭晓。","First choice sealed. Look away until both players have chosen."));
      put("handoff",tr("开始选岛","Pick an island"));
      $("pass").showModal();
    }
  };
  $("handoff").onclick=()=>$("pass").close();
  $("pass").oncancel=e=>e.preventDefault();
  $("step").onclick=()=>{ stop();step(); };
  $("auto").onclick=()=>{
    if(timer!==null) {stop();render();return;}
    timer=setInterval(step,650);
    step();
  };
  $("back").onclick=()=>{stop();if(history.length>1)history.pop();render();};
  $("reset").onclick=()=>restart();
  $("left").onchange=e=>restart({strategy:e.target.value});
  $("right").onchange=e=>restart({rival:e.target.value});
  $("setup").onsubmit=e=>{e.preventDefault();if($("seed").checkValidity())restart({seed:$("seed").valueAsNumber});};
  $("another").onclick=()=>restart({seed:(setup.seed+1)%10000});
  $("stageBtn").onclick=()=>{projectorOn=!projectorOn;writePref("occ-projector",projectorOn?"on":"off");applyDisplay();labels();};
  $("themeBtn").onclick=()=>{themePref=themePref==="auto"?"light":themePref==="light"?"dark":"auto";writePref("occ-theme",themePref);applyDisplay();labels();};
  $("lang").onclick=()=>{en=!en;labels();render();};
  document.addEventListener("keydown",e=>{
    if(e.defaultPrevented||e.isComposing||e.ctrlKey||e.metaKey||e.altKey)return;
    if(document.body.classList?.contains("paper")||$("pass").open)return;
    if(e.target?.closest?.("input,select,textarea,summary,[contenteditable=true],[role=slider]"))return;
    if(e.key!=="PageDown"&&e.key!=="PageUp")return;
    e.preventDefault();
    if(e.repeat)return;
    const dir=e.key==="PageDown"?1:-1;
    if($("race").open){
      if(!race)return;
      haltRace();
      const cur=Number($("raceTime").value);
      const next=Math.max(0,Math.min(race.end,cur+dir));
      if(next!==cur)paintRace(next);
      return;
    }
    const target=$(dir>0?"step":"back");
    if(target&&!target.disabled)target.click();
  });
  document.addEventListener("visibilitychange",()=>{if(document.hidden&&timer!==null){stop();render();}});
  function sheet(){
    const s=history[0];
    let grid="<table><tr><th></th>";
    for(let x=0;x<G.width;x++) grid+="<th>"+String.fromCharCode(65+x)+"</th>";
    grid+="</tr>";
    s.owners.forEach((owner,i)=>{
      if(i%G.width===0) grid+="<tr><th>"+(Math.floor(i/G.width)+1)+"</th>";
      grid+="<td>"+(owner<0?"▲":owner===1?"A":owner===2?"B":s.goals.includes(i)?"★":"")+"</td>";
      if(i%G.width===G.width-1) grid+="</tr>";
    });
    const teams=s.algorithms.map((key,i)=>(i?"B":"A")+" · "+algo(key)).join("　　 ");
    const rules=s.teams===1?tr("从 A 出发，每拍在与己方领地相邻的空岛上写拍数。只走上下左右，不越过 ▲ 暗礁。★ 是灯塔。",
      "Start at A. Write the tick on one empty island beside your land. No diagonals or ▲ reefs. ★ marks a beacon."):
      tr("从 A、B 出发，每拍在己方领地相邻的空岛上写队号和拍数。只走上下左右，不越过 ▲ 暗礁。★ 是灯塔。各自在纸条上写坐标，再同时亮出。撞岛写 AB，双方都可从这里继续。没有出口的队伍停手。",
      "Start at A or B. Write your letter and tick on one empty neighbor of your land. No diagonals or ▲ reefs. ★ marks a beacon. Write coordinates privately and reveal together. Mark ties AB. Both teams may expand from AB. A blocked team passes.");
    $("sheet").innerHTML="<h2>"+document.title+"　"+modeName(s.mode)+tr("　种子 ","　Seed ")+s.seed+"</h2><p>"+teams+
      "</p><p>"+mission(s)+"</p>"+grid+"</table><p>"+rules+(compete(s)?" "+pointsRule():"")+"</p>"+
      [...new Set(s.algorithms)].map(a=>"<p><b>"+algo(a)+"</b>　"+describe(a)+"</p>").join("")+
      '<p class="blank">'+tr("先猜哪一拍能点亮第一座灯塔。实际用了几拍？","Predict the first beacon tick. How many ticks did it take?")+
      '</p><p class="blank">'+tr("只改一次选岛，哪一拍开始不同？","Change one choice. Which tick changes first?")+"</p>";
  }
  $("printView").onclick=()=>{
    stop();render();sheet();document.body.classList.add("paper");$("closePaper").focus();
  };
  $("closePaper").onclick=()=>{document.body.classList.remove("paper");$("printView").focus();};
  $("print").onclick=()=>window.print();
  window.addEventListener("beforeprint",()=>{stop();render();sheet();});
  let race=null,clock=null;
  function haltRace(){
    if(clock!==null)clearInterval(clock);
    clock=null;
  }
  function paintRace(tick){
    if(tick===race.end)haltRace();
    $("raceTime").value=tick;
    $("raceStep").disabled=tick===race.end;
    put("raceRun",clock!==null?tr("暂停","Pause"):tick===race.end?tr("再看一遍","Replay"):tr("同步演示","Run all"));
    put("raceTick",tr("第 "+tick+" 拍","Tick "+tick)+" / "+race.end);
    const places=[];
    $("tracks").innerHTML=race.runs.map(frames=>{
      const s=frames[Math.min(tick,frames.length-1)],path=s.visits[0],last=path[path.length-1].id;
      const {count,total}=G.progress(s), next=new Set(G.frontier(s,0).map(c=>c.id));
      const cells=s.owners.map((o,i)=>{
        const beacon=s.goals.includes(i);
        const style=o<0?"rock":o?"occupied"+(beacon?" lit":"")+(i===last?" latest":""):(beacon?"target":"")+(next.has(i)?" next":"");
        const value=o<0?"▲":o?s.order[i]||"A":beacon?"★":next.has(i)?"·":"";
        const target=s.task==="east"?i%G.width===G.width-1:s.targets.includes(i);
        return '<span class="'+style+(target?" checkpoint":"")+'" title="'+G.name(i)+'">'+value+'</span>';
      }).join("");
      const label=algo(s.algorithms[0]),done=s.status!=="playing";
      const message=done?(s.status==="win"?tr(s.tick+" 拍通关","Done at "+s.tick):tr("超时","Time up")):tr("最新 ","Latest ")+G.name(last);
      places.push(G.name(last));
      return '<figure><figcaption><b>'+label+'</b><br><small>'+count+' / '+total+'　'+message+'</small></figcaption><div class="micro">'+cells+'</div></figure>';
    }).join("");
    put("raceFocus",tick===race.fork&&tick>0?tr("首次分岔　","First split　")+places.join(" / "):
      tr("只换终点，谁先达标？","Change the finish line. Who wins?"));
  }
  function compare(task="beacons"){
    stop();render();haltRace();race=G.compare(state().seed,task);
    put("raceTitle",tr("三算法同图赛 · 种子 ","Search race · Seed ")+state().seed);
    put("leaveRace",tr("回到原局","Back to game"));
    put("beacons",tr("点亮三塔","Light all three"));
    put("survey",tr("摸清近岸","Survey nearby"));
    put("east",tr("先抵东岸","Reach the east"));
    for(const id of ["beacons","survey","east"])$(id).setAttribute("aria-pressed",String(task===id));
    const objective={
      beacons:tr("从 A 出发，28 拍内点亮三座灯塔。先猜谁快，再找第一处不同。","From A, light three beacons in 28 ticks. Guess the winner before finding the first split."),
      survey:tr("28 拍内探完从 A 走一两步能到的所有岛，虚线标出范围。","Visit every island one or two steps from A within 28 ticks. Look for dotted outlines."),
      east:tr("28 拍内先到最右一列。读数是向东推进了几列。","Reach the last column within 28 ticks. The number tracks columns advanced.")
    };
    put("racePrompt",objective[task]+(task==="beacons"?"":tr(" 只换计分目标，贪心仍追灯塔，灯全亮再找对岸港口。"," Only the goal changes. Greedy still seeks beacons first, then the far port.")));
    put("raceKey",tr("白边是下一拍可选岛，橙色是最近登陆，数字是到达拍数。并列时按程序默认顺序。","White outline marks candidates. Orange marks the latest landing. Numbers show arrival ticks. Ties use default order."));
    put("raceStep",tr("下一拍","Step"));
    put("raceFork",tr("首次分岔","First split"));$("raceFork").disabled=!race.fork;
    put("raceEnd",tr("看结果","Results"));
    $("raceTime").max=race.end;
    $("raceTime").setAttribute("aria-label",tr("同步拍数","Shared tick"));
    paintRace(0);if(!$("race").open)$("race").showModal();
  }
  for(const id of ["beacons","survey","east"])$(id).onclick=()=>compare(id);
  $("compare").onclick=()=>compare();
  $("leaveRace").onclick=()=>$("race").close();
  $("race").onclose=haltRace;
  $("raceTime").oninput=e=>{haltRace();paintRace(Number(e.target.value));};
  $("raceStep").onclick=()=>{haltRace();paintRace(Number($("raceTime").value)+1);};
  $("raceFork").onclick=()=>{haltRace();paintRace(race.fork);};
  $("raceEnd").onclick=()=>paintRace(race.end);
  $("raceRun").onclick=()=>{
    let tick=Number($("raceTime").value);
    if(clock!==null)haltRace();
    else{
      if(tick===race.end)tick=0;
      clock=setInterval(()=>paintRace(++tick),550);
    }
    paintRace(tick);
  };
  applyDisplay();
  restart();
  if(location.hash==="#compare")compare();

  if(typeof window!=="undefined")window.occIdeaSample=()=>{
    if(race&&$("race").open){
      const tick=Number($("raceTime").value);
      const frames=race.runs.map(run=>run[Math.min(tick,run.length-1)]);
      return {
        title:["只看当前这一拍，哪种算法进展更好？","Which search is ahead at this tick?"],
        labels:[["目标进度","Progress"],["已占岛数","Islands"],["已用拍数","Ticks"]],
        names:frames.map(f=>[f.algorithms[0].toUpperCase(),f.algorithms[0].toUpperCase()]),
        rows:frames.map(f=>[G.progress(f).count,G.score(f).islands,f.tick]),
        weight:[1,0,0],alternative:[5,0,-1]
      };
    }
    const s=state();
    if(s.teams===2)return {
      title:["改按占岛数量计分，谁领先？","Who leads if we count islands instead?"],
      labels:[["原分数","Points"],["占岛数","Islands"],["点亮灯塔","Beacons"]],
      names:[["青队","Teal"],["赤队","Coral"]],
      rows:G.score(s).points.map((score,i)=>[score,s.visits[i].length,s.visits[i].filter(c=>s.goals.includes(c.id)).length]),
      weight:[1,0,0],alternative:[0,1,0]
    };
    return {
      title:["优先去最近的灯塔，还是通路多的灯塔？","Prioritize nearby beacons or those with more approaches?"],
      labels:[["尚未点亮","Unlit"],["最近格距","Grid distance"],["相邻通路","Approaches"]],
      names:s.goals.map(id=>[G.name(id),G.name(id)]),
      rows:s.goals.map(id=>[Number(!s.owners[id]),Math.min(...s.visits[0].map(c=>G.distance(c.id,id))),
        G.neighbors(id,0).filter(j=>s.owners[j]>=0).length]),
      weight:[20,-1,0],alternative:[20,-1,2]
    };
  };
})();
