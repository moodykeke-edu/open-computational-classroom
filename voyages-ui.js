"use strict";

(() => {
  const $ = id => document.getElementById(id);
  const {plans, limit, heat, cycle, lock, compare, ranges} = Voyages;
  const {path, stroke, dot, label} = VoyagesPen;
  const query = new URLSearchParams(location.search);
  const words = [...document.querySelectorAll("[data-en]")].map(el => [el,el.textContent]);
  const cases = [...document.querySelectorAll("nav button")].map(b=>b.dataset.id);
  let id = cases.includes(query.get("case")) ? query.get("case") : "fish";
  let en = query.get("lang") === "en";
  const t = (zh,english) => en ? english : zh;
  const paired = k => k==="canal" || k==="stone";
  const initial = k => ({
    choice:null, value:paired(k)?6:0, compared:false, scanned:false, plot:false, memo:"",
    loads:[0,0,0], weight:5, edge:null
  });
  const records = Object.fromEntries(cases.map(k => [k,initial(k)]));
  const state = () => records[id];
  globalThis.occIdeaSample=()=>{
    const {value,loads,weight,choice,compared}=state();
    if(paired(id)){
      const stone=id==="stone",capacity=cap.capacities(value);
      const used=cap.measure(value,stone?cap.routes.map((_,i)=>i===choice?weight:0):loads).used;
      return {title:stone?["选中的路段能承受整块石头吗？","Can the selected segments carry the whole stone?"]:
        ["多条路线都经过这里，怎样分配通行量？","How should shared capacity be allocated?"],
        labels:[["上限","Capacity"],stone?["所选线载重","Selected load"]:["运粮占用","Grain load"],["被几条路共用","Routes"]],
        names:cap.edges.map(e=>[e,e]),rows:capacity.map((n,i)=>[n,used[i],cap.routes.filter(r=>r.includes(i)).length]),
        weight:[1,0,0],alternative:[1,-1,0]};
    }
    const options=plans[id],names=options.map(p=>p.name.slice());
    if(!compared){
      if(id==="ice")return {
        title:["只看装船量或每格损耗，你会选哪种保温层？","Which lining would you choose by load or melt rate alone?"],
        labels:[["装冰量","Load"],["每格损耗","Melt per unit"],["额外受热","Extra heat"]],names,
        rows:options.map(p=>[p.load,p.melt,value]),weight:[1,0,0],alternative:[0,-1,0]};
      if(id==="tea")return {
        title:["预计到闸时刻和进闸窗口能对上吗？","Does your estimated arrival fit the entry window?"],
        labels:[["到闸时刻（分）","Arrival (min)"],["开闸时刻","Opens"],["关闸时刻","Closes"]],names,
        rows:options.map(p=>[value+p.sail,p.open,p.close]),weight:[-1,0,0],alternative:[0,-1,1]};
      return {
        title:["赶得快，换马时就不用等吗？","Does travelling faster avoid waiting for horses?"],
        labels:[["全程行车（分）","Drive (min)"],["备马时刻","Horses ready"],["晚出发（分）","Delay (min)"]],names,
        rows:options.map(p=>[p.legs.reduce((a,b)=>a+b,0),p.ready,value]),weight:[-1,0,0],alternative:[0,-1,0]};
    }
    const {rows}=compare(id,value),ice=id==="ice";
    return {title:ice?["多装冰和少融冰，怎样取舍？","Load more ice or reduce melting?"]:
      ["等待和赶路，哪一种代价更高？","Which costs more, travel or waiting?"],
      labels:ice?[["装载","Load"],["融化","Loss"],["送达","Delivered"]]:
        [["行进（分）","Travel (min)"],["等待（分）","Wait (min)"],["送达时刻（分）","Arrival (min)"]],
      names,rows:rows.map((r,i)=>ice?[options[i].load,r.loss,r.score]:
        [r.score-value-r.wait,r.wait,r.score]),
      weight:ice?[0,0,1]:[0,0,-1],alternative:ice?[1,-2,0]:[-1,-2,0]};
  };
  const name = i => t(...plans[id][i].name);
  const names = winners => winners.map(name).join(t("、"," / "));
  const unit = () => id === "ice" ? t(" 格"," units") : t(" 分"," min");
  function story() {
    if (id==="canal") return {
      route:t("通州 → 朝阳门","Tongzhou → Chaoyang Gate"),
      task:t("清代 · 水陆运粮　／　同一轮运得最多","Qing China · Most grain in one round"),
      title:t("粮分三路，哪两队在抢路？","Which teams share a road?"),
      brief:t("粮可分批。把粮分给三队，争取一轮多送几份。两队共用一段路时，要把这一段上的粮加起来。",
        "Divide the grain among three teams. Send as much as possible this round. Add the loads on any shared segment."),
      rule:t("每段的上限只算一次。转运线先走陆路，经过 A → B，再接水路。","Count each limit once. The transfer uses the first road, A → B and the last water leg."),
      param:t("B → T 运力","B → T capacity"), plot:t("运力图","Network"),
      prompt:t("先把转运线装满，再少给它几份。哪两段腾出了位置？用两次总量说明。","Fill the transfer first, then reduce it. Which two segments gain room? Compare both totals."),
      history:t("清代漕粮抵通州后可由水陆分运进京。河道、石道与入城短驳经过简化，A、B 和中间接驳路为课堂假设。",
        "Grain went from Tongzhou to Beijing by land and water. The roads and final cart leg are simplified. A, B and the link are invented."),
      source:t("据中国国家博物馆《通惠河漕运图卷》、北京市文物局《大通桥与东南角楼》及御制通州石道碑资料概绘。水线含大通桥一带至朝阳门的末段短驳。用一轮内可运的份数表示各段运力，暂不计车船往返。",
        "Drawn from the National Museum of China’s Tonghui Canal scroll, the Beijing heritage account of Datong Bridge and the Tongzhou road stele. The canal route includes a final cart leg. Limits apply per round. Return trips are omitted.")
    };
    if (id==="stone") return {
      route:t("拉赫塔 → 圣彼得堡","Lakhta → St Petersburg"),
      task:t("1770 · 俄国　／　整石能否通过","1770 · Russia / Can the stone pass?"),
      title:t("整块巨石能走哪条路？","Which route can take the stone?"),
      brief:t("巨石要整块运到。石重初设为 5 份。请对照每段的承重上限选一条路线，找出最先限制石重的地方。",
        "Choose one route for the whole stone. Every segment must support its weight, initially 5 units."),
      rule:t("每段都要能单独承受整石。图上三条候选路线为课堂设想。","Each segment must bear the full load. All three options are hypothetical."),
      param:t("B → T 承重","B → T limit"), plot:t("承重图","Network"),
      prompt:t("整石重 5 份。把 B → T 从 6 改到 4，指出每条路线卡在哪里。粮食为什么还能分运？",
        "Set the weight to 5. Reduce B → T from 6 to 4. What stops each route? Why can grain still move?"),
      history:t("用作纪念碑基座的雷石先经陆运，再乘特制船抵达圣彼得堡。图中另外设计了陆桥和接驳点，供比较承重。",
        "The monument’s stone travelled overland and then by a purpose-built vessel. The land bridge and transfer stops are classroom additions."),
      source:t("参考卡尔布里 1777 年运输图册（苏黎世联邦理工学院图书馆藏 Rar 1172）与圣彼得堡自然保护区管理局的彼得罗夫池史料。史实中冬季陆运，后经海运抵城。假设途中石重不变，沿用漕粮案的五个数字，观察货物能否分拆带来的差别。",
        "Based on Marin Carburi’s 1777 plates (ETH Library, Rar 1172) and the St Petersburg protected areas history of Petrovsky Pond. Winter overland transport preceded the sea leg. Assume constant weight and use the same five limits as for grain.")
    };
    if (id === "fish") return {
      route:t("迪耶普港 → 巴黎中央市场","Dieppe → Les Halles, Paris"),
      task:t("19 世纪初 · 法国　／　比送达时刻","Early 1800s · France / Earliest delivery"),
      title:t("路上跑得快，就能先到吗？","Will the faster cart arrive first?"),
      brief:t("天黑前，海鱼刚装上车。以约定出发时刻为第 0 分钟。西驿的马还没备好，东驿绕得远。你派车走哪边？",
        "Fresh fish must reach the market. Time starts at the planned departure. The west relay needs time to saddle up. Is the detour worth it?"),
      rule:t("四个数是各段车程，单位为分钟。车到、马到，才能继续。","Each list shows four driving times in minutes. Cart and horses must both be ready."),
      param:t("装车晚了","Loading delay"),
      plot:t("接力路网","Relay graph"),
      hint:t("先挑一条路，再比较两条路。晚出发的时间也要计入送达时刻。","Pick a relay and compare. Include any loading delay."),
      prompt:t("装车晚了多久，两条路会同时到？再晚一分钟为什么会改变选择？",
        "Find the delay that produces a tie. Why does another minute matter?"),
      history:t("迪耶普的鲜鱼曾由追潮车连夜送往巴黎。沿途换马，赶早市。图中两条支路和换马点为教学设计。",
        "Horse teams relayed fish from Dieppe to the morning market in Paris. The two branches and stops are invented for this exercise."),
      source:t("M. des Pallieres《迪耶普港》（1957，第 98 页）与诺曼底港务局迪耶普港资料。按阿尔克河口、白崖、韦克桑台地和塞纳河曲流概绘。不同年代的道路有变化。",
        "M. des Pallieres, Le port de Dieppe (1957, p. 98) and Ports de Normandie. A sketch of the Arques estuary, cliffs, Vexin plateau and Seine bends. Roads varied over time.")
    };
    if (id === "ice") return {
      route:t("波士顿 → 加尔各答","Boston → Calcutta"),
      task:t("1833 · 美洲至亚洲　／　比剩冰量","1833 · America to Asia / Most ice delivered"),
      title:t("多装冰，还是多铺保温料？","Ice or insulation?"),
      brief:t("船舱只有 180 份空间。铺得厚，装的冰就少，但融得慢。把四段航程的受热程度用格数表示。哪种装法运到的冰最多？",
        "The hold has 180 spaces. Insulation takes space but slows melting. Four sea legs add heat units. Which load delivers the most ice?"),
      rule:t("四段受热各为 ","Heat by leg is ")+heat().join(t("、",", "))+t(" 格。额外受热只加在第 3 段。"," units. Extra heat applies only to leg 3."),
      param:t("额外受热","Extra heat"),
      plot:t("余冰图","Ice chart"),
      hint:t("先选装法，再逐段扣除融掉的冰。每格受热的损耗保持不变，余量最低为零。",
        "Pick a lining, then deduct the loss on each leg. Melt per unit is constant. Ice cannot drop below zero."),
      prompt:t("找出两次改选的分界。用同一受热条件下两种装法的到货量说明理由。",
        "Find both switch points. Compare two loads at the same heat level."),
      history:t("1833 年，Tuscany 号从波士顿运天然冰到加尔各答，航程约四个月，两次穿过赤道。图中分段和受热格数为教学假设。",
        "In 1833 the Tuscany carried natural ice from Boston to Calcutta, crossing the equator twice in about four months. Leg boundaries and heat units are simulated."),
      source:t("据《Itinerario》论文 A Contingent Commodity 与《American Heritage》刊载的都铎装舱日记节录。船舱用了隔热材料。图中为绕非洲南端的示意航线，装载份数、损耗率均为假设。",
        "Sources include A Contingent Commodity in Itinerario and Tudor’s packing diary quoted in American Heritage. The insulated hold is historical. The line around Africa is schematic. Loads and melt rates are invented.")
    };
    return {
      route:t("福州港 → 伦敦","Fuzhou → London"),
      task:t("1866 · 中英茶运　／　比入坞时刻","1866 · China to Britain / Earliest docking"),
      title:t("先到闸门，能先入坞吗？","First to the gate, first to dock?"),
      brief:t("新茶船已抵泰晤士河口。现在只算最后一段，以预定到河口为第 0 分钟。看准允许进闸的时间，再决定驶向哪个船坞。",
        "Tea clippers are at the Thames. Time starts at the planned arrival at the estuary. Pick a dock for the final leg by checking its entry window."),
      rule:t("首尾两分钟都能进闸。每隔 ","Entry includes both endpoints. Windows repeat every ")+cycle+t(" 分钟重复，进闸后 "," min. Allow ")+lock+t(" 分钟入坞。"," min after entry to dock."),
      param:t("抵河口晚了","River delay"),
      plot:t("潮汐时窗","Gate times"),
      hint:t("若错过最后一分钟，就得等下一轮。先选船闸，再试着让船晚到一分钟。",
        "Miss the last minute and wait a cycle. Pick a gate, then try a one-minute delay."),
      prompt:t("比较晚到 15 分和 16 分的结果。再试 46 分，你能写出判断进闸的规则吗？",
        "Compare delays of 15 and 16 minutes. Try 46. What rule decides when a ship enters?"),
      history:t("1866 年，太平号与阿瑞尔号从福州运茶至伦敦，同日入不同船坞。课堂把这场竞赛改成一条船选船闸。",
        "In 1866 Taeping and Ariel sailed from Fuzhou with tea and docked in London on the same day. Here one ship can choose either gate."),
      source:t("据英国格林尼治皇家博物馆藏画 PAH8572、Smithsonian《1866 年大茶赛》及英国船长协会刊物。经巽他海峡、好望角的航路为概绘。两闸位置、潮时和等待均为假设。",
        "Royal Museums Greenwich, PAH8572, Smithsonian, The Great Tea Race of 1866, and the master mariners’ account. The route via Sunda Strait and the Cape is schematic. Gates, tide times and waits are simulated.")
    };
  }
  function description(plan) {
    if (id === "fish") return plan.legs.join(" + ") + t(" 分"," min") +
      (plan.ready ? t("　·　第 "," · Ready at ")+plan.ready+t(" 分钟备好马"," min") : t("　·　随到随换"," · No wait"));
    if (id === "ice") return t("装 ","Load ")+plan.load+t(" 份　·　每格融掉 "," · Lose ")+plan.melt+t(" 份"," per unit");
    return t("航行 ","Sail ")+plan.sail+t(" 分　·　第 "," min · Enter at ")+plan.open+"–"+plan.close+t(" 分钟可进"," min");
  }

  const ink="#193e44", red="#a73922", teal="#245e64", paper="#fffae8";
  const frame = '<rect x="8" y="8" width="904" height="634" fill="none" stroke="#866a39" stroke-width="1.6"/><rect x="13" y="13" width="894" height="624" fill="none" stroke="#866a39" stroke-width=".7"/>';
  function routeLine(d, active) {
    return stroke(d,paper,active?9:7)+stroke(d,active?red:ink,active?5:3.5,active?"":'stroke-dasharray="9 7"');
  }
  function pin(x,y,text,dx,dy,anchor="middle",main=false) {
    return dot(x,y,main?11:8,main?red:ink,paper,2.6)+dot(x,y,3,paper)+
      label(x+dx,y+dy,text,main?24:19,main?red:ink,anchor);
  }
  function docks() {
    const near="M692 125C635 160 618 105 567 130";
    const far="M567 130C501 171 504 120 453 136";
    const pick=state().choice;
    return stroke("M370 73L404 82","#8e6739",2)+
      '<rect x="404" y="28" width="320" height="151" fill="#fff3d4" stroke="#886739" stroke-width="2"/>'+
      label(564,59,t("伦敦　·　入坞示意","London · Dock sketch"),21,ink)+
      stroke(near+" "+far,"#85bbba",19)+routeLine(near,pick!==null)+routeLine(far,pick===1)+
      pin(692,125,t("河口","River"),0,-23)+
      pin(567,130,name(0),0,-28)+pin(453,136,name(1),0,-34);
  }
  function routeMap() {
    if (id === "fish") {
      const pick = state().choice;
      return routeLine("M205 91C225 111 218 147 258 160S286 194 327 217",pick!==null) +
        routeLine("M327 217Q290 246 312 289T328 385C385 371 372 446 469 425Q530 428 580 471",pick===0)+
        routeLine("M327 217C433 262 480 207 571 268C592 313 537 335 573 387Q599 414 580 471",pick===1)+
        routeLine("M580 471L627 492Q650 518 688 515T753 558",pick!==null)+
        pin(205,91,t("迪耶普","Dieppe"),0,-19,"middle",true)+pin(327,217,t("岔口","Fork"),0,-20)+
        pin(328,385,t("西驿","West"),-16,-5,"end")+pin(571,268,t("东驿","East"),16,-5,"start")+
        pin(580,471,t("会合点","Junction"),-14,27,"end")+pin(753,558,t("巴黎","Paris"),0,-21,"middle",true);
    }
    const cape=pin(440,557,t("好望角外海","Off the Cape"),0,32);
    if (id === "ice") return routeLine("M76 123C116 159 212 216 238 351C252 433 294 562 440 557C527 556 621 471 668 351Q720 298 713 229",true)+
      pin(76,123,t("波士顿","Boston"),-5,-21,"middle",true)+pin(238,351,t("初越赤道","Equator I"),-16,6,"end")+cape+
      pin(668,351,t("再越赤道","Equator II"),16,7,"start")+pin(713,229,t("加尔各答","Calcutta"),3,-21,"middle",true)+
      [[129,245],[321,442],[583,533],[751,284]].map(([x,y],i)=>
        label(x,y,"+"+heat(state().value)[i]+unit(),19,red)).join("");
    return routeLine("M838 211C826 257 803 269 794 306Q785 332 788 356L790 378L783 383L780 386L782 391C728 418 667 447 611 473Q494 574 440 557C365 545 319 434 285 351Q238 238 215 156Q226 99 336 84L364 78L360 73",true)+
      pin(838,211,t("福州","Fuzhou"),0,-21,"middle",true)+pin(782,391,t("巽他海峡","Sunda Strait"),52,33)+
      cape+docks()+pin(360,73,t("伦敦","London"),-18,-21,"middle",true);
  }
  function fishChart(rows) {
    const a=rows[0].trace, b=rows[1].trace;
    let svg = routeLine("M79 320H247 M673 320H841",true);
    const station = (x,y,title,value) =>
      dot(x,y,11,teal,paper,3)+label(x,y-24,title,22)+label(x,y+43,value,25,red);
    svg += label(163,303,"+"+plans.fish[0].legs[0])+label(757,303,"+"+plans.fish[0].legs[3]);
    rows.forEach((row,i) => {
      const {trace,wait}=row, {legs,ready}=plans.fish[i];
      const y=i===0 ? 174 : 463, sign=i===0 ? -1 : 1;
      svg+=routeLine(`M258 320L372 ${y}H548L662 320`,state().choice===i)+
        label(460,y-29,name(i)+t("　等 ","  Wait ")+wait+t(" 分"," min"),23,red)+
        label(306,(320+y)/2,"+"+legs[1],22)+label(614,(320+y)/2,"+"+legs[2],22)+
        dot(372,y,9,ink,paper,2)+dot(548,y,9,ink,paper,2)+
        label(372,y+35,t("到 ","In ")+trace[2],22)+label(548,y+35,t("走 ","Out ")+trace[3],22)+
        label(460,y+sign*80,t("离驿 = 较大值","Leave = max")+"("+trace[2]+", "+ready+") = "+trace[3],24,ink);
    });
    return svg+station(79,320,t("出发","Start"),a[0])+station(247,320,t("岔口","Fork"),a[1])+
      station(673,320,t("会合","Join"),a[4]+" / "+b[4])+station(841,320,t("送达","End"),a[5]+" / "+b[5])+
      label(460,600,t("会合与送达时刻依次列出西驿、东驿　·　单位为分钟","Join and end times show West / East in minutes"),21,teal);
  }
  function iceChart(rows) {
    const titles = en ? ["Boston","Equator I","Cape","Equator II","Calcutta"] :
      ["波士顿","初越赤道","非洲南端","再越赤道","加尔各答"];
    let svg = "";
    titles.forEach((title,i)=>{
      const x=130+i*164;
      svg+=label(x,108,title,21)+stroke("M"+x+" 146v335","#c6b892",1,'stroke-dasharray="5 5"');
      if (i) svg+=label(x-82,147,"+"+heat(state().value)[i-1],23,red);
      rows.forEach((row,j)=>{
        const left=x+(j-1)*41-17, height=row.trace[i]*1.55, top=480-height;
        const color=[teal,"#94602e","#385c88"][j];
        svg+=path(`M${left} 480v-${height}h34V480Z`,color,state().choice===j?red:paper,2)+
          label(left+17,top-9,row.trace[i],19,color);
      });
    });
    svg+=stroke("M51 481H869",ink,2);
    plans.ice.forEach((p,i)=>{
      const x=204+i*256;
      svg+=dot(x-76,534,10,[teal,"#94602e","#385c88"][i])+
        label(x+12,541,name(i)+t(" · 每格 −"," · −")+p.melt,22,ink);
    });
    return svg+label(460,601,t("每组从左至右为薄、中、厚三种装法　·　柱顶标剩冰份数","Each group shows ice left in thin, medium and thick holds"),21,teal);
  }
  function teaChart(rows) {
    const pos = m => m>=cycle ? 667+(m-cycle)*1.85 : 74+3.42*m;
    let svg=label(332,110,t("本轮　·　分钟","Current cycle · minutes"),23)+
      label(769,110,t("下一轮","Next cycle"),23);
    rows.forEach(({trace,wait},i) => {
      const plan=plans.tea[i], y=246+i*213;
      const [,arrival,entry,finish]=trace;
      svg+=label(69,y-73,name(i)+t("　航行 "," · Sail ")+plan.sail+t(" 分　／　等候 "," · Wait ")+wait+
        t(" 分　／　入坞时刻 "," · Dock at ")+finish,25,ink,"start");
      svg+=stroke("M74 "+y+"h530m63 0h202",ink,2)+label(635,y+8,"//",26,ink);
      for (const start of [0,cycle]) {
        const x=pos(start+plan.open), to=pos(start+plan.close);
        svg+=stroke("M"+x+" "+y+"H"+to,"#438070",22,'style="stroke-linecap:butt"')+
          label((x+to)/2,y-23,(start+plan.open)+"–"+(start+plan.close),20,teal);
      }
      svg+=dot(pos(arrival),y,10,red,paper,2)+
        path(`M${pos(entry)} ${y+10}l-9 15h18Z`,ink)+
        label(215,y+55,t("到闸 ","Arrive ")+arrival,23,red)+
        label(702,y+55,t("进闸 ","Enter ")+entry,23,ink);
    });
    return svg+label(460,597,t("绿带为可进闸时段　·　圆点到闸，三角进闸　·　斜线处省略时间",
      "Green = open     ● arrival     ▲ entry     // time omitted, scale changes"),21,teal);
  }
  const cap = VoyagesCapacity;
  const pathNames = () => en ? ["Land","Transfer","Water"] : ["陆运","转运","水运"];
  const routeCodes = cap.routes.map(legs=>["S",...legs.map(i=>cap.edges[i][1])].join("→"));
  const picked = s => id==="canal" ? s.loads.some(n=>n>0) : s.choice!==null;
  function dispatch(s) {
    const loads = id==="canal" ? s.loads : cap.routes.map((_,i)=>i===s.choice?s.weight:0);
    return {...cap.measure(s.value,loads),...cap.solve(s.value),loads,capacity:cap.capacities(s.value)};
  }
  function explainEdge(s,r,i) {
    const prefix=cap.edges[i].split("").join(" → ")+"  ";
    const limit=r.capacity[i];
    if(id==="stone") {
      const fits=s.weight<=limit;
      return prefix+t("承重 ","Limit ")+limit+t("，石重 ",", weight ")+s.weight+
        (fits?t("。单看这段，可以通过。",". This segment can carry it."):t("。这里承受不住。",". Too heavy for this segment."));
    }
    const shares=cap.routes.flatMap((route,j)=>route.includes(i)?[pathNames()[j]+" "+r.loads[j]]:[]);
    const spare=limit-r.used[i];
    return prefix+shares.join(" + ")+(shares.length>1?" = "+r.used[i]:"")+t("，限额 ",", limit ")+limit+
      (spare<0?t("，超出 ",", excess ")+(-spare):t("，剩余 ",", spare ")+spare);
  }
  function networkPlate(s,r) {
    const grain=id==="canal", flat=s.plot;
    const towns=grain?
      [[800,428,t("通州","Tongzhou")],[506,206,t("陆站","Road")],[392,430,t("河埠","Wharf")],[126,231,t("朝阳门","City gate")]]:
      [[133,157,t("拉赫塔","Lakhta")],[410,151,t("陆站","Road")],[360,346,t("码头","Pier")],[786,423,t("彼得堡","St Petersburg")]];
    const nodes=flat?[[99,242],[460,116],[460,370],[821,242]]:towns;
    const mid=flat?[[275,177],[275,307],[645,177],[460,242],[645,307]]:grain?
      [[660,299],[590,451],[311,232],[477,302],[255,387]]:
      [[270,142],[232,258],[608,246],[396,249],[561,421]];
    let tracks="",badges="";
    const code="SABT";
    const base=grain?CanalRoads:StoneRoads;
    cap.edges.forEach(([from,to],i)=>{
      const [x,y]=mid[i], [x1,y1]=nodes[code.indexOf(from)], [x2,y2]=nodes[code.indexOf(to)];
      const d=flat?`M${x1} ${y1}L${x2} ${y2}`:base[i];
      const used=r.used[i], max=r.capacity[i], excess=used>max;
      const color=excess?red:used?teal:"#716247";
      const w=flat?9:5;
      tracks+=stroke(d,s.edge===i?"#edb653":paper,w+(s.edge===i?9:4))+stroke(d,color,w,used?"":'stroke-dasharray="12 13"');
      if (flat) {
        const angle=Math.atan2(y2-y1,x2-x1);
        tracks+=path("M-12 -12L13 0L-12 12Z",color,paper,1.8,
          `transform="translate(${x2-53*Math.cos(angle)} ${y2-53*Math.sin(angle)}) rotate(${angle*180/Math.PI})"`);
      }
      const amount=flat?used+" / "+max:max;
      const half=flat?56:excess?31:23;
      badges+='<g data-edge="'+i+'" role="button" tabindex="0" aria-pressed="'+(s.edge===i)+'" aria-label="'+explainEdge(s,r,i)+'">'+
        '<rect x="'+(x-half)+'" y="'+(y-18)+'" rx="9" width="'+(half*2)+'" height="37" fill="'+paper+'" stroke="'+color+'" stroke-width="2.5"/>'+
        label(x,y+8,(excess?"! ":"")+amount,flat?22:21,color)+"</g>";
    });
    const pins=nodes.map(([x,y],i)=>{
      const title=towns[i][2];
      if (!flat && !grain && i===3) return pin(x,y,"T "+title,7,-29,"middle",true);
      if (!flat) return pin(x,y,code[i]+" "+title,0,-22,"middle",i===0||i===3);
      return dot(x,y,25,ink,paper,3)+label(x,y+9,code[i],26,paper,"middle",ink)+
        label(x,y+(i===1?-37:54),title,21,ink);
    }).join("");
    if (!flat) return tracks+badges+pins;
    const legend=grain?t("已分配 / 本轮运力","Assigned / Capacity"):t("本次载重 / 承重上限","Load / Limit");
    const banner=label(460,43,legend,25,ink);
    let foot=stroke("M55 454H865","#bbaa88",1.3);
    if (!s.scanned) {
      pathNames().forEach((title,i)=>{
        const x=182+i*278;
        foot+=label(x,505,title+"  "+routeCodes[i],22)+
          label(x,552,grain?t("分配 ","Load ")+r.loads[i]:i===s.choice?t("石重 ","Stone ")+s.weight:t("未选","Not selected"),23,teal);
      });
      foot+=label(460,606,t("有叹号的路段已超限。沿箭头追踪共用路段。","Follow the arrows. An exclamation mark means overload."),20);
    } else if (grain) {
      foot+=label(69,510,t("转运量","Via"),21,ink,"start")+label(69,559,t("最多送达","Best total"),21,ink,"start");
      r.trials.forEach(({total},i)=>{
        const x=244+i*114;
        foot+=label(x,510,i,23)+label(x,559,total,26,total===r.split?red:teal);
      });
      foot+=label(460,610,t("固定转运量，再把剩余运力分给两条直达线。","Fix the transfer load. Fill the two direct routes with what remains."),21);
    } else {
      pathNames().forEach((title,i)=>{
        const x=184+i*276;
        foot+=label(x,503,title+"  "+routeCodes[i],22)+
          label(x,553,cap.routes[i].map(j=>r.capacity[j]).join(" · ")+"  →  "+r.limits[i],24,r.winners.includes(i)?red:teal);
      });
      foot+=label(460,608,t("沿每条路取最小值，再在三条路中取最大值。","Take each path’s minimum. Pick the largest of those minima."),21);
    }
    return banner+tracks+badges+pins+foot;
  }
  let background="", loaded="";
  function draw(info,result) {
    const s=state();
    $("plot").disabled=!paired(id)&&!s.compared;
    $("plot").textContent=info.plot;
    $("plot").setAttribute("aria-pressed",s.plot);
    $("atlas").setAttribute("aria-pressed",!s.plot);
    const svg=$("map");
    svg.setAttribute("role",paired(id)?"group":"img");
    $("inspection").hidden=!paired(id);
    const key=id+en+s.plot;
    if (key!==loaded) {
      loaded=key;
      background=s.plot ? '<rect width="920" height="650" fill="#fbf4de"/>' :
        id==="canal" ? VoyagesCanal(en) : id==="stone" ? VoyagesStone(en) :
        id==="fish" ? VoyagesCoast(en) : VoyagesSea(en,id==="ice");
      svg.innerHTML=background+frame+'<g id="overlay"></g>';
    }
    const title=info.route+" · "+(s.plot ? info.plot : t("示意图","Sketch"));
    svg.setAttribute("aria-label",title);
    $("zoomTitle").textContent=title;
    const overlay=$("overlay");
    if (paired(id)) {
      overlay.innerHTML=networkPlate(s,result);
      $("inspection").textContent=s.edge===null ? t("点图上任一数字，核对这段路的限额和用量。","Select a number to inspect a segment.") : explainEdge(s,result,s.edge);
      $("caption").textContent=s.plot ? info.rule+" "+t("“同图”沿用 B → T 的限额，换一种货物再试。","Swap cargo to keep the B → T limit and try the other task.") : info.history;
      return;
    }
    if (s.plot) {
      const graph={fish:fishChart,ice:iceChart,tea:teaChart}[id];
      overlay.innerHTML=label(460,57,info.plot+"　·　"+info.param+" "+s.value+unit(),28,red)+graph(result.rows);
    } else overlay.innerHTML=routeMap();
    const rules={
      fish:t("离驿时刻取车到与马备好两个时刻的较大值。到下一站时，再加这一段的车程。","Leave at the later of cart arrival and horse readiness. Then add the next driving time."),
      ice:t("每到一站，用上站的余量减去本段受热格数乘每格损耗，最低为零。最后比较三种余量。","At each stop subtract heat units × loss per unit, stopping at zero. Compare final loads."),
      tea:t("到得早就等开闸，在时段内立即进闸，超过截止时刻就等下一轮。最后加上过闸用时。","Wait for opening, enter during the window, or wait for the next cycle. Then add lock time.")
    };
    $("caption").textContent=s.plot ? rules[id] : info.history;
  }

  function table({rows,winners}) {
    const headers=id==="ice" ? (en?["Lining","Load","Lost","Left"]:["装法","装冰","融掉","送到"]) :
      id==="fish" ? (en?["Relay","Arrive","Wait","End"]:["驿站","到驿","等马","送达"]) :
        (en?["Gate","Arrive","Wait","Dock"]:["船闸","到闸","等待","入坞"]);
    const head=headers.map(h=>"<th>"+h+"</th>").join("");
    const body=rows.map((row,i)=>{
      const a = id==="ice" ? [row.trace[0],row.loss] : [row.trace[id==="fish"?2:1],row.wait];
      const cells=[name(i),...a,row.score].map(v=>"<td>"+v+"</td>").join("");
      return '<tr class="'+(winners.includes(i)?"best":"")+'">'+cells+'</tr>';
    }).join("");
    return "<table><thead><tr>"+head+"</tr></thead><tbody>"+body+"</tbody></table>";
  }
  function capacityChoices() {
    const slider=(i,title,min)=>'<label class="dispatch">'+title+
      '<input type="range" data-load="'+i+'" min="'+min+'" max="'+cap.max+'" step="1"><output></output></label>';
    const lines=pathNames().map((title,i)=>id==="canal"?
      slider(i,title+" "+routeCodes[i],0):
      '<button class="whole" data-choice="'+i+'"><strong>'+title+" "+routeCodes[i]+'</strong><small></small></button>');
    if (id==="stone") lines.push(slider("weight",t("整石重量","Weight"),1));
    return lines.join("");
  }
  function currentReport(s,r) {
    if (!picked(s)) return id==="canal" ? t("先拖动三队的分配量。图中数字为每段上限。","Assign the loads. Numbers on the map are limits.") :
      t("先选路线。整块石头不能拆开分给几条路。","Pick a route. The stone must travel in one piece.");
    if (r.over.length) {
      const issues=r.over.map(i=>cap.edges[i]+" "+r.used[i]+" > "+r.capacity[i]).join(t("、",", "));
      return t("超限　","Overloaded  ")+issues+t("。请调整方案。",". Adjust the plan.");
    }
    if(s.scanned && id==="canal" && r.total===r.split)
      return t("已送达 ","Delivered ")+r.total+t(" 份。哪一处上限说明不能再多送？"," units. Which limit proves this is optimal?");
    return id==="canal" ? t("可送达 ","Deliverable ")+r.total+t(" 份。还能多送一份吗？"," units. Can you add one more?") :
      t("可以通过。试试再加重一份。","It fits. Try a heavier stone.");
  }
  function capacityResult(s,r) {
    if (id==="stone") {
      const can=r.limits.flatMap((n,i)=>n>=s.weight?[pathNames()[i]]:[]);
      return t("整石最多 ","Largest stone ")+r.single+t(" 份。当前可走　"," units. Now possible  ")+
        (can.join(t("、",", "))||t("无","None"));
    }
    const combined=r.capacity[0]+r.capacity[1], finish=r.capacity[2]+r.capacity[4];
    return t("起点最多发 ","Can send ")+combined+t("，终点最多收 "," and receive ")+finish+
      t("。实配可达 ",". Best plan delivers ")+r.split+t(" 份。"," units.");
  }
  function showCapacity(s,info,r) {
    $("choices").querySelectorAll("[data-load]").forEach(input=>{
      const k=input.dataset.load;
      const n=k==="weight"?s.weight:s.loads[k];
      input.value=n;
      input.nextElementSibling.textContent=n;
    });
    $("choices").querySelectorAll(".whole small").forEach((el,i)=>{
      el.textContent=cap.routes[i].map(j=>r.capacity[j]).join(" · ");
    });
    $("message").textContent=currentReport(s,r);
    $("comparison").hidden=!s.scanned;
    $("comparison").textContent=s.scanned?capacityResult(s,r):"";
    $("run").disabled=!picked(s);
    $("run").textContent=!s.compared ? t("逐段核对","Check loads") :
      !s.scanned ? t("比较所有方案","Find the best") : t("写下证据","Record evidence");
    $("ranges").hidden=!s.scanned || id!=="canal";
    if (!$("ranges").hidden) {
      $("ranges").innerHTML=r.trials.map(({loads},i)=>'<button data-trial="'+i+
        '" aria-pressed="'+loads.every((n,j)=>n===s.loads[j])+'">'+t("试转 ","Via ")+i+'</button>').join("");
    }
    $("swap").textContent=id==="canal"?t("同图运石","Try stone"):t("同图运粮","Try grain");
    if ($("memo").value!==s.memo) $("memo").value=s.memo;
    draw(info,r);
  }
  function printCapacity(s,line) {
    const r=dispatch(s);
    const labels=cap.edges.map((e,i)=>e+" "+r.capacity[i]).join("   ");
    line("p",t("各段上限　","Limits  ")+labels);
    if (id==="stone") line("p",t("石重 ","Weight ")+s.weight+t(" 份　·　路线 "," units · Route ")+(picked(s)?routeCodes[s.choice]:"____"));
    else line("p",pathNames().map((n,i)=>n+" "+routeCodes[i]+"  "+(picked(s)?s.loads[i]:"____")).join("     "));
    if (picked(s)) line("p",currentReport(s,r));
    if (s.scanned) line("p",capacityResult(s,r));
  }
  function render() {
    const s=state(), info=story();
    const suffix=t("","?lang=en");
    $("tang").href="lychee.html"+suffix;
    $("atlas").href="atlas.html?case="+id+t("","&lang=en");
    $("back").href="mission.html"+suffix;
    document.querySelectorAll("nav button").forEach(b=>b.setAttribute("aria-pressed",b.dataset.id===id));
    for(const key of ["route","task","brief","prompt"]) $(key).textContent=info[key];
    $("parameter").textContent=info.param;
    $("question").textContent=info.title;
    $("value").max=paired(id)?cap.max:limit[id];
    $("value").value=s.value;
    $("amount").textContent=s.value+(paired(id)?t(" 份"," units"):unit());
    $("swap").hidden=!paired(id);
    if ($("choices").dataset.case!==id+en) {
      $("choices").innerHTML=paired(id)?capacityChoices():plans[id].map((p,i)=>
        '<button data-choice="'+i+'"><strong>'+name(i)+'</strong><small>'+description(p)+'</small></button>'
      ).join("")+'<p class="hint">'+info.rule+'</p>';
      $("choices").dataset.case=id+en;
    }
    $("choices").querySelectorAll("button").forEach((b,i)=>b.setAttribute("aria-pressed",i===s.choice));
    document.querySelector("aside").classList.toggle("compared",s.compared);
    if (paired(id)) return showCapacity(s,info,dispatch(s));
    const result=compare(id,s.value);
    $("comparison").hidden=!s.compared;
    $("comparison").innerHTML=s.compared ? table(result) : "";
    const best=result.winners.length>1 ? t("并列","Tie") : id==="ice" ? t("剩冰最多","Most ice") : t("最早","Earliest");
    const suggestion=s.scanned ? t("点区间，试相邻值。","Test both sides of a boundary.") :
      t("拖动滑块，何时改选？","Move the slider. When would you switch?");
    $("message").textContent=s.compared ?
      t("你选了 ","Your pick ")+name(s.choice)+"　·　"+best+" "+names(result.winners)+t("。 ",". ")+suggestion :
      s.choice===null ? info.hint : t("你的预测是 ","Your prediction is ")+name(s.choice)+t("。先估一估结果，再运行比较。",". Estimate the outcome before comparing.");
    $("run").disabled=s.choice===null;
    $("run").textContent=!s.compared ? t("比较方案","Compare") :
      s.scanned ? t("写下证据","Record evidence") : t("逐一试遍，找改选点","Find all switches");
    $("ranges").hidden=!s.scanned;
    if (s.scanned) {
      $("ranges").innerHTML=ranges(id).map(({from,to,winners})=>
        '<button data-range="'+from+'" aria-pressed="'+(s.value>=from&&s.value<=to)+'">'+
        (from===to?from:from+"–"+to)+" · "+names(winners)+'</button>').join("");
    }
    if ($("memo").value!==s.memo) $("memo").value=s.memo;
    draw(info,result);
  }
  function language() {
    document.documentElement.lang=en?"en":"zh-CN";
    for(const [el,zh] of words) el.textContent=t(zh,el.dataset.en);
    document.title=t("东西方极限运输 · 地图实践","A Race to Deliver · Map mission");
    $("lang").textContent=t("English","中文");
    $("lang").lang=t("en","zh-CN");
    render();
  }
  document.querySelector("nav").addEventListener("click",e=>{
    const b=e.target.closest("button");
    if (!b || b.dataset.id===id) return;
    id=b.dataset.id;
    $("memoBox").open=false;
    render();
  });
  $("choices").onclick=e=>{
    const b=e.target.closest("button");
    if (!b) return;
    state().choice=Number(b.dataset.choice);
    render();
  };
  $("choices").oninput=e=>{
    const k=e.target.dataset.load;
    if (k==="weight") state().weight=Number(e.target.value);
    else state().loads[k]=Number(e.target.value);
    render();
  };
  $("swap").onclick=()=>{
    const q=state().value;
    id=id==="canal"?"stone":"canal";
    state().value=q;
    state().plot=true;
    $("memoBox").open=false;
    render();
  };
  $("value").oninput=e=>{state().value=Number(e.target.value);render();};
  $("memo").oninput=e=>{state().memo=e.target.value;};
  $("run").onclick=()=>{
    const s=state();
    if (!s.compared) {
      s.compared=true;
      s.plot=true;
    } else if (!s.scanned) {s.scanned=true;s.plot=true;}
    else {
      $("memoBox").open=true;
      $("memo").focus();
      return;
    }
    render();
    if (innerWidth<=960) $(s.scanned&&!paired(id)?"comparison":"route").scrollIntoView({block:"start"});
  };
  $("ranges").onclick=e=>{
    const b=e.target.closest("button");
    if (!b) return;
    if (b.dataset.trial!==undefined) {
      state().loads=cap.solve(state().value).trials[Number(b.dataset.trial)].loads;
      state().plot=true;
      render();
      $("ranges").querySelector('[data-trial="'+b.dataset.trial+'"]').focus({preventScroll:true});
      return;
    }
    state().value=Number(b.dataset.range);
    render();
    $("value").focus();
  };
  $("atlas").onclick=()=>{state().plot=false;render();};
  $("plot").onclick=()=>{state().plot=true;render();};
  $("reset").onclick=()=>{records[id]={...initial(id),memo:state().memo};render();};
  $("lang").onclick=()=>{en=!en;language();};
  $("dark").onclick=()=>{$("dark").setAttribute("aria-pressed",document.body.classList.toggle("dark"));};
  $("sources").onclick=()=>{
    const info=story();
    $("references").innerHTML="<h3>"+info.route+"</h3><p>"+info.history+"</p><h3>"+t("图据与取舍","Map and sources")+
      "</h3><p>"+info.source+"</p><h3>"+t("怎样计算","Model")+"</h3><p>"+info.rule+"</p>";
    $("archive").showModal();
  };
  $("zoom").onclick=()=>{
    $("large").append($("map"),$("inspection"));
    $("zoomBox").showModal();
  };
  $("zoomBox").addEventListener("close",()=>$("caption").before($("map"),$("inspection")));
  function inspect(e) {
    const edge=e.target.closest("[data-edge]");
    if (!edge) return;
    e.preventDefault();
    const i=Number(edge.dataset.edge), s=state();
    s.edge=s.edge===i?null:i;
    draw(story(),dispatch(s));
    if (e.type==="keydown") $("overlay").querySelector('[data-edge="'+i+'"]').focus();
  }
  $("map").onclick=inspect;
  $("map").onkeydown=e=>{if (e.key==="Enter" || e.key===" ") inspect(e);};
  for (const b of document.querySelectorAll("[data-close]")) b.onclick=()=>b.closest("dialog").close();
  $("print").onclick=()=>window.print();
  window.addEventListener("beforeprint",()=>{
    const info=story(), s=state(), el=$("evidence");
    el.replaceChildren();
    const line=(tag,text)=>{
      const node=document.createElement(tag);
      node.textContent=text;
      el.append(node);
    };
    line("h3",info.title);
    if (!s.compared) line("p",info.brief);
    if (paired(id)) printCapacity(s,line);
    else {
      line("p",info.param+" "+s.value+unit()+"　·　"+t("我的选择 ","My pick ")+(s.choice===null?"____":name(s.choice)));
      if (s.compared) el.insertAdjacentHTML("beforeend",table(compare(id,s.value)));
      else plans[id].forEach(p=>line("p",t(...p.name)+"　"+description(p)));
    }
    line("p",info.rule);
    line("h3",info.prompt);
    if (s.memo) line("p",s.memo);
    else {
      line("p",t("小组 __________　姓名 __________　写出两次试算的证据。","Group __________   Name __________   Show evidence from two trials."));
      const ruled=document.createElement("div");
      ruled.className="ruled";
      el.append(ruled);
    }
    line("p",t("示意图与模拟数据　·　仅用于课堂比较","Schematic map and simulated data for classroom comparison"));
  });
  document.addEventListener("keydown",e=>{
    if (e.ctrlKey || e.altKey || e.metaKey || e.repeat || document.querySelector("dialog[open]") ||
        e.target.closest("input,textarea,summary") || !["PageUp","PageDown"].includes(e.key)) return;
    const s=state();
    if (!picked(s)) return;
    e.preventDefault();
    if (e.key==="PageUp") {
      if (s.scanned) s.scanned=false;
      else s.plot=s.compared=false;
      render();
    } else $("run").click();
  });
  if (query.get("theme")==="dark") $("dark").click();
  language();
})();
