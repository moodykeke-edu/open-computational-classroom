/**
 * [INPUT]: 依赖 maze-engine.js 的 Maze 与 Maze.Engine、maze-view.js 的渲染器，以及 maze-lab.html 的 DOM 结构
 * [OUTPUT]: 对外提供 readSetup / restoreSetup / mazeRecord / loadMazeRecord 与 window.occStream / window.occPause
 * [POS]: 单元一第 01 课（距离与证明：L1 度量与分区 + L2 割点与奇偶）与第 02 课（BFS vs DFS 有环反例）交互控制器
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
"use strict";

const $ = id => document.getElementById(id);
const query = new URLSearchParams(location.search);
if (query.has("mission") && typeof location.replace === "function") {
  location.replace("mission.html" + location.search);
}
let english = query.get("lang") === "en";
const t = (zh, en) => english ? en : zh;
const { P, A, B, ids, labels, maps, x, y, coord, Engine } = Maze;

/* =========================================================================
 * 1. 状态与存档契约（保留 occ-maze-1 经典状态 + L1/L2 扩展状态）
 * ========================================================================= */
let state = Maze.entry(location.hash, query.get("lesson"));
let walls, results, race;
let presenting = Boolean(document.documentElement.classList?.contains("occ-demo")), demoShade = false;
let timer = null;
let origin = null, round = 0n, openCount = 0n, flip = null;

const validViews = ["nav", "game", "iso3d", "graph"];
const initStep = Number(query.get("step"));
const initTier = Number(query.get("tier"));
const lab = {
  tier: initTier === 2 ? 2 : 1,
  stage: Number.isInteger(initStep) && initStep >= 1 && initStep <= 5 ? initStep : (query.has("view") ? 5 : 1),
  view: validViews.includes(query.get("view")) ? query.get("view") : "nav",
  l1Metric: "L2", l1Ball: false, l1Tool: "wall", l1Grid: null, l1Custom: false,
  l2Grid: Engine.presets.l2Left(), l2Preset: "left", l2Sub: "2A",
  l2Wave: true, l2Cut: true, l2Parity: false, l2Vor: false,
  trial: null,
  painting: null
};

const tierBaseGrid = tier => tier === 1 ? Engine.makeGrid(5, [1, 4], [0, 0], [4, 2]) : Engine.presets.l2Left();

function newTrial(tier) {
  return {
    path: [tierBaseGrid(tier).P], cost: 0, bumps: 0, kind: "info", showStraight: false,
    log: [], moves: [], guess: null,
    msg: ["从 P 出发，点击带青圈的相邻路口。点上一格可以撤回。", "Start at P and select an adjacent teal ring. Select the previous point to undo."]
  };
}
lab.trial = newTrial(lab.tier);

const viewVocab = {
  nav: { tag: ["🗺 城市导航", "🗺 City Nav"] },
  game: { tag: ["🎮 战棋沙盘", "🎮 Game Map"] },
  iso3d: { tag: ["🧊 3D 地形", "🧊 3D Terrain"] },
  graph: { tag: ["◇ 数学图 G=(V,E)", "◇ Graph G=(V,E)"] }
};

function syncClassicGrid() {
  const costs = new Array(25).fill(1);
  for (const w of state.walls) costs[w] = 0;
  lab.l1Grid = { size: 5, P, A, B, diag: lab.l1Metric === "Linf", costs };
}
syncClassicGrid();

function showTrial() {
  if (!round) { $("wallStream").textContent = ""; return; }
  const action = walls.has(flip) ? t("加墙", "Block") : t("拆墙", "Open");
  $("wallStream").textContent = action + " " + coord(flip) + "　·　" + t("可达 B 的地图 ", "Maps reaching B ")
    + openCount + " / " + round + t("　·　每轮改一处，4,194,304 轮一周期", "　·　One change per map, cycle of 4,194,304");
}
function endTrials() {
  window.occStream.invalidate?.();
  origin = null; round = 0n; openCount = 0n; flip = null;
  showTrial();
}
window.occStream = {
  label: ["逐图换墙", "Vary walls"], delay: 800,
  step() {
    if (!origin) origin = Maze.restore(state);
    const trial = Maze.wallTrial(origin.walls, ++round);
    flip = trial.flip;
    if (lab.tier !== 1) lab.trial = newTrial(1);
    lab.tier = 1; lab.l1Custom = false; lab.l1Metric = "L1";
    state = { ...origin, map: origin.map === "line" ? "grid" : origin.map, walls: trial.walls, tick: 0, guess: null, revealed: !presenting, shade: false };
    compute();
    if (results.b !== Infinity) openCount++;
    if (state.lesson === "search") state.tick = race.last;
    render();
  },
  reset() {
    if (origin) state = origin;
    origin = null; round = 0n; openCount = 0n; flip = null;
    compute(); render();
  }
};

globalThis.occIdeaSample=()=>{
  if(state.lesson==="search")return {
    title:["只看当前一拍，发现更多点就一定先到吗？","At this tick, does seeing more points mean arriving first?"],
    labels:[["已发现","Seen"],["已用拍数","Ticks"],["已到达","Arrived"]],
    names:[["广搜","BFS"],["深搜","DFS"]],
    rows:[race.bfs,race.dfs].map(seq=>{
      const k=Math.min(state.tick,seq.length-1),f=seq[k];
      return [f.depth.size,k,Number(f.action==="found")];
    }),
    weight:[1,0,0],alternative:[0,-1,100]
  };
  const first=lab.tier===1,guided=!presenting&&lab.stage<5;
  if(guided&&lab.stage<3)return {
    title:["先投一票，再填同伴的赞成和质疑票。你会改猜想吗？","Vote, add peers’ votes for and against, then reconsider your guess."],
    labels:[["我的选择","My vote"],["同伴赞成","Peers for"],["同伴质疑","Peers against"]],
    names:first?[["A 站近","A closer"],["一样近","Tie"],["B 站近","B closer"]]:
      [["6 步有可能","6 possible"],["7 步最短","7 is shortest"]],
    rows:(first?["A","tie","B"]:["6","7"]).map(k=>[Number(k===(first?state.guess:lab.trial.guess)),0,0]),
    weight:[1,0,0],alternative:[1,1,-1]
  };
  const g=guided?tierBaseGrid(lab.tier):first?lab.l1Grid:lab.l2Grid;
  const names=[["A 站","A"],["B 站","B"]],classic=first&&!lab.l1Custom&&lab.l1Metric!=="Linf";
  if(guided||(classic&&!presenting&&!state.revealed)){
    const from=guided&&lab.stage===4?lab.trial.path.at(-1):g.P;
    return {
      title:["从当前位置看，只比横距和只比纵距，选择会变吗？","From here, do horizontal and vertical gaps favour different stops?"],
      labels:[["横距","Across"],["纵距","Along"],["站旁通路","Approaches"]],names,
      rows:[g.A,g.B].map(id=>[Math.abs(Engine.gx(g.size,from)-Engine.gx(g.size,id)),
        Math.abs(Engine.gy(g.size,from)-Engine.gy(g.size,id)),Engine.nbrs(g,id).length]),
      weight:[-1,0,0],alternative:[0,-1,0]
    };
  }
  const flying=first&&(classic?state.map==="line":lab.l1Metric==="L2");
  return {
    title:flying?["直飞和沿街走，哪一站更近？","Which stop is nearer by air or by street?"]:
      ["直线近，实际走的步数一定少吗？","Does a shorter straight line mean fewer steps?"],
    labels:[["直线距离","Straight line"],["步行可达","Walkable"],["步数（无路填 0）","Steps (0 if blocked)"]],names,
    rows:[g.A,g.B].map(target=>{
      const r=Engine.search(g,{algo:"bfs",start:g.P,target});
      return [Math.sqrt(Engine.d2sq(g.size,g.P,target)),Number(r.found),r.found?r.steps:0];
    }),
    weight:[-1,0,0],alternative:[0,200,-1]
  };
};

