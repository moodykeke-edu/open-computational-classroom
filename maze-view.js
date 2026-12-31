/**
 * [INPUT]: 依赖 maze-engine.js 的 Maze.Engine 与 maze-ui.js 提供的状态与 DOM 辅助函数
 * [OUTPUT]: 对外提供 diagram / renderIsoBoard / renderEngineBoard / renderSceneSVG / renderStageFlow
 * [POS]: 单元一第 01–02 课（maze-lab.html）的纯视图与四视角 SVG 渲染层
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
"use strict";

/* =========================================================================
 * 1. 经典 5×5 渲染器（第 02 课与经典 L1）
 * ========================================================================= */
function diagram(id, frame = null, show = false, shade = false) {
  const svg = svgNode("svg", { viewBox: "0 0 340 340", "aria-hidden": "true" });
  const line = (i, j, color, width = 1.3, dash = "") => {
    const [x1, y1] = at(i), [x2, y2] = at(j);
    svg.append(svgNode("line", { x1, y1, x2, y2, stroke: color, "stroke-width": width, "stroke-dasharray": dash || "none" }));
  };
  const textAt = (cx, cy, text, fill = "#506061", size = 13, weight = 500) =>
    svg.append(svgNode("text", { x: cx, y: cy, "text-anchor": "middle", "dominant-baseline": "central", "font-size": size, "font-weight": weight, "font-family": "system-ui, sans-serif", fill }, text));
  const circle = (i, r, fill, stroke = "none", width = 1) => {
    const [cx, cy] = at(i);
    svg.append(svgNode("circle", { cx, cy, r, fill, stroke, "stroke-width": width }));
  };
  const route = (points, color, width, dotted) => {
    if (points.length < 2) return;
    svg.append(svgNode("polyline", { points: points.map(i => at(i).join(",")).join(" "), fill: "none", stroke: color, "stroke-width": width, "stroke-linejoin": "round", "stroke-linecap": "round", "stroke-dasharray": dotted ? "6 7" : "none" }));
  };
  for (let i = 0; i < 5; i++) { textAt(at(i)[0], 319, i); textAt(13, at(i * 5)[1], i); }
  textAt(321, 319, "x"); textAt(13, 12, "y");
  const tint = { A: "#d2eae3", B: "#f7d8c8", tie: "#f5e8b6", none: "#d9dcda" };
  for (const i of ids) {
    if (show && shade && !walls.has(i)) {
      const [cx, cy] = at(i);
      svg.append(svgNode("rect", { x: cx - 29, y: cy - 29, width: 58, height: 58, rx: 4, fill: tint[results.colors[i]] }));
    }
    for (const j of [i + 5, x(i) < 4 ? i + 1 : 25]) {
      if (j >= 25) continue;
      const blocked = walls.has(i) || walls.has(j);
      line(i, j, blocked ? "#c8c7ba" : "#a2b5ad", blocked ? 1 : 1.4, blocked ? "3 5" : "");
    }
  }
  if (!frame && lab.l1Ball) {
    const defs = svgNode("defs", {}), clip = svgNode("clipPath", { id: "occClassicClip" });
    clip.append(svgNode("rect", { x: 25, y: 8, width: 300, height: 300, rx: 6 }));
    defs.append(clip); svg.append(defs);
    const grp = svgNode("g", { "clip-path": "url(#occClassicClip)" }), [px, py] = at(P);
    const drawRing = (radius, bold) => {
      const R = radius * 60;
      const attrs = bold ? { fill: "#0c626014", stroke: "#0c6260", "stroke-width": 2.2, "stroke-dasharray": "6 4" }
        : { fill: "none", stroke: "#0c626066", "stroke-width": 1.4, "stroke-dasharray": "4 4" };
      if (state.map === "line") grp.append(svgNode("circle", { cx: px, cy: py, r: R, ...attrs }));
      else grp.append(svgNode("polygon", { points: [[px, py - R], [px + R, py], [px, py + R], [px - R, py]].map(p => p.join(",")).join(" "), ...attrs }));
    };
    if (show) { const r = Math.min(results.a, results.b); if (Number.isFinite(r) && r > 0) drawRing(r, true); }
    else for (const r of [1, 2, 3, 4]) drawRing(r, false);
    svg.append(grp);
  }
  if (frame) route(frame.path, "#ad3723", 4, false);
  else if (show) { route(results.aPath, "#056869", 6, false); route(results.bPath, "#ad3723", 4, true); }
  else if (state.map === "line") { line(P, A, "#056869", 2); line(P, B, "#ad3723", 2, "5 6"); }
  for (const i of ids) {
    const [cx, cy] = at(i);
    if (walls.has(i)) {
      svg.append(svgNode("rect", { x: cx - 21, y: cy - 21, width: 42, height: 42, rx: 5, fill: "#33474e" }));
      svg.append(svgNode("path", { d: "M" + (cx - 8) + " " + (cy - 8) + "l16 16m-16 0l16 -16", stroke: "#fffef8", "stroke-width": 2.4, fill: "none" }));
      continue;
    }
    const depth = frame?.depth.get(i);
    if (frame?.front.includes(i)) circle(i, 22, "none", "#b17818", 3);
    if (labels[i]) {
      if (i === B) svg.append(svgNode("rect", { x: cx - 14, y: cy - 14, width: 28, height: 28, rx: 4, fill: "#ad3723", transform: "rotate(45 " + cx + " " + cy + ")" }));
      else circle(i, 17, i === A ? "#056869" : "#152c37");
      textAt(cx, cy, labels[i], "white", 17, 700);
    } else if (depth !== undefined) {
      circle(i, 13, "#e0efea", "#056869", 1.5);
      textAt(cx, cy, depth, "#152c37", 15, 700);
    } else circle(i, 4, "#fffef8", "#3a5c61", 1.8);
    if (frame && frame.path.at(-1) === i) circle(i, 25, "none", "#ad3723", 2);
  }
  const desc = [t("起点", "Start") + " P " + coord(P) + " · A " + coord(A) + " · B " + coord(B)];
  if (walls.size) desc.push(t("禁行点 ", "Blocked points ") + [...walls].map(coord).join(" "));
  if (frame) {
    desc.push($(id === "breadth" ? "bMetric" : "dMetric").textContent);
    if (frame.path.length) desc.push(t("当前路径 ", "Current path ") + frame.path.map(coord).join(" → "));
  } else if (show) {
    desc.push("A " + $("va").textContent + " " + results.aPath.map(coord).join(" → "));
    desc.push("B " + $("vb").textContent + " " + results.bPath.map(coord).join(" → "));
  }
  $(id).setAttribute("role", "img");
  $(id).setAttribute("aria-label", desc.join(". "));
  $(id).replaceChildren(svg);
}

