"use strict";

const labs = {
  maze: {
    file: "maze-lab.html", time: 40,
    title: ["哪一站更近？", "Which station is closer?"],
    field: ["距离与搜索", "Distance & search"],
    lead: ["无人机直飞，行人沿街走。他们会选同一站吗？", "A drone flies straight. A walker follows streets. Will they pick the same station?"],
    task: ["在 5×5 格点图上标出 P(1,4)、A(0,0)、B(4,2)。从 P 出发，先猜无人机直飞时哪站近，再猜沿街步行时哪站近。也可以猜平手。", "Mark P(1,4), A(0,0) and B(4,2) on a 5×5 grid. From P, predict the closer station for a drone flying straight and for a walker following streets. A tie is possible."],
    paper: ["两图先不封路。左图连线量直线距离，右图画出到两站的最短步行路线，每步只能上下左右走一格。分别记下距离和步数。", "Start with both grids open. Measure straight lines to both stations on the left. On the right, draw the shortest walks using only unit steps up, down, left or right. Record lengths and step counts."],
    check: ["在第 1 关走到两站，再叠看直线。把结果与预测对照。到每站至少横走几步、竖走几步？用图说明为什么不能再少。", "In Stage 1, walk to each station and overlay the straight lines. Compare with your predictions. How many horizontal and vertical steps are unavoidable for each trip? Show why on the grid."],
    transfer: ["选做第 2 关。封住 y=3 一行，左图只留 x=0，右图只留 x=4。到 B 必经哪里？怎样证明最少步数？第 3、4 关留作课后探索。", "Optional Stage 2. Block row y=3 except at x=0 on the left and x=4 on the right. Which gap must you cross to reach B? Prove the minimum step count. Explore Stages 3 and 4 after class."],
    concepts: ["point","metric","grid","lower","graph","frontier","dfs","bfs","example","parity"],
    mission: {
      title: ["少走几步，能更快送到吗？", "Will fewer steps get us there faster?"],
      steps: [
        [["预测", "Predict"], ["城市送件，直走还是绕行更快？也可选故宫外绕、塔防补给、房屋通行，或导入本机地图。", "Is a detour faster? Try the city, Forbidden City, convoy, robot or your map."]],
        [["留白抽象", "Sketch"], ["先在留白方格上自己决定保留哪些障碍与慢区、舍去什么无关细节，再对照参考模型。", "Decide what to keep on a blank grid—strip irrelevant details—then compare with the reference model."]],
        [["算一段", "Model"], ["在 9×9 图上只走上下左右，进入一格花 1、3 或 5，起点不收费。再封闭正中 (4,4) 体会重算需求。", "Walk horizontally or vertically on 9×9 (costs 1, 3 or 5). Block center (4,4) to feel why recalculation calls for algorithms."]],
        [["看搜索", "Search"], ["观察地图上的已展开区与待检查区，对比 BFS、DFS、Dijkstra 与 A*。试封正中 (4,4) 看 DFS 步数变化。", "Watch Closed and Open regions across BFS, DFS, Dijkstra and A*. Block (4,4) to test whether DFS guarantees fewest steps."]],
        [["换规模", "Scale"], ["对比 9×9、27×27、45×45（总格 1×/9×/25×）的折算代价与展开格；清空全部路况做对照。若短的是泥泞小道，远的是平坦官道，结论还成立吗？", "Compare 9×9, 27×27 and 45×45 (1×/9×/25× cells) and run the clear-terrain control. What if the shortcut is muddy and the longer road is paved?"]]
      ]
    }
  },
  ant: {
    file: "ant-lab.html", time: 40,
    title: ["一格之差，何时分岔？", "When do the ants part ways?"],
    field: ["兰顿蚂蚁", "Langton’s ant"],
    lead: ["擦掉一个黑格，追踪首次不同的转向。", "Erase one square and track the first different turn."],
    task: ["两只蚂蚁都在 (3,14) 朝西，A 脚下黑，B 脚下白。白右转、黑左转，各转 90°。画出下一步的方向。", "At (3,14) both ants face west, A on black, B on white. Turn 90° right on white, left on black. Draw their next moves."],
    paper: ["换全白纸，以中央格为原点，朝北起步。每次转向后翻转脚下颜色，再走一格。记录第 0、1、4、5 步结束时的位置、朝向和脚下颜色。", "Start on white paper facing north at the center. Turn, flip the tile, then move one step. Log position, heading and tile color after 0, 1, 4 and 5 moves."],
    check: ["纸上哪两次位置和朝向相同，下一步却不同？再看双盘第 3281、3282 步，何时抵达，何时读色？", "Which matching poses lead to different moves? At steps 3,281 and 3,282 in the lab, when do the ants arrive and when do they read?"],
    transfer: ["把初始棋盘上一个尚未走到的格子翻色，从头重走。你能保证哪一段路线不变？", "Change one still unvisited tile on the starting board and replay from the start. Which part of the route must stay the same?"],
    concepts: ["point","state","change","local","example","induction","period","model"]
  },
  sierpinski: {
    file: "sierpinski-lab.html", time: 40,
    title: ["四种方法，同一幅图？", "Four paths to one triangle?"],
    field: ["谢尔宾斯基三角形", "Sierpiński triangle"],
    lead: ["把递归、奇偶、自动机和随机抽样放在一起。", "Compare recursion, parity, cellular rules and sampling."],
    task: ["杨辉三角顶端写 1，下面填左上和右上两数之和，界外当 0。给奇数涂色。前 2、4、8 行各累计涂了几格？", "Start Pascal’s triangle at 1. Add the two entries above, using 0 outside. Count odd entries through 2, 4 and 8 rows."],
    paper: ["左图写满 8 行。右图顶行只涂黑正中一格。往下逐行画，每格只看左上和右上，两格异色才涂黑，界外当白。", "Fill eight rows on the left. On the right, start with only the top center black. Shade a cell if its two diagonal parents differ. Outside is white."],
    check: ["两数相加何时得奇数？逐行对齐左边第一项，再隔一格比一格，能解释每处颜色吗？", "When is a sum odd? Align the first entry of each row, then compare every other grid cell. Can you explain the colors?"],
    transfer: ["混沌游戏中固定点数换种子。再固定种子，把向顶点前进的比例从 50% 改为 65%。哪次改变了整体结构？", "Keep the point count fixed. Change the seed, then keep it and move 65% toward each vertex instead of 50%. Which change alters the structure?"],
    concepts: ["point","recursion","parity","xor","local","induction","seed","sample","model"]
  },
  proof: {
    file: "proof-lab.html", time: 25,
    title: ["能把时间倒回一步吗？", "Can we undo a step?"],
    field: ["证明游乐场", "Proof playground"],
    lead: ["从翻转一格到为所有状态给出理由。", "From flipping a cell to reasoning about every state."],
    task: ["只给你蚂蚁走完一步后的棋盘、位置和朝向。它从哪一格来？那一格原来是什么颜色？它原来朝哪儿？", "Given the board, position and heading after one move, recover the ant’s previous cell, its old color and the original heading."],
    paper: ["用硬币两面代表黑白，箭头标朝向。白右转、黑左转，翻色后走一格。遮住起点图，让同伴倒推，再交换角色。", "Use coin faces for colors and an arrow for heading. Turn right on white or left on black, flip and step. Hide the start. Have a partner undo the move, then swap."],
    check: ["按顺序写出撤销这一步的逆操作。除了试过的几例，怎样说明任意朝向、两种底色都能还原？", "List the actions that undo the move, in order. Beyond your examples, why does the inverse work for every heading and both colors?"],
    transfer: ["如果每一步都把格子直接涂黑，丢失了什么信息？还能用同样的方法倒退吗？", "What information is lost if every step paints its square black? Would the same inverse still work?"],
    concepts: ["state","change","inverse","all","example","cases","proof","model"]
  },
  texture: {
    file: "texture-lab.html",
    time: 35,
    title: ["放大以后，细节从哪来？","Where does detail come from?"],
    field: ["贴图与采样","Texture sampling"],
    lead: ["放大同一片木纹，测量插值和重新采样的差异。","Zoom into one patch. Measure interpolation against fresh samples."],
    task: ["两幅 384×256 木纹图在 1× 时相同。一幅用原图取色，另一幅按规则重算。窗口大小不变，放大 16 倍后，横、纵各覆盖原图多少格？","Two 384 × 256 wood images match at 1×. One samples a fixed map, one recomputes. At 16× in the same window, how many source texels span each axis?"],
    paper: ["框出 8×8 网格中央的 2×2 区域，铺满原图需放大几倍？四角灰度上排 20、60，下排 100、180。用双线性插值，先横后纵取中点，得多少？","Box the center 2 × 2 of an 8 × 8 grid. What zoom fills the frame? For 20, 60 above and 100, 180 below, find the bilinear midpoint by averaging each row, then both means."],
    check: ["种子 5843，中心 (0.5,0.5)，基础色。记录 1× 和 16× 的平均绝对差。差值能说明哪幅更接近真实木材吗？","Use seed 5843 at (0.5,0.5) with base color. Record the mean absolute difference at 1× and 16×. Does it tell you which image is closer to real wood?"],
    transfer: ["仅把种子换成 5844。比较中央 16× 与 64×，检验“放大倍数越高，差值必定越大”。","Change only the seed to 5844. Compare 16× with 64× at the center. Must the difference increase?"],
    concepts: ["point","seed","uv","texel","bilinear","sampling","channel","normal","rough","mae","experiment","model"]
  },
  noise: {
    file: "noise-lab.html",
    time: 40,
    title: ["砖一样多，图案为什么不同？","Same tiles, different patterns?"],
    field: ["密铺与噪声","Tiles and noise"],
    lead: ["斜线和反斜线方砖各 60 块，怎样量出它们有多集中？","With 60 tiles of each diagonal orientation, how could you measure clustering?"],
    task: ["12 列、10 行的地板铺满方砖，两种斜线朝向各 60 块。共边才算相邻，不跨边界。共有多少对邻居？","Fill 12 columns and 10 rows with 60 tiles of each diagonal orientation. Count pairs that share an edge, without wrapping around."],
    paper: ["两张图都是两行三列，每种朝向各三块。A 每行同向，B 像棋盘格那样交替。朝向不同的邻砖共用一条“异向边”，各图有几条？","Use three tiles of each kind on each 2 × 3 grid. Give each row one orientation in A. Alternate in B. Count shared sides between unlike tiles."],
    check: ["种子取 2026，尺度取 4，分别记录噪声排序和随机洗牌的异向边数。只把尺度改为 1，哪张图没变？为什么？","Use seed 2026 and scale 4. Count unlike pairs for noise ranking and shuffling. Switch only the scale to 1. Which grid stays fixed, and why?"],
    transfer: ["试尺度 1、种子 2。再换一批种子复查。一次比较与多次平均能分别回答什么问题？","Try scale 1 with seed 2. Then test several seeds. What can one example and a mean each tell you?"],
    concepts: ["grid","graph","seed","sample","tiling","noise","correlation","expectation","experiment","example"]
  },
  timber: {
    file: "timber-lab.html",
    time: 40,
    title: ["同一块木头，切面为何不同？","One block, different cuts?"],
    field: ["实体木材与切面","Solid wood and sections"],
    lead: ["转动剖面，用空间坐标找回同一条生长带。","Rotate a slice and track a growth band by its coordinates."],
    task: ["把木头的生长带想成一层层同轴圆筒，髓心沿 z 轴，每带宽 5 mm。先横切，再沿髓心纵切，圆环会变成什么？","Imagine growth bands as nested cylinders 5 mm thick around a straight pith on the z-axis. What happens to the rings when you cut along the axis?"],
    paper: ["以十字为圆心，画半径 5、10、15、20、25 mm 的同心圆。标出 (0,24) 和 (0,12)，单位 mm。最内圈算第 1 带，两点各在第几带？","Draw concentric circles of radii 5, 10, 15, 20 and 25 mm. Counting from 1 at the center, locate the bands at (0,24) and (0,12) in mm."],
    check: ["使用笔直基准，偏移 0，固定片内坐标 (u,v)=(0,24) mm。角度从 0° 转到 60°，对照三维坐标、半径与带号。","Use the straight baseline and zero offset. Hold slice coordinates (u,v)=(0,24) mm. Compare spatial position, radius and band at 0° and 60°."],
    transfer: ["在三个正交切面上找同一个空间点。带号会不同吗？若髓心随高度弯曲，哪些推断仍成立？","Locate the same spatial point in all three orthogonal cuts. Can its band differ? What survives when the centerline bends?"],
    concepts: ["point","metric","space","field3d","section3d","projection","band","experiment","model"]
  },
  rules: {
    file: "rules-lab.html", time: 40,
    title: ["改一条规则，哪一格先变？","Change one rule. Which cell differs first?"],
    field: ["一维元胞自动机","One-dimensional cellular automata"],
    lead: ["三格黑白共有八种排法。从一个黑格开始，规则 90 会读到哪几种？","Three cells allow eight patterns. Which ones does Rule 90 encounter from a single black cell?"],
    task: ["无限长的第 0 行只有 x=0 为黑，向右为正。黑记 1，白记 0。A 用规则 90，左右邻格异色才涂黑。B 只把 010 的输出改为黑，哪格先不同？","On infinite row 0 only x=0 is black (1), the rest white (0). A uses Rule 90, black only for unlike neighbors. B changes only 010 to 1. Where do they first differ?"],
    paper: ["从上一行读左、中、右三格，决定下一行中间那格。整行同步更新。画出 A、B 的第 1、2 行，圈出最早的差异。","Read left, center and right in the row above to update the center. Right is positive. Draw rows 1 and 2 for A and B. Circle the first difference."],
    check: ["把 B 恢复为 90，只翻转 111 的输出。对照第 0 至 31 行，哪些三格组合没读到？黑格的坐标 x 与行号 n 有怎样的奇偶关系？","Reset B to 90 and flip only 111. In rows 0 to 31, which triples went unread? At black cells, how do the parities of x and row n compare?"],
    transfer: ["仍用规则 90 和 218，改为只有 x=−1、0、1 三格黑。这能反驳“两条规则对所有初态都画出相同图案”吗？","Keep Rules 90 and 218. Start with only x=−1, 0 and 1 black. Can you refute the claim that these rules agree for every start?"],
    concepts: ["local","neighborhood","truthTable","parity","xor","induction","all","example","experiment"]
  },
  polyhedra: {
    file: "polyhedra-lab.html", time: 40,
    title: ["连接相邻面心，会得到什么？","What happens when you join face centers?"],
    field: ["正多面体与对偶","Regular polyhedra and duality"],
    lead: ["转动五种正凸多面体，追踪一条棱在对偶体中的对应关系。","Rotate the five Platonic solids and trace an edge to its partner in the dual."],
    task: ["在正方体的每个面心点一点。只连接共用一条棱的两个面的中心。新立体有多少条棱？","Mark the center of each face of a cube. Join two centers only if the faces share an edge. How many edges will the new solid have?"],
    paper: ["画正方体，用虚线画出背后看不见的棱。数顶点 V、棱 E、面 F。给每条面心连线标上对应的原棱。","Sketch the cube with hidden edges dashed. Count vertices V, edges E and faces F. Match each new segment to its original edge."],
    check: ["把新立体（对偶体）与原体叠合，再换正八面体验证。记录两种原体的 V、E、F，顶点处角度拼满一周还差几度（角亏），合计多少度？","Overlay the dual on the cube. Repeat for an octahedron. For each original, record V, E, F, the gap from 360° at one vertex and the total defect."],
    transfer: ["换成正十二面体，预测其对偶体的顶点、棱和面数。再把原体棱长加倍，体积如何变化？","Predict the vertex, edge and face counts of the dodecahedron’s dual. Double the original edge length. How does its volume change?"],
    concepts: ["polygon","polyhedron","incidence","symmetry","euler","dual","deficit","dihedral","scaling","volume"]
  },
  golden: {
    file: "golden-lab.html", time: 40,
    title: ["三种杆长，哪两种拼法一样长？","Which two builds have the same length?"],
    field: ["黄金比与测量","Golden ratio and measurement"],
    lead: ["两串杆看起来齐平。量一量两端的球心距，差多少还算合格？","Two builds look flush. Measure between end centers. How large a gap can you accept?"],
    task: ["取同色同系列的连续三档杆，沿直线同向拼接。A 用一短一中，B 用一长。比较两端球心的距离，哪串更长，还是一样长？","Take three consecutive sizes of one color and family. Align a short plus a medium (A) and a long (B). Which spans farther between end centers, or do they tie?"],
    paper: ["短档记作 1，每升一档乘同一个正数 r。写出 A、B 的长度。若刚好等长，r 满足什么方程？","Set the short length to 1. Multiply by the same positive r at each step up. Write both totals. What equation does r satisfy if they tie?"],
    check: ["先核对理想长度。再用练习球心距 100、161.8、262 mm，算出两串相差多少。差值不超过上限就算合格。上限从 0.1 调到 0.2 mm，结果呢？","Check the ideal case. Find the gap for center distances 100, 161.8 and 262 mm. Is it at most 0.1 mm? What if the limit rises to 0.2 mm?"],
    transfer: ["回到理想长度。A 改为两短两中，另找两种等长拼法。只调换顺序算同一种。","Return to ideal lengths. Find two other builds as long as two shorts plus two mediums. Reordering the same pieces does not count."],
    concepts: ["metric","goldenRatio","scaling","volume","tolerance","model","experiment"]
  }
};