function readSetup() { return mazeRecord(false); }
function restoreSetup(value) { loadMazeRecord(value, false); }

const tierOptions = [
  {},
  { l1Metric: ["L1", "L2", "Linf"], l1Custom: null, l1Ball: null },
  { l2Preset: ["", "left", "double", "snake", "fort"], l2Sub: ["2A", "2B"], l2Cut: null, l2Wave: null, l2Parity: null, l2Vor: null }
];

function mazeRecord(full) {
  const base = { ...state, walls: state.walls.slice() };
  if (!full) Object.assign(base, { guess: null, revealed: false, shade: false, tick: 0 });
  const { tier, stage, view, trial } = lab;
  if (state.lesson === "search" || (tier === 1 && !lab.l1Custom && lab.l1Metric !== "Linf" && view === "nav" && !lab.l1Ball
    && (!full || stage === 5 && !trial.moves.length))) return base;
  const options = Object.fromEntries(Object.keys(tierOptions[tier]).map(k => [k, lab[k]]));
  const g = lab["l" + tier + "Grid"];
  return {
    version: "occ-maze-2", base, tier, stage: presenting ? 5 : stage, view, options,
    grid: { ...g, diag: tier === 1 ? lab.l1Metric === "Linf" : g.diag, costs: g.costs.slice() },
    guess: full ? trial.guess : null, moves: full ? trial.moves.slice() : [], tick: 0
  };
}
function requireMaze(ok) { if (!ok) throw Error("Invalid maze record"); }
function checkedGrid(tier, g) {
  const { size, P: gp, A: ga, B: gb, diag, costs } = g;
  requireMaze([[], [5, 9], [5, 9, 13]][tier].includes(size) && typeof diag === "boolean"
    && Array.isArray(costs) && costs.length === size * size && costs.every(c => [0, 1].includes(c))
    && new Set([gp, ga, gb]).size === 3 && [gp, ga, gb].every(i => Number.isInteger(i) && i >= 0 && i < costs.length)
    && costs[gp] === 1 && costs[gb] === 1 && costs[ga] === 1);
  return { size, P: gp, A: ga, B: gb, diag, costs: costs.slice() };
}
function loadMazeRecord(value, full) {
  const extended = value?.version === "occ-maze-2";
  if (extended && value.mission) throw Error("Open mission records in mission.html");
  const base = Maze.restore(extended ? value.base : value);
  const next = { tier: 1, stage: 5, view: "nav", l1Tool: "wall", l1Custom: false, l1Ball: false, l1Metric: base.map === "line" ? "L2" : "L1", trial: newTrial(1) };
  if (extended) {
    const { tier, stage, view, grid, options, moves, guess, tick } = value;
    requireMaze(base.lesson === "distance" && [1, 2].includes(tier) && [1, 2, 3, 4, 5].includes(stage)
      && validViews.includes(view) && tick === 0
      && [[], [null], [null, "6", "7"]][tier].includes(guess)
      && Array.isArray(moves) && moves.length <= 8192);
    const g = checkedGrid(tier, grid);
    for (const [key, choices] of Object.entries(tierOptions[tier])) {
      requireMaze(choices ? choices.includes(options[key]) : typeof options[key] === "boolean");
      next[key] = options[key];
    }
    if (tier === 1) requireMaze(g.diag === (next.l1Metric === "Linf"));
    if (tier === 1 && !next.l1Custom) {
      requireMaze(g.size === 5 && g.P === P && g.A === A && g.B === B && g.costs.every((c, i) => !c === base.walls.includes(i)));
    }
    const trial = newTrial(tier);
    trial.guess = guess;
    for (const move of moves) applyTrialMove(tier, trial, move);
    Object.assign(next, { tier, stage, view, trial: full ? trial : newTrial(tier), ["l" + tier + "Grid"]: g });
  }
  if (!full) Object.assign(base, { guess: null, revealed: false, shade: false, tick: 0 });
  endTrials();
  state = base;
  Object.assign(lab, next);
  compute(); render();
}

function compute() {
  pause();
  walls = new Set(state.walls);
  results = Maze.measure(walls, state.map === "line");
  race = Maze.compare(walls, state.east);
  if (!lab.l1Custom) syncClassicGrid();
}

/* =========================================================================
 * 2. 文案表与 SVG 辅助工具
 * ========================================================================= */
const names = {
  line: ["直线距离 L₂", "Straight line L₂"], grid: ["无墙格路 L₁", "Open grid L₁"], left: ["左侧缺口", "Left gap"],
  right: ["右侧缺口", "Right gap"], ring: ["有环反例", "Ring"], sealed: ["封死缺口", "Sealed"], custom: ["自制地图", "My map"]
};
const guesses = { A: ["A 近", "A closer"], B: ["B 近", "B closer"], tie: ["一样近", "Tie"], none: ["都走不到", "Neither reachable"] };
const mapKind = () => Object.keys(maps).find(k =>
  (k === "line") === (state.map === "line") && maps[k].length === walls.size && maps[k].every(i => walls.has(i))) || "custom";
const staticLabels = [...document.querySelectorAll("[data-en]")].map(el => [el, el.textContent]);
const at = i => [55 + 60 * x(i), 38 + 60 * (4 - y(i))];
function svgNode(name, attrs, content) {
  const el = document.createElementNS("http://www.w3.org/2000/svg", name);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  if (content !== undefined) el.textContent = content;
  return el;
}
const fmtNum = v => !Number.isFinite(v) ? t("不可达", "∞") : Number.isInteger(v) ? String(v) : v.toFixed(2);
const isStation = (grid, id, includeA = true) => id === grid.P || id === grid.B || (includeA && id === grid.A);

/* =========================================================================
 * 3. 步骤 ④ 亲手试错交互（视图函数已抽离至 maze-view.js）
 * ========================================================================= */
function applyTrialMove(tier, tr, id) {
  const g = tierBaseGrid(tier);
  if (id === "reset") { Object.assign(tr, newTrial(tier), { log: tr.log, guess: tr.guess, moves: tr.moves }); tr.moves.push(id); return; }
  if (id === "line" && tier === 1) { tr.showStraight = !tr.showStraight; tr.moves.push(id); return; }
  if (!Number.isInteger(id) || id < 0 || id >= g.costs.length) throw Error("Invalid point");
  const head = tr.path[tr.path.length - 1];
  if (id === head) return;
  tr.moves.push(id);
  if (tr.path.length >= 2 && id === tr.path[tr.path.length - 2]) {
    tr.cost -= g.costs[tr.path.pop()]; tr.kind = "info";
    tr.msg = ["已撤回一步，回到 " + Engine.gcoord(g.size, id) + "。", "Stepped back to " + Engine.gcoord(g.size, id) + "."];
    return;
  }
  if (g.costs[id] === 0) {
    tr.bumps++; tr.kind = "warn";
    tr.msg = ["🚧 撞墙了！" + Engine.gcoord(g.size, id) + " 施工封路，换个方向绕行。", "🚧 Blocked! " + Engine.gcoord(g.size, id) + " is closed. Try another way."];
    return;
  }
  if (!Engine.nbrs(g, head).includes(id)) {
    tr.kind = "warn";
    tr.msg = ["每次只能走一格，请点旁边带青圈的路口。", "Step one intersection at a time. Select a neighboring teal ring."];
    return;
  }
  tr.path.push(id); tr.cost += g.costs[id];
  const steps = tr.path.length - 1;
  if (id === g.A || id === g.B) {
    const who = id === g.A ? "A" : "B";
    const opt = Engine.search(g, { algo: "dijkstra", start: g.P, target: id });
    const best = tr.cost === opt.cost;
    tr.log.unshift({ who, steps, cost: tr.cost, opt: opt.cost, best });
    if (tr.log.length > 6) tr.log.pop();
    tr.kind = best ? "ok" : "warn";
    if (tier === 1) {
      tr.msg = ["到 " + who + " 站走了 " + steps + " 步。" + (best ? "试试另一站，再叠看无人机直线。" : "能用更少的步数到达吗？"),
        "Reached " + who + " in " + steps + " steps. " + (best ? "Try the other station, then overlay the drone line." : "Can you get there in fewer steps?")];
    } else if (!best) {
      tr.msg = ["到 " + who + " 站走了 " + steps + " 步，最短可以走 " + opt.steps + " 步。请再试一次。", "Reached " + who + " in " + steps + " steps. Shortest is " + opt.steps + ". Try again."];
    } else if (who === "B") {
      tr.msg = ["到 B 用了 " + steps + " 步。每条路都要经过 (0, 3) 吗？怎样排除 6 步的走法？", "Reached B in " + steps + " steps. Must every path pass (0, 3)? How can you rule out six steps?"];
    } else {
      tr.msg = ["到 A 的 " + steps + " 步已经最短。点「重走一次」，再试试到 B。", "Your " + steps + " steps to A are optimal. Reset and try B."];
    }
  } else {
    tr.kind = "info";
    tr.msg = ["已走到 " + Engine.gcoord(g.size, id) + " · " + steps + " 步。", "At " + Engine.gcoord(g.size, id) + " · " + steps + " steps."];
  }
}
function handleTrialStep(id) { applyTrialMove(lab.tier, lab.trial, id); render(); }

