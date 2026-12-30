import {spawn} from "node:child_process";
import {randomBytes} from "node:crypto";
import {readFileSync} from "node:fs";
import {createServer} from "node:http";
import {isIPv4} from "node:net";
import {networkInterfaces} from "node:os";
import {createInterface} from "node:readline/promises";
import {parseArgs} from "node:util";
import {runInNewContext} from "node:vm";

const scripts=["territory","world-grid","world-route","channel-map","channels"]
  .map(file=>readFileSync(new URL("../"+file+".js",import.meta.url),"utf8")).join("\n");
const Game=runInNewContext(scripts+"\nChannels");
const random=n=>randomBytes(n).toString("hex");
const seats=["a","b"];
const pathOf=(role,en)=>"/"+role+(en?"?lang=en":"");

function privateAddress(address){
  if(!isIPv4(address))return false;
  const [a,b]=address.split(".").map(Number);
  return a===10||(a===172&&b>=16&&b<=31)||(a===192&&b===168);
}

function newMatch(seed,number){
  const initial=Game.create({mode:"duel",seed});
  return {number,states:[initial],orders:[null,null]};
}

function current(match){
  return match.states.at(-1);
}

function turn(match){
  return match.number+"."+current(match).tick;
}

function ready(match){
  return match.orders.map(p=>p?"1":"0").join("");
}

function snapshot(match,role,en){
  const state=current(match);
  return {role,en,seed:state.map.seed,turn:turn(match),ready:ready(match),
    history:match.states.slice(1).map(s=>s.paths),points:Game.score(state).points};
}

function fields(form,names){
  return form.size===names.length&&names.every(name=>form.getAll(name).length===1);
}

function order(match,role,form){
  const state=current(match),i=seats.indexOf(role);
  if(i<0||!fields(form,["turn","action","path"]))return 403;
  const raw=form.get("path");
  if(!/^\d{1,2}(,\d{1,2}){0,10}$/.test(raw))return 400;
  const path=raw.split(",").map(Number);
  if(state.status!=="playing")return 409;
  if(match.orders[i])return match.orders[i].join(",")===raw?303:409;
  try{
    Game.timeline(state,state.pos.map((start,j)=>i===j?path:[start]));
  }catch{
    return 400;
  }
  match.orders[i]=path;
  return 303;
}

function channelRoom(seed){
  let match=newMatch(seed,1);
  return {
    seats,
    clock:()=>turn(match)+"|"+ready(match),
    page:(nonce,role,en,users)=>role?desk(nonce,snapshot(match,role,en),users):entrance(nonce,en),
    submit(role,form){
      if(form.get("turn")!==turn(match))return 409;
      const action=form.get("action");
      if(action==="lock")return order(match,role,form);
      if(role!=="host")return 403;
      if(action==="reveal"&&fields(form,["turn","action"])){
        if(!match.orders.every(Boolean))return 409;
        match.states.push(Game.step(current(match),match.orders));
        match.orders=[null,null];
        return 303;
      }
      if(action==="next"&&fields(form,["turn","action","seed","confirm"])){
        if(form.get("confirm")!=="yes"||!/^\d{1,4}$/.test(form.get("seed")))return 400;
        match=newMatch(Number(form.get("seed")),match.number+1);
        return 303;
      }
      return 400;
    }
  };
}

async function body(req,limit){
  const parts=[];
  let bytes=0;
  for await(const chunk of req){
    bytes+=chunk.length;
    if(bytes>limit)return null;
    parts.push(chunk);
  }
  return new URLSearchParams(Buffer.concat(parts).toString("utf8"));
}

