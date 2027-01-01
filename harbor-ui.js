"use strict";

(()=>{
  const H=Harbor,P=HarborProgram,$=id=>document.getElementById(id);
  const q=new URLSearchParams(location.search);
  const modes=["solo","coop","duel","cpu"],teams=[0,1,2,3,4];
  const colors=["#106a66","#5359ad","#ba4627","#1977a2","#8c5c12"];
  const goals=[3,2,4];
  let en=q.get("lang")==="en",mode=modes.includes(q.get("mode"))?q.get("mode"):"cpu";
  const readPref=k=>{try{return window.localStorage?.getItem(k)??null;}catch{return null;}};
  const writePref=(k,v)=>{try{window.localStorage?.setItem(k,v);}catch{}};
  const validTheme=v=>v==="auto"||v==="light"||v==="dark";
  let themePref=validTheme(q.get("theme"))?q.get("theme"):(validTheme(readPref("occ-theme"))?readPref("occ-theme"):"auto");
  let projectorOn=q.get("stage")==="large"?true:q.get("stage")==="normal"?false:readPref("occ-projector")==="on";
  const colorQuery=typeof window.matchMedia==="function"?window.matchMedia("(prefers-color-scheme: dark)"):null;
  function applyDisplayPrefs(){
    const resolved=themePref==="light"||themePref==="dark"?themePref:(colorQuery?.matches?"dark":"light");
    const root=document.documentElement;
    if(root.dataset)root.dataset.theme=resolved;
    root.setAttribute?.("data-theme",resolved);
    root.classList?.toggle?.("occ-projector",projectorOn);
  }
  colorQuery?.addEventListener?.("change",()=>{if(themePref==="auto"){applyDisplayPrefs();render();}});
  applyDisplayPrefs();
  let game=P.start(/^\d{1,4}$/.test(q.get("seed"))?Number(q.get("seed")):13);
  let task=P.course(game.state.seed),fileGoal="auto",savedRules=null,savedBlocks=null;
  let pane=q.get("inquiry")==="1"?"inquiry":q.get("mode")==="fog"?"fog":"fight",phase="plan",mission=0,side=0,locked=null,order;
  let rows=P.preset(0),level=2,rival=2,examples=null,roundIndex=0;
  let rate=4,charged=null;
  let watch=null,timer=null,speed=1,chartCount=5,arena=null,boost=0,epoch=0;
  let testSide=0,trial=null,botCount=0;
  const sampleRule=()=>({hp:2,energy:1,limit:null});
  let rule=sampleRule(),scored=null,reported=null,playForPoints=false;
  const t=(zh,eng)=>en?eng:zh;
  const st=()=>game.state;
  const last=a=>a[a.length-1];
  const team=i=>i?t("赤港","Coral"):t("青港","Teal");
  const captain=i=>t(["我的程序","冰帆","铁甲","南风","回声"][i],["My fleet","Ice Sail","Ironclad","Southerly","Echo"][i]);
  const names=()=>({
    cpu:t("挑战电脑","Vs CPU"),solo:t("单人闯关","Quests"),coop:t("双人配合","Co-op"),duel:t("双人对抗","Duel"),
    fog:t("雾港","Fog"),design:t("关卡设计","Design"),breed:t("育种场","Evolution"),museum:t("博物馆","Museum"),
    fight:t("攻防战","Battle"),inquiry:t("谁算赢？","Who wins?"),code:t("编程台","Program"),lab:t("策略生态","Ecology"),
    swift:t("快艇","Skiffs"),swarm:t("蜂群","Swarm"),armor:t("装甲舰","Armor"),
    none:t("留能","Save"),bolt:t("速射塔","Bolt"),frost:t("冰塔","Frost"),splash:t("浪涌塔","Surge"),up:t("升级","Upgrade"),
    first:t("最前","Leader"),weak:t("低血","Weakest"),strong:t("高血","Strongest"),
    sensor:t("观察","Read"),op:t("比较","Compare"),value:t("数值","Value"),round:t("波次","Wave"),
    energy:t("可用能量","Energy"),health:t("我方耐久","Our HP"),loss:t("上波失血","Last loss"),enemy:t("上波敌路","Last enemy lane"),
    memory:t("记忆 M","Memory M"),always:t("否则","Otherwise"),ge:"≥",eq:"=",le:"≤",
    route:t("航道","Lane"),fleet:t("船队","Fleet"),build:t("建造","Build"),site:t("塔位","Slot"),target:t("瞄准","Aim"),write:t("更新 M","Write M"),
    top:t("上路 1","Top 1"),middle:t("中路 2","Mid 2"),bottom:t("下路 3","Low 3"),cycle:t("轮流走","Cycle"),
    gap:t("找薄弱处","Least guarded"),echo:t("跟上波敌路","Echo rival"),cover:t("补最弱路","Cover gap"),track:t("上波敌路","Last enemy"),
    one:"1",two:"2",three:"3",four:"4",keep:t("不变","Keep"),next:t("循环 +1","Cycle +1"),zero:t("回到 1","Reset to 1")
  });
  const n=k=>names()[k];
  const lane=i=>n(["top","middle","bottom"][i]);
  const button=(id,title,css="",active,disabled=false)=>`<button data-act="${id}" class="${css}"${active===undefined?"":` aria-pressed="${active}"`}${disabled?" disabled":""}>${title}</button>`;
  const choice=(field,list,value,label,display=n,more="")=>`<select aria-label="${label}" data-field="${field}" ${more}>${list.map(k=>`<option value="${k}"${value===k?" selected":""}>${display(k)}</option>`).join("")}</select>`;
  const each=(list,fn)=>list.map(fn).join("");
  const numDelta=x=>x>0?"+"+x:String(x);
  const group=(list,fn)=>`<div class="choices">${each(list,fn)}</div>`;
  const fee=k=>H.fees[k];
  const tip=msg=>{$("message").textContent=msg;};
  const chart=s=>t("海图 ","Map ")+s.seed;
  const condition=block=>block.sensor==="always"?t("否则","Else"):n(block.sensor)+" "+n(block.op)+" "+block.value;
  function pickFile(goal="auto"){fileGoal=goal;$("file").click();}
  function download(data,name){
    const url=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:"application/json"}));
    const a=document.createElement("a");a.href=url;a.download=name+".json";a.click();
    setTimeout(()=>URL.revokeObjectURL(url),2000);
  }
  function assign(source){
    const next=P.program(source);
    if(HarborBlocks.is(rows))savedBlocks=rows;else savedRules=rows;
    rows=next;invalidate();leave("code");
  }
  function install(next,loaded=null){
    const checked=P.lesson(next);
    const freshGame=loaded?.game||P.start(checked.seed,checked.config);
    studio.load(checked);
    task=checked;mode="cpu";pane="fight";mission=0;reset(checked.seed);
    game=freshGame;
    if(loaded){rows=loaded.rows;savedBlocks=savedRules=null;}
    if(game.history.length){
      phase="result";inspect(game.history,game.history.length-1);
    }else render();
  }
  const studio=HarborStudio.open({t,n,choice,button,each,lane,download,refresh:render,tip,
    context:()=>({en,task,game,rows}),assign,install,replay:g=>inspect(g.history,0,true),pickFile});
  function fresh(){
    const slot=st().towers[side].findIndex(x=>!x);
    const up=st().towers[side].findIndex(x=>x?.level===1);
    const move={lane:0,fleet:"swift",slot:Math.max(0,slot<0?up:slot),build:slot>=0?"bolt":up>=0?"up":"none",target:"first"};
    if(!H.valid(st(),side,move))move.build="none";
    return move;
  }
  function stop(){
    if(timer!==null)clearInterval(timer);
    timer=null;
  }
  function reset(seed=st().seed){
    stop();epoch++;
    reported=scored=null;
    fog=null;
    task={...task,seed};studio.clear();
    game=P.start(seed,task.config);watch=locked=arena=examples=charged=trial=null;
    botCount=side=testSide=roundIndex=0;order=fresh();phase="plan";
  }
  function startMode(next){
    mode=next;mission=0;pane="fight";reset();
  }
  function preview(){
    let memory=1;
    for(const [i,r] of game.history.entries()){
      memory=P.decide(r.before,0,rows,memory,game.history[i-1]).next;
    }
    return P.decide(st(),0,rows,memory,last(game.history));
  }
  function rivalIndex(){return mode==="solo"?goals[mission]:mode==="coop"?4:level;}
  function reply(){
    if(mode==="cpu"&&level===5){
      const found=P.search(st(),1,last(game.history));botCount=found.trials;
      return found.order;
    }
    const cpu=P.preset(rivalIndex());
    let memory=1;
    for(const [i,r] of game.history.entries()){
      memory=P.decide(r.before,1,cpu,memory,game.history[i-1]).next;
    }
    return P.decide(st(),1,cpu,memory,last(game.history)).order;
  }
  function submit(){
    if(mode==="coop"&&phase==="plan"){
      if(!H.valid(st(),side,order))order={...order,build:"none"};
      phase="guard";render();return;
    }
    if(!H.valid(st(),side,order))return;
    if(mode==="duel"&&!side){
      locked={...order};phase="pass";render();return;
    }
    game=P.play(game,mode==="duel"?[locked,order]:[order,reply()]);
    side=0;locked=null;phase="result";testSide=0;
    inspect(game.history,game.history.length-1,true);
  }
  function inspect(history,index,auto=false){
    stop();trial=null;
    watch={history,index,record:history[index],tick:auto?0:history[index].frames.length-1};
    render();
    if(auto)launch();
  }
  function launch(){
    if(window.matchMedia("(max-width:900px)").matches)$("sea").scrollIntoView({block:"start"});
    if(window.matchMedia("(prefers-reduced-motion: reduce)").matches)seek(watch.record.frames.length-1);
    else run();
  }
  function seek(tick){
    const w=watch;
    w.tick=Math.min(w.record.frames.length-1,Math.max(0,tick));
    if(w.tick===w.record.frames.length-1)stop();
    draw();
    const finished=w.tick===w.record.frames.length-1;
    $("controls").innerHTML=finished?results():liveReport(w.record,w.record.frames[w.tick]);
    $("time").value=w.tick;
    $("clock").textContent=w.tick+" / "+(w.record.frames.length-1);
    $("play").textContent=timer!==null?t("暂停","Pause"):w.tick===w.record.frames.length-1?t("重播","Replay"):t("播放","Play");
  }
  function run(){
    stop();
    if(!watch)return;
    const w=watch;
    timer=setInterval(()=>{if(w===watch)seek(w.tick+1);},190/speed);
    seek(w.tick===w.record.frames.length-1?0:w.tick);
  }
  function nextWave(){
    stop();watch=null;trial=null;
    if(phase==="result"&&!st().done){
      phase="plan";order=fresh();
    }
    render();
  }
  function commitText(o){
    return lane(o.lane)+" · "+n(o.fleet)+" · "+(o.build==="none"?"":"#"+(o.slot+1)+" ")+n(o.build)+" · "+n(o.target);
  }
  const crest=`<svg viewBox="0 0 44 44" aria-hidden="true"><path fill="#093446" d="M0 0h44v26q-2 12-22 18Q2 38 0 26Z"/><path fill="#ffd36d" d="M12 14 21 6l10 8zm3 2h13l2 14H13z"/><path fill="#093446" d="M19 19h5v5h-5z"/><path fill="none" stroke="#51e7c9" stroke-width="3" d="M6 29q4-4 8 0t8 0 8 0 8 0"/></svg>`;
  function mast(){
    const closed=phase==="pass"||!!locked||phase==="guard";
    const editing=closed||pane==="design";
    const studioTabs=["inquiry","code","lab","breed","museum","design"];
    const themeLabel=themePref==="light"?t("亮屏投影","Bright"):themePref==="dark"?t("暗光机房","Dark"):t("外观:自动","Theme: Auto");
    $("mast").innerHTML=`<div class="line"><a class="back-home" href="index.html${en?"?lang=en":""}">← OCC</a>${crest}<h1>${document.title}</h1></div>
      <nav class="nav">${each(["fight","fog"],k=>button("pane:"+k,n(k),"",k===pane,closed))}<details class="studio-nav"${pane!=="inquiry"&&studioTabs.includes(pane)?" open":""}><summary>${t("进阶工坊","Studio")} ▾</summary><span class="studio-items">${each(studioTabs,k=>button("pane:"+k,n(k),"",k===pane,closed))}</span></details></nav>
      <div id="kit"><label for="seed">${t("海图","Map")}</label><input id="seed" type="number" inputmode="numeric" max="9999" min="0" aria-label="${t("海图编号","Map number")}" value="${st().seed}" ${editing||st().config.grid?"disabled":""}>
      ${button("reset",t("新局","New"),"",undefined,editing)}${button("stage",projectorOn?t("退出大屏","Normal text"):t("大屏字号","Large text"),"",projectorOn)}${button("theme",themeLabel,"",themePref!=="auto")}${button("language",t("English","中文"))}</div>`;
  }
  function display(s,frame=null,move=null){
    const hp=frame?.hp||s.hp;
    const stat=i=>`<div class="team"><div class="line"><span>${team(i)}</span><b>${hp[i]} <small>/ ${s.config.life}</small></b></div><div class="track"><i style="width:${100*hp[i]/s.config.life}%"></i></div></div>`;
    $("scores").innerHTML=stat(0)+`<div id="round"><strong>${t("第 ","Wave ")}${s.round} / ${s.config.waves}${t(" 波","")}</strong><small>${chart(s)}</small></div>`+stat(1);
    $("board").innerHTML=HarborView.draw(s,frame,{side,order:move,en,hidePortBars:true});
  }
  function draw(){
    if(watch){
      const {record:r,tick}=watch;
      display({...r.before,towers:r.state.towers},r.frames[tick]);
    }else display(st(),null,st().done?null:order);
  }
  function drawSea(){
    draw();
    $("board").inert=Boolean(watch);
    const msg=watch?t("两队已亮牌，可拖动时间轴逐拍观察。","Orders revealed. Drag the timeline to inspect a tick."):
      st().config.grid?t("点港口编号选航道。新塔落成后会重新寻路。","Pick a berth. Routes adjust to new towers."):
      t("点水道出船，点己方编号选塔位。","Pick a lane and a numbered tower pad on your side.");
    $("caption").innerHTML=`<b>${t("金色漩涡 · 多停 1 拍","Gold eddy · wait 1 tick")}</b><span>${msg}</span>`;
    if(watch){
      const {tick,record,history,index}=watch;
      $("rail").innerHTML=`<div class="line"> <button data-act="play" id="play" class="dark slim">${t("重播","Replay")}</button>
        <input class="grow" id="time" type="range" aria-label="${t("时间轴","Timeline")}" min="0" max="${record.frames.length-1}" value="${tick}"><b id="clock"></b>
        ${button("step",t("单步","Step"),"slim")}${button("speed",speed+"×","slim")}</div>
        <div class="split" style="margin-top:9px"><div class="line wrap">${each(history,(_,i)=>button("wave:"+i,t("波 ","W ")+(i+1),"slim",index===i))}</div>${button("end",t("跳到结算","To end"),"slim")}</div>`;
      seek(tick);
    }else{
      const waves=each(game.history,(w,i)=>button("wave:"+i,(i+1)+"　"+w.damage.join(" ∶ "),"slim"));
      const shortcut=!waves&&mode==="cpu"&&!locked;
      if(st().config.grid){
        const r=HarborMap.route(st(),side,order.lane,order.fleet);
        const estimate=t(`首船预计 ${r.time} 拍 ＋ 风险 ${r.risk}。尚未计入新塔和冻结。`,`Lead ship · ${r.time} ticks + ${r.risk} risk before new towers or freezing.`);
        $("rail").innerHTML=`<p class="note">${estimate}</p><div class="line wrap">${shortcut?button("classic",t("回到经典海图","Back to classic"),"slim"):waves}</div>`;
        return;
      }
      $("rail").innerHTML=waves?`<div class="line wrap"><b>${t("回看命中","Hits by wave")}</b>${waves}</div>`:
        `<p class="note">${t("第一波试试速射塔。1、2 号护上中两路，3、4 号护中下两路。哪边会漏船？","Try a Bolt tower. Pads 1 and 2 guard top and middle. Pads 3 and 4 guard middle and bottom. Where could a fleet slip through?")}</p>${shortcut?button("detour",t("三波挑战 · 上湾绕行","Three waves · North Bay Detour"),"slim"):""}`;
    }
  }
  function art(k){
    const icons={
      swift:'<path fill="#217580" d="M2 17h51L37 26H11z"/><path fill="#ffa942" d="M24 1 7 15h17z"/><path fill="#2c475f" d="m27 5 14 10H27Z"/>',
      swarm:[0,1,2].map(i=>`<g transform="translate(${i*17},${i===1?0:6})"><path fill="#198078" d="M0 14h19l-6 6H5Z"/><path fill="#ea9340" d="M10 0 1 12h9Z"/></g>`).join(""),
      armor:'<path fill="#36546a" d="M2 13h52L41 26H13Z"/><path fill="#7b9a9f" d="M9 17h38l-5 4H12Z"/><path stroke="#36546a" stroke-width="4" d="M16 11h17l10-7"/><path fill="#ea9340" d="M17 3h8v7h-8z"/>'
    };
    return `<svg aria-hidden="true" viewBox="0 0 56 28">${icons[k]}</svg>`;
  }
  function fleetNote(o){
    const f=H.fleet(o.fleet,st().round,st().config.waves);
    return t(`${f.count} 艘，每艘耐久 ${f.hp}，进港扣 ${f.damage}，${f.pace} 拍一格。`,`${f.count} boats · ${f.hp} HP each · ${f.damage} per arrival · ${f.pace} tick${f.pace===1?"":"s"} per cell.`);
  }
  function towerNote(k,level=1){
    if(k==="none")return t("本波不建塔，已有塔照常射击。","Built towers keep firing even if you save.");
    const g=H.tower(k,level);
    return t(`每 ${g.cooldown} 拍打 ${g.damage}。`,`${g.damage} damage every ${g.cooldown} ticks. `)+
      (g.freeze?t(`对装甲多打 ${g.bonus}，冻住 ${g.freeze} 拍。`,`+${g.bonus} vs armor. Freeze for ${g.freeze} tick.`):
        g.radius?t(`波及同路 ${g.radius} 格内的船。`,`Hits boats within ${g.radius} cells on that lane.`):
        t("单体速射，截击快艇。","Rapid single shots against skiffs."));
  }
  function modeLine(){
    const frozen=!!locked||phase==="guard";
    const intro=mode==="solo"?`<div class="line"><b>${t("第 "+(mission+1)+" 关","Quest "+(mission+1))}</b>
      <span>${captain(goals[mission])} · ${[t("守住下路","Guard bottom"),t("拦截重甲","Stop armor"),t("防住反击","Expect a reply")][mission]}</span></div>`:
      mode==="coop"?`<b>${phase==="guard"?t("搭档 B · 安排防线","Partner B · guard"):t("搭档 A · 选择船队","Partner A · sail")}</b>`:
      mode==="duel"?`<b>${t("本波暗选 · 轮到","Secret orders · ")}${team(side)}</b>`:
      `<label>${t("对手","Rival")} ${choice("level",[1,2,3,4,5],level,t("电脑策略","CPU strategy"),i=>i===5?t("推演高手","Tactician"):captain(i),game.history.length?"disabled":"")}</label>`;
    return group(modes,k=>button("mode:"+k,n(k),"",k===mode,frozen))+
      `<div class="split">${intro}<b class="pip">${team(side)} · ${st().energy[side]} ${t("能量","energy")}</b></div>
      <p class="hint">${st().config.grid?t("A* 按用时与风险之和选路。对手建塔后，路线可能改变。","A* minimizes time plus risk. Enemy construction can change your route."):t("让船进港扣耐久，先破港或结束时耐久高者胜。","Reach the far port to damage it. Break it or finish with more HP.")}</p>
      ${playForPoints?`<p class="note">${t("我的规则","My rule")} · ${formula()}</p>`:""}
      ${task.title||task.goal||task.mission.type!=="win"?`<div class="summary"><b>${task.title?HarborStudio.escape(task.title)+" · ":""}${studio.goalText(task.mission)}</b><br>${HarborStudio.escape(task.goal)}</div>`:""}`;
  }
  function draft(){
    const o=order,energy=st().energy[side],left=energy-H.cost(o);
    const guard=mode==="coop"&&phase==="guard",sail=mode==="coop"&&!guard;
    const tower=st().towers[side][o.slot];
    const knob=(key,k,title,disabled=false,css="")=>button("set:"+key+":"+k,title,css,o[key]===k,disabled);
    const construction=tower?tower.level===1?["up","none"]:["none"]:["bolt","frost","splash","none"];
    const note=o.build==="up"?towerNote(tower.kind,2):towerNote(o.build);
    const offence=guard?`<p class="summary">${t("搭档选定","Partner chose")} · ${lane(o.lane)} · ${n(o.fleet)} · ${fee(o.fleet)} ${t("能量","energy")}</p>`:
      `<div class="row"><b>${n("route")}</b>${group([0,1,2],i=>knob("lane",i,lane(i)))}</div>
      ${group(H.fleets,k=>knob("fleet",k,art(k)+n(k)+`<small>${fee(k)} ${t("能量","energy")}</small>`,false,"art"))}
      <p class="hint">${fleetNote(o)}</p>`;
    const defence=sail?"":`<div class="row"><b>${n("site")}</b>${group(st().towers[side],(p,i)=>knob("slot",i,(i+1)+`<small>${p?n(p.kind)+"·"+p.level:t("空位","Empty")}</small>`))}</div>
       ${group(construction,k=>knob("build",k,n(k)+`<small>${fee(k)} ${t("能量","energy")}</small>`))}
       <p class="hint">${note}</p>
       <div class="row"><b>${n("target")}</b>${group(H.targets,k=>knob("target",k,n(k)))}</div>`;
    const price=sail?fee(o.fleet):H.cost(o),bad=!sail&&left<0;
    const cost=t("船 "+fee(o.fleet),"Sail "+fee(o.fleet))+(sail?"":t(" ＋ 塔 "," + Build ")+fee(o.build));
    const saving=bad?t("还缺 "+(-left)+" 点，换船或留能","Short by "+(-left)+". Choose a cheaper order."):
      sail?t("留给搭档 ","Partner gets ")+(energy-price):st().round===st().config.waves?t("末波余 ","Unused ")+left:
      t("结转 ","Bank ")+Math.min(left,st().config.bank)+(left>st().config.bank?t("，溢出 "," · lost ")+(left-st().config.bank):"");
    const action=sail?t("交给防守搭档","Pass to the builder"):mode==="duel"&&!side?t("锁定，交给赤港","Lock and pass to Coral"):t("出航","Launch");
    return modeLine()+offence+defence+`<div class="split summary ${bad?"bad":""}"><b>${cost}</b><span>${saving}</span></div>
      <div class="line">${guard?button("back",t("重选船队","Back")):mode==="duel"||sail?"":button("apply",t("按程序填入","Use program"))}
      ${button("commit",action+"　"+price+" / "+energy,"go grow",undefined,bad)}</div>`;
  }
  function outcome(s){
    const [a,b]=s.hp;
    return a===b?t("平局","Draw"):team(a>b?0:1)+t("获胜"," wins");
  }
  function formula(){
    return t(`剩余耐久 × ${rule.hp} − 累计耗能 × ${rule.energy}`,`Final HP × ${rule.hp} − energy spent × ${rule.energy}`)+
      (rule.limit===null?"":t(`，损失 ≤ ${rule.limit}`,`, HP lost ≤ ${rule.limit}`));
  }
  function ruling(winner){
    return winner==="none"?t("双方超限，无胜者","Both over the limit. No winner."):
      winner==="draw"?t("平局","Draw"):team(winner)+t("获胜"," wins");
  }
  function scoreReport(print=false){
    const {match,source,opponent}=scored,{state:s,history}=match;
    const id=name=>print?"":` id="${name}"`;
    const label=source==="demo"?t("复现实例","Example")+" · "+captain(4)+" / "+captain(3):
      source==="battle"?t("我的攻防战","My battle"):captain(0)+" / "+captain(opponent);
    const {rows:totals,winner}=P.judge(s,rule);
    const official=outcome(s),student=ruling(winner),pair=arr=>arr.join(" ∶ ");
    return `<p><b>${label}</b> · ${chart(s)} · ${t("初始耐久 ","Starting HP ")}${s.config.life} · ${history.length}${t(" 波"," waves")}</p>
      <div class="grade" aria-live="polite">
        <div${id("officialResult")}>${t("正式规则 · 比剩余耐久","Official · Final HP")}<br><b>${official}</b>　${pair(s.hp)}</div>
        <div${id("studentResult")}>${t("我的规则 · 比合格队得分","My rule · Eligible scores")}<br><b>${student}</b>　${pair(totals.map(r=>r.eligible?r.score:"—"))}</div>
      </div>
      <div class="table"><table${id("scoreProof")}><thead><tr>${each(t(["港口","损失","得分计算","资格"],["Port","HP lost","Score calculation","Eligible"]),k=>`<th>${k}</th>`)}</tr></thead>
      <tbody>${each(totals,(r,i)=>`<tr><th>${team(i)}</th><td>${s.config.life} − ${r.left} = ${r.loss}</td>
        <td>${r.left} × ${rule.hp} − ${r.spent} × ${rule.energy} = <b>${r.score}</b></td><td>${r.eligible?t("合格","Yes"):t("超限","No")}</td></tr>`)}</tbody></table></div>
      <p class="note">${official===student?t("两次判定相同。只改一项，能让结果改变吗？","Same verdict. Can you change it by editing just one setting?"):
        t("判定变了。哪一项扭转了结果？只改一个数，能让两队打平吗？","The verdict changed. What tipped the balance? Can one edit force a tie?")}</p>
      ${print?"<h3>":"<details><summary>"}${t("逐波核对 · 青港 ∶ 赤港","Check each wave · Teal ∶ Coral")}${print?"</h3>":"</summary>"}
        <div class="table"><table${id("scoreWaves")} class="compact"><thead><tr>${each(t(["波","剩余耐久","本波耗能","累计耗能"],["Wave","HP left","Cost","Total spent"]),h=>`<th>${h}</th>`)}</tr></thead>
        <tbody>${each(history,(r,j)=>`<tr><th>${j+1}</th><td>${pair(r.state.hp)}</td><td>${pair(r.orders.map(H.cost))}</td><td>${pair(r.state.spent)}</td></tr>`)}</tbody></table></div>
      ${print?"":"</details>"}`;
  }
  function inquiry(){
    const weights=Array.from({length:11},(_,i)=>i);
    const field=(key,title,values)=>`<label>${title}${choice("score:"+key,values,rule[key],title,x=>x===null?t("不限","None"):x)}</label>`;
    return `<div id="harborInquiry" class="sheet stack">
      <h2>${t("多保住一点耐久，值得多花三点能量吗？","Is saving one HP worth three extra energy?")}</h2>
      <p>${t("先猜谁该赢。用同一局的战报改判，正式胜负和关卡成绩照旧。","Predict who should win. Rescore the same match while keeping official results and quest progress.")}</p>
      <div class="line wrap">${button("score:demo",t("复现示例 · 海图 1","Run example · Map 1"),"go")}
        ${button("score:battle",t("用我的终局","My final report"),"",undefined,reported!==game)}
        ${button("score:play",reported===game?t("带着规则回终局","Return to final report"):t("带着规则去布防","Play with this rule"),"dark")}
        ${playForPoints?button("score:off",t("收起对局中的自订规则","Hide rule in battle"),"slim"):""}</div>
      <p class="hint">${t("示例会恢复 2 分耐久、1 分耗能、不限损失。攻防战打完并查看终局战报，就能用自己的数据。","Example resets to 2 per HP, 1 per energy and no loss limit. Finish a battle and view its final report to use your own data.")}</p>
      <div class="workgrid"><div class="stack">
        ${scored?scoreReport()+button("score:replay",t("逐波回放","Replay waves"),"slim"):
        `<p class="step-guide">${t("试用你的规则。甲比乙多剩 1 点耐久，多用 3 点能量，分差是多少？","Try your rule. A has 1 more HP and spent 3 more energy than B. What is the score gap?")}</p>`}
      </div><div class="stack">
        <h3>${t("我的胜负规则","My scoring rule")}</h3>
        <div class="editgrid">${field("hp",t("每点耐久加分","Points per HP"),weights)}${field("energy",t("每点耗能扣分","Cost per energy"),weights)}
          ${field("limit",t("最多损失耐久","Max HP loss"),[null,...Array.from({length:49},(_,i)=>i)])}</div>
        <p class="summary"><b>${formula()}</b></p>
        <p class="hint">${t("先排除超限队，再比得分，高分胜，同分平局。两队都超限就没有胜者。","Exclude teams over the limit. Higher score wins, equal scores draw. If neither qualifies, nobody wins.")}</p>
        <h3>${t("换上自己的程序","Try your own program")}</h3>
        <div class="line wrap">${button("pane:code",t("改程序","Edit program"),"slim")}
          ${choice("rival",teams.slice(1),rival,t("程序对手","Test opponent"),captain)}
          ${button("score:program",t("试跑","Run")+" · "+chart(st()),"dark")}</div>
        <p class="hint">${t("试赛使用当前攻防战的海图和关卡，另起一局。上面的规则只改评分。","Test on the current battle map and level in a separate match. Your rule only changes scoring.")}</p>
      </div></div></div>`;
  }
  function scoreAction(key){
    if(locked||phase==="guard"||phase==="pass")return;
    if(key==="battle"&&reported===game){
      scored={source:key,match:game};
      leave("inquiry");return;
    }
    if(pane!=="inquiry"||watch)return;
    if(key==="demo"){
      rule=sampleRule();
      scored={source:key,match:P.match(1,[P.preset(4),P.preset(3)],true,{life:36})};
    }else if(key==="program"){
      scored={source:key,opponent:rival,match:P.match(st().seed,[rows,P.preset(rival)],true,task.config)};
    }else if(key==="off"){
      playForPoints=false;
    }else if(key==="play"){
      playForPoints=true;leave("fight");return;
    }else if(key==="replay"&&scored){
      inspect(scored.match.history.slice(),0,true);return;
    }else return;
    render();
  }
  function shotLog(record,tick){
    const tallies=H.slots.map(slots=>slots.map(id=>{
      const ticks=record.frames.filter(f=>f.tick<=tick&&f.shots.some(shot=>shot.from===id));
      return ticks.length;
    }));
    return `<div class="summary"><b>${t("各塔开火次数","Shots by pad")}</b>
      ${each(tallies,(counts,i)=>`<div class="split"><b>${team(i)}</b>
        ${each(counts,(count,j)=>`<span>#${j+1}　${record.state.towers[i][j]?count:"–"}</span>`)}</div>`)}</div>`;
  }
  function liveReport(r,frame){
    return `<div class="split"><h2>${t("双方出航","Fleets under way")}</h2><b>${t("第 "+frame.tick+" 拍","Tick "+frame.tick)}</b></div>
      <div class="grade">${each(r.orders,(o,i)=>`<div><strong>${team(i)}</strong> · ${H.cost(o)} ${t("能量","energy")}<br>
      <b>${r.before.hp[1-i]-frame.hp[1-i]}</b> ${t("伤害","damage")}<br><small>${commitText(o)}</small></div>`)}</div>
      <p class="hint">${t("看船遇到漩涡时多停的一拍。哪座塔因此多打了一次？","Watch a boat pause at an eddy. Does a tower get an extra shot?")}</p>
      ${shotLog(r,frame.tick)}
      ${button("end",t("查看战报","Show report"),"go full")}`;
  }
  function results(){
    const {record:r,index,history}=watch;
    const original=history[index],done=st().done;
    const back=history!==game.history;
    const choices=P.alternatives(original,testSide);
    const label=x=>{
      const show=(k,v)=>k==="lane"?lane(v):k==="slot"?"#"+(v+1):n(v);
      return show(x.key,original.orders[testSide][x.key])+" → "+show(x.key,x.value);
    };
    const after=back||phase==="plan"?t("返回布防","Back to orders"):
      done?mode==="solo"&&P.passed(st(),0,task.mission)&&mission<goals.length-1?t("进入下一关","Next quest"):t("再来一局","Rematch"):
        t("布置下一波","Plan next wave");
    const select=choice("what",choices.map((_,j)=>j),trial,t("选择改动","Choose change"),j=>label(choices[j]),'class="grow"');
    const x=choices[trial??0];
    const next=back?t("回到实验","Back to lab"):done&&(trial!==null||index!==history.length-1)?t("回到终局","Final score"):after;
    const live=phase==="result"&&!back&&index===history.length-1&&trial===null;
    if(live&&done)reported=game;
    const won=P.passed(st(),0,task.mission);
    const note=done&&live&&mode==="solo"?(won?(mission===2?t("三关达标！试试让程序接管。","All quests cleared. Try automating the fleet."):t("过关！","Cleared!")):t("回看最后一波，换一种策略再试。","Replay the last wave and try a different strategy.")):"";
    return `<div class="split"><h2>${live&&done?outcome(st()):t("第 "+(index+1)+" 波战报","Wave "+(index+1)+" report")}</h2>
        <b>${live&&done?st().hp.join(" ∶ "):chart(r.before)}</b></div>
        ${note?`<p>${note}</p>`:""}
        ${original.meter?`<p class="summary">${t("本波算力费","Compute fee this wave")} · ${original.meter.map(m=>m.fee).join(" ∶ ")}</p>`:""}
        ${live&&done?`<p class="summary">${studio.goalText(task.mission)} · ${team(0)} ${studio.verdict(st(),0,task.mission)}${mode==="duel"?" · "+team(1)+" "+studio.verdict(st(),1,task.mission):""}</p>`:""}
        ${live&&done?`<div class="split">${playForPoints?`<b>${t("我的规则","My rule")} · ${ruling(P.judge(st(),rule).winner)}</b>`:""}
          ${button("score:battle",t("换个规则，谁算赢？","Who wins under a new rule?"),"dark")}</div>`:""}
        <div class="grade">${each(r.orders,(o,i)=>`<div><strong>${team(i)}</strong> · ${H.cost(o)} ${t("能量","energy")}<br><b>${r.damage[i]}</b> ${t("伤害","damage")}<br><small>${commitText(o)}</small></div>`)}</div>
        <p class="hint">${t("本波结束耐久 ","HP after this wave ")}${r.state.hp.join(" ∶ ")}　${t("累计耗能 ","Total energy ")}${r.state.spent.join(" ∶ ")}</p>
        ${live&&botCount&&index===game.history.length-1?`<p class="hint">${t("高手在开局面上试算 ","Tactician tested ")}${botCount} ${t("种攻守组合，只读取已揭晓的波次。","combinations using revealed waves only.")}</p>`:""}
        ${shotLog(r,r.frames.length-1)}
        <div class="split"><h3>${t("只改一处","Change one thing")}</h3>${choice("testSide",[0,1],testSide,t("试验方","Test team"),team)}</div>
        <div class="line">${select}${button("try",t("试播","Test"),"dark")}</div>
        <p class="summary">${trial===null?t("其余条件不变。先猜能多打几分，再试播。试验不计入战绩。","Keep all other choices fixed. Predict the change, then test. The score stays intact."):
        label(x)+t(" · 净伤害变化 "," · Net damage change ")+numDelta(x.gain)+t("，耗能变化 "," · energy change ")+numDelta(x.cost)}</p>
        ${trial===null?"":button("restore",t("看原局","Original wave"),"slim")}
        ${button("advance",next,"go full")}`;
  }
  let fog=null;
  function resetFog(){
    const state=H.create(st().seed,{grid:st().config.grid||HarborMap.fresh(st().seed),income:8,bank:3,waves:6});
    fog={state,history:[],algorithm:"astar",scan:false,tick:0,replay:false,
      move:{lane:0,fleet:"swift",build:"bolt",slot:0,target:"first"}};
  }
  function fogFrame(){
    const r=last(fog.history);
    $("fogBoard").innerHTML=HarborView.draw(r.state,r.frames[fog.tick],{en,static:true});
    $("fogTime").value=fog.tick;
    $("fogClock").textContent=fog.tick+" / "+(r.frames.length-1);
  }
  function fogAction(key){
    if(key==="play"&&timer!==null){stop();render();return;}
    stop();
    if(key==="scan")fog.scan=true;
    if(key==="again")resetFog();
    if(key==="next"){
      fog.scan=fog.replay=false;
      fog.move.build="none";
    }
    if(key==="sail"){
      const r=H.patrol(fog.state,fog.history,fog.move,fog.algorithm,fog.scan);
      fog.history.push(r);fog.state=r.state;fog.replay=true;fog.tick=0;
    }
    if(key==="play"||key==="sail"){
      const end=last(fog.history).frames.length-1;
      if(fog.tick===end)fog.tick=0;
      if(window.matchMedia("(prefers-reduced-motion: reduce)").matches&&key==="sail")fog.tick=end;
      else timer=setInterval(()=>{
        if(pane!=="fog"||!fog?.replay){stop();return;}
        fog.tick++;fogFrame();
        if(fog.tick>=end){stop();render();}
      },180);
    }
    render();
  }
  function fogView(){
    if(!fog)resetFog();
    const {state:s,move:o,algorithm,scan,history,replay,tick}=fog;
    const r=last(history),label=k=>({astar:"A*",dfs:"DFS",bfs:"BFS",dijkstra:"Dijkstra"})[k];
    const btn=(key,name,disabled=false)=>button("fog:"+key,name,"dark",undefined,disabled);
    const field=(key,values,value,title,show=n)=>`<label>${title} ${choice("fog:"+key,values,value,title,show)}</label>`;
    const plan=H.scout(s,0,o,algorithm,scan);
    const total=plan.fee+H.cost(o);
    const pad=s.towers[0][o.slot],builds=pad?pad.level===1?["none","up"]:["none"]:["none","bolt","frost","splash"];
    const board=replay?HarborView.draw(s,r.frames[tick],{en,static:true}):
      HarborView.draw({...s,towers:plan.towers},null,{en,static:true,fog:!scan,routes:[plan.path]});
    const log=history.map((v,i)=>`<tr><td>${i+1}</td><td>${lane(v.orders[0].lane)}</td><td>${lane(v.expected)} · ${n(v.kind)}</td><td>${v.fees.join(" ∶ ")}</td><td>${v.damage.join(" ∶ ")}</td></tr>`).join("");
    return `<div class="sheet"><div class="split"><h2>${t("雾港 · 第 ","Fog Harbor · Wave ")}${s.round} / 6</h2>
      <b>${chart(s)}　${s.done?outcome(s):t("青港 · ","Teal · ")+s.energy[0]+t(" 能量"," energy")}</b></div>
      <div class="workgrid"><div class="stack"><div id="fogBoard">${board}</div>
      ${replay?`<div class="line">${btn("play",timer!==null?t("暂停","Pause"):t("播放","Play"))}<input id="fogTime" class="grow" aria-label="${t("时间轴","Timeline")}" type="range" min="0" max="${r.frames.length-1}" value="${tick}"><b id="fogClock">${tick} / ${r.frames.length-1}</b></div>`:""}
      <p class="hint">${t("每波补 8，最多留 3。先定航线，再同时建塔。六波后耐久高者胜。","Gain 8 and bank up to 3. Routes lock before towers go up. Lead on HP after six waves.")}</p></div>
      <div class="stack">${replay?`<h3>${t("赤港预判","Coral predicted")}　${lane(r.expected)} · ${n(r.kind)}</h3>
      <p>${team(0)} · ${commitText(r.orders[0])}</p><p>${team(1)} · ${commitText(r.orders[1])}</p>
      <p class="summary">${t("本波伤害","Damage")}　${r.damage.join(" ∶ ")}　${t("终波耐久","HP after wave")}　${s.hp.join(" ∶ ")}</p>
      ${btn(s.done?"again":"next",s.done?t("再来一局","Rematch"):t("下一波","Next wave"))}`:`
      <div class="line wrap">${field("lane",[0,1,2],o.lane,n("route"),lane)}${field("fleet",H.fleets,o.fleet,n("fleet"))}</div>
      <div class="table"><table><thead><tr>${each(t(["选算法","展开格","航时","风险","耗能"],["Route","Expanded","Ticks","Risk","Fee"]),k=>`<th>${k}</th>`)}</tr></thead>
      <tbody>${each(HarborMap.algorithms,k=>{
        const p=H.scout(s,0,o,k,scan);
        return `<tr><td>${button("path:"+k,label(k),"slim",k===algorithm)}</td><td>${p.expanded}</td><td>${p.time}</td><td>${p.risk}</td><td>${p.fee}</td></tr>`;
      })}</tbody></table></div>
      <p class="hint">${t("只收所选路线的费用，每展开 18 格收 1 点，不满也算。问号下的塔不计入风险。","Pay for the chosen search only. Each started group of 18 expanded cells costs 1. Hidden towers add no forecast risk.")}</p>
      ${btn("scan",scan?t("已侦察 · 本波加收 1 点","Scanned · 1 added"):t("侦察现有敌塔 · 1 点","Scan existing towers · 1"),scan||!history.length)}
      <div class="line wrap">${field("slot",[0,1,2,3],o.slot,n("site"),i=>i+1)}${field("build",builds,o.build,n("build"))}${field("target",H.targets,o.target,n("target"))}</div>
      <p>${t("寻路和侦察 ","Search and scan ")}${plan.fee} + ${t("船与塔 ","Fleet and tower ")}${H.cost(o)} = ${total} / ${s.energy[0]}</p>
      ${btn("sail",total>s.energy[0]?t("能量不足，试试留能","Over budget · try Save"):t("锁定航线，出航","Lock route and launch"),total>s.energy[0])}`}
      <p class="note">${t("赤港用 A*，从第二波开始付费侦察。它按最近三波猜你的船和航道，越近权重越高。连走两次上路，第三次你会去哪？","Coral uses A* and pays to scan from wave two. It predicts your fleet and lane from up to three past waves, weighting recent ones more. After two top runs, where next?")}</p></div></div>
      ${log?`<div class="table"><table><thead><tr>${each(t(["波","实际","赤港预判","搜索与侦察","伤害"],["Wave","Actual","Prediction","Search + scan","Damage"]),k=>`<th>${k}</th>`)}</tr></thead><tbody>${log}</tbody></table></div>`:""}</div>`;
  }
  function computeLab(){
    const header=`<div class="split"><div class="line wrap"><b>${t("算力挑战","Compute challenge")}</b>
      ${choice("rate",P.rates,rate,t("每点能量的算力","Units per energy"),v=>v+t(" 单位 / 点"," units / energy"))}
      ${choice("opponent",teams.slice(1),rival,t("挑战对手","Challenge opponent"),captain)}</div>
      ${button("meter",t("跑两局对照","Compare two games"),"dark")}</div>
      <p class="hint">${t("同图同对手，第二局双方为计算付费。每检查一条规则或执行一块积木算 1 单位，每波首次读取一条航道代价另加 2 单位。每波向上取整，先扣算力费，再出船建塔。","Same chart and rival. Both pay in game two. Each rule checked or block executed costs 1 unit. First cost read per lane each wave adds 2. Round fees up each wave before buying ships and towers.")}</p>`;
    if(!charged)return header;
    const pair=a=>a.join(" ∶ ");
    const row=(g,name,id)=>`<tr><th>${name}</th><td>${pair(g.state.hp)}<br><small>${studio.verdict(g.state,0,task.mission)}</small></td><td>${pair(g.state.spent)}</td>
      <td>${pair([0,1].map(i=>g.history.reduce((sum,r)=>sum+(r.meter?.[i].fee||0),0)))}</td>
      <td>${button(id,t("回放","Replay"),"slim")}</td></tr>`;
    const reasons={ok:t("照常","As planned"),save:t("取消建造","Skip build"),swift:t("改派快艇","Skiffs only"),timeout:t("超时保底","Timeout")};
    const bill=m=>`<td>${m.steps} + ${2*m.scans} → <b>${m.fee}</b> / ${m.available} · ${reasons[m.reason]}</td>`;
    return header+`<div class="table"><table><thead><tr>${each(t(["青港 ∶ 赤港","耐久 · 青港目标","总耗能","其中算力","复盘"],["Teal ∶ Coral","HP · Teal goal","Energy","Compute","Review"]),v=>`<th>${v}</th>`)}</tr></thead>
      <tbody>${row(examples,t("免费","Free"),"watch")}${row(charged,t("计费","Metered"),"paid")}</tbody></table></div>
      <p class="hint">${t("指令 + 侦察 → 算力费 / 波初能量。点波次回看。","Instructions + scans → fee / starting energy. Pick a wave to replay.")}</p>
      <div class="table"><table><thead><tr><th>${n("round")}</th><th>${team(0)}</th><th>${team(1)}</th></tr></thead>
      <tbody>${each(charged.history,(r,i)=>`<tr><td>${button("bill:"+i,String(i+1),"slim")}</td>${each(r.meter,bill)}</tr>`)}</tbody></table></div>
      <p class="note">${t("能量紧张时先放弃建造，再换快艇。每波预留 2 点，算力超出余款就派上路快艇，记忆回滚。试试删掉勘测员主程序第 4 块「调用 B」。能保住塔吗？少看了哪条路？","Skip building first, then switch to skiffs. Reserve 2 energy. On timeout, send top-lane skiffs and retain old memory. Try removing block 4 (Call B) in Surveyor’s main script. Can you afford a tower? Which lane goes unseen?")}</p>`;
  }
  function compiler(){
    const active=st().done?P.decide(H.create(st().seed,task.config),0,rows):preview();
    const vars=active.values,usingBlocks=HarborBlocks.is(rows);
    const blocks=usingBlocks?"":each(rows,(row,i)=>{
      const fallback=i===rows.length-1;
      const selectField=field=>choice("code:"+i+":"+field,P.fields[field].filter(v=>v!=="always"),
        row[field],(i+1)+" "+n(field));
      const test=fallback?`<b>${n("always")}</b>`:selectField("sensor")+selectField("op")+
        `<input data-field="code:${i}:value" type="number" min="0" max="${P.valueMax(row.sensor)}" value="${row.value}" aria-label="${(i+1)+" "+n("value")}">`;
      return `<section class="code ${i===active.index?"hit":""}">
        <div class="line"><b>${i+1}　${fallback?"":t("如果","If")}</b>${test}
        ${fallback?"":button("up:"+i,"↑","slim",undefined,!i)+button("down:"+i,"↓","slim",undefined,i===rows.length-2)+button("delete:"+i,t("移除","Remove"),"slim")}
        ${active.index===i?`<b class="stat">${t("本波执行","Active now")}</b>`:""}</div>
        <div class="commands">${each(["route","fleet","site","build","target","write"],k=>`<label>${n(k)}${selectField(k)}</label>`)}</div></section>`;
    });
    const stateText=Object.entries(vars).map(([k,v])=>n(k)+" "+v).join("　");
    const test=examples&&!charged?`<div class="summary split"><b>${outcome(examples.state)} · ${examples.state.hp.join(" ∶ ")}</b>
       <span>${t("累计耗能 ","Energy used ")}${examples.state.spent.join(" ∶ ")}</span>
       ${button("watch",t("逐波看比赛","Watch waves"),"slim")}</div>`:"";
    return `<div class="sheet">
      <div class="split"><h2>${t("给青港写一段程序","Program Teal")}</h2><div class="line">
      ${button("rules",t("条件规则","Rules"),"",!usingBlocks)}${button("blocks",t("积木智能体","Code blocks"),"",usingBlocks)}</div></div>
      <div class="summary compute">${computeLab()}</div>
      ${usingBlocks?HarborBlocks.view(rows,active,en)+button("use",t("带回当前波","Use this wave"),"slim",undefined,st().done||mode==="duel"||mode==="coop"):`<div class="stack">
      <div class="line wrap">${choice("preset",teams,0,t("载入范例","Load example"),i=>i?captain(i):t("载入范例…","Examples…"))}
      ${button("default",t("还原示例","Default"),"slim")}${button("add",t("＋ 如果","＋ If"),"dark",undefined,rows.length>=P.limit)}</div>
      <p>${t("每波从上往下读，只执行第一条成立的指令。给 M 写入一个航道号，下一波还能用。","Each wave runs the first matching rule. Write a lane number to M and read it next wave.")}</p>
      <div class="summary"><b>${st().done?t("新局预览","Fresh start"):t("当前局面","Current wave")}</b>　${stateText}<br>
       <strong>${commitText(active.order)}　M → ${active.next}　${H.cost(active.order)} ${t("能量","energy")}</strong></div>
      ${blocks}
      <div class="split"><p class="hint">${t("M 从 1 起步，循环为 1 → 2 → 3 → 1。首波敌路记 0。","M starts at 1 and cycles 1 → 2 → 3 → 1. The enemy lane starts at 0.")}</p>
      ${button("use",t("带回当前波","Use this wave"),"slim",undefined,st().done||mode==="duel"||mode==="coop")}</div>
      <p class="hint">${task.config.grid?t("薄弱处按实际路径上的总塔级判断。自动塔位优先覆盖对手快艇经过最多的格子。预算不足时只出船。","Gaps use tower levels along each planned route. Auto pads favor the most cells on the incoming skiff route. Unaffordable builds are skipped."):t("薄弱路按覆盖它的总塔级判断，相同时先上、再下、再中。自动塔位先填空，满后升级。固定塔位已占、建造无效或钱不够时只出船。","Gaps use the sum of covering tower levels. Ties prefer top, bottom, then middle. Auto slots fill empty pads, then upgrade. Invalid or unaffordable builds are skipped.")}</p>
      </div>`}
      <div class="split"><div class="line wrap"><b>${t("独立试赛","Test match")}</b>${choice("rival",teams.slice(1),rival,t("程序对手","Test opponent"),captain)}
      ${button("race",t("跑完整局","Run match"),"go")}</div>${button("arena",t("参加生态赛","Enter ecology"),"dark")}</div>
      ${test}</div>`;
  }
  function plot(series){
    const x=i=>42+i*24,y=v=>202-v*184;
    const axis=[0,.5,1].map(r=>`<path stroke="#ccdcd8" d="M42 ${y(r)}h480"/><text x="36" y="${y(r)+5}" text-anchor="end">${r*100}%</text>`).join("");
    const paths=each(teams,j=>`<polyline points="${series.map((r,i)=>x(i)+","+y(r[j])).join(" ")}" fill="none" stroke="${colors[j]}" stroke-width="${j?2.8:4}"/><circle cx="522" cy="${y(last(series)[j])}" r="4.2" fill="${colors[j]}"/>`);
    return `<svg class="plot" viewBox="0 0 540 231" role="img" aria-label="${t("策略占比随世代的变化","Strategy shares by generation")}">
      <g fill="#395866" font-size="14">${axis}${each([0,5,10,15,20],i=>`<text x="${x(i)}" y="222" text-anchor="middle">${i}</text>`)}${paths}</g></svg>`;
  }
  function environment(){
    if(!arena)arena=P.arena(st().seed,rows,chartCount,task.config);
    const count=arena.results.length;
    const shares=P.evolve(arena.payoff,teams.map(i=>boost===i+1?6:1),20);
    const title=i=>`<span class="key" style="--team:${colors[i]}"></span>${captain(i)}`;
    const percent=v=>v>0&&v<.0005?"&lt;0.05%":(100*v).toFixed(1)+"%";
    return `<div class="sheet"><div class="split"><h2>${t("谁能留下来？","Which strategy survives?")}</h2>
        <div class="line">${task.config.grid?t("当前地形 · 交换港口","This terrain · swap sides"):choice("maps",[1,5,20],chartCount,t("海图数量","Maps"),k=>k+t(" 张海图"," maps"))}
        <b>${count} ${t("场","matches")}</b>${button("pane:code",t("修改程序","Edit rules"),"dark")}</div></div>
        <p>${t("你的程序和四支船队轮流交手。试着让一种策略一开始就占六成，二十代后还有多少？","Your rules face four other fleets. Give one strategy 60% at the start. What share remains after twenty generations?")}</p>
        <div class="results"><div class="chartbox stack">
        <h3>${t("循环赛 · 胜 3 平 1 负 0","League · W 3 / D 1 / L 0")}</h3>
        <div class="table"><table><thead><tr>${each([t("船队","Fleet"),t("胜/平/负","W/D/L"),t("净胜","Diff"),t("耗能","Spent"),t("积分","Pts")],x=>`<th>${x}</th>`)}</tr></thead><tbody>
        ${each(arena.rows,r=>`<tr class="${r.team?"":"mine"}"><td>${title(r.team)}</td><td>${[r.wins,r.draws,r.losses].join("/")}</td><td>${numDelta(r.diff)}</td><td>${arena.spent[r.team]}</td><td><b>${r.points}</b></td></tr>`)}</tbody></table></div>
        <h3>${t("两两交手的场均积分","Points per match against each fleet")}</h3>
        <div class="table"><table><thead><tr><th>${t("本行对列","Row vs column")}</th>${each(teams,i=>`<th><span class="matrix" title="${captain(i)}">${title(i)}</span></th>`)}</tr></thead><tbody>
        ${each(arena.payoff,(row,i)=>`<tr><td>${title(i)}</td>${each(row,(x,j)=>`<td class="${x>1?"stat":""}">${i===j?"1":Number(x.toFixed(2))}</td>`)}</tr>`)}</tbody></table></div>
        <p class="hint">${t("从冰帆开始，能找到一圈互相克制的策略吗？","Start with Ice Sail. Can you trace a cycle of wins?")}</p>
        <div class="line">${choice("review",arena.results.map((_,i)=>i),roundIndex,t("选择场次","Match"),i=>{const r=arena.results[i];return "#"+r.seed+" "+captain(r.a)+" "+r.score.join("∶")+" "+captain(r.b);},'class="grow"')}${button("review",t("看回放","Replay"))}</div>
        </div><div class="chartbox stack">
        <div class="split"><h3>${t("策略占比 · 第 0 至 20 代","Population · generations 0–20")}</h3>
        ${choice("boost",[0,1,2,3,4,5],boost,t("初始占比","Initial shares"),i=>i?captain(i-1)+" 60%":t("各占 20%","20% each"))}</div>
        ${plot(shares)}
        <div class="table"><table><thead><tr><th>${t("策略","Strategy")}</th>${each([0,5,10,20],i=>`<th>${t("第 "+i+" 代","Gen "+i)}</th>`)}</tr></thead><tbody>
        ${each(teams,i=>`<tr><td>${title(i)}</td>${each([0,5,10,20],j=>`<td>${percent(shares[j][i])}</td>`)}</tr>`)}</tbody></table></div>
        <p class="hint">${t("每代按对手占比给场均积分加权。新数量 = 原占比 ×（1 + 加权积分），再归一化。相同策略按平局算。规则固定不变，只观察占比。","Weight each matchup by opponent share. Multiply each share by 1 + weighted points and normalize. Identical strategies draw. Populations change, rules stay fixed.")}</p>
        </div></div></div>`;
  }
  function guide(){
    $("guideTitle").textContent=t("航行手册 · 造价、射程、瞄准和比赛规则","Field guide · prices, range, targeting and rules");
    const {income,bank,waves,grid,risk}=st().config;
    $("manual").innerHTML=`<p>${t(`双方同时出船，只有塔能拦截。开局 ${income+bank} 点，每波补 ${income} 点，最多结转 ${bank} 点。每波派一队船，建造或升级至多一座塔。第 ${waves} 波后比较耐久，同波双破算平局。`,`Launch together. Only towers hit ships. Start with ${income+bank} energy, regain ${income} per wave, bank up to ${bank}. Launch one fleet and build or upgrade at most once. Compare HP after wave ${waves}. If both fall together, draw.`)}</p>
      <p>${grid?t(`新塔落成后，船只按时间和风险之和重新寻路。每级塔对周围八格增加 ${risk} 点风险，单格总成本上限为 9。缓流多停一拍，炮击和冻结在实战中另算。`,`After building, ships reroute by time plus risk. Each tower level adds ${risk} to its eight neighbors, capped at 9 total per cell. Eddies cost a tick. Shots and freezing resolve in combat.`):t("1、2 号塔看上中路，3、4 号塔看中下路。每塔沿水道覆盖左右各一格。","Pads 1–2 guard top and middle, 3–4 middle and bottom. Each tower covers one cell left and right.")}</p>
      <p>${t("先移动再攻击。瞄准条件相同时先打靠前的船，再按先后出发排序。最后一波船体最强。","Move before firing. Break ties by progress, then launch order. Hulls are strongest in the last wave.")}</p>
      ${each(H.fleets,k=>`<p><b>${n(k)} · ${fee(k)}</b>　${fleetNote({fleet:k})} ${t("出发间隔 ","Launch interval ")}${H.fleet(k,st().round,st().config.waves).gap}</p>`)}
      ${each(["bolt","frost","splash"],k=>`<p><b>${n(k)} · ${fee(k)}</b>　${towerNote(k)} ${t("升到二级耗 ","Level 2 costs ")}${fee("up")} · ${towerNote(k,2)}</p>`)}
      <p>${t("单人按顺序过三关。合作时一人出船，另一人接手建塔。对抗时锁定后再换手。推演高手用双方可行订单估算本波得失，兼顾留能和建塔，避开最坏损失。","Clear three solo quests. In co-op one player sails and one builds. In duels pass after locking. The tactician compares legal attacks and defenses from public information. It weighs worst damage, construction and energy.")}</p>`;
  }
  function render(){
    document.documentElement.lang=en?"en":"zh-CN";
    document.title=t("双港塔防","Twin Harbors");
    mast();tip("");
    const pass=phase==="pass",hide=!!locked||phase==="guard";
    $("workspace").hidden=pass;$("curtain").hidden=!pass;
    $("footer").hidden=$("guide").hidden=hide||pane==="fog";
    if(pass){
      $("curtain").innerHTML=`<h2>${t("青港已锁定","Teal is locked")}</h2><p>${t("把设备交给赤港。选择藏在幕布后面。","Pass the device to Coral. Orders are hidden.")}</p>${button("pass",t("我是赤港，开始部署","Coral ready"),"go")}`;
      for(const k of ["board","scores","caption","rail","controls","lab","paper"])$(k).innerHTML="";
      return;
    }
    $("curtain").innerHTML="";
    $("footer").innerHTML=pane==="inquiry"&&!watch?
      `${button("print",t("打印规则与证据","Print rule and evidence"))}${button("load",t("导入战局复验","Check saved battle"))}<small>${t("我的规则只在本页使用。导入后到终局战报再改判。","Your rule stays on this page. After loading, rescore from the final report.")}</small>`:
      `${button("save",t("下载战局和程序","Save game and rules"))}${button("load",t("导入复验","Open and check"))}${button("print",t("打印纸上推演","Print worksheet"))}<small>${t("关闭前请下载。只在此设备计算。","Save before closing. All calculations stay here.")}</small>`;
    guide();
    const wide=pane!=="fight"&&!watch;
    $("lab").hidden=!wide;$("sea").hidden=$("controls").hidden=wide;
    if(wide){
      $("lab").innerHTML=({inquiry,fog:fogView,code:compiler,lab:environment,breed:studio.breedView,museum:studio.museum,design:studio.design})[pane]();
      if(pane==="code"&&HarborBlocks.is(rows))HarborBlocks.bind(document,rows,source=>{
        rows=source;invalidate();render();
      },en);
      return;
    }
    drawSea();
    if(!watch)$("controls").innerHTML=draft();
  }
  function changeMove(k,v){
    if(mode==="coop"&&((phase==="guard")===["lane","fleet"].includes(k)))return;
    if(k==="lane"||k==="slot")v=Number(v);
    order={...order,[k]:v};
    if(k==="slot"){
      const tower=st().towers[side][v];
      if(tower)order.build=tower.level===1?"up":"none";
      else if(order.build==="up"||order.build==="none")order.build="bolt";
    }
    render();
  }
  function leave(next){
    if(watch&&watch.history===game.history&&phase==="result"&&!st().done){
      phase="plan";order=fresh();
    }
    if(phase==="guard"||locked)return;
    stop();studio.cancel();watch=null;trial=null;pane=next;
    if(st().done&&pane==="fight")inspect(game.history,game.history.length-1);
    else render();
  }
  function invalidate(){
    charged=examples=arena=null;roundIndex=0;epoch++;studio.clear();
  }
  function action(id){
    const [k,v,arg]=id.split(":"),i=Number(v);
    if(k==="stage"){projectorOn=!projectorOn;writePref("occ-projector",projectorOn?"on":"off");applyDisplayPrefs();render();return;}
    if(k==="theme"){themePref=themePref==="auto"?"light":themePref==="light"?"dark":"auto";writePref("occ-theme",themePref);applyDisplayPrefs();render();return;}
    if(k==="language"){en=!en;render();return;}
    if(k==="pass"){phase="plan";side=1;order=fresh();render();return;}
    if(phase==="pass")return;
    if(k==="score"){scoreAction(v);return;}
    if(k==="fog"){fogAction(v);return;}
    if(k==="path"){fog.algorithm=v;render();return;}
    if(k==="desk"){studio.act(v,arg);return;}
    if(k==="classic"){install(P.course());return;}
    if(k==="detour"){
      install({...P.course(13,{grid:HarborMap.fresh(13),waves:3}),mission:{type:"strike",value:8},
        title:t("上湾绕行","North Bay Detour"),
        goal:t("只改避塔权重，能多送几艘快艇进港？","Change only the risk per tower. How many more skiffs reach the port?")});
      return;
    }
    if(k==="rules"||k==="blocks"){
      if(HarborBlocks.is(rows)!==(k==="blocks"))assign(k==="blocks"?savedBlocks||HarborBlocks.preset(0):savedRules||P.preset(0));
      return;
    }
    if(k==="set"){changeMove(v,arg);return;}
    if(k==="commit"){submit();return;}
    if(k==="back"){phase="plan";render();return;}
    if(k==="pane"||k==="arena"){leave(v||"lab");return;}
    if(k==="mode"){if(mode!==v)startMode(v);render();return;}
    if(k==="reset"){
      const val=$("seed").value;
      if(!/^\d{1,4}$/.test(val)){tip(t("海图编号填 0 到 9999 的整数。","Use a whole number from 0 to 9999."));return;}
      reset(Number(val));render();return;
    }
    if(k==="play"){if(timer===null)run();else{stop();seek(watch.tick);}return;}
    if(k==="step"||k==="end"){stop();seek(k==="step"?watch.tick+1:watch.record.frames.length-1);return;}
    if(k==="speed"){speed=speed===1?2:1;const active=timer!==null;stop();render();if(active)run();return;}
    if(k==="wave"){inspect(watch?.history||game.history,i,true);return;}
    if(k==="restore"){inspect(watch.history,watch.index);return;}
    if(k==="try"){
      const record=watch.history[watch.index],j=Number(document.querySelector('[data-field="what"]').value);
      const x=P.alternatives(record,testSide)[j];
      stop();trial=j;
      watch.record={before:record.before,orders:x.trial,...H.step(record.before,x.trial)};
      watch.tick=0;render();
      launch();
      return;
    }
    if(k==="advance"){
      if(watch.history===game.history&&st().done&&(trial!==null||watch.index!==game.history.length-1)){
        inspect(game.history,game.history.length-1);return;
      }
      if(watch.history!==game.history||phase==="plan"||!st().done){nextWave();return;}
      if(mode==="solo"&&P.passed(st(),0,task.mission)&&mission<goals.length-1)mission++;
      reset();render();return;
    }
    if(k==="apply"||k==="use"){
      const a=preview();order=a.order;
      pane="fight";render();
      const msg=HarborBlocks.is(rows)?t("执行步数 ","Steps ")+a.steps:t("执行规则 ","Rule ")+(a.index+1)+" · "+condition(rows[a.index]);
      tip(msg+" · M "+a.values.memory+" → "+a.next);
      return;
    }
    if(k==="load"){pickFile();return;}
    if(k==="save"){download(P.encode(game,rows,task),"OCC-Harbor-"+st().seed);return;}
    if(k==="print"){window.print();return;}
    if(k==="meter"){
      const pair=[rows,P.preset(rival)];
      examples=P.match(st().seed,pair,true,task.config);
      charged=P.match(st().seed,pair,true,task.config,rate);
      render();return;
    }
    if(k==="paid"||k==="bill"){inspect(charged.history,k==="bill"?i:0,true);return;}
    if(k==="watch"){inspect(examples.history,0,true);return;}
    if(k==="review"){
      const {a,b,seed}=arena.results[roundIndex];
      const replay=P.match(seed,[arena.teams[a],arena.teams[b]],true,task.config);
      inspect(replay.history,0,true);return;
    }
    if(k==="race"){charged=null;examples=P.match(st().seed,[rows,P.preset(rival)],true,task.config);render();return;}
    if(k==="default")rows=P.preset(0);
    else if(k==="add")rows.splice(rows.length-1,0,P.block("round","ge",4));
    else if(k==="delete")rows.splice(i,1);
    else if(k==="up"||k==="down"){
      const j=k==="up"?i-1:i+1;
      [rows[i],rows[j]]=[rows[j],rows[i]];
    }else return;
    invalidate();render();
  }
  function boardClick(el){
    if(watch||phase==="pass")return;
    const data=el.closest("[data-lane],[data-slot]")?.dataset;
    if(!data)return;
    epoch++;
    if(data.lane!==undefined)changeMove("lane",data.lane);
    else if(Number(data.side)===side)changeMove("slot",data.slot);
    else tip(t("请选择"+team(side)+"的塔位。","Choose a pad at "+team(side)+"."));
  }
  document.addEventListener("click",e=>{
    const el=e.target.closest("[data-act]");
    if(el&&!el.disabled){epoch++;action(el.dataset.act);return;}
    const cell=e.target.closest("[data-cell]");
    if(cell&&pane==="design"&&!watch){epoch++;studio.paint(Number(cell.dataset.cell));return;}
    if($("board").contains(e.target))boardClick(e.target);
  });
  document.addEventListener("keydown",e=>{
    if(e.key==="PageDown"||e.key==="PageUp"){
      if(e.defaultPrevented||e.altKey||e.ctrlKey||e.metaKey||e.target?.closest?.("input,textarea,select,[contenteditable]"))return;
      if(watch){
        e.preventDefault();
        if(e.repeat)return;
        stop();
        if(e.key==="PageDown"){
          if(watch.tick<watch.record.frames.length-1)seek(watch.tick+1);
          else if(watch.history!==game.history||!st().done)action("advance");
        }else seek(watch.tick-1);
        return;
      }
      if(pane==="fog"&&fog?.replay){
        e.preventDefault();
        if(e.repeat)return;
        stop();
        const maxTick=last(fog.history).frames.length-1;
        if(e.key==="PageDown"){
          if(fog.tick<maxTick){fog.tick++;render();}
          else if(!fog.state.done)fogAction("next");
        }else if(fog.tick>0){fog.tick--;render();}
        return;
      }
    }
    if(["Enter"," "].includes(e.key)&&pane==="design"&&e.target.dataset.cell!==undefined){e.preventDefault();epoch++;studio.paint(Number(e.target.dataset.cell));return;}
    if(e.key==="Enter"&&e.target.id==="seed"){action("reset");return;}
    if(["Enter"," "].includes(e.key)&&$("board").contains(e.target)){
      e.preventDefault();boardClick(e.target);
    }
  });
  document.addEventListener("input",e=>{
    if(e.target.dataset.text)studio.text(e.target.dataset.text,e.target.value);
    if(e.target.id==="fogTime"){stop();fog.tick=Number(e.target.value);render();return;}
    if(e.target.id==="time"){stop();seek(Number(e.target.value));}
  });
  document.addEventListener("change",e=>{
    const field=e.target.dataset.field;
    if(!field)return;
    epoch++;
    const [k,i,key]=field.split(":"),value=e.target.value,num=Number(value);
    if(k==="score"){
      if(pane!=="inquiry"||watch||!["hp","energy","limit"].includes(i))return;
      if(i==="limit"&&value==="null")rule.limit=null;
      else if(/^\d{1,2}$/.test(value)&&num<=(i==="limit"?48:10))rule[i]=num;
      render();
      $("harborInquiry").querySelector?.(`[data-field="score:${i}"]`)?.focus({preventScroll:true});
      return;
    }
    if(k==="fog"){
      fog.move[i]=i==="lane"||i==="slot"?num:value;
      if(i==="slot")fog.move.build="none";
      render();return;
    }
    if(k==="desk"){studio.change(i,value);return;}
    if(k==="code"){
      const draft=rows.map(r=>({...r}));
      draft[i][key]=key==="value"?num:value;
      const max=P.valueMax(draft[i].sensor);
      if(key==="sensor")draft[i].value=Math.min(max,draft[i].value);
      try{
        if(value==="")throw new RangeError();
        rows=P.program(draft);
      }catch{render();tip(t("条件值填 0 至 "+max+" 的整数。","Use an integer from 0 to "+max+"."));return;}
      invalidate();
    }else if(k==="preset"){if(!num)return;rows=P.preset(num);invalidate();}
    else if(k==="rival"||k==="opponent"){rival=num;examples=charged=null;}
    else if(k==="rate"){rate=num;charged=examples=null;}
    else if(k==="maps"){chartCount=num;arena=null;roundIndex=0;}
    else if(k==="boost")boost=num;
    else if(k==="review"){roundIndex=num;return;}
    else if(k==="testSide"){testSide=num;inspect(watch.history,watch.index);return;}
    else if(k==="level")level=num;
    else if(k==="what")return;
    render();
  });
  $("file").addEventListener("change",async()=>{
    const file=$("file").files[0];$("file").value="";
    if(!file)return;
    const id=++epoch,goal=fileGoal;
    try{
      if(file.size>1048576)throw new RangeError();
      const data=JSON.parse(await file.text());
      if(epoch!==id)return;
      if(goal==="lesson"||goal==="auto"&&data?.format===P.lessonFormat){
        studio.load(data);leave("design");
        tip(t("关卡已核验，点「应用并开局」开始。","Level checked. Choose Play level to start."));
      }else if(goal==="book"||data?.format===HarborStudio.bookFormat){
        const added=studio.append(data);leave("museum");
        tip(added?t("已复算并追加到博物馆。","Verified and added to the museum."):t("相同作品已存在。","Already in the collection."));
      }else{
        const loaded=P.decode(data);
        install(loaded.task,loaded);
        tip(t("已逐波核对。后续可挑战电脑。","All waves checked. Continue against the CPU."));
      }
    }catch(err){
      if(epoch===id)tip(err.message==="limit"?t("最多保留 24 件，请先下载并整理。","Up to 24 exhibits. Save and organize first."):
        t("文件复算失败，原局已保留。","Replay check failed. The current game is intact."));
    }
  });
  function paperTrial(){
    const ship=H.fleet("armor",1),gun=H.tower("bolt",1),ice=H.tower("frost",1);
    const move={lane:0,slot:0,fleet:"armor",build:"none",target:"first"};
    const {frames}=H.step(H.create(13),[move,move]);
    const hits=frames.flatMap((f,i)=>f.ships.filter(b=>b.side===1&&b.cell!==frames[i-1]?.ships.find(v=>v.id===b.id)?.cell)
      .map(b=>({tick:f.tick,id:b.id,x:b.cell%Territory.width})));
    const first=hits.find(h=>h.x===3).tick;
    const ticks=Array.from({length:last(hits).tick-first+1},(_,i)=>first+i);
    const ids=Array.from(new Set(hits.map(h=>h.id)));
    const position=(id,tick)=>{
      const step=hits.find(h=>h.id===id&&h.tick===tick);
      return step?String(step.x):"·";
    };
    const initial=ids.map(id=>last(hits.filter(h=>h.id===id&&h.tick<first)).x);
    const labels=t(["拍","A 到","B 到","速射瞄准","A 余血","B 余血","冰塔瞄准","A 余血","B 余血"],
      ["Tick","A to","B to","Bolt fires at","A HP","B HP","Frost fires at","A HP","B HP"]);
    return `<section class="coins">
      <h2>${t("两枚硬币守青港","Two coins at Teal Harbor")} · ${t("海图 13，第一波","Map 13, wave 1")}</h2>
      <p>${t(`赤港上路来了两艘装甲舰，各有 ${ship.hp} 点耐久，进港一艘扣 ${ship.damage} 点。把两枚硬币 A、B 放在 ${initial.join("、")}。左端 0 是青港。用同一笔 ${H.fees.bolt} 点能量，你会在 1 号位建哪种塔？`,
        `Two armor boats approach on the top lane. Each has ${ship.hp} HP and costs Teal ${ship.damage} HP on arrival. Put coins A and B on ${initial.join(" and ")}. Teal is at 0. Which tower would you build on pad 1 for ${H.fees.bolt} energy?`)}</p>
      <table class="coinlane"><tr>${each(Array.from({length:7}),(_,x)=>`<td class="${x>0&&x<=3?"zone":""}">${x}</td>`)}</tr></table>
      <p>${t("先移动，再开火。表中数字是无拦截时的新位置，点号表示停留。耐久归零就拿走硬币，进入 0 的船也移走。塔只打 1、2、3 格，优先打离港最近的船，同格先打 A。射程里没船就等。","Move before firing. The table shows arrivals without towers. A dot means stay. Remove a boat at zero HP or on reaching 0. Fire only at cells 1–3, nearest to port first. Break ties in favor of A. Wait if there is no target.")}</p>
      <p><b>${n("bolt")}</b>　${t(`每发扣 ${gun.damage} 点，发射后隔 ${gun.cooldown} 拍可再射。`,
        `Deal ${gun.damage} per shot. Reload for ${gun.cooldown} ticks.`)}
      <br><b>${n("frost")}</b>　${t(`每发对装甲扣 ${ice.damage+ice.bonus} 点，隔 ${ice.cooldown} 拍可再射。被击中仍存活的船把后面所有移动推迟 ${ice.freeze} 拍。`,`Deal ${ice.damage+ice.bonus} per shot against armor. Reload for ${ice.cooldown} ticks. Each surviving hit delays that boat’s remaining moves by ${ice.freeze} tick.`)}</p>
      <table class="log"><thead><tr>${each(labels,k=>`<th>${k}</th>`)}</tr></thead>
      <tbody>${each(ticks,tick=>`<tr><td>${tick}</td>${each(ids,id=>`<td>${position(id,tick)}</td>`)}${"<td></td>".repeat(6)}</tr>`)}</tbody></table>
      <p>${t("分别计算两种塔漏了几艘船。速射塔 ______　冰塔 ______","How many boats got through?　Bolt ______　Frost ______")}</p>
      <p>${t("找出决定胜负的一拍。只看开火次数会得出什么结论？","Circle the decisive tick. What would counting shots alone miss?")}</p>
      <p>${t("复验时打开 13 号图，挑战「铁甲」，保留默认首波指令。看完战报，把速射塔换成冰塔试播。","To check, face Ironclad on map 13. Launch the default first wave. In the report, change Bolt to Frost and test.")}</p>
    </section>`;
  }
  window.addEventListener("beforeprint",()=>{
    if(locked)return;
    if(pane==="inquiry"&&!watch){
      $("paper").innerHTML=`<h2>${document.title} · ${t("谁算赢？","Who wins?")}</h2>
        <p>${formula()}</p>${scored?scoreReport(true):""}
        <p>${t("我的预测 ______　决定胜负的数据 ______　同伴的质疑 ______","Prediction ______　Deciding evidence ______　Peer challenge ______")}</p>
        <p>${t("只改 ______ 后，结果变成 ______，因为 ______。","Changing only ______ gave ______ because ______.")}</p>`;
      return;
    }
    const start=H.create(st().seed,task.config),titles=t(["波","能量","航道","船队","塔位与建造","瞄准","双方耐久"],["Wave","Energy","Lane","Fleet","Slot & build","Aim","Both HP"]);
    $("paper").innerHTML=`<h2>${document.title} · ${chart(start)}</h2>
      <p>${task.config.grid||task.title||task.goal||task.mission.type!=="win"?HarborStudio.escape(task.title+" "+task.goal)+" · "+studio.goalText(task.mission):t("同桌各拿一张，遮住指令。1 和 2 号塔护上中路，3 和 4 号塔护中下路。","Print one sheet per player. Keep orders hidden. Pads 1–2 guard top and middle, 3–4 middle and bottom.")}</p>
      ${HarborView.draw(start,null,{en,hidePortBars:true})}
      <p>${Object.keys(H.fees).map(k=>n(k)+" "+fee(k)).join("　")}</p>
      <p>${t(`开局 ${start.energy[0]} 点。每波出一队船，最多建造或升级一次。下一波补 ${task.config.income} 点，至多留 ${task.config.bank} 点。写完同时亮牌，用双人对抗复算后记录耐久。`,`Start with ${start.energy[0]}. Send a fleet and optionally build or upgrade once. Gain ${task.config.income} and bank up to ${task.config.bank}. Reveal together and record both HP values after each wave in Duel.`)}</p>
      <table class="${task.config.waves>6?"compact":""}"><thead><tr>${each(titles,h=>`<th>${h}</th>`)}</tr></thead><tbody>${each(Array.from({length:task.config.waves}),(_,j)=>`<tr><td>${j+1}</td>${"<td></td>".repeat(6)}</tr>`)}</tbody></table>
      <p>${t("只改一项，能多守住几点耐久？先写预测，再核对。","Change one order field. How much HP could you save? Predict, then check.")}</p>${paperTrial()}`;
  });
  window.addEventListener("afterprint",()=>{$("paper").innerHTML="";});
  order=fresh();render();

  if(typeof window!=="undefined")window.occIdeaSample=()=>{
    if(pane==="inquiry"&&scored&&!watch){
      const {state:s}=scored.match;
      return {
        title:["先不设损失上限，只改耐久和耗能的分值，谁会赢？","Without a loss limit, who wins if we change HP and energy weights?"],
        labels:[["剩余耐久","HP left"],["累计耗能","Energy spent"],["耐久损失","HP lost"]],
        names:[["青港","Teal"],["赤港","Coral"]],
        rows:s.hp.map((left,i)=>[left,s.spent[i],s.config.life-left]),
        weight:[1,0,0],alternative:[rule.hp,-rule.energy,0]
      };
    }
    const {round,config}=pane==="fog"&&fog?fog.state:st();
    const types={swift:["快艇","Skiffs"],swarm:["蜂群","Swarm"],armor:["装甲舰","Armor"]};
    return {
      title:["本波若全员抵达，哪支船队更划算？","If every boat gets through this wave, which fleet is better value?"],
      labels:[["全队伤害","Fleet damage"],["总耐久","Total HP"],["出航耗能","Energy cost"]],
      names:H.fleets.map(k=>types[k]),
      rows:H.fleets.map(k=>{
        const f=H.fleet(k,round,config.waves);
        return [f.count*f.damage,f.count*f.hp,H.fees[k]];
      }),
      weight:[1,0,-1],alternative:[1,0.5,-1]
    };
  };
})();
