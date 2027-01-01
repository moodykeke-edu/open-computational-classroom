"use strict";

(() => {
  const $ = id => document.getElementById(id);
  const query = new URLSearchParams(location.search);
  const M = AtlasModel, canvas = $("canvas");
  const labels = Array.from(document.querySelectorAll("[data-en]"), e => [e, e.textContent]);
  const sessions = new Map();
  let en = query.get("lang") === "en", session, scene, book;
  let from = 0, to = 1, chosen = null, stroke = null, pointer = null;
  let rows, algo = 1, tick = 0, timer = null;
  const t = (zh, eng) => en ? eng : zh;
  const tr = pair => pair[Number(en)];
  const point = i => M.point(scene, book, i);
  const name = i => tr(point(i).name);
  const unit = () => tr(scene.unit);
  const route = r => name(r.from) + " → " + name(r.to);
  const desc = list => list.map(name).join(" → ");
  const status = text => $("status").textContent = text;
  const pressed = (id, on) => $(id).setAttribute("aria-pressed", on);
  const button = (id, text, cls = "") => '<button id="' + id + '" class="' + cls + '">' + text + '</button>';
  const click = (id, fn) => $(id).onclick = fn;
  const press = (id, text, on) => '<button data-key="'+id+'" aria-pressed="'+on+'">'+text+'</button>';
  const time = row => row.found ? row.cost + " " + unit() : t("不通","No path");
  const pathText = row => row.found ? desc(row.path) : t("未连接起终点","Start and finish are disconnected");
  const list = (root, fn) => root.onclick = e => {
    const el = e.target.closest("[data-key]");
    if (el) fn(el.dataset.key);
  };

  globalThis.occIdeaSample=()=>{
    if(session.step<2 || !rows.every(p=>p.found))return {
      title:["少画几段，路费一定更低吗？先给两种走法估价。","Do fewer legs cost less? Estimate two trips."],
      names:[["走法甲","Plan A"],["走法乙","Plan B"]],
      labels:[["段数","Legs"],["预计路费","Estimated cost"],["等候","Wait"]],
      rows:[[2,12,0],[4,8,0]], weight:[0,-1,0],alternative:[-3,-1,0],example:true
    };
    return {
      title:["同一张路网，经过站点也收费呢？","What if each stop costs extra?"],
      labels:[["中途站数","Stops"],["段数","Legs"],["路费","Cost"]],
      names:[["少走路段","Fewest legs"],["低代价","Low cost"]],
      rows:rows.map(p=>[Math.max(0,p.steps-1),p.steps,p.cost]),
      weight:[0,0,-1],alternative:[-10,0,-1]
    };
  };

  function select(id) {
    stop();
    if (!sessions.has(id)) sessions.set(id, {
      book:M.blank(id), undo:[], redo:[], step:0, fade:0, hint:false, ref:false, cost:5
    });
    session = sessions.get(id);
    scene = AtlasScenes.get(id);
    book = session.book;
    from = 0; to = 1; chosen = null;
    language();
  }

  function setStep(n) {
    session.step = Math.max(0, Math.min(n, 2));
    session.fade = session.step;
    session.hint = session.step === 1;
    session.ref = false;
    chosen = null;
    render();
  }

  function remember(imported) {
    session.undo.push({book, imported});
    if (session.undo.length > 40) session.undo.shift();
    session.redo = [];
  }

  function edit(fn) {
    const next = structuredClone(book);
    fn(next);
    if (next.roads.length > M.limits.roads) return status(t("最多 90 段路。","Up to 90 legs."));
    remember(false);
    session.book = book = next;
    render();
  }

  function undo(back) {
    const src = back ? session.undo : session.redo;
    if (!src.length) return;
    const {book:past, imported} = src.pop();
    (back ? session.redo : session.undo).push({book, imported});
    // 手绘和路网共用撤销栈。文字由输入框独立编辑。
    if (!imported) { past.note = book.note; past.prediction = book.prediction; }
    session.book = book = past;
    from = 0; to = 1; chosen = null;
    render();
  }

  function language() {
    document.documentElement.lang = t("zh-CN","en");
    document.title = tr(scene.title) + t(" · 山河绘路"," · Route Studio") + " · OCC";
    for (const [el, zh] of labels) el.textContent = t(zh, el.dataset.en);
    $("lang").textContent = t("English","中文");
    $("home").href = "mission.html" + t("","?lang=en");
    $("scale").href = "mission.html?region=2&bench=1" + t("","&lang=en");
    $("mouse").href = "mission.html?mission=mouse&track=jp22c" + t("","&lang=en");
    $("story").href = scene.id === "lychee" ? "lychee.html" + t("","?lang=en")
      : "voyages.html?case=" + scene.id + t("","&lang=en");
    $("cases").innerHTML = AtlasScenes.ids.map((id,i) =>
      press(id, "<b>0"+(i+1)+"</b>"+tr(AtlasScenes.get(id).title), id === scene.id)).join("");
    $("cases").setAttribute("aria-label", t("选择案例","Case"));
    $("steps").setAttribute("aria-label", t("探究步骤","Inquiry"));
    canvas.setAttribute("aria-label", tr(scene.title) + t("，可在操作栏选择地标和连线"," · use the controls to pick and link landmarks"));
    AtlasScenes.paint($("base"), scene.id, en);
    theme();
    render();
  }

  function theme() {
    const dark = document.documentElement.classList.contains("dark");
    $("theme").textContent = dark ? t("亮屏","Light") : t("暗屏","Dark");
  }

  function overlay() {
    const {fade, hint, ref, step} = session;
    $("base").style.opacity = [1,.38,0][fade];
    $("fade").textContent = [t("底图 · 原色","Full map"),t("底图 · 淡彩","Faint map"),t("仅看路网","Graph only")][fade];
    $("fade").title = t("切换原色、淡彩和图纸","Cycle full, faint and graph views");
    pressed("hint",hint); pressed("ref",ref);
    canvas.setAttribute("class", ["sketch","build","readonly"][step]);
    $("guide").innerHTML = ref ? scene.roads.map(r =>
      '<path d="'+r.d+'" fill="none" stroke="#954613" stroke-width="6" stroke-dasharray="10 6"/>').join("") : "";
    $("ink").style.opacity = step === 0 ? 1 : fade === 2 ? 0 : .48;
    const draw = line => '<polyline points="'+line.join(" ")+'" fill="none" stroke-linecap="round" stroke-linejoin="round"';
    $("ink").innerHTML = book.ink.map(line => draw(line)+' stroke="#fff6db" stroke-width="8"/>'+
      draw(line)+' stroke="#b6331d" stroke-width="4"/>').join("");
    const frame = step === 2 ? rows[algo].frames[tick] : null;
    const path = frame && (tick < rows[algo].frames.length-1 || rows[algo].found) ? frame.path : [];
    const links = step === 0 ? "" : book.roads.map((r,i) => {
      const a = point(r.from), b = point(r.to);
      const on = path.some((p,j) => p === r.from && path[j+1] === r.to);
      const color = r.closed ? "#6a6257" : on ? "#bc391b" : step===1 && from===r.from && to===r.to ? "#7e418d" : "#07595b";
      const d = Math.atan2(b.y-a.y,b.x-a.x);
      const offset = M.edge(book.roads,r.to,r.from) ? 18 : 0;
      let x = (a.x+b.x)/2 - Math.sin(d)*offset, y = (a.y+b.y)/2 + Math.cos(d)*offset;
      let line = "M"+a.x+" "+a.y+" L"+x+" "+y+" "+b.x+" "+b.y;
      const course = fade===0 && !offset && M.edge(scene.roads,r.from,r.to);
      let angle = Math.atan2(b.y-y,b.x-x);
      if (course) {
        line = course.d;
        const arc = document.createElementNS(canvas.namespaceURI,"path");
        arc.setAttribute("d",line);
        const half = arc.getTotalLength()/2;
        ({x,y}=arc.getPointAtLength(half));
        const ahead = arc.getPointAtLength(half+20);
        angle = Math.atan2(ahead.y-y,ahead.x-x);
      }
      return '<g data-road="'+i+'"><title>'+route(r)+" · "+r.cost+" "+unit()+'</title>'+
        '<path d="'+line+'" stroke="#fffcf1" stroke-width="9" fill="none"/>'+
        '<path d="'+line+'" stroke="'+color+'" stroke-width="'+(on?7:4)+'" fill="none" '+(r.closed?'stroke-dasharray="4 7"':'')+'/>'+
        '<g transform="translate('+x+' '+y+')"><path d="M28 0L14 9V-9Z" transform="rotate('+(angle*180/Math.PI)+')" fill="'+color+'" stroke="#fff7db" stroke-width="1.5"/>'+
        '<rect x="-15" y="-13" rx="5" width="30" height="26" fill="'+color+'" stroke="#fff7db" stroke-width="1.5"/>'+
        '<text fill="white" text-anchor="middle" y="6">'+(r.closed?"×":r.cost)+'</text></g></g>';
    }).join("");
    const markers = [];
    for (let i=0; i<scene.points.length+book.extra.length; i++) {
      const kept = book.stops.includes(i);
      if (i>=2 && !hint && !ref && (step===0 || !kept)) continue;
      const {x,y} = point(i), end = i<2;
      const hot = frame && frame.current===i;
      const color = end ? i===0 ? "#065452" : "#a42c1a" : !kept ? "#fff9e7" :
        frame?.open.includes(i) ? "#a15c06" : frame?.closed.has(i) ? "#196f8c" : "#234340";
      const left = x>730 || (scene.id==="lychee" && [2,3,4,5,8].includes(i));
      const side = left ? -1 : 1;
      const selected = step===1 && chosen===i;
      markers.push('<g data-stop="'+i+'" transform="translate('+x+' '+y+')">'+
        (hot||selected?'<circle r="22" fill="none" stroke="#bd391e" stroke-width="4"/>':'')+
        '<circle r="'+(end?18:kept?12:9)+'" fill="'+color+'" stroke="'+(kept?"#fff9e7":"#885f32")+'" stroke-width="3"/>'+
        (end ? '<text y="6" text-anchor="middle" fill="white">'+(i===0?t("起","S"):t("终","T"))+'</text>' : "")+
        '<text class="label" x="'+side*(end?24:17)+'" y="6" text-anchor="'+(left?"end":"start")+'">'+name(i)+'</text></g>');
    }
    $("net").innerHTML = links + markers.join("");
  }

  function render() {
    stop(); stroke = null; pointer = null;
    const step = session.step;
    rows = M.solve(book); tick = rows[algo].frames.length-1;
    $("steps").innerHTML = [t("描路","Sketch"),t("建图","Model"),t("验算","Test")].map((s,i) =>
      press(i,"<b>0"+(i+1)+"</b>"+s,step===i)).join("");
    $("kicker").textContent = tr(scene.title)+"　/　"+unit();
    $("title").textContent = [t("你会走哪条路？","Which way would you go?"),
      t("哪些地方值得留？","Which stops matter?"),t("少走几段会更快吗？","Do fewer legs save time?")][step];
    $("brief").textContent = tr(scene.brief);
    $("undo").disabled = !session.undo.length; $("redo").disabled = !session.redo.length;
    $("clear").disabled = step === 0 ? !book.ink.length : book.stops.length===2 && !book.roads.length;
    $("clear").textContent = step === 0 ? t("清笔迹","Erase ink") : t("清路网","Reset graph");
    $("actions").innerHTML = "";
    if (step===0) sketchTools();
    if (step===1) buildTools();
    if (step===2) solveTools();
    if (session.ref) reference();
    overlay();
  }

  function writing(id, title, hint) {
    $("tools").insertAdjacentHTML("beforeend", '<label>'+title+'<textarea rows="2" id="'+id+'" maxlength="'+
      (id==="note"?480:160)+'" placeholder="'+hint+'"></textarea></label>');
    $(id).value = book[id];
    $(id).oninput = () => book[id] = $(id).value;
  }

  function sketchTools() {
    $("tools").innerHTML = '<div class="callout"><strong>'+t("先画一笔，再说理由","Trace your hunch")+'</strong>'+
      t("从起点拖到终点。遇到山口、渡口或换乘地，你愿意绕路吗？",
        "Drag from start to finish. Which pass, crossing or transfer would make you take a detour?")+'</div>'+
      '<div class="spread"><span id="sketchInfo">'+t("手绘草图","Sketch")+"　"+book.ink.length+" / "+M.limits.lines+'</span>'+
      button("showStops",t("查看沿途地标","Show landmarks"))+'</div>';
    click("showStops",()=>{session.hint=!session.hint;overlay();});
    writing("prediction",t("我的预测","My prediction"),t("我会经过……，因为……","I would go via … because …"));
    $("actions").innerHTML = button("sample",t("试用样例","Try example"))+button("next",t("留点连线 →","Build graph →"),"primary");
    click("sample", sample);
    click("next",()=>setStep(1));
    status(t("笔迹保留在底图上。也可直接进入建图，用列表选择地标。","Keep your sketch or go directly to Model to select landmarks by name."));
  }

  function sample() {
    const {stops, roads, extra} = M.example(scene);
    session.step=1; session.fade=1; session.hint=false; session.ref=false;
    from=roads[0].from; to=roads[0].to; chosen=null;
    edit(b=>Object.assign(b,{stops,roads,extra}));
    status(t("已载入课堂样例。试着封一段路，再去验算。可撤销。","Example loaded. Close a road and test. Undo to restore your graph."));
  }

  function pick(i) {
    if (chosen === null || chosen === i) {
      chosen = from = i;
      const outgoing = book.roads.find(r => r.from===i);
      to = outgoing?.to ?? (i===1?0:1);
    } else { from = chosen; to = i; chosen = null; }
    if (!book.stops.includes(i)) edit(b=>b.stops.push(i));
    else render();
  }

  function traceInk() {
    const traces = book.ink.map(line=>M.trace(scene,book,line)).filter(a=>a.length>1);
    if (!traces.length) return status(t("同一笔需经过至少两个地标。可以返回描路，或直接点选地标。","Cross at least two landmarks in one stroke, or pick stops manually."));
    [from,to] = traces[0]; chosen = null;
    edit(b=>{
      for (const line of traces) {
        for (const [j,i] of line.entries()) {
          if (!b.stops.includes(i)) b.stops.push(i);
          if (!j || M.edge(b.roads,line[j-1],i)) continue;
          const ref = M.edge(scene.roads,line[j-1],i);
          b.roads.push({from:line[j-1],to:i,cost:ref?.cost ?? session.cost,closed:false});
        }
      }
    });
    status(t("按笔顺连线，折返也保留。样例外的路段暂用 "+session.cost+" "+unit()+"，请逐段核对。",
      "Links follow pen order, including returns. New legs default to "+session.cost+" "+unit()+". Check each time."));
  }

  function buildTools() {
    const r = M.edge(book.roads,from,to), ref = M.edge(scene.roads,from,to);
    const options = selected => book.stops.map(i=>'<option value="'+i+'" '+(selected===i?"selected":"")+'>'+name(i)+'</option>').join("");
    const locations = Array.from({length:scene.points.length+book.extra.length},(_,i)=>press(i,name(i),book.stops.includes(i)));
    const help = chosen === null ?
      t("点两处地标，定方向和时间。点空白可自设站点。","Pick two stops, set time and link. Tap empty map space for a new stop.") :
      t("已选 "+name(chosen)+"，请点下一站。","From "+name(chosen)+". Pick a destination.");
    $("tools").innerHTML =
      '<div class="spread">'+button("trace",t("沿笔迹建图","Trace sketch"))+button("sample",t("载入样例","Use example"))+
      '<b class="small">'+book.stops.length+t(" 点　"," stops · ")+book.roads.length+t(" 段"," legs")+'</b></div>'+
      '<div class="callout">'+help+'</div>'+
      '<details id="picker"><summary>'+t("从列表选点或改路","Pick a stop or edit a leg")+'</summary>'+
      '<div class="row" id="locations">'+locations.join("")+'</div>'+
      '<div class="row" id="inventory">'+book.roads.map((leg,i)=>press(i,route(leg)+" · "+(leg.closed?"×":leg.cost),r===leg)).join("")+'</div></details>'+
      '<div id="roads"><select id="from" aria-label="'+t("出发","From")+'">'+options(from)+'</select>'+
      button("switch","→")+'<select id="to" aria-label="'+t("到达","To")+'">'+options(to)+'</select></div>'+
      '<div class="spread"><label><input id="weight" type="number" min="1" max="99" step="1" value="'+(r?.cost??ref?.cost??session.cost)+'"> '+unit()+'</label>'+
      button("link",r?t("修改时间","Update"):t("连成一段","Link stops"),"primary")+'</div>'+
      '<div class="row">'+(r?button("block",r.closed?t("通行","Reopen"):t("封路","Close leg"))+button("unlink",t("删路","Delete leg")):"")+
      (from>1?button("remove",t("删去出发点","Delete origin stop")):"")+'</div>';
    $("trace").disabled = !book.ink.length;
    $("switch").title = t("交换方向","Reverse direction");
    click("trace",traceInk); click("sample",sample);
    list($("locations"), k=>{ pick(Number(k)); $("picker").open=true; });
    list($("inventory"), k=>selectLeg(Number(k)));
    $("from").onchange = ()=>{ from=Number($("from").value); chosen=null; render(); };
    $("to").onchange = ()=>{ to=Number($("to").value); chosen=null; render(); };
    click("switch",()=>{ [from,to]=[to,from]; chosen=null; render(); });
    click("link",()=>{
      const cost = $("weight").valueAsNumber;
      if (!Number.isInteger(cost) || cost<1 || cost>99) return status(t("请输入 1 至 99 的整数。","Enter a whole number from 1 to 99."));
      if (from===to) return status(t("请选不同的出发点和到达点。","Choose two different stops."));
      session.cost=cost; chosen=null;
      edit(b=>{
        if (r) M.edge(b.roads,from,to).cost=cost;
        else b.roads.push({from,to,cost,closed:false});
      });
    });
    if (r) {
      click("block",()=>edit(b=>M.edge(b.roads,from,to).closed=!r.closed));
      click("unlink",()=>edit(b=>b.roads.splice(book.roads.indexOf(r),1)));
    }
    if (from>1) click("remove",()=>{
      const old=from; chosen=null; from=0; to=1;
      edit(b=>M.remove(scene,b,old));
    });
    $("actions").innerHTML = button("back",t("← 描路","← Sketch"))+button("next",t("比较算法 →","Test routes →"),"primary");
    click("back",()=>setStep(0)); click("next",()=>setStep(2));
    status((ref ? t("样例用时 ","Example time ")+ref.cost+" "+unit() : t("自拟路段，请估计用时。","New leg. Estimate its time."))+
      t("　箭头表示单向，点路段数字可修改。"," · One-way links. Click a number to edit."));
  }

  function selectLeg(i) {
    ({from,to}=book.roads[i]); chosen=null;
    session.step=1;
    render();
  }

  function stop() {
    clearInterval(timer); timer = null;
    if ($("play")) $("play").textContent = t("播放","Play");
  }
  function seek(n) {
    const row = rows[algo];
    tick = Math.max(0,Math.min(n,row.frames.length-1));
    const f = row.frames[tick];
    $("timeline").value = tick;
    $("detail").textContent = tick===row.frames.length-1 ? pathText(row) :
      name(f.current)+t("　已展开 "," · Expanded ")+f.closed.size+t("　待查 "," · Waiting ")+f.open.length;
    $("meter").textContent = tick+" / "+(row.frames.length-1);
    if (tick === row.frames.length-1) stop();
    overlay();
  }

  function solveTools() {
    const [b,d] = rows;
    const verdict = !d.found ? t("还没有从起点通往终点的路。检查箭头方向和封路标记。","No route yet. Check one-way links and closures.") :
      b.cost===d.cost ? t("两次用时相同。如果改一个路段的时间呢？","Same time. What if one leg took longer?") :
      b.steps===d.steps ? t("同样的段数，节省 "+(b.cost-d.cost)+" "+unit()+"。",
        "Same leg count, saving "+(b.cost-d.cost)+" "+unit()+".") :
      t("多走 "+(d.steps-b.steps)+" 段，节省 "+(b.cost-d.cost)+" "+unit()+"。",
        (d.steps-b.steps)+" extra legs save "+(b.cost-d.cost)+" "+unit()+".");
    $("tools").innerHTML = '<div id="sums"><span>'+t("算法","Search")+'</span><span>'+t("段数","Legs")+'</span><span>'+
      unit()+'</span><span>'+t("展开点","Expanded")+'</span>'+
      rows.map((r,i)=>press(i,'<strong>'+(i?"Dijkstra":"BFS")+'</strong><span>'+(r.found?r.steps:"—")+
        '</span><b>'+(r.found?r.cost:"—")+'</b><span>'+r.expanded+'</span>',i===algo)).join("")+'</div>'+
      '<div id="distance">'+verdict+'</div>'+
      '<div class="row">'+button("play",t("播放","Play"))+'<input type="range" id="timeline" aria-label="'+t("逐步搜索","Search frame")+
      '" min="0" max="'+(rows[algo].frames.length-1)+'"><span id="meter"></span></div>'+
      '<div class="callout" id="detail" role="status"></div>'+
      '<div class="small">'+(algo===0?t("BFS 按段数一层层找，同层按连线顺序。","BFS visits by leg count, breaking ties in link order."):
        t("Dijkstra 每次展开累计用时最少的候选点。","Dijkstra expands the candidate with the least time so far."))+'</div>';
    list($("sums"),key=>{algo=Number(key);render();});
    $("timeline").oninput = ()=>{stop();seek(Number($("timeline").value));};
    click("play",()=>{
      if (timer!==null) return stop();
      if (tick === rows[algo].frames.length-1) seek(0);
      $("play").textContent=t("暂停","Pause");
      timer=setInterval(()=>seek(tick+1),850);
    });
    seek(tick);
    writing("note",t("我的证据","Evidence"),t("我只改了……，结果从……变为……","I changed … and observed …"));
    $("actions").innerHTML = button("back",t("← 改一段","← Edit a leg"))+button("paper",t("打印证据","Print evidence"),"primary");
    click("back",()=>setStep(1)); click("paper",printSheet);
    status(t("点算法切换路线。红线为当前路径，金色待查，蓝色已展开。","Pick a row. Red shows the current path, ochre is waiting and blue is expanded."));
  }

  function reference() {
    const {missing,added,changed} = M.compare(scene,book);
    const items = scene.roads.map(r=>route(r)+" · "+r.cost).join("　/　");
    const ref = M.solve(M.example(scene))[1];
    $("tools").insertAdjacentHTML("beforeend",'<details open><summary>'+
      t("赭色虚线 · 课堂样例","Ochre dashes · example")+'</summary><p>'+
      t("样例中另有 "+missing.length+" 段，自拟 "+added.length+" 段，时间或通行不同 "+changed.length+" 段。",
        missing.length+" omitted, "+added.length+" new, "+changed.length+" changed.")+
      " "+t("样例最快 ","Example minimum ")+time(ref)+'</p><p class="small">'+items+'</p></details>');
  }

  function coords(e) {
    const p = canvas.createSVGPoint();
    p.x=e.clientX; p.y=e.clientY;
    const {x,y} = p.matrixTransform(canvas.getScreenCTM().inverse());
    return [Math.round(x),Math.round(y)];
  }
  const inside = ([x,y]) => x>=0 && x<=920 && y>=0 && y<=650;
  canvas.onpointerdown = e => {
    if (!e.isPrimary || e.button!==0) return;
    const p = coords(e);
    if (!inside(p)) return;
    if (session.step===0) {
      if (book.ink.length>=M.limits.lines) return status(t("笔迹已满，请撤销或清除。","Undo a stroke or erase the sketch first."));
      pointer=e.pointerId; stroke=[p];
      canvas.setPointerCapture(pointer);
      $("ink").insertAdjacentHTML("beforeend",'<polyline fill="none" stroke="#a32015" stroke-width="5" stroke-linejoin="round"/>');
    } else if (session.step===1) {
      const marker=e.target.closest("[data-stop]"), leg=e.target.closest("[data-road]");
      if (marker) return pick(Number(marker.dataset.stop));
      if (leg) return selectLeg(Number(leg.dataset.road));
      const n = scene.points.length+book.extra.length;
      for (let i=0; i<n; i++) if (Math.hypot(point(i).x-p[0],point(i).y-p[1])<26) return pick(i);
      if (n>=M.limits.stops) return status(t("已达站点上限。","Stop limit reached."));
      if (chosen===null) {from=chosen=n; to=1;} else {to=n; chosen=null;}
      edit(b=>{ b.extra.push(p); b.stops.push(n); });
    }
  };
  canvas.onpointermove = e => {
    if (pointer!==e.pointerId) return;
    const p=coords(e), last=stroke[stroke.length-1];
    if (!inside(p) || Math.hypot(p[0]-last[0],p[1]-last[1])<3) return;
    if (stroke.length===M.limits.samples) stroke=stroke.filter((_,i)=>i%2===0);
    stroke.push(p);
    $("ink").lastElementChild.setAttribute("points",stroke.join(" "));
  };
  canvas.onpointerup = e => {
    if (pointer!==e.pointerId) return;
    canvas.onpointermove(e);
    const line = stroke; stroke=null; pointer=null;
    if (line.length>1) edit(b=>b.ink.push(line)); else overlay();
  };
  canvas.onpointercancel = canvas.onlostpointercapture = e => {
    if (pointer===e.pointerId) {pointer=null;stroke=null;overlay();}
  };

  let printTick = null;
  function sheet() {
    stop();
    if (session.step===2 && printTick===null) {
      printTick=tick;
      seek(rows[algo].frames.length-1);
    }
    const host = $("sheet");
    host.replaceChildren();
    function add(tag,text) {
      const node=document.createElement(tag);
      node.textContent=text; host.append(node);
    }
    add("h2",tr(scene.title)+t("　·　路线证据单"," · Route evidence"));
    add("p",t("姓名 __________　班级 ______　","Name __________　Class ______　")+tr(scene.brief));
    add("p",t("预测　","Prediction　")+book.prediction);
    if (session.step===2) for (const [i,row] of rows.entries()) {
      add("p",(i?"Dijkstra":"BFS")+"　"+time(row)+"　"+(row.found?row.steps+t(" 段"," legs"):"")+"　"+
        t("展开 ","Expanded ")+row.expanded+"　"+pathText(row));
    }
    if (session.step===2) add("p", t("本图显示　","Map shows　")+(algo?"Dijkstra":"BFS")+
      t("　第 "," · Frame ")+tick+" / "+(rows[algo].frames.length-1)+t(" 步。× 表示封路。"," · × marks a closure."));
    add("p",t("我的证据　","Evidence　")+book.note);
    add("p",t("只改变一个条件。哪条路会先到？写下你的理由。","Change one condition. Which route wins now? Explain."));
  }
  function printSheet() { window.print(); }
  window.onbeforeprint=sheet;
  window.onafterprint=()=>{
    if (printTick!==null) seek(printTick);
    printTick=null;
  };
  click("print",printSheet);
  click("save",()=>{
    const link=document.createElement("a");
    link.href=URL.createObjectURL(new Blob([JSON.stringify(book)],{type:"application/json"}));
    link.download="occ-atlas-"+scene.id+".json";link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),1000);
  });
  click("open",()=>$("file").click());
  $("file").onchange=async()=>{
    const file=$("file").files[0];
    if (!file) return;
    $("file").value="";
    try {
      if (file.size>512000) throw Error("Oversized sketch");
      const next=M.restore(JSON.parse(await file.text()));
      select(next.id);
      remember(true);
      session.book=book=next;
      setStep(book.roads.length?2:0);
      status(t("已读取，算法结果按路网重新计算。","Loaded. Search results recomputed from the saved network."));
    } catch {
      status(t("无法读取。请选择本页保存的路线 JSON。","Cannot read this file. Choose a Route Studio JSON record."));
    }
  };
  click("lang",()=>{en=!en;language();});
  click("theme",()=>{document.documentElement.classList.toggle("dark");theme();});
  click("undo",()=>undo(true)); click("redo",()=>undo(false));
  click("clear",()=>{
    from=0;to=1;chosen=null;
    edit(b=>{
      if (session.step===0) b.ink=[];
      else { b.stops=[0,1]; b.roads=[]; b.extra=[]; }
    });
  });
  click("fade",()=>{session.fade=(session.fade+1)%3;overlay();});
  click("hint",()=>{session.hint=!session.hint;overlay();});
  click("ref",()=>{session.ref=!session.ref;render();});
  list($("cases"),select); list($("steps"),key=>setStep(Number(key)));
  document.addEventListener("visibilitychange",()=>{if(document.hidden)stop();});
  window.addEventListener("pagehide",stop);
  document.onkeydown = e => {
    if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    if (["PageUp","PageDown"].includes(e.key)) {
      e.preventDefault(); setStep(session.step+(e.key==="PageUp"?-1:1));
    }
    if ((e.ctrlKey||e.metaKey) && e.key.toLowerCase()==="z") {e.preventDefault();undo(!e.shiftKey);}
  };
  select(AtlasScenes.ids.includes(query.get("case"))?query.get("case"):"lychee");
})();
