"use strict";

function paperSpace(id, en) {
  const t = (zh, english) => en ? english : zh;
  const parts = [];
  const line = (x, y, x2, y2) => parts.push('<path d="M'+x+' '+y+'L'+x2+' '+y2+'"/>');
  const dot = (x, y, r = 1.7) => parts.push('<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="#73888e" stroke="none"/>');
  const label = (x, y, text, anchor = "middle") => parts.push(
    '<text x="'+x+'" y="'+y+'" text-anchor="'+anchor+'" stroke="none" fill="#455b63">'+text+'</text>');
  function grid(x, y, cols, rows, w, h = w) {
    for (let i = 0; i <= cols; i++) line(x+i*w, y, x+i*w, y+rows*h);
    for (let j = 0; j <= rows; j++) line(x, y+j*h, x+cols*w, y+j*h);
  }
  function points(x, y, cols, rows, step, radius) {
    for (let i = 0; i < cols; i++) {
      for (let j = 0; j < rows; j++) dot(x+i*step, y+j*step, radius);
    }
  }
  let name;
  switch (id) {
    case "maze":
    case "ring":
      name = t("两张坐标点阵和记录栏", "Two coordinate grids with room for notes");
      for (const offset of [0, 300]) {
        points(offset+30, 15, 5, 5, 32, 2.8);
        for (let i = 0; i <= 4; i++) {
          label(offset+30+i*32, 169, i);
          label(offset+10, 20+i*32, 4-i);
        }
        if (id === "maze") {
          label(offset+235, 27, offset ? "x = 4" : "x = 0");
          for (const [key,y] of [["A",83],["B",139]]) {
            label(offset+190, y, key);
            line(offset+205, y+3, offset+287, y+3);
          }
        } else {
          label(offset+235, 22, offset ? t("栈", "Stack") : t("队列", "Queue"));
          for (const y of [57,94,131,168]) line(offset+180, y, offset+290, y);
        }
      }
      break;
    case "ant":
      name = t("方格和四步状态表", "Grid and four state observations");
      grid(8, 10, 5, 5, 32);
      for (const x of [190,250,367,480,594]) line(x, 10, x, 170);
      for (let i = 0; i <= 5; i++) line(190, 10+32*i, 594, 10+32*i);
      label(220, 31, t("步", "Step"));
      label(308, 31, "(x, y)");
      label(423, 31, t("朝向", "Facing"));
      label(537, 31, t("脚下颜色", "Cell color"));
      [0,1,4,5].forEach((step,i) => label(220, 63+32*i, step));
      break;
    case "sierpinski":
      name = t("八行数格和八行涂色格", "Eight rows for numbers and eight for coloring");
      label(13, 26, t("整数", "Numbers"), "start");
      for (let n = 1; n <= 8; n++) {
        const x = 145-16*n, y = 10+20*(n-1);
        line(x, y, x+32*n, y);
        for (let i = 0; i <= n; i++) line(x+32*i, y, x+32*i, y+20);
      }
      line(17, 170, 273, 170);
      grid(314, 18, 15, 8, 18);
      break;
    case "proof":
      name = t("两张放硬币和方向箭头的方格", "Two grids for coins and arrows");
      for (const x of [36,336]) {
        label(x+114, 16, x === 36 ? t("起点", "Before") : t("一步后", "After"));
        grid(x, 23, 3, 2, 76);
      }
      break;
    case "texture":
      name = t("八乘八网格与四角取值图", "Eight by eight grid and four corner samples");
      grid(15, 10, 8, 8, 20);
      grid(247, 34, 1, 1, 110);
      for (const x of [247,357]) {
        for (const y of [34,144]) dot(x, y, 3);
        for (const y of [25,173]) line(x-24, y, x+24, y);
      }
      for (const [key,y] of [[t("倍率", "Zoom"),33],[t("中心灰度", "Midpoint"),113]]) {
        label(415, y, key, "start");
        line(415, y+36, 586, y+36);
      }
      break;
    case "noise":
      name = t("两张两行三列的砖面", "Two tile grids, two rows by three columns");
      for (const offset of [0,300]) {
        label(offset+24, 78, offset ? "B" : "A");
        grid(offset+51, 8, 3, 2, 64);
        label(offset+51, 166, t("异向边", "Unlike pairs"), "start");
        line(offset+152, 169, offset+243, 169);
      }
      break;
    case "timber":
      name = t("圆心定位与带号记录", "Center mark and band readings");
      line(140, 90, 150, 90);
      line(145, 85, 145, 95);
      label(499, 27, t("带号", "Band"));
      label(375, 77, "(0, 24)");
      label(375, 141, "(0, 12)");
      line(425, 81, 573, 81);
      line(425, 145, 573, 145);
      break;
    case "rules":
      name = t("两组按坐标对齐的空白格", "Two blank strips indexed by position and row");
      for (const offset of [0,300]) {
        label(offset+28, 38, offset ? "B" : "A");
        for (let i = 0; i < 5; i++) label(offset+78+46*i, 38, i-2);
        grid(offset+55, 51, 5, 2, 46);
        label(offset+28, 79, "n=1");
        label(offset+28, 125, "n=2");
      }
      break;
    case "polyhedra":
      name = t("立体草图点阵与三项计数", "Dot grid for a solid with three count fields");
      points(12, 10, 19, 9, 20, 1.35);
      ["V","E","F"].forEach((key,i) => {
        label(416, 39+54*i, key);
        line(437, 42+54*i, 586, 42+54*i);
      });
      break;
    case "golden":
      name = t("两串杆的草图、总长和方程", "Space for two builds, totals and an equation");
      for (const [key,y] of [["A",41],["B",96]]) {
        label(18, y+5, key);
        line(40, y-10, 40, y+10);
        line(40, y, 336, y);
        label(365, y+5, key+" =","start");
        line(405, y+8, 587, y+8);
      }
      label(10, 159, t("方程", "Equation"), "start");
      line(90, 163, 587, 163);
      break;
    case "universe":
      name = t("三乘三邻域格、测地五六边形与单步收支表", "3 by 3 neighborhood, geodesic cells and step budget table");
      grid(16, 18, 3, 3, 46);
      label(85, 174, t("四邻域", "4-neighbors"));
      parts.push('<path d="M242 36L274 59L262 96L222 96L210 59Z"/>');
      parts.push('<path d="M292 76L320 92L320 124L292 140L264 124L264 92Z"/>');
      label(242, 74, "5");
      label(292, 113, "6");
      label(268, 174, t("测地胞腔", "Geodesic"));
      [
        [t("邻均", "Mean"), 42],
        ["∇²V", 84],
        ["ΔV", 126],
        [t("新值", "Next"), 164]
      ].forEach(([key,y]) => {
        label(364, y, key, "start");
        line(428, y+4, 586, y+4);
      });
      break;
    default:
      throw new RangeError("Unknown worksheet");
  }
  return '<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="'+name+
    '" viewBox="0 0 600 180" fill="none" stroke="#99abae" stroke-width="1" font-family="system-ui,sans-serif" font-size="15">'+
    parts.join("")+'</svg>';
}
