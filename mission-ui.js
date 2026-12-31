/**
 * [INPUT]: 依赖 maze-engine.js 的 Maze.Engine、mission-scenes.js 的 drawMissionScene 与 renderReality 及 mission.html DOM
 * [OUTPUT]: 对外提供 readSetup / restoreSetup / mazeRecord / loadMazeRecord / window.occMissionStep / window.occPause
 * [POS]: 单元一独立实践课（加权路线、计算成本可视化、尺度对照与电子鼠现实检验）交互控制器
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
 * 1. 场景定义与独立实践课状态
 * ========================================================================= */
const missions = {
  city: {
    name: ["城市送件", "City delivery"], title: ["哪条路能准时送到？", "Can the parcel arrive on time?"],
    question: ["午高峰，从 P 到 B 能赶上 12 分钟的时限吗？", "Can you deliver from P to B in 12 minutes at rush hour?"],
    brief: ["直穿商业街少过几个路口，但车流极慢。绕到北环会更早到吗？", "The direct street has fewer intersections but heavy traffic. Could the northern loop arrive earlier?"],
    legend: ["畅通 1 分 · 缓行 3 分 · 拥堵 5 分", "Clear 1 min · Slow 3 min · Jam 5 min"], unit: ["分钟", "min"], limit: 12
  },
  tower: {
    name: ["塔防补给", "Supply run"], title: ["补给车该过哪座桥？", "Which bridge should the convoy take?"],
    question: ["补给车只剩 16 点护甲，能从营地 P 抵达城堡 B 吗？", "Can the convoy reach castle B from camp P with 16 armor?"],
    brief: ["河面禁行，南桥离炮台近，北桥更安全却要绕路。每格都会消耗护甲。", "Water blocks passage. The south bridge is under fire; the north bridge is safer but longer."],
    legend: ["普通地 1 · 警戒区 3 · 炮火区 5 · 河面禁行", "Clear 1 · Exposed 3 · Fire 5 · River blocked"], unit: ["点护甲", "armor"], limit: 16
  },
  house: {
    name: ["房屋通行", "Floor plan"], title: ["扫地机能回到充电座吗？", "Can the robot reach its dock?"],
    question: ["从客厅 P 到卧室 B，剩下 15 格电够用吗？", "Is 15 units of battery enough from lounge P to bedroom B?"],
    brief: ["地毯更费电。直接穿过地毯还是绕到另一扇门更省电？", "Rugs drain battery faster. Cross the rug or use the other doorway?"],
    legend: ["地板 1 · 薄毯 3 · 厚毯 5 · 墙柜禁行", "Floor 1 · Thin rug 3 · Thick rug 5 · Walls blocked"], unit: ["格电", "units"], limit: 15
  },
  palace: {
    name: ["故宫外绕", "Palace"], title: ["从西华门到东华门，绕哪边？", "Which way around the palace?"],
    question: ["不进宫，从西侧 P 到东侧 B，走南边还是北边？", "Stay outside the palace. North or south from P to B?"],
    brief: ["故宫南北 961 米、东西 753 米。假设南侧三段拥挤，绕北侧值得吗？", "Forbidden City is 961 m by 753 m. If three southern segments are crowded, is going north worth it?"],
    legend: ["普通 1 · 南侧拥挤 5 · 宫城与水域禁行", "Open 1 · Crowded south 5 · Palace & moat blocked"], unit: ["点", "units"]
  },
  local: {
    name: ["我的地图", "My map"], title: ["把身边的路画成一张图", "Map a route you know"],
    question: ["选两个熟悉的地点，哪一条路最省力？", "Which path between two familiar places takes least effort?"],
    brief: ["选一张本机地图或平面图，在下一步自己决定保留哪些障碍与慢区。", "Pick a local map or floor plan, then decide what to keep in the sketch."],
    legend: ["普通 1 · 较慢 3 · 很慢 5 · 禁行 0", "Normal 1 · Slow 3 · Very slow 5 · Blocked 0"], unit: ["点", "units"]
  }
};
const missionSteps = [["① 看实景", "① Scene"], ["② 留白抽象", "② Sketch"], ["③ 走方格", "③ Walk"], ["④ 看搜索", "④ Search"], ["⑤ 换规模", "⑤ Scale"]];
const missionAlgos = { bfs: "BFS", dfs: "DFS", dijkstra: "Dijkstra", astar: "A*" };
const missionSizes = [9, 27, 45];
const missionPaint = ["#364f5a", "#fcfbf2", null, "#f3c65e", null, "#e68b72"];
const missionCases = new Map();
const mouseSettings = { mass: 100, force: 0.4, grip: 6, speed: 2 };
const CENTER_CELL = Engine.idx(9, 4, 4);

let missionKey = "city", mission = null, photoURL = "", photoRequest = 0;
let searchTimer = null, mouseFrame = null;

function clonePlan(p) { return { start: [...p.start], end: [...p.end], terrain: p.terrain.slice() }; }
function missionPoint(pair) { return Engine.idx(9, ...pair); }

function newMission(key) {
  return {
    key,
    plan: Engine.blankMissionPlan(key),
    userEdited: false,
    showRefPreview: false,
    layers: { decor: true, roads: true, traffic: true },
    step: 1, brush: 0, guess: null, route: [], size: 9, algo: "dijkstra",
    goal: "cost", pick: null, note: "", feedback: "", undo: [],
    centerBlock: false, clearControl: false,
    advH: "L1", advW: 1, advDiag: false,
    resultsCache: null, traceCache: null, tick: -1,
    track: "classic", turn: 0.30, reality: false, timed: false, evidence: ""
  };
}

