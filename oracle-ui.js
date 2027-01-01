"use strict";

(()=>{
  const O=Oracle,$=id=>document.getElementById(id),put=(id,x)=>$(id).textContent=x;
  const params=new URLSearchParams(location.search);
  const mode=params.get("mode"),lab=params.get("lab"),seed=params.get("seed");
  let en=params.get("lang")==="en",s,input,pattern,advice=false,review=false,swap=false;
  const t=(a,b)=>en?b:a;
  const letter=i=>"ABCDEFGH"[i];
  const title=lab=>({
    signal:t("信号开关","Switches"),life:t("生命元胞","Cell life"),range:t("距离探测","Radar")
  })[lab];
  const modeName=m=>({
    solo:t("单人闯关","Solo"),coop:t("双人配合","Co-op"),duel:t("双人对抗","Duel"),cpu:t("挑战电脑","Vs CPU")
  })[m];
  const output=out=>s.lab==="life"?(out?t("活","Alive"):t("死","Dead")):out?t("亮","On"):t("灭","Off");
  const rule=id=>O.labs[s.lab].rules[id][Number(en)];
  const idList=mask=>O.ids(mask).map(letter).join(" · ");
  const describe=i=>{
    if(s.lab==="signal")return i.toString(2).padStart(3,"0").split("").join(" ");
    if(s.lab==="range")return "( "+i%6+" , "+Math.floor(i/6)+" )";
    return (i>=9?t("中心活","Live center"):t("中心死","Dead center"))+t("，活邻居 "," · neighbors ")+i%9;
  };
  const notes=()=>({
    signal:t("左到右三个开关，开记 1，关记 0。哪条规则决定灯亮？","Three switches, left to right. On is 1, off is 0. Which rule lights the lamp?"),
    life:t("点格子改变生死。金框是中心，只数周围八格中的活邻居。哪条规则让中心下一代存活？","Tap cells to toggle life. Count only live neighbors around the gold center. What keeps the center alive next turn?"),
    range:t("点格子移动探头。左下角是原点，向右数 x，向上数 y。怎样才亮灯？","Move the probe. Count x right and y up from the bottom left. When does the lamp light?")
  })[s.lab];
  const rules=()=>({
    solo:t("本局规则固定。三次实验内锁定它，再预测一个没试过的输入。","A fixed rule. Identify it in three tests, then predict a fresh result."),
    coop:t("一个人设计实验，另一个人判断证据是否足够。每次交换，三次机会共用。","One partner tests, the other judges the evidence. Switch roles each time. Share three tests."),
    duel:t("调查员出题，守箱人选符合全部记录的回答。三次内锁定规则并预测正确，调查员赢。","The keeper may give any reply consistent with the log. The investigator must prove a rule in three tests and predict a new result."),
    cpu:t("电脑遵守每条记录，会选择让你还需最多次实验的回答。三次内锁定规则，再做一次预测。","The CPU keeps every reply consistent and picks the hardest branch. Solve in three tests, then forecast.")
  })[s.mode];
  const roles=()=>{
    const a=swap?"B":"A",b=swap?"A":"B";
    if(s.mode==="duel")return [a+t(" 调查员"," investigator"),b+t(" 守箱人"," keeper")];
    if(s.mode!=="coop")return ["",""];
    const odd=(s.phase==="probe"?s.log.length:s.log.length-1)%2;
    return odd?["B","A"]:["A","B"];
  };
  const setInput=i=>{
    input=i;
    if(s.lab==="life")pattern=Array.from({length:9},(_,j)=>j===4?i>=9:(j>4?j-1:j)<i%9);
  };
  function start(lab,mode,seed){
    s=O.create({lab,mode,seed});
    review=false;advice=false;
    setInput(O.labs[lab].initial);
    $("seed").value=seed;
    render();
  }
  function labels(){
    document.documentElement.lang=en?"en":"zh-CN";
    $("home").href=en?"index.html?lang=en":"index.html";
    document.title=t("黑箱研究所","Black Box Lab");
    const words={title:document.title,lang:t("English","中文"),print:t("打印实验单","Print sheet"),
      reset:t("重来","Reset"),next:t("下一局","Next case"),load:t("载入","Load"),
      seedLabel:t("案号","Case"),logTitle:t("实验记录","Lab notes"),
      meter:t("已试 ","Tests ")+s.log.length+" / "+s.limit,more:t("证据不足，再试一次","Not enough evidence yet")};
    for(const [id,value] of Object.entries(words))put(id,value);
    $("modes").innerHTML=O.modes.map(m=>`<button data-mode="${m}" aria-pressed="${m===s.mode}">${modeName(m)}</button>`).join("");
    $("labs").innerHTML=Object.keys(O.labs).map(l=>`<button data-lab="${l}" aria-pressed="${l===s.lab}">${title(l)}</button>`).join("");
    put("brief",notes());
    put("mission",rules());
  }
  function panel(){
    $("pad").className=s.lab;
    const movable=s.phase==="probe"||review;
    const control=(i,on,text,label,cls="")=>`<button data-input="${i}" aria-label="${label}" aria-pressed="${on}" class="${cls}" ${movable?"":"disabled"}>${text}</button>`;
    if(s.lab==="signal"){
      const names=en?["Left","Middle","Right"]:["左","中","右"];
      $("pad").innerHTML=O.labs.signal.args(input).map((on,i)=>
        control(i,!!on,`<b>${on}</b>${names[i]}<span class="lever"></span>`,names[i]+" "+on)).join("");
    }else if(s.lab==="life"){
      $("pad").innerHTML=pattern.map((on,i)=>{
        const label=i===4?t("中心","Center"):t("邻居 ","Neighbor ")+(i>4?i:i+1);
        return control(i,on,on?"●":"○",label+" "+output(on),i===4?"core":"");
      }).join("");
    }else{
      let grid="";
      for(let y=5;y>=0;y--){
        grid+="<b>"+y+"</b>";
        for(let x=0;x<6;x++){
          const id=y*6+x;
          grid+=control(id,input===id,id===input?"◆":"·",describe(id));
        }
      }
      $("pad").innerHTML=grid+"<span></span>"+[0,1,2,3,4,5].map(i=>"<b>"+i+"</b>").join("");
    }
    let out=null;
    if(!review&&["judge","rejected","budget"].includes(s.phase))out=s.log[s.log.length-1].out;
    if(!review&&["won","missed"].includes(s.phase))out=Number(Boolean(O.split(s,s.sample)[1]));
    const ink=out===null?"#95b4bd":out?"#ffcb61":"#547481";
    const beam=out?'<path d="M93 8V23M40 30L52 42M144 30L132 42M20 75H37M147 75H164" stroke="#ffcb61" stroke-width="5" stroke-linecap="round"/>':"";
    $("scope").innerHTML=`<svg viewBox="0 0 185 145" aria-hidden="true">
       <path d="M0 73H55M125 73H185M90 118V145" stroke="#568c93" stroke-width="3" stroke-dasharray="6 4"/>
       <circle cx="92" cy="73" r="49" fill="#0d2739" stroke="#447585" stroke-width="3"/>${beam}
       <circle cx="92" cy="73" r="35" fill="${out?"#ffcb61":"#112f43"}" stroke="${ink}" stroke-width="4"/>
       <text x="92" y="86" font-size="40" text-anchor="middle" fill="${out?"#112f43":"#e2f2f6"}" font-weight="700">${out??"?"}</text>
     </svg><strong>${review?t("规则对照","Compare"):out===null?t("等待结果","Pending"):output(out)}</strong>`;
    put("probeName",t("输入　","Input　")+describe(input));
  }
  function evidence(){
    const judge=s.phase==="judge";
    const visible=judge?(s.log[s.log.length-2]?.mask??O.all):s.mask;
    const show=review?O.all:visible;
    put("choiceTitle",review?t("逐条比较输出","Compare all outputs"):judge?t("现在能确定了吗？","Can you prove it?"):
      t("候选规则 ","Rules left ")+O.ids(visible).length+" / 8");
    $("choices").innerHTML=O.ids(O.all).map(i=>{
      const live=!!(show&(1<<i));
      const failed=s.log.findIndex(record=>!(record.mask&(1<<i)));
      const reason=review?output(O.split({...s,mask:O.all},input)[1]&(1<<i)):live?"":
        t("第 "+(failed+1)+" 次排除","Out at "+(failed+1));
      return `<button data-rule="${i}" class="${live?"":"cut"}" ${judge&&live?"":"disabled"}><b>${letter(i)}</b>${rule(i)}<small>${reason}</small></button>`;
    }).join("");
    $("more").hidden=!judge;
    $("history").innerHTML=s.log.map(({input:i,out,mask},j)=>{
      const clues=judge&&j===s.log.length-1?"?":idList(mask);
      return `<div><b>${j+1}</b>　${describe(i)} → ${output(out)}<br><small>${t("仍可能 ","Possible ")}${clues}</small></div>`;
    }).join("")||t("先做一次实验，再找与观察不符的规则。","Test an input. Look for rules that contradict the observation.");
    put("par",t("每次排除与观察矛盾的规则。","Eliminate rules that contradict an observation."));
  }
  const button=(id,text,go=false,disabled=false)=>`<button data-action="${id}" ${go?'class="go"':""} ${disabled?"disabled":""}>${text}</button>`;
  function actions(){
    let heading="",message="",buttons="";
    const [a,b]=roles(),who=x=>x?x+" · ":"";
    const remaining=O.ids(s.mask);
    if(s.phase==="probe"){
      const used=s.log.some(e=>e.input===input);
      heading=who(a)+t("选输入，试黑箱","Set an input");
      buttons=button("test",t("做实验","Run test"),true,used);
      if(["solo","coop"].includes(s.mode))buttons+=button("hint",t("最佳下一问","Best next test"));
      message=used?t("这个输入已测过，换一个。","Already tested. Change the input."):
        t("改变左侧输入，再做实验。先猜猜哪种结果能排除更多规则。","Change the input and run a test. Which outcome would rule out more possibilities?");
      if(used&&s.lab==="life")message=t("只看中心生死和活邻居数，换个数量或翻转中心。","Only neighbor count and center state matter. Change one of them.");
      if(advice){
        const plan=O.best(s),groups=O.split(s,input).map(mask=>O.ids(mask).length);
        message=t(`这个输入把候选分成 ${groups[0]} 和 ${groups[1]} 条。若后续也选最佳实验，最多再做 ${plan.depth} 次（含本次）就能锁定。`,
          `This splits the rules ${groups[0]} to ${groups[1]}. With best play, at most ${plan.depth} tests remain, including this one.`);
      }
    }else if(s.phase==="defend"){
      heading=who(b)+t("选一个合法回答","Choose a valid reply");
      buttons=O.split(s,input).map((mask,out)=>button(String(out),output(out)+t(" · 留 "," · keep ")+O.ids(mask).length,true,!mask)).join("");
      message=t("可以给调查员出难题。回答必须与之前的每次实验相容。","Make the next step difficult. Each reply must fit all previous observations.");
    }else if(s.phase==="judge"){
      heading=who(s.mode==="coop"?b:a)+t("提交判断","Make a finding");
      message=t("若只剩一条可能的规则，选中它。若仍有多条可能，选「证据不足」。选错即结束。","Pick the only possible rule, or “Not enough evidence yet” if several still fit. A wrong claim ends the case.");
      buttons=button("choose",t("查看候选规则","See rules"),true);
    }else if(s.phase==="predict"){
      heading=who(a)+t("最后一关 · 预测新输入","Predict a new result");
      message=t("规则已确定。用它预测左侧新输入的结果。","You proved the rule. Apply it to the new input.");
      buttons=button("0",output(0),true)+button("1",output(1),true);
    }else{
      const win=s.phase==="won";
      heading=s.mode==="duel"?(win?a:b)+t("胜出"," wins"):win?t("破案了！","Case solved!"):t("再查一次证据","Check the evidence");
      if(win)message=t("证据唯一指向 ","Only one rule fits — ")+idList(s.mask)+t("，新预测也正确。"," — and your forecast was correct.");
      else if(s.phase==="missed")message=t("规则找对了。你预测的是","Correct rule. You predicted ")+output(s.forecast)+t("，实际是"," but observed ")+output(O.split(s,input)[1])+t("。",".");
      else if(remaining.length>1){
        const better=O.best(s).input;
        message=(s.phase==="budget"?t("实验次数用完。","No tests left. "):t("下结论太早了。","Too early. "))+idList(s.mask)+t(" 都说得通。试试输入 "," all fit. Try ")+describe(better)+t("。",".");
      }else message=t("记录已经能唯一锁定规则 ","The only rule that fits is ")+idList(s.mask)+t("。",".");
      buttons=button("new",s.mode==="duel"?t("交换角色","Swap roles"):t("下一局","Next case"),true)+button("review",review?t("退出对照","Back to result"):t("自由对照","Compare freely"));
      if(review)message=t("改变输入，比较每条规则的输出。实验记录保持原样。","Change the input to compare all rules. The original log stays intact.");
    }
    put("phase",heading);put("message",message);
    $("actions").innerHTML=buttons;
  }
  function render(){
    labels();panel();actions();evidence();
  }
  function move(id){
    if(matchMedia("(max-width:900px)").matches)$(id).scrollIntoView({block:"start"});
  }
  function progress(next){
    s=next;advice=false;
    if(s.phase==="predict")setInput(s.sample);
    if(s.phase==="probe"){
      const fresh=Array.from({length:O.labs[s.lab].size},(_,i)=>i).filter(i=>!s.log.some(e=>e.input===i));
      setInput(fresh.find(i=>O.split(s,i).every(Boolean))??fresh[0]);
    }
    render();move("labs");
  }
  $("pad").onclick=e=>{
    const node=e.target.closest("button");
    if(!node||node.disabled)return;
    const id=Number(node.dataset.input);
    if(s.lab==="signal")input^=1<<(2-id);
    else if(s.lab==="range")input=id;
    else{
      pattern[id]=!pattern[id];
      input=(pattern[4]?9:0)+pattern.filter((v,i)=>v&&i!==4).length;
    }
    advice=false;
    panel();actions();if(review)evidence();
    if(e.detail===0)$("pad").querySelector('[data-input="'+id+'"]').focus();
  };
  $("actions").onclick=e=>{
    const action=e.target.dataset.action;
    if(!action||e.target.disabled)return;
    if(action==="test")progress(O.probe(s,input));
    if(action==="choose"){
      move("hypotheses");
      $("choices").querySelector("button:enabled").focus();
    }
    if(action==="hint"){
      setInput(O.best(s).input);advice=true;panel();actions();
    }
    if(action==="0"||action==="1")progress(s.phase==="defend"?O.reply(s,Number(action)):O.predict(s,Number(action)));
    if(action==="new"){
      if(s.mode==="duel")swap=!swap;
      start(s.lab,s.mode,(s.seed+1)%10000);move("labs");
    }
    if(action==="review"){
      review=!review;
      if(!review)setInput(s.sample??s.log[s.log.length-1].input);
      render();move("labs");
    }
  };
  $("choices").onclick=e=>{
    const node=e.target.closest("button");
    if(node&&!node.disabled)progress(O.judge(s,Number(node.dataset.rule)));
  };
  $("more").onclick=()=>progress(O.judge(s,null));
  $("modes").onclick=e=>{
    if(e.target.dataset.mode&&s.mode!==e.target.dataset.mode){
      swap=false;start(s.lab,e.target.dataset.mode,s.seed);
    }
  };
  $("labs").onclick=e=>{
    if(e.target.dataset.lab&&s.lab!==e.target.dataset.lab)start(e.target.dataset.lab,s.mode,s.seed);
  };
  $("lang").onclick=()=>{en=!en;render();};
  $("setup").onsubmit=e=>{e.preventDefault();start(s.lab,s.mode,Number($("seed").value));};
  $("next").onclick=()=>start(s.lab,s.mode,(s.seed+1)%10000);
  $("reset").onclick=()=>start(s.lab,s.mode,s.seed);
  function paper(){
    const tips={
      signal:t("写三位数，例如 0 1 0。","Mark three bits, such as 0 1 0."),
      life:t("中心记活或死，活邻居数记 0 到 8。","Write live or dead for the center and a neighbor count from 0 to 8."),
      range:t("x 和 y 各取 0 到 5 的整数。","Choose integers from 0 to 5 for both x and y.")
    };
    const row=(cells,tag="td")=>"<tr>"+cells.map(cell=>"<"+tag+">"+cell+"</"+tag+">").join("")+"</tr>";
    $("paper").innerHTML=`<h2>${document.title} · ${title(s.lab)}</h2>
      <p>${notes()} ${tips[s.lab]}</p>
      <p>${t("一人当守箱人，秘密选定下面一条规则。另一人最多试三次。每报出一个输入，守箱人只说结果。调查员划去与记录矛盾的规则。","The keeper privately selects one rule. The investigator has up to three tests. For each input the keeper reports only the result. Cross out rules that contradict any test.")}</p>
      <table>${row(en?["Rule","When the result is "+output(1),"Ruled out by test"]:["编号","满足条件时输出「"+output(1)+"」","第几次排除"],"th")}
      ${O.ids(O.all).map(i=>row([letter(i),rule(i),""])).join("")}</table>
      <table class="sheet">${row(en?["Test","Input","Output","Remaining rules"]:["实验","输入","结果","仍可能的规则"],"th")}${[1,2,3].map(n=>row([n,"","",""])).join("")}</table>
      <p>${t("只剩一种解释了吗？写下结论。若仍有多种可能，设计一次能将它们区分开的实验。","Is the rule unique? Write your conclusion. If several rules remain, design a test that separates them.")}</p>
      <p>__________________________________________________</p>
      <p>${t("守箱人给出一个新输入。写下预测，核对后交换角色。","The keeper gives a fresh input. Record your prediction, check it and swap roles.")}</p>
      <p>__________________________________________________</p>
      <footer>OCC · Black Box Lab · CC BY 4.0</footer>`;
  }
  $("print").onclick=()=>window.print();
  window.addEventListener("beforeprint",paper);
  start(Object.hasOwn(O.labs,lab)?lab:"signal",O.modes.includes(mode)?mode:"solo",
    /^[0-9]{1,4}$/.test(seed)?Number(seed):13);

  if(typeof window!=="undefined")window.occIdeaSample=()=>{
    const shown=s.phase==="judge"?s.log.slice(0,-1):s.log;
    const rows=shown.map(({mask},i)=>{
      const remaining=O.ids(mask).length;
      return [O.ids(shown[i-1]?.mask??O.all).length-remaining,remaining,i+1];
    });
    if(!rows.length)rows.push([4,4,1],[3,1,2]);
    return {
      title:["哪次实验最有帮助？","Which test helped most?"],
      labels:[["本次排除","Ruled out"],["剩余规则","Rules left"],["已用次数","Tests used"]],
      example:!shown.length,
      names:rows.map((_,i)=>["第 "+(i+1)+" 次","Test "+(i+1)]),
      rows,weight:[1,0,0],alternative:[0,-1,-2]
    };
  };
})();
