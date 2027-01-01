"use strict";

function enlargeScene() {
  $("sceneName").textContent = $("missionQuestion").textContent;
  $("scenePlate").replaceChildren($("missionDrawing").firstElementChild);
  $("sceneZoom").showModal();
}
$("sceneClose").onclick = () => $("sceneZoom").close();
$("sceneZoom").addEventListener("close", () => {
  $("missionDrawing").replaceChildren($("scenePlate").firstElementChild);
});

// The same block is either subdivided in place or retained inside a larger region.
function cityTrial(detail, level, alley) {
  const n = (detail ? scalesFor("city") : [9, 27, 81])[level];
  const grid = detail ? Engine.missionGrid(defaultPlan("city"), n) : Engine.cityRegion(n);
  if (detail && level === 2 && alley) {
    for (let x = 15; x < 30; x++) grid.costs[Engine.idx(n, x, 19)] = 1;
  }
  return { grid, unit: detail ? n / 9 : 1 };
}

function drawCityAtlas(svg, trial, mode, alley) {
  const { grid, unit } = trial, n = grid.size, s = 450 / n, cells = grid.costs;
  const wide = n > 9 && unit === 1;
  svg.replaceChildren();
  const add = (name, attrs, text, host = svg) => {
    const el = svgNode(name, attrs, text);
    host.append(el);
    return el;
  };
  const label = (x, y, name, size = 13, color = "#1c4347") => add("text", {
    x, y, "font-size": size, "font-weight": 750, "text-anchor": "middle", fill: color,
    stroke: "#fff9e7", "stroke-width": 3.6, "paint-order": "stroke"
  }, name);
  const col = id => id % n, row = id => n - 1 - Math.floor(id / n);
  const cell = id => "M" + col(id) + " " + row(id) + "h1v1h-1Z";
  let board = add("g", { transform: "scale(" + s + ")" });
  const path = (d, fill, stroke = "none", width = 0, more = {}) =>
    add("path", { d, fill, stroke, "stroke-width": width, "stroke-linejoin": "round", ...more }, undefined, board);
  const terrain = ["", "", "", "", "", ""];
  cells.forEach((c, id) => { if (c !== 1) terrain[c] += cell(id); });
  add("rect", { width: n, height: n, fill: mode ? "#fff9e9" : "#e7e4bd" }, undefined, board);
  if (mode < 2 && wide) {
    // Farm strips, woodland and ridges. The only crossing points come from the model.
    const f = n / 27;
    for (let i = 0; i < 31; i++) {
      const x = i * 13.56 % 28 - 1, y = i * 8.27 % 28 - 1;
      const field = add("g", {transform:"scale("+f+") translate("+x+" "+y+") rotate("+(i%5*11-24)+")"},undefined,board);
      for (let j = 0; j < 3; j++) {
        const w = 1.6 + ((i+j)%4)*.45;
        add("rect",{x:0,y:j*.82,width:w,height:.79,rx:.08,fill:["#d0dca8","#eed197","#bed295","#edd9a4","#a6c685"][(i+j)%5]},undefined,field);
        add("path",{d:"M.1 "+(j*.82+.2)+"h"+(w-.2)+"m0 .34h-"+(w-.2),stroke:"#f5efc6","stroke-width":.065},undefined,field);
      }
    }
    const townRoads = "M1.5 13.5Q.4 6.5 2.5 6.5H21Q25 6.5 25.5 13.5T20 21H9Q7 21 7 16.5H1.5V13.5M7 6.5V16.5M7 11.5H21Q25.5 11.5 25.5 13.5H7M7 16.5L21 16.5L25.5 13.5M21 4V21M6 6.5L3 4M11 6.5V10M19 21L24 25";
    const roads = n===27 ? townRoads
      : "M2.5 40.5Q8 40 8 35.5V19Q8 14.5 12 14.5H20L24 16.5H52L57 25.5H70Q74 25.5 74 30V53Q74 64.5 67 64.5H45L40 63.5H24L20 59.5H10Q4 59.5 8 35.5H21L25 33.5H45Q51 33.5 54 42.5H74L78.5 40.5M8 48L7 59M20 14.5V59.5M25 16.5V55L22 60M20 43.5H34L36 40.5H54V16.5M45 16.5V33M48 33V64M54 42.5V62M45 64V79M50 8L54 16M70 26V46";
    for (const [color,w] of [["#bdac7e",.68],["#fff7dc",.51],["#dcc998",.28]]) {
      path(roads,"none",color,w);
      if (n===81) path(townRoads,"none",color,w,{transform:"translate(27 27)"});
    }
    let woods = "", crowns = "";
    for (let i = 0; i < n*3; i++) {
      const x = (i * 17.3) % n, y = (i * 6.93) % n;
      for (const [dx,dy] of [[0,0],[.27,-.2],[.42,.17]]) {
        woods += "M"+(x+dx)+" "+(y+dy)+"a.23 .23 0 1 0 .01 0";
        crowns += "M"+(x+dx-.04)+" "+(y+dy)+"a.16 .16 0 1 0 .01 0";
      }
    }
    path(woods, "#709e60"); path(crowns, "#9abc65");
    const banks = [], bridges = [];
    for (const id of grid.river) {
      if (grid.river.has(id-1)) continue;
      banks[row(id)] = [col(id)+1,row(id)+.5];
      if (cells[id]) bridges.push([col(id)+1,row(id)+.5]);
    }
    const river = "M"+banks[0][0]+" -1L"+banks.join("L")+"L"+banks[n-1][0]+" "+(n+1);
    for (const [color,w] of [["#87b978",3.1],["#f5e4bc",2.55],["#398e98",2.08],["#5bb9bd",1.7]])
      path(river,"none",color,w);
    path(river,"none","#cef2de",.07,{"stroke-dasharray":".65 .75"});
    for (const [x,y] of bridges) {
      path("M"+(x-2)+" "+y+"h4","none","#82492e",.88);
      path("M"+(x-1.92)+" "+y+"h3.84","none","#f6c16c",.62,{"stroke-dasharray":".31 .04"});
    }
    let rock = "", shade = "", roof = "", town = "", jam = "", windows = "", peaks = "";
    cells.forEach((c,id) => {
      const start = "M"+col(id)+" "+(row(id)+1);
      if (!c && !grid.river.has(id)) {
        rock += start+"l.53 -1.16L"+(col(id)+1.12)+" "+(row(id)+1)+"Z";
        shade += start+"l.53 -1.16 .04 1.16Z";
        if (id%3) peaks += start+"m.53 -1.16 .2 .4 -.21 -.12 -.19 .12Z";
      } else if (c>1) {
        const house = start+"m"+(.06+id%3*.055)+" -.08";
        town += house+"v-.58h.73v.58Z";
        windows += house+"m.11 -.11v-.23h.14v.23Zm.31 .11v-.38h.18v.38Z";
        const tile = house+"m-.08 -.53 .18 -.3h.53l.18 .3Z";
        if (c===5) jam += tile;
        else roof += tile;
      }
    });
    path(rock,"#65735c","#506153",.08);path(shade,"#a2a67b");
    path(peaks,"#fff4d4");
    path(town,"#fdf0d3","#ad8355",.09);path(roof,"#dd8b48");path(jam,"#ac412a");path(windows,"#805c48");
    if (n===27) {
      label(132,90,t("北桥","North Br."));
      label(136,291,t("南桥","South Br."));
      label(364,265,t("东市","Market"));
    } else {
      label(64,180,t("西岭","West Ridge")); label(345,201,t("东山口","East Pass"));
      label(131,173,t("河谷","Valley")); label(246,338,t("新城","New Town"));
    }
  }
  if (mode < 2) {
    const w = wide ? 9*s : 450;
    const center = add("svg", { x:(450-w)/2, y:(450-w)/2, width:w, height:w, viewBox:"0 0 450 450" });
    // Keep paint servers unique while the classroom drawing remains under the dialog.
    drawMissionScene(center,"city",{t,svgNode:(name,attrs,text) => {
      if (attrs.id) attrs.id = "atlas-"+attrs.id;
      if (attrs.fill?.startsWith("url(#")) attrs.fill = attrs.fill.replace("#","#atlas-");
      return svgNode(name,attrs,text);
    }});
    if (alley) {
      add("path",{d:"M145 255H305",stroke:"#136955","stroke-width":10});
      add("path",{d:"M145 255H305",stroke:"#fff7c4","stroke-width":2,"stroke-dasharray":"6 4"});
      label(225,277,t("20 米支巷","20 m alley"));
    }
  }
  if (mode) {
    if (mode === 1) {
      board = add("g",{transform:"scale("+s+")"});
      add("rect",{width:n,height:n,fill:"#fffae7","fill-opacity":.44},undefined,board);
    }
    for (const [c,fill] of [[0,"#3e5260"],[3,"#f6c55f"],[5,"#dd795a"]]) path(terrain[c],fill,"none",0,{"fill-opacity": mode === 1 ? .65 : 1});
    if (wide) path([...grid.river].filter(id=>!cells[id]).map(cell).join(""),"#447f9b");
    let lines = "";
    for (let i=1;i<n;i++) lines += "M"+i+" 0v"+n+"M0 "+i+"h"+n;
    path(lines,"none","#425760",.65/s,{"stroke-opacity":.45});
  }
  if (wide) {
    for (const [stroke,width] of [["#fff9dc",3.5],["#704024",1.8]])
      add("rect",{x:150,y:150,width:150,height:150,fill:"none",stroke,"stroke-width":width,"stroke-dasharray":"7 4"});
  }
  const closed = add("path",{transform:"scale("+s+")",fill:"#0a909b","fill-opacity":.42});
  const line = add("g",{fill:"none","stroke-linejoin":"round","stroke-linecap":"round"});
  for (const [id,char,fill] of [[grid.P,"P","#153948"],[grid.B,"B","#ab3b25"]]) {
    const x=(col(id)+.5)*s,y=(row(id)+.5)*s;
    add("circle",{cx:x,cy:y,r:wide?11:15,fill,stroke:"#fffef6","stroke-width":2.4});
    add("text",{x,y:y+5,"text-anchor":"middle","font-size":15,"font-weight":800,fill:"#fff"},char);
  }
  add("path",{d:"M13 426v7h50v-7",fill:"none",stroke:"#fff9e7","stroke-width":6});
  add("path",{d:"M13 426v7h50v-7",fill:"none",stroke:"#20434b","stroke-width":2.4});
  label(38,421,(n/unit/9*100)+t(" 米"," m"),12);
  let order;
  return (result, count) => {
    order ??= [...result.closed].map(cell);
    closed.setAttribute("d", order.slice(0,count).join(""));
    if (count < result.expanded) return;
    const points = result.path.map(id=>[(col(id)+.5)*s,(row(id)+.5)*s]).join(" ");
    const width = n===81 ? 2.9 : 4.5;
    for (const [stroke,w] of [["#fffcee",width+2.8],["#00534f",width]])
      add("polyline",{points,stroke,"stroke-width":w},undefined,line);
  };
}

