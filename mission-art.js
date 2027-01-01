/**
 * [INPUT]: 依赖 maze-engine.js 的 Maze.Engine、mission-scenes.js 的 hexLayout 与 drawMissionScene，以及外部 DOM/状态辅助
 * [OUTPUT]: 对外提供 drawMissionBoard(svg, ctx)（支持方格/六边形/不规则轨网 × 绘景图/3D沙盘/拓扑图）与 renderReality(...)
 * [POS]: 单元一独立实践课（mission.html）的艺术化多视角与异构图渲染核心
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
"use strict";

function svgNode(name, attrs, content) {
  const el = document.createElementNS("http://www.w3.org/2000/svg", name);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  if (content !== undefined) el.textContent = content;
  return el;
}

function drawMissionBoard(svg, ctx) {
  const { m, plan, graph, activeFrame, step, key, view, svgNode, t, onPoint, onEdge } = ctx;
  const add = (tag, attrs, text) => { const el = svgNode(tag, attrs, text); svg.append(el); return el; };

  if (key === "hex") return drawHexBoard(svg, ctx, add);
  if (key === "metro") return drawMetroBoard(svg, ctx, add);
  return drawGridBoard(svg, ctx, add);
}

/* =========================================================================
 * 1. 正方形网格多视角渲染（绘景地图 / 3D 立体沙盘 / 加权拓扑图 G=(V,E,w)）
 * ========================================================================= */