export async function startRoom({port=0,lan,seed=13,game="channels",tables=2,lesson}={}){
  if(!Number.isInteger(port)||port<0||port>65535)throw new RangeError("Invalid port");
  const addresses=Object.values(networkInterfaces()).flat().filter(ip=>ip.family==="IPv4");
  const local=addresses.find(ip=>ip.internal&&ip.address.split(".")[0]==="127")?.address;
  if(!local)throw new Error("No IPv4 loopback");
  if(lan!==undefined&&(!privateAddress(lan)||!addresses.some(ip=>!ip.internal&&ip.address===lan)))
    throw new RangeError("Use a private IPv4 address assigned to this computer");
  if(!["channels","harbor"].includes(game))throw new RangeError("Invalid game");
  const harbor=game==="harbor";
  const room=harbor?(await import("./harbor_room.mjs")).harborRoom({seed,tables,lesson},
    {fields,ready,layout,pathOf,monitor}):channelRoom(seed);
  const roles=["host",...room.seats].map(role=>[role,{code:random(role==="host"?10:5),session:null}]);
  const users=new Map(roles),attempts=new Map();
  const listeners=[];
  function serve(address,hostAllowed){
    const server=createServer(async(req,res)=>{
      const nonce=random(16);
      const authority=address+":"+server.address().port;
      res.setHeader("Cache-Control","no-store");
      res.setHeader("Referrer-Policy","same-origin");
      res.setHeader("X-Content-Type-Options","nosniff");
      res.setHeader("Content-Security-Policy",`default-src 'none'; script-src 'nonce-${nonce}'; style-src 'nonce-${nonce}'; form-action 'self'; base-uri 'none'; frame-src 'self'; frame-ancestors ${req.url==="/clock"?"'self'":"'none'"}`);
      function send(status,text="",type="text/html"){
        res.writeHead(status,{"Content-Type":type+"; charset=utf-8"});
        res.end(text);
      }
      if(req.headers.host!==authority||(!hostAllowed&&!privateAddress(req.socket.remoteAddress)))return send(403);
      if(req.method==="GET"&&req.url==="/clock")return send(200,room.clock(),"text/plain");
      const route=/^\/(host|watch|[ab]\d{0,2})?(\?lang=en)?$/.exec(req.url);
      if(!route)return send(404);
      const role=route[1]||"",en=!!route[2],user=users.get(role);
      if(role&&role!=="watch"&&!user)return send(404);
      const t=(zh,english)=>en?english:zh;
      const back=pathOf(role,en);
      function fail(status){
        const message={
          400:harbor?t("请检查关卡、塔位和能量。","Check the lesson, tower slot and energy."):
            t("这条航线超出预算或不能通行。请检查起点、礁石和能量。","Check the starting cell, reefs and fuel limit."),
          403:t("口令或席位已失效，请重新入场。","Check the team code or sign in again."),
          409:t("回合已变化、指令已锁定或双方尚未就绪。","The round changed, your order is locked or a team is still planning."),
          429:t("请稍候半分钟再试。","Try again in 30 seconds.")
        }[status];
        send(status,layout(nonce,role,en,`<section><h2>${message}</h2><a href="${back}">${t("返回现场","Back to the room")}</a></section>`,harbor));
      }
      if(role==="host"&&!hostAllowed)return send(404);
      const cookie="occ"+server.address().port+"_"+role;
      const signed=()=>!!user?.session&&(req.headers.cookie||"").split(/;\s*/).includes(cookie+"="+user.session);
      if(req.method==="GET"){
        if(user&&!signed())return send(200,login(nonce,role,en,harbor));
        return send(200,room.page(nonce,role,en,users));
      }
      if(req.method!=="POST")return send(405);
      if(!user||req.headers.origin!=="http://"+authority)return fail(403);
      if(req.headers["content-type"]?.split(";")[0]!=="application/x-www-form-urlencoded")return send(415);
      let form;
      try{form=await body(req,harbor&&role==="host"&&signed()?16384:1024);}catch{return send(400);}
      if(!form)return send(413);
      function accept(){
        res.setHeader("Location",back);
        send(303);
      }
      if(fields(form,["code"])){
        const now=Date.now();
        for(const [key,attempt] of attempts)if(attempt.until<=now)attempts.delete(key);
        const key=role+":"+req.socket.remoteAddress;
        const attempt=attempts.get(key)||{count:0,until:now+30000};
        if(attempt.count>=10||attempts.size>=1024)return fail(429);
        if(form.get("code").trim().toLowerCase()!==user.code){
          attempt.count++;
          attempts.set(key,attempt);
          return fail(403);
        }
        attempts.delete(key);
        user.session=random(24);
        res.setHeader("Set-Cookie",cookie+"="+user.session+"; Path=/"+role+"; HttpOnly; SameSite=Strict");
        return accept();
      }
      if(!signed())return fail(403);
      const status=room.submit(role,form);
      return status===303?accept():fail(status);
    });
    server.requestTimeout=12000;
    server.headersTimeout=10000;
    server.maxConnections=128;
    return new Promise((resolve,reject)=>{
      server.once("error",reject);
      server.listen(port,address,()=>{
        listeners.push(server);
        port=server.address().port;
        resolve("http://"+address+":"+port);
      });
    });
  }
  const close=()=>Promise.all(listeners.map(server=>new Promise(resolve=>{
    server.close(resolve);
    server.closeAllConnections();
  })));
  try{
    const origin=await serve(local,true);
    const studentOrigin=lan?await serve(lan,false):origin;
    return {origin,studentOrigin,teacherKey:users.get("host").code,close};
  }catch(error){
    await close();
    throw error;
  }
}

