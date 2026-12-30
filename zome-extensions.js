"use strict";

const zomeExtensions = [
  [
    [8,"把正方形的一个角抬高，标出不再共面的四点。","Lift one corner of a square and label the four noncoplanar points."],
    [8,"平移三角形作斜棱柱，圈出仍平行的三组棱。","Translate a triangle into an oblique prism. Mark three pairs of parallel edges."],
    [8,"用平行于底面的纸片截棱锥，画出两种高度的截面。","Sketch two sections of a pyramid parallel to its base at different heights."],
    [8,"以菱形两条对角线交点为足点，判断四条侧棱是否等长。","Place an apex over a rhombus center. Test whether all four lateral edges match."],
    [8,"在凹五边形上标反角，尝试画出一个不交叉的三角侧面带。","Mark a reflex corner of a concave pentagon. Try drawing a band of triangles without crossings."]
  ],
  [
    [13,"保持连接关系，移动正二十面体一个顶点。列出发生变化的面。","Nudge one icosahedral vertex without changing incidence. List the affected faces."],
    [13,"把十二面体沿一轴拉长，区分拓扑量与度量。","Stretch a dodecahedron along one axis. Sort unchanged counts from changed measures."],
    [13,"给一个五边形面加锥顶，计算顶点、棱和面的净增量。","Cap one pentagonal face and tabulate the net changes in V, E and F."],
    [13,"把小锥顶向内翻，画出外观变化且计数相同的一对图。","Invert a shallow cap. Draw two silhouettes with the same incidence counts."],
    [13,"设三十个菱形组成闭合壳，按每棱两面计算棱数。","A closed shell has thirty rhombi. Use two faces per edge to find the edge count."],
    [13,"在同一个菱形面上交换两条对角线的颜色，描述邻面如何接色。","Swap the diagonal colors on a rhombus and explain a matching rule for adjacent faces."]
  ],
  [
    [23,"在正八面体上下各截一次，画一对相似截面并量边长比。","Slice an octahedron above and below its equator. Compare the side lengths."],
    [23,"把一个偏斜四面体的四个面画成展开图，配对重合的边。","Net an irregular tetrahedron. Pair edges that meet on folding."],
    [23,"让正八面体的上顶点偏离中心，数一数还保留几组相等的棱。","Offset the top of an octahedron and group its edges by length."],
    [23,"取三条不共面的向量生成平行六面体，列出八个顶点。","Use three independent vectors to generate and list eight parallelepiped vertices."],
    [23,"给四面体各点编号，画出六对相连顶点的邻接表。","Label a tetrahedron and record its six adjacent pairs."],
    [23,"在三分之一处截去立方体各角，检查新八边形的边是否相等。","Cut each cube corner at one third of its edges. Are the octagon sides equal?"],
    [23,"从立方体的六条棱走出非平面闭路，写出顶点序列。","Trace a nonplanar six-edge loop on a cube. Give the vertex sequence."]
  ],
  [
    [28,"按平行方向给立方体棱着色，比较分组计数和逐条计数。","Color cube edges by direction. Compare counting groups with counting one at a time."],
    [28,"五个三岔接头能否恰好两两连完所有端口？用奇偶性说明。","Can five three-way hubs have every port paired? Give a parity argument."],
    [28,"一次聚会六人各握手三次，画一张满足条件的图。","Draw a graph where each of six guests shakes three hands."],
    [28,"让一条线代表两根首尾相连的杆，分别统计图中边和实物杆。","Use two linked rods for every drawn edge. Tally rods and graph edges separately."]
  ],
  [
    [35,"把三个相邻面涂成不同色，检查立方体还剩哪些镜面。","Color three adjacent cube faces differently. Test which mirrors survive."],
    [35,"沿立方体体对角线观察，给轮廓六个角按深度分组。","View a cube along a body diagonal. Group its six outline corners by depth."],
    [35,"用两个八棱锥共底拼合，验证旋转一格会配回全部面。","Join two octagonal pyramids base to base. Test a one-step rotation."],
    [35,"在正四面体两条对棱上分别做记号，找保留记号的转动。","Mark opposite tetrahedral edges differently. Find a rotation preserving both marks."],
    [36,"用同样四个梯形围成一圈，检查镜像能否仅靠旋转重合。","Arrange four congruent trapezoids in a ring. Can a rotation match its reflection?"]
  ],
  [
    [43,"把三角形画在纸上，说明计入外部区域后欧拉计数如何变化。","Draw a triangle. Compare Euler counts with and without the outside region."],
    [43,"从立方体只截一个角，记录三项计数的增量。","Cut one corner off a cube and record the three count changes."],
    [43,"分别画一个五棱柱和六棱锥，比较同面数下的顶点数。","Draw a pentagonal prism and a hexagonal pyramid. Compare V at the same F."],
    [43,"闭合凸多面体能有七条棱吗？用最小顶点度数和最小面边数设界。","Could a convex solid have seven edges? Bound vertex degrees and face sizes."],
    [43,"把五种正多面体按欧拉示性数分组，解释这个量遗漏了什么。","Group the five regular solids by Euler characteristic. What does it miss?"],
    [44,"给一张闭合网格挖去两个不相邻的面，核算剩余面片的计数。","Remove two disjoint face interiors from a closed mesh. Audit the remaining cells."]
  ],
  [
    [53,"给长宽为 13 和 8 的矩形去掉一个正方形，比较前后长宽比。","Remove a square from a 13 by 8 rectangle and compare aspect ratios."],
    [53,"画一个正五角星，量三组长短线段，报告比值的离散程度。","Measure three long-short pairs on a regular pentagram. Report the spread of ratios."],
    [53,"从长杆减去中杆的理想球心距，预测短杆并用实测复核。","Subtract medium from long ideal center spacing. Check the predicted short length by measurement."],
    [53,"用连续两项之和递推到 34，比较相邻比值围绕 φ 的变化。","Generate Fibonacci numbers to 34. Track successive ratios around φ."],
    [53,"改用 2 和 7 起步，再算六项。比较收敛趋势与起始差异。","Start at 2 and 7. Generate six more sums and compare how the ratios settle."]
  ],
  [
    [60,"剪一张凹多边形纸样，用平移复制四份并标出接缝。","Cut a concave tile. Translate it four times and mark the seams."],
    [60,"把一个方形切去一角，检查能否用副本的旋转填补缺口。","Clip one square corner. Test whether rotated copies can fill the gap."],
    [60,"把正三角形和正六边形围在同一点，找两组角度和为整圈的配方。","Combine equilateral triangles and regular hexagons at a point in two ways totaling a full turn."],
    [60,"用正五边形拼满一点，算出最后剩下的角度并画出补片。","Fit as many regular pentagons as possible at one point. Draw a filler for the gap."],
    [61,"从正方形左边切下一段移到右边，画出两行无缝轮廓。","Move a cutout from a square’s left edge to the right. Trace two interlocking rows."],
    [61,"围绕一点依次旋转并放大纸片，记录三个对应顶点的半径比。","Rotate and enlarge a tile about one point. Record the radial ratios of three matching vertices."]
  ],
  [
    [69,"在三角格网中连接共边三角形的中心，描出两个相邻新面。","Join centers of edge-adjacent triangles on a triangular grid. Trace two new faces."],
    [69,"若一个壳有三十个四边形面，预测其对偶的顶点与棱数。","Predict dual vertices and edges for a closed shell with thirty quadrilateral faces."],
    [69,"把两等腰三角形沿共底拼成风筝。固定两顶角的位置和共底中点，只把共底加长。两个重心能唯一确定风筝吗？","Join two isosceles triangles along their common base to make a kite. Lengthen the base while fixing its midpoint and both apex positions. Do the two centroids determine the kite?"],
    [69,"标出三棱柱五个面心，按共边关系连线并画下轮廓。","Mark the five face centers of a triangular prism. Connect adjacent faces and sketch the outline."],
    [69,"把三条互相垂直的大圆画在球上，交换区域和交点的角色。","Sketch three mutually perpendicular great circles. Swap regions and intersections."]
  ],
  [
    [78,"把四个正三角形绕一点摊平，算角亏，再换成七个。","Arrange four equilateral sectors at a point. Compute the deficit, then try seven."],
    [78,"由两个正六边形和一个正五边形构成的角，算出局部角亏。","Calculate the local deficit at a meeting of two regular hexagons and a regular pentagon."],
    [78,"比较 3、4、6 边正多边形各一片的角和与整圈。","Compare the angle sum of one regular triangle, square and hexagon with a full turn."],
    [78,"沿一条棱增加一个共线顶点，检查它对总角亏的贡献。","Insert a collinear vertex on an edge. Determine its contribution to total deficit."],
    [78,"设每个顶点角亏 12°，用球面型总量估算所需顶点数。","Assume a 12° deficit everywhere on a polyhedral sphere. Predict the vertex count."]
  ],
  [
    [83,"在立方体一面添屋脊，用两种颜色区分原顶点和新增顶点。","Add a ridge to one cube face. Distinguish old vertices from new ones in two colors."],
    [83,"把两个同心纸方框错转 45°，描出交集，再猜空间版本。","Rotate two concentric square frames 45° apart. Trace the overlap and predict a spatial analogue."],
    [83,"五个内接立方体共用十二面体的二十个顶点，求平均每点被用几次。","Five inscribed cubes use twenty dodecahedral vertices. Find the average uses per vertex."],
    [83,"给十二个菱形面标对角线，追踪一条贯穿相对面的轴。","Draw diagonals on twelve rhombic faces. Track an axis through opposite faces."],
    [84,"在立方体上连相邻面心，量所得正八面体的棱和原棱之比。","Join adjacent face centers of a cube. Measure the new edge relative to the old."],
    [84,"将五棱锥顶点压入底面另一侧，标记何时发生退化。","Move a pentagonal apex through its base. Mark the degenerate instant."],
    [85,"给五个等大的四面体分别上色，统计总顶点次数与不同位置数。","Color five congruent tetrahedra separately. Compare vertex occurrences and distinct positions."],
    [85,"把内接四面体绕各自中心缩小一半，记录不变的角。","Shrink inscribed tetrahedra about their centers by half. Record unchanged angles."]
  ],
  [
    [97,"把同样的正多边形拼在平面和凸角上，比较允许的角和。","Compare allowable angle sums for the same regular tiles in a plane and at a convex corner."],
    [97,"由顶点周围的面数推算一个半正多面体的对偶面形。","Predict how many sides a dual face has from one semiregular vertex."],
    [97,"连接四面体各棱中点，数出内部凸包的三角面。","Join tetrahedron edge midpoints and count triangular faces on their hull."],
    [97,"把正方体六个面沿法向等距推开，给新空隙按形状分类。","Slide six cube faces outward along their normals. Classify the gaps."],
    [97,"画两种具有相同面数的拼接，查相邻关系能否区分它们。","Sketch two assemblies with equal face counts. Test whether adjacency separates them."],
    [98,"给一个三角形的三角按顺时针标色，比较镜像与原像的循环顺序。","Color the three corners of a triangle clockwise. Compare cyclic order in a mirror."],
    [98,"检查正方形与正三角形交替围一点时的局部角亏。","Compute the deficit of two squares alternating with two equilateral triangles at one vertex."],
    [98,"先截角再作对偶，另画先作对偶再截角的结果，比较计数。","Compare counts for truncating then dualizing a cube and doing these in reverse."]
  ],
  [
    [108,"选两种长度作直角边，用勾股定理检验候选斜杆。","Use two leg lengths and test a candidate hypotenuse by the Pythagorean theorem."],
    [108,"用三条实测中心距写出求夹角的余弦式。","Use three measured center distances to derive a cosine formula for one angle."],
    [108,"给同一夹角标出正切与余切各自对应的边。","Mark the sides used for tangent and cotangent of one angle."],
    [108,"用两张硬纸片模拟二面角，在垂直公共棱的平面取角。","Hinge two cards. Measure the angle in a plane perpendicular to the hinge."],
    [108,"把两组杆的方向画成单位向量，用点积比较夹角。","Draw unit directions for two pairs of rods. Compare angles by dot products."],
    [108,"把一个方向反转，推导新旧夹角之和，并用量角器复核。","Reverse one direction. Predict the sum of old and new angles and measure it."]
  ],
  [
    [116,"从两条对角线长反求菱形边长，用纸折出直角。","Recover a rhombus side from its diagonal lengths. Fold to check the right angle."],
    [116,"画出三组平行棱，比较斜方六面体和立方体的共同结构。","Draw three families of parallel edges. Compare a rhombohedron with a cube."],
    [116,"从原点画三个等长且线性无关的向量。各取零次或一次，标出八个向量和。","Choose three linearly independent vectors of equal length from the origin. Plot all eight sums using each vector zero or one time."],
    [116,"在平面中求三条线段的闵可夫斯基和，描出凸包轮廓。","Take the planar Minkowski sum of three segments. Trace its convex hull."],
    [116,"新增一根不平行的生成向量，记录带数与面数如何改变。","Add a generator in a fresh direction. Track changes in zones and faces."],
    [116,"从中心每隔 60° 画一条射线，合并反向对后再计数。","Draw rays at 60° steps. Count directions after pairing opposites."],
    [117,"把一圈平行带的中线连起来，检查折线是否共面。","Join midpoints around a zone and test whether the closed path is planar."],
    [117,"把三条生成向量同时反向，比较凸包在中心反演前后的位置。","Reverse three generating vectors. Compare the hulls by central inversion."],
    [117,"只反向一根生成向量，用一幅平移图解释两组顶点的关系。","Reverse one generator. Explain the two vertex sets by a translation."],
    [117,"假设 31 个方向中任意三个线性无关，按方向对估算面数并说明前提。","Assume any three of 31 directions are independent. Predict faces by pairs and state the assumption."]
  ],
  [
    [122,"把正多边形分成等腰三角形，用边心距和周长写面积。","Divide a regular polygon into isosceles triangles. Derive area from apothem and perimeter."],
    [122,"把两个同底等高的菱形剪拼为矩形，比较面积。","Rearrange two rhombi of equal base and height into rectangles. Compare areas."],
    [122,"在同一圆内接正六边形和正十二边形，比较与圆的面积差。","Inscribe a regular hexagon and dodecagon in one circle. Compare the uncovered areas."]
  ],
  [
    [132,"用三张不同斜度的平行四边形草图说明什么条件允许平移铺满。","Sketch parallelograms with three slants and explain a translation tiling."],
    [132,"把同棱长的正四面体与正八面体沿一整面外接。先数外露三角面片，再把相邻且共面的面片合并，重数外表面。","Join a regular tetrahedron and a regular octahedron of equal edge length along one whole face, on opposite sides of it. Count exposed triangles, then merge adjacent coplanar ones and recount the faces."],
    [132,"从三阶立方块堆去掉一个凹口，检查配对的补块能否复原。","Cut a notch in a three-by-three-by-three pile. Design a matching fill."],
    [132,"给一个混合面模型列面型清单，用邻面边数验证配对。","Inventory a mixed-face model. Audit pairing by adding face side counts."],
    [132,"比较两种半正多面体的二面角组合能否绕一条棱闭合。","Test dihedral angles from two semiregular solids for closure around one edge."],
    [133,"把四个近邻放在正四面体四角，画中心点到近邻的连线。","Place four neighbors at tetrahedral corners. Draw bonds from the center."],
    [133,"估算正四面体绕公共棱排五个时还差多少角度。","Estimate the angular gap left by five regular tetrahedra around one edge."],
    [133,"用八个小方块设计两种连通形体，比较外露面数。","Build two connected arrangements of eight cubes. Compare exposed squares."],
    [133,"画上下两层错开的方格网，列出一个内部点的最近邻。","Offset one square grid above another. Specify spacing and list nearest neighbors."],
    [133,"在相邻方块中交替画体对角线，标出端点衔接处与断点。","Alternate body diagonals across adjacent cubes. Mark joins and breaks."]
  ],
  [
    [138,"把边长写成 a+bφ，化简它的平方并核对数值。","Square a+bφ and reduce it to two terms. Verify numerically."],
    [138,"保持上下底形状与高度，改变其中一个底面的转角，说明还需什么信息才能求体积。","Twist one base while preserving height. What else must be specified to know volume?"],
    [138,"把正方体中心连到六个面，算出每个小锥体积占比。","Join a cube center to its six faces. Find each pyramid’s share of the volume."]
  ],
  [
    [147,"仅在纸上为穹顶画三种支点布局，比较平面对称性。","Draw three support patterns for a paper dome. Compare planar symmetries."],
    [147,"给十二面体草图加一圈同向连杆，标出新增面的类型。","Extend a dodecahedral sketch by one zone and classify new faces."],
    [147,"给三角形与五边形交替的穹顶局部编排编号，统计共用边。","Number a dome patch of alternating triangles and pentagons. Count shared edges."],
    [147,"用硬纸画三角形和正方形组成的穹顶片，检查边界是否成环。","Draw a triangular and square dome patch on card. Check its boundary cycles."]
  ],
  [
    [156,"把点 (1,2,3) 绕 z 轴转 90°，核算到原点的距离。","Turn (1,2,3) by 90° about z. Check the distance from the origin."],
    [156,"交换两次绕不同坐标轴转动的顺序，找一个结果不同的点。","Reverse the order of rotations about two axes. Find a point that moves differently."],
    [156,"把若干矩形按平面法向分类，用叉积识别平行的组。","Sort rectangles by plane normals. Use cross products to identify parallel groups."],
    [156,"画出三个两两垂直且共中心的矩形，标同距顶点。","Draw three mutually perpendicular centered rectangles. Mark equidistant vertices."],
    [156,"给出平行六面体一个顶点和三条邻棱向量，写出最远对角点的候选坐标。","From a corner and three edge vectors, list candidates for the farthest corner."],
    [157,"用两种视角画同一线框，找出投影中看似相交的异面直线。","Sketch two views of a wireframe. Locate skew lines that appear to cross."],
    [157,"取一条棱的三等分点，分别用插值与向量加法算坐标。","Locate an edge trisection point by interpolation and by vector addition."],
    [157,"对截角二十面体的一个五边形面求中心，比较它到五个顶点的距离。","Compute a pentagon center on a truncated icosahedron. Compare its distances to its corners."]
  ],
  [
    [169,"把一圈三角面交替向上向下折，标注封口对奇偶性的要求。","Fold a ring of triangles alternately up and down. Derive a parity condition for closure."],
    [169,"画星形面和它的对偶顶点，注明哪些交点不算原顶点。","Draw a star face and its dual vertex. Mark crossings that are not original vertices."],
    [169,"比较五个立方体的棱总数与画面中可见线段数。","Compare edge occurrences in five cubes with visible segments in a drawing."],
    [169,"记录两个顶点的面型循环，检验它们能否属于同一对称轨道。","Compare cyclic face patterns at two vertices. Could they share a symmetry orbit?"],
    [169,"在纸带上画一条沿中线的闭路，记录走回起点时局部方向是否反转。","Trace a loop on a twisted paper strip. Check if local orientation reverses on return."],
    [170,"画五角星棱柱，分别按原边和投影交点分割后的线段计数。","Draw a pentagram prism. Count original edges and projected split segments separately."],
    [170,"给一张自交投影添加前后遮挡标记，并提出另一种空间解释。","Add depth marks to a crossing diagram. Propose another spatial reading."]
  ],
  [
    [182,"从两个四维超立方体开始，按对应顶点配对，推算五维的顶点与棱数。","Pair corresponding vertices of two tesseracts. Predict vertices and edges in dimension five."],
    [182,"给六个点两两连线，区分五维单形的棱与平面投影的交点。","Connect all six vertices of a 5-simplex. Separate edges from crossings in its planar view."],
    [182,"给四维单形的五个顶点编号，列出每个四面体胞缺少的编号。","Number the vertices of a 4-simplex. List the missing vertex for each tetrahedral cell."],
    [182,"用 600 个四面体胞各含四面且两胞共面，推算不同三角面数。","From 600 tetrahedral cells sharing faces in pairs, count distinct triangular faces."],
    [182,"用两种不同的透视画法画超立方体，为同一组棱涂同色。","Draw two projections of a tesseract. Match one edge family by color."],
    [182,"用四维超立方体的顶点、棱、面、胞数计算交错和。","Compute the alternating sum of vertex, edge, face and cell counts for a tesseract."]
  ],
  [
    [188,"在立方体上选交替顶点成四面体，再描出余下四点形成的图形。","Select alternate cube vertices for a tetrahedron. Trace the hull of the other four points."],
    [188,"延长正五边形的边，记录最先相遇的是哪两条直线。","Extend each pentagon edge by equal amounts. Track the first new line intersections."],
    [188,"比较延长立方体面与在面上粘锥体，画出两者的支持平面。","Compare extending cube face planes with adding pyramids. Draw the supporting planes."],
    [188,"用三个全等的 60° 菱形拼成正六边形。选相隔一条边的两条外边，延长到相交，标出新交点。","Tile a regular hexagon with three congruent 60° rhombi. Extend two outer edges separated by one intervening edge and mark their new intersection."],
    [188,"为同一套交线选择两种闭合边界，说明保留或舍弃哪些区段。","Choose two closed boundaries on one line arrangement. Mark the retained segments."],
    [188,"用五种线型区分五个四面体，给投影的交点做真假标注。","Distinguish five tetrahedra by line style. Label apparent versus actual intersections."],
    [188,"五个正八面体若没有重合棱，共有多少棱？另外统计顶点次数。","Count edge and vertex occurrences in five octahedra with no coincident edges."],
    [189,"把三个同心同尺度线框分别转动，比较转动前后包围盒的大小。","Rotate three concentric wireframes independently. Compare bounding boxes before and after."]
  ],
  [
    [198,"在五角星中心重复构图两轮，估算每轮边长缩放率。","Repeat a star drawing inside its center twice. Estimate the side scale factor."],
    [198,"每段换成四段三分之一长的折线，列表比较前三轮周长。","Replace every segment by four at one-third scale. Tabulate the first three perimeters."],
    [198,"把折线替换规则改成向内折，找最早可能重叠的位置。","Turn the replacement bend inward. Find an early candidate for overlap."],
    [198,"在两个方向相反的四面体上标出各自四个半尺度角块，检查共享点。","Mark four half-scale corner copies on each of two opposing tetrahedra. Check shared points."],
    [198,"若每轮用四个半尺度四面体替代一个，求第三轮总实体体积占比。","Replace each tetrahedron by four half-scale copies. Find the solid volume fraction after three rounds."]
  ],
  [
    [204,"把同一个凸壳从两张不同的面展开成平面图，对照欧拉计数。","Open a convex shell from two different faces. Compare the planar Euler counts."],
    [204,"把矩形对边成对粘合成环面网格，核算顶点识别和总角亏。","Identify opposite rectangle edges as a torus grid. Audit vertex identifications and total deficit."],
    [204,"在环面方格中加一条对角线，核对欧拉示性数的变化。","Add a diagonal across one face on a torus grid. Check the Euler change."],
    [204,"从两个环面各去一张面再沿边界相接，核算合并后的示性数。","Remove a disk from each of two tori and join the boundaries. Compute the new characteristic."]
  ],
  [
    [206,"在给定长度清单下列出三种能闭合的等边轮廓，写清方向约束。","List three closed equilateral outlines for a fixed length inventory. Specify direction constraints."],
    [206,"比较三、四、五、六个正三角形围顶点时的角亏，判断何时摊平。","Meet three to six equilateral triangles at an apex. When is it flat?"],
    [206,"把四棱反棱柱的两层顶点交替编号，列出侧带的八条跨层棱。","Number a square antiprism alternately. List its eight edges joining different layers."],
    [206,"在结的投影里给每个交叉标上下，比较改变一处后的走线。","Mark over and under at every crossing in a knot diagram. Switch one and trace the route."],
    [206,"用 1、φ、φ² 三档长度选三条边，允许重复。列出满足严格三角不等式的无序三元组，单标出恰好取等号的反例。","Choose three sides from 1, φ and φ² with repetition allowed. List all unordered triples satisfying the strict triangle inequalities. Mark the equality case separately."],
    [206,"画八根等角辐条，把外圈换成正八边形并求单段弦长。","Draw eight equally spaced spokes. Find a rim chord for a regular octagon."],
    [206,"用面心法嵌套立方体和正八面体两次，记录总体缩放率。","Nest cubes and octahedra by their face centers. Find the scale after two steps."],
    [206,"从立方体同一顶点沿三条棱向外画射线，分别着三种颜色。固定起点，只用空间旋转能把镜像逐色对齐吗？","Draw three rays from one cube corner along its incident edges, each in a different color. Fix their common origin. Can rotations in space align the mirror image color by color?"],
    [207,"只给每隔一个面加等高锥顶，提出选择这些面的明确规则。","Add equal caps to selected faces. State an unambiguous alternating selection rule."],
    [207,"让两个不同正多面体共外接球，比较内切球半径。","Put two different regular solids on one circumsphere. Compare their inradii."],
    [207,"限定所有顶点都落在两个平行平面内，设计一个不规则闭壳。","Design an irregular closed shell with vertices on just two parallel planes."],
    [208,"给立方体的六个面分配三色，以对面同色为条件数旋转前的排列。","Color opposite cube faces alike with three distinct colors. Count assignments before identifying rotations."],
    [208,"画一张接头方向草图，分别记录可用方向、长度和未实测处。","Draw a connector inventory. Separate directions, lengths and untested combinations."],
    [208,"在四边框内画两种可能的膜面，用边界相同解释比较条件。","Sketch two candidate films on one frame. State what the fixed boundary controls."],
    [208,"在一个花瓣上标出轴外一点。每次绕轴同向旋转 144°，画出标记的足迹，求首次回到起点所需步数。","Mark a point on a petal away from its rotation axis. Turn by 144° each time in the same direction. Plot the point and count the steps to its first return."],
    [208,"将重复部件按方向编号，区分相交、共点、共棱三种连接。","Index repeated pieces by orientation. Distinguish crossings, shared vertices and shared edges."],
    [209,"画多孔闭壳的简图，按孔数列出欧拉示性数的预测。","Sketch a closed orientable shell with handles. Predict its Euler characteristic by genus."],
    [209,"在方框内画两个相切圆，给同伴一个只缺半径的逆问题。","Draw two tangent circles in a square. Pose an inverse problem with a missing radius."],
    [209,"选立方体四个两两不相邻的顶点，连成一个正四面体。用同一张正方形面推导四面体与立方体的棱长比。","Choose four pairwise nonadjacent cube vertices and join them to make a regular tetrahedron. Use a square face to find the ratio of tetrahedron edge to cube edge."],
    [209,"从原点沿三个互相垂直的方向依次走，求四个落点围出的体积。","Take three mutually perpendicular steps. Find the tetrahedron volume using the four positions."],
    [210,"把正方体的转轴按穿面、穿棱和穿顶点分类，避免两端重复。","Classify cube rotation axes by face, edge or vertex. Do not count the two ends twice."],
    [210,"寻找两张平分同一立方体体积的截面，比较截面面积。","Find two volume-bisecting planes of a cube and compare section areas."],
    [210,"标出四面体的三对对棱，构造每对等长但并非六棱全等的例子。","Construct a tetrahedron with opposite edges equal in pairs but not all six equal."],
    [210,"自定一种长度等价标准，检验它是否满足传递性。","Propose a rule for equivalent lengths and test transitivity."],
    [210,"画两个拥有相同平面交叉图的空间折线，说明还需要哪些深度信息。","Draw two spatial paths with the same projected crossings. Identify missing depth information."],
    [211,"用低维截角的例子推测截去四维正多胞体一角会出现什么胞。","Use lower-dimensional truncations to predict a new cell after cutting off a regular 4-polytope vertex."]
  ]
];