/** 构造当前有效运算地图（步骤 ② 留白起笔；进入 ③–⑤ 若未手画则自动带入参考模型，再叠加反例/对照开关） */
function effectivePlan(m) {
  const base = (m.step === 2 && !m.showRefPreview)
    ? m.plan
    : (m.userEdited || m.key === "local" ? m.plan : Engine.missionPlan(m.key));
  const out = clonePlan(base);
  if (m.step === 5 && m.clearControl) {
    out.terrain.fill(1);
    return out;
  }
  if (m.step >= 3 && m.centerBlock) {
    const p = missionPoint(out.start), b = missionPoint(out.end);
    if (CENTER_CELL !== p && CENTER_CELL !== b) out.terrain[CENTER_CELL] = 0;
  }
  return out;
}

function invalidateCompute(m) {
  stopSearchAnim();
  m.resultsCache = null;
  m.traceCache = null;
  m.tick = -1;
}

function getCompare(m, size) {
  const p = effectivePlan(m);
  const sig = [size, p.start, p.end, p.terrain.join(""), m.advH, m.advW, m.advDiag].join("|");
  if (!m.resultsCache || m.resultsCache.sig !== sig) {
    const opts = { h: m.advH, w: m.advW, diag: m.advDiag };
    const map = Object.fromEntries(missionSizes.map(sz => [sz, Engine.compareMission(p, sz, opts)]));
    m.resultsCache = { sig, map };
  }
  return m.resultsCache.map[size];
}

function getTrace(m, size, algo) {
  const p = effectivePlan(m);
  const sig = [size, algo, p.start, p.end, p.terrain.join(""), m.advH, m.advW, m.advDiag].join("|");
  if (!m.traceCache || m.traceCache.sig !== sig) {
    const tr = Engine.traceMission(p, size, algo, { h: m.advH, w: m.advW, diag: m.advDiag });
    m.traceCache = { sig, tr };
    m.tick = Math.max(0, tr.frames.length - 1);
  }
  return m.traceCache.tr;
}

function stopSearchAnim() {
  if (searchTimer !== null) { clearInterval(searchTimer); searchTimer = null; }
}
function stopMouseRace() {
  if (mouseFrame !== null) { cancelAnimationFrame(mouseFrame); mouseFrame = null; }
}

/* =========================================================================
 * 2. 存档与验证契约（完全兼容 occ-maze-2）
 * ========================================================================= */
function requireMission(ok) { if (!ok) throw Error("Invalid mission record"); }
function mazeRecord(full) {
  const m = mission, base = m.userEdited || m.key === "local" ? m.plan : Engine.missionPlan(m.key);
  return {
    version: "occ-maze-2", mission: m.key, plan: clonePlan(base),
    userEdited: Boolean(m.userEdited), centerBlock: Boolean(m.centerBlock), clearControl: Boolean(m.clearControl),
    track: m.track, turn: m.turn, reality: full && m.reality, timed: full && m.reality && Boolean(m.timed),
    step: full ? m.step : 2, route: full ? m.route.slice() : [], guess: full ? m.guess : null,
    algo: m.algo, size: m.size, goal: m.goal, pick: full ? m.pick : null, note: full ? m.note : ""
  };
}
function loadMazeRecord(data, full) {
  requireMission(data?.version === "occ-maze-2" && typeof data.mission === "string" && Object.hasOwn(missions, data.mission));
  const { mission: key, step, plan, route, guess, algo, size, goal, pick, note, turn, track, reality } = data;
  requireMission([0.30, 0.10].includes(turn) && ["own", "classic"].includes(track) && typeof reality === "boolean" && (!reality || step === 5) && typeof data.timed === "boolean" && (!data.timed || reality));
  requireMission([1, 2, 3, 4, 5].includes(step) && missionSizes.includes(size) && ["cost", "steps"].includes(goal)
    && [null, "short", "detour", "none"].includes(guess) && typeof algo === "string" && Object.hasOwn(missionAlgos, algo)
    && (pick === null || pick === algo) && typeof note === "string" && note.length <= 480 && Array.isArray(route) && route.length <= 4096);
  const grid = Engine.missionGrid(plan, 9);
  let at = grid.P;
  for (const id of route) { requireMission(at !== grid.B && Engine.nbrs(grid, at).includes(id)); at = id; }
  const next = newMission(key);
  next.plan = clonePlan(plan);
  next.userEdited = data.userEdited ?? true;
  next.centerBlock = Boolean(data.centerBlock);
  next.clearControl = Boolean(data.clearControl);
  Object.assign(next, { algo, size, goal, step: 2, turn, track, reality: full && reality });
  if (full) Object.assign(next, { step, route: route.slice(), guess, pick, note, timed: data.timed });
  if (key === "local") clearPhoto();
  missionCases.set(key, next);
  selectMission(key);
}
function readSetup() { return mazeRecord(false); }
function restoreSetup(value) { loadMazeRecord(value, false); }

/* =========================================================================
 * 3. 高性能地图渲染器（支持 Closed 热区 + Open 边框 + 不压字路线）
 * ========================================================================= */