const style=`
:root{color-scheme:dark;--bg:#071f30;--ink:#effcff;--soft:#b6d5df;--a:#60efcf;--b:#ffa18b;--gold:#ffda7a;--border:#3e6072}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--ink);font:17px/1.48 "Segoe UI","Microsoft YaHei",sans-serif;font-variant-numeric:tabular-nums}
main{width:min(96%,1280px);margin:auto;padding-bottom:28px}header,.row,nav,.score{display:flex;align-items:center;flex-wrap:wrap;gap:10px}
header{padding:16px 0}header b{margin-right:auto;color:var(--gold)}
h1,h2,p{margin:0}h1{font-size:clamp(22px,2vw,31px)}h2{font-size:22px}
a,button,select,input{font:inherit;min-width:0;border:1px solid var(--border);border-radius:8px;background:#153c51;color:var(--ink);padding:8px 12px;text-decoration:none}
a,button,select,summary{cursor:pointer}button:disabled{opacity:.52;cursor:default}button:enabled:hover,a:hover{border-color:white}
:focus-visible{outline:3px solid var(--gold);outline-offset:2px}strong,#message{color:var(--gold)}small,.hint{color:var(--soft);font-size:15px}
section,.side{display:grid;gap:13px;align-content:start}.launch{max-width:690px;margin:10vh auto}section form{display:grid;gap:12px}
.primary,.primary:enabled{background:var(--a);color:var(--bg);font-weight:700}
.arrival{display:grid;grid-template-columns:minmax(0,2fr) minmax(320px,1fr);gap:24px;align-items:start}
.score>div{flex:1;border-left:4px solid;padding:5px 12px;background:#103143;min-width:135px}
.score b{display:block;font-size:clamp(19px,2.3vw,29px)}
.a{color:var(--a)}.b{color:var(--b)}.port{position:relative;border-radius:14px;background:#0c334a;overflow:hidden}
#board{display:grid;grid-template-columns:repeat(11,minmax(0,1fr));gap:4px;padding:5px}
.cell{position:relative;border-color:#2a657d;border-radius:10px;padding:0;font-size:clamp(16px,2.2vw,30px);display:grid;align-content:center;justify-items:center;aspect-ratio:1.16;line-height:1.05;background:#194961}
.cell:disabled{opacity:1}.cell i{font:normal 13px/1.1 "Segoe UI",sans-serif;color:#c1dfea}.shoal{background:#594e79}.tide{background:#843e4a}.tower{color:var(--gold);background:#694e29;border-color:var(--gold)}.rock{background:#051e30;color:#608295;border:none}
.own1{background:#12695e;border-color:var(--a)}.own2{background:#833d38;border-color:var(--b)}.own3{background:linear-gradient(135deg,#12695e 49%,#833d38 51%)}
.selected{box-shadow:inset 0 0 0 3px var(--gold);color:white}.cell em{position:absolute;top:1px;left:2px;color:var(--gold);font:700 14px/1 "Segoe UI",sans-serif}
hr{margin:0;border:0;border-top:1px solid var(--border)}
fieldset,details{padding:12px;border:1px solid var(--border);border-radius:10px}details>p{margin:8px 0}code{font-size:1.16em;letter-spacing:.05em;color:var(--gold)}
output{display:block;overflow-wrap:anywhere}.row button{flex:auto}input[type=range]{width:100%;padding:0;accent-color:var(--gold)}[hidden]{display:none!important}
@media(max-width:870px){.arrival{grid-template-columns:1fr;gap:18px}main{max-width:680px}header{padding:10px 0}h1{font-size:22px}.cell{font-size:clamp(16px,4vw,26px)}}
@media(max-width:560px){body{font-size:15px}#board{gap:2px;padding:2px}.cell{border-radius:5px;aspect-ratio:.82}.cell i{font-size:10px}.cell em{font-size:10px}.score>div{padding:5px 7px}header{gap:6px}header a{font-size:14px;padding:6px 10px}}
`;