/* =========================================================================
 * 4. 交互层 #cells 与 L1 / L2 / 第 02 课渲染控制器
 * ========================================================================= */
let cellGridSize = 0;
function buildCells(size) {
  const host = $("cells");
  host.classList?.toggle("grid-dense", size > 5 || lab.tier > 1);
  if (cellGridSize === size && host.children.length === size * size) {
    for (const btn of host.children) if (btn.title) btn.title = "";
    return;
  }
  cellGridSize = size;
  if (host.style) { host.style.gridTemplateColumns = "repeat(" + size + ",1fr)"; host.style.gridTemplateRows = "repeat(" + size + ",1fr)"; }
  const btns = [];
  const all = Array.from({ length: size * size }, (_, i) => i).sort((i, j) => Engine.gy(size, j) - Engine.gy(size, i) || Engine.gx(size, i) - Engine.gx(size, j));
  for (const id of all) {
    const btn = document.createElement("button");
    btn.dataset.cell = id;
    bindCell(btn, id);
    btns.push(btn);
  }
  host.replaceChildren(...btns);
}
function bindCell(node, id) {
  let stroke = null;
  node.addEventListener("click", event => { if (!event?.detail || !stroke?.dragged) onCellAction(id, false); stroke = null; });
  node.addEventListener("pointerdown", event => {
    stroke = null;
    if ((lab.stage !== 5 && !presenting) || lab.tier < 2 || event.button !== 0 || event.isPrimary === false) return;
    stroke = { pointer: event.pointerId, last: id, dragged: false };
    lab.painting = stroke;
  });
}
window.addEventListener("pointermove", event => {
  const stroke = lab.painting;
  if (!stroke || event.pointerId !== stroke.pointer) return;
  if (event.buttons === 0) { lab.painting = null; return; }
  const hit = document.elementFromPoint(event.clientX, event.clientY)?.closest("#cells [data-cell],#map [data-iso-cell]");
  if (!hit) return;
  const id = Number(hit.dataset.cell ?? hit.dataset.isoCell);
  if (id === stroke.last) return;
  if (!stroke.dragged) onCellAction(stroke.last, true);
  stroke.dragged = true; stroke.last = id;
  onCellAction(id, true);
});
const endStroke = event => { if (lab.painting?.pointer === event.pointerId) lab.painting = null; };
window.addEventListener("pointerup", endStroke);
window.addEventListener("pointercancel", endStroke);

function onCellAction(id, isDrag) {
  if (!presenting && lab.stage === 4) { if (!isDrag) handleTrialStep(id); return; }
  if (lab.tier === 1) {
    if (!lab.l1Custom && lab.l1Tool === "wall" && lab.l1Metric !== "Linf") {
      if (labels[id]) return;
      state.walls = walls.has(id) ? state.walls.filter(i => i !== id) : [...state.walls, id];
      if (state.map === "line") state.map = "grid";
      lab.l1Metric = "L1";
      changed(); return;
    }
    const g = lab.l1Grid;
    if (lab.l1Tool === "P" || lab.l1Tool === "A" || lab.l1Tool === "B") {
      if (isStation(g, id, true)) return;
      g[lab.l1Tool] = id; g.costs[id] = 1; lab.l1Custom = true; render(); return;
    }
    if (isStation(g, id, true)) return;
    g.costs[id] = g.costs[id] === 0 ? 1 : 0;
    if (!lab.l1Custom) {
      state.walls = g.costs.map((c, k) => c === 0 ? k : -1).filter(k => k >= 0);
      if (state.map === "line") state.map = "grid";
      compute();
    }
    render(); return;
  }
  const g = lab.l2Grid;
  if (isStation(g, id, true)) return;
  g.costs[id] = isDrag ? 0 : (g.costs[id] === 0 ? 1 : 0);
  render();
}

$("cells").addEventListener("keydown", event => {
  if (!document.documentElement.classList?.contains("occ-demo") || event.altKey || event.ctrlKey || event.metaKey) return;
  if (lab.tier !== 1 || lab.l1Custom) return;
  const delta = { ArrowUp: 5, ArrowDown: -5, ArrowLeft: -1, ArrowRight: 1 }[event.key];
  const cell = Number(event.target.dataset.cell);
  if (!delta || !ids.includes(cell)) return;
  event.preventDefault(); event.stopPropagation();
  for (let next = cell + delta; ids.includes(next); next += delta) {
    if (Math.abs(delta) === 1 && y(next) !== y(cell)) break;
    if (labels[next]) continue;
    [...$("cells").children].find(btn => Number(btn.dataset.cell) === next).focus();
    break;
  }
});

function setChallenge(pass, badge, title, detail, actionLabel, actionFn) {
  $("challengeBox").setAttribute("data-pass", String(pass));
  $("chBadge").textContent = badge; $("chTitle").textContent = title; $("chDetail").textContent = detail;
  const btn = $("chAction"); btn.hidden = !actionLabel;
  if (actionLabel) { btn.textContent = actionLabel; btn.onclick = actionFn; }
}

function explain(kind) {
  if (!state.revealed) {
    if (kind === "right") return t("先核对经 (4, 3) 到达两站的最少步数。", "Count both routes through (4, 3) before checking.");
    if (kind === "line") return t("比较横向、纵向差值的平方和：1²+4² 与 3²+2²。", "Compare squared deltas: 1²+4² vs 3²+2².");
    return t("画一条可行路，再用下界排除更短路。", "Trace one route and test a lower bound.");
  }
  const reasons = {
    line: t("直线距离平方为 1² + 4² = 17 与 3² + 2² = 13。", "Squared distances: 1² + 4² = 17 and 3² + 2² = 13."),
    grid: t("到 A 至少横 1 竖 4，到 B 至少横 3 竖 2，均为 5 步。", "A needs 1+4=5 and B needs 3+2=5 steps."),
    left: t("必经割点 (0, 3)：d(P,A) = 2+3 = 5，d(P,B) = 2+5 = 7。", "Cut vertex (0, 3): d(P,A) = 2+3 = 5, d(P,B) = 2+5 = 7."),
    right: t("必经割点 (4, 3)：d(P,A) = 4+7 = 11，d(P,B) = 4+1 = 5。", "Cut vertex (4, 3): d(P,A) = 4+7 = 11, d(P,B) = 4+1 = 5."),
    sealed: t("y = 3 全行封死，两站均不可达。", "Row y = 3 is sealed; neither station is reachable."),
    ring: t("沿外圈分别向两侧走，比较两条简单路径长度。", "Compare both ways around the outer ring."),
    custom: t("BFS 按步数分层扩展；连通分量之外的站点不可达。", "BFS expands by layer; vertices outside the component are unreachable.")
  };
  const prediction = state.guess ? t("预测为「" + t(...guesses[state.guess]) + "」。", "Predicted " + t(...guesses[state.guess]) + ". ") : "";
  return prediction + t("结果为「" + t(...guesses[results.winner]) + "」。", "Result: " + t(...guesses[results.winner]) + ". ") + reasons[kind];
}

