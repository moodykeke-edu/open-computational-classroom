/**
 * [INPUT]: 依赖 maze-engine.js 的 Maze.Engine、mission-scenes.js 的 drawMissionScene、mission-art.js 的 drawMissionBoard/renderReality 及 mission.html DOM
 * [OUTPUT]: 对外提供 readSetup / restoreSetup / mazeRecord / loadMazeRecord / window.occMissionStep / window.occPause
 * [POS]: 单元一独立实践课（方格/六边形蜂巢/不规则轨网 × 绘景/3D沙盘/拓扑图 × C1-C3 探究）主交互控制器
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
"use strict";

const $ = id => document.getElementById(id);
const query = new URLSearchParams(location.search);
let english = query.get("lang") === "en";
const t = (zh, en) => english ? en : zh;
const { Engine } = Maze;
const staticLabels = [...document.querySelectorAll("[data-en]")].map(el => [el, el.textContent]);

/* =========================================================================
 * 1. 六大艺术流派 + 异构图型定义（方格 / 六边形蜂巢 / 不规则轨道图）
 * ========================================================================= */
const missions = {
  city: {
    kind: "grid", topo: ["正方形方格", "Square grid"],
    name: ["城市送件", "City delivery"], title: ["哪条路能准时送到？", "Can the parcel arrive on time?"],
    question: ["午高峰，从 P 到 B 能赶上 12 分钟的时限吗？", "Can you deliver from P to B in 12 minutes at rush hour?"],
    brief: ["直穿商业街少过几个路口，但车流极慢。绕到北环会更早到吗？", "The direct street has fewer intersections but heavy traffic. Could the northern loop arrive earlier?"],
    legend: ["畅通 1 分 · 缓行 3 分 · 拥堵 5 分", "Clear 1 min · Slow 3 min · Jam 5 min"], unit: ["分钟", "min"], limit: 12,
    blockLbl: ["封正中 (4,4)", "block (4,4)"], blockUndo: ["撤销封 (4,4)", "Unblock (4,4)"]
  },
  tower: {
    kind: "grid", topo: ["正方形方格", "Square grid"],
    name: ["塔防补给", "Supply run"], title: ["补给车该过哪座桥？", "Which bridge should the convoy take?"],
    question: ["补给车只剩 16 点护甲，能从营地 P 抵达城堡 B 吗？", "Can the convoy reach castle B from camp P with 16 armor?"],
    brief: ["河上只有两座桥。沿着道路找一找，补给车在哪里最容易受到攻击？", "Only two bridges cross the river. Where is the convoy most exposed to fire?"],
    legend: ["普通地 1 · 警戒区 3 · 炮火区 5 · 河面禁行", "Clear 1 · Exposed 3 · Fire 5 · River blocked"], unit: ["点护甲", "armor"], limit: 16,
    blockLbl: ["封正中 (4,4)", "block (4,4)"], blockUndo: ["撤销封 (4,4)", "Unblock (4,4)"]
  },
  palace: {
    kind: "grid", topo: ["正方形方格", "Square grid"],
    name: ["故宫外绕", "Palace"], title: ["从西华门到东华门，绕哪边？", "Which way around the palace?"],
    question: ["不进宫，从西侧 P 到东侧 B，走南边还是北边？", "Stay outside the palace. North or south from P to B?"],
    brief: ["故宫南北 961 米、东西 753 米。假设南侧三段拥挤，绕北侧值得吗？", "Forbidden City is 961 m by 753 m. If three southern segments are crowded, is going north worth it?"],
    legend: ["普通 1 · 南侧拥挤 5 · 宫城与水域禁行", "Open 1 · Crowded south 5 · Palace & moat blocked"], unit: ["点", "units"],
    blockLbl: ["封正中 (4,4)", "block (4,4)"], blockUndo: ["撤销封 (4,4)", "Unblock (4,4)"]
  },
  house: {
    kind: "grid", topo: ["正方形方格", "Square grid"],
    name: ["房屋通行", "Floor plan"], title: ["扫地机能回到充电座吗？", "Can the robot reach its dock?"],
    question: ["从客厅 P 到卧室 B，剩下 15 格电够用吗？", "Is 15 units of battery enough from lounge P to bedroom B?"],
    brief: ["地毯更费电。直接穿过地毯还是绕到另一扇门更省电？", "Rugs drain battery faster. Cross the rug or use the other doorway?"],
    legend: ["地板 1 · 薄毯 3 · 厚毯 5 · 墙柜禁行", "Floor 1 · Thin rug 3 · Thick rug 5 · Walls blocked"], unit: ["格电", "units"], limit: 15,
    blockLbl: ["封正中 (4,4)", "block (4,4)"], blockUndo: ["撤销封 (4,4)", "Unblock (4,4)"]
  },
  hex: {
    kind: "hex", topo: ["六边形蜂巢 · 6 邻接", "Hex honeycomb · 6-dir"],
    name: ["群岛海图", "Archipelago"], title: ["穿过风暴，还是绕行北航道？", "Cross the storm or sail north?"],
    question: ["商船从西港 P 航向灯塔 B，10 小时内能躲过暗礁风暴吗？", "Can the ship sail from West Port P to Lighthouse B within 10 hours?"],
    brief: ["先找灯塔和岛屿。帆船可以从哪些地方穿过？哪里可能要减速？", "Find the lighthouse and islands. Where can the ship pass, and where would it slow down?"],
    legend: ["顺风海 1 时 · 浅滩 3 时 · 风暴 5 时 · 岛屿 ▲ 禁行", "Calm sea 1h · Shoal 3h · Storm 5h · Island ▲ blocked"], unit: ["小时", "hr"], limit: 10,
    blockLbl: ["封海峡 (3,3)", "block (3,3)"], blockUndo: ["撤销封 (3,3)", "Unblock (3,3)"]
  },
  metro: {
    kind: "metro", topo: ["不规则加权图 G=(V,E,w)", "Weighted graph G=(V,E,w)"],
    name: ["轨道网络", "Metro"], title: ["少停几站就能更快到达吗？", "Do fewer stops mean a faster ride?"],
    question: ["从西站 P 到东站 B，13 分钟赶得上吗？", "Can you get from West P to East B in 13 minutes?"],
    brief: ["旧城线正在限速。沿着轨道找两条走法，看哪些车站可以换乘。", "Trains run slowly through the old town. Trace two trips and find where you can change lines."],
    legend: ["边上数字 = 区间耗时（分）· 点边可直接改权", "Edge number = segment time (min)"], unit: ["分钟", "min"], limit: 13,
    blockLbl: ["封中枢 钟楼", "close Bell Tower"], blockUndo: ["撤销封钟楼", "Reopen hub"]
  },
  local: {
    kind: "grid", topo: ["正方形方格", "Square grid"],
    name: ["我的地图", "My map"], title: ["把身边的路画成一张图", "Map a route you know"],
    question: ["选两个熟悉的地点，哪一条路最省力？", "Which path between two familiar places takes least effort?"],
    brief: ["选一张本机地图或平面图，在下一步自己决定保留哪些障碍与慢区。", "Pick a local map or floor plan, then decide what to keep in the sketch."],
    legend: ["普通 1 · 较慢 3 · 很慢 5 · 禁行 0", "Normal 1 · Slow 3 · Very slow 5 · Blocked 0"], unit: ["点", "units"],
    blockLbl: ["封正中 (4,4)", "block (4,4)"], blockUndo: ["撤销封 (4,4)", "Unblock (4,4)"]
  }
};

const missionSteps = [["① 看实景", "① Scene"], ["② 留白抽象", "② Sketch"], ["③ 走路线", "③ Walk"], ["④ 看搜索", "④ Search"], ["⑤ 换规模", "⑤ Scale"]];
const missionViews = [["map", "◫ 绘景图", "◫ Map"], ["iso", "◈ 3D 沙盘", "◈ 3D Diorama"], ["graph", "◇ 拓扑图", "◇ Graph"]];
const missionAlgos = { bfs: "BFS", dfs: "DFS", dijkstra: "Dijkstra", astar: "A*" };
const missionSizes = [9, 27, 45];
const missionPaint = ["#364f5a", "#fcfbf2", null, "#f3c65e", null, "#e68b72"];
const missionCases = new Map();
const mouseSettings = { mass: 100, force: 0.4, grip: 6, speed: 2 };
const CENTER_CELL = Engine.idx(9, 4, 4);