function layout(nonce,role,en,content,harbor=false,extraStyle=""){
  const title=harbor?(en?"Twin Harbors":"双港塔防"):(en?"Channel Race":"航道争夺战");
  const label=(en?{"":"Join",host:"Host",watch:"Live",a:"Teal",b:"Coral"}:
    {"":"入场",host:"教师主持",watch:"全班投影",a:"青帆",b:"赤帆"})[role]||
    (en?"Table "+role.slice(1)+(role[0]==="a"?" · Teal":" · Coral"):
      role.slice(1)+" 号桌 · "+(role[0]==="a"?"青港":"赤港"));
  return `<!doctype html><html lang="${en?"en":"zh-CN"}"><head><meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1"><title>${title} · ${label}</title>
  <style nonce="${nonce}">${style}${extraStyle}</style></head><body><main>
  <header><h1>${title}</h1><b>${label}</b>${role?`<a href="${pathOf("",en)}">${en?"Lobby":"入场"}</a>`:""}
  <a href="${pathOf(role,!en)}">${en?"中文":"English"}</a></header>${content}</main></body></html>`;
}

function entrance(nonce,en){
  return layout(nonce,"",en,`<section class="launch">
    <h2>${en?"Two boats. Five beacons. Three rounds.":"两艘船，五座塔，三轮定胜负。"}</h2>
    <p>${en?"Choose a team and enter its code. One device steers each boat. Everyone else can follow the race live.":"各队选一台设备掌舵，输入老师交给本队的口令。其他同学可进入投影页观战。"}</p>
    <nav><a class="a" href="${pathOf("a",en)}">◢ ${en?"Teal":"青帆入场"}</a><a class="b" href="${pathOf("b",en)}">◣ ${en?"Coral":"赤帆入场"}</a>
    <a href="${pathOf("watch",en)}">${en?"Watch live":"全班投影"}</a></nav>
    <p class="hint">${en?"Use your team code again to switch devices. The previous device will lose its seat.":"换设备时，凭原口令重新入场。上一台设备会退出这个席位。"}</p></section>`);
}

function login(nonce,role,en,harbor){
  const label=role==="host"?(en?"Host key from terminal":"教师终端中的主持口令"):(en?"Team code":"本队口令");
  return layout(nonce,role,en,`<section class="launch">
    <form method="post" autocomplete="off">
      <label for="code">${label}</label><input name="code" type="password" id="code" maxlength="24" required autofocus>
      <button class="primary">${en?"Enter":"入场"}</button>
    </form></section>`,harbor);
}

