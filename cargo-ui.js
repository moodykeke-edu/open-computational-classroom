"use strict";

(()=>{
  const G=Cargo,$=id=>document.getElementById(id),put=(id,value)=>$(id).textContent=value;
  const params=new URLSearchParams(location.search);
  const t=(zh,english)=>en?english:zh;
  let en=params.get("lang")==="en",game,table,moves,first,selected,marked,locked,study,timer,tip;
  const names=()=>({
    solo:t("单人闯关","Solo"),coop:t("双人配合","Co-op"),duel:t("双人对抗","Duel"),cpu:t("挑战电脑","Vs CPU"),
    bubble:t("冒泡","Bubble"),insertion:t("插入","Insertion"),cocktail:t("鸡尾酒","Cocktail"),optimal:t("动态规划","Optimal"),
    me:game.mode==="duel"?"B":game.mode==="coop"?"A + B":t("我的班次","My run"),a:"A"
  });
  const levelNames=()=>en?["Day shift","Rush hour","Last ferry"]:["日班","赶潮","末班船"];
  const gapText=i=>(i+1)+" ↔ "+(i+2);
  const vector=row=>row.join(" ");
  const race=()=>game.mode==="cpu"||game.mode==="duel";
  const current=()=>G.trial(game,moves);
  const other=()=>game.mode==="cpu"?table.find(r=>r.cpu):first;
  const follow=()=>{
    if(matchMedia("(max-width:920px)").matches)$("game").scrollIntoView({block:"start"});
  };
  function resetPair(){
    const {state}=current();
    selected=state.row.findIndex((v,i)=>G.gap(state.row,i));
    marked=-1;
    locked=false;
    tip=false;
  }
  function stop(){
    clearInterval(timer);
    timer=null;
  }
  function begin(setup){
    stop();study=null;first=null;
    game=G.create(setup);
    const rival=game.mode==="cpu"?G.rival(game).key:null;
    table=G.algorithms.map(key=>({key,...G.auto(game,key),cpu:key===rival}));
    moves=[];
    $("seed").value=game.seed;
    resetPair();
    render();
  }
  function labels(){
    document.documentElement.lang=en?"en":"zh-CN";
    $("home").href=en?"index.html?lang=en":"index.html";
    document.title=t("货运排序赛","Cargo Sort");
    const words={title:document.title,print:t("打印货单","Print sheet"),lang:t("English","中文"),
      levelText:t("班次","Shift"),seedText:t("货单","Load"),load:t("载入","Go"),next:t("下一单","Next"),
      compareTitle:t("同一批货，谁跑得省？","Same load, different routes"),all:t("同步演示","Race all"),
      reset:t("重来","Reset"),hint:t("提示一步","Hint"),undo:locked?t("重选货箱","Reselect"):t("撤回","Undo"),
      how:t("怎么计时、耗能和分胜负？","How do time, energy and scoring work?"),
      advance:t("单步","Step"),close:t("返回","Back")};
    for(const [id,label] of Object.entries(words))put(id,label);
    $("level").innerHTML=levelNames().map((label,j)=>'<option value="'+(j+1)+'">'+label+'</option>').join("");
    $("level").value=game.level;
    $("modes").innerHTML=G.modes.map(mode=>'<button data-mode="'+mode+'" aria-pressed="'+(mode===game.mode)+'">'+names()[mode]+'</button>').join("");
    $("rules").innerHTML=rules().map(line=>"<p>"+line+"</p>").join("");
  }
  function rules(){
    return [
      t("把六个箱子从左到右排成 1 到 6。每次只能交换相邻且左大右小的两个箱子。每换一次，逆序对就少一对。","Sort the crates from 1 to 6. Swap adjacent crates only when the left number is larger. Each swap removes exactly one inversion."),
      t("吊机从 1、2 号位之间出发，交换后留在新位置。每横移一格用 1 拍、耗 1 点。交换用 1 拍，耗能是两箱数字之和。","Start between slots 1 and 2. The hook stays at the last swap. Each slot of travel takes 1 tick and 1 energy. Each swap takes 1 tick and costs the sum of the two labels."),
      t("快吊额外耗 3 点，省去全部横移时间，横移能量照付。时钟只算机器工作，不限思考时间。","Boost costs 3 extra to remove the travel time. You still pay the travel energy. Only machine time counts. Take your time to think."),
      t("超时、超能都可以继续排完。两项都达标得一星，距离最省能方案不超过 3 点得两星，追平最省能耗得三星。","Finish even if you go over. Meet both limits for one star. Get within 3 energy of the best on-time plan for two, or match it for three."),
      t("对抗先比超限总量，超时一拍或多耗一点各计一。相同再比耗能、用时，越少越好。末班船电脑用动态规划，能打平就达到了最优。","In a race, minimize total overruns. Each excess tick or energy unit counts one. Break ties by less energy, then fewer ticks. The last ferry CPU uses an optimal plan. A draw is a perfect result."),
      t("算法表只记录真实换箱动作。固定交换顺序后，优先把快吊用在最长的横移上，直到按时完成。","The table counts physical swaps. For each fixed swap order, the longest trips get a boost first, stopping when the deadline is met.")
    ];
  }
  const paints=[["#229d9b","#0a6565"],["#da653d","#913a1f"],["#3175a6","#174672"],["#f5aa30","#965811"],["#8b659e","#523564"],["#138575","#075448"]];
  function draw(frame,focus,active){
    const {crane,row}=frame;
    put("hook",gapText(crane));
    $("crane").style.transform="translateX("+(12.6+(crane+1)*135.8)+"px)";
    const deck=$("freight"),old=[...deck.children];
    const before=new Map(old.map(el=>[el.dataset.id,el.getBoundingClientRect().left]));
    if(!old.length){
      for(let i=0;i<G.size;i++){
        const button=document.createElement("button");
        button.dataset.slot=i;
        deck.append(button);
      }
    }
    for(const [i,box] of Array.from(deck.children).entries()){
      const id=row[i],[paint,metal]=paints[id-1];
      box.className="box"+(focus>=0&&(focus===i||focus+1===i)?" on":"")+(active&&marked===i?" sel":"");
      box.style.setProperty("--paint",paint);
      box.style.setProperty("--metal",metal);
      box.style.height=(43+id*9)+"%";
      box.disabled=!active;
      box.setAttribute("aria-label",t("位置 "+(i+1)+"，货箱 "+id,"Slot "+(i+1)+", crate "+id));
      box.setAttribute("aria-pressed",String(active&&marked===i));
      if(box.dataset.id!==String(id)){
        box.dataset.id=id;
        box.innerHTML="<b>"+id+"</b>";
        if(before.has(String(id))&&!matchMedia("(prefers-reduced-motion: reduce)").matches){
          const dx=before.get(String(id))-box.getBoundingClientRect().left;
          box.animate([{transform:"translateX("+dx+"px)"},{transform:"translate("+(dx/2)+"px,"+(dx>0?-18:4)+"px)"},{transform:"none"}],{duration:315,easing:"ease-in-out"});
        }
      }
    }
    $("gaps").innerHTML=row.slice(1).map((_,i)=>'<button data-pair="'+i+'" aria-pressed="'+(i===focus)+'" '+(active&&G.gap(row,i)?"":"disabled")+'>'+gapText(i)+'</button>').join("");
    put("remaining",t("逆序对 ","Inversions ")+frame.remaining);
    $("resources").innerHTML=[[t("耗能","Energy"),frame.energy,game.budget],[t("用时 · 拍","Time · ticks"),frame.ticks,game.deadline]].map(([label,n,limit])=>
      '<div class="'+(n>limit?"bad":"")+'"><small>'+label+'</small><strong>'+n+' / '+limit+'</strong><progress aria-label="'+label+'" value="'+Math.min(n,limit)+'" max="'+limit+'"></progress></div>').join("");
  }
  function pairPanel(frame){
    const i=selected,a=frame.row[i],b=frame.row[i+1],cost=G.quote(frame,i);
    const partner=game.mode==="coop",actor=frame.moves%2?"B":"A",mate=actor==="A"?"B":"A";
    const title=partner?(locked?mate+t(" 号选速度"," picks speed"):actor+t(" 号选箱"," picks crates")):
      game.mode==="duel"?(first?"B":"A")+t(" 号操作"," at work"):names()[game.mode];
    put("shift",title+" · "+t("第 "+(frame.moves+1)+" 吊","Lift "+(frame.moves+1)));
    put("mission",t("把货箱从 1 排到 6","Sort the crates from 1 to 6"));
    put("brief",partner?t("一人选相邻箱，另一人定速度。每吊一次交换分工。","One picks the pair, the other sets the speed. Swap roles after each lift."):
      game.mode==="duel"?t("两人分开操作同一张货单。先比超限多少，再比耗能和时间。","Take separate turns with the same load. Minimize overruns, then energy and time."):
      game.mode==="cpu"?t("电脑用","CPU uses ")+names()[other().key]+t("。超限少者胜，再比耗能和用时。",". Minimize overruns, then energy and time."):
        t("只能交换左大右小的相邻箱。在能量和时间上限内排好就能离港。","Swap neighbours if the left label is larger. Stay on time and within budget."));
    put("selected",t("选中 ","Selected ")+gapText(i)+t(" 号位"," slots")+" · "+a+" + "+b);
    put("estimate",t("吊机横移 "+cost.distance+" 格。换箱耗 "+cost.load+" 点。","Travel "+cost.distance+(cost.distance===1?" slot.":" slots.")+" The swap alone costs "+cost.load+"."));
    function action(fast){
      const unavailable=fast&&!cost.distance;
      const price=unavailable?null:G.quote(frame,i,fast);
      const label=fast?t("快吊","Boost"):t("普通吊","Lift");
      const desc=price?t(price.energy+" 点 · "+price.ticks+" 拍",price.energy+" energy · "+price.ticks+(price.ticks===1?" tick":" ticks")):t("无需横移","No travel");
      return '<button data-lift="'+(fast?"fast":"normal")+'" class="'+(fast?"boost":"primary")+'" '+(unavailable?"disabled":"")+'>'+label+"<span>"+desc+"</span></button>";
    }
    $("costs").innerHTML=partner&&!locked?'<button class="primary" data-lift="lock" style="grid-column:1/-1">'+t("选好了，交给 "+mate+" 号","Confirm and pass to "+mate)+'</button>':action(false)+action(true);
    put("cue",locked?t("已锁定这对货箱。快吊多花 3 点，省去横移时间。","Pair locked. Boost costs 3 extra and saves all travel time."):
      marked>=0?t("再点旁边的箱子组成左大右小的一对。也可以直接点下方箭头。","Pick a neighbour to make a descending pair, or tap an arrow below."):
        t("点亮着的箭头选相邻箱。吊机停在上次交换的位置，横移越远越费能。","Tap a lit arrow to pick a pair. The hook stays at its last swap. Longer trips cost more."));
    if(tip){
      const plan=G.best(frame,game.deadline);
      put("feedback",!plan||frame.energy+plan.energy>game.budget?t("剩余预算不够，试着撤回一步。","The limits are out of reach. Undo a move."):
        t("试试 "+gapText(plan.moves[0].i)+" 号位，","Try "+gapText(plan.moves[0].i)+" with ")+(plan.moves[0].boost?t("使用快吊。","a boost."):t("使用普通吊。","a regular lift.")));
    }else if(frame.energy>game.budget||frame.ticks>game.deadline){
      put("feedback",t("已经超限。可继续排完复盘，或撤回一步。","Over budget. Finish for a review or undo a move."));
    }else if(!cost.distance){
      put("feedback",t("吊机正好在这对箱子中间。点普通吊，直接交换。","The hook is already here. Press Lift to swap."));
    }else{
      put("feedback",t("多花 3 点快吊能省 "+cost.distance+" 拍。现在值得吗？","Boost saves "+cost.distance+" ticks for 3 extra energy. Is it worth it?"));
    }
  }
  function results(run){
    const {state,won,stars}=run,opponent=other();
    const evaluation=race()?G.rank(run,opponent):0;
    const winner=evaluation===0?t("平局","Draw"):game.mode==="duel"?(evaluation<0?"B":"A")+t(" 号获胜"," wins"):
      evaluation<0?t("你赢了！","You win!"):t("电脑获胜","CPU wins");
    put("shift",t("货箱全部归位","All crates sorted"));
    put("cue",t("试着用另一种交换顺序完成同一张货单。哪些横移可以省下来？","Try another swap order. Which trips can you cut?"));
    put("mission",race()?winner:won?"★".repeat(stars)+t(" 准时离港"," On time"):t("错过船期或超出预算","Limits exceeded"));
    put("brief",t("按时完成的最低耗能是 "+game.optimal.energy+" 点。","The lowest on-time energy cost is "+game.optimal.energy+"."));
    const summary=(team,entry)=>team+t(" 耗 "+entry.state.energy+" 点，用 "+entry.state.ticks+" 拍，超限 "+entry.over," · "+entry.state.energy+" energy · "+entry.state.ticks+" ticks · over by "+entry.over);
    $("score").innerHTML=summary(names().me,run)+(race()?"<br>"+summary(game.mode==="cpu"?t("电脑","CPU"):"A",opponent):"");
    put("feedback",t("起初有 "+state.moves+" 对逆序，实际交换 "+state.moves+" 次。点下表的回放对照吊机走法。","Started with "+state.moves+" inversions. Made "+state.moves+" swaps. Replay the routes below to see where they differ."));
  }
  function comparison(run){
    const rows=table.slice();
    if(run.complete){
      if(first)rows.push({key:"a",...first});
      rows.push({key:"me",...run,moves});
    }
    const simultaneous=study?.all;
    $("head").innerHTML="<tr>"+(en?["Plan",simultaneous?"Crates":"Swaps","Energy","Ticks","Play"]:["方案",simultaneous?"货箱":"交换","耗能","拍数","逐步"]).map(v=>"<th>"+v+"</th>").join("")+"</tr>";
    $("algos").innerHTML=rows.map((item,index)=>{
      const {key,cpu}=item;
      const state=simultaneous?item.frames[study.k]:item.state;
      return '<tr class="'+(study?.item.key===key?"active":"")+'"><td>'+names()[key]+(cpu?" · CPU":"")+'</td><td>'+
        (simultaneous?state.row.join(""):state.moves)+'</td><td>'+state.energy+'</td><td>'+state.ticks+'</td><td><button data-index="'+index+'" aria-label="'+t("回放 ","Replay ")+names()[key]+'">'+t("回放","Play")+'</button></td></tr>';
    }).join("");
    put("question",t("同一批箱子的逆序对数固定。交换次数一样，为什么能耗有时不同？","Each inversion takes one swap. If every plan makes the same number of swaps, why can energy use differ?"));
    $("algos").onclick=e=>{
      const id=e.target.dataset.index;
      if(id!==undefined)review(rows[Number(id)]);
    };
    $("all").onclick=()=>review(rows[0],true);
  }
  function playback(){
    const {item,k,all}=study;
    const max=item.moves.length;
    const story={
      bubble:t("从左向右扫，把较大的箱子一路送到右侧。","Sweep from left to right to carry larger labels to the right."),
      insertion:t("从左到右取下一个箱子，向左换进排好的一段。","Take the next crate and swap left into the sorted prefix."),
      cocktail:t("先向右送大箱，再反向接回小箱，来回往返。","Sweep right to move large labels, then left to bring back smaller ones."),
      optimal:t("比较可行的换箱次序和快吊时机，保留限时内最省能的一条。","Compare legal swaps and boosts, retaining a least-energy on-time route.")
    };
    put("mission",all?t("四种算法同步走","Four plans side by side"):names()[item.key]);
    put("brief",all?t("大图显示冒泡，下面的表格同时显示每个方案。","The crane shows bubble sort. The table updates every plan in sync."):
      story[item.key]||t("回看实际操作。","Review the actual moves."));
    put("shift",t("回放 · ","Replay · ")+names()[item.key]);
    put("reviewTitle",all?t("同步回放","Side by side"):names()[item.key]);
    put("stepNumber",k+" / "+max);
    $("scrub").max=max;
    $("scrub").value=k;
    $("scrub").setAttribute("aria-label",t("第几吊","Lift number"));
    put("play",timer?t("暂停","Pause"):max===k?t("重播","Again"):t("播放","Play"));
    $("advance").disabled=k===max;
    const move=item.moves[k-1];
    const previous=item.frames[Math.max(0,k-1)];
    const cost=k?G.quote(previous,move.i,move.boost):null;
    put("cue",k?t("交换前 ","Before ")+vector(previous.row)+"　"+gapText(move.i)+(move.boost?t(" 快吊"," · Boost"):t(" 普通吊"," · Lift")):
      t("所有方案都从同一位置、同一排货箱出发。","Same starting hook and same crates for every plan."));
    put("feedback",k?t("这次横移 "+cost.distance+" 格，换箱耗 "+cost.load+" 点，共 "+cost.energy+" 点，用 "+cost.ticks+" 拍。",
      "This lift travelled "+cost.distance+" slots. Load "+cost.load+", total "+cost.energy+" energy in "+cost.ticks+" ticks."):
      t("试着预测第一次交换，再点单步。","Predict the first swap, then press Step."));
  }
  function render(){
    labels();
    const run=current();
    const active=!study&&!run.complete;
    const move=study?.item.moves[study.k-1];
    const frame=study?study.item.frames[study.k]:run.state;
    draw(frame,study?(move?.i??-1):selected,active&&!locked);
    $("selectPair").hidden=!active;
    $("steps").hidden=!study;
    $("buttons").hidden=!!study;
    $("score").hidden=!!study||active;
    $("hint").hidden=race()||!active||locked;
    $("undo").disabled=(!moves.length&&!locked)||race()&&run.complete;
    $("compare").hidden=race()&&!run.complete;
    if(study)playback();
    else if(active)pairPanel(frame);
    else results(run);
    if(!$("compare").hidden)comparison(run);
  }
  function advance(){
    if(study.k<study.item.moves.length)study.k++;
    if(study.k===study.item.moves.length)stop();
    render();
  }
  function play(){
    if(timer)stop();
    else{
      if(study.k===study.item.moves.length)study.k=0;
      timer=setInterval(advance,820);
    }
    render();
  }
  function review(item,all=false){
    stop();
    study={item,k:0,all};
    play();
    if(all&&matchMedia("(max-width:920px)").matches)$("steps").scrollIntoView();
    else follow();
  }
  function choose(i){
    selected=i;
    marked=-1;tip=false;
    render();
  }
  $("freight").onclick=e=>{
    const el=e.target.closest("[data-slot]");
    if(!el||el.disabled)return;
    const i=Number(el.dataset.slot),row=current().state.row;
    if(marked>=0&&Math.abs(i-marked)===1&&G.gap(row,Math.min(i,marked))){
      choose(Math.min(i,marked));return;
    }
    const match=G.gap(row,i)?i:G.gap(row,i-1)?i-1:-1;
    if(match<0){
      put("cue",t("这个箱子与相邻箱的次序都正确。试试亮着的箭头。","This crate is in order with its neighbours. Try a lit arrow."));
      return;
    }
    selected=match;
    tip=false;
    marked=marked===i?-1:i;
    render();
  };
  $("gaps").onclick=e=>{if(e.target.dataset.pair!==undefined)choose(Number(e.target.dataset.pair));};
  $("costs").onclick=e=>{
    const button=e.target.closest("[data-lift]");
    if(!button||button.disabled)return;
    const action=button.dataset.lift;
    if(action==="lock"){locked=true;marked=-1;render();return;}
    moves.push({i:selected,boost:action==="fast"});
    const run=current();
    const pass=game.mode==="duel"&&!first&&run.complete;
    if(pass){
      first={...run,moves};
      moves=[];
      put("passTitle",t("交给 B 号","Pass to B"));
      put("passText",t("A 号的操作已封存。请转身，B 号从同一批货箱开始。","A’s run is sealed. Please look away. B gets the same starting crates."));
      put("handoff",t("开始装货","Start loading"));
      $("pass").showModal();
    }
    resetPair();
    render();
    if(run.complete&&!pass)follow();
  };
  $("pass").oncancel=e=>e.preventDefault();
  $("handoff").onclick=()=>{$("pass").close();follow();};
  $("hint").onclick=()=>{tip=true;render();};
  $("undo").onclick=()=>{
    if(locked){locked=false;render();return;}
    const old=moves.pop();
    resetPair();
    if(old)selected=old.i;
    render();
  };
  $("reset").onclick=()=>begin(game);
  $("modes").onclick=e=>{
    const mode=e.target.dataset.mode;
    if(mode&&mode!==game.mode)begin({...game,mode});
  };
  $("level").onchange=()=>begin({...game,level:Number($("level").value)});
  $("setup").onsubmit=e=>{e.preventDefault();begin({...game,seed:Number($("seed").value)});};
  $("next").onclick=()=>begin({...game,seed:(game.seed+1)%10000});
  $("lang").onclick=()=>{en=!en;render();};
  $("play").onclick=play;
  $("advance").onclick=()=>{stop();advance();};
  $("close").onclick=()=>{stop();study=null;render();};
  $("scrub").oninput=()=>{stop();study.k=Number($("scrub").value);render();};
  function paper(){
    const tr=(cells,tag)=>"<tr>"+cells.map(value=>"<"+tag+">"+value+"</"+tag+">").join("")+"</tr>";
    const labels=en?["Lift","New order","Slots","Travel","Boost","Energy","Ticks"]:["吊次","换箱后顺序","位置","横移","快吊","累计能耗","累计拍数"];
    $("paper").innerHTML="<h2>"+document.title+" · "+levelNames()[game.level-1]+" · "+game.seed+"</h2><p>"+
      t("能量上限 "+game.budget+" 点，时限 "+game.deadline+" 拍。用硬币标出吊机位置。",
        "Budget "+game.budget+" energy. Deadline "+game.deadline+" ticks. Use a coin to mark the hook.")+
      "</p>"+rules().slice(0,3).map(v=>"<p>"+v+"</p>").join("")+"<h3>"+t("原始货单","Starting order")+"</h3><table class='pieces'>"+
      tr(game.row,"td")+"</table><h3>"+t("小组记录","Team log")+"</h3><p>"+
      t("一人移动货箱，一人算时间，一人算能量。另一组用相同货单比试，先比超限总量，再比能耗和时间。",
        "One person swaps, one times, one tallies energy. Race another team on the same load. Minimize total overruns, then energy and ticks.")+
      "</p><table class='record'>"+tr(labels,"th")+Array.from({length:15},(_,j)=>tr([j+1,"","","","","",""],"td")).join("")+
      "</table><p>"+t("班次结束，哪一次横移最长？换一种交换顺序能省多少？","Which trip was longest? What could a different swap order save?")+"</p>";
  }
  window.addEventListener("beforeprint",paper);
  $("print").onclick=()=>{stop();render();window.print();};
  const raw=params.get("seed"),mode=params.get("mode"),level=Number(params.get("level"));
  begin({seed:/^[0-9]{1,4}$/.test(raw)?Number(raw):13,mode:G.modes.includes(mode)?mode:"solo",level:[1,2,3].includes(level)?level:1});

  if(typeof window!=="undefined")window.occIdeaSample=()=>{
    const frame=study?study.item.frames[study.k]:current().state;
    const source=frame.remaining?frame:G.start(game.row);
    const names=[],rows=[];
    source.row.forEach((_,i)=>{
      if(!G.gap(source.row,i))return;
      for(const boost of i===source.crane?[false]:[false,true]){
        const cost=G.quote(source,i,boost);
        names.push([gapText(i)+(boost?" 快吊":" 普通吊"),gapText(i)+(boost?" Boost":" Lift")]);
        rows.push([cost.energy,cost.ticks,cost.distance]);
      }
    });
    return {
      title:frame.remaining?["省电和赶时间会选同一吊吗？","Do energy and speed favour the same lift?"]:
        ["重看原货单，你会先吊哪一对？","Which pair would you lift first on the original load?"],
      labels:[["耗能","Energy"],["用时（拍）","Ticks"],["横移格数","Travel"]],
      rows,names,weight:[-1,0,0],alternative:[-1,-2,0]
    };
  };
})();
