"use strict";

(()=>{
  const S=Shipyard,T=Territory,C=Channels,M=ChannelMap;
  const $=id=>document.getElementById(id),put=(id,text)=>$(id).textContent=text;
  const q=new URLSearchParams(location.search),seed=q.get("seed");
  let en=q.get("lang")==="en",tab=["league","test","book"].includes(location.hash.slice(1))?location.hash.slice(1):"code";
  let board={seed:/^[0-9]{1,4}$/.test(seed)?Number(seed):13,edits:[]};
  const teams=Array.from({length:6},(_,i)=>S.preset(i)),book=[];
  let pair=[0,1],side=0,brush="look",count=3,n=5,sample=100;
  let game,frames,at=0,timer=null,busy=null,test=null,league=null,comparison=null,note="",left=0,right=0;
  const t=(a,b)=>en?b:a;
  const team=i=>String.fromCharCode(65+i)+t(" 队"," team");
  const names=()=>({first:t("第一轮","First round"),last:t("最后一轮","Last round"),behind:t("分数落后","Trailing"),
    ahead:t("分数领先","Ahead"),center:t("中塔未占","Centre unclaimed"),close:t("两格内有暗塔","Dark beacon within 2"),
    rich:t("能量多于 8","Over 8 energy"),always:t("其他情况","Otherwise")});
  const terms=()=>({beacon:t("灯塔","Tower"),water:t("水域","Water"),save:t("留能","Save"),pull:t("趋近","Pull"),width:t("宽度","Width")});
  const values={beacon:12,water:6,save:4,pull:4};
  const total=arr=>arr.join(" ∶ ");
  const sign=v=>(v>0?"+":"")+v;
  const btn=(action,title,attrs="")=>`<button data-action="${action}" ${attrs}>${title}</button>`;
  const pressed=on=>`aria-pressed="${on}"`;
  const pick=(kind,items,value,display=x=>x,label="")=>
    `<select data-pick="${kind}" ${label?'aria-label="'+label+'"':""}>${items.map(k=>
      `<option value="${k}" ${value===k?"selected":""}>${display(k)}</option>`).join("")}</select>`;
  const info=msg=>put("message",msg);
  const focusMap=()=>{if(matchMedia("(max-width:960px)").matches)$("chart").parentElement.parentElement.scrollIntoView();};
  const labels=()=>({code:t("编策略","Code"),league:t("联赛","League"),test:t("找反例","Stress test"),book:t("作品集","Portfolio")});
  const terrains=()=>({look:t("查看","Inspect"),1:t("架桥 1","Bridge 1"),3:t("浅滩 3","Shoal 3"),5:t("逆流 5","Current 5"),
    0:t("设礁","Block"),erase:t("还原格","Restore")});
  const active=()=>teams[pair[side]];
  function controls(){
    document.documentElement.lang=en?"en":"zh-CN";
    $("home").href=en?"index.html?lang=en":"index.html";
    document.title=t("算法工坊","Fleet Workshop");
    put("print",t("打印实验单","Print sheet"));
    const words={title:document.title,load:t("载入","Load"),newMap:t("下一张","Next"),lang:t("English","中文"),
      seedLabel:t("海图","Map"),yardTitle:t("造一张难住对手的海图","Build a tougher map"),
      manual:t("上船亲自打 ↗","Play by hand ↗"),step:t("单步","Step"),guideLabel:t("玩法、积分与搜索规则","Rules and scoring")};
    for(const [id,text] of Object.entries(words))put(id,text);
    $("seed").value=board.seed;
    $("timeline").setAttribute("aria-label",t("回放到达顺序","Arrival replay"));
    $("chart").setAttribute("aria-label",t("双向改图与航行回放","Mirrored map and replay"));
    const params=new URLSearchParams({seed:board.seed,mode:"duel",lang:en?"en":"zh"});
    if(board.edits.length)params.set("edits",JSON.stringify(board.edits));
    $("manual").href="channels.html?"+params;
    $("nav").innerHTML=Object.entries(labels()).map(([k,v])=>btn("tab:"+k,v,pressed(k===tab))).join("");
    $("brushes").innerHTML=["look","1","3","5","0","erase"].map(k=>btn("tool:"+k,terrains()[k],pressed(k===brush))).join("")+
      btn("reset",t("清图","Reset"),board.edits.length?"":"disabled");
    const spent=game.states[0].map.spent||0;
    put("budget",t(`工程预算还剩 ${M.budget-spent} / 8。开礁 3，设礁 2，改水流 1。`,`Budget ${M.budget-spent}/8. Open a reef for 3, block for 2, change water for 1.`));
    put("paintHint",t("选工具再点格子。左右同步改动，港口与塔不能改，所有水域必须连通。","Pick a tool and a cell. Changes mirror across the map. Keep every water cell connected. Ports and towers are fixed."));
    $("guideText").innerHTML=t(
      "<p>船从左右两港出发，普通水道和灯塔各耗 1 点。各自港口先得 1 分，之后首占水域得 1 分，灯塔得 5 分。同轮用能少的先到，同刻平分。每轮补 8 点，最多带走 2 点，末轮不留能。</p><p>每轮从上往下匹配第一条成立的规则。搜索按剩余能量分层，每层保留至多“宽度”条路线，同一终点最多三条。路线搜索只看本轮开始时的海图。</p><p>估值 = 新塔数 × 灯塔 + 新水域数 × 水域 + 结转能量 × 留能 − 终点到最近未访暗塔的横竖距离 × 趋近。途中按新地收益减距离代价筛选，停船时再计结转。预估没扣掉对方可能先抢走的格子，实际胜负始终按比赛积分。</p>",
      "<p>Open water and towers cost 1. Ports start with 1 point. First arrival earns 1 for water or 5 for a beacon. Energy spent is the clock. A tie splits the points. Gain 8 per round and bank up to 2 before the last round.</p><p>The first matching rule runs each round. The search keeps at most Width paths per remaining energy layer, with at most three per endpoint. Both teams see the same starting map.</p><p>Estimate = new beacons × Tower + new water × Water + carried energy × Save − Manhattan distance to the nearest unvisited dark beacon × Pull. Carry counts only when stopping. The search cannot know the other boat’s move. Actual points use first arrivals.</p>");
  }
  function scenario(){
    pause();
    game=S.match(board,...pair.map(i=>teams[i]));
    frames=[];
    for(let r=0;r<3;r++){
      const state=game.states[r];
      const {frames:events}=C.timeline(state,game.states[r+1].paths);
      frames.push({r,time:0,owners:state.owners,pos:state.pos});
      for(const event of events)frames.push({...event,r});
    }
    at=frames.length-1;
    $("timeline").max=at;
  }
  const ink=["#63ebc3","#ff9675"];
  const loc=id=>[id%11*60+30,Math.floor(id/11)*56+27];
  function sea(){
    const {r,time,owners,pos}=frames[at],state=game.states[r],map=state.map;
    const {points}=C.score({...state,owners});
    for(const [i,k] of ["blue","red"].entries())$(k).innerHTML=team(pair[i])+`<b>${points[i]}</b>`;
    const result=game.margin?team(pair[game.margin>0?0:1])+t("胜"," wins"):t("平局","Draw");
    put("tick",at===frames.length-1?result:t(`第 ${r+1} 轮 · ${time} 刻`,`Round ${r+1} · t ${time}`));
    let cells='<defs><linearGradient id="split" x2="1" y2="1"><stop offset=".5" stop-color="#178376"/><stop offset=".5" stop-color="#b4513f"/></linearGradient></defs>';
    let pieces="",routes="";
    const text=(x,y,n,c="#dcf3f8",size=15)=>`<text x="${x}" y="${y}" fill="${c}" font-size="${size}" text-anchor="middle">${n}</text>`;
    for(let x=0;x<11;x++)cells+=text(loc(x)[0],-3,String.fromCharCode(65+x));
    for(let y=0;y<7;y++)cells+=text(-11,loc(y*11)[1]+6,y+1);
    const changed=new Set(board.edits.flatMap(([i])=>[i,T.mirror(i)]));
    map.costs.forEach((cost,id)=>{
      const [x,y]=loc(id),tower=map.goals.includes(id),port=map.starts.includes(id);
      const fill=["","#117666","#9b4637","url(#split)"][owners[id]]||
        (tower?"#7b612f":!cost?"#0b293d":cost===5?"#753847":cost===3?"#595378":"#19566c");
      const border=changed.has(id)?"#fff":tower?"#ffd16e":"#95c9cf66";
      const label=T.name(id)+" "+(tower?t("灯塔","Beacon"):port?t("港口","Port"):cost?t("耗能 ","Cost ")+cost:t("礁石","Reef"));
      cells+=`<g data-id="${id}" tabindex="0" role="button" aria-label="${label}"><title>${label}</title><rect x="${x-27}" y="${y-24}" width="54" height="49" rx="9" stroke="${border}" stroke-width="${changed.has(id)?3:1}" fill="${fill}"/></g>`;
      if(!cost)pieces+=`<path d="M${x-21} ${y+13}l12-22 7 9 10-16 13 29Z" fill="#688892" stroke="#a5bfc0"/><path d="M${x+8} ${y-16}l-10 16 9 12Z" fill="#243d52"/>`;
      else if(tower)pieces+=text(x,y+10,"★","#ffe195",32);
      else if(port)pieces+=text(x,y+7,"⚑","#fcf0db",25);
      else if(cost>1)pieces+=text(x+13,y+17,cost,"#fff",19);
      else if(!owners[id])pieces+=`<path d="M${x-14} ${y}q7 -5 14 0t14 0" stroke="#83c7cd80" stroke-width="2" fill="none"/>`;
    });
    game.turns[r].forEach(({path},i)=>{
      let fuel=time;
      const done=path.filter((id,k)=>!k||(fuel-=map.costs[id])>=0);
      const points=ids=>ids.map(id=>loc(id).join(",")).join(" ");
      routes+=`<polyline stroke="${ink[i]}" opacity=".6" stroke-dasharray="3 9" points="${points(path)}"/><polyline stroke="#092837" stroke-width="8" points="${points(done)}"/><polyline stroke="${ink[i]}" points="${points(done)}"/>`;
      const [x,y]=loc(pos[i]),dx=pos[0]===pos[1]?(i?12:-12):0;
      pieces+=`<g transform="translate(${x+dx} ${y}) scale(${dx?.61:.88})" fill="${ink[i]}" stroke="#0a3045" stroke-width="2"><path d="M-24 6H24L15 17H-14Z"/><path d="M-17 3H0V-22Z"/><path d="M3 3H17L3-13Z" fill="#fff"/></g>`;
    });
    $("chart").innerHTML=cells+`<g pointer-events="none"><g fill="none" stroke-width="4" stroke-linejoin="round" stroke-linecap="round">${routes}</g>${pieces}</g>`;
    $("timeline").value=at;
    put("run",timer?t("暂停","Pause"):at===frames.length-1?t("▶ 重放比赛","▶ Replay"):t("▶ 继续","▶ Play"));
    $("step").disabled=at===frames.length-1;
    $("turns").innerHTML=[0,1,2].map(i=>btn("round:"+i,t(`第 ${i+1} 轮`,`R${i+1}`),pressed(i===r))).join("");
    put("calls",game.turns[r].map((m,i)=>team(pair[i])+t(` · 规则 ${m.index+1} · 耗 ${m.spent} · 搜 ${m.explored} 条`,` · rule ${m.index+1} · cost ${m.spent} · ${m.explored} paths`)).join("　"));
    if(tab==="code"&&$("trace"))trace();
  }
  function trace(){
    const {r}=frames[at],m=game.turns[r][side],rule=active()[m.index];
    const {water,beacon,pull,save}=rule;
    document.querySelectorAll(".block").forEach((el,i)=>el.classList.toggle("hit",i===m.index));
    $("trace").innerHTML=`<b>${team(pair[side])} · ${t("第 "+(r+1)+" 轮","Round "+(r+1))} · ${names()[rule.when]}</b>
      <p>${m.path.map(T.name).join(" › ")}</p>
      <p>${t("估值","Estimate")}　${m.towers}×${beacon} + ${m.water}×${water} + ${m.reserve}×${save} − ${m.gap}×${pull} = <strong>${m.rank}</strong></p>`;
  }
  function editor(){
    const rows=active(),used=rows.map(b=>b.when);
    const rules=rows.map((rule,i)=>{
      const last=i===rows.length-1;
      const choices=S.conditions.filter(c=>!used.includes(c)||c===rule.when);
      const cond=last?`<b>${names().always}</b>`:pick("when:"+i,choices,rule.when,k=>names()[k],t("条件 ","Condition ")+(i+1));
      return `<div class="block"><div class="line"><b>${i+1}</b>${cond}${last?"":`<div class="actions">${btn("up:"+i,"↑",i?"":"disabled")}${btn("down:"+i,"↓",i<rows.length-2?"":"disabled")}${btn("drop:"+i,"×",'aria-label="'+t("删除规则 ","Remove rule ")+(i+1)+'"')}</div>`}</div>
        <div class="weights">${Object.entries(terms()).map(([k,title])=>{
          const range=k==="width"?S.widths:Array.from({length:values[k]+1},(_,n)=>n);
          return `<label>${title}${pick("weight:"+i+":"+k,range,rule[k])}</label>`;
        }).join("")}</div></div>`;
    }).join("");
    return `<div class="line"><h2>${t("谁来掌舵？","Who takes the helm?")}</h2>${btn("swap",t("交换两港","Swap ports"),'class="mini"')}</div>
      <div class="actions">${pair.map((n,i)=>btn("side:"+i,(i?t("赤帆 ","Coral "):t("青帆 ","Teal "))+team(n),pressed(side===i))).join("")}</div>
      <div id="teams">${teams.map((_,i)=>btn("pick:"+i,team(i),pressed(pair[side]===i)+(side?' class="red"':"")+(pair[1-side]===i?" disabled":""))).join("")}</div>
      <p class="quiet">${t("每轮只执行第一条满足的规则。改数字，比赛立即重算。亮色块是本轮实际执行的规则。","The first matching rule runs. Change any value to rerun the match. The active block is highlighted.")}</p>
      <div id="program">${rules}</div>
      <div class="actions">${btn("add",t("＋ 条件","＋ Rule"),rows.length===6?"disabled":"")}${btn("default",t("恢复预设","Preset"))}${btn("record",t("保存这版","Save version"),'class="go"')}</div>
      <div id="trace"></div>`;
  }
  const stats=(values,text)=>`<div class="stats">${values.map((v,i)=>`<span><b>${v}</b>${text[i]}</span>`).join("")}</div>`;
  function leaguePanel(){
    const rows=league?.rows||[];
    return `<h2>${t("全班策略循环赛","Round robin")}</h2>
      <p class="quiet">${t("从 A 队起依次参赛。在编策略页选队，可修改程序或装入同学的版本。每对队伍每张图赛一局。胜 3 分，平 1 分，再比净胜和总得分。","Teams enter starting with A. Edit their rules or load classmates’ versions first. Each pair meets once per map. Win 3, draw 1. Ties go by margin, then score.")}</p>
      <div class="pair"><label>${t("队伍","Teams")} ${pick("count",[3,4,5,6],count)}</label><label>${t("地图","Maps")} ${pick("maps",[1,5,20],n)}</label>
      ${btn("race",t(`开赛 · ${n*count*(count-1)/2} 局`,`Run ${n*count*(count-1)/2} games`),'class="go"')}</div>
      <small>${setNote()}</small>
      ${!league?"":`<b>${t("赛果 · 起始海图 ","Results · initial map ")}#${league.origin.seed} · ${league.matches.length}${t(" 局"," games")}</b>
        <table><thead><tr>${(en?["Rank","Team","W/D/L","Pts","±","Fuel"]:["名次","队伍","胜/平/负","积分","净胜","耗能"]).map(h=>`<th>${h}</th>`).join("")}</tr></thead>
        <tbody>${rows.map(row=>`<tr><td>${row.rank}</td><td>${team(row.team)}</td><td>${row.wins}/${row.draws}/${row.losses}</td><td><b>${row.points}</b></td><td>${sign(row.diff)}</td><td>${league.energy[row.team]}</td></tr>`).join("")}</tbody></table>
        <label>${t("挑一场复盘","Review a game")}
        <select id="matches">${league.matches.map(({seed,score,a,b},i)=>`<option value="${i}">#${seed}　${team(a)} ${total(score)} ${team(b)}</option>`).join("")}</select></label>
        <div class="actions">${btn("review",t("载入这场","Load game"))}${btn("report",t("下载成绩单","Save results"))}</div>`}`;
  }
  const setNote=()=>t("首张用当前海图，保留工程改动。其后每次图号加 7919，逢万回绕，使用原始地形。","Start on this chart with its edits. Add 7919 modulo 10000 for each fresh, unedited map.");
  function testsPanel(){
    const target=test?.worst?.board||test?.first?.board;
    const both=pair.map(team).join(" × ");
    const detail=!test?"":test.before?
      `<div class="notice"><b>${t("试过的合法改动","Legal edits tried")} · ${test.tried}</b>
      ${test.worst?`<p>${T.name(test.worst.id)} ${T.mirror(test.worst.id)===test.worst.id?"":" + "+T.name(T.mirror(test.worst.id))} → ${terrains()[test.worst.cost]}</p>
       <p>${total(test.before)} → ${total(test.worst.score)}</p>
       <p>${test.worst.margin<0?t("找到青帆输掉的一张图。","Teal loses on this map."):t("这些改动里青帆没有输。这是净胜分最低的局面。","No loss here. This edit gives Teal its lowest margin.")}</p>`:t("没有可用改动。","No legal edits.")}</div>`:
      `${stats([test.wins,test.draws,test.losses],en?["Wins","Draws","Losses"]:["胜","平","负"])}
       <p>${t("青帆累计净胜 ","Teal margin ")}${sign(test.margin)} · ${t("耗能 ","Fuel ")}${test.energy} · ${t("搜索 ","Paths ")}${test.work}</p>
       <div class="notice">${target?t("第一张败图","First loss")+" #"+target.seed+"　"+total(test.first.score):t("样本内未发现败局，可以扩大样本或换对手。","No loss in this sample. Try more maps or another opponent.")}</div>`;
    return `<h2>${t("拆穿“每次都能赢”","Challenge an unbeaten streak")}</h2>
      <div class="line"><b>${both}</b>${btn("swap",t("交换两港","Swap ports"),'class="mini"')}</div>
      <p class="quiet">${t("固定双方程序。先在海图上亲手改一处，再试试让电脑穷举一次镜像改动，找青帆净胜分最低的版本。","Keep both programs fixed. Edit one pair by hand, or exhaust every legal single mirrored change to minimize Teal’s margin.")}</p>
      <div class="actions">${btn("challenge",t("只改一处，找最坏结果","Worst single edit"),'class="go"')}</div>
      <hr><h3>${t("换图测试","Different maps")}</h3>
      <div class="actions">${pick("sample",[10,100,1000],sample,i=>i+t(" 张"," maps"),t("样本量","Sample"))}
      ${btn("batch",t("跑完统计","Run all"))}${btn("find",t("首败即停","First loss"))}</div>
      <small>${setNote()}</small>${detail}
      ${target?`<div class="actions">${btn("try",t("载入这张图","Load this map"),'class="go"')}</div>`:""}`;
  }
  function bookPanel(){
    const versions=book.map((_,k)=>k);
    return `<h2>${t("策略作品集","Strategy portfolio")} · ${book.length} / ${S.limit}</h2>
     <p class="quiet">${t("保存两队的规则、海图和本局证据。关页前下载文件。导入会先重跑所有比赛，再追加到当前作品集。","Save both programs, the map and the evidence. Download before closing. Import replays all games before appending them.")}</p>
     <a href="shipyard.html?lang=${en?"en":"zh"}&amp;lesson=13#book" target="_blank" rel="noopener">${t("试一试 · 赢了这一张，换图还赢吗？","Try it · Does this win travel to new maps?")} ↗</a>
     <textarea maxlength="160" id="note" aria-label="${t("实验笔记","Notes")}" placeholder="${t("我改了什么？下次想试什么？请勿填写姓名。","What changed? What next? Leave names out.")}"></textarea>
     <div class="actions">${btn("record",t("保存这版","Save version"),'class="go"')}${btn("save",t("下载作品集","Download"),book.length?"":"disabled")}${btn("import",t("导入作品","Import"))}</div>
     ${book.length<2?"":`<h3>${t("同条件复赛","Controlled comparison")}</h3>
       <p class="quiet">${t("两个版本的青帆，分别挑战当前赤帆。起始海图和 20 张样本相同。","Each saved Teal program faces the current Coral on the same 20 maps, starting here.")}</p>
       <div class="actions">${pick("left",versions,left,k=>"V"+(k+1),t("旧版","Earlier"))} → ${pick("right",versions,right,k=>"V"+(k+1),t("新版","Later"))}
       ${btn("compare",t("比较","Compare"),left===right?"disabled":"")}</div>
       ${comparison?`<div class="notice">${comparison.map((v,k)=>`<p>V${1+(k?right:left)}　${t("胜平负 ","W/D/L ")}${v.wins}/${v.draws}/${v.losses}　${t("净胜 ","Margin ")}${sign(v.margin)}　${t("耗能 ","Fuel ")}${v.energy}　${t("搜索 ","Paths ")}${v.work}</p>`).join("")}</div>`:""}`}
     ${book.length?`<label>${t("把某一版的青帆交给","Assign a saved Teal program to")} ${pick("assign",teams.map((_,i)=>i),pair[side],team)}</label>`:""}
     <div>${versions.reverse().map(i=>`<div class="entry"><b>V${i+1} · #${book[i].board.seed}　${total(book[i].score)}</b>
        <small>${t("耗能 ","Fuel ")}${total(book[i].energy)} · ${t("搜索 ","Paths ")}${total(book[i].searched)}</small>
        <p id="memo${i}"></p>
        <div class="actions">${btn("restore:"+i,t("复原双方","Restore both"))}${btn("assign:"+i,t("分配青帆","Assign Teal"))}${btn("delete:"+i,t("移除","Remove"))}</div></div>`).join("")}</div>`;
  }
  function render(){
    controls();
    $("panel").innerHTML=busy?`<h2>${labels()[tab]}</h2><progress id="work" max="1"></progress><p id="done"></p>${btn("cancel",t("停止","Stop"))}`:
      ({code:editor,league:leaguePanel,test:testsPanel,book:bookPanel})[tab]();
    if(tab==="book"&&!busy){
      $("note").value=note;
      book.forEach((v,i)=>put("memo"+i,v.note));
    }
    sea();
  }
  function pause(){clearInterval(timer);timer=null;}
  function step(){
    if(at<frames.length-1)at++;
    if(at===frames.length-1)pause();
    sea();
  }
  function play(){
    if(timer)pause();
    else{
      if(at===frames.length-1)at=0;
      timer=setInterval(step,270);
    }
    sea();
  }
  function update(){
    test=league=comparison=busy=null;
    scenario();render();
  }
  function execute(iter,finish){
    pause();
    busy=iter;render();
    function slice(){
      if(busy!==iter)return;
      const start=performance.now();
      do{
        const {value,done}=iter.next();
        if(done){
          busy=null;finish(value);render();return;
        }
        $("work").value=value.done/value.total;
        put("done",value.done+" / "+value.total);
      }while(performance.now()-start<24);
      setTimeout(slice,0);
    }
    setTimeout(slice,0);
  }
  function download(data,file){
    const url=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:"application/json"}));
    const a=document.createElement("a");a.href=url;a.download=file+".json";a.click();
    setTimeout(()=>URL.revokeObjectURL(url),2000);
  }
  function remember(){
    if(book.length>=S.limit){info(t("作品集已满，请先下载并移除旧版本。","Download and remove older entries first."));return;}
    book.push(S.snapshot(board,...pair.map(i=>teams[i]),note));
    note="";comparison=null;right=book.length-1;left=Math.max(0,right-1);
    info(t(`已保存 V${book.length}。关页前在作品集下载。`,`Saved V${book.length}. Download the portfolio before closing.`));
    render();
  }
  function action(command){
    const [type,raw]=command.split(":"),i=Number(raw);
    const rows=active();
    info("");
    if(type==="cancel"){busy=null;render();return;}
    if(type==="tab"){busy=null;tab=raw;render();return;}
    if(type==="tool"){brush=raw;controls();return;}
    if(type==="round"){pause();at=frames.findIndex(frame=>frame.r===i);sea();return;}
    if(type==="record"){remember();return;}
    if(type==="save"){download({format:S.format,versions:book},"OCC-Fleet");return;}
    if(type==="import"){$("file").click();return;}
    if(type==="report"){
      download({format:"occ-fleet-report-1",teams:teams.slice(0,count),maps:n,...league},"OCC-Tournament");
      return;
    }
    if(type==="side"){side=i;render();return;}
    if(type==="race"){execute(S.tournament(teams.slice(0,count),board,n),v=>league={origin:board,...v});return;}
    if(type==="challenge"){execute(S.challenge(board,...pair.map(k=>teams[k])),v=>test=v);return;}
    if(type==="batch"||type==="find"){execute(S.testMaps(board,...pair.map(k=>teams[k]),sample,type==="find"),v=>test=v);return;}
    if(type==="compare"){
      const run=function*(){
        const out=[];
        for(const idx of [left,right])out.push(yield* S.testMaps(board,book[idx].pair[0],teams[pair[1]],20));
        return out;
      };
      execute(run(),v=>comparison=v);return;
    }
    if(type==="review"){
      const {a,b,seed}=league.matches[Number($("matches").value)];
      pair=[a,b];side=0;
      board=seed===league.origin.seed?league.origin:{seed,edits:[]};
      tab="code";test=comparison=null;
      scenario();render();focusMap();play();return;
    }
    if(type==="try"){board=test.worst?.board||test.first.board;tab="code";focusMap();}
    if(type==="reset")board={seed:board.seed,edits:[]};
    if(type==="swap"){pair.reverse();side=0;}
    if(type==="pick")pair[side]=i;
    if(type==="default")teams[pair[side]]=S.preset(pair[side]);
    if(type==="up"||type==="down"){
      const j=i+(type==="up"?-1:1);
      [rows[i],rows[j]]=[rows[j],rows[i]];
    }
    if(type==="add")rows.splice(rows.length-1,0,S.block(0,S.conditions.find(k=>!rows.some(row=>row.when===k))));
    if(type==="drop")rows.splice(i,1);
    if(type==="delete"){
      book.splice(i,1);left=0;right=Math.max(0,book.length-1);comparison=null;render();return;
    }
    if(type==="restore"){
      board=book[i].board;
      pair.forEach((k,j)=>teams[k]=S.program(book[i].pair[j]));
      tab="code";side=0;
    }
    if(type==="assign"){
      const slot=Number(document.querySelector('[data-pick="assign"]').value);
      teams[slot]=S.program(book[i].pair[0]);
      info(t("已分配给 ","Assigned to ")+team(slot));
    }
    update();
  }
  document.addEventListener("click",e=>{
    const el=e.target.closest("[data-action]");
    if(el&&!el.disabled)action(el.dataset.action);
  });
  $("panel").oninput=e=>{if(e.target.id==="note")note=e.target.value;};
  $("panel").onchange=e=>{
    if(!e.target.dataset.pick)return;
    const [type,index,key]=e.target.dataset.pick.split(":"),v=e.target.value;
    info("");
    if(type==="count"||type==="maps"){
      if(type==="count")count=Number(v);else n=Number(v);
      league=null;render();return;
    }
    if(type==="assign")return;
    if(type==="sample"){sample=Number(v);test=null;render();return;}
    if(type==="left"||type==="right"){
      if(type==="left")left=Number(v);else right=Number(v);
      comparison=null;render();return;
    }
    const rows=S.program(active()),i=Number(index);
    if(type==="weight")rows[i][key]=Number(v);
    if(type==="when"){
      const j=rows.findIndex(row=>row.when===v);
      if(j>=0)rows[j].when=rows[i].when;
      rows[i].when=v;
    }
    try{teams[pair[side]]=S.program(rows);}
    catch{info(t("灯塔和水域的权重不能同时为零。","Give water or beacons a positive weight."));render();return;}
    update();
  };
  function paint(e){
    const el=e.target.closest("[data-id]");
    if(!el||busy)return;
    const id=Number(el.dataset.id),map=game.states[0].map;
    if(brush==="look"){
      put("paintHint",T.name(id)+" · "+(map.costs[id]?t("耗能 ","Cost ")+map.costs[id]:t("礁石","Reef"))+"　"+
        game.states.slice(1).map((s,j)=>t("第 "+(j+1)+" 轮 ","R"+(j+1)+" ")+
          [t("未占","Free"),team(pair[0]),team(pair[1]),t("平分","Shared")][s.owners[id]]).join(" · "));
      return;
    }
    try{
      const old=game.score;
      board=S.mapEdit(board,id,brush==="erase"?null:Number(brush));
      update();
      info(T.name(id)+" · "+total(old)+" → "+total(game.score));
      if(e.type==="keydown")$("chart").querySelector('[data-id="'+id+'"]').focus();
    }catch(error){
      info(({cell:t("港口和灯塔的位置固定。","Keep ports and beacons unchanged."),
        cut:t("这会切断航道，换一格试试。","That would isolate a cell. Try elsewhere."),
        budget:t("预算不够，先还原几个格子。","Over budget. Restore some cells.")})[error.message]||t("改图无效。","Invalid terrain."));
    }
  }
  $("chart").onclick=paint;
  $("chart").onkeydown=e=>{if(e.key===" "||e.key==="Enter"){e.preventDefault();paint(e);}};
  $("timeline").oninput=e=>{pause();at=Number(e.target.value);sea();};
  $("step").onclick=()=>{pause();step();};
  $("run").onclick=play;
  function printLab(){
    const {map}=game.states[0];
    const row=(cells,tag="td")=>"<tr>"+cells.map(v=>"<"+tag+">"+v+"</"+tag+">").join("")+"</tr>";
    const cells=map.costs.map((v,i)=>map.goals.includes(i)?"★":map.starts.includes(i)?
      String.fromCharCode(65+pair[map.starts.indexOf(i)]):v||"■");
    const grid=Array.from({length:7},(_,y)=>row([y+1,...cells.slice(y*11,y*11+11)])).join("");
    const rule=teams[pair[0]][0];
    const title=t("一处改动能翻盘吗？","Can one change reverse the result?");
    $("paper").innerHTML=`<h2>${title} · #${board.seed} · ${pair.map(team).join(" × ")}</h2>
      <p>${t("各从自己的港口出发，横竖走。进格付能量，塔 ★ 和港口耗 1，礁 ■ 禁行。每轮补 8 点，结转至多 2 点。每港起始 1 分，首占水域得 1 分，塔得 5 分。同轮同时到达平分。","Start at your port with 1 point. Move up, down, left or right. Pay on entry. ★ and ports cost 1. Avoid ■. Gain 8 per round and carry up to 2. First arrival takes 1 per cell or 5 per beacon. Ties split points.")}</p>
      <table>${row(["",..."ABCDEFGHIJK"],"th")}${grid}</table>
      <h3>1　${t("先用铅笔走一轮","Try a round in pencil")}</h3>
      <p>${t("双方各画一条航线，再同时亮出。给每一步写上累计耗能，谁先抵达双方都经过的格子？","Draw one route per team and reveal together. Label each step with energy spent so far. Who reaches a shared cell first?")}</p>
      <div class="answer"></div>
      <h3>2　${t("写一个预测，只改一个条件","Make a prediction. Change one condition.")}</h3>
      <p>${team(pair[0])} · ${names()[rule.when]} · ${Object.entries(terms()).map(([k,label])=>label+" "+rule[k]).join("　")}</p>
      <p>${t("把第一条规则换到另一轮，或改一对镜像格。你猜哪队能多得分？为什么？","Move the first rule to another round or edit a mirrored pair. Who gains points, and why?")}</p>
      <div class="answer"></div>
      <h3>3　${t("用同一批地图复赛","Test both versions on the same maps")}</h3>
      <p>${t("在工坊保存改动前后的版本。固定对手与起始图，再用作品集比较 20 张图。","Save a version before and after the change. Keep the opponent and starting chart fixed. Compare 20 maps in Portfolio.")}</p>
      <table>${row(en?["Version","Change","Score","Wins","Margin"]:["版本","改动","本图比分","胜局数","净胜分"],"th")}${row(["V1","","","",""])}${row(["V2","","","",""])}</table>
      <p>${t("只看第一张图，你会做出同样的判断吗？","Would you have made the same choice after just one map?")}</p><div class="answer"></div>`;
  }
  window.addEventListener("beforeprint",printLab);
  $("print").onclick=()=>{pause();sea();window.print();};
  $("setup").onsubmit=e=>{e.preventDefault();board={seed:$("seed").valueAsNumber,edits:[]};info("");update();};
  $("newMap").onclick=()=>{board={seed:(board.seed+1)%10000,edits:[]};info("");update();};
  $("lang").onclick=()=>{en=!en;info("");render();};
  $("file").onchange=async e=>{
    const file=e.target.files[0];e.target.value="";
    if(!file)return;
    try{
      if(file.size>180000)throw Error();
      const rows=S.decode(JSON.parse(await file.text()));
      if(rows.length+book.length>S.limit)throw Error();
      book.push(...rows);right=book.length-1;left=Math.max(0,right-1);comparison=null;
      info(t(`已复算并导入 ${rows.length} 版。`,`Replayed and imported ${rows.length} versions.`));render();
    }catch{info(t("文件、证据或容量校验未通过，原作品保留。","File, evidence or capacity check failed. Portfolio unchanged."));}
  };
  if(q.has("edits")){
    try{
      const raw=q.get("edits");
      if(raw.length>120)throw Error();
      const edits=JSON.parse(raw);
      M.create(board.seed,edits);
      board.edits=edits;
    }catch{info(t("改图无效，使用原图。","Invalid edits. Using the original map."));}
  }
  if(q.get("lesson")==="13"){
    tab="book";board=S.mapEdit({seed:13,edits:[]},4,3);
    book.push(S.snapshot(board,teams[0],teams[1],t("第一轮优先抢塔。","Prioritize towers on the first round.")));
    teams[0][0].when="last";
    book.push(S.snapshot(board,teams[0],teams[1],t("仅将第一条规则改到最后一轮。","Only change the first rule to run on the last round.")));
    right=1;
  }
  update();
  if(book.length)action("compare");

  if(typeof window!=="undefined")window.occIdeaSample=()=>({
    title:["同一张海图上，计入耗能和搜索量后谁领先？","Who leads on this map when fuel and search count too?"],
    labels:[["全局得分","Score"],["总耗能","Energy"],["搜索路径数","Paths searched"]],
    names:pair.map(k=>[String.fromCharCode(65+k)+" 队","Team "+String.fromCharCode(65+k)]),
    rows:game.score.map((score,i)=>[score,game.energy[i],game.searched[i]]),
    weight:[1,0,0],alternative:[1,-0.5,-0.01]
  });
})();