function renderTier1() {
  const classic = !lab.l1Custom && lab.l1Metric !== "Linf", V = viewVocab[lab.view], g = lab.l1Grid;
  $("habitPill").textContent = t("抽象 · 类比", "Abstract & Analogize");
  $("tierHeading").innerHTML = t("<span>地点没动，</span><em>谁更近？</em>", "<span>Same stations. </span><em>Same winner?</em>");
  $("tierSub").textContent = t("你在 P" + Engine.gcoord(g.size, g.P) + " 叫车派单：无人机直飞、步行走街区、广场斜穿——换一种走法，该派 A 站还是 B 站？",
    "Dispatch from P" + Engine.gcoord(g.size, g.P) + ": straight drone, street walk, or diagonal plaza—which station wins?");
  $("demoMeta").textContent = t("起点 P " + Engine.gcoord(g.size, g.P) + " · A " + Engine.gcoord(g.size, g.A) + " · B " + Engine.gcoord(g.size, g.B),
    "Start P " + Engine.gcoord(g.size, g.P) + " · A " + Engine.gcoord(g.size, g.A) + " · B " + Engine.gcoord(g.size, g.B));
  $("kpiPair").hidden = false; $("l1Actions").hidden = false; $("sameMap").hidden = lab.l1Custom || g.size !== 5;
  $("labelA").textContent = t("P 到 A", "P to A"); $("labelB").textContent = t("P 到 B", "P to B");
  $("mLinf").setAttribute("aria-pressed", lab.l1Metric === "Linf");
  $("pFlip").setAttribute("aria-pressed", lab.l1Custom && g.size === 5 && g.P === 20 && g.A === 23 && g.B === 12);
  $("pTriple").setAttribute("aria-pressed", lab.l1Custom && g.size === 9 && g.P === 56 && g.A === 61 && g.B === 33);
  for (const [id, tool] of [["toolWall", "wall"], ["toolP", "P"], ["toolA", "A"], ["toolB", "B"]]) $(id).setAttribute("aria-pressed", lab.l1Tool === tool);
  $("ballToggle").checked = lab.l1Ball;

  if (classic) {
    buildCells(5);
    const kind = mapKind(), line = kind === "line", show = presenting || state.revealed, shade = presenting ? demoShade : state.shade;
    $("why").hidden = !show;
    $("ruleName").textContent = t(...V.tag) + " · " + t(...names[kind]);
    $("wallCount").textContent = t(walls.size + " 处封路", walls.size + " blocked");
    $("cells").setAttribute("aria-label", t("编辑横纵坐标为 0 到 4 的地图", "Edit points on the map, with coordinates from 0 to 4"));
    for (const btn of $("cells").children) {
      const i = Number(btn.dataset.cell);
      btn.disabled = Boolean(labels[i]);
      const action = labels[i] || (walls.has(i) ? t("拆墙", "Unblock") : t("加墙", "Block"));
      btn.setAttribute("aria-label", action + " " + coord(i) + (show && shade && !walls.has(i) ? " " + t(...guesses[results.colors[i]]) : ""));
      btn.title = action + " " + coord(i);
    }
    for (const el of document.querySelectorAll("[data-guess]")) { el.setAttribute("aria-pressed", el.dataset.guess === state.guess); el.disabled = state.revealed; }
    for (const [id, n, station] of [["va", results.a, A], ["vb", results.b, B]]) {
      $(id).textContent = !show ? "?" : !Number.isFinite(n) ? t("不可达", "No path") : line ? "√" + Maze.squared(P, station) : n + t(" 步", " steps");
    }
    const r3 = Engine.threeRulers(5, P, A, B);
    $("subA").textContent = show ? ("L₂ √" + Engine.d2sq(5, P, A) + " · L₁ " + r3.L1.a + " · L∞ " + r3.Linf.a) : "";
    $("subB").textContent = show ? ("L₂ √" + Engine.d2sq(5, P, B) + " · L₁ " + r3.L1.b + " · L∞ " + r3.Linf.b) : "";
    $("shade").checked = shade; $("shade").disabled = !show;
    $("shadeLegend").textContent = shade && show ? t("青 A 近 · 橙 B 近 · 黄平手 · 灰不可达", "Teal A · Orange B · Gold tie · Grey none") : line || show ? t("实线到 A · 虚线到 B", "Solid A · Dashed B") : t("P 起点", "P Start");
    $("reveal").textContent = state.revealed ? t("收起答案", "Hide answer") : t("核对距离", "Check distances");
    $("why").textContent = explain(kind);
    $("verdict").textContent = show ? t("实测　", "Result · ") + t(...guesses[results.winner]) : "";
    const gap = Math.abs(results.a - results.b);
    $("difference").textContent = !show ? "" : !Number.isFinite(gap) ? t("可达站点 ", "Reachable stations ") + [results.a, results.b].filter(Number.isFinite).length + " / 2"
      : line ? t("距离差约 ", "Distance difference ≈ ") + gap.toFixed(3) : t("相差 " + gap + " 步", "Difference · " + gap + " steps");
    $("sameMap").textContent = line ? t("改沿格路寻找 B →", "Search the grid for B →") : t("沿这张图寻找 B →", "Follow the search to B →");
    $("mathProof").innerHTML = !show
      ? t("<b>观察与猜想</b>：" + (line ? "比较横纵格差（1 与 4 对 3 与 2），勾选「同等距离圈」可看同心圆。" : "沿网格数步数，勾选「同等距离圈」可看菱形等距线。") + "先选上方预测，再点「核对距离」。",
        "<b>Observe &amp; predict</b>: check coordinate deltas, toggle Distance rings, predict, then Check distances.")
      : t("<b>三把尺子对照</b>：直飞 L₂ 判 <b>" + t(...guesses[r3.L2.winner]) + "</b> · 街区 L₁ 判 <b>" + t(...guesses[r3.L1.winner]) + "</b> · 斜穿 L∞ 判 <b>" + t(...guesses[r3.Linf.winner]) + "</b>",
        "<b>Three metrics</b>: L₂ → <b>" + t(...guesses[r3.L2.winner]) + "</b> · L₁ → <b>" + t(...guesses[r3.L1.winner]) + "</b> · L∞ → <b>" + t(...guesses[r3.Linf.winner]) + "</b>");
    if (lab.view === "nav") {
      $("cells").hidden = false;
      if ($("cells").style) $("cells").style.inset = "2.94% 4.41% 8.82% 7.35%";
      diagram("map", null, show, shade);
    } else {
      if ($("cells").style) $("cells").style.inset = "4.71% 4.71% 9.41% 10%";
      const paths = show ? [...results.aPath.length > 1 ? [{ pts: results.aPath, color: "#056869", w: 4.5 }] : [], ...results.bPath.length > 1 ? [{ pts: results.bPath, color: "#b23b24", w: 3.5, dash: "6 6" }] : []]
        : line ? [{ pts: [P, A], color: "#056869", w: 2.2 }, { pts: [P, B], color: "#b23b24", w: 2.2, dash: "5 5" }] : [];
      renderEngineBoard(g, { paths, voronoi: show && shade ? results.colors : null, metricBall: lab.l1Ball ? (show ? { kind: line ? "L2" : "L1", r: Math.min(results.a, results.b) } : { kind: line ? "L2" : "L1", ref: true }) : null });
    }
  } else {
    buildCells(g.size);
    if ($("cells").style) $("cells").style.inset = "4.71% 4.71% 9.41% 10%";
    $("why").hidden = true;
    const openOnly = g.costs.every(c => c === 1), shade = presenting ? demoShade : state.shade;
    g.diag = lab.l1Metric === "Linf";
    let da, db, aPath = [], bPath = [], vor = null;
    if (lab.l1Metric === "L2") {
      da = Math.sqrt(Engine.d2sq(g.size, g.P, g.A)); db = Math.sqrt(Engine.d2sq(g.size, g.P, g.B)); aPath = [g.P, g.A]; bPath = [g.P, g.B];
      if (shade) vor = Array.from({ length: g.size * g.size }, (_, i) => Maze.winner(Engine.d2sq(g.size, i, g.A), Engine.d2sq(g.size, i, g.B)));
    } else {
      const sa = Engine.search(g, { algo: "bfs", start: g.P, target: g.A }), sb = Engine.search(g, { algo: "bfs", start: g.P, target: g.B });
      da = sa.steps; db = sb.steps; aPath = sa.path; bPath = sb.path;
      if (shade) { const dA = Engine.costMap(g, g.A, true), dB = Engine.costMap(g, g.B, true); vor = Array.from({ length: g.size * g.size }, (_, i) => Maze.winner(dA[i], dB[i])); }
    }
    const w = Maze.winner(da, db), mName = { L2: "✈ 直线 L₂", L1: "🚶 街区 L₁", Linf: "🧭 斜穿 L∞" }[lab.l1Metric];
    const rule = openOnly ? t(mName, lab.l1Metric) : lab.l1Metric === "L2" ? t("直线 L₂ · 飞越封路", "L₂ · Fly over roadblocks") : g.diag ? t("八方向绕行", "8-direction detour") : t("四方向绕行", "4-direction detour");
    $("ruleName").textContent = t(...V.tag) + " · " + rule + " · " + g.size + "×" + g.size;
    $("wallCount").textContent = t(g.costs.filter(c => c === 0).length + " 处封路", g.costs.filter(c => c === 0).length + " blocked");
    for (const btn of $("cells").children) { const i = Number(btn.dataset.cell); btn.disabled = lab.l1Tool === "wall" && isStation(g, i, true); btn.setAttribute("aria-label", Engine.gcoord(g.size, i)); }
    $("va").textContent = !Number.isFinite(da) ? t("不可达", "∞") : lab.l1Metric === "L2" ? "√" + Engine.d2sq(g.size, g.P, g.A) : da + t(" 步", " steps");
    $("vb").textContent = !Number.isFinite(db) ? t("不可达", "∞") : lab.l1Metric === "L2" ? "√" + Engine.d2sq(g.size, g.P, g.B) : db + t(" 步", " steps");
    const r3 = Engine.threeRulers(g.size, g.P, g.A, g.B);
    $("subA").textContent = "L₂ √" + Engine.d2sq(g.size, g.P, g.A) + " · L₁ " + r3.L1.a + " · L∞ " + r3.Linf.a;
    $("subB").textContent = "L₂ √" + Engine.d2sq(g.size, g.P, g.B) + " · L₁ " + r3.L1.b + " · L∞ " + r3.Linf.b;
    $("shade").disabled = false; $("shade").checked = shade; $("reveal").textContent = t("已实时测算", "Live measured");
    $("verdict").textContent = t("实测　", "Result · ") + t(...guesses[w]);
    $("difference").textContent = "L₂ " + t(...guesses[r3.L2.winner]) + " · L₁ " + t(...guesses[r3.L1.winner]) + " · L∞ " + t(...guesses[r3.Linf.winner]);
    $("mathProof").innerHTML = t("<b>抽象规律</b>：直飞 L₂（圆）判 <b>" + t(...guesses[r3.L2.winner]) + "</b>、街区 L₁（菱形）判 <b>" + t(...guesses[r3.L1.winner]) + "</b>、斜穿 L∞（正方形）判 <b>" + t(...guesses[r3.Linf.winner]) + "</b>。",
      "<b>Metric law</b>: L₂ → <b>" + t(...guesses[r3.L2.winner]) + "</b> · L₁ → <b>" + t(...guesses[r3.L1.winner]) + "</b> · L∞ → <b>" + t(...guesses[r3.Linf.winner]) + "</b>.");
    $("shadeLegend").textContent = shade ? t("青 A 区 · 橙 B 区 · 黄平手", "Teal A · Orange B · Gold tie") : t("实线到 A · 虚线到 B", "Solid A · Dashed B");
    const paths = [...aPath.length > 1 ? [{ pts: aPath, color: "#056869", w: 4.5 }] : [], ...bPath.length > 1 ? [{ pts: bPath, color: "#b23b24", w: 3.5, dash: "6 6" }] : []];
    renderEngineBoard(g, { paths, voronoi: vor, metricBall: lab.l1Ball ? { kind: lab.l1Metric, r: Math.min(da, db) } : null });
  }
  const hasWalls = g.costs.includes(0), baseline = hasWalls ? t("无墙时 · ", "Without walls · ") : "";
  if (hasWalls && (presenting || state.revealed || !classic)) {
    for (const id of ["subA", "subB"]) $(id).textContent = baseline + $(id).textContent;
    if (!classic) $("difference").textContent = baseline + $("difference").textContent;
    $("mathProof").innerHTML = baseline + $("mathProof").innerHTML;
  }
  const r3 = Engine.threeRulers(g.size, g.P, g.A, g.B), wSet = new Set([r3.L2.winner, r3.L1.winner, r3.Linf.winner]);
  const fullTriple = wSet.has("A") && wSet.has("B") && wSet.has("tie"), flipped = wSet.has("A") && wSet.has("B");
  const revealChallenge = !classic || presenting || state.revealed;
  setChallenge(revealChallenge && flipped, !revealChallenge ? t("第 1 关挑战", "L1 Goal") : fullTriple ? t("★ 三尺三果", "★ Triple") : flipped ? t("✓ 已达成", "✓ Passed") : t("第 1 关挑战", "L1 Goal"),
    t("构造「派单翻盘」：用同一组 P, A, B 让不同走法分别判 A 近与 B 近", "Build a dispatch flip: same P, A, B give both A and B across rulers"),
    revealChallenge ? baseline + "L₂=" + t(...guesses[r3.L2.winner]) + " / L₁=" + t(...guesses[r3.L1.winner]) + " / L∞=" + t(...guesses[r3.Linf.winner])
      : t("核对距离或切「移 P/A/B」后实时判定（也可直接体验 3-4-5 勾股三尺）", "Check distances or move stations to test live."),
    t("看勾股三尺", "3-4-5 Demo"), () => { lab.l1Grid = Engine.presets.l1Triple(); lab.l1Custom = true; lab.l1Ball = true; render(); });
}