function cityClockStep(now) {
  let last = now(), min = Infinity, ticks = 0;
  for (let i = 0; i < 65536 && ticks < 4; i++) {
    const time = now();
    if (time > last) {
      min = Math.min(min, time - last);
      ticks++;
    }
    last = time;
  }
  return ticks ? +min.toPrecision(4) : null;
}

const citySamples = 5;
function* measureCity(trials, names, now) {
  const tick = cityClockStep(now), rows = [];
  for (const [level, {grid, unit}] of trials.entries()) {
    for (const algo of names) {
      const opts = { algo, h: "L1", w: 1 };
      const result = Engine.search(grid, { ...opts, stats: true });
      const row = { level, algo, size: grid.size, unit, steps: result.steps, cost: result.cost,
        expanded: result.expanded, discovered: result.g.size, ...result.stats, batch: 0, samples: [], medianMs: null };
      if (tick) {
        const sample = () => {
          const start = now();
          for (let i = 0; i < row.batch; i++) Engine.search(grid, opts);
          return now() - start;
        };
        Engine.search(grid, opts);
        row.batch = 1;
        while (row.batch < 256 && sample() < Math.max(1, tick * 5)) row.batch *= 2;
        for (let i = 0; i < citySamples; i++) {
          yield rows.length;
          row.samples.push(sample());
        }
        const middle = [...row.samples].sort((a,b) => a-b)[Math.floor(citySamples/2)];
        if (middle / tick >= 3 - 1e-6) row.medianMs = middle / row.batch;
      }
      rows.push(row);
    }
  }
  return { rows, tick };
}

