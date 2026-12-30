"use strict";

const conceptExamples = {
  point:["从 P(1,4) 向东走 3 格、向南走 2 格，落在 B(4,2)。","From P(1,4), three steps east and two south take you to B(4,2)."],
  metric:["从 P(1,4) 直达 A(0,0) 和 B(4,2)，为什么只比 17 和 13 就能选站？","For straight trips from P(1,4) to A(0,0) and B(4,2), why is comparing 17 with 13 enough?"],
  grid:["不设墙时，从 P(1,4) 到 A(0,0) 要 1＋4 步，到 B(4,2) 要 3＋2 步，两站打平。","On an open grid from P(1,4), A(0,0) takes 1 + 4 moves and B(4,2) takes 3 + 2, a tie."],
  lower:["从 (1,4) 去 (4,2) 若必经 (0,3)，分别至少要走 2 步和 5 步，6 步能到吗？","If the trip from (1,4) to (4,2) via (0,3) takes at least 2 moves and then 5, could 6 suffice?"],
  graph:["5×5 格点只留外圈，走一圈不重复数四个角，共有 4×5−4＝16 个点。","On the rim of a 5 × 5 grid of points, count each corner once to get 4 × 5 − 4 = 16 vertices."],
  frontier:["外圈广搜刚展开 P(1,4)，队列里等着的两个点是 (0,4) 和 (2,4)。","Just after BFS expands P(1,4) on the rim, (0,4) and (2,4) await their turn in the queue."],
  dfs:["同一外圈从 P 到 B，深搜向左优先走 11 步，换成向右优先为什么只走 5 步？","Why does DFS from P to B on the same ring take 11 steps with left priority but only 5 with right priority?"],
  bfs:["外圈广搜向左优先用 11 拍找到 5 步路线，哪一个数是 B 所在的层号（从 0 起）？","If left-first BFS on the rim takes 11 ticks to find a 5-step path to B, which number gives B’s layer counting from 0?"],
  state:["全白纸起步，蚂蚁在第 0 和第 4 步都在原点朝北，脚下的颜色相同吗？","When the ant returns to the origin facing north after four moves on initially white paper, is its square still white?"],
  change:["蚂蚁在 (3,14) 朝西遇黑，左转后把原格翻白，向南走到 (3,13)。","Facing west on black at (3,14), the ant turns left, flips the old cell white and moves south to (3,13)."],
  local:["若只翻转远处的 (3,14)，蚂蚁还在原点时会因此改变转向吗？","Could changing only the distant square (3,14) affect an ant’s turn while it is still at the origin?"],
  neighborhood:["只有 x＝0 是黑格时，在 x＝−1 和 x＝1 读到的三格依次是 001 和 100。","With only x = 0 black, the triples centered at x = −1 and x = 1 are 001 and 100 respectively."],
  truthTable:["规则 90 把 010 映到 0，只把这一项改为 1，编号就增加 2²，变成 94。","Changing only Rule 90’s output for 010 from 0 to 1 adds 2² to the rule number, giving 94."],
  period:["B 盘蚂蚁从第 4550 步起连续两段各 104 步都平移 (−2,2)，怎样排除下一段变样？","If ant B moves by (−2,2) in each of two 104-step intervals from step 4,550, what rules out a different next interval?"],
  inverse:["蚂蚁一步后到 (1,0) 朝东，沿当前方向退一格，应该翻回哪一格的颜色？","If the ant ends a move facing east at (1,0), which cell should it flip back after stepping backward?"],
  all:["已经验证朝西时脚下黑白不同会导致不同的下一朝向，还差哪三个朝向才算查全？","After checking that black and white yield different next headings when facing west, which three initial headings remain?"],
  example:["全白纸上从原点朝北起步，第 1 步向东、第 5 步向西，这推翻了只凭位置和朝向就能预测下一步的猜想。","On white paper from the origin facing north, moves 1 and 5 go east and west respectively, refuting prediction from position and heading alone."],
  cases:["硬币两面分别涂黑、白，翻两次后黑回黑、白回白，还漏了哪一种起始颜色？","If two flips restore black to black and white to white on a two-color coin, is any starting color left unchecked?"],
  proof:["在 Ant.lean 中把 whiteWest 等式右边的 north 改成 south，按白格右转的定义，为什么 rfl 无法通过？","Given a right turn on white, why would rfl fail if you changed north to south on the right of whiteWest in Ant.lean?"],
  recursion:["每次把一个三角形换成三个角上的小三角形，重复 3 层后还剩 3×3×3＝27 个。","Replacing each triangle with its three corner triangles for three rounds leaves 3 × 3 × 3 = 27 triangles."],
  induction:["两幅图在第 n 行的对应格完全相同，边外都补 0，若下一行也都用异或生成，哪里可能先分岔？","If two rows n agree cell by cell, both with zero padding and the same XOR update, where could row n + 1 first differ?"],
  parity:["方格中每走一步 x＋y 就增减 1，若两端同色（按奇偶染色），7 步能走通吗？","If each grid step changes x + y by 1 or −1, can seven steps connect two cells of the same parity color?"],
  xor:["规则 90 读到 101 时，左右都是 1，下一行中心是 1 ⊕ 1＝0。","For the triple 101 under Rule 90, both outer bits are 1, so the next center is 1 ⊕ 1 = 0."],
  seed:["混沌游戏固定种子 31415，把前进比例从 50% 改成 65%，顶点选取顺序相同，落点还相同吗？","With seed 31415 in the chaos game, do moves of 65% and 50% to the same sequence of vertices land at the same points?"],
  sample:["同一种子、同样前进 50%，画 32 个点时空着的小角，画到 2048 个点时仍会空着吗？","With the same seed and 50% moves, will a tiny corner missed by the first 32 points still be empty after 2,048 points?"],
  model:["规则 90 和 218 从单个黑格出发，前 32 行相同，这份记录检验过三连黑初态吗？","Does 32 rows of agreement between Rules 90 and 218 from one black cell tell you what happens with three adjacent black cells?"],
  uv:["贴图中心 (0.5,0.5) 放大 2 倍，水平方向只看原图 u 从 0.25 到 0.75 的部分。","At 2× zoom around (0.5,0.5), the horizontal window spans u = 0.25 to 0.75 in the source."],
  texel:["384×256 的贴图放大 16 倍，窗口横跨 24 个纹素的宽度，屏幕仍能画出 384 列像素。","At 16× zoom on a 384 × 256 map, the window spans 24 texel widths while the display still draws 384 pixel columns."],
  bilinear:["四角灰度上排 20、60，下排 100、180，先取两排中点 40、140，再取中点得 90。","The midpoints of 20 and 60 above and 100 and 180 below are 40 and 140, which average to 90."],
  sampling:["横向仍取 384 个等距样本，放大 16 倍重算时，相邻样本的 u 间距从 1/384 缩到 1/6144。","With 384 evenly spaced samples across the image, evaluating at 16× reduces the u spacing from 1/384 to 1/6144."],
  channel:["把木纹观察中心固定在 (0.5,0.5)，切换基础色和高度，颜色最深处一定最低吗？","When switching between base color and height with the grain centered at (0.5,0.5), must the darkest patch be the lowest?"],
  normal:["若某处左右等高、上下也等高，本课用高度差算出的法线是 (0,0,1)。","If left and right heights match and so do the heights above and below, the lab computes the normal (0,0,1)."],
  rough:["粗糙度图上，灰度 204 和 51 分别为量程的 80% 与 20%，哪处设定更粗糙？","Which patch is rougher on the map, gray 204 at 80% of full scale or gray 51 at 20%?"],
  mae:["同一通道两处差值为 −8 和 4，平均绝对差为 (8＋4)÷2＝6，正负不会抵消。","Two differences of −8 and 4 in one channel give a mean absolute difference of (8 + 4)/2 = 6 without cancellation."],
  experiment:["贴图种子固定为 5844，只把中央基础色的倍率从 16 倍改到 64 倍，平均绝对差反而从约 9.21 降到 7.41。","With seed 5844 and centered base color, changing only the zoom from 16× to 64× drops the mean absolute difference from about 9.21 to 7.41."],
  tiling:["两行三列共 6 块砖，左右相邻有 2×2 对，上下相邻有 3 对，合计 7 对。","Six tiles in two rows of three have 2 × 2 pairs across rows and 3 down columns, giving 7 neighboring pairs."],
  noise:["种子 6 下把噪声尺度从 5 调到 6，异向边从 20 增到 24，尺度增大一定让异向边减少吗？","Can a larger noise scale always reduce unlike edges if raising it from 5 to 6 at seed 6 increases the count from 20 to 24?"],
  correlation:["种子 6、尺度 1 时两盘都有 111 条异向边，左右相邻分别占 61 条和 60 条，上下相邻各占几条？","At seed 6 and scale 1, each board has 111 unlike pairs with 61 and 60 across rows respectively, so how many run down columns?"],
  expectation:["两种朝向各 60 块，均匀洗牌后每条边异向的概率为 60/119，共 218 条边，平均约有 109.92 条异向。","Shuffling 60 tiles of each kind uniformly gives a 60/119 chance of a mismatch on each of 218 edges, about 109.92 on average."],
  space:["零偏移下，片内 (0,24) mm 随切面从 0° 转到 60°，空间点从 (0,24,0) 变为 (0,12,12√3) mm。","At zero offset, slice coordinates (0,24) mm move from (0,24,0) to (0,12,12√3) mm in space as the cut turns from 0° to 60°."],
  field3d:["髓心沿 z 轴时，(6,8,0) 与 (6,8,12) 到轴线的距离都是 √(6²＋8²)＝10 mm。","With the pith on the z-axis, (6,8,0) and (6,8,12) are both √(6² + 8²) = 10 mm from the axis."],
  section3d:["半径 10 mm 的直圆柱面，横切得到圆，沿轴线纵切留下两条间隔 20 mm 的平行线。","A cylindrical surface of radius 10 mm gives a circle in cross section and two parallel lines 20 mm apart in an axial section."],
  projection:["偏移为零，片内 v＝24 mm，转到 60° 时投影为 24×cos 60°＝12 mm。","With zero offset and v = 24 mm, the projection at 60° is 24 × cos 60° = 12 mm."],
  band:["带宽 5 mm 时，半径从 9.9 增到 10 mm，带号从第 2 带跳到第 3 带。","With 5 mm bands, increasing the radius from 9.9 to 10 mm moves the point from band 2 to band 3."],
  polygon:["正五边形从一个顶点可分成 3 个三角形，每个内角为 3×180°÷5＝108°。","Dividing a regular pentagon into three triangles from one vertex gives each pentagon angle as 3 × 180°/5 = 108°."],
  polyhedron:["把两个正四棱锥沿相同的正方形底面粘合，外表还剩几个三角形面？","If you join two right square pyramids along matching square bases, how many triangular faces remain outside?"],
  incidence:["正二十面体有 20 个三角形面，按面数出 60 条边，每条棱被数两次，实际有 30 条棱。","Counting the 20 triangular faces of an icosahedron gives 60 edge counts, or 30 edges after pairing duplicates."],
  symmetry:["正方体绕一条体对角线转 120°，紧挨同一端点的三条棱会怎样交换位置？","How do the three edges at a corner trade places when a cube turns 120° about the body diagonal through that corner?"],
  euler:["正八面体有 6 个顶点和 8 个面，代入 6−E＋8＝2 可反求 E＝12。","For an octahedron with six vertices and eight faces, solving 6 − E + 8 = 2 gives E = 12."],
  dual:["正十二面体的 12 个面心变成新顶点，原有 20 个顶点各对应一个新面，得到正二十面体。","The 12 face centers of a regular dodecahedron become vertices, and its 20 vertices correspond to faces of the new icosahedron."],
  deficit:["正八面体每个顶点围着 4 个 60° 角，角亏为 120°，6 个顶点合计 720°。","Four 60° angles at each vertex of a regular octahedron leave a 120° defect, totaling 720° over six vertices."],
  goldenRatio:["理想杆长下，把两短两中换成两长，等式 2＋2φ＝2φ² 中的 2 各表示什么？","When two shorts and two mediums match two long struts, what do the coefficients and exponent in 2 + 2φ = 2φ² mean?"],
  scaling:["正方体棱长从 2 增到 4，单面面积由 4 增到 16，体积由 8 增到 64。","Doubling a cube’s edge from 2 to 4 takes a face area from 4 to 16 and the volume from 8 to 64."],
  tolerance:["一组拼法相差 0.2 mm，两边各同向重复两组，总差 0.4 mm，原来 0.2 mm 的允许值还够吗？","If doubling both builds takes the gap from 0.2 to 0.4 mm, does the original 0.2 mm tolerance still suffice?"],
  dihedral:["垂直正方体的一条棱过其中点切开，相邻两面的截线夹角是 90°，和该棱的长度有关吗？","Does the 90° angle revealed by a perpendicular cut through the midpoint of a cube edge depend on edge length?"],
  volume:["把棱长 2 的正方体中心连到各面，分成 6 个底面积 4、高 1 的棱锥，总体积为 6×4×1÷3＝8。","A cube of side 2 splits at its center into six pyramids of base area 4 and height 1, giving a volume of 6 × 4 × 1/3 = 8."]
};

