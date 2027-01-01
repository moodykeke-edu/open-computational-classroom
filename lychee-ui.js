"use strict";

(() => {
  const $ = id => document.getElementById(id);
  const {routes,places,start,end,network} = Lychee;
  const query = new URLSearchParams(location.search);
  let english = query.get("lang")==="en";
  const t = (zh,en) => english ? en : zh;
  const text = [...document.querySelectorAll("[data-en]")].map(el=>[el,el.textContent]);
  const name = id => t(...places[id]);
  const names = ids => ids.map(name).join(" → ");
  const h = hours => hours+t(" 小时"," h");
  const titles = routes.map(r=>r.title);
  const point = {
    fu:["涪州（今重庆涪陵）是本次假设的出发地。这里可以走陆路，也可以顺长江乘船。","Fuzhou, present-day Fuling, is our assumed origin. Ride north or sail downstream."],
    dian:["垫江通向梁山，泥泞会改变这段山路的耗时。","Rain may slow the road from Dianjiang to Liangshan."],
    liang:["梁山一带位于川东平行岭谷间。山路快慢会影响西线的选择。","The ridges and valleys around Liangshan affect the western route."],
    xin:["过新宁后进入通州一带，与从万州转陆的路线汇合。","After Xinning the roads converge near Tongzhou."],
    tong:["通州（今达州一带）是两条路线的汇合点。北上还要翻过大巴山。","Near present-day Dazhou two routes merge before climbing the Daba Mountains."],
    wan:["万州是岔口。在这里换马北上，或沿江穿过三峡。","Transfer to horses at Wanzhou or stay on the river through the Three Gorges."],
    kai:["从开州向通州一带走，水路的领先能保持多久？","The road from Kaizhou heads toward Tongzhou. Does the early lead last?"],
    xi:["西乡位于汉江流域。越过大巴山以后，还要穿过秦岭。","Xixiang lies in the Han basin, between the Daba and Qinling ranges."],
    zi:["子午谷是秦岭北侧通往长安的要道。在这张图里，哪些路线共用这段路？","Which routes share the Ziwu corridor across the Qinling Mountains?"],
    capital:["长安位于关中平原。比较各方案从采摘到送达的总小时数。","Chang’an lies in the Guanzhong Plain. Compare total time since picking."],
    jiang:["经江陵的水陆通道较长，可以避开西乡至子午谷的山路。","The Jiangling bypass is longer, but avoids the Ziwu crossing."],
    xiang:["襄阳是荆襄通道的节点。此处把许多小段合并为一段。","Xiangyang is a junction on the Jingxiang corridor. Minor stops are omitted."],
    wu:["经武关进入关中。这条通道与子午道分别从不同方向通向长安。","Wu Pass offers a different approach to the capital."]
  };
  const icon = $("map"), actions = $("actions");
  const clear = () => ({mud:0, pass:false, gorge:false});
  let stage=0, layer="art", forecast=null, walk=[start], method=2, frameIndex=null, shared=false;
  let conditions=clear(), limit=72, viewRoute=null, selected=null, elapsed=0, interval=null;
  let net, trip, drawnPath, trace;
  const methodNames=[["只看下一段","Local choice"],["BFS · 段数最少","BFS · fewest legs"],["Dijkstra · 用时最少","Dijkstra · fastest"]];
  const button=(host,caption,click,pressed)=>{
    const el=document.createElement("button");
    el.textContent=caption; el.onclick=click;
    if (pressed!==undefined) el.setAttribute("aria-pressed",String(pressed));
    host.append(el);
    return el;
  };
  function choice(title,desc,click,pressed) {
    const el=button(actions,"",click,pressed);
    el.className="route";
    const heading=document.createElement("strong"), info=document.createElement("small");
    heading.textContent=title; info.textContent=desc; el.append(heading,info);
  }
  function block(host,tag,cls="") {
    const el=document.createElement(tag);el.className=cls;host.append(el);return el;
  }
  function groupState(id,active) {
    [...$(id).children].forEach((el,i)=>el.setAttribute("aria-pressed",String(i===active)));
  }
  globalThis.occIdeaSample=()=>{
    const guessing=stage<2, deadline=stage===3?limit:72;
    const open=routes.filter(r=>net.measure(r.path).arrived);
    const candidates=open.length?open:routes, graph=open.length?net:network({mud:conditions.mud});
    return {
      title:guessing?["填入你的预计用时。每站多等一小时，会改选吗？","Estimate travel hours. Would one more hour per stop change your choice?"]:
        open.length?["限 "+deadline+" 小时。每站多等多久才会换路？",deadline+" h limit. How much extra time per stop changes your choice?"]:
        ["三路皆断。假如都修通，你会选哪条？","All routes blocked. What if all reopened?"],
      labels:[guessing?["估时（自填）","Your estimate"]:["原用时（时）","Base hours"],["中途站数","Stops"],["水路段数","River legs"]],
      names:candidates.map(r=>r.title),
      rows:candidates.map(r=>{const v=graph.measure(r.path);return [guessing?0:v.hours,v.trip.length-1,v.trip.filter(e=>e.kind==="boat").length];}),
      weight:[-1,0,0],alternative:[-1,guessing?-1:-8,0],example:!open.length
    };
  };

  function pickStop(id) {
    selected=id;
    if(stage===1 && net.options(walk.at(-1)).some(e=>e.to===id)) {
      walk.push(id); selected=null; render();
    } else paint();
  }
  function stop() {
    clearInterval(interval); interval=null;
    $("play").textContent=elapsed>=trip?.hours ? t("再运一次","Replay") : t("模拟运送","Transport");
  }
  function seek(value) {
    elapsed=value;
    $("elapsed").textContent=elapsed+" / "+trip.hours+t(" 小时"," h");
    $("clock").value=elapsed;
    LycheeMap.move(icon,trip.trip,elapsed);
  }
  function play() {
    if (interval!==null) {stop();return;}
    if(elapsed>=trip.hours) seek(0);
    $("play").textContent=t("暂停","Pause");
    interval=setInterval(()=>{
      seek(Math.min(trip.hours,elapsed+1));
      if(elapsed>=trip.hours)stop();
    },120);
  }
  function paint() {
    groupState("layers",["art","terrain","climate","graph"].indexOf(layer));
    const next=stage===1 ? net.options(walk.at(-1)).map(e=>e.to) : [];
    const frame=frameIndex===null?null:trace[frameIndex];
    LycheeMap.draw(icon,t,net,{layer,route:drawnPath,next,frame,selected,showHours:layer==="graph"||stage>0});
    if(elapsed)seek(elapsed);
    const hints={
      art:t("看山脉、河流和渡口。点地名读线索，找出两条路线共用的山口。","Read the ridges, rivers and crossings. Select a place for clues. Which routes share a pass?"),
      terrain:t("从涪州北上，经大巴山下到汉江谷地，还要翻越秦岭。地势图只表示高低关系。","Climb the Daba range, descend into the Han valley, then cross the Qinling Mountains. Relief is schematic."),
      climate:t("现代观测中，汉江谷地的夏季降水高峰多在清晨，关中多在午后。两地分区只作气候参照。","Modern summer rainfall tends to peak early in the Han valley and later in Guanzhong. Climate reference only."),
      graph:t("点是主要地点，线是可走的路，数字是这一段的模拟小时数，× 表示封闭。运输只沿图中路线向长安前进。","Nodes are places, edges are travel legs, numbers are hours and × means closed. Travel only toward Chang’an.")
    };
    $("insight").textContent=selected ? t(...point[selected]) : frame
      ? t("红线通向当前确认点，深青点已确认，橙点待查。边上的数字是单段用时。","Red shows the current path. Teal nodes are settled, amber nodes await review. Edges show leg times.")
      : hints[layer];
  }
  function intro() {
    $("question").textContent=t("一篓鲜荔，三昼夜能送到吗？","Can the fruit arrive in three days?");
    $("brief").textContent=t("盛夏，涪州新摘的荔枝要送往长安。你负责安排行程。先观察河流和山口，选一条你看好的路线。","Plan a midsummer shipment from Fuzhou to Chang’an. Read the landscape and predict the best route.");
    const hints=[
      ["沿川东岭谷北上，经通州翻越大巴山。","Ride north through the valleys and cross the Daba range."],
      ["顺长江行船，到万州换马，经开州北上。","Sail downstream, then ride via Kaizhou."],
      ["穿三峡抵江陵，经襄阳、武关入关中。","Sail through the gorges, then enter via Wu Pass."]
    ];
    routes.forEach((r,i)=>choice(t(...r.title),t(...hints[i]),()=>{
      forecast=i; selected=null; render();
    },forecast===i));
    drawnPath=forecast===null?[]:routes[forecast].path;
    $("note").textContent=forecast===null
      ?t("史料对贡荔产地有不同说法。这里采用涪州假说，三昼夜是这次任务的时限。","The historical origin is disputed. This exercise assumes Fuzhou and a three-day deadline.")
      :t("已记下你的预判。找找这条路最难走的一段，再去逐段安排。","Prediction recorded. Find its hardest section before planning the legs.");
  }
  function plan() {
    const here=walk.at(-1), options=net.options(here);
    $("question").textContent=here===end ? t("荔枝已到长安","Delivered to Chang’an") : t("到达"+name(here)+"，下一程怎么走？","At "+name(here)+". Where next?");
    $("brief").textContent=t("每段耗时已含交接。点击下一个地点或选下面的路段，累加全程用时。","Each leg includes transfers. Select the next highlighted place or pick a leg below.");
    for (const e of options) {
      const kind={road:["陆路接力","Horse relay"],boat:["水路行舟","By boat"],ridge:["翻山越岭","Mountain crossing"]}[e.kind];
      choice(name(e.to)+"　"+h(e.hours),t(...kind),()=>pickStop(e.to),false);
    }
    const row=block(actions,"div","row");
    button(row,t("撤回一程","Undo leg"),()=>{walk.pop();render();}).disabled=walk.length===1;
    button(row,t("从涪州重排","Restart trip"),()=>{walk=[start];render();}).disabled=walk.length===1;
    drawnPath=walk;
    const status=net.measure(walk);
    $("note").textContent=status.arrived
      ?t("这条路线"+(status.hours<=72?"按时送达。":"超过时限。")+"还有更快的办法吗？","This trip "+(status.hours<=72?"met":"missed")+" the deadline. Can you improve it?")
      :(status.hours>72?t("已超过时限，试着回到上一个岔口。","Over the limit. Try a different fork."):
        t("还剩 "+(72-status.hours)+" 小时。只挑眼前耗时最少的一段，能保证全程最快吗？","Time left: "+(72-status.hours)+" h. Does the quickest next leg give the quickest trip?"));
  }
  function table(head,rows,choose,current,host=actions) {
    const grid=block(host,"table");
    const tr=grid.insertRow();
    head.forEach(txt=>{block(tr,"th").textContent=txt;});
    rows.forEach(([title,r],i)=>{
      const row=grid.insertRow();
      button(row.insertCell(),title,()=>choose(i),current===i);
      row.insertCell().textContent=r.arrived?r.trip.length:"—";
      row.insertCell().textContent=r.arrived?r.hours:t("阻断","Blocked");
      row.insertCell().textContent=r.arrived?((stage===3?limit:72)>=r.hours?t("按时","Yes"):t("超时","Late")):"—";
    });
  }
  function algorithms() {
    const {local,bfs,best}=net.compare(), choices=[local,bfs.path,best.path];
    trace=best.frames;
    $("question").textContent=t("只挑眼前最快的路，行吗？","Quickest leg or quickest trip?");
    $("brief").textContent=t("把驿路抽象成有向图。BFS 按段数逐层找，Dijkstra 每次确认累计用时最小的待查地点。","BFS counts legs. Dijkstra settles the unsettled place with the smallest cumulative time.");
    table(t(["策略","段","小时","时限"],["Strategy","Legs","Hours","Limit"]),
      choices.map((p,i)=>[t(...methodNames[i]),net.measure(p)]),
      i=>{method=i;frameIndex=null;shared=false;render();},shared?null:method);
    const row=block(actions,"div","row");
    const last=trace.length-1;
    const show=i=>{method=2;frameIndex=i;shared=false;render();};
    if (frameIndex===null) {
      button(row,t("逐步看 Dijkstra 选点","Step through Dijkstra"),()=>show(0));
      button(row,t("找出共同后程","Shared legs"),()=>{shared=!shared;render();},shared);
    } else {
      button(row,t("上一步","Previous"),()=>show(frameIndex-1)).disabled=!frameIndex;
      button(row,t("下一步","Next"),()=>show(frameIndex+1)).disabled=frameIndex===last;
      button(row,t("看全程","Full trip"),()=>show(null));
    }
    drawnPath=frameIndex===null?choices[method]:trace[frameIndex].path;
    if (shared) {
      const [a,b]=routes.map(r=>r.path);
      drawnPath=a.slice(a.indexOf("tong"));
      const prefix=p=>net.measure(p.slice(0,p.indexOf("tong")+1)).hours;
      const tail=net.measure(a).hours-prefix(a);
      $("note").textContent=t("到通州，垫江陆路用 "+prefix(a)+" 小时，万州转陆用 "+prefix(b)+" 小时。从这里到长安都要 "+tail+" 小时。为什么只比前半程就够了？",
        "Tongzhou takes "+prefix(a)+" h via Dianjiang or "+prefix(b)+" h via Wanzhou. Both then need "+tail+" h. Why can we compare prefixes alone?");
    } else if (frameIndex!==null) {
      const frame=trace[frameIndex];
      $("note").textContent=(frameIndex===0?t("从涪州开始。","Start at Fuzhou."):t("已确认 "+name(frame.current)+" 的最短用时。","Settled "+name(frame.current)+"."))
        +t(" 已确认 "," Settled ")+frame.closed.size+" / "+Object.keys(places).length
        +t("，待查 "," · Pending ")+(frame.open.map(id=>{
          const costs=trace.slice(1,frameIndex+1).flatMap(f=>net.options(f.current)
            .filter(edge=>edge.to===id).map(edge=>net.measure(f.path).hours+edge.hours));
          return name(id)+" "+h(costs.length?Math.min(...costs):0);
        }).join(t("、",", "))||t("无","none"));
    } else {
      const manual=net.measure(walk);
      $("note").textContent=(manual.arrived?t("你的路线用了 "+h(manual.hours)+"。","Your trip took "+h(manual.hours)+". "):"")+
        [t("乘船第一程省了 1 小时，到万州后却还要转运。把走到通州的时间加起来比一比。","The boat saves one hour at first. Compare the totals up to Tongzhou."),
          t("图上的一条边可能跨过整段三峡。经过的段数最少，为什么用时反而最长？","One edge covers the gorges. Why does the route with the fewest legs take longest?"),
          t("两条北上路线从通州起共用后半程。在通州以前，哪种走法累计用时少？","The two northern routes share their last legs. Which reaches Tongzhou sooner?")][method];
    }
  }
  function changes() {
    $("question").textContent=t("一段路受阻，全局怎样改？","A road closes. What changes?");
    $("brief").textContent=t("模拟出发前收到的路报。先只调梁山延误，找出改道的临界点，再试封路。","Change the Liangshan delay before departure. Find the switching point, then close a route.");
    actions.innerHTML=`<label class="line">${t("梁山泥泞","Mud delay")}<input type="range" id="delay" min="0" max="12" value="${conditions.mud}"><output id="extra"></output></label>
      <div class="options"><label><input type="checkbox" id="pass">${t("子午道封闭","Ziwu closed")}</label><label><input type="checkbox" id="gorge">${t("三峡停航","Gorges closed")}</label></div>
      <label class="line">${t("送达时限","Time limit")}<input id="limit" type="range" min="60" max="96" value="${limit}"><output id="due"></output></label>`;
    for(const key of ["pass","gorge"]) {
      $(key).checked=conditions[key];
      $(key).onchange=()=>{conditions[key]=$(key).checked;refresh();};
    }
    $("delay").oninput=()=>{conditions.mud=Number($("delay").value);refresh();};
    $("limit").oninput=()=>{limit=Number($("limit").value);refresh();};
    const panel=block(actions,"div");
    const refresh=()=>{
      stop();elapsed=0;net=network(conditions);
      $("extra").textContent="+"+h(conditions.mud);$("due").textContent=h(limit);
      panel.replaceChildren();
      const rows=routes.map(r=>[t(...r.title),net.measure(r.path)]);
      const best=net.compare().best;
      const winners=rows.flatMap(([,r],i)=>r.arrived&&r.hours===best.cost?[i]:[]);
      const current=viewRoute??winners[0];
      table(t(["通道","段","小时","时限"],["Corridor","Legs","Hours","Limit"]),rows,i=>{viewRoute=viewRoute===i?null:i;refresh();},current,panel);
      drawnPath=current===undefined?[]:routes[current].path;
      const bestNames=winners.map(i=>rows[i][0]).join(t("、"," / "));
      $("note").textContent=best.found
        ? (winners.length>1?t("并列最快　","Tie · "):t("全程最快　","Fastest · "))+bestNames+" · "+h(best.cost)+
          (best.cost>limit?t("。有路可走，但最快也迟到 "+h(best.cost-limit)+"。"," · Still late by "+h(best.cost-limit)+"."):
            limit===best.cost?t("。恰好按时。"," · Just on time."):t("。比时限早 "+h(limit-best.cost)+"。"," · "+h(limit-best.cost)+" to spare."))
        : t("两处都封闭，长安不可达。仅延长时限能解决吗？","No route remains. Would extending the deadline help?");
      if(conditions.pass) $("note").textContent+=t(" 垫江和万州转陆两条路都要过子午道。"," Both northern routes share Ziwu.");
      if(viewRoute!==null) $("note").textContent+=t(" 再点所选路线可恢复跟随最快方案。"," Select the same row again to follow the fastest route.");
      finishView();
    };
    refresh();
  }
  function finishView() {
    const decision=$("decision");
    decision.replaceChildren();
    trip=drawnPath.length&&!shared?net.measure(drawnPath):null;
    if (trip?.closed) drawnPath=drawnPath.slice(0,trip.trip.length+1);
    if(trip) {
      if(stage>0) {
        const caption=trip.closed?t("阻断于 ","Blocked at ")+name(trip.closed.from)+" → "+name(trip.closed.to)
          : (frameIndex===null?t("累计 ","Total "):t("到此地 ","To here "))+h(trip.hours);
        block(decision,"span").textContent=caption;
        if(trip.trip.length>1) block(decision,"div").textContent=trip.trip.map(e=>e.hours).join(" + ")+" = "+trip.hours;
      }
      block(decision,"div","hint").textContent=names(drawnPath);
    }
    if(shared) block(decision,"span").textContent=names(drawnPath);
    decision.hidden=!trip&&!shared;
    $("travel").hidden=!trip?.arrived || stage===0 || frameIndex!==null;
    $("clock").max=trip?.hours||0;
    $("clock").value=0;
    $("elapsed").textContent="0 / "+h(trip?.hours||0);
    $("play").textContent=t("模拟运送","Transport");
    $("goal").textContent=t("涪州 → 长安　限时 ","Fuzhou → Chang’an　")+h(stage===3?limit:72);
    paint();
  }
  function render() {
    stop(); elapsed=0;
    net=network(stage===3?conditions:clear());
    actions.replaceChildren();
    groupState("steps",stage);
    $("prev").disabled=stage===0;
    $("next").textContent=t(["动手排驿程","比较三种算法","改变路况","写下调度理由"],
      ["Plan the trip","Compare strategies","Change conditions","Record reasoning"])[stage];
    [intro,plan,algorithms,changes][stage]();
    if(stage!==3)finishView();
  }
  function go(index) {
    if(index===4) {
      $("reflection").open=true;$("memo").focus();return;
    }
    stage=index; selected=null; frameIndex=null; shared=false;
    layer=["art","graph","graph","graph"][index];
    render();
    if(innerWidth<961)$("steps").scrollIntoView({block:"start"});
  }
  function language() {
    document.documentElement.lang=english?"en":"zh-CN";
    document.title=t("长安的荔枝 · 地图实践","Lychees for Chang’an · Map mission");
    for(const [el,zh] of text) el.textContent=t(zh,el.dataset.en);
    $("lang").textContent=t("English","中文");
    $("back").href="mission.html"+t("","?lang=en");
    $("atlas").href="atlas.html?case=lychee"+t("","&lang=en");
    $("voyages").href="voyages.html"+t("","?lang=en");
    icon.setAttribute("aria-label",t("涪州至长安驿路示意图","Courier routes to Chang’an"));
    $("clock").setAttribute("aria-label",t("运输已用小时","Elapsed hours"));
    LycheeMap.mount(icon,t);
    render();
  }
  function sourcePanel() {
    const sources=[
      [t("为什么从涪州出发？","Why start at Fuzhou?"),
        t("《新唐书》卷七十六记述了驿骑送鲜荔。《资治通鉴》卷二一五记岭南，苏轼《荔支叹》有涪州说。本课采用后者作为情景假设。白居易《荔枝图序》描写离枝后色、香、味渐变，本课把 72 小时设为调度目标，实际保鲜受多种因素影响。",
        "The New Book of Tang (vol. 76) describes relays. Zizhi Tongjian (vol. 215) names Lingnan. Su Shi wrote of Fuzhou, the scenario used here. Bai Juyi described changes after picking. The 72 h goal is a classroom choice, not a shelf-life measurement.")],
      [t("驿路怎样画？","How were routes drawn?"),
        t("据《元和郡县图志》卷三十涪州条，万州、开州方向到京记 2340 里，经江陵水陆路记 3325 里。参照重庆市文物考古研究院《巴蜀贡荔与蜀道·荔枝道道路体系》图二、图三和《陕西省古代道路交通史》第四章图 4-4-1 概绘。保留主要节点，略去小驿和部分转折。地名沿用常见唐名，通州指今达州一带。三条通道供比较，具体贡运路线仍有争议。",
        "The Yuanhe gazetteer (vol. 30) gives 2,340 li via Wanzhou and 3,325 via Jiangling. Redrawn using the Chongqing archaeology institute’s study of the lychee road, figures 2–3, and Shaanxi’s history of ancient roads, chapter 4, fig. 4-4-1. Minor stops are omitted. Historical shipment itineraries remain uncertain.")],
      [t("地形与气候来自哪里？","What do the layers show?"),
        t("唐敏丽、肖潺、原韦华《秦岭南北降水小时尺度特征对比分析》，《暴雨灾害》2022 年第 41 卷第 1 期，第 24–32 页，图 1、2、5。地形以山地和谷地相对高低示意。雨候层参照 1961—2015 年暖季观测，清晨与午后指文中 6 月 15 日至 7 月 24 日峰段的日变化特征。色块是区域概括，未推算唐代天气。",
        "Tang, Xiao & Yuan, Torrential Rain and Disasters 41(1), 2022, pp. 24–32, figs. 1, 2 and 5. The relief profile is schematic. Regional rainfall patterns use 1961–2015 warm-season observations. Peak hours describe 15 June–24 July. They do not reconstruct Tang weather.")+" DOI 10.3969/j.issn.1004-9045.2022.01.003"],
      [t("哪些是模拟条件？","What is simulated?"),
        t("路段用时、转运、延误、封路、航运和时限均为课堂设定。每条边有方向，权重为行进与交接的合计小时数。路况在出发前已知，途中保持不变。只比较到达时刻。山川、气候图层仅供观察，第四步单独改变路况，前三步使用初始条件。",
        "Times, transfers, delays, closures and deadlines are hypothetical. Each directed edge includes travel and handling. Conditions are known at departure and remain fixed. Only arrival time is optimized. Layers are visual. Step 4 changes conditions independently of steps 1–3.")]
    ];
    const host=$("references");host.replaceChildren();
    for(const [title,paragraph] of sources) {
      block(host,"h3").textContent=title;
      block(host,"p").textContent=paragraph;
    }
    $("archive").showModal();
  }
  function evidence() {
    const lines=[$("goal").textContent,$("question").textContent];
    if(forecast!==null)lines.push(t("最初预判　","Prediction · ")+t(...titles[forecast]));
    if(stage===3)lines.push(t("梁山延误 ","Delay ")+h(conditions.mud)
      +(conditions.pass?t("　子午道封闭"," · Ziwu closed"):"")+(conditions.gorge?t("　三峡停航"," · Gorges closed"):""));
    const sheet=$("evidence");
    sheet.textContent=lines.join("\n");
    if(stage>=2) {
      const table=actions.querySelector("table").cloneNode(true);
      for(const b of table.querySelectorAll("button")) b.replaceWith(b.textContent);
      sheet.append(table);
    }
    if (!$("decision").hidden) block(sheet,"p").textContent=$("decision").innerText;
    block(sheet,"p").textContent=$("note").textContent;
    block(sheet,"h3").textContent=t("我的调度理由与证据","My dispatch decision and evidence");
    block(sheet,"p").textContent=$("memo").value || $("reflection").querySelector("label").textContent;
    block(sheet,"p","hint").textContent=t("涪州假说 · 路况与时间均为教学模拟","Fuzhou scenario · Simulated time and conditions");
  }
  $("steps").onclick=e=>{if(e.target.tagName==="BUTTON")go([...$("steps").children].indexOf(e.target));};
  $("layers").onclick=e=>{if(e.target.dataset.layer){layer=e.target.dataset.layer;selected=null;paint();}};
  icon.onclick=e=>{const id=e.target.closest("[data-stop]")?.dataset.stop;if(id)pickStop(id);};
  $("lang").onclick=()=>{english=!english;language();};
  $("dark").onclick=()=>$("dark").setAttribute("aria-pressed",String(document.body.classList.toggle("dark")));
  $("prev").onclick=()=>go(stage-1);
  $("next").onclick=()=>go(stage+1);
  $("restart").onclick=()=>{conditions=clear();limit=72;viewRoute=null;selected=null;render();};
  $("play").onclick=play;
  $("clock").oninput=()=>{seek(Number($("clock").value));stop();};
  $("sources").onclick=()=>{stop();sourcePanel();};
  $("zoom").onclick=()=>{
    stop();$("zoomTitle").textContent=$("goal").textContent;
    $("largePlate").append(icon);$("enlarged").showModal();
  };
  $("enlarged").addEventListener("close",()=>$("plate").append(icon));
  for(const btn of document.querySelectorAll("[data-close]"))btn.onclick=()=>btn.closest("dialog").close();
  $("print").onclick=()=>window.print();
  window.addEventListener("beforeprint",evidence);
  window.addEventListener("pagehide",stop);
  document.addEventListener("visibilitychange",()=>{if(document.hidden)stop();});
  document.addEventListener("keydown",event=>{
    if(event.ctrlKey||event.altKey||event.metaKey||event.repeat||document.querySelector("dialog[open]")||
       event.target.closest("input,textarea,summary")||!["PageUp","PageDown"].includes(event.key))return;
    event.preventDefault(); go(Math.max(0,Math.min(3,stage+(event.key==="PageDown"?1:-1))));
  });
  if(query.get("theme")==="dark")$("dark").click();
  language();
})();