let missionKey = "city", mission = null, photoURL = "", photoRequest = 0;
let searchTimer = null, mouseFrame = null;

const kindOf = key => missions[key].kind;
const scalesFor = key => kindOf(key) === "grid" ? [9, 27, 45] : kindOf(key) === "hex" ? [1, 2, 3] : [1, 3, 5];
const scaleFactor = (key, sz) => kindOf(key) === "grid" ? sz / 9 : sz;
function scaleLabel(key, sz, count) {
  const k = kindOf(key);
  if (k === "grid") return `${sz}×${sz} (${{ 9: "1×", 27: "9×", 45: "25×" }[sz]})`;
  if (k === "hex") return `${7 * sz}×${7 * sz} (${sz * sz}×)`;
  return `${count}${t("站", " st")} (${sz}×)`;
}
function clonePlan(p) {
  if (p.kind === "metro") return { kind: "metro", start: p.start, end: p.end, blocked: p.blocked.slice(), weights: p.weights.slice() };
  if (p.kind === "hex") return { kind: "hex", size: 7, start: [...p.start], end: [...p.end], terrain: p.terrain.slice() };
  return { start: [...p.start], end: [...p.end], terrain: p.terrain.slice() };
}
const missionPoint = (pair, size = 9) => Array.isArray(pair) ? pair[1] * size + pair[0] : pair;
const defaultPlan = key => kindOf(key) === "hex" ? Engine.hexPlan() : kindOf(key) === "metro" ? Engine.metroPlan() : Engine.missionPlan(key);
const blankPlan = key => kindOf(key) === "hex" ? Engine.blankHexPlan() : kindOf(key) === "metro" ? Engine.blankMetroPlan() : Engine.blankMissionPlan(key);

function newMission(key) {
  return {
    key, plan: blankPlan(key), userEdited: false, showRefPreview: false,
    layers: { decor: true, roads: true, traffic: true },
    step: 1, view: "map", brush: kindOf(key) === "metro" ? 6 : 0, guess: null, route: [],
    size: scalesFor(key)[0], algo: "dijkstra", goal: "cost", pick: null, note: "", feedback: "", undo: [],
    centerBlock: false, clearControl: false, advH: kindOf(key) === "grid" ? "L1" : "admissible", advW: 1, advDiag: false,
    resultsCache: null, traceCache: null, tick: -1,
    track: "classic", turn: 0.30, reality: false, timed: false, evidence: ""
  };
}

function effectivePlan(m) {
  const k = kindOf(m.key);
  const base = m.step === 2 ? (m.showRefPreview ? defaultPlan(m.key) : m.plan)
    : (m.userEdited || m.key === "local" ? m.plan : defaultPlan(m.key));
  const out = clonePlan(base);
  if (m.step === 5 && m.clearControl) {
    if (k === "metro") { out.blocked = []; out.weights.fill(1); }
    else out.terrain.fill(1);
    return out;
  }
  if (m.step >= 3 && m.centerBlock) {
    if (k === "metro") { if (!out.blocked.includes(2)) out.blocked.push(2); }
    else if (k === "hex") { const c = 3 * 7 + 3; if (c !== missionPoint(out.start, 7) && c !== missionPoint(out.end, 7)) out.terrain[c] = 0; }
    else { const p = missionPoint(out.start), b = missionPoint(out.end); if (CENTER_CELL !== p && CENTER_CELL !== b) out.terrain[CENTER_CELL] = 0; }
  }
  return out;
}

function invalidateCompute(m) { stopSearchAnim(); m.resultsCache = null; m.traceCache = null; m.tick = -1; }
function planSig(p) { return p.kind === "metro" ? [p.start, p.end, p.blocked.join(","), p.weights.join(",")].join("|") : [p.start, p.end, p.terrain.join("")].join("|"); }

function buildGraph(m, sz) {
  const k = kindOf(m.key), p = effectivePlan(m);
  if (k === "hex") return Engine.hexGraph(p, sz);
  if (k === "metro") return Engine.metroGraph(p, sz);
  return null;
}
function getCompare(m, sz) {
  const k = kindOf(m.key), p = effectivePlan(m);
  const sig = [planSig(p), m.advH, m.advW, m.advDiag].join("#");
  if (!m.resultsCache || m.resultsCache.sig !== sig) {
    const opts = { h: k === "grid" ? m.advH : (m.advH === "0" ? "0" : m.advH === "L1" ? "L1" : "admissible"), w: m.advW, diag: m.advDiag };
    const map = Object.fromEntries(scalesFor(m.key).map(s => [s, k === "grid" ? Engine.compareMission(p, s, opts) : Engine.compareGraph(buildGraph(m, s), opts)]));
    m.resultsCache = { sig, map };
  }
  return m.resultsCache.map[sz];
}
function getTrace(m, sz, algo) {
  const k = kindOf(m.key), p = effectivePlan(m);
  const sig = [sz, algo, planSig(p), m.advH, m.advW, m.advDiag].join("#");
  if (!m.traceCache || m.traceCache.sig !== sig) {
    const opts = { h: k === "grid" ? m.advH : (m.advH === "0" ? "0" : m.advH === "L1" ? "L1" : "admissible"), w: m.advW, diag: m.advDiag };
    const tr = k === "grid" ? Engine.traceMission(p, sz, algo, opts) : Engine.traceGraph(buildGraph(m, sz), algo, opts);
    m.traceCache = { sig, tr };
    m.tick = Math.max(0, tr.frames.length - 1);
  }
  return m.traceCache.tr;
}

function stopSearchAnim() { if (searchTimer !== null) { clearInterval(searchTimer); searchTimer = null; } }
function stopMouseRace() {
  if (mouseFrame !== null) { cancelAnimationFrame(mouseFrame); mouseFrame = null; }
  mousePauseUI?.();
}

/* =========================================================================
 * 2. 存档与验证契约（完全兼容 occ-maze-2，并支持 hex / metro）
 * ========================================================================= */