function cityBenchCSV({rows, tick}, detail, alley) {
  const header = ["axis","alley_open","side_cells","cell_m","algorithm","heuristic","weight",
    "steps","trip_m","delivery_min","expanded","discovered","candidate_checks","peak_frontier","gh_float64_bytes",
    "observed_clock_step_ms","searches_per_batch","timing_status","median_ms_per_search",
    ...Array.from({length:citySamples}, (_,i) => "batch_" + (i+1) + "_ms")];
  const data = rows.map(r => [detail ? "detail" : "area", Number(alley && r.level === 2), r.size, 100/r.unit,
    r.algo, r.algo === "astar" ? "L1" : "0", Number(r.algo === "astar"), r.steps, r.steps*100/r.unit, r.cost/r.unit,
    r.expanded, r.discovered, r.candidateChecks, r.peakFrontier, r.bufferBytes, tick, r.batch,
    !tick ? "no_tick" : r.medianMs === null ? "too_short" : "ok", r.medianMs,
    ...Array.from({length:citySamples}, (_,i) => r.samples[i])]);
  return [header, ...data].map(row => row.map(experimentLog.csvCell).join(",")).join("\r\n");
}

const regionLab = $("regionLab");
let regionTimer = null, regionMeasure = null;
function stopRegion() {
  clearInterval(regionTimer);
  regionTimer = null;
  if (regionMeasure !== null) clearTimeout(regionMeasure);
  regionMeasure = null;
}
$("regionClose").onclick = () => regionLab.close();
regionLab.addEventListener("close", stopRegion);
window.addEventListener("pagehide", stopRegion);