const concepts = {
  point:    ["坐标","Coordinates","(x, y)",[], "先横后纵，约定向东和向北为正。","Read x first and y second. East and north are positive."],
  metric:   ["欧氏距离","Euclidean distance","√(Δx² + Δy²)",["point"],"无障碍平面上沿直线量。","Measure in a straight line on an unobstructed plane."],
  grid:     ["街区距离","Manhattan distance","|Δx| + |Δy|",["point"],"四邻接无障碍网格上的最少步数。有墙时可作下界。","Minimum steps on an open four-neighbor grid. With walls this gives a lower bound."],
  lower:    ["下界","Lower bound","d ≥ L",["grid"],"证明所有路线至少要这么长，再找一条刚好达到它的。","Show that every route costs at least this much, then find one that attains it."],
  graph:    ["图与邻接","Graphs & adjacency","G = (V, E)",["point"],"可站的位置是点，允许的一步是边。","Standable locations become vertices and allowed moves become edges."],
  frontier: ["搜索边界","Frontier","F",["graph"],"已经发现、还没展开的点。","Vertices found but not yet expanded."],
  dfs:      ["深度优先","Depth-first search","DFS",["frontier"],"沿一条路尽量往前，走不通再回溯。首次到达可能绕远。","Follow a branch as far as possible and then backtrack. First arrival may take a detour."],
  bfs:      ["广度优先","Breadth-first search","BFS",["frontier"],"逐层扩展。相同步长代价下，首次到达给出最少步数。","Explore by layers. With equal edge costs, first arrival gives the fewest moves."],
  state:    ["状态","State","s",[],"从这一刻继续运行所需的信息。蚂蚁要记住位置、方向和棋盘。","The information needed to continue. An ant needs its position, heading and board."],
  change:   ["状态转移","Transition","s → s′",["state"],"先说明读取什么，再说明哪些量会改变。","Specify what is read and what is changed."],
  local:    ["局部规则","Local rule","f",["change"],"只读取附近或脚下的信息。更新顺序也属于规则。","Only nearby information is read. Update order is part of the rule."],
  neighborhood: ["三格邻域","Three-cell neighborhood","(L, C, R)",["local"],"依次读上一行的左、中、右三格，决定新一行中间那格的颜色。所有格都读同一行。","Read the left, center and right cells to determine the next color at the center. Every cell reads from the same previous row."],
  truthTable: ["真值表","Truth table","2³ = 8",["neighborhood"],"逐项列出每种输入对应的输出。三格各取 0 或 1，共八种输入。按 111 到 000 排列输出，读成二进制数就得到规则编号。","List the output for each input. Three bits give eight possible inputs. Read the outputs from 111 down to 000 as a binary number to get the rule number."],
  period:   ["最终周期","Eventual periodicity","u(t + p) = u(t)",["change"],"从某一时刻起总是重复同一个转向块，p 为正整数。","After some time the turn sequence repeats forever with a positive integer period p."],
  inverse:  ["逆操作","Inverse operation","g(f(s)) = s",["change"],"对每个允许的起点，先执行再撤销能恢复原状。","Every allowed initial state is recovered after doing and undoing a step."],
  all:      ["全称量词","Universal quantifier","∀",[],"先说清允许哪些对象，再说每一个都满足什么。","Specify a domain and what has to hold for every member."],
  example:  ["反例","Counterexample","∃ x, ¬P(x)",["all"],"一个符合前提却违反结论的例子，足以否定全称命题。","A single case meeting the assumptions but breaking the conclusion refutes a universal statement."],
  cases:    ["分类讨论","Proof by cases","cases",["all"],"列全可能性，并逐一给出理由。","Cover every possibility and justify each case."],
  proof:    ["形式化证明","Formal proof","⊢",["cases"],"把定义和命题写得精确，让内核检查推理。仍需核对模型与原问题。","A kernel checks the reasoning for precise definitions and statements. Check that the model fits the question."],
  recursion:["递归","Recursion","n → n − 1",[],"把同一条规则用于更小的问题，先说出停止条件。","Apply the same rule to smaller problems with a defined stopping case."],
  induction:["数学归纳","Induction","P(n) → P(n + 1)",["all"],"验证起点，再说明前一步成立为什么能推出下一步。","Prove the base case, then show why each case implies the next."],
  parity:   ["奇偶性","Parity","mod 2",[],"一个整数除以 2 的余数为 0 或 1。","An integer leaves remainder 0 or 1 on division by two."],
  xor:      ["异或","Exclusive or","a ⊕ b",["parity"],"两个二进制值不同才输出 1。","Two bits produce 1 exactly when they differ."],
  seed:     ["随机种子","Random seed","seed",[],"要复现实验，还要固定算法、参数、采样次数和初态。","To reproduce a run, also fix the generator, parameters, sample count and initial state."],
  sample:   ["有限抽样","Finite sampling","N",["seed"],"一次有限运行中没出现的点，未必永远不会出现。","An absence in one finite sample need not persist forever."],
  model:    ["模型与证据","Models & evidence","M",[],"写清观察范围、模型假设和结论各到哪里为止。","State the observation window, assumptions and limits of the conclusion."],
  uv: ["纹理坐标","Texture coordinates","(u, v)",["point"],"用两个数定位表面。贴图课约定左上 (0,0)、右下 (1,1)。实体切片上的 u、v 另以毫米计。","Two coordinates locate a surface point. In the texture lab (0,0) is top left and (1,1) bottom right. Wood slices use millimeters instead."],
  texel: ["纹素","Texel","W × H",["uv"],"贴图存储的一个取样值。屏幕上的一个像素可能混合多个纹素，也可能只覆盖一个纹素的一部分。","One stored sample of a texture. A screen pixel may cover parts of one or many texels."],
  bilinear: ["双线性插值","Bilinear interpolation","Lᵥ(Lᵤ(a,b), Lᵤ(c,d))",["texel"],"令 Lₜ(a,b) = (1−t)a + tb。用局部比例 u 在上下两行各插值一次，再用 v 把两个结果竖向插值。中心点四个权重均为四分之一。","Let Lₜ(a,b) = (1−t)a + tb. Use the local fraction u across each row, then v between the two results. Each corner has weight one quarter at the center."],
  sampling: ["空间采样","Spatial sampling","Δu",["uv","sample"],"在选定的位置计算或读取数据。放大同一显示窗口时，重新求值可以减小相邻样本的空间间距。","Evaluate or read values at chosen positions. Re-evaluating a zoomed view can reduce the distance between neighboring samples."],
  channel: ["材质通道","Material channels","C, N, R, H",["sampling"],"同一位置可以同时有基础色、法线、粗糙度和高度。通道必须在相同的位置取样才容易对齐。","A point may have base color, normal, roughness and height. Sample the same coordinates for channels to align."],
  normal: ["表面法线","Surface normal","n",["channel"],"垂直于局部表面的方向。相邻位置的高度差可近似估计倾斜，改变光照响应。","A direction perpendicular to the local surface. Height differences approximate slope and influence shading."],
  rough: ["粗糙度","Roughness","R",["channel"],"描述细小表面朝向的分散程度。在常见模型中，粗糙度增大通常会让反射高光铺得更开。","Describes variation of microscopic orientations. Increasing roughness generally spreads the highlight in common shading models."],
  mae: ["平均绝对误差","Mean absolute error","MAE",["sample"],"对应数值相减，取绝对值后求平均。图像比较先对齐取样位置和通道。互相比对时，两边都可以没有真实参照。","Average absolute pairwise differences. Align positions and channels first. Comparing two images does not require a ground truth."],
  experiment: ["控制变量","Controlled comparison","A / B",["model"],"明确自变量、保持不变的条件和要测的结果。共同的种子只有配合相同算法和版本才有可比意义。","Identify the changed variable, fixed conditions and outcome. Reusing a seed requires a consistent algorithm and version."],
  tiling: ["密铺","Tiling","m × n",["grid"],"图块无缝隙、无重叠覆盖区域。先固定砖的数量与形状，再比较排列如何影响相邻关系。","Tiles cover a region without gaps or overlaps. Hold counts and shapes fixed to study how arrangements change adjacency."],
  noise: ["值噪声","Value noise","f(x, y)",["seed","point"],"在格点分配可复现的伪随机数，再按位置平滑插值。尺度决定相隔多远才跨过一个底层网格间距。","Assign reproducible pseudorandom values to lattice points and interpolate smoothly. Scale controls the distance between lattice points."],
  correlation: ["空间相关性","Spatial correlation","D / E",["graph","noise"],"附近的取值是否倾向于相似？本课用异向边占比度量局部差异。它只反映一阶邻接。","Do nearby values tend to be similar? Here the fraction of unlike edges measures local differences for immediate neighbors only."],
  expectation: ["数学期望","Expected value","E[X]",["sample"],"按各种结果的概率加权平均。把每条边是否异向记为 0 或 1，期望可以逐条相加。","Average outcomes weighted by probability. Use a zero or one indicator for each edge and add their expectations."],
  space: ["空间坐标","Spatial coordinates","(x, y, z)",["point"],"用三条互相垂直的轴和统一单位定位。相同的片内坐标在不同切面上可以指向不同空间点。","Locate a point with three perpendicular axes and common units. Identical slice coordinates may refer to different spatial points."],
  field3d: ["三维标量场","Scalar field","f(x, y, z)",["space"],"给空间中的每个位置赋一个数，例如到当前高度髓心的距离。连续的距离可以映射到离散的带号。","Assign a value to each point, such as distance to the center at its height. A continuous radius can map to a discrete band."],
  section3d: ["平面截面","Plane section","P(u, v)",["field3d"],"选一张平面，将片内位置变换成三维位置，再读取该点的材料。平面位置和朝向都影响图形。","Map coordinates on a plane to spatial points, then read the material there. Position and orientation both matter."],
  projection: ["正交投影","Orthogonal projection","v cos θ",["space"],"沿垂直方向投到目标面上。剖面旋转时，取样点到横轴的有向距离在横截面上变为 v cos θ（偏移为零）。","Project perpendicularly onto a plane. With zero offset, rotating a slice projects its signed v coordinate to v cos θ."],
  band: ["生长带编号","Growth band index","⌊r / w⌋ + 1",["field3d","metric"],"从 1 起编号，带宽 w 为正。边界归外侧一带，所以 r=w 时是第 2 带。模型带号不用于推算真实树龄。","Number from one with positive width w. The boundary r=w belongs to band 2. Model bands are not a dating method for real trees."],
  polygon: ["多边形","Polygon","p ≥ 3",["point"],"在平面上用 p 条线段首尾相接，围成不自交的封闭图形。正多边形各边等长，各内角相等。","Join p straight sides in a plane to form a simple closed boundary. A regular polygon has equal sides and equal interior angles."],
  polyhedron: ["多面体","Polyhedron","V, E, F",["polygon","space"],"本课研究由平面多边形围成的凸多面体。顶点、棱和面分别记为 V、E、F 个。","Here we study convex solids enclosed by planar polygonal faces. V, E and F count vertices, edges and faces."],
  incidence: ["关联与计数","Incidence and counting","pF = 2E = qV",["polyhedron","graph"],"正凸多面体每面有 p 条棱，每顶点引出 q 条棱。按面或按顶点数，每条棱都会被数两次。","In a regular convex polyhedron each face has p edges and each vertex meets q edges. Counting by faces or by endpoints counts every edge twice."],
  symmetry: ["对称性","Symmetry","90° × 4",["polygon"],"某个保距变换使图形与自身重合。例如正方体绕相对面心的连线旋转 90° 后重合。","A symmetry preserves distances and maps a figure onto itself. A quarter turn around the line through opposite face centers maps a cube onto itself."],
  euler: ["欧拉多面体公式","Euler’s polyhedron formula","V − E + F = 2",["incidence"],"凸多面体的顶点数减棱数再加面数等于 2。带有贯穿孔洞的表面需要另作分析。","For a convex polyhedron, vertices minus edges plus faces equals two. A surface with a tunnel needs a separate analysis."],
  dual: ["对偶多面体","Dual polyhedron","(V, E, F) ↔ (F, E, V)",["incidence"],"对五种正凸多面体，连接共棱的两个面的中心得到对偶体。面与顶点互换角色，棱一一对应。","For the five Platonic solids, join centers of faces sharing an edge. Faces and vertices exchange roles, with one new edge per original edge."],
  deficit: ["顶点角亏","Angular defect","360° − Σα",["polyhedron"],"把一个顶点处各面的内角摊平。周角减去这些角的和就是角亏。正方体每个顶点的角亏是 90°。","Lay the face angles at a vertex flat. Subtract their sum from a full turn to get the defect. Each cube vertex has a defect of 90°."],
  goldenRatio: ["黄金比","Golden ratio","φ = (1 + √5) / 2",["metric"],"方程 r² = r + 1 的正根。三档理想长度按 1、φ、φ² 排列时，前两档之和等于第三档。","The positive root of r² = r + 1. For ideal lengths 1, φ and φ², the first two add to the third."],
  scaling: ["相似缩放","Similarity scaling","k, k², k³",["metric"],"所有长度同乘正数 k，面积乘 k²，体积乘 k³。只拉长一个方向通常会改变形状。","Multiply every length by the same positive k. Areas scale by k² and volumes by k³. Stretching just one direction usually changes shape."],
  tolerance: ["允许总差","Total tolerance","|A − B| ≤ ε",["metric","model"],"在本实验中，把两串总长之差的绝对值与允许值比较一次。恰好等于上限时达标。","In this lab, compare the absolute gap between the two total lengths with the allowance once. A gap exactly at the limit passes."],
  dihedral: ["二面角","Dihedral angle","θ",["polyhedron"],"垂直于公共棱作截面，两个相邻面在截面上留下两条射线。立体内部的夹角给出内二面角。","Cut perpendicular to a shared edge. The two faces trace rays in the section. Their angle inside the solid is the interior dihedral angle."],
  volume: ["体积","Volume","u³",["polyhedron","scaling"],"用立方单位度量空间大小。多面体可分成内部互不重叠的棱锥，逐个用底面积乘垂直高再除以三，最后相加。","Measure space in cubic units. Split a polyhedron into pyramids with disjoint interiors and add their volumes, each equal to base area times perpendicular height divided by three."]
};