/* =========================================================================
 * 2. 四视角渲染器（导航 / 沙盘 / 3D 等轴地形 / 数学图）与 5 步实景图
 * ========================================================================= */
function renderIsoBoard(grid, opts) {
  const n = grid.size, tw = 152 / n, th = tw * 0.54, hWall = Math.min(34, th * 2.1), topY = 172 - (n - 1) * th + hWall * 0.32;
  const elev = c => c === 0 ? hWall : th * 0.46;
  const centerOf = i => { const u = Engine.gx(n, i), v = n - 1 - Engine.gy(n, i); return [170 + (u - v) * tw, topY + (u + v) * th]; };
  const topPt = i => { const [ix, iy] = centerOf(i); return [ix, iy - elev(grid.costs[i])]; };
  const svg = svgNode("svg", { viewBox: "0 0 340 340", "aria-hidden": "true" });
  const addText = (cx, cy, str, fill = "#4c5f68", size = 10, weight = 700, halo = false) => svg.append(svgNode("text", {
    x: cx, y: cy, "text-anchor": "middle", "dominant-baseline": "central", "font-size": size, "font-weight": weight,
    "font-family": "system-ui, sans-serif", "pointer-events": "none", fill, ...(halo ? { stroke: "#fffdf7", "stroke-width": 2.8, "paint-order": "stroke" } : {})
  }, str));
  svg.append(svgNode("rect", { x: 6, y: 6, width: 328, height: 328, rx: 10, fill: "#f5f3ea" }));
  const tint = { A: "#bce3d8", B: "#f5cbb7", tie: "#f3e2a6", none: "#d4d8d6" };
  const maxWave = opts.wave ? Math.max(1, ...[...opts.wave.values()].filter(Number.isFinite)) : 1;
  const cutSet = new Set(opts.cuts || []);

  for (let sum = 0; sum <= 2 * (n - 1); sum++) {
    for (let u = Math.max(0, sum - (n - 1)); u <= Math.min(n - 1, sum); u++) {
      const v = sum - u, cy = n - 1 - v, i = cy * n + u, c = grid.costs[i];
      const [ix, iy] = centerOf(i), h = elev(c), baseDrop = th * 0.65;
      let topFill = c === 0 ? "#415964" : "#eef1e6", leftFill = c === 0 ? "#2a3c45" : "#cdd4c4", rightFill = c === 0 ? "#1d2b32" : "#b2bba9";
      if (c > 0 && opts.voronoi) topFill = tint[opts.voronoi[i]] || topFill;
      if (c > 0 && opts.wave?.has(i)) topFill = "hsl(176 42% " + (92 - Math.round(Math.min(1, opts.wave.get(i) / maxWave) * 25)) + "%)";
      const ty = iy - h, by = iy + baseDrop;
      const N = [ix, ty - th], E = [ix + tw, ty], S = [ix, ty + th], W = [ix - tw, ty], bE = [ix + tw, by], bS = [ix, by + th], bW = [ix - tw, by];
      const gTile = svgNode("g", { "data-iso-cell": i });
      gTile.append(svgNode("polygon", { points: [W, S, bS, bW].map(p => p.join(",")).join(" "), fill: leftFill, stroke: "#50606133", "stroke-width": 0.5 }));
      gTile.append(svgNode("polygon", { points: [S, E, bE, bS].map(p => p.join(",")).join(" "), fill: rightFill, stroke: "#50606133", "stroke-width": 0.5 }));
      gTile.append(svgNode("polygon", { points: [N, E, S, W].map(p => p.join(",")).join(" "), fill: topFill, stroke: "#50606155", "stroke-width": 0.65 }));
      if (c > 0 && opts.parity && (u + cy) % 2 === 1) {
        gTile.append(svgNode("polygon", { points: [N, E, S, W].map(p => p.join(",")).join(" "), fill: "rgba(21,44,55,0.16)" }));
        gTile.append(svgNode("circle", { cx: ix, cy: ty - th * 0.42, r: Math.max(1.5, tw * 0.1), fill: "#152c37" }));
      }
      if (c === 0 && n <= 9) {
        const r = tw * 0.26;
        gTile.append(svgNode("path", { d: "M" + (ix - r) + " " + (ty - r * 0.5) + "L" + (ix + r) + " " + (ty + r * 0.5) + "M" + (ix - r) + " " + (ty + r * 0.5) + "L" + (ix + r) + " " + (ty - r * 0.5), stroke: "#e6eff2", "stroke-width": 1.5, fill: "none" }));
      }
      bindCell(gTile, i);
      svg.append(gTile);
    }
  }
  if (opts.metricBall) {
    const [px, py] = topPt(grid.P);
    const drawIsoRing = (r, bold) => {
      const pts = [], steps = opts.metricBall.kind === "L2" ? 36 : 4;
      for (let k = 0; k < steps; k++) {
        let dx, dy;
        if (opts.metricBall.kind === "L2") { const a = k / steps * Math.PI * 2; dx = Math.cos(a) * r; dy = Math.sin(a) * r; }
        else if (opts.metricBall.kind === "L1") [dx, dy] = [[r, 0], [0, r], [-r, 0], [0, -r]][k];
        else[dx, dy] = [[r, r], [r, -r], [-r, -r], [-r, r]][k];
        pts.push([px + (dx + dy) * tw, py + (dx - dy) * th].join(","));
      }
      svg.append(svgNode("polygon", { points: pts.join(" "), fill: bold ? "#0c626018" : "none", stroke: bold ? "#0c6260" : "#0c626066", "stroke-width": bold ? 2 : 1.3, "stroke-dasharray": bold ? "6 4" : "3 4", "pointer-events": "none" }));
    };
    if (opts.metricBall.ref) for (const r of [1, 2, 3, 4]) drawIsoRing(r, false);
    else if (Number.isFinite(opts.metricBall.r) && opts.metricBall.r > 0) drawIsoRing(opts.metricBall.r, true);
  }
  for (const p of opts.paths || []) {
    if (!p.pts || p.pts.length < 2) continue;
    svg.append(svgNode("polyline", { points: p.pts.map(i => topPt(i).join(",")).join(" "), fill: "none", stroke: p.color, "stroke-width": Math.max(2.6, p.w * 0.85), "stroke-linejoin": "round", "stroke-linecap": "round", "stroke-dasharray": p.dash || "none", "pointer-events": "none" }));
  }
  for (let i = 0; i < n * n; i++) {
    if (grid.costs[i] === 0) continue;
    const [ix, iy] = topPt(i);
    if (cutSet.has(i)) {
      const s = Math.max(5.5, Math.min(10, tw * 0.36));
      svg.append(svgNode("rect", { x: ix - s, y: iy - s - 3, width: 2 * s, height: 2 * s, rx: 2, fill: "#f6c84c", stroke: "#8c5200", "stroke-width": 1.8, transform: "rotate(45 " + ix + " " + (iy - 3) + ")", "pointer-events": "none" }));
      addText(ix, iy - 3, "G", "#152c37", n > 9 ? 8 : 10, 800);
    } else if (opts.wave?.has(i) && !isStation(grid, i, true) && n <= 9) {
      const val = opts.wave.get(i);
      if (Number.isFinite(val)) addText(ix, iy, val, "#152c37", n > 5 ? 8.5 : 10.5, 700, true);
    }
  }
  const pinR = Math.max(7.5, Math.min(13, tw * 0.48));
  const drawPin = (node, char, bg, diamond = false) => {
    const [ix, iy] = topPt(node), py = iy - pinR * 0.95;
    svg.append(svgNode("line", { x1: ix, y1: iy, x2: ix, y2: py, stroke: bg, "stroke-width": 2.2, "pointer-events": "none" }));
    if (diamond) {
      const s = pinR * 0.84;
      svg.append(svgNode("rect", { x: ix - s, y: py - s, width: 2 * s, height: 2 * s, rx: 2.5, fill: bg, stroke: "#fff", "stroke-width": 1.4, transform: "rotate(45 " + ix + " " + py + ")", "pointer-events": "none" }));
    } else svg.append(svgNode("circle", { cx: ix, cy: py, r: pinR, fill: bg, stroke: "#fff", "stroke-width": 1.5, "pointer-events": "none" }));
    addText(ix, py, char, "#ffffff", Math.max(9, pinR * 0.95), 800);
  };
  drawPin(grid.A, "A", "#056869", false);
  drawPin(grid.B, "B", "#b23b24", true);
  drawPin(grid.P, "P", "#152c37", false);
  addText(270, 316, t("x 轴 ↘", "x ↘"), "#506061", 11, 600);
  addText(66, 68, t("y 轴 ↗", "y ↗"), "#506061", 11, 600);
  $("map").setAttribute("role", "img");
  $("map").setAttribute("aria-label", opts.aria || t("3D 等轴地形沙盘", "3D isometric terrain"));
  $("map").replaceChildren(svg);
}

