"use strict";

const Logbook=(()=>{
  const format="occ-expedition-1";
  function score({id,mode,seed,answers}){
    if(typeof id!=="string"||!Object.prototype.hasOwnProperty.call(concepts,id)||!Array.isArray(answers)||answers.length!==3)throw Error("Invalid log");
    const turns=Array.from(answers,(a,i)=>Expedition.judge(id,mode,seed,i,a));
    const sum=i=>turns.reduce((n,row)=>n+row[i],0);
    return [sum(0),sum(1)];
  }
  function decode(data){
    if(data?.format!==format||!Array.isArray(data.plays)||data.plays.length>Object.keys(concepts).length*Expedition.modes.length)throw Error("Invalid file");
    const book=new Map();
    for(const {id,mode,seed,answers} of data.plays){
      const record={id,mode,seed,answers};
      score(record);
      if(book.has(id+"/"+mode))throw Error("Duplicate record");
      book.set(id+"/"+mode,record);
    }
    return book;
  }
  const encode=book=>({format,plays:[...book.values()]});
  return {score,encode,decode};
})();

(()=>{
  const $=id=>document.getElementById(id);
  const ids=Object.keys(concepts);
  const query=new URLSearchParams(location.search);
  let en=query.get("lang")==="en";
  const t=(a,b)=>en?b:a;
  const text=pair=>pair[Number(en)];
  const labels={solo:["单人闯关","Solo"],coop:["双人配合","Co-op"],duel:["双人对抗","Duel"],cpu:["挑战电脑","Vs CPU"]};
  const rules={
    solo:["三题答对两题就过关。想一想，再看提示。","Get two of three right. Try before opening the hint."],
    coop:["A 先算，B 查错再解变式。两人都对才得一星，集两星过关。","A solves, B reviews and solves a variation. Both must be right. Earn two stars."],
    duel:["同题暗答，拿到屏幕的人才看题。答对得一分，三轮总分高者胜。","Answer the same question in secret. One point per correct answer. Higher total wins."],
    cpu:["电脑报数，有真有假。采纳正确回答或写出修正值，成功得分，失误电脑得分。","The CPU offers a number. Accept it or correct it. A mistake gives the point to the CPU."]
  };
  const button=(cmd,name,cls="",attr="")=>`<button type="button" data-go="${cmd}" class="${cls}" ${attr}>${name}</button>`;
  const selected=x=>'aria-pressed="'+x+'"';
  const getId=()=>ids.includes(location.hash.slice(1))?location.hash.slice(1):"point";
  let modeChosen=Expedition.modes.includes(query.get("mode"));
  let id=getId(),mode=modeChosen?query.get("mode"):"solo";
  let seed=0,round=0,phase="answer",first=null,answers=[],book=new Map();
  const tag=()=>id+"/"+mode;
  const current=()=>Expedition.turn(id,mode,seed,round);
  const conceptName=key=>text(concepts[key]);
  function begin(next=mode){
    mode=next;phase="answer";first=null;round=0;answers=[];
    seed=((book.get(tag())?.seed??-1)+1)%100000;
    $("status").textContent="";
    redraw();
  }
  function go(key){
    if(id===key){begin();return;}
    location.hash=key;
  }
  function indexPage(){
    const matches=$("filter").value.toLowerCase().trim();
    const track=Object.entries(Expedition.tracks).map(([group,title])=>{
      const cards=ids.filter(key=>conceptDrills[key].lab===group&&[key,...title,...concepts[key].slice(0,2),...expeditionCards[key][0]].join(" ").toLowerCase().includes(matches));
      if(!cards.length)return "";
      return `<div class="line"><b>${text(title)}</b><div class="actions">${cards.map(key=>{
        const record=book.get(key+"/"+mode),passed=record&&cleared(Logbook.score(record));
        return button("topic:"+key,(passed?"✓ ":"")+conceptName(key),passed?"done":"",selected(key===id));
      }).join("")}</div></div>`;
    }).join("");
    $("list").innerHTML=track||t("没有匹配项，试试“距离”或 BFS。","No matches. Try distance or BFS.");
  }
  function cleared(score){
    return mode==="duel"?Math.max(...score)>=2:score[0]>=2;
  }
  function totals(){
    const points=answers.map((ans,i)=>Expedition.judge(id,mode,seed,i,ans));
    return [0,1].map(i=>points.reduce((n,row)=>n+row[i],0));
  }
  function record(){
    const data={id,mode,seed,answers};
    Logbook.score(data);
    book.set(tag(),data);
  }
  function board(){
    const passed=ids.filter(k=>book.has(k+"/"+mode)&&cleared(Logbook.score(book.get(k+"/"+mode)))).length;
    $("progress").innerHTML=`<span class="row"><progress max="${ids.length}" value="${passed}"></progress><small>${text(labels[mode])}　${passed} / ${ids.length}</small></span>`;
    $("tools").innerHTML=button("log",t("航海手记","Logbook"))+button("paperAll",t("整套纸卡","All cards"))+button("lang",t("English","中文"));
    const strategy=id==="dfs"?"dfs":id==="grid"?"greedy":"bfs";
    const harborMode=modeChosen?mode:"cpu";
    $("harbor").href=`harbor.html?mode=${harborMode}&lang=${en?"en":"zh"}`;
    $("island").href=`territory.html?mode=${mode}&strategy=${strategy}&seed=13&lang=${en?"en":"zh"}`;
    $("channels").href=`channels.html?mode=${mode}&lang=${en?"en":"zh"}`;
    const lab=["point","metric"].includes(id)?"range":["local","neighborhood","model"].includes(id)?"life":"signal";
    $("shipyard").href="shipyard.html"+(en?"?lang=en":"");
    $("cargo").href=`cargo.html?mode=${mode}&lang=${en?"en":"zh"}`;
    $("oracle").href=`oracle.html?mode=${mode}&lang=${en?"en":"zh"}&lab=${lab}`;
    $("tide").href=`tidal-duel.html?lang=${en?"en":"zh"}${mode==="coop"?"#coop":mode==="duel"?"#duel":""}`;
    const route=(target,name,body,call)=>{
      $(target).querySelector("div").innerHTML=`<strong>${name}</strong><p>${body}</p><b>${call}　↗</b>`;
    };
    route("harbor",t("双港塔防","Twin Harbors"),t("六波攻守。能量先给炮塔，还是留给下一支船队？试着写条规则。","Six waves. Spend energy on towers or save it for ships? Program your strategy."),text(labels[harborMode]));
    route("shipyard",t("算法工坊","Fleet Workshop"),t("给船写规则，造一张让对手输的海图。","Program a boat. Build a map that beats your rival."),t("编策略","Build"));
    route("oracle",t("黑箱研究所","Black Box Lab"),t("只能问三次，你能猜出箱子里的规则吗？","Can you crack the rule in three questions?"),t("去取证","Probe"));
    route("cargo",t("货运排序赛","Cargo Sort"),t("吊机每动一次都耗电。你能赶上开船吗？","Each lift costs energy. Can you beat the tide?"),t("去装船","Sort"));
    route("island",t("算法占岛","Island Race"),t("换个搜索顺序，能少走几步点亮灯塔？","Which search lights the beacons in fewer moves?"),t("去占岛","Play"));
    route("channels",t("航道争夺战","Channel Race"),t("绕开逆流，多走几格反而更省力吗？","Can a detour around a strong current save energy?"),t("去寻路","Navigate"));
    route("tide",t("潮汐对决","Tidal Duel"),t("用四艘船和两盏灯，守住海峡五轮。","Four ships, two lights. Can you hold out for five rounds?"),t("去开船","Sail"));
    const suffix=en?"?lang=en":"";
    $("topics").textContent=t("选一个知识点闯关","Choose a challenge");
    $("filter").placeholder=t("搜知识点或活动名","Find a topic or activity");
    $("filter").setAttribute("aria-label",$("filter").placeholder);
    $("paper").innerHTML=`<div class="row"><b>${t("不插电科学","Unplugged science")}</b><small>${conceptName(id)}</small></div>
       ${card(id)}<div class="actions">${button("paper",t("打印这张卡","Print this card"))}
       <a target="_blank" rel="noopener" href="territory.html${suffix}#compare">${t("三算法同图赛","Compare searches")}</a>
       <a target="_blank" rel="noopener" href="tidal-duel.html${suffix}#league">${t("小组联赛","Team league")}</a>
       <a target="_blank" rel="noopener" href="tidal-duel.html${suffix}#strategy">${t("编策略","Program a fleet")}</a></div>`;
    indexPage();
  }
  function card(key){
    const [title,challenge,evidence,twist]=expeditionCards[key].map(text);
    return `<h2>${title}</h2><p>${challenge}</p><h3>${t("拿什么证明","Show your evidence")}</h3><p>${evidence}</p>
      <h3>${t("请同伴改一处","A partner changes one thing")}</h3><p>${twist}</p>`;
  }
  function printCards(keys){
    $("sheets").innerHTML=keys.map(key=>`<section class="sheet"><small>OCC　${t("不插电科学","Unplugged science")}　${ids.indexOf(key)+1} / ${ids.length}　${conceptName(key)}</small>
      ${card(key)}<div class="lines"></div><div class="lines"></div></section>`).join("");
    window.print();
  }
  function exercise(){
    const {task,next,rival}=current();
    const coop=mode==="coop",duel=mode==="duel",cpu=mode==="cpu";
    const second=phase==="second";
    const q=coop&&second?next:task;
    const line=`<p class="puzzle">${text(q.text)}</p>`;
    if(phase==="pass")return `<section class="pass"><h2>${t("换手，轮到 B","Pass to player B")}</h2>
      <p>${t("A 的回答已经封存。请 A 转过身，再让 B 接手。","A’s answer is hidden. Ask A to look away and pass the screen.")}</p>${button("ready",t("我是 B，开始","B is ready"),"go")}</section>`;
    if(phase==="review"){
      const last=round===2,score=totals(),ans=answers[round],wins=Expedition.judge(id,mode,seed,round,ans);
      const correct=duel?wins[0]&&wins[1]:wins[0];
      const msg=duel?`A ${ans[0]} ${wins[0]?"✓":"×"}　B ${ans[1]} ${wins[1]?"✓":"×"}`:
        coop?`A ${ans[0]} ${ans[0]===task.value?"✓":"×"}　B ${ans[1]} ${ans[1]===next.value?"✓":"×"}`:
        (cpu?t("电脑 ","CPU ")+rival+"　":"")+t("你填了 ","Your answer ")+ans[0];
      const end=duel||cpu?(score[0]===score[1]?t("平局","Draw"):
        (duel?(score[0]>score[1]?"A":"B"):score[0]>score[1]?t("你","You"):t("电脑","CPU"))+t(" 胜"," · winner")):
        cleared(score)?t("顺利过关","Cleared"):t("再试一组","Try another set");
      return `${line}<div class="outcome ${correct?"":"miss"}" role="status"><b>${msg}</b>
        <p>${task.work}　→　${t("答案","Answer")} ${task.value}</p>${coop?`<p>${text(next.text)}</p><p>${next.work}　→　${t("答案","Answer")} ${next.value}</p>`:""}
        <p>${concepts[id][en?5:4]}</p></div>
        ${last?`<h3>${end}　${duel||cpu?score.join(" ∶ "):score[0]+" / 3"}</h3>`:""}
        <div class="actions">${last?button("retry",t("换题再来","Play again"))+button("nextTopic",t("下一知识点","Next topic"),"go"):button("next",t("下一题","Next question"),"go")}</div>`;
    }
    const hand=coop||duel;
    return `<p class="hint">${text(rules[mode])}</p>
      ${hand?`<b>${second?"B":"A"}　${t("作答","to play")}</b>`:""}
      ${coop&&second?`<div class="outcome">${text(task.text)}<br>A → ${first}　${button("revise",t("让 A 复查","Ask A to check"))}</div>`:""}
      ${line}
      ${cpu?`<div class="row"><b>${t("电脑报数","CPU says")}　${rival}</b>${button("trust",t("采纳这个数","Accept number"))}</div>`:""}
      <form class="actions" id="answer"><input type="number" id="reply" step="1" min="-999999" max="999999" required autocomplete="off" aria-label="${t("整数答案","Integer answer")}" placeholder="${cpu?t("填入修正值","Correction"):t("填一个整数","Enter an integer")}">
      <button class="go" type="submit">${hand&&!second?t("交给 B","Pass to B"):cpu?t("提交修正","Correct it"):t("核对答案","Check")}</button></form>
      <details><summary>${t("给我一点提示","Give me a hint")}</summary><p>${concepts[id][en?5:4]}　${concepts[id][2]}</p></details>`;
  }
  function draw(){
    const dots=Array.from({length:3},(_,i)=>{
      const scored=i<answers.length&&Expedition.judge(id,mode,seed,i,answers[i]).some((v,k)=>v&&(k===0||mode==="duel"));
      return `<i class="${scored?"ok":i<answers.length?"miss":""}"></i>`;
    }).join("");
    const buttons=Expedition.modes.map(k=>button("mode:"+k,text(labels[k]),"",selected(mode===k))).join("");
    const score=totals(),showBoth=mode==="duel"||mode==="cpu";
    $("task").innerHTML=`<nav>${buttons}</nav><div class="row"><h2>${conceptName(id)}</h2>
      <span class="dots">${dots}　${showBoth?score.join(" ∶ "):score[0]+" / 3"}</span></div>
      <div class="row"><small>${t("第 "+(round+1)+" 题","Question "+(round+1))} / 3</small><a href="#skills" data-go="browse">${t("换知识点","Change topic")}</a></div>${exercise()}`;
  }
  function redraw(){
    document.documentElement.lang=en?"en":"zh-CN";
    $("home").href=en?"index.html?lang=en":"index.html";
    $("title").textContent=t("知识闯关","Challenges");
    document.title=$("title").textContent+" · OCC";
    board();draw();
  }
  function respond(value){
    if(phase==="answer"&&(mode==="duel"||mode==="coop")){
      first=value;phase=mode==="duel"?"pass":"second";
    }else{
      answers.push(first===null?[value]:[first,value]);
      phase="review";first=null;
      if(round===2){record();board();}
    }
    draw();
  }
  function log(){
    const scoreLine=rec=>{
      const [a,b]=Logbook.score(rec);
      return rec.mode==="duel"||rec.mode==="cpu"?a+" ∶ "+b:a+" / 3";
    };
    const lines=[...book.values()].map(rec=>`<div class="line"><span>${conceptName(rec.id)}</span><span>${text(labels[rec.mode])}　${scoreLine(rec)}</span></div>`);
    $("task").innerHTML=`<h2>${t("航海手记","Logbook")}</h2>
     <p class="hint">${t("每种玩法保留各知识点最近一次打完的三题。关页前请保存。打开文件将用原题重新计分，替换本页记录。","The last complete set per topic and mode stays on this page. Save before leaving. Opening a file regrades it and replaces this log.")}</p>
     <div class="actions">${button("resume",t("继续","Resume"),"go")}${button("save",t("保存手记","Save log"),"",book.size?"":"disabled")}${button("open",t("打开手记","Open log"))}</div>${lines.join("")}`;
  }
  function save(){
    const url=URL.createObjectURL(new Blob([JSON.stringify(Logbook.encode(book))],{type:"application/json"}));
    const a=document.createElement("a");a.href=url;a.download="OCC-Expedition.json";a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
  }
  $("open").onchange=async e=>{
    const file=e.target.files[0];e.target.value="";if(!file)return;
    try{
      if(file.size>200000)throw Error();
      const restored=Logbook.decode(JSON.parse(await file.text()));
      if(book.size&&!window.confirm(t("用这个文件替换当前手记？","Replace the current log?")))return;
      book=restored;begin();log();
      $("status").textContent=t("已重新计分。","Scores recalculated.");
    }catch{$("status").textContent=t("手记无效，原记录已保留。","Invalid log. Records unchanged.");}
  };
  $("filter").oninput=indexPage;
  document.addEventListener("submit",e=>{
    if(e.target.id!=="answer")return;
    e.preventDefault();
    respond($("reply").valueAsNumber);
  });
  document.addEventListener("click",e=>{
    const el=e.target.closest("[data-go]");if(!el||el.disabled)return;
    const [action,key]=el.dataset.go.split(":");
    if(action==="browse"){e.preventDefault();$("filter").focus();return;}
    if(action==="topic"){$("filter").value="";go(key);$("task").scrollIntoView({block:"start"});return;}
    if(action==="mode"){modeChosen=true;if(mode!==key)begin(key);else redraw();return;}
    if(action==="paper"||action==="paperAll"){printCards(action==="paper"?[id]:ids);return;}
    if(action==="lang"){
      const pending=$("reply")?.value;
      en=!en;redraw();
      if(pending&&$("reply"))$("reply").value=pending;
      return;
    }
    if(action==="log"){log();return;}
    if(action==="save"){save();return;}
    if(action==="open"){$("open").click();return;}
    if(action==="trust"){respond(current().rival);return;}
    if(action==="nextTopic"){go(ids[(ids.indexOf(id)+1)%ids.length]);return;}
    if(action==="retry"){begin();return;}
    if(action==="ready")phase="second";
    if(action==="revise"){phase="answer";first=null;}
    if(action==="next"){round++;phase="answer";}
    draw();
  });
  window.addEventListener("hashchange",()=>{id=getId();begin();});
  begin();

  if(typeof window!=="undefined")window.occIdeaSample=()=>{
    const groups=Object.keys(Expedition.tracks);
    return {
      title:["在当前玩法下，下一组该练什么？","What should we practise next in this mode?"],
      labels:[["未尝试","Untried"],["待重试","Retry"],["已通过","Cleared"]],
      names:groups.map(key=>Expedition.tracks[key].slice()),
      rows:groups.map(key=>{
        const counts=[0,0,0];
        for(const topic of ids){
          if(conceptDrills[topic].lab!==key)continue;
          const record=book.get(topic+"/"+mode);
          counts[!record?0:cleared(Logbook.score(record))?2:1]++;
        }
        return counts;
      }),
      weight:[1,0,0],alternative:[1,3,0]
    };
  };
})();
