"use strict";

const zomeUnits = [
  {
    title:["拐几次弯能合拢？","How many turns close a loop?"],
    page:1, explore:8,
    project:["在方格纸上画一个正方形，四边各接一个全等的正三角形。用纸折成小屋顶，或在图上配对将重合的边。交一张标有四对接缝的展开图，注明哪些顶点会合并。","Draw a square on grid paper with a congruent equilateral triangle on each side. Fold the roof or pair up the edges that would meet. Submit a net with four labelled seams and mark the vertices that merge."],
    activities:[
      [3,"沿正八边形走一圈，在每个角画出转向箭头。写出每次转角和总转角，另用弧线标出内角。","Trace a regular octagon. Mark each turn with an arrow and each interior angle with an arc. Report one turn and the total turn."],
      [4,"画两个平行全等、中心上下对齐的正方形底面。先让上下顶点对齐，再把上底转 45°。每次将各上顶点连到所有最近的下顶点，交两张侧面分块图。","Sketch two parallel, congruent squares with aligned centres. Compare aligned corners with a 45° twist. Join each top corner to all nearest bottom corners and sketch the side faces in both cases."],
      [6,"给两种长度的同色杆编代号，可用 21 和 34 格代替。写出两个用量相同、排列不同的直杆串，标出每个接头的位置。","Code two lengths of one strut colour, or use 21 and 34 grid steps. Draw two straight chains with the same inventory in different orders. Mark every joint position."]
    ]
  },
  {
    title:["两种外壳，共用一盒杆","Two shells, one box of struts"],
    page:9, explore:13,
    project:["剪出或画出 20 张三角面卡和 12 张五边面卡。每两条待拼的面边换一根纸杆，分别给正二十面体和正十二面体备料。提交两张用料单，用每个顶点接几根杆再核对一次。","Cut or draw 20 triangle cards and 12 pentagon cards. Budget one paper strut per pair of face edges for a regular icosahedron and a regular dodecahedron. Submit both inventories and check them again using the number of struts meeting at a vertex."],
    activities:[
      [11,"正二十面体每个顶点聚着五个三角面。把 20 张面卡的角按顶点分组，交一张从面角总数推到顶点数的算式卡。","Five triangles meet at each vertex of a regular icosahedron. Group the corners of 20 face cards by vertex. Show the calculation from corner count to vertex count."],
      [12,"把正十二面体的棱长从 2 格改成 3 格。列出新旧总棱长与单面面积的倍率，解释两个倍率为何不同。","Change a regular dodecahedron’s edge from 2 to 3 units. Tabulate the scale factors for total edge length and single-face area. Explain the difference."]
    ]
  },
  {
    title:["顶点周围还能放下一张面吗？","Can another face fit at the corner?"],
    page:15, explore:23,
    project:["用纸画出正三角形、正方形和正五边形的角片。让同类角片围绕一点排开，为每种能留下正缺口且至少有三片的组合画图。交角度表，再说明为何正六边形及更多边被排除。","Draw paper corners of equilateral triangles, squares and regular pentagons. Fit identical corners around a point. Sketch every arrangement with at least three corners and a positive gap. Submit an angle table and rule out regular hexagons and larger polygons."],
    activities:[
      [18,"把四根等长绿杆画成正方形，再画成一个锐角为 60° 的菱形。给出一项只量对角线就能区分两图的检验。","Sketch four equal green struts as a square and then as a rhombus with a 60° angle. Give a diagonal measurement test that distinguishes the two."],
      [19,"在立方体上隔点选出四个互不相邻的顶点，另标六个面心。各图只连最近的选点，交两图并写出每个选点接几条边。","On one cube mark four pairwise nonadjacent corners. On another mark all six face centres. Join nearest marked points in each and label the degree of every marked point."],
      [21,"设正 n 边形有 m 个围在同一凸顶点。把内角和小于 360° 写成不等式，列出 n、m 均至少为 3 的整数候选。","Write the angle inequality for m regular n-gons meeting at a strictly convex corner. List all candidate integer pairs with both numbers at least 3."],
      [22,"在正四面体每条棱的两个三等分点做记号，同时截去四个角。交一张原面截后草图，并用两种面各有几条边核对新棱数。","Mark both trisection points on each edge of a regular tetrahedron and trim all four corners. Sketch one old face after cutting and use the two face types to check the new edge count."]
    ]
  },
  {
    title:["一条棱被数了几次？","How many times did we count that edge?"],
    page:25, explore:28,
    project:["用纸画一个五棱柱，给上下底顶点分别编号。先按底边与侧棱分类，再按每个面的边数求和。交两张清单，用同一对端点指出第二种方法在哪里重复计数。","Sketch a pentagonal prism on paper and label the two sets of base vertices. Count by edge type, then add the sides of every face. Submit both lists and trace one pair of endpoints to explain the duplicate count."],
    activities:[
      [26,"同伴为一个封闭三角面网格报出 17 个面，声称每条边都接两个面。写一条奇偶检验，给他一份能定位问题的退件说明。","A partner reports 17 triangular faces on a closed mesh with two faces per edge. Write a parity check and a brief audit note explaining which assumptions to recheck."]
    ]
  },
  {
    title:["转过以后谁占了谁的位置？","Which corner goes where?"],
    page:29, explore:35,
    project:["用纸立方体或透视图给八个角贴字母。绕相对面心连线转四分之一圈，逐个记录字母去向。交一张置换表，让同伴连续用表四次，核对是否全部归位。","Label all corners on a paper cube or a perspective drawing. Make a quarter turn about the line through opposite face centres. Submit a table of letter destinations and have a partner apply it four times to check every return."],
    activities:[
      [30,"分别沿正二十面体的一对相对顶点、正十二面体的一对相对面心观察。画出中心附近的一圈邻点，标出最小正旋转对称角。","View a regular icosahedron along opposite vertices and a regular dodecahedron along opposite face centres. Sketch the local ring of neighbours in each view and mark its smallest positive symmetry turn."],
      [32,"俯视一个正三棱柱，把 120° 和 180° 转动后的顶点描在原图上。各给一个重合的依据或不重合的见证点。","Look down the axis of a right prism with equilateral triangular bases. Overlay turns of 120° and 180°. For each, show a match or identify a vertex that misses."],
      [34,"沿立方体体对角线看，把其中一个端点的三个邻点编号。画出保持该轴两端不动的最小正旋转，写出三个编号的循环。","Look along a cube’s body diagonal. Number the three neighbours of one endpoint. Draw the smallest positive turn fixing both endpoints and write the cycle of the three labels."]
    ]
  },
  {
    title:["添一条线，总账会变吗？","Can one extra line change the tally?"],
    page:37, explore:43,
    project:["画纸盒的六面展开图，给折起后相同的角和棱配号。在两个面各加一条对角线，再在一条棱中间插入新顶点。交每步的 V、E、F 与 V−E+F 表，圈出抵消的变化。","Number matching corners and edges on a paper box net. Add a diagonal to each of two faces, then insert a vertex halfway along one edge. Submit V, E, F and V−E+F after each step and circle the changes that cancel."],
    activities:[
      [39,"画一个正方形底的棱锥，给所有棱编号。比较从顶点度数和从面边数算出的棱数，交两条等式。","Number the edges of a square pyramid. Compute the edge count from vertex degrees and again from face sides. Submit both equations."],
      [41,"把 3×3 方格纸的左右边同向对应，再把上下边同向对应。用同色标出将重合的点和边，算出这个环面网格的 V−E+F。","Pair left with right and top with bottom on a 3 × 3 grid by translation. Colour the identified vertices and edges alike. Give V−E+F for this torus grid."]
    ]
  },
  {
    title:["把两个长度相加，再看比值","Add the lengths and follow their ratios"],
    page:45, explore:53,
    project:["在方格纸上从长 2、3 格的两根纸条开始，每根新纸条等于前两根接起来的长度。再画五根，交相邻长短比的小数表，标出这些比值落在黄金比的哪一侧。","Start with strips 2 and 3 squares long on grid paper. Draw five more, each as long as the previous two end to end. Tabulate successive longer-to-shorter ratios and mark which side of the golden ratio each lies on."],
    activities:[
      [47,"把 2×3 长方形接上一个边长 3 的正方形，再沿新长边接一个正方形。交拼图，在图上标出相加得到的两条新边。","Add a square of side 3 to a 2 × 3 rectangle, then another square along the new long side. Submit a diagram labelling the two new lengths formed by addition."],
      [49,"某两段连杆的球心距读作 34 和 55 毫米，各可能偏差 0.5 毫米。写出长短比的上下界，说明保留几位小数才稳妥。","Two joint-centre distances read 34 and 55 mm, each within 0.5 mm. Bound the longer-to-shorter ratio and state how many decimal places round consistently."],
      [51,"设长方形短边为 1、长边为 x。沿短边移去一个正方形，要求余下部分转 90° 后与原图相似。提交对应边比例式和满足 x 大于 1 的解。","A rectangle has sides 1 and x. Remove a unit square so that the remainder, turned 90°, is similar to the original. Submit the proportion and the solution with x greater than 1."]
    ]
  },
  {
    title:["拼得满，就一定会重复吗？","Must a tiling repeat?"],
    page:55, explore:60,
    project:["在方格纸上画两条无限方砖带的局部。一条每隔 3 格标一颗星，另一条只在编号为正整数平方的格子标星。交前 25 格与间距表，用不断增大的间隔检验第二条能否有固定平移周期。","Draw portions of two infinite square-tile strips on grid paper. Star every third cell on one and only positive square-numbered cells on the other. Submit cells 1–25 and the star gaps. Use the growing gaps to test for a translation period."],
    activities:[
      [57,"把两个正三角形、两个正方形放在同一个角周围，计算缺口。画一张补足 360° 的图，标出新增的正多边形。","Place two equilateral triangles and two squares around one corner. Measure the angular gap. Draw a way to complete 360° and label the added regular polygon."],
      [59,"给方格作棋盘着色，再只把原点那一格画上圆圈。写出原图的一条非零平移对称，并用圆圈的位置检验改图是否还存在任何非零平移对称。","Colour an infinite checkerboard, then circle just the origin cell. Give one nonzero translation of the original pattern and use the circle to test whether any nonzero translation survives."]
    ]
  },
  {
    title:["让每张面变成一个点","Turn each face into a point"],
    page:63, explore:69,
    project:["在纸立方体或虚线画出背棱的立方体图上标出六个面心。每逢两面共棱就连起两点。交一张新旧顶点、棱、面的对应表，再用另一种颜色把其中一个新面还原成原顶点。","Mark the six face centres on a paper cube or a drawing with dashed hidden edges. Connect centres across each shared edge. Submit a correspondence table for old and new vertices, edges and faces. Use a second colour to trace one new face back to its original vertex."],
    activities:[
      [65,"在正三角形网格里选一个内部格点，依次连接周围各三角形的中心。交局部对偶图，给每条新边标出它穿过的旧边。","Choose an interior vertex of an equilateral triangular grid. Join the surrounding triangle centres in order. Label each new dual edge with the old edge it crosses."],
      [66,"给正八面体的上半部四张面编号。画出相邻面心组成的回路，并在它的对偶立方体上指出这条回路围住哪种面。","Label the four upper faces of a regular octahedron. Trace the loop of adjacent face centres and identify the face shape it bounds on the dual cube."],
      [67,"给三棱柱画面邻接图，共棱才连线。交节点度数表，指出原来的两个三角面在图里为何没有直接连线。","Draw the face adjacency graph of a triangular prism, joining faces only across edges. Submit the node degrees and explain why the two triangular faces have no direct link."]
    ]
  },
  {
    title:["把角摊开，哪里多了纸？","Flatten a corner and measure the gap"],
    page:71, explore:78,
    project:["在纸上分别画三、四、五张正方形共用一个角的扇形展开图，允许最后一片重叠。用带正负号的缺口表示 360° 减面角和，交三幅图和一条判断重叠的规则。","Draw fans of three, four and five paper squares sharing one corner, allowing the last square to overlap. Define the signed gap as 360° minus the face-angle sum. Submit the three drawings and a sign rule for overlap."],
    activities:[
      [73,"同一张正三角形面分别属于正四面体和正二十面体。画出它的一个顶点处两种围法，标注各自的角亏。","Imagine an equilateral face on a regular tetrahedron and on a regular icosahedron. Sketch the two arrangements around one corner and label each angular deficit."],
      [76,"把 2×2×2 方块堆的右上前角移去一块。看原顶面的中心点，数出仍接到它的水平和竖直小方格。交带符号的角亏算式。","Remove the upper front right cube from a 2 × 2 × 2 stack. At the centre of the original top face, count the horizontal and vertical surface squares now meeting there. Show the signed deficit calculation."]
    ]
  },
  {
    title:["在五边形外壳里寻找直角","Right angles inside a pentagonal shell"],
    page:79, explore:83,
    project:["在纸上画一张正十二面体的正五边形面，标出五条对角线。假设每张面各选一条对角线作为同一个内接立方体的棱。交一张 12 面用料表，再用立方体八个角各接三条棱复核总数。","Draw one regular pentagonal face of a regular dodecahedron and its five diagonals. Budget one diagonal per face for the edges of a single inscribed cube. Submit a 12-face tally and check the total using the three edges at each of the cube’s eight corners."],
    activities:[
      [80,"选取正十二面体中坐标为 (±1,±1,±1) 的八个顶点，各符号独立。只连接相差一个符号的点，交一张图和同一角上三条棱互相垂直的证据。","Eight vertices of a regular dodecahedron have coordinates (±1,±1,±1), with independent signs. Join pairs differing in one sign. Sketch the result and show why three edges at one corner are mutually perpendicular."],
      [81,"五个对称分布的内接立方体共用正十二面体的 20 个顶点。假设每个顶点使用次数相同，画出分摊表，核对一个顶点归几个立方体。","Five symmetrically placed inscribed cubes share the 20 vertices of a regular dodecahedron. Assuming equal use, tabulate the corner incidences to find how many cubes use one vertex."],
      [82,"给内接立方体的角按坐标负号个数的奇偶染成两色。连接同色各点，交两张连线草图，用面上对角线的长度检验每组棱是否都等长。","Colour the inscribed cube’s corners by the parity of their number of minus signs in (±1,±1,±1). Join all pairs of each colour. Sketch both sets and test their edge lengths against a face diagonal."]
    ]
  },
  {
    title:["读懂一个顶点的环形密码","Reading a vertex one turn at a time"],
    page:87, explore:97,
    project:["在立方体纸模或透视图的每条棱上标中点。在每张面上顺次连接四个中点，只保留这些新线。交一张标出两类新面和一个完整顶点周围面序的图，再按面边数复核总棱数。","Mark every edge midpoint on a paper cube or perspective sketch. Join successive midpoints around each face and keep only the new lines. Show both new face types and the cyclic face order at one vertex. Check the edge total by counting face sides."],
    activities:[
      [93,"把正二十面体每张三角面上的三个棱中点连成三角形。选一条原棱，画出中点周围的新面顺序，标清哪两张新面来自原棱的两端。","Join the edge midpoints of each triangular face of a regular icosahedron. Sketch the new face cycle at one midpoint and identify the two faces contributed by the endpoints of the old edge."],
      [94,"把 3·4·3·4 和 3·3·4·4 画成顶点周围的面序。交两项比较，面角和是否相同，旋转或翻转能否让两种次序重合。","Sketch vertex cycles 3·4·3·4 and 3·3·4·4. Compare their angle sums and test whether rotation or reversal makes the cycles match."],
      [95,"为一个有 8 张正三角形、6 张正方形且每顶点接四条棱的封闭模型备同长杆和球。交采购表，用 V−E+F 检验它是否符合球面模型。","Budget equal struts and joints for a closed model with 8 equilateral triangles, 6 squares and four edges at each vertex. Submit the list and use V−E+F to check consistency with a spherical surface."]
    ]
  },
  {
    title:["从接头量到接头","Measuring from joint to joint"],
    page:99, explore:108,
    project:["在方格纸上按 3、4、5 格画一个三角支架。另画各边放大两倍的版本，标出三个球心的位置。提交边长比和对应角表，用勾股关系独立检验直角位置。","Draw a triangular brace with sides 3, 4 and 5 on grid paper. Draw a second version with all lengths doubled, marking joint centres. Submit length ratios and matching angles. Use the Pythagorean relation to verify the right corner independently."],
    activities:[
      [101,"在数轴的 0、5、13 处画三个半径 1 的球。把两段球心距与两段可见杆长列成表，解释为什么连杆规格要统一量法。","Draw balls of radius 1 centred at 0, 5 and 13 on a number line. Tabulate centre distances and visible strut lengths. Explain why a common measuring convention matters."],
      [104,"从同一球心画向量 (1,0) 和 (1,1)。把第二根杆延长到 (3,3)，交延长前后的夹角图，并用等腰直角三角形解释。","Draw vectors (1,0) and (1,1) from one joint. Extend the second to (3,3). Label the angles before and after, and justify them with an isosceles right triangle."],
      [106,"把纸沿一条直线折成书页状，或画它的端视图。在折痕同一点向两页各画一条垂直折痕的射线。交标出内二面角的截面图。","Fold paper like an open book or draw its end view. From one point on the crease draw a ray in each page perpendicular to the crease. Submit a cross section marking the interior dihedral angle."]
    ]
  },
  {
    title:["沿一组平行棱绕行","Follow a belt of parallel edges"],
    page:109, explore:116,
    project:["在纸上画一个斜平行六面体，把三组平行棱分色。选一种颜色，在每张含这种棱的面上连接两条同色棱的中点。交闭合路线图，换一种颜色重走并比较经过的面。","Sketch an oblique parallelepiped and colour its three edge directions. Pick a colour and connect the midpoints of the two matching edges on each face that has them. Submit the closed route, then repeat for another colour and compare the faces visited."],
    activities:[
      [110,"把一张菱形纸面画在方格上，顶点为 (0,0)、(3,1)、(4,4)、(1,3)。提交四条边的长度和两组对边平行的计算。","Plot a face with corners (0,0), (3,1), (4,4), (1,3). Submit the four side lengths and a calculation showing both pairs of opposite sides are parallel."],
      [112,"在立方体上为每组平行棱画一条绕行面带。交一张面与面带的对应表，检验每个面会被标几次。","Trace a belt of faces for each edge direction of a cube. Submit a face-by-belt table and check how many times each face appears."],
      [114,"从原点画三支箭头 (2,0)、(0,2)、(2,2)。每支取零次或一次，枚举向量和。交点集图，标出不同选择得到的同一点及外围凸多边形。","Draw arrows (2,0), (0,2), (2,2) from the origin. Plot all sums using each arrow zero or one time. Mark the coincident sums and outline the convex hull."]
    ]
  },
  {
    title:["把斜面剪回长方形","Rearrange a slanted face into a rectangle"],
    page:119, explore:122,
    project:["在方格纸上画底 6 格、高 4 格、上边右移 2 格的平行四边形。剪下左边的三角形移到右边，或用箭头画出移动过程。交拼前拼后面积，再画一个等底等高但更斜的例子复核。","Draw a parallelogram on grid paper with base 6, height 4 and the top shifted right 2. Move the left triangle to the right, with scissors or arrows. Submit both areas and check with a more tilted example of the same base and height."],
    activities:[
      [120,"画一块对角线长 6 和 8 的菱形面板，沿两条对角线分块。交四块面积之和，并用外接长方形的面积减去四角复核。","Draw a rhombus with diagonals 6 and 8. Sum the areas of the four pieces cut by the diagonals. Check by subtracting the corners of the enclosing rectangle."],
      [121,"把三角面板的三条边都放大到原来的 1.5 倍。若原面积为 12 平方格，交新面积和一个用底、高验证倍率的算式。","Scale every side of a triangular panel by 1.5. Its original area was 12 square units. Give the new area and show the scale factor using base and height."]
    ]
  },
  {
    title:["球挨着球，空隙在哪里？","Where are the gaps between spheres?"],
    page:123, explore:132,
    project:["用等大纸圆片或圆规画三排相切圆，每排五个。先纵横对齐，再把中间一排平移半个直径并减小行距至相切。交两张圈出空隙的图和中排第三个圆的接触数，注明这里只比较平面层。","Use equal paper discs or draw three rows of five touching circles. Begin with aligned columns. Shift the middle row half a diameter and narrow the row spacing to tangency. Mark gaps in both drawings and count the third middle-row disc’s contacts, restricting the comparison to one layer."],
    activities:[
      [125,"用 12 个单位立方体画出两种不同尺寸的实心长方体。交尺寸表和两个模型的外露单位面数，标出一对藏在内部的面。","Sketch two solid rectangular blocks of different dimensions using 12 unit cubes each. List dimensions and exposed unit faces, and identify one hidden pair of faces."],
      [128,"三个半径为 1 的球两两相切。画过三个球心的截面，标出球心三角形各边长度，并圈出截面上的空隙。","Three unit spheres touch pairwise. Draw the section through their centres, label the sides of the centre triangle and outline the gap in the section."],
      [130,"画边长为 2 的面心立方晶胞，以一个角为原点。列出三个相邻面心的坐标和到原点的距离，另画一张图标出这些点在哪些相邻晶胞中重复。","Draw a face-centred cubic cell of side 2 with one corner at the origin. List the coordinates and distances of the three adjacent face centres. Mark which neighbouring cells share these points."]
    ]
  },
  {
    title:["底面不变，能装多少？","One base, different capacities"],
    page:135, explore:138,
    project:["在方格纸上画一个边长 6 格的立方体。把中心与八个角连起来，用不同颜色描出以六张面为底的六个锥体。交一张分解图，用六份体积之和核对每个锥体的底面积与高。","Draw a cube of side 6 on grid paper and join its centre to all eight corners. Colour the six pyramids based on its faces. Submit the dissection and check the base area and height of each pyramid against the sum of their volumes."],
    activities:[
      [136,"给 2×3×4 的纸盒设计两种放大方案，一种只把高加倍，一种把三边都加倍。交两组尺寸和体积倍率，标出保持不变的量。","Enlarge a 2 × 3 × 4 box in two ways, doubling only its height or doubling every dimension. Report the new dimensions, volume factors and quantities held fixed."],
      [137,"固定一个 4×4 的方形底面，分别把顶点放在中心和一个角的正上方 6 格。画两个锥体的垂线，列式比较体积。","Keep a 4 × 4 square base fixed. Place one apex 6 units above its centre and another 6 units above a corner. Mark the perpendicular heights and compare the volumes by calculation."]
    ]
  },
  {
    title:["给桌面穹顶配齐每根杆","Budget the struts of a tabletop dome"],
    page:139, explore:147,
    project:["用纸条或铅笔做一个桌面穹顶草模。在正六边形底环中心正上方设一个顶点，连到六个底角，再在每条斜棱的中点连出腰环。交分层用料图，按接头度数复算分段后的杆数。","Use paper strips or a pencil sketch for a tabletop dome. Join an apex above the centre of a regular hexagonal rim to all six corners. Connect consecutive sloping-edge midpoints to form a belt. Submit a layer inventory and use joint degrees to verify the split strut count."],
    activities:[
      [142,"把带底环的六边形锥顶整体竖直抬高一格，在原位置另补一个底环，给两环对应点之间补杆。交新增面带的展开草图和新增杆件清单。","Lift a hexagonal pyramid roof and its rim one unit vertically. Add another rim at the original height and connect corresponding vertices. Sketch the new belt unfolded and list all extra struts."],
      [144,"在纸上将底环有 8 条边、顶点只有一个的单层锥顶分成三角片。交一张给接缝编号的图，区分外沿杆和两片共用的杆。","Sketch a single-layer roof with an eight-edge rim and one apex. Number the seams between triangular panels and distinguish rim struts from those shared by two panels."],
      [146,"画两个同轴、顶点上下对齐的六边形环，给上下对应点各加一根连接杆。再给每个侧格加一道斜撑。交加撑前后两份杆数表。","Draw two coaxial hexagonal rings with vertices vertically aligned. Join matching vertices and then brace each side panel with one diagonal. Submit the strut counts before and after bracing."]
    ]
  },
  {
    title:["用三列数字传递一个模型","Send a model in three columns"],
    page:149, explore:156,
    project:["用方格纸画出各坐标分别取 0 或 2 的八个空间点，编号后只把坐标表交给同伴。约定距离为 2 才连杆。收回对方的棱表，用每个顶点的度数和一条体对角线的长度检查还原结果。","On grid paper label the eight points whose coordinates are independently 0 or 2. Give a partner just the coordinate table and the rule to join points at distance 2. Collect their edge list and verify the vertex degrees and one body diagonal."],
    activities:[
      [151,"一个正八面体的顶点是三条坐标轴上距原点 3 的点。交六行坐标表，用两种点对的距离区分相邻点和相对点。","A regular octahedron has vertices 3 units from the origin on the coordinate axes. Submit six coordinate rows and distinguish adjacent from opposite vertices using two pair distances."],
      [153,"把线段 (1,2,0) 到 (3,0,4) 的两端都平移 (2,−1,1)。分别先取中点再平移、先平移再取中点，交两条计算路径。","Translate the segment from (1,2,0) to (3,0,4) by (2,−1,1). Show two calculations, translating the midpoint directly and taking the midpoint after translation."]
    ]
  },
  {
    title:["交叉处要装接头吗？","Does a crossing need a joint?"],
    page:159, explore:169,
    project:["在纸上画一个正五边形，隔一个顶点连线直到闭合。用透明纸描两份，或并排重画。第一份只标原顶点，第二份让每个交点都成为新接头。交两张点数、边数和顶点度数表。","Draw a regular pentagon and connect every second vertex until the path closes. Trace or redraw it twice. Mark only the original vertices in one copy and turn every crossing into a joint in the other. Submit counts of vertices, edges and vertex degrees for both."],
    activities:[
      [161,"把正六边形顶点依次编号 0 到 5，每步跨两格。画出从 0 和从 1 出发的路线，交访问顺序和各自首次回到起点的步数。","Number a regular hexagon’s corners 0 to 5 and advance two positions at a time. Draw the paths from 0 and 1. List their visits and first return times."],
      [163,"某正星形多面体有 12 张五角星面，每张沿星线走五条整边，每条整边归两面。交整棱计数式，并画出一个不拆边的交叉示意。","A regular star polyhedron has 12 pentagram faces, each with five whole edges shared in pairs. Count whole edges and sketch a crossing where the edges remain unsplit."],
      [166,"有人只凭所有面都是正多边形就判为均匀多面体。画一个所有棱等长的正方形底棱锥，交锥顶与底角的面序，检验是否存在把两者互换的对称。","A student claims regular faces alone imply a uniform polyhedron. Draw a square pyramid with all edges equal. Compare the face cycles at its apex and a base corner to test whether a symmetry can exchange them."]
    ]
  },
  {
    title:["给立方体多添一个方向","Give a cube another direction"],
    page:173, explore:182,
    project:["在纸上画两个相同的立方体图，用三个二进制位给各自的顶点定位，再分别添首位 0 或 1。连接只差首位的点。交四维超立方体的投影图，用四位地址检查每条边，并标出一次投影交叉。","Draw two cube diagrams on paper, labelling each corner by three binary coordinates. Prefix the labels with 0 on one cube and 1 on the other. Join pairs differing only in that bit. Submit a tesseract projection, check edges by their labels and mark a crossing created by projection."],
    activities:[
      [175,"从 0000 走到 1111，每步只改一位。交两条不同的最短路线，并用必须改变的位数说明为什么不能更短。","Walk from 0000 to 1111 by changing one bit per step. Give two different shortest paths and justify minimality by counting positions that must change."],
      [178,"四维单形的五个顶点两两连边。用五个字母写出所有三角面，每个面只记一次。交清单，再按每条边属于几张三角面核对。","All pairs of the five vertices of a 4-simplex are joined. List each triangular face once using five letters. Check your list by counting triangles incident to each edge."],
      [179,"在四维空间列出恰有一个坐标为 ±1、其余为 0 的点。给每个点配上对点，提交从 (1,0,0,0) 到其余各点的距离分类表。","List the 4D points with exactly one coordinate equal to ±1 and the rest zero. Pair opposites. Classify the other points by distance from (1,0,0,0)."],
      [180,"正一百二十胞体由 120 个正十二面体胞组成，每张五边形面由两个胞共用。交一张从单胞面数到不同五边形总数的换算卡，标出重复计数的环节。","The regular 120-cell has 120 dodecahedral cells, with each pentagon shared by two cells. Convert the per-cell face count to the number of distinct pentagons and flag the double counting."]
    ]
  },
  {
    title:["沿原来的面继续走","Beyond the edges of a face"],
    page:183, explore:188,
    project:["在方格纸上画一个正五边形，用直尺把每条边向两端延长到与不相邻边的延长线相交。交原图与星形叠图，用相同颜色追踪每条原直线，再标出一处会破坏共线性的随意加尖。","Draw a regular pentagon on paper. Extend each side in both directions to meet the lines of nonadjacent sides. Submit the original and star together, colouring each supporting line consistently. Mark one arbitrary spike that would break collinearity."],
    activities:[
      [184,"沿立方体的六个面向外延展平面。选三张不含平行对的面，交它们的公共点，并解释这样的选择会不会产生原顶点之外的新尖点。","Extend the six face planes of a cube. Choose three with no parallel pair. Mark their common point and explain whether such triples can make a new tip beyond the original corners."],
      [186,"正八面体的各面在 ±x±y±z=1 的八个平面上。代入 (1,1,1)，列出经过它的所有面平面，用坐标检验它是否在原立体外。","A regular octahedron’s faces lie in the eight planes ±x±y±z=1. Substitute (1,1,1), list the planes through it and use coordinates to test whether it lies outside the solid."]
    ]
  },
  {
    title:["小副本越来越多，材料呢？","More copies, less material?"],
    page:191, explore:198,
    project:["在纸上给正四面体的四个角编号。每轮只保留各角处边长减半的四个相似小四面体，用编号串给第二轮的小块做地址卡。交全部卡片和两轮总体积比例，说明哪些接触不影响体积相加。","Number a regular tetrahedron’s corners on paper. At each step retain four half-edge copies at the corners. Use strings of corner numbers as address cards for the second generation. Submit all cards, both volume fractions and an explanation of why contacts permit volume addition."],
    activities:[
      [192,"每轮把一段线三等分，去掉中间开段。画前两轮，交线段条数、单段长度和总长度表，预测第三轮。","Trisect each segment and remove its open middle third. Draw two rounds. Tabulate the number of segments, individual lengths and total length, then predict round three."],
      [194,"连接正四面体各棱中点，标出四个角块。画出中央空出的多面体，交它的顶点数与体积占原体积的比例。","Join adjacent edge midpoints of a regular tetrahedron to mark four corner pieces. Sketch the central void and give its vertex count and share of the original volume."],
      [196,"把立方体切成 3×3×3，去掉至少两个坐标处在中间层的小块。交三张分层图和首轮剩余体积比例，再算同样操作两轮后的比例。","Divide a cube into 3 × 3 × 3 parts. Remove any part with at least two coordinates in the middle layer. Submit three layer diagrams and the volume fractions remaining after one and two rounds."]
    ]
  },
  {
    title:["把两本账合成一条证明","From two tallies to one proof"],
    page:199, explore:204,
    project:["在纸上画一个正方形底的棱锥，把底面添一条对角线。先按三角面求全部面角和，再按顶点写总角亏。交含 V、E、F 的推导，用欧拉关系核对结果，说明添线前后角亏为何相同。","Sketch a square pyramid on paper and draw one base diagonal. Sum all face angles by triangles, then write the total angular deficit by vertices. Submit a derivation using V, E and F, check it with Euler’s relation and explain why the diagonal preserves the deficit."],
    activities:[
      [200,"把立方体棱图画成内外两方框，接起对应角，计入外部区域。依次删除三条仍在回路上的边，交每步的 V、E、F 表，说明连通性为何保留。","Draw the cube graph as nested squares with matching corners joined. Count the outer region. Delete three edges one by one, each still on a cycle. Record V, E and F at every step and explain why connectivity survives."],
      [203,"对封闭凸多面体，把每个 n 边形的内角和写成 (n−2)×180°。交一行说明边数总和为何是 2E，再把顶点总角亏化成 V−E+F 的倍数。","For a closed convex polyhedron use (n−2)×180° for each n-gon’s angle sum. Explain in one line why the side counts sum to 2E. Express the total vertex deficit as a multiple of V−E+F."]
    ]
  },
  {
    title:["给同伴留一座可复查的模型","A model a partner can audit"],
    page:205, explore:205,
    project:["用方格纸和彩笔设计两座同底的四棱锥，一座顶点在底面中心正上方，另一座顶点横移两格，高度不变。提交坐标、连杆表和一条关于体积或棱长的猜想。让同伴只凭数据重画，交回一项核算和一条支持或推翻猜想的证据。","Use grid paper and coloured pencils to design two square pyramids with a common base. Place one apex above the centre and shift the other two squares sideways at the same height. Submit coordinates, an edge list and a conjecture about volume or edge length. Have a partner reconstruct from the data and return a calculation with evidence for or against the conjecture."],
    activities:[]
  }
];