function drawGridBoard(svg, ctx, add) {
  const { m, plan, activeFrame, step, key, view, svgNode, t, onPoint } = ctx;
  const n = step === 5 ? m.size : 9;
  const a = Maze.Engine.idx(9, ...plan.start), b = Maze.Engine.idx(9, ...plan.end);
  const paint = ["#364f5a", "#fcfbf2", null, "#f3c65e", null, "#e68b72"];

  if (step < 3 && key !== "local") drawMissionScene(svg, key, { svgNode, t }, step === 2 ? m.layers : {});
  if (step === 1) {
    for (const [id, char, color] of [[a, "P", "#153948"], [b, "B", "#ab3b25"]]) {
      const cx = (id % 9 + 0.5) * 50, cy = 450 - (Math.floor(id / 9) + 0.5) * 50;
      add("circle", { cx, cy, r: 16, stroke: "#fffef6", "stroke-width": 3, fill: color });
      add("text", { x: cx, y: cy + 6, "text-anchor": "middle", "font-size": 17, "font-weight": 800, fill: "#fff" }, char);
    }
    return;
  }

  // 步骤 ② 留白抽象叠层始终保持正交贴合底图，步骤 ③–⑤ 支持 3 视角无缝切换
  if (step >= 3 && view === "iso") return drawGridIso(svg, ctx, add, n);
  if (step >= 3 && view === "graph") return drawGridGraph(svg, ctx, add, n);

  // 绘景地图（Themed Cartographic Grid）
  if (step === 2) add("rect", { width: 450, height: 450, fill: "#f7f3e8", opacity: 0.28 });
  const defs = svgNode("defs", {});
  const pHatch = svgNode("pattern", { id: "pTileArt", width: 10, height: 10, patternUnits: "userSpaceOnUse", patternTransform: key === "house" ? "rotate(45)" : "rotate(-35)" });
  pHatch.append(svgNode("path", { d: key === "tower" ? "M5 0V10M0 5H10" : "M0 5H10", stroke: "#ffffff", "stroke-width": 1.2, opacity: 0.26 }));
  defs.append(pHatch);
  svg.append(defs);

  for (let id = 0; id < 81; id++) {
    const cx = (id % 9) * 50, cy = 400 - Math.floor(id / 9) * 50, c = plan.terrain[id];
    if (step === 2 && c === 1) continue;
    add("rect", { class: "m-c" + c, x: cx + (step === 2 ? 1.5 : 0), y: cy + (step === 2 ? 1.5 : 0), width: step === 2 ? 47 : 50, height: step === 2 ? 47 : 50, fill: paint[c], opacity: step === 2 ? 0.80 : 1, rx: step === 2 ? 6 : 0 });
    if (step >= 3 && c !== 1) add("rect", { x: cx, y: cy, width: 50, height: 50, fill: "url(#pTileArt)", "pointer-events": "none" });
  }
  let gl = "";
  for (let i = 0; i <= n; i++) gl += "M" + (i * 450 / n) + " 0v450 M0 " + (i * 450 / n) + "h450 ";
  add("path", { class: "m-grid", d: gl, stroke: "#204655", "stroke-width": n === 9 ? 1.05 : 0.55, opacity: step === 2 ? 0.26 : 0.30 });

  // Closed / Open 搜索过程层
  if (step >= 4 && activeFrame) {
    const cellW = 450 / n, pad = n === 9 ? 2.5 : 0.4;
    let dClosed = "", dOpen = "";
    for (const id of activeFrame.closed) {
      const rx = (id % n) * cellW + pad, ry = 450 - (Math.floor(id / n) + 1) * cellW + pad, rw = cellW - 2 * pad;
      dClosed += `M${rx.toFixed(1)} ${ry.toFixed(1)}h${rw.toFixed(1)}v${rw.toFixed(1)}h${(-rw).toFixed(1)}z `;
    }
    if (dClosed) add("path", { class: "m-closed", d: dClosed, fill: "#0e8a9c", "fill-opacity": n === 9 ? 0.30 : 0.40, stroke: n === 9 ? "#0c6260" : "none", "stroke-width": 1.1, "stroke-opacity": 0.52 });
    for (const id of activeFrame.open) {
      const rx = (id % n) * cellW + pad + 1, ry = 450 - (Math.floor(id / n) + 1) * cellW + pad + 1, rw = Math.max(1.5, cellW - 2 * pad - 2);
      dOpen += `M${rx.toFixed(1)} ${ry.toFixed(1)}h${rw.toFixed(1)}v${rw.toFixed(1)}h${(-rw).toFixed(1)}z `;
    }
    if (dOpen) add("path", { class: "m-open", d: dOpen, fill: "#f59e0b", "fill-opacity": 0.28, stroke: "#c26d08", "stroke-width": n === 9 ? 2.3 : 1.1, "stroke-dasharray": n === 9 ? "4 2" : "none" });
  }

  // 格角代价徽章（左上角防遮挡）
  if (n === 9) {
    for (let id = 0; id < 81; id++) {
      const c = plan.terrain[id];
      if (c === 1) continue;
      const cx = (id % 9) * 50, cy = 400 - Math.floor(id / 9) * 50;
      if (c === 0) add("text", { x: cx + 25, y: cy + 31, "text-anchor": "middle", fill: "#ffffff", "font-size": 17, "font-weight": 750 }, "×");
      else add("text", { class: "m-cost" + c, x: cx + 9, y: cy + 16, "text-anchor": "start", fill: c === 5 ? "#6b1b0e" : "#6c4808", "font-size": 14, "font-weight": 850, stroke: "#fffdf7", "stroke-width": 3, "paint-order": "stroke" }, String(c));
    }
  }

  const pos = (id, size) => [(id % size + 0.5) * 450 / size, 450 - (Math.floor(id / size) + 0.5) * 450 / size];
  const drawRoute = (ids, size, color, width, dash = "", cls = "") => {
    if (!ids || ids.length < 2) return;
    const pts = ids.map(id => pos(id, size).join(",")).join(" ");
    for (const [stroke, w, cName] of [["#fffef6", width + 3, "m-route-halo"], [color, width, cls]]) {
      add("polyline", { points: pts, stroke, "stroke-width": w, fill: "none", "stroke-linejoin": "round", "stroke-linecap": "round", "stroke-dasharray": dash || "none", ...(cName ? { class: cName } : {}) });
    }
  };
  if (step === 3) {
    const last = m.route.at(-1) ?? a;
    if (last !== b) {
      for (const id of Maze.Engine.nbrs(Maze.Engine.missionGrid(plan, 9), last)) {
        const [cx, cy] = pos(id, 9);
        add("circle", { cx, cy, r: 17, fill: "none", stroke: "#00736c", "stroke-width": 2.4, "stroke-dasharray": "5 3" });
      }
    }
    drawRoute([a, ...m.route], 9, "#066b68", 5.5, "", "m-route-main");
    if (last !== a && last !== b) { const [cx, cy] = pos(last, 9); add("circle", { cx, cy, r: 8.5, fill: "#055c59", stroke: "white", "stroke-width": 2.8 }); }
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
}

/* =========================================================================
 * 1B. 2.5D 立体轴测沙盘（正方形网格高度编码代价 + 实时 Closed/Open 浮光）
 * ========================================================================= */
function drawGridIso(svg, ctx, add, n) {
  const { m, plan, activeFrame, step, onPoint } = ctx;
  const grid = Maze.Engine.missionGrid(plan, n);
  const hw = 212 / n, hh = 116 / n, ox = 225, oy = 104;
  const scaleH = c => {
    const base = c === 0 ? 22 : c === 5 ? 13 : c === 3 ? 7 : 2;
    return base * (9 / n);
  };
  const isoPos = (gx, gy, elev = 0) => {
    const u = gx, v = n - 1 - gy;
    return [ox + (u - v) * hw, oy + (u + v) * hh - elev];
  };
  const closed = activeFrame?.closed || new Set(), open = new Set(activeFrame?.open || []);
  const nextSet = new Set(step === 3 && (m.route.at(-1) ?? grid.P) !== grid.B ? Maze.Engine.nbrs(grid, m.route.at(-1) ?? grid.P) : []);
  const sideShade = { 0: ["#233741", "#16242c"], 1: ["#d6d2c3", "#bdb8a8"], 3: ["#d19c34", "#aa7a20"], 5: ["#c2644c", "#994734"] };

  add("rect", { class: "m-iso-bg", width: 450, height: 450, fill: "#e9e6da" });
  const padPts = [isoPos(-0.5, n - 0.5, -6), isoPos(n - 0.5, n - 0.5, -6), isoPos(n - 0.5, -0.5, -6), isoPos(-0.5, -0.5, -6)];
  add("polygon", { class: "m-iso-base", points: padPts.map(p => p.map(v => v.toFixed(1)).join(",")).join(" "), fill: "#c8c5b6", stroke: "#8f9894", "stroke-width": 1.2 });

  // Painter 算法：按 (u + v) 从远到近绘制立体柱块
  for (let sum = 0; sum <= 2 * (n - 1); sum++) {
    for (let u = Math.max(0, sum - (n - 1)); u <= Math.min(n - 1, sum); u++) {
      const v = sum - u, gx = u, gy = n - 1 - v, id = gy * n + gx, c = grid.costs[id], elev = scaleH(c);
      const [tx, ty] = isoPos(gx, gy, elev);
      const top = [[tx, ty - hh], [tx + hw, ty], [tx, ty + hh], [tx - hw, ty]];
      const topStr = top.map(p => p.map(z => z.toFixed(1)).join(",")).join(" ");
      if (elev > 1.2) {
        const [lCol, rCol] = sideShade[c] || sideShade[1];
        const lPts = `${(tx - hw).toFixed(1)},${ty.toFixed(1)} ${tx.toFixed(1)},${(ty + hh).toFixed(1)} ${tx.toFixed(1)},${(ty + hh + elev).toFixed(1)} ${(tx - hw).toFixed(1)},${(ty + elev).toFixed(1)}`;
        const rPts = `${(tx + hw).toFixed(1)},${ty.toFixed(1)} ${tx.toFixed(1)},${(ty + hh).toFixed(1)} ${tx.toFixed(1)},${(ty + hh + elev).toFixed(1)} ${(tx + hw).toFixed(1)},${(ty + elev).toFixed(1)}`;
        add("polygon", { class: "m-iso-l" + c, points: lPts, fill: lCol });
        add("polygon", { class: "m-iso-r" + c, points: rPts, fill: rCol });
      }
      const tile = add("polygon", { class: "m-c" + c, points: topStr, stroke: "var(--grid-line)", "stroke-width": n === 9 ? 0.85 : 0.35, "stroke-opacity": 0.45 });
      if (step === 3 && n === 9 && onPoint) { tile.style.cursor = "pointer"; tile.onclick = () => onPoint(id); }
      if (closed.has(id)) add("polygon", { class: "m-closed", points: topStr, "fill-opacity": 0.42, "stroke-width": n === 9 ? 0.9 : 0, "pointer-events": "none" });
      if (open.has(id)) add("polygon", { class: "m-open", points: topStr, "fill-opacity": 0.36, "stroke-width": n === 9 ? 2.1 : 0.9, "stroke-dasharray": n === 9 ? "4 2" : "none", "pointer-events": "none" });
      if (nextSet.has(id)) add("polygon", { points: topStr, fill: "#0c626033", stroke: "#0c6260", "stroke-width": 2.2, "stroke-dasharray": "4 2", "pointer-events": "none" });
      if (n === 9 && c > 1) add("text", { class: "m-cost" + c, x: tx, y: ty + 4, "text-anchor": "middle", "font-size": 11.5, "font-weight": 850, "stroke-width": 2.6, "paint-order": "stroke", "pointer-events": "none" }, String(c));
    }
  }

  const route = step === 3 ? [grid.P, ...m.route] : (activeFrame?.path || []);
  if (route.length >= 2) {
    const pts = route.map(id => isoPos(id % n, Math.floor(id / n), scaleH(grid.costs[id]) + 4).map(z => z.toFixed(1)).join(",")).join(" ");
    add("polyline", { class: "m-route-halo", points: pts, fill: "none", "stroke-width": n === 9 ? 8 : 5, "stroke-linecap": "round", "stroke-linejoin": "round", "pointer-events": "none" });
    add("polyline", { class: "m-route-main", points: pts, fill: "none", "stroke-width": n === 9 ? 4.8 : 3, "stroke-linecap": "round", "stroke-linejoin": "round", "pointer-events": "none" });
  }
  for (const [id, char, col] of [[grid.P, "P", "#153948"], [grid.B, "B", "#ab3b25"]]) {
    const [cx, cy] = isoPos(id % n, Math.floor(id / n), scaleH(grid.costs[id]) + 10);
    add("line", { x1: cx, y1: cy + 8, x2: cx, y2: cy + 16, stroke: "#152c3766", "stroke-width": 2.5 });
    add("circle", { cx, cy, r: 14, fill: col, stroke: "#fffef6", "stroke-width": 2.6 });
    add("text", { x: cx, y: cy + 5, "text-anchor": "middle", fill: "#fff", "font-size": 14, "font-weight": 800 }, char);
  }
}

/* =========================================================================
 * 1C. 纯粹加权拓扑图 G=(V,E,w)（剥离格子外框，露出点与带权边骨架）
 * ========================================================================= */
function drawGridGraph(svg, ctx, add, n) {
  const { m, plan, activeFrame, step, onPoint } = ctx;
  const grid = Maze.Engine.missionGrid(plan, n, step >= 4 && m.advDiag);
  const pos = id => [(id % n + 0.5) * 450 / n, 450 - (Math.floor(id / n) + 0.5) * 450 / n];
  const closed = activeFrame?.closed || new Set(), open = new Set(activeFrame?.open || []);
  const edgeCol = { 1: "var(--grid-line)", 3: "#d48d1e", 5: "#cf4b34" };

  add("rect", { class: "m-c1", width: 450, height: 450 });
  for (let u = 0; u < n * n; u++) {
    if (!grid.costs[u]) continue;
    const [x1, y1] = pos(u);
    for (const v of Maze.Engine.nbrs(grid, u)) {
      if (v < u) continue;
      const [x2, y2] = pos(v), w = Math.max(grid.costs[u], grid.costs[v]);
      add("line", { x1, y1, x2, y2, stroke: edgeCol[w] || edgeCol[1], "stroke-width": n === 9 ? (w === 5 ? 4 : w === 3 ? 2.6 : 1.4) : 0.8, opacity: w > 1 ? 0.72 : 0.35 });
    }
  }
  const route = step === 3 ? [grid.P, ...m.route] : (activeFrame?.path || []);
  if (route.length >= 2) {
    const pts = route.map(id => pos(id).map(z => z.toFixed(1)).join(",")).join(" ");
    add("polyline", { class: "m-route-halo", points: pts, fill: "none", "stroke-width": n === 9 ? 8 : 5, "stroke-linecap": "round", "stroke-linejoin": "round" });
    add("polyline", { class: "m-route-main", points: pts, fill: "none", "stroke-width": n === 9 ? 4.8 : 3, "stroke-linecap": "round", "stroke-linejoin": "round" });
  }
  const nr = n === 9 ? 11 : Math.max(2.5, 115 / n);
  for (let u = 0; u < n * n; u++) {
    const [cx, cy] = pos(u), c = grid.costs[u];
    if (!c) { if (n === 9) add("text", { x: cx, y: cy + 5, "text-anchor": "middle", fill: "var(--soft)", "font-size": 13, opacity: 0.45 }, "×"); continue; }
    const isCl = closed.has(u), isOp = open.has(u);
    const node = add("circle", { cx, cy, r: nr, class: isCl ? "m-closed" : isOp ? "m-open" : "m-c" + c, stroke: isOp ? "var(--open-stroke)" : "var(--grid-line)", "stroke-width": isOp ? 2.5 : 1.2, "fill-opacity": isCl ? 0.82 : 1 });
    if (step === 3 && n === 9 && onPoint) { node.style.cursor = "pointer"; node.onclick = () => onPoint(u); }
    if (n === 9 && c > 1) add("text", { class: "m-cost" + c, x: cx, y: cy + 4, "text-anchor": "middle", "font-size": 10.5, "font-weight": 850, "stroke-width": 2.4, "paint-order": "stroke", "pointer-events": "none" }, String(c));
  }
  for (const [id, char, col] of [[grid.P, "P", "#153948"], [grid.B, "B", "#ab3b25"]]) {
    const [cx, cy] = pos(id);
    add("circle", { cx, cy, r: 15, fill: col, stroke: "#fffef6", "stroke-width": 2.8, "pointer-events": "none" });
    add("text", { x: cx, y: cy + 5.5, "text-anchor": "middle", fill: "#fff", "font-size": 15, "font-weight": 800, "pointer-events": "none" }, char);
  }
}

/* =========================================================================
 * 2. 六边形蜂巢图渲染（群岛海图：海图蜂巢 / 3D 蜂巢棱柱 / 六邻接拓扑图）
 * ========================================================================= */
function drawHexBoard(svg, ctx, add) {
  const { m, plan, graph, activeFrame, step, view, svgNode, t, onPoint } = ctx;
  const g = graph || Maze.Engine.hexGraph(plan, 1);
  const hl = hexLayout(g.cols, g.rows);
  const closed = activeFrame?.closed || new Set(), open = new Set(activeFrame?.open || []);
  const nextSet = new Set(step === 3 && (m.route.at(-1) ?? g.P) !== g.B ? g.neighbors(m.route.at(-1) ?? g.P).map(([v]) => v) : []);

  if (step < 3) drawMissionScene(svg, "hex", { svgNode, t }, step === 2 ? m.layers : {});
  if (step === 1) {
    for (const [id, char, col] of [[g.P, "P", "#153948"], [g.B, "B", "#ab3b25"]]) {
      const [cx, cy] = hl.center(id);
      add("circle", { cx, cy, r: 16, fill: col, stroke: "#fffef6", "stroke-width": 3 });
      add("text", { x: cx, y: cy + 6, "text-anchor": "middle", fill: "#fff", "font-size": 16, "font-weight": 800 }, char);
    }
    return;
  }

  if (step >= 3 && view === "graph") {
    add("rect", { class: "m-c1", width: 450, height: 450 });
    for (let u = 0; u < g.count; u++) {
      if (!g.terrain[u]) continue;
      const [x1, y1] = hl.center(u);
      for (const [v, wt] of g.neighbors(u)) if (v > u) {
        const [x2, y2] = hl.center(v), mw = Math.max(wt, g.terrain[u]);
        add("line", { x1, y1, x2, y2, stroke: mw === 5 ? "#cf4b34" : mw === 3 ? "#d48d1e" : "var(--grid-line)", "stroke-width": g.scale === 1 ? (mw > 1 ? 3 : 1.3) : 0.7, opacity: mw > 1 ? 0.78 : 0.35 });
      }
    }
  } else if (step >= 3 && view === "iso") {
    add("rect", { class: "m-iso-bg", width: 450, height: 450, fill: "#d9e7ea" });
    const squash = 0.72, yOff = 62;
    const hCenter = id => { const [x, y] = hl.center(id); return [x, y * squash + yOff]; };
    const hexPts = (cx, cy, rad) => Array.from({ length: 6 }, (_, k) => {
      const a = (Math.PI / 180) * (60 * k - 30);
      return [cx + rad * Math.cos(a), cy + rad * Math.sin(a) * squash];
    });
    const elevOf = c => (c === 0 ? 20 : c === 5 ? 12 : c === 3 ? 6 : 2) / g.scale;
    const sideC = { 0: ["#284440", "#1a302d"], 1: ["#a6c5cc", "#84a7b0"], 3: ["#cf9b33", "#a6781f"], 5: ["#c25d46", "#96402e"] };
    for (let id = 0; id < g.count; id++) {
      const c = g.terrain[id], [cx, cy] = hCenter(id), elev = elevOf(c), pts = hexPts(cx, cy - elev, hl.r * 0.96);
      const topStr = pts.map(p => p.map(z => z.toFixed(1)).join(",")).join(" ");
      if (elev > 1.2) {
        for (const [i, col] of [[0, sideC[c][1]], [1, sideC[c][0]], [2, sideC[c][0]]]) {
          const p1 = pts[i], p2 = pts[(i + 1) % 6];
          add("polygon", { points: `${p1[0].toFixed(1)},${p1[1].toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)} ${p2[0].toFixed(1)},${(p2[1] + elev).toFixed(1)} ${p1[0].toFixed(1)},${(p1[1] + elev).toFixed(1)}`, fill: col });
        }
      }
      const poly = add("polygon", { class: "m-c" + c, points: topStr, stroke: "var(--grid-line)", "stroke-width": g.scale === 1 ? 1.1 : 0.45, "stroke-opacity": 0.45 });
      if (step === 3 && g.scale === 1 && onPoint) { poly.style.cursor = "pointer"; poly.onclick = () => onPoint(id); }
      if (closed.has(id)) add("polygon", { class: "m-closed", points: topStr, "fill-opacity": 0.42, "pointer-events": "none" });
      if (open.has(id)) add("polygon", { class: "m-open", points: topStr, "fill-opacity": 0.36, "stroke-width": g.scale === 1 ? 2.2 : 0.9, "stroke-dasharray": "4 2", "pointer-events": "none" });
      if (nextSet.has(id)) add("polygon", { points: topStr, fill: "#0c626033", stroke: "#0c6260", "stroke-width": 2.2, "stroke-dasharray": "4 2", "pointer-events": "none" });
      if (g.scale === 1 && c > 1) add("text", { class: "m-cost" + c, x: cx, y: cy - elev + 4, "text-anchor": "middle", "font-size": 12, "font-weight": 850, "stroke-width": 2.6, "paint-order": "stroke", "pointer-events": "none" }, String(c));
    }
    const route = step === 3 ? [g.P, ...m.route] : (activeFrame?.path || []);
    if (route.length >= 2) {
      const pts = route.map(id => { const [x, y] = hCenter(id); return `${x.toFixed(1)},${(y - elevOf(g.terrain[id]) - 3).toFixed(1)}`; }).join(" ");
      add("polyline", { class: "m-route-halo", points: pts, fill: "none", "stroke-width": 8, "stroke-linecap": "round", "stroke-linejoin": "round" });
      add("polyline", { class: "m-route-main", points: pts, fill: "none", "stroke-width": 4.8, "stroke-linecap": "round", "stroke-linejoin": "round" });
    }
    for (const [id, char, col] of [[g.P, "P", "#153948"], [g.B, "B", "#ab3b25"]]) {
      const [cx, cy] = hCenter(id), elev = elevOf(g.terrain[id]);
      add("circle", { cx, cy: cy - elev - 8, r: 14, fill: col, stroke: "#fffef6", "stroke-width": 2.6 });
      add("text", { x: cx, y: cy - elev - 3, "text-anchor": "middle", fill: "#fff", "font-size": 14, "font-weight": 800 }, char);
    }
    return;
  } else {
    if (step >= 3) add("rect", { class: "m-sea-bg", width: 450, height: 450, fill: "#d4e6ea" });
    for (let id = 0; id < g.count; id++) {
      const [cx, cy] = hl.center(id), c = g.terrain[id], pts = hl.points(cx, cy, hl.r * (step === 2 ? 0.94 : 0.97));
      const poly = add("polygon", { class: "m-c" + c, points: pts, "fill-opacity": step === 2 ? (c === 1 ? 0.16 : 0.80) : 1, stroke: "var(--grid-line)", "stroke-width": g.scale === 1 ? 1.2 : 0.5, "stroke-opacity": 0.42 });
      if ((step === 2 || step === 3) && g.scale === 1 && onPoint) { poly.style.cursor = "pointer"; poly.onclick = () => onPoint(id); }
      if (closed.has(id)) add("polygon", { class: "m-closed", points: pts, "fill-opacity": 0.36, "pointer-events": "none" });
      if (open.has(id)) add("polygon", { class: "m-open", points: pts, "fill-opacity": 0.30, "stroke-width": g.scale === 1 ? 2.3 : 1.0, "stroke-dasharray": g.scale === 1 ? "4 2" : "none", "pointer-events": "none" });
      if (nextSet.has(id)) add("polygon", { points: pts, fill: "#0c626026", stroke: "#0c6260", "stroke-width": 2.4, "stroke-dasharray": "4 2", "pointer-events": "none" });
      if (g.scale === 1 && c === 0) add("text", { x: cx, y: cy + 5, "text-anchor": "middle", fill: "#ffffff", "font-size": 14, "font-weight": 750, "pointer-events": "none" }, "▲");
      else if (g.scale === 1 && c > 1) add("text", { class: "m-cost" + c, x: cx - hl.r * 0.42, y: cy - hl.r * 0.25, "text-anchor": "start", "font-size": 13, "font-weight": 850, "stroke-width": 2.8, "paint-order": "stroke", "pointer-events": "none" }, String(c));
    }
  }

  const route = step === 3 ? [g.P, ...m.route] : (activeFrame?.path || []);
  if (route.length >= 2) {
    const pts = route.map(id => hl.center(id).map(z => z.toFixed(1)).join(",")).join(" ");
    add("polyline", { class: "m-route-halo", points: pts, fill: "none", "stroke-width": g.scale === 1 ? 8 : 5.5, "stroke-linecap": "round", "stroke-linejoin": "round", "pointer-events": "none" });
    add("polyline", { class: "m-route-main", points: pts, fill: "none", "stroke-width": g.scale === 1 ? 5 : 3.2, "stroke-linecap": "round", "stroke-linejoin": "round", "pointer-events": "none" });
  }
  if (step >= 3 && view === "graph") {
    const nr = g.scale === 1 ? 10 : Math.max(3, 12 / g.scale);
    for (let u = 0; u < g.count; u++) {
      if (!g.terrain[u]) continue;
      const [cx, cy] = hl.center(u), isCl = closed.has(u), isOp = open.has(u);
      const node = add("circle", { cx, cy, r: nr, class: isCl ? "m-closed" : isOp ? "m-open" : "m-c" + g.terrain[u], stroke: isOp ? "var(--open-stroke)" : "var(--grid-line)", "stroke-width": isOp ? 2.4 : 1.1 });
      if (step === 3 && g.scale === 1 && onPoint) { node.style.cursor = "pointer"; node.onclick = () => onPoint(u); }
    }
  }
  for (const [id, char, col] of [[g.P, "P", "#153948"], [g.B, "B", "#ab3b25"]]) {
    const [cx, cy] = hl.center(id);
    add("circle", { cx, cy, r: 15, fill: col, stroke: "#fffef6", "stroke-width": 2.8, "pointer-events": "none" });
    add("text", { x: cx, y: cy + 5.5, "text-anchor": "middle", fill: "#fff", "font-size": 15, "font-weight": 800, "pointer-events": "none" }, char);
  }
}

/* =========================================================================
 * 3. 不规则轨道网络图渲染（G=(V,E,w)：轨交实景 / 3D 高架网 / 纯拓扑图）
 * ========================================================================= */
function drawMetroBoard(svg, ctx, add) {
  const { m, plan, graph, activeFrame, step, view, svgNode, t, onPoint, onEdge } = ctx;
  const g = graph || Maze.Engine.metroGraph(plan, 1);
  const closed = activeFrame?.closed || new Set(), open = new Set(activeFrame?.open || []);
  const nextSet = new Set(step === 3 && (m.route.at(-1) ?? g.P) !== g.B ? g.neighbors(m.route.at(-1) ?? g.P).map(([v]) => v) : []);

  if (step === 1) {
    drawMissionScene(svg, "metro", { svgNode, t }, {});
    for (const [id, char, col] of [[g.P, "P", "#153948"], [g.B, "B", "#ab3b25"]]) {
      const nd = g.nodes[id];
      add("circle", { cx: nd.x, cy: nd.y, r: 16, fill: col, stroke: "#fffef6", "stroke-width": 3 });
      add("text", { x: nd.x, y: nd.y + 6, "text-anchor": "middle", fill: "#fff", "font-size": 16, "font-weight": 800 }, char);
    }
    return;
  }

  const isIso = step >= 3 && view === "iso", isPure = step >= 3 && view === "graph";
  const proj = nd => isIso ? [225 + (nd.x - 225) * 0.92 + (nd.y - 225) * 0.16, 232 + (nd.y - 225) * 0.68] : [nd.x, nd.y];

  if (step === 2) {
    drawMissionScene(svg, "metro", { svgNode, t }, m.layers);
    add("rect", { width: 450, height: 450, fill: "#faf7ef", opacity: 0.36 });
  } else {
    add("rect", { class: isIso ? "m-iso-bg" : "m-c1", width: 450, height: 450 });
    if (!isPure) {
      add("path", { d: "M-10 340Q120 295 210 198T460 112L460 156Q310 218 228 242T-10 386Z", fill: "#69b0b8", opacity: 0.22 });
    }
    if (isIso) {
      add("polygon", { class: "m-iso-base", points: "44,86 430,86 398,386 14,386", fill: "#d8d4c5", opacity: 0.35, stroke: "var(--grid-line)", "stroke-width": 1 });
    }
  }

  const lineCols = { old: "#c44530", exp: "#0b7b76", south: "#d18a20", cross: "#6a7b8c" };
  const lift = isIso ? 22 : 0;

  // 绘制边（步骤 ② 可点击改权/停运）
  if (step === 2) {
    Maze.Engine.METRO_EDGES.forEach(([u, v, , kind], idx) => {
      const a = g.nodes[u], b = g.nodes[v], wt = plan.weights[idx], off = !wt || plan.blocked.includes(u) || plan.blocked.includes(v);
      const col = off ? "#9aa5a8" : wt >= 5 ? "#c44530" : wt >= 3 ? "#d18a20" : "#0b7b76";
      const hit = add("line", { x1: a.x, y1: a.y, x2: b.x, y2: b.y, stroke: col, "stroke-width": off ? 2.5 : wt >= 5 ? 7 : 5, "stroke-dasharray": off ? "5 5" : "none", "stroke-linecap": "round" });
      if (onEdge) { hit.style.cursor = "pointer"; hit.onclick = () => onEdge(idx); }
      const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      const pill = add("rect", { x: mx - 13, y: my - 9, width: 26, height: 18, rx: 9, fill: off ? "#637278" : col, stroke: "#fffef8", "stroke-width": 1.4 });
      if (onEdge) { pill.style.cursor = "pointer"; pill.onclick = () => onEdge(idx); }
      add("text", { x: mx, y: my + 4, "text-anchor": "middle", fill: "#fff", "font-size": 10.5, "font-weight": 800, "pointer-events": "none" }, off ? "×" : String(wt));
    });
  } else {
    for (const [u, v, wt, kind] of g.segments) {
      const [x1, y1] = proj(g.nodes[u]), [x2, y2] = proj(g.nodes[v]);
      if (isIso) add("line", { x1, y1, x2, y2, stroke: "#14263030", "stroke-width": 4, "stroke-linecap": "round" });
      const col = isPure ? (wt >= 5 ? "#cf4b34" : wt >= 3 ? "#d48d1e" : "var(--grid-line)") : lineCols[kind];
      add("line", { x1, y1: y1 - lift, x2, y2: y2 - lift, stroke: col, "stroke-width": wt >= 5 ? 5.5 : wt >= 3 ? 4 : 3.2, opacity: isPure ? 0.78 : 0.85, "stroke-linecap": "round" });
      if (g.scale === 1) {
        const mx = (x1 + x2) / 2, my = (y1 + y2) / 2 - lift;
        add("rect", { x: mx - 11, y: my - 8, width: 22, height: 16, rx: 8, fill: wt >= 5 ? "#c23b26" : wt >= 3 ? "#c77d14" : "#0b726e", stroke: "var(--halo)", "stroke-width": 1.2 });
        add("text", { x: mx, y: my + 3.5, "text-anchor": "middle", fill: "#fff", "font-size": 10, "font-weight": 800 }, String(wt));
      }
    }
  }

  // 路线高亮
  const route = step === 3 ? [g.P, ...m.route] : (activeFrame?.path || []);
  if (route.length >= 2) {
    const pts = route.map(id => { const [x, y] = proj(g.nodes[id]); return `${x.toFixed(1)},${(y - lift).toFixed(1)}`; }).join(" ");
    add("polyline", { class: "m-route-halo", points: pts, fill: "none", "stroke-width": 10, "stroke-linecap": "round", "stroke-linejoin": "round" });
    add("polyline", { class: "m-route-main", points: pts, fill: "none", "stroke-width": 5.8, "stroke-linecap": "round", "stroke-linejoin": "round" });
  }

  // 站点节点（支持 Closed 青底 + Open 橙虚圈 + 3D 支柱 + 点击交互）
  for (const nd of g.nodes) {
    const [x, y] = proj(nd), blocked = g.blocked.has(nd.id), isCl = closed.has(nd.id), isOp = open.has(nd.id), isNx = nextSet.has(nd.id);
    if (isIso && !nd.sub) add("line", { x1: x, y1: y, x2: x, y2: y - lift, stroke: "#4c6882", "stroke-width": nd.hub ? 4.5 : 2.5, opacity: 0.65 });
    const r = nd.sub ? 4.2 : nd.hub ? 11.5 : 8.5;
    if (isOp) add("circle", { cx: x, cy: y - lift, r: r + 5, class: "m-open", "fill-opacity": 0.30, "stroke-width": 2.4, "stroke-dasharray": "4 2" });
    if (isNx) add("circle", { cx: x, cy: y - lift, r: r + 6, fill: "#0c626026", stroke: "#0c6260", "stroke-width": 2.4, "stroke-dasharray": "4 2" });
    const cEl = add("circle", {
      cx: x, cy: y - lift, r,
      class: blocked ? "m-c0" : isCl ? "m-closed" : "m-c1",
      stroke: blocked ? "#fff" : isCl ? "var(--closed-stroke)" : "var(--ink)",
      "stroke-width": nd.sub ? 1.2 : nd.hub ? 2.8 : 2
    });
    if ((step === 2 || step === 3) && !nd.sub && onPoint) { cEl.style.cursor = "pointer"; cEl.onclick = () => onPoint(nd.id); }
    if (blocked && !nd.sub) add("text", { x, y: y - lift + 5, "text-anchor": "middle", fill: "#fff", "font-size": 13, "font-weight": 800, "pointer-events": "none" }, "×");
    if (!nd.sub && nd.id !== g.P && nd.id !== g.B) {
      const [lx, ly] = metroLabelOffset(nd);
      add("text", { x: x + lx * (isIso ? 0.92 : 1), y: y - lift + ly * (isIso ? 0.85 : 1), "text-anchor": "middle", fill: "var(--ink)", "font-size": isPure ? 10.5 : 11, "font-weight": 750, stroke: "var(--halo)", "stroke-width": 3.5, "paint-order": "stroke", "pointer-events": "none" }, isPure ? `v${nd.id}` : t(nd.zh, nd.en));
    }
  }
  for (const [id, char, col] of [[g.P, "P", "#153948"], [g.B, "B", "#ab3b25"]]) {
    const [cx, cy] = proj(g.nodes[id]);
    add("circle", { cx, cy: cy - lift, r: 15, fill: col, stroke: "#fffef6", "stroke-width": 2.8, "pointer-events": "none" });
    add("text", { x: cx, y: cy - lift + 5.5, "text-anchor": "middle", fill: "#fff", "font-size": 15, "font-weight": 800, "pointer-events": "none" }, char);
  }
}

/* =========================================================================
 * 4. 现实检验 · 电子鼠
 * ========================================================================= */
let mousePauseUI = null;
const mouseCenter = id => [25 + 50 * (id % 9), 425 - 50 * Math.floor(id / 9)];

// 复用计时器确定的直段、峰速和时长。曲线折点、车身和读数共用模拟时间。
function mouseMotion(route, accel, turn, center = mouseCenter) {
  const points = [];
  let clock = 0, heading;
  const legs = route.segments.map(seg => {
    const [x, y] = center(seg.from), [u, v] = center(seg.to);
    const angle = Math.atan2(v - y, u - x) * 180 / Math.PI;
    const rotation = heading === undefined ? 0 : (angle - heading + 540) % 360 - 180;
    const delay = Math.abs(rotation) * turn / 90;
    const start = clock + delay, end = start + seg.seconds, ramp = seg.peak / accel;
    points.push([start, 0], [start + ramp, seg.peak], [Math.max(start + ramp, end - ramp), seg.peak], [end, 0]);
    clock = end;
    heading = angle;
    return { seg, x, y, u, v, angle, rotation, delay, start, end, ramp };
  });
  const [finishX, finishY] = center(route.path.at(-1));
  function at(time) {
    if (time < route.seconds) for (const { seg, x, y, u, v, angle, rotation, delay, start, end, ramp } of legs) {
      if (time >= end) continue;
      if (time < start) return { x, y, angle: angle - rotation * (start - time) / delay, speed: 0, phase: "turn" };
      const elapsed = time - start, left = end - time;
      const rising = elapsed < ramp, falling = left < ramp;
      const distance = rising ? accel * elapsed ** 2 / 2
        : falling ? seg.distance - accel * left ** 2 / 2 : seg.peak * (elapsed - ramp / 2);
      const part = distance / seg.distance;
      return { x: x + (u - x) * part, y: y + (v - y) * part, angle, speed: Math.min(seg.peak, accel * elapsed, accel * left),
        phase: time === 0 ? "ready" : rising ? "launch" : falling ? "brake" : "cruise" };
    }
    return { x: finishX, y: finishY, angle: heading ?? 0, speed: 0, phase: "done" };
  }
  return { points, at };
}

function mouseBody(fill) {
  const g = svgNode("g", { "aria-hidden": true });
  const add = (tag, attrs) => g.append(svgNode(tag, attrs));
  add("path", { d: "M-16 -9L-12 -13H9L17 -7V7L9 13H-12L-16 9Z", fill: "#071e2b", stroke: "#fff9e7", "stroke-width": 1.5 });
  add("path", { d: "M-13 -8L-10 -10H8L15 -5V5L8 10H-10L-13 8Z", fill, stroke: "#142b38" });
  for (const y of [-1, 1]) {
    add("rect", { x: -9, y: y * 12 - 3, width: 12, height: 6, rx: 1.7, fill: "#0a1924", stroke: "#c5d4d9", "stroke-width": .6 });
    add("path", { d: `M-6 ${y * 12 - 2}v4m3 -4v4m3 -4v4`, stroke: "#557487" });
    add("path", { d: `M-11 ${y * 7}h8l2 ${-y * 2}h9`, fill: "none", stroke: "#ffdb83", "stroke-width": .7 });
    add("circle", { cx: 12, cy: y * 6, r: 3.4, fill: "#cfdde0", stroke: "#071e2b" });
    add("circle", { cx: 12.5, cy: y * 6, r: 1.9, fill: "#0a2431" });
    add("circle", { cx: 13.1, cy: y * 6 - .6, r: .65, fill: "#e5ffff" });
  }
  add("rect", { x: -11, y: -5, width: 9, height: 10, rx: 1, fill: "#0e2936", stroke: "#def6f3", "stroke-width": .7 });
  add("path", { d: "M-9 -3v6m2.5 -6v6M-4 -3v6", stroke: "#6b94a3", "stroke-width": 1.2 });
  add("path", { d: "M1 -3.5L6 0L1 3.5", stroke: "#fff", "stroke-width": 2, fill: "none", "stroke-linecap": "round" });
  add("rect", { x: 14, y: -2.6, width: 4, height: 5.2, rx: 1, fill: "#ffe18a", stroke: "#193745", "stroke-width": .8 });
  return g;
}

function mouseCircuit(svg, plan, classic) {
  svg.append(svgNode("rect", { width: 450, height: 450, fill: "#132f40" }));
  for (let id = 0; id < 81; id++) {
    const [x, y] = mouseCenter(id), track = plan.terrain[id] !== 0;
    if (classic && !track && x > 50 && x < 400 && y < 300) continue;
    svg.append(svgNode("rect", { x: x - 24, y: y - 24, width: 48, height: 48, rx: 4,
      fill: track ? "#edeedf" : "#1c3e4d", stroke: track ? "#fffff4" : "#2a5261" }));
    if (!track) svg.append(svgNode("path", { d: `M${x - 4} ${y}h8m-4 -4v8`, stroke: "#3b6170" }));
  }
  if (classic) {
    const bus = "M0 370H59L80 391H134 M0 380H55L76 401H108L124 417H177 M0 390H47L76 419H96L112 435H190";
    for (const transform of ["", "translate(450 0) scale(-1 1)"]) {
      const traces = svgNode("g", { transform, stroke: "#507b81", fill: "none", "stroke-width": 1.6 });
      traces.append(svgNode("path", { d: bus }));
      for (const [cx, cy] of [[134, 391], [177, 417], [190, 435]]) traces.append(svgNode("circle", { cx, cy, r: 3.2, fill: "#e1b674", stroke: "#122f3e" }));
      svg.append(traces);
    }
  }
}

function mouseContestBoard(svg, { size, goals, walls }, center) {
  const side = size * 50;
  svg.setAttribute("viewBox", `-12 -12 ${side + 24} ${side + 24}`);
  svg.setAttribute("class", "mouse-contest");
  svg.append(svgNode("rect", { x: -12, y: -12, width: side + 24, height: side + 24, fill: "#143443" }));
  for (const id of goals) {
    const [x, y] = center(id);
    svg.append(svgNode("rect", { x: x - 25, y: y - 25, width: 50, height: 50, fill: "#e5b24e" }),
      svgNode("path", { d: `M${x - 20} ${y - 20}h40v40h-40Z`, fill: "none", stroke: "#805821", "stroke-width": 2, "stroke-dasharray": "5 5" }));
  }
  // 各内墙只描一次。赛图行号自上而下，方向与课堂草图的纵轴相反。
  const edges = [], posts = [];
  for (let id = 0; id < walls.length; id++) {
    const x = id % size * 50, y = Math.floor(id / size) * 50, w = walls[id];
    if (w & 1) edges.push(`M${x} ${y}h50`);
    if (w & 8) edges.push(`M${x} ${y}v50`);
    if (x + 50 === side && w & 2) edges.push(`M${side} ${y}v50`);
    if (y + 50 === side && w & 4) edges.push(`M${x} ${side}h50`);
    posts.push(`M${x - 2} ${y}h4`);
  }
  svg.append(svgNode("path", { d: posts.join(""), stroke: "#688490", "stroke-width": 4 }),
    svgNode("path", { d: edges.join(""), fill: "none", stroke: "#edf0de", "stroke-width": size === 32 ? 6 : 5, "stroke-linecap": "square" }));
}

// 经典赛道中央没有通路，可嵌入仪表。学生画的地图保留全部 81 格。
function mouseDashboard(host, classic, names, colors, routes, motions, total) {
  const dash = svgNode("svg", { viewBox: "0 0 340 238", role: "img", "aria-label": t("两车的速度与时间", "Both speeds over time") });
  if (classic) {
    for (const [k, value] of Object.entries({ x: 55, y: 56, width: 340, height: 238 })) dash.setAttribute(k, value);
  } else dash.setAttribute("class", "mouse-scope");
  host.replaceChildren(dash);
  const add = (parent, tag, attrs, text) => { const el = svgNode(tag, attrs, text); parent.append(el); return el; };
  add(dash, "rect", { width: 340, height: 238, fill: "#102d3c", stroke: "#3e6570", rx: 10 });
  const grid = add(dash, "g", { fill: "#edf5ef", "text-anchor": "middle" });
  const live = add(dash, "g", { fill: "#edf5ef", "font-weight": 600 });
  add(grid, "path", { d: "M170 22V216", stroke: "#63808a", "stroke-dasharray": "4 6" });
  const peak = Math.max(...routes.flatMap(r => r.segments.map(s => s.peak)));
  const axis = Math.ceil(total * 2) / 2;
  const x = sec => 43 + sec * 281 / axis;
  const phases = { ready: t("待发", "Ready"), launch: t("加速", "Speeding up"), brake: t("刹车", "Braking"),
    turn: t("转向", "Turning"), cruise: t("匀速", "Cruising"), done: t("到达", "Arrived") };
  // 初次发车只追踪已跑过的区间。揭晓后保留整条曲线供复盘。
  const clip = add(live, "clipPath", { id: "mouseElapsed" });
  const mask = add(clip, "rect", { x: 0, y: 0, width: 0, height: 238 });
  const plots = routes.map((route, i) => {
    const cx = 86 + i * 168, tint = i ? "#72e0cd" : "#ffac87";
    const body = mouseBody(colors[i]);
    body.setAttribute("transform", `translate(${cx} 112) rotate(-90) scale(3.2)`);
    grid.append(body);
    add(grid, "text", { x: cx, y: 36, fill: tint, "font-size": 23, "font-weight": 700 }, names[i]);
    add(grid, "path", { d: `M${cx - 42} 181h84`, stroke: tint, "stroke-width": 4, "stroke-dasharray": i ? "8 5" : "none" });
    add(grid, "text", { x: cx, y: 214, "font-size": 18, "font-weight": 600 },
      route.steps + t(" 格 · ", " steps · ") + route.turns + t(" 弯", " turns"));
    const base = 96 + i * 110, y = v => base - 49 * v / peak;
    const icon = mouseBody(colors[i]);
    icon.setAttribute("transform", `translate(28 ${base - 72})`);
    live.append(icon);
    add(live, "text", { x: 52, y: base - 66, fill: tint, "font-size": classic ? 17 : 15 }, names[i]);
    const value = add(live, "text", { x: 213, y: base - 66, "font-size": 18, "text-anchor": "end" });
    const phase = add(live, "text", { x: 325, y: base - 66, "font-size": 16, "text-anchor": "end", fill: tint });
    for (const v of [0, peak]) {
      add(live, "path", { d: `M43 ${y(v)}H324`, stroke: "#597781", "stroke-width": 1 });
      add(live, "text", { x: 35, y: y(v) + 5, "text-anchor": "end", "font-size": 13, fill: "#d5e2e7" }, +v.toFixed(2));
    }
    const pen = Math.max(1, Math.min(3.5, (x(route.seconds) - x(0)) / (3 * route.segments.length)));
    add(live, "polyline", { "clip-path": "url(#mouseElapsed)", points: motions[i].points.map(([time, v]) => [x(time), y(v)]).join(" "),
      fill: "none", stroke: tint, "stroke-width": pen, "stroke-linejoin": "round", "stroke-linecap": "round" });
    const dot = add(live, "circle", { r: 5, fill: tint, stroke: "#082632", "stroke-width": 1.5 });
    return { y, dot, value, phase };
  });
  for (let j = 0; j <= 4; j++) {
    const sec = j * axis / 4;
    const px = x(sec);
    add(live, "path", { d: `M${px} 47v49 M${px} 157v49`, stroke: "#b4d1d7", opacity: .35, "stroke-dasharray": "2 4" });
    if (j % 2 === 0) add(live, "text", { x: px, y: 229, "font-size": 15, fill: "#d5e2e7",
      "text-anchor": j === 0 ? "start" : j === 4 ? "end" : "middle" }, sec + " s");
  }
  const cursor = add(live, "path", { stroke: "#fff1c2", "stroke-width": 1.7 });
  return (time, states, revealed) => {
    const started = revealed || time > 0;
    grid.setAttribute("display", started ? "none" : "inline");
    live.setAttribute("display", started ? "inline" : "none");
    if (!started) return "";
    const px = x(time);
    mask.setAttribute("width", revealed ? 340 : px);
    cursor.setAttribute("d", `M${px} 43v57 M${px} 153v57`);
    return plots.map(({ y, dot, value, phase }, i) => {
      const { speed, phase: key } = states[i];
      dot.setAttribute("cx", px);
      dot.setAttribute("cy", y(speed));
      value.textContent = speed.toFixed(2) + " m/s";
      phase.textContent = phases[key];
      return names[i] + " " + value.textContent + " " + phase.textContent;
    }).join(" · ");
  };
}

function renderReality({ group, button, table, prompt }) {
  const m = mission, isGrid = !["hex", "metro"].includes(m.key);
  const contest = MouseContests.ids.includes(m.track);
  const classic = !contest && (m.track === "classic" || !isGrid);
  const plan = contest ? MouseContests.get(m.track) : classic ? Engine.mousePlan() : effectivePlan(m);
  const center = contest ? id => [25 + 50 * (id % plan.size), 25 + 50 * Math.floor(id / plan.size)] : mouseCenter;
  const pitch = contest ? plan.pitch : .18;
  const original = classic || contest ? null : Engine.search(Engine.missionGrid(plan, 9), { algo: m.algo, h: m.advH, w: m.advW });
  const names = contest ? [t("最少格", "BFS path"), t("最短用时", "Fastest")]
    : classic ? [t("近路", "Shortcut"), t("外圈", "Outer")] : [missionAlgos[m.algo], t("按用时重算", "Fastest")];
  const colors = ["#be4228", "#006961"];
  const config = { ...(m.mouseConfig ?? { ...mouseSettings, turn: m.turn }) };
  const tools = $("missionTools"), result = $("missionResult"), legend = $("missionLegend");
  const make = (parent, tag, label) => {
    const el = document.createElement(tag);
    if (label !== undefined) el.textContent = label;
    parent.append(el);
    return el;
  };
  $("missionTabs").hidden = $("missionSteps").hidden = $("missionViewBar").hidden = true;
  $("missionPhoto").hidden = $("missionCells").hidden = true;
  $("missionTitle").textContent = t("现实检验 · 电子鼠", "Reality check · Robot mouse");
  document.title = $("missionTitle").textContent + " · OCC";
  $("missionBack").textContent = t("返回规模对比", "Back to scale");
  prompt(
    contest ? t("真实赛图上，走最少的格子就能最快到达吗？", "Does the shortest path win on a competition maze?")
      : classic ? t("10 格转 4 次，20 格转 2 次，谁先到？", "10 steps and 4 turns, or 20 and 2?")
      : t("把刚才的地图铺成赛道，原路线还最快吗？", "Will the same route win on a uniform floor?"),
    contest ? t("全图已知，四向行驶，每弯刹停，在任一金色格中心停稳。红车取 BFS 找到的一条最短路，同长路线可能有不同弯数。模型计时不含探路。",
      "Known maze, four directions. Stop at each turn and at the center of any gold cell. Red follows one BFS shortest path. Tied paths can differ in turns. Model times exclude exploration.")
      : classic ? t("两车从静止起步，每到转角先刹停。先猜谁赢，再只改每弯耗时复赛。", "Both start from rest and stop to turn. Predict a winner, then change only the turn time.")
      : t("9×9 四方向。红车按原路况用 " + names[0] + " 选路，青车按用时选路。两车都在同种地板上跑。", "9×9, four directions. Red uses " + names[0] + " on the original terrain. Teal minimizes time. Both race on the same floor.")
  );
  const row = group(tools, "row no-print");
  function track(key) { m.track = key; m.timed = false; renderMission(); }
  button(row, t("真实赛图", "Competition mazes"), () => track(contest ? m.track : MouseContests.ids[0]), contest);
  button(row, t("经典赛道（默认）", "Test track (default)"), () => track("classic"), classic);
  const scout = make(row, "a", t("未知迷宫 ↗", "Blind maze ↗"));
  scout.href = "scout.html?track=" + (contest ? m.track : MouseContests.ids[0]) + t("", "&lang=en");
  scout.target = "_blank";
  scout.rel = "noopener";
  if (isGrid) button(row, t("拓展 · 原图复赛", "Ext · My route"), () => track("own"), !classic && !contest);
  const svg = svgNode("svg", { viewBox: "0 0 450 450", role: "img", "aria-label": t("电子鼠赛道", "Robot track") });
  let layer = -1, paths;
  if (contest) {
    const choice = make(tools, "select");
    choice.id = "mouseContest";
    choice.className = "no-print";
    choice.setAttribute("aria-label", t("选择比赛", "Choose competition maze"));
    for (const key of MouseContests.ids) {
      const event = MouseContests.get(key);
      make(choice, "option", `${event.size}×${event.size} · ${t(...event.title)}`).value = key;
    }
    choice.value = m.track;
    choice.onchange = () => { track(choice.value); $("mouseContest")?.focus?.(); };
    svg.setAttribute("aria-label", t(...plan.title) + " · " + plan.size + "×" + plan.size);
    mouseContestBoard(svg, plan, center);
    const views = group(tools, "row mouse-views no-print");
    const modes = [t("双线对照", "Both routes"), t("只看最少格", "Fewest steps only"), t("只看最短用时", "Fastest only"), t("只看迷宫", "Maze only")];
    const switches = modes.map((label, i) => button(views, label, () => {
      layer = i - 1;
      switches.forEach((el, j) => el.setAttribute("aria-pressed", String(i === j)));
      paths.forEach((path, j) => path.setAttribute("display", layer < 0 || j === layer ? "inline" : "none"));
      seek(elapsed);
    }, i === 0));
    const zoom = button(views, t("放大赛图", "Enlarge"), () => {
      const enlarged = svg.dataset.zoom !== "true";
      svg.dataset.zoom = String(enlarged);
      zoom.setAttribute("aria-pressed", String(enlarged));
      zoom.textContent = enlarged ? t("适应窗口", "Fit maze") : t("放大赛图", "Enlarge");
      if (enlarged) {
        const box = $("missionDrawing");
        const point = motions[layer === 1 ? 1 : 0].at(elapsed);
        const side = 50 * plan.size + 24;
        box.scrollTo?.((point.x + 12) * box.scrollWidth / side - box.clientWidth / 2,
          (point.y + 12) * box.scrollHeight / side - box.clientHeight / 2);
      }
    }, false);
  } else mouseCircuit(svg, plan, classic);
  $("missionDrawing").replaceChildren(svg);
  if (original && !original.found) {
    legend.textContent = t("9×9 · 四方向", "9×9 · Four directions");
    result.textContent = t("当前图没有通路。请切回经典赛道，或回草图打开缺口。", "No path. Use the test track or open a gap.");
    $("paperState").textContent = result.textContent;
    return;
  }
  make(tools, "style", `
    #missionTools #mouseContest{width:100%;min-width:0;max-width:100%;font:inherit;font-size:14px;font-weight:650;color:var(--ink);background:var(--surface);border-radius:7px;padding:7px;border:1px solid var(--edge)}
    #missionTools #mouseContest:focus-visible{outline:3px solid var(--teal);outline-offset:2px}
    #missionTools:has(#mouseContest){grid-template-columns:minmax(0,1fr)}
    #missionTools .mouse-views{gap:5px}
    #missionTools .mouse-views button{padding:4px 7px}
    @media screen{
      #missionLab .mission-layout figure:has(.mouse-contest){max-width:min(100%,74vh)}
      #missionDrawing:has(.mouse-contest[data-zoom=true]){overflow:auto;overscroll-behavior:contain}
      #missionDrawing .mouse-contest[data-zoom=true]{width:200%;display:block}
    }
    @media screen and (max-height:920px){
      #missionTools:has(#mouseContest) .mouse-scope{width:min(100%,315px)}
    }
    #missionTools .mouse-scope{display:block;width:min(100%,365px);margin:auto;border-radius:9px}
    #missionTools .mouse-play{display:flex;align-items:center;gap:7px;font-variant-numeric:tabular-nums}
    #missionTools .mouse-play span{min-width:6ch;text-align:right;white-space:nowrap}
    #missionTools .mouse-play input{flex:1;width:0}
    #missionTools .mouse-tune label{display:grid;grid-template-columns:minmax(6em,auto) minmax(48px,1fr) 6em;gap:8px;align-items:center;padding:2px 0}
    #missionTools .mouse-tune output{text-align:right;font-variant-numeric:tabular-nums}
    #missionTools :is(.mouse-play,.mouse-tune) input{accent-color:var(--teal);height:28px;width:100%;margin:0;min-width:0}
    #missionTools :is(.mouse-play,.mouse-tune) input:focus-visible{outline:3px solid var(--teal);outline-offset:2px}
    #missionTools .mouse-tune p{color:var(--soft)}
    @media(max-width:480px), print{
      #missionTools:has(.mouse-play) .map-table :is(td,th){padding:4px;font-size:12px;overflow-wrap:anywhere}
    }`);
  const lanes = svgNode("g", {}), cars = svgNode("g", {});
  const panel = classic ? svgNode("g", {}) : group(tools, "mouse-plot");
  if (classic) svg.append(panel);
  svg.append(lanes, cars);
  const controls = group(tools, "row no-print");
  const presets = [0.30, 0.10].map(turn => button(controls, turn.toFixed(2) + t(" 秒 / 弯", " s / turn"), () => {
    m.turn = config.turn = turn;
    refresh(false);
  }));
  const run = button(controls, "", () => play());
  run.className = "primary";
  const reveal = button(controls, t("看用时", "Show times"), () => { stopMouseRace(); seek(total); run.focus?.(); });
  const playback = group(tools, "mouse-play no-print");
  const rates = contest ? [.25, 8] : [.25];
  const rateButtons = rates.map(value => button(playback, value === .25 ? t("慢放 ¼×", "Slow ¼×") : t("快放 8×", "Fast 8×"), () => {
    rate = rate === value ? 1 : value;
    rateButtons.forEach((el, i) => el.setAttribute("aria-pressed", String(rate === rates[i])));
  }, false));
  const scrub = make(playback, "input");
  scrub.type = "range"; scrub.min = 0; scrub.step = 1;
  scrub.setAttribute("aria-label", t("拖动复盘，方向键微调时间", "Scrub race time with the arrow keys"));
  scrub.oninput = () => { stopMouseRace(); seek(total * Number(scrub.value) / Number(scrub.max)); };
  const stamp = make(playback, "span");
  const rows = [[], []];
  const add = table([t("路线", "Route"), t("格数", "Steps"), t("弯数", "Turns"), t("直行 / 秒", "Drive (s)"), t("总计 / 秒", "Total (s)")]);
  rows.forEach((cells, i) => add([names[i], ...Array.from({ length: 4 }, () => cell => cells.push(cell))]));
  const tune = make(tools, "details");
  tune.className = "adv-box mouse-tune";
  tune.open = Boolean(m.mouseConfig);
  make(tune, "summary", t("调试两车 · 动力、抓地与转向", "Tune both robots · Drive, grip and turns"));
  const settings = [
    ["mass", t("质量", "Mass"), 40, 200, 1, "g", 0],
    ["force", t("驱动力", "Drive force"), 0.1, 1, 0.01, "N", 2],
    ["grip", t("抓地上限", "Grip limit"), 1, 16, 0.1, "m/s²", 1],
    ["speed", t("限速", "Speed cap"), 0.4, 4, 0.1, "m/s", 1],
    ["turn", t("每弯耗时", "90° turn"), 0, 0.6, 0.01, "s", 2]
  ];
  const sliders = settings.map(([key, label, min, max, step, unit, decimals]) => {
    const line = make(tune, "label");
    make(line, "span", label);
    const input = make(line, "input"), output = make(line, "output");
    Object.assign(input, { type: "range", min, max, step });
    input.dataset.mouse = key;
    input.setAttribute("aria-label", label + " (" + unit + ")");
    input.oninput = () => {
      config[key] = Number(input.value);
      if (key === "turn" && [0.1, 0.3].includes(config.turn)) m.turn = config.turn;
      refresh(m.timed);
    };
    return () => {
      input.value = config[key];
      output.textContent = config[key].toFixed(decimals) + " " + unit;
      input.setAttribute("aria-valuetext", output.textContent);
      return label + " " + output.textContent;
    };
  });
  const model = make(tune, "p");
  button(group(tune), t("恢复默认参数", "Reset tuning"), () => {
    m.turn = .30;
    Object.assign(config, mouseSettings, { turn: m.turn });
    refresh(false);
  });

  let rate = 1, elapsed = 0, total, routes, motions, robots, dashboard, printConfig;
  function refresh(showTimes) {
    stopMouseRace();
    m.timed = showTimes;
    if (settings.every(([key]) => config[key] === (key === "turn" ? m.turn : mouseSettings[key]))) delete m.mouseConfig;
    else m.mouseConfig = { ...config };
    presets.forEach((el, i) => el.setAttribute("aria-pressed", String(config.turn === [0.30, 0.10][i])));
    const { accel, shortest, outer, fastest } = Engine.mouseRace(plan, config);
    routes = classic ? [shortest, outer] : [contest ? shortest : Engine.mouseTiming(original.path, config), fastest];
    total = Math.max(...routes.map(r => r.seconds));
    scrub.max = Math.ceil(total * 100);
    const turnText = config.turn.toFixed(2);
    const cm = Math.round(pitch * 100);
    legend.textContent = (contest ? t(...plan.title) + " · " + t(...plan.source) + "　" : "") +
      t("红实线 · ", "Solid red · ") + names[0] + t("　青虚线 · ", "　Dashed teal · ") + names[1] +
      t(`　每格 ${cm} 厘米，每弯 ${turnText} 秒`, `　${cm} cm cells, ${turnText} s/turn`);
    const drive = config.force * 1000 / config.mass;
    const limit = drive > config.grip ? t("受抓地限制", "grip limited") : drive < config.grip ? t("受动力限制", "force limited") : t("两者相等", "limits equal");
    const distance = config.speed ** 2 / accel;
    const cells = Math.ceil(distance / pitch - 1e-10);
    model.textContent = t("加速和刹车取相同的加速度大小。", "Acceleration and braking have the same magnitude. ") +
      "a = min(F/m, " + t("抓地上限", "grip limit") + ") = " + accel.toFixed(2) + " m/s² · " + limit +
      t("。从静止起步，达到限速再刹停，直道至少要 " + cells + " 格。", ". From rest, reaching the cap and stopping takes at least " + cells + (cells === 1 ? " cell." : " cells."));
    printConfig = (contest ? $("missionBrief").textContent + "\n" : "") + sliders.map(update => update()).join(" · ") + "\n" + model.textContent;
    lanes.replaceChildren();
    cars.replaceChildren();
    paths = routes.map((r, i) => {
      const line = svgNode("g", { display: layer < 0 || layer === i ? "inline" : "none" });
      lanes.append(line);
      const color = contest ? (i ? "#52efce" : "#ff8165") : colors[i];
      line.append(svgNode("polyline", { points: r.path.map(center).join(" "), fill: "none", stroke: color,
        "stroke-width": contest ? (i ? 8 : 13) : (i ? 5.5 : 9), "stroke-dasharray": i ? (contest ? "13 14" : "9 7") : "none", "stroke-linecap": "round", "stroke-linejoin": "round" }));
      for (const seg of r.segments.slice(1)) {
        const [cx, cy] = center(seg.from);
        line.append(svgNode("circle", { cx, cy, r: i ? 5 : 8, fill: contest ? "#143443" : "#fff5d6", stroke: color, "stroke-width": 3 }));
      }
      if (contest) {
        const [cx, cy] = center(r.path.at(-1));
        line.append(svgNode("circle", { cx, cy, r: i ? 7 : 12, fill: color, stroke: "#143443", "stroke-width": 3 }));
      }
      return line;
    });
    const pins = contest ? [[plan.start, "P"]] : [[routes[0].path[0], "P"], [routes[0].path.at(-1), "B"]];
    for (const [id, label] of pins) {
      const [cx, cy] = center(id);
      lanes.append(svgNode("circle", { cx, cy, r: 15, fill: "#132f39", stroke: "white", "stroke-width": 2.4 }),
        svgNode("text", { x: cx, y: cy + 6, fill: "white", "font-weight": 800, "text-anchor": "middle" }, label));
    }
    robots = colors.map(fill => {
      const car = mouseBody(fill);
      cars.append(car);
      return car;
    });
    motions = routes.map(route => mouseMotion(route, accel, config.turn, center));
    dashboard = mouseDashboard(panel, classic, names, colors, routes, motions, total);
    describe();
    seek(showTimes ? total : 0);
  }

  function describe() {
    const [red, teal] = routes, delta = red.seconds - teal.seconds;
    reveal.hidden = Boolean(m.timed);
    routes.forEach((r, i) => {
      const values = [r.steps, r.turns, m.timed ? r.straight.toFixed(3) : "—", m.timed ? r.seconds.toFixed(3) : "—"];
      rows[i].forEach((cell, j) => { cell.textContent = String(values[j]); });
    });
    let text = t("先预测谁先到，再同时发车。拖动时间条，找出停车转向时的速度。", "Predict a winner and race both. Scrub to a turn. What happens to speed?");
    if (m.timed) {
      text = Math.abs(delta) < .0005 ? t("按毫秒计时，两车几乎同时到达。", "A tie to within half a millisecond.")
        : names[delta > 0 ? 1 : 0] + t("快了 ", " wins by ") + Math.abs(delta).toFixed(3) + t(" 秒。", " seconds.");
      if (classic) {
        const extra = teal.straight - red.straight, fewer = red.turns - teal.turns;
        const threshold = extra / fewer, saved = (fewer * config.turn).toFixed(3);
        const gap = Math.abs(extra).toFixed(3);
        text += extra >= 0 ? t(`外圈直行多用 ${gap} 秒，少转 ${fewer} 弯省下 ${saved} 秒。`,
          ` The outer route spends ${gap} s more driving but saves ${saved} s with ${fewer} fewer turns.`)
          : t(`外圈直行已快 ${gap} 秒，还少转 ${fewer} 弯。`, ` The outer route already saves ${gap} s driving and has ${fewer} fewer turns.`);
        if (threshold >= 0 && threshold <= .6) {
          const cut = threshold.toFixed(4);
          text += "\n" + t(`每弯临界值 ≈ ${gap} ÷ ${fewer} ≈ ${cut} 秒。超过它，路更长的外圈先到。`,
            `Break-even ≈ ${gap} ÷ ${fewer} ≈ ${cut} s per turn. Above it, the longer route wins.`);
        } else text += "\n" + (threshold > .6
          ? t(`临界值约为每弯 ${threshold.toFixed(4)} 秒，超过可调上限 0.60 秒。试着提高限速。`,
            `Break-even is about ${threshold.toFixed(4)} s per turn, above the 0.60 s limit. Try raising the speed cap.`)
          : t("转弯不耗时，车也得刹停再起步。", "Even with instant turns, both robots must stop and restart."));
      } else if (contest) {
        const diff = teal.steps - red.steps, saved = red.turns - teal.turns;
        if (red.path.join() === teal.path.join()) {
          text += t("两车走了同一条路。换一张赛图或调整每弯耗时，再试一次。", " Both chose the same route. Try another maze or change turn time.");
        } else {
          text += t(`青车${diff ? "多走 " + diff + " 格" : "格数相同"}，${saved > 0 ? "少转 " + saved + " 弯" : saved < 0 ? "多转 " + -saved + " 弯" : "弯数相同"}。对照曲线，哪条路能连续加速更久？`,
            ` Teal takes ${diff} extra steps and ${Math.abs(saved)} ${saved >= 0 ? "fewer" : "more"} turns. Which route allows longer acceleration?`);
        }
      } else if (red.path.join() === teal.path.join()) {
        text += t("两车走了同一条路。试着在草图里加一处慢区，看看哪辆车会换路。", " Both chose the same path. Add slow terrain to the sketch. Which robot reroutes?");
      } else {
        text += t("比较直行用时与弯数。若在慢区也要限速，结论还会一样吗？", " Compare drive times and turns. Would speed limits on slow terrain change the outcome?");
      }
    }
    result.textContent = text;
    const evidence = m.timed ? routes.map((r, i) => names[i] + " · " + r.straight.toFixed(3) + " + " + r.turning.toFixed(3) + " ≈ " + r.seconds.toFixed(3) + " s") : [];
    $("paperState").textContent = [$("missionTitle").textContent, legend.textContent, printConfig, ...evidence, text, m.note].join("\n");
  }

  function playLabel() {
    const label = mouseFrame !== null ? t("暂停", "Pause") : elapsed > 0 && elapsed < total
      ? t("继续", "Resume") : m.timed ? t("再跑一次", "Replay") : t("同时发车", "Race both");
    if (run.textContent !== label) run.textContent = label;
  }
  function seek(time) {
    elapsed = Math.max(0, Math.min(time, total));
    if (elapsed >= total && !m.timed) { m.timed = true; describe(); }
    const states = motions.map(motion => motion.at(elapsed));
    const [r, b] = states;
    // 车位接近时将车壳并排缩小，计时、朝向和曲线仍取各自的中心轨迹。
    const separation = Math.hypot(r.x - b.x, r.y - b.y);
    const overlap = layer < 0 ? Math.max(0, 1 - separation / 38) : 0;
    states.forEach(({ x, y, angle }, i) => {
      const shift = (i ? 11 : -11) * overlap;
      const dx = Math.abs(r.x - b.x) < Math.abs(r.y - b.y) ? shift : 0;
      robots[i].setAttribute("display", (layer < 0 || layer === i) && elapsed > 0 && elapsed < total ? "inline" : "none");
      robots[i].setAttribute("transform", `translate(${x + dx} ${y + (dx ? 0 : shift)}) rotate(${angle}) scale(${1 - overlap * .4})`);
    });
    const readout = dashboard(elapsed, states, m.timed);
    stamp.textContent = elapsed.toFixed(2) + " s";
    scrub.value = Math.round(elapsed / total * Number(scrub.max));
    scrub.setAttribute("aria-valuetext", stamp.textContent + " " + readout);
    playLabel();
  }
  function play() {
    if (mouseFrame !== null) { stopMouseRace(); return; }
    if (elapsed >= total) seek(0);
    let previous = performance.now();
    const tick = now => {
      const next = elapsed + Math.max(0, now - previous) * rate / 1000;
      previous = now;
      if (next >= total) stopMouseRace();
      else mouseFrame = requestAnimationFrame(tick);
      seek(next);
    };
    mousePauseUI = () => { mousePauseUI = null; playLabel(); };
    mouseFrame = requestAnimationFrame(tick);
    playLabel();
  }
  refresh(m.timed);
}