const notes = {
  ant: {
    title: ["走了三千步，秘密还在脚下","A secret kept for three thousand steps"],
    opening: ["一个看似无关的黑格，怎样改变一条看起来已经决定了的路？","How can a single distant square change what seems to be a settled path?"],
    investigate: ["先想象一张全白纸。蚂蚁从原点朝北，遇白右转，遇黑左转，翻色再走。连续四次右转，它回到原点，方向也恢复了。请别急着画第五步。抬起纸箭头看一眼，脚下那一格已经变成了什么颜色？","Start on white paper facing north. Turn right on white or left on black, flip the cell, then move. Four right turns bring the ant back to its origin with its old heading. Before drawing the fifth step, lift the paper arrow. What color is underneath?"],
    reveal: ["第 1 步向东，第 5 步向西。这两帧已经足够反驳“相同位置和方向能决定下一步”。双盘实验把差异藏得更久。只要没读到唯一被改过的格子，两只蚂蚁就读同色、做同一动作，仍然只差那一个格。第 3,281 步刚抵达 (3,14)，下一步才一南一北。","The first step goes east and the fifth west. This refutes prediction from pose alone. In the paired experiment the difference stays hidden much longer. Until the altered cell is read, both ants see the same color and make the same change, preserving the single difference. They reach (3,14) after 3,281 steps. Only the next move sends one south and the other north."],
    challenge: ["2026 年 12 月 26 日查阅的公开记录里有一个 9 格反例。把它的九个黑格轮流删除，各看六万步，能排除世界上所有的 8 格反例吗？写出你没有试到的一种布局，再指出有限步数留下的第二个问题。","The public record on 26 December 2026 included a nine-cell example. If you remove each cell in turn and watch for 60,000 steps, have you ruled out every eight-cell example? Draw a layout you missed and explain what the finite observation window leaves open."],
    links:[["9 格记录与研究进展","Record and research updates","https://nasqret.github.io/langton/#9"],["741 格反例与证明","The 741-cell proof","https://github.com/404RubberDuck/langton-ant"],["Math 3.0 · 量词","Math 3.0 · Quantifiers","https://math3.tamnd.com/read/f1/quantifiers/"]]
  },
  sierpinski: {
    title:["只留下奇数，山里就有了洞","Erase the even numbers and holes appear"],
    opening:["把杨辉三角的数字遮住，只许留下两个颜色。你能逐行复原图案吗？","Hide the numbers in Pascal’s triangle. Can you rebuild its pattern one row at a time with only two colors?"],
    investigate:["在纸上写下 1、3、3、1。奇数涂黑，偶数留白。为了画下一排，可以先做加法得到 1、4、6、4、1。现在把刚才的数字全擦掉，只留四个黑点。边缘以外补上白点。试着找到一条只看相邻两种颜色的规则。","Write 1, 3, 3, 1. Color odds black and evens white. Addition gives the next row 1, 4, 6, 4, 1. Now erase the numbers, keeping four black dots and white space outside. Find a rule using only the colors of the two parents."],
    reveal:["同色留下白点，异色留下黑点。奇数加奇数是偶数，奇数加偶数才是奇数。把 Rule 90 的时间轴向下排，并对齐每一行能到达的格子，起点和更新法则都相同。这就能逐行解释图形为什么吻合。","Equal colors give white, different colors give black. Two odds add to an even, while an odd and an even add to an odd. Put time downward in Rule 90 and align the reachable cells in each row. The starting cell and update rule match, so the agreement follows row by row."],
    challenge:["混沌游戏也会出现相似的空洞。固定步数换三个种子，再固定种子改变向顶点前进的比例。哪一种试验检验抽样波动？哪一种改变了规则？给出一项即使图片很像，也不能直接从截图推出的结论。","The chaos game produces similar holes. Compare three seeds at a fixed sample count, then change the fraction moved toward the vertex at a fixed seed. Which experiment tests sampling variation and which changes the rule? Name one claim a screenshot cannot establish."],
    links:[["Math 3.0 · 二项式","Math 3.0 · Binomial coefficients","https://math3.tamnd.com/read/d1/binomial/"],["Math 3.0 · 归纳","Math 3.0 · Induction","https://math3.tamnd.com/read/f1/induction/"]]
  },
  maze: {
    title:["换一种走法，哪一站更近？","Which station is closer if we change the rules?"],
    opening:["同一张街区图，送货的无人机和步行的同学会作出一样的选择吗？","Would a delivery drone and a classmate on foot choose the same station on this map?"],
    investigate:["第 1 关从 P(1,4) 出发，去 A(0,0) 或 B(4,2)。先凭街景猜，画出道路草图，再用方格表示。沿街走到两站，叠看直线。若斜着走一格也只算一步，选择会变吗？",
      "In Stage 1, start at P(1,4) and choose A(0,0) or B(4,2). Guess from the street scene, sketch the roads and add a grid. Walk to each station and overlay the straight lines. What if a diagonal also costs one step?"],
    reveal:["按 A、B 的顺序，直飞距离是 √17、√13，沿街各走 5 步，允许斜走则是 4、3 步。试试「勾股三尺 9×9」中横纵位移的绝对值 (5,0) 和 (4,3)。直线、街区、斜穿三把尺子 L₂、L₁、L∞ 分别给出平手、A 近、B 近。只切换导航、沙盘、3D 和数学图，路线代价会变吗？",
      "For A and B respectively, straight distances are √17 and √13, street walks take 5 steps each and diagonal walks take 4 and 3. In 3-4-5 Triple 9×9, the absolute coordinate differences are (5,0) and (4,3). Straight, street and diagonal metrics L₂, L₁ and L∞ give a tie, A and B. Does changing only the view change the cost?"],
    challenge:["选做第 2 关。左缺口是必经点（割点），去 B 至少走 2＋5 步。棋盘染色能排除 6 步，为什么排除 5 步还得看缺口？课后试第 3 关「直路暴堵」。把通行时间当作边的权值，就得到带权图。BFS 走 6 步花 22 分，Dijkstra 走 10 步花 10 分。第 4 关「斜穿错配」中固定 w=1，把 A* 的估计从 L∞ 换成 L₁，展开数从 30 降到 18，代价从 10 升到 12。可采纳的估计不会高估剩余的最小代价。这里的 L₁ 在哪里高估了？",
      "Optional Stage 2. The left gap is a cut vertex. Reaching B takes at least 2 + 5 steps. Why does checkerboard coloring rule out 6 steps while the gap rules out 5? After class, try Stage 3, Jam trap. Travel times give the graph its edge weights. BFS takes 6 steps for 22 minutes and Dijkstra takes 10 for 10. In Stage 4, 8-dir mismatch, keep w=1 and switch A* from L∞ to L₁. Expansions drop from 30 to 18 and cost rises from 10 to 12. An admissible estimate never exceeds the least remaining cost. Where does L₁ overestimate it?"],
    links:[["Math 3.0 · 连通性","Math 3.0 · Connectivity","https://math3.tamnd.com/read/d1/connectivity/"],["Math 3.0 · 格点","Math 3.0 · Grid points","https://math3.tamnd.com/read/s8/points-on-a-grid/"]]
  },
  texture: {
    title: ["把放大镜交给一个函数","Give a function the magnifying glass"],
    opening: ["两个画面在起点逐像素相同。放大后出现的细孔，原来藏在什么地方？","The two views match pixel for pixel at first. Where were the tiny pores hiding?"],
    investigate: ["在纸上画一个方格，四角写上 20、60、100、180。上下两边取中点，得到 40 和 140。再在中间取一次平均，得到 90。现在想象在格子内部画一个小黑点，完全不碰四个角。四个已知数还会告诉你这个点的存在吗？","Put 20, 60, 100 and 180 at the corners of a square. Midpoints on the top and bottom give 40 and 140. Their midpoint gives 90. Now draw a small black dot inside without touching the corners. Do those four numbers tell you it is there?"],
    reveal: ["两张内部不同的图可以共享同样的四个角值。插值依据已保存的数估计中间值。程序则在更小的范围内重新计算木纹、孔隙和起伏。新细节来自我们写进模型的规则。把右图另存为 PNG 再放大，又会遇到有限采样。","Different interiors can share the same four corners. Interpolation estimates from stored values. The procedure evaluates grain, pores and relief at closer points. Those details come from the model. Save the result as a PNG and zoom that file to meet finite sampling again."],
    challenge: ["种子 5844、中央、基础色，先记下 16×，再试 64×。平均绝对差是否一定变大？若要检验真实感，你会找什么样的独立照片，怎样控制尺度和光线？","Record base color at the center with seed 5844 at 16×, then at 64×. Must the mean difference increase? What independent photograph, scale and lighting would you need to judge realism?"],
    links: [["PBRT · 图像纹理","PBRT · Image texture","https://pbr-book.org/4ed/Textures_and_Materials/Image_Texture"],["Matsynth · 不同取样路径","Matsynth · Sampling paths","https://github.com/xirtus/Matsynth#tracing-a-scan-kept-as-a-drawing"]]
  },
  noise: {
    title: ["数一数，图案在哪里改变方向？","Where does the pattern change direction?"],
    opening: ["两袋砖中，每种朝向的数量都相同。只看一张数量表，能猜出铺好的地面吗？","Two bags have the same counts of each orientation. Can a tally tell you how the floor will look?"],
    investigate: ["把六张卡片排成两行三列，上排全是斜线，下排全是反斜线。用铅笔在朝向不同的邻居之间做记号。交换上排中间和下排中间的卡片。卡片的总数没动，记号却会怎样变？","Arrange six cards in two rows of three. Draw slashes across the top row and backslashes across the bottom. Mark every shared edge whose cards differ. Swap the middle cards of the two rows. What happens to the marks?"],
    reveal: ["异向边从 3 条变成 7 条。数朝向保留了数量信息，数边还保留了一部分位置信息。在 12×10 图里，横向有 110 对，纵向有 108 对。均匀洗牌后，已知第一块朝向，剩下 119 块中恰有 60 块与它不同。于是异向边的期望为 218×60/119。","The marks rise from 3 to 7. Counts preserve composition. Edges also preserve some spatial information. A 12 × 10 grid has 110 horizontal and 108 vertical pairs. After one tile is fixed in a uniform shuffle, exactly 60 of the remaining 119 differ. The expected total is 218×60/119."],
    challenge: ["先比较种子 2、尺度 1 的单次结果，再导出多次试验。寻找两张异向边总数一样、横向和纵向分布却不同的图。只看总数会漏掉什么？","Start with seed 2 at scale 1, then export repeated trials. Find two grids with equal totals but different horizontal and vertical counts. What does the total hide?"],
    links: [["The Book of Shaders · 图案","The Book of Shaders · Patterns","https://thebookofshaders.com/09/"],["The Book of Shaders · 噪声","The Book of Shaders · Noise","https://thebookofshaders.com/11/"]]
  },
  timber: {
    title: ["锯开以后，花纹从哪里来？","Where does the pattern on a cut come from?"],
    opening: ["给木块的六面都贴上照片。现在沿斜面锯开，怎样给新露出的面找一张合适的照片？","Cover the six faces of a block with photographs. Saw it diagonally. Which photograph belongs on the new face?"],
    investigate: ["把几张不同颜色的纸同轴卷成筒。垂直轴线切一刀会看到圆，沿轴线切一刀会看到平行线。想象一支细针穿过两张切面相交处。这个位置在两张切面上应该属于哪一层纸？","Roll colored sheets into coaxial cylinders. A crosscut shows circles. Cutting through the axis shows parallel lines. Imagine a pin through an intersection of the cuts. Which paper layer should each cut show at the pin?"],
    reveal: ["先确定木材内部每个位置属于哪一带。再把切面上的点送回三维空间，读取这个值。笔直模型里，点到轴的距离只用 x、y 就能算。若髓心随 z 摆动，计算距离前还要减去这一高度的中心坐标。两张切面在同一空间点读到的带号仍相同。","Assign a band to each point inside the block. Map a slice point into space and read its value. In a straight model only x and y determine radius. If the center bends with z, subtract its position at that height first. Both cuts still agree at a shared point."],
    challenge: ["把同一组片内坐标放到两个角度，得到不同带号。再在正交面上定位同一空间点。为什么这两件事能同时成立？把弯幅调大再复核。","Keep slice coordinates fixed while changing angle. Then locate one spatial point in perpendicular slices. Why can the first test change bands while the second agrees? Repeat with more bend."],
    links: [["MathWorld · 圆柱截线","MathWorld · Cylindric section","https://mathworld.wolfram.com/CylindricSection.html"],["Matsynth · 实体材料源码","Matsynth · Solid materials","https://github.com/xirtus/Matsynth/blob/main/src/solid.rs"]]
  },
  rules: {
    title: ["那一行真值表，什么时候才用得上？","When will we ever use that row of the table?"],
    opening: ["两张真值表明明不同，从一个黑格出发，却画出了同一个谢尔宾斯基三角形。再画一千行，能看出差别吗？","Two different tables draw the same Sierpiński triangle from one black cell. Would another thousand rows reveal a difference?"],
    investigate: ["黑记 1，白记 0。把左、中、右三格的八种排法从 111 排到 000。规则 90 只看左右两格是否异色，依次写下输出，得到 01011010。把最左一位改成 1，编号就多了 128，变成规则 218。找一找，三格连黑的 111 曾在哪一行出现？","Write 1 for black and 0 for white. List the eight triples from 111 to 000 in left, center, right order. Rule 90 compares the two outer cells. Writing 1 when they differ gives 01011010. Changing the leftmost bit to 1 adds 128, giving Rule 218. Where have you seen three black cells in a row?"],
    reveal: ["第 0 行只有 x=0 为黑。假设第 n 行的黑格坐标都与 n 同奇偶。按规则 90，下一行要涂黑，左右邻格中恰有一个是黑格。新黑格离它一格，坐标就与 n+1 同奇偶。这样逐行推下去，连两个相邻黑格也不会有。两条规则唯一不同的 111 始终用不上，所以从这个起点出发，每一行都相同。","Only x=0 is black in row 0. Suppose every black position in row n has the same parity as n. Under Rule 90 each new black cell has exactly one black neighbor in the previous row. One step changes parity, so its position matches the parity of n+1. This works at every step. Even two adjacent black cells are impossible. The only input where the rules differ, 111, never occurs. From this start the rules agree forever."],
    challenge: ["把第 0 行中央连续三格涂黑。哪一格能让你用一步举出反例？再在纸上任选两张不同的真值表，能否总在第 0 行摆出一个让它们下一步就不同的局部图案？","Start with three adjacent black cells in the middle. Which cell gives a counterexample in one step? On paper, pick any two different tables. Can you always arrange a triple that distinguishes them in one step?"],
    links: [["MathWorld · 初等元胞自动机","MathWorld · Elementary cellular automata","https://mathworld.wolfram.com/ElementaryCellularAutomaton.html"],["MathWorld · 规则 90","MathWorld · Rule 90","https://mathworld.wolfram.com/Rule90.html"]]
  },
  polyhedra: {
    title: ["藏在正方体里的八个三角形","Eight triangles inside a cube"],
    opening: ["纸盒有六个面。只在每面扎一个点，为什么连出来的立体却有八个面？","A box has six faces. With only one dot per face, how could your new solid have eight faces?"],
    investigate: ["捏住纸盒的一角，找出在这里相遇的三个面。连接这三个面心，画出一个三角形。换一个角，再画一个。两幅图会共用哪条线？","Hold one corner of a cube. Join the centers of the three faces meeting there to draw a triangle. Repeat at a neighboring corner. Which segment do the triangles share?"],
    reveal: ["每个旧顶点给出一个新面，每个旧面给出一个新顶点。两端的三角形共用一条新棱，正好对应原来的那条棱。交换 V 和 F 后，V − E + F 的值不变。","Each old vertex gives a new face and each old face gives a new vertex. The triangles at the ends of an old edge share one new edge. Swapping V and F leaves V − E + F unchanged."],
    challenge: ["一个立体藏在另一个里面，它的棱一定更短吗？把棱长设为 1，比较正方体和正十二面体各自的面心对偶体。","Must an inner solid have shorter edges? Set the edge to 1 and compare the face-center duals of the cube and dodecahedron."],
    links: [["Hart 与 Picciotto · 几何课程目录","Hart and Picciotto · Zome Geometry contents","https://www.georgehart.com/zomebook/zomebook.html"],["MathWorld · 对偶多面体","MathWorld · Dual polyhedron","https://mathworld.wolfram.com/DualPolyhedron.html"]]
  },
  golden: {
    title: ["一把尺子，两种判断","One ruler, two decisions"],
    opening: ["两串杆的端点相差 0.2 mm。读数没动，为什么第二次却达标了？","Two builds end 0.2 mm apart. How can the second check pass with exactly the same readings?"],
    investigate: ["在纸上写两栏。左栏记球心到球心的总长，右栏记允许总差。把右栏的 0.1 改成 0.2，圈出真正改变的量。","Draw two columns. Put center-to-center totals on the left and the allowed gap on the right. Change 0.1 to 0.2 on the right. Circle exactly what changed."],
    reveal: ["练习值给出 261.8 和 262 mm。两串仍差 0.2 mm，只是第二次恰好落在允许边界。理想模型另有精确依据，φ² = 1 + φ。","The practice totals are 261.8 and 262 mm. The gap remains 0.2 mm, exactly on the second limit. Exact equality in the ideal model follows from φ² = 1 + φ."],
    challenge: ["作者勘误提到不同年代的尺寸编号有变动。和同伴交换记录时，除了编号，还要写下哪些测量条件？","The authors flag changes in size numbering across kits. Besides a size number, what measurement details should a partner receive?"],
    links: [["Hart 与 Picciotto · 杆长勘误","Hart and Picciotto · Strut length corrections","https://www.georgehart.com/zomebook/corrections.html"],["MathWorld · 黄金比","MathWorld · Golden ratio","https://mathworld.wolfram.com/GoldenRatio.html"]]
  },
  universe: {
    title: ["换一幅画风，世界本身变了吗？","Change the lens—did the world change?"],
    opening: ["同一个反应扩散场，从深空星云切成宣纸水墨，画面判若两界。全图均值为什么一位小数也没动？","Switch a reaction-diffusion field from deep-space aurora to ink on rice paper and the scene transforms. Why does not a single decimal of the global mean move?"],
    investigate: ["在纸上画一个中心格 0.60，四邻格 0.20、0.40、0.40、0.60。每步只加扩散项 Δ = 0.4 × (邻均 − 本格)。算完下一步后，再把所有格换成一套测地闭球面：其中恰有 12 个五边形，其余全是六边形。如果每条共享边两端按相等且相反的通量交换，整个球面的总量会漏掉吗？","Draw a cell at 0.60 with four neighbors 0.20, 0.40, 0.40 and 0.60. One diffusion step adds Δ = 0.4 × (mean − cell). Now wrap the cells into a closed geodesic sphere with 12 pentagons and the rest hexagons. If every shared edge trades equal and opposite flux, can the total ever leak?"],
    reveal: ["四邻均值为 0.40，中心格下降 0.08 至 0.52。在无边界闭球面上，每条边两端的流量一正一负成对抵消，因此纯扩散严格守恒；五边形虽少一条邻边，却依然满足对偶欧拉数 V − E + F = 2。着色透镜只把同一份状态数组映射为法线光照、水墨轮廓或铜版线刻，从不回写底层数组，所以数值偏差严格为 0。","The neighbor mean is 0.40, so the center drops by 0.08 to 0.52. On a closed sphere without boundaries, opposite edge fluxes cancel in pairs, conserving the sum; the 12 pentagons have five neighbors yet still satisfy V − E + F = 2. Shader lenses only map that same state array into relief lighting, ink contours or engraving without writing back, so numerical drift is strictly zero."],
    challenge: ["暂停平面珊瑚实验，切换透镜并核对同一格的读数。若设备支持 GPU 与 CPU 十步对照，记录实测差值，否则标注“未测”并核对 CPU 单步收支。两种核对分别能说明什么？","Pause Coral on the grid and compare one cell across lenses. If GPU and CPU comparison is available, record the measured 10-step difference. Otherwise mark it “not measured” and check a CPU step budget. What does each check establish?"],
    practice: {
      title:["规则演练 · 均值相同，图案就相同吗？","Rule practice · Does the same mean imply the same pattern?"],
      formula:"u + 0.4 * (nu - u)",
      steps:[
        ["画出中心格 u（0.60）和四邻（0.20、0.40、0.40、0.60）。用箭头和一句话说明邻均 nu 怎样影响 u。遮住公式，凭图还原并手算一步。",
         "Draw u (0.60) and its four neighbors (0.20, 0.40, 0.40, 0.60). Use arrows and a sentence to show how their mean nu affects u. Hide the formula, reconstruct it and calculate one step."],
        ["打开平面“自由公式”，暂停在第 0 步。在“公式”中把 U 写成 u、V 写成 v，点“编译并应用到 B”，在“实验”中点“同步 B 到 A”。回“公式”，只把 B 的 U 换成上式并应用。先预测两图的均值和轮廓。",
         "Open Custom formula on a grid at step 0. In Rules set U to u and V to v. Choose Compile & Apply B, then Sync B → A in Lab. In Rules change only B’s U to the formula above and apply it. Predict both means and outlines."],
        ["在“规则演练”记下种子和步数，点“生成并比较”。比较 U 均值、首个差异格和 U、V 合并的平均绝对差。哪两个变体重复了已有结果？找一个公式没有读到的参数。",
         "In Rule practice note the seed and steps. Choose Generate & compare. Compare U means, the first differing cell and the mean absolute error across U and V together. Which variants duplicate existing results? Find a parameter the formulas never read."],
        ["选一个变体“用于 B 案”，在“作品”保存起点 JSON。让同伴“载入复验 JSON”，用 CPU 推演相同步数。若只有 U 改变，U 的平均绝对差与两通道合并的数值有什么关系？",
         "Choose Use in B for a variant. In Work, save the starting JSON. Ask a partner to use Load JSON and run the same steps on the CPU. If only U changes, how does the error in U alone compare with the two-channel result?"],
        ["在“信息”中取 B 发送，固定输入试两种噪声。在四格小图中构造反例，检验“知道均值和每种取值的频率就能还原图案”。用一句话说清同伴还缺哪条信息。",
         "In Signal, send B and retry the same input at two noise levels. Use the four-cell grid to find a counterexample to the claim that a mean and symbol frequencies recover a pattern. Tell a partner what is missing."]
      ]
    },
    links: [["Turing (1952) · 形态发生的化学基础","Turing (1952) · The Chemical Basis of Morphogenesis","https://royalsocietypublishing.org/doi/10.1098/rstb.1952.0012"],["Karl Sims · 反应扩散教程","Karl Sims · Reaction-Diffusion Tutorial","https://www.karlsims.com/rd.html"],["The Book of Shaders · 片段着色器","The Book of Shaders · Fragment shaders","https://thebookofshaders.com/02/"]]
  }
};
const searchLesson = {
  title: ["走通就是最短吗？","Is the first path shortest?"],
  field: ["有环迷宫","Ring maze"], time: 40,
  task: ["从 P(1,4) 到 B(4,2)，封住 5×5 格点图中央的 3×3 个点，只走外圈。广度优先搜索和深度优先搜索各会选哪边？","Go from P(1,4) to B(4,2) on the rim of a 5 × 5 grid. Block the middle 3 × 3 points. Which route will breadth-first and depth-first search each find?"],
  paper: ["按 ← ↓ → ↑ 检查邻点，用纸条模拟。广搜排队，记每次出队的点。深搜叠纸条，记每次入栈和退栈。画出两条路线。","Check neighbors in order ← ↓ → ↑. Use paper slips. For BFS log each point leaving the queue. For DFS log each push and pop on the stack. Trace both routes."],
  check: ["各条路线走了几步？各自搜索到第几拍才找到 B？改用 → ↓ ← ↑ 的顺序再试，哪些数变了？","Count steps along each route and ticks until each search finds B. Repeat in order → ↓ ← ↑. Which numbers change?"],
  transfer: ["剪断外圈的一条边，同时保留 P 到 B 的通路。两条不重复经过格点的不同路线还能并存吗？","Break one edge of the ring while keeping P and B connected. Can two distinct simple routes still exist?"],
  concepts: ["graph","frontier","bfs","dfs","example"]
};
const universeLesson = {
  file: "universe.html", time: 45,
  title: ["同一条局部规则，怎样在不同空间长出宇宙？","How does one rule grow worlds?"],
  field: ["多维场与着色器","Multi-field & shaders"],
  lead: ["在平面、测地二十面体球面与三维体素中核对单胞收支，再切换着色透镜观察呈现与状态的分离。","Check single-cell budgets on a grid, geodesic sphere and 3D volume, then switch shader lenses without altering state."],
  task: ["中心格浓度为 0.60，四个正交邻格浓度分别为 0.20、0.40、0.40、0.60。每步只按扩散项 Δ = 0.4 × (邻格均值 − 本格) 更新，下一步中心格会变大、变小还是不变？若换到闭球面，全图总和会变吗？","A cell holds 0.60 with four neighbors 0.20, 0.40, 0.40 and 0.60. One diffusion step adds Δ = 0.4 × (mean − cell). Does the center rise, fall or stay? On a closed sphere, can the sum change?"],
  paper: ["在左侧 3×3 格点填入上述五个数，算出邻格均值与拉普拉斯项 ∇²V，填入右表求出下步新值。再在中间比较五边形与六边形测地胞腔的邻边数，说明对称边通量为何守恒。","Fill the 3 × 3 grid, compute the mean and ∇²V, and complete the table. Compare the pentagon and hexagon cells in the middle and explain why paired edge fluxes conserve the sum."],
  check: ["分别运行平面珊瑚与球面行星，点选一格，核对各项增量之和与净变化。暂停推演，保持通道不变，切换 6 种着色透镜，检查全图均值 μ 是否改变。","Run Coral on the grid and Planet on the sphere. In each, compare a cell’s summed terms with its net change. Pause, keep the same channel and check mean μ across the six lenses."],
  transfer: ["回到平面珊瑚，记录 GPU 与 CPU 十步最大差值。若设备不支持，标注“未测”并核对 CPU 单步收支。换透镜和换计算方式有何区别？","On the Coral grid, record the largest GPU–CPU difference over 10 steps. If unavailable, write “not measured” and check a CPU step budget. How does a lens change differ from a change of computing method?"],
  concepts: ["local","neighborhood","field3d","euler","dual","channel","normal","experiment","model"]
};
const lessonBook = Object.freeze({
  maze:labs.maze, ring:searchLesson, ant:labs.ant, sierpinski:labs.sierpinski, proof:labs.proof,
  texture:labs.texture, noise:labs.noise, timber:labs.timber, rules:labs.rules,
  polyhedra:labs.polyhedra, golden:labs.golden, universe:universeLesson
});
const paths = {
  materials:{
    title:["程序生成的世界","Procedural worlds"],
    aim:["从二维取样到三维实体与多维演化。让同伴用你的记录复现两组结果，并区分底层状态与风格化展示。","Go from 2D sampling to 3D solids and multi-field evolution. Have a partner replay two runs and separate state from stylized lenses."],
    steps:["texture","noise","timber","universe"]
  },
  search:{
    title:["距离与搜索","Distance and search"],
    aim:["第 1 课比较距离与证明，第 2 课用有环反例辨析搜索，独立实践课探究加权代价、计算成本与现实边界。","Lesson 1: distance & proof; Lesson 2: BFS vs DFS counterexamples; Practice: weighted costs, search effort & reality limits."],
    steps:["maze","ring"]
  },
  proof:{
    title:["从猜想到证明","From conjecture to proof"],
    aim:["从一次反例出发，用归纳解释规律，再练习如何对每个状态给出理由。","Use a counterexample, explain a pattern by induction and reason about every state."],
    steps:["ant","sierpinski","rules","proof"]
  },
  zome:{
    title:["空间几何与搭建","Spatial geometry and construction"],
    aim:["用相邻关系预测对偶体，用球心距检验等长猜想。指出实物搭建还缺哪些条件。","Predict a dual from adjacency and test equal lengths using center distances. Identify what else a physical build requires."],
    steps:["polyhedra","golden"]
  }
};
const checkpoints = {
  polyhedra:{
    before:["polygon","polyhedron","incidence"],
    evidence:["记录正方体和正八面体的顶点、棱、面与角亏。解释为何对偶棱数不变。","Record vertices, edges, faces and defects for the cube and octahedron. Explain why taking the dual preserves the edge count."],
    question:["正二十面体有 20 个三角形面。它的对偶体有几条棱？","An icosahedron has 20 triangular faces. How many edges does its dual have?"],
    options:[["20 条","20 edges"],["30 条","30 edges"],["60 条","60 edges"]],correct:1,
    ask:[
      ["这 20 个数的是面、面心还是连线？拿一个三角形面标出它的邻面。","What do the 20 objects count? Mark every neighbor of one triangular face."],
      ["若两个面只在顶点处相遇，你会把它们的中心相连吗？为什么？","Would you join the centers of faces meeting at just one vertex? Why?"],
      ["用手捏住一条棱，从两侧的面分别数边，这条棱被报了几次？","Pinch an edge. How often do you count it when tracing the sides of both faces?"]
    ],
    why:["每条棱被两个面共用，20 × 3 ÷ 2 = 30。每条原棱对应一条对偶棱。","Two faces share each edge, so 20 × 3 ÷ 2 = 30. Each has one corresponding dual edge."]
  },
  golden:{
    before:["metric","goldenRatio","tolerance"],
    evidence:["写出理想等长的等式。用同一组练习读数，分别列出两次允许总差和判定结果。","Write the ideal equality. For one set of readings, list both tolerances and the two verdicts."],
    question:["一根短杆接一根中杆，比一根长杆短 0.2 mm。两串各接上同样的一组，允许总差仍为 0.2 mm。结果如何？","A short and a medium together fall 0.2 mm short of a long. Join two copies of each build end to end. The total tolerance stays at 0.2 mm. What happens?"],
    options:[["刚好等长","Exact tie"],["差 0.2 mm，达标","0.2 mm gap, passes"],["差 0.4 mm，超出","0.4 mm gap, exceeds limit"]],correct:2,
    ask:[
      ["拼接时，第二段的偏差能抵消第一段吗？把偏差画成有方向的箭头。","Can the second error cancel the first? Draw both as arrows."],
      ["把两串的起点对齐。第一组的终点有间隔，第二组从哪里接着量？","Line up the starting points. If the first units end at different points, where does the next unit on each side start?"],
      ["若允许总差也翻倍，同一组读数该怎样判定？","What if the total allowance doubles too?"]
    ],
    why:["两串总长都翻倍，总差也翻倍。允许值只对总差用一次。","Both totals double, so the gap doubles. Apply the allowance once to the total gap."]
  },
  texture:{
    before:["uv","texel","bilinear"],
    evidence:["固定随机种子、中心和通道，记录两种倍率下的平均绝对差。换一个种子，原来的判断还成立吗？","Keep the seed, center and channel fixed. Record the mean absolute difference at two zoom levels. Does the claim hold for another seed?"],
    question:["原来窗口正好显示整幅 512×256 贴图。窗口不变，横纵都放大 8 倍，现在覆盖原图多少纹素宽、多少纹素高？","A fixed window initially shows all of a 512 × 256 map. Zoom 8× on both axes. How many source texels wide and tall is the view now?"],
    options:[["64 × 32","64 × 32"],["64 × 256","64 × 256"],["4096 × 2048","4096 × 2048"]], correct:0,
    ask:[
      ["若横向放大 8 倍而纵向只放大 4 倍，窗口面积还占原来的几分之几？","What fraction of the source area remains if you zoom 8× horizontally but only 4× vertically?"],
      ["在原图上框出窗口。纵向也要放大，框的高度能不变吗？","Mark the window on the original. Can its height stay fixed when you zoom vertically too?"],
      ["你数的是放大后的像素，还是窗口内原贴图的纹素？","Are you counting output pixels or source texels inside the window?"]
    ],
    why:["用各边长度除以 8，所以面积缩为 1/64。显示窗口的像素数可以保持不变。","Divide both dimensions by eight. The area is one sixty-fourth of the original. Display resolution can stay fixed."]
  },
  noise:{
    before:["seed","tiling","noise"],
    evidence:["分别记下异向边数和共边总数。导出多个种子的 CSV 数据表，指出哪次结果能推翻猜想，再解释平均数说明了什么。","Record the unlike pairs and all neighboring pairs. Export a CSV of several seeds. Which trial refutes the claim, and what does the mean say?"],
    question:["两种斜线朝向的砖各 4 块，随机排好，每种排法机会相同。事先指定两个相邻位置，上面的砖朝向不同的概率是多少？","Shuffle four tiles of each diagonal orientation uniformly. What is the probability of different orientations at two preselected neighboring positions?"],
    options:[["1/2","1/2"],["3/7","3/7"],["4/7","4/7"]], correct:2,
    ask:[
      ["先拿走第一块。第二块还能在原来的八块中任选吗？","Set aside the first tile. Can the second still be chosen from all eight?"],
      ["第一块落定后，剩下三块的是同向还是异向？","Which orientation has three tiles left, the same one or the opposite one?"],
      ["若每次抽完都放回，第二次能选的集合怎样变了？","What changes in the second draw if you replace the first tile?"]
    ],
    why:["第一块落定，余下 7 块中有 4 块与它不同。洗牌是不放回抽样。","After placing one tile, four of the seven left differ from it. Shuffling samples without replacement."]
  },
  timber:{
    before:["space","field3d","section3d","band"],
    evidence:["在斜切图上标一点，写出它的三维坐标。另取一个也经过该点的切面，核对两图中的带号。","Mark a point on an oblique section and give its 3D coordinates. Compare its band in a second section through the same point."],
    question:["髓心沿 z 轴，带宽 5 mm，从中心向外自 1 编号，边界归外侧。点 (6,8,4) mm 在哪一带？","The pith follows the z-axis. Number the 5 mm bands from 1 outward, assigning boundaries to the outer band. Where does (6,8,4) mm lie?"],
    options:[["第 2 带","Band 2"],["第 3 带","Band 3"],["需要知道切面角度","Need the cut angle"]], correct:1,
    ask:[
      ["半径恰好落在边界上。试把点向轴心移动一点，带号会变吗？","The radius is on a boundary. What if you move the point slightly toward the axis?"],
      ["只改 z 坐标，怎样说明你的带号仍然成立？","Why would changing only z preserve your answer?"],
      ["切面转动时，题中的三个空间坐标有哪一个跟着变了？","Which of the three given coordinates changes as you rotate the cut?"]
    ],
    why:["横向半径为 √(6²+8²)=10 mm。区间 [10,15) 是第 3 带。取同一个点时，换切面不改变半径。","The radius is √(6²+8²) = 10 mm. The interval [10,15) is band 3. Slicing through that point at another angle preserves the radius."]
  },
  maze:{
    before:["point","metric","grid"],
    evidence:["在同一组点上标出直线距离和沿街最少步数，说明你的预测是否改变。","Show straight distances and minimum street steps for the same points. Explain whether your prediction changed."],
    question:["选做拓展。另取一张方格图，每步只能上下左右走一格。两定点间有一条 8 步路线，已证明所有路线至少 7 步。最短要几步？","Optional extension. On a new square grid, move one unit up, down, left or right. Two fixed points have an eight-step route. Every route needs at least seven steps. What is the minimum?"],
    options:[["7","7"],["8","8"],["7 或 8，尚待确定","Either 7 or 8"]],correct:1,
    ask:[
      ["“至少”保证有一条刚好这么长的路吗？给格点交替染色，走 7 步会停在哪种颜色？","Does a lower bound give you a route? Alternate colors as on a checkerboard. Which color do seven moves reach?"],
      ["若允许斜走一步，原推理在哪一步失效？试画出同端点的奇、偶两条路线。","Allow one diagonal move. Which step of the argument fails? Sketch odd and even routes between the same endpoints."],
      ["比较走 7 步和 8 步后 x+y 的奇偶性。它们能落到同一终点吗？","Compare the parity of x+y after seven and eight moves. Can the two walks end at the same point?"]
    ],
    why:["按 x+y 的奇偶把格点染成两色。每步换色，走 8 步说明两端同色。7 步只能到异色点，更短的路线已被下界排除，所以最短是 8 步。","Color each point by the parity of x+y. Every move changes color. An eight-step route means the endpoints match. Seven moves end on the other color and the lower bound excludes shorter routes, so eight is optimal."]
  },
  ring:{
    before:["graph","frontier","bfs","dfs"],
    evidence:["保存一份有环地图。记录两种顺序下的路线长度与搜索拍数。","Save a cyclic map. Record path lengths and ticks for both neighbor orders."],
    question:["各段路收费不一，广度优先搜索仍按原来的队列顺序找路。找到的路线能保证哪一项最少？","Edges carry different tolls. If breadth-first search still uses its usual queue order, which quantity does it minimize?"],
    options:[["经过的边数","Number of edges"],["总费用","Total cost"],["访问的点数","Visited vertices"]],correct:0,
    ask:[
      ["能给一条直达边和两条绕行边标价，让最省钱的路需要更多步吗？","Can you price a direct edge and a two-edge detour so the cheaper trip takes more steps?"],
      ["直达花 9 元，绕行分两段、每段 1 元。广搜决定谁先出队时用到价格了吗？","A direct edge costs 9 and two detour edges cost 1 each. Does BFS use those prices to decide which point leaves the queue first?"],
      ["调换同一层里邻点的检查顺序，终点所在层和访问过的点数都会变吗？","Swap the order of two neighbors in one layer. Do both the target layer and the count of visited vertices change?"]
    ],
    why:["广搜按经过的边数分层。两条便宜的边可以比一条昂贵的边更省钱。","BFS layers count edges. Two cheap edges can cost less than one expensive edge."]
  },
  ant:{
    before:["state","change","example"],
    evidence:["找出两个同位置同方向、下一步却不同的时刻，写出缺失的状态信息。","Find two matching poses with different next moves. Identify the missing state."],
    question:["两盘初始只差一格，蚂蚁都从同一位置、同一朝向出发。第 k 步结束时首次抵达差异格，哪一步转向才不同？","The boards differ at just one cell. Both ants start at the same position and heading and reach that cell for the first time after move k. Which turn first differs?"],
    options:[["k − 1","k − 1"],["k","k"],["k + 1","k + 1"]],correct:2,
    ask:[
      ["那时蚂蚁已经站在改色格上了吗？在每次转向前标出脚下格。","Was the ant already on the changed square? Mark where it stands before each turn."],
      ["把第 k 步拆成读色、转向、翻色和移动。哪一步才把它送到改色格？","List read, turn, flip and move in step k. Which action gets the ant to the changed square?"],
      ["若改成走到新格后立刻读色再转向，时间标签还一样吗？","If the rule moves first and immediately reads and turns on arrival, would the timing still match?"]
    ],
    why:["第 k 步读的是出发格。走完才站到差异格上，第 k＋1 步在这里读到不同颜色，转向才分开。","Move k reads the departure cell. The ants finish that move on the differing cell, then read different colors and turn apart on move k + 1."]
  },
  sierpinski:{
    before:["recursion","parity","xor"],
    evidence:["从逐格对照和有限抽样各写一句结论，说明证据适用的范围。","Make one claim about cell-by-cell comparison and one about sampling. State the scope of each."],
    question:["上一行相邻两个数都是奇数。它们相加得到的格子会涂黑吗？","Two odd numbers sit side by side. Will their sum be colored under the odd-entry rule?"],
    options:[["会","Yes"],["不会","No"]],correct:1,
    ask:[
      ["先试 3 和 5，再把任意两个奇数分别拆成若干对和单独的 1。合起来还剩单个吗？","Try 3 and 5, then arrange any two odd counts into pairs and one leftover each. Is anything unpaired when you combine them?"],
      ["只把左边换成偶数，你能同时用加法和异或解释新颜色吗？","Replace just the left number by an even one. Can addition and XOR both explain the new color?"]
    ],
    why:["两个奇数相加得到偶数。异或规则也把两个 1 变成 0。","Two odd numbers sum to an even number. XOR likewise maps two ones to zero."]
  },
  rules:{
    before:["xor","neighborhood","truthTable","example"],
    evidence:["只改 010，记下最早出现差异的行号和坐标。复原后只改 111，比较两种初态。查规则 90 的八种三格输入，哪些在窗口内读到过？各举一处首次读到的位置。","Flip only 010 and locate the first difference. Reset, flip only 111 and compare both starts. Which of Rule 90’s eight possible inputs appeared in the window? Give a first occurrence for each one seen."],
    question:["第 0 行只有 x=0 为黑，向右为正，黑记 1。B 与规则 90 仅在输入 001 时输出不同。第 1 行哪里会不同？","Only x=0 is black in row 0. Right is positive and black is 1. B differs from Rule 90 only on input 001. Where does row 1 differ?"],
    options:[["x = −1","x = −1"],["x = 0","x = 0"],["x = 1","x = 1"]],correct:0,
    ask:[
      ["把初始黑格向右平移两格，首差点应当怎样移动？","Shift the initial black cell two places right. Where should the first difference move?"],
      ["若黑格在三格正中，从左到右读到的三位数是什么？","If black is the center cell, which triple do you read from left to right?"],
      ["站在 x=1，黑格在左边还是右边？把读到的三个数字写出来。","At x=1, is black on your left or right? Write down the triple in reading order."]
    ],
    why:["从 x=−1 向左右看，黑格恰在右边。按左、中、右读到 001。x=1 读到的是 100。","At x=−1 the black cell is on the right. Reading left, center, right gives 001. At x=1 the triple is 100."]
  },
  proof:{
    before:["inverse","all","cases"],
    evidence:["按顺序写出三个逆操作，找出让其中一个逆操作失效的新规则。","List the three inverse operations and change a rule so that one fails."],
    question:["一个操作把两种不同的起点变成同一个结果。能只看结果唯一还原起点吗？","Two different inputs produce the same result. Can the original be uniquely recovered from that result alone?"],
    options:[["不能","No"],["可以","Yes"]],correct:0,
    ask:[
      ["只允许这两种起点时，至少补记几位二进制信息？为什么够用？","With just these two possible inputs, how many extra bits are needed? Why is that enough?"],
      ["若两位同伴收到一模一样的结果，凭哪条信息能让他们选回不同的起点？","Two partners receive identical results. Which information would tell them to pick different starting points?"]
    ],
    why:["同一个结果至少有两种来历。只看结果，选哪一种都可能出错。要唯一还原，还得有能区分起点的信息。","The same outcome has at least two possible starting states. Either choice could be wrong. Unique recovery needs some further clue that distinguishes the starts."]
  },
  universe:{
    before:["local","field3d","euler"],
    evidence:["交出纸笔计算、单格收支及暂停后换透镜的均值对照。在平面珊瑚上记录 GPU 与 CPU 的十步最大差值。若无法对照，标注“未测”，另附 CPU 单步复算。","Share the paper calculation, cell budget and means across lenses while paused. Record the maximum 10-step GPU–CPU difference for Coral on the grid. If unavailable, mark it “not measured” and supply a CPU step check."],
    question:["暂停演化，保持同一通道，把离散网格切换为星云极光或铜版蚀刻着色透镜，底层场的全图均值会怎样变化？","While paused on the same channel, how does switching from the grid lens to Aurora or Engraving affect the underlying global mean?"],
    options:[["严格保持不变","Stays strictly unchanged"],["随亮度曲线升高","Rises with the tone curve"],["每次换透镜都累积微小偏差","Drifts slightly with every lens change"]],correct:0,
    ask:[
      ["着色透镜是在读写演化状态数组，还是只读取状态并计算屏幕像素颜色？","Does a shader lens write back to the simulation state, or only read state to shade screen pixels?"],
      ["色标曲线把 0.2 映射得更亮时，下一轮扩散方程读取的是像素亮度还是原浓度值？","When a tone curve brightens 0.2 on screen, does the next diffusion step read pixel brightness or the stored concentration?"],
      ["暂停后只换透镜，这一步还需要用 CPU 和 GPU 各自重算一遍演化吗？","When you change only the lens while paused, do the CPU and GPU need to recompute the simulation?"]
    ],
    why:["着色透镜与色标曲线只读状态数组，绝不回写演化场，因此全图均值严格保持不变。","Shader lenses and tone curves are strictly read-only views of the field, so the underlying global mean stays unchanged."]
  }
};