function renderTier2() {
  const g = lab.l2Grid, V = viewVocab[lab.view];
  buildCells(g.size);
  if ($("cells").style) $("cells").style.inset = "4.71% 4.71% 9.41% 10%";
  $("habitPill").textContent = t("找结构 · 证明", "Structure & Prove");
  $("tierHeading").innerHTML = t("<span>封路之后，</span><em>如何证明最短？</em>", "<span>Road blocked: </span><em>prove optimality</em>");
  $("tierSub").textContent = t("主路施工只留一个缺口，导航画出 7 步——不穷举所有走法，怎样用「必经路口」和「黑白奇偶」证明 6 步不可能？",
    "One gap remains and a 7-step route works. How do cut vertices and parity prove 6 steps is impossible?");
  $("demoMeta").textContent = $("tierSub").textContent;
  $("kpiPair").hidden = false; $("l1Actions").hidden = true; $("why").hidden = true; $("sameMap").hidden = true;
  $("labelA").textContent = t("P 到 A（最短）", "P to A (min)"); $("labelB").textContent = t("P 到 B（最短）", "P to B (min)");
  for (const [id, sz] of [["s5", 5], ["s9", 9], ["s13", 13]]) $(id).setAttribute("aria-pressed", g.size === sz);
  $("d4").setAttribute("aria-pressed", !g.diag); $("d8").setAttribute("aria-pressed", g.diag);
  for (const [id, k] of [["l2Left", "left"], ["l2Double", "double"], ["l2Snake", "snake"], ["l2Fort", "fort"]]) $(id).setAttribute("aria-pressed", lab.l2Preset === k);
  $("ovWave").checked = lab.l2Wave; $("ovCut").checked = lab.l2Cut; $("ovParity").checked = lab.l2Parity; $("ovVor2").checked = lab.l2Vor;

  const sa = Engine.search(g, { algo: "bfs", start: g.P, target: g.A }), sb = Engine.search(g, { algo: "bfs", start: g.P, target: g.B });
  const cutsA = Engine.cutVertices(g, g.P, g.A), cutsB = Engine.cutVertices(g, g.P, g.B), allCuts = [...new Set([...cutsA, ...cutsB])];
  let waveMap = null;
  if (lab.l2Wave) { const wd = Engine.costMap(g, g.P, false); waveMap = new Map(); for (let i = 0; i < wd.length; i++) if (Number.isFinite(wd[i])) waveMap.set(i, wd[i]); }
  let vor = null;
  if (lab.l2Vor) { const dA = Engine.costMap(g, g.A, true), dB = Engine.costMap(g, g.B, true); vor = Array.from({ length: g.size * g.size }, (_, i) => Maze.winner(dA[i], dB[i])); }
  const wc = g.costs.filter(c => c === 0).length;
  $("ruleName").textContent = t(...V.tag) + " · " + g.size + "×" + g.size + " · " + t(g.diag ? "8 方向" : "4 方向", g.diag ? "8-dir" : "4-dir");
  $("wallCount").textContent = t(wc + " 封路 · " + allCuts.length + " 割点", wc + " blocked · " + allCuts.length + " cuts");
  $("va").textContent = sa.found ? sa.steps + t(" 步", " steps") : t("不可达", "No path");
  $("vb").textContent = sb.found ? sb.steps + t(" 步", " steps") : t("不可达", "No path");
  $("subA").textContent = t("必经割点 ", "Cut vertices ") + cutsA.length + (cutsA.length ? " (" + Engine.gcoord(g.size, cutsA[Math.floor(cutsA.length / 2)]) + ")" : "");
  $("subB").textContent = t("必经割点 ", "Cut vertices ") + cutsB.length + (cutsB.length ? " (" + Engine.gcoord(g.size, cutsB[Math.floor(cutsB.length / 2)]) + ")" : "");
  const lines = [];
  if (cutsB.length) {
    const c = cutsB[Math.floor(cutsB.length / 2)];
    const d1 = Engine.search(g, { algo: "bfs", start: g.P, target: c }).steps, d2 = Engine.search(g, { algo: "bfs", start: c, target: g.B }).steps;
    const lb1 = Engine.heuristic(g.size, g.P, c, g.diag ? "Linf" : "L1"), lb2 = Engine.heuristic(g.size, c, g.B, g.diag ? "Linf" : "L1");
    lines.push(t("<b>割点证明 (P→B)</b>：必经咽喉 G" + Engine.gcoord(g.size, c) + "，d(P,B) = " + d1 + "+" + d2 + " = " + sb.steps + "（无墙下界 ≥ " + lb1 + "+" + lb2 + "）",
      "<b>Cut Proof (P→B)</b>: forced G" + Engine.gcoord(g.size, c) + ", d = " + d1 + "+" + d2 + " = " + sb.steps + " (bound ≥ " + lb1 + "+" + lb2 + ")"));
  } else if (sb.found) lines.push(t("<b>无单点咽喉</b>：存在双路绕行，单一割点分段下界不再适用。", "<b>No cut vertex</b>: multiple bypasses exist; single-gate split fails."));
  else lines.push(t("<b>连通性断裂</b>：B 与 P 分属不同连通分量。", "<b>Disconnected</b>: B lies outside P’s component."));
  const pPar = (Engine.gx(g.size, g.P) + Engine.gy(g.size, g.P)) % 2, bPar = (Engine.gx(g.size, g.B) + Engine.gy(g.size, g.B)) % 2;
  lines.push(!g.diag
    ? t("<b>奇偶不变量</b>：P(" + (pPar ? "奇" : "偶") + ")→B(" + (bPar ? "奇" : "偶") + ")，4 方向每步必换色，只允许<b>" + (pPar === bPar ? "偶数" : "奇数") + "步</b>。",
      "<b>Parity</b>: P→B requires strictly <b>" + (pPar === bPar ? "even" : "odd") + "</b> steps on 4-dir streets.")
    : t('<span class="warn">奇偶失效</span>：8 方向斜穿不改变 (x+y) mod 2（切「◇ 数学图」可见新增斜边）。',
      '<span class="warn">Parity broken</span>: diagonal edges in 8-dir preserve (x+y) mod 2.'));
  $("mathProof").innerHTML = lines.join("<br>");
  $("verdict").textContent = "A " + $("va").textContent + " · B " + $("vb").textContent;
  $("difference").textContent = t("割点数 " + allCuts.length, "Cut vertices: " + allCuts.length);
  $("shadeLegend").textContent = (lab.l2Cut ? t("金菱 G 必经路口 · ", "Gold G cut vertex · ") : "") + t("实线 A · 虚线 B", "Solid A · Dashed B");
  for (const btn of $("cells").children) { const i = Number(btn.dataset.cell); btn.disabled = isStation(g, i, true); btn.setAttribute("aria-label", Engine.gcoord(g.size, i)); }
  renderEngineBoard(g, { paths: [{ pts: sa.path, color: "#056869", w: 4.2 }, { pts: sb.path, color: "#b23b24", w: 3.4, dash: "6 5" }], wave: waveMap, cuts: lab.l2Cut ? allCuts : [], parity: lab.l2Parity, voronoi: vor });
  const is2A = lab.l2Sub === "2A";
  const pass = is2A ? (g.size === 5 && !g.diag && !sa.found && sb.found && wc <= 2) : (g.size >= 9 && !g.diag && sb.found && cutsB.length >= 1 && sb.steps >= 16);
  setChallenge(pass, pass ? t("✓ 已达成", "✓ Passed") : (is2A ? "L2-A" : "L2-B"),
    is2A ? t("最小封锁：5×5 四方向用 ≤2 处封路仅隔绝 A、保留 B", "Min-Cut: isolate A (keep B) on 5×5 with ≤2 blocks")
      : t("瓶颈构造：9×9+ 四方向造出 P→B 割点且最短路 ≥16 步", "Bottleneck: 9×9+ with cut vertex and d(P,B) ≥ 16"),
    is2A ? t("当前封路 " + wc + " · A " + (sa.found ? "可达" : "已封") + " · B " + (sb.found ? "可达" : "已封"), "Blocks " + wc + " · A " + (sa.found ? "open" : "cut") + " · B " + (sb.found ? "open" : "cut"))
      : t("当前割点 " + cutsB.length + " 个 · d(P,B) = " + fmtNum(sb.steps), "Cuts " + cutsB.length + " · d(P,B) = " + fmtNum(sb.steps)),
    is2A ? t("切 2B 挑战", "Switch 2B") : t("切 2A 挑战", "Switch 2A"),
    () => { lab.l2Sub = is2A ? "2B" : "2A"; lab.l2Grid = lab.l2Sub === "2A" ? Engine.makeGrid(5, [1, 4], [0, 0], [4, 2]) : Engine.makeGrid(9, [0, 8], [0, 0], [8, 0]); lab.l2Preset = ""; render(); });
}