function cityBenchPanel(host, names, pick) {
  const add = (to, tag, text) => {
    const el = document.createElement(tag);
    if (text !== undefined) el.textContent = text;
    to.append(el);
    return el;
  };
  host.replaceChildren();
  const toolbar = add(host,"div"), metric = add(toolbar,"select");
  toolbar.className = "spread";
  metric.setAttribute("aria-label",t("比较指标","Compare by"));
  for (const [key, zh, en] of [
    ["medianMs","搜索耗时 · ms","Search time · ms"], ["expanded","展开格数","Expanded cells"],
    ["discovered","发现格数","Discovered cells"], ["candidateChecks","候选检查次数","Candidate checks"],
    ["peakFrontier","前沿峰值 · 格","Peak frontier · cells"], ["bufferBytes","g/h 缓冲 · B","g/h buffers · B"]
  ]) add(metric, "option", t(zh,en)).value = key;
  metric.value = "medianMs";
  const rerun = add(toolbar,"button",t("重新测量","Rerun")), save = add(toolbar,"button",t("导出 CSV","Export CSV"));
  const chart = add(host,"div"), status = add(host,"p"), notes = add(host,"details");
  chart.id = "regionBenchRows";
  status.id = "regionBenchStatus";
  status.setAttribute("role","status");
  notes.setAttribute("data-explain","");
  add(notes,"summary",t("怎样测量和读图？","How to read the results"));
  const clock = add(notes,"p");
  add(notes,"p",t(
    "条长按九组中的最大值等比绘制。发现格数包括已展开和仍在等待的格子。前沿峰值是同时等待的最多格数。BFS 每次只取队首，Dijkstra 和 A*（曼哈顿距离，权重 1）每次扫描整个前沿，重复检查也计次。",
    "Bars share the largest of nine values. Discovered cells include expanded and waiting cells. Peak frontier counts the most cells waiting at once. BFS takes one queue head. Dijkstra and A* (Manhattan, weight 1) scan the whole frontier, including repeat checks."));
  add(notes,"p",t(
    "仅统计累计代价 g 和估价 h 两个浮点数组的字节数，每格共 16 B。BFS 未分配这两个数组。队列、集合、映射等另占内存，此列不表示总内存。",
    "Only the cost (g) and estimate (h) arrays are counted, 16 B per cell together. BFS allocates neither. Queues, sets and maps use additional memory. This is not total memory."));
  let report, key, current;
  const time = r => !report.tick ? t("未测","N/A") : r.medianMs === null ? t("过短","Too short")
    : r.medianMs < 0.001 ? "<0.001" : String(+r.medianMs.toFixed(3));
  function paint() {
    if (!report) return;
    const k = metric.value, max = Math.max(...report.rows.map(r => r[k] ?? 0));
    const measure = Array.from(metric.children).find(option => option.value === k).textContent;
    report.rows.forEach((r,i) => {
      const button = chart.children[i], active = r.level === current.level && r.algo === current.algo;
      button.setAttribute("aria-pressed",String(active));
      button.children[2].style.width = (max ? 100 * (r[k] ?? 0) / max : 0) + "%";
      button.children[3].textContent = k === "medianMs" ? time(r) : String(r[k]);
      const label = missionAlgos[r.algo] + " · " + r.size + "×" + r.size + "　";
      button.setAttribute("aria-label", label + measure + " " + button.children[3].textContent);
      if (active) {
        const ms = time(r) + (r.medianMs === null ? "" : " ms");
        const min = +(r.cost/r.unit).toFixed(2);
        status.textContent = label + t(
          `送件 ${min} 分钟，搜索 ${ms}。发现 ${r.discovered} 格，展开 ${r.expanded} 格，检查候选 ${r.candidateChecks} 次，前沿峰值 ${r.peakFrontier} 格。g/h 数组 ${r.bufferBytes} B（仅计两数组）。`,
          `Delivery ${min} min, search ${ms}. Discovered ${r.discovered}, expanded ${r.expanded}, candidate checks ${r.candidateChecks}, peak frontier ${r.peakFrontier}. g/h arrays only · ${r.bufferBytes} B.`);
        clock.textContent = !report.tick ? t("未观测到计时器跳动，仅列出搜索统计。","No clock tick observed. Search counts only.") : t(
          `本机观测到的最小计时步长约 ${report.tick} ms。预热后分 ${citySamples} 组测量，当前每组 ${r.batch} 次，取每次平均耗时的中位数。整组中位数低于 3 个计时步长标为“过短”。仅计搜索，不含建图、绘制和回放。设备负载会影响读数。`,
          `Smallest observed clock step ≈ ${report.tick} ms. After warm-up, median of ${citySamples} batch averages, here ${r.batch} searches per batch. A median batch below 3 ticks is marked “Too short”. Excludes map setup, drawing and replay. Device load affects timing.`);
      }
    });
  }
  function run() {
    report = null;
    chart.replaceChildren();
    clock.textContent = "";
    save.disabled = rerun.disabled = true;
    status.textContent = t("正在预热…","Warming up…");
    const now = () => performance.now();
    const task = measureCity(current.trials, names, now);
    function advance() {
      const until = now() + 12;
      let step;
      do { step = task.next(); } while (!step.done && now() < until);
      if (!step.done) {
        status.textContent = t("搜索实测中","Measuring") + " · " + step.value + " / 9";
        regionMeasure = setTimeout(advance, 0);
        return;
      }
      regionMeasure = null;
      report = step.value;
      if (!report.tick && metric.value === "medianMs") metric.value = "expanded";
      for (const r of report.rows) {
        const button = add(chart,"button");
        add(button,"span",r.size + "×" + r.size);
        add(button,"span",missionAlgos[r.algo]);
        add(button,"i").setAttribute("aria-hidden","true");
        add(button,"b");
        button.onclick = () => pick(r.level, r.algo);
      }
      save.disabled = rerun.disabled = false;
      paint();
    }
    regionMeasure = setTimeout(advance, 0);
  }
  metric.onchange = paint;
  rerun.onclick = run;
  save.onclick = () => {
    const csv = cityBenchCSV(report,current.detail,current.alley);
    experimentLog.download(new Blob(["\uFEFF",csv], {type:"text/csv;charset=utf-8"}), "occ-city-search.csv");
  };
  return selection => {
    current = selection;
    const next = current.detail ? (current.alley ? "alley" : "detail") : "area";
    if (next !== key || !report) run();
    else paint();
    key = next;
  };
}

