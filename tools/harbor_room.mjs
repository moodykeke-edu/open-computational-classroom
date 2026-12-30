import {readFileSync} from "node:fs";
import {runInNewContext} from "node:vm";

const source=name=>readFileSync(new URL("../"+name+".js",import.meta.url),"utf8");
const scripts=["territory","world-grid","world-route","harbor-map","harbor","harbor-view"].map(source).join("\n");
const {H,P}=runInNewContext(scripts+"\n"+source("harbor-program")+"\n({H:Harbor,P:HarborProgram})");
const stringify=data=>JSON.stringify(data).replaceAll("<","\\u003c");
const turn=(number,id,match)=>[number,id,match.history.length].join(".");

export function harborRoom({seed,tables,lesson},{fields,ready,layout,pathOf,monitor}){
  if(!Number.isInteger(tables)||tables<1||tables>12)throw new RangeError("Choose 1–12 tables");
  const ids=Array.from({length:tables},(_,i)=>i+1);
  const seats=ids.flatMap(id=>["a"+id,"b"+id]);
  let number=0,revision=0,focus=1,matches;
  function begin(nextSeed,custom){
    const next=ids.map(()=>({state:H.create(nextSeed,custom?.config),orders:[null,null],history:[]}));
    matches=next;
    seed=nextSeed;lesson=custom;
    number++;revision=0;
  }
  if(lesson!==undefined){
    const custom=P.lesson(lesson);
    begin(custom.seed,custom);
  }else begin(seed,null);

  const control=()=>number+"."+revision;
  const clock=()=>JSON.stringify({number,revision,focus,ready:matches.map(ready),waves:matches.map(m=>m.history.length)});
  function submit(role,form){
    const action=form.get("action");
    if(role!=="host"){
      if(action!=="lock"||!fields(form,["action","turn","lane","fleet","build","slot","target"]))return 403;
      const id=Number(role.slice(1)),side=Number(role[0]==="b"),m=matches[id-1];
      if(m.state.done||form.get("turn")!==turn(number,id,m))return 409;
      if(!/^[012]$/.test(form.get("lane"))||!/^[0-3]$/.test(form.get("slot")))return 400;
      const order={lane:Number(form.get("lane")),fleet:form.get("fleet"),build:form.get("build"),
        slot:Number(form.get("slot")),target:form.get("target")};
      if(!H.valid(m.state,side,order))return 400;
      if(m.orders[side])return JSON.stringify(order)===JSON.stringify(m.orders[side])?303:409;
      m.orders[side]=order;
      return 303;
    }
    if(form.get("turn")!==control())return 409;
    if(action==="next"&&fields(form,["turn","action","seed","lesson","confirm"])){
      if(form.get("confirm")!=="yes"||!/^\d{1,4}$/.test(form.get("seed")))return 400;
      try{
        const file=form.get("lesson"),custom=file?P.lesson(JSON.parse(file)):null;
        begin(custom?.seed??Number(form.get("seed")),custom);
      }catch{return 400;}
      return 303;
    }
    if(!fields(form,["turn","action","table"])||!/^(?:[0-9]|1[0-2])$/.test(form.get("table")))return 400;
    const id=Number(form.get("table"));
    if(id>tables)return 400;
    if(action==="focus"&&id>0)focus=id;
    else if(action==="reveal"){
      const targets=id?[matches[id-1]]:matches.filter(m=>!m.state.done);
      if(!targets.length||targets.some(m=>m.state.done||!m.orders.every(Boolean)))return 409;
      const results=targets.map(m=>H.step(m.state,m.orders,false));
      targets.forEach((m,i)=>{
        m.state=results[i].state;
        m.history.push(m.orders);
        m.orders=[null,null];
      });
      if(id)focus=id;
    }else return 400;
    revision++;
    return 303;
  }
  function page(nonce,role,en,users){
    const t=(a,b)=>en?b:a;
    const screen=content=>layout(nonce,role,en,content,true,style);
    const table=i=>t(i+" 号桌","Table "+i);
    const watch=`<a href="${pathOf("watch",en)}" target="_blank" rel="noopener">${t("全班投影","Live projection")}</a>`;
    if(!role)return screen(`<section class="launch"><h2>${t("选桌，再选自己的港口","Find your table and port")}</h2>
      <p>${t("每队用一台设备。换设备时用原口令重进，已锁定的指令保留。","Use one device per team. Sign in again to change devices. Locked orders stay in place.")}</p>
      ${ids.map(i=>`<div class="row"><b>${table(i)}</b><a class="a" href="${pathOf("a"+i,en)}">${t("青港","Teal")}</a>
        <a class="b" href="${pathOf("b"+i,en)}">${t("赤港","Coral")}</a></div>`).join("")}${watch}</section>`);
    const side=seats.includes(role)?Number(role[0]==="b"):-1;
    const id=side<0?focus:Number(role.slice(1)),m=matches[id-1];
    const summary=({state:s})=>({hp:s.hp,spent:s.spent,done:s.done,round:s.round,
      passed:s.done&&lesson?.mission?[0,1].map(i=>P.passed(s,i,lesson.mission)):null});
    const data={role,side,en,id,focus,number,revision,seed,lesson,turn:side<0?control():turn(number,id,m),
      history:m.history,ready:matches.map(ready),scores:matches.map(summary)};
    const hidden=`<input type="hidden" name="turn" value="${data.turn}">`;
    const host=role==="host";
    const select=(key,title)=>`<label>${title}<select name="${key}" id="${key}"></select></label>`;
    const controls=host?`${watch}
      <details><summary>${t("各桌口令 · 请勿投影","Seat codes · Keep private")}</summary>
        ${ids.map(i=>`<p>${table(i)}　<span class="a">${t("青","Teal")}</span> <code>${users.get("a"+i).code}</code>　
          <span class="b">${t("赤","Coral")}</span> <code>${users.get("b"+i).code}</code></p>`).join("")}</details>
      <details><summary>${t("新开全班对局 · 载入教师关卡","New class game · Import lesson")}</summary>
        <form method="post" id="setup">${hidden}
          <label>${t("普通海图","Standard map")} <input type="number" min="0" max="9999" required name="seed" value="${seed}"></label>
          <label>${t("或打开教师关卡 JSON（使用文件中的海图）","Or choose a lesson JSON to use its map")}
            <input id="file" type="file" accept=".json,application/json"></label>
          <input type="hidden" name="lesson" id="lesson"><p id="error" role="alert"></p>
          <label><input type="checkbox" name="confirm" value="yes" required> ${t("清空所有桌的战况","Clear every table")}</label>
          <button name="action" value="next" id="next">${t("开始新局","Start new game")}</button>
        </form></details>`:side>=0?`<form method="post" id="planner" hidden>${hidden}
        <div class="orders">${select("lane",t("航道","Lane"))}${select("fleet",t("船队","Fleet"))}
          ${select("slot",t("塔位","Pad"))}${select("build",t("建造","Build"))}</div>
        ${select("target",t("炮塔瞄准","Aim at"))}<output id="budget" aria-live="polite"></output>
        <button id="lock" name="action" value="lock" class="primary">${t("锁定本波指令","Lock orders")}</button></form>`:"";
    const board=ids.map(i=>`<div class="match"><b>${table(i)}</b><span id="score${i}"></span>
      ${host?`<form method="post">${hidden}<input type="hidden" name="table" value="${i}">
      <button name="action" value="focus">${t("投影","Project")}</button>
      <button name="action" value="reveal" id="reveal${i}" disabled>${t("揭晓","Reveal")}</button></form>`:""}</div>`).join("");
    return screen(`<section id="lessonInfo" hidden><h2 id="subject"></h2><p id="goal"></p></section>
      <div class="arrival"><section>
        <div class="score"><div class="a" id="teal"></div><div class="b" id="coral"></div></div>
        <div class="port" id="sea"></div>
        <div id="review" hidden><div class="row"><select id="wave" aria-label="${t("波次","Wave")}"></select>
          <button id="play">${t("播放","Play")}</button><button id="live">${t("返回现场","Live")}</button></div>
          <input id="time" type="range" min="0" aria-label="${t("时间轴","Timeline")}">
          <output id="detail"></output></div>
        <p class="hint" id="rule"></p>
      </section><aside class="side">
        <h2 id="title"></h2><div id="message" role="status"></div>
        <p role="alert" id="offline" hidden>${t("连接中断，正在重试…","Connection lost. Retrying…")}</p>
        ${controls}
        ${host?`<form method="post">${hidden}<input type="hidden" name="table" value="0">
          <button id="revealAll" name="action" value="reveal" class="primary" disabled>${t("所有桌同时揭晓","Reveal all tables")}</button></form>`:""}
        ${side<0?`<h2>${t("全班战况","Class results")}</h2>${board}`:""}
      </aside></div>
      <iframe id="clock" title="sync" hidden></iframe>
      <script nonce="${nonce}" id="snapshot" type="application/json">${stringify(data)}</script>
      <script nonce="${nonce}">${scripts}\n${monitor}\n(${browser})(JSON.parse(document.getElementById("snapshot").textContent));</script>`);
  }
  return {seats,clock,page,submit};
}

