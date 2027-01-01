/**
 * [INPUT]: 依赖 maze-engine.js 的 Maze.Engine、mission-scenes.js 的 hexLayout 与 drawMissionScene，以及外部 DOM/状态辅助
 * [OUTPUT]: 对外提供 drawMissionBoard(svg, ctx)（支持方格/六边形/不规则轨网 × 绘景图/3D沙盘/拓扑图）与 renderReality(...)
 * [POS]: 单元一独立实践课（mission.html）的艺术化多视角与异构图渲染核心
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
"use strict";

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
 * 4. 现实检验 · 电子鼠赛道渲染与实时发车动画（默认直接进入「经典赛道」）
 * ========================================================================= */
function renderReality({ group, button, table, prompt }) {
  const m = mission, isGrid = !["hex", "metro"].includes(m.key);
  const classic = m.track === "classic" || !isGrid, config = { ...mouseSettings, turn: m.turn };
  const plan = classic ? Engine.mousePlan() : effectivePlan(m);
  const race = Engine.mouseRace(plan, config);
  const original = classic ? null : Engine.search(Engine.missionGrid(plan, 9), {algo: m.algo, h: m.advH, w: m.advW});
  const red = classic ? race.shortest : race.fastest && original?.found && Engine.mouseTiming(original.path, config);
  const teal = classic ? race.outer : race.fastest;
  const a = classic ? t("近路", "Shortcut") : missionAlgos[m.algo], b = classic ? t("外圈", "Outer") : t("按用时重算", "Fastest");

  $("missionTabs").hidden = true;
  $("missionSteps").hidden = true;
  if ($("missionViewBar")) $("missionViewBar").hidden = true;
  const row = group();
  button(row, t("经典赛道（默认）", "Test track (default)"), () => { m.track = "classic"; m.timed = false; renderMission(); }, classic);
  if (isGrid) button(row, t("拓展 · 原图复赛", "Ext · My route"), () => { m.track = "own"; m.timed = false; renderMission(); }, !classic);
  $("missionTitle").textContent = t("现实检验 · 电子鼠", "Reality check · Robot mouse");
  document.title = $("missionTitle").textContent + " · OCC";
  $("missionBack").textContent = t("返回规模对比", "Back to scale");
  prompt(
    classic ? t("10 格转 4 次，20 格转 2 次，谁先到？", "10 steps and 4 turns, or 20 and 2?")
      : t("拓展：去掉路况只看转弯，刚才选的路线还最快吗？", "Extension: ignoring traffic, is your route still fastest?"),
    classic ? t("两条固定路线。小车要加速，拐弯前要刹停。只改每弯耗时，再比一次。", "Two fixed routes. The robot accelerates and brakes to turn. Change only turn time.")
      : t("回到 9×9 四方向。红线按原路况用 " + a + " 重新选路，青线按用时选路。两车在同种地板上计时。", "Use four directions on the 9×9 board. Red replans with " + a + " on the original terrain, teal minimizes time. Both race on the same floor.")
  );
  $("missionLegend").textContent = t("红 · ", "Red · ") + a + t("　青 · ", "　Teal · ") + b +
    t("　每格 18 厘米，转角刹停，每弯 " + m.turn.toFixed(2) + " 秒", "　18 cm cells, stop at corners, " + m.turn.toFixed(2) + " s/turn");
  $("missionPhoto").hidden = $("missionCells").hidden = true;

  const svg = svgNode("svg", { viewBox: "0 0 450 450", role: "img", "aria-label": t("电子鼠赛道", "Robot track") });
  const center = id => [25 + 50 * (id % 9), 425 - 50 * Math.floor(id / 9)];
  svg.append(svgNode("rect", { width: 450, height: 450, fill: "#132c37" }));
  for (let id = 0; id < 81; id++) {
    const [cx, cy] = center(id);
    svg.append(svgNode("rect", { x: cx - 23.5, y: cy - 23.5, width: 47, height: 47, rx: 5, fill: plan.terrain[id] ? "#f5f1e4" : "#224656", stroke: plan.terrain[id] ? "#dfd8c5" : "#2d5a6d", "stroke-width": 1 }));
  }
  $("missionDrawing").replaceChildren(svg);
  const result = $("missionResult");
  if (!teal || !red) {
    result.textContent = t("当前图没有通路。请切回经典赛道，或回草图打开缺口。", "No path. Use the test track or open a gap.");
    $("paperState").textContent = result.textContent;
    return;
  }
  const colors = ["#c24828", "#036b65"], routes = [red, teal];
  routes.forEach((r, i) => svg.append(svgNode("polyline", { points: r.path.map(center).join(" "), fill: "none", stroke: colors[i], "stroke-width": i ? 6 : 11, "stroke-dasharray": i ? "9 7" : "none", "stroke-linecap": "round", "stroke-linejoin": "round" })));
  for (const [id, label] of [[red.path[0], "P"], [red.path.at(-1), "B"]]) {
    const [cx, cy] = center(id);
    svg.append(svgNode("circle", { cx, cy, r: 16, fill: "#132f39", stroke: "white", "stroke-width": 2.4 }),
      svgNode("text", { x: cx, y: cy + 6, fill: "white", "font-weight": 800, "text-anchor": "middle" }, label));
  }
  const controls = group();
  for (const turn of [0.30, 0.10]) button(controls, turn.toFixed(2) + t(" 秒 / 弯", " s / turn"), () => { m.turn = turn; m.timed = false; renderMission(); }, m.turn === turn);
  const run = button(controls, m.timed ? t("再跑一次", "Replay") : t("同时发车", "Race both"), () => runRace());
  run.className = "primary";
  const reveal = button(controls, t("看用时", "Show times"), () => { m.timed = true; renderMission(); });
  reveal.hidden = Boolean(m.timed);

  const add = table([t("路线", "Route"), t("格数", "Steps"), t("弯数", "Turns"), t("直行 / 秒", "Drive (s)"), t("总计 / 秒", "Total (s)")]);
  routes.forEach((r, i) => add([i ? b : a, r.steps, r.turns, m.timed ? r.straight.toFixed(3) : "—", m.timed ? r.seconds.toFixed(3) : "—"]));
  const delta = red.seconds - teal.seconds;
  const fact = Math.abs(delta) < 0.0005 ? t("两条路线同时到达。", "A tie.")
    : (delta > 0 ? b : a) + t("快了 ", " wins by ") + Math.abs(delta).toFixed(3) + t(" 秒。", " seconds.");
  const end = t("收束追问：若近路泥泞难行、远路平坦宽阔，还需知道什么才能比出快慢？",
    "Closing question: if the shortcut is muddy and the longer road is paved, what else must you know?");
  result.textContent = m.timed ? fact + "\n" + end : t("先预测谁先到，再同时发车。哪条路要反复刹车？", "Predict the winner, then race both. Which route brakes more?");
  $("paperState").textContent = [$("missionTitle").textContent, $("missionLegend").textContent, result.textContent, m.note].join("\n");

  const cars = colors.map(fill => {
    const g = svgNode("g", { visibility: "hidden" });
    g.append(svgNode("rect", { x: -13, y: -10, width: 26, height: 20, rx: 5, fill, stroke: "white", "stroke-width": 2 }),
      svgNode("path", { d: "M-2 -6L8 0L-2 6Z", fill: "white" }));
    svg.append(g); return g;
  });
  function place(car, route, time) {
    let angle;
    for (const seg of route.segments) {
      const [x1, y1] = center(seg.from), [u, v] = center(seg.to), dir = Math.atan2(v - y1, u - x1) * 180 / Math.PI;
      if (angle !== undefined && m.turn) {
        const rotation = (dir - angle + 540) % 360 - 180;
        if (time < m.turn) { car.setAttribute("transform", `translate(${x1} ${y1}) rotate(${angle + rotation * time / m.turn})`); return; }
        time -= m.turn;
      }
      angle = dir;
      if (time <= seg.seconds) {
        const coast = seg.peak / race.accel, left = seg.seconds - time;
        const d = time < coast ? race.accel * time * time / 2 : left < coast ? seg.distance - race.accel * left * left / 2 : seg.peak * (time - coast / 2);
        const part = d / seg.distance;
        car.setAttribute("transform", `translate(${x1 + (u - x1) * part} ${y1 + (v - y1) * part}) rotate(${dir})`);
        return;
      }
      time -= seg.seconds;
    }
    car.setAttribute("visibility", "hidden");
  }
  function runRace() {
    if (mouseFrame !== null) {
      stopMouseRace();
      cars.forEach(car => car.setAttribute("visibility", "hidden"));
      run.textContent = t("同时发车", "Race both"); return;
    }
    const start = performance.now();
    run.textContent = t("停止", "Stop");
    cars.forEach(car => car.setAttribute("visibility", "visible"));
    const tick = now => {
      const time = Math.max(0, (now - start) / 1000);
      cars.forEach((car, i) => place(car, routes[i], time));
      if (time < Math.max(red.seconds, teal.seconds)) mouseFrame = requestAnimationFrame(tick);
      else { mouseFrame = null; m.timed = true; renderMission(); }
    };
    mouseFrame = requestAnimationFrame(tick);
  }
}