function desk(nonce,data,users){
  const {role,en,turn:id}=data;
  const team=seats.indexOf(role),t=(a,b)=>en?b:a;
  const hidden=`<input type="hidden" name="turn" value="${id}">`;
  const watch=pathOf("watch",en);
  let controls="";
  if(role==="host"){
    controls=`<a href="${watch}" target="_blank" rel="noopener">${t("打开独立投影页","Open live projection")}</a>
      <details><summary>${t("查看两队口令 · 请勿投影","Team codes · Keep private")}</summary>
      <p class="a">${t("青帆","Teal")} <code>${users.get("a").code}</code></p>
      <p class="b">${t("赤帆","Coral")} <code>${users.get("b").code}</code></p></details>
      <form method="post">${hidden}<button class="primary" name="action" value="reveal" id="reveal" disabled>${t("揭晓本轮","Reveal round")}</button></form>
      <details><summary>${t("换图开新局","Start another game")}</summary><form method="post">${hidden}
        <label>${t("海图编号","Map number")} <input type="number" required min="0" max="9999" name="seed" value="${(data.seed+1)%10000}"></label>
        <p><label><input type="checkbox" name="confirm" value="yes" required> ${t("结束本局并清空所有航线","End game and clear all routes")}</label></p>
        <button name="action" value="next">${t("开新局","New game")}</button></form></details>`;
  }else if(team>=0){
    controls=`<div id="planner" hidden>
      <p>${t("点格子规划航线。再点一个格子，就能接着走。","Choose a destination. Tap another cell to add a leg.")}</p>
      <p><label>${t("下一段算法","Next leg")} <select id="algorithm"><option value="astar">A*</option><option value="dijkstra">Dijkstra</option><option value="bfs">BFS</option></select></label></p>
      <output id="plan"></output><p id="budget" aria-live="polite"></p>
      <div class="row"><button id="back">${t("退一步","Undo")}</button><button id="clear">${t("清空","Clear")}</button></div>
      <form method="post"><input id="path" type="hidden" name="path">${hidden}
        <p><button class="primary" id="lock" name="action" value="lock"></button></p></form></div>`;
  }
  const view=`<div class="arrival"><section>
    <div class="score"><div class="a" id="teal"></div><div class="b" id="coral"></div></div>
    <div class="port"><div id="board"></div></div>
    <div class="hint">${t("水道 1　浅滩 3　逆流 5　★ 灯塔 1　▲ 礁石禁行　◢ 青帆　◣ 赤帆","Open 1 · Shoal 3 · Current 5 · ★ Beacon 1 · ▲ Reef · ◢ Teal · ◣ Coral")}</div>
  </section><aside class="side">
    <h2 id="title"></h2><div id="message" role="status"></div><p id="offline" role="alert" hidden>${t("连接中断，正在重试…","Connection lost. Retrying…")}</p>
    ${controls}<hr>
    <div id="review" hidden><div class="row"><select id="round" aria-label="${t("选择回合","Select round")}"></select>
    <button id="play">${t("播放","Play")}</button><button id="now">${t("返回现场","Live")}</button></div>
    <input id="time" type="range" min="0" aria-label="${t("时间轴","Timeline")}">
    <output id="summary"></output><output id="routes" class="hint"></output></div>
    <small>${t("每轮补 8 点，最多留 2 点。港口已得 1 分，首占水域 1 分、灯塔 5 分。先到者得分，按本轮累计耗能算到达时刻，同时到平分。","Gain 8 per round, bank up to 2. Your port starts at 1. First arrival earns 1 for water or 5 for a beacon. Compare energy spent this round. Ties split points.")}</small>
  </aside></div>
  <iframe id="clock" title="sync" hidden></iframe>
  <script nonce="${nonce}" id="snapshot" type="application/json">${JSON.stringify(data)}</script>
  <script nonce="${nonce}">${scripts}\n${monitor}\n(${browser.toString()})(JSON.parse(document.getElementById("snapshot").textContent));</script>`;
  return layout(nonce,role,en,view);
}

