"use strict";
(()=>{
const $=id=>document.getElementById(id);
let en=new URLSearchParams(location.search).get("lang")==="en";
const tr=(zh,eng)=>en?eng:zh;
const names=i=>tr(["北","中","南"][i],["North","Mid","South"][i]);
const team=i=>tr(["青帆","赤帆"][i],["Teal","Coral"][i]);
const price=[1,2,4],effort=[32,256,2048],limits=[96,256,2048];
const modeName=i=>tr(["快算","精算","深算"][i],["Quick","Fine","Deep"][i]);
const label=t=>t?names((t-1)%3)+tr(t<=3?"线增援":"线聚光",t<=3?" rush":" focus"):tr("省电","Save");
const tip=t=>tr(["船","灯"][t],["Ships","Lights"][t]);
const sum=v=>v.reduce((a,b)=>a+b,0);
const plus=x=>x>0?"+"+x:String(x);
const vector=v=>v.join(" / ");
const draft=()=>({ships:[2,1,1],lights:[1,1,0],t:0});
const clone=a=>({ships:a.ships.slice(),lights:a.lights.slice(),t:a.t});
const fmt=x=>x===0?"0":Math.abs(x)<.0001?x.toExponential(2):x.toFixed(4);
const symbol=i=>i?"b":"a";
function moveText(m){
  return tr("船 ","Ships ")+vector(m.ships)+tr("　灯 ","　Lights ")+vector(m.lights)+" · "+label(m.t);
}
const button=(cmd,text,cls="",attr="")=>`<button type="button" data-go="${cmd}" class="${cls}" ${attr}>${text}</button>`;
const off=v=>v?"disabled":"";
const press=v=>'aria-pressed="'+v+'"';
let full=true;
let state,rows,side,move,locked,phase,credits,advice,strength,view,progress,job,raf,previous,loaded;
let mode="solo",difficulty="coach",league=null,fixture=-1,solverOpen=false;
let picks=[null,null],cpuSeed=1;
const teamName=i=>tr("第 "+(i+1)+" 组","Team "+(i+1));
const group=()=>mode==="league"?league.schedule[fixture]:null;
const crew=i=>group()?teamName(i?group().b:group().a):team(i);
const matchLabel=game=>teamName(game.a)+" × "+teamName(game.b);
const back=()=>button("close",tr("返回","Back"));
const allMoves=()=>rows.map(r=>[r.a,r.b]);
const automatic=()=>mode==="solo"||mode==="coop";
function briefing(){
  const box=$("brief");
  const choices=[["coach","陪练 · 盯高分航道","Practice · Targets valuable lanes"],["hunter","追击 · 盯住上一轮","Hunter · Tracks your last fleet"],["expert","高手 · 全局深算","Expert · Full-match search"]];
  const round=rows[view]?.before.round||state.round;
  let intro="",control="";
  if(automatic()){
    intro=mode==="coop"?tr("同队迎战电脑。船长先派船，灯塔员再布防，下一轮交换分工。","One crew against the CPU. Captain sends ships, keeper sets lights. Swap duties each round."):
      tr("你指挥青帆。让更多船进港，再设灯拦对手。","Command Teal. Deliver ships and stop the rival fleet.");
    control=`<select id="difficulty" aria-label="${tr("电脑对手","Opponent")}" ${off(rows.length||job||phase!=="plan")}>${choices.map(([k,z,e])=>`<option value="${k}" ${k===difficulty?"selected":""}>${tr(z,e)}</option>`).join("")}</select>`;
  }else if(mode==="pair")intro=tr("两人共用屏幕。青帆先部署，换手时转身。双方锁定后同时揭晓。","Teal plans first. Look away while the other player plans. Orders are revealed together.");
  else if(mode==="league"){
    const game=group(),actor=(round-1)%3;
    intro=`<b>${tr("第 "+(fixture+1)+" 场","Match "+(fixture+1))} / ${league.schedule.length}　${matchLabel(game)}</b>　${tr("每组轮岗 · 调船 "+(actor+1)+" 号，守灯 "+((actor+1)%3+1)+" 号，用电 "+((actor+2)%3+1)+" 号","Rotate jobs · Ships #"+(actor+1)+", lights #"+((actor+1)%3+1)+", energy #"+((actor+2)%3+1))}`;
    control=button("league",tr("积分与赛程","Standings"),"",off(side||job||raf));
  }else intro=tr("复盘中。点下方轮次，比较当时能选的战术。","Replay. Pick a round under the chart and compare tactics.");
  box.innerHTML=`<span>${intro}</span>${control}`;
}
function watch(row){
  if(!row){
    if(mode==="coop")return `<p>${tr("本轮船长","Captain")} <b class="gold">${state.round%2?"A":"B"}</b>　${tr("灯塔员","Keeper")} <b class="gold">${state.round%2?"B":"A"}</b></p><p>${tr("船长分配四艘船。灯塔员只调两盏灯。两人商量后，灯塔员决定是否耗电。","Captain assigns ships. Keeper places lights and chooses a tactic after discussion.")}</p>`;
    return `<div class="row"><span>${tr("预测对面哪条路船最多？","Which lane will carry the most rival ships?")}</span>
       <div class="chips">${[0,1,2].map(i=>button("pick-"+i,names(i),"",press(picks[side]===i)+" "+off(job))).join("")}</div></div>
      <small>${tr("选答。把增援也算上。并列最多都算猜中。","Optional. Count reinforcements. Ties count as hits.")}</small>`;
  }
  if(progress<1)return "";
  const hit=(r,i)=>{const fleet=Tide.deploy(i?r.a:r.b).fleet;return fleet[r.picks[i]]===Math.max(...fleet);};
  const notes=[0,1].flatMap(i=>{
    const rated=rows.slice(0,view+1).filter(r=>r.picks?.[i]!=null);
    if(!rated.length)return [];
    const total=rated.filter(r=>hit(r,i)).length;
    const here=row.picks[i]==null?"":names(row.picks[i])+" "+(hit(row,i)?"✓":"×")+"　";
    return [`<p>${crew(i)}　${here}${tr("预测命中","Predictions")} ${total} / ${rated.length}</p>`];
  });
  return notes.join("")+`<p class="hint">${tr("重新看一轮。多派两艘，能多得两艘的分吗？","Try another round. Would two more ships earn two more fares?")}</p>`;
}
function passCrew(){
  phase="defend";render();
  show(`<h2>${tr("轮到灯塔员","Keeper’s turn")}</h2><p>${tr("船队已就位。商量对手的路线，布两盏灯，再决定战术。","The fleet is set. Read the rival, place two lights and pick a tactic.")}</p>`,button("close",tr("接手布防","Set lights"),"primary"));
}
function leagueBoard(){
  if(!league){leagueSetup();return;}
  const index=league.results.length,match=league.schedule[index];
  const complete=!match;
  const ongoing=mode==="league"&&fixture===index;
  const line=match?`<p class="gold">${tr("第 "+(index+1)+" 场","Match "+(index+1))} / ${league.schedule.length}　${matchLabel(match)} ${match.bye===null?"":tr("　轮空 ","　Bye ")+teamName(match.bye)}</p>`:`<p class="gold">${tr("循环赛结束。并列冠军可共享名次。","League complete. Joint champions share their rank.")}</p>`;
  const entries=TideLeague.standings(league).map(r=>`<tr><td>${r.rank}</td><td>${teamName(r.team)}</td><td>${r.played}</td><td>${r.wins}/${r.draws}/${r.losses}</td><td>${plus(r.diff)}</td><td>${r.for}</td><td class="gold">${r.points}</td></tr>`).join("");
  const list=league.schedule.map((m,i)=>`<div class="row"><span>${i+1}　${matchLabel(m)}</span>${i<index?button("fixture-"+i,league.results[i].score.join(" ∶ ")+tr(" 复盘"," Replay")):i===index?tr("本场","Up next"):tr("待赛","Later")}</div>`).join("");
  const table=`<h2>${tr("小组循环赛","Team league")}</h2>${line}
  <table><thead><tr>${tr(["名次","组别","场","胜/平/负","净胜","得分","积分"],["Rank","Team","P","W/D/L","+/-","For","Pts"]).map(n=>`<th>${n}</th>`).join("")}</tr></thead><tbody>${entries}</tbody></table>
  <small>${tr("胜 3 分，平 1 分，负 0 分。同分依次比较净胜、总得分。只保存已打完的场次。","Win 3, draw 1, loss 0. Break ties by margin, then points scored. Only finished matches are saved.")}</small>
  <h3>${tr("各场回看","Match history")}</h3><div class="fixtures">${list}</div>`;
  show(table,back()+button("export",tr("保存联赛","Save league"))+button("setup",tr("另开联赛","New league"))+
    (complete?"":button(ongoing?"close":"join",ongoing?tr("继续本场","Resume match"):tr("开始本场","Start match"),"primary")),false,true);
}
function leagueSetup(){
  const options=[3,4,5,6].map(n=>`<option value="${n}">${tr(n+" 组，"+n*(n-1)/2+" 场",n+" teams, "+n*(n-1)/2+" matches")}</option>`).join("");
  show(`<h2>${tr("组队争夺海峡","Race for the strait")}</h2><p>${tr("一台电脑轮流打。每组调船、守灯、管电三人轮岗。每两组交手一次，每场五轮。人数较少也可兼任。","Share one computer. Rotate fleet, lights and energy duties. Every pair plays one five-round match. Small teams can double up.")}</p>
   <select id="teamCount" aria-label="${tr("小组数","Team count")}">${options}</select>
   <p class="gold">${league?tr("新联赛将覆盖旧赛程。请先保存。","A new league replaces this schedule. Save first."):tr("不需要姓名。可以保存赛程，下一节课继续。","No names needed. Save progress for the next class.")}</p>`,
   back()+(league?button("export",tr("保存联赛","Save league")):"")+button("load",tr("恢复联赛","Load league"))+button("create",tr("生成赛程","Build schedule"),"primary"));
}

function reset(nextMode="solo"){
  stop();mode=nextMode;fixture=mode==="league"?league.results.length:-1;
  cpuSeed=Math.floor(Math.random()*4294967296);
  state=Tide.initial();rows=[];credits=[8,8];loaded=false;fresh(0);
}
function fresh(who){
  side=who;full=true;phase="plan";view=-1;progress=0;move=draft();advice=null;strength=1;previous=null;
  solverOpen=false;
  if(!who){locked=null;picks=[null,null];}
  $("notice").textContent="";render();
}
function stop(){
  if(raf)cancelAnimationFrame(raf);raf=null;
  if(job){job.terminate();job=null;}
}
function chart(){
  const row=rows[view],w=row?.before||state;
  const a=row?row.a:side===0?move:null;
  const b=row?row.b:side===1?move:null;
  const params={values:Tide.values(w.round),a:a||draft(),b,through:row?.result.through||null,progress,en};
  if(!row&&side===1){params.a=null;params.b=move;}
  Strait.draw($("sea"),params);
}
function render(keepTimeline=false){
  document.documentElement.lang=en?"en":"zh-CN";
  $("home").href=en?"index.html?lang=en":"index.html";
  const title=tr("灯塔接力 · 潮汐对决","Beacon Relay · Tidal Duel");
  document.title=title;$("brand").textContent=title;
  const busy=job||side||raf;
  $("nav").innerHTML=[["solo","单人挑战","Solo"],["coop","双人配合","Co-op"],["pair","双人对抗","Duel"],["league","小组联赛","League"],["strategy","编策略","Strategy"]].map(([k,z,e])=>button(k,tr(z,e),"",press(mode===k)+" "+off(busy))).join("")+
    button("rules",tr("玩法","Rules"))+button("lang",tr("English","中文"))+button("reset",tr("新对局","New match"),"",off(job));
  briefing();
  const row=rows[view],w=row?.before||state;
  const ships=row&&progress>=1?row.result.next:w;
  const points=ships.score;
  const teamBox=i=>`<div class="team ${symbol(i)}"><div class="line"><h3>${crew(i)}${i===1&&automatic()?" · CPU":""}</h3><b>${points[i]}</b></div><div class="power" title="${tr("战术电量","Tactical energy")}">ϟ ${ships.energy[i]}<i>${Array.from({length:12},(_,j)=>`<span class="${j<ships.energy[i]?"on":""}"></span>`).join("")}</i></div></div>`;
  $("teams").innerHTML=teamBox(0)+`<div class="center"><strong>${tr("第 "+w.round+" 轮","Round "+w.round)} / 5</strong><small>${row?(progress<1?tr("航行中","In transit"):tr("已结算","Settled")):crew(side)+tr("布阵"," to plan")}</small></div>`+teamBox(1);
  $("sea").setAttribute("aria-label",tr("北中南三条航道，青帆从左向右，赤帆从右向左","North, middle and south lanes. Teal sails east, Coral sails west."));
  $("tides").innerHTML=Array.from({length:5},(_,i)=>{
    const inner=`<span>${tr("第 "+(i+1)+" 轮","Round "+(i+1))}</span><b>${Tide.values(i+1).join("  ")}</b>`;
    return row&&i<rows.length?button("review-"+i,inner,w.round===i+1?"now":"",off(progress<1)):`<div class="future ${w.round===i+1?"now":""}">${inner}</div>`;
  }).join("");
  if(!keepTimeline)$("caption").innerHTML=row?
    `<div class="line">${button("play",progress<1?(raf?tr("暂停","Pause"):tr("继续","Resume")):tr("回放","Replay"))}<input type="range" id="timeline" aria-label="${tr("进度","Progress")}" value="${Math.round(progress*1000)}" min="0" max="1000">${button("finish",tr("结算","Result"))}</div>`:
    tr("下方是每轮北、中、南的单船分值。双方同时攻防，五轮总分高者胜。","Values below are points per arrival in North, Mid and South. Highest total after five rounds wins.");
  $("panel").innerHTML=row?report(row):plan();
  $("watch").innerHTML=watch(row);
  $("foot").textContent=tr("战术电量开局 8，轮间回 2，上限 12。相同战术同路冷却一轮。","Start with 8 energy. Recover 2 between rounds, up to 12. Each tactic on its lane cools for one round.");
  $("files").innerHTML=button("case",tr("残局挑战","Endgame puzzle"),"",off(job||side===1||raf))+button("save",tr("保存复验包","Save replay"),"",off(!rows.length||job||side===1||progress>0&&progress<1))+button("load",tr("打开复验包","Open replay"),"",off(job||side===1||raf));
  chart();
}
function plan(){
  const legal=Tide.legal(state,side);
  const free=[4-sum(move.ships),2-sum(move.lights)];
  const captain=mode==="coop"&&phase==="plan",keeper=phase==="defend";
  const steps=(field,i,j)=>`<div class="helms">${[-1,1].map(d=>button("shift-"+field+"-"+i+"-"+(d<0?0:1),d<0?"−":"+","",off(job||(j===1?captain:keeper)||(d<0?!move[field][i]:!free[j]))+' aria-label="'+names(i)+' '+tip(j)+(d<0?' −':' +')+'"')).join("<b>"+move[field][i]+"</b>")}</div>`;
  const tactic=t=>button("t-"+t,(t?names((t-1)%3):tr("省电","Save"))+(state.blocked[side]===t&&t?" ❄":""),"",off(job||captain||!legal.some(a=>a.t===t))+" "+press(move.t===t)+' aria-label="'+label(t)+'"');
  const line=i=>`<tr><td><b>${names(i)}</b> <span class="gold">×${Tide.values(state.round)[i]}</span></td><td>${steps("ships",i,0)}</td><td>${steps("lights",i,1)}</td></tr>`;
  return `<section><div class="row"><h2 class="${symbol(side)}">${crew(side)} · ${captain?tr("调船","Captain"):keeper?tr("布防","Keeper"):tr("部署","Plan")}</h2><small>${legal.length} ${tr("种合法方案","legal plans")}</small></div>
  <p class="hint">${tr("先减再加。每盏灯拦一艘敌船，每路只有前三艘到港的船计分。","Use − then +. Each light stops one rival ship. Only the first three arrivals per lane score.")}</p>
  ${!keeper?`<div class="chips quick">${[["集中","Stack"],["三一分兵","Split 3 + 1"],["三路出击","Spread"]].map(([z,e],i)=>button("fleet-"+i,tr(z,e),"",off(job))).join("")}</div>`:button("revise",tr("请船长调整","Revise fleet"))}
  <table><thead><tr><th>${tr("航道","Lane")}</th><th>${tip(0)} · ${tr("余","left ")}${free[0]}</th><th>${tip(1)} · ${tr("余","left ")}${free[1]}</th></tr></thead><tbody>${[0,1,2].map(line).join("")}</tbody></table></section>
  <section><div class="row"><h3>${tr("战术","Tactic")} · <span class="gold">ϟ ${state.energy[side]} → ${state.energy[side]-Tide.cost(move.t)}</span></h3>${tactic(0)}</div>
  <div class="tactics"><b>${tr("增援","Rush")}<small>+2 ${tip(0)} · 4ϟ</small></b>${[1,2,3].map(tactic).join("")}
  <b>${tr("聚光","Focus")}<small>+2 ${tip(1)} · 3ϟ</small></b>${[4,5,6].map(tactic).join("")}</div></section>
  ${free.some(Boolean)?`<p class="planNote">${tr("请分完船和灯，再锁定。","Assign all units before sailing.")}</p>`:""}
  <div class="actions">${button("lock",captain?tr("交给灯塔员","Pass to keeper"):!automatic()&&!side?tr("锁定，交换屏幕","Lock & pass"):tr("锁定并出航","Lock & sail"),"primary "+symbol(side),off(job||free.some(Boolean)))}</div>
  ${job?`<p role="status" class="gold">${tr("计算中…","Solving…")}</p>`:""}
  ${mode==="coop"?"":`<details id="adviser" ${solverOpen?"open":""}><summary>${tr("请参谋推演","Ask the adviser")}　${tr("剩余额度","Credits")} ${credits[side]} / 8</summary>
  <select class="method" id="algorithm" aria-label="${tr("算法","Algorithm")}" ${off(job)}>
    <option value="match" ${full?"selected":""}>${tr("全局 · 逆向归纳","Match · Backward induction")}</option>
    <option value="round" ${!full?"selected":""}>${tr("本轮 · 预测式遗憾匹配","Round · Regret matching")}</option>
  </select>
  <div class="options"><select id="level" aria-label="${tr("求解精度","Iteration budget")}" ${off(job)}>${(full?limits:effort).map((n,i)=>`<option value="${i}" ${i===strength?"selected":""}>${modeName(i)} · ${full?"≤":""}${n} × · ${price[i]}${tr("点"," cr")}</option>`).join("")}</select>${button("solve",tr("推演","Analyse"),"",off(job||credits[side]<price[strength]))}</div>
  ${job?`<p class="gold">${tr("正在推演攻防策略…","Evaluating both strategies…")}</p>`:""}
  ${advice?`<div class="note analysis">${stats(advice)}<p>${tr("抽样建议","Sampled move")} · ${moveText(advice.action)} · −${Tide.cost(advice.action.t)}ϟ</p>${button("apply",tr("采用这份建议","Use this move"),"",off(job))}</div>`:""}
  </details>`}`;
}
function stats(s){
  const scope=s.full?tr("余下全场净胜分","Remaining match margin"):tr("单轮估值","Round utility");
  const work=s.full?s.pivots+"/"+s.iterations+tr(" 次换基"," pivots"):s.iterations+tr(" 次迭代"," iterations");
  return `<div>${s.pairs.toLocaleString("en-US")} ${tr("种对阵","pairs")}${s.full?" → "+s.reducedPairs:""} · ${work} · ${s.ms} ms</div>
    <div>${scope} [${fmt(s.lower)}, ${fmt(s.upper)}]</div><b>${tr("界差","Gap")} ${fmt(s.upper-s.lower)}</b>
    <details><summary>${tr("分兵概率与平均耗电","Split fleets and energy use")}</summary>${tr("基础船队分兵概率","Chance of splitting the base fleet")} ${(100*s.split).toFixed(1)}%<br>${tr("本轮平均战术耗电","Expected energy cost this round")} ${s.energy.toFixed(2)}ϟ<br>${s.odds.map((n,i)=>n>0.0005?`<div class="row"><span>${label(i)}</span><span>${(n*100).toFixed(1)}%</span></div>`:"").join("")}</details>`;
}
function compare(row,i){
  const me=i?row.b:row.a;
  const moves=[...new Set(Tide.legal(row.before,i).map(a=>a.t))];
  const body=moves.map(t=>{
    const a={...me,t};
    const r=Tide.step(row.before,i?row.a:a,i?a:row.b);
    const delta=r.points[i]-r.points[1-i];
    return `<tr class="${t===me.t?"gold":""}"><td>${t===me.t?"★ ":""}${label(t)}</td><td>${r.points[i]} ∶ ${r.points[1-i]}</td><td>${plus(delta)}</td><td>${r.next.energy[i]}</td></tr>`;
  }).join("");
  return `<details><summary>${crew(i)} · ${tr("只改战术，会怎样？","Change just the tactic")}</summary>
    <p class="hint">${tr("先猜哪招最值。船、灯和对手都不变，星号是原方案。余电含本轮结束时的回能。","Predict the best choice. Keep both layouts and the rival tactic. The star marks the original. Energy includes any recharge.")}</p>
    <table class="compare"><thead><tr><th>${tr("战术","Tactic")}</th><th>${tr("我 / 对手","Us / them")}</th><th>${tr("净胜","Net")}</th><th>ϟ</th></tr></thead><tbody>${body}</tbody></table></details>`;
}
function report(row){
  const w=row.before,r=row.result;
  if(progress<1)return `<h2>${tr("两岸同时放行","Fleets underway")}</h2><p class="hint">${tr("看清每盏灯拦住了哪条航道上的船。金色标记来自战术增援。","Watch which lane each light covers. Gold marks show extra units.")}</p>`+
    [row.a,row.b].map((m,i)=>`<div class="note"><strong class="${symbol(i)}">${crew(i)}　−${r.spent[i]}ϟ</strong><p>${moveText(m)}</p></div>`).join("")+
    `<div class="actions">${button("finish",tr("直接看结果","Show outcome"),"primary")}</div>`;
  const finished=state.round===6,last=view===rows.length-1;
  const total=r.next.score,diff=total[0]-total[1],margin=r.points[0]-r.points[1];
  const victory=diff===0?tr("平局","Draw"):crew(Number(diff<0))+tr("获胜"," wins");
  const best=[Tide.best(w,0,row.b),Tide.best(w,1,row.a)];
  const next=last?finished&&mode==="league"?button("league",tr("查看积分与下一场","Standings and next match"),"primary"):finished||loaded?button("reset",tr("再来一场","New match"),"primary"):button("next",tr("进入下一轮","Next round"),"primary"):button("latest",tr("回到最新一轮","Latest round"),"primary");
  const data=i=>`<div><b class="${symbol(i)}">${crew(i)}</b>　${moveText(i?row.b:row.a)}　−${r.spent[i]}ϟ</div>`;
  return `<section><div class="row"><div><h2>${finished&&last?tr("全场 · ","Final · ")+victory:tr("本轮得分","Round score")}</h2><small>${crew(0)+tr(" 本轮分差"," round margin")} ${plus(margin)}</small></div>
    <strong class="score"><span class="a">${finished&&last?total[0]:r.points[0]}</span> ∶ <span class="b">${finished&&last?total[1]:r.points[1]}</span></strong></div>
    <table><thead><tr><th>${tr("每船","Value")}</th><th class="a">${crew(0)} · ${tr("到 / 拦","in / lost")}</th><th class="b">${crew(1)} · ${tr("到 / 拦","in / lost")}</th></tr></thead><tbody>
    ${Tide.values(w.round).map((v,j)=>`<tr><td>${names(j)} ×${v}</td>${[0,1].map(i=>`<td>${r.through[i][j]} / ${r.caught[i][j]}</td>`).join("")}</tr>`).join("")}
    <tr><td>${tr("本轮","Round")}</td><td>+${r.points[0]}</td><td>+${r.points[1]}</td></tr></tbody></table>
    <div class="hint">${data(0)}${data(1)}</div>
    <small class="gold">${tr("每路前三艘计分。超出泊位的船","Only three score per lane. Overflow")} · ${[0,1].map(i=>crew(i)+" "+sum(r.through[i].map(n=>Math.max(n-3,0)))).join(" / ")}</small></section>
    <section><h3>${tr("如果早知道对手的安排","With the rival plan revealed")}</h3>
    <p class="hint">${tr("锁住对手的布阵，穷举你当时能下的每一步。只比较本轮分差。","Fix the rival move and test every legal reply. This compares round margins only.")}</p>
    ${compare(row,0)}${compare(row,1)}
    ${best.map(({action,margin:high},i)=>`<details><summary>${crew(i)} · ${tr("最多可改善 ","could gain ")}${high-(i?-margin:margin)} ${tr("分","pts")}</summary>
    <div class="note">${moveText(action)}<br>${tr("最佳净胜","Best margin")} ${plus(high)} · ${Tide.legal(w,i).length} ${tr("种方案","plans")}</div></details>`).join("")}
    ${row.cpu?`<details><summary>${tr("电脑推演记录","CPU solver log")}</summary><div class="note analysis">${stats(row.cpu)}</div></details>`:""}
    <div class="actions">${next}</div></section>`;
}
function animate(){
  if(raf)cancelAnimationFrame(raf);
  const start=performance.now()-progress*3900;
  function tick(time){
    progress=Math.min(1,Math.max(0,(time-start)/3900));
    if(progress>=1){raf=null;render();return;}
    chart();$("timeline").value=Math.round(1000*progress);raf=requestAnimationFrame(tick);
  }
  raf=requestAnimationFrame(tick);render();
}
function finish(){
  stop();progress=1;render();
}
function resolve(a,b,cpu=null){
  const result=Tide.step(state,a,b);
  rows.push({a,b,result,before:state,cpu,picks:picks.slice()});state=result.next;
  if(mode==="league"&&state.round===6)league=TideLeague.record(league,allMoves());
  view=rows.length-1;phase="report";side=0;locked=null;advice=null;progress=0;
  if(matchMedia("(prefers-reduced-motion: reduce)").matches)finish();else animate();
}
function notify(text){$("notice").textContent=text;}
function show(html,buttons,mandatory=false,wide=false){
  $("modal").classList.toggle("wide",wide);
  $("help").innerHTML=html;$("accept").innerHTML=buttons;
  $("modal").oncancel=e=>{if(mandatory)e.preventDefault();};
  if(!$("modal").open)$("modal").showModal();
  $("modal").scrollTop=0;
}
function puzzle(choice){
  const open=choice===undefined;
  const example=Workshop.trial(true);
  const headline=tr("第四轮 · 要花三点电多赢一分吗？","Round four · Pay three energy for one point?");
  let content=`<h2>${headline}</h2>`;
  if(open){
    content+=tr(
      `<p>18 平。青帆还有 3 点电，赤帆有 4 点。北、中、南各值 3、1、2 分。你在复盘青帆的最后两轮。</p>
      <p>你的四艘船都走北线，两盏灯守中线。对手北、中各有一盏灯，六艘船全部冲中线。每路只有三个计分泊位。</p>
      <p>省电能赢 9 比 3，中线聚光能赢 9 比 2。末轮对手会把四艘船、两盏灯全摆在北线，选择省电。你将重新布阵，争取最高净胜分。</p>
      <h3>你现在怎么选？</h3>`,
      `<p>Tied at 18. Teal has 3 energy, Coral has 4. North, Mid and South pay 3, 1 and 2. You are reviewing Teal’s last two rounds.</p>
      <p>All four of your ships sail North. Both lights cover Mid. Coral defends North and Mid with one light each and sends six ships down Mid. Each lane has three scoring berths.</p>
      <p>Save wins 9–3. Mid focus wins 9–2. In the final round Coral will put all four ships and both lights on North and save. You can then choose the best reply.</p>
      <h3>What will you do now?</h3>`);
    show(content,button("close",tr("返回","Back"))+button("guess-focus",label(5),"primary b")+button("guess-save",label(0),"primary"));
    return;
  }
  const other=Workshop.trial(false);
  const table=[other,example].map((v,i)=>{
    const chosen=(i===1)===choice;
    return `<tr class="${chosen?"gold":""}"><td>${chosen?"★ ":""}${label(i?0:5)}</td><td>${v.fourth.next.energy[0]}ϟ</td><td>${v.plans}</td><td>${v.last.points.join(" ∶ ")}</td><td>${v.last.next.score.join(" ∶ ")}</td></tr>`;
  }).join("");
  content+=`<p>${tr("★ 是你的选择。末轮锁定对手的打法，穷举青帆所有合法方案。","★ marks your choice. We tested every legal Teal reply to the specified final move.")}</p>
  <table class="compare"><thead><tr><th>${tr("第 4 轮","R4")}</th><th>${tr("下轮电量","Energy")}</th><th>${tr("方案","Plans")}</th><th>${tr("第 5 轮","R5")}</th><th>${tr("全场","Final")}</th></tr></thead><tbody>${table}</tbody></table>
  <h3>${tr("少赢一分，最终多赢三分。","Give up one point now. Finish three further ahead.")}</h3>
  <p>${tr("省下的电够中线增援，末轮中、南两路各满三个泊位。若用聚光，末轮只剩两点电，最多送四艘。这个结论依赖对手的末轮部署。","Saving buys a Mid rush. You fill all three berths in both Mid and South. Focus leaves just two energy and four ships. This result depends on Coral’s final move.")}</p>`;
  for(const v of [example,other]){
    content+=`<div class="note"><b>${label(v.moves[3][0].t)} → ${tr("末轮","R5")}</b><br>${moveText(v.moves[4][0])}</div>`;
  }
  content+=`<p>${tr("把对手的一盏灯从北线挪到南线，再试一遍。","What if Coral moves one light from North to South?")}</p>`;
  show(content,button("case",tr("再猜一次","Try again"))+button("close",tr("回到对局","Back to match"),"primary"));
}
function rules(){
  if(raf){stop();render();}
  const guide=tr(
  `<h2>灯塔接力 · 潮汐对决</h2>
  <p>北线一艘值 3 分。你会把船都放在北线，还是赌对手已经把灯全搬过去了？五轮之后，总分高的队伍获胜。</p>
  <h3>一边送信，一边守灯</h3><p>每轮把 4 艘船、2 盏灯分在北、中、南三路。先按减号收回，再按加号调出。对手和你同时揭晓。每盏灯拦下同路的一艘敌船。每条航道每队只有三个计分泊位。先拦截，剩下的船最多有三艘乘本路分值。各路分数相加，多余的船不结转。</p>
  <h3>16 点电，够几次全速？</h3><p>初始 8，轮间回 2，上限 12。每轮选一项。增援多 2 艘船，花 4 点。聚光多拦 2 艘，花 3 点。省电不消耗。❄ 表示上轮刚用过，不能连续两轮在同一路使用同一项战术。</p>
  <h3>要算到哪一轮？</h3><p>每队有 8 点独立计算额度。快算、精算、深算分别花 1、2、4 点。高手每轮全局深算。陪练优先高分航道，追击会根据上一轮的船队布防。双方只看公开局面，从各自算出的概率分布里抽一份方案。</p>
  <p><b>全局</b>从第五轮往回推，把下一轮的电量、冷却和此后的分差也算进去。每个局面都求解两队同时出招的零和博弈。每个局面用单纯形法求解，不断补入双方的最佳反制。换基上限分别是 96、256、2048 次，收敛后提前结束。</p>
  <p><b>本轮</b>用预测式遗憾匹配迭代 32、256 或 2048 次。前四轮按本轮分差加上回能前余电差的一半估值。末轮只看分差。</p>
  <p>每方最多 630 套方案。箭头前后是本轮所有对阵数和最终参与求解的子矩阵大小。换基次数仅统计当前局面，毫秒包含后续推演。让对方挑最克制我方概率分布的方案，可算下界，反过来算上界。界差越小，该模型的期望值越确定。抽中的单次方案仍可能输。只有揭晓后才会穷举克制对手这一步的打法。</p>
  <p>电量与计算额度是游戏资源。毫秒是本机求解用时，不是设备耗电量。复验包只存已揭晓的双方决策，读入时重算得分。两人轮流时，布阵期间请另一方转身。</p>`,
  `<h2>Beacon Relay · Tidal Duel</h2>
  <p>North pays three points a ship. Send everyone north, or bet that your rival has already moved both lights there? The higher total after five rounds wins.</p>
  <h3>Deliver and defend</h3><p>Assign four ships and two lights to North, Mid and South. Use minus to recall a unit and plus to place it. Both plans are revealed together. Each light stops one rival ship in its lane. Each side has three scoring berths per lane. After interception, multiply up to three arrivals by the lane value and add the three scores. Surplus ships do not carry over.</p>
  <h3>Sixteen energy for five rounds</h3><p>Start with 8, recover 2 between rounds and store up to 12. Rush adds two ships for 4 energy. Focus intercepts two extra ships for 3. Save costs nothing. A snowflake marks a tactic that must cool for one round on that lane.</p>
  <h3>How far ahead?</h3><p>Each side gets 8 solver credits. Quick, Fine and Deep cost 1, 2 and 4. Expert uses Deep every round. Practice targets value. Hunter tracks your previous fleet. Both advisers and CPU draw a move from a probability distribution based on public information alone.</p>
  <p><b>Full match</b> works backwards from round five. Each simultaneous zero-sum game includes the future value of energy and cooldowns. The solver adds best replies for both sides. The simplex method can use up to 96, 256 or 2,048 pivots at each position and stop early.</p>
  <p><b>This round</b> runs predictive regret matching for 32, 256 or 2,048 iterations. Utility is the round margin plus half the energy difference before recharge. Only the margin counts in round five.</p>
  <p>Each side has up to 630 plans. The arrow links the full pairing count to the final restricted matrix size. Pivots refer to the current position. Timing includes later positions. Test each mixture against its strongest counter to find the lower and upper bounds. A small gap means a tight estimate of the expected value in that model. A single draw can still lose. Only after both plans are revealed can you inspect the best reply to the actual rival move.</p>
  <p>Energy and credits are game resources. Milliseconds measure solver time on this device. A replay saves revealed moves and recomputes the scores. Look away while the other team plans in pass-and-play mode.</p>`);
  show(guide,button("close",tr("知道了","Got it"),"primary"));
}
function analyse({state,side,count,full}){
  const start=performance.now();
  const sol=(full?Horizon:Tide).solve(state,side,count);
  const {pairs,iterations,pivots,reducedPairs,lower,upper,actions,probs}=sol;
  const odds=Array(7).fill(0);
  let split=0,energy=0;
  probs.forEach((p,i)=>{const a=actions[i];odds[a.t]+=p;energy+=Tide.cost(a.t)*p;if(!a.ships.includes(4))split+=p;});
  const action=Tide.sample(sol,Math.random());
  return {full,pairs,iterations,pivots,reducedPairs,lower,upper,action,odds,split,energy,ms:+(performance.now()-start).toFixed(1)};
}
function compute(cpu){
  const i=cpu?1:side,count=cpu?2048:(full?limits:effort)[strength];
  if(job||(!cpu&&credits[i]<price[strength]))return;
  const input={state,side:i,count,full:cpu||full};
  const code=[createTide,createHorizon,analyse].map(f=>f.toString()).join("\n")+
    "\nconst Tide=createTide(),Horizon=createHorizon();onmessage=event=>postMessage(analyse(event.data));";
  function done(summary){
    job=null;
    if(cpu)resolve(clone(move),summary.action,summary);
    else{credits[i]-=price[strength];advice=summary;render();}
  }
  function local(){
    const marker={terminate(){}};job=marker;
    setTimeout(()=>{
      if(job!==marker)return;
      try{
        done(analyse(input));
      }catch{job=null;render();notify(tr("求解未完成，额度已保留。","Solver unavailable. Credits preserved."));}
    },25);
  }
  try{
    const url=URL.createObjectURL(new Blob([code],{type:"text/javascript"}));
    let worker;
    try{worker=new Worker(url);}finally{URL.revokeObjectURL(url);}
    job=worker;
    worker.onmessage=e=>{if(job!==worker)return;worker.terminate();done(e.data);};
    worker.onerror=e=>{e.preventDefault();if(job===worker){worker.terminate();local();}};
    worker.postMessage(input);
  }catch{local();}
  render();
}
function handoff(){
  locked=clone(move);
  $("panel").replaceChildren();$("watch").replaceChildren();
  $("sea").getContext("2d").clearRect(0,0,$("sea").width,$("sea").height);
  show(`<h2>${tr("轮到 ","Pass to ")+crew(1)}</h2><p>${crew(0)+tr(" 已封存，请转身后交换屏幕。"," is locked in. Look away before passing the screen.")}</p>`,button("accept",tr("开始布阵","Start planning"),"primary b"),true);
}
let labs=[{...TideStrategy.medium},{...TideStrategy.medium,route:"avoid"}],batch=null,seed=42,count=30;
function strategy(){
  const labels={
    route:[["航线","Route"],["追高分","High value"],["避上轮灯","Avoid lights"],["随机","Random"]],
    split:[["船队","Fleet"],["4 · 0 · 0","4 · 0 · 0"],["3 · 1 · 0","3 · 1 · 0"],["2 · 1 · 1","2 · 1 · 1"]],
    guard:[["布防","Guard"],["守高分","High value"],["追上轮船","Track rival"],["两路各一灯","Split lights"]],
    power:[["用电","Power"],["只增援","Rush"],["只聚光","Focus"],["留电决胜","Reserve"],["全场省电","Save"]]
  };
  const strings=pair=>tr(...pair);
  const body=Object.entries(TideStrategy.options).map(([key,values])=>{
    const title=strings(labels[key][0]);
    return `<tr><td>${title}</td>${labs.map((config,i)=>`<td><select aria-label="${"AB"[i]+" "+title}" data-program="${key}" data-slot="${i}">${values.map((v,k)=>`<option value="${v}" ${v===config[key]?"selected":""}>${strings(labels[key][k+1])}</option>`).join("")}</select></td>`).join("")}</tr>`;
  }).join("");
  const names=tr(["强攻","追击","游击"],["Rush","Hunter","Roamer"]);
  let out="";
  if(batch){
    const results=batch.map((r,i)=>`<tr><td>${"AB"[i]}</td><td>${r.wins}/${r.draws}/${r.losses}</td><td>${(r.margin/count).toFixed(2)}</td><td>${(r.spent/count).toFixed(2)}ϟ</td></tr>`).join("");
    const games=batch[0].games.map((g,i)=>`<option value="${i}">${i+1} · ${names[g.bot]}　A ${g.score.join("∶")} / B ${batch[1].games[i].score.join("∶")}</option>`).join("");
    const changed=Object.keys(labs[0]).filter(k=>labs[0][k]!==labs[1][k]);
    out=`<h3>${tr("实战结果","Results")}</h3><table><thead><tr><th></th><th>${tr("胜/平/负","W/D/L")}</th><th>${tr("场均净胜","Mean margin")}</th><th>${tr("场均用电","Mean cost")}</th></tr></thead><tbody>${results}</tbody></table>
    <small>${changed.length===1?tr("只改了","Changed only ")+strings(labels[changed[0]][0]):changed.length===0?tr("两种程序相同，核对两组结果。","Identical programs should match."):tr("同时改了多个条件。只改一个再试。","Several settings differ. Try changing just one.")}</small>
    <div class="row options"><select id="trial" aria-label="${tr("查看场次","Match")}">${games}</select>${[0,1].map(i=>button("trial-"+i,tr("回看 ","Watch ")+"AB"[i])).join("")}</div>`;
  }
  show(`<h2>${tr("给船队编一套策略","Program the fleet")}</h2><p>${tr("预测哪套策略更省电。A、B 各自对战强攻、追击、游击三种电脑，种子和对手顺序相同。","Predict which program uses less energy. Both face Rush, Hunter and Roamer in the same order with the same seeds.")}</p>
    <table class="matrix"><thead><tr><th></th><th class="a">A</th><th class="b">B</th></tr></thead><tbody>${body}</tbody></table>
    <small>${tr("船数按航线优先级分配。留电决胜会在前四轮预留至少 4 电给下一轮。","Ship counts follow route priority. Reserve keeps at least 4 energy available for the next round.")}</small>
    <div class="row options"><label>${tr("种子","Seed")}<input id="seed" type="number" min="0" max="99999" step="1" required value="${seed}"></label>
    <select id="count" aria-label="${tr("场次","Matches")}">${[3,30,300].map(n=>`<option ${n===count?"selected":""} value="${n}">${tr("每套 "+n+" 场",n+" per side")}</option>`).join("")}</select>${button("run",tr("运行对照","Run both"),"primary")}</div>
    <div id="results" aria-live="polite">${out}</div>`,back(),false,true);
}
function runPrograms(){
  if(!$("seed").reportValidity())return;
  seed=$("seed").valueAsNumber;count=Number($("count").value);
  batch=labs.map(config=>TideStrategy.run(config,seed,count));
  strategy();
  $("results").scrollIntoView({block:"nearest"});
}
function saveData(value,name){
  const url=URL.createObjectURL(new Blob([JSON.stringify(value)],{type:"application/json"}));
  const a=document.createElement("a");a.href=url;a.download=name+".json";a.click();setTimeout(()=>URL.revokeObjectURL(url),3000);
}
function save(){
  saveData({format:"occ-tide-1",moves:allMoves(),predictions:rows.map(r=>r.picks)},"OCC-Tidal-Duel-"+rows.length);
}
function review(data){
  const {records,w}=Workshop.review(data);
  previous={records,w};
  show(`<h2>${tr("查看 "+records.length+" 轮复盘？","Review "+records.length+" rounds?")}</h2><p>${tr("已从第一轮重算。打开后将替换当前对局。","Recomputed from round one. Opening replaces this match.")}</p>`,back()+button("confirmLoad",tr("查看复盘","View replay"),"primary"));
}
$("open").onchange=async e=>{
  const file=e.target.files[0];e.target.value="";if(!file)return;
  const original=state;
  try{
    if(file.size>100000)throw Error();
    const data=JSON.parse(await file.text());
    if(state!==original||job||side||raf||$("modal").open)return;
    if(data?.format==="occ-tide-league-1"){
      const checked=TideLeague.decode(data);
      previous={checked};
      show(`<h2>${tr("恢复小组联赛？","Restore a league?")}</h2>
        <p>${checked.results.length} / ${checked.schedule.length} ${tr("场已复算。将覆盖当前赛程和对局。","matches recomputed. Replaces this league and match.")}</p>`,back()+button("restore",tr("恢复联赛","Restore league"),"primary"));
    }else review(data);
  }catch{notify(tr("文件无效，原比赛已保留。","Invalid file. Your match is unchanged."));}
};
function changeMode(next){
  if(raf){stop();render();}
  if((!rows.length&&!side&&!job)||loaded||state.round===6){$("modal").close();reset(next);return;}
  show(`<h2>${tr("重新开局？","Start over?")}</h2><p>${tr("这将替换当前对局。请先保存已揭晓的轮次。","This replaces your match. Save revealed rounds first.")}</p>`,
    back()+button("start-"+next,tr("开始新局","Start over"),"primary"));
}
document.addEventListener("change",e=>{
  const el=e.target;
  if(el.id==="difficulty"&&!rows.length&&!job)difficulty=el.value;
  if(el.dataset.program||el.id==="count"||el.id==="seed"){
    if(el.dataset.program)labs[Number(el.dataset.slot)][el.dataset.program]=el.value;
    batch=null;$("results").replaceChildren();
  }
  solverOpen=$("adviser")?.open||false;
  if(e.target.id==="algorithm"&&!job){full=e.target.value==="match";advice=null;render();$("algorithm").focus({preventScroll:true});}
  if(e.target.id==="level"&&!job){strength=Number(e.target.value);advice=null;render();$("level").focus({preventScroll:true});}
});
document.addEventListener("input",e=>{
  if(e.target.id==="seed"){batch=null;$("results").replaceChildren();}
  if(e.target.id!=="timeline")return;
  const wasDone=progress===1,wasRunning=Boolean(raf);
  stop();progress=Number(e.target.value)/1000;
  if(wasDone!==(progress===1)||wasRunning){
    render(true);
    const cap=$("caption");
    cap.querySelector('[data-go="play"]').textContent=progress<1?tr("继续","Resume"):tr("回放","Replay");
  }else chart();
});
document.addEventListener("click",e=>{
  const el=e.target.closest("button[data-go]");if(!el||el.disabled)return;
  solverOpen=$("adviser")?.open||false;
  const action=el.dataset.go;
  const [key,field,k,d]=action.split("-");
  if(key==="rules"){rules();return;}
  if(key==="case"){puzzle();return;}
  if(key==="guess"){puzzle(field==="save");return;}
  if(key==="lang"){en=!en;render();return;}
  if(key==="close"){$("modal").close();return;}
  if(key==="accept"){$("modal").close();fresh(1);return;}
  if(key==="start"){$("modal").close();reset(field);return;}
  if(["solo","pair","coop"].includes(key)){if(mode!==key)changeMode(key);return;}
  if(key==="reset"){changeMode(loaded||mode==="league"&&state.round===6?"solo":mode);return;}
  if(key==="league"){leagueBoard();return;}
  if(key==="setup"){leagueSetup();return;}
  if(key==="create"){
    const next=TideLeague.create(Number($("teamCount").value));
    if(mode==="league")reset("solo");
    league=next;leagueBoard();return;
  }
  if(key==="restore"){
    const saved=previous.checked;$("modal").close();reset("solo");league=saved;leagueBoard();return;
  }
  if(key==="join"){changeMode("league");return;}
  if(key==="export"){saveData(TideLeague.encode(league),"OCC-League-"+league.results.length);return;}
  if(key==="fixture"){review({format:"occ-tide-1",moves:league.results[Number(field)].moves});return;}
  if(key==="strategy"){strategy();return;}
  if(key==="run"){runPrograms();return;}
  if(key==="trial"){review({format:"occ-tide-1",moves:batch[Number(field)].games[Number($("trial").value)].moves});return;}
  if(key==="confirmLoad"){
    $("modal").close();stop();mode="review";loaded=true;phase="report";side=0;advice=locked=null;
    state=previous.w;rows=previous.records;previous=null;view=rows.length-1;notify("");finish();return;
  }
  if(job)return;
  if(key==="save"){save();return;}
  if(key==="load"){$("modal").close();$("open").click();return;}
  if(phase==="report"){
    if(key==="play"){
      if(raf){stop();render();}
      else{if(progress===1)progress=0;animate();}
    }else if(key==="finish")finish();
    else if(key==="review"||key==="latest"){view=key==="latest"?rows.length-1:Number(field);finish();}
    else if(key==="next"&&!loaded&&state.round<=5)fresh(0);
    return;
  }
  if(key==="fleet"){
    const value=Tide.values(state.round);
    const order=[0,1,2].sort((a,b)=>value[b]-value[a]);
    const numbers=[[4,0,0],[3,1,0],[2,1,1]][Number(field)];
    order.forEach((lane,j)=>move.ships[lane]=numbers[j]);
  }
  else if(key==="revise"){move.lights=draft().lights;move.t=0;phase="plan";}
  else if(key==="pick")picks[side]=picks[side]===Number(field)?null:Number(field);
  else if(key==="shift")move[field][Number(k)]+=Number(d)?1:-1;
  else if(key==="t")move.t=Number(field);
  else if(key==="apply")move=clone(advice.action);
  else if(key==="solve"){compute(false);return;}
  else if(key==="lock"){
    if(mode==="coop"&&phase==="plan"){passCrew();return;}
    if(automatic()){
      if(difficulty==="expert")compute(true);
      else resolve(clone(move),TideStrategy.play(difficulty==="coach"?TideStrategy.medium:TideStrategy.bots[1],state,1,allMoves(),cpuSeed));
    }
    else if(!side)handoff();
    else resolve(locked,clone(move));
    return;
  }
  render();
  const again=document.querySelector('[data-go="'+action+'"]');
  if(again&&!again.disabled)again.focus({preventScroll:true});
});
window.addEventListener("resize",()=>{if(!$("modal").open)chart();});
reset();
if(location.hash==="#puzzle")puzzle();
if(location.hash==="#strategy")strategy();
if(location.hash==="#league")leagueBoard();
if(location.hash==="#coop")reset("coop");
if(location.hash==="#duel")reset("pair");

if(typeof window!=="undefined")window.occIdeaSample=()=>{
  if(batch&&$("modal").open&&$("results"))return {
    title:["把用电也算进去，哪套策略领先？","Which program leads after accounting for energy?"],
    labels:[["胜场","Wins"],["累计净胜","Total margin"],["累计耗电","Energy used"]],
    names:[["策略 A","Program A"],["策略 B","Program B"]],
    rows:batch.map(r=>[r.wins,r.margin,r.spent]),
    weight:[1,0,0],alternative:[0,1,-0.5]
  };
  const rounds=[1,2,3,4,5];
  return {
    title:["假设四艘都抵达，多派一艘走北线还是南线？","If all four arrive, send the extra ship north or south?"],
    labels:[["北线单价","North fare"],["中线单价","Mid fare"],["南线单价","South fare"]],
    names:rounds.map(i=>["第 "+i+" 轮","Round "+i]),
    rows:rounds.map(i=>Tide.values(i)),weight:[2,1,1],alternative:[1,1,2]
  };
};
})();