function requireMission(ok) { if (!ok) throw Error("Invalid mission record"); }
function mazeRecord(full) {
  const m = mission;
  return {
    version: "occ-maze-2", mission: m.key, plan: clonePlan(m.plan),
    userEdited: Boolean(m.userEdited), centerBlock: Boolean(m.centerBlock), clearControl: Boolean(m.clearControl),
    advH: m.advH, advW: m.advW, advDiag: m.advDiag,
    layers: { ...m.layers }, showRefPreview: m.showRefPreview,
    view: m.view, track: m.track, turn: m.turn, reality: full && m.reality, timed: full && m.reality && Boolean(m.timed),
    ...(m.mouseConfig && { mouseConfig: { ...m.mouseConfig } }),
    step: full ? m.step : 2, route: full ? m.route.slice() : [], guess: full ? m.guess : null,
    algo: m.algo, size: m.size, goal: m.goal, pick: full ? m.pick : null, note: full ? m.note : ""
  };
}
function validateMissionPlan(k, plan) {
  if (k === "grid") {
    requireMission(plan?.kind === undefined);
    Engine.missionGrid(plan, 9);
  } else if (k === "hex") {
    const point = p => Array.isArray(p) && p.length === 2 && p.every(v => Number.isInteger(v) && v >= 0 && v < 7);
    requireMission(plan?.kind === "hex" && plan.size === 7 && point(plan.start) && point(plan.end)
      && Array.isArray(plan.terrain) && plan.terrain.length === 49 && plan.terrain.every(c => [0, 1, 3, 5].includes(c)));
    const a = missionPoint(plan.start, 7), b = missionPoint(plan.end, 7);
    requireMission(a !== b && plan.terrain[a] === 1 && plan.terrain[b] === 1);
  } else {
    const station = id => Number.isInteger(id) && id >= 0 && id < Engine.METRO_NODES.length;
    requireMission(plan?.kind === "metro" && station(plan.start) && station(plan.end) && plan.start !== plan.end
      && Array.isArray(plan.blocked) && plan.blocked.length <= Engine.METRO_NODES.length - 2
      && plan.blocked.every(id => station(id) && id !== plan.start && id !== plan.end)
      && new Set(plan.blocked).size === plan.blocked.length
      && Array.isArray(plan.weights) && plan.weights.length === Engine.METRO_EDGES.length
      && plan.weights.every((w, i) => [0, 1, 3, 6, Engine.METRO_EDGES[i][2]].includes(w)));
  }
}
function loadMazeRecord(data, full) {
  requireMission(data?.version === "occ-maze-2" && typeof data.mission === "string" && Object.hasOwn(missions, data.mission));
  const { mission: key, step, plan, route, guess, algo, size, goal, pick, note, turn, track, reality } = data;
  const k = kindOf(key);
  requireMission([0.30, 0.10].includes(turn) && ["own", "classic", ...MouseContests.ids].includes(track)
    && typeof reality === "boolean" && (!reality || step === 5) && typeof data.timed === "boolean" && (!data.timed || reality));
  requireMission([1, 2, 3, 4, 5].includes(step) && scalesFor(key).includes(size) && ["cost", "steps"].includes(goal)
    && [null, "short", "detour", "none"].includes(guess) && typeof algo === "string" && Object.hasOwn(missionAlgos, algo)
    && (pick === null || pick === algo) && typeof note === "string" && note.length <= 480 && Array.isArray(route) && route.length <= 4096);
  validateMissionPlan(k, plan);
  const next = newMission(key);
  if (Object.hasOwn(data, "mouseConfig")) {
    Engine.mouseKinematics(data.mouseConfig);
    const { mass, force, grip, speed, turn } = data.mouseConfig;
    requireMission(Number.isInteger(mass) && [force*100, grip*10, speed*10, turn*100]
      .every(v => Math.abs(v-Math.round(v)) < 1e-8));
    next.mouseConfig = { mass, force, grip, speed, turn };
  }
  const { userEdited = true, centerBlock = false, clearControl = false, showRefPreview = false, layers = next.layers,
    advH = next.advH, advW = 1, advDiag = false, view = "map" } = data;
  requireMission([userEdited, centerBlock, clearControl, showRefPreview, advDiag].every(v => typeof v === "boolean")
    && missionViews.some(([id]) => id === view) && [1, 1.5, 2.5].includes(advW)
    && (k === "grid" ? ["L1", "L2", "Linf", "0"].includes(advH) : !advDiag && ["admissible", "L1", "0"].includes(advH)));
  for (const name of Object.keys(next.layers)) {
    requireMission(typeof layers?.[name] === "boolean");
    next.layers[name] = layers[name];
  }
  if (userEdited || key === "local") next.plan = clonePlan(plan);
  Object.assign(next, { userEdited, centerBlock, clearControl, showRefPreview, advH, advW, advDiag, view,
    algo, size, goal, step: 2, turn, track, reality: full && reality });
  // 手走记录来自第③步，必须按当时的封路条件检查，不能用第⑤步的清空对照图。
  const walk = effectivePlan({ ...next, step: 3 });
  const graph = k === "grid" ? Engine.missionGrid(walk, 9) : k === "hex" ? Engine.hexGraph(walk, 1) : Engine.metroGraph(walk, 1);
  let at = graph.P;
  for (const id of route) {
    requireMission(at !== graph.B && (k === "grid" ? Engine.nbrs(graph, at).includes(id) : graph.neighbors(at).some(([v]) => v === id)));
    at = id;
  }
  if (full) Object.assign(next, { step, route: route.slice(), guess, pick, note, timed: data.timed });
  const previousKey = missionKey, previous = missionCases.get(key);
  missionCases.set(key, next);
  try {
    selectMission(key);
  } catch (error) {
    if (previous) missionCases.set(key, previous);
    else missionCases.delete(key);
    selectMission(previousKey);
    throw error;
  }
  if (key === "local") { clearPhoto(); $("missionPhoto").hidden = true; }
}
globalThis.occIdeaSample=()=>{
  const m=mission;
  if(m.step===1)return {
    title:["先投一票，再填同伴的赞成和质疑票。哪条猜想最值得检验？","Vote, add peer votes for and against, then pick a claim to test."],
    labels:[["我的选择","My vote"],["同伴赞成","Peers for"],["同伴质疑","Peers against"]],
    names:[["走近路","Short route"],["绕远路","Detour"],["可能到不了","May be impossible"]],
    rows:["short","detour","none"].map(k=>[Number(m.guess===k),0,0]),
    weight:[1,0,0],alternative:[1,1,-1]
  };
  if(m.reality){
    const contest=MouseContests.ids.includes(m.track),own=m.track==="own"&&kindOf(m.key)==="grid";
    const plan=contest?MouseContests.get(m.track):own?effectivePlan(m):Engine.mousePlan();
    const config=m.mouseConfig??{...mouseSettings,turn:m.turn};
    const {shortest,outer,fastest}=Engine.mouseRace(plan,config);
    if(shortest){
      const red=own?Engine.mouseTiming(Engine.search(Engine.missionGrid(plan,9),{algo:m.algo,h:m.advH,w:m.advW}).path,config):shortest;
      return {
        title:m.timed?["电子鼠实测用时和步数给出同样排名吗？","Do race times and step counts agree?"]:
          ["电子鼠还没计时。你更看重少走几格还是少转几次？","Before timing, do you favour fewer steps or fewer turns?"],
        labels:[["格数","Steps"],["弯数","Turns"],m.timed?["总用时（秒）","Time (s)"]:["每弯秒数","Seconds per turn"]],
        names:[["红线","Red"],["青线","Teal"]],
        rows:[red,contest||own?fastest:outer].map(r=>[r.steps,r.turns,m.timed?r.seconds:config.turn]),
        weight:[-1,0,0],alternative:m.timed?[0,0,-1]:[0,-1,0]
      };
    }
  }
  if(m.step<4||m.reality){
    const p=effectivePlan(m),metro=p.kind==="metro";
    if(m.step===3&&m.route.length){
      const graph=metro?Engine.metroGraph(p,1):null,rows=[];
      let total=0;
      m.route.forEach((id,i)=>{
        const cost=metro?graph.neighbors(m.route[i-1]??graph.P).find(([v])=>v===id)[1]:p.terrain[id];
        total+=cost;
        if(i>=m.route.length-64)rows.push([i+1,cost,total]);
      });
      return {
        title:["回看自己刚走的路，哪一步花费最多？（最近 64 步）","Which move cost most on your own route? (Last 64 moves)"],
        labels:[["第几步","Step"],["本步代价","Step cost"],["累计代价","Total so far"]],
        names:rows.map(([i])=>["第 "+i+" 步","Step "+i]),rows,
        weight:[0,1,0],alternative:[0,0,1]
      };
    }
    if(metro)return {
      title:["看当前路网，哪些区间要优先改善？","Which links on the current map need attention first?"],
      labels:[["区间耗时","Link time"],["停运","Closed"],["两端封站数","Closed ends"]],
      names:Engine.METRO_EDGES.map(([a,b])=>["zh","en"].map(lang=>Engine.METRO_NODES[a][lang]+"–"+Engine.METRO_NODES[b][lang])),
      rows:Engine.METRO_EDGES.map(([a,b],i)=>[p.weights[i],Number(!p.weights[i]),[a,b].filter(x=>p.blocked.includes(x)).length]),
      weight:[1,0,0],alternative:[0,1,1]
    };
    const n=p.size??9;
    return {
      title:["按当前地图逐行数，慢区和禁行区集中在哪里？","In which rows do slow and blocked cells cluster?"],
      labels:[["普通格","Clear"],["慢格","Slow"],["禁行格","Blocked"]],
      rows:Array.from({length:n},(_,i)=>{
        const line=p.terrain.slice(i*n,(i+1)*n);
        return [line.filter(c=>c===1).length,line.filter(c=>c>1).length,line.filter(c=>!c).length];
      }),
      weight:[0,1,0],alternative:[0,0,1]
    };
  }
  const size=m.step===5?m.size:scalesFor(m.key)[0],factor=scaleFactor(m.key,size);
  const {rows}=getCompare({...m},size);
  return {
    title:rows.some(r=>r.found)?["同图比较，降低路线代价一定要多展开节点吗？","On this map, does a cheaper route require more expansions?"]:
      ["各算法都没找到路，代价用 0 占位。谁检查的节点更少？","No route found. Cost is marked 0. Which search expanded fewer nodes?"],
    labels:[["找到路线","Found"],m.step===5?["折算代价","Scaled cost"]:["通行代价","Cost"],["展开数","Expansions"]],
    names:rows.map(r=>[r.algo,r.algo]),
    rows:rows.map(r=>[Number(r.found),r.found?r.cost/factor:0,r.expanded]),
    weight:[100000,-1,0],alternative:[100000,-1,-1]
  };
};

