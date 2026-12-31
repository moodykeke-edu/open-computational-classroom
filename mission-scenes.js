/**
 * [INPUT]: 依赖外部传入的 svgNode 构造器、翻译函数 t(zh, en) 及 Maze.Engine（供六边形与轨交坐标对齐）
 * [OUTPUT]: 对外提供 hexCenter(cols, rows, id) 与 drawMissionScene(svg, key, helpers, layers)
 * [POS]: 单元一独立实践课（mission.html）六大艺术流派分层矢量实景渲染器（支持建筑/路网/路况三层剥离）
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
"use strict";

/** 统一六边形像素中心坐标（供实景海图、交互点击、2D 蜂巢与拓扑图精确对齐） */
function hexLayout(cols, rows) {
  const padX = 24, padY = 26;
  const r = Math.min((450 - 2 * padX) / (Math.sqrt(3) * (cols + 0.5)), (450 - 2 * padY) / (1.5 * rows + 0.5));
  const w = Math.sqrt(3) * r, h = 1.5 * r;
  const totalW = w * (cols + 0.5), totalH = h * rows + 0.5 * r;
  const ox = (450 - totalW) / 2 + w / 2, oy = (450 - totalH) / 2 + r;
  const center = id => {
    const c = id % cols, row = Math.floor(id / cols);
    return [ox + c * w + (row & 1 ? w / 2 : 0), oy + row * h];
  };
  const points = (cx, cy, rad = r) => Array.from({ length: 6 }, (_, k) => {
    const a = (Math.PI / 180) * (60 * k - 30);
    return `${(cx + rad * Math.cos(a)).toFixed(1)},${(cy + rad * Math.sin(a)).toFixed(1)}`;
  }).join(" ");
  return { r, w, h, center, points };
}

function addSceneDefs(svg, svgNode) {
  const defs = svgNode("defs", {});
  const grad = (tag, id, attrs, stops) => {
    const g = svgNode(tag, { id, ...attrs });
    for (const [offset, color, op] of stops) {
      g.append(svgNode("stop", { offset, "stop-color": color, ...(op !== undefined ? { "stop-opacity": op } : {}) }));
    }
    defs.append(g);
  };
  grad("linearGradient", "gCityBg", { x1: 0, y1: 0, x2: 1, y2: 1 }, [["0%", "#efece0"], ["100%", "#e2dfd1"]]);
  grad("radialGradient", "gLake", { cx: "42%", cy: "38%", r: "65%" }, [["0%", "#9ed6d8"], ["65%", "#6aaeb6"], ["100%", "#4e8f9a"]]);
  grad("linearGradient", "gPark", { x1: 0, y1: 0, x2: 0, y2: 1 }, [["0%", "#c8e0b0"], ["100%", "#a5c88e"]]);
  grad("linearGradient", "gHillBg", { x1: 0, y1: 0, x2: 1, y2: 1 }, [["0%", "#d2ddaa"], ["50%", "#bccb90"], ["100%", "#a8ba7d"]]);
  grad("linearGradient", "gRiver", { x1: 0, y1: 0, x2: 0, y2: 1 }, [["0%", "#59a8b4"], ["50%", "#458fa0"], ["100%", "#357688"]]);
  grad("radialGradient", "gFireZone", { cx: "50%", cy: "50%", r: "50%" }, [["0%", "#dc4d34", 0.44], ["62%", "#e88a38", 0.24], ["100%", "#f5c249", 0.04]]);
  grad("radialGradient", "gXuan", { cx: "50%", cy: "48%", r: "68%" }, [["0%", "#f6eedb"], ["72%", "#eadbc0"], ["100%", "#decba8"]]);
  grad("linearGradient", "gGoldRoof", { x1: 0, y1: 0, x2: 0, y2: 1 }, [["0%", "#ffe07d"], ["55%", "#ea9f28"], ["100%", "#bd6b18"]]);
  grad("linearGradient", "gMoat", { x1: 0, y1: 0, x2: 1, y2: 1 }, [["0%", "#79bdbb"], ["100%", "#4e9296"]]);
  grad("radialGradient", "gSea", { cx: "48%", cy: "45%", r: "70%" }, [["0%", "#cde5e8"], ["55%", "#95c2cc"], ["100%", "#699baa"]]);
  grad("radialGradient", "gStorm", { cx: "50%", cy: "50%", r: "50%" }, [["0%", "#9e2a20", 0.62], ["55%", "#d9663c", 0.36], ["100%", "#f2b857", 0.04]]);
  grad("linearGradient", "gMetroBg", { x1: 0, y1: 0, x2: 1, y2: 1 }, [["0%", "#faf7ef"], ["100%", "#eee9db"]]);
  grad("linearGradient", "gOak", { x1: 0, y1: 0, x2: 1, y2: 1 }, [["0%", "#f4e5c8"], ["100%", "#e4cc9f"]]);

  const pWood = svgNode("pattern", { id: "pWood", width: 44, height: 14, patternUnits: "userSpaceOnUse" });
  pWood.append(svgNode("path", { d: "M0 14H44 M22 0V14", stroke: "#caa97b", "stroke-width": 0.7, opacity: 0.55 }));
  const pRug = svgNode("pattern", { id: "pRug", width: 12, height: 12, patternUnits: "userSpaceOnUse" });
  pRug.append(svgNode("path", { d: "M6 1L11 6L6 11L1 6Z", fill: "none", stroke: "#fff2cc", "stroke-width": 0.9, opacity: 0.5 }));
  const pWaves = svgNode("pattern", { id: "pWaves", width: 28, height: 16, patternUnits: "userSpaceOnUse" });
  pWaves.append(svgNode("path", { d: "M0 10Q7 5 14 10T28 10", fill: "none", stroke: "#ffffff", "stroke-width": 1.1, opacity: 0.32 }));
  defs.append(pWood, pRug, pWaves);
  svg.append(defs);
}