const conceptPhases = [
  {title:["预测","Predict"],cue:["先写判断和理由","My prediction and why"]},
  {title:["实验","Test"],cue:["记录条件、操作和读数","Conditions, actions and readings"]},
  {title:["寻找反例","Look for a counterexample"],cue:["什么证据会改变你的判断？","What evidence would change your claim?"]},
  {title:["迁移","Transfer"],cue:["换个问题，哪些条件仍然成立？","Which assumptions still hold in the new setting?"]},
  {title:["创造","Create"],cue:["给同伴的问题和复核方法","A challenge for a partner and how to check it"]}
];

const conceptDrills = {
  point:{lab:"maze",steps:[
    ["从 P(1,4) 南走两格再东走三格，终点会变吗？","From P(1,4), go two south before three east. Does the endpoint change?"],
    ["在无墙地图上画出两种顺序，逐步记下坐标。","Trace both orders on the open map. Record the coordinates after each move."],
    ["在一条路上封一格。两种顺序还都可行吗？","Block one point on one route. Do both orders still work?"],
    ["假设屏幕向下为 y 正向，重写向南的一步。","Rewrite a southward move on a screen where y increases downward."],
    ["给同伴写三步指令，要求他从终点倒推出发点。","Give a partner three moves and an endpoint. Ask them to recover the start."]
  ]},
  metric:{lab:"maze",steps:[
    ["从 P(1,4) 直达 A(0,0) 或 B(4,2)，哪段短？","Which straight trip from P(1,4) is shorter, to A(0,0) or B(4,2)?"],
    ["分别算横差和纵差的平方和，与实验里的直线距离核对。","Sum the squared coordinate gaps for each trip and check the straight distances in the lab."],
    ["只准沿格线走。原来的排序仍严格成立吗？","Allow only grid moves. Is the original ranking still strict?"],
    ["在木材横截面上，用同一算法比较两点到髓心的距离。","Use the same calculation to compare two points on a cross section with the pith."],
    ["画两条方向不同但等长的线段，藏起长度给同伴验证。","Draw two equal segments in different directions. Hide the lengths for a partner to check."]
  ]},
  grid:{lab:"maze",steps:[
    ["从 P(1,4) 到 B(4,2)，先走横向会少走几步吗？","From P(1,4) to B(4,2), will going horizontally first save moves?"],
    ["无墙时画两条最短路，分开数横步和纵步。","Draw two shortest paths without walls. Count their horizontal and vertical moves separately."],
    ["封住 y=3，只留 x=0 的门，再用横纵差之和估算。","Block y=3 except at x=0. Test the sum of coordinate gaps again."],
    ["换成能斜走一步的棋子，到相邻对角格要几步？","How many moves would a piece with a diagonal move need to reach the opposite corner of one cell?"],
    ["在纸上标出离中心恰好三步的所有格点，写出生成方法。","Mark every grid point exactly three moves from the center. Give a rule for generating them."]
  ]},
  lower:{lab:"maze",steps:[
    ["从 P(1,4) 经 (0,3) 到 B(4,2)，六步够吗？","Can six moves take you from P(1,4) via (0,3) to B(4,2)?"],
    ["在 y=3 只留 x=0 这扇门。分段计算下界，再走一遍。","Leave only the gate at x=0 on y=3. Bound each leg, then walk the route."],
    ["在门外再设障碍，让原下界仍成立却走不到该步数。","Sketch another obstruction so the old bound holds but no route attains it."],
    ["每箱最多装四件。为十件物品估算至少要几个箱子。","Each box holds at most four items. Bound the number of boxes for ten items."],
    ["设计一张图，同时给同伴一条路线和一份无法更短的理由。","Design a map. Give a partner one route and an argument that no shorter one exists."]
  ]},
  graph:{lab:"ring",steps:[
    ["5×5 格点只留外圈，每个点有几个邻点？","On the rim of a 5×5 grid of points, how many neighbors does each point have?"],
    ["沿外圈列出点和边，标出 P 的两个邻点。","List the vertices and edges along the rim. Mark both neighbors of P."],
    ["在纸上剪断一条边，邻点数是否仍都一样？","Cut one edge on paper. Do all points still have equal degree?"],
    ["把每块地砖看成一个点，给共边的砖连线。","Use one vertex per floor tile and join tiles sharing an edge."],
    ["画两张点数相同、连通性不同的图，写下区别它们的检查法。","Draw two graphs with equal vertex counts but different connectivity. Give a test that distinguishes them."]
  ]},
  frontier:{lab:"ring",steps:[
    ["从 P 向左优先广搜，展开起点后谁在队首？","In left-first BFS from P, who heads the queue after P expands?"],
    ["逐拍前进，连续三拍列出已展开、等待和未发现的点。","Advance three ticks. At each tick list expanded, waiting and undiscovered vertices."],
    ["找一个已发现却尚未展开的点。把这两种状态合并会漏掉什么？","Find a discovered but unexpanded vertex. What would merging the two states hide?"],
    ["让同一批待办任务改为后到先做，下一项会换吗？","Switch a waiting list to last-in first-out. Does the next job change?"],
    ["做一副点号卡，让同伴仅凭卡片顺序继续两拍搜索。","Make vertex cards so a partner can resume the search for two ticks using the card order."]
  ]},
  dfs:{lab:"ring",steps:[
    ["从 P 沿外圈向左优先深搜，首次到 B 的路最短吗？","Will left-first DFS on the rim first reach B by a shortest path from P?"],
    ["只换左右优先顺序，逐段记录两次首次到达的路线和步数。","Swap left and right priorities only. Trace and count both first routes."],
    ["在纸上剪断较短路线的一条边，比较两种优先顺序。","Cut an edge of the shorter route on paper. Compare the two priorities again."],
    ["把目录画成树，模拟找不到文件时如何返回上级。","Draw a folder tree. Trace how the search returns after failing to find a file."],
    ["给外圈接一条死路，让同伴指出第一次回退的位置。","Add a dead end to the rim and have a partner mark the first backtrack."]
  ]},
  bfs:{lab:"ring",steps:[
    ["P 在第 0 层。沿外圈广搜，B 最早在哪层出现？","P is in layer 0. In which layer can BFS first reach B on the rim?"],
    ["逐拍查看队列，分开记录到达 B 的拍数和路线步数。","Inspect the queue tick by tick. Record the ticks to B separately from the route length."],
    ["把短路上一条边的费用改为 20，其余为 1。最少步还最便宜吗？","On paper charge 20 for one edge of the shorter route and 1 elsewhere. Is the fewest-step path cheapest?"],
    ["把每人当作一点，按最少转发次数给消息接收者分层。","Use a vertex per person. Group recipients by the fewest message forwards."],
    ["画两条等步路线，交换邻点顺序，记录首选路线与层数。","Draw two equal-hop routes. Swap neighbor order and note the chosen route and layer."]
  ]},
  state:{lab:"ant",steps:[
    ["从全白纸朝北起步，第 4 步回到原位后还会向东吗？","Start north on white paper. On returning after four moves, will the ant go east again?"],
    ["记录第 0、4 步的位置、朝向和脚下颜色，再各走一步。","At steps 0 and 4, record position, heading and cell color. Advance once from each."],
    ["只把位置和朝向告诉同伴。找出两次相同描述下的不同转向。","Tell a partner only position and heading. Find different turns with the same description."],
    ["暂停一场棋局。只记棋子位置，还可能漏掉哪项信息？","Pause a board game. What could a piece diagram leave out?"],
    ["设计一张可续走五步的蚂蚁存档卡，交换后核对每一步。","Design an ant snapshot card for five more moves. Exchange cards and compare each step."]
  ]},
  change:{lab:"ant",steps:[
    ["一只朝西的蚂蚁站在黑格上，走完一步后哪格变色？","A west-facing ant starts on black. Which square changes color in one step?"],
    ["对照黑白起点，按转向、翻色、移动的顺序画三幅图。","Compare black and white starts. Draw turning, flipping and moving in order."],
    ["在纸上改成先翻色再按新颜色转向，找出最早分歧。","On paper flip first and turn using the new color. Find the earliest difference."],
    ["写出红、绿、黄依次循环时每盏灯的下一状态。","List the next state of each light in a red, green, yellow cycle."],
    ["发明一条转向新规，列出黑白两种输入的完整一步结果。","Invent a turning rule. Give the complete one-step result for each starting color."]
  ]},
  local:{lab:"ant",steps:[
    ["只翻转起点以外的一格，蚂蚁第一步会变吗？","Will flipping just one nonstarting square change the first move?"],
    ["在全白纸标出第一步的落点。另画一盘只翻该格，比较前两步。","Mark the first landing on white paper. Flip only that square on a second drawing and compare two moves."],
    ["两盘第一次转向相同，后面就会一直相同吗？给出最早证据。","If the first turns agree, must all later turns agree? Give the earliest evidence."],
    ["换成只看三格的规则，第 1 行哪些位置能读到改动？","With a three-cell rule, which positions in row 1 can read the change?"],
    ["画一张影响范围图，标出一步内可影响中心的所有格子。","Draw an influence map marking every cell that can affect the center in one step."]
  ]},
  neighborhood:{lab:"rules",steps:[
    ["只有原点为黑，中心在 x=1 时，三个输入从左到右是什么？","Only the origin is black. What are the three inputs from left to right at x=1?"],
    ["用规则 90 检查中心在 −1、0、1 的三格组及输出。","Use Rule 90 to check the triples centered at −1, 0 and 1 and their outputs."],
    ["找出邻域不同、输出却相同的两个位置。能从一个输出倒推全部输入吗？","Find different triples giving the same output. Can you recover all inputs from it?"],
    ["把一维三格换成平面十字五格，画出新增的依赖。","Replace the line of three with a five-cell cross. Draw the extra dependencies."],
    ["设计左右不对称的规则，让 001 与 100 产生不同结果。","Design an asymmetric rule with different outputs for 001 and 100."]
  ]},
  truthTable:{lab:"rules",steps:[
    ["规则 90 只翻转 010 这一项，编号会增加多少？","How much does the rule number rise if only entry 010 of Rule 90 flips?"],
    ["单黑格起步，只改这一项，记下新编号和第一处不同的格子。","Start with one black cell, flip only that entry and record the new number and first difference."],
    ["恢复 90 后只翻 111。若前 32 行相同，换三连黑再试。","Restore 90 and flip only 111. If 32 rows match, try three adjacent black cells."],
    ["用两枚开关控制一盏灯，列出所有输入组合。","List all input combinations for two switches controlling a lamp."],
    ["写一个三格规则，让同伴只凭八项输出复原编号。","Write a three-cell rule. Ask a partner to recover its number from the eight outputs."]
  ]},
  period:{lab:"ant",steps:[
    ["B 盘从第 4550 步再走 104 步，位置和方向会怎样变？","On board B, how will position and heading change 104 steps after step 4,550?"],
    ["从 4550 起每隔 104 步记录一次位置和方向，比较连续两段位移。","From 4,550, record position and heading every 104 moves. Compare two successive displacements."],
    ["找一个方向重复、脚下颜色却不同的时刻对。方向重复能保证什么？","Find two instants with equal headings but different cell colors. What does a repeated heading guarantee?"],
    ["一段鼓点每小节平移一拍，怎样区分重复和移位重复？","A drum pattern shifts one beat per bar. How would you distinguish repetition from shifted repetition?"],
    ["画一幅短轨迹，标出平移向量和下轮必须检查的格子。","Draw a short trail. Mark its translation and the cells that must be checked next."]
  ]},
  inverse:{lab:"proof",steps:[
    ["蚂蚁最后向东走到 (1,0)，先退到哪里？","The ant just moved east to (1,0). Where should it step back first?"],
    ["用箭头和双色硬币正走一步，再按相反顺序恢复位置、颜色和朝向。","Use an arrow and a two-sided coin. Move once, then reverse the operations to restore position, color and heading."],
    ["若一律涂黑，找两种不同的起始颜色和朝向，使终态相同。","If the old square is always painted black, find two different color–heading starts with the same end state."],
    ["把加三再乘二的运算倒过来。能先减三吗？","Undo adding three and then doubling. Can you subtract three first?"],
    ["给同伴设计三步可逆操作，只发终态和规则让他倒推。","Design three reversible operations. Give a partner only the rule and final state to undo."]
  ]},
  all:{lab:"proof",steps:[
    ["要检查蚂蚁所有初始朝向与脚下颜色，共有多少种组合？","How many starting heading and cell color pairs must you check for the ant?"],
    ["每行一个朝向，每列一种颜色。逐格填写转向后的朝向。","Use one row per heading and one column per color. Fill in the next heading for every pair."],
    ["用表中一格反驳“黑格上转完总是朝南”。","Use one entry to refute the claim that the ant always faces south after turning on black."],
    ["换成三格二值邻域，列出“任意输入”必须包含的情况。","For three binary cells, list the cases covered by “every input”."],
    ["写一句有明确取值范围的全称判断，交给同伴逐项检查。","Write a claim about every member of a finite set. Ask a partner to check all cases."]
  ]},
  example:{lab:"ant",steps:[
    ["只看位置和朝向，能预言蚂蚁下一步吗？","Can you predict the next move from position and heading alone?"],
    ["从全白纸朝北起步，比较第 0、4 步的状态与随后的一步。","Start north on white. Compare states at steps 0 and 4 and the move following each."],
    ["找出冲突的两次预测，写清原说法漏掉的条件。","Identify the conflicting predictions and name the missing condition in the claim."],
    ["只看一排黑白格的黑格数，能推断相邻异色对数吗？","Can the number of black cells in a row determine how many adjacent pairs differ?"],
    ["制作一对输入，让同伴先按简化规则猜，再揭开隐藏条件。","Create paired inputs. Let a partner predict using a simpler rule before revealing the hidden condition."]
  ]},
  cases:{lab:"proof",steps:[
    ["验证连翻两次恢复原色，最少要从几种颜色开始？","How many starting colors do you need to check that two flips restore a cell?"],
    ["用双色硬币逐一记录初色、第一次翻色和第二次翻色。","Use a two-sided coin to record each start, first flip and second flip."],
    ["如果多出灰色且第一次操作把灰变黑，原来的两行表够吗？","Add a third color, gray, which turns black first. Are the old two rows sufficient?"],
    ["判断整数平方的奇偶性时，应按什么条件分组？","How would you group integers to test the parity of their squares?"],
    ["为四个朝向、两种颜色设计一张表，标出怎样检查无重无漏。","Make a table for four headings and two colors. Show how to detect omissions and duplicates."]
  ]},
  proof:{lab:"proof",steps:[
    ["白格朝西时，等式右侧写 north 还是 south？","On white facing west, should the right side be north or south?"],
    ["在证明游乐场逐项选出黑、白两种朝西转向，按定义化简等号两边。","Choose both west-facing turns in the proof lab. Reduce both sides of each equality by definition."],
    ["把白格结论换成另一个方向，指出哪一步无法化成相同的值。","Replace the white-cell conclusion with the other direction. Identify the mismatch after reduction."],
    ["用同样方法检查两次翻色，哪些情况仍需分别展开？","Apply the same method to two flips. Which cases must still be expanded separately?"],
    ["自写一条正确等式和一条只差一个方向的错误等式，让同伴审查。","Write two equations differing in one heading, one true and one false. Ask a partner to audit them."]
  ]},
  recursion:{lab:"sierpinski",steps:[
    ["从一个三角形开始，每层保留三个角，第 4 层会有多少个小三角形？","Starting from one triangle and keeping three corners each time, how many triangles will level 4 contain?"],
    ["把起点记为第 0 层，画到第 3 层，逐层核对个数。","Start at level 0, draw through level 3 and count after each replacement."],
    ["每层只替换左下角的一个三角形，个数还会逐层乘三吗？","Replace only one lower-left triangle per level. Does the count still triple?"],
    ["把三角形换成每端分两枝的树，标明初始条件和停止条件。","For a tree with two branches at each tip, specify the starting and stopping conditions."],
    ["设计一个保留两个角的递归图案，给同伴前两层和生成规则。","Design a recursive pattern retaining two corners. Give a partner the first two levels and the rule."]
  ]},
  induction:{lab:"sierpinski",steps:[
    ["杨辉三角的奇数图与左右异或图，只要某行相同，下一行一定相同吗？","If a Pascal parity row matches an XOR row, must their next rows match?"],
    ["对齐两个起点，画四行。列出左右输入的四种奇偶组合并核对输出。","Align the starts and draw four rows. Check all four parity pairs against the XOR outputs."],
    ["一边把越界值改为 1，另一边仍补 0。找出推理断开的地方。","Pad one boundary with 1 instead of 0. Where does the argument break?"],
    ["同样的递推式若初值不同，数列会始终相同吗？","Must sequences with the same recurrence agree when their initial values differ?"],
    ["写一份含起点、边界和递推步骤的证明，让同伴删掉一项再检验。","Write a proof with a base case, boundaries and a step. Ask a partner to remove one part and test it."]
  ]},
  parity:{lab:"maze",steps:[
    ["格线上只走上下左右，同色两点能恰好走七步到达吗？","With only horizontal and vertical moves, can seven moves connect two squares of the same checkerboard color?"],
    ["按 x+y 的奇偶给地图染色。任选一路，逐步记录颜色。","Color the map by the parity of x+y. Trace the color after each move on one path."],
    ["在纸上允许一步斜走，检查每步换色的说法。","Allow a diagonal step on paper. Test whether every step changes color."],
    ["换到规则 90，检查黑格位置 x 与行号的奇偶关系。","In Rule 90, compare the parity of each black cell’s position x with its row number."],
    ["自画一张奇偶性合适却走不通的地图，让同伴找出缺少的条件。","Design a blocked map where the parity check passes. Ask a partner what condition it misses."]
  ]},
  xor:{lab:"rules",steps:[
    ["规则 90 遇到 101，下一行中心会亮吗？","When Rule 90 reads 101, will the next center be on?"],
    ["保持左右输入不变，只改中间位。对四种左右组合都试一次。","Keep the two outer inputs fixed and flip the middle bit. Test all four outer pairs."],
    ["找一对输入，使“至少一边亮”和“恰好一边亮”给出不同结果。","Find inputs distinguishing “at least one side on” from “exactly one side on”."],
    ["把两数相加，只记奇偶。与异或表逐项核对。","Add two numbers and keep just the parity. Compare every case with the XOR table."],
    ["用两个开关设计一盏灯，拨动任意一个开关都会改变灯的状态。","Design a lamp controlled by two switches so toggling either changes the light."]
  ]},
  seed:{lab:"sierpinski",steps:[
    ["混沌游戏固定种子，改变前进比例，选中的顶点会变吗？","With a fixed seed, will changing the step fraction change the chosen vertices in the chaos game?"],
    ["固定种子 31415 和点数，对照 50% 与 65% 的落点图。","Keep seed 31415 and the point count fixed. Compare the plots at 50% and 65%."],
    ["固定比例换种子，检查整体轮廓相近时每一点是否也相同。","Keep the fraction fixed and change the seed. Does a similar outline imply identical points?"],
    ["在噪声砖图上，除了种子，还需告诉同伴哪个设置？","On a noise tile board, which setting besides the seed must a partner know?"],
    ["写一张复现实验的参数卡，故意漏掉一项，让同伴定位差异。","Make a replay card with one setting missing. Ask a partner to locate the discrepancy."]
  ]},
  sample:{lab:"sierpinski",steps:[
    ["混沌游戏画 32 个点后，空白处会一直空着吗？","After 32 chaos-game points, will every empty region stay empty?"],
    ["固定种子和 50% 比例，在同一区域对照 32 点与 2048 点。","Keep the seed and 50% fraction fixed. Compare the same region at 32 and 2,048 points."],
    ["区分后来被填到的空隙和仍空着的区域。还缺什么证据？","Separate gaps that later fill from those still empty. What evidence is missing?"],
    ["只检查地板角落四块砖，能推断整张图两种朝向的比例吗？","Can four corner tiles tell you the orientation ratio of the whole floor?"],
    ["给同伴一套抽样计划，写明样本量、重复次数和改口的条件。","Give a partner a sampling plan with size, repetitions and criteria for revising a claim."]
  ]},
  model:{lab:"universe",steps:[
    ["同一片场的透镜变了，数值也会随之变吗？","Will changing the lens on one field also change its values?"],
    ["暂停平面珊瑚，固定 B 和同一通道，切两种透镜，记录同格读数。","Pause planar coral. Keep B and the channel fixed, switch lenses and read the same cell twice."],
    ["保持透镜不变，改规则或前进一步。外观近似时读数也必然相同吗？","Keep the lens and step once or change a rule. Must similar images have equal readings?"],
    ["两幅黑白图黑格数相同。仅凭这个数能复原位置吗？","Two images have equal black counts. Can this number alone recover the positions?"],
    ["给一幅模拟图配一张说明卡，列出一个可检验结论和一个未测条件。","Caption a simulation with one testable claim and one condition still untested."]
  ]},
  uv:{lab:"texture",steps:[
    ["中心 u=0.5，放大四倍，左右边界落在哪里？","At u=0.5 and 4× zoom, where are the horizontal limits?"],
    ["固定中心，比较 1× 和 4× 覆盖的纹素宽度，换算成 u 跨度。","Keep the center fixed. Convert texel coverage at 1× and 4× into spans in u."],
    ["保持倍率，移动中心。相同跨度是否必然覆盖同一段木纹？","Move the center at fixed zoom. Must equal spans cover the same grain?"],
    ["把照片左上角定为原点，写出右下角在单位方框中的坐标。","Place a photo’s origin at its upper left. Give the lower-right coordinates in a unit square."],
    ["用中心与倍率描述局部窗口，让同伴框回原图。","Describe a crop by center and zoom for a partner to locate on the original."]
  ]},
  texel:{lab:"texture",steps:[
    ["原图宽 384，放大 16 倍后还横跨多少个纹素？","How many original texels span a 384-wide image at 16× zoom?"],
    ["对照原图覆盖宽高和显示窗口宽高，分别写出单位。","Compare source coverage with display dimensions and label each unit."],
    ["只放大显示，原图保存的数值个数会增加吗？用读数说明。","Does zooming add stored source values? Cite a reading."],
    ["把 8×8 马赛克铺满 32×32 屏幕，算每块占多少像素。","Fit an 8×8 mosaic to a 32×32 screen. Count the pixels per tile."],
    ["画一个能区分纹素边界和屏幕像素边界的放大示意图。","Draw a zoom diagram distinguishing texel edges from pixel edges."]
  ]},
  bilinear:{lab:"texture",steps:[
    ["灰度上排 20、60，下排 100、180，先横后纵取中点会得到多少？","For grays 20, 60 above 100, 180, what value will midpoint interpolation give at the center?"],
    ["纸上先横后纵、再先纵后横取中点。对照贴图放大方式。","Average midpoints across then down, then down then across. Compare with the texture zoom method."],
    ["保持四角，另画一个中间发亮的曲面。四角能唯一决定真实中心吗？","Keep the corners but draw a bright peak inside. Do corners determine the actual center?"],
    ["用四个测站的温度估算矩形中心的温度。","Estimate temperature at a rectangle’s center from four corner stations."],
    ["给两组不同四角灰度，要求插值中心相同。","Invent two different sets of corner grays with equal interpolated centers."]
  ]},
  sampling:{lab:"texture",steps:[
    ["窗口不变，倍率变为四倍，重算时样本间距怎样变？","With a fixed window at 4× zoom, how does recomputed sample spacing change?"],
    ["用 384 个横向样本和两次覆盖宽度，分别计算间距。","Use 384 horizontal samples and two coverage widths to calculate both spacings."],
    ["在纸上每隔两格采一次黑白交替条纹。改起点，读数还一样吗？","Sample alternating stripes every other cell on paper. Does shifting the start change the readings?"],
    ["隔一分钟测一次温度，哪些短时变化可能漏掉？","What brief changes could one-minute temperature sampling miss?"],
    ["画一对细纹，让稀疏采样读数相同，加密后能区分。","Draw two patterns that agree under sparse sampling but differ at finer spacing."]
  ]},
  channel:{lab:"texture",steps:[
    ["基础色最深处，高度也一定最低吗？","Must the darkest base-color patch also be the lowest?"],
    ["固定倍率和中心，依次查看基础色、高度和粗糙度，描述同一位置。","Keep zoom and center fixed. Describe one spot in base color, height and roughness."],
    ["给同一块平板画深浅条纹。颜色变化能单独说明起伏吗？","Paint dark and light stripes on a flat board. Does color alone establish relief?"],
    ["在多维场中分别选 U、V，为什么读数要带通道名？","In the field lab, select U and V. Why label each reading with its channel?"],
    ["为一块想象材料设计两张通道图，给每张配图例。","Design two channel maps for an imaginary material, each with a legend."]
  ]},
  normal:{lab:"texture",steps:[
    ["左右和上下分别等高，中心凸起时估算的法线会倾斜吗？","If opposite neighbors match, will a central peak tilt the estimated normal?"],
    ["对照高度图与法线图，在纸上标出左右、上下高度差。","Compare height and normal maps. Sketch both opposite-neighbor height differences."],
    ["画平顶和尖顶，保持四邻数值不变。只看中心法线能区分吗？","Draw a flat top and a spike with identical neighbors. Can the central normal distinguish them?"],
    ["将纸板倾斜，画出跟着旋转的垂直箭头。","Tilt a board and draw the perpendicular arrow rotating with it."],
    ["设计两个高度不同、坡向相同的小地形交给同伴。","Design two small terrains at different elevations with the same slope direction."]
  ]},
  rough:{lab:"texture",steps:[
    ["本图约定亮处更粗糙，灰度 51 和 204 哪处更粗糙？","If brighter means rougher, which is rougher at grays 51 and 204?"],
    ["固定区域，在粗糙度和基础色之间切换，比较亮区位置。","Switch between roughness and base color in one area. Compare bright regions."],
    ["给相同灰度图反过来标图例，原排序还成立吗？","Reverse the legend on the same grayscale map. Does the ordering survive?"],
    ["比较同色的光面纸和磨砂纸，还需记录什么表面信息？","Compare glossy and matte paper of the same color. What surface information is missing?"],
    ["画出颜色相同而粗糙度分区不同的两块材料。","Draw two materials with identical color and different roughness regions."]
  ]},
  mae:{lab:"texture",steps:[
    ["两处误差为 −8 和 8，平均绝对误差会是零吗？","For differences of −8 and 8, will mean absolute error be zero?"],
    ["先比较带符号平均和绝对值平均，再读木纹放大前后的平均绝对差。","Compare signed and absolute means. Read the wood texture’s mean absolute difference before and after zooming."],
    ["对照误差组 (0,12) 和 (6,6)。平均相同能保证最大误差相同吗？","Compare error pairs (0,12) and (6,6). Must matching means imply matching maxima?"],
    ["比较两天的气温预报和实测，按同一方法计算误差。","Calculate the error for two days of temperature forecasts and observations in the same way."],
    ["造两张平均绝对差相同、误差位置不同的四格图。","Create two four-cell error maps with equal MAE but different error locations."]
  ]},
  experiment:{lab:"texture",steps:[
    ["放大倍率更高，贴图与重算的平均差一定更大吗？","Does higher zoom always increase the mean gap between texture and recomputation?"],
    ["固定基础色、中心和种子，记下 16× 与 64× 的差值。","Fix base color, center and seed. Record differences at 16× and 64×."],
    ["仅换成种子 5844，重复两次读数。哪条判断要修订？","Change only the seed to 5844. Repeat both readings. Which claim needs revision?"],
    ["研究噪声尺度时，列出必须保持不变的两个条件。","When testing noise scale, list two conditions to hold fixed."],
    ["做一张只允许一个条件变化的实验单，写明对照组。","Make a one-variable experiment sheet and identify the control."]
  ]},
  tiling:{lab:"noise",steps:[
    ["两行三列砖只算共边，会有几对邻居？","How many edge-sharing pairs are in two rows of three tiles?"],
    ["先标横向再标纵向相邻对，按同一方法检查 12 列 10 行。","Mark horizontal then vertical pairs. Repeat for 12 columns and 10 rows."],
    ["对角接触也算相邻时，原方法会漏掉哪些砖对？","If corner contact counts too, which pairs does the original count miss?"],
    ["把砖换成座位，列出最角落学生的邻座。","Replace tiles with seats and list the neighbors of a corner student."],
    ["用同样六块砖排成两种矩形，比较共有边数。","Arrange six tiles into two different rectangles and compare shared edges."]
  ]},
  noise:{lab:"noise",steps:[
    ["噪声尺度越大，异向边就越少吗？","Does a larger noise scale always reduce unlike edges?"],
    ["固定种子 6，依次试尺度 4、5、6，记录噪声盘的异向边数。","At seed 6 try scales 4, 5 and 6. Record unlike edges on the noise board."],
    ["找出与预测方向相反的一对相邻尺度，标出一处局部变化。","Find consecutive scales that challenge a decreasing trend. Mark one local change."],
    ["把方砖换成地形高度，怎样判断相邻点变化是否剧烈？","For terrain heights, how would you measure local changes between neighbors?"],
    ["设计一组尺度与种子对照，分开检验两者的影响。","Plan comparisons that isolate scale and seed effects."]
  ]},
  correlation:{lab:"noise",steps:[
    ["两种砖数量相同，两盘的异向边数也相同吗？","If tile counts match, must both boards have equal numbers of unlike edges?"],
    ["标出异向边，分别比较横向与纵向的相邻对。","Mark unlike edges and compare pairs across rows and down columns separately."],
    ["试种子 6、尺度 1。只看总数会忽略什么方向差异？","Try seed 6 and scale 1. What directional difference can a total conceal?"],
    ["一排座位上两种颜色各半，如何衡量同色聚集程度？","In a row with equal color counts, how could you measure clustering?"],
    ["设计两幅横纵统计互换、异向总数相同的方阵。","Design two square grids with swapped directional counts and equal mismatch totals."]
  ]},
  expectation:{lab:"noise",steps:[
    ["两种砖各 60 块，随机取走一块，下一块与它异向的概率是多少？","With 60 tiles of each orientation, remove one randomly. What is the chance the next differs?"],
    ["用剩余砖数计算，再乘 218 条共边。与多种子洗牌均值对照。","Compute from the remaining tiles, multiply by 218 shared edges and compare with a multi-seed shuffle mean."],
    ["能找到一次洗牌与期望值完全相同吗？先检查边数能取哪些值。","Can a single shuffle equal the exact expectation? Check the possible edge counts."],
    ["把砖换成两红两蓝的四张卡，两张连续抽取时如何计算？","Repeat the calculation for consecutive draws from two red and two blue cards."],
    ["设计一份实验记录，分列单次、批次均值与理论期望。","Design a log separating a single run, a batch mean and the expected value."]
  ]},
  space:{lab:"timber",steps:[
    ["零偏移，切面从 0° 转到 60°。片内 (0,24) 的空间位置会变吗？","At zero offset, does slice point (0,24) move in space when tilted from 0° to 60°?"],
    ["固定片内坐标，分别记录两次 x、y、z 的读数。","Hold the slice coordinates fixed. Record x, y and z for both tilts."],
    ["在零偏移时改取原点，检查“每个点都随转角移动”。","Try the origin at zero offset. Test the claim that every point moves as the angle changes."],
    ["在一扇门上标出轴上和把手处的点，观察开门时的轨迹。","Mark a hinge point and the handle on a door. Trace them as the door opens."],
    ["给一张切面草图标上局部轴和空间轴，让同伴还原姿态。","Label local and spatial axes on a slice sketch so a partner can recover its orientation."]
  ]},
  field3d:{lab:"timber",steps:[
    ["直心沿 z 轴，只改 z 会改变点到轴线的距离吗？","With a straight pith on the z-axis, does changing only z change the distance to it?"],
    ["比较 (6,8,0) 和 (6,8,12) 的半径，再对照直心木纵切图。","Compare the radii at (6,8,0) and (6,8,12). Check a longitudinal slice with straight pith."],
    ["若髓心随高度偏移，原来的结论还需要什么条件？","If the pith shifts with height, which condition would the claim need?"],
    ["温度场中两点等温就一定在同一位置吗？","Do two equal temperatures identify the same point in a room?"],
    ["写一条随高度变化的半径计算规则，给出两处可复核的读数。","Invent a height-dependent radius rule. Give two readings a partner can check."]
  ]},
  section3d:{lab:"timber",steps:[
    ["把同轴圆筒从横切转为沿轴纵切，圆环会变成什么？","What becomes of a circular ring when the cut turns from transverse to axial?"],
    ["直心、零偏移，画出 0°、60°、90° 三个切面的同一条边界。","With straight pith and zero offset, trace one band boundary at 0°, 60° and 90°."],
    ["让纵切面离轴超过某圆筒的半径，还会切到这层吗？","Move the longitudinal cut farther from the axis than a cylinder’s radius. Does it still meet it?"],
    ["比较同一个正方体的水平切面和斜切面。","Compare a horizontal and an oblique slice through one cube."],
    ["画两种不同立体，使一次切割得到相同的圆，并安排第二刀区分。","Sketch two solids with the same circular section and plan a second cut to distinguish them."]
  ]},
  projection:{lab:"timber",steps:[
    ["零偏移，v=24 mm。角度变大时，y 方向投影怎样变？","At zero offset with v=24 mm, what happens to the y projection as tilt increases from 0° to 90°?"],
    ["在 0°、60°、90° 下记录 y，将读数与 24 乘角度余弦核对。","Record y at 0°, 60° and 90°. Check against 24 times the cosine of the tilt."],
    ["转到 90°，两个不同 v 能否有相同 y？还能用哪个坐标区分？","At 90°, can two different v values share y? Which other coordinate distinguishes them?"],
    ["画出一根竖杆和一根斜杆在水平面上的正投影。","Sketch the orthogonal projections of a vertical and a slanted rod onto a horizontal plane."],
    ["设计两根长度不同但投影等长的线段，说明投影方向。","Design two unequal segments with equal projected length. Specify the projection direction."]
  ]},
  band:{lab:"timber",steps:[
    ["带宽 5 mm，半径恰好 10 mm 时应归到哪一带？","With 5 mm bands, which band contains a point at exactly 10 mm?"],
    ["直心横切，按规则给 9.9、10、10.1 mm 编号，并核对边界归属。","For a straight-pith cross section, label 9.9, 10 and 10.1 mm and check the boundary convention."],
    ["找两个半径更接近却分属两带的点，再找两个相距更远却同带的点。","Find two close radii in different bands, then two farther apart in one band."],
    ["把测量值按每十分一组分档，恰好 80 分放在哪组？","Group scores in intervals of ten. Where would exactly 80 go?"],
    ["写一条从第 1 带起算、在分界处也无歧义的编号规则。","Write an unambiguous band rule starting at 1, including all boundaries."]
  ]},
  polygon:{lab:"polyhedra",steps:[
    ["从正五边形一个顶点向其他顶点连对角线，会分成几个三角形？","How many triangles do diagonals from one vertex split a regular pentagon into?"],
    ["转动正十二面体，在纸上临摹一个面，分割并计算内角。","Rotate a dodecahedron. Copy one face, triangulate it and calculate an interior angle."],
    ["把五边形拉成不规则凸五边形。角和与单角哪些保持不变？","Distort it into an irregular convex pentagon. Which stays fixed, the sum or each angle?"],
    ["对一块正六边形地砖重复分割，能在一点平铺几块？","Repeat for a regular hexagonal tile. How many fit around a point?"],
    ["画一个能用三角形分割核算内角和的新凸多边形。","Draw another convex polygon and verify its angle sum by triangulating it."]
  ]},
  polyhedron:{lab:"polyhedra",steps:[
    ["两座同底正四棱锥沿底面粘合，外面会留下几个面？","Join two matching square pyramids base to base. How many faces remain outside?"],
    ["旋转正八面体，从上下两端分别数面，检查是否重数。","Rotate the octahedron. Count faces from both tips and check for duplicates."],
    ["把内部贴合的底面也算上会出现什么错误？","What goes wrong if you count the joined bases as exterior faces?"],
    ["把两个正方体沿整面合并，先约定共面的小面是否合并。","Join two cubes face to face. Decide whether coplanar patches count as one face."],
    ["画一张立体草图，用虚线标出背后仍需计数的棱。","Sketch a solid and mark hidden edges that must still be counted."]
  ]},
  incidence:{lab:"polyhedra",steps:[
    ["20 个三角形面逐面数边，每条棱被数了几次？","When counting sides of 20 triangular faces, how often does each edge appear?"],
    ["选正二十面体，从面推算棱数，再用顶点处相接的棱数核查。","For an icosahedron derive the edge count from faces, then check using edges at each vertex."],
    ["在纸上去掉一个面。新边界上的棱还能照样除以二吗？","Remove a face on paper. Can you still halve the face-side count at the exposed boundary?"],
    ["每人写下握手次数，汇总后如何求实际握手数？","Everyone records their handshakes. How do you recover the number of handshakes from the total?"],
    ["设计两个互相独立的计数过程，让同伴用其中一个找出漏数。","Design two independent counts so a partner can detect an omission."]
  ]},
  symmetry:{lab:"polyhedra",steps:[
    ["正方体绕体对角线转 120°，轴端点的三条棱会怎样换位？","Turn a cube 120° about a body diagonal. How do the three edges at one end move?"],
    ["给三条棱编号，借助模型画出转动前后的位置对应。","Number the three edges. Use the model to sketch the before-and-after correspondence."],
    ["只在一个面上画点。几何外形重合时标记也重合吗？","Mark just one face. Does its mark return whenever the shape matches?"],
    ["在正方形纸片上标一个角，比较转 90° 与 180° 的结果。","Mark a square’s corner and compare 90° and 180° turns."],
    ["给正方体设计一种着色，保留一种旋转对称并破坏另一种。","Color a cube to keep one rotational symmetry and break another."]
  ]},
  euler:{lab:"polyhedra",steps:[
    ["正八面体有 6 顶点、8 面。若 V−E+F=2，棱数是多少？","An octahedron has 6 vertices and 8 faces. If V−E+F=2, how many edges are there?"],
    ["转动模型核对棱数，再计算正十二面体的 V−E+F。","Rotate the model to check the edge count. Then evaluate V−E+F for the dodecahedron."],
    ["纸上移去正方体一个面，保留棱和顶点。原等式还成立吗？","Remove one cube face on paper while keeping all edges and vertices. Does the equation survive?"],
    ["把球面三角网的一面分成三面，记录 V、E、F 分别增加多少。","Split one triangular face of a spherical mesh into three. Track changes in V, E and F."],
    ["出一道漏记一个计数的立体谜题，再给一条独立核对线索。","Write a solid puzzle with one missing count and an independent clue for checking it."]
  ]},
  dual:{lab:"polyhedra",steps:[
    ["正十二面体每个面心变成一点，新立体有几个顶点？","Place one vertex at each dodecahedron face center. How many new vertices are there?"],
    ["叠合对偶体，比较两组顶点、棱、面数及对应关系。","Overlay the dual. Compare both sets of vertex, edge and face counts and their correspondence."],
    ["换成正四面体，检查“对偶体的顶点数总会改变”。","Try a tetrahedron. Test the claim that taking the dual always changes the vertex count."],
    ["把相邻行政区的中心连接，地图上的共边如何变成连线？","Connect centers of neighboring regions. How does a shared border become a graph edge?"],
    ["制作一对立体身份卡，遮住体名，请同伴按面与点的关系配对。","Make two anonymous solid cards for a partner to match by face–vertex correspondence."]
  ]},
  deficit:{lab:"polyhedra",steps:[
    ["四个 60° 角围一个顶点，离一周还差多少？","Four 60° angles meet at a vertex. How far are they from a full turn?"],
    ["对照正八面体与正方体，分别算单点角亏和全部顶点之和。","Compare an octahedron and a cube. Calculate each local defect and its total."],
    ["把六个等边三角形围成一圈，这个点还能形成严格凸角吗？","Arrange six equilateral triangles around a point. Can it form a strictly convex corner?"],
    ["观察平铺地砖的内部交点，比较它与立体顶点的角亏。","Compare the angle defect at an interior tile junction with a corner of a solid."],
    ["剪几张同样的正多边形，设计能围成立体一角的组合并说明理由。","Cut identical regular polygons. Design a set that can form a corner and justify it."]
  ]},
  goldenRatio:{lab:"golden",steps:[
    ["短杆长 1，中杆长 r，长杆长 r²，哪条等式能让一短一中等于一长？","Given lengths 1, r and r², what equation makes short plus medium match long?"],
    ["选理想长度，比一短一中和一长，再将两串数量都加倍。","Choose ideal lengths. Compare short plus medium with long, then double both builds."],
    ["在纸上改用 1、2、4 三档，仍是固定倍率，原等长关系还成立吗？","Try lengths 1, 2 and 4 on paper. Does a constant ratio alone preserve the tie?"],
    ["把三档理想杆长写成数列，若第四项也按同一倍率增长，它能由哪两项相加得到？","Extend the three lengths as a sequence. Which two terms should you add to obtain a fourth?"],
    ["给同伴两串不靠调换次序的等长拼法，要求用代数核对。","Give a partner two equal builds with different counts and request an algebraic check."]
  ]},
  scaling:{lab:"polyhedra",steps:[
    ["正方体的棱长加倍，表面积和体积各会变几倍？","Double a cube’s edge. By what factors do area and volume change?"],
    ["记录两种棱长下的面积和体积，分别计算比值。","Record area and volume for both edge lengths and calculate the ratios."],
    ["画面会自动适配。屏幕上看起来大小相同，读数是否相同？","The drawing fits its frame. Do equal apparent sizes imply equal measurements?"],
    ["把正方形照片边长放大三倍，需要几倍面积的相纸？","Triple a square photo’s side. By what factor does its area grow?"],
    ["给同伴一张隐去棱长的表，让他从体积比反推缩放比。","Hide edge lengths in a table. Have a partner infer the scale from volume ratios."]
  ]},
  tolerance:{lab:"golden",steps:[
    ["两串相差 0.2 mm，同向重复三组后还在 0.3 mm 容差内吗？","Two builds differ by 0.2 mm. Are three aligned repeats within a 0.3 mm tolerance?"],
    ["在实验中比较两串长度差，纸上只改容差，记下判定。","Compare two lengths in the lab. Change only the tolerance on paper and record each decision."],
    ["构造首尾误差相互抵消的两段，合格总长能保证每段都合格吗？","Create two segments with canceling errors. Does a passing total ensure both pieces pass?"],
    ["给两次温度读数约定允许差值，讨论单位和边界。","Set an allowed difference between temperature readings. Specify units and the boundary case."],
    ["画一条含等号的验收数轴，给出界内、界上、界外各一例。","Draw an acceptance interval with inclusive endpoints. Give inside, boundary and outside examples."]
  ]},
  dihedral:{lab:"polyhedra",steps:[
    ["把正方体棱长加倍，沿同一条棱的二面角会变吗？","If a cube’s edge doubles, does the dihedral angle along it change?"],
    ["观察正方体，纸上画垂直于同一棱的截面，比较两次截线的夹角。","Inspect a cube. Draw perpendicular cuts through one edge at both scales and compare the angles."],
    ["斜着切也能直接读出二面角吗？用折纸改变切线方向再查。","Can an oblique cut always reveal the dihedral angle? Test other directions on folded paper."],
    ["测书本张开的角度时，量角器所在平面应与书脊成什么关系？","When measuring an open book, how should the protractor plane meet the spine?"],
    ["为同伴画出一条棱、一个正确量角平面和一个容易误读的平面。","Draw an edge, a valid measuring plane and a misleading plane for a partner."]
  ]},
  volume:{lab:"polyhedra",steps:[
    ["把正方体中心连到各面，一个棱锥占整个体积的几分之几？","Join a cube’s center to all faces. What fraction of the volume is one pyramid?"],
    ["取棱长 2，算单个棱锥的底面积与高，再用六个棱锥的总体积核对模型。","Use edge 2. Compute one pyramid’s base area and height. Check the sum of six against the model."],
    ["把内部点移离中心，六个棱锥还等体积吗？总量呢？","Move the interior point off center. Do the six volumes stay equal? What about their sum?"],
    ["只把长方体的高度加倍，体积怎样变？与整体放大比较。","Double only a box’s height. Compare its volume change with scaling every dimension."],
    ["用两种切分方案计算同一个盒子的体积，交换核查。","Compute one box’s volume using two different partitions. Exchange your work for review."]
  ]}
};