function readSetup() { return mazeRecord(false); }
function restoreSetup(value) { loadMazeRecord(value, false); }

/* =========================================================================
 * 3. 画布调度器（交由 mission-art.js 渲染 3 种拓扑 × 3 种艺术视角）
 * ========================================================================= */
function drawMission() {
  const m = mission, step = m.step, key = m.key, k = kindOf(key);
  const plan = effectivePlan(m), sz = step === 5 ? m.size : scalesFor(key)[0];
  const graph = k === "grid" ? null : buildGraph(m, sz);
  const svg = svgNode("svg", { viewBox: "0 0 450 450", role: "img", "aria-label": t(...missions[key].name) });
  $("missionPhoto").hidden = key !== "local" || !photoURL || step > 2;

  let activeFrame = null;
  if (step >= 4) {
    const tr = getTrace(m, sz, m.algo);
    const maxTick = Math.max(0, tr.frames.length - 1);
    if (m.tick < 0 || m.tick > maxTick) m.tick = maxTick;
    activeFrame = tr.frames[m.tick] || tr.frames[0];
  }

  drawMissionBoard(svg, {
    m, plan, graph, activeFrame, step, key, view: m.view, svgNode, t,
    onPoint: id => missionCellClick(id),
    onEdge: idx => missionEdgeClick(idx)
  });
  $("missionDrawing").replaceChildren(svg);

  // 视角切换栏：步骤 ③–⑤ 显示（绘景图 / 3D 沙盘 / 拓扑图）
  const vb = $("missionViewBar");
  vb.hidden = m.reality || step < 3;
  if (!vb.hidden) {
    vb.replaceChildren();
    const tag = document.createElement("span"); tag.className = "v-tag";
    tag.textContent = t(...missions[key].topo);
    const wrap = document.createElement("div"); wrap.className = "v-btns";
    for (const [vk, zh, en] of missionViews) {
      const b = document.createElement("button");
      b.textContent = t(zh, en);
      b.setAttribute("aria-pressed", String(m.view === vk));
      b.onclick = () => { m.view = vk; renderMission(); };
      wrap.append(b);
    }
    vb.append(tag, wrap);
  }

  // 9×9 HTML 网格覆盖层仅在方格图的平面步骤 ②/③ 启用，3D/拓扑图及六边形/轨交直接点击 SVG 元素
  const cells = $("missionCells");
  cells.hidden = k !== "grid" || (step !== 2 && !(step === 3 && m.view === "map"));
  if (!cells.hidden) {
    const a = missionPoint(plan.start), b = missionPoint(plan.end);
    if (!cells.children.length) {
      for (let i = 0; i < 81; i++) {
        const id = (8 - Math.floor(i / 9)) * 9 + i % 9;
        const btn = document.createElement("button");
        btn.dataset.point = String(id);
        btn.onclick = event => { if (!event?.detail || mission.step === 3 || typeof mission.brush !== "number") missionCellClick(id); };
        cells.append(btn);
      }
    }
    for (const el of cells.children) {
      const id = Number(el.dataset.point);
      el.setAttribute("aria-label", Engine.gcoord(9, id) + " " + (id === a ? "P" : id === b ? "B" : plan.terrain[id] || t("禁行", "Blocked")));
    }
  }
}

/* =========================================================================
 * 4. 主流程渲染器（步骤 ①–⑤ 统一驾驭方格 / 六边形蜂巢 / 不规则轨道网络）
 * ========================================================================= */
function routeWalkCost(m, plan) {
  const k = kindOf(m.key);
  if (k !== "metro") return m.route.reduce((sum, id) => sum + plan.terrain[id], 0);
  const g = Engine.metroGraph(plan, 1);
  let sum = 0, prev = g.P;
  for (const id of m.route) {
    const nb = g.neighbors(prev).find(([v]) => v === id);
    if (nb) sum += nb[1];
    prev = id;
  }
  return sum;
}

