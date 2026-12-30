"use strict";

const expeditionCards = {
  point:[
    ["倒着找宝箱","Backtrack the treasure"],
    ["在方格纸上，东和北为正。从暗门向东3格、南2格、再西1格，在(4,2)找到宝箱。暗门在哪里？","On a grid, east and north are positive. From a hidden door go 3 east, 2 south and 1 west to (4,2). Locate the door."],
    ["标出每次转弯的坐标，按原指令复走。","Label each turn and check the route forwards."],
    ["把第二段改为北2格，终点不动。","Change the second leg to 2 north. Keep the endpoint."]
  ],
  metric:[
    ["无人机选站","Air rescue"],
    ["在方格纸上标P(1,4)、A(0,0)、B(4,2)。从P拉直线到两站，先算再用线绳比远近。","Plot P(1,4), A(0,0) and B(4,2). Predict which station is closer to P, then compare straight lengths with string."],
    ["两条线各写出横纵差的平方和，核对长短顺序。","Check both sums of squared offsets against the string ranking."],
    ["只把B移到(5,1)，重排两站。","Move only B to (5,1) and rerank."]
  ],
  grid:[
    ["三步送达圈","Three steps from home"],
    ["在7×7格点正中放一枚硬币。每步只走上下左右，圈出最少恰好走3步才能到的点。","Put a coin at the centre of a 7×7 dot grid. Mark every dot whose shortest trip takes exactly 3 steps, moving up, down, left or right."],
    ["逐行写出点数，任选两点画最短路。","Count marked dots by row. Trace shortest paths to two of them."],
    ["允许每步斜走一格，用另一颜色重画。","Allow diagonal steps too. Mark the new set in another colour."]
  ],
  lower:[
    ["六步通行证","Six-step pass"],
    ["从(1,4)到(4,2)只走横竖格。y=3这一行只开放(0,3)。画出最短路，判断6步够不够。","Travel from (1,4) to (4,2) along grid lines. Only (0,3) is open on row y=3. Draw a shortest path. Are 6 steps enough?"],
    ["分别给出到门和出门后的最低步数，用实走步数核对。","Give a lower bound for each leg through the gate and check against a route."],
    ["把唯一的门移到(2,3)，重算预算。","Relocate the only gate to (2,3) and check the budget."]
  ],
  graph:[
    ["断桥巡查","Broken bridge"],
    ["用5个瓶盖代表A到E。按AB、BC、CA、CD、DE画双向桥，每次只拆一座，找出所有会让A到不了E的桥。","Label five caps A to E. Draw two-way bridges AB, BC, CA, CD and DE. Which single removals cut A off from E?"],
    ["列出每个点的邻点，逐桥试拆并记录可达点。","List neighbours and record the reachable dots after each removal."],
    ["加一座BE桥，再逐座检查。","Add bridge BE and repeat the checks."]
  ],
  frontier:[
    ["车站候车队","Waiting room"],
    ["画双向线AB、AC、BD、CD、CE。从A开始，取队首展开，按字母顺序把未发现邻点排到队尾。做3次。","Draw two-way links AB, AC, BD, CD and CE. Queue A. Three times, expand the front card and append unseen neighbours alphabetically."],
    ["每次分栏记录已展开、排队中、未发现的字母，查重。","After each turn separate expanded, waiting and unseen cards. Check for duplicates."],
    ["把入队顺序改成逆字母序，比较第三次展开谁。","Append neighbours in reverse order. Compare the third card expanded."]
  ],
  dfs:[
    ["密室岔路","The hidden corridor"],
    ["画双向通道AB、AC、BD、DE、BG、CG。从A深搜G，遇岔路按字母先后选未到过的房间，走不通就退回。","Draw two-way passages AB, AC, BD, DE, BG and CG. Search from A for G, always visiting the first unseen neighbour alphabetically. Backtrack at dead ends."],
    ["用虚线标出回退，另写找到G时仍在路径上的房间。","Mark retreats with dashes and list the path still active at G."],
    ["只在A处先选C，重数全部移动。","Choose C first at A only. Count all moves again."]
  ],
  bfs:[
    ["广播接力","Radio relay"],
    ["按AB、AC、BD、CE、DF、EF画双向线。A在第0拍收到消息。每拍新收到的人在下一拍传给所有未收到的邻居。","Draw two-way links AB, AC, BD, CE, DF and EF. A receives the message at tick 0. Each new recipient passes it to all uninformed neighbours on the next tick."],
    ["写每个点首次收到的拍数，回溯到F的最短传递链。","Mark each first arrival tick and trace a shortest chain to F."],
    ["加一条BF，圈出到达时间改变的点。","Add BF and circle every changed arrival time."]
  ],
  state:[
    ["蚂蚁存档","Ant checkpoint"],
    ["白格右转、黑格左转，再翻原格、前进一步。全白纸从原点朝北走4步，分别画第0步和第4步的存档。","On white turn right, on black turn left. Flip the old cell and step ahead. Start north at the origin on white paper. Save turns 0 and 4."],
    ["两张图标出黑格、位置和朝向，各续一步核查。","Mark black cells, position and heading on each snapshot. Resume each for one step."],
    ["存档时遮住脚下颜色，写出可能的下一步。","Hide the colour under the ant and sketch the possible next steps."]
  ],
  change:[
    ["谁先翻牌","Flip or turn first?"],
    ["画东右北上的格纸。蚂蚁在黑格(3,2)朝西。黑左白右，先转身再翻原格再前进一步。分三幅画。","Use east right and north up. Start west on a black cell at (3,2). Turn left on black, right on white. Draw the turn, flip of the old cell and forward step."],
    ["每幅标出箭头、被翻的格和当前位置。","Track the arrow, flipped cell and position across the frames."],
    ["先翻原格再看新颜色转身，找第一处分歧。","Flip before reading the colour. Mark the first difference."]
  ],
  local:[
    ["远处的墨点","A distant ink spot"],
    ["画两张白格纸，只在第二张的(1,0)涂黑。都从原点朝北，白右黑左，翻原格再向前，走3步。","Draw two white grids. Blacken only (1,0) on the second. Start north at the origin. Turn right on white or left on black, flip and advance for 3 turns."],
    ["逐步写出实际读到的格子和转向，对齐两条轨迹。","Align the trails and note which cell was read and which turn was made."],
    ["把唯一墨点移到(2,2)，比较前三步。","Move the spot to (2,2). Compare the first three turns."]
  ],
  neighborhood:[
    ["滑窗印章","Sliding stencil"],
    ["写0010100。剪一个能看三位的纸窗，从左滑到右。每次若左右两位不同，就在中间下方写1，否则写0。","Write 0010100. Slide a three-digit paper window along it. Under each centre write 1 if its outer digits differ, otherwise 0."],
    ["记录5个三位输入及各自输出，圈出同输出的不同输入。","List five triples and outputs. Circle unlike inputs with matching outputs."],
    ["只把第4位翻转，标出哪些窗口读到了它。","Flip only digit 4 and mark all windows that read it."]
  ],
  truthTable:[
    ["规则拨盘","Rule dial"],
    ["从111到000倒序列出三位输入。左右不同输出1，否则0。把输出排成八位二进制，最右位权为1。","List triples from 111 down to 000. Output 1 when the ends differ, else 0. Read the outputs as one binary number with weight 1 at the right."],
    ["标出每位权值，写出规则号的加法算式。","Label all place values and show the sum giving the rule number."],
    ["只翻转010行的输出，计算编号变化。","Flip the output for 010 only and measure the change in the rule number."]
  ],
  period:[
    ["巡逻灯重播","Looping lights"],
    ["起始灯号为1。每拍把灯号翻倍，只留个位数。画出前10拍的灯号，找从哪里开始重复。","Start at lamp 1. Each tick double the number and keep only the last digit. Plot 10 ticks and find where repetition starts."],
    ["圈出两段重复，并用转移箭头说明下一段为何相同。","Circle two repeats and use the arrows to justify another repeat."],
    ["只把起始灯号改成5，重找最短循环。","Start at lamp 5 instead. Find the shortest cycle again."]
  ],
  inverse:[
    ["倒放蚂蚁","Reverse the ant"],
    ["白右黑左，翻原格后前进。刚走完一步的蚂蚁在(1,0)朝东，(0,0)现在是黑格。用双色纸片倒放。","Turn right on white or left on black, flip, then advance. The ant now faces east at (1,0). Cell (0,0) is black. Reverse one step with a two-sided token."],
    ["画恢复前后两张图，再正走一步核对位置、颜色、朝向。","Draw both states and replay forwards to check position, colour and heading."],
    ["改成一律涂黑。列出上一步原格的所有可能初色与朝向组合。","Always paint black instead of flipping. List every possible prior colour and heading at the old cell."]
  ],
  all:[
    ["八格通关","Every start counts"],
    ["画四行两列，行是东南西北，列是黑白。黑左白右，检验“任意朝向，换脚下颜色后，两次转向结果相反”。","Make a table of four headings and two colours. Turn left on black and right on white. Do the two colours always give opposite final headings?"],
    ["逐格填转向结果，每行画一对箭头，并说明范围是否查全。","Fill every cell, draw the two arrows for each row and check coverage."],
    ["加入灰色直行，检验“任意两种颜色的结果都相反”。","Add grey for straight ahead. Test whether any two colours give opposite headings."]
  ],
  example:[
    ["黑格数的陷阱","Counting traps"],
    ["用3枚黑片和3枚白片排成一行。挑战“只要黑片数一样，相邻异色对数就一样”。首尾不相接。","Arrange 3 black and 3 white counters in a row. Test the claim that equal black counts give equal numbers of unlike adjacent pairs. Ends do not touch."],
    ["找两种排列，只在异色缝打勾。若要反驳原说法，需要哪两个计数？","Draw two rows and mark unlike pairs. Which counts would disprove the claim?"],
    ["把每行首尾也接起来，重新检验。","Join the ends of each row and test again."]
  ],
  cases:[
    ["翻面质检","Token inspection"],
    ["用黑白棋子记颜色，另放纸箭头记朝向。每次翻面，再把箭头向右转90°。检验两次操作能否完全复原。","Use a two-sided black and white token and a separate arrow. Flip the token, then turn the arrow 90° right. Test whether two moves restore it completely."],
    ["四种朝向各查两种起色，分别记录终色和终向。","Check both starting colours for each of four headings and log the final colour and heading."],
    ["把操作次数改为4，复用原表检查。","Try four moves using the same table."]
  ],
  proof:[
    ["等号审查员","Inspect the equality"],
    ["把“白格转向=右转、黑格转向=左转”写成定义卡。审查“白格朝西转向后朝南”，逐次替换定义。","Make definition cards for white turning right and black turning left. Check “white, facing west, turns south” by substituting one definition at a time."],
    ["把等号两边化到具体方向，注明每步用了哪条定义。","Reduce both sides to headings and name each definition used."],
    ["只换成黑格，保持等号右侧原样重审。","Change only the cell to black and check the same right-hand side."]
  ],
  recursion:[
    ["三角形家谱","Triangle family tree"],
    ["画一个底边长8格的三角形作第0层。每次连接三边中点，只留三个角上的小三角形。每个留下的都再分，做到第3层。","Start at level 0 with a triangle with base 8. Join side midpoints and keep the three corner triangles. Repeat on every survivor to level 3."],
    ["列出每层留下的个数，框出一个母图形及全部子图形。","Tabulate survivors by level and box one parent with all its children."],
    ["每层只分最左边的一个，比较增长速度。","Split only the leftmost triangle per level. Compare growth."]
  ],
  induction:[
    ["两台印图机","Twin printers"],
    ["两台都从一个1起步，边外补0。甲把相邻两数相加，奇数写1、偶数写0。乙在两位不同时写1、相同时写0。各画4行。","Both printers start at 1 and pad edges with zeros. A adds adjacent digits modulo 2. B writes 1 for unequal neighbours and 0 otherwise. Draw 4 rows."],
    ["核对起点，再用四种相邻输入说明任一行相同时下一行会怎样。","Check the start and all four input pairs to justify what follows any matching row."],
    ["乙机左边界改补1，指出推理在哪一格失效。","Pad only B’s left edge with 1. Locate where the argument fails."]
  ],
  parity:[
    ["第七步陷阱","Seven-step trap"],
    ["给5×5格点按横纵坐标和的奇偶染色。棋子每步横或竖走一格，可折返。从(0,0)能否恰走7步到(2,2)？","Colour a 5×5 grid by the parity of x+y. Move one step horizontally or vertically, allowing returns. Can you go from (0,0) to (2,2) in exactly 7 moves?"],
    ["写出每一步后应在的颜色，把第7步与终点核对。","List the required colour after each move and compare move 7 with the target."],
    ["允许全程用一次斜走，重新挑战7步。","Allow one diagonal move on the trip. Try 7 moves again."]
  ],
  xor:[
    ["双控走廊灯","Two-switch hallway"],
    ["用两枚硬币当开关，恰好一枚正面时灯亮。摆齐全部组合，轮流只翻一枚，记录灯的变化。","Use two coins as switches. The lamp lights with exactly one head. Set up every pair, flip one coin at a time and track the lamp."],
    ["画四行灯表，每行标出单翻左边和右边的去向。","Draw a four-row lamp table. Mark both possible one-coin flips from each row."],
    ["改成至少一枚正面就亮，找出读数改变的组合。","Light up with at least one head. Mark the rows that change."]
  ],
  seed:[
    ["纸上随机航线","Seeded flights"],
    ["三角形顶点标A、B、C。从A起，种子取2。每次把数乘2加1再取除以11的余数，按新数除以3的余数0、1、2选A、B、C，走到中点。做5次。","Label a triangle A, B, C. Start at A with seed 2. Update s to (2s+1) mod 11. Use s mod 3 to pick A, B or C for 0, 1 or 2. Move halfway there, five times."],
    ["给出每轮种子值、所选顶点和落点图，能从头重画。","Record each seed value and chosen vertex. Plot the points for a rerun."],
    ["种子仍取2，每次只走四分之一，比较顶点序列和落点。","Keep seed 2 but move one quarter of the way. Compare choices and landings."]
  ],
  sample:[
    ["袋中失踪的颜色","Missing colour"],
    ["袋里放9张白卡、1张黑卡。每次摇匀盲抽一张，看完放回。先抽4次，再续抽到20次。","Put 9 white cards and 1 black card in a bag. Mix, draw unseen and replace each time. Draw 4 times, then continue to 20."],
    ["保留抽取顺序，标出前4次与全部20次的黑卡频率。","Keep the draw order and compare black-card frequencies after 4 and 20 draws."],
    ["把一张白卡换成黑卡，重新做20次并标出样本大小。","Replace a white card with a black card. Run another 20 draws and note the sample size."]
  ],
  model:[
    ["识破双胞胎规则","Tell two rules apart"],
    ["两台机器读三格，通常左右不同就输出1，否则0。唯独乙机读到111时输出1。两端补0，给两机输入00100，各算一行。","Both machines output 1 for unlike outer bits and 0 otherwise. Only B outputs 1 for 111. Pad with zeros and run one row of 00100 through both."],
    ["并排记录每个窗口和输出，注明哪些输入从未受检。","Align each window and output. List patterns the test never used."],
    ["初始行改成01110，检验哪台机器留下不同证据。","Start with 01110 and look for evidence distinguishing the machines."]
  ],
  uv:[
    ["照片取景框","Crop the picture"],
    ["把8×8方格看作照片，左上角(0,0)，右下角(1,1)。以(0.5,0.5)为中心，框出放大4倍时看到的区域。","Treat an 8×8 grid as a photo, from top left (0,0) to bottom right (1,1). Mark the view at 4× zoom centred on (0.5,0.5)."],
    ["标出窗口四角的单位坐标和横跨的原图格数。","Label the four corners in unit coordinates and count source cells across."],
    ["中心右移到(0.75,0.5)，倍率保持不变。","Shift the centre to (0.75,0.5) without changing zoom."]
  ],
  texel:[
    ["放大马赛克","Mosaic magnifier"],
    ["画4×4彩色原图，逐行从左到右编号1至16。把图放大到12×12格，每个屏幕格复制最近原格的颜色。","Draw a coloured 4×4 source mosaic. Number cells 1 to 16 in row order from left to right. Copy the nearest source colour into each square of a 12×12 paper screen."],
    ["圈出第6号纹素对应的全部像素，分别数两种格子。","Outline every pixel from texel 6. Count source and screen cells separately."],
    ["只取原图中央2×2格铺满同一屏幕，重数6号的面积。","Fill the same screen with the central 2×2 source cells. Recount texel 6’s area."]
  ],
  bilinear:[
    ["四站测温","Four weather stations"],
    ["矩形四角气温上排12、20，下排16、32摄氏度。在从左数四分之一、从上数一半处，按距离比例插值。","Corner temperatures are 12 and 20°C on top, 16 and 32°C below. Interpolate a quarter of the way from the left and halfway down."],
    ["分别先横后纵、先纵后横，写出中间量和最后读数。","Compute across then down, and down then across. Show both intermediate steps and results."],
    ["只把右下角升高8℃，比较估计值改变量。","Raise only the bottom right by 8°C. Measure the change in the estimate."]
  ],
  sampling:[
    ["条纹消失术","Vanishing stripes"],
    ["从左往右涂16格黑白相间条纹，第一格黑。从第1格开始，按1、3、5……取样，画出取到的颜色。","Draw 16 alternating black and white cells, starting black. Sample positions 1, 3, 5 and so on. Draw the colours you read."],
    ["用编号对应原格与样本，再画一条采样结果相同的不同底纹。","Match samples to numbered cells. Draw a different pattern with the same readings."],
    ["步长仍为2，改从第2格开始。","Keep stride 2 but start at cell 2."]
  ],
  channel:[
    ["一张桌面三张图","One desk, three maps"],
    ["画2×2桌面。左列深色，右列浅色，上排垫高，右下角磨砂，其余光滑。把颜色、高度、粗糙度分开画。","Draw a 2×2 desktop. The left column is dark, the right light. Raise the top row. Make only the bottom right matte. Draw separate colour, height and roughness maps."],
    ["三图各配图例，读出左上和右下两格的三项属性。","Give each map a key and read all three properties at the top left and bottom right."],
    ["只给右上角刷深色，重画需要改变的图。","Paint just the top right dark. Redraw the maps that need to change."]
  ],
  normal:[
    ["山顶竖箭头","Hilltop arrows"],
    ["十字五格中心高5，左右各3，上下各2，格距0.5。用“左减右、下减上、1”估算法线。画俯视箭头，竖直用点标。","At spacing 0.5, heights are 5 at centre, 3 left and right and 2 above and below. Estimate the normal by (left−right, bottom−top, 1). Draw its top view, using a dot for vertical."],
    ["写出两个高度差和方向三元组，核对箭头。","Show both height differences and the direction triple beside the arrow."],
    ["只把中心升到9，画第二支法线比较。","Raise just the centre to 9. Compare the new normal."]
  ],
  rough:[
    ["同色不同光","Matching paint, different shine"],
    ["画三个同色样片，粗糙度灰度为51、153、204，取值0到255，越亮越粗。给样片排队。","Draw three swatches of one colour. Roughness values are 51, 153 and 204 on a 0–255 scale. Brighter means rougher. Rank them."],
    ["各画一条百分比刻度，说明图例如何决定排序。","Mark each on a percentage scale and use the key to justify the ranking."],
    ["换成越亮越光滑的图例，保留原读数。","Use a brighter-means-smoother key. Keep the same readings."]
  ],
  mae:[
    ["预报员擂台","Forecast face-off"],
    ["四天实测温度为20、21、22、23℃。甲报18、23、20、25，乙报20、21、22、30。用平均绝对误差评比。","Actual temperatures were 20, 21, 22 and 23°C. A predicted 18, 23, 20, 25. B predicted 20, 21, 22, 30. Compare mean absolute errors."],
    ["给每人列出四个绝对差、均值和最大差，注明单位。","Show four absolute errors, the mean and the maximum for each, with units."],
    ["把评判标准改成最坏一天的误差，重排。","Rank by the worst single day instead."]
  ],
  experiment:[
    ["纸桥能承几枚币","Paper bridge trial"],
    ["把两本等厚书隔开10厘米。用两张同样的纸分别平放和折成波浪桥。桥中央每次加一枚相同硬币，直到碰桌或满10枚。","Place two equal-height books 10 cm apart. Bridge them with identical sheets, one flat and one pleated. Add matching coins at the centre until the bridge touches the table or reaches 10 coins."],
    ["记录唯一改变的条件、相同的条件和触桌前枚数，满10枚标明未测上限。","Note the changed factor, controls and supported loads. Flag a limit still unknown at 10 coins."],
    ["仅把跨度改为12厘米，两种桥都重测。","Change only the gap to 12 cm and retest both bridges."]
  ],
  tiling:[
    ["地砖接缝单","Tile seams"],
    ["用6张正方形便签分别铺成2×3和1×6矩形。只算两砖共用的一整条边，每条只记一次。","Lay six square notes as a 2×3 rectangle, then a 1×6 strip. Count only full edges shared by two notes, once each."],
    ["两幅图用两色标横缝和竖缝，各写合计。","Colour horizontal and vertical seams separately and total each layout."],
    ["从2×3图取走一个角砖，标出消失的缝。","Remove one corner tile from the 2×3 layout. Mark lost seams."]
  ],
  noise:[
    ["手绘噪声岭","Value-noise ridge"],
    ["在数轴0、4、8、12处分别写高度2、10、6、2。相邻锚点间用直线补出每个整数位置的高度，高度大于或等于6的格涂黑。","Set heights 2, 10, 6 and 2 at positions 0, 4, 8 and 12. Interpolate linearly at every integer. Shade cells with height at least 6."],
    ["画高度折线和黑白条，数出相邻异色的边。","Plot the profile and shaded strip. Count boundaries between unlike neighbours."],
    ["只将位置4的高度降到4，圈出颜色发生变化的格。","Lower only the height at position 4 to 4. Circle changed colours."]
  ],
  correlation:[
    ["斑马与棋盘","Stripes or checks"],
    ["画两个4×4方阵，各8黑8白。甲用交替黑白列，乙用棋盘格。共边颜色不同就画一道短线。","Draw two 4×4 grids, each with eight cells of each colour. Use alternating columns in A and a checkerboard in B. Mark unlike neighbours sharing an edge."],
    ["分开统计左右与上下异色对，写出它们占全部邻接对的比例。","Count unlike neighbours across and down. Give the fraction of all adjacent pairs that differ."],
    ["把甲旋转90°，检查总数和分方向计数。","Rotate A by 90°. Check the total and both directional counts."]
  ],
  expectation:[
    ["洗牌接缝奖","Shuffle prize"],
    ["两红两蓝四张卡等可能地排成一行，相邻异色就得1分。列出所有不同的颜色排列，算每局平均应得几分。","Shuffle two red and two blue cards uniformly and line them up. Earn one point for each unlike adjacent pair. List all distinct colour orders and find the expected score."],
    ["每种排列标出得分，再用单条缝异色的概率复核期望。","Score each order and cross-check using the probability of a colour change at one gap."],
    ["把首尾也算一条缝，重新估计平均分。","Count the two ends as neighbours too. Recalculate the expected score."]
  ],
  space:[
    ["旋转门上的点","Dots on a swinging door"],
    ["正对纸片，向右为x、向上为y、朝自己为z。标A(2,0,0)、B(2,3,0)。空间轴不动，绕x轴向自己翻起90°。","Fix x right, y up and z towards you. Mark A(2,0,0) and B(2,3,0) on paper. Fold the upper part 90° towards you along the x-axis."],
    ["写出翻前翻后的两组三维坐标，检查到铰链的距离。","Record both sets of 3D coordinates and check distances to the hinge."],
    ["从初始位置向远离自己的方向翻90°。","Start over and turn 90° away from you."]
  ],
  field3d:[
    ["树心偏航","Wandering tree core"],
    ["树心沿z轴，场值是到树心轴的距离。画z=0、12两层横切图，分别标出P(6,8,0)、Q(6,8,12)，单位为毫米。","The core follows the z-axis. Field values are distances to that axis. Sketch slices at z=0 and 12. Plot P(6,8,0) and Q(6,8,12) in millimetres."],
    ["两层图标出树心和测点，写出半径计算式与单位。","Mark core and sample on each slice. Show radius calculations with units."],
    ["只把上层树心移到平面位置(6,0)，按同层距离重算。","Move the upper core to (6,0). Recompute distance within that slice."]
  ],
  section3d:[
    ["给圆筒拍切片","Slices of a tube"],
    ["把纸卷成半径3厘米、高8厘米的空心圆筒，想象只看侧壁。画出拦腰横切和沿轴纵切留下的交线，无需剪开。","Imagine a paper tube of radius 3 cm and height 8 cm. Sketch where its side wall meets a horizontal mid-cut and a vertical cut through its axis. No cutting needed."],
    ["两幅图都标出切面、交线和可核对的尺寸。","Label each cutting plane, its traces and a measurable dimension."],
    ["把纵切面平移到距轴4厘米处，再画交线。","Slide the vertical plane 4 cm away from the axis and sketch its intersection."]
  ],
  projection:[
    ["缩短的影子","Shrinking shadows"],
    ["纸上画一条长8厘米的线段，依次与水平线成0°、60°、90°。向水平线作垂线，量每次的投影长度。","Draw an 8 cm segment at 0°, 60° and 90° to a horizontal line. Drop perpendiculars from both ends and measure each projection."],
    ["画出三组垂足，用8乘对应角的余弦检查读数。","Mark each pair of feet and check the lengths against 8 times the cosine of the angle."],
    ["换成一条4厘米水平线，找出与它投影一样长的旧线段。","Add a 4 cm horizontal segment. Which earlier projection matches it?"]
  ],
  band:[
    ["年轮边界站","Ring borders"],
    ["从树心向外每5毫米划一带，中心属于第1带，落在分界线上归外侧。给半径4.9、5、9.9、10、10.1毫米的样点编号。","Mark bands every 5 mm from the core, starting at band 1. Boundary points join the outer band. Label samples at 4.9, 5, 9.9, 10 and 10.1 mm."],
    ["画一条标清端点归属的数轴，把每个样点放回相应区间。","Mark open and closed ends on a number line and place every sample."],
    ["只把带宽改成2.5毫米，重新贴标签。","Change only the width to 2.5 mm and relabel the samples."]
  ],
  polygon:[
    ["一角出发的扇子","Triangle fan"],
    ["画一个正五边形，从同一顶点连到其余不相邻的顶点。用三角形角和180°推算一个内角。","Draw a regular pentagon. Connect one vertex to all non-neighbours. Use the 180° angle sum of a triangle to find one interior angle."],
    ["给每个三角形编号，分别写总角和与单角的计算式。","Number the triangles. Show calculations for the total and for one angle."],
    ["只把一个顶点向外挪一点，保持凸形。哪些计算仍有效？","Nudge one vertex outwards while keeping the shape convex. Which calculations still hold?"]
  ],
  polyhedron:[
    ["双塔合体","Twin pyramids"],
    ["画一个正方形作腰圈，再在上下各画一个尖顶，分别连到腰圈四角。想象两座四棱锥沿底面粘合，数外面的顶点、棱和面。","Draw a square waist with a tip above and below. Join each tip to all four corners. Count the outer vertices, edges and faces of the joined pyramids."],
    ["用虚线标背面的棱，给外表每个面一个编号，检查贴合处。","Dash the hidden edges, number every outer face and check the join."],
    ["把腰圈换成三角形，保留上下两尖顶再数。","Change the waist to a triangle, keep both tips and count again."]
  ],
  incidence:[
    ["棱的双重账本","Edge accounting"],
    ["一只封闭模型有20个三角形面、12个顶点，每个顶点接5条棱。画出一个面和一处顶点的局部草图，两路推算棱数。","A closed model has 20 triangular faces and 12 vertices with 5 edges each. Sketch one face and one vertex. Count edges by two routes."],
    ["在两份乘法算式中都标出同一条棱被计入几次。","Show how often one edge appears in each multiplication."],
    ["去掉一个三角面，保留全部棱。改用剩下的面重新记账。","Remove one face but keep every edge. Recount using the remaining faces."]
  ],
  symmetry:[
    ["贴纸转身","Sticker spins"],
    ["画正方形卡片，在左上角和右下角各点同样的红点。沿中心转90°、180°、270°，每次从原图开始。","Draw a square card with identical red dots at top left and bottom right. Rotate it about its centre by 90°, 180° and 270°, restarting each time."],
    ["逐次标出两点的新位置，分别检查轮廓和图案是否重合。","Plot the new dots and check the outline and pattern separately."],
    ["把一个红点改成蓝点，保留位置再转。","Recolour just one dot blue. Repeat the turns."]
  ],
  euler:[
    ["少一面的盒子","The missing lid"],
    ["拿一个长方体纸盒，忽略封口折页。先把六面都当完整面，再假想只去掉顶面，留下四条口沿。两次数V、E、F。","Use a rectangular box and ignore its flaps. Count V, E and F when closed, then imagine removing just the lid while keeping its four rim edges."],
    ["两张草图分别写出V−E+F，圈出计数改变的部位。","Write V−E+F for each sketch and circle the parts affecting the counts."],
    ["回到封闭盒，在顶面加一条对角线，视为两面再检查。","Close the box and divide its lid into two faces with a diagonal. Check again."]
  ],
  dual:[
    ["面心换身份","Face centres switch roles"],
    ["给立方体六面写上上、下、前、后、左、右。每面中心变成一个点，原来共棱的两面就在新图中连线。","Label the cube’s faces top, bottom, front, back, left and right. Turn each centre into a dot. Link dots when their faces share an edge."],
    ["列出各点邻居，标出原立方体一个角对应的新面。","List each dot’s neighbours and outline the new face corresponding to one original corner."],
    ["改用四面体，检查新旧顶点数是否相同。","Use a tetrahedron instead. Compare old and new vertex counts."]
  ],
  deficit:[
    ["顶点缺口","The missing wedge"],
    ["在纸上画四个60°角共用一个顶点，边挨边不重叠。另画三个90°角同样排列。计算各自离一周差多少。","Draw four 60° angles meeting at a point with no overlap. Repeat with three 90° angles. Find the gap left in each full turn."],
    ["涂出两个缺口，分别按6个和8个同类顶点合计角亏。","Shade both gaps. Total the deficits for 6 of the first vertex and 8 of the second."],
    ["第一个顶点再添两个60°角，判断能否留下凸起的缺口。","Add two more 60° angles to the first vertex. Is there room for a convex corner?"]
  ],
  goldenRatio:[
    ["杆件兑换铺","Rod exchange"],
    ["用纸条代表长度1、r、r²的短中长杆，已知r是黄金比且r²=r+1。排两套不同的拼法，使每套都等于两根长杆的总长。","Use strips of lengths 1, r and r², with golden ratio r satisfying r²=r+1. Build two different arrangements matching two long rods."],
    ["画出两串杆件，列式替换r²核对等长，不能只调换顺序。","Draw both strings and verify by replacing r². Reordering alone does not count."],
    ["改用倍率2，逐串检查原来的等式。","Set the ratio to 2 and recheck each equality."]
  ],
  scaling:[
    ["快递盒扩容","A bigger parcel"],
    ["画棱长2厘米和4厘米的两个正方体盒。给每只盒子计算包满六面的纸张面积和装满所需的1立方厘米小块数。","Sketch cubes of side 2 cm and 4 cm. Find the paper area to cover all six faces and the number of unit cubes to fill each box."],
    ["把棱长比、面积比、体积比分三栏，对照单位。","Compare length, area and volume ratios in three columns. Check the units."],
    ["小盒只把高度加倍，重新比较面积和容量。","Double only the small box’s height. Compare area and capacity again."]
  ],
  tolerance:[
    ["拼轨验收线","Track inspection"],
    ["每段轨道目标长10毫米。实测10.2、10.2、9.9毫米。先加总，再比较总长与目标总长，相差不超过0.3毫米才合格。用数轴验收。","Three rail pieces should each be 10 mm. They measure 10.2, 10.2 and 9.9 mm. Accept if the combined length differs from its target by at most 0.3 mm. Test on a number line."],
    ["逐段标正负差，再标总差和允许区间的两个端点。","Label signed errors, their total and both ends of the accepted interval."],
    ["只把最后一段换成10.1毫米，重做验收。","Replace only the last piece with 10.1 mm and inspect again."]
  ],
  dihedral:[
    ["书脊量角器","Book angle gauge"],
    ["半打开一本书，把书脊竖直放在纸上。沿两封面的底边各描一条射线，标出两封面之间的内角。","Stand a partly open book upright on its spine. Trace the bottom edge of each cover as a ray on paper. Mark the inside angle."],
    ["在侧视草图上标书脊与纸面的关系，说明两条射线来自哪两个面。","Sketch the spine relative to the paper and label the cover producing each ray."],
    ["保持开合程度，沿两条射线各延长3厘米，再比较夹角。","Keep the book fixed. Extend both rays by 3 cm and compare the angle."]
  ],
  volume:[
    ["一盒六座塔","Six pyramids in a box"],
    ["画棱长6厘米的正方体。连接中心与八个顶点，以六个面为底形成六座棱锥。每座体积按底面积乘垂直高再除以3计算。","Draw a cube of side 6 cm. Join its centre to every vertex to make six pyramids with the cube faces as bases. For each, multiply base area by perpendicular height and divide by 3."],
    ["标出每座的高和体积，用六座总量与盒子体积对账。","Label every height and volume. Check the six-piece sum against the cube."],
    ["把共同顶点从中心向顶面移1厘米，比较各座体积和总和。","Move the common apex 1 cm towards the top. Compare individual volumes and their sum."]
  ]
};