const zomeInquiry = {
  1:{
    prior:["把纸盒沿接缝拆开，同一个角在纸上会出现几次？","When you cut a box open along its seams, how many copies of one corner might you see?"],
    plan:["先试折哪两片，最容易看出屋顶的哪两条边会相遇？","Which two panels would you fold first to predict a pair of matching roof edges?"],
    probe:["两条边一样长就能配成一对吗？","Is equal length enough to make two edges a matching pair?"],
    reflect:["如果按每张纸片的边数备杆，合拢后哪些杆要重新清点？","If you budget struts by panel sides, which struts need a recount after folding?"]
  },
  2:{
    prior:["屋顶接缝的配对办法能用在没有底边开口的外壳上吗？","How would you pair seams on a shell with no opening at the base?"],
    plan:["手里只有几张面卡，先拼一条棱还是一个顶点更便于估算用量？","With only a few face cards, would you build around an edge or a vertex to estimate the supplies?"],
    probe:["若同伴漏算一根杆，数哪些接头上的杆端能查出来？","If a partner missed one strut, which joints could you check for missing strut ends?"],
    reflect:["两种外壳用杆一样多，就能在一个顶点拼上同样多的面吗？","If two shells use the same number of struts, must equally many faces meet at a corner?"]
  },
  3:{
    prior:["围住一个顶点时，三角面与五边面各占多大的角？","How much of a turn does each regular triangle or pentagon take up around a vertex?"],
    plan:["先固定面片种类还是片数，更容易找出刚好铺平的情形？","Would you fix the shape or the number of pieces first to find a flat arrangement?"],
    probe:["给一个角留出了缺口，凭什么说整个外壳一定能合拢？","If one corner has a gap, what grounds do you have for saying the whole shell will close?"],
    reflect:["要从一个角查到整个外壳，怎样用面和棱的总数排除不可能的拼法？","How could face and edge totals rule out a shell that seems possible at one corner?"]
  },
  4:{
    prior:["角片拼成外壳时，怎样认出两张面卡上画的是同一条棱？","As the shell closes, how can you tell that two cards show the same edge?"],
    plan:["给一条侧棱取什么名字，能让两份清单都找得到它？","What name would let you find one side edge on both lists?"],
    probe:["揭掉棱柱的一个底面后，原来的计数方法在哪些棱上失效？","If you remove one base of the prism, where does the old counting rule fail?"],
    reflect:["转动模型后，怎样用端点的去向追踪原来那条棱？","Once the model turns, how can the destinations of its endpoints help you track an edge?"]
  },
  5:{
    prior:["转动贴过标签的纸盒，角上的字母和原来占的位置哪个跟着动？","When you turn a labelled box, what moves with it, the letter or the place it occupied?"],
    plan:["从哪一个角开始追踪，最容易区分绕面心转和绕体对角线转？","Which corner would you track to tell a turn about a face axis from one about a body diagonal?"],
    probe:["有一个角回到原位，就能断定所有字母都归位了吗？","If one corner comes home, must every letter be back in place?"],
    reflect:["转动前后点、棱、面数都没变，若在面上添一条分界线呢？","Does splitting a face preserve vertex, edge and face counts as a turn does?"]
  },
  6:{
    prior:["转动只让原顶点换位置，在棱上插一个点会改动哪些计数？","Which counts change if you insert a vertex on an edge instead of moving the existing vertices?"],
    plan:["只记改动前后的差值，先试分一张面还是分一条棱？","If you record only the changes, would you first split a face or an edge?"],
    probe:["把方格纸的对边粘合时，你的算法有没有把同一个角算了好几次？","When opposite grid edges are joined, does your count include several copies of one corner?"],
    reflect:["有的量每一步都不变，怎样识别一个只是在逐渐靠近定值的比？","How could you distinguish an unchanging ratio from one that only approaches a fixed value?"]
  },
  7:{
    prior:["像查点、棱、面数那样逐步记账，两根纸条换成下一对时什么最值得比？","As in the counting table, what would you compare from one pair of strips to the next?"],
    plan:["要看出相邻两个比谁大，你会画长方形还是保留分数？","Would you use rectangles or exact fractions to compare two successive ratios?"],
    probe:["小数表里两行读数一样，怎样查明是否只因舍入？","If two entries in the decimal table agree, how can you test whether rounding hid a difference?"],
    reflect:["有限几行里出现了规律，凭什么预测它会一直延续？","What would justify extending a pattern beyond the few rows you have checked?"]
  },
  8:{
    prior:["纸条表的前几行可能误导人，星带的前几格又能说明多少？","Could the first few stars mislead you as the first few strip ratios might?"],
    plan:["若同伴猜周期是六格，你会挑哪颗星检验这次平移？","If a partner proposes a period of six cells, which star would you use to test the shift?"],
    probe:["排除了六格平移，怎样让同一理由也能检验一个任意大的周期？","After ruling out six cells, how could you test a proposed period of any size?"],
    reflect:["抹去所有星号，只记录每块砖挨着谁，怎样把这层关系画出来？","After erasing the stars, how would you draw a record of which tiles share an edge?"]
  },
  9:{
    prior:["在铺砖图上，两块砖只碰到一个角，算不算共边的邻居？","On a tiled floor, do two tiles touching only at a corner count as edge neighbours?"],
    plan:["先挑纸盒的一张面还是一个角，最容易看清新图里的一圈连线？","Would you start at one face or one corner of a box to trace a loop in the new figure?"],
    probe:["若同伴把两个相对面心也连起来，哪条原棱能为这条线作证？","If a partner joins opposite face centres, which original edge could justify that link?"],
    reflect:["知道一个旧顶点周围有几张面，够不够判断把它们摊开后还差多少角度？","Is the number of faces at an old vertex enough to predict the gap when you flatten them?"]
  },
  10:{
    prior:["沿着面心回路走一圈，哪些面上的角属于你围住的那个顶点？","As you follow a loop of face centres, which face angles belong to the vertex inside?"],
    plan:["怎样在同一张图上标清缺口、恰好铺平和重叠三种情形？","How would you mark a gap, a flat fit and an overlap on the same diagram?"],
    probe:["小方块移走后，只从正上方看会漏掉哪些接到观察点的面？","After one cube is removed, which faces at the marked point might a top view miss?"],
    reflect:["只知道一个角的角亏，能认定它就是立方体的直角顶点吗？","Can the deficit alone identify a corner made of three right angles as on a cube?"]
  },
  11:{
    prior:["要认出立方体的角，除了数有几条棱相接，还要检查什么？","Beyond counting the edges at a corner, what must you check to recognise a cube corner?"],
    plan:["从一个带正负号的顶点出发，怎样挑出三条候选棱来检验？","Starting at one vertex with signed coordinates, how would you select three candidate edges to test?"],
    probe:["若每张五边形面都随意选一条对角线，仅凭总数能保证拼成立方体吗？","If each pentagon contributes a diagonal at random, does the total guarantee a cube?"],
    reflect:["改用立方体的棱中点作新顶点，怎样查清新顶点周围各张面的来历？","If cube edge midpoints become vertices, how would you trace the faces around each new vertex?"]
  },
  12:{
    prior:["在立方体上圈出一条棱，它的两个端点和两侧的面各在哪里？","Once you mark an edge of a cube, where are its endpoints and the faces on either side?"],
    plan:["你会怎样给中点周围的新面做标记，才不会丢掉相邻次序？","How would you label the new faces at a midpoint to preserve their order?"],
    probe:["若两圈面角和相等，找一对相邻面能否检验两种面序是否相同？","If two angle sums agree, can a pair of neighbouring faces help test whether the cycles match?"],
    reflect:["同伴照面序搭出了模型，还要量哪些长度才能按比例复制它？","If a partner matches the face cycles, what lengths still need measuring for a scale model?"]
  },
  13:{
    prior:["把图上的顶点换成有大小的接头，线段的端点该落在哪里？","When a drawn vertex becomes a physical joint, where should the measured segment end?"],
    plan:["验证两副支架相似时，你想先比哪一对边或哪一对角？","Which pair of sides or angles would you compare first to test the two braces for similarity?"],
    probe:["球的大小不变时，把外露杆长加倍，球心距也会加倍吗？","If the balls stay the same size, does doubling the visible strut length double the centre spacing?"],
    reflect:["沿原方向换一根长杆，哪些关于夹角和平行的判断仍然成立？","If you fit a longer strut in the same direction, which angle and parallelism claims survive?"]
  },
  14:{
    prior:["若只按杆的方向分组，长短不同或箭头相反会影响分组吗？","When grouping parallel struts, should length or the way the arrow points matter?"],
    plan:["先在正方体上试走一圈，你会怎样标记入口，判断何时绕回原处？","On a cube, how would you mark your starting edge so you can tell when the belt closes?"],
    probe:["同一张面同时出现在两张面带清单上，一定是重复记错了吗？","If one face appears on two belt lists, must it be a counting mistake?"],
    reflect:["把面带上的一张平行四边形推得更斜，哪些条件能让面积保持不变？","If a parallelogram in the belt leans farther, what conditions would keep its area fixed?"]
  },
  15:{
    prior:["两条平行边之间，哪一种量法给出剪拼后长方形的高？","Which measurement between parallel sides gives the height of the rearranged rectangle?"],
    plan:["先画哪条剪线，能让剪下的角正好补到另一边？","Where would you cut so the corner fits exactly on the other side?"],
    probe:["上边横移的距离超过底边长，原来的一刀剪法还适用吗？","If the top shifts by more than the base length, will the same single cut still work?"],
    reflect:["换成两排相切圆片，错开上排还能保持原来的行距和上下排相切吗？","If you stagger two rows of touching discs, can you keep both the row spacing and contact between rows?"]
  },
  16:{
    prior:["像量平行线距离那样量行距，圆片上该选哪些点来画两条线？","To measure row spacing as a distance between parallel lines, which points on the discs would you use?"],
    plan:["若只留三个圆片，你会怎样摆出能决定错排行距的那一组？","With just three discs, how would you model the spacing of staggered rows?"],
    probe:["用边角处的圆片代替中间的圆片计数，你的接触数还可信吗？","Would a contact count at a corner disc fairly represent one in the middle?"],
    reflect:["同样多的小方块能拼出不同外形，怎样分开比较外露面积与所占体积？","How would you compare exposed area and volume separately for different arrangements of the same cubes?"]
  },
  17:{
    prior:["从数单位方块改成分割大立方体，怎样确认每一份都只算一次？","When you switch from counting unit cubes to dissecting one cube, how can you count each part just once?"],
    plan:["要比较各个锥体的大小，你会先找对称关系还是画出各自的高？","Would you look for symmetry or draw the heights first to compare the pyramids?"],
    probe:["若公共顶点偏离立方体中心，原来等分体积的理由还成立吗？","If the common apex moves off the cube centre, does your equal-volume argument still hold?"],
    reflect:["把锥顶横移而保持垂高，体积和斜杆长度会一起保持不变吗？","If the apex shifts sideways at a fixed height, must both volume and sloping strut lengths stay fixed?"]
  },
  18:{
    prior:["把上次的锥体只留下棱，哪些杆围成底环，哪些杆通向顶点？","With only the edges of the pyramid left, which struts form the rim and which reach the apex?"],
    plan:["先画一片侧面，怎样标记它与下一片共用的杆？","If you start with one side panel, how will you mark the strut it shares with the next panel?"],
    probe:["在斜棱中间加了接头，仍按一根完整的杆备料会漏掉什么？","If a joint divides a sloping edge, what would a one-strut tally miss?"],
    reflect:["两组的杆数相同，要让同伴重搭同一座穹顶，还得告诉他什么？","If two domes have equal strut counts, what else must a partner know to rebuild yours?"]
  },
  19:{
    prior:["从穹顶用料单改成接头坐标表，同伴凭什么判断哪两个点之间装杆？","With joint coordinates in place of a dome inventory, how can a partner decide which points to join?"],
    plan:["先固定一个角，怎样用最少的几类距离检验连线规则？","Starting at one corner, which distinct distances would you use to test the joining rule?"],
    probe:["若每个点的邻居数都对，怎样找出一条接错端点的杆？","Even if every vertex has the right degree, how could you spot a strut with the wrong endpoints?"],
    reflect:["两根杆在纸上相交，怎样用坐标表和连杆表判断那里有没有接头？","When two struts cross on paper, how could the coordinate and edge lists settle whether there is a joint?"]
  },
  20:{
    prior:["同一张投影图能配上两份不同的连杆表吗？","Could one projected drawing fit two different edge lists?"],
    plan:["先只给一处交叉加接头，怎样记录被它改动的线段？","If you add a joint at just one crossing, how will you record the affected segments?"],
    probe:["若只把点数加一而保持边数不变，核对杆端时会发现什么？","If you add one vertex but leave the edge count unchanged, what happens when you check the strut ends?"],
    reflect:["画更高维的模型时，怎样给点取名才能摆脱投影交叉的干扰？","How could you label higher-dimensional vertices so projected crossings no longer confuse you?"]
  },
  21:{
    prior:["立方体两角的三位地址能告诉你什么，纸上的远近又能告诉你什么？","What do two cube corners’ three-bit labels tell you compared with their distance on paper?"],
    plan:["想试验添一位地址的办法，先从线段还是正方形开始更方便？","Would you start with a segment or a square to test what adding one bit does?"],
    probe:["看起来相邻的两个点若有两位不同，哪条连线规则该优先？","If two points look adjacent but differ in two bits, which rule should decide whether to join them?"],
    reflect:["除了核对地址，怎样用方程检验图上一个交点是否真在几张平面上？","Beyond checking labels, how could equations test whether a drawn intersection lies on several planes?"]
  },
  22:{
    prior:["检验一个点时，落在面的延展平面上和落在原来的面内有什么区别？","When checking a point, how does lying on a face plane differ from lying on the face itself?"],
    plan:["先在平面图上延长哪两条边，最容易检验画出的尖点？","Which two sides would you extend first in a flat drawing to check a proposed tip?"],
    probe:["一根尖刺看起来很对称，怎样用直尺找出它偏离原边的地方？","How could a ruler expose a break in alignment on a spike that looks symmetric?"],
    reflect:["把延长边改成在每个角保留小副本，怎样用坐标核对缩小的比例？","If you keep a small copy at each corner instead of extending edges, how could coordinates verify its scale?"]
  },
  23:{
    prior:["把一块立体的棱长减半，能沿用线段长度的倍率估算体积吗？","If you halve a solid’s edge lengths, can you use the length factor for its volume?"],
    plan:["从第一轮切分开始，你会分别记录哪些量来预测下一轮总量？","After the first round of cuts, which quantities would you track separately to predict the next total?"],
    probe:["若两个小副本只在一点接触，体积相加时有没有重复的部分要扣除？","If two copies touch at one point, should anything be subtracted when adding their volumes?"],
    reflect:["从前两轮猜出的关系，怎样借一个任意小块说明每轮都适用？","How could one arbitrary piece justify a rule for every round after you have tried just two?"]
  },
  24:{
    prior:["把先前的面边计数和顶点角亏放在一起，哪个量能从两边计算？","What can you count both from the faces and from the deficits at the vertices?"],
    plan:["先把一个四边形面分成两片，你会保留哪些角标记来追踪变化？","If you split one quadrilateral face in two, which angle marks would help you track the change?"],
    probe:["去掉底面后，证明里哪一步还假定每条棱都有两个邻面？","After you remove the base, which step still assumes two faces meet at every edge?"],
    reflect:["若只把锥顶横移，怎样用总角亏复核模型，又有哪些尺寸仍需另查？","After a sideways shift of the apex, what can total deficit check and which dimensions still need measuring?"]
  },
  25:{
    prior:["总角亏相同的两座锥体，哪些数据能让同伴认出偏移的那一座？","If two pyramids have equal total deficit, what data would let a partner identify the shifted one?"],
    plan:["只改变锥顶的一个坐标，你想先追踪哪条棱来提出猜想？","If you change just one coordinate of the apex, which edge would you track to form a conjecture?"],
    probe:["同伴若只复算你挑的那条棱，可能错过怎样的反例？","What counterexample might a partner miss by checking only the edge you chose?"],
    reflect:["固定正方形底面和垂高，锥顶放在哪里能使最长的斜杆尽可能短？","For a fixed square base and height, where should the apex go to make the longest sloping strut as short as possible?"]
  }
};