function openCityScale(initial, measure = false) {
  window.occPause();
  let detail = false, level = initial, alley = false, mode = measure ? 3 : 0, algo = "dijkstra", bench;
  const fmt = x => String(+x.toFixed(2));
  const axis = $("regionAxis"), levels = $("regionLevels"), views = $("regionControls");
  const algorithms = $("regionAlgorithms"), compare = $("regionCompare"), progress = $("regionProgress");
  const setGroup = (host, choices, active, select) => {
    if (!host.children.length) {
      for (let i = 0; i < choices.length; i++) {
        const b = document.createElement("button");
        b.onclick = () => select(i);
        host.append(b);
      }
    }
    choices.forEach((label,i) => {
      const b = host.children[i];
      b.textContent = label;
      b.setAttribute("aria-pressed", String(active === i));
    });
  };
  for (const host of [axis, levels, views, algorithms]) host.replaceChildren();
  const names = ["bfs","dijkstra","astar"];
  const levelsZh = ["初级 · 街区", "中级 · 跨河", "复杂 · 跨城"];
  function render(play = false) {
    stopRegion();
    const trials = [0,1,2].map(i=>cityTrial(detail,i,alley));
    const trial = trials[level], n = trial.grid.size, unit = trial.unit, side = n*100/unit;
    const wide = !detail && level > 0;
    const titles = detail ? t(["原街区","细分 3 倍","细分 5 倍"],["Original","3× finer","5× finer"])
      : t(levelsZh,["Local streets","River crossing","Across town"]);
    $("regionTitle").textContent = t("城市送件 · ","Delivery · ") + titles[level];
    $("regionMap").setAttribute("aria-label", $("regionTitle").textContent);
    const reset = () => { alley = false; render(); };
    setGroup(axis, [t("扩大地域","Larger area"),t("同地细化","Finer detail")], Number(detail), i=>{
      detail = !!i; reset();
    });
    setGroup(levels,titles,level,i=>{ level=i; if (mode !== 3) alley=false; render(); });
    setGroup(views, [t("看实景","Scene"),t("叠网格","Grid"),t("比较路线","Compare"),t("实测性能","Benchmark")],mode,i=>{
      mode=i;
      if (level !== 2) alley=false;
      render();
    });
    views.children[3].setAttribute("aria-controls","regionBench");
    views.children[3].setAttribute("aria-expanded",String(mode === 3));
    const facts = $("regionFacts");
    facts.replaceChildren();
    for (const [number,desc] of [
      [fmt(side/1000)+" km", t("地图边长","Map side")],
      [(unit===3?"≈ ":"")+fmt(100/unit)+" m",t("每格边长","Cell side")],
      [String(n*n),n+" × "+n+t(" 格"," cells")]
    ]) {
      const span = document.createElement("span"), b = document.createElement("b");
      b.textContent = number; span.append(b,desc); facts.append(span);
    }
    const question = detail ? t("起终点没变，格子变细会更快吗？","Same trip, finer grid. Faster delivery?")
      : [t("午高峰，12 分钟够送到吗？","Rush hour. Can you make it in 12 min?"),
        t("南桥更近，为什么还要看北桥？","Why consider the more distant north bridge?"),
        t("先选山口还是先选桥？","Which mountain passes and bridge work together?")][level];
    $("regionQuestion").textContent = question;
    $("regionPrompt").textContent = detail
      ? (level === 1
        ? t("同样有 729 格，跨河图每格 100 米，这里约 33 米。两张图覆盖的面积相差几倍？","Both maps have 729 cells. The river map uses 100 m cells, here about 33 m. Compare the areas.")
        : t("同一片 900 米见方的街区。先只切细格子，再在最细图上核实支巷。","Keep the same 900 m square. Subdivide it, then check the alley on the finest map."))
      : [t("找出商业街、北环和南街，先用手指走一遍。","Trace the market street and two detours."),
        t("虚线框内是初级路线的街区。找到两座桥，过桥后还会遇到什么？","The dashed frame marks the first block. What lies beyond each bridge?"),
        t("虚线框内是跨河图。山岭和河道把全城分开，找出能同时穿过的缺口。","The dashed frame holds the river map. Find the gaps through both ridges and the river.")][level];
    const verify = $("regionAlley");
    verify.hidden = !detail || level !== 2;
    verify.textContent = alley ? t("撤销核查 · 恢复原路况","Undo field check") : t("现场核查 · 20 米支巷可以通行","Field check · 20 m alley is open");
    verify.setAttribute("aria-pressed",String(alley));
    verify.onclick = () => { alley = !alley; render(); };
    const map = drawCityAtlas($("regionMap"),trial,mode,alley && level === 2);
    $("regionLegend").textContent = mode
      ? t("上下左右走。每 100 米，普通路段用 1 分钟，黄色缓行用 3 分钟，红色拥堵用 5 分钟。","Four directions. Per 100 m, allow 1 min on clear roads, 3 on yellow, 5 on red.") +
        (wide?t(" 河道、山岭禁行，桥和山口可通行。"," Cross water and ridges only at bridges or passes."):"") +
        (mode>=2?t(" 青色是已展开的格子，深绿线是路线。"," Teal marks expanded cells, dark green the route."):"")
      : t("P 出发　→　B 目的地　·　课堂模拟地图","P Start　→　B Destination · classroom simulation");
    const guide = $("regionGuide");
    algorithms.hidden = compare.hidden = progress.hidden = mode !== 2;
    const host = $("regionBench");
    host.hidden = mode !== 3;
    guide.hidden = mode === 3;
    if (mode === 3) {
      $("regionQuestion").textContent = t("展开的格子少，搜索就快吗？","Do fewer expansions mean a faster search?");
      $("regionPrompt").textContent = t("换指标比较三种算法，点选一行查看路线。","Choose a measure. Select a row to see its route.") +
        (alley ? t(" 细分 5 倍图已开放支巷。"," The alley is open on the 5× grid.") : "");
      const selected = Engine.search(trial.grid, {algo,h:"L1",w:1});
      map(selected,selected.expanded);
      bench ??= cityBenchPanel(host, names, (i, name) => { level=i; algo=name; render(); });
      bench({trials,detail,alley,level,algo});
      return;
    }
    if (mode !== 2) {
      guide.textContent = detail
        ? t("面积不变。每边格数变成原来的 "+unit+" 倍，格子总数就是原来的 "+unit*unit+" 倍。走的步数能直接比较吗？",
          "Same area. "+unit+"× as many cells per side means "+unit*unit+"× as many cells. Can you compare step counts directly?")
        : t("每格始终是 100 米。"+(wide?"这里的面积是上一幅图的 9 倍。":"下一幅图向四周扩展，原街区会留在正中。")+"先猜一条路线，再叠网格验证。",
          "Cells stay 100 m wide. "+(wide?"Area is 9× the previous map.":"The next map keeps this block in its center.")+" Predict a route, then check the grid.");
      return;
    }
    const results = trials.map(({grid})=>Engine.search(grid,{algo,h:"L1",w:1}));
    const result = results[level];
    const status = (count, running) => {
      progress.textContent = missionAlgos[algo]+" · "+count+" / "+result.expanded+t(" 格"," cells")+
        (running ? t("　等速回放 250 格/秒","　Replay 250 cells/s") :
          "　"+result.steps+t(" 步"," steps")+" · "+fmt(result.steps*100/unit)+" m · "+fmt(result.cost/unit)+t(" 分"," min"));
    };
    const buttons = running => setGroup(algorithms, ["BFS","Dijkstra","A*",running?t("看结果","Finish"):t("等速回放","Replay")],names.indexOf(algo),i=>{
      if (i<3) algo=names[i];
      render(i===3 && regionTimer===null);
    });
    buttons(play);
    compare.replaceChildren();
    const line = (values, index) => {
      const tr = document.createElement("tr");
      if (index===level) tr.setAttribute("aria-current","true");
      for (const value of values) {
        const cell = document.createElement(index===undefined?"th":"td");
        cell.textContent = value; tr.append(cell);
      }
      compare.append(tr);
      return tr;
    };
    line([t("网格","Grid"),t("路程 m","Trip m"),t("用时 / 分","Time min"),t("展开格数","Expanded")]);
    const max = Math.max(...results.map(r=>r.expanded));
    results.forEach((r,i)=>{
      const {grid,unit:u} = trials[i];
      const tr = line([grid.size+"×"+grid.size,fmt(r.steps*100/u),fmt(r.cost/u),String(r.expanded)],i);
      const bar = document.createElement("i");
      bar.style.width = 100*r.expanded/max+"%";
      tr.children[3].append(bar);
    });
    const alternative = Engine.search(trial.grid,{algo:algo==="bfs"?"dijkstra":"bfs"});
    const gap = fmt(Math.abs(alternative.cost-result.cost)/unit);
    const extra = fmt(Math.abs(alternative.steps-result.steps)*100/unit);
    guide.textContent = t("BFS 找步数最少的路，Dijkstra 和 A* 找用时最少的路。这里多走 "+extra+" 米，能省 "+gap+" 分钟。哪种算法查的格子更少？",
      "BFS minimizes steps. Dijkstra and A* minimize time. Here an extra "+extra+" m saves "+gap+" min. Which search expands fewer cells?");
    if (alley) {
      const before = Engine.search(cityTrial(true,2,false).grid,{algo,h:"L1",w:1});
      guide.textContent = t("只改支巷通行条件，","Only the alley changed. ")+missionAlgos[algo]+"　"+fmt(before.cost/unit)+" → "+fmt(result.cost/unit)+
        t(" 分钟。它用上了这条支巷吗？"," min. Did the route use it?");
    }
    if (!play) { map(result,result.expanded); status(result.expanded,false); return; }
    let count = 0;
    status(count,true);
    regionTimer = setInterval(()=>{
      count = Math.min(count+10,result.expanded);
      map(result,count);
      status(count,count<result.expanded);
      if (count===result.expanded) { stopRegion(); buttons(false); }
    },40);
  }
  render();
  regionLab.showModal();
  regionLab.scrollTop = 0;
}
if (missionKey==="city" && !startMouse && /^[123]$/.test(query.get("region")))
  openCityScale(Number(query.get("region"))-1,query.get("bench")==="1");