function metric(frame, ticks) {
  const count = t("已发现 " + frame.depth.size + " 点", frame.depth.size + " seen");
  if (frame.action === "blocked") return t("不可达", "No path") + " · " + count;
  if (frame.action === "found") return (frame.path.length - 1) + t(" 步到达", " steps to B") + " · " + ticks + t(" 拍", " ticks") + " · " + count;
  return count;
}
function trace(target, f, bfs) {
  const pending = bfs ? f.front : f.front.slice().reverse();
  const status = { ready: t("等待出发", "Ready"), visit: bfs ? t("出队", "Dequeue") : t("入栈", "Push"), found: t("找到 B", "Found B"), back: t("回退，弹出", "Backtrack, pop"), blocked: bfs ? t("队列已空", "Empty queue") : t("栈已空", "Empty stack") };
  const title = document.createElement("b"), list = document.createElement("span");
  title.textContent = status[f.action] + (["visit", "back"].includes(f.action) ? " " + coord(f.i) : "");
  list.textContent = f.action === "found" ? f.path.map(coord).join(" → ")
    : (bfs ? t("队首", "Front") : t("栈顶", "Top")) + " " + (pending.slice(0, 3).map(coord).join(" → ") || "—") + (pending.length > 3 ? " …" : "") + " · " + pending.length + t(" 个点", pending.length === 1 ? " point" : " points");
  $(target).replaceChildren(title, list);
}
function renderRace() {
  const frame = seq => seq[Math.min(seq.length - 1, state.tick)], b = frame(race.bfs), d = frame(race.dfs);
  const kind = state.map === "line" ? "grid" : mapKind();
  $("searchMap").textContent = t(...names[kind]); $("searchMap").hidden = kind === "ring" || kind === "sealed";
  $("east").checked = state.east; $("order").textContent = t("当前顺序 ", "Order ") + (state.east ? "→ ↓ ← ↑" : "← ↓ → ↑");
  $("tick").max = race.last; $("tick").value = state.tick; $("tick").setAttribute("aria-label", t("两种搜索的操作进度", "Search operations"));
  $("count").textContent = t("第 ", "Tick ") + state.tick + (state.tick ? " / " + race.last : "") + t(" 拍", "");
  $("prev").disabled = $("start").disabled = state.tick === 0; $("next").disabled = $("end").disabled = state.tick === race.last;
  playLabel();
  $("bMetric").textContent = metric(b, race.bfs.length - 1); $("dMetric").textContent = metric(d, race.dfs.length - 1);
  trace("bTrace", b, true); trace("dTrace", d, false);
  diagram("breadth", b); diagram("depth", d);
  let msg;
  if (state.tick === 0) msg = t("广搜看队首，深搜看栈顶。点「走一步」观察前三拍。", "BFS serves queue front, DFS stack top. Step through the first three ticks.");
  else if (state.tick < race.last) msg = t("金圈为待展开边界：广搜入队尾，深搜入栈顶，死路回退。", "Gold rings show frontier: queue tail for BFS, stack top for DFS.");
  else if (b.action === "blocked") msg = t("两算法均不可达。可达的 " + b.depth.size + " 点只标记一次，队列与栈均清空终止。", "Unreachable. All " + b.depth.size + " reachable vertices are visited once.");
  else if (d.path.length > b.path.length) msg = t("广搜 " + (b.path.length - 1) + " 步，深搜 " + (d.path.length - 1) + " 步。深搜先走通的分支更长；切换「优先向右」复验。", "BFS takes " + (b.path.length - 1) + " steps, DFS " + (d.path.length - 1) + ". Switch direction to compare.");
  else msg = t("本次步数相等。切回「有环反例」并取消「优先向右」可复现深搜绕远。", "Equal this time. Select Ring with left-first to see DFS detour.");
  $("conclusion").textContent = msg;
}

