/**
 * [INPUT]: 依赖外部传入的 svgNode 构造器、翻译函数 t(zh, en) 及 Maze.Engine（供电子鼠视图调用）
 * [OUTPUT]: 对外提供 drawMissionScene(svg, key, helpers, layers) 与 renderReality(...)
 * [POS]: 单元一独立实践课（mission.html）的场景图层与电子鼠现实检验渲染模块
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
"use strict";

function drawMissionScene(svg, key, helpers, layers = {}) {
  const { svgNode, t } = helpers;
  const showDecor = layers.decor !== false;
  const showRoads = layers.roads !== false;
  const showTraffic = layers.traffic !== false;

  const mkGroup = (visible) => {
    const g = svgNode("g", visible ? {} : { opacity: "0.06" });
    svg.append(g);
    return g;
  };
  const rect = (host, x, y, width, height, fill, rx = 0, stroke = "none") =>
    host.append(svgNode("rect", { x, y, width, height, fill, rx, stroke }));
  const dot = (host, cx, cy, r, fill, stroke = "none", dash = "none") =>
    host.append(svgNode("circle", { cx, cy, r, fill, stroke, "stroke-width": 1.6, "stroke-dasharray": dash }));
  const shape = (host, d, fill, stroke = "none", width = 1, dash = "none") =>
    host.append(svgNode("path", { d, fill, stroke, "stroke-width": width, "stroke-linejoin": "round", "stroke-linecap": "round", "stroke-dasharray": dash }));
  const line = (host, d, color, w, dash) => shape(host, d, "none", color, w, dash);
  const label = (host, x, y, zh, en, fill = "#314f4e") => host.append(svgNode("text", {
    x, y, fill, "font-size": 13, "font-weight": 700, "font-family": "system-ui, sans-serif", "text-anchor": "middle",
    stroke: "#fffcf0", "stroke-width": 3, "paint-order": "stroke"
  }, t(zh, en)));
  const tree = (host, x, y, r = 9) => {
    dot(host, x + 3, y + 4, r, "#30453933");
    dot(host, x, y, r, "#558666");
    dot(host, x - r * 0.15, y - r * 0.16, r * 0.84, "#7fa765");
    dot(host, x - r * 0.34, y - r * 0.36, r * 0.43, "#a4c879");
  };

  if (key === "city") {
    rect(svg, 0, 0, 450, 450, "#e9e6da");
    const gDecor = mkGroup(showDecor);
    shape(gDecor, "M89 0H344Q323 25 341 71L356 102H98Q112 61 89 0", "#b5d4a3");
    line(gDecor, "M100 24Q153 19 174 60T246 70Q296 45 338 61", "#fff2cc", 7);
    shape(gDecor, "M200 33C176 5 275 1 293 30S262 48 247 66Q219 88 215 62Z", "#7cbac0", "#deefdc", 3);
    line(gDecor, "M256 22h16m-8 7h14m-56 22h10", "#d4f1eb", 2);
    const roofs = ["#bf896e", "#90a4ac", "#bbaa92", "#82999b"];
    const block = (x, y, w, h, kind) => {
      rect(gDecor, x + 4, y + 6, w, h, "#41536033", 3);
      rect(gDecor, x, y + 3, w, h, "#787f81", 3);
      rect(gDecor, x, y, w, h, roofs[kind], 2, "#fffbeb");
      if (kind % 2 === 0) {
        shape(gDecor, `M${x} ${y}h${w}l-7 ${h / 2}h${14 - w}Z`, "#fff5d744");
        line(gDecor, `M${x + 7} ${y + h / 2}h${w - 14}`, "#fff4e1", 1.3);
      } else {
        rect(gDecor, x + 5, y + 5, w - 10, h - 10, "#cee0e0", 1);
        for (let i = 8; i < w - 12; i += 11) rect(gDecor, x + i, y + 8, 7, h - 16, "#728e9b", 1);
      }
    };
    [[9, 12, 38, 42, 0], [10, 65, 46, 34, 1], [374, 7, 62, 28, 3], [389, 47, 47, 49, 2],
      [9, 148, 44, 43, 2], [97, 151, 40, 42, 1], [316, 148, 37, 45, 0], [399, 153, 40, 38, 3],
      [14, 250, 38, 64, 3], [98, 260, 41, 36, 0], [313, 250, 39, 44, 1], [399, 256, 40, 62, 2],
      [95, 347, 58, 49, 2], [175, 354, 41, 30, 3], [254, 350, 48, 37, 0], [316, 351, 38, 47, 3],
      [30, 420, 59, 22, 1], [124, 416, 50, 25, 0], [248, 404, 60, 35, 1], [354, 414, 66, 25, 2]
    ].forEach(args => block(...args));
    for (const x of [190, 240]) for (const y of [191, 241]) block(x, y, 20, 18, 1);
    for (const [x, y] of [[110, 72], [125, 46], [161, 20], [186, 88], [271, 79], [304, 21], [322, 84], [298, 91],
      [24, 332], [42, 359], [22, 380], [401, 349], [417, 369], [364, 413], [155, 300], [303, 303], [24, 201]]) tree(gDecor, x, y);
    for (const [x, y] of [[116, 86], [143, 87], [312, 62], [63, 108], [127, 245], [388, 315], [341, 311], [48, 378]]) tree(gDecor, x, y, 6);
    for (const x of [93, 357]) {
      rect(gDecor, x - 4, 133, 9, 20, "#344b52", 3);
      dot(gDecor, x + 0.5, 139, 2.5, "#e58467"); dot(gDecor, x + 0.5, 147, 2.5, "#79edbb");
    }
    label(gDecor, 220, 97, "湖滨公园", "Lakeside Park");

    const gRoads = mkGroup(showRoads);
    const roads = "M-5 125H455M-5 225H455M75 -5V355Q75 389 42 401L-5 418M355 -5Q352 59 375 97V336Q375 395 455 406M75 325H375M175 125V325M275 125V325M225 125V325M175 175H275M175 275H275";
    line(gRoads, roads, "#c3c2b7", 22); line(gRoads, roads, "#fffef7", 19);
    line(gRoads, roads, "#6c706e66", 1, "5 6");
    for (const x of [56, 90, 356, 390]) line(gRoads, `M${x} 117v16m4 -16v16`, "#929d99", 2, "2 2");
    label(gRoads, 225, 129, "北环路", "North Loop");
    label(gRoads, 225, 310, "南街", "South St");

    const gTraffic = mkGroup(showTraffic);
    line(gTraffic, "M100 225H350M205 325H245", "#edb54c", 18);
    line(gTraffic, "M154 225H296M175 159V291M225 159V291M275 159V291M175 175H275M175 275H275", "#dc6a50", 18);
    const car = (x, y, color) => {
      rect(gTraffic, x - 7, y - 4, 15, 8, "#46332266", 2);
      rect(gTraffic, x - 7, y - 5, 14, 8, color, 2, "#764233");
      rect(gTraffic, x - 4, y - 4, 8, 6, "#335065", 1);
      rect(gTraffic, x - 2, y - 4, 4, 6, color);
    };
    for (const y of [175, 225, 275]) {
      for (const x of [174, 192, 211, 230, 249, 268]) car(x, y - 3, x % 2 ? "#fff3c9" : "#a83129");
      for (const x of [183, 222, 259]) car(x, y + 6, "#f6cf73");
    }
    for (const [x, y] of [[122, 225], [321, 225], [224, 325], [147, 128], [344, 122]]) car(x, y, "#fffaed");
  } else if (key === "tower") {
    rect(svg, 0, 0, 450, 450, "#c4d29c");
    const gDecor = mkGroup(showDecor);
    shape(gDecor, "M0 0H140Q108 64 55 65T0 146ZM450 450H275Q350 426 342 372T450 296Z", "#a2bd83");
    line(gDecor, "M-9 157Q26 123 64 146T154 114M320 370Q346 325 400 335T458 313", "#dae3ad", 3);
    for (const [x, y, r] of [[13, 23, 17], [41, 29, 14], [18, 52, 18], [59, 12, 9], [119, 38, 12], [173, 110, 11],
      [393, 96, 18], [422, 105, 17], [431, 76, 16], [369, 74, 10], [293, 119, 10], [282, 136, 13], [95, 171, 10],
      [35, 228, 12], [15, 207, 15], [126, 239, 10], [303, 413, 14], [355, 313, 12], [427, 407, 16], [404, 431, 17],
      [379, 413, 12], [416, 385, 11], [17, 421, 15], [36, 408, 11], [101, 390, 10], [115, 423, 12]]) tree(gDecor, x, y, r);
    for (const x of [26, 77]) {
      shape(gDecor, `M${x} 367l20 -27l22 27Z`, "#fbefce", "#776744", 2);
      shape(gDecor, `M${x + 20} 340l8 27h14Z`, "#cf8655");
      shape(gDecor, `M${x + 12} 367l6 -15l6 15Z`, "#624f40");
    }
    rect(gDecor, 331, 170, 86, 44, "#746451", 3);
    rect(gDecor, 336, 165, 76, 42, "#eadab5", 2, "#877558");
    for (const x of [330, 389]) {
      rect(gDecor, x, 152, 30, 55, "#c8b795", 2, "#796b5a");
      shape(gDecor, `M${x - 4} 153l19 -30l19 30Z`, "#416789", "#35485a", 2);
      rect(gDecor, x + 12, 163, 6, 15, "#50493c", 3);
    }
    shape(gDecor, "M362 209V193a13 13 0 0 1 26 0V209Z", "#493929");
    line(gDecor, "M375 165V116", "#665746", 2);
    shape(gDecor, "M375 116l27 8l-27 8Z", "#236780");

    const gRoads = mkGroup(showRoads);
    const route = "M75 325Q57 282 108 276L182 275H280Q327 284 375 225M75 325Q27 201 74 110Q87 74 134 75H287Q377 68 375 225";
    line(gRoads, route, "#aa956a", 22); line(gRoads, route, "#e8cf95", 19); line(gRoads, route, "#f9e3ad", 3, "6 7");
    const river = "M224 -10C208 67 241 129 224 196S223 276 224 336Q231 411 219 460";
    line(gRoads, river, "#8c9f77", 60); line(gRoads, river, "#ead3a4", 54); line(gRoads, river, "#4c96a4", 49); line(gRoads, river, "#6bbbc1", 39);
    line(gRoads, "M216 10q-4 17 1 29m13 65q4 21 0 46m-9 49q-6 15 -5 31m18 128q1 18 -5 33m-11 18l-5 24", "#bde3d5", 2);
    for (const y of [75, 275]) {
      rect(gRoads, 188, y - 15, 75, 36, "#1b475655", 3);
      rect(gRoads, 185, y - 17, 80, 34, "#875836", 3);
      for (let x = 187; x < 264; x += 8) rect(gRoads, x, y - 14, 7, 28, x % 3 ? "#d6a869" : "#edc991", 1);
      for (const x of [187, 262]) for (const dy of [-15, 15]) dot(gRoads, x, y + dy, 4, "#754a31", "#f5d298");
    }
    label(gRoads, 224, 47, "北桥", "North bridge"); label(gRoads, 224, 246, "南桥", "South bridge");

    const gTraffic = mkGroup(showTraffic);
    dot(gTraffic, 225, 325, 120, "#fbc85250", "#b08426", "6 6");
    dot(gTraffic, 225, 325, 80, "#d9533f57", "#a83b29", "6 4");
    shape(gTraffic, "M201 316l9 -17l20 -3l16 13l5 18l-13 21l-19 6l-16 -13Z", "#827c69", "#f2cb86", 2);
    dot(gTraffic, 225, 325, 22, "#d4b692", "#64533e"); dot(gTraffic, 225, 325, 16, "#af382a", "#fff4db");
    line(gTraffic, "M225 325l-16 -22", "#493c38", 12); line(gTraffic, "M225 325l-16 -22", "#655d58", 7);
    dot(gTraffic, 225, 325, 8, "#e7b164", "#6c392e");
    label(gTraffic, 225, 367, "敌方炮台", "Enemy cannon", "#7b281d");
  } else if (key === "palace") {
    rect(svg, 0, 0, 450, 450, "#ede4cf");
    const gRoads = mkGroup(showRoads);
    rect(gRoads, 46, 46, 358, 358, "#c5cd9e", 15);
    const road = "M39 25H411Q425 25 425 39V411Q425 425 411 425H39Q25 425 25 411V39Q25 25 39 25Z";
    line(gRoads, road, "#c5b89c", 28); line(gRoads, road, "#fff9e8", 25);
    rect(gRoads, 81, 50, 288, 350, "#6badac", 10, "#407f83");
    rect(gRoads, 86, 55, 278, 340, "none", 7, "#a8d7c8");
    rect(gRoads, 96, 62, 258, 326, "#e2cf9f", 4);
    rect(gRoads, 103, 69, 244, 312, "#984032", 2, "#6c3830");
    rect(gRoads, 109, 75, 232, 300, "#ebd6ad", 1, "#79352d");
    for (const d of ["M224 47V89", "M225 361V401", "M48 275H124", "M326 275H402"]) { line(gRoads, d, "#9e8b6f", 15); line(gRoads, d, "#f5e6c9", 11); }
    shape(gRoads, "M388 59l-8 21l8 -5l8 5Z", "#304f52");
    label(gRoads, 388, 54, "北", "N");
    label(gRoads, 225, 56, "神武门", "Shenwu Gate");
    label(gRoads, 103, 255, "西华门", "Xihua Gate"); label(gRoads, 347, 255, "东华门", "Donghua Gate");
    label(gRoads, 225, 403, "午门", "Meridian Gate");

    const gDecor = mkGroup(showDecor);
    for (const x of [63, 387]) for (const y of [98, 136, 177, 214, 245, 318, 364]) { tree(gDecor, x, y, 9); tree(gDecor, x + 5, y + 11, 6); }
    const hall = (x, y, w, h) => {
      const l = x - w / 2, r = x + w / 2, top = y - h;
      rect(gDecor, l + 3, y - 2, w - 3, 10, "#5b33284d", 2);
      rect(gDecor, l + 4, y - 5, w - 8, 11, "#a83826", 1, "#733628");
      shape(gDecor, `M${l} ${y - 3}Q${l + w * 0.2} ${y - 2} ${l + w * 0.25} ${top}H${r - w * 0.25}Q${r - w * 0.2} ${y - 2} ${r} ${y - 3}Q${x} ${y + 2} ${l} ${y - 3}Z`, "#e99729", "#975021");
      shape(gDecor, `M${l + w * 0.25} ${top}H${r - w * 0.25}L${r - w * 0.14} ${y - 3}H${l + w * 0.14}Z`, "#fac759");
    };
    line(gDecor, "M225 83V368", "#fff3d7", 12);
    for (const x of [143, 307]) for (const y of [101, 153, 205, 312]) {
      rect(gDecor, x - 27, y - 14, 54, 46, "#e2c798", 1, "#ae6350");
      hall(x, y + 1, 36, 10); hall(x, y + 22, 24, 8);
    }
    rect(gDecor, 180, 85, 90, 35, "#a3b880", 2, "#a58352");
    for (const [y, w] of [[132, 48], [154, 29], [177, 52], [219, 58], [268, 85], [311, 60]]) hall(225, y, w, 14);
    for (const x of [104, 346]) for (const y of [72, 379]) { hall(x, y, 36, 10); hall(x, y - 7, 27, 10); }
    for (const x of [103, 347]) hall(x, 275, 34, 13);
    hall(225, 74, 46, 12); hall(225, 374, 56, 13);

    const gTraffic = mkGroup(showTraffic);
    line(gTraffic, "M152 425H298", "#f2af8a", 25);
    for (let i = 0; i < 15; i++) {
      const x = 157 + 9.7 * i, y = 425 + Math.sin(i * 4) * 4;
      line(gTraffic, `M${x} ${y + 3}v-5`, ["#9d3a28", "#3d6473", "#ba6121"][i % 3], 5);
      dot(gTraffic, x, y - 5, 2.6, "#594135");
    }
  } else if (key === "house") {
    rect(svg, 0, 0, 450, 450, "#f0dfc3");
    const gDecor = mkGroup(showDecor);
    for (let y = 14; y < 450; y += 15) line(gDecor, `M0 ${y}H450`, "#d2b48c", 0.7);
    rect(gDecor, 250, 250, 200, 200, "#e3e7dd");
    for (const y of [108, 151, 255, 298]) rect(gDecor, 204, y, 15, 40, "#b89a79", 2, "#826745");
    for (const x of [17, 54, 163, 252, 363, 400]) rect(gDecor, x, 208, 33, 11, "#8ea8a6", 2, "#5c777c");
    rect(gDecor, 11, 11, 86, 86, "#976f4f", 4); rect(gDecor, 15, 16, 78, 77, "#faf8eb", 5);
    rect(gDecor, 15, 41, 78, 52, "#689a9d", 3);
    for (const x of [105, 152, 255, 302, 349]) rect(gDecor, x, x < 200 ? 10 : 405, 45, 34, "#caa681", 2, "#8a674c");
    rect(gDecor, 305, 11, 133, 36, "#b38960", 3, "#846345");
    rect(gDecor, 404, 52, 34, 38, "#8dada7", 7, "#597973");
    rect(gDecor, 12, 255, 35, 137, "#577d78", 7); rect(gDecor, 12, 399, 137, 38, "#577d78", 7);
    rect(gDecor, 368, 254, 56, 91, "#be8c55", 10, "#8a623e");
    rect(gDecor, 395, 404, 44, 34, "#9aaead", 3);
    label(gDecor, 341, 155, "书房", "Study"); label(gDecor, 309, 327, "餐厨区", "Kitchen");

    const gRoads = mkGroup(showRoads);
    const walls = "M5 5H445V445H5ZM225 5V45M225 105V345M225 405V445M5 225H95M155 225H295M355 225H445";
    line(gRoads, walls, "#b8aa93", 14); line(gRoads, walls, "#425763", 10);
    for (const d of ["M101 225V177A48 48 0 0 1 149 225", "M301 225V177A48 48 0 0 1 349 225",
      "M225 51H273A48 48 0 0 1 225 99", "M225 351H273A48 48 0 0 1 225 399"]) line(gRoads, d, "#8a785d", 1.6);

    const gTraffic = mkGroup(showTraffic);
    for (const [y, base, rim] of [[103, "#edc77d", "#b37d31"], [253, "#cf7860", "#97402c"]]) {
      rect(gTraffic, 53, y, 144, 94, base, 4, rim);
      rect(gTraffic, 59, y + 6, 132, 82, "none", 2, "#fff0cc");
    }
    label(gTraffic, 125, 154, "薄地毯", "Thin rug"); label(gTraffic, 125, 304, "厚地毯", "Thick rug");
  }
}

/* =========================================================================
 * 现实检验 · 电子鼠赛道渲染与实时发车动画（默认直接进入「经典赛道」）
 * ========================================================================= */