const style=`
#sea svg{display:block;width:100%;height:auto}
.orders{display:grid;grid-template-columns:1fr 1fr;gap:10px}
#planner,#setup{display:grid;gap:12px}
#planner select,#setup input[type=file]{width:100%;display:block;margin-top:5px}
.match{display:flex;align-items:center;flex-wrap:wrap;gap:8px;padding:8px;border-radius:9px;background:#12354a}
.match span{flex:auto;min-width:125px;font-size:15px}.match button{font-size:15px;padding:5px 9px}
#lessonInfo{margin-bottom:16px;gap:2px;overflow-wrap:anywhere}
#review output{font-size:15px;white-space:pre-line}
#budget,#goal{color:var(--gold)}
section,aside{min-width:0}
@media(max-width:560px){.orders{gap:6px}.orders select{padding:8px 4px}}
`;

function browser({role,side,en,id,number,revision,seed,lesson,history,ready,scores}){
  const H=Harbor,V=HarborView,nonce=document.currentScript.nonce;
  const $=key=>document.getElementById(key),t=(a,b)=>en?b:a;
  const teams=[t("青港","Teal"),t("赤港","Coral")];
  const names=en?
    {swift:"Skiffs",swarm:"Swarm",armor:"Armor",none:"Save",bolt:"Bolt",frost:"Frost",splash:"Surge",up:"Upgrade",
      first:"Leader",weak:"Weakest",strong:"Strongest"}:
    {swift:"快艇",swarm:"蜂群",armor:"装甲舰",none:"留能",bolt:"速射塔",frost:"冰塔",splash:"浪涌塔",up:"升级",
      first:"最前",weak:"低血",strong:"高血"};
  const lane=i=>t(["上路","中路","下路"][i],["Top","Middle","Bottom"][i]);
  const table=t(id+" 号桌","Table "+id);
  const here=id-1,host=role==="host";
  let s=H.create(seed,lesson?.config);
  const records=history.map(orders=>{
    const before=s;
    const {state,frames,damage}=H.step(s,orders);
    s=state;
    return {orders,frames,damage,view:{...before,towers:s.towers,spent:s.spent}};
  });
  const {waves,income,bank,life}=s.config;
  if(lesson){
    const {type,value}=lesson.mission;
    const aim={win:t("终局耐久更高","Finish with more HP"),save:t("获胜且花费 ≤ ","Win and spend ≤ "),
      survive:t("剩余耐久 ≥ ","Finish with HP ≥ "),strike:t("造成伤害 ≥ ","Deal damage ≥ ")}[type];
    $("lessonInfo").hidden=false;
    $("subject").textContent=lesson.title;
    $("goal").textContent=[lesson.goal,aim+(type==="win"?"":value)].filter(Boolean).join(" · ");
  }
  const tag=(row,flags)=>{
    if(row.done){
      const [a,b]=row.hp;
      const winner=a===b?t("平局","Draw"):teams[Number(a<b)]+t("胜"," wins");
      return winner+(row.passed?" · "+t("达标 ","Pass ")+(teams.filter((_,i)=>row.passed[i]).join(" + ")||"—"):"");
    }
    return flags==="11"?t("双方已锁定","Both locked"):
      flags==="00"?t("双方选令中","Planning"):teams[Number(flags==="01")]+t("已锁定"," locked");
  };
  function sync(flags){
    const current=tag(scores[here],flags[here]);
    $("message").textContent=current+(!s.done&&flags[here]==="11"?t(" · 等待老师揭晓"," · Waiting for reveal"):"");
    if(side>=0)return;
    let pending=0,all=true;
    scores.forEach((row,i)=>{
      const active=!row.done,open=active&&flags[i]==="11";
      if(active){pending++;if(!open)all=false;}
      $("score"+(i+1)).textContent=(here===i?"▶ ":"")+row.hp.join(" ∶ ")+" · "+
        (!active?t("耗能 ","Spent ")+row.spent.join("/")+" · ":t("第 "+row.round+" 波 · ","Wave "+row.round+" · "))+tag(row,flags[i]);
      if(host)$("reveal"+(i+1)).disabled=!open;
    });
    if(host)$("revealAll").disabled=!pending||!all;
  }
  function board(view,frame=null,order=null){
    const hp=frame?.hp??view.hp;
    for(const [i,key] of ["teal","coral"].entries()){
      $(key).innerHTML=`<b>${teams[i]}　${hp[i]} / ${life}</b>`+
        (frame||view.done?"":t("能量 ","Energy ")+view.energy[i]+" · ")+t("已用 ","Spent ")+view.spent[i];
    }
    $("title").textContent=table+" · "+(frame?t("回放 ","Replay "):view.done?t("终局 ","Final "):"")+
      t("第 "+view.round+" / "+waves+" 波","Wave "+view.round+" / "+waves);
    const svg=V.draw(view,frame,{side,order,en,hidePortBars:true});
    $("sea").innerHTML=svg.replace(/ style="[^"]*"/g,"").replace("<style>",`<style nonce="${nonce}">`);
  }
  $("rule").textContent=t("海图 "+seed+" · 每波补 "+income+"，最多留 "+bank+"。攻守同时结算，港口耐久高者胜。",
    "Map "+seed+" · Gain "+income+", bank up to "+bank+". Resolve together. Higher HP wins.");
  if(host){
    let change=0;
    $("file").onchange=async e=>{
      const token=++change,file=e.target.files[0];
      $("lesson").value="";$("error").textContent="";$("next").disabled=!!file;
      if(!file)return;
      try{
        if(file.size>16384)throw Error();
        const raw=await file.text();
        if(token!==change)return;
        $("lesson").value=JSON.stringify(JSON.parse(raw));
        $("next").disabled=false;
      }catch{
        if(token===change)$("error").textContent=t("请重新选择有效的关卡 JSON。","Choose a valid lesson JSON.");
      }
    };
  }
  const active=side>=0&&!s.done&&ready[here][side]==="0";
  let reviewing=false,timer=null;
  const order=()=>({lane:Number($("lane").value),slot:Number($("slot").value),fleet:$("fleet").value,
    build:$("build").value,target:$("target").value});
  function plan(){
    if(!active)return board(s);
    const move=order(),cost=H.cost(move),left=s.energy[side]-cost;
    const ok=H.valid(s,side,move);
    $("lock").disabled=!ok;
    const hint=left<0?t("能量不足","Over budget"):!ok?t("请改塔位或改为留能","Change pad or save energy"):
      s.round===waves?t("最后一波","Final wave"):t("下一波可用 ","Next wave ")+(income+Math.min(bank,left));
    $("budget").textContent=cost+" / "+s.energy[side]+" · "+hint;
    board(s,null,move);
  }
  if(active){
    const pad=Math.max(0,s.towers[side].findIndex(v=>v===null));
    function fill(key,list,show,value){
      const node=$(key);
      node.innerHTML=list.map(k=>`<option value="${k}">${show(k)}</option>`).join("");
      node.value=String(value);
      node.onchange=plan;
    }
    const fee=k=>names[k]+" · "+H.fees[k];
    fill("lane",[0,1,2],lane,0);
    fill("fleet",H.fleets,fee,"swift");
    fill("slot",[0,1,2,3],i=>(i+1)+" · "+(s.towers[side][i]?names[s.towers[side][i].kind]+s.towers[side][i].level:t("空位","Free")),pad);
    fill("build",H.builds,fee,!s.towers[side][pad]&&s.energy[side]>=6?"bolt":"none");
    fill("target",H.targets,k=>names[k],"first");
    $("sea").onclick=e=>{
      if(reviewing)return;
      const target=e.target.closest("[data-slot],[data-lane]")?.dataset;
      if(!target)return;
      if(target.lane!==undefined)$("lane").value=target.lane;
      else if(Number(target.side)===side){
        $("slot").value=target.slot;
        const base=s.towers[side][Number(target.slot)];
        if(base)$("build").value=base.level===1?"up":"none";
        else if(["up","none"].includes($("build").value))$("build").value="bolt";
      }
      plan();
    };
    $("sea").onkeydown=e=>{
      if(e.key===" "||e.key==="Enter"){e.preventDefault();$("sea").onclick(e);}
    };
  }
  const wave=$("wave"),time=$("time");
  const selected=()=>records[Number(wave.value)];
  function stop(){
    if(timer!==null)clearInterval(timer);
    timer=null;$("play").textContent=t("播放","Play");
  }
  function live(){
    stop();reviewing=false;
    if(side>=0)$("planner").hidden=!active;
    plan();
  }
  function inspect(){
    reviewing=true;
    if(side>=0)$("planner").hidden=true;
    const {view,frames,orders,damage}=selected();
    board(view,frames[Number(time.value)]);
    $("detail").textContent=orders.map((o,i)=>teams[i]+" · "+lane(o.lane)+" · "+names[o.fleet]+" · "+
      (o.build==="none"?"":(o.slot+1)+" ")+names[o.build]+" · "+names[o.target]+
      t(" · 耗能 "," · Spent ")+H.cost(o)+t(" · 伤害 "," · Damage ")+damage[i]).join("\n");
  }
  if(records.length){
    $("review").hidden=false;
    wave.innerHTML=records.map((_,i)=>`<option value="${i}">${t("第 "+(i+1)+" 波","Wave "+(i+1))}</option>`).join("");
    wave.value=String(records.length-1);
    const start=()=>{stop();time.max=String(selected().frames.length-1);time.value="0";};
    wave.onchange=()=>{start();inspect();};
    time.oninput=()=>{stop();inspect();};
    $("live").onclick=live;
    $("play").onclick=()=>{
      if(timer!==null)return stop();
      if(time.value===time.max)time.value="0";
      inspect();$("play").textContent=t("暂停","Pause");
      timer=setInterval(()=>{
        time.value=String(Number(time.value)+1);inspect();
        if(time.value===time.max)stop();
      },210);
    };
    start();
  }
  live();sync(ready);
  if(role==="watch"&&records.length&&!window.matchMedia("(prefers-reduced-motion: reduce)").matches)$("play").onclick();
  monitor(value=>{
    let next;
    try{next=JSON.parse(value);}catch{return false;}
    if(!Array.isArray(next?.ready)||!Array.isArray(next.waves))return false;
    const changed=side<0?next.revision!==revision:next.waves[here]!==records.length||next.ready[here]?.[side]!==ready[here][side];
    if(next.number!==number||changed)location.reload();
    else sync(next.ready);
    return true;
  });
}