function renderMission() {
  stopMouseRace();
  const m = mission, step = m.step, key = m.key, k = kindOf(key), algo = m.algo, goal = m.goal;
  const topic = missions[key], unit = t(...topic.unit), plan = effectivePlan(m), sz = step === 5 ? m.size : scalesFor(key)[0];
  const tools = $("missionTools"), result = $("missionResult");
  const group = (host = tools, cls = "row") => { const row = document.createElement("div"); row.className = cls; host.append(row); return row; };
  const button = (host, text, action, active) => {
    const el = document.createElement("button");
    el.textContent = text; el.onclick = action;
    if (active !== undefined) el.setAttribute("aria-pressed", String(active));
    host.append(el); return el;
  };
  const table = (headings, host = tools) => {
    const el = document.createElement("table"); el.className = "map-table";
    const row = (cells, header = false) => {
      const tr = document.createElement("tr");
      for (const item of cells) {
        const cell = document.createElement(header ? "th" : "td");
        if (typeof item === "function") item(cell);
        else cell.textContent = String(item);
        tr.append(cell);
      }
      el.append(tr);
    };
    row(headings, true); host.append(el); return row;
  };
  const fmt = v => Number.isFinite(v) ? String(+v.toFixed(2)) : "—";
  const cost = routeWalkCost(m, plan);
  const endId = k === "metro" ? plan.end : missionPoint(plan.end, k === "hex" ? 7 : 9);
  const arrived = m.route.at(-1) === endId;
  const stepUnit = k === "metro" ? t(" 站", " stops") : t(" 步", " steps");
  const walk = t("我的路线", "My route") + " · " + m.route.length + stepUnit + " · " + cost + " " + unit + (arrived ? t(" · 已到达", " · Arrived") : t(" · 未到达", " · In progress"));
  const prediction = [["short", "走近路", "Short route"], ["detour", "绕远路", "Detour"], ["none", "可能到不了", "May be impossible"]];
  const predicted = prediction.find(row => row[0] === m.guess);
  const title = t(...topic.title);

  document.title = title + " · OCC";
  $("missionTitle").textContent = title;
  const regionCompare = key === "city" && step === 5 && !m.reality;
  $("readMap").hidden = !regionCompare && (step !== 1 || key === "local");
  $("readMap").textContent = regionCompare ? t("地域扩大与细化 · 城市原图", "Area & detail · original city") : t("放大读图", "Enlarge map");
  $("readMap").onclick = () => regionCompare ? openCityScale(1) : enlargeScene();
  const tabs = $("missionTabs"), steps = $("missionSteps");
  tabs.hidden = steps.hidden = false;
  tabs.replaceChildren(); steps.replaceChildren();
  $("missionBack").textContent = t("上一步", "Back");
  for (const [id, task] of Object.entries(missions)) button(tabs, t(...task.name), () => selectMission(id), key === id);
  missionSteps.forEach((label, i) => button(steps, t(...label), () => missionStep(i + 1), step === i + 1));
  $("missionBack").disabled = step === 1;
  $("missionNext").textContent = m.reality ? t("打印我的证据", "Print evidence") : step === 5 ? t("选做 · 现实检验 →", "Optional · Reality check →") : t(...missionSteps[step]).slice(2) + " →";
  $("missionReflection").hidden = step !== 5 || m.reality;
  $("missionNote").value = m.note;
  $("missionNote").placeholder = t("我选……；在相同地图上数据表明……；如果……条件变了，我会改选……", "I chose ... Evidence shows ... I would switch if ...");
  $("missionLegend").textContent = step === 1
    ? t("P 出发　→　B 目的地", "P Start　→　B Destination")
    : t(...topic.legend) + (step < 4 ? "" : algo === "dfs"
      ? t("　青=已展开 · 橙=当前栈 · 青线=路线", "　Teal=Closed · Amber=Stack · Line=Path")
      : t("　青=已展开 · 橙=待检查 · 青线=路线", "　Teal=Closed · Amber=Open · Line=Path"));
  tools.replaceChildren(); result.textContent = "";
  const prompt = (q, brief) => { $("missionQuestion").textContent = q; $("missionBrief").textContent = brief; };

  if (m.reality) { renderReality({ group, button, table, prompt }); return; }

  if (step === 1) {
    prompt(t(...topic.question), t(...topic.brief));
    if (key === "local") button(group(), photoURL ? t("更换底图", "Change image") : t("选取本机图片", "Choose local image"), () => $("missionImage").click());
    const row = group();
    for (const [id, zh, en] of prediction) button(row, t(zh, en), () => { m.guess = id; renderMission(); }, id === m.guess);
    if (key === "city") {
      const levels = group(tools, "route-levels");
      button(levels, t("初级路线 · 街区", "Local streets"), () => openCityScale(0));
      button(levels, t("中级路线 · 跨河", "Across the river"), () => openCityScale(1));
      button(levels, t("复杂路线 · 跨城", "Across the city"), () => openCityScale(2));
    }
    result.textContent = predicted
      ? t("已记下猜想。哪几处信息最可能改变你的判断？下一步先自己做减法。", "Prediction kept. Which map details actually matter? Strip noise in Step 2.")
      : t("先用手指指出准备走的路，和同桌各说一条理由。", "Trace a route with your finger and compare reasons with a partner.");
  } else if (step === 2) {
    prompt(t("由你决定：哪些信息需要留下来？", "You decide: which details should stay?"),
      k === "metro"
        ? t("先用图层开关剥离江河与装饰，再点轨道改区间耗时、点站点封站；完成后可对照参考路网。", "Strip river & parks, then click edges to set travel times or stations to close them.")
        : t("先用下方图层开关关掉无关装饰，再在留白图上标出障碍与慢区；完成后可对照参考模型。", "Hide irrelevant decor with the switches, mark barriers and slow zones on the blank map, then compare with the reference model."));
    if (key !== "local") {
      const layerRow = group();
      const layerDefs = k === "hex"
        ? [["decor", "岛屿与罗盘", "Islands & compass"], ["roads", "航道与灯塔", "Channels & lighthouse"], ["traffic", "风浪与浅滩", "Storm & shoals"]]
        : k === "metro"
          ? [["decor", "江河与公园", "River & parks"], ["roads", "线路与站点", "Lines & stations"], ["traffic", "限速与耗时", "Congestion & times"]]
          : [["decor", "建筑与绿化", "Buildings & trees"], ["roads", "道路轮廓", "Road network"], ["traffic", "路况与危险区", "Traffic / hazard"]];
      for (const [lk, zh, en] of layerDefs) {
        button(layerRow, (m.layers[lk] ? "👁 " : "✕ ") + t(zh, en), () => { m.layers[lk] = !m.layers[lk]; renderMission(); }, m.layers[lk]);
      }
    }
    const modeRow = group();
    button(modeRow, t("我的留白草图", "My blank sketch"), () => { m.showRefPreview = false; renderMission(); }, !m.showRefPreview);
    if (key !== "local") {
      button(modeRow, t("对照参考模型", "Compare reference"), () => { m.showRefPreview = !m.showRefPreview; renderMission(); }, m.showRefPreview);
      button(modeRow, t("套用参考模型继续", "Apply reference & continue"), () => { rememberSketch(); m.plan = defaultPlan(key); m.userEdited = true; m.showRefPreview = false; changePlan(m.plan); m.step = 3; m.tick = -1; renderMission(); });
    }
    const brushes = group();
    const brushList = k === "metro"
      ? [[1, "快线 1", "Fast 1", "#0b726e"], [3, "普通 3", "Med 3", "#d18a20"], [6, "拥堵 6", "Slow 6", "#c44530"], [0, "停运/封站", "Close", "#364f5a"]]
      : [[0, k === "hex" ? "岛屿禁行" : "禁行", "Block", missionPaint[0]], [1, "普通 1", "Clear 1", missionPaint[1]], [3, "较慢 3", "Slow 3", missionPaint[3]], [5, "很慢 5", "Heavy 5", missionPaint[5]], ["start", "移 P", "Move P"], ["end", "移 B", "Move B"]];
    for (const [value, zh, en, sw] of brushList) {
      const b = button(brushes, t(zh, en), () => { m.brush = value; m.showRefPreview = false; renderMission(); }, m.brush === value);
      if (sw) { b.dataset.cost = value; b.style?.setProperty?.("--swatch", sw); }
    }
    const ops = group();
    button(ops, t("撤回一笔", "Undo"), () => { m.plan = m.undo.pop(); m.userEdited = true; m.showRefPreview = false; changePlan(m.plan); renderMission(); }).disabled = !m.undo.length;
    button(ops, t("清空留白", "Clear blank"), () => { rememberSketch(); m.plan = blankPlan(key); m.userEdited = true; m.showRefPreview = false; changePlan(m.plan); renderMission(); });
    if (key === "local") button(ops, t("选择底图", "Choose image"), () => $("missionImage").click());
    const summary = k === "metro"
      ? t(`停运边 ${plan.weights.filter(x => !x).length} 条，拥堵边 ${plan.weights.filter(x => x >= 5).length} 条，封站 ${plan.blocked.length} 个。`,
        `${plan.weights.filter(x => !x).length} closed edges, ${plan.weights.filter(x => x >= 5).length} heavy, ${plan.blocked.length} closed stations.`)
      : t(`禁行 ${plan.terrain.filter(x => !x).length} 格，慢区 ${plan.terrain.filter(x => x > 1).length} 格。`,
        `${plan.terrain.filter(x => !x).length} blocked, ${plan.terrain.filter(x => x > 1).length} slow.`);
    result.textContent = (m.showRefPreview ? t("当前正在对照参考模型：", "Previewing reference: ") : t("我的草图：", "My sketch: ")) + summary;
  } else if (step === 3) {
    prompt(t("亲手走一遍，条件一变要重算吗？", "Walk it by hand—what if one condition changes?"),
      t("点青虚圈相邻节点走通路线，可切左上「3D 沙盘 / 拓扑图」对比观察。试试一键封锁中枢看手算会不会立刻失效。", "Tap teal-ringed neighbors to walk, and try switching 3D Diorama / Graph views above. Block the center hub to test manual recalculation."));
    const row = group();
    button(row, t("撤回一步", "Undo"), () => { m.route.pop(); m.feedback = ""; renderMission(); }).disabled = !m.route.length;
    button(row, t("重新走", "Restart"), () => { m.route = []; m.feedback = ""; renderMission(); }).disabled = !m.route.length;
    button(row, m.centerBlock ? t("撤销：" + topic.blockLbl[0], "Undo: " + topic.blockLbl[1]) : t("变条件：" + topic.blockLbl[0], "Change: " + topic.blockLbl[1]), () => {
      m.centerBlock = !m.centerBlock; m.route = []; invalidateCompute(m); renderMission();
    }, m.centerBlock);
    const autoNote = !m.userEdited && key !== "local" ? t("（当前沿用参考路况；可回②画你自己的图）", "(Using reference weights; edit yours in Step 2.)") : "";
    result.textContent = [walk, m.feedback || (arrived ? t("已算出一条路。如果路况变一处、图再扩大几倍，手算还吃得消吗？进「④ 看搜索」。", "Route found. What if conditions change or the graph scales up?") : t("每个位置是顶点 V，相邻通道是带权边 E——无论方格、六边形还是地铁网，结构完全一致。", "Positions are vertices V and passages are weighted edges E—same structure across grids, hexes, and transit graphs.")), autoNote].filter(Boolean).join("\n");
  } else if (step === 4) {
    const comp = getCompare(m, sz), rows = comp.rows, selected = rows.find(r => r.algo === algo);
    const tr = getTrace(m, sz, algo), lastTick = Math.max(0, tr.frames.length - 1);
    if (m.tick < 0 || m.tick > lastTick) m.tick = lastTick;
    const fr = tr.frames[m.tick] || tr.frames[0];
    prompt(t("走过的路和算法查过的点有什么区别？", "How does the route differ from the nodes inspected?"),
      algo === "dfs" ? t("橙色标出当前栈。遇到死路时，观察橙色路线怎样退回岔口，哪些青色节点还留着。", "Amber marks the current stack. Watch it retreat at a dead end. Which teal nodes remain?")
        : t("青色表示已经展开的点，橙色表示等待检查的点。切换算法，看哪些点最后没有出现在路线上。", "Teal nodes have been expanded. Amber nodes await inspection. Which nodes are left off the final route?"));

    const stats = document.createElement("div"); stats.className = "live-strip";
    stats.innerHTML = `<span>${t("已展开 Closed", "Closed")} <b>${fr.closed.size}</b></span>`
      + `<span>${algo === "dfs" ? t("当前栈 Stack", "Stack") : t("待检查 Open", "Open")} <b>${fr.open.length}</b></span>`
      + `<span>${t("当前拍", "Step")} <b>${m.tick}/${lastTick}</b></span>`
      + `<span>${t("路线代价", "Cost")} <b>${fmt(selected.cost)} ${unit}</b></span>`;
    tools.append(stats);

    const playRow = group(tools, "playbar");
    button(playRow, searchTimer ? t("暂停", "Pause") : t("▶ 演示展开", "▶ Animate"), () => toggleSearchAnim(sz), Boolean(searchTimer)).className = "primary";
    button(playRow, "◀", () => { stopSearchAnim(); m.tick = Math.max(0, m.tick - 1); renderMission(); }).disabled = m.tick <= 0;
    button(playRow, "▶", () => { stopSearchAnim(); m.tick = Math.min(lastTick, m.tick + 1); renderMission(); }).disabled = m.tick >= lastTick;
    button(playRow, t("看终点", "End"), () => { stopSearchAnim(); m.tick = lastTick; renderMission(); }).disabled = m.tick >= lastTick;
    button(playRow, m.centerBlock ? t(...topic.blockUndo) : t("反例：" + topic.blockLbl[0], "Counterexample: " + topic.blockLbl[1]), () => {
      m.centerBlock = !m.centerBlock; resetTrial();
    }, m.centerBlock).disabled = !canToggleBlock();

    const addRow = table([t("算法", "Algorithm"), k === "metro" ? t("站数", "Stops") : t("步数", "Steps"), t("代价", "Cost"), t("已展开", "Expanded")]);
    for (const r of rows) {
      addRow([cell => button(cell, missionAlgos[r.algo], () => { stopSearchAnim(); m.algo = r.algo; m.pick = null; m.traceCache = null; m.tick = -1; renderMission(); }, algo === r.algo), fmt(r.steps), fmt(r.cost), r.expanded]);
    }
    const dij = rows.find(r => r.algo === "dijkstra"), ast = rows.find(r => r.algo === "astar");
    const bfs = rows.find(r => r.algo === "bfs"), dfs = rows.find(r => r.algo === "dfs");
    const explain = {
      bfs: ["BFS 按跳数逐层扩，保证最少步/站数，但忽略每步权重代价。", "BFS expands by hop count—fewest steps, ignoring edge weights."],
      dfs: [`BFS 走 ${fmt(bfs.steps)}${stepUnit}，DFS 走 ${fmt(dfs.steps)}${stepUnit}。${dfs.steps === bfs.steps ? "本次持平。" : "DFS 先找到了一条更长的路。"}DFS 不保证步数最少。`,
        `BFS took ${fmt(bfs.steps)}${stepUnit}, DFS ${fmt(dfs.steps)}${stepUnit}. ${dfs.steps === bfs.steps ? "They tied here." : "DFS took a longer route."} DFS does not guarantee the fewest hops.`],
      dijkstra: [`Dijkstra 按累计代价最小出队，找到最优 ${fmt(dij.cost)} ${unit}，展开了 ${dij.expanded} 个节点。`,
        `Dijkstra finds optimal ${fmt(dij.cost)} ${unit}, expanding ${dij.expanded} nodes.`],
      astar: [`A* 与 Dijkstra 的代价分别为 ${fmt(ast.cost)} 和 ${fmt(dij.cost)} ${unit}，各展开 ${ast.expanded} 和 ${dij.expanded} 个节点。${aStarSafe() ? "当前估计保证最优。" : "当前估计可能偏高，不保证最优。"}`,
        `A* and Dijkstra cost ${fmt(ast.cost)} and ${fmt(dij.cost)} ${unit}, expanding ${ast.expanded} and ${dij.expanded} nodes respectively. ${aStarSafe() ? "The estimate preserves optimality." : "The estimate may overshoot. Optimality is not guaranteed."}`]
    };
    const budget = topic.limit ? t(`预算 ${topic.limit} ${unit}，${missionAlgos[algo]}${selected.cost <= topic.limit ? " 在预算内。" : " 超出预算。"}`,
      `Budget ${topic.limit} ${unit}: ${missionAlgos[algo]}${selected.cost <= topic.limit ? " fits." : " exceeds budget."}`) : "";
    result.textContent = !selected.found ? t("终点不可达，请回草图打开缺口或撤销封锁。", "No route. Open a gap.")
      : [budget, t(...explain[algo])].filter(Boolean).join("\n");

    const adv = document.createElement("details"); adv.className = "adv-box"; adv.setAttribute("data-explain", "");
    const sum = document.createElement("summary"); sum.textContent = t("进阶检验 · 改变 A* 指南针 h 与激进倍率 w", "Advanced · Tune A* heuristic h & weight w");
    adv.append(sum);
    const rH = group(adv), rW = group(adv);
    const overestimate = k === "hex" ? t("距离 × 1.35", "Distance × 1.35") : t("街区距离估计", "Manhattan estimate");
    for (const [hk, lbl] of k === "grid" ? [["L1", "h=L₁"], ["L2", "h=L₂"], ["Linf", "h=L∞"], ["0", "h=0"]] : [["admissible", t("可采纳下界", "Admissible")], ["L1", overestimate], ["0", "h=0"]]) {
      button(rH, lbl, () => { m.advH = hk; m.algo = "astar"; m.pick = null; invalidateCompute(m); renderMission(); }, m.advH === hk);
    }
    for (const [wv, lbl] of [[1, "w=1.0"], [1.5, "w=1.5"], [2.5, "w=2.5"]]) {
      button(rW, lbl, () => { m.advW = wv; m.algo = "astar"; m.pick = null; invalidateCompute(m); renderMission(); }, m.advW === wv);
    }
    if (k === "grid") button(rW, m.advDiag ? t("8 方向（斜穿）", "8-dir") : t("4 方向", "4-dir"), () => { m.advDiag = !m.advDiag; m.algo = "astar"; resetTrial(); }, m.advDiag);
    const advNote = document.createElement("p"); advNote.className = "hint";
    advNote.textContent = ast.found && ast.cost > dij.cost
      ? t(`A* 比最低代价多花 ${fmt(ast.cost - dij.cost)} ${unit}。试把估计设为 0。`, `A* costs ${fmt(ast.cost - dij.cost)} ${unit} extra. Try setting h to zero.`)
      : aStarSafe() ? t("当前估计满足一致性。改变倍率，看看代价和展开数怎样变化。", "The estimate is consistent. Vary the multiplier and compare cost and expansions.")
        : t("当前估计可能偏高。一次结果相同，能说明次次都相同吗？", "The estimate may overshoot. Would one tie guarantee another?");
    adv.append(advNote);
    tools.append(adv);
  } else {
    const scales = scalesFor(key).map(size => {
      const { rows, graph } = getCompare(m, size);
      const factor = scaleFactor(key, size);
      return { size, rows, factor, label: scaleLabel(key, size, graph?.count),
        best: fmt(rows.find(r => r.algo === "dijkstra").cost / factor), current: rows.find(r => r.algo === algo) };
    });
    const { rows, factor: fac, current: selected } = scales.find(s => s.size === sz);
    prompt(t("图规模逐级放大，收益与计算量怎样变化？", "As the graph scales up, how do accuracy and work change?"),
      k === "metro" ? t("每段线路细分为多段，代价按细分倍数折算。沿途增加的点会改变总耗时吗？", "Divide each link into segments and rescale the costs. Do extra points change travel time?")
        : t("细分后，路线可以更贴近边界。比较折算代价和展开数，再清空路况做对照。", "Finer cells can follow boundaries more closely. Compare scaled costs and expansions, then clear the terrain."));

    const ctrl = group();
    for (const { size, label } of scales) button(ctrl, label, () => { stopSearchAnim(); m.size = size; m.pick = null; m.traceCache = null; m.tick = -1; renderMission(); }, size === sz);
    for (const [id, zh, en] of [["cost", "代价最低", "Lowest cost"], ["steps", "步数最少", "Fewest steps"]]) {
      button(ctrl, t(zh, en), () => { m.goal = id; m.pick = null; renderMission(); }, id === goal);
    }
    const expRow = group();
    if (key === "city") button(expRow,t("自己设计实验","Design trials"),openMapTrials);
    button(expRow, m.clearControl ? t("恢复路况地图", "Restore traffic") : t("对照：清空全部路况", "Control: clear all traffic"), () => {
      m.clearControl = !m.clearControl; resetTrial();
    }, m.clearControl);
    if (!m.clearControl) {
      button(expRow, m.centerBlock ? t(...topic.blockUndo) : t("反例：" + topic.blockLbl[0], "Counterexample: " + topic.blockLbl[1]), () => {
        m.centerBlock = !m.centerBlock; resetTrial();
      }, m.centerBlock).disabled = !canToggleBlock();
    }

    const addRow = table([t("选算法", "Pick"), k === "metro" ? t("站数", "Stops") : t("步数", "Steps"), t("折算代价", "Scaled"), t("已展开", "Expanded")]);
    for (const r of rows) {
      addRow([cell => button(cell, missionAlgos[r.algo], () => { stopSearchAnim(); m.algo = r.algo; m.pick = r.algo; m.traceCache = null; m.tick = -1; renderMission(); }, (m.pick || algo) === r.algo),
        fmt(r.steps), fmt(r.cost / fac), r.expanded]);
    }

    const strip = document.createElement("div"); strip.className = "scale-strip";
    strip.innerHTML = scales.map(({ size, label, best, current }) => {
      return `<div class="sc-card${size === sz ? " active" : ""}"><b>${label}</b><span>${t("最低折算 ", "Min ")}${best}</span><span>${missionAlgos[algo]} ${t("展开 ", "Exp ")}${current.expanded}</span></div>`;
    }).join("");
    tools.append(strip);

    if (!selected.found) {
      result.textContent = t("终点不可达，请回草图打开缺口。", "No route.");
    } else if (m.pick) {
      const uniform = new Set((plan.weights || plan.terrain).filter(Boolean)).size === 1;
      const guaranteed = uniform || goal === "steps" ? ["bfs"] : [];
      if (uniform || goal === "cost") {
        guaranteed.push("dijkstra");
        if (aStarSafe()) guaranteed.push("astar");
      }
      const minVal = Math.min(...rows.filter(r => r.found).map(r => r[goal]));
      const bestG = rows.filter(r => r.found && guaranteed.includes(r.algo) && r[goal] === minVal);
      const minExp = bestG.length ? Math.min(...bestG.map(r => r.expanded)) : Infinity;
      const winners = bestG.filter(r => r.expanded === minExp);
      const names = winners.map(r => missionAlgos[r.algo]).join(" / ");
      if (goal === "steps" && algo === "dfs" && selected.steps === minVal) {
        result.textContent = t(`DFS 本次走了 ${selected.steps}${stepUnit}，与 BFS 持平。这是本图结果，不是算法保证。`,
          `DFS tied BFS at ${selected.steps}${stepUnit} here. DFS cannot guarantee the fewest hops.`);
        if (!m.clearControl && !m.centerBlock && canToggleBlock()) {
          const trial = getCompare({ ...m, centerBlock: true, resultsCache: null }, sz).rows;
          const bfs = trial.find(r => r.algo === "bfs"), dfs = trial.find(r => r.algo === "dfs");
          result.textContent += bfs.found
            ? t(`试试${topic.blockLbl[0]}，BFS 走 ${bfs.steps}${stepUnit}，DFS 走 ${dfs.steps}${stepUnit}。`,
              ` If you ${topic.blockLbl[1]}, BFS takes ${bfs.steps}${stepUnit} and DFS ${dfs.steps}${stepUnit}.`)
            : t("封锁后终点不可达。", " Closing the hub leaves no route.");
        }
      } else if (winners.includes(selected)) {
        result.textContent = t(`选择成立。${uniform ? "当前各段等权，" : ""}${names} 可保证${goal === "cost" ? "代价最低" : "步数最少"}，本图展开 ${minExp} 个节点。`,
          `Sound choice. ${uniform ? "With equal costs, " : ""}${names} guarantees ${goal === "cost" ? "minimum cost" : "the fewest hops"} and expands ${minExp} nodes here.`);
      } else if (selected[goal] !== minVal) {
        const value = n => goal === "cost" ? fmt(n / fac) + " " + unit : fmt(n) + stepUnit;
        result.textContent = t(`${missionAlgos[algo]} 为 ${value(selected[goal])}，${names} 达到最低值 ${value(minVal)}。`,
          `${missionAlgos[algo]} gives ${value(selected[goal])}. ${names} reaches the minimum, ${value(minVal)}.`);
      } else if (!guaranteed.includes(algo)) {
        result.textContent = t(`${missionAlgos[algo]} 本次达到最优，当前规则下没有一般性保证。可选 ${names}。`,
          `${missionAlgos[algo]} is optimal on this run, with no general guarantee. Try ${names}.`);
      } else {
        result.textContent = t(`两者都能保证最优。本图中 ${names} 少查 ${selected.expanded - minExp} 个节点。`,
          `Both guarantee optimality. ${names} expands ${selected.expanded - minExp} fewer nodes here.`);
      }
    } else if (!m.clearControl) {
      result.textContent = t("先选能保证目标的算法，再比较它们在本图展开的节点数。", "Pick algorithms that guarantee your goal, then compare their expansion counts here.");
    }
    if (m.clearControl) {
      const values = scales.map(s => s.best).join(" / ");
      result.textContent += (result.textContent ? "\n" : "") + t(`清空后各尺度最低折算代价为 ${values}。对比展开数，细分值得吗？`,
        `Minimum scaled costs with traffic cleared: ${values}. Compare expansions. Was refinement worth it?`);
    }
  }
  function resetTrial() {
    m.route = []; m.feedback = ""; m.pick = null; invalidateCompute(m); renderMission();
  }
  function canToggleBlock() {
    return m.centerBlock || planSig(plan) !== planSig(effectivePlan({ ...m, centerBlock: true }));
  }
  function aStarSafe() {
    return m.advH === "0" || (m.advW === 1 && (k === "grid" ? !m.advDiag || m.advH === "Linf" : m.advH === "admissible"));
  }
  m.evidence = [title, predicted ? t("原猜想　", "Prediction · ") + t(predicted[1], predicted[2]) : "", m.route.length ? walk : "", step >= 4 ? result.textContent : ""].filter(Boolean).join("\n");
  $("paperState").textContent = m.evidence + "\n" + m.note;
  drawMission();
}