function drawMission() {
  const m = mission, step = m.step, key = m.key;
  const plan = effectivePlan(m), n = step === 5 ? m.size : 9;
  const svg = svgNode("svg", { viewBox: "0 0 450 450", role: "img", "aria-label": t(...missions[key].name) });
  const add = (tag, attrs, text) => svg.append(svgNode(tag, attrs, text));
  const photo = $("missionPhoto");
  photo.hidden = key !== "local" || !photoURL || step > 2;
  if (step < 3 && key !== "local") drawMissionScene(svg, key, { svgNode, t }, step === 2 ? m.layers : {});

  // 1) 地形与网格层（通过语义类响应亮/暗主题，零硬编码反光）
  if (step > 1) {
    if (step === 2) add("rect", { width: 450, height: 450, fill: "#f7f3e8", opacity: 0.30 });
    for (let id = 0; id < 81; id++) {
      const cx = (id % 9) * 50, cy = 400 - Math.floor(id / 9) * 50, c = plan.terrain[id];
      if (step === 2 && c === 1) continue;
      add("rect", { class: "m-c" + c, x: cx + (step === 2 ? 1 : 0), y: cy + (step === 2 ? 1 : 0), width: step === 2 ? 48 : 50, height: step === 2 ? 48 : 50, fill: missionPaint[c], opacity: step === 2 ? 0.78 : 1, rx: step === 2 ? 6 : 0 });
    }
    if (step === 2) {
      let gl = "";
      for (let i = 0; i <= 9; i++) gl += "M" + i * 50 + " 0v450 M0 " + i * 50 + "h450 ";
      add("path", { class: "m-grid", d: gl, stroke: "#204655", "stroke-width": 0.9, opacity: 0.28 });
    } else {
      let gl = "";
      for (let i = 0; i <= n; i++) gl += "M" + (i * 450 / n) + " 0v450 M0 " + (i * 450 / n) + "h450 ";
      add("path", { class: "m-grid", d: gl, stroke: "#204655", "stroke-width": n === 9 ? 1.1 : 0.55, opacity: 0.32 });
    }
  }

  // 2) 搜索过程可视化层（步骤 ④ & ⑤：已展开 Closed + 待检查 Open + 当前格）
  let activeFrame = null;
  if (step >= 4) {
    const tr = getTrace(m, n, m.algo);
    const maxTick = Math.max(0, tr.frames.length - 1);
    if (m.tick < 0 || m.tick > maxTick) m.tick = maxTick;
    activeFrame = tr.frames[m.tick] || tr.frames[0];
    const cellW = 450 / n, pad = n === 9 ? 2.5 : 0.4;
    let dClosed = "";
    for (const id of activeFrame.closed) {
      const rx = (id % n) * cellW + pad, ry = 450 - (Math.floor(id / n) + 1) * cellW + pad, rw = cellW - 2 * pad;
      dClosed += `M${rx.toFixed(1)} ${ry.toFixed(1)}h${rw.toFixed(1)}v${rw.toFixed(1)}h${(-rw).toFixed(1)}z `;
    }
    if (dClosed) add("path", { class: "m-closed", d: dClosed, fill: "#0e8a9c", "fill-opacity": n === 9 ? 0.30 : 0.40, stroke: n === 9 ? "#0c6260" : "none", "stroke-width": 1.1, "stroke-opacity": 0.52 });
    let dOpen = "";
    for (const id of activeFrame.open) {
      const rx = (id % n) * cellW + pad + 1, ry = 450 - (Math.floor(id / n) + 1) * cellW + pad + 1, rw = Math.max(1.5, cellW - 2 * pad - 2);
      dOpen += `M${rx.toFixed(1)} ${ry.toFixed(1)}h${rw.toFixed(1)}v${rw.toFixed(1)}h${(-rw).toFixed(1)}z `;
    }
    if (dOpen) add("path", { class: "m-open", d: dOpen, fill: "#f59e0b", "fill-opacity": 0.28, stroke: "#c26d08", "stroke-width": n === 9 ? 2.3 : 1.1, "stroke-dasharray": n === 9 ? "4 2" : "none" });
  }

  // 3) 9×9 格角代价徽章（置于左上角 + 主题描边，彻底避免被居中路线压盖！）
  if (step > 1 && n === 9) {
    for (let id = 0; id < 81; id++) {
      const c = plan.terrain[id];
      if (c === 1) continue;
      const cx = (id % 9) * 50, cy = 400 - Math.floor(id / 9) * 50;
      if (c === 0) {
        add("text", { x: cx + 25, y: cy + 31, "text-anchor": "middle", fill: "#ffffff", "font-size": 17, "font-weight": 750 }, "×");
      } else {
        add("text", {
          class: "m-cost" + c, x: cx + 9, y: cy + 16, "text-anchor": "start", fill: c === 5 ? "#6b1b0e" : "#6c4808",
          "font-size": 14, "font-weight": 850, stroke: "#fffdf7", "stroke-width": 3, "paint-order": "stroke"
        }, String(c));
      }
    }
  }

  const pos = (id, size) => [(id % size + 0.5) * 450 / size, 450 - (Math.floor(id / size) + 0.5) * 450 / size];
  const drawRoute = (ids, size, color, width, dash = "", cls = "") => {
    if (!ids || ids.length < 2) return;
    const points = ids.map(id => pos(id, size).join(",")).join(" ");
    for (const [stroke, w, cName] of [["#fffef6", width + 3, "m-route-halo"], [color, width, cls]]) {
      const attrs = { points, stroke, "stroke-width": w, fill: "none", "stroke-linejoin": "round", "stroke-linecap": "round", "stroke-dasharray": dash || "none" };
      if (cName) attrs.class = cName;
      add("polyline", attrs);
    }
  };
  const a = missionPoint(plan.start), b = missionPoint(plan.end);

  if (step === 3) {
    const last = m.route.at(-1) ?? a;
    if (last !== b) {
      for (const id of Engine.nbrs(Engine.missionGrid(plan, 9), last)) {
        const [cx, cy] = pos(id, 9);
        add("circle", { cx, cy, r: 17, fill: "none", stroke: "#00736c", "stroke-width": 2.4, "stroke-dasharray": "5 3" });
      }
    }
    drawRoute([a, ...m.route], 9, "#066b68", 5.5, "", "m-route-main");
    if (last !== a && last !== b) {
      const [cx, cy] = pos(last, 9);
      add("circle", { cx, cy, r: 8.5, fill: "#055c59", stroke: "white", "stroke-width": 2.8 });
    }
  }
  if (step >= 4 && activeFrame) {
    if (m.route.length) drawRoute([a, ...m.route], 9, "#99502c", 2.5, "5 6");
    drawRoute(activeFrame.path, n, "#006560", n === 9 ? 6 : 3.5, "", "m-route-main");
    if (activeFrame.current >= 0 && activeFrame.current < n * n) {
      const [cx, cy] = pos(activeFrame.current, n);
      add("circle", { cx, cy, r: n === 9 ? 19 : Math.max(5, 220 / n), fill: "none", stroke: "#b23b24", "stroke-width": n === 9 ? 2.8 : 1.8 });
    }
  }
  for (const [id, char, color] of [[a, "P", "#153948"], [b, "B", "#ab3b25"]]) {
    const [cx, cy] = pos(id, 9);
    add("circle", { cx, cy, r: 16, stroke: "#fffef6", "stroke-width": 3, fill: color });
    add("text", { x: cx, y: cy + 6, "text-anchor": "middle", "font-size": 17, "font-weight": 800, fill: "#fff" }, char);
  }
  $("missionDrawing").replaceChildren(svg);
  const cells = $("missionCells");
  cells.hidden = step !== 2 && step !== 3;
  if (!cells.hidden) {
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
 * 4. 主流程渲染器（步骤 ①–⑤：留白抽象、手算变条件、搜索可视化、尺度对照；电子鼠视图见 mission-scenes.js）
 * ========================================================================= */
function renderMission() {
  stopMouseRace();
  const m = mission, step = m.step, key = m.key, algo = m.algo, goal = m.goal;
  const topic = missions[key], unit = t(...topic.unit), plan = effectivePlan(m), n = step === 5 ? m.size : 9;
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
  const cost = m.route.reduce((sum, id) => sum + plan.terrain[id], 0);
  const arrived = m.route.at(-1) === missionPoint(plan.end);
  const walk = t("我的路线", "My route") + " · " + m.route.length + t(" 步", " steps") + " · " + cost + " " + unit + (arrived ? t(" · 已到达", " · Arrived") : t(" · 未到达", " · In progress"));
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
    ? t("P 出发　→　B 目的地", "P Start　→　B Destination") + (key === "local" ? t(" · 自选底图", " · Local image") : key === "palace" ? t(" · 据故宫城垣示意，路况为假设", " · Palace geography, simulated crowd") : t(" · 教学示意图", " · Model scene"))
    : t(...topic.legend) + (step >= 4 ? t("　青底=已展开 · 橙框=待检查 · 青线=算法路线", "　Teal=Closed · Amber=Open · Line=Path") : "");
  tools.replaceChildren(); result.textContent = "";
  const prompt = (q, brief) => { $("missionQuestion").textContent = q; $("missionBrief").textContent = brief; };

  if (m.reality) { renderReality({ group, button, table, prompt }); return; }

  if (step === 1) {
    prompt(t(...topic.question), t(...topic.brief));
    if (key === "local") {
      button(group(), photoURL ? t("更换底图", "Change image") : t("选取本机图片", "Choose local image"), () => $("missionImage").click());
    }
    const row = group();
    for (const [id, zh, en] of prediction) button(row, t(zh, en), () => { m.guess = id; renderMission(); }, id === m.guess);
    result.textContent = predicted
      ? t("已记下猜想。哪几处信息最可能改变你的判断？下一步先自己做减法。", "Prediction kept. Which map details actually matter? Strip noise in Step 2.")
      : t("先用手指指出准备走的路，和同桌各说一条理由。", "Trace a route with your finger and compare reasons with a partner.");
  } else if (step === 2) {
    prompt(t("由你决定：哪些信息需要留下来？", "You decide: which details should stay?"),
      t("先用下方图层开关关掉无关装饰，再在留白方格上标出障碍与慢区；完成后可对照参考模型。", "Hide irrelevant decor with the switches, mark barriers and slow zones on the blank grid, then compare with the reference model."));
    if (key !== "local") {
      const layerRow = group();
      for (const [lk, zh, en] of [["decor", "建筑与绿化", "Buildings & trees"], ["roads", "道路轮廓", "Road network"], ["traffic", "路况与危险区", "Traffic / hazard"]]) {
        button(layerRow, (m.layers[lk] ? "👁 " : "✕ ") + t(zh, en), () => { m.layers[lk] = !m.layers[lk]; renderMission(); }, m.layers[lk]);
      }
    }
    const modeRow = group();
    button(modeRow, t("我的留白草图", "My blank sketch"), () => { m.showRefPreview = false; renderMission(); }, !m.showRefPreview);
    if (key !== "local") {
      button(modeRow, t("对照参考模型", "Compare reference"), () => { m.showRefPreview = !m.showRefPreview; renderMission(); }, m.showRefPreview);
      button(modeRow, t("套用参考模型继续", "Apply reference & continue"), () => { rememberSketch(); m.plan = Engine.missionPlan(key); m.userEdited = true; m.showRefPreview = false; changePlan(m.plan); m.step = 3; m.tick = -1; renderMission(); });
    }
    const brushes = group();
    for (const [value, zh, en] of [[0, "禁行", "Block"], [1, "普通 1", "Clear 1"], [3, "较慢 3", "Slow 3"], [5, "很慢 5", "Heavy 5"], ["start", "移 P", "Move P"], ["end", "移 B", "Move B"]]) {
      const b = button(brushes, t(zh, en), () => { m.brush = value; m.showRefPreview = false; renderMission(); }, m.brush === value);
      if (typeof value === "number") { b.dataset.cost = value; b.style?.setProperty?.("--swatch", missionPaint[value]); }
    }
    const ops = group();
    button(ops, t("撤回一笔", "Undo"), () => { m.plan = m.undo.pop(); m.userEdited = true; m.showRefPreview = false; changePlan(m.plan); renderMission(); }).disabled = !m.undo.length;
    button(ops, t("清空留白", "Clear blank"), () => { rememberSketch(); m.plan = Engine.blankMissionPlan(key); m.userEdited = true; m.showRefPreview = false; changePlan(m.plan); renderMission(); });
    if (key === "local") button(ops, t("选择底图", "Choose image"), () => $("missionImage").click());
    result.textContent = m.showRefPreview
      ? t("当前正在对照参考模型（禁行 " + plan.terrain.filter(x => !x).length + " 格，慢区 " + plan.terrain.filter(x => x > 1).length + " 格）。对比你刚才舍弃了哪些细节。",
        "Previewing reference model (" + plan.terrain.filter(x => !x).length + " blocked, " + plan.terrain.filter(x => x > 1).length + " slow).")
      : t("我的草图：禁行 " + m.plan.terrain.filter(x => !x).length + " 格，慢区 " + m.plan.terrain.filter(x => x > 1).length + " 格。" + (!m.userEdited && key !== "local" ? "（若直接进入下一步，将自动带入参考路况以便演示）" : ""),
        "My sketch: " + m.plan.terrain.filter(x => !x).length + " blocked, " + m.plan.terrain.filter(x => x > 1).length + " slow.");
  } else if (step === 3) {
    prompt(t("亲手走一遍，条件一变要重算吗？", "Walk it by hand—what if one cell changes?"),
      t("点青圈横竖走格，进入即加上该格代价。走完一次后，试着封闭正中一格看手算会不会立刻失效。", "Tap teal rings to walk and add each cell's cost. Try blocking one center cell to feel why manual recalculation breaks down."));
    const row = group();
    button(row, t("撤回一步", "Undo"), () => { m.route.pop(); m.feedback = ""; renderMission(); }).disabled = !m.route.length;
    button(row, t("重新走", "Restart"), () => { m.route = []; m.feedback = ""; renderMission(); }).disabled = !m.route.length;
    button(row, m.centerBlock ? t("撤销：已封正中 (4,4)", "Unblock center (4,4)") : t("变条件：封正中 (4,4)", "Change: block (4,4)"), () => {
      m.centerBlock = !m.centerBlock; m.route = []; invalidateCompute(m); renderMission();
    }, m.centerBlock);
    const autoNote = !m.userEdited && key !== "local" ? t("（当前沿用参考路况；可回②画你自己的图）", "(Using reference traffic; edit your own in Step 2.)") : "";
    result.textContent = [walk, m.feedback || (arrived ? t("已算出一条路。如果路况变一处、格子扩大 9 倍或 25 倍，手算还吃得消吗？进「④ 看搜索」。", "You found a route. What if conditions change or the map grows 9× or 25×?") : t("每个方格是路口，相邻格连边；慢区改变了每条边的代价。", "Squares are vertices; slow zones change edge weights.")), autoNote].filter(Boolean).join("\n");
  } else if (step === 4) {
    const comp = getCompare(m, 9), rows = comp.rows, selected = rows.find(r => r.algo === algo);
    const tr = getTrace(m, 9, algo), lastTick = Math.max(0, tr.frames.length - 1);
    if (m.tick < 0 || m.tick > lastTick) m.tick = lastTick;
    const fr = tr.frames[m.tick] || tr.frames[0];
    prompt(t("看清搜索过程：车走的路 vs 算法查的格", "See the search: car route vs cells searched"),
      t("点算法名切换青底「已展开 Closed」与橙框「待检查 Open」。比较 Dijkstra 与 A* 找到同一条路时各自查了多少格。", "Pick an algorithm to inspect Closed (teal) and Open (amber) cells. Compare how many cells Dijkstra and A* inspect for the same route."));

    // 动态计数 + 播放回放条
    const stats = document.createElement("div"); stats.className = "live-strip";
    stats.innerHTML = `<span>${t("已展开 Closed", "Closed")} <b>${fr.closed.size}</b></span>`
      + `<span>${t("待检查 Open", "Open")} <b>${fr.open.length}</b></span>`
      + `<span>${t("当前拍", "Step")} <b>${m.tick}/${lastTick}</b></span>`
      + `<span>${t("路线代价", "Cost")} <b>${fmt(selected.cost)} ${unit}</b></span>`;
    tools.append(stats);

    const playRow = group(tools, "playbar");
    button(playRow, searchTimer ? t("暂停", "Pause") : t("▶ 演示展开", "▶ Animate"), () => toggleSearchAnim(9), Boolean(searchTimer)).className = "primary";
    button(playRow, "◀", () => { stopSearchAnim(); m.tick = Math.max(0, m.tick - 1); renderMission(); }).disabled = m.tick <= 0;
    button(playRow, "▶", () => { stopSearchAnim(); m.tick = Math.min(lastTick, m.tick + 1); renderMission(); }).disabled = m.tick >= lastTick;
    button(playRow, t("看终点", "End"), () => { stopSearchAnim(); m.tick = lastTick; renderMission(); }).disabled = m.tick >= lastTick;
    button(playRow, m.centerBlock ? t("撤销封 (4,4)", "Unblock (4,4)") : t("反例：封正中 (4,4)", "Counterexample: block (4,4)"), () => {
      m.centerBlock = !m.centerBlock; invalidateCompute(m); renderMission();
    }, m.centerBlock);

    const addRow = table([t("算法", "Algorithm"), t("步数", "Steps"), t("代价", "Cost"), t("已展开格", "Expanded")]);
    for (const r of rows) {
      addRow([cell => button(cell, missionAlgos[r.algo], () => { stopSearchAnim(); m.algo = r.algo; m.traceCache = null; m.tick = -1; renderMission(); }, algo === r.algo), fmt(r.steps), fmt(r.cost), r.expanded]);
    }
    const dij = rows.find(r => r.algo === "dijkstra"), ast = rows.find(r => r.algo === "astar");
    const bfs = rows.find(r => r.algo === "bfs"), dfs = rows.find(r => r.algo === "dfs");
    const explain = {
      bfs: ["BFS 按步数一层层扩，保证步数最少，但忽略路况代价。", "BFS expands layer by layer—fewest steps, ignoring terrain cost."],
      dfs: [m.centerBlock ? `只封正中 (4,4)，BFS 仅 ${fmt(bfs.steps)} 步，DFS 立刻飙到 ${fmt(dfs.steps)} 步！一次巧合不等于算法保证。`
        : "DFS 碰巧先往右走对方向才走出 6 步——点「反例：封正中 (4,4)」看它会怎样失控！",
        m.centerBlock ? `Blocking (4,4): BFS takes ${fmt(bfs.steps)} steps while DFS explodes to ${fmt(dfs.steps)}! One lucky run is not a guarantee.`
          : "DFS got lucky by heading east first—click Counterexample: block (4,4) to break it!"],
      dijkstra: [`Dijkstra 按累计耗时最小出队，找到最优 ${fmt(dij.cost)} ${unit}，但几乎向四周铺开查了 ${dij.expanded} 格。`,
        `Dijkstra finds optimal ${fmt(dij.cost)} ${unit}, but floods ${dij.expanded} cells.`],
      astar: [`A* 同样找到 ${fmt(ast.cost)} ${unit}，借助朝终点的距离下界只展开 ${ast.expanded} 格（比 Dijkstra 少查 ${dij.expanded - ast.expanded} 格）。`,
        `A* finds the same ${fmt(ast.cost)} ${unit} while expanding only ${ast.expanded} cells (${dij.expanded - ast.expanded} fewer than Dijkstra).`]
    };
    const budget = topic.limit ? t(`预算 ${topic.limit} ${unit}，${missionAlgos[algo]}${selected.cost <= topic.limit ? " 可以准时到达。" : " 超出预算。"}`,
      `Budget ${topic.limit} ${unit}: ${missionAlgos[algo]}${selected.cost <= topic.limit ? " fits." : " exceeds budget."}`) : "";
    result.textContent = !selected.found ? t("终点不可达，请回草图打开缺口或撤销封锁。", "No route. Open a gap.")
      : [budget, t(...explain[algo])].filter(Boolean).join("\n");

    // 迁移自原第 4 关的高价值进阶折叠区（不干扰主线）
    const adv = document.createElement("details"); adv.className = "adv-box"; adv.setAttribute("data-explain", "");
    const sum = document.createElement("summary"); sum.textContent = t("进阶检验 · 改变 A* 指南针 h 与激进倍率 w", "Advanced · Tune A* heuristic h & weight w");
    adv.append(sum);
    const rH = group(adv), rW = group(adv);
    for (const [hk, lbl] of [["L1", "h=L₁"], ["L2", "h=L₂"], ["Linf", "h=L∞"], ["0", "h=0"]]) {
      button(rH, lbl, () => { m.advH = hk; m.algo = "astar"; invalidateCompute(m); renderMission(); }, m.advH === hk);
    }
    for (const [wv, lbl] of [[1, "w=1.0"], [1.5, "w=1.5"], [2.5, "w=2.5"]]) {
      button(rW, lbl, () => { m.advW = wv; m.algo = "astar"; invalidateCompute(m); renderMission(); }, m.advW === wv);
    }
    button(rW, m.advDiag ? t("8 方向（斜穿）", "8-dir") : t("4 方向", "4-dir"), () => { m.advDiag = !m.advDiag; m.algo = "astar"; invalidateCompute(m); renderMission(); }, m.advDiag);
    const advNote = document.createElement("p"); advNote.className = "hint";
    advNote.textContent = ast.found && dij.found && ast.cost > dij.cost
      ? t(`高估警报：A* 只查 ${ast.expanded} 格却花 ${fmt(ast.cost)}（最优 ${fmt(dij.cost)}），破坏了可采纳性！`, `Overestimate alert: A* expanded ${ast.expanded} but cost ${fmt(ast.cost)} vs optimal ${fmt(dij.cost)}.`)
      : t(`当前 A* (${m.advH}, w=${m.advW}${m.advDiag ? ", 8-dir" : ""})：耗时 ${fmt(ast.cost)} · 展开 ${ast.expanded} 格。试调大 w=2.5 或开 8 方向配 L₁ 检验何时失准。`,
        `A* (${m.advH}, w=${m.advW}): cost ${fmt(ast.cost)}, expanded ${ast.expanded}. Try w=2.5 or 8-dir + L₁.`);
    adv.append(advNote);
    tools.append(adv);
  } else {
    // 步骤 ⑤：换规模对照实验（总格数 1× / 9× / 25× + 清空路况对照 = 6 + 修复 DFS 误导）
    const rows = getCompare(m, n).rows, selected = rows.find(r => r.algo === algo);
    const bfsRow = rows.find(r => r.algo === "bfs"), dfsRow = rows.find(r => r.algo === "dfs");
    const mult = { 9: "1×", 27: "9×", 45: "25×" };
    prompt(t("格子细分成 1×、9×、25×，收益与计算量怎样变化？", "At 1×, 9× and 25× cells, how do cost and work scale?"),
      t("地图实时显示该尺度下的已展开区域。可点「清空全部路况对照」，观察三尺度折算代价为何都变成 6。", "The map shades expanded cells at every scale. Toggle Clear terrain control to see all three scales lock at cost 6."));

    const ctrl = group();
    for (const sz of missionSizes) button(ctrl, `${sz}×${sz} (${mult[sz]})`, () => { stopSearchAnim(); m.size = sz; m.pick = null; m.traceCache = null; m.tick = -1; renderMission(); }, sz === n);
    for (const [id, zh, en] of [["cost", "代价最低", "Lowest cost"], ["steps", "步数最少", "Fewest steps"]]) {
      button(ctrl, t(zh, en), () => { m.goal = id; m.pick = null; renderMission(); }, id === goal);
    }
    const expRow = group();
    button(expRow, m.clearControl ? t("恢复路况地图", "Restore traffic") : t("对照：清空全部路况", "Control: clear all traffic"), () => {
      m.clearControl = !m.clearControl; m.pick = null; invalidateCompute(m); renderMission();
    }, m.clearControl);
    if (!m.clearControl) {
      button(expRow, m.centerBlock ? t("撤销封 (4,4)", "Unblock (4,4)") : t("反例：封正中 (4,4)", "Counterexample: block (4,4)"), () => {
        m.centerBlock = !m.centerBlock; m.pick = null; invalidateCompute(m); renderMission();
      }, m.centerBlock);
    }

    const addRow = table([t("选算法", "Pick"), t("步数", "Steps"), t("折算代价", "Scaled"), t("已展开格", "Expanded")]);
    for (const r of rows) {
      addRow([cell => button(cell, missionAlgos[r.algo], () => { stopSearchAnim(); m.algo = r.algo; m.pick = r.algo; m.traceCache = null; m.tick = -1; renderMission(); }, (m.pick || algo) === r.algo),
        fmt(r.steps), fmt(r.cost * 9 / n), r.expanded]);
    }

    // 紧凑三尺度汇总条（把 1×/9×/25× 与最低折算代价、A*/当前展开格一眼并排，节省垂直高度让反思区落首屏）
    const strip = document.createElement("div"); strip.className = "scale-strip";
    strip.innerHTML = missionSizes.map(sz => {
      const ds = getCompare(m, sz).rows;
      const cur = ds.find(r => r.algo === algo), minCost = fmt(ds.find(r => r.algo === "dijkstra").cost * 9 / sz);
      return `<div class="sc-card${sz === n ? " active" : ""}"><b>${sz}×${sz} · ${mult[sz]}</b><span>${t("最低折算 ", "Min ")}${minCost}</span><span>${missionAlgos[algo]} ${t("展开 ", "Exp ")}${cur.expanded}</span></div>`;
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
        result.textContent = t(`注意：本图 DFS 碰巧走了 ${fmt(dfsRow.steps)} 步、展开更少，但这只是一次巧合，不是算法保证！点「反例：封正中 (4,4)」，BFS 仅 8 步而 DFS 会暴涨到 48 步；保证最少步数应选 BFS。`,
          `Careful: DFS tied at ${fmt(dfsRow.steps)} steps by luck, not by guarantee! Block (4,4) to see BFS take 8 steps while DFS explodes to 48. Pick BFS for guaranteed fewest steps.`);
      } else if (winners.includes(selected)) {
        result.textContent = t(`选择成立：按「${goal === "cost" ? "代价最低" : "步数最少"}」且有一般性保证，${winners.map(r => missionAlgos[r.algo]).join(" / ")} 最优（展开 ${minExp} 格）。`,
          `Sound choice: ${winners.map(r => missionAlgos[r.algo]).join(" / ")} guarantees the goal with ${minExp} expanded cells.`);
      } else if (selected[goal] !== minVal) {
        result.textContent = t(`请先看目标列：${missionAlgos[algo]} 还不是最小（最优需保证且展开 ${minExp} 格）。`,
          `Check the goal column first: ${missionAlgos[algo]} is not optimal.`);
      } else {
        result.textContent = t(`路线目标相同，但 ${winners.map(r => missionAlgos[r.algo]).join(" / ")} 可少查 ${selected.expanded - minExp} 格！`,
          `Same route quality, but ${winners.map(r => missionAlgos[r.algo]).join(" / ")} expands ${selected.expanded - minExp} fewer cells!`);
      }
      if (m.clearControl) result.textContent += "\n" + t("清空路况对照：三个尺度折算代价恒为 6，说明之前 10→9.33→9.2 源于障碍边界贴边细分。", "Clear-terrain control: all 3 scales give 6, isolating obstacle boundary refinement.");
    } else {
      result.textContent = m.clearControl
        ? t("清空全部路况后，9×9 / 27×27 / 45×45 最低折算代价均为 6；切回原路况对比精度收益与展开格数。", "With traffic cleared, all 3 scales yield scaled cost 6. Compare against the jammed map.")
        : t("点表中算法检验判断：先满足目标且有保证，再选展开格最少的算法。可点「对照：清空全部路况」验证折算代价。", "Pick an algorithm in the table to test your decision, or toggle Clear terrain control.");
    }
  }
  m.evidence = [title, predicted ? t("原猜想　", "Prediction · ") + t(predicted[1], predicted[2]) : "", m.route.length ? walk : "", step >= 4 ? result.textContent : ""].filter(Boolean).join("\n");
  $("paperState").textContent = m.evidence + "\n" + m.note;
  drawMission();
}

function toggleSearchAnim(size) {
  if (searchTimer !== null) { stopSearchAnim(); renderMission(); return; }
  const m = mission, tr = getTrace(m, size, m.algo), last = Math.max(0, tr.frames.length - 1);
  if (m.tick >= last) m.tick = 0;
  searchTimer = setInterval(() => {
    m.tick++;
    if (m.tick >= last) stopSearchAnim();
    renderMission();
  }, 110);
  renderMission();
}

/* =========================================================================
 * 6. 交互绑定、翻页笔、本地底图与语言切换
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
  mission.reality = step === 6;
  mission.timed = false;
  mission.step = Math.max(1, Math.min(5, step));
  mission.feedback = "";
  mission.tick = -1;
  renderMission();
}
function changePlan(plan) {
  mission.plan = plan;
  invalidateCompute(mission);
  mission.pick = null; mission.route = []; mission.feedback = "";
}
function rememberSketch() {
  const { undo, plan } = mission;
  undo.push(clonePlan(plan));
  if (undo.length > 32) undo.shift();
}
function markMissionCell(id) {
  const m = mission, plan = m.step === 2 ? m.plan : effectivePlan(m);
  const start = missionPoint(plan.start), end = missionPoint(plan.end);
  if (m.step === 2) {
    m.showRefPreview = false; m.userEdited = true;
    const brush = m.brush;
    if (brush === "start" || brush === "end") {
      if (id === start || id === end) return;
      plan[brush] = [id % 9, Math.floor(id / 9)]; plan.terrain[id] = 1;
    } else {
      if (id === start || id === end || plan.terrain[id] === brush) return;
      plan.terrain[id] = brush;
    }
    changePlan(plan);
  } else if (m.step === 3) {
    const last = m.route.at(-1) ?? start;
    m.feedback = "";
    if (m.route.length && id === (m.route.at(-2) ?? start)) m.route.pop();
    else if (last === end) m.feedback = t("已到终点。可重走、改封正中 (4,4) 或进「④ 看搜索」。", "Arrived. Restart, toggle block (4,4), or proceed to Search.");
    else if (!plan.terrain[id]) m.feedback = t("这里不能通行，试着绕开它。", "Blocked. Try a detour.");
    else if (!Engine.nbrs(Engine.missionGrid(plan, 9), last).includes(id)) m.feedback = t("每步只能横走或竖走一格。", "Move one square horizontally or vertically.");
    else if (m.route.length >= 4096) m.feedback = t("路线过长，请重走。", "Reset this long route.");
    else m.route.push(id);
  }
}
function missionCellClick(id) {
  if (mission.step === 2) rememberSketch();
  markMissionCell(id);
  renderMission();
}
let stroke = null;
const missionCells = $("missionCells");
missionCells.addEventListener("pointerdown", event => {
  if (mission?.step !== 2 || event.button !== 0 || typeof mission.brush !== "number" || !event.target.dataset.point) return;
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
  stroke.point = point;
  drawMission();
});
missionCells.addEventListener("pointerup", event => {
  if (stroke?.id !== event.pointerId) return;
  const last = stroke; stroke = null;
  if (last.moving) renderMission(); else missionCellClick(last.point);
});
missionCells.addEventListener("pointercancel", () => { stroke = null; if (mission) renderMission(); });

function clearPhoto() {
  photoRequest++;
  if (photoURL) URL.revokeObjectURL(photoURL);
  photoURL = "";
  $("missionPhoto").removeAttribute("src");
}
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
