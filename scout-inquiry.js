"use strict";

(() => {
  const $ = id => document.getElementById(id);
  const text = (id,value) => { if ($(id).textContent!==value) $(id).textContent=value; };
  const params = new URLSearchParams(location.search);
  const labels = [...document.querySelectorAll("[data-en]")].map(el=>[el,el.textContent]);
  const sides = ["A","B"], notes = ["predict","peer","revise"];
  const maps = new Map(MouseContests.ids.map(id=>{
    const {title,size,pitch,source}=MouseContests.get(id);
    return [id,{title,size,pitch,source}];
  }));
  const version="occ-inquiry-1", capacity=20;
  const memories = {
    none:["只看顺序","No memory"], fresh:["先走新格","New first"],
    least:["先走去得少的格","Least visited"], stack:["无新格就原路退","New or retrace"]
  };
  const words = {N:"北",E:"东",S:"南",W:"西",R:"右",F:"直",L:"左",B:"后"};
  let en=params.get("lang")==="en", timer=null, focus=false, printing=false;
  let round, pair, history=[], split;
  const t = (zh,english) => en ? english : zh;
  const team = key => t(key==="A"?"甲":"乙",key);
  const dir = key => t(words[key],key);
  const label = id => maps.get(id).title[Number(en)];
  const orderName = r => [...r.order].map(dir).join(" → ");
  const describe = r => orderName(r)+" · "+memories[r.memory][Number(en)];
  const stepName = k => t("第 "+k+" 步","Step "+k);
  const survey = () => round.game==="survey";
  const limit = (runs,game) => Math.min(game==="survey"?60:Infinity,Math.max(runs.A.steps,runs.B.steps));
  const last = () => limit(pair,round.game);
  const tell = message => text("message",message);
  const empty = (id,game,A,B) => ({id,game,A,B,k:0,seen:0,predict:"",peer:"",revise:""});
  const hasWork = r => r.seen>0 || notes.some(key=>r[key]);
  const dirty = () => hasWork(round) || history.length;
  const header = r => label(r.id)+" · "+(r.game==="survey"?t("60 步探图","60 steps"):t("找终点","Goal"));
  const isFork = frame => frame.action && frame.choices.filter(c=>c.relative!=="B").length>1;

  function build(r) {
    if (!maps.has(r.id) || !["goal","survey"].includes(r.game) ||
        !notes.every(key=>typeof r[key]==="string" && r[key].length<=180) ||
        !Number.isInteger(r.k) || !Number.isInteger(r.seen) || r.k<0 || r.k>r.seen)
      throw Error("Invalid round");
    const runs = {A:ScoutRules.run(r.id,r.A),B:ScoutRules.run(r.id,r.B)};
    if (r.seen>limit(runs,r.game)) throw Error("Invalid replay");
    return runs;
  }

  // Once a rule is in a proven loop, compare the other mouse to the original lap.
  // Never add these replayed moves to the stopped mouse's score.
  function firstSplit() {
    function lap(r,k) {
      if (k<r.steps) return k;
      return r.reason==="loop" ? r.loopStart+(k-r.loopStart)%(r.steps-r.loopStart) : null;
    }
    for (let k=0;k<last();k++) {
      const A=lap(pair.A,k), B=lap(pair.B,k);
      if (A===null || B===null) break;
      if (pair.A.book.actions[A]!==pair.B.book.actions[B]) return {k,A,B};
    }
    return null;
  }

  const comparing = () => split && round.seen>split.k && round.k===split.k;
  const viewStep = key => comparing() ? split[key] : Math.min(round.k,pair[key].steps);
  const visibleLoop = r => r.reason==="loop" && round.seen>=r.steps;
  const puzzle = () => round.id==="jp22s" && round.A.order==="RFL" && round.B.order==="RFL"
    && round.A.memory==="none" && round.B.memory==="fresh" && round.k===111 && round.seen===111;

  function draw(key) {
    const r=pair[key], k=viewStep(key), f=ScoutRules.at(r,k);
    const {state:s,path,position,heading,choices}=f;
    const {size,start,goals,known,walls,visited}=s;
    ScoutMap.draw($("plot"+key),{size,start,goals,known,walls,visited,position,heading,path,
      guide:[],focus:focus && !printing,en});
    const count=visited.filter(Boolean).length;
    const turns=k===r.steps?r.turns:s.turns;
    const result=k===r.steps && !puzzle() ? {
      goal:t("到达","Goal"),loop:t("循环","Loop"),timeout:t("时间用完","Time up")
    }[r.reason] : k===60 && survey()?t("停表","Stop") : stepName(k);
    text("result"+key,result+" · "+count+t(" 格",count===1?" cell":" cells"));
    text("stat"+key,k+t(" 步",k===1?" step":" steps")+" / "+turns+t(" 转",turns===1?" turn":" turns")+" / "+s.used.toFixed(2)+" s");
    const x=position%size,y=size-1-Math.floor(position/size);
    text("here"+key,"("+x+", "+y+") "+t("朝","facing ")+dir(heading)+"　"+
      t("通路","Exits ")+choices.map(c=>dir(c.relative)).join(t("、",", ")));
    const visits=t("邻格到过几次　","Visits · ")+choices.map(c=>dir(c.relative)+" "+c.visits).join("　");
    text("visits"+key,comparing()?visits:"");
    let trace;
    if (comparing()) {
      trace=stepName(k+1)+t(" 走向"," goes ")+dir(f.action);
      if (split[key]!==round.k) trace=t("回看旧路 · ","Earlier lap · ")+trace;
    } else if (puzzle()) {
      trace=t("和第 1 步相比，什么变了？","What changed since step 1?");
    } else if (k===r.steps) {
      trace=r.reason==="loop" ? t("与第 "+r.loopStart+" 步的决策条件相同。","Same decision state as step "+r.loopStart+"."):
        r.reason==="timeout" ? t("下一步来不及走完。","No time to finish another step."):
        t("到达目标。换一张图还行吗？","Goal reached. Will it work on another maze?");
    } else if (survey() && k===60) {
      const revisits=k+1-count;
      trace=t("重复走了 "+revisits+" 步。",revisits+(revisits===1?" revisit.":" revisits."));
    } else if (!k) {
      trace=t("按鼠头朝向，依次试 ","Relative order · ")+orderName(r.rule);
    } else if (f.backtrack) {
      trace=t("没有新格，沿栈退一步。","No new neighbor. Retrace one step.");
    } else {
      trace=visits;
    }
    text("trace"+key,trace);
    return f;
  }

  function prompt(frames) {
    const {k,seen}=round;
    let title,help;
    if (puzzle()) {
      title=t("回到原地，就会一直绕圈吗？","Same place. Same future?");
      help=t("两组都回到第 1 步的位置，鼠头也都朝北。先回看第 1 步，再说说，两组下一圈还会走一样的路吗？",
        "Both face north at the same spot as step 1. Review that step. Will the next lap be identical?");
    } else if (comparing()) {
      title=t("找到第一次不同的选择","The first different choice");
      help=split.A!==split.B ?
        t("把旧路和新的一圈放在一起。哪一个邻格已经去过？再走一步，看看新选择。","Compare the earlier lap with this one. Which neighbor was visited? Take a step.") :
        t("它们看见的墙一样。把两条规则读给同伴听，哪一条让它们分开了？","Same walls. Read the rules to each other. Which instruction sent them apart?");
    } else if (k===last()) {
      const loops=sides.filter(key=>pair[key].reason==="loop" && pair[key].steps<=k);
      title=survey()?t("多走一步，就多探一格吗？","Does every step reveal a new cell?"):
        loops.length?t("你能证明它会重复吗？","How do you know it will repeat?"):t("换张图还成立吗？","Will it hold on another map?");
      help=survey()?t("探过的格子含起点。哪次回头值得？找一处证据。","Counts include the start. Which revisit was worth it?"):
        loops.length?t("回看两次到达同一格的时刻。位置、朝向，还有哪些信息会改变下一步？","Compare both visits. Besides position and heading, what else affects the choice?"):
        t("把这次的证据讲给同伴。只改一个条件，再做一次实验。","Explain the evidence to a partner. Change one condition and test again.");
    } else if (k===0) {
      title=t("先想一会儿","Take your time");
      help=t("点“下一岔口”，替两组各指一个方向。可以先画在纸上，再让电子鼠走。","Go to the next fork and point out each turn. Sketch first if you like.");
    } else if (frames.some(isFork)) {
      title=t("你会让它往哪走？","Which turn would you take?");
      help=t("站在电子鼠的位置，先找它的右边。请同伴照着规则走一步。","Face the way the mouse faces. Find its right. Ask a partner to follow the rule for one step.");
    } else {
      title=t("停下来找线索","Look for clues");
      help=t("重走旧路一定是在浪费时间吗？记下让你改变想法的一步。","Is a revisit always a waste? Note the step that changes your mind.");
    }
    text("pauseTitle",title);
    text("pauseText",help);
    $("split").disabled=!split || seen<=split.k;
    for (const key of sides) {
      const r=pair[key], b=$("loop"+key);
      b.hidden=!visibleLoop(r) || (key==="B" && visibleLoop(pair.A) && r.loopStart===pair.A.loopStart);
      if (!b.hidden) b.textContent=(puzzle()?"":team(key)+" · ")+stepName(r.loopStart);
    }
    $("back").hidden=k===seen;
    text("back",t("回到第 "+seen+" 步","Back to "+seen));
  }

  function closeup(frames) {
    const panel=$("closeup"), alt=[];
    panel.replaceChildren();
    frames.forEach((f,i)=>{
      const key=sides[i], tint=i?"#ffb67e":"#86e6da";
      const tile=svgNode("g",{transform:"translate("+(i?242:78)+" 64)"});
      panel.append(tile);
      tile.append(svgNode("rect",{x:-78,y:-64,width:156,height:128,rx:7,fill:"#163949"}));
      const font={fill:tint,"font-size":15,"font-weight":700,"text-anchor":"middle"};
      tile.append(svgNode("text",{...font,x:-60,y:-40},team(key)));
      const car=mouseBody(i?"#e57337":"#11867f");
      car.setAttribute("transform","rotate(-90)");
      tile.append(car);
      const exits=[];
      for (const [letter,x,y] of [["F",0,-43],["R",51,0],["B",0,43],["L",-51,0]]) {
        const c=f.choices.find(choice=>choice.relative===letter);
        if (!c) {
          tile.append(svgNode("path",{d:x?"M"+Math.sign(x)*24+" -17v34":"M-17 "+Math.sign(y)*24+"h34",
            stroke:"#fffdf0","stroke-width":4,"stroke-linecap":"round"}));
          continue;
        }
        const picked=comparing() && c.dir===f.action;
        tile.append(svgNode("rect",{x:x-22,y:y-15,width:44,height:30,rx:5,
          fill:picked?tint:"#214a58",stroke:tint,"stroke-width":picked?2:1}));
        const name=dir(letter)+" "+c.visits;
        tile.append(svgNode("text",{...font,x,y:y+5,fill:picked?"#102f40":"#fffdf0"},name));
        exits.push(name);
      }
      alt.push(team(key)+" "+exits.join(", "));
    });
    panel.setAttribute("aria-label",t("邻格访问次数　","Neighbor visits · ")+alt.join(" / "));
  }

  function render() {
    const {k,seen}=round;
    const frames=sides.map(draw);
    prompt(frames);
    closeup(frames);
    text("meter",stepName(k));
    text("time",survey()?t("上限 60 步","60 max"):maps.get(round.id).size+" × "+maps.get(round.id).size);
    $("seek").max=seen;
    $("seek").value=k;
    $("seek").disabled=!seen;
    $("origin").disabled=$("prev").disabled=!k;
    $("play").disabled=$("step").disabled=$("fork").disabled=$("end").disabled=k===last();
    text("play",timer!==null?t("暂停","Pause"):t("一起走","Play"));
    $("focus").setAttribute("aria-pressed",String(focus));
    $("again").disabled=!hasWork(round);
  }

  function archive() {
    const list=$("records");
    list.replaceChildren();
    $("rounds").hidden=!history.length;
    text("archiveTip",t("改规则、换图或换玩法会保留已有进度。可保存最近 "+capacity+" 轮。","Changing a setting keeps earlier work. Save up to "+capacity+" rounds."));
    history.forEach((r,i)=>{
      const row=list.insertRow();
      for (const value of [header(r),describe(r.A),describe(r.B),r.predict || "—"]) row.insertCell().textContent=value;
      const button=document.createElement("button");
      button.textContent=stepName(r.k);
      button.onclick=()=>{
        history.splice(i,1);
        change(r);
        $("lead").scrollIntoView({block:"start"});
      };
      row.insertCell().append(button);
    });
  }

  function language() {
    document.documentElement.lang=t("zh-CN","en");
    document.title=t("电子鼠 · 两种走法","Micromouse · Two rules")+" | OCC";
    for (const [el,zh] of labels) el.textContent=t(zh,el.dataset.en);
    const right=sides.some(key=>round[key].order==="RFL" && round[key].memory==="none");
    text("question",survey()?t("最多走 60 步，谁能探到更多格子？","Who can explore more cells in 60 steps?"):
      right?t("沿着右墙走，一定能到终点吗？","Will following the right wall always work?"):
      t("按各自的规则走，哪组能找到终点？","Which rule will lead to the goal?"));
    const map=maps.get(round.id);
    text("source",map.source[Number(en)]+"　/　"+Math.round(map.pitch*100)+" cm");
    text("lang",t("English","中文"));
    text("theme",document.documentElement.classList.contains("dark")?t("亮屏","Light"):t("暗屏","Dark"));
    $("scout").href="scout.html?manual=1&track="+round.id+t("","&lang=en");
    $("same").href="scout-inquiry.html?case=return"+t("","&lang=en");
    $("predict").placeholder=t("我猜……因为……也可以写下自己的问题。","I think … because … Or ask your own question.");
    $("peer").placeholder=t("你说的第几步？如果换成……呢？","Which step do you mean? What if …?");
    $("revise").placeholder=t("从第……步看出……下次只改……","At step … I noticed … Next time I will change …");
    for (const [key,name] of Object.entries({track:t("比赛地图","Maze"),game:t("玩法","Challenge"),
      speed:t("播放倍速","Playback speed"),seek:t("回看走过的路","Review observed steps")}))
      $(key).setAttribute("aria-label",name);
    $("track").replaceChildren(...MouseContests.ids.map(id=>{
      const option=document.createElement("option");
      option.value=id;
      option.textContent=label(id);
      return option;
    }));
    $("track").value=round.id;
    $("game").value=round.game;
    for (const key of sides) {
      $("order"+key).setAttribute("aria-label",team(key)+t("组方向顺序"," direction order"));
      $("memory"+key).setAttribute("aria-label",team(key)+t("组记忆规则"," memory"));
      $("order"+key).value=round[key].order;
      $("memory"+key).value=round[key].memory;
      text("rule"+key,describe(round[key]));
    }
    archive();
    render();
  }

  function stop() {
    if (timer!==null) clearInterval(timer);
    timer=null;
  }
  function change(next,runs=build(next),older) {
    stop();
    tell("");
    if (older) history=older;
    else if (round && hasWork(round)) {
      history.unshift(round);
      if (history.length===capacity) {
        history.pop();
        tell(t("保留了最近 "+capacity+" 轮。","Kept the latest "+capacity+" rounds."));
      }
    }
    round=next;
    pair=runs;
    split=firstSplit();
    for (const key of notes) $(key).value=round[key];
    language();
  }

  function restart() {
    const rule=key=>({order:$("order"+key).value,memory:$("memory"+key).value});
    const next=empty($("track").value,$("game").value,rule("A"),rule("B"));
    if (!round.seen && !round.peer && !round.revise && this!==$("again")) {
      next.predict=round.predict;
      change(next,build(next),history);
    } else change(next);
  }
  function advance(k,play=false) {
    if (!play || k>=last()) stop();
    round.k=Math.max(0,Math.min(k,last()));
    round.seen=Math.max(round.seen,round.k);
    render();
  }
  function pause() {
    if (timer!==null) {stop();render();}
  }
  $("play").onclick=()=>{
    if (timer!==null) return pause();
    timer=setInterval(()=>advance(round.k+Number($("speed").value),true),125);
    render();
  };
  $("fork").onclick=()=>{
    let k=round.k+1;
    while (k<last() && !sides.some(key=>{
      const r=pair[key];
      return k===r.steps || (k<r.steps && isFork(ScoutRules.at(r,k)));
    })) k++;
    advance(k);
  };
  $("origin").onclick=()=>advance(0);
  $("prev").onclick=()=>advance(round.k-1);
  $("step").onclick=()=>advance(round.k+1);
  $("end").onclick=()=>advance(last());
  $("split").onclick=()=>advance(split.k);
  $("back").onclick=()=>advance(round.seen);
  $("seek").oninput=()=>advance(Number($("seek").value));
  for (const key of sides) {
    $("loop"+key).onclick=()=>advance(pair[key].loopStart);
    $("order"+key).onchange=$("memory"+key).onchange=restart;
  }
  $("track").onchange=$("game").onchange=$("again").onclick=restart;
  for (const key of notes) {
    $(key).onfocus=pause;
    $(key).oninput=()=>{round[key]=$(key).value;$("again").disabled=!hasWork(round);};
  }
  $("focus").onclick=()=>{focus=!focus;render();};
  $("theme").onclick=()=>{document.documentElement.classList.toggle("dark");language();};
  $("lang").onclick=()=>{en=!en;tell("");language();};
  $("save").onclick=()=>{
    pause();
    const data=JSON.stringify({version,round,history});
    const a=document.createElement("a");
    a.href=URL.createObjectURL(new Blob([data],{type:"application/json"}));
    a.download="occ-inquiry-"+round.id+".json";
    a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),1000);
    tell(t("已保存规则、回看位置和讨论记录。","Rules, replay positions and notes saved."));
  };
  $("open").onclick=()=>{pause();$("file").click();};
  $("file").onchange=async()=>{
    const file=$("file").files[0];
    $("file").value="";
    if (!file) return;
    try {
      if (file.size>131072) throw Error("Record too large");
      const data=JSON.parse(await file.text());
      if (data?.version!==version || !Array.isArray(data.history) || data.history.length>=capacity)
        throw Error("Invalid notebook");
      const clean=r=>{
        const {id,game,A,B,k,seen,predict,peer,revise}=r;
        return {id,game,A,B,k,seen,predict,peer,revise};
      };
      const previous=data.history.map(clean), next=clean(data.round);
      previous.forEach(build);
      const runs=build(next);
      if (dirty() && !window.confirm(t("用读取的实验替换当前各轮记录？","Replace your rounds with this notebook?"))) return;
      change(next,runs,previous);
      tell(t("已按两组规则重新走过赛图。","Replayed from the rules."));
    } catch {
      tell(t("文件无效。保留了原来的实验。","Invalid file. Your rounds are unchanged."));
    }
  };
  $("print").onclick=()=>window.print();
  window.onbeforeprint=()=>{
    stop();
    printing=true;
    text("printTrack",header(round));
    for (const key of notes) text("print"+key[0].toUpperCase()+key.slice(1),round[key]);
    render();
  };
  window.onafterprint=()=>{printing=false;render();};
  document.addEventListener("visibilitychange",()=>{if (document.hidden) pause();});
  window.addEventListener("pagehide",pause);
  document.onkeydown=e=>{
    if (e.metaKey || e.ctrlKey || e.altKey || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    const key=e.key==="PageDown"?"step":e.key==="PageUp"?"prev":
      e.key===" " && e.target.tagName!=="BUTTON" && !e.repeat?"play":null;
    if (key) {e.preventDefault();$(key).click();}
  };

  $("speed").value="1";
  const right={order:"RFL",memory:"none"};
  if (params.get("case")==="return") {
    const start=empty("jp22s","goal",right,{order:"RFL",memory:"fresh"});
    start.k=start.seen=111;
    change(start);
  } else {
    const id=params.get("track");
    change(empty(maps.has(id)?id:"jp22c","goal",right,{order:"LFR",memory:"none"}));
  }
})();