function toggleSearchAnim(sz) {
  if (searchTimer !== null) { stopSearchAnim(); renderMission(); return; }
  const m = mission, tr = getTrace(m, sz, m.algo), last = Math.max(0, tr.frames.length - 1);
  if (m.tick >= last) m.tick = 0;
  searchTimer = setInterval(() => { m.tick++; if (m.tick >= last) stopSearchAnim(); renderMission(); }, 110);
  renderMission();
}

/* =========================================================================
 * 5. 交互绑定（支持方格拖拽 + 六边形点击 + 轨道边/站点击 + 翻页笔）
 * ========================================================================= */
function selectMission(key) {
  stopSearchAnim(); stopMouseRace();
  missionKey = key;
  if (!missionCases.has(key)) missionCases.set(key, newMission(key));
  mission = missionCases.get(key);
  renderMission();
}
function missionStep(step) {
  stopSearchAnim();
  if (step < 5 && mission.clearControl) { mission.clearControl = false; mission.pick = null; invalidateCompute(mission); }
  mission.reality = step === 6; mission.timed = false;
  mission.step = Math.max(1, Math.min(5, step));
  mission.feedback = ""; mission.tick = -1;
  renderMission();
}
function changePlan(plan) { mission.plan = plan; invalidateCompute(mission); mission.pick = null; mission.route = []; mission.feedback = ""; }
function rememberSketch() { mission.undo.push(clonePlan(mission.plan)); if (mission.undo.length > 32) mission.undo.shift(); }