const inquiries = {
  texture:{
    prior:["把方格画上的一小块放大到整页，你怎么决定新格子涂什么颜色？","If you enlarge a patch of a grid drawing to fill a page, how do you choose colors for the new cells?"],
    clarify:["说“放大了 16 倍”，指木纹的长度、面积，还是屏幕上的像素总数？","What does 16× zoom describe here? A linear scale, an area ratio or the number of pixels on screen?"],
    plan:["怎样让两种画法对准同一段木纹，单独考察取色方法？","How could you line up the same grain in both views so that only the sampling method differs?"],
    probe:["若两种画法在原图的每个采样点都相同，点与点之间还可能画出不同的曲线吗？","If two curves agree at every original sample, can you sketch a place between samples where they differ?"],
    rescue:["在纸上排 8 格，圈住中间 2 格。这个小框要横排几个才能铺满原来一行？","Draw eight cells in a row and box the middle two. How many such boxes fit across the row?"],
    reflect:["平均绝对差相同，差异也会集中在同一处吗？若改用两种砖拼图，怎样判断同类砖是否扎堆？","Could two equal mean absolute differences hide different patterns of change? How could you measure clustering in a picture made of two tile types?"]
  },
  noise:{
    setup:["同样多的两种砖，一盘按噪声值排序，一盘随机洗牌。相邻两砖朝向不同，共用的边就记作异向边。","Keep the tile counts fixed. Compare noise ranking with random shuffling. Mark a shared edge when the two orientations differ."],
    prior:["两张图的平均灰度相同。把黑白小砖挪一挪，能让其中一张显出条纹吗？","Two pictures have the same average gray. Can you rearrange the black and white tiles in one to make stripes?"],
    clarify:["你数的是砖、所有相邻的砖对，还是其中朝向不同的砖对？同一条缝从两侧看算几次？","Are you counting tiles, neighboring pairs or pairs with unlike orientations? Does viewing a seam from both sides count twice?"],
    plan:["你会怎样标记已经数过的缝，让同伴一眼看出有无遗漏或重复？","How would you mark the seams you counted so a partner could spot any gaps or duplicates?"],
    probe:["有人说洗牌后异向边总是更多。怎样的一次记录就足以让他删掉“总是”？","Someone says shuffling always produces more unlike pairs. What single record would make them drop ‘always’?"],
    rescue:["先并排放三块砖，用笔点出相接的地方。再添完全相同的一行，新增了哪些缝？","Mark the seams between three tiles in a row. If you add an identical row, which seams are new?"],
    reflect:["横条纹和竖条纹可能有相同的异向边总数。若两张木纹图方向不同，凭什么说它们来自同一块木头？","Horizontal and vertical stripes can have the same count of unlike pairs. What could link two differently oriented grain patterns to one block?"]
  },
  timber:{
    prior:["给一卷彩纸画横切图和纵切图。你能指出两张图中同一层纸的位置吗？","Sketch a cross cut and a lengthwise cut through rolled colored paper. Can you identify one paper layer in both views?"],
    clarify:["说“标记没动”时，它是画在透明切片上的，还是钉在木头里的？","When you say the mark stayed put, is it drawn on the transparent slice or pinned inside the wood?"],
    plan:["切面转动前后，各记下哪些坐标，同伴才能核对你观察的是否还是木头里的同一点？","Which coordinates would you record before and after the tilt so a partner could check whether you sampled the same point in the wood?"],
    probe:["若转动前后带号碰巧相同，能断定是同一点吗？能画两个点来检验吗？","If the band number happens to stay the same, must the point be unchanged? Could you test this with two dots?"],
    rescue:["把纸条的一端按在圆心，另一端抬起。另一端在桌面上的投影离圆心多远了？","Pin one end of a strip at the center of a circle and lift the other. How far from the center is its projection onto the table now?"],
    reflect:["沿 z 方向移动而带号不变，需要什么条件？能设计一次弯曲髓心的实验让带号改变吗？","When does moving along z preserve the band number? Can you design a test with a bent centerline that changes the band?"]
  },
  maze:{
    setup:["先不封路。步行每步只能上下左右走一格。","Keep the grid open. Walk one unit up, down, left or right per step."],
    prior:["隔着操场看，两扇门一近一远。如果只能沿白线走，你还会选看起来近的那一扇吗？","One gate looks closer across the field. Might you choose differently if you had to follow the painted lines?"],
    clarify:["有人想沿方格的对角线抄近路。你们约定的“一步”究竟能走到哪里？","A friend cuts diagonally across a square. Under your rules, exactly where can one step take you?"],
    plan:["要公平比较直飞和步行，图上的哪些点必须保持不动？你怎样记录两种走法的结果？","Which points must stay fixed for a fair comparison of flying and walking? How will you record each result?"],
    probe:["到每站至少要横走、竖走几步？你能画一条恰好达到这个步数的路线吗？","How many horizontal and vertical steps are unavoidable for each station? Can you draw a walk that achieves that total?"],
    rescue:["从 P 到 A，先只看横坐标要变几格，再看纵坐标。","From P to A, count how much the horizontal coordinate changes, then the vertical one."],
    reflect:["你的选择和最初的预测一样吗？如果允许斜走一步，你会怎样检验新的判断？","Does your choice match your prediction? How would you test it if diagonal steps were allowed?"]
  },
  ring:{
    setup:["每边一步。广搜按排队先后取点，深搜走不通再回退。先向左试，再改为向右优先。","Each edge costs one step. BFS serves a queue. DFS backs up at dead ends. Try left first, then right."],
    prior:["上次沿街走到 B，你怎样判断路线最短？这次沿外圈从 P 出发，第一步有几种选择？","How did you check the shortest walk to B last time? On the outer ring, how many first moves can you make from P?"],
    clarify:["程序先停下来，就说明它选的路短吗？你准备用什么单位分别记录这两件事？","If a search stops sooner, has it found a shorter route? What unit would you use for each measurement?"],
    plan:["要检验“先走哪边都一样”，你打算保留哪张地图，交换哪两个方向？","To test whether the first turn matters, which map would you keep and which directions would you swap?"],
    probe:["试着按广搜规则排一次队。离 P 两步的点还在等，离 P 三步的点能先出队吗？","Try building the BFS queue. Could a point three steps from P leave while a point two steps away is still waiting?"],
    rescue:["只画 P 和两侧的点。向左优先，广搜把 P 取出后，队里有谁？深搜从 P 向左走一步，栈顶是谁？","Draw P and its two neighbors. With left priority, who is waiting after BFS removes P? Who is on top after DFS moves left from P?"],
    reflect:["若每条边收费 1 元，只给短路上的一条边涨价，按整元计至少涨到几元才会让绕远路更便宜？","Each edge costs one coin. What is the smallest whole-coin price for one edge on the shorter route that makes the detour cheaper?"]
  },
  ant:{
    setup:["转向后翻色，走一格。另取全白纸，从原点朝北走四步，先别走第五步。","After turning, flip and step. On white paper, start at the origin facing north. Pause after four moves."],
    prior:["把纸箭头沿小正方形走一圈，回到原位。若每走一步都给地面翻色，哪里留下了痕迹？","Walk a paper arrow around a small square and back. If each move flips a tile, where can you see traces of the trip?"],
    clarify:["说“两只蚂蚁现在一样”，你比了哪些信息？哪一项会影响它们下一次转弯？","When you say the ants match, what did you compare? Which details could change the next turn?"],
    plan:["怎样选两个时刻，让位置和朝向都一样，只考察脚下颜色对转向的影响？","Which two moments could you compare to hold position and heading fixed while testing the effect of the color underfoot?"],
    probe:["若差异格从未被读过，却出现首次不同的转向，那一步两只蚂蚁各读到了什么？","Suppose the ants turn differently for the first time without ever reading the altered square. What could each have read on that move?"],
    rescue:["只走一步。把硬币放在翻过色的格子上，箭头放在落脚处。它们重合吗？","Take one step. Put a coin on the tile you flipped and the arrow where you landed. Do they coincide?"],
    reflect:["预测一步和预测整条轨迹各要知道什么？若改画一行黑白格，下一行的每格要读哪些邻居？","What do you need to predict one move versus an entire path? In a row of black and white cells, which neighbors might determine each new cell?"]
  },
  sierpinski:{
    setup:["另画方格图，顶行只涂黑中间一格。逐行往下，左上和右上异色才涂黑，界外当白。","On a grid start with one black cell. Shade each new cell when its diagonal parents differ. Outside is white."],
    prior:["蚂蚁只读脚下颜色便能转弯。杨辉三角只留下奇偶标记，还能接着画下一行吗？","An ant turns using just the color underfoot. Can you build the next row of Pascal’s triangle if only parity marks remain?"],
    clarify:["说两幅三角图“一样”，指涂黑的总数相同，还是每个对应位置都相同？","Do matching triangles have the same number of shaded cells, or must every corresponding cell agree?"],
    plan:["从两图顶端往下找。杨辉三角同一行相邻两项，在方格图上该隔多远，才能对准下一行的两个来源？","Start at the top of each picture. How far apart should consecutive Pascal entries sit on the grid to line up with a cell’s two parents?"],
    probe:["假设有第一处不一致，它在顶行吗？若在下面，上一行的哪两个标记能解释这次分歧？","Imagine the first mismatch. Could it be at the top? If it occurs lower down, which two marks above could explain it?"],
    rescue:["把 1 和 2 分别当作奇数和偶数的代表。左右各选一个，能列全四种加法吗？","Use 1 for odd and 2 for even. Pick one for each side. Can you list all four sums?"],
    reflect:["你从相同起点和相同规则推出图案一致。反过来，看到相同图案就能认定规则相同吗？","You used a common start and rule to predict agreement. Can you reverse the argument and infer identical rules from matching pictures?"]
  },
  rules:{
    setup:["再把 B 复原，只改 111 的输出。从单个黑格和相邻三个黑格分别试。","Reset B, flip only the output for 111, then try one black cell and three adjacent black cells."],
    prior:["画三角图时，我们只看左上和右上。现在连正上方也算上，规则 90 在第 0 行能读到哪些三格组合？","The triangle used two diagonal parents. Include the cell directly above too. Which triples can Rule 90 read in row 0?"],
    clarify:["要检验的是“从这个起点一直相同”，还是“换任何起点都相同”？两句话分别怕什么反例？","Are you testing agreement forever from this start, or agreement from every start? What would refute each claim?"],
    plan:["想让改动的那一项尽早被读到，你会把哪三格排在观察点上方？","To make the changed entry matter as early as possible, what three cells would you put above the observation point?"],
    probe:["单点起步，若第 n 行第一次出现 111，其中相邻两格的横坐标与 n 能同时满足你观察到的奇偶规律吗？","Suppose 111 first appears in row n from a single black cell. Could the x coordinates of two adjacent black cells both fit your parity pattern for n?"],
    rescue:["在 00100 上滑动一个三格宽的纸窗。每次只移一格，窗里依次出现哪些组合？","Slide a three-cell window across 00100, one place at a time. Which triples do you see?"],
    reflect:["同一幅图可能来自不同规则。若把规则固定，同一个结果能否来自两个不同的起点？","One picture may fit different rules. If you fix the rule, could two different starting states produce the same result?"]
  },
  proof:{
    setup:["蚂蚁遇白右转、遇黑左转，翻色后前进一步。","The ant turns right on white or left on black, flips that cell and advances one unit."],
    prior:["上次你换了起点来区分两条规则。现在只留一条蚂蚁规则，什么证据能推翻“总能倒回去”？","You changed the start to distinguish two rules. With one ant rule fixed, what evidence could refute ‘we can always go back’?"],
    clarify:["同伴只交给你最后一帧。怎样才算还原成功？只让箭头回到原位够吗？","A partner gives you only the final frame. What would count as recovery? Is putting the arrow back in place enough?"],
    plan:["把转向、翻色、前进写在三张纸上。看着终态，你能先撤销哪一张？依据是什么？","Write turn, flip and move on three cards. From the final state, which action could you undo first, and why?"],
    probe:["逆操作后，怎样核对每个格子都恢复了？离开的那一格和远处的格子能用同一个理由吗？","After reversing, how can you check every cell? Does the argument for the square you left also work for distant squares?"],
    rescue:["假设最后的箭头朝东。刚才从哪一格走来？要知道当时为什么转弯，该看哪枚硬币？","Suppose the final arrow points east. Which square did it leave? Which coin holds a clue to the turn?"],
    reflect:["保留按颜色转向的规则，却取消翻色。你能写出唯一的逆操作，或找到终态相同的两个起点吗？","Keep turning by color but remove the flip. Can you give an inverse or find two starting states with the same final state?"]
  },
  polyhedra:{
    prior:["在纸盒的顶面和正面各贴一个点。手指从一个点移到另一个点，要跨过哪条折痕？","Put a dot on the top of a box and one on the front. Which crease would your finger cross to go straight from one dot to the other?"],
    clarify:["在正八面体上，两个面只碰到同一个顶点，算相邻吗？按什么条件决定是否连线？","On an octahedron, two faces touch only at one vertex. Do they count as neighbors? What decides whether to join them?"],
    plan:["从一个面心出发数，或从一条原棱出发数，哪种办法更容易查出重复？","Would you start counting at a face center or at an original edge? Which approach makes duplicates easier to catch?"],
    probe:["从顶面画到正面的线，换到正面再画一次，会得到另一条新棱吗？背面的线怎样核对？","If you join top to front and then front to top, do you get another edge? How could you check the hidden ones?"],
    rescue:["只盯着纸盒顶面。沿四条折痕各翻过去一次，能碰到几个不同的面心？","Focus on the lid of the box. Cross each of its four creases in turn. How many different face centers can you reach?"],
    reflect:["一一对应保证了棱数相同。它也保证棱长相同吗？要换一批杆搭出来，还得量什么？","Matching edges in pairs gives equal counts. Does it guarantee equal lengths? What else must you measure to build with struts?"]
  },
  golden:{
    setup:["设短档为 1，每升一档乘 r。再用练习读数 100、161.8、262 mm，允许总差先取 0.1 mm，再改为 0.2 mm，等于上限也合格。","Start at 1 and scale each size by r. Try 100, 161.8 and 262 mm with total tolerances of 0.1 then 0.2 mm. Equality passes."],
    prior:["棱数相同未必能用同一批杆。用一短一中替一根长杆，量总长时，中间的连接球该怎么算？","Equal edge counts may call for different struts. When a short and a medium replace a long, how do you account for the ball between them?"],
    clarify:["“一样长”指理想长度相等，还是读数之差落在允许范围内？两串都从哪里量到哪里？","Does ‘same length’ mean an exact tie or a gap within tolerance? Which endpoints do you measure on each build?"],
    plan:["怎样用同一个倍率表示三档球心距，让两种拼法可以直接比较？","How could you express all three center distances with one scale factor so you can compare the two builds?"],
    probe:["只改允许总差就能改变判定。若有人据此说杆变长了，你会请他复查哪两个数？","If changing only the tolerance changes the verdict, which two numbers would you show someone who thinks a strut grew longer?"],
    rescue:["取短档为 1，暂把倍率设成 2。给三档各画一段，再把前两段接起来，比第三段怎样？","Use 1 for the short size and try a factor of 2. Draw all three lengths. How do the first two together compare with the third?"],
    reflect:["两串都同向重复拼接，允许总差固定。怎样从一组练习读数预测拼到第几组会首次超差？","Repeat both builds end to end with a fixed total tolerance. How could one set of practice readings predict when the gap first exceeds it?"]
  },
  universe:{
    setup:["平面格取四邻均值；测地二十面体球面由 12 个五边形与全六边形无缝围成；3D 体素读取上下左右前后 6 个邻格。","A 2D grid averages four neighbors; a geodesic icosphere tiles a sphere with 12 pentagons and hexagons; a 3D volume reads six orthogonal neighbors."],
    prior:["前面用 3D 标量场切开了木材。如果场里的每个数每一拍还会按邻格均值自己演化，你怎样预测下一拍的变化方向？","Earlier a 3D scalar field was sliced statically. If every cell also updates from its neighbors each tick, how can you predict which way a cell will move?"],
    clarify:["屏幕上看到的星云光晕、浮雕阴影和水墨排线，哪些属于演化状态，哪些只属于呈现透镜？","Among aurora glows, relief shading and ink hatching on screen, which belong to simulation state and which belong only to the visual lens?"],
    plan:["要检验“呈现不改状态”与“闭球面扩散守恒”，你准备固定哪些参数，先后记录哪两组读数？","To test both read-only lenses and closed-sphere conservation, which parameters will you hold fixed and which two readings will you compare?"],
    probe:["如果某条共享边从 A 格向 B 格送出 +Δ，同时从 B 格向 A 格计入 −Δ，全图把所有胞腔相加时会留下什么？","If every shared edge transfers +Δ to one cell and −Δ to its neighbor, what remains when you sum the updates over the whole closed sphere?"],
    rescue:["先算四邻均值：(0.20 + 0.40 + 0.40 + 0.60) ÷ 4 等于多少？它比中心的 0.60 大还是小？","Start with the four-neighbor mean: what is (0.20 + 0.40 + 0.40 + 0.60) ÷ 4, and is it above or below 0.60?"],
    reflect:["只运行 CPU 时能核对哪项收支？要比较两种计算方式，还需记录什么结果？","Which budget can you check with the CPU alone? What additional evidence would let you compare two computing methods?"]
  }
};