/* =========================================================================
 * 7. 全局分发与事件绑定
 * ========================================================================= */
function render() {
  showTrial();
  const search = state.lesson === "search", guided = !search && !presenting && lab.stage < 5;
  $("comparison").hidden = !search; $("distance").hidden = search; $("tierBar").hidden = search; $("stageBar").hidden = search;
  $("distanceTab").setAttribute("aria-pressed", !search); $("searchTab").setAttribute("aria-pressed", search);
  for (let k = 1; k <= 2; k++) $("tier" + k).setAttribute("aria-pressed", lab.tier === k);
  for (let k = 1; k <= 5; k++) $("st" + k).setAttribute("aria-pressed", lab.stage === k);
  for (const [id, vk] of [["vNav", "nav"], ["vGame", "game"], ["vIso", "iso3d"], ["vGraph", "graph"]]) $(id).setAttribute("aria-pressed", lab.view === vk);
  $("stagePanel").hidden = !guided; $("viewBar").hidden = guided;
  $("l1Box").hidden = guided || lab.tier !== 1; $("l2Box").hidden = guided || lab.tier !== 2;
  document.title = (search ? t("走通就是最短吗？", "Which path?") : t("哪一站更近？", "Which station?")) + " · OCC";
  const activeMap = search ? mapKind() : lab.l1Metric === "Linf" ? null : lab.l1Custom ? (lab.l1Metric === "L2" ? "line" : "grid") : mapKind();
  for (const el of document.querySelectorAll("[data-map]")) el.setAttribute("aria-pressed", el.dataset.map === activeMap);
  if (search) renderRace();
  else if (guided) {
    if (lab.tier === 1 && lab.stage < 4) buildCells(5);
    for (const el of document.querySelectorAll("[data-guess]")) { el.setAttribute("aria-pressed", el.dataset.guess === state.guess); el.disabled = state.revealed; }
    const show = state.revealed;
    $("va").textContent = !show ? "?" : !Number.isFinite(results.a) ? t("不可达", "No path") : state.map === "line" ? "√" + Maze.squared(P, A) : results.a + t(" 步", " steps");
    $("vb").textContent = !show ? "?" : !Number.isFinite(results.b) ? t("不可达", "No path") : state.map === "line" ? "√" + Maze.squared(P, B) : results.b + t(" 步", " steps");
    $("shade").checked = state.shade; $("shade").disabled = !show;
    $("why").textContent = explain(mapKind()); $("verdict").textContent = show ? t("实测　", "Result · ") + t(...guesses[results.winner]) : "";
    $("difference").textContent = ""; $("kpiPair").hidden = true; $("l1Actions").hidden = true;
    $("mathProof").hidden = true; $("why").hidden = true; $("challengeBox").hidden = true; $("sameMap").hidden = true;
    renderStageFlow();
  } else {
    $("mathProof").hidden = false; $("challengeBox").hidden = false;
    if (lab.tier === 1) renderTier1(); else renderTier2();
  }
  const paperMap = search && state.map === "line" ? "grid" : mapKind();
  $("paperState").textContent = search ? t("课 02 · ", "Lesson 02 · ") + t(...names[paperMap]) + "　" + $("order").textContent
    : t("课 01 · L" + lab.tier + " · ", "Lesson 01 · L" + lab.tier + " · ") + $("ruleName").textContent + "　" + $("verdict").textContent;
}
function language() {
  document.documentElement.lang = english ? "en" : "zh-CN";
  for (const [el, zh] of staticLabels) el.textContent = t(zh, el.dataset.en);
  $("lang").textContent = t("English", "中文"); $("lang").lang = english ? "zh-CN" : "en";
  $("home").href = "index.html" + (english ? "?lang=en" : "");
  const mq = new URLSearchParams({ mission: "city" });
  if (english) mq.set("lang", "en");
  if (presenting) mq.set("mode", "demo");
  $("missionLink").href = "mission.html?" + mq;
  render();
}
function changed() { endTrials(); state.tick = 0; state.guess = null; state.revealed = false; state.shade = false; compute(); render(); }
function choose(key) {
  lab.stage = 5;
  if (lab.l1Custom && state.lesson === "distance" && (key === "line" || key === "grid")) { lab.l1Metric = key === "line" ? "L2" : "L1"; render(); return; }
  lab.l1Custom = false; lab.l1Metric = key === "line" ? "L2" : "L1";
  state.map = key; state.walls = maps[key].slice();
  if (key === "ring") state.east = Maze.entry(location.hash).east;
  changed();
}
function openLesson(lesson) { endTrials(); pause(); state.lesson = lesson; render(); window.scrollTo(0, 0); }
function switchTier(n) { if (lab.tier !== n) lab.trial = newTrial(n); lab.tier = n; if (lab.stage < 5) lab.stage = 1; render(); }
function setStage(k) { lab.stage = k; render(); }

