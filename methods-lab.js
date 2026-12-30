"use strict";

const labMethods = {
  model:{
    title:["建模与表征 · 从这里到哪一站更近？","Modelling and representation · Which station is closer?"],
    idea:["把日常用语改写成可以检查的规则，再问规则是否保留了真正关心的差别。","Turn everyday language into rules you can check, then ask whether those rules capture the distinctions that matter."],
    origin:["“近”可能指路程短，也可能指用时少。美国数学建模教育指南 GAIMME 把选取变量、说明假设和回到实际情境检验结果放在同一个过程中。","Closer might mean a shorter walk or a quicker trip. The GAIMME modelling guidelines connect the choice of variables and assumptions with checking the result in its original setting."],
    use:["先定比较量和单位，再画允许走的点与边。算出预测，让同伴照图走一次。若一条边穿墙，退回去改图，并标出哪项预测要重算。","Choose a quantity and a unit. Draw the allowed points and links. Make a prediction and ask someone to follow the route. If a link crosses a wall, redraw the map and identify the predictions affected."],
    example:["从 P(1,4) 到 A(0,0)、B(4,2)，直线距离的平方分别为 1²＋4²＝17、3²＋2²＝13，B 近。改走无障碍方格，每步只横走或竖走一格，至少要走完两个方向的位移。先横后竖都能走到，最少步数分别为 1＋4 和 3＋2，打平。","From P(1,4) to A(0,0) and B(4,2), the squared straight-line distances are 1² + 4² = 17 and 3² + 2² = 13. B is closer. On an open grid with unit horizontal or vertical moves, you must cover both displacements. Going across and then up or down achieves each bound, so 1 + 4 and 3 + 2 give a tie."],
    pitfall:["若每过一个路口都要等灯，步数相同的路线也可能用时不同。","If crossings have traffic lights, two walks of equal length can take different times."],
    question:["同伴坚持选 B 时，他暗中允许了哪一种走法？","What kind of move might a partner be assuming when insisting on B?"],
    tryIt:["在迷宫中封住 y＝3 一行，只留左端缺口，再换到右端。交两对步数和各自的必经点，解释结论为何反转。","In the maze, block row y = 3 except at the left end, then move the gap to the right. Report both pairs of distances and the forced crossing in each map. Explain the reversal."],
    links:[["SIAM 与 COMAP · 数学建模教育指南（第二版）","SIAM and COMAP · GAIMME, second edition","https://www.siam.org/publications/reports/guidelines-for-assessment-and-instruction-in-mathematical-modeling-education/"]]
  },
  construct:{
    title:["构造与辅助图 · 斜面怎样变直？","Construction and diagrams · Can a slant be straightened?"],
    idea:["从要比较的量倒推，添一条能把已知条件和目标连起来的线。","Work back from the quantity you want to compare and add a line that connects it to something known."],
    origin:["两块平行四边形看着一斜一直，怎样比较面积？欧几里得在《几何原本》卷一命题 35 中用同底、夹在同一组平行线间的条件，把比较化为图形各部分的加减。","How can we compare two parallelograms with different slants? In Elements I.35, Euclid works with a common base and a pair of parallel lines, comparing areas by adding and removing pieces."],
    use:["先画目标长方形，给多出和缺少的部分涂不同颜色。试着平移一块，逐边核对能否吻合。有重叠或空隙就退回去重选切口，保留原图作对照。","Sketch the rectangle you want. Colour the excess and the missing piece differently. Slide a piece and match the edges one by one. If you find a gap or overlap, return to the original drawing and choose another cut."],
    example:["几何项目 P15 的底长 6 格，高 4 格，上边向右错开 2 格。从左上角向底边作垂线，切下直角边为 2、4 的三角形。向右平移 6 格，两条斜边重合，拼出 6×4 的长方形。各块面积未变，原面积为 24 平方格。","In geometry project P15 the base is 6 units, the height is 4 and the top shifts 2 units right. Drop a perpendicular from the upper left corner to the base. Cut off the triangle with legs 2 and 4. Slide it 6 units right. The sloping edges match, leaving a 6 by 4 rectangle. No piece changed area, so the original area was 24 square units."],
    pitfall:["若向右错开 8 格，垂足落在底边延长线上，原来的一刀剪法失效。","With an offset of 8, the perpendicular lands beyond the base. The same single cut no longer works."],
    question:["失效的是面积猜想，还是支持它的那一次剪拼？","Did the area conjecture fail, or just that particular dissection?"],
    tryIt:["在 P15 保持底和高，改用 8 格错位。试画一条平行于底的中线，交分块图和每块拼合后的面积。","Keep the base and height in P15 but use the 8-unit offset. Try a line halfway up, parallel to the base. Show the pieces and the area after rearranging each strip."],
    links:[["欧几里得《几何原本》卷一命题 35 · 克拉克大学","Euclid, Elements I.35 · Clark University","https://mathcs.clarku.edu/~djoyce/elements/bookI/propI35.html"]]
  },
  analogy:{
    title:["类比迁移 · 两幅三角形为何重合？","Analogy and transfer · Why do two triangles agree?"],
    idea:["把对象与操作配对，再逐步检验对应关系。","Match objects and operations across two representations and check that each step preserves the match."],
    origin:["数字和黑白格可能藏着共同规律。心理学家根特纳的结构映射理论解释了怎样借对应关系把旧题中的推断带到新题。","Numbers and coloured cells may hide a common pattern. Psychologist Dedre Gentner’s structure-mapping theory explains how matching relationships can suggest inferences about a new problem."],
    use:["把旧题和新题并排，逐项对齐起点、位置和更新方式。挑一个内部格和一个边界格验算。若冲突，先查错位和补零约定，再决定是否放弃类比。","Compare the starting states, positions and update rules side by side. Check one interior cell and one boundary cell. If they disagree, inspect the alignment and zero padding before giving up the analogy."],
    example:["杨辉三角的行列从 0 起算，把第 n 行第 k 项放在 x＝2k−n，奇数涂黑。第 2 行为 1、2、1，对应黑、白、黑。上一行两项相加，恰有一项为奇才得奇数，正好对应规则 90 的左右邻格异色。两图都从一个黑格开始，外侧补白，逐行就能推出对应格同色。","Index rows and entries of Pascal’s triangle from zero. Put entry k of row n at x = 2k − n and shade odd numbers black. Row 2 is 1, 2, 1, hence black, white, black. A sum is odd exactly when the two parents have different parities, matching the left and right neighbours in Rule 90. Both start from one black cell with white outside, so the match follows row by row."],
    pitfall:["随机取点也能画出相似轮廓，但一次有限抽样未必覆盖每个小块。","Random points can trace a similar outline while a finite sample leaves some pieces untouched."],
    question:["若只有轮廓相似，哪一步还能推出下一行也相同？","If all you know is that the outlines look alike, what would force the next rows to match?"],
    tryIt:["三角形实验选第 3 层，切换杨辉三角和规则 90，对照前 8 行。圈出一个边界格，写出它读取的两个值，再说明怎样预测第 9 行。","Set depth to 3 in the triangle lab. Switch between Pascal and Rule 90 to compare the first eight rows. Mark one boundary cell, write both inputs and explain how to predict the ninth row."],
    links:[["美国西北大学 · 类比中的结构映射","Northwestern University · Structure-mapping in analogy","https://www.qrg.northwestern.edu/ideas/smeidea.htm"],["根特纳 · 类比的理论框架（1983）","Gentner · A theoretical framework for analogy (1983)","https://groups.psych.northwestern.edu/gentner/papers/Gentner83.2b.pdf"]]
  },
  cases:{
    title:["分情况与穷举 · 八种输入够吗？","Cases and enumeration · Are eight inputs enough?"],
    idea:["先说明清单为什么覆盖所有可能，再判断它能回答哪一种问题。","Explain why the list covers all possibilities before deciding what question it settles."],
    origin:["难以同时处理所有输入时，分类证明把命题拆成几种情形分别论证。有限种情形还可逐项核算。","A single argument may struggle to handle all inputs. In discrete mathematics a proof by cases breaks a claim into situations that admit separate arguments. A finite list may allow a direct check of each one."],
    use:["按各位置的可取值依次列全，核对条数并查重。若表不同而图相同，回到初态，查有差异的输入是否出现过。","List the allowed values at each position and enumerate in a fixed order. Check the total and look for duplicates. If a table difference leaves the pictures unchanged, return to the start and check whether that input ever occurred."],
    example:["三格各有黑白两色，共 2³＝8 种，从 000 排到 111。规则 90 在左右异色时输出 1，因此 111 输出 0。只将这一项改成 1，规则号变成 90＋128＝218。第 0 行只在 −1、0、1 三格涂黑，第 1 行中心就会一白一黑，足以推翻“任意初态都相同”。","Three binary cells give 2³ = 8 triples, from 000 to 111. Rule 90 gives 1 when the outer cells differ, so 111 gives 0. Switching just that output to 1 gives Rule 90 + 128 = 218. Start with only positions −1, 0 and 1 black. At the centre of row 1 one rule gives white and the other black, refuting agreement for every start."],
    pitfall:["局部输入表没说明指定初态能触发哪些项，观察 32 行也有时间限制。","Listing every local input leaves open which ones a particular start can reach. A 32-row observation also has a time limit."],
    question:["如果只能从一个黑格出发，制造反例的哪一步不再允许？","If only one black cell is allowed at the start, which step in making the counterexample is forbidden?"],
    tryIt:["在规则实验中保留 90 和 218，分别从 010、111 起步。记下 B 盘读取 111 的次数与首差坐标，没看到差异时写明观察行数。","Keep Rules 90 and 218 in the lab. Start once from 010 and once from 111. Record how often B reads 111 and the first difference, or the number of rows checked if no difference appears."],
    links:[["奥斯卡·莱文 · 离散数学中的分类证明","Oscar Levin · Proof by cases in discrete mathematics","https://discrete.openmathbooks.org/preview/sec_logic-proofs.html"]]
  },
  counting:{
    title:["双重计数 · 一条棱留下几次记录？","Double counting · How many records does one edge leave?"],
    idea:["同一批记录按两种方式分组，两次的总数必须相同。","Group the same set of records in two ways. The totals must agree."],
    origin:["握手问题里，每个人都记下自己的握手次数，汇总时同一次握手会留下两笔记录。图论把人换成顶点，把握手换成棱，就能把局部的连接数与全图的棱数联系起来。","If everyone logs their own handshakes, one handshake appears in two logs. Representing people as vertices and handshakes as edges relates local connection counts to an edge total across a graph."],
    use:["先写出一条记录的两个对象，例如“面和它的一条棱”。按面整理一次，再按棱整理一次。若总数不合，给一条边上色，沿两份清单追查漏记或重复之处。","Define one record as a pair, such as a face and one of its edges. Group by face, then by edge. If the totals disagree, colour one edge and trace it through both lists to find omissions or duplicates."],
    example:["正十二面体有 12 张五边形面，按面记下 12×5＝60 次。每条棱恰由两面共用，共 60÷2＝30 条。再换成顶点与棱的记录，20 个顶点各接 3 棱，20×3＝60 个杆端，每棱两端，也得 30 条。","A regular dodecahedron has 12 pentagonal faces giving 12 × 5 = 60 face-edge records. Exactly two faces share each edge, giving 60 ÷ 2 = 30 edges. Now count vertex-edge records. The 20 vertices each meet 3 edges, giving 20 × 3 = 60 ends. Two ends per edge again give 30."],
    pitfall:["揭掉纸盒的一张面，开口边缘只剩一张邻面，面边总数不能再一律除以二。","Remove a panel from a paper box and the rim edges now have only one incident face. Halving the face-side count will fail."],
    question:["开口改变了哪一种记录的重复次数，哪一种仍然可靠？","Which records change multiplicity at the opening and which count still works?"],
    tryIt:["在正多面体实验里先预测正十二面体对偶体的棱数，再开启叠合。挑一对共棱面，指出它们在新图中贡献的那一条连线。","Predict the edge count of the dodecahedron’s dual before turning on the overlay in the polyhedra lab. Pick two faces sharing an edge and identify the link they contribute to the new figure."],
    links:[["俄亥俄州立大学 · 双重计数与握手引理","Ohio State University · Double counting and the handshake lemma","https://people.math.osu.edu/nguyen.1261/75/w2-doublecounting.pdf"]]
  },
  experiment:{
    title:["控制变量与复现 · 为什么要再换一颗种子？","Controlled comparisons and reproduction · Why try a second seed?"],
    idea:["请同伴复现差异，再换条件看差异是否仍在。","Give a partner enough information to reproduce a difference, then check whether it persists in a second setting."],
    origin:["同时改多项条件很难辨明原因。NIST 实验设计手册提醒，一个因素的效果也可能随另一因素而变。","Changing several settings together makes it hard to tell which one mattered. The NIST experimental design handbook also warns that one factor’s effect may depend on another factor’s setting."],
    use:["先写预测和指标，保存基准。只变一个量，成对记录。同行复跑若不一致，先核对版本、种子、位置和通道。复现以后，再换一个背景条件，把整对试验重做一遍。","Write down the prediction and measure, then save a baseline. Vary one input and record the pair. If a partner gets different results, check the version, seed, position and channel. Once the pair agrees, change one background condition and repeat both runs."],
    example:["贴图实验固定中心 (0.5,0.5) 和基础色，比较插值与重算的平均绝对差。种子 5843 从 16 倍到 64 倍，差值由 10.07 升至 11.01。换成 5844，同样两档由 9.21 降至 7.41。变化方向相反，足以推翻“放大后差值必增”。","In the texture lab, fix the centre at (0.5,0.5) and use base colour. Measure the mean absolute difference between interpolation and fresh evaluation. At seed 5843, moving from 16× to 64× raises it from 10.07 to 11.01. At seed 5844, the same change lowers it from 9.21 to 7.41. These opposite directions refute a guaranteed increase."],
    pitfall:["放大也会缩小被观察的区域。两种算法相差多少，无法单独判定谁更像真实木材。","Zooming also narrows the patch being measured. A difference between two algorithms alone cannot tell you which is closer to real wood."],
    question:["只看第一对，你会把什么误当成普遍规律？","Which local effect might you mistake for a general law if you saw only the first pair?"],
    tryIt:["把中心移到 (0.375,0.5)，重复四次测量。交换实验记录，核对同一条件下的读数和每对变化的方向。","Move the centre to (0.375,0.5) and repeat all four measurements. Exchange records and check the readings at matched settings and the direction of change in each pair."],
    links:[["NIST · 怎样设计实验","NIST · What is experimental design?","https://itl.nist.gov/div898/handbook/pri/section1/pri11.htm"],["NIST · 一次改变一个变量的局限","NIST · Limits of changing one variable at a time","https://www.itl.nist.gov/div898/handbook/pri/section2/pri212.htm"]]
  },
  sampling:{
    title:["抽样与统计 · 一次反例和一批平均数","Sampling and statistics · A counterexample and a sample mean"],
    idea:["一个反例能否定“总是”，要知道“多常见”还得交代怎样选样本。","One counterexample can refute “always”. To discuss how often something happens, explain how you chose the sample."],
    origin:["普查成本高。OpenIntro 统计教材区分总体与样本，解释专挑醒目结果的偏差为何难靠多选几例消除。","A census can be expensive. OpenIntro’s statistics text distinguishes a population from a sample and explains why a collection chosen for striking outcomes can remain biased even when large."],
    use:["先定考察范围、取样办法和次数。同种子下两盘作一对，统一用洗牌盘减噪声盘。保留平局，再算差值均值。若曾看结果挑种子，另取一批，分开报告。","Set the range, selection method and number of runs in advance. Pair boards by seed and subtract the noise count from the shuffle count. Keep ties when averaging. If you picked seeds after seeing results, take a fresh batch and report it separately."],
    example:["密铺实验固定 12 列 10 行、两种砖各 60 块、尺度 1。数 218 条共边中的异向边。种子 2 的差为 92−118＝−26。从种子 2 连试到 31，洗牌盘较多 10 次、较少 17 次、相同 3 次。30 个差值合计 −103，平均约 −3.43 条。","Use 12 columns, 10 rows, 60 tiles of each kind and scale 1 in the tiling lab. Count unlike neighbours among 218 shared edges. Seed 2 gives 92 − 118 = −26. Across seeds 2 through 31, the shuffle has more unlike edges 10 times, fewer 17 times and the same number 3 times. The 30 differences sum to −103, averaging about −3.43 edges."],
    pitfall:["连续种子便于复查，这批中的频率不宜直接当作全部种子的概率。","Consecutive seeds make a batch easy to check. Its frequencies need not be the probabilities across all seeds."],
    question:["同一种子重跑三十次，增加了几种新情况？","If you run the same seed thirty times, how many new situations have you sampled?"],
    tryIt:["从种子 32 起再做 30 次，导出 CSV。复算三类次数和平均差，写出哪条结论只适用于某一批。","Run another 30 trials from seed 32 and export the CSV. Recalculate all three counts and the mean difference. Identify a conclusion that applies only to one batch."],
    links:[["OpenIntro · 现代统计导论第二章，研究设计","OpenIntro · Introduction to Modern Statistics, Chapter 2","https://openintro-ims.netlify.app/data-design"]]
  },
  error:{
    title:["测量误差与容差 · 刚好压线算通过吗？","Measurement error and tolerance · What happens at the limit?"],
    idea:["分清读数偏差、允许总差和判定规则。","Separate possible measurement error, the allowed difference and the rule for making a decision."],
    origin:["制造和检验中，接近界限的读数容易引起争议。计量学指南 JCGM 106 讨论测量不确定度怎样影响符合性判定。课堂先用明示的限值练习，再考虑读数的可信程度。","Readings close to a specification limit can be disputed in inspection. Metrology guide JCGM 106 examines how measurement uncertainty affects conformity decisions. Start with an explicit classroom limit, then question the readings."],
    use:["先统一量法和单位，约定等于限值是否通过。分别求两串总长，取绝对差，只判断一次。临近限值时，复查量具、端点和原始记录再判定。","Agree on endpoints, units and whether equality passes. Sum each chain, find the absolute gap and apply the rule once. Near a limit, check the instrument, endpoints and original readings before applying the agreed procedure."],
    example:["用练习球心距，A 串为 100＋161.8＝261.8 毫米，B 串为 262 毫米，差 0.2 毫米。规定总差不超过限值就通过。限值 0.1 毫米时超差，改为 0.2 毫米时恰好通过，两次读数相同。","With the practice centre distances, chain A measures 100 + 161.8 = 261.8 mm and B measures 262 mm. The gap is 0.2 mm. Accept a gap at or below the limit. It fails at 0.1 mm and just passes at 0.2 mm with identical readings."],
    pitfall:["两串相差 0.2 毫米，并不说明量具的误差就是 0.2 毫米。通过也不意味着数学上严格等长。","A 0.2 mm gap between chains does not establish a 0.2 mm instrument error. Passing the test does not establish exact equality either."],
    question:["若每个读数都可能偏大或偏小 0.1 毫米，哪种组合让两串差得最远？","If each reading could be off by 0.1 mm either way, which combination would separate the chains most?"],
    tryIt:["在杆长实验保存两次判定。回到纸上画三段读数的可能范围，给同伴一组会改变临界判定的数。","Save both decisions in the strut lab. Draw the three possible reading intervals on paper and give a partner values that would reverse the borderline decision."],
    links:[["国际计量局 · JCGM 106，测量不确定度与符合性判定","BIPM · JCGM 106, Measurement uncertainty in conformity assessment","https://www.bipm.org/documents/20126/2071204/JCGM_106_2012_E.pdf/fe9537d2-e7d7-e146-5abb-2649c3450b25"]]
  },
  algorithm:{
    title:["算法追踪与调试 · 最先在哪一步分开？","Tracing and debugging · Where do the searches part ways?"],
    idea:["预写每步状态，从首次偏离预测处查起。","Write the state you expect at each step and narrow the investigation to the first departure from your prediction."],
    origin:["程序能跑完也可能走错路。逐步调试让人看到中间状态。图搜索又提供了一条核查线索，等代价图中，广度优先搜索按距离逐层扩展。","Code can finish and still follow an unintended route. Stepping through a program exposes intermediate states. Graph search offers a check on them because breadth-first search explores an equal-cost graph in distance layers."],
    use:["固定小地图和邻点顺序，手写当前点、待查点和来路。每次只推进一拍，若与预测不同，退回上一拍，核对取点顺序和何时标为已访问，再从头复跑。","Fix a small map and a neighbour order. Write down the current point, pending points and predecessors. Advance one tick at a time. At a mismatch, return to the preceding tick, inspect the removal order and when visits are marked, then rerun."],
    example:["选有环反例，从 P(1,4) 去 B(4,2)，向左优先。两边先到 (0,4)。广搜接着从队首取 (2,4)，深搜沿左边下到 (0,3)。前者找到向右 3 步再向下 2 步的路，共 5 步。后者绕左边和底边走，1＋4＋4＋2＝11 步。","Select the ring and go from P(1,4) to B(4,2), left first. Both searches first visit (0,4). Breadth-first search next dequeues (2,4) while depth-first search descends to (0,3). The former finds a path 3 right and 2 down, totalling 5. The latter follows the left and bottom edges for 1 + 4 + 4 + 2 = 11 moves."],
    pitfall:["两种策略本就会分岔。先查各自是否遵守规则，动画的一拍也不能当作相同的计算时间。","Different strategies can legitimately diverge. Check each against its own rule. One animation tick also need not represent equal computation time."],
    question:["如果找到的路线更长，你能指出哪条规则要求它一定最短吗？","If the route is longer, can you point to a rule requiring that search to find a shortest route?"],
    tryIt:["改为向右优先，重放前三拍和终点。交两次的取点记录、路线长度和拍数，指出哪个差别来自邻点顺序。","Switch to right first and replay the first three ticks and the finish. Report both visit traces, path lengths and tick counts. Identify a change caused by the neighbour order."],
    links:[["哈佛大学 CS50 · 调试与逐步执行","Harvard CS50 · Debugging and stepping through code","https://cs50.harvard.edu/x/notes/2/"],["麻省理工学院 6.006 · 广度优先搜索","MIT 6.006 · Breadth-first search","https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-spring-2020/resources/lecture-9-breadth-first-search/"]]
  }
};