function drawMissionScene(svg, key, helpers, layers = {}) {
  const { svgNode, t } = helpers;
  addSceneDefs(svg, svgNode);
  const showDecor = layers.decor !== false;
  const showRoads = layers.roads !== false;
  const showTraffic = layers.traffic !== false;

  const mkGroup = visible => { const g = svgNode("g", visible ? {} : { opacity: "0.06" }); svg.append(g); return g; };
  const rect = (host, x, y, width, height, fill, rx = 0, stroke = "none", sw = 1) =>
    host.append(svgNode("rect", { x, y, width, height, fill, rx, stroke, "stroke-width": sw }));
  const dot = (host, cx, cy, r, fill, stroke = "none", dash = "none", sw = 1.6) =>
    host.append(svgNode("circle", { cx, cy, r, fill, stroke, "stroke-width": sw, "stroke-dasharray": dash }));
  const shape = (host, d, fill, stroke = "none", width = 1, dash = "none") =>
    host.append(svgNode("path", { d, fill, stroke, "stroke-width": width, "stroke-linejoin": "round", "stroke-linecap": "round", "stroke-dasharray": dash }));
  const line = (host, d, color, w, dash) => shape(host, d, "none", color, w, dash);
  const label = (host, x, y, zh, en, fill = "#244348", size = 12.5) => host.append(svgNode("text", {
    x, y, fill, "font-size": size, "font-weight": 750, "font-family": "system-ui, sans-serif", "text-anchor": "middle",
    stroke: "#fffcf0", "stroke-width": 4.2, "paint-order": "stroke"
  }, t(zh, en)));
  const tree = (host, x, y, r = 9) => {
    dot(host, x + 3, y + 4.5, r, "#22382c38");
    dot(host, x, y, r, "#457a5b");
    dot(host, x - r * 0.16, y - r * 0.18, r * 0.82, "#6fa05d");
    dot(host, x - r * 0.34, y - r * 0.34, r * 0.44, "#a6cb7a");
  };
  const compass = (host, cx, cy, r = 18, ink = "#2c4c54") => {
    dot(host, cx, cy, r, "#fffdf5cc", ink, "none", 1.2);
    shape(host, `M${cx} ${cy - r + 2}L${cx + 4.5} ${cy}L${cx} ${cy + r - 2}L${cx - 4.5} ${cy}Z`, ink);
    shape(host, `M${cx} ${cy - r + 2}L${cx + 4.5} ${cy}L${cx} ${cy}Z`, "#b23b24");
    shape(host, `M${cx - r + 3} ${cy}L${cx} ${cy - 3.5}L${cx + r - 3} ${cy}L${cx} ${cy + 3.5}Z`, ink);
    host.append(svgNode("text", { x: cx, y: cy - r - 3, "text-anchor": "middle", fill: ink, "font-size": 9.5, "font-weight": 800 }, t("北", "N")));
  };

  if (key === "city") {
    rect(svg, 0, 0, 450, 450, "url(#gCityBg)");
    const gDecor = mkGroup(showDecor);
    shape(gDecor, "M84 0H348Q324 28 342 74L358 105H94Q110 62 84 0", "url(#gPark)", "#9ab984", 1.2);
    shape(gDecor, "M108 14Q168 18 192 56T282 72Q322 50 342 74L350 96H104Z", "#bad8a1", "none");
    line(gDecor, "M98 28Q152 21 174 62T246 72Q296 47 340 62", "#fff5d8", 6);
    shape(gDecor, "M196 34C172 4 278 0 298 30S264 50 248 68Q218 90 214 64Z", "url(#gLake)", "#deefdc", 3);
    line(gDecor, "M250 22q12-3 22 0m-16 8q10-2 18 0m-56 22q8-2 14 0", "#e3f7f4", 1.7);
    shape(gDecor, "M240 34l9 4-9 2Z", "#ffffff"); shape(gDecor, "M237 40h13l-2 3h-9Z", "#b23b24");
    const roofs = [["#c48668", "#a4684d"], ["#7e9aa6", "#5e7987"], ["#bfa888", "#9c8566"], ["#6c8b90", "#4d6b70"]];
    const block = (x, y, w, h, kind) => {
      rect(gDecor, x + 5, y + 7, w, h, "#2a3e4c2e", 3);
      rect(gDecor, x, y + 4, w, h, roofs[kind][1], 3);
      rect(gDecor, x, y, w, h, roofs[kind][0], 2.5, "#fffcf2", 1.1);
      if (kind % 2 === 0) {
        shape(gDecor, `M${x + 1} ${y + 1}h${w - 2}l-7 ${h / 2 - 1}h${14 - w}Z`, "#fff7de4d");
        line(gDecor, `M${x + 7} ${y + h / 2}h${w - 14}`, "#fff6e5", 1.4);
      } else {
        rect(gDecor, x + 5, y + 5, w - 10, h - 10, "#d7e7e7", 1.5);
        for (let i = 8; i < w - 12; i += 10) rect(gDecor, x + i, y + 8, 6.5, h - 16, "#658594", 1);
      }
    };
    [[9, 12, 38, 42, 0], [10, 65, 46, 34, 1], [374, 7, 62, 28, 3], [389, 47, 47, 49, 2],
      [9, 148, 44, 43, 2], [97, 151, 40, 42, 1], [316, 148, 37, 45, 0], [399, 153, 40, 38, 3],
      [14, 250, 38, 64, 3], [98, 260, 41, 36, 0], [313, 250, 39, 44, 1], [399, 256, 40, 62, 2],
      [95, 347, 58, 49, 2], [175, 354, 41, 30, 3], [254, 350, 48, 37, 0], [316, 351, 38, 47, 3],
      [30, 420, 59, 22, 1], [124, 416, 50, 25, 0], [248, 404, 60, 35, 1], [326, 414, 52, 24, 2]
    ].forEach(args => block(...args));
    for (const x of [190, 240]) for (const y of [191, 241]) block(x, y, 20, 18, 1);
    for (const [x, y] of [[110, 72], [125, 46], [161, 20], [186, 88], [271, 79], [304, 21], [322, 84], [298, 91],
      [24, 332], [42, 359], [22, 380], [401, 349], [417, 369], [364, 413], [155, 300], [303, 303], [24, 201]]) tree(gDecor, x, y);
    for (const [x, y] of [[116, 86], [143, 87], [312, 62], [63, 108], [127, 245], [388, 315], [341, 311], [48, 378]]) tree(gDecor, x, y, 6);
    compass(gDecor, 412, 412, 14);
    label(gDecor, 222, 97, "湖滨公园", "Lakeside Park");

    const gRoads = mkGroup(showRoads);
    const roads = "M-5 125H455M-5 225H455M75 -5V355Q75 389 42 401L-5 418M355 -5Q352 59 375 97V336Q375 395 455 406M75 325H375M175 125V325M275 125V325M225 125V325M175 175H275M175 275H275";
    line(gRoads, roads, "#b9b8aa", 24); line(gRoads, roads, "#fffef8", 20);
    line(gRoads, roads, "#5e6a6a55", 1.1, "5 6");
    for (const x of [56, 90, 356, 390]) line(gRoads, `M${x} 116v18m4 -18v18`, "#8e9a96", 2, "2 2");
    label(gRoads, 225, 129, "北环快路", "North Loop");
    label(gRoads, 225, 310, "南街", "South St");

    const gTraffic = mkGroup(showTraffic);
    line(gTraffic, "M100 225H350M205 325H245", "#f0b643", 18);
    line(gTraffic, "M154 225H296M175 159V291M225 159V291M275 159V291M175 175H275M175 275H275", "#de6147", 18);
    const car = (x, y, color) => {
      rect(gTraffic, x - 7, y - 3.5, 15, 8, "#30201655", 2.5);
      rect(gTraffic, x - 7, y - 5, 14, 8, color, 2.5, "#6b3828", 0.9);
      rect(gTraffic, x - 4, y - 4, 8, 6, "#2c4c63", 1);
      rect(gTraffic, x - 2, y - 4, 4, 6, color);
    };
    for (const y of [175, 225, 275]) {
      for (const x of [174, 192, 211, 230, 249, 268]) car(x, y - 3, x % 2 ? "#fff4cc" : "#b33025");
      for (const x of [183, 222, 259]) car(x, y + 6, "#f7d074");
    }
    for (const [x, y] of [[122, 225], [321, 225], [224, 325], [147, 128], [344, 122]]) car(x, y, "#fffbf0");
  } else if (key === "tower") {
    rect(svg, 0, 0, 450, 450, "url(#gHillBg)");
    const gDecor = mkGroup(showDecor);
    shape(gDecor, "M0 0H168Q126 70 64 72T0 162Z", "#b0c68b");
    shape(gDecor, "M0 0H126Q96 52 46 56T0 120Z", "#99b376");
    shape(gDecor, "M450 450H252Q338 424 334 362T450 284Z", "#a8be82");
    shape(gDecor, "M450 450H310Q372 426 376 382T450 326Z", "#92ab6f");
    line(gDecor, "M-8 164Q34 128 74 148T166 112 M298 378Q336 322 396 332T458 308", "#e2ebb7", 2.2, "8 5");
    for (const [x, y, r] of [[16, 24, 17], [44, 30, 14], [20, 54, 17], [64, 14, 10], [122, 38, 13], [172, 108, 11],
      [392, 94, 18], [422, 104, 17], [431, 74, 15], [368, 72, 11], [292, 118, 11], [282, 138, 13], [94, 170, 10],
      [35, 228, 12], [15, 206, 15], [126, 238, 10], [303, 413, 14], [355, 313, 12], [427, 407, 16], [404, 431, 17],
      [379, 413, 12], [416, 385, 11], [17, 421, 15], [36, 408, 11], [101, 390, 10], [115, 423, 12]]) tree(gDecor, x, y, r);
    for (const x of [26, 77]) {
      shape(gDecor, `M${x + 4} 371l20 -25l22 25Z`, "#2a3b2a33");
      shape(gDecor, `M${x} 367l20 -28l22 28Z`, "#fcf1d2", "#6e5c3b", 1.8);
      shape(gDecor, `M${x + 20} 339l8 28h14Z`, "#cc7f4d");
      shape(gDecor, `M${x + 12} 367l6 -15l6 15Z`, "#5b483a");
    }
    rect(gDecor, 336, 174, 86, 46, "#2c342838", 4);
    rect(gDecor, 331, 168, 86, 44, "#746451", 3);
    rect(gDecor, 336, 163, 76, 42, "#efe0bd", 2, "#877558");
    for (const x of [330, 389]) {
      rect(gDecor, x, 150, 30, 56, "#c9b896", 2, "#756756");
      shape(gDecor, `M${x - 4} 151l19 -32l19 32Z`, "#386387", "#273f54", 1.8);
      shape(gDecor, `M${x + 15} 119l19 32h-19Z`, "#274a68");
      rect(gDecor, x + 12, 162, 6, 15, "#494035", 3);
    }
    shape(gDecor, "M362 208V191a13 13 0 0 1 26 0V208Z", "#423224");
    line(gDecor, "M375 163V114", "#5c4d3e", 2);
    shape(gDecor, "M375 114l28 8l-28 8Z", "#1e6e84");

    const gRoads = mkGroup(showRoads);
    const route = "M75 325Q57 282 108 276L182 275H280Q327 284 375 225M75 325Q27 201 74 110Q87 74 134 75H287Q377 68 375 225";
    line(gRoads, route, "#a08b60", 23); line(gRoads, route, "#ebd399", 19); line(gRoads, route, "#fff0c4", 2.6, "6 7");
    const river = "M224 -10C208 67 241 129 224 196S223 276 224 336Q231 411 219 460";
    line(gRoads, river, "#81976e", 62); line(gRoads, river, "#ecd7a8", 54); line(gRoads, river, "url(#gRiver)", 48);
    line(gRoads, "M216 12q-4 17 1 29m13 65q4 21 0 46m-9 49q-6 15 -5 31m18 128q1 18 -5 33", "#c9eee3", 2);
    for (const y of [75, 275]) {
      rect(gRoads, 188, y - 13, 76, 36, "#14384455", 3);
      rect(gRoads, 185, y - 17, 80, 34, "#7e5030", 3);
      for (let x = 188; x < 263; x += 8) rect(gRoads, x, y - 14, 6.5, 28, x % 3 ? "#d8aa6a" : "#f0cb92", 1);
      for (const x of [187, 262]) for (const dy of [-15, 15]) dot(gRoads, x, y + dy, 4, "#6d4228", "#f6d79e");
    }
    label(gRoads, 224, 46, "北桥", "North bridge"); label(gRoads, 224, 245, "南桥", "South bridge");

    const gTraffic = mkGroup(showTraffic);
    dot(gTraffic, 225, 325, 122, "url(#gFireZone)", "#b58420", "6 5", 1.8);
    dot(gTraffic, 225, 325, 78, "#d94f3a38", "#a83322", "5 4", 1.8);
    shape(gTraffic, "M200 316l10 -18l20 -3l17 13l5 19l-14 21l-19 6l-17 -13Z", "#7d7663", "#f6d08a", 2);
    dot(gTraffic, 225, 325, 21, "#d9bb96", "#5c4a35"); dot(gTraffic, 225, 325, 15, "#b33425", "#fff4db");
    line(gTraffic, "M225 325l-18 -23", "#3f332e", 12); line(gTraffic, "M225 325l-18 -23", "#685f59", 6.5);
    dot(gTraffic, 225, 325, 8, "#ebb566", "#6b372b");
    label(gTraffic, 225, 368, "敌方炮台", "Enemy cannon", "#7b281d");
  } else if (key === "palace") {
    rect(svg, 0, 0, 450, 450, "url(#gXuan)");
    rect(svg, 7, 7, 436, 436, "none", 4, "#b89f78", 1.4);
    rect(svg, 11, 11, 428, 428, "none", 2, "#b89f7866", 0.9);
    const gRoads = mkGroup(showRoads);
    rect(gRoads, 46, 46, 358, 358, "#c2cc9e", 14);
    const road = "M39 25H411Q425 25 425 39V411Q425 425 411 425H39Q25 425 25 411V39Q25 25 39 25Z";
    line(gRoads, road, "#c1b294", 28); line(gRoads, road, "#fff8e6", 24);
    rect(gRoads, 81, 50, 288, 350, "url(#gMoat)", 10, "#3b797e", 1.6);
    rect(gRoads, 86, 55, 278, 340, "none", 7, "#b6e0d2", 1.1);
    rect(gRoads, 96, 62, 258, 326, "#e6d2a4", 4);
    rect(gRoads, 103, 69, 244, 312, "#9a3b2c", 2, "#6a2e25", 1.6);
    rect(gRoads, 109, 75, 232, 300, "#eedbb3", 1, "#79352d");
    for (const d of ["M224 47V89", "M225 361V401", "M48 275H124", "M326 275H402"]) { line(gRoads, d, "#988468", 15); line(gRoads, d, "#f7e8cc", 11); }
    rect(gRoads, 376, 42, 24, 24, "#a83324", 4, "#fff6de", 1.2);
    gRoads.append(svgNode("text", { x: 388, y: 59, "text-anchor": "middle", fill: "#fff8e6", "font-size": 14, "font-weight": 800, "font-family": "Georgia, SimSun, serif" }, t("北", "N")));
    label(gRoads, 225, 56, "神武门", "Shenwu Gate", "#5c271d");
    label(gRoads, 103, 255, "西华门", "Xihua Gate", "#5c271d"); label(gRoads, 347, 255, "东华门", "Donghua Gate", "#5c271d");
    label(gRoads, 225, 403, "午门", "Meridian Gate", "#5c271d");

    const gDecor = mkGroup(showDecor);
    for (const x of [63, 387]) for (const y of [98, 136, 177, 214, 245, 318, 364]) { tree(gDecor, x, y, 9); tree(gDecor, x + 5, y + 11, 6); }
    const hall = (x, y, w, h) => {
      const l = x - w / 2, r = x + w / 2, top = y - h;
      rect(gDecor, l + 4, y - 1, w - 2, 11, "#4e291e48", 2);
      rect(gDecor, l + 4, y - 5, w - 8, 11, "#ad3725", 1, "#6f2e22");
      shape(gDecor, `M${l} ${y - 3}Q${l + w * 0.2} ${y - 2} ${l + w * 0.25} ${top}H${r - w * 0.25}Q${r - w * 0.2} ${y - 2} ${r} ${y - 3}Q${x} ${y + 2} ${l} ${y - 3}Z`, "url(#gGoldRoof)", "#8f491a", 1.1);
      line(gDecor, `M${l + w * 0.26} ${top + 1.5}H${r - w * 0.26}`, "#fff2b3", 1.4);
    };
    line(gDecor, "M225 83V368", "#fff5dc", 12);
    for (const x of [143, 307]) for (const y of [101, 153, 205, 312]) {
      rect(gDecor, x - 27, y - 14, 54, 46, "#e5ca9b", 1, "#ae6350");
      hall(x, y + 1, 36, 10); hall(x, y + 22, 24, 8);
    }
    rect(gDecor, 180, 85, 90, 35, "#9eb87d", 2, "#9c7b4a");
    for (const [y, w] of [[132, 48], [154, 29], [177, 52], [219, 58], [268, 86], [311, 60]]) hall(225, y, w, 14);
    for (const x of [104, 346]) for (const y of [72, 379]) { hall(x, y, 36, 10); hall(x, y - 7, 27, 10); }
    for (const x of [103, 347]) hall(x, 275, 34, 13);
    hall(225, 74, 46, 12); hall(225, 374, 56, 13);

    const gTraffic = mkGroup(showTraffic);
    line(gTraffic, "M152 425H298", "#ef9e78", 25);
    for (let i = 0; i < 15; i++) {
      const x = 157 + 9.7 * i, y = 425 + Math.sin(i * 4) * 4;
      line(gTraffic, `M${x} ${y + 3}v-5`, ["#a33624", "#315b6d", "#c76822"][i % 3], 5);
      dot(gTraffic, x, y - 5, 2.7, "#523b2f");
    }
  } else if (key === "house") {
    rect(svg, 0, 0, 450, 450, "url(#gOak)");
    const gDecor = mkGroup(showDecor);
    rect(gDecor, 0, 0, 450, 450, "url(#pWood)");
    rect(gDecor, 250, 250, 200, 200, "#e2e7dd");
    for (let k = 275; k < 450; k += 25) { line(gDecor, `M${k} 250V450`, "#c8d0c4", 0.7); line(gDecor, `M250 ${k}H450`, "#c8d0c4", 0.7); }
    for (const y of [108, 151, 255, 298]) rect(gDecor, 204, y, 15, 40, "#b89a79", 2, "#7d6240");
    for (const x of [17, 54, 163, 252, 363, 400]) rect(gDecor, x, 208, 33, 11, "#86a4a3", 2, "#547075");
    rect(gDecor, 12, 12, 86, 86, "#8d6546", 5); rect(gDecor, 16, 17, 78, 76, "#faf8eb", 4);
    rect(gDecor, 16, 42, 78, 51, "#5d9196", 3); rect(gDecor, 22, 22, 28, 16, "#fffdf7", 4, "#c5cfc8"); rect(gDecor, 56, 22, 28, 16, "#fffdf7", 4, "#c5cfc8");
    for (const x of [105, 152, 255, 302, 349]) rect(gDecor, x, x < 200 ? 10 : 405, 45, 34, "#cba681", 2, "#856247");
    rect(gDecor, 305, 11, 133, 36, "#b0865d", 3, "#7f5e41");
    rect(gDecor, 404, 52, 34, 38, "#86a8a2", 7, "#52726c");
    rect(gDecor, 12, 255, 35, 137, "#4d7570", 7); rect(gDecor, 12, 399, 137, 38, "#4d7570", 7);
    rect(gDecor, 368, 254, 56, 91, "#bf8a52", 10, "#855e3b");
    rect(gDecor, 395, 404, 44, 34, "#94a9a8", 3);
    tree(gDecor, 266, 272, 10); tree(gDecor, 422, 198, 9);
    label(gDecor, 341, 155, "书房", "Study"); label(gDecor, 309, 327, "餐厨区", "Kitchen");

    const gRoads = mkGroup(showRoads);
    const walls = "M5 5H445V445H5ZM225 5V45M225 105V345M225 405V445M5 225H95M155 225H295M355 225H445";
    line(gRoads, walls, "#b3a48c", 14); line(gRoads, walls, "#384e5a", 10);
    for (const d of ["M101 225V177A48 48 0 0 1 149 225", "M301 225V177A48 48 0 0 1 349 225",
      "M225 51H273A48 48 0 0 1 225 99", "M225 351H273A48 48 0 0 1 225 399"]) line(gRoads, d, "#827054", 1.6, "4 3");

    const gTraffic = mkGroup(showTraffic);
    for (const [y, base, rim] of [[103, "#edc678", "#b07829"], [253, "#d1735b", "#943a26"]]) {
      rect(gTraffic, 53, y, 144, 94, base, 4, rim, 1.5);
      rect(gTraffic, 57, y + 4, 136, 86, "url(#pRug)", 2, "#fff0cc", 1);
    }
    label(gTraffic, 125, 154, "薄地毯", "Thin rug"); label(gTraffic, 125, 304, "厚地毯", "Thick rug");
  } else if (key === "hex") {
    // 大航海复古群岛海图（坐标严格对齐 7×7 六边形蜂巢）
    rect(svg, 0, 0, 450, 450, "url(#gSea)");
    rect(svg, 0, 0, 450, 450, "url(#pWaves)");
    rect(svg, 8, 8, 434, 434, "none", 6, "#325b68", 1.6);
    const hl = hexLayout(7, 7);
    const gDecor = mkGroup(showDecor);
    // 罗盘辐射航向线（置于左下开阔水域，避免裁剪与岛屿遮挡）
    for (let a = 0; a < 12; a++) {
      const ang = (Math.PI / 6) * a;
      line(gDecor, `M132 406L${(132 + Math.cos(ang) * 500).toFixed(1)} ${(406 + Math.sin(ang) * 500).toFixed(1)}`, "#244e5c", 0.65, "4 6");
    }
    compass(gDecor, 132, 406, 17, "#244e5c");
    // 6 座火山岛屿（对应 terrain=0 的六边形格）
    const islands = [[0, 0, 1.05], [6, 0, 1.05], [2, 2, 0.92], [4, 4, 0.92], [0, 6, 1.0], [6, 6, 1.0]];
    for (const [c, r, sc] of islands) {
      const [cx, cy] = hl.center(r * 7 + c), rad = hl.r * 0.88 * sc;
      dot(gDecor, cx, cy, rad + 12, "#b5e0dd66", "#d8f4ee", "none", 1.5);
      dot(gDecor, cx, cy, rad + 5, "#ead9ac");
      shape(gDecor, `M${cx - rad} ${cy + 2}Q${cx - rad * 0.4} ${cy - rad} ${cx + rad * 0.15} ${cy - rad * 0.85}T${cx + rad * 0.95} ${cy + 3}Q${cx + rad * 0.25} ${cy + rad * 0.95} ${cx - rad * 0.4} ${cy + rad * 0.7}Z`, "#6f9f63", "#496f44", 1.4);
      shape(gDecor, `M${cx - rad * 0.45} ${cy}Q${cx} ${cy - rad * 0.62} ${cx + rad * 0.42} ${cy + 1}Q${cx} ${cy + rad * 0.4} ${cx - rad * 0.45} ${cy}Z`, "#99be78");
      tree(gDecor, cx - 5, cy - 3, 5.5); tree(gDecor, cx + 6, cy + 4, 4.5);
    }
    label(gDecor, 225, 36, "翡翠北航道", "Emerald North Channel", "#143d4a");
    label(gDecor, 294, 418, "南群岛", "South Isles", "#143d4a");

    const gRoads = mkGroup(showRoads);
    const [px, py] = hl.center(3 * 7 + 1), [bx, by] = hl.center(3 * 7 + 5);
    const northPts = [hl.center(22), hl.center(14), hl.center(8), hl.center(9), hl.center(10), hl.center(18), hl.center(26)];
    line(gRoads, "M" + northPts.map(p => p.map(v => v.toFixed(1)).join(" ")).join("L"), "#fff8dc", 4.5, "7 6");
    line(gRoads, `M${px.toFixed(1)} ${py.toFixed(1)}L${bx.toFixed(1)} ${by.toFixed(1)}`, "#f2d694", 3.5, "5 5");
    // 西港码头与东崖灯塔（偏置避让 P/B 标牌）
    rect(gRoads, px - 28, py + 14, 22, 7, "#825434", 2);
    rect(gRoads, bx + 20, by - 14, 9, 24, "#fffef8", 2, "#b23b24", 1.4);
    rect(gRoads, bx + 20, by - 7, 9, 6, "#b23b24");
    dot(gRoads, bx + 24.5, by - 17, 5, "#ffe482");
    label(gRoads, px - 6, py + 36, "西港", "West Port", "#1a3c48");
    label(gRoads, bx + 8, by + 36, "灯塔", "Lighthouse", "#7a2417");

    const gTraffic = mkGroup(showTraffic);
    const [sx, sy] = hl.center(3 * 7 + 3);
    dot(gTraffic, sx + 10, sy, 86, "url(#gStorm)", "#b0442a", "6 5", 1.6);
    for (const [c, r] of [[2, 3], [2, 4], [4, 2]]) {
      const [rx, ry] = hl.center(r * 7 + c);
      dot(gTraffic, rx, ry, hl.r * 0.72, "#f0b94a66", "#b87a1c", "4 3", 1.4);
    }
    for (let k = 0; k < 3; k++) {
      const rad = 18 + k * 14;
      shape(gTraffic, `M${(sx - rad).toFixed(1)} ${sy.toFixed(1)}A${rad} ${rad * 0.72} 0 1 1 ${(sx + rad * 0.75).toFixed(1)} ${(sy + rad * 0.45).toFixed(1)}`, "none", "#8f2419", 2.2 - k * 0.4);
    }
    label(gTraffic, sx + 10, sy + 52, "暗礁风暴眼", "Storm Vortex", "#751b12");
  } else if (key === "metro") {
    // 极简主义现代轨道拓扑图（对应 14 站不规则加权图）
    rect(svg, 0, 0, 450, 450, "url(#gMetroBg)");
    const nodes = Maze.Engine.METRO_NODES, edges = Maze.Engine.METRO_EDGES;
    const gDecor = mkGroup(showDecor);
    shape(gDecor, "M-10 340Q120 295 210 198T460 112L460 156Q310 218 228 242T-10 386Z", "#a8d8dc88");
    shape(gDecor, "M165 44Q230 22 292 56Q264 114 190 112Z", "#c6deb388");
    shape(gDecor, "M304 344Q360 326 422 364Q396 424 316 406Z", "#c6deb388");
    for (const r of [95, 175]) dot(gDecor, 225, 225, r, "none", "#b8beb3", "3 5", 1);
    label(gDecor, 405, 130, "清江", "Qing River", "#34727c", 11.5);
    compass(gDecor, 412, 406, 15, "#3a545d");

    const lineColors = { old: "#c44530", exp: "#0b7b76", south: "#d18a20", cross: "#6a7b8c" };
    const gRoads = mkGroup(showRoads);
    for (const [u, v, , kind] of edges) {
      const a = nodes[u], b = nodes[v];
      line(gRoads, `M${a.x} ${a.y}L${b.x} ${b.y}`, "#ffffff", kind === "cross" ? 6 : 9);
      line(gRoads, `M${a.x} ${a.y}L${b.x} ${b.y}`, lineColors[kind], kind === "cross" ? 3.2 : 6.2, kind === "cross" ? "6 4" : "none");
    }
    for (const nd of nodes) {
      dot(gRoads, nd.x, nd.y, nd.hub ? 9 : 6, "#fffdf8", "#1f3d47", "none", nd.hub ? 3 : 2.2);
      const [lx, ly] = metroLabelOffset(nd);
      label(gRoads, nd.x + lx, nd.y + ly, nd.zh, nd.en, "#1c3842", 11.5);
    }
    label(gRoads, 215, 38, "北环快线", "North Express", "#08635f", 12);
    label(gRoads, 242, 418, "南湾观光线", "South Scenic", "#9a600e", 11.5);

    const gTraffic = mkGroup(showTraffic);
    for (const [u, v, wt, kind] of edges) {
      const a = nodes[u], b = nodes[v], mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      if (kind === "old") line(gTraffic, `M${a.x} ${a.y}L${b.x} ${b.y}`, "#dc493255", 16);
      const bg = wt >= 6 ? "#c23b26" : wt >= 4 ? "#c98316" : "#0b726e";
      rect(gTraffic, mx - 12, my - 9, 24, 17, bg, 8, "#fffef8", 1.4);
      gTraffic.append(svgNode("text", { x: mx, y: my + 3.5, "text-anchor": "middle", fill: "#ffffff", "font-size": 10.5, "font-weight": 800 }, String(wt)));
    }
    label(gTraffic, 294, 198, "旧城限速段", "Slow Old-Town Line", "#8f2214", 11.5);
  }
}

/** 轨道站点智能标注偏移（彻底避免与 P/B 标牌、线路与纵横连边碰撞） */
function metroLabelOffset(nd) {
  const map = {
    0: [0, 31], 1: [0, 22], 2: [26, -15], 3: [0, 22], 4: [0, 31],
    5: [-24, -14], 6: [0, 24], 7: [24, -14], 8: [-24, 18], 9: [-14, 22],
    10: [12, 22], 11: [26, 16], 12: [-28, -10], 13: [30, -4]
  };
  return map[nd.id] || [0, 21];
}