for (const el of document.querySelectorAll("[data-map]")) el.onclick = () => choose(el.dataset.map);
for (const el of document.querySelectorAll("[data-guess]")) el.onclick = () => { state.guess = el.dataset.guess; render(); };
$("lang").onclick = () => { english = !english; language(); };
$("distanceTab").onclick = () => openLesson("distance");
$("edit").onclick = () => { if (lab.tier !== 1) lab.trial = newTrial(1); lab.tier = 1; lab.stage = 5; lab.l1Custom = false; lab.l1Tool = "wall"; lab.l1Metric = "L1"; if (state.map === "line") state.map = "grid"; compute(); openLesson("distance"); };
$("searchTab").onclick = () => openLesson("search");
$("sameMap").onclick = () => { state.tick = 0; openLesson("search"); };
$("reset").onclick = () => { if (lab.l1Custom) { lab.l1Custom = false; lab.l1Metric = state.map === "line" ? "L2" : "L1"; syncClassicGrid(); render(); } else choose(state.map); };
$("reveal").onclick = () => { state.revealed = !state.revealed; render(); };
$("shade").onchange = () => { if (presenting) demoShade = $("shade").checked; else state.shade = $("shade").checked; render(); };
$("east").onchange = () => { endTrials(); state.east = $("east").checked; state.tick = 0; compute(); render(); };

for (let k = 1; k <= 2; k++) $("tier" + k).onclick = () => switchTier(k);
for (let k = 1; k <= 5; k++) $("st" + k).onclick = () => setStage(k);
$("stPrev").onclick = () => { if (lab.stage > 1) setStage(lab.stage - 1); };
$("stNext").onclick = () => { if (lab.stage < 5) setStage(lab.stage + 1); };
$("stSkip").onclick = () => setStage(5);
for (const [id, vk] of [["vNav", "nav"], ["vGame", "game"], ["vIso", "iso3d"], ["vGraph", "graph"]]) $(id).onclick = () => { lab.stage = 5; lab.view = vk; render(); };
$("mLinf").onclick = () => { lab.l1Metric = lab.l1Metric === "Linf" ? (state.map === "line" ? "L2" : "L1") : "Linf"; if (!lab.l1Custom) syncClassicGrid(); render(); };
$("pFlip").onclick = () => { lab.l1Grid = Engine.presets.l1Flip(); lab.l1Custom = true; lab.l1Metric = "L2"; lab.l1Ball = true; render(); };
$("pTriple").onclick = () => { lab.l1Grid = Engine.presets.l1Triple(); lab.l1Custom = true; lab.l1Metric = "L2"; lab.l1Ball = true; render(); };
for (const [id, tool] of [["toolWall", "wall"], ["toolP", "P"], ["toolA", "A"], ["toolB", "B"]]) $(id).onclick = () => { lab.l1Tool = tool; if (tool !== "wall" && !lab.l1Custom) { syncClassicGrid(); lab.l1Custom = true; } render(); };
$("ballToggle").onchange = () => { lab.l1Ball = $("ballToggle").checked; render(); };
$("s5").onclick = () => { lab.l2Grid = Engine.makeGrid(5, [1, 4], [0, 0], [4, 2], { diag: lab.l2Grid.diag }); lab.l2Preset = ""; render(); };
$("s9").onclick = () => { lab.l2Grid = Engine.makeGrid(9, [4, 8], [1, 1], [7, 1], { diag: lab.l2Grid.diag }); lab.l2Preset = ""; render(); };
$("s13").onclick = () => { lab.l2Grid = Engine.makeGrid(13, [1, 11], [1, 1], [11, 1], { diag: lab.l2Grid.diag }); lab.l2Preset = ""; render(); };
$("d4").onclick = () => { lab.l2Grid.diag = false; render(); }; $("d8").onclick = () => { lab.l2Grid.diag = true; render(); };
$("l2Left").onclick = () => { lab.l2Grid = Engine.presets.l2Left(); lab.l2Preset = "left"; render(); };
$("l2Double").onclick = () => { lab.l2Grid = Engine.presets.l2Double(); lab.l2Preset = "double"; render(); };
$("l2Snake").onclick = () => { lab.l2Grid = Engine.presets.l2Snake(); lab.l2Preset = "snake"; render(); };
$("l2Fort").onclick = () => { lab.l2Grid = Engine.presets.l2Fort(); lab.l2Preset = "fort"; render(); };
$("ovWave").onchange = () => { lab.l2Wave = $("ovWave").checked; render(); };
$("ovCut").onchange = () => { lab.l2Cut = $("ovCut").checked; render(); };
$("ovParity").onchange = () => { lab.l2Parity = $("ovParity").checked; render(); };
$("ovVor2").onchange = () => { lab.l2Vor = $("ovVor2").checked; render(); };

function playLabel() { $("play").textContent = timer !== null ? t("暂停", "Pause") : state.tick === race.last ? t("重播", "Replay") : t("本图演算", "Play map"); }
function pause() { if (timer === null) return; clearInterval(timer); timer = null; playLabel(); }
function seek(i) { window.occStream.pause?.(); pause(); state.tick = Math.max(0, Math.min(i, race.last)); renderRace(); }
$("play").onclick = () => {
  window.occStream.pause?.();
  if (timer !== null) return pause();
  if (state.tick === race.last) seek(0);
  timer = setInterval(() => { state.tick++; if (state.tick === race.last) pause(); renderRace(); }, 700);
  playLabel();
};
document.addEventListener("visibilitychange", () => { if (document.hidden) pause(); });
window.occPause = pause;
window.addEventListener("pagehide", pause);
let printing = false;
function syncDisplay() {
  const demo = Boolean(document.documentElement.classList?.contains("occ-demo")) && !printing;
  if (demo === presenting) return;
  presenting = demo; language();
}
window.addEventListener("resize", syncDisplay);
window.addEventListener("beforeprint", () => { pause(); printing = true; syncDisplay(); });
window.addEventListener("afterprint", () => { printing = false; syncDisplay(); });
$("tick").oninput = () => seek(Number($("tick").value));
$("start").onclick = () => seek(0); $("prev").onclick = () => seek(state.tick - 1); $("next").onclick = () => seek(state.tick + 1); $("end").onclick = () => seek(race.last);
$("print").onclick = () => window.print();
$("save").onclick = () => {
  const data = mazeRecord(true);
  if (data.moves?.length > 8192) { $("notice").textContent = t("本关操作过多，请先打印记录，再开始新一关。", "This run is too long to save. Print it before starting another level."); return; }
  experimentLog.download(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }), "occ-maze.json");
};
$("load").onclick = () => { pause(); $("file").click(); };
$("file").onchange = async () => {
  const file = $("file").files[0];
  if (!file) return;
  $("file").value = "";
  try {
    if (file.size > 1048576) throw Error("Oversized");
    loadMazeRecord(JSON.parse(await file.text()), true);
    $("notice").textContent = t("记录已打开。", "Record loaded.");
  } catch {
    $("notice").textContent = t("无法读取，请选择本实验保存的 JSON 文件。", "Choose a valid JSON record saved by this lab.");
  }
};
window.addEventListener("hashchange", () => {
  endTrials();
  state = Maze.entry(location.hash, query.get("lesson"));
  lab.tier = 1; lab.trial = newTrial(1); lab.l1Custom = false; lab.l1Metric = state.map === "line" ? "L2" : "L1";
  compute(); render();
});

compute(); language();