function browser({role,en,seed,turn,ready,history}){
  const C=Channels,M=ChannelMap,T=Territory;
  const $=id=>document.getElementById(id),t=(a,b)=>en?b:a;
  const names=[t("青帆","Teal"),t("赤帆","Coral")];
  const team=["a","b"].indexOf(role),states=[C.create({seed,mode:"duel"})];
  const records=history.map(paths=>{
    const prev=states.at(-1),{frames,spent}=C.timeline(prev,paths);
    states.push(C.step(prev,paths));
    return {paths,spent,prev,frames:[{...prev,time:0},...frames]};
  });
  const s=states.at(-1),playing=s.status==="playing";
  const active=team>=0&&playing&&ready[team]==="0";
  const max=active?s.fuel[team]:0;
  const path=active?[s.pos[team]]:[];
  let review=false,timer=null;
  const showPath=p=>p.map(T.name).join(" › ");
  $("title").textContent=t("海图 ","Map ")+seed+" · "+
    (playing?t("第 "+(s.tick+1)+" / 3 轮","Round "+(s.tick+1)+" / 3"):t("终局","Final"));
  function sync(flags){
    const locked=names.map((n,i)=>n+(flags[i]==="1"?t("已锁定"," ready"):t("选路中"," planning")));
    const released=flags==="11";
    if(role==="host")$("reveal").disabled=!released;
    $("message").textContent=playing?
      (released?t("两队就绪，等待老师揭晓。","Both ready. Waiting for the host."):locked.join(" · ")):
      s.status==="draw"?t("平分秋色","A draw"):names[s.status==="a"?0:1]+t("获胜！"," wins!");
  }
  function board(frame,fuel){
    const {pos,owners}=frame;
    const {points}=C.score({...s,owners});
    for(const i of [0,1]){
      const pointsLabel=t(" 分",points[i]===1?" pt":" pts");
      $(i?"coral":"teal").innerHTML=`<b>${names[i]}　${points[i]}${pointsLabel}</b>${T.name(pos[i])} · ${t("能量 ","Energy ")}${fuel[i]}`;
    }
    const canDraw=active&&!review;
    $("board").innerHTML=s.map.costs.map((cost,id)=>{
      const cell=T.name(id),beacon=s.goals.includes(id),owner=owners[id];
      const boat=pos[0]===id?(pos[1]===id?"◢◣":"◢"):pos[1]===id?"◣":"";
      const icon=boat||(beacon?"★":cost||"▲");
      const type=beacon?"tower":cost===5?"tide":cost===3?"shoal":cost===1?"":"rock";
      const index=canDraw?path.lastIndexOf(id):-1;
      const hint=cell+(beacon?t(" 灯塔"," beacon"):"")+(cost?t(" 耗能 "," cost ")+cost:t(" 礁石"," reef"));
      const mark=owner?["","A","B","="][owner]:"";
      return `<button type="button" data-cell="${id}" class="cell ${type} own${owner} ${index>=0?"selected":""}" aria-label="${hint}" title="${hint}" ${canDraw&&cost?"":"disabled"}>
        ${index>0?"<em>"+index+"</em>":""}${icon}<i>${cell} ${mark}</i></button>`;
    }).join("");
  }
  function draw(clipped=false){
    board(s,s.fuel);
    if(!active)return;
    const used=M.energy(s.map,path);
    $("path").value=path.join(",");
    $("plan").textContent=showPath(path);
    $("budget").textContent=t("耗能 ","Energy ")+used+" / "+max+
      (clipped?t(" · 只能到这里"," · Last reachable cell"):"");
    $("lock").textContent=used?t("锁定航线","Lock route"):t("本轮停航","Stay this round");
    $("back").disabled=$("clear").disabled=!used;
  }
  if(active){
    $("planner").hidden=false;
    $("board").onclick=event=>{
      const tile=event.target.closest("[data-cell]");
      if(!tile||review||tile.disabled)return;
      const id=Number(tile.dataset.cell),plan=M.plan(s.map,path.at(-1),id);
      let fuel=max-M.energy(s.map,path);
      for(const step of plan[$("algorithm").value].path.slice(1)){
        if(s.map.costs[step]>fuel)break;
        fuel-=s.map.costs[step];
        path.push(step);
      }
      draw(path.at(-1)!==id);
      if(event.detail===0)$("board").querySelector('[data-cell="'+id+'"]').focus();
    };
    $("back").onclick=()=>{if(path.length>1)path.pop();draw();};
    $("clear").onclick=()=>{path.length=1;draw();};
  }
  if(records.length){
    $("review").hidden=false;
    const list=$("round"),time=$("time");
    for(let i=0;i<records.length;i++)list.add(new Option(t("回看第 "+(i+1)+" 轮","Review round "+(i+1)),String(i)));
    list.value=String(records.length-1);
    const record=()=>records[Number(list.value)];
    function stop(){
      clearInterval(timer);
      timer=null;
      $("play").textContent=t("播放","Play");
    }
    function routes(){
      const {paths,spent,frames}=record();
      $("routes").textContent=paths.map((p,i)=>names[i]+" ("+spent[i]+") "+showPath(p)).join("　");
      time.max=frames.length-1;
      time.disabled=frames.length===1;
      $("play").disabled=frames.length===1;
    }
    function inspect(){
      review=true;
      if(active)$("planner").hidden=true;
      const {frames,prev,spent}=record(),frame=frames[Number(time.value)];
      board(frame,prev.fuel.map((f,i)=>f-Math.min(spent[i],frame.time)));
      $("summary").textContent=t("回放 · 已过 ","Replay · Time ")+frame.time+" / "+frames.at(-1).time;
    }
    function live(){
      stop();
      review=false;
      list.value=String(records.length-1);
      if(active)$("planner").hidden=false;
      routes();
      time.value=time.max;
      $("summary").textContent=t("上轮航线与耗能","Previous routes and energy");
      draw();
    }
    list.onchange=()=>{stop();routes();time.value=0;inspect();};
    time.oninput=()=>{stop();inspect();};
    $("now").onclick=live;
    $("play").onclick=()=>{
      if(timer){stop();return;}
      if(time.value===time.max)time.value=0;
      inspect();
      $("play").textContent=t("暂停","Pause");
      timer=setInterval(()=>{
        time.value=Number(time.value)+1;
        inspect();
        if(time.value===time.max)stop();
      },520);
    };
    live();
  }else draw();
  sync(ready);
  monitor(value=>{
    if(!/^\d+\.\d+\|[01]{2}$/.test(value))return false;
    const [next,flags]=value.split("|");
    if(next!==turn||team>=0&&flags[team]!==ready[team])location.reload();
    else sync(flags);
    return true;
  });
}