function missionEdgeClick(idx) {
  const m = mission;
  if (m.step !== 2 || kindOf(m.key) !== "metro") return;
  rememberSketch(); m.showRefPreview = false; m.userEdited = true;
  m.plan.weights[idx] = typeof m.brush === "number" ? m.brush : 1;
  changePlan(m.plan); renderMission();
}

function markMissionCell(id) {
  const m = mission, k = kindOf(m.key), plan = m.step === 2 ? m.plan : effectivePlan(m);
  if (k === "metro") {
    if (m.step === 2) {
      if (id === plan.start || id === plan.end) return;
      m.showRefPreview = false; m.userEdited = true;
      const idx = plan.blocked.indexOf(id);
      if (idx >= 0) plan.blocked.splice(idx, 1); else plan.blocked.push(id);
      changePlan(plan);
    } else if (m.step === 3) {
      const g = Engine.metroGraph(plan, 1), last = m.route.at(-1) ?? g.P;
      m.feedback = "";
      if (m.route.length && id === (m.route.at(-2) ?? g.P)) m.route.pop();
      else if (last === g.B) m.feedback = t("已到终点。可重走、封锁钟楼或进「④ 看搜索」。", "Arrived.");
      else if (g.blocked.has(id)) m.feedback = t("该站已封闭。", "Station closed.");
      else if (!g.neighbors(last).some(([v]) => v === id)) m.feedback = t("请沿相邻轨道一站一站前进。", "Step to an adjacent station.");
      else m.route.push(id);
    }
    return;
  }
  const side = k === "hex" ? 7 : 9;
  const start = missionPoint(plan.start, side), end = missionPoint(plan.end, side);
  if (m.step === 2) {
    m.showRefPreview = false; m.userEdited = true;
    const brush = m.brush;
    if (brush === "start" || brush === "end") {
      if (id === start || id === end) return;
      plan[brush] = [id % side, Math.floor(id / side)]; plan.terrain[id] = 1;
    } else {
      if (id === start || id === end || plan.terrain[id] === brush) return;
      plan.terrain[id] = brush;
    }
    changePlan(plan);
  } else if (m.step === 3) {
    const last = m.route.at(-1) ?? start;
    const legal = k === "hex" ? Engine.hexGraph(plan, 1).neighbors(last).map(([v]) => v) : Engine.nbrs(Engine.missionGrid(plan, 9), last);
    m.feedback = "";
    if (m.route.length && id === (m.route.at(-2) ?? start)) m.route.pop();
    else if (last === end) m.feedback = t("已到终点。可重走、变条件或进「④ 看搜索」。", "Arrived.");
    else if (!plan.terrain[id]) m.feedback = t("这里不能通行，试着绕开它。", "Blocked. Try a detour.");
    else if (!legal.includes(id)) m.feedback = k === "hex" ? t("请点六边形周围 6 个相邻格之一。", "Tap one of the 6 adjacent hexes.") : t("每步只能横走或竖走一格。", "Move one square horizontally or vertically.");
    else if (m.route.length >= 4096) m.feedback = t("路线过长，请重走。", "Reset this long route.");
    else m.route.push(id);
  }
}
function missionCellClick(id) { if (mission.step === 2) rememberSketch(); markMissionCell(id); renderMission(); }