function renderReality({ group, button, table, prompt }) {
  const m = mission, classic = m.track === "classic", config = { ...mouseSettings, turn: m.turn };
  const plan = classic ? Engine.mousePlan() : effectivePlan(m);
  const race = Engine.mouseRace(plan, config);
  const original = getCompare(m, 9).rows.find(r => r.algo === m.algo);
  const red = classic ? race.shortest : race.fastest && original?.found && Engine.mouseTiming(original.path, config);
  const teal = classic ? race.outer : race.fastest;
  const a = classic ? t("近路", "Shortcut") : missionAlgos[m.algo], b = classic ? t("外圈", "Outer") : t("按用时重算", "Fastest");

  $("missionTabs").hidden = true;
  $("missionSteps").hidden = true;
  const row = group();
  for (const [k, zh, en] of [["classic", "经典赛道（默认）", "Test track (default)"], ["own", "拓展 · 原图复赛", "Ext · My route"]]) {
    button(row, t(zh, en), () => { m.track = k; m.timed = false; renderMission(); }, m.track === k);
  }
  $("missionTitle").textContent = t("现实检验 · 电子鼠", "Reality check · Robot mouse");
  document.title = $("missionTitle").textContent + " · OCC";
  $("missionBack").textContent = t("返回规模对比", "Back to scale");
  prompt(
    classic ? t("10 格转 4 次，20 格转 2 次，谁先到？", "10 steps and 4 turns, or 20 and 2?")
      : t("拓展：去掉路况只看转弯，刚才选的路线还最快吗？", "Extension: ignoring traffic, is your route still fastest?"),
    classic ? t("两条固定路线。小车要加速，拐弯前要刹停。只改每弯耗时，再比一次。", "Two fixed routes. The robot accelerates and brakes to turn. Change only turn time.")
      : t("保留障碍、铺成同种地板。红线沿用 " + a + "，青线按加减速与转向耗时重算。", "Keep walls on uniform floor. Red follows " + a + "; teal optimizes drive + turn time.")
  );
  $("missionLegend").textContent = t("红 · ", "Red · ") + a + t("　青 · ", "　Teal · ") + b +
    t("　每格 18 厘米，转角刹停，每弯 " + m.turn.toFixed(2) + " 秒", "　18 cm cells, stop at corners, " + m.turn.toFixed(2) + " s/turn");
  $("missionPhoto").hidden = $("missionCells").hidden = true;

  const svg = svgNode("svg", { viewBox: "0 0 450 450", role: "img", "aria-label": t("电子鼠赛道", "Robot track") });
  const center = id => [25 + 50 * (id % 9), 425 - 50 * Math.floor(id / 9)];
  svg.append(svgNode("rect", { width: 450, height: 450, fill: "#173642" }));
  for (let id = 0; id < 81; id++) {
    const [cx, cy] = center(id);
    svg.append(svgNode("rect", { x: cx - 24, y: cy - 24, width: 48, height: 48, rx: 4, fill: plan.terrain[id] ? "#f4f0e4" : "#23495a" }));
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
    svg.append(svgNode("circle", { cx, cy, r: 16, fill: "#132f39", stroke: "white", "stroke-width": 2 }),
      svgNode("text", { x: cx, y: cy + 6, fill: "white", "font-weight": 700, "text-anchor": "middle" }, label));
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
