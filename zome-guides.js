"use strict";

const zomeGuides = [
  [
    ["把一支铅笔沿前进方向摆在边上，到顶点时转向下一边。走完一圈共转 360°，八次均分，每次 45°。内角在两边之间，是 180°−45°＝135°。","Point a pencil along the path. Turn it onto the next edge at each corner. One circuit turns the pencil through 360° in eight equal steps of 45°. The interior angle uses the ray back to the last corner, giving 180° − 45° = 135°."],
    ["俯视叠画两底面。两层高度差固定，只需比较水平距离。对齐时每个上角只有一个最近下角，围出 4 个矩形。错转后每个上角有两个并列最近的下角，连全得 8 个三角形。","Overlay the bases in a top view. The height is fixed, so compare horizontal distances. Aligned corners have one nearest partner each and form four rectangles. After the twist, keep both tied neighbors at each upper corner. The side band has eight triangles."],
    ["从 0 向右量，记短杆 S 为 21 格、长杆 L 为 34 格。SSL 的接头依次在 0、21、42、76，SLS 的在 0、21、55、76。加数换序不改总长，中途接头却可能移动。","Measure rightward from 0. Use S for 21 squares and L for 34. For SSL mark 0, 21, 42 and 76. For SLS mark 0, 21, 55 and 76. Reordering the addends preserves the total, while an interior joint can move."]
  ],
  [
    ["在每张三角卡的三个角各点一个点，共 20×3＝60 个角标。把拼到同一顶点的五个角标圈成一组，得到 60÷5＝12 个顶点。用 12×5 反查是否漏掉背面的角。","Put a dot at each corner of each triangle for 20 × 3 = 60 marks. Circle the five marks that meet at a single vertex. There are 60 ÷ 5 = 12 vertices. Multiply back by five to check that hidden corners are included."],
    ["先把每条棱只数一次，12×5÷2＝30 条。总棱长从 60 格变成 90 格，倍率 3/2。把每个五边形分成五个三角形，底和高都乘 3/2，单面面积乘 9/4。","Count each edge once, giving 12 × 5 ÷ 2 = 30. Total edge length goes from 60 to 90 units, a factor of 3/2. Divide a face into five triangles. Both base and height scale by 3/2, so each face area scales by 9/4."]
  ],
  [
    ["把两条对角线都量一遍。正方形的两条等长。60° 菱形沿短对角线分成两个正三角形，短线长等于边长，长线长是边长的 √3 倍。只比四条边会漏掉这个差别。","Measure both diagonals. They match in the square. The shorter diagonal of the 60° rhombus divides it into two equilateral triangles. It equals a side, while the longer diagonal is √3 times a side. Comparing only the four sides misses this difference."],
    ["分两张图看。四个互不相邻的顶点两两连成面对角线，六条等长，每点接 3 条。每个面心只连四张邻面的中心，每点接 4 条。正对面的中心更远，别把那一对也连起来。","Use separate sketches. Every pair of the four alternate corners spans a face diagonal. All six distances tie, so each point has degree 3. Each face center has four closest centers on neighboring faces. Leave out the more distant opposite face."],
    ["面角和 m(n−2)×180°/n 必须小于 360°。由 m≥3 排除 n≥6。逐个代入得 (n,m) 为 (3,3)、(3,4)、(3,5)、(4,3)、(5,3)。等号会摊平。","Multiply the interior angle (n−2) × 180°/n by m and require a value below 360°. Since m ≥ 3, exclude n ≥ 6. Substitution leaves (n,m) equal to (3,3), (3,4), (3,5), (4,3) or (5,3). Equality gives a flat arrangement."],
    ["在每张原三角面上连起靠近同一角的两个记号。原面剩六边形，四个切口各添一张三角面。面边共 4×6＋4×3＝36 次，每棱被两面数到，所以有 18 条棱。","On each old triangle, join the two marks nearest each corner. Each old face becomes a hexagon and each cut adds a triangle. The face sides total 4 × 6 + 4 × 3 = 36. Two faces count each edge, giving 18 edges."]
  ],
  [
    ["给每条棱的两侧画配对记号。17 张三角面有 51 个边记号，无法两两配完。请同伴先查漏面，再查边界棱和接了三张面的棱。奇偶性提示有矛盾，位置还得逐棱找。","Mark the two sides of every edge as a pair. Seventeen triangles supply 51 marks, which cannot all pair up. Look for a missing face, a boundary edge or an edge shared by three faces. Parity detects the inconsistency. Inspect the edges to locate it."]
  ],
  [
    ["沿轴看正二十面体，圈出顶点的五个邻点。再看正十二面体，圈出正对你的五边形的五个角。两圈都是五等分，转一格即 360°÷5＝72°。还要核对背面顶点也都落在原有顶点上。","Look down the first axis and circle the five neighbors of the near icosahedral vertex. On the dodecahedron, circle the five corners of the front face. Each ring has five equal steps, so one step is 360° ÷ 5 = 72°. Check that the back also maps onto itself."],
    ["在俯视图上给底角标 A、B、C，沿底面中心连线转动。120° 让三个角循环换位，上下两层都吻合。180° 把 A 送到圆周对径点，那里没有顶点。换转轴会换问题。","Label the base corners A, B and C in a top view. Rotate about the line through the two base centers. A 120° turn cycles the corners on both levels. A 180° turn sends A to its diametrically opposite point, where no vertex lies. Keep the axis fixed."],
    ["把靠近眼睛的轴端固定，顺时针给三个邻点编号。体对角线周围三条棱地位相同，投影相隔 120°。顺时针转 120° 得 1→2→3→1，从另一端看会把循环读反。","Fix the near end of the diagonal and number its three neighbors clockwise. The three incident edges project 120° apart around the axis. A clockwise turn of 120° gives 1 → 2 → 3 → 1. Looking from the opposite end reverses the observed cycle."]
  ],
  [
    ["先在锥顶写 4，四个底角各写 3，按端点算得 (4＋4×3)÷2＝8 条棱。再数一个四边形和四个三角形的边，同样得 8。前一次除以二因有两端，后一次因有两面。","Write degree 4 at the apex and 3 at each base corner. Counting ends gives (4 + 4 × 3) ÷ 2 = 8 edges. Count the sides of one square and four triangles to get 8 again. The first division counts two ends per edge, the second two faces."],
    ["让横纵编号都从 0 到 3，把编号 3 和 0 对上。四角合成一点，剩 3×3＝9 个顶点。每点向右、向上各记一条边，共 18 条。9 张方格仍在，9−18＋9＝0。","Number each axis from 0 to 3 and identify 3 with 0. The four corners become one point, leaving 3 × 3 = 9 vertices. Count a rightward and an upward edge at each for 18 edges. All nine squares remain, so 9 − 18 + 9 = 0."]
  ],
  [
    ["沿 3 格边接上正方形，让另外两段排成直线，得到 2＋3＝5 格。再沿新长边接边长 5 的正方形，得到 3＋5＝8 格。沿外框量，最后是 5×8，接缝只画一次。","Attach the first square along a side of length 3. The segments lining up on the outside give 2 + 3 = 5. Attach a square of side 5 to this new side to get 3 + 5 = 8. Trace the final 5 × 8 boundary and count each seam only once."],
    ["比值最小时分子取小、分母取大，最大时反过来。下界 54.5/34.5≈1.580，上界 55.5/33.5≈1.657。一位小数可得 1.6 或 1.7，四舍五入只到个位才一致。","Minimize the numerator and maximize the denominator for the lower bound, then reverse them. The limits are 54.5/34.5 ≈ 1.580 and 55.5/33.5 ≈ 1.657. Rounding to tenths can give 1.6 or 1.7. Only rounding to a whole number is consistent."],
    ["切下单位正方形后，余下两边为 1 与 x−1。转过直角，把对应边按同一顺序相比，得 x/1＝1/(x−1)。化为 x²＝x＋1，取大于 1 的根 (1＋√5)/2，舍去负根。","Removing a unit square leaves sides 1 and x−1. Turn the remainder by a right angle and compare corresponding sides in the same order. Then x/1 = 1/(x−1), so x² = x + 1. Keep (1 + √5)/2 because it exceeds 1. The other root is negative."]
  ],
  [
    ["把四片的角对准同一个点，标出 60°、60°、90°、90°。共 300°，缺 60°，再添一张正三角形就能补齐。这里只检查一个顶点，整张平面能否铺满还得看邻点。","Bring the four corners to a single point and mark 60°, 60°, 90° and 90°. Their sum is 300°, leaving 60° for one more equilateral triangle. This checks a single vertex. A tiling of the whole plane also needs compatible neighbors."],
    ["在无限棋盘上向右平移两格，每个格子的颜色都能对上。给原点格画圈后，若要图案完全重合，唯一的圆圈必须回到自身。能固定它的平移只有零位移。","Translate the infinite checkerboard two squares right. Every color matches. After circling the origin cell, a symmetry must also send the only circle to itself. The only translation fixing its center is displacement zero."]
  ],
  [
    ["圈出内部格点周围的六个正三角形，给中心依次编号。每相邻两中心的连线都垂直穿过共边的中点。顺次连回起点得到正六边形。别跳过一个中心去连对面。","Circle the six equilateral triangles around an interior grid vertex and number their centers in order. Each link between consecutive centers crosses their shared edge at its midpoint at right angles. Closing the loop gives a regular hexagon. Avoid skipping across to the opposite center."],
    ["从上方看锥顶，给四张面绕圈编号。只连共棱的面心，走 1→2→3→4→1。四点同高，每转 90° 就换到下一点，所以围成正方形。直接从 1 连到 3 会画出对角线。","View the top vertex from above and number its four faces around it. Link centers across shared edges in the cycle 1 → 2 → 3 → 4 → 1. Equal height and quarter turns give a square. Joining centers 1 and 3 would give a diagonal."],
    ["给两底画两个点，给三个侧面另画三个点。侧面两两相邻，每个侧面还接两底，度数是 4、4、4、3、3。度数和除以二得 9 条边。两底平行分离，彼此无边相连。","Make two nodes for the bases and three for the side faces. Each side meets both other sides and both bases, so the degrees are 4, 4, 4, 3 and 3. Half their sum gives nine edges. The bases are separate parallel faces with no shared edge."]
  ],
  [
    ["把同一顶点周围的三角面依次摊开，每张贡献 60°。正四面体有三张，角亏 360°−180°＝180°。正二十面体有五张，角亏 360°−300°＝60°。要量面内角，别量折痕的开合角。","Unfold the triangles around one vertex. Each contributes 60°. The tetrahedron has three, leaving 360° − 180° = 180°. The icosahedron has five, leaving 360° − 300° = 60°. Use angles within the faces. The opening at a hinge measures a different angle."],
    ["先点出原顶面的中心。取走角块后，那里还接三张水平小面，凹口又露出两张竖直小面。凹口的底不经过这个点。角亏是 360°−5×90°＝−90°，负号表示摊开会重叠。","Mark the original top center. Three horizontal squares still touch it after removal, and two newly exposed vertical squares meet there too. The notch floor lies below that point. The deficit is 360° − 5 × 90° = −90°. The negative sign predicts overlap when flattened."]
  ],
  [
    ["把八个符号组合各写一次。从 (1,1,1) 每次只改一个符号，三条位移分别沿三根坐标轴，长度都是 2，两两垂直。只取这八个点搭立方体，正十二面体还有其余顶点。","Write each of the eight sign choices once. From (1,1,1), change one sign at a time. The three displacements follow different coordinate axes, each of length 2 and perpendicular to the others. These eight points make the cube. The dodecahedron also has other vertices."],
    ["画五行，每行放八个角标，写下同一位置的角标怎样合并。共有 5×8＝40 次用角，平均分到 20 个位置，每处 2 次。把平均数当成每处的次数，用到了等频假设。","Draw five rows of eight corner marks. Group marks at the same location. There are 5 × 8 = 40 uses of 20 positions, averaging two uses per position. The equal-use assumption lets you conclude that each position is used exactly twice."],
    ["先把偶数个负号的四点连成一组，再连余下四点。同组不同点恰好有两处符号相反，每段都是面对角线。设立方体棱长 a，六条线都长 a√2，每组给出一个正四面体。","Join the four points with an even number of minus signs, then the other four. Two distinct points of one color differ in exactly two signs. Every link is a face diagonal. For cube edge a, all six links in each group have length a√2, forming a regular tetrahedron."]
  ],
  [
    ["给所选棱的两个端点染不同色。棱两侧原面各留下一个中点三角形，两个端点周围各有五条棱，分别围出五边形。沿中点绕一圈读到 3·5·3·5，两个五边形隔开。","Color the ends of the chosen edge differently. Its two old faces each supply a midpoint triangle. Five edges at each endpoint give a pentagon around it. Walk around the chosen midpoint to read 3·5·3·5. A triangle separates the two pentagons on either side."],
    ["把面序分别抄到两个圆环上，最后一项也和第一项相邻。两圈角和都是 2×60°＋2×90°＝300°。只有第二圈有相邻的两个 3。旋转和翻转都保留相邻关系，因此无法重合。","Write both cycles on rings so the last entry meets the first. Both angle sums are 2 × 60° + 2 × 90° = 300°. Only the second ring contains adjacent threes. Rotation and reversal preserve adjacency, so the rings cannot match."],
    ["先按面列 8×3＋6×4＝48 次用边，两面共棱，需 24 根杆。每杆两端、每球接四杆，需 48÷4＝12 个球。用 12−24＋14＝2 核对，计数吻合后仍要检查接头方向。","Count 8 × 3 + 6 × 4 = 48 face sides. Two sides share a strut, so buy 24 struts. Their 48 ends need 12 joints with four ends each. Check 12 − 24 + 14 = 2. The count fits a sphere, but connector directions still need checking."]
  ],
  [
    ["沿数轴画出每个球左右各 1 格的半径。两段球心距是 5 和 8，球面间只剩 1 到 4、6 到 12 两段，可见长为 3 和 6。每段两端各减一个半径，接头位置仍按球心算。","Mark one radius on either side of each center. The center spacings are 5 and 8. The visible spans run from 1 to 4 and from 6 to 12, giving 3 and 6. Subtract one radius at each end of each span. Locate joints by their centers."],
    ["从 (1,1) 和 (3,3) 分别向横轴作垂线。小三角形的两条直角边都长 1，大三角形的都长 3，锐角各为 45°。第二个向量变成原来的三倍，仍在同一条射线上，所以夹角不变。","Drop perpendiculars to the horizontal axis from (1,1) and (3,3). The smaller right triangle has two legs of length 1 and the larger two of length 3. Both have 45° acute angles. Tripling the second vector leaves it on the same ray and preserves the angle."],
    ["沿折痕看过去，让折痕在图中缩成一点。把两页上垂直折痕的射线画出来，标出书页内侧的夹角。把纸摊平时应读到 180°。若两条线没有从同一点出发，先重新对齐。","Look along the crease so it appears as a point. Draw a ray in each page perpendicular to the crease. Mark the angle inside the open book. The flat sheet should read 180°. If the rays start at different points, realign them before measuring."]
  ],
  [
    ["沿边依次用终点减起点，得到 (3,1)、(1,3)、(−3,−1)、(−1,−3)。每段长 √10，两组对边的向量互为相反数，说明对边平行。等边只说明是菱形，直角还得另查。","Subtract each start from its endpoint in order. The vectors are (3,1), (1,3), (−3,−1) and (−1,−3). Each has length √10. Opposite vectors have opposite signs in both coordinates and are parallel. Equal sides establish a rhombus. Right angles need a separate test."],
    ["把立方体的棱分成横、纵、竖三向。选一个方向，给含该方向棱的四张面打勾。每张面含两种方向，应在两列中出现。总勾数既是 3×4，也是 6×2。","Group cube edges into three directions. For each direction tick the four faces containing edges of that direction. A face contains two directions and should appear in two columns. Count all marks two ways to get 3 × 4 = 6 × 2."],
    ["列出三支箭头各取或不取的八种选择，别漏掉零向量。前两支相加正好等于第三支，所以 (2,2) 出现两次。共七个位置，中心这一点在内部，沿外圈连得六边形。","List the eight ways to take or omit each arrow, including the empty sum. The first two add to the third, so (2,2) appears twice. This leaves seven distinct positions. The repeated point is inside and the other six form the hull."]
  ],
  [
    ["令两条对角线水平、竖直，它们互相垂直平分。每个小三角形面积为 3×4÷2＝6，四块共 24。外接长方形面积 6×8＝48，减去外侧四个同样大的角块，也得 24。","Place the diagonals horizontally and vertically. They bisect one another at right angles. Each triangle has area 3 × 4 ÷ 2 = 6, giving 24 altogether. The enclosing rectangle has area 6 × 8 = 48. Subtract four equally large corner pieces to check 24."],
    ["可先画底 6、高 4 的三角形验证原面积。相似放大后底为 9、高为 6，面积 9×6÷2＝27 平方格。倍率是 1.5²＝2.25，因为底和高都随边长一起放大。","Try a base of 6 and a height of 4 to check the original area. The similar enlargement has base 9 and height 6, so its area is 9 × 6 ÷ 2 = 27 square units. Both lengths scale, giving area factor 1.5² = 2.25."]
  ],
  [
    ["把 12 分解为 1×3×4 与 2×2×3。每种长方体有三对相对面，用 2(ab＋bc＋ca) 算出外露小面分别是 38、32 张。两个小方块相接时，接缝处各藏起一张面。","Factor 12 as 1 × 3 × 4 and 2 × 2 × 3. Each box has three pairs of opposite faces. Use 2(ab + bc + ca) to obtain 38 and 32 exposed unit squares. When two cubes touch face to face, one square on each cube disappears inside."],
    ["先连球心。外切时中心距等于两半径之和，三边都是 2。以每个顶点为圆心画半径 1 的弧。三角形面积减去三个 60° 扇形的面积，空隙面积为 √3−π/2。这个数只量截面。","Join the centers. External tangency gives a distance of two radii, so each side is 2. Draw unit arcs at the three corners. Subtract three 60° sectors from the triangle to get gap area √3 − π/2. This measures the section only."],
    ["把三条邻棱放在坐标轴正向。三个面心是 (0,1,1)、(1,0,1)、(1,1,0)，距原点都为 √2。沿坐标为 0 的那一轴往负向添相邻晶胞。面心由两个晶胞共用。","Align the three edges with the positive axes. The adjacent face centers are (0,1,1), (1,0,1) and (1,1,0), all √2 from the origin. For each zero coordinate, add a cell across that face in the negative direction. Two cells share each face center."]
  ],
  [
    ["把 4 当作高，原体积是 24。只加倍高得 2×3×8，底面积仍是 6，体积乘 2。三边都加倍得 4×6×8，边长比例保持，体积乘 2³＝8。先圈出每次变了几个方向。","Use 4 as height. The original volume is 24. Doubling height alone gives 2 × 3 × 8, keeps base area 6 and doubles volume. Doubling all edges gives 4 × 6 × 8, keeps the proportions and multiplies volume by 2³ = 8. Mark which directions change."],
    ["在两幅图上都标出垂足，一处在底面中心，一处在底角。底面积同为 16，垂直高度同为 6，体积都是 16×6÷3＝32 立方格。移顶后侧棱会变长或变短，不能拿侧棱代替高。","Mark both perpendicular feet, one at the center and one at a base corner. Both bases have area 16 and both heights are 6, so both volumes are 16 × 6 ÷ 3 = 32 cubic units. Sloping edge lengths can change. Use the perpendicular height."]
  ],
  [
    ["把原锥顶连同底环描到上方，给两个环的对应点编同号。新增下环用 6 根，竖向连接再用 6 根。沿一条竖缝打开得到 6 个矩形，展开图两端那条缝只备一根杆。","Copy the roof and its rim one unit higher. Match labels on the two rims. Budget six rods for the added lower rim and six vertical rods. Opening one vertical seam gives six rectangles. The two ends of the unfolded strip represent the same seam."],
    ["从顶点连到八个底角，得到 8 张三角面。每张有一条外沿、两条侧缝。外沿杆共 8 根，侧缝共享，需 8×2÷2＝8 根。总共 16 根，只有内部接缝需要除以二。","Join the apex to all eight rim corners. Each of the eight triangles has one outer edge and two side seams. Count eight rim rods and 8 × 2 ÷ 2 = 8 shared seam rods for 16 altogether. Halve only the count for shared seams."],
    ["先给上下两环用两种颜色编号，各 6 根杆。连同号点再加 6 根，合计 18 根。绕侧面一圈，每个四边形各加一条对角线，合计 24 根。最后一格跨过起始编号，别漏画。","Label the two rims in different colors. They need six rods each. Joining matching labels adds six for a total of 18. Add one diagonal to each of six side panels for 24 rods. Include the closing panel that wraps back to the first label."]
  ],
  [
    ["依次把 ±3 放入一个坐标，其余两项填 0，得到三对点。同轴两点相距 6，异轴两点构成直角三角形的斜边，长 3√2。只连较短的点对，每点应有四个邻点。","Place ±3 in one coordinate at a time and zeros in the rest. This gives three pairs. Points on one axis are 6 apart. Points on different axes span the hypotenuse of length 3√2. Link only the shorter pairs. Each point should have four neighbors."],
    ["先逐项平均得中点 (2,1,2)，平移后为 (4,0,3)。换序时两端变成 (3,1,1) 和 (5,−1,5)，再平均也得 (4,0,3)。同一位移加了两次，平均后恰好保留一次。","Average the coordinates to get (2,1,2), then translate to (4,0,3). In the other order the endpoints become (3,1,1) and (5,−1,5). Their average is again (4,0,3). The same shift enters twice and survives once after division by two."]
  ],
  [
    ["每次把编号加 2，满 6 就减去 6。两条路是 0→2→4→0 和 1→3→5→1，各走 3 步。加偶数不改变奇偶性，所以只走其中一条路永远碰不到另一组顶点。","Add 2 to each label and subtract 6 if necessary. The cycles are 0 → 2 → 4 → 0 and 1 → 3 → 5 → 1. Each takes three steps. Adding an even number preserves parity, so continuing one cycle never reaches the other set of corners."],
    ["从星尖走到下一个星尖，用一支彩笔描完一条整边，中途交叉处不停。十二张面各数五次，两面共一棱，得 12×5÷2＝30 条整棱。交叉处若新增接头，计数对象就变了。","Trace a whole edge from one star tip to the next without stopping at crossings. Each of the twelve faces counts five edges. With two faces per edge the total is 12 × 5 ÷ 2 = 30. Adding joints at crossings would count different objects."],
    ["棱长全相等，四个侧面就是正三角形。绕锥顶读到 3·3·3·3，绕一个底角只读到 3·3·4。对称变换会保留相接的面数，无法互换这两点。这个例子中所有面都正，顶点却不等价。","Equal edges make all four side faces equilateral triangles. Read 3·3·3·3 at the apex and 3·3·4 at a base corner. A symmetry preserves the number of incident faces, so it cannot exchange those vertices. All faces are regular but the vertices are inequivalent."]
  ],
  [
    ["把四个位置从左到右编为 1 至 4。一路按 1、2、3、4 翻位，另一路按 4、3、2、1 翻位。首尾四位都不同，每位至少翻一次，所以四步已最短。画图时检查相邻地址只差一位。","Number positions 1 to 4 from the left. Flip them in order 1, 2, 3, 4 on one path and 4, 3, 2, 1 on another. All four positions differ between the endpoints, so four flips are necessary and sufficient. Check that adjacent labels differ in one position."],
    ["把字母写成 A 到 E，每次按字母序选三个，避免把 ABC 与 BCA 重计。任意一条边还可配三个顶点之一。十条边各入三张三角面，每面计了三次，得 10×3÷3＝10 张。","Label the vertices A to E and take triples in alphabetical order so ABC and BCA count once. For each edge, any of the other three vertices completes a triangle. Ten edges times three triangles per edge, divided by three edges per triangle, gives ten faces."],
    ["轮流把 ±1 放在四个位置，得到八个点，正负相反的配成四对。从指定点到它的对点距离为 2，到另外六点的距离都是 √2，因为恰有两个坐标各差 1。表中不列起点自身。","Put ±1 in each of the four slots in turn. Pair the eight points into four opposite pairs. The specified point is 2 from its opposite. Each of the six others differs by 1 in two coordinates, giving distance √2. Omit the starting point from the table."],
    ["画两个相邻的十二面体胞，把共有五边形各标一次。逐胞合计有 120×12＝1440 次面记录，同一张面在两份记录中出现，故有 720 张。这里按整张五边形配对，不按边配对。","Sketch two adjacent dodecahedral cells and mark their shared pentagon in both. The separate cell inventories contain 120 × 12 = 1440 face entries. Each face appears in two inventories, giving 720 distinct pentagons. Pair the whole pentagons rather than their individual sides."]
  ],
  [
    ["把立方体放在 0 到 1 的三条坐标轴刻度之间。三张面各从一组对面中选一张，就是给 x、y、z 各定 0 或 1。共有 2³＝8 种交点，正好是原顶点，延展这些平面没有多出尖点。","Use a unit cube with coordinates between 0 and 1. Taking one plane from each pair of opposite faces sets x, y and z separately to 0 or 1. The 2³ = 8 intersections are exactly the old corners. Extending the planes creates no additional tip."],
    ["把 (1,1,1) 代入，三个符号中恰有一个负号才得 1。经过它的是 −x＋y＋z＝1、x−y＋z＝1、x＋y−z＝1。它又使 x＋y＋z＝3，大于边界值 1，所以在原立体外。","At (1,1,1), exactly one minus sign gives a sum of 1. The planes are −x + y + z = 1, x − y + z = 1 and x + y − z = 1. Yet x + y + z = 3 exceeds the boundary value 1, placing the point outside the solid."]
  ],
  [
    ["把原长记为 1。每轮每段变成两段，各长原来的 1/3。前两轮是 2 段各长 1/3、4 段各长 1/9。第三轮有 8 段各长 1/27，总长 8/27。保留的端点不额外增加长度。","Take the original length as 1. Each segment gives two pieces one third as long. The first two rounds give two pieces of length 1/3 and four of length 1/9. Round three has eight of length 1/27 for a total of 8/27. Retained endpoints add no length."],
    ["在每张面内连起三个中点，中央空隙的顶点正是六条原棱的中点，围成正八面体。每个角块边长减半，体积占 1/8。空隙占 1−4×1/8＝1/2，别把边长比直接当体积比。","Connect the three midpoints in each face. The six original edge midpoints bound a central regular octahedron. Each corner copy has half the edge length and one eighth the volume. The gap occupies 1 − 4 × 1/8 = 1/2. Cube the edge factor when comparing volumes."],
    ["从上往下给三层涂色。上、下层各去掉中心，分别剩 8 块。中层去掉十字，只剩四角。共留 8＋4＋8＝20 块，占 20/27。第二轮对每个保留块重复，剩下的比例是 400/729。","Shade the three layers. Top and bottom each lose the center and keep eight cubes. The middle layer loses a cross and keeps four corners. The total is 8 + 4 + 8 = 20 of 27. Repeat inside every surviving cube to keep (20/27)² = 400/729."]
  ],
  [
    ["依次擦去外方框的三条边。每次都能从一端沿连接边绕内方框到另一端，图仍连通。顶点始终是 8 个，(E,F) 依次为 (12,6)、(11,5)、(10,4)、(9,3)，外部也算一面。","Erase three edges of the outer square one by one. Each has a detour through the connecting edges and inner square, so connectivity survives. Keep all eight vertices. The successive (E,F) pairs are (12,6), (11,5), (10,4) and (9,3), counting the outside region."],
    ["每棱属于两面，各面边数相加得 2E。把每个面的内角和相加得 (2E−2F)×180°。从 V 个整圈中减去这些角，总角亏就是 360°×(V−E＋F)。闭合凸多面体代入 2，核得 720°。","Each edge belongs to two faces, so all side counts sum to 2E. Summing the interior angles face by face gives (2E−2F) × 180°. Subtract that from V full turns to obtain total deficit 360° × (V−E+F). For a closed convex polyhedron, substituting 2 gives 720°."]
  ],
  []
];