function renderEngineBoard(grid, opts) {
  if (lab.view === "iso3d") { $("cells").hidden = true; return renderIsoBoard(grid, opts); }
  $("cells").hidden = false;
  const n = grid.size, padL = 34, padT = 16, inner = 290, cell = inner / n;
  const pos = i => [padL + (Engine.gx(n, i) + 0.5) * cell, padT + (n - 1 - Engine.gy(n, i) + 0.5) * cell];
  const svg = svgNode("svg", { viewBox: "0 0 340 340", "aria-hidden": "true" });
  const defs = svgNode("defs", {}), clip = svgNode("clipPath", { id: "occGridClip" });
  clip.append(svgNode("rect", { x: padL, y: padT, width: inner, height: inner, rx: 4 }));
  defs.append(clip); svg.append(defs);
  const addText = (cx, cy, str, fill = "#4c5f68", size = 11, weight = 600, halo = false) => svg.append(svgNode("text", {
    x: cx, y: cy, "text-anchor": "middle", "dominant-baseline": "central", "font-size": size, "font-weight": weight,
    "font-family": "system-ui, sans-serif", fill, ...(halo ? { stroke: "#fffdf7", "stroke-width": 3, "paint-order": "stroke" } : {})
  }, str));
  const axisStep = n > 9 ? 2 : 1;
  for (let k = 0; k < n; k += axisStep) {
    addText(padL + (k + 0.5) * cell, 326, k, "#506061", n > 9 ? 10 : 11.5, 500);
    addText(16, padT + (n - 1 - k + 0.5) * cell, k, "#506061", n > 9 ? 10 : 11.5, 500);
  }
  addText(328, 326, "x", "#506061", 11, 600); addText(16, 8, "y", "#506061", 11, 600);
  const tint = { A: "#cdeae2", B: "#f7d7c7", tie: "#f5e7b2", none: "#dcdfdd" };
  const maxWave = opts.wave ? Math.max(1, ...[...opts.wave.values()].filter(Number.isFinite)) : 1;
  const isGraph = lab.view === "graph", isGame = lab.view === "game";

  if (isGraph) {
    svg.append(svgNode("rect", { x: padL, y: padT, width: inner, height: inner, rx: 6, fill: "#fcfbf7", stroke: "#d4dad6", "stroke-width": 1 }));
    for (let i = 0; i < n * n; i++) {
      if (grid.costs[i] === 0) continue;
      const [cx, cy] = pos(i);
      if (opts.voronoi) svg.append(svgNode("rect", { x: cx - cell / 2 + 1, y: cy - cell / 2 + 1, width: cell - 2, height: cell - 2, rx: 3, fill: tint[opts.voronoi[i]] || "#fff", opacity: 0.65 }));
      if (opts.parity && (Engine.gx(n, i) + Engine.gy(n, i)) % 2 === 1) svg.append(svgNode("rect", { x: cx - cell / 2 + 1, y: cy - cell / 2 + 1, width: cell - 2, height: cell - 2, rx: 3, fill: "rgba(21,44,55,0.12)" }));
    }
    for (let i = 0; i < n * n; i++) {
      if (grid.costs[i] === 0) continue;
      const [x1, y1] = pos(i);
      for (const j of Engine.nbrs(grid, i)) {
        if (j <= i) continue;
        const [x2, y2] = pos(j);
        const isDiag = Engine.gx(n, i) !== Engine.gx(n, j) && Engine.gy(n, i) !== Engine.gy(n, j);
        svg.append(svgNode("line", { x1, y1, x2, y2, stroke: isDiag ? "#9eb4b8" : "#b2c2bc", "stroke-width": isDiag ? 0.9 : 1.2, "stroke-dasharray": isDiag ? "2 3" : "none" }));
      }
    }
    for (let i = 0; i < n * n; i++) {
      if (grid.costs[i] !== 0) continue;
      const [cx, cy] = pos(i), r = Math.max(3, cell * 0.16);
      svg.append(svgNode("path", { d: "M" + (cx - r) + " " + (cy - r) + "l" + (2 * r) + " " + (2 * r) + "m" + (-2 * r) + " 0l" + (2 * r) + " " + (-2 * r), stroke: "#9aa9ae", "stroke-width": 1.5, fill: "none" }));
    }
  } else {
    for (let i = 0; i < n * n; i++) {
      const [cx, cy] = pos(i), x0 = cx - cell / 2, y0 = cy - cell / 2, c = grid.costs[i];
      let fill = c === 0 ? (isGame ? "#33414a" : "#2f424a") : (isGame ? "#e9f2df" : "#f8f7f2");
      if (c > 0 && opts.voronoi) fill = tint[opts.voronoi[i]] || fill;
      if (c > 0 && opts.wave?.has(i)) fill = "hsl(176 40% " + (94 - Math.round(Math.min(1, opts.wave.get(i) / maxWave) * 24)) + "%)";
      svg.append(svgNode("rect", { x: x0 + 0.6, y: y0 + 0.6, width: cell - 1.2, height: cell - 1.2, rx: n > 9 ? 2.5 : 4, fill, stroke: isGame ? "#b8c7ad" : "#cdd4ce", "stroke-width": 0.85 }));
      if (c > 0 && opts.parity && (Engine.gx(n, i) + Engine.gy(n, i)) % 2 === 1) {
        svg.append(svgNode("rect", { x: x0 + 1, y: y0 + 1, width: cell - 2, height: cell - 2, rx: n > 9 ? 2 : 3.5, fill: "rgba(21,44,55,0.14)" }));
        svg.append(svgNode("circle", { cx: x0 + cell - Math.max(4, cell * 0.14), cy: y0 + Math.max(4, cell * 0.14), r: Math.max(1.8, cell * 0.055), fill: "#152c37" }));
      }
      if (c === 0) {
        const r = cell * 0.24;
        if (isGame) svg.append(svgNode("rect", { x: x0 + 3, y: y0 + 3, width: cell - 6, height: cell - 6, rx: 2, fill: "none", stroke: "#627783", "stroke-width": 1 }));
        else svg.append(svgNode("line", { x1: x0 + 3, y1: y0 + cell - 3, x2: x0 + cell - 3, y2: y0 + 3, stroke: "#f0a54a66", "stroke-width": Math.max(2, cell * 0.09) }));
        svg.append(svgNode("path", { d: "M" + (cx - r) + " " + (cy - r) + "l" + (2 * r) + " " + (2 * r) + "m" + (-2 * r) + " 0l" + (2 * r) + " " + (-2 * r), stroke: "#eef4f6", "stroke-width": n > 9 ? 1.6 : 2.2, fill: "none" }));
      }
    }
  }
  if (opts.metricBall) {
    const [px, py] = pos(grid.P), grp = svgNode("g", { "clip-path": "url(#occGridClip)" });
    const drawBall = (radius, bold) => {
      const R = radius * cell;
      const attrs = bold ? { fill: "#0c626014", stroke: "#0c6260", "stroke-width": 2.2, "stroke-dasharray": "6 4" }
        : { fill: "none", stroke: "#0c626066", "stroke-width": 1.4, "stroke-dasharray": "4 4" };
      if (opts.metricBall.kind === "L2") grp.append(svgNode("circle", { cx: px, cy: py, r: R, ...attrs }));
      else if (opts.metricBall.kind === "L1") grp.append(svgNode("polygon", { points: [[px, py - R], [px + R, py], [px, py + R], [px - R, py]].map(p => p.join(",")).join(" "), ...attrs }));
      else grp.append(svgNode("rect", { x: px - R, y: py - R, width: 2 * R, height: 2 * R, ...attrs }));
    };
    if (opts.metricBall.ref) for (const r of [1, 2, 3, 4]) drawBall(r, false);
    else if (Number.isFinite(opts.metricBall.r) && opts.metricBall.r > 0) drawBall(opts.metricBall.r, true);
    svg.append(grp);
  }
  for (const p of opts.paths || []) {
    if (!p.pts || p.pts.length < 2) continue;
    svg.append(svgNode("polyline", { points: p.pts.map(i => pos(i).join(",")).join(" "), fill: "none", stroke: p.color, "stroke-width": p.w, "stroke-linejoin": "round", "stroke-linecap": "round", "stroke-dasharray": p.dash || "none" }));
  }
  const cutSet = new Set(opts.cuts || []), trailIdx = new Map();
  if (opts.trail) opts.trail.forEach((node, step) => { if (step > 0) trailIdx.set(node, step); });
  for (let i = 0; i < n * n; i++) {
    if (grid.costs[i] === 0) continue;
    const [cx, cy] = pos(i);
    if (opts.nextRings?.has(i)) svg.append(svgNode("circle", { cx, cy, r: cell * 0.42, fill: "#0c626018", stroke: "#0c6260", "stroke-width": 2, "stroke-dasharray": "4 3" }));
    if (isGraph && !isStation(grid, i, true) && !cutSet.has(i)) {
      const vr = Math.max(4.5, Math.min(11, cell * 0.26));
      svg.append(svgNode("circle", { cx, cy, r: vr, fill: "#ffffff", stroke: "#36585e", "stroke-width": 1.4 }));
      if (opts.wave?.has(i)) addText(cx, cy, opts.wave.get(i), "#152c37", n > 9 ? 7.5 : 10, 700);
      continue;
    }
    if (cutSet.has(i)) {
      const s = Math.min(13, cell * 0.27);
      svg.append(svgNode("rect", { x: cx - s, y: cy - s, width: 2 * s, height: 2 * s, rx: 3, fill: "#f6c84c", stroke: "#8c5200", "stroke-width": 2, transform: "rotate(45 " + cx + " " + cy + ")" }));
      addText(cx, cy, "G", "#152c37", n > 9 ? 9.5 : 11.5, 800);
      continue;
    }
    if (trailIdx.has(i) && !isStation(grid, i, true)) {
      const br = Math.max(8, Math.min(12, cell * 0.28));
      svg.append(svgNode("circle", { cx, cy, r: br, fill: "#0c6260", stroke: "#fffdf7", "stroke-width": 1.8 }));
      addText(cx, cy, trailIdx.get(i), "#ffffff", n > 9 ? 8.5 : 11, 800);
    } else if (opts.wave?.has(i) && !isStation(grid, i, true)) {
      const val = opts.wave.get(i);
      if (Number.isFinite(val)) addText(cx, cy, val, "#152c37", n > 9 ? 8.5 : 11.5, 700, true);
    }
    if (opts.current === i && !isStation(grid, i, true)) svg.append(svgNode("circle", { cx, cy, r: cell * 0.44, fill: "none", stroke: "#b23b24", "stroke-width": 2.2 }));
  }
  const rSt = Math.max(8.5, Math.min(16, cell * 0.38)), fSt = Math.max(10, Math.min(15, cell * 0.44));
  const drawStation = (node, char, bg, diamond = false) => {
    const [cx, cy] = pos(node);
    if (diamond) {
      const s = rSt * 0.86;
      svg.append(svgNode("rect", { x: cx - s, y: cy - s, width: 2 * s, height: 2 * s, rx: 3, fill: bg, transform: "rotate(45 " + cx + " " + cy + ")" }));
    } else svg.append(svgNode("circle", { cx, cy, r: rSt, fill: bg }));
    addText(cx, cy, char, "#ffffff", fSt, 800);
  };
  drawStation(grid.A, "A", "#056869", false);
  drawStation(grid.B, "B", "#b23b24", true);
  drawStation(grid.P, "P", "#152c37", false);
  $("map").setAttribute("role", "img");
  $("map").setAttribute("aria-label", opts.aria || t("网格实验地图", "Grid lab map"));
  $("map").replaceChildren(svg);
}