let stroke = null;
const missionCells = $("missionCells");
missionCells.addEventListener("pointerdown", event => {
  if (mission?.step !== 2 || kindOf(mission.key) !== "grid" || event.button !== 0 || typeof mission.brush !== "number" || !event.target.dataset.point) return;
  stroke = { id: event.pointerId, point: Number(event.target.dataset.point), moving: false };
  missionCells.setPointerCapture?.(event.pointerId);
});
missionCells.addEventListener("pointermove", event => {
  if (!stroke || stroke.id !== event.pointerId || mission?.step !== 2) return;
  const box = missionCells.getBoundingClientRect();
  const cx = Math.floor((event.clientX - box.left) * 9 / box.width), cy = 8 - Math.floor((event.clientY - box.top) * 9 / box.height);
  const point = cy * 9 + cx;
  if (cx < 0 || cx > 8 || cy < 0 || cy > 8 || point === stroke.point) return;
  if (!stroke.moving) { rememberSketch(); markMissionCell(stroke.point); stroke.moving = true; }
  const dx = cx - stroke.point % 9, dy = cy - Math.floor(stroke.point / 9), steps = Math.max(Math.abs(dx), Math.abs(dy));
  for (let j = 1; j <= steps; j++) markMissionCell(stroke.point + Math.round(dx * j / steps) + 9 * Math.round(dy * j / steps));
  stroke.point = point; drawMission();
});
missionCells.addEventListener("pointerup", event => {
  if (stroke?.id !== event.pointerId) return;
  const last = stroke; stroke = null;
  if (last.moving) renderMission(); else missionCellClick(last.point);
});
missionCells.addEventListener("pointercancel", () => { stroke = null; if (mission) renderMission(); });

function clearPhoto() { photoRequest++; if (photoURL) URL.revokeObjectURL(photoURL); photoURL = ""; $("missionPhoto").removeAttribute("src"); }
$("missionImage").onchange = async () => {
  const input = $("missionImage"), file = input.files[0], owner = mission;
  input.value = "";
  if (!file || owner?.key !== "local") return;
  const req = ++photoRequest;
  let url;
  try {
    if (file.size > 12 * 1024 * 1024 || !["image/png", "image/jpeg", "image/webp"].includes(file.type)) throw Error("Invalid image");
    url = URL.createObjectURL(file);
    const img = new Image(); img.src = url; await img.decode();
    if (req !== photoRequest || owner !== mission) return;
    clearPhoto(); photoURL = url; $("missionPhoto").src = url; owner.feedback = ""; renderMission();
  } catch {
    if (req === photoRequest && owner === mission) $("missionResult").textContent = t("请选择不超过 12 MiB 的 PNG、JPEG 或 WebP 图片。", "Choose a PNG, JPEG or WebP image up to 12 MiB.");
  } finally { if (url && url !== photoURL) URL.revokeObjectURL(url); }
};

$("missionNote").oninput = () => { if (mission) { mission.note = $("missionNote").value; $("paperState").textContent = mission.evidence + "\n" + mission.note; } };
$("missionBack").onclick = () => missionStep(mission.reality ? 5 : mission.step - 1);
$("missionNext").onclick = () => mission.reality ? window.print() : missionStep(mission.step + 1);
window.occMissionStep = dir => { if (!mission) return false; missionStep(Math.min(6, (mission.reality ? 6 : mission.step) + dir)); return true; };
window.occPause = () => { stopSearchAnim(); stopMouseRace(); };
document.addEventListener("visibilitychange", () => { if (document.hidden) window.occPause(); });
window.addEventListener("pagehide", window.occPause);

$("print").onclick = () => window.print();
$("save").onclick = () => { experimentLog.download(new Blob([JSON.stringify(mazeRecord(true), null, 2)], { type: "application/json" }), "occ-mission.json"); };
$("load").onclick = () => { window.occPause(); $("file").click(); };
$("file").onchange = async () => {
  const file = $("file").files[0]; if (!file) return; $("file").value = "";
  try {
    if (file.size > 1048576) throw Error("Oversized");
    loadMazeRecord(JSON.parse(await file.text()), true);
    $("notice").textContent = t("记录已打开。", "Record loaded.");
  } catch {
    $("notice").textContent = t("无法读取，请选择本实践课保存的 JSON 文件。", "Choose a valid JSON record saved by this practice lab.");
  }
};

function language() {
  document.documentElement.lang = english ? "en" : "zh-CN";
  for (const [el, zh] of staticLabels) el.textContent = t(zh, el.dataset.en);
  $("lang").textContent = t("English", "中文"); $("lang").lang = english ? "zh-CN" : "en";
  const langSuffix = english ? "?lang=en" : "";
  $("home").href = "index.html" + langSuffix;
  $("l1Link").href = "maze-lab.html" + langSuffix;
  $("l2Link").href = "maze-lab.html?lesson=2" + (english ? "&lang=en" : "");
  $("lycheeLink").href = "lychee.html" + langSuffix;
  $("voyagesLink").href = "voyages.html" + langSuffix;
  $("atlasLink").href = "atlas.html" + langSuffix;
  $("scoutLink").href = "scout.html" + langSuffix;
  renderMission();
}
$("lang").onclick = () => { english = !english; language(); };

const initParam = query.get("mission");
const startMouse = initParam === "mouse";
missionKey = Object.hasOwn(missions, initParam) ? initParam : "city";
mission = newMission(missionKey);
if (startMouse) {
  const track = query.get("track");
  Object.assign(mission, { step: 5, track: MouseContests.ids.includes(track) ? track : "classic", reality: true });
}
missionCases.set(missionKey, mission);
language();