function monitor(update){
  const clock=document.getElementById("clock");
  let seen=Date.now();
  clock.onload=()=>{
    const value=clock.contentDocument?.body?.textContent||"";
    if(value&&update(value))seen=Date.now();
  };
  setInterval(()=>{
    document.getElementById("offline").hidden=Date.now()-seen<5500;
    clock.src="/clock";
  },1500);
}

async function chooseRoom(){
  const options=Object.entries(networkInterfaces()).flatMap(([name,ips])=>
    ips.filter(ip=>!ip.internal&&privateAddress(ip.address)).map(ip=>({name,address:ip.address})));
  console.log("0   仅本机试讲 / Local rehearsal");
  options.forEach(({name,address},i)=>console.log(i+1,"  ",name," · ",address));
  console.log("仅选可信教室内网，学生通过 HTTP 接入。 / LAN uses HTTP. Select only a trusted classroom network.");
  const prompt=createInterface({input:process.stdin,output:process.stdout});
  try{
    const number=(await prompt.question("选择编号，回车选 0 / Choose a number [0]  ")).trim()||"0";
    if(!/^\d+$/.test(number)||Number(number)>options.length)throw new RangeError("Invalid network choice");
    const game=(await prompt.question("1 航道争夺战 / Channel Race   2 双港塔防 / Twin Harbors  [1]  ")).trim()||"1";
    if(!/^[12]$/.test(game))throw new RangeError("Invalid game choice");
    const tables=game==="2"?Number((await prompt.question("同时开几桌 / Tables (1–12) [2]  ")).trim()||"2"):1;
    return {lan:options[Number(number)-1]?.address,game:game==="2"?"harbor":"channels",tables};
  }finally{prompt.close();}
}

if(import.meta.main){
  const {values}=parseArgs({options:{port:{type:"string",default:"8765"},lan:{type:"string"},
    menu:{type:"boolean"},open:{type:"boolean"},seed:{type:"string",default:"13"},
    game:{type:"string",default:"channels"},tables:{type:"string",default:"2"}}});
  if(!/^\d{1,5}$/.test(values.port)||!/^\d{1,4}$/.test(values.seed))
    throw new RangeError("Use --port 0..65535 and --seed 0..9999");
  const {lan,game,tables}=values.menu?await chooseRoom():{...values,tables:Number(values.tables)};
  const room=await startRoom({lan,game,tables,port:Number(values.port),seed:Number(values.seed)});
  console.log([
    game==="harbor"?"双港塔防 · Twin Harbors × "+tables:"航道争夺战 · Channel Race",
    "教师控制台 / Host    "+room.origin+"/host",
    "主持口令 / Private    "+room.teacherKey,
    "学生入场 / Teams     "+room.studentOrigin+"/",
    "全班投影 / Project   "+room.origin+"/watch",
    lan?"仅在可信的教室内网使用 / Use on a trusted classroom network":"仅限本机 / This device only",
    "结束课堂请按 Ctrl+C / Ctrl+C to stop"
  ].join("\n"));
  if(values.open&&process.platform==="win32"){
    const tab=spawn("explorer.exe",[room.origin+"/host"],{windowsHide:true,stdio:"ignore"});
    tab.on("error",()=>console.log("请打开教师控制台地址。 / Open the host URL above."));
    tab.unref();
  }
}