function renderSceneSVG(tier, mode) {
  const g = tierBaseGrid(tier), n = g.size, padL = 34, padT = 16, inner = 290, cell = inner / n;
  const pos = i => [padL + (Engine.gx(n, i) + 0.5) * cell, padT + (n - 1 - Engine.gy(n, i) + 0.5) * cell];
  const svg = svgNode("svg", { viewBox: "0 0 340 340", "aria-hidden": "true" });
  const addT = (cx, cy, str, fill, size = 11, weight = 700, halo = false) => svg.append(svgNode("text", {
    x: cx, y: cy, "text-anchor": "middle", "dominant-baseline": "central", "font-size": size, "font-weight": weight,
    "font-family": "system-ui, sans-serif", fill, ...(halo ? { stroke: "#fffdf7", "stroke-width": 3, "paint-order": "stroke" } : {})
  }, str));
  svg.append(svgNode("rect", { x: 0, y: 0, width: 340, height: 340, rx: 8, fill: mode === "scene" ? "#e5ead7" : "#fbf9f2" }));
  const env = svgNode("g", { opacity: mode === "scene" ? 1 : mode === "sketch" ? 0.16 : 0.1 });
  for (let bx = 0; bx < 4; bx++) {
    for (let by = 0; by < 4; by++) {
      const [x0, y0] = pos(by * 5 + bx), [x1, y1] = pos((by + 1) * 5 + bx + 1);
      const rx = x0 + 11, ry = y1 + 11, rw = (x1 - x0) - 22, rh = (y0 - y1) - 22, isPark = (bx + by) % 3 === 1;
      env.append(svgNode("rect", { x: rx, y: ry, width: rw, height: rh, rx: 5, fill: isPark ? "#b6d8a6" : "#d9d4c4", stroke: "#95a58f", "stroke-width": 1 }));
      if (isPark) {
        if (bx === 2 && by === 2) env.append(svgNode("ellipse", { cx: rx + rw * 0.5, cy: ry + rh * 0.54, rx: rw * 0.28, ry: rh * 0.2, fill: "#72b4ba", stroke: "#deefe5", "stroke-width": 1.2 }));
        env.append(svgNode("circle", { cx: rx + rw * 0.34, cy: ry + rh * 0.42, r: 7, fill: "#52895b" }));
        env.append(svgNode("circle", { cx: rx + rw * 0.32, cy: ry + rh * 0.39, r: 4.5, fill: "#83b874" }));
        env.append(svgNode("circle", { cx: rx + rw * 0.68, cy: ry + rh * 0.62, r: 6, fill: "#487c52" }));
        env.append(svgNode("circle", { cx: rx + rw * 0.58, cy: ry + rh * 0.28, r: 5, fill: "#76ad6e" }));
      } else {
        const roof = (bx + by) % 2 === 0 ? "#c69274" : "#7796a4";
        const side = (bx + by) % 2 === 0 ? "#9b6d53" : "#567482";
        env.append(svgNode("rect", { x: rx + 6, y: ry + 7, width: rw - 10, height: rh - 12, rx: 3, fill: "#2e414c2e" }));
        env.append(svgNode("rect", { x: rx + 3, y: ry + 6, width: rw - 10, height: rh - 12, rx: 3, fill: side }));
        env.append(svgNode("rect", { x: rx + 3, y: ry + 3.5, width: rw - 10, height: rh - 12, rx: 2.5, fill: roof, stroke: "#fffdf5", "stroke-width": 0.9 }));
        env.append(svgNode("line", { x1: rx + 8, y1: ry + rh * 0.44, x2: rx + rw - 12, y2: ry + rh * 0.44, stroke: "#fff6e388", "stroke-width": 1.3 }));
      }
    }
  }
  for (let k = 0; k < 5; k++) {
    const [xA, yA] = pos(k), [xB, yB] = pos(20 + k), [hA, hy] = pos(k * 5), [hB] = pos(k * 5 + 4);
    env.append(svgNode("line", { x1: xA, y1: yB - 8, x2: xA, y2: yA + 8, stroke: "#edeae0", "stroke-width": 16, "stroke-linecap": "round" }));
    env.append(svgNode("line", { x1: xA, y1: yB, x2: xA, y2: yA, stroke: "#b8b4a6", "stroke-width": 1.2, "stroke-dasharray": "4 5" }));
    env.append(svgNode("line", { x1: hA - 8, y1: hy, x2: hB + 8, y2: hy, stroke: "#edeae0", "stroke-width": 16, "stroke-linecap": "round" }));
    env.append(svgNode("line", { x1: hA, y1: hy, x2: hB, y2: hy, stroke: "#b8b4a6", "stroke-width": 1.2, "stroke-dasharray": "4 5" }));
  }
  if (tier === 1) {
    const [px, py] = pos(g.P), [bx, by] = pos(g.B), [ax, ay] = pos(g.A);
    env.append(svgNode("line", { x1: px, y1: py, x2: ax, y2: ay, stroke: "#0c6260", "stroke-width": 2.2, "stroke-dasharray": "5 5" }));
    env.append(svgNode("line", { x1: px, y1: py, x2: bx, y2: by, stroke: "#b23b24", "stroke-width": 2.2, "stroke-dasharray": "5 5" }));
    const mx = (px + bx) / 2, my = (py + by) / 2;
    env.append(svgNode("circle", { cx: mx, cy: my, r: 8, fill: "#fffdf7", stroke: "#b23b24", "stroke-width": 1.6 }));
    env.append(svgNode("path", { d: "M" + (mx - 5) + " " + (my - 3) + "L" + (mx + 5) + " " + (my + 3) + "M" + (mx + 5) + " " + (my - 3) + "L" + (mx - 5) + " " + (my + 3), stroke: "#152c37", "stroke-width": 1.6 }));
  } else {
    const [x1, y1] = pos(16), [x2] = pos(19);
    env.append(svgNode("rect", { x: x1 - 22, y: y1 - 11, width: (x2 - x1) + 44, height: 22, rx: 4, fill: "#f2bd38", stroke: "#362c14", "stroke-width": 1.6 }));
    for (let sx = x1 - 16; sx <= x2 + 18; sx += 18) env.append(svgNode("line", { x1: sx, y1: y1 - 10, x2: sx - 7, y2: y1 + 10, stroke: "#2b261b", "stroke-width": 5 }));
    for (const cx of [x1 - 18, x1 + 28, x2 - 28, x2 + 18]) env.append(svgNode("polygon", { points: cx + "," + (y1 + 14) + " " + (cx - 5) + "," + (y1 + 23) + " " + (cx + 5) + "," + (y1 + 23), fill: "#e25822", stroke: "#fff", "stroke-width": 0.9 }));
  }
  svg.append(env);
  if (mode === "sketch" || mode === "gridSnap") {
    const sk = svgNode("g", { opacity: mode === "sketch" ? 1 : 0.22 });
    for (let i = 0; i < n * n; i++) {
      if (g.costs[i] === 0) continue;
      const [x1, y1] = pos(i);
      for (const j of Engine.nbrs(g, i)) if (j > i) { const [x2, y2] = pos(j); sk.append(svgNode("line", { x1, y1, x2, y2, stroke: "#2b464f", "stroke-width": 2, "stroke-linecap": "round" })); }
    }
    for (let i = 0; i < n * n; i++) if (g.costs[i] === 0) {
      const [cx, cy] = pos(i), r = cell * 0.26;
      sk.append(svgNode("path", { d: "M" + (cx - r) + " " + (cy - r) + "l" + (2 * r) + " " + (2 * r) + "m" + (-2 * r) + " 0l" + (2 * r) + " " + (-2 * r), stroke: "#b23b24", "stroke-width": 2.4 }));
    }
    svg.append(sk);
  }
  if (mode === "gridSnap") {
    for (let k = 0; k < n; k++) { addT(padL + (k + 0.5) * cell, 326, k, "#4c5f68", 11.5, 600); addT(16, padT + (n - 1 - k + 0.5) * cell, k, "#4c5f68", 11.5, 600); }
    addT(328, 326, "x", "#4c5f68", 11, 700); addT(16, 8, "y", "#4c5f68", 11, 700);
    for (let i = 0; i < n * n; i++) {
      const [cx, cy] = pos(i), c = g.costs[i];
      svg.append(svgNode("rect", { x: cx - cell / 2 + 0.6, y: cy - cell / 2 + 0.6, width: cell - 1.2, height: cell - 1.2, rx: 4, fill: c === 0 ? "#2f424a" : "#ffffffaa", stroke: "#0c626066", "stroke-width": 0.9 }));
      if (c === 0) { const r = cell * 0.22; svg.append(svgNode("path", { d: "M" + (cx - r) + " " + (cy - r) + "l" + (2 * r) + " " + (2 * r) + "m" + (-2 * r) + " 0l" + (2 * r) + " " + (-2 * r), stroke: "#fff", "stroke-width": 2.1 })); }
    }
  }
  const rSt = 16;
  const pin = (node, sym, bg, tag, diamond = false) => {
    const [cx, cy] = pos(node);
    if (diamond) svg.append(svgNode("rect", { x: cx - 14, y: cy - 14, width: 28, height: 28, rx: 3.5, fill: bg, stroke: "#fff", "stroke-width": 2, transform: "rotate(45 " + cx + " " + cy + ")" }));
    else svg.append(svgNode("circle", { cx, cy, r: rSt, fill: bg, stroke: "#fff", "stroke-width": 2 }));
    addT(cx, cy, sym, "#fff", 14, 800);
    if (tag) addT(cx, cy > 270 ? cy - rSt - 11 : cy + rSt + 11, tag, bg, 11, 800, true);
  };
  if (mode === "scene") {
    pin(g.A, "A", "#056869", t("A 站", "Stn A")); pin(g.B, "B", "#b23b24", t("B 站", "Stn B"), true); pin(g.P, "P", "#152c37", t("你在 P", "You P"));
    if (tier === 2) addT(pos(17)[0] + 26, pos(17)[1] - 20, t("🚧 施工封路", "🚧 Closed"), "#8a2814", 11, 800, true);
  } else if (mode === "sketch") {
    pin(g.A, "A", "#056869", ""); pin(g.B, "B", "#b23b24", "", true); pin(g.P, "P", "#152c37", "");
  } else {
    pin(g.A, "A", "#056869", "A" + Engine.gcoord(n, g.A)); pin(g.B, "B", "#b23b24", "B" + Engine.gcoord(n, g.B), true); pin(g.P, "P", "#152c37", "P" + Engine.gcoord(n, g.P));
  }
  $("map").setAttribute("role", "img");
  $("map").setAttribute("aria-label", t("探究步骤图示", "Inquiry stage visual"));
  $("map").replaceChildren(svg);
}

