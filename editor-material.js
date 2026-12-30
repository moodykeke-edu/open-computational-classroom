"use strict";

const occMaterial = (() => {
  const credit = "© 2026 Open Computational Classroom contributors · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)";
  const book = "[George W. Hart & Henri Picciotto, *Zome Geometry* (2001)](https://www.georgehart.com/zomebook/zomebook.html)";
  const math = source => "$$\n" + source + "\n$$";
  const captions = {
    "1.1":["正八边形的内角与转角","Interior angle and turn of a regular octagon"],
    "1.2":["两层正方形对齐与错转 45° 的连杆","Square rims aligned and twisted by 45°"],
    "1.3":["两串等长杆上的接头位置","Joint positions on two equal spans"],
    "2.1":["三角形面卡与五个角的分组","Triangle cards and a group of five corners"],
    "2.2":["边长为 2 和 3 的相似正五边形","Regular pentagons with sides 2 and 3"],
    "3.1":["正方形和菱形的两条对角线","Both diagonals of a square and a rhombus"],
    "3.2":["连接立方体的隔角点与面心","Cube connections through alternate corners and face centres"],
    "3.3":["三个正五边形在同一顶点处的缺口","Gap between three regular pentagons at a vertex"],
    "3.4":["三等分三角形各边后截去三个角","Corner cuts at trisection points of a triangular face"],
    "4.1":["两面共用一棱与成对的边标记","A shared edge and paired face-side marks"],
    "5.1":["沿两种五重轴看到的邻点","Neighbour rings along two fivefold axes"],
    "5.2":["正三角形转过 120° 与 180°","An equilateral triangle rotated by 120° and 180°"],
    "5.3":["沿立方体体对角线观察三个邻点","Three neighbours seen along a cube diagonal"],
    "6.1":["四棱锥上的棱编号与两种计数","Labelled edges of a square pyramid and two counts"],
    "6.2":["方格对边的粘合方向与顶点标记","Boundary identifications and vertex labels on a grid"],
    "7.1":["在长方形旁依次补两个正方形","Two successive square additions to a rectangle"],
    "7.2":["34 和 55 毫米读数的误差区间","Measurement intervals around 34 and 55 mm"],
    "7.3":["切除单位正方形并旋转余下部分","Removing a unit square and rotating the remaining rectangle"],
    "8.1":["两个正方形和两个三角形围出的角缺口","Gap beside two squares and two triangles"],
    "8.2":["棋盘平移前后的唯一圆圈标记","Translation test on a checkerboard with one marked cell"],
    "9.1":["三角网格内六个面心构成的回路","Loop through six face centres in a triangular grid"],
    "9.2":["正八面体四个面心与对偶体的一张面","Four octahedral face centres and one face of the dual"],
    "9.3":["三棱柱与它的面邻接图","A triangular prism and its face adjacency graph"],
    "10.1":["同一顶点摊开三张或五张正三角形，弧线标出缺口","Three or five equilateral triangles around a vertex with gaps marked by arcs"],
    "10.2":["移去一个角块后经过原顶面中心的面","Surface squares at the old top centre after removing one corner cube"],
    "11.1":["立方体同一顶点的三个垂直方向","Three perpendicular edge directions of a cube"],
    "11.2":["五个内接立方体的角标分组","Corner groups of five inscribed cubes"],
    "11.3":["按负号个数的奇偶选取立方体顶点","Cube corners grouped by parity of minus signs"],
    "12.1":["原棱中点周围的新面","New faces around an edge midpoint"],
    "12.2":["三角面与正方形面的两种排列","Two cyclic orders of triangles and squares"],
    "12.3":["三角形和正方形面板的备料图","An inventory of triangular and square panels"],
    "13.1":["三个球的球心距和外露杆长","Centre spacings and exposed strut lengths"],
    "13.2":["同一方向上的短向量与长向量","Short and long vectors on the same ray"],
    "13.3":["纸张折痕的垂直截面与二面角","A perpendicular section through a paper fold"],
    "14.1":["方格上标有顶点坐标的菱形","A rhombus on a grid with labelled coordinates"],
    "14.2":["立方体的三组平行棱","Three families of parallel cube edges"],
    "14.3":["三个向量的和与重合点","Vector sums and their shared endpoint"],
    "15.1":["菱形沿两条对角线分块","A rhombus divided along both diagonals"],
    "15.2":["两张相似三角形的底和高","Bases and heights of similar triangles"],
    "16.1":["十二个小立方体的两种堆法","Two arrangements of twelve unit cubes"],
    "16.2":["三个相切等圆的圆心三角形","Centre triangle of three equal tangent circles"],
    "16.3":["相邻晶胞共用的面心","A face centre shared between unit cells"],
    "17.1":["只放大高度与三向等比放大","Doubling height alone and scaling all dimensions"],
    "17.2":["同底同高的两个四棱锥","Two pyramids with equal bases and heights"],
    "18.1":["抬高六边形锥顶与展开侧带","A raised hexagonal roof and unfolded side strip"],
    "18.2":["八边形锥顶的外沿杆与接缝","Outer rim and panel seams on an octagonal roof"],
    "18.3":["六边形框架加斜撑前后","Hexagonal frame before and after bracing"],
    "19.1":["坐标轴上的六点与正八面体","Six points on coordinate axes and an octahedron"],
    "19.2":["线段两端和中点的平移","Translation of a segment and its midpoint"],
    "20.1":["正六边形上隔点连成的路线","Paths through alternate hexagon vertices"],
    "20.2":["五角星面上不加接头的交叉","Pentagram crossings without joints"],
    "20.3":["正方形底棱锥的两类顶点","Two vertex types of a square pyramid"],
    "21.1":["从 0000 到 1111 的两条路径","Two paths from 0000 to 1111"],
    "21.2":["五个顶点与共用一条边的三角面","Five vertices and triangles sharing one edge"],
    "21.3":["四个坐标方向和它们的反方向","Four coordinate directions and their opposites"],
    "21.4":["两个胞共用一张五边形面","Two cells sharing one pentagonal face"],
    "22.1":["立方体三个面平面的交点","Three cube face planes meeting at a corner"],
    "22.2":["正八面体面平面的延伸与交点","Intersections of extended octahedral face planes"],
    "23.1":["线段连续两轮移去中间三分之一","Two rounds of middle-third removal"],
    "23.2":["四面体棱中点与中央空隙","Tetrahedral edge midpoints and central void"],
    "23.3":["立方体分割后的三层保留图","Three retained layers of a subdivided cube"],
    "24.1":["立方体棱图上依次删除三条边","Three successive edge deletions on the cube graph"],
    "24.2":["多边形面之间共用的棱","One edge shared by two polygonal faces"],
    P25:["两个同底锥体的顶点相差两格","Two pyramids on one base with apexes two units apart"]
  };
  const figure = (code,t) => "![" + t(...captions[code]) + "](occ:" + code + ")";
  /** @param {string[]} blocks */
  const finish = blocks => [...blocks, "---", credit].join("\n\n") + "\n";
  const notation = {
    metric:"\\sqrt{(\\Delta x)^2+(\\Delta y)^2}", grid:"|\\Delta x| + |\\Delta y|",
    lower:"d\\ge L", dfs:"\\mathrm{DFS}", bfs:"\\mathrm{BFS}", change:"s\\to s'",
    truthTable:"2^3=8", all:"\\forall", example:"\\exists x,\\ \\neg P(x)",
    cases:"\\text{cases}", proof:"\\vdash", recursion:"n\\to n-1", induction:"P(n)\\to P(n+1)",
    parity:"\\bmod 2", xor:"a\\oplus b", seed:"\\text{seed}", texel:"W\\times H",
    bilinear:"L_v\\big(L_u(a,b),L_u(c,d)\\big)", sampling:"\\Delta u", mae:"\\mathrm{MAE}",
    tiling:"m\\times n", correlation:"\\frac{D}{E}", expectation:"\\mathbb{E}[X]",
    projection:"v\\cos\\theta", band:"\\left\\lfloor\\frac{r}{w}\\right\\rfloor+1",
    polygon:"p\\ge 3", symmetry:"90^\\circ\\times4", euler:"V-E+F=2",
    dual:"(V,E,F)\\longleftrightarrow(F,E,V)", deficit:"360^\\circ-\\sum_i \\alpha_i",
    goldenRatio:"\\varphi=\\frac{1+\\sqrt{5}}{2}", scaling:"k,\\ k^2,\\ k^3",
    tolerance:"|A-B|\\le\\varepsilon", dihedral:"\\theta", volume:"u^3"
  };
  const sketches = {
    polygon:"1.1", incidence:"2.1", polyhedron:"3.2", symmetry:"5.3", euler:"6.1",
    goldenRatio:"7.3", dual:"9.2", deficit:"10.1", dihedral:"13.3", volume:"17.2"
  };
  const labSketch = {polyhedra:"9.2", golden:"7.3"};

  function demo(t) {
    const tag = t("角亏","Defect");
    return finish([
      "# " + t("还能放下一张三角形吗？","Will one more triangle fit?"),
      "> OCC · " + t("几何探究","Geometry investigation") + " · ZG-10.1",
      t("把三张正三角形纸片的一个角对齐在同一点。逐张加到六张，不重叠地摊开。第几张让缺口刚好消失？",
        "Bring one corner of each of three equilateral triangles to the same point. Add triangles one at a time, laying them flat without overlap. Which one closes the gap?"),
      figure("10.1",t),
      "## " + t("先用纸片预测","Predict with paper"),
      t("一张正 $n$ 边形的内角记为 $\\alpha$，围在一起的片数记为 $m$。把余下的角记为 $\\delta$。先填表，再改代码。",
        "Let $\\alpha$ be the interior angle of a regular $n$-gon. Place $m$ such corners together. Call the remaining angle $\\delta$. Fill the table before editing the code."),
      math("\\alpha=\\frac{(n-2)180^\\circ}{n},\\qquad \\delta=360^\\circ-m\\alpha"),
      [
        t("| 片数 | 面角和 | 角亏 | 观察 |","| Pieces | Angle sum | Defect | Observation |"),
        "| ---: | ---: | ---: | --- |",
        t("| 3 | 180° | 180° | 还余半圈 |","| 3 | 180° | 180° | Half a turn left |"),
        "| 4 | … | … | … |","| 5 | … | … | … |","| 6 | … | … | … |"
      ].join("\n"),
      "## " + t("换成正方形试试","Try squares instead"),
      t("先运行一次。只把 n 从 3 改为 4，比较同样片数的两次结果。负数对应纸片的哪一部分？",
        "Run once. Change only n from 3 to 4 and compare the same number of pieces. Where do negative values show up on paper?"),
      [
        "```js",
        "const n = 3;",
        "const angle = 180 * (n - 2) / n;",
        "for (const m of [3, 4, 5, 6]) {",
        "  const gap = 360 - m * angle;",
        '  console.log("n=" + n, "m=" + m, "' + tag + ' " + gap + "°");',
        "}","```"
      ].join("\n"),
      "## " + t("做一张观测卡","Make an observation card"),
      t("将下面的示例改成你的另一次观测。把片数、面角和与角亏一起更新。",
        "Replace this example with another observation. Update the piece count, angle sum and defect together."),
      [
        "```html","<figure>",
        "  <figcaption>" + t("三张正三角形","Three equilateral triangles") + "</figcaption>",
        "  <p>" + t("面角和","Angle sum") + " 180° · " + tag + " 180°</p>",
        "</figure>","```"
      ].join("\n"),
      t("**我的解释**　要形成一个严格凸的顶点，角亏的符号应该怎样？仅看一个顶点还不知道什么？",
        "**My explanation**　Which sign must the defect have at a strictly convex corner? What can one corner alone leave undecided?")
    ]);
  }

  function ruleInvestigation(t,show) {
    const blocks=[
      "# "+t("从图案反推规则","Inferring a rule from its pattern"),
      "> OCC · "+t("编程探究","Coding investigation")+" · rules",
      t("同一张表能画出许多行。倒过来，给你几行图案，能把整张表找回来吗？",
        "One table can draw many rows. Can a few rows tell you the whole table?"),
      t("黑格记 1，白格记 0。无限长的一行上，起初只有中间三格可以是黑的。每格读上一行的左、中、右三格，查表决定自己的新颜色。所有格同时更新，每次都用同一张表。",
        "Black is 1 and white is 0. On an infinite line only the middle three cells may start black. Each cell reads the triple above it, from left to right, to find its new color. All cells update together using the same table at every step."),
      "## "+t("1 · 读图，先用纸笔","1 · Read the pattern on paper"),
      t("初态是 `010`。这里只画出 $x=-2,\\ldots,2$。在第 0 行圈出连续三格，往正下方看中格的新颜色，再把圈向右移一格。左右两端也要读。第 0 行窗外全白，第 1 行窗外的颜色怎样确定？",
        "Start with `010`. We see only $x=-2,\\ldots,2$. Circle three cells in row 0. Read the new color directly below the middle cell, then slide one place right. Include both edges. The cells outside the window start white. How can you tell their color in row 1?"),
      [
        t("| 行 | −2 | −1 | 0 | 1 | 2 |","| Row | −2 | −1 | 0 | 1 | 2 |"),
        "| --- | ---: | ---: | ---: | ---: | ---: |",
        "| 0 | 0 | 0 | 1 | 0 | 0 |",
        "| 1 | 0 | 1 | 0 | 1 | 0 |",
        "| 2 | 1 | 0 | 0 | 0 | 1 |"
      ].join("\n"),
      t("在下表的第一行记下第 0 行到第 1 行读到的输出。再从第 1 行读到第 2 行，把已有结果抄到第二行，只补新证据。没见过的留问号。哪一格帮你填了新的一项？",
        "Record the outputs you read from row 0 to row 1. Copy them to the next line of the table and add the evidence from row 1 to row 2. Leave unseen entries as question marks. Which cell gave you a new entry?"),
      [
        t("| 证据 | 111 | 110 | 101 | 100 | 011 | 010 | 001 | 000 |","| Evidence | 111 | 110 | 101 | 100 | 011 | 010 | 001 | 000 |"),
        "| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |",
        "| 0 → 1 | ? | ? | ? | ? | ? | ? | ? | ? |",
        "| 0 → 1 → 2 | ? | ? | ? | ? | ? | ? | ? | ? |",
        t("| 补充实验后 | ? | ? | ? | ? | ? | ? | ? | ? |","| Both trials | ? | ? | ? | ? | ? | ? | ? | ? |"),
        t("| 权值 | 128 | 64 | 32 | 16 | 8 | 4 | 2 | 1 |","| Weight | 128 | 64 | 32 | 16 | 8 | 4 | 2 | 1 |")
      ].join("\n"),
      t("把输出为 1 的列的权值相加，就得到规则编号。每个问号都可独立填 0 或 1。如果还有 $m$ 个问号，能写出多少个不同的编号？",
        "Add the weights of the columns with output 1 to get the rule number. Each question mark can independently be 0 or 1. How many different numbers can you make with $m$ question marks?"),
      "## "+t("2 · 只再更新一次","2 · One more update"),
      t("另起一行，自己选中间三格。先写下想查的表项，再预测这次能消去几个问号。把代码第一行引号里的三位数换成你的选择。`trials` 记录每种起点更新一次后看到的五格。读出对应的一行，在原有证据上补表，再运行 JS 核对。",
        "Choose the middle three cells of a fresh start. Name the entries you want to test and predict how many question marks will disappear. Change the three digits in quotes on the first line. The `trials` data give the five visible cells after one update for each start. Use your reading to fill in the table, keeping the earlier evidence. Then run the code to check."),
      t("程序逐格筛选编号。把三格当作二进制数 $k$，`(r >> k) & 1` 就读出了编号 $r$ 中权值为 $2^k$ 的那一位。",
        "The program filters rule numbers one cell at a time. Read the triple as a binary number $k$. The expression `(r >> k) & 1` picks out the bit of rule $r$ with weight $2^k$."),
      [
        "```js",
        'const seed = "011";',
        "const trials = {",
        '  "000": "00000", "001": "00101", "010": "01010", "011": "01111",',
        '  "100": "10100", "101": "10001", "110": "11110", "111": "11011"',
        "};",
        'if (typeof seed !== "string" || !Object.hasOwn(trials, seed)) {',
        '  throw Error("'+t("请在引号内填三位 0 或 1","Use three digits, each 0 or 1, in quotes")+'");',
        "}",
        "let ids = Array.from({length: 256}, (_, i) => i);",
        "function read(before, after) {",
        '  const row = "0" + before + "0";',
        "  const pairs = [];",
        "  for (let i = 0; i < 5; i++) {",
        "    const word = row.slice(i, i + 3);",
        "    const k = parseInt(word, 2);",
        "    const color = Number(after[i]);",
        "    ids = ids.filter(r => ((r >> k) & 1) === color);",
        '    pairs.push(word + "→" + color);',
        "  }",
        '  console.log(before, "→", after, pairs.join("  "));',
        '  console.log("'+t("候选编号","Candidate rules")+'", ids.join(", "));',
        "}",
        'read("00100", "01010");',
        'read("01010", "10001");',
        'read("0" + seed + "0", trials[seed]);',
        "```"
      ].join("\n"),
      "## "+t("3 · 如何验证结论？","3 · How can you be sure?"),
      t("**我的证据**　我选的初态是……，新观察到的输入有……，还剩……条规则。如果还剩两条规则，找出它们输出不同的那一列。怎样安排初态，才能在中心位置读到这一列的输入？",
        "**My evidence**　I chose …, saw … for the first time and was left with … . If two candidates remain, find a column where they disagree. How could you bring it to the very center?"),
      t("**再想一步**　若只从单个黑格出发，一直往下画，能等到所有问号都消失吗？逐行标出黑格的横坐标，看看奇偶性怎样变化。",
        "**Look back**　If you keep drawing from a single black cell, will every question mark eventually disappear? Mark the black cells by even or odd position. What changes from one row to the next?")
    ];
    if(show)blocks.push(
      "## "+t("核对推理","Check the reasoning"),
      t("**哪些输出已经确定？**　第 0 行从左到右读到 `000→0`、`001→1`、`010→0`、`100→1`、`000→0`。窗外也全读到 `000`，所以第 1 行窗外仍是白格。第 1 行正中又读到 `101→0`。改变这五项中的任意一项，图中至少有一格会不同。",
        "**Which outputs are necessary?** Row 0 gives `000→0`, `001→1`, `010→0`, `100→1`, `000→0` from left to right. Every cell outside the window also reads `000`, so the outside is still white in row 1. The center of row 1 adds `101→0`. Changing any of these five entries would contradict a visible cell."),
      t("**为什么五项就够了？**　第 0 行只有原点是黑格。假设第 $n$ 行的黑格都满足 $x+n$ 为偶数，就没有两个黑格相邻。可能读到的只有上面五种三格。它们只在左右恰有一个黑格时输出 1，所以新黑格都在旧黑格旁边，满足 $x+(n+1)$ 为偶数。由此逐行归纳，凡符合五项的规则，从这个起点出发，每一行都完全相同。",
        "**Why do five entries suffice?** In row 0 only the origin is black. Suppose every black cell in row $n$ has $x+n$ even. No two black cells are adjacent, so only the five triples above are possible. They produce black exactly when one of the two neighbors is black. Each new black cell is thus next to an old one, with $x+(n+1)$ even. Starting from the same row, all rules agreeing on those five entries therefore give identical rows by induction."),
      t("**数一数**　每多一个问号，选择就翻一倍。$m$ 个问号对应 $2^m$ 个编号。第一次更新后剩 4 个问号，第二次后剩 3 个。`001` 和 `100` 贡献 $2+16=18$。余下的 `011`、`110`、`111` 可各自决定是否加 8、64、128，共 $2^3=8$ 个编号。",
        "**Count the possibilities.** Each open entry doubles the choices, so $m$ question marks give $2^m$ numbers. Four entries remain open after one update and three after two. The entries `001` and `100` contribute $2+16=18$. Each of `011`, `110` and `111` independently adds either zero or its weight of 8, 64 or 128, giving $2^3=8$ numbers."),
      math("18,\\ 26,\\ 82,\\ 90,\\ 146,\\ 154,\\ 210,\\ 218"),
      t("**反例**　另以 `011` 为初态，只新增 `011→1` 和 `110→1`。规则 90 和 218 都符合观察结果，却在输入 `111` 时给出不同的输出。即使单点图案永远相同，两条规则也可以不同。",
        "**Counterexample.** A fresh start of `011` adds only `011→1` and `110→1`. Both 90 and 218 fit, yet their outputs for `111` are opposite. Even an infinite match from one black cell need not mean identical rules."),
      t("**一次补齐**　保留原有的五项证据，以 `111` 为初态再更新一次，得到 `11011`。在 $x=-1,0,1$ 依次读到 `011→1`、`111→0`、`110→1`。八项都已确定，唯一编号是 $18+8+64=90$。其余起点都读不到 `111`，一次更新无法补齐。",
        "**Fill every gap in one update.** Return to the original five entries. A fresh start of `111` gives `11011`. At $x=-1,0,1$ we read `011→1`, `111→0`, `110→1` respectively. All eight entries are fixed, so the only number is $18+8+64=90$. No other allowed start can test `111` in one update.")
    );
    return finish(blocks);
  }

  function worldStep(id,t){
    if(!/^[1-9]\d{0,4}-[023](?:-(?:0|[1-9]\d{0,2})){11}$/.test(id))return "";
    const [step,study,from,cell,source,before,...allowed]=id.split("-").map(Number);
    if(step>18000||from>528||cell>528||from===cell||!source||!before||
      [source,before,...allowed].some(mask=>mask>127))return "";
    for(let i=0;i<7;i++)for(let j=0;j<i;j++){
      if(((allowed[i]>>j)&1)!==((allowed[j]>>i)&1))return "";
    }
    const names=[t("水面","Water"),t("草地","Grass"),t("树林","Grove"),t("道路","Path"),
      t("一层","1 floor"),t("二层","2 floors"),t("三层","3 floors")];
    if(study)names.splice(3,3,t("青色","Teal"),t("橙色","Orange"),t("紫色","Violet"));
    const union=allowed.reduce((mask,row,i)=>(source&(1<<i))?(mask|row):mask,0);
    const after=before&union, removed=before&~union;
    const row=(label,mask)=>"| "+label+" | "+mask+" | `"+mask.toString(2).padStart(7,"0")+"` | "+
      (names.filter((_,i)=>mask&(1<<i)).join(" · ")||"∅")+" |";
    const bit=study?(source===16?5:4):(source===8?2:3);
    const topic=study?t(study+" 色奇环",study+"-color odd cycle"):t("世界生成","World growth");
    return finish([
      "# "+(after?t("邻格还能保留哪些候选？","Which candidates can the neighbor keep?"):
        t("邻格为什么没有可选项？","Why did the neighbor run out of options?")),
      "> OCC · "+topic+" · "+t("第 "+step+" 步","Step "+step)+" · #"+from+" → #"+cell,
      t("逐一检查目标格的候选。只要它能与来源格中至少一种候选相邻，就保留。先看表格前两行，预测哪些选项会被排除。",
        "A target option survives if at least one source candidate allows it. Read the first two rows and predict what will be ruled out."),
      [t("| 格子 | 掩码 | 二进制 | 候选 |","| Cell | Mask | Binary | Candidates |"),"| --- | ---: | ---: | --- |",
        row(t("来源","Source")+" #"+from,source),row(t("目标","Target")+" #"+cell,before),
        row(t("保留","Kept"),after),row(t("排除","Removed"),removed)].join("\n"),
      "## "+t("核对这一步","Check this step"),
      t("用数字掩码表示候选集合。各位从右往左依次编号为 0 到 6。第 `i` 位为 1，表示类型 `i` 仍可选。`allowed[i]` 记录该类型允许的邻居。",
        "A numeric mask represents a set. Number the bits from 0 to 6 starting on the right. A 1 at bit `i` means type `i` is an option. `allowed[i]` lists its allowed neighbors."),
      t("用 `|`（按位或）合并允许的邻居，得到并集 `"+union+"`。再用 `&`（按位与）求交集，`"+before+" & "+union+" = "+after+"`。将并集按位取反后与原候选求交，便得到排除项。",
        "Combine allowed neighbors with `|` (bitwise OR) to get the union `"+union+"`. Intersect it with the target using `&` (bitwise AND), giving `"+before+" & "+union+" = "+after+"`. Flip the union’s bits and intersect again to find the removed options."),
      ["```js","const source = "+source+";","const before = "+before+";",
        "const allowed = ["+allowed.join(", ")+"];","let union = 0;",
        "for (let i = 0; i < allowed.length; i++) {",
        "  if (source & (1 << i)) union |= allowed[i];","}",
        "const after = before & union;","const removed = before & ~union;",
        'console.log("'+t("允许并集","Union")+'", union);',
        'console.log("'+t("保留","Kept")+'", after);',
        'console.log("'+t("排除","Removed")+'", removed);',"```"].join("\n"),
      t("**再试一次**　只把 `source` 改为 `"+(1<<bit)+"`（"+names[bit]+"）。先预测目标格会保留什么，再运行代码核对。",
        "**Try again** Change only `source` to `"+(1<<bit)+"` ("+names[bit]+"). Predict what the target will keep, then run the code to check.")
    ]);
  }
  function flowStep(id,t){
    const maxFields=4+2*528,fields=id.split("-",maxFields+1);
    if(fields.length<6||fields.length>maxFields||fields.length%2||
      fields.some(x=>!/^(?:0|[1-9]\d{0,15})$/.test(x)))return "";
    const values=fields.map(Number);
    if(!values.every(Number.isSafeInteger))return "";
    const [mode,cell,head,water,...pairs]=values,bed=head-water;
    if(mode>1||cell>528||bed<1||bed>96)return "";
    const targets=[],seen=new Set([cell]);
    for(let i=0;i<pairs.length;i+=2){
      const neighbor=pairs[i];
      if(neighbor>528||seen.has(neighbor))return "";
      seen.add(neighbor);
      targets.push([neighbor,pairs[i+1]]);
    }
    function share(head, water, targets, split) {
      const lower = targets.map(([id, h]) => ({id, drop: head - h}))
        .filter(x => x.drop > 0)
        .sort((a, b) => b.drop - a.drop || a.id - b.id);
      if (!lower.length) return [];
      const q = Math.min(water, 16, Math.floor(lower[0].drop / 2));
      if (!q) return [];
      if (!split) return [[lower[0].id, q]];
      const total = lower.reduce((s, x) => s + BigInt(x.drop), 0n);
      let left = q;
      for (const x of lower) {
        const part = BigInt(q) * BigInt(x.drop);
        x.units = Number(part / total);
        x.rest = part % total;
        left -= x.units;
      }
      lower.sort((a, b) => Number(b.rest - a.rest) || a.id - b.id);
      for (let i = 0; i < left; i++) lower[i].units++;
      return lower.filter(x => x.units).sort((a, b) => a.id - b.id)
        .map(x => [x.id, x.units]);
    }
    const split=mode===1;
    const route=flag=>flag?t("按比例分流","Proportional split"):t("最大落差","Steepest drop");
    const answer=flag=>{
      const result=share(head,water,targets,flag);
      const out=result.reduce((sum,[,q])=>sum+q,0);
      return "| "+route(flag)+" | `"+JSON.stringify(result)+"` | "+out+" | "+(water-out)+" |";
    };
    return finish([
      "# "+t("下一步，水从 #"+cell+" 流向哪里？","Where will water from #"+cell+" go next?"),
      "> OCC · "+t("世界生成","World growth")+" · "+route(split),
      t("地表 "+bed+" + 可用水量 "+water+" = 水头 **"+head+"**。`targets` 列出 `[邻格编号, 水头]`，海面水头为 0。",
        "Ground "+bed+" + water "+water+" = head **"+head+"**. `targets` lists `[cell ID, head]`. Sea level is 0."),
      t("水只流向低处。取可用水量、16、最大落差的一半三者中的最小值，向下取整。`false` 只选落差最大的邻格。`true` 按落差比例分流，先取整数，再按余数从大到小各补 1。并列时编号小的优先。",
        "Water flows downhill. Round down the least of available water, 16 and half the largest drop. `false` takes the steepest drop. `true` splits by drop. Round shares down, then give one unit each in descending order of remainder. Smaller IDs win ties."),
      ["```js","const split = "+split+";","const bed = "+bed+", water = "+water+";",
        "const targets = "+JSON.stringify(targets)+";",
        share.toString().replace(/\r?\n    /g,"\n"),
        "console.log(JSON.stringify(share(bed + water, water, targets, split)));","```"].join("\n"),
      t("**再试一次**　只把 `split` 改为 `"+!split+"`。预测流向和总流量的变化，再运行核对。",
        "**Try again** Change only `split` to `"+!split+"`. Predict the destinations and total outflow, then run the code to check."),
      [t("| 规则 | [邻格编号, 流量] | 流出 | 流出后余量 |","| Rule | [Cell ID, flow] | Outflow | Before inflow |"),
        "| --- | --- | ---: | ---: |",answer(split),answer(!split)].join("\n")
    ]);
  }
  /** @param {string} id @param {number} count */
  function numericFields(id,count){
    const fields=id.split("-",count+1);
    if(fields.length!==count||fields.some(x=>!/^(?:0|[1-9]\d{0,15})$/.test(x)))return null;
    const values=fields.map(Number);
    return values.every(Number.isSafeInteger)?values:null;
  }
  function ecoStep(id,t){
    const values=numericFields(id,14);
    if(!values)return "";
    const [cell,tick,stage,age,moisture,rain,water,slope,seeds,mature,spread,shade,competition,draw]=values;
    if(cell>528||tick<1||stage>4||age>=tick||(!stage&&age)||moisture>100||rain>16||
      slope>96||seeds>528||mature>seeds||spread>100||shade>100||competition>1||draw>99)return "";
    function predict(shade) {
      const supply = 12 + 16*rain + 6*Math.min(15, water);
      const target = Math.min(100, supply + Math.floor(shade/5));
      const wet = Math.floor((3*moisture + target)/4);
      const cost = competition ? Math.min(36, 6*mature) : 0;
      const fit = Math.max(0, 100 - 2*Math.abs(wet - 50)
        - Math.floor(slope/2) - Math.floor(shade/2) - cost);
      const chance = stage === 0 && fit >= 35
        ? Math.min(100, Math.floor(spread*fit*seeds/100)) : 0;
      let next = stage;
      if (wet < 15 || wet > 85 || fit < [20,20,20,30,44][stage])
        next = Math.max(0, stage - 1);
      else if (stage === 0) next = Number(draw < chance);
      else if (stage < 4 && age + 1 >= [0,2,3,4][stage]
        && fit >= [0,35,55,70][stage]) next++;
      const nextAge = next && next === stage ? age + 1 : 0;
      return [wet, fit, chance, next, nextAge];
    }
    const stages=[t("裸地","Bare"),t("幼苗","Seedling"),t("草甸","Meadow"),t("灌木","Shrub"),t("乔木","Tree")];
    const retry=shade<50?100:0;
    const answer=value=>{
      const [wet,fit,chance,next,age]=predict(value);
      return "| "+[value,wet,fit,chance,next+" "+stages[next],age].join(" | ")+" |";
    };
    return finish([
      "# "+t("第 "+cell+" 格的植被会怎样变化？","What grows next in cell #"+cell+"?"),
      "> OCC · "+t("植被演替 · 第 "+tick+" 步","Plant succession · Step "+tick)+" · "+stages[stage],
      t("阶段 0 至 4 依次为裸地、幼苗、草甸、灌木、乔木。`age` 记录在当前阶段停留的步数。裸地上，抽样值 `draw`（0 至 99）小于萌发率的百分数时长出幼苗。",
        "Stages 0–4 are bare ground, seedling, meadow, shrub and tree. `age` counts steps in a stage. Bare ground sprouts if `draw` (0–99) is below the germination percentage."),
      t("`seeds` 为提供种子的邻格数，`mature` 只计其中的灌木和乔木。遮阴能保湿，也会减少光照。哪种影响更大？",
        "`seeds` counts neighbors supplying seeds. `mature` counts only shrubs and trees. Shade retains moisture but reduces light. Which effect dominates?"),
      ["```js","const shade = "+shade+";",
        "const stage = "+stage+", age = "+age+", moisture = "+moisture+", draw = "+draw+";",
        "const rain = "+rain+", water = "+water+", slope = "+slope+";",
        "const seeds = "+seeds+", mature = "+mature+", spread = "+spread+", competition = "+Boolean(competition)+";",
        predict.toString().replace(/\r?\n    /g,"\n"),
        "console.log(JSON.stringify(predict(shade)));","```"].join("\n"),
      t("**再试一次**　只把 `shade` 改为 `"+retry+"`，保留原抽样值。预测湿度和阶段，再运行核对。",
        "**Try again** Change only `shade` to `"+retry+"`. Keep the same draw. Predict moisture and stage, then run the code."),
      [t("| 遮阴 | 湿度 | 适宜度 | 萌发率 % | 阶段 | 阶段龄 |","| Shade | Moisture | Fitness | Chance % | Stage | Age |"),
        "| ---: | ---: | ---: | ---: | --- | ---: |",answer(shade),answer(retry)].join("\n")
    ]);
  }
  function routeStep(id,t){
    const values=numericFields(id,10);
    if(!values)return "";
    const [from,to,bedFrom,bedTo,depth,stage,slopeOn,waterOn,plantsOn,previous]=values;
    if(from>528||to>528||from===to||bedFrom<1||bedFrom>96||bedTo<1||bedTo>96||
      stage>4||slopeOn>1||waterOn>1||plantsOn>1||previous>20000)return "";
    function cross(slopeOn, waterOn, plantsOn) {
      const slope = slopeOn ? Math.ceil(Math.abs(bedTo - bedFrom)/8) : 0;
      const water = waterOn ? Math.min(depth, 8) : 0;
      const plants = plantsOn ? [0, 0, 1, 2, 4][stage] : 0;
      const cost = 1 + slope + water + plants;
      return [slope, water, plants, cost, previous + cost];
    }
    const switches=[slopeOn,waterOn,plantsOn].map(Boolean);
    const change=depth?1:stage>=2?2:0;
    const name=["slopeOn","waterOn","plantsOn"][change],retry=switches.slice();
    retry[change]=!retry[change];
    const row=flags=>"| `"+flags[change]+"` | "+cross(...flags).join(" | ")+" |";
    return finish([
      "# "+t("从 #"+from+" 到 #"+to+"，这一步代价多大？","What does the step from #"+from+" to #"+to+" cost?"),
      "> OCC · "+t("路径搜索 · 到达 #"+from+" 时累计代价为 "+previous,"Pathfinding · Cost to reach #"+from+" is "+previous),
      t("每步的基本代价是 1。按开关选择附加项。将两格的高差除以 8，向上取整。积水和植被只看进入的格子，积水最多计 8。`stage` 从 0 到 4 依次表示裸地、幼苗、草甸、灌木、乔木，对应代价 0、0、1、2、4。",
        "Each step costs 1 plus the enabled charges. Divide the absolute height difference by 8 and round up. Only the cell you enter contributes water and plants. Water adds at most 8. Stages 0–4 (bare ground, seedling, meadow, shrub, tree) add 0, 0, 1, 2 and 4 respectively."),
      ["```js","const slopeOn = "+switches[0]+", waterOn = "+switches[1]+", plantsOn = "+switches[2]+";",
        "const bedFrom = "+bedFrom+", bedTo = "+bedTo+", previous = "+previous+";",
        "const depth = "+depth+", stage = "+stage+";",
        cross.toString().replace(/\r?\n    /g,"\n"),
        "console.log(JSON.stringify(cross(slopeOn, waterOn, plantsOn)));","```"].join("\n"),
      t("**再试一次**　保留先前累计的代价，只把 `"+name+"` 改为 `"+retry[change]+"`。预测这一步的代价，再运行核对。",
        "**Try again** Keep the previous cost fixed. Change only `"+name+"` to `"+retry[change]+"`. Predict the step cost, then run the code."),
      ["| "+name+" | "+t("高差 | 积水 | 植被 | 本步 | 累计","Height | Water | Plants | Step | Total")+" |",
        "| --- | ---: | ---: | ---: | ---: | ---: |",row(switches),row(retry)].join("\n"),
      t("**少走几步一定省力吗？**　假设两条路的逐步代价分别为 `6, 1` 和 `1, 1, 1, 1`。广度优先搜索（BFS）选步数最少的路。Dijkstra 和这里的 A* 选总代价最低的路。它们会怎样选？",
        "**Do fewer steps cost less?** Two routes have step costs `6, 1` and `1, 1, 1, 1`. BFS minimizes steps. Dijkstra and the A* search used here minimize total cost. Which route will each choose?")
    ]);
  }
  /** @param {(number|number[])[]} items @param {number} n */
  const codeList=(items,n)=>"["+items.map((item,i)=>(i&&i%n===0?"\n  ":"")+JSON.stringify(item)).join(",")+"]";
  function networkStep(id,t){
    const [nodes,...links]=id.split("_",3*529+2);
    const count=nodes.split("-",530).length;
    if(count>529||links.length>3*count)return "";
    const sites=numericFields(nodes,count);
    if(!sites||sites.some(n=>n>528))return "";
    const ids=new Set(sites),edges=[],seen=new Set();
    if(ids.size!==count)return "";
    for(const link of links){
      const edge=numericFields(link,3);
      if(!edge)return "";
      const [u,v,cost]=edge,key=u+"-"+v;
      if(u>=v||!ids.has(u)||!ids.has(v)||cost<1||cost>200000||seen.has(key))return "";
      seen.add(key);
      edges.push(edge);
    }
    function kruskal(sites, edges) {
      const parent = new Map(sites.map(v => [v, v]));
      function root(v) {
        while (parent.get(v) !== v) v = parent.get(v);
        return v;
      }
      let chosen = 0, sum = 0;
      edges.sort((a,b) => a[2]-b[2] || a[0]-b[0] || a[1]-b[1]);
      for (const [u, v, cost] of edges) {
        const a = root(u), b = root(v);
        if (a === b) continue;
        parent.set(a, b);
        chosen++;
        sum += cost;
      }
      return [sites.length - chosen, chosen, sum];
    }
    const retry=edges.length?"edges.shift()":count>1?"edges.push(["+sites.slice(0,2).sort((a,b)=>a-b).join(",")+",1])":
      "sites.push("+(sites[0]===0?1:0)+")";
    return finish([
      "# "+t("哪些路值得保留？","Which roads should we keep?"),
      "> OCC · Kruskal · "+t(count+" 个站点，"+edges.length+" 条候选边","Sites "+count+" · Candidate edges "+edges.length),
      t("每条边写成 `[站点甲, 站点乙, 代价]`。从代价最低的边开始，同价时依次比较两端的编号。起初每站各成一组。并查集用 `root` 找到各组的代表站。两端同组时，加边就会成环，跳过它。两端分属不同组时，保留这条边，合并两组。",
        "Each edge is `[site, site, cost]`. Try the cheapest first. Break ties by the first ID, then the second. Each site starts in its own set. In this disjoint set structure, `root` finds the representative. Equal roots mean a cycle would form. Otherwise keep the edge and join the sets."),
      ["```js","const sites = "+codeList(sites,14)+";","const edges = "+codeList(edges,4)+";",
        kruskal.toString().replace(/\r?\n    /g,"\n"),
        "console.log(JSON.stringify(kruskal(sites, edges)));","```"].join("\n"),
      t("输出依次为连通分量数、入选边数和入选边的代价之和。每个分量得到一棵最小生成树。两条边共用的路段在总和中计了两次，实际铺路只计一次。",
        "The output gives components, edges kept and total edge cost. Each component gets a minimum spanning tree. A road segment shared by two chosen edges counts twice in this sum but is built once."),
      t("**再试一次**　在 `console.log` 前插入 `"+retry+";`。先预测哪几项会变，再运行核对。为什么分量数与入选边数之和总是站点数？",
        "**Try again** Insert `"+retry+";` before `console.log`. Predict which values will change, then run it. Why do components and edges kept always add up to the number of sites?")
    ]);
  }
  function frontageStep(id,t){
    const parts=id.split("_",3);
    if(parts.length!==2)return "";
    const count=parts[0].split("-",6).length;
    if(count<2||count>5)return "";
    const cells=numericFields(parts[0],count),values=numericFields(parts[1],4);
    if(!cells||!values||cells.some(i=>i>528)||new Set(cells).size!==count)return "";
    const [height,limit,first,round]=values;
    const distance=count-1;
    if(limit<1||limit>(distance>=3?2:3)||first<distance||first>7||round>9)return "";
    const home=cells[0];
    /** @type {[number,number][]} */
    const edges=cells.slice(1).map((next,i)=>[cells[i],next]);
    const parent=new Map(edges);
    function inspect(round) {
      let cell = home, steps = 0;
      while (true) {
        const next = parent.get(cell);
        if (next === undefined) break;
        cell = next;
        steps++;
        if (steps > parent.size) throw Error("Cycle");
      }
      let floors = 0;
      for (let r = first; r <= round && floors < limit; r++) {
        floors++;
      }
      return [cell, steps, floors];
    }
    if(height!==inspect(round)[2])return "";
    const retry=height===limit?first-1:first+limit-1;
    const row=r=>"| "+r+" | "+inspect(r).join(" | ")+" |";
    return finish([
      "# "+t("从 "+home+" 号地块到主路有几步？","How far is lot "+home+" from the main road?"),
      "> OCC · "+t("沿路聚落 · 第 "+round+" 轮 · "+home+" 号地块"+(height?"已建 "+height+" 层":"尚未起建"),
        "Roadside settlement · Round "+round+" · Floors on lot "+home+" · "+height),
      t("在规划图上从住宅用地出发，每跨过一条共边算一步。`parent` 中每对格号依次表示当前格和通往主路或站点的下一格。先用箭头把它们连起来。哪一格是出口？",
        "Start at the lot on the plan. Each shared edge you cross counts as one step. Each pair in `parent` gives a cell and the next cell toward a main road or station. Draw the arrows on paper. Which cell is the exit?"),
      t("`first` 表示建成第一层的轮次。以后每轮加一层，达到上限 `limit` 后停止。试着先写出每轮的层数。输出依次为出口格号、步数和当前层数。",
        "The first floor appears in round `first`. Add one floor per round up to `limit`. Predict the height each round. The output gives the exit cell, steps and current floor count."),
      ["```js","const home = "+home+", round = "+round+";","const first = "+first+", limit = "+limit+";",
        "const parent = new Map("+JSON.stringify(edges)+");",
        inspect.toString().replace(/\r?\n    /g,"\n"),
        "console.log(JSON.stringify(inspect(round)));","```"].join("\n"),
      t("**再试一次**　只把 `round` 改为 `"+retry+"`。哪项结果会改变？如果步数超过 `parent` 中的格号对数，为什么可以断定路线成环？",
        "**Try again** Change only `round` to `"+retry+"`. Which result changes? Why must the walk contain a cycle if it takes more steps than there are pairs in `parent`?"),
      [t("| 轮次 | 出口格号 | 步数 | 层数 |","| Round | Exit cell | Steps | Floors |"),
        "| ---: | ---: | ---: | ---: |",row(round),row(retry)].join("\n")
    ]);
  }
  /** @param {string} id @param {(zh:string,en:string)=>string} t */
  function residentsStep(id,t){
    const values=numericFields(id,7);
    if(!values||values.some(v=>v>1587))return "";
    const [demand,previous,arrived,left,built,retired,previousFloors]=values;
    if(left!==Math.max(previous-demand,0)||built>arrived||arrived+retired>529||
      retired>previousFloors-previous||previousFloors+built>1587)return "";
    /** @param {number} demand */
    function balance(demand) {
      const housed = previous + arrived - left;
      const floors = previousFloors + built - retired;
      return [housed, demand - housed, floors - housed];
    }
    const [,waiting,vacant]=balance(demand);
    if(waiting<0||vacant<0)return "";
    const retry=waiting?demand-1:demand+1;
    /** @param {number} n */
    const row=n=>"| "+n+" | "+balance(n).join(" | ")+" |";
    return finish([
      "# "+t("还有多少户在等候？","How many households are waiting?"),
      "> OCC · "+t("聚落演化 · 每层安置一户","Town growth · One household per floor"),
      t("上轮已安置 "+previous+" 户，共有 "+previousFloors+" 层住宅。本轮需求 `demand` 包括继续居住的家庭。先根据迁入和迁出算出已安置户数，再根据增建和拆除算出总层数。",
        "Start with last round’s totals for households housed (`previous`) and floors (`previousFloors`). Track moves in and out, then floors added and removed. This round’s `demand` includes households that stay."),
      t("输出依次为已安置户数、等候户数和空置层数。前两项之和应当是多少？第一项与第三项之和呢？",
        "The output gives households housed, households waiting and vacant floors. What can you check by adding the first two numbers? What about the first and third?"),
      ["```js","const demand = "+demand+";","const previous = "+previous+", previousFloors = "+previousFloors+";",
        "const arrived = "+arrived+", left = "+left+";","const built = "+built+", retired = "+retired+";",
        balance.toString().replace(/\r?\n    /g,"\n"),
        "console.log(JSON.stringify(balance(demand)));","```"].join("\n"),
      t("**再试一次**　本轮分配结束后，"+(waiting?"一户撤回了等候申请":"又有一户提出申请")+"。下轮才重新分配。只把 `demand` 改为 `"+retry+"`，预测哪一项会改变。",
        "**Try again** After allocation, "+(waiting?"one household leaves the waiting list":"one more household applies")+". No one moves until next round. Change only `demand` to `"+retry+"`. Which result will change?"),
      [t("| 需求户数 | 已安置户数 | 等候户数 | 空置层数 |","| Demand | Housed | Waiting | Vacant floors |"),
        "| ---: | ---: | ---: | ---: |",row(demand),row(retry)].join("\n"),
      t("**回到地图**　如果通往主路的巷道已满，为什么有空房也可能需要等候？",
        "**Back to the map** If a lane to the main road is at capacity, why might a household have to wait even when a floor is vacant?")
    ]);
  }
  /** @param {string} id @param {(zh:string,en:string)=>string} t */
  function extensionStep(id,t){
    const records=id.split("_",530);
    if(records.length>529)return "";
    const seen=new Set();
    /** @type {number[][]} */
    const lanes=[];
    for(const record of records){
      const lane=numericFields(record,4);
      if(!lane)return "";
      const [cell,usage,,pressure]=lane;
      if(cell>528||seen.has(cell)||usage<1||usage>1587||pressure<1)return "";
      seen.add(cell);
      lanes.push(lane);
    }
    /** @param {number} threshold */
    function choose(threshold) {
      let cell = -1, best = 0;
      for (const [id, x, , n] of lanes) {
        const score = Number(n >= threshold) * x;
        if (score <= 0) continue;
        if (score > best || (score === best && id < cell)) {
          cell = id;
          best = score;
        }
      }
      return [cell, best];
    }
    /** @param {number} n */
    const row=n=>"| "+n+" | "+choose(n).join(" | ")+" |";
    const columns=records.some(r=>r.length>16)?1:3;
    return finish([
      "# "+t("延伸主路，先选哪一格？","Which lane cell should extend the road?"),
      "> OCC · "+t("聚落演化 · 仅复算标准规则","Town growth · Standard rule only"),
      t("候选巷格都紧邻上轮满载的出口，水深也在允许范围内。每条记录 `[格号, x, y, n]` 中，`x` 是上轮通行户数，`y` 是本轮水深，`n` 是截至上轮出口连续满载且有家庭等候的轮数。",
        "Each candidate meets the depth limit and borders an exit that was full last round. In `[id, x, y, n]`, `x` counts households passing last round and `y` is current depth. For `n`, count back from last round while the exit was full and households were waiting."),
      t("按标准公式 `(n>=2)*x` 评分。`n` 达到两轮时得 `x` 分，未满两轮时得零分。取最高正分，同分取较小格号。先预测 `[获选格号, 分数]`。没有正分时返回 `[-1,0]`。",
        "The standard rule `(n>=2)*x` awards `x` points when `n` reaches two, otherwise zero. The highest positive score wins. Ties go to the smaller ID. Predict `[winning ID, score]` or `[-1,0]` if no score is positive."),
      ["```js","const lanes = "+codeList(lanes,columns)+";","const threshold = 2;",
        choose.toString().replace(/\r?\n    /g,"\n"),
        "console.log(JSON.stringify(choose(threshold)));","```"].join("\n"),
      t("**再试一次**　先把 `threshold` 改为 `1`，再改为 `3`。哪些巷格能得分？获选格号是否改变？",
        "**Try again** Change only `threshold` to `1`, then to `3`. Which cells score? Does the winner change?"),
      [t("| 最少连续轮数 | 获选格号 | 分数 |","| Minimum rounds | Winning ID | Score |"),
        "| ---: | ---: | ---: |",row(2),row(1),row(3)].join("\n")
    ]);
  }
  /** @param {string} id @param {(zh:string,en:string)=>string} t */
  function spareStep(id,t){
    const [key,...records]=id.split("_",531),args=numericFields(key,2);
    if(!args||args[0]<1||args[0]>3||args[1]>528||!records.length||records.length>529)return "";
    const [need,start]=args;
    /** @type {number[][]} */
    const cells=[];
    /** @type {Map<number,Set<number>>} */
    const graph=new Map();
    let links=0;
    for(const record of records){
      const count=record.split("-",532).length;
      if(count<3||count>531)return "";
      const row=numericFields(record,count);
      if(!row)return "";
      const [cell,role,free,...adjacent]=row;
      if(cell>528||graph.has(cell)||role>2||(role===0)!==(cell===start)||free>1587)return "";
      const neighbors=new Set(adjacent);
      links+=neighbors.size;
      if(neighbors.size!==adjacent.length||neighbors.has(cell)||links>6*records.length)return "";
      graph.set(cell,neighbors);
      cells.push(row);
    }
    if(!graph.has(start))return "";
    for(const [cell,neighbors] of graph)for(const next of neighbors){
      if(!graph.get(next)?.has(cell))return "";
    }
    /** @param {number} need */
    function route(need) {
      const map = [];
      for (const cell of cells) map[cell[0]] = cell;
      const queue = [[start]], seen = new Set([start]);
      for (const path of queue) {
        const [, role, , ...neighbors] = map[path[path.length - 1]];
        if (role === 2) return path;
        for (const next of neighbors.sort((a, b) => a - b)) {
          if (seen.has(next) || map[next][2] < need) continue;
          seen.add(next);
          queue.push([...path, next]);
        }
      }
      return [];
    }
    /** @param {number} n */
    const result=n=>{
      const path=route(n);
      return "| "+n+" | "+(path.length?path.at(-1)+" | "+(path.length-1):"— | —")+" |";
    };
    return finish([
      "# "+t(start+" 号住宅可以走哪个出口？","Which exit can serve home #"+start+"?"),
      "> OCC · "+t("广度优先搜索 · 通行余量","Breadth-first search · Route capacity"),
      t("同一住宅的 `need` 户共用一条路。每条记录依次列出格号、类别（0 住宅、1 巷道、2 出口）、剩余容量和相邻格号。图中已移除积水超限的格子。",
        "All `need` households share one route. Each record gives ID, type (0 home, 1 lane, 2 exit), free capacity and neighbors. Cells over the water limit are omitted."),
      t("从住宅出发，按步数由少到多搜索。邻格按编号从小到大检查，余量不足的巷道和出口都要跳过。先预测最短路径。无路可走时输出 `[]`。",
        "Search from the home in order of distance. Visit neighbors in ascending ID order. Skip lanes and exits with too little space. Predict the shortest path. No route gives `[]`."),
      ["```js","const need = "+need+";","const start = "+start+";","const cells = "+codeList(cells,3)+";",
        route.toString().replace(/\r?\n    /g,"\n"),
        "console.log(JSON.stringify(route(need)));","```"].join("\n"),
      t("**再试一次**　只改 `need`。增加一户后，最短路径有可能变短吗？为什么？",
        "**Try again** Change only `need`. Can adding a household make the shortest path shorter? Why?"),
      [t("| 需通行户数 | 出口格号 | 步数 |","| Households | Exit ID | Steps |"),
        "| ---: | ---: | ---: |",result(1),result(2),result(3)].join("\n")
    ]);
  }
  function inquiry(id,en){
    if(typeof id!=="string")return null;
    const pick=pair=>pair[Number(en)];
    const key=transferKey(id);
    if(key)return {unit:false,title:pick(transfers[key].title),steps:transferLabels(key,en).map(cue=>({cue}))};
    const unit=Object.hasOwn(zomeInquiry,id);
    if(!unit&&!Object.hasOwn(inquiries,id))return null;
    const q=unit?zomeInquiry[id]:inquiries[id];
    const item=unit?zomeUnits[Number(id)-1]:lessonBook[id];
    const stage=(name,question,cue)=>({name:pick(name),question,cue:pick(cue)});
    return {
      unit, title:pick(item.title), problem:pick(unit?item.project:item.task)+(q.setup?(en?" ":"")+pick(q.setup):""),
      hint:q.rescue?pick(q.rescue):"",
      steps:[
        stage(["理解问题","Understand the problem"],[q.prior,q.clarify].filter(Boolean).map(pick).join(en?" ":""),
          ["我的猜想和前提","My conjecture and assumptions"]),
        stage(["拟订计划","Devise a plan"],pick(q.plan),["先试什么，为什么","What I will try first and why"]),
        stage(["实施与核查","Carry out and check"],pick(q.probe),["关键一步和证据","A critical step and its evidence"]),
        stage(["回顾与迁移","Look back"],pick(q.reflect),["我保留或修正了什么，理由是什么","What I kept or revised and why"])
      ]
    };
  }
  function make(kind,id,en,withGuide=false,responses=[]) {
    if (typeof kind!=="string" || typeof id!=="string") return "";
    const english=en===true, show=withGuide===true;
    const t=(zh,eng)=>english?eng:zh;
    const pick=pair=>pair[Number(english)];
    const blocks=[];
    const add=(heading,body)=>blocks.push("## "+heading,body);
    function annotation(cue,raw){
      const answer=typeof raw==="string"?raw.trim():"";
      blocks.push("**"+cue+"**"+(answer?"":"　……"));
      if(!answer)return;
      // Keep free-form student text literal when a partner reopens the file.
      const fence="~".repeat(Math.max(3,...Array.from(answer.matchAll(/~+/g),m=>m[0].length+1)));
      blocks.push(fence+"text\n"+answer+"\n"+fence);
    }
    const tags=ids=>ids.map(key=>pick(concepts[key])).join(t("、",", "));
    const source=(label,key)=>"> OCC · "+label+" · "+key;
    const evidence=(first="A",second="B")=>[
      t("| 条件 | 我的预测 | 观察或计算 | 同伴复核 |","| Condition | Prediction | Observation or calculation | Peer check |"),
      "| --- | --- | --- | --- |",...[first,second].map(name=>"| "+name+" | … | … | … |")
    ].join("\n");
    if (kind==="demo") return demo(t);
    if (kind==="world") return worldStep(id,t);
    if (kind==="flow") return flowStep(id,t);
    if (kind==="eco") return ecoStep(id,t);
    if (kind==="route") return routeStep(id,t);
    if (kind==="network") return networkStep(id,t);
    if (kind==="frontage") return frontageStep(id,t);
    if (kind==="residents") return residentsStep(id,t);
    if (kind==="extension") return extensionStep(id,t);
    if (kind==="spare") return spareStep(id,t);
    if (kind==="investigation") return id==="rules"?ruleInvestigation(t,show):"";
    if(kind==="method"){
      if(!Object.hasOwn(methods,id))return "";
      const ref=methods[id];
      blocks.push("# "+pick(ref.title),source(t("方法附注","Reference"),id),pick(ref.idea));
      for(const [key,zh,eng] of methodSections)add(t(zh,eng),pick(ref[key]));
      add(t("资料出处","Sources"),ref.links.map(link=>"- ["+pick(link)+"]("+link[2]+")").join("\n"));
    } else if(kind==="transfer"){
      if(!Object.hasOwn(transfers,id))return "";
      const item=transfers[id],labels=transferLabels(id,english);
      const readings=Array.isArray(responses)?responses:[];
      blocks.push("# "+pick(item.title),source(t("迁移挑战","Transfer challenge"),"T-"+id),pick(item.problem));
      annotation(labels[0],readings[0]);
      add(t("对照实验","Compare the trials"),pick(item.instruction));
      const row=cells=>"| "+cells.join(" | ")+" |";
      blocks.push([
        row([t("条件","Condition"),...item.columns.map(pick)]),
        row(["---",...item.columns.map(()=>"---:")]),
        ...item.trials.map((trial,i)=>row([trial[1+Number(english)],...item.columns.map((_,j)=>
          transferNumber(readings[1+i*item.columns.length+j])??"…")]))
      ].join("\n"));
      if(show)blocks.push("**"+t("小提示","Hint")+"**　"+pick(item.hint));
      add(t("改变一个条件","Change one condition"),pick(item.change));
      const raw=readings[labels.length-2];
      const text=typeof raw==="string"?raw.normalize("NFKC").trim():"";
      const setting=text?trialSetting(id,text):null;
      const value=setting===null?"……":id==="proof"||id==="materials"?transferBits(id,setting):setting;
      blocks.push("**"+labels.at(-2)+"**　"+value,pick(item.ask));
      annotation(labels.at(-1),readings[labels.length-1]);
      add(t("延伸探究","Go further"),pick(item.further));
    } else if (kind==="inquiry") {
      if(transferKey(id))return "";
      const page=inquiry(id,english);
      if(!page)return "";
      blocks.push("# "+page.title,source(t("探究单","Inquiry"),page.unit?"ZG-"+id:id),page.problem);
      for(const [i,step] of page.steps.entries()){
        add((i+1)+" · "+step.name,step.question);
        if(i===1&&show&&page.hint)blocks.push("**"+t("小提示","Hint")+"**　"+page.hint);
        annotation(step.cue,responses[i]);
      }
    } else if (kind==="task" || kind==="unit") {
      const match=id.match(/^P?([1-9]\d?)/);
      if (!match) return "";
      const n=Number(match[1]), u=zomeUnits[n-1];
      if (!u || (kind==="unit" && id!==String(n))) return "";
      const all=kind==="unit";
      const rows=[
        {code:"P"+n, page:u.page, prompt:u.project, image:n===25},
        ...u.activities.map(([page,...prompt],j)=>({
          code:n+"."+(j+1),page,prompt,image:true,guide:zomeGuides[n-1][j]
        })),
        ...zomeExtensions[n-1].map(([page,...prompt],j)=>({
          code:n+String.fromCharCode(65+j),page,prompt,extension:true
        }))
      ].filter(row=>all || row.code===id);
      if (!rows.length) return "";
      const code=all ? t("单元 ","Unit ")+String(n).padStart(2,"0") : id;
      blocks.push("# "+pick(u.title),source(t("空间搭建手册","Geometry fieldbook"),code));
      for (const row of rows) {
        const {code,page,prompt}=row;
        if (row.extension) {
          if (all && code===n+"A") blocks.push("## "+t("拓展研究","Investigations"));
          blocks.push("- **"+code+"** · p. "+page+"　"+pick(prompt));
          continue;
        }
        const label=code.startsWith("P") ? t("项目 ","Project ") : "ZG-";
        add(label+code+" · p. "+page,pick(prompt));
        if (row.image) blocks.push(figure(code,t));
        if (show && row.guide) blocks.push("**"+t("核对思路","Check the reasoning")+"**　"+pick(row.guide));
      }
      add(t("我的构造","My construction"),t("我先固定……，再改变……。同伴可以用……核对我的结果。",
        "I kept … fixed and changed … . A partner can check the result by … ."));
      blocks.push(t("编号和印刷页对照 ","Numbering and print pages refer to ")+book);
    } else if (kind==="concept" && Object.hasOwn(concepts,id)) {
      const item=concepts[id];
      blocks.push("# "+pick(item),source(t("概念","Concept"),id),
        math(Object.hasOwn(notation,id)?notation[id]:item[2]),item[english?5:4],pick(conceptExamples[id]));
      if (Object.hasOwn(sketches,id)) blocks.push(figure(sketches[id],t));
      if (item[3].length) blocks.push("**"+t("先理解","Prerequisites")+"**　"+tags(item[3]));
      const related=Object.values(lessonBook).filter(lesson=>lesson.concepts.includes(id));
      if (related.length) add(t("在哪里用到","Where to use it"),related.map(lesson=>"- "+pick(lesson.title)).join("\n"));
      const drill=conceptDrills[id];
      add(t("五步演练","Five-step practice"),t("打开实验","Open lab")+" · "+pick(lessonBook[drill.lab].field));
      for(const [i,prompt] of drill.steps.entries()){
        add((i+1)+" · "+pick(conceptPhases[i].title),pick(prompt));
        annotation(pick(conceptPhases[i].cue),responses[i]);
      }
    } else if (kind==="note" && Object.hasOwn(notes,id)) {
      const note=notes[id];
      blocks.push("# "+pick(note.title),source(t("数学札记","Math journal"),id),pick(note.opening));
      if (Object.hasOwn(labSketch,id)) blocks.push(figure(labSketch[id],t));
      add(t("动手试试","Investigate"),pick(note.investigate));
      blocks.push(t("**我的猜想**　我预计……，可以用……检验。","**My conjecture**　I expect … . I can test it by … ."));
      if (show) add(t("对照解释","Compare explanations"),pick(note.reveal));
      add(t("再追问一步","Go further"),pick(note.challenge));
      if(note.practice){
        add(pick(note.practice.title),"`"+note.practice.formula+"`");
        blocks.push(note.practice.steps.map((step,i)=>(i+1)+". "+pick(step)).join("\n"),
          evidence(t("基准 A","Reference A"),t("变体","Variant")));
        blocks.push(t("**种子与步数**　……　　**反例与修订**　……","**Seed and steps**　…　　**Counterexample and revision**　…"));
      }
      add(t("延伸阅读","Further reading"),note.links.map(link=>"- ["+pick(link)+"]("+link[2]+")").join("\n"));
    } else if ((kind==="lesson" || kind==="checkpoint") && Object.hasOwn(checkpoints,id)) {
      const course=lessonBook[id], check=checkpoints[id];
      const quiz=kind==="checkpoint";
      blocks.push("# "+pick(course.title),source(quiz?t("自查","Self-check"):t("实验课","Lesson"),id),
        "**"+t("先修概念","Prerequisites")+"**　"+tags(check.before));
      if (!quiz) {
        add(t("先预测","Predict"),pick(course.task));
        if (Object.hasOwn(labSketch,id)) blocks.push(figure(labSketch[id],t));
        add(t("纸笔试一试","Work on paper"),pick(course.paper));
        add(t("实验与核对","Test and check"),pick(course.check));
        blocks.push(evidence(),pick(check.evidence));
        add(t("换个条件","Change one condition"),pick(course.transfer));
      }
      add(t("自查","Self-check"),pick(check.question));
      const options=check.options.map((pair,i)=>String.fromCharCode(65+i)+". "+pick(pair));
      blocks.push(options.map(label=>"- "+label).join("\n"),
        t("**我的选择与理由**　……","**My choice and reasoning**　…"));
      if (show) add(t("核对答案","Check your answer"),"**"+options[check.correct]+"**　"+pick(check.why));
    } else return "";
    return finish(blocks);
  }
  const title=(value,en)=>(value.match(/^#\s+(.+)$/m)?.[1]||(en?"Field notes":"未命名手记")).trim().slice(0,72);
  function library(en=false){
    const t=pair=>pair[Number(en)];
    const say=(zh,eng)=>en?eng:zh;
    const items=[];
    function collect(group,entries){
      for(const [type,key,name,keywords] of entries){
        items.push({group,type,key,name,search:(key+" "+name+" "+keywords).toLowerCase()});
      }
    }
    collect(say("示例","Sample"),[
      ["demo","geometry",title(make("demo","geometry",en),en),"JS HTML"],
      ["investigation","rules",title(make("investigation","rules",en),en),
        "JS JavaScript 规则90 规则 90 元胞自动机 真值表 单黑格 Rule 90 cellular automata truth table"]
    ]);
    collect(say("方法附注","References"),methodIds.map(key=>["method",key,t(methods[key].title),methods[key].title.join(" ")]));
    collect(say("概念","Concepts"),Object.entries(concepts).map(([key,c])=>["concept",key,t(c)+"　·　"+c[2],c.slice(0,3).join(" ")]));
    collect(say("实验课","Lessons"),Object.entries(lessonBook).map(([key,c])=>["lesson",key,t(c.title),c.title.join(" ")]));
    collect(say("迁移挑战","Transfer challenges"),transferKeys.map(key=>{
      const item=transfers[key];
      return ["transfer",key,"T-"+key+"　"+t(item.title),item.title.concat(item.problem,item.change).join(" ")];
    }));
    collect(say("探究单","Inquiry sheets"),[...Object.keys(inquiries),...Object.keys(zomeInquiry)].map(key=>{
      const sheet=inquiry(key,en);
      return ["inquiry",key,(sheet.unit?"ZG-"+key+"　":"")+sheet.title,sheet.steps.map(step=>step.question).join(" ")];
    }));
    collect(say("自查题","Checks"),Object.entries(checkpoints).map(([key,c])=>["checkpoint",key,t(c.question),c.question.join(" ")]));
    collect(say("札记","Journal"),Object.entries(notes).map(([key,c])=>["note",key,t(c.title),c.title.concat(c.practice?.title??[]).join(" ")]));
    collect(say("几何单元","Geometry units"),zomeUnits.map((u,i)=>["unit",String(i+1),i+1+"　"+t(u.title),u.title.join(" ")]));
    collect(say("几何任务","Geometry tasks"),zomeUnits.flatMap((u,i)=>{
      const entry=(code,pair)=>["task",code,code+"　"+t(pair),u.title.concat(pair).join(" ")];
      return [entry("P"+(i+1),u.project),...u.activities.map((r,j)=>entry(zgKey(i+1,j+1),r.slice(1))),
        ...zomeExtensions[i].map((r,j)=>entry(zgCode(i+1,j),r.slice(1)))];
    }));
    return items;
  }

  function outsideCode(md,replace){
    let fence;
    return md.split("\n").map(line=>{
      const mark=/^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);
      if(fence){
        if(mark&&mark[1][0]===fence[0]&&mark[1].length>=fence.length&&!mark[2].trim())fence=null;
        return line;
      }
      if(mark){fence=mark[1];return line}
      return replace(line);
    }).join("\n");
  }
  function portable(md,svg){
    const refs=new Map();
    const body=outsideCode(md,line=>line.replace(/^(!\[[^\]\n]*\])\(occ:([\d.]+|P25)\)([ \t]*)$/,(match,alt,code,space)=>{
      if(refs.has(code))return alt+"[occ:"+code+"]"+space;
      const source=svg(code);
      if(!source)return match;
      const data=new TextEncoder().encode(source);
      refs.set(code,"[occ:"+code+"]: data:image/svg+xml;base64,"+btoa(Array.from(data,x=>String.fromCharCode(x)).join("")));
      return alt+"[occ:"+code+"]"+space;
    }));
    return refs.size?body+"\n\n<!-- OCC:figures -->\n"+[...refs.values()].join("\n")+"\n":body;
  }
  function localize(md){
    if(!md.includes("<!-- OCC:figures -->"))return md;
    const body=md.replace(/\n\n<!-- OCC:figures -->\n(?:\[occ:(?:[\d.]+|P25)\]: data:image\/svg\+xml;base64,[\w+/=]+(?:\n|$))+/g,"");
    if(body===md)return md;
    return outsideCode(body,line=>line.replace(/^(!\[[^\]\n]*\])\[occ:([\d.]+|P25)\]([ \t]*)$/,"$1(occ:$2)$3"));
  }
  return {make,portable,localize,inquiry,title,library};
})();
