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

  const mkGroup = visible => { const g = svgNode("g", visible ? {} : { display: "none" }); svg.append(g); return g; };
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

  const group = (host, transform) => {
    const g = svgNode("g", { transform });
    host.append(g);
    return g;
  };
  const sail = (host, x, y, angle, scale = 1) => {
    const g = group(host, `translate(${x} ${y}) rotate(${angle}) scale(${scale})`);
    line(g, "M-18 6q10 6 28 1m-20 6h10", "#d1fbeb", 1.4);
    shape(g, "M-11 3H13L7 8H-7Z", "#a94331", "#723e33", .7);
    line(g, "M-2 3V-18", "#345866", 1.6);
    shape(g, "M0 -17L12 1H0ZM-4 -11L-12 1H-4Z", "#fff9df");
    shape(g, "M0 -17V-12L7 -7Z", "#e9955a");
  };
  const grove = (host, x, y, count, spread = 16) => {
    for (let i = 0; i < count; i++) {
      const a = i * 2.4, r = spread * Math.sqrt(i / count);
      tree(host, x + Math.cos(a) * r, y + Math.sin(a) * r * .7, 4 + i % 4);
    }
  };
  const building = (host, x, y, w, h, floors, kind) => {
    const g = group(host, `translate(${x} ${y})`);
    const roof = ["#c5513a", "#418b95", "#d88b3b", "#547281"][kind], wall = floors * 7 + 2;
    shape(g, `M0 0h${w}l8 6v${h + wall}H6Z`, "#29465138");
    rect(g, 0, h, w, wall, "#fff3d3", 1, "#996d55", .7);
    rect(g, w - 5, h, 5, wall, "#bd866a");
    for (let f = 0; f < floors; f++) {
      const yy = h + f * 7;
      rect(g, 0, yy, w, 2, "#7c4c4360");
      for (let u = 3; u < w - 6; u += 6) rect(g, u, yy + 3, 3.3, 4, "#446478", .4);
    }
    rect(g, -1, 0, w + 2, h, roof, 1, "#fff8e0", 1);
    if (kind % 2) {
      rect(g, 2, 3, w - 4, h - 6, "#bfd7cf", 1);
      for (let u = 5; u < w - 8; u += 7) rect(g, u, 5, 4.8, h - 10, roof);
    } else {
      shape(g, `M0 0H${w}l-6 ${h / 2}H6Z`, "#ffe4a660");
      for (let u = 3; u < w; u += 4) line(g, `M${u} 1v${h - 2}`, "#ffe6b848", .8);
      line(g, `M5 ${h / 2}h${w - 10}`, "#fff1b4", 1.4);
      rect(g, w - 8, 2, 4, 6, "#914933", .4, "#ffe6ca", .7);
    }
  };

  if (key === "city") {
    rect(svg, 0, 0, 450, 450, "#efdfbd");
    const land = mkGroup(showDecor);
    shape(land, "M0 0H450V86Q337 104 260 98T0 105Z", "#9fc576");
    shape(land, "M0 0H377Q368 18 337 24C289 25 316 63 263 70S177 51 148 77Q99 99 0 73Z", "#f9e6ae");
    shape(land, "M0 0H366C348 29 302 2 288 41S202 45 149 69Q98 93 0 67Z", "#328994");
    shape(land, "M0 0H350C312 16 296 6 281 30S159 34 133 55Q77 77 0 51Z", "#4baeb1");
    for (let i = 0; i < 38; i++) {
      const x = i * 79 % 273, y = (i * 17 % 30) + (x < 125 ? 13 : 0);
      line(land, `M${x} ${y}q4 -2 10 0t8 0`, "#b9eee4", .8);
    }
    sail(land, 75, 35, -12); sail(land, 188, 27, 12, .75);
    line(land, "M-6 92C110 109 132 78 190 76S320 118 355 53Q380 24 456 41", "#fff0c6", 6);
    for (const [x,y,len] of [[29,72,29],[120,80,26],[242,69,16]]) {
      rect(land,x-4,y-len,8,len+6,"#965838",1,"#e4bd87",1);
      for (let j=0;j<len;j+=4) line(land,`M${x-3} ${y-j}h6`,"#dfad75",1);
    }
    for (const [x,y] of [[8,86],[51,89],[133,90],[166,66],[275,84],[323,46],[350,22],[374,71],[418,24],[430,80]]) grove(land,x,y,9,21);
    // The lake pavilion and its curved tiled eaves.
    const pavilion=group(land,"translate(324 84)");
    rect(pavilion,-22,-22,44,26,"#894c36",1);
    for(let i=-17;i<=17;i+=11) rect(pavilion,i,-18,6,18,"#ebbd80");
    for(const [y,r] of [[-20,32],[-34,23]]) {
      shape(pavilion,`M${-r} ${y-6}Q-10 ${y} 0 ${y-19}Q9 ${y} ${r} ${y-6}L${r-5} ${y+2}H${5-r}Z`,"#21635e","#f6d586",1.6);
      line(pavilion,`M${-r+4} ${y}H${r-4}`,"#192f43",2);
    }
    dot(pavilion,0,-54,2.7,"#f4b349");
    label(land,212,93,"湖滨公园","Lakeside Park","#285c47",14);

    const streets=mkGroup(showRoads);
    const main="M-6 225H456M-6 124Q87 130 153 119T305 117Q376 130 456 104M75 84V345Q75 390 25 408L-5 420M375 81V338Q375 387 458 390M75 325H375";
    const alleys="M168 122L175 175V275L162 325M225 116V325M282 115L275 175V275L288 325M175 175H275M175 275H275M5 345H70M378 347H451M113 325V454M300 325V455M113 413H300";
    for(const [d,w] of [[main,21],[alleys,13]]) {
      line(streets,d,"#baa584",w+5);line(streets,d,"#fff9e6",w+3);line(streets,d,"#b6b6ae",w);
      line(streets,d,"#fff9e5",1.4,"6 5");
    }
    for(const x of [57,92,356,391])for(const y of [125,225,325])line(streets,`M${x} ${y-8}v16`,"#fff9ea",7,"2 2");
    const town=mkGroup(showDecor);
    for(const [x,y,w,h,f,j] of [
      [4,151,43,29,2,1],[9,189,35,12,1,2],[99,148,29,21,1,0],[131,145,22,24,1,3],
      [300,146,40,27,2,2],[401,136,42,32,3,3],[3,249,43,29,2,0],[102,251,45,24,2,3],
      [303,247,44,19,3,1],[400,247,28,20,3,0],[400,287,44,24,2,2],
      [11,359,38,14,1,1],[56,407,35,17,2,2],[135,349,26,21,2,0],[167,345,45,26,2,3],
      [238,353,41,23,1,1],[314,351,34,14,3,0],[324,397,55,18,2,3],
      [125,428,34,16,1,1],[167,428,33,14,1,0],[215,426,59,23,1,2]
    ])building(town,x,y,w,h,f,j);
    for(const x of [184,234]) for(const y of [136,186,237,287])building(town,x,y,31,13,1,(x/50+y)%3<1?2:0);
    const stall=(x,y,w)=>{
      rect(town,x,y,w,10,"#873c2d",2);
      for(let i=0;i<w-3;i+=5)rect(town,x+i,y,5,8,i%2?"#cc4535":"#fff1cc",1);
    };
    for (const x of [99,299]) {stall(x,192,53);stall(x,286,51);}
    for (const [x,y] of [[4,309],[45,316],[112,179],[154,184],[349,154],[311,180],[14,201],[140,302],[348,298],[419,333],[95,366],[211,393],[260,391],[323,383],[405,366],[388,438]])grove(town,x,y,5,10);
    for(let i=0;i<8;i++)tree(town,135+i*19,398,5);
    compass(town,416,415,19);
    const traffic=mkGroup(showTraffic);
    const car=(x,y,angle,color,bus=false)=>{
      const g=group(traffic,`translate(${x} ${y}) rotate(${angle})`), w=bus?26:14;
      rect(g,1,-2,w,8,"#4b403b77",3);rect(g,0,-4,w,8,color,2.5,"#424749",.8);
      rect(g,2,-3,w-4,6,"#244856",1.5);rect(g,4,-3,w-9,6,color,.6);
      line(g,`M${w-1} -2v4`,"#fdf1be",1.4);
      if(bus)line(g,"M4 -2h15","#fff2c4",2,"2 2");
    };
    const palette=["#eb6139","#f9ce43","#f7f2da","#447a93"];
    for(const [y,start,end] of [[220,113,333],[230,132,321],[174,183,273],[275,185,269]]){
      for(let x=start,i=0;x<end;x+=17,i++)car(x,y,0,palette[(i*3+y)%4]);
    }
    for(const x of [175,225,275])for(const y of [145,189,248,287])car(x,y,90,palette[(x+y)%4]);
    car(129,119,-5,"#f9ecd5");car(339,119,3,"#229998",true);
    car(210,321,0,"#ed6035",true);car(248,330,180,"#fff9e6");car(196,330,180,"#ffd046");
    label(streets,227,120,"北环快路","North Loop","#135567",13.5);
    label(streets,142,330,"南街","South St","#544b3a",12);
    label(traffic,226,205,"商业街","Market St","#86331f",13.5);
  }
  else if (key === "tower") {
    const land = mkGroup(showDecor), water = mkGroup(showRoads), woods = mkGroup(showDecor);
    const road = mkGroup(showRoads), town = mkGroup(showDecor), fire = mkGroup(showTraffic);
    const at = (host, x, y, s = 1) => group(host, `translate(${x} ${y}) scale(${s})`);
    rect(land, 0, 0, 450, 450, "url(#gHillBg)");
    shape(land, "M0 0H450V450H0Z", "#fdd67740");
    shape(land, "M0 0H195Q175 40 148 42T32 145L0 169Z M450 10Q366 32 371 62T450 132Z M0 450V396Q73 414 133 370T192 450Z M450 450V218Q417 268 389 287T278 400L281 450Z", "#90b16c");
    shape(land, "M0 0H138Q98 26 77 30T0 102Z M450 450V295Q402 327 356 352T299 450Z M93 192Q118 116 165 121L196 220Q128 253 93 192Z", "#749863");
    for (let i = 0; i < 88; i++) {
      const x = 6 + (i * 127) % 431, y = 8 + (i * i * 7 + i * 31) % 435;
      line(land, `M${x} ${y}l-2 -4m3 4l2 -5m1 4l3 -2`, i % 3 ? "#78974e99" : "#fff0a6", 1.15);
    }
    const stream = "M221 -40Q212 27 225 77C242 132 211 156 225 205S219 284 222 317S251 385 218 472";
    for (const [width, ink] of [[109, "#91a455"], [100, "#dfbf82"], [92, "#835746"], [73, "#524644"], [61, "#216778"], [50, "#318c9b"], [35, "#4cb9ba"]]) line(water, stream, ink, width);
    for (const side of [-1, 1]) for (let i = 0; i < 16; i++) {
      const y = i * 30 - 14, x = 224 + 8 * Math.sin(y / 39 - 1.1) + side * (50 + 4 * Math.sin(i * 27));
      const rock = group(water, `translate(${x} ${y}) scale(${-side} 1)`);
      shape(rock, "M-4 2L10 -4L21 4L16 19L21 29L3 38L-6 25Z", i % 2 ? "#91634e" : "#af7752", "#694239", 1.2);
      shape(rock, "M-4 2L10 -4L21 4L8 10L-2 8Z", "#f0c387");
      shape(rock, "M8 10L21 4L16 19L21 29L8 34L12 21Z", "#563f42");
      line(rock, "M-2 12l5 9l-3 6M8 28l-2 -4", "#cf9562", 1.6);
      shape(rock, "M-11 -2L-4 3L4 1L9 7L5 16L-3 19L-1 27L-13 33Z", "#aec369");
    }
    for (const [x, y, s] of [[221, 1, .72], [226, 126, 1], [224, 212, .5], [238, 395, .89]]) {
      const fall = at(water, x, y, s);
      shape(fall, "M-21 0Q0 -7 21 0L25 41Q-4 50 -26 41Z", "#a9eee4");
      line(fall, "M-20 35L-16 1M-10 7L-12 28M0 1L1 36M9 11L11 32M16 0L20 35", "#4cbac7", 3.5);
      line(fall, "M-22 23L-20 0Q0 -6 19 0L20 12M-7 1L-8 19M5 29V8", "#ffffef", 2.8);
      for (let i = 0; i < 8; i++) dot(fall, i * 6 - 21, 39 + 3 * Math.cos(i * 4), 4 + i % 4, "#edfcec");
      line(fall, "M-15 49Q-4 53 9 49M6 56l9 -3", "#c8fff0", 2);
    }
    const fir = (x, y, s) => {
      const pine = at(woods, x, y, s);
      shape(pine, "M-12 -3L-3 -8L18 -3L22 2L-4 5Z", "#284b3c42");
      line(pine, "M0 0V-14", "#643f2b", 4);
      shape(pine, "M0 -40L-9 -24L-5 -24L-13 -14L-7 -15L-16 -5Q1 1 16 -5L8 -15L13 -14L6 -24H9Z", "#215849", "#234b36", 1.2);
      shape(pine, "M0 -40L-9 -24L-5 -24L-13 -14L-7 -15L-16 -5L-3 -8L2 -15L-2 -16L2 -25Z", "#54944f");
      line(pine, "M-8 -24L-1 -29M-12 -14L-5 -19M-14 -6L-5 -11", "#a3c561", 1.75);
    };
    for (const [x, y, s] of [[17,29,1.6],[60,29,1.25],[123,23,.9],[164,42,.75],[37,60,1.4],[76,52,.9],[10,91,1.3],[42,106,.9],[17,137,1.2],[285,38,1.05],[322,34,1.45],[356,29,.9],[411,49,1.6],[437,64,1.2],[404,93,.82],[431,115,1],[161,156,1],[132,177,1.33],[107,189,.94],[166,200,1.16],[139,209,.86],[295,222,.92],[19,223,1.1],[6,247,.89],[28,274,1.26],[15,315,.9],[438,278,1.33],[412,303,.92],[380,325,1.23],[431,339,1.65],[347,357,1.36],[315,376,1.06],[400,383,1.64],[360,391,.96],[438,410,1.42],[16,432,1.5],[50,451,1.21],[103,445,.9],[158,440,1.32],[321,437,1.5],[382,442,1.65],[418,451,1.14]]) fir(x,y,s);
    for (const [x,y] of [[22,76],[92,23],[309,26],[420,81],[134,146],[157,214],[294,147],[27,239],[419,314],[379,374],[137,414],[349,427]]) tree(woods,x,y,10);
    for(const [x, y] of [[100,144],[123,232],[41,218],[382,274],[359,87],[399,355],[344,330],[137,339],[122,49]]) {
      for (const [dx,dy] of [[0,0],[4,-4],[-4,-3]]) dot(woods,x+dx,y+dy,1.6,dy?"#fff0bf":"#ea9342");
    }
    const route = "M75 325C66 295 31 241 68 174S59 74 139 75H297C366 75 299 139 319 190Q332 213 375 225M75 325C107 315 108 274 154 275H288Q333 277 375 225";
    for (const [w, ink] of [[21,"#8c7649"],[18,"#f6df9c"],[12,"#e1b676"]]) line(road, route, ink, w);
    line(road, route, "#ffe6a2", 2.3, "4 8");
    const pennant = (host, x, y, ink, s = 1) => {
      const flag = at(host, x, y, s);
      line(flag, "M0 0V-34", "#553c2b", 2.5);
      shape(flag, "M1 -32C10 -36 15 -25 25 -30L19 -23L24 -19C13 -15 12 -23 1 -20Z", ink, "#643c27", 1);
      shape(flag, "M4 -27l4 -3l3 5l-4 2Z", "#fff5b9"); dot(flag, 0, -35, 2.4, "#f9cf74", "#694631", "none", 1);
    };
    for (const y of [75, 275]) {
      const deck = at(road, 225, y);
      shape(deck, "M-56 8H56V34H39Q28 2 -1 13Q-32 3 -40 34H-56Z", "#45382f");
      rect(deck, -56, -15, 112, 34, "#774332", 3, "#4b3125", 2);
      for (let i = 0; i < 12; i++) rect(deck, -54 + 9*i, -12 + i%2, 8, 24, ["#e6ac5c","#fac879","#d2914d"][i%3], .8);
      for (const dy of [-14, 14]) {
        line(deck, `M-54 ${dy}q27 8 54 0t54 0`, "#5b351e", 3);
        for (const x of [-54,0,54]) rect(deck, x-3, dy-4, 6, 10, "#ae6034", 1, "#512f1f", 1.4);
      }
      for (const x of [171,279]) pennant(road, x, y-15, y===75?"#15797c":"#ce4829",.77);
      label(road,225,y-26,y===75?"北桥":"南桥",y===75?"North bridge":"South bridge","#512f24",14);
    }
    const keep = at(town, 375, 204);
    shape(keep,"M-52 -7L-25 -19L30 -16L68 -1L45 10L-11 7Z","#47543369");
    rect(keep,-38,-54,77,53,"#b17d59",2,"#513c35",2);
    for (const [x,y,s] of [[0,-37,1.27],[-30,-7,.94],[31,-7,.94]]) {
      const spire=at(keep,x,y,s);
      rect(spire,-13,-34,26,39,"#ffdfa3",4,"#533e33",2);
      shape(spire,"M3 -34H13V2L3 4Z","#bf875b");
      shape(spire,"M-18 -33Q-7 -46 0 -67Q7 -46 18 -33Q0 -27 -18 -33Z","#16667a","#233b48",2);
      shape(spire,"M0 -64L-2 -32L-13 -34Z","#47acaa");
      line(spire,"M-14 -37Q0 -33 14 -37M-11 -3H11","#ffe178",2);
      rect(spire,-4,-25,6,13,"#3d3734",3); dot(spire,0,-67,2.4,"#ffbd56");
    }
    pennant(keep,0,-121,"#bf3028",.8);
    shape(keep,"M-20 0V-37H-13V-31H-6V-37H6V-31H13V-37H20V0Z","#f3c98c","#624336",2);
    shape(keep,"M-10 0V-15Q-9 -23 0 -26Q10 -22 10 -15V0Z","#453031");
    for(const x of [-5,0,5]) line(keep,`M${x} -17v15`,"#976448",2);
    for (const [x,y] of [[-17,-20],[17,-20],[-12,-29],[7,-31],[-39,-21],[35,-10]]) rect(keep,x,y,5,3,"#ab6945",1);
    const camp=at(town,65,385);
    shape(camp,"M-54 -1L-2 -16L74 -8L82 1L48 7L-23 7Z","#40341d43");
    shape(camp,"M-52 0L-25 -44L-11 -47L17 -2L-8 5Z","#f9e2a3","#673e2c",2);
    line(camp,"M-60 0L-25 -44L22 -4","#725039",1.5);
    shape(camp,"M-25 -44L-9 4L17 -2L-11 -47Z","#c15d2e");
    shape(camp,"M-39 0L-26 -27L-18 2Z","#674231"); pennant(camp,-24,-43,"#187478",.86);
    const wagon=at(camp,42,-14);
    line(wagon,"M-22 1H42","#70452e",5);
    shape(wagon,"M-20 -4Q-24 -29 -9 -29H10Q26 -29 20 -4Z","#fff3cd","#6b4934",2);
    line(wagon,"M-10 -28Q-15 -23 -13 -5M3 -28Q-1 -22 0 -5M14 -27Q11 -21 12 -5","#c29959",2);
    rect(wagon,-23,-8,46,13,"#ae5b2b",2,"#55351e",2);
    for(const x of [-14,15]) {
      const wheel = at(wagon,x,5);
      dot(wheel,0,0,8,"#f5bd5a","#583b2c","none",3);
      line(wheel,"M-7 0H7M-3 -6L3 6M-3 6L3 -6","#975425",1.5);
      dot(wheel,0,0,2.6,"#6f3824");
    }
    const fort=at(fire,225,346);
    shape(fort,"M-21 -30L4 -39L15 -31L28 -28L38 -7L37 15L25 26L6 33L-17 35L-38 24L-44 6L-35 -18Z","#58484b","#383642",2);
    shape(fort,"M-42 6L-24 17L-17 33L-34 23ZM-16 32L-10 23L10 25L1 32ZM20 26L24 16L36 11L30 20Z","#ac7761");
    line(fort,"M-28 34l11 4l20 -2M27 28l7 -6","#d3f4d8",2);
    shape(fort,"M-41 5L-29 -19L3 -26L30 -17L41 7L28 24L-16 26Z","#573b3d","#332d38",2);
    shape(fort,"M-33 7L-19 -17H20L33 7L13 18H-17Z","#a4543e","#e29b54",2);
    shape(fort,"M-26 -16L-4 -23L21 -17L26 -4L20 7H-18L-28 -3Z","#503d42","#30283a",2);
    pennant(fort,24,-15,"#ab231d",.94);
    const gun=group(fort,"rotate(-32)");
    rect(gun,-9,-51,18,49,"#5d6370",3,"#302633",3);rect(gun,-5,-46,4,39,"#a3a29b",2);
    rect(gun,-12,-53,24,9,"#7e7881",2,"#27293b",2);dot(gun,0,-3,10,"#e0a04b","#5f3326","none",3);
    shape(gun,"M-4 -54L-16 -64L-8 -63L-10 -78L1 -69L12 -82L9 -63L18 -64L5 -54Z","#ffcf46","#dd542c",2);
    for(const x of [152,280]) {
      const hit=at(fire,x,279,x === 152 ? .91 : .68);
      for(const [cx,cy,r] of [[-7,-25,6],[0,-32,8],[-6,-41,6],[1,-48,4]]) dot(hit,cx,cy,r,"#655046bf");
      shape(hit,"M-10 -1L-15 -9L-9 -7L-6 -24L-1 -16L6 -27L9 -12L14 -16L12 -3L6 0Z","#ef5724","#963727",1.5);
      shape(hit,"M-6 -3L-5 -12L-1 -8L4 -19L6 -5Z","#ffdf55");
    }
    label(fire,225,390,"敌方炮台","Enemy cannon","#8c271c",14);
    compass(town,29,32,17);
  }
  else if (key === "palace") {
    rect(svg, 0, 0, 450, 450, "url(#gXuan)");
    rect(svg, 4, 4, 442, 442, "none", 6, "#87664a", 1.2);
    rect(svg, 8, 8, 434, 434, "none", 5, "#ae8c56", 0.7);
    const enclosure = mkGroup(showRoads);
    const lane = "M42 25H408Q425 25 425 42V408Q425 425 408 425H42Q25 425 25 408V42Q25 25 42 25Z";
    line(enclosure, lane, "#a28b6c", 27); line(enclosure, lane, "#fff7de", 24);
    line(enclosure, lane, "#c9ac7e", 1.4, "3 8");
    rect(enclosure, 48, 48, 354, 354, "#a3be97", 8, "#738962", 1.3);
    rect(enclosure, 78, 50, 294, 350, "url(#gMoat)", 9, "#376e6a", 1.4);
    rect(enclosure, 78, 50, 294, 350, "url(#pWaves)", 9);
    rect(enclosure, 83, 55, 284, 340, "none", 7, "#d2edce", 0.9);
    rect(enclosure, 97, 68, 256, 314, "#f1d7a0", 3, "#38706b", 1.3);
    rect(enclosure, 105, 76, 244, 304, "#613e2c40");
    rect(enclosure, 102, 72, 246, 304, "#b1432b", 2, "#6a3427", 1.4);
    rect(enclosure, 110, 80, 230, 288, "#ead5ae", 0, "#76412a");
    rect(enclosure, 106, 76, 238, 296, "none", 1, "#ffcf74", 1.2);
    for (const d of ["M225 42V87", "M225 366V408", "M42 275H112", "M338 275H408"]) {
      line(enclosure, d, "#785338", 17); line(enclosure, d, "#fff2cd", 14.5);
      line(enclosure, d, "#c8b597", 10); line(enclosure, d, "#f1e5c8", 8);
    }
    const court = mkGroup(showDecor);
    const pine = (x, y, s) => {
      const p = group(court, `translate(${x} ${y}) scale(${s})`);
      shape(p, "M-6 7L8 15L14 9L4 4Z", "#34462c40");
      line(p, "M0 9V-3", "#67432c", 2);
      shape(p, "M-10 5L-4-2H-7L-2-8H-4L0-16L5-8H3L8-1H5L11 5Q0 11-10 5", "#205b4c", "#264d40", 0.6);
      shape(p, "M-10 5L-4-2H-7L-2-8H-4L0-16L1-6L-3-4L1-4L-2 1L-6 3L2 2L0 5Z", "#6e9d62");
    };
    for (const x of [62, 388]) for (const y of [83, 110, 137, 164, 191, 218, 305, 333, 361, 389]) {
      pine(x - 3, y, 0.89); pine(x + 6, y + 5, 0.63);
    }
    const hall = (x, y, s, double = false) => {
      const p = group(court, `translate(${x} ${y}) scale(${s})`);
      shape(p, "M-35-5L-29 5L41 6L31-7Z", "#50302d50");
      rect(p, -30, -11, 60, 13, "#fcf0c8", 1, "#987347", 0.8);
      rect(p, -27, -13, 54, 12, "#922d21");
      line(p, "M-25-6H25", "#542e26", 6, "5 4");
      line(p, "M-27-6H27", "#ef8960", 8, "1 8");
      rect(p, -28, -13, 56, 4, "#145d56", 0, "#4e3020", 0.75);
      line(p, "M-26-11H26", "#e9bf61", 1.6, "2 2");
      const roof = g => {
        shape(g, "M-35-16Q-25-13-19-26H19Q25-13 35-16Q31-10 25-10H-25Q-31-10-35-16Z", "#76351b");
        shape(g, "M-35-16Q-25-13-19-26H19Q25-13 35-16Q21-10 0-12Q-21-10-35-16Z", "url(#gGoldRoof)", "#8d4e1d", 1);
        line(g, "M-24-14L-17-25M-17-14L-13-25M-10-14L-7-25M-4-14L-3-25M4-14L3-25M10-14L7-25M17-14L13-25M24-14L17-25", "#fff0aa", 0.85);
        line(g, "M-33-16Q0-9 33-16M-22-29L-19-26H19L22-29", "#94531a", 2.5);
        line(g, "M-33-16Q0-9 33-16M-22-29L-19-26H19L22-29", "#ffdf80", 1.15);
      };
      roof(p);
      if (double) {
        rect(p, -21, -25, 42, 6, "#216057", 0, "#844323", 1);
        line(p, "M-19-22H19", "#f6ce73", 2.4, "1 4");
        roof(group(p, "translate(0 -11) scale(.84)"));
      }
    };
    rect(court, 177, 87, 96, 66, "#91aa79", 2, "#8b6845");
    for (const x of [187, 261]) for (const y of [100, 115, 130, 145]) pine(x, y, 0.64);
    line(court, "M225 83V364", "#c3966b", 17); line(court, "M225 83V364", "#fff3d8", 14);
    line(court, "M225 83V364", "#bd8660", 4);
    for (const x of [139, 311]) for (const y of [87, 135, 183, 292]) {
      rect(court, x - 24, y, 48, 44, "#ce9465", 1, "#9e5136", 1.2);
      rect(court, x - 20, y + 3, 40, 39, "#f4e2ba", 0, "#e9b368", 1.5);
      hall(x, y + 16, 0.56); hall(x, y + 36, 0.47);
      pine(x - 17, y + 28, 0.39); pine(x + 17, y + 28, 0.39);
    }
    hall(225, 116, 0.62); hall(225, 146, 0.81, true); hall(225, 175, 0.74);
    for (let i = 0; i < 3; i++) {
      rect(court, 165 + i * 4, 184 + i * 3, 120 - i * 8, 109 - i * 8, "#fff3d6", 1, "#aa9671", 1);
    }
    rect(court, 177, 194, 96, 81, "#dfc8a4", 1, "#af906e");
    for (const x of [193, 225, 257]) line(court, `M${x} 278V296`, "#b7a483", 11, "1 2");
    hall(225, 215, 0.81, true); hall(225, 240, 0.57); hall(225, 278, 1.24, true);
    shape(court, "M111 311C161 284 177 338 225 321S282 295 339 312V319C282 302 273 314 225 328S161 291 111 318Z", "#629b9b", "#456f6e", 1);
    for (const [x, y] of [[202, 325], [225, 324], [248, 315]]) rect(court, x - 5, y - 8, 10, 16, "#faf0ce", 2, "#a07d52");
    hall(225, 358, 0.93, true);
    for (const x of [105, 345]) {
      for (const y of [79, 378]) hall(x, y, 0.5, true);
      hall(x, 282, 0.61, true);
    }
    hall(225, 82, 0.74, true);
    hall(225, 383, 0.86);
    for (const x of [188, 262]) hall(x, 388, 0.47, true);
    compass(court, 389, 65, 12, "#80321e");
    const gates = mkGroup(showRoads);
    label(gates, 225, 50, "神武门", "Shenwu Gate", "#702619", 13);
    label(gates, 94, 250, "西华门", "Xihua Gate", "#702619", 13);
    label(gates, 356, 250, "东华门", "Donghua Gate", "#702619", 13);
    label(gates, 225, 406, "午门", "Meridian Gate", "#702619", 13);
    const crowd = mkGroup(showTraffic);
    line(crowd, "M160 425H290", "#e59c68", 25);
    for (let i = 0; i < 27; i++) {
      const x = 158 + (i % 14) * 10 + (i > 13 ? 4 : 0), y = 420 + Math.floor(i / 14) * 11 + 1.6 * Math.sin(i * 4);
      const coat = ["#a43720", "#135453", "#f6dc96", "#364563", "#c26525"][i % 5];
      dot(crowd, x + 2, y + 2.5, 3.5, "#77342e44");
      line(crowd, `M${x} ${y - 1}v4`, coat, 5.8); dot(crowd, x, y - 3, 2.5, "#402c29");
    }
  }
  else if (key === "house") {
    rect(svg, 0, 0, 450, 450, "url(#gOak)");
    const floor = mkGroup(showDecor);
    rect(floor, 0, 0, 450, 450, "url(#pWood)");
    for (let y = 14; y < 450; y += 14) {
      const x = 12 + (y * 9) % 129;
      line(floor, `M${x} ${y - 6}q28-5 55-1t41 0m70 0q32-4 75 0`, "#ae724027", 1);
    }
    rect(floor, 230, 230, 215, 215, "#dfe6dc");
    for (let a = 237; a < 445; a += 26) line(floor, `M${a} 230V445M230 ${a}H445`, "#becfc4", 0.9);
    const furniture = mkGroup(showRoads);
    const block = (x, y, w, h, fill, edge, rad = 4) => {
      rect(furniture, x + 3, y + 4, w, h, "#593d2630", rad);
      rect(furniture, x, y, w, h, fill, rad, edge, 1.4);
      line(furniture, `M${x + 4} ${y + 3}h${w - 8}`, "#ffffff66", 1.8);
    };
    block(12, 11, 82, 83, "#985f3f", "#754629", 5);
    rect(furniture, 16, 16, 74, 74, "#fff7de", 4);
    for (const x of [19, 55]) rect(furniture, x, 20, 32, 18, "#fffef7", 6, "#cbbf9e", 1);
    rect(furniture, 16, 41, 74, 50, "#6c9595", 3, "#386166");
    for (let x = 21; x < 90; x += 10) line(furniture, `M${x} 47v36`, "#49797a", 1);
    rect(furniture, 15, 41, 76, 10, "#b1cdbe", 3, "#47716b");
    rect(furniture, 17, 73, 72, 13, "#e3ae58", 1);
    line(furniture, "M20 76H85M20 83H85", "#fff3c2", 1.8, "3 3");
    block(155, 10, 60, 35, "#bf8b5b", "#865532");
    block(305, 10, 134, 35, "#b7804d", "#865532");
    block(403, 50, 35, 41, "#67898b", "#3c6163", 9);
    rect(furniture, 405, 55, 29, 26, "#9dbaae", 6);
    for (const y of [104, 253]) {
      block(203, y, 15, 92, "#946243", "#72452f", 2);
      for (let i = 0; i < 13; i++) rect(furniture, 205, y + 3 + i * 6.6, i % 3 ? 11 : 9, 5.4, ["#eec06e", "#759b87", "#a44f39", "#f7eac7"][i % 4], 1);
    }
    for (const x of [10, 53, 157, 234, 355, 398]) block(x, 203, x === 234 ? 60 : 39, 14, "#789b97", "#4c6f69", 2);
    block(11, 253, 34, 143, "#427471", "#245651", 8);
    block(11, 399, 134, 39, "#427471", "#245651", 8);
    for (let i = 0; i < 3; i++) {
      rect(furniture, 20, 259 + i * 45, 23, 42, "#75a69a", 6, "#335f5b");
      rect(furniture, 17 + i * 42, 401, 40, 27, "#75a69a", 6, "#335f5b");
    }
    for (const [x, y, col, a] of [[29, 278, "#efb657", 13], [28, 369, "#ffedc9", -15], [109, 415, "#d77d50", 14]]) {
      const cushion = group(furniture, `translate(${x} ${y}) rotate(${a})`);
      rect(cushion, -10, -10, 20, 20, col, 4, "#335f5b");
      line(cushion, "M-7 0L0-7L7 0L0 7Z", "#ffedc5", 1.5);
    }
    block(355, 251, 82, 94, "#bc8456", "#795439", 7);
    rect(furniture, 360, 256, 72, 84, "#eae4d4", 5, "#927457");
    rect(furniture, 366, 264, 59, 29, "#afc6c5", 4, "#617b79", 1.4);
    rect(furniture, 370, 267, 51, 22, "#7ca1a4", 4);
    dot(furniture, 394, 280, 3, "#406766"); line(furniture, "M395 261v13", "#fffaf1", 3);
    rect(furniture, 365, 298, 61, 37, "#405155", 4);
    for (const x of [381, 409]) {
      dot(furniture, x, 317, 11, "#202f34", "#a9baba", "none", 1.3);
      dot(furniture, x, 317, 6.5, "none", "#7d9191", "none", 1);
    }
    for (const x of [235, 276, 317, 358]) {
      block(x, 404, 40, 36, "#c29666", "#865e3e", 2);
      line(furniture, `M${x + 13} 409h14`, "#775438", 2);
    }
    block(399, 404, 41, 36, "#abbdb9", "#46676b", 3); line(furniture, "M405 409h28", "#547378", 2);
    const decor = mkGroup(showDecor);
    const plant = (x, y, s) => {
      const pot = group(decor, `translate(${x} ${y}) scale(${s})`);
      dot(pot, 3, 5, 13, "#72533836"); dot(pot, 0, 0, 12, "#995231", "#eee3c3");
      for (let i = 0; i < 7; i++) {
        const leaf = group(pot, `rotate(${i * 51})`);
        shape(leaf, "M0 0Q-10-6-1-17Q8-9 0 0", ["#407b59", "#78a559", "#285d49"][i % 3]);
        line(leaf, "M0 0L-1-12", "#b5d180", 0.9);
      }
      dot(pot, 0, 0, 3, "#b0ce76");
    };
    plant(197, 28, 0.76); plant(324, 28, 0.8); plant(421, 185, 1.03); plant(276, 420, 0.8); plant(61, 209, 0.64);
    rect(decor, 346, 12, 47, 30, "#354f56", 3); rect(decor, 350, 15, 39, 20, "#8dbab7", 2);
    line(decor, "M356 31l13-13m-7 13l13-13", "#c9eeec", 2.2);
    line(decor, "M362 39h16", "#e2e6d4", 1.6); line(decor, "M422 29l-17-6", "#573c34", 3);
    dot(decor, 420, 28, 8, "#eeb44e", "#865432"); dot(decor, 418, 26, 4, "#fff8c7");
    dot(decor, 378, 423, 13, "#f7e4be", "#925438");
    for (const [x, y, col] of [[372, 425, "#d56332"], [381, 428, "#83a13a"], [380, 418, "#e3a733"]]) dot(decor, x, y, 5, col);
    label(decor, 337, 148, "书房", "Study", "#375650", 13);
    label(decor, 296, 306, "餐厨区", "Kitchen", "#375650", 13);
    const walls = mkGroup(showRoads);
    const frame = "M5 5H445V445H5ZM225 5V45M225 105V345M225 405V445M5 225H95M155 225H295M355 225H445";
    line(walls, frame, "#776347", 13); line(walls, frame, "#304952", 10);
    for (const [x, y, a] of [[100, 225, 0], [300, 225, 0], [225, 50, 90], [225, 350, 90]]) {
      const door = group(walls, `translate(${x} ${y}) rotate(${a})`);
      line(door, "M0 0L43-24", "#845c3e", 3.5);
      line(door, "M0 0L43-24", "#f3cc94", 1.7);
      line(door, "M43-24A49 49 0 0 1 49 0", "#936a44", 1.5, "3 3");
    }
    for (const d of ["M55 5h85M280 5h95", "M5 112v74M445 110v69M445 356v30M5 290v64", "M155 445h47"]) {
      line(walls, d, "#96c9cf", 6); line(walls, d, "#f9fffc", 1.5);
    }
    rect(walls, 101, 11, 48, 39, "#2b434c", 6, "#152f32"); rect(walls, 105, 15, 40, 23, "#617c82", 3);
    shape(walls, "M126 17l-7 11h6l-2 8 9-12h-6l3-7Z", "#ffe379");
    for (const x of [112, 138]) rect(walls, x, 43, 5, 9, "#f7ca74", 1);
    dot(walls, 128, 378, 23, "#513d2e40"); dot(walls, 125, 375, 23, "#fffdf6", "#193b40", "none", 2);
    line(walls, "M106 377A19 19 0 0 0 144 377", "#729998", 2); line(walls, "M121 356h8", "#1c816f", 3);
    const rugs = mkGroup(showTraffic);
    for (const [y, fill, edge] of [[103, "#e5bd6c", "#a96626"], [253, "#b85341", "#813b2e"]]) {
      line(rugs, `M54 ${y + 4}v86M196 ${y + 4}v86`, "#d8b17e", 9, "1.8 2.2");
      rect(rugs, 54, y, 142, 94, fill, 3, edge, 1.7);
      rect(rugs, 58, y + 4, 134, 86, "url(#pRug)", 1, "#fff0c4", 1.5);
      rect(rugs, 66, y + 12, 118, 70, "none", 1, edge, 1.6);
      for (const x of [78, 172]) shape(rugs, `M${x} ${y + 31}l8 16-8 16-8-16Z`, edge, "#ffedc2", 1.4);
    }
    label(rugs, 125, 155, "薄地毯", "Thin rug", "#69411d", 14);
    label(rugs, 125, 305, "厚地毯", "Thick rug", "#813528", 14);
  }
  else if (key === "hex") {
    const hl = hexLayout(7, 7), ink = "#244955", cream = "#fff4d3", rust = "#a7412c";
    rect(svg, 0, 0, 450, 450, "url(#gSea)");
    const sea = mkGroup(showDecor);
    shape(sea, "M0 114Q68 158 138 102T296 103Q377 131 450 83V0H0Z M0 350Q56 308 125 357T303 360Q400 308 450 334V450H0Z", "#29647d27");
    for (const shift of [0, 5, 12]) {
      const swell = group(sea, `translate(0 ${shift})`);
      line(swell, "M3 115Q68 158 138 102T296 103Q377 131 447 83 M3 350Q56 308 125 357T303 360Q400 308 447 334", "#21566a59", .78);
    }
    for (let j = 0; j < 14; j++) {
      const y = 25 + j * 31, x = (43 * j) % 79 - 36;
      let crests = "";
      for (let i = 0; i < 6; i++) crests += `M${x + 83 * i} ${y + (i * 11 + j) % 14}q5-5 10 0q5-5 10 0m-11 4q6-4 13 0m4-3h5`;
      line(sea, crests, "#f5ffef9c", 1.05);
    }
    const rose = group(sea, "translate(151 376)");
    for (let i = 0; i < 16; i++) {
      const ray = group(rose, `rotate(${22.5 * i})`);
      line(ray, "M0 -38V-490", "#1644564d", .7, "7 4 1 4");
      shape(ray, "M-2 -30L0 -38L2 -30Z", i % 2 ? ink : cream, ink, .75);
    }
    dot(rose, 0, 0, 31, "#ebd19c", ink, "none", 1.4);
    dot(rose, 0, 0, 28, "#faeed4", ink, "1 3", 2.8);
    compass(rose, 0, 2, 20, ink);
    dot(rose, 0, 2, 2.6, "#efba54", ink, "none", .85);
    const coasts = [
      "M-30 7Q-33-2-24-7L-20-17L-8-20L-2-25Q7-27 13-18L21-15L23-8L31-2L29 6L19 12Q11 11 8 18L-2 21L-12 17L-21 20L-28 14Z",
      "M-28 2L-25-9L-15-12Q-12-22 1-21L11-24L20-16L18-10Q32-6 28 7L21 11L13 10L3 16L-4 23L-16 20L-22 11L-31 8Z",
      "M-31 9L-26 1L-27-5L-18-10L-17-16L-8-15Q-4-24 7-21L11-14L19-15L24-8L23-2Q33 4 25 11L14 12L6 21L-1 18L-10 21L-19 14Z"
    ];
    for (const [id, index, sx, sy, height] of [[0,0,1.07,1.14,32],[6,1,-1.28,1,24],[16,2,.85,.93,20],[32,0,-.78,.9,26],[42,1,.98,1.27,18],[48,2,-1.33,1.22,30]]) {
      const [x, y] = hl.center(id), land = group(sea, `translate(${x} ${y}) scale(${sx} ${sy})`), d = coasts[index];
      shape(land, d, "#5dc1b6", "#f5f6cd91", 13);
      line(land, d, "#448d91", 10);
      line(land, d, "#a6e4ce", 8);
      line(land, d, "#fff9dc", 5, "9 2 1.5 2");
      shape(land, d, "#eecf90", "#795231", 1.15);
      line(land, "M-23 9l5 2m4 2 4 1m14 2 6-4M20 5l5-4M-15-12l4-3", "#b98754", 1.1);
      shape(land, "M-23 4Q-17-10-6-9Q4-17 15-9L21-1L17 8L7 8L-4 14L-13 8Z", "#779454", "#475c42", 1);
      shape(land, "M-19 5L-9-9L-5-6L4-14L13-4L18 1L14 5L4 5L-3 11Z", "#b6b265");
      const peak = (dx, dy, h) => {
        const mountain = group(land, `translate(${dx} ${dy}) scale(${h / 24})`);
        shape(mountain, "M-15 2L-8-8L-6-15L0-24L5-18L8-10L16 1L6-1L2 3L-5 0Z", "#c18352", "#654832", 1.2);
        shape(mountain, "M0-24L5-17L7-10L15 0L5-2L2 2L-2-5L2-10L-1-15Z", "#725443");
        shape(mountain, "M-7-12L0-23L5-15L1-17L-3-12L-3-15Z", "#fff2bc");
        line(mountain, "M-10-1L-6-6M-7-2L-2-10M5-9L10-3M4-6L6-3", "#f1c279", .9);
      };
      peak(-11, 1, 14 + index * 2);
      peak(3, 3, height);
      for (const [tx, ty, tr] of [[-15,3,3.5],[-9,5,4],[-3,8,3],[11,4,4.5],[16,1,3]]) tree(land, tx, ty, tr);
      line(land, "M-21 24q6 4 13 2m5 1q5 1 9-2M-31-11l5-5", cream, 1.4);
    }
    const traffic = mkGroup(showTraffic);
    for (const id of [23, 30, 18]) {
      const [x, y] = hl.center(id), shoal = group(traffic, `translate(${x} ${y})`);
      shape(shoal, "M-21 6Q-27-9-11-14T13-12Q24-9 19 4T3 14Q-11 20-21 6Z", "#efc465c9", "#a46024", 1.5, "2 3");
      shape(shoal, "M-14 3L-9-4L-5 2L1-10L7-3L9-5L14 3Z", "#855834", "#63422b", 1.1);
      shape(shoal, "M-14 3L-9-4L-10 3M-6 2L1-10L-1 1M6 3L9-5L10 3", "#f7e7b9");
      line(shoal, "M-15 4q5-2 9 0t9 0t11 0m-22 4q5-2 10 0", cream, 1.6);
    }
    for (const id of [17, 24, 25, 31]) {
      const [x, y] = hl.center(id);
      dot(traffic, x, y, 38, "url(#gStorm)");
      dot(traffic, x, y, 22, "#c664404d", rust, "3 4", 1.1);
      if (id !== 24) shape(group(traffic, `translate(${x} ${y})`), "M-1-13L-9 2H-2L-5 14L9-4H2L7-13Z", "#ffe497", "#9c3b25", 1.45);
    }
    const [ex, ey] = hl.center(24), storm = group(traffic, `translate(${ex} ${ey}) scale(1 .88)`);
    dot(storm, 0, 0, 22, "#8d3826");
    for (let i = 0; i < 5; i++) {
      const arm = group(storm, `rotate(${i * 72})`);
      shape(arm, "M0-7Q15-6 16 6Q24-6 13-22Q4-35-15-36Q10-30 10-15Q6-10 0-7Z", "#e87646", "#873523", 1.3);
      line(arm, "M6-9Q23-19 0-31", "#ffe2a1", 2);
    }
    dot(storm, 0, 0, 6, "#fff3cb", "#da7045", "none", 2);
    label(traffic, 215, 314, "暗礁风暴眼", "Storm Vortex", "#872d1c", 12);
    const ports = mkGroup(showRoads);
    const [px, py] = hl.center(22), [bx, by] = hl.center(26);
    const boat = group(ports, `translate(${px - 61} ${py})`);
    line(boat, "M-39 10Q-29 7-21 12T9 15M-19 20Q-9 17 6 21M18 15L29 13", cream, 1.6);
    shape(boat, "M-31 0L-11 4L9 4L34-2L21 11Q-3 18-23 9Z", "#90442c", "#452e24", 1.8);
    line(boat, "M-25 4Q-6 12 25 4M-3-58V5M-20-37V3M17-36V2M20 1L39-7", "#56382a", 1.8);
    line(boat, "M-23 4Q-7 11 25 4", "#ffc762", 1.7);
    shape(boat, "M-3-56L-22-51L-3-47Z", rust, "#83381f");
    shape(boat, "M-4-47Q-9-23-5-2Q-16-9-30-4Q-22-18-4-47Z M-1-46Q12-41 16-20L0-23Z M0-20L17-17Q16-7 22-3L0 0Z M19-33L35-8L21-6Z", cream, "#634a34", 1.2);
    line(boat, "M-5-25L-8-8L-20-10M2-41L3-26L11-24M3-17L4-3L14-5", "#dfb777", 1.6);
    const beacon = group(ports, `translate(${bx + 47} ${by})`);
    shape(beacon, "M0-45L-33-104L-93-66Z", "#fff2a285");
    shape(beacon, "M-27 14L-16 3L-5-4L12 2L22 6L30 14L4 18Z", "#97724e", "#4a4540", 1.4);
    shape(beacon, "M-12 7L-6-37H6L12 7Z", cream, ink, 1.6);
    shape(beacon, "M-10-5L-9-14H9L10-5Z M-8-22L-7-31H7L8-22Z M-9-48L0-56L9-48Z", rust);
    rect(beacon, -7, -48, 14, 11, "#ffdf7d", 1, ink, 1.5);
    line(beacon, "M-11-36H11M0-6V5M0-54V-60", ink, 2.6);
    dot(beacon, 0, -43, 3.6, "#fffcd7");
    line(beacon, "M-28 16Q-9 20 12 19M-11 23H8M18 19H26", cream, 1.5);
    label(ports, px - 29, py + 39, "西港", "West Port", ink, 13);
    label(ports, bx + 25, by + 39, "灯塔", "Lighthouse", "#812e1c", 13);
    for (const [x, y] of [[114,114],[132,106],[318,330],[336,323],[350,335]]) line(group(sea, `translate(${x} ${y})`), "M-7-2Q-1-3 0 2Q2-2 7-2", ink, 1.5);
    shape(ports, "M128 25H164V40H128L134 33Z M286 25H322L316 33L322 40H286Z", "#d8ab68", "#6a5232");
    rect(ports, 143, 17, 164, 23, cream, 4, "#5f4830", 1.4);
    label(ports, 225, 33, "翡翠北航道", "Emerald North Channel", ink, 11.5);
    label(sea, 283, 416, "南群岛", "South Isles", ink, 12);
    line(sea, "M242 423H324M265 427H301", "#31596d", .8);
    rect(svg, 4, 4, 442, 442, "none", 4, ink, 7);
    rect(svg, 4, 4, 442, 442, "none", 4, "#efd3a1", 4);
    shape(svg, "M5 5H445V445H5Z", "none", "#826240", 3, "10 10");
    rect(svg, 10, 10, 430, 430, "none", 1, "#745333", 1.2);
  }
  else if (key === "metro") {
    rect(svg,0,0,450,450,"#f1e9d3");
    const town=mkGroup(showDecor), nodes=Maze.Engine.METRO_NODES;
    for(let x=-80;x<580;x+=39) line(town,`M${x} -10l-130 470`,"#fffaf0",5);
    for(let y=-35;y<530;y+=31) line(town,`M-10 ${y}l475 94`,"#fffaf0",4);
    for(const [x,y] of [[51,46],[407,59],[43,376],[386,398],[91,295],[301,47],[280,314],[150,138]]){
      for(let i=0;i<4;i++)building(town,x+i%2*24-22,y+Math.floor(i/2)*25-21,19,13,1,i);
    }
    const river="M-10 343C100 335 98 257 188 219S278 198 315 153S360 85 463 104";
    line(town,river,"#95bd87",65);line(town,river,"#fffbe0",54);line(town,river,"#6bb7c2",48);
    line(town,river,"#85cdd1",37);line(town,river,"#c8ebd8",1.6,"6 18");
    for(const [x,y] of [[72,100],[100,39],[400,146],[252,44],[348,367],[250,300],[158,340],[205,415],[19,265],[325,276]])grove(town,x,y,12,22);
    shape(town,"M37 160Q19 148 51 119T105 95Q112 132 85 144T37 160","#76b6c7","#fffeec",3);
    sail(town,48,328,-15,.7);sail(town,397,101,13,.8);
    // A clock tower, the high-rise district and the quayside give the lines a setting.
    const skyline=(x,y,h)=>{
      shape(town,`M${x} ${y}v-${h}l10 -5 9 5v${h}Z`,"#6d9aa4","#375a71",1);
      rect(town,x+10,y-h,9,h,"#4a788d");
      for(let i=4;i<h;i+=6)line(town,`M${x+2} ${y-i}h6m5 0h4`,"#d5f8ed",1.7);
      line(town,`M${x+10} ${y-h-3}v-7`,"#3b6a7c",1.3);
    };
    skyline(226,64,38);skyline(252,71,53);skyline(275,73,28);
    const bell=group(town,"translate(225 216)");
    shape(bell,"M-15 0V-48H15V0","#b96941","#884637",1);
    rect(bell,-10,-44,20,42,"#f3cf88");
    shape(bell,"M-20 -43L0 -65L20 -43Z","#24566b","#173b55",1);
    line(bell,"M0 -65V-76","#a64a28",2);dot(bell,0,-76,2.5,"#ce8b26");
    dot(bell,0,-30,9,"#fffae6","#8e462f");line(bell,"M-5 -33L0 -30V-37","#263d4b",2);
    rect(bell,-4,-13,8,13,"#4d5260",3);
    const museum=group(town,"translate(288 362)");
    rect(museum,-25,-23,50,23,"#c68a63",2);
    shape(museum,"M-33 -25L0 -43L33 -25V-21H-33Z","#b45239","#fff6d7",2);
    for(let i=-21;i<24;i+=10)rect(museum,i,-21,5,20,"#fff7d6");
    rect(museum,-30,-3,60,4,"#935d45");
    const wheel=group(town,"translate(400 305)");
    line(wheel,"M-9 21L0 0L9 21","#6596a2",3);
    dot(wheel,0,0,21,"none","#bb6253");
    for(let i=0;i<12;i++){const spoke=group(wheel,`rotate(${30*i})`);line(spoke,"M0 0V21","#bc7964",1);dot(spoke,0,21,3,"#ab4835");}
    label(town,162,261,"清江","Qing River","#235769",11);
    compass(town,416,406,17);
    const roads=mkGroup(showRoads), traffic=mkGroup(showTraffic);
    const colors={old:"#b24534",exp:"#00786e",south:"#b57821",cross:"#787a8c"};
    for(const [u,v,,kind] of Maze.Engine.METRO_EDGES) {
      const a=nodes[u], b=nodes[v], dx=b.x-a.x, dy=b.y-a.y;
      const arc=kind==="exp"?-.065:kind==="south"?.08:0;
      const d=`M${a.x} ${a.y}Q${(a.x+b.x)/2-dy*arc} ${(a.y+b.y)/2+dx*arc} ${b.x} ${b.y}`;
      const transfer=kind==="cross";
      line(roads,d,"#fffef1",transfer?6:11);
      line(roads,d,colors[kind],transfer?3:7,transfer?"4 3":"none");
      if(!transfer)line(roads,d,"#fff5d6",1.5,"1 4");
    }
    const train=(x,y,theta,col)=>{
      const g=group(traffic,`translate(${x} ${y}) rotate(${theta})`);
      rect(g,-20,-8,42,15,"#233d4c44",6);
      rect(g,-21,-10,42,14,"#fff9e6",6,col,1.6);
      rect(g,-19,-8,38,7,col,3);
      for(let i=-15;i<16;i+=6)rect(g,i,-7,3,4,"#d1edf2",.4);
      line(g,"M-14 1H14",col,1.5);dot(g,-13,5,2,"#183c49");dot(g,13,5,2,"#183c49");
    };
    train(162,95,-22,colors.exp);train(310,225,0,colors.old);train(154,357,25,colors.south);
    for(const x of [90,111,169,192]){
      const g=group(traffic,`translate(${x} 223)`);
      shape(g,"M-6 0L0 -13L6 0Z","#da592d","#fffae4",1.2);
      line(g,"M-3 -5H3","#fff7db",2);
    }
    for(const nd of nodes){
      dot(roads,nd.x,nd.y,nd.hub?9:6,"#fffcf0","#203f52","none",2.4);
      if(nd.hub)dot(roads,nd.x,nd.y,4.5,"#2c6269");
      const [dx,dy]=metroLabelOffset(nd);
      label(roads,nd.x+dx,nd.y+dy,nd.zh,nd.en,"#163744",t(12.5,11.2));
    }
    label(roads,144,54,"北环快线","North Express","#006756",14);
    label(roads,242,427,"南湾观光线","South Scenic","#88510e",13);
    label(traffic,304,201,"旧城限速段","Old town · slow","#962b1e",13);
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

// NTF《第43回全日本マイクロマウス大会走行記録集》MM2022，2023-02-19。
// 按 PDF 第 27、19、15 页的墙位和 G 区重建。自上而下，每格十六进制位为北 1、东 2、南 4、西 8。
const MouseContests = (() => {
  const maps = {
    jp22c: {
      title:["经典组","Classic"],
      page:27, pitch:.18, goal:[7,7,2],
      rows:[
        "9555555555551517",
        "83955555553d4503",
        "aa855555554553aa",
        "aa83b95555513aaa",
        "aaaaaa91553aaa82",
        "86802aa85504686a",
        "abaaaaac512956ba",
        "aaaaaaa93aa83baa",
        "aa8446ac2c6a82ae",
        "aae95385453aac2b",
        "aaba92c1516c4382",
        "a8286ad41695546a",
        "c6c696d16d45517a",
        "955143d41553d412",
        "a95454538554556a",
        "ec555556c5555556"
      ]
    },
    jp22s: {
      title:["半尺寸半决赛","Half-size semi-final"],
      page:19, pitch:.09, goal:[4,4,2],
      rows:[
        "b955151395395113",
        "86d1696aa90692aa",
        "8156943a86c56aaa",
        "ac57c3ac6d5156aa",
        "c5513aa95554552a",
        "b93aaaac1115152a",
        "aaaaaac3aac1696a",
        "aac42856aa969692",
        "84552c556aa9696a",
        "a951453954069456",
        "aa9293ec3903853b",
        "82aac29506aa83c2",
        "aaac38694546e83a",
        "aac12c5695395682",
        "a85685516968556a",
        "ec554556d4545556"
      ]
    },
    jp22: {
      title:["半尺寸决赛","Half-size final"],
      page:15, pitch:.09, goal:[14,14,3],
      rows:[
        "b9155555555555555555555555555517",
        "82a955555393911139555555555553c3",
        "aec6d15556aa80002a95555553953c3a",
        "a9113a9393aa80002aa9555556c3c12a",
        "a8046aaaaaaac4446aaa955555547aaa",
        "a82956aaaaaa939396aaa9111111382a",
        "a82c552aaaaaaaaaa96aac4444446aaa",
        "a803d16aaaac6c6c6a968139551396aa",
        "a806947aaaa9555556c3aaaa93ec696a",
        "a829457aaaaa95555556aac6ac1796ba",
        "ac6a9556aaaaa9555553aab96969692a",
        "a93aa9556c6aaa955556aa869696902a",
        "aaaaaa91113aaaa951792aa92d2d002a",
        "aac6aa80002aaaaabc3aaaaec3c3c02a",
        "ac396a80002aaac4696aaaa93c3c3c2a",
        "83aa9680002aaa913c56aaa803c3c3ea",
        "aaaaabc4446aaa8029552aa8003c3c3a",
        "aaaaa8555556aac42a93c6a80003c3aa",
        "aaaaaa9393916a93ac6c556800003aaa",
        "aaaaaaac6c6c3aaa8555393c44446aaa",
        "aaaaaaa91113aaac4553aac5555556aa",
        "ac2aaaa80002aaa9113aaa95555553aa",
        "a92c6aa80002aaa8002a86c393953aaa",
        "aac156ac4446ac68002aa95682abaaaa",
        "aa96956955554538002aaa9102aaaaaa",
        "aaa9693a955553a8002aaa8002aaaaaa",
        "aaac56ac69393aac446c6a8046c2aaaa",
        "aa8553c556c6aac55555568293bac6aa",
        "aaa93a911113ac5555555382aaac556a",
        "ac2c6a800002a955555556c6aa839112",
        "83c552c44446ac55555555556c6aaeea",
        "ec5554555557c5555555555555544556"
      ]
    }
  };
  const ids = Object.freeze(Object.keys(maps));
  function get(id) {
    if (!ids.includes(id)) throw Error("Unknown contest map");
    const {rows, pitch, goal:[x,y,width], title, page} = maps[id];
    const size = rows.length, goals = [];
    for (let j=0; j<width; j++) for (let i=0; i<width; i++) goals.push((size-1-y-j)*size+x+i);
    return {
      title, size, pitch, goals, start:size*(size-1), walls:Array.from(rows.join(""), s=>parseInt(s,16)),
      source:["第 43 届全日本电子鼠大会 · MM2022 记录集 PDF 第 "+page+" 页",
        "43rd All Japan Micromouse · MM2022 records, PDF p. "+page]
    };
  }
  return {ids,get};
})();