/* =========================================================================
 * 3. 五步引导卡片视图（步骤 ①–④）
 * ========================================================================= */
function renderStageFlow() {
  const tier = lab.tier, st = lab.stage, g = tierBaseGrid(tier);
  const meta = tier === 1 ? {
    habit: ["抽象 · 类比", "Abstract & Analogize"],
    h: ["<span>地点没动，</span><em>谁更近？</em>", "<span>Same stations. </span><em>Same winner?</em>"],
    q: ["你在 P 点呼叫附近站点：无人机能越过楼顶直飞，步行只能沿街区走——光看真实街景，该派 A 站还是 B 站？",
      "At P, a drone flies straight while walkers follow streets—looking at the real neighborhood, which station is closer?"]
  } : {
    habit: ["找结构 · 证明", "Structure & Prove"],
    h: ["<span>封路之后，</span><em>如何证明最短？</em>", "<span>Road blocked: </span><em>prove optimality</em>"],
    q: ["主路施工只留最左侧一个缺口，导航绕出 7 步——同伴坚持 6 步也能走到，不穷举所有路线怎么戳穿？",
      "One gap remains in a roadblock and a 7-step route works—how can we prove 6 steps is impossible without checking every route?"]
  };
  $("habitPill").textContent = t(...meta.habit);
  $("tierHeading").innerHTML = t(...meta.h);
  $("tierSub").textContent = t(...meta.q);
  $("demoMeta").textContent = $("tierSub").textContent;
  const stNames = [["① 实景设问", "① Real Scene"], ["② 简化草图", "② Sketch"], ["③ 套上方格", "③ Grid & Coords"], ["④ 亲手试错", "④ Trial Walk"]];
  $("ruleName").textContent = t(...stNames[st - 1]);
  $("wallCount").textContent = t("步骤 " + st + " / 5", "Step " + st + " / 5");
  $("stKicker").textContent = t("第 " + tier + " 关 · 步骤 " + st + " / 5", "Stage " + tier + " · Step " + st + " / 5");
  $("stPrev").hidden = st === 1;
  $("stSkip").hidden = st > 2;
  const nextLabels = {
    1: ["下一步：剥离杂物，画成草图 →", "Next: Strip noise to sketch →"],
    2: ["下一步：套上方格与坐标 →", "Next: Snap grid & coordinates →"],
    3: ["下一步：亲手试错走一遍 →", "Next: Walk & test by hand →"],
    4: ["下一步：提炼数学概念与自由实验 →", "Next: Formal math & full lab →"]
  };
  $("stNext").textContent = t(...nextLabels[st]);
  const body = $("stBody");
  body.replaceChildren();
  if (st === 1) {
    $("cells").hidden = true;
    renderSceneSVG(tier, "scene");
    $("shadeLegend").textContent = t("先凭实景直觉做判断（此时尚无坐标与公式）", "Intuition first—no coordinates or formulas yet");
    $("stTitle").textContent = t("看真实场景，先凭直觉下判断", "Look at the real scene and make your call");
    $("stDesc").textContent = t(...meta.q);
    const wrap = document.createElement("div"); wrap.className = "st-guess";
    const choices = tier === 1 ? [["A", "A 站近", "Station A"], ["tie", "一样近", "Tie"], ["B", "B 站近", "Station B"]]
      : [["6", "6 步有可能", "6 steps possible"], ["7", "7 步已是最短", "7 is minimum"]];
    for (const [val, zh, en] of choices) {
      const b = document.createElement("button");
      b.textContent = t(zh, en);
      b.setAttribute("aria-pressed", String((tier === 1 ? state.guess : lab.trial.guess) === val));
      b.onclick = () => { if (tier === 1) state.guess = val; else lab.trial.guess = val; render(); };
      wrap.append(b);
    }
    body.append(wrap);
    if (tier === 1 ? state.guess : lab.trial.guess) {
      const note = document.createElement("div"); note.className = "trial-msg";
      note.textContent = t("已记下你的直觉猜想！点击「下一步」，把场景剥离成草图来验证它。", "Intuition recorded! Click Next to strip the scene into a sketch.");
      body.append(note);
    }
  } else if (st === 2) {
    $("cells").hidden = true;
    renderSceneSVG(tier, "sketch");
    $("shadeLegend").textContent = t("灰影为淡出的实景，实线为抽离出的道路拓扑", "Faded scene underneath; dark ink keeps topology only");
    $("stTitle").textContent = t("抽象第 1 步：删掉杂物，只留骨架", "Abstraction 1: strip noise, keep topology");
    $("stDesc").textContent = t("建筑颜色和树林不影响「谁更近」。把无关细节淡出后，真正决定答案的骨架立刻浮现。", "Building colors and trees do not affect distance. Fading them reveals the true structure.");
    const gridDiv = document.createElement("div"); gridDiv.className = "abs-grid";
    gridDiv.innerHTML = t('<div class="abs-box drop"><b>✕ 剥离的细节</b>楼房外观、公园树木、屋顶颜色、街景装饰</div><div class="abs-box keep"><b>✓ 保留的骨架</b>出发点 P、两座站点 A/B、可走路网与封锁线</div>',
      '<div class="abs-box drop"><b>✕ Dropped</b>Buildings, trees, roofs, street decor</div><div class="abs-box keep"><b>✓ Kept</b>Start P, stations A/B, passable roads &amp; barriers</div>');
    body.append(gridDiv);
  } else if (st === 3) {
    $("cells").hidden = true;
    renderSceneSVG(tier, "gridSnap");
    $("shadeLegend").textContent = t("路口对齐为坐标 (x, y)，障碍量化为禁行格 ×", "Intersections snap to (x, y) coordinates");
    $("stTitle").textContent = t("抽象第 2 步：套上方格，把「感觉」变成数", "Abstraction 2: snap a grid & quantify");
    $("stDesc").textContent = t("把草图放进坐标系，每个路口都有唯一坐标——数学建模正式开始。", "Snapping the sketch onto coordinates gives every intersection a position.");
    const tbl = document.createElement("table"); tbl.className = "map-table";
    tbl.innerHTML = "<thead><tr><th>" + t("现实场景元素", "Real world") + "</th><th>" + t("数学对象", "Math model") + "</th></tr></thead><tbody>"
      + "<tr><td>" + t("街道路口与站点", "Intersections & stations") + "</td><td>P" + Engine.gcoord(g.size, g.P) + " · B" + Engine.gcoord(g.size, g.B) + "</td></tr>"
      + "<tr><td>" + t("沿路走过一个街区", "One street block") + "</td><td>" + t("相邻一步（距离 1）", "Adjacent step (cost 1)") + "</td></tr>"
      + "<tr><td>" + t("施工围挡 / 禁行", "Roadblock") + "</td><td>" + t("禁行格 ×（删点）", "Blocked cell ×") + "</td></tr></tbody>";
    body.append(tbl);
  } else {
    const tr = lab.trial;
    buildCells(g.size);
    $("cells").hidden = false;
    if ($("cells").style) $("cells").style.inset = "4.71% 4.71% 9.41% 10%";
    for (const btn of $("cells").children) { btn.disabled = false; btn.setAttribute("aria-label", Engine.gcoord(g.size, Number(btn.dataset.cell))); }
    const head = tr.path[tr.path.length - 1];
    const paths = [{ pts: tr.path, color: "#0c6260", w: 5 }];
    if (tier === 1 && tr.showStraight) paths.push({ pts: [g.P, g.A], color: "#056869", w: 2.2, dash: "4 4" }, { pts: [g.P, g.B], color: "#b23b24", w: 2.4, dash: "4 4" });
    renderEngineBoard(g, { paths, nextRings: new Set(Engine.nbrs(g, head)), trail: tr.path, current: head, aria: t("亲手试错走格画布", "Interactive trial walk canvas") });
    $("shadeLegend").textContent = t("青圈为下一步可走路口 · 点上一格可撤回 · 点封路体验碰壁", "Teal rings = legal next steps · Click previous cell to undo");
    $("stTitle").textContent = tier === 1 ? t("亲手走一遍街区，再对照直线", "Walk the streets by hand, then compare straight line") : t("亲手试错：你能走出比 7 步更短的路吗？", "Try by hand: can you beat 7 steps?");
    $("stDesc").textContent = t("直接在左侧地图点击带青圈的相邻路口，走出你的路线；每次到站都会记入下方试错日志。", "Click teal-ringed neighbor cells on the map to trace your own route.");
    const stats = document.createElement("div"); stats.className = "trial-stats";
    stats.innerHTML = '<div class="t-stat">' + t("当前步数", "Steps") + "<strong>" + (tr.path.length - 1) + '</strong></div><div class="t-stat">'
      + t("累计代价", "Cost") + "<strong>" + tr.cost + '</strong></div><div class="t-stat">' + t("碰壁次数", "Bumps") + "<strong>" + tr.bumps + "</strong></div>";
    body.append(stats);
    const tools = document.createElement("div"); tools.className = "row";
    const bUndo = document.createElement("button"); bUndo.textContent = t("撤回一步", "Undo"); bUndo.disabled = tr.path.length <= 1;
    bUndo.onclick = () => { if (tr.path.length > 1) handleTrialStep(tr.path[tr.path.length - 2]); };
    const bClear = document.createElement("button"); bClear.textContent = t("重走一次", "Reset walk"); bClear.onclick = () => handleTrialStep("reset");
    tools.append(bUndo, bClear);
    if (tier === 1) {
      const bLine = document.createElement("button");
      bLine.textContent = tr.showStraight ? t("隐藏无人机直线", "Hide drone line") : t("叠看无人机直线", "Overlay drone line");
      bLine.setAttribute("aria-pressed", String(tr.showStraight));
      bLine.onclick = () => handleTrialStep("line");
      tools.append(bLine);
    }
    body.append(tools);
    const msgBox = document.createElement("div"); msgBox.className = "trial-msg"; msgBox.setAttribute("data-kind", tr.kind); msgBox.textContent = t(...tr.msg);
    body.append(msgBox);
    if (tr.log.length) {
      const ul = document.createElement("ul"); ul.className = "trial-log";
      for (const [i, item] of tr.log.entries()) {
        const li = document.createElement("li");
        if (item.best) li.className = "best";
        li.innerHTML = "<span>" + t("尝试 #" + (tr.log.length - i) + " · 到 " + item.who, "Try #" + (tr.log.length - i) + " → " + item.who) + "</span><span>" + item.steps + t(" 步", " steps") + (item.best ? " ✓" : "") + "</span>";
        ul.append(li);
      }
      body.append(ul);
    }
  }
}
