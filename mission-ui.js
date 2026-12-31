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

function svgNode(name, attrs, content) {
  const el = document.createElementNS("http://www.w3.org/2000/svg", name);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  if (content !== undefined) el.textContent = content;
  return el;
}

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
    blockLbl: ["封正中 (4,4)", "block (4,4)"], blockUndo: ["撤销封 (4,4)", "Unblock (4,4)"], clearVal: 6
  },
  tower: {
    kind: "grid", topo: ["正方形方格", "Square grid"],
    name: ["塔防补给", "Supply run"], title: ["补给车该过哪座桥？", "Which bridge should the convoy take?"],
    question: ["补给车只剩 16 点护甲，能从营地 P 抵达城堡 B 吗？", "Can the convoy reach castle B from camp P with 16 armor?"],
    brief: ["河面禁行，南桥离炮台近，北桥更安全却要绕路。每格都会消耗护甲。", "Water blocks passage. The south bridge is under fire; the north bridge is safer but longer."],
    legend: ["普通地 1 · 警戒区 3 · 炮火区 5 · 河面禁行", "Clear 1 · Exposed 3 · Fire 5 · River blocked"], unit: ["点护甲", "armor"], limit: 16,
    blockLbl: ["封正中 (4,4)", "block (4,4)"], blockUndo: ["撤销封 (4,4)", "Unblock (4,4)"], clearVal: 8
  },
  palace: {
    kind: "grid", topo: ["正方形方格", "Square grid"],
    name: ["故宫外绕", "Palace"], title: ["从西华门到东华门，绕哪边？", "Which way around the palace?"],
    question: ["不进宫，从西侧 P 到东侧 B，走南边还是北边？", "Stay outside the palace. North or south from P to B?"],
    brief: ["故宫南北 961 米、东西 753 米。假设南侧三段拥挤，绕北侧值得吗？", "Forbidden City is 961 m by 753 m. If three southern segments are crowded, is going north worth it?"],
    legend: ["普通 1 · 南侧拥挤 5 · 宫城与水域禁行", "Open 1 · Crowded south 5 · Palace & moat blocked"], unit: ["点", "units"],
    blockLbl: ["封正中 (4,4)", "block (4,4)"], blockUndo: ["撤销封 (4,4)", "Unblock (4,4)"], clearVal: 8
  },
  house: {
    kind: "grid", topo: ["正方形方格", "Square grid"],
    name: ["房屋通行", "Floor plan"], title: ["扫地机能回到充电座吗？", "Can the robot reach its dock?"],
    question: ["从客厅 P 到卧室 B，剩下 15 格电够用吗？", "Is 15 units of battery enough from lounge P to bedroom B?"],
    brief: ["地毯更费电。直接穿过地毯还是绕到另一扇门更省电？", "Rugs drain battery faster. Cross the rug or use the other doorway?"],
    legend: ["地板 1 · 薄毯 3 · 厚毯 5 · 墙柜禁行", "Floor 1 · Thin rug 3 · Thick rug 5 · Walls blocked"], unit: ["格电", "units"], limit: 15,
    blockLbl: ["封正中 (4,4)", "block (4,4)"], blockUndo: ["撤销封 (4,4)", "Unblock (4,4)"], clearVal: 6
  },
  hex: {
    kind: "hex", topo: ["六边形蜂巢 · 6 邻接", "Hex honeycomb · 6-dir"],
    name: ["群岛海图", "Archipelago"], title: ["六边形海图：穿风暴还是绕北道？", "Hex sea chart: cross the storm or detour?"],
    question: ["商船从西港 P 航向灯塔 B，10 小时内能躲过暗礁风暴吗？", "Can the ship sail from West Port P to Lighthouse B within 10 hours?"],
    brief: ["大海没有十字路口——用六边形蜂巢建模，6 个方向距离完全相等。直穿风暴 4 格，绕北航道会更省时吗？", "Oceans have no square corners—hexagons give 6 equal-distance headings. Is skirting the storm faster?"],
    legend: ["顺风海 1 时 · 浅滩 3 时 · 风暴 5 时 · 岛屿 ▲ 禁行", "Calm sea 1h · Shoal 3h · Storm 5h · Island ▲ blocked"], unit: ["小时", "hr"], limit: 10,
    blockLbl: ["封海峡 (3,3)", "block (3,3)"], blockUndo: ["撤销封 (3,3)", "Unblock (3,3)"], clearVal: 4
  },
  metro: {
    kind: "metro", topo: ["不规则加权图 G=(V,E,w)", "Weighted graph G=(V,E,w)"],
    name: ["轨道网络", "Metro graph"], title: ["没有方格：少停几站就更快吗？", "No grid at all: fewer stops = faster?"],
    question: ["从西站 P 到东站 B，13 分钟内赶得上吗？直达旧城线只要 3 站！", "West P to East B in 13 minutes? Old-Town Direct is only 3 stops!"],
    brief: ["真实地铁不需要画格子——车站是点 V，区间是带权边 E。旧城线 3 站却严重限速，北环快线 5 站反而更快吗？", "Real transit needs no grid—stations are vertices V and tracks are weighted edges E. Can a 5-stop express beat a 3-stop slow line?"],
    legend: ["边上数字 = 区间耗时（分）· 点边可直接改权", "Edge number = segment time (min)"], unit: ["分钟", "min"], limit: 13,
    blockLbl: ["封中枢 钟楼", "close Bell Tower"], blockUndo: ["撤销封钟楼", "Reopen hub"], clearVal: 3
  },
  local: {
    kind: "grid", topo: ["正方形方格", "Square grid"],
    name: ["我的地图", "My map"], title: ["把身边的路画成一张图", "Map a route you know"],
    question: ["选两个熟悉的地点，哪一条路最省力？", "Which path between two familiar places takes least effort?"],
    brief: ["选一张本机地图或平面图，在下一步自己决定保留哪些障碍与慢区。", "Pick a local map or floor plan, then decide what to keep in the sketch."],
    legend: ["普通 1 · 较慢 3 · 很慢 5 · 禁行 0", "Normal 1 · Slow 3 · Very slow 5 · Blocked 0"], unit: ["点", "units"],
    blockLbl: ["封正中 (4,4)", "block (4,4)"], blockUndo: ["撤销封 (4,4)", "Unblock (4,4)"], clearVal: 6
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
function scaleLabel(key, sz) {
  const k = kindOf(key);
  if (k === "grid") return `${sz}×${sz} (${{ 9: "1×", 27: "9×", 45: "25×" }[sz]})`;
  if (k === "hex") return `${7 * sz}×${7 * sz} (${sz * sz}×)`;
  return `${Engine.METRO_NODES.length + Engine.METRO_EDGES.length * (sz - 1)}${t("站", " st")} (${sz}×)`;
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
  const base = (m.step === 2 && !m.showRefPreview)
    ? m.plan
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
  const sig = [sz, planSig(p), m.advH, m.advW, m.advDiag].join("#");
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
function stopMouseRace() { if (mouseFrame !== null) { cancelAnimationFrame(mouseFrame); mouseFrame = null; } }

/* =========================================================================
 * 2. 存档与验证契约（完全兼容 occ-maze-2，并支持 hex / metro）
 * ========================================================================= */
function requireMission(ok) { if (!ok) throw Error("Invalid mission record"); }
function mazeRecord(full) {
  const m = mission, base = m.userEdited || m.key === "local" ? m.plan : defaultPlan(m.key);
  return {
    version: "occ-maze-2", mission: m.key, plan: clonePlan(base),
    userEdited: Boolean(m.userEdited), centerBlock: Boolean(m.centerBlock), clearControl: Boolean(m.clearControl),
    view: m.view, track: m.track, turn: m.turn, reality: full && m.reality, timed: full && m.reality && Boolean(m.timed),
    step: full ? m.step : 2, route: full ? m.route.slice() : [], guess: full ? m.guess : null,
    algo: m.algo, size: m.size, goal: m.goal, pick: full ? m.pick : null, note: full ? m.note : ""
  };
}
function loadMazeRecord(data, full) {
  requireMission(data?.version === "occ-maze-2" && typeof data.mission === "string" && Object.hasOwn(missions, data.mission));
  const { mission: key, step, plan, route, guess, algo, size, goal, pick, note, turn, track, reality } = data;
  const k = kindOf(key);
  requireMission([0.30, 0.10].includes(turn) && ["own", "classic"].includes(track) && typeof reality === "boolean" && (!reality || step === 5) && typeof data.timed === "boolean" && (!data.timed || reality));
  requireMission([1, 2, 3, 4, 5].includes(step) && scalesFor(key).includes(size) && ["cost", "steps"].includes(goal)
    && [null, "short", "detour", "none"].includes(guess) && typeof algo === "string" && Object.hasOwn(missionAlgos, algo)
    && (pick === null || pick === algo) && typeof note === "string" && note.length <= 480 && Array.isArray(route) && route.length <= 4096);
  if (k === "grid") {
    const grid = Engine.missionGrid(plan, 9);
    let at = grid.P;
    for (const id of route) { requireMission(at !== grid.B && Engine.nbrs(grid, at).includes(id)); at = id; }
  } else if (k === "hex") {
    requireMission(plan?.kind === "hex" && Array.isArray(plan.terrain) && plan.terrain.length === 49);
    const g = Engine.hexGraph(plan, 1);
    let at = g.P;
    for (const id of route) { requireMission(at !== g.B && g.neighbors(at).some(([v]) => v === id)); at = id; }
  } else {
    requireMission(plan?.kind === "metro" && Array.isArray(plan.weights) && plan.weights.length === Engine.METRO_EDGES.length);
    const g = Engine.metroGraph(plan, 1);
    let at = g.P;
    for (const id of route) { requireMission(at !== g.B && g.neighbors(at).some(([v]) => v === id)); at = id; }
  }
  const next = newMission(key);
  next.plan = clonePlan(plan);
  next.userEdited = data.userEdited ?? true;
  next.centerBlock = Boolean(data.centerBlock);
  next.clearControl = Boolean(data.clearControl);
  if (["map", "iso", "graph"].includes(data.view)) next.view = data.view;
  Object.assign(next, { algo, size, goal, step: 2, turn, track, reality: full && reality });
  if (full) Object.assign(next, { step, route: route.slice(), guess, pick, note, timed: data.timed });
  if (key === "local") clearPhoto();
  missionCases.set(key, next);
  selectMission(key);
}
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
    ? t("P 出发　→　B 目的地", "P Start　→　B Destination") + " · " + t(...topic.topo)
    : t(...topic.legend) + (step >= 4 ? t("　青=已展开 · 橙=待检查 · 青线=路线", "　Teal=Closed · Amber=Open · Line=Path") : "");
  tools.replaceChildren(); result.textContent = "";
  const prompt = (q, brief) => { $("missionQuestion").textContent = q; $("missionBrief").textContent = brief; };

  if (m.reality) { renderReality({ group, button, table, prompt }); return; }

  if (step === 1) {
    prompt(t(...topic.question), t(...topic.brief));
    if (key === "local") button(group(), photoURL ? t("更换底图", "Change image") : t("选取本机图片", "Choose local image"), () => $("missionImage").click());
    const row = group();
    for (const [id, zh, en] of prediction) button(row, t(zh, en), () => { m.guess = id; renderMission(); }, id === m.guess);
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
    prompt(t("看清搜索过程：走的路 vs 算法查的节点", "See the search: route taken vs nodes inspected"),
      t("切换算法对比青底「Closed」与橙框「Open」，并切左上「绘景 / 3D 沙盘 / 拓扑图」验证算法与画风无关。", "Compare Closed (teal) & Open (amber) across algorithms, and toggle Map / 3D / Graph views to see invariance."));

    const stats = document.createElement("div"); stats.className = "live-strip";
    stats.innerHTML = `<span>${t("已展开 Closed", "Closed")} <b>${fr.closed.size}</b></span>`
      + `<span>${t("待检查 Open", "Open")} <b>${fr.open.length}</b></span>`
      + `<span>${t("当前拍", "Step")} <b>${m.tick}/${lastTick}</b></span>`
      + `<span>${t("路线代价", "Cost")} <b>${fmt(selected.cost)} ${unit}</b></span>`;
    tools.append(stats);

    const playRow = group(tools, "playbar");
    button(playRow, searchTimer ? t("暂停", "Pause") : t("▶ 演示展开", "▶ Animate"), () => toggleSearchAnim(sz), Boolean(searchTimer)).className = "primary";
    button(playRow, "◀", () => { stopSearchAnim(); m.tick = Math.max(0, m.tick - 1); renderMission(); }).disabled = m.tick <= 0;
    button(playRow, "▶", () => { stopSearchAnim(); m.tick = Math.min(lastTick, m.tick + 1); renderMission(); }).disabled = m.tick >= lastTick;
    button(playRow, t("看终点", "End"), () => { stopSearchAnim(); m.tick = lastTick; renderMission(); }).disabled = m.tick >= lastTick;
    button(playRow, m.centerBlock ? t(...topic.blockUndo) : t("反例：" + topic.blockLbl[0], "Counterexample: " + topic.blockLbl[1]), () => {
      m.centerBlock = !m.centerBlock; invalidateCompute(m); renderMission();
    }, m.centerBlock);

    const addRow = table([t("算法", "Algorithm"), k === "metro" ? t("站数", "Stops") : t("步数", "Steps"), t("代价", "Cost"), t("已展开", "Expanded")]);
    for (const r of rows) {
      addRow([cell => button(cell, missionAlgos[r.algo], () => { stopSearchAnim(); m.algo = r.algo; m.traceCache = null; m.tick = -1; renderMission(); }, algo === r.algo), fmt(r.steps), fmt(r.cost), r.expanded]);
    }
    const dij = rows.find(r => r.algo === "dijkstra"), ast = rows.find(r => r.algo === "astar");
    const bfs = rows.find(r => r.algo === "bfs"), dfs = rows.find(r => r.algo === "dfs");
    const explain = {
      bfs: ["BFS 按跳数逐层扩，保证最少步/站数，但忽略每步权重代价。", "BFS expands by hop count—fewest steps, ignoring edge weights."],
      dfs: [m.centerBlock ? `封锁中枢后 BFS 为 ${fmt(bfs.steps)} 步，DFS 立刻偏航至 ${fmt(dfs.steps)} 步（代价 ${fmt(dfs.cost)}）！一次巧合不等于保证。`
        : "DFS 碰巧首方向走对才与 BFS 持平——点「反例」看封锁中枢后它会怎样失控！",
        m.centerBlock ? `After blocking center: BFS takes ${fmt(bfs.steps)} while DFS detours to ${fmt(dfs.steps)}! Luck ≠ guarantee.`
          : "DFS tied by luck—click Counterexample to see it break!"],
      dijkstra: [`Dijkstra 按累计代价最小出队，找到最优 ${fmt(dij.cost)} ${unit}，展开了 ${dij.expanded} 个节点。`,
        `Dijkstra finds optimal ${fmt(dij.cost)} ${unit}, expanding ${dij.expanded} nodes.`],
      astar: [`A* 同样找到 ${fmt(ast.cost)} ${unit}，借助朝终点的距离下界只展开 ${ast.expanded} 个节点（比 Dijkstra 少查 ${dij.expanded - ast.expanded} 个）。`,
        `A* finds the same ${fmt(ast.cost)} ${unit} while expanding only ${ast.expanded} nodes (${dij.expanded - ast.expanded} fewer).`]
    };
    const budget = topic.limit ? t(`预算 ${topic.limit} ${unit}，${missionAlgos[algo]}${selected.cost <= topic.limit ? " 可以准时到达。" : " 超出预算。"}`,
      `Budget ${topic.limit} ${unit}: ${missionAlgos[algo]}${selected.cost <= topic.limit ? " fits." : " exceeds budget."}`) : "";
    result.textContent = !selected.found ? t("终点不可达，请回草图打开缺口或撤销封锁。", "No route. Open a gap.")
      : [budget, t(...explain[algo])].filter(Boolean).join("\n");

    const adv = document.createElement("details"); adv.className = "adv-box"; adv.setAttribute("data-explain", "");
    const sum = document.createElement("summary"); sum.textContent = t("进阶检验 · 改变 A* 指南针 h 与激进倍率 w", "Advanced · Tune A* heuristic h & weight w");
    adv.append(sum);
    const rH = group(adv), rW = group(adv);
    for (const [hk, lbl] of k === "grid" ? [["L1", "h=L₁"], ["L2", "h=L₂"], ["Linf", "h=L∞"], ["0", "h=0"]] : [["admissible", t("可采纳下界", "Admissible")], ["L1", t("高估 1.35×", "Overest")], ["0", "h=0"]]) {
      button(rH, lbl, () => { m.advH = hk; m.algo = "astar"; invalidateCompute(m); renderMission(); }, m.advH === hk);
    }
    for (const [wv, lbl] of [[1, "w=1.0"], [1.5, "w=1.5"], [2.5, "w=2.5"]]) {
      button(rW, lbl, () => { m.advW = wv; m.algo = "astar"; invalidateCompute(m); renderMission(); }, m.advW === wv);
    }
    if (k === "grid") button(rW, m.advDiag ? t("8 方向（斜穿）", "8-dir") : t("4 方向", "4-dir"), () => { m.advDiag = !m.advDiag; m.algo = "astar"; invalidateCompute(m); renderMission(); }, m.advDiag);
    const advNote = document.createElement("p"); advNote.className = "hint";
    advNote.textContent = ast.found && dij.found && ast.cost > dij.cost
      ? t(`高估警报：A* 只查 ${ast.expanded} 个却花 ${fmt(ast.cost)}（最优 ${fmt(dij.cost)}），破坏了可采纳性！`, `Overestimate alert: A* expanded ${ast.expanded} but cost ${fmt(ast.cost)} vs optimal ${fmt(dij.cost)}.`)
      : t(`当前 A* (${m.advH}, w=${m.advW})：代价 ${fmt(ast.cost)} · 展开 ${ast.expanded}。试调大 w=2.5 检验何时失准。`, `A* (${m.advH}, w=${m.advW}): cost ${fmt(ast.cost)}, expanded ${ast.expanded}. Try w=2.5.`);
    adv.append(advNote);
    tools.append(adv);
  } else {
    const scales = scalesFor(key), rows = getCompare(m, sz).rows, selected = rows.find(r => r.algo === algo);
    const bfsRow = rows.find(r => r.algo === "bfs"), dfsRow = rows.find(r => r.algo === "dfs"), fac = scaleFactor(key, sz);
    prompt(t("图规模逐级放大，收益与计算量怎样变化？", "As the graph scales up, how do accuracy and work change?"),
      t(`地图实时呈现该尺度下的展开区域。点「清空全部路况对照」，三尺度最低折算代价均锁死在 ${topic.clearVal}。`, `Inspect expanded regions at each scale. Clear all traffic to see all 3 scales lock at ${topic.clearVal}.`));

    const ctrl = group();
    for (const s of scales) button(ctrl, scaleLabel(key, s), () => { stopSearchAnim(); m.size = s; m.pick = null; m.traceCache = null; m.tick = -1; renderMission(); }, s === sz);
    for (const [id, zh, en] of [["cost", "代价最低", "Lowest cost"], ["steps", "步数最少", "Fewest steps"]]) {
      button(ctrl, t(zh, en), () => { m.goal = id; m.pick = null; renderMission(); }, id === goal);
    }
    const expRow = group();
    button(expRow, m.clearControl ? t("恢复路况地图", "Restore traffic") : t("对照：清空全部路况", "Control: clear all traffic"), () => {
      m.clearControl = !m.clearControl; m.pick = null; invalidateCompute(m); renderMission();
    }, m.clearControl);
    if (!m.clearControl) {
      button(expRow, m.centerBlock ? t(...topic.blockUndo) : t("反例：" + topic.blockLbl[0], "Counterexample: " + topic.blockLbl[1]), () => {
        m.centerBlock = !m.centerBlock; m.pick = null; invalidateCompute(m); renderMission();
      }, m.centerBlock);
    }

    const addRow = table([t("选算法", "Pick"), k === "metro" ? t("站数", "Stops") : t("步数", "Steps"), t("折算代价", "Scaled"), t("已展开", "Expanded")]);
    for (const r of rows) {
      addRow([cell => button(cell, missionAlgos[r.algo], () => { stopSearchAnim(); m.algo = r.algo; m.pick = r.algo; m.traceCache = null; m.tick = -1; renderMission(); }, (m.pick || algo) === r.algo),
        fmt(r.steps), fmt(r.cost / fac), r.expanded]);
    }

    const strip = document.createElement("div"); strip.className = "scale-strip";
    strip.innerHTML = scales.map(s => {
      const ds = getCompare(m, s).rows, cur = ds.find(r => r.algo === algo), minCost = fmt(ds.find(r => r.algo === "dijkstra").cost / scaleFactor(key, s));
      return `<div class="sc-card${s === sz ? " active" : ""}"><b>${scaleLabel(key, s)}</b><span>${t("最低折算 ", "Min ")}${minCost}</span><span>${missionAlgos[algo]} ${t("展开 ", "Exp ")}${cur.expanded}</span></div>`;
    }).join("");
    tools.append(strip);

    if (!selected.found) {
      result.textContent = t("终点不可达，请回草图打开缺口。", "No route.");
    } else if (m.pick) {
      const guaranteed = goal === "cost" ? ["dijkstra", "astar"] : ["bfs"];
      const minVal = Math.min(...rows.filter(r => r.found).map(r => r[goal]));
      const bestG = rows.filter(r => r.found && guaranteed.includes(r.algo) && r[goal] === minVal);
      const minExp = bestG.length ? Math.min(...bestG.map(r => r.expanded)) : Infinity;
      const winners = bestG.filter(r => r.expanded === minExp);
      if (goal === "steps" && selected.algo === "dfs" && selected.steps === bfsRow.steps) {
        const ex = k === "hex" ? "BFS 仅 5 步而 DFS 会暴涨到 29 步" : k === "metro" ? "BFS 仅 5 站 10 分而 DFS 会偏航绕路" : "BFS 仅 8 步而 DFS 会暴涨到 48 步";
        result.textContent = t(`注意：本图 DFS 碰巧走了 ${fmt(dfsRow.steps)} 步、展开更少，但这只是一次巧合，不是算法保证！点「反例：${topic.blockLbl[0]}」，${ex}；保证最少步数应选 BFS。`,
          `Careful: DFS tied at ${fmt(dfsRow.steps)} by luck, not guarantee! Toggle Counterexample to see it break; choose BFS for guaranteed fewest steps.`);
      } else if (winners.includes(selected)) {
        result.textContent = t(`选择成立：按「${goal === "cost" ? "代价最低" : "步数最少"}」且有一般性保证，${winners.map(r => missionAlgos[r.algo]).join(" / ")} 最优（展开 ${minExp}）。`,
          `Sound choice: ${winners.map(r => missionAlgos[r.algo]).join(" / ")} guarantees the goal with ${minExp} expanded.`);
      } else if (selected[goal] !== minVal) {
        result.textContent = t(`请先看目标列：${missionAlgos[algo]} 还不是最小（最优需保证且展开 ${minExp}）。`,
          `Check the goal column first: ${missionAlgos[algo]} is not optimal.`);
      } else {
        result.textContent = t(`路线目标相同，但 ${winners.map(r => missionAlgos[r.algo]).join(" / ")} 可少查 ${selected.expanded - minExp} 个节点！`,
          `Same route quality, but ${winners.map(r => missionAlgos[r.algo]).join(" / ")} expands ${selected.expanded - minExp} fewer!`);
      }
      if (m.clearControl) result.textContent += "\n" + t(`清空路况对照：三尺度折算代价恒为 ${topic.clearVal}，证明精细网格的变化来自障碍与慢区边界。`, `Clear-terrain control: all 3 scales yield ${topic.clearVal}.`);
    } else {
      result.textContent = m.clearControl
        ? t(`清空全部路况后，三尺度最低折算代价均为 ${topic.clearVal}；切回原路况对比精度收益与展开节点数。`, `With traffic cleared, all 3 scales yield ${topic.clearVal}.`)
        : t("点表中算法检验判断：先满足目标且有保证，再选展开最少的算法。可点「对照：清空全部路况」验证折算代价。", "Pick an algorithm in the table to test your decision, or toggle Clear terrain control.");
    }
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
  renderMission();
}
$("lang").onclick = () => { english = !english; language(); };

const initParam = query.get("mission");
const startMouse = initParam === "mouse";
missionKey = Object.hasOwn(missions, initParam) ? initParam : "city";
mission = newMission(missionKey);
if (startMouse) Object.assign(mission, { step: 5, track: "classic", reality: true });
missionCases.set(missionKey, mission);
language();
