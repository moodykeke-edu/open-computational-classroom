"use strict";

const coreMethods = {
  polya:{
    title:["波利亚的解题四步","Pólya’s four phases of problem solving"],
    idea:["遇到难题，先说清自己卡在哪一步，再选一个能检验的下一步。","Name the difficulty you face, then choose a next move you can check."],
    origin:["波利亚在 1945 年出版的《怎样解题》中讨论一个教学难题。学生看得懂写好的解答，自己面对新题时，第一条线索从哪里来？","In How to Solve It (1945), George Pólya addressed a teaching puzzle. A learner can follow a finished solution, yet where will the first clue come from on a new problem?"],
    use:["理解问题时，用自己的话说出所求、已知和限制。拟订计划时，找一道相似的小题，说明能借用哪一步。执行时给每一步写理由，若用到了题目没给的条件，就退回改计划。回顾时换一种算法，或改一项条件，看结论还剩多少。","Understand the problem by restating the goal, data and constraints. To devise a plan, find a simpler relative and identify a move worth borrowing. Carry out the plan with a reason for each step. If you need an unstated assumption, revise the plan. Look back by checking another way or changing one condition."],
    example:["三档杆沿直线同向拼。先问理想等长，把短档球心距定为 1，公比为 r。短加中等于长，便有 1＋r＝r²，正根为 (1＋√5)÷2。再问练习读数是否达标。100＋161.8＝261.8 mm，比 262 mm 少 0.2 mm，允许总差 0.2 mm 时刚好合格。","Align three strut sizes along a line. For exact equality, take the shortest center distance as 1 and the common ratio as r. Short plus medium equals long when 1 + r = r². The positive root is (1 + √5)/2. Now check the practice readings. The sum 100 + 161.8 = 261.8 mm falls 0.2 mm short of 262 mm, just meeting a 0.2 mm total tolerance."],
    pitfall:["拿一次合格的读数去证明理想等式，偷偷换了问题。回到第一步，分别写出等式和验收标准。","A passing measurement cannot prove the ideal equation. Return to the first phase and write the equation and acceptance criterion separately."],
    question:["若把允许总差收紧一半，你的推导中哪一行需要重写？","If you halve the tolerance, which line of your reasoning needs to change?"],
    tryIt:["打开杆长实验，填入练习值，只把允许总差从 0.2 调到 0.1 mm。各记一次总长、总差与判定，圈出变动项。","In the strut lab, load the practice values. Change only the total tolerance from 0.2 to 0.1 mm. Record both totals, the gap and the verdict each time. Circle what changed."],
    links:[["哈维穆德学院 · 《怎样解题》提要","Harvey Mudd College · How to Solve It outline","https://www.cs.hmc.edu/~keller/how_to_solve_it.html"],["普林斯顿大学出版社 · 《怎样解题》导言","Princeton University Press · How to Solve It, introduction","https://assets.press.princeton.edu/chapters/i669.pdf"]]
  },
  socrates:{
    title:["苏格拉底式追问","Socratic questioning"],
    idea:["请对方说出真正相信的判断，再一起检查自己同意的几句话能否同时成立。","Ask what your partner actually believes, then test whether the claims you both accept can all hold together."],
    origin:["柏拉图的早期对话里，苏格拉底常从对方自认清楚的概念问起，顺着回答追查矛盾。这里把这种反诘用在同伴讨论中，尤其适合澄清“快”“好”“一样”这类含混的词。","In Plato’s early dialogues, Socrates often starts with a concept his partner feels sure about and tests the answers for contradictions. This classroom adaptation helps partners clarify words such as fast, good and same."],
    use:["先原样记下同伴的说法，请他举例并选一个判断标准。沿用他的标准，换一个他也认可的情形。若两次判断冲突，先复述冲突，请他决定改定义、补条件还是撤回猜想。交换角色，再找一个能区分新旧说法的例子。","Write down your partner’s claim in their own words. Ask for an example and a criterion. Keep that criterion and change to another case they accept. If the judgments conflict, restate the tension. Let your partner choose whether to revise a definition, add a condition or withdraw the claim. Switch roles and find a case that separates the two versions."],
    example:["“找到出口的第一条路就是最短的。”问“只要能走通就算吗？”在 5×5 格点外圈，从 P(1,4) 到 B(4,2)，深搜先向左走 11 步到站，先向右只走 5 步。再问“同一张图上，11 步和 5 步能同时最短吗？”请同伴改写原话。","“The first route found is shortest.” Ask, “Is reaching the exit enough?” On the rim of a 5 × 5 grid of points, depth-first search from P(1,4) to B(4,2) gives an 11-step route with left priority and a 5-step route with right priority. Ask, “Can both be shortest on the same map?” Invite a revision."],
    pitfall:["发现几句话互相冲突，还要查是哪条前提出了问题。提问者也应允许自己的设想被推翻。","A contradiction leaves open which premise failed. The questioner must also be willing to reconsider an assumption."],
    question:["如果同伴说的“快”指程序先停，你还会用路线步数回应吗？","If your partner means the search stops sooner, would you still answer with route length?"],
    tryIt:["在迷宫实验选有环反例，交换左右优先次序。把深搜的路线步数与搜索拍数分两列记，写下同伴修改前后的两句话。","Choose the ring in the maze lab and switch left and right priority. Log DFS route length and search ticks in separate columns, alongside your partner’s original and revised statements."],
    links:[["斯坦福哲学百科 · 柏拉图短篇伦理对话中的反诘","Stanford Encyclopedia of Philosophy · Elenchus in Plato’s Shorter Ethical Works","https://plato.stanford.edu/entries/plato-ethics-shorter/"],["康涅狄格大学 · 课堂追问","University of Connecticut · Socratic Questions","https://cetl.uconn.edu/resources/teaching-your-course/leading-effective-discussions/socratic-questions/"]]
  },
  peano:{
    title:["皮亚诺公理与自然数","Peano axioms and the natural numbers"],
    idea:["用起点、后继和归纳刻画自然数，先分清“第几步”和“这一步看到什么”。","Describe the natural numbers through a starting point, succession and induction. Separate the step number from what you see at that step."],
    origin:["皮亚诺于 1889 年发表自然数公理，起初从 1 数起，后来纳入 0。公理规定数的结构，属于算术基础。提问和教学步骤由教师另行设计。","Giuseppe Peano published his axioms in 1889, initially starting at 1 and later including 0. They specify the structure underlying counting and belong to the foundations of arithmetic. A teacher separately chooses questions and lesson stages."],
    use:["0 是自然数。每个自然数 n 都有自然数后继 S(n)，0 不是任何数的后继，不同的数有不同的后继。归纳要求，含 0 且对后继封闭的自然数子集必含全部自然数。建模先写第 0 项，再说明如何从 n 到 S(n)。若画面重复，检查是否混淆了编号与内容。","Take 0 as a natural number. Each natural number n has a natural successor S(n). Zero is no number’s successor, and distinct numbers have distinct successors. Induction says any subset containing 0 and closed under succession contains all natural numbers. To model a process, specify stage 0 and the move from n to S(n). If two frames look alike, check whether you have confused the index with the contents."],
    example:["第 0 步，蚂蚁在全白纸的原点朝北。白右黑左，翻色再走。依次向东、南、西、北，又在原点朝北。步号已是 S(S(S(S(0))))＝4。脚下已黑，第 5 步向西，第 1 步却向东。","Start on white paper at the origin facing north at step 0. Turn right on white and left on black, flip and advance. East, south, west and north return the ant to its original pose. The index is now S(S(S(S(0)))) = 4. The square is now black, so move 5 goes west while move 1 went east."],
    pitfall:["二阶归纳在完全语义下遍及所有子集。一阶皮亚诺算术按每个一阶公式给出归纳公理实例，允许非标准模型。","Under full semantics, second-order induction ranges over every subset. First-order Peano arithmetic gives an induction instance for each first-order formula and admits nonstandard models."],
    question:["如果钟面从 11 回到 0，它的下一格规则违背了哪条后继要求？","A clock wraps from 11 to 0. Which successor requirement does that break?"],
    tryIt:["回到蚂蚁双盘，停在第 3,281 步再走一步。分列记录步号、位置、朝向，指出哪一列始终同步递增。","In the paired ant lab, pause at step 3,281, then advance once. Record index, position and heading separately. Which column always advances in sync?"],
    links:[
      ["圣安德鲁斯大学 · 皮亚诺生平与著作","University of St Andrews · Giuseppe Peano","https://mathshistory.st-andrews.ac.uk/Biographies/Peano/"],
      ["圣安德鲁斯大学 · 自然数公理的起点","University of St Andrews · Peano’s axioms for the natural numbers","https://mathshistory.st-andrews.ac.uk/Extras/Peano_axioms/"],
      ["麻省理工学院 · 皮亚诺算术与归纳","MIT · Peano Arithmetic and induction","https://ocw.mit.edu/courses/24-242-logic-ii-spring-2004/2ba966be09dd1301d41d98be9276f3d1_peano_arithmetic.pdf#page=15"]
    ]
  },
  induction:{
    title:["数学归纳法","Mathematical induction"],
    idea:["先证明起点成立，再证明从任意一项都能把理由传给下一项。","Establish the starting case, then show why the argument carries from any stage to the next."],
    origin:["自然数有起点和后继。要从“八行都对”推到“任意一行都对”，无须画完无限多行。归纳法把任务化为两个可以分别检查的证明。","Natural numbers have a starting point and successors. To get from eight matching rows to every row, drawing them all is impossible. Induction turns the infinite task into two arguments we can check separately."],
    use:["写清 P(n) 比较哪些对象，先验 P(0)。固定任意自然数 n，暂用 P(n)，推导 P(n＋1)，标出借用假设的那一步。若缺少边界信息，退回去补强命题，重新检查起点。两部分齐备后才推广到所有行。","Specify exactly what P(n) compares and verify P(0). Fix an arbitrary natural number n. Assume P(n) and derive P(n + 1), marking where you use the assumption. If an edge case needs more information, strengthen the statement and revisit the base case. Only then conclude that all rows agree."],
    example:["杨辉三角从 0 编行列，奇数记黑，边外补 0。把第 n 行第 k 项对到规则 90 的 x＝2k−n。起初都只有原点黑。假设第 n 行对应格相同，下一行第 k 项的两个来源是第 k−1、k 项，恰对到新格的左右邻居。两数相加为奇数恰在两者奇偶不同，正合更新规则，故对应格继续相同。","Index Pascal’s triangle from 0, shade odd entries and pad with zeros. Match column k of row n with x = 2k − n in Rule 90. Both start with just the origin black. Assume corresponding cells agree in row n. Entry k in the next row has parents k − 1 and k, precisely the new cell’s left and right neighbors above. Their sum is odd exactly when their parities differ. Rule 90 uses that same test, so the new cells agree."],
    pitfall:["黑格总数相等，推不出指定邻格的颜色。随机落点的覆盖率也要另证。","Equal totals alone tell us too little about two particular neighbors. Coverage by random samples needs a separate argument."],
    question:["把顶行的 1 换成 2，自动机仍从一个黑格起步，证明从哪里断开？","If the top 1 becomes 2 but the automaton still starts black, where does the proof break?"],
    tryIt:["在三角形实验核对第 5 行第 2 列。算出 x＝−1，再看上一行的 4 和 6 如何决定 10 的颜色。","In the triangle lab, check row 5, column 2 at x = −1. Use 4 and 6 in the row above to explain the color of 10."],
    links:[["麻省理工学院 · 数学归纳法习题课","MIT · Recitation on induction","https://ocw.mit.edu/courses/6-042j-mathematics-for-computer-science-fall-2010/d428ae6b0f85ba4c6520e0830e5f3964_MIT6_042JF10_rec02_sol.pdf#page=1"]]
  },
  counterexample:{
    title:["反例与命题修订","Counterexamples and revision"],
    idea:["要推翻“每次都如此”，找出一次满足全部前提却违反结论的情形。","To disprove an ‘always’ claim, find one case that meets every condition and violates the conclusion."],
    origin:["数理逻辑区分“所有”和“存在”。否定全称判断只需一个例外。多次成功仍有疑问，一次符合前提的失败却能改写结论。","Logic distinguishes universal and existential claims. The negation of a universal claim requires just one exception. This explains why many successes may leave a question open while one well-chosen failure settles it."],
    use:["先补全“对哪些对象，在什么条件下，总有什么结果”。把结论反过来写成搜索目标，尽量只改一个输入。找到候选后逐条复核前提，让同伴重放。若失败来自越界设置，就丢弃这条记录。若反例成立，缩小范围或换成可量的统计问题，再检验。","Name the objects, conditions and promised outcome. Negate the outcome to set a search target and vary one input at a time where possible. Check the premises and invite a replay. Discard cases outside the stated domain. After a valid counterexample, narrow the claim or pose a measurable statistical question and test again."],
    example:["猜想“在 12 列 10 行、两种朝向各 60 块的砖阵里，洗牌的异向边总比噪声排序多”。只数相邻共边，横排 10×11、竖列 12×9，共 218 条。尺度 1、种子 2 时，洗牌盘有 92 条异向边，噪声盘有 118 条。两盘都符合前提，92 比 118 少 26，原猜想被推翻。","Claim that shuffling always gives more unlike neighbors than noise ranking on a 12-column, 10-row board with 60 tiles of each orientation. Count only shared sides. The 10 × 11 pairs across rows and 12 × 9 down columns give 218 pairs. At scale 1 and seed 2, shuffling gives 92 unlike pairs and noise ranking gives 118. Both meet the conditions. The shuffle falls short by 26, refuting the claim."],
    pitfall:["一次比较还说不准相反方向是否总成立，也没估计哪种排法的平均值更高。","This comparison establishes neither a universal rule in the opposite direction nor which arrangement has the higher mean."],
    question:["把“总是”改成“多数种子下”，还需要先约定哪些种子和怎样处理平局？","If you change ‘always’ to ‘for most seeds’, which seeds will count and how will you handle ties?"],
    tryIt:["在密铺实验固定尺度 1，再输入种子 2026。用洗牌盘减噪声盘，对照两次差值的正负号。","In the tile lab, keep scale 1 and try seed 2026. Subtract the noise count from the shuffle count and compare the signs for the two seeds."],
    links:[["桑德斯特伦 · 量词与否定","Ted Sundstrom · Quantifiers and Negations","https://math.libretexts.org/Bookshelves/Mathematical_Logic_and_Proof/Book%3A_Mathematical_Reasoning__Writing_and_Proof_%28Sundstrom%29/02%3A_Logical_Reasoning/2.04%3A_Quantifiers_and_Negations"]]
  },
  invariant:{
    title:["不变量与可达性","Invariants and reachability"],
    idea:["在每一步都变化的图案里，寻找一条每次更新都保留的关系。","Look for a relation that survives every update even as the pattern changes."],
    origin:["状态机的运行过程往往列不完。对状态转移用归纳法，就能从初态和单步规则说明，某些看似可能的局面永远到不了。","A state machine may have too many possible runs to list. Applying induction to its transitions can show, from the starting state and one-step rule, why certain plausible configurations are unreachable."],
    use:["先画几步，猜位置、颜色或计数之间的关系。检查初态，再对满足关系的任意状态检查每种合法更新。若某一步破坏关系，保留那一步，试把时间、方向或奇偶性补进描述。最后检查目标是否违反这条关系。","Sketch a few steps and guess a relation among positions, colors or counts. Check the initial state, then every legal update from any state satisfying the relation. If an update breaks it, keep the failing case and try adding time, direction or parity. Finally ask whether the target violates the relation."],
    example:["规则 90 从第 0 行仅 x＝0 黑开始。猜每个黑格的 x＋行号 n 都是偶数。起初和为 0。新黑格左右邻居中恰有一个旧黑格，所以横坐标相对它增减 1，行号增加 1，和改变 0 或 2。关系保持。同一行的相邻格不可能同时黑，输入 111 永远用不到，只改这一项的规则 218 会逐行给出同样的图。","Start Rule 90 with just x = 0 black in row 0. Conjecture that x + row number n is even at every black cell. Initially the sum is 0. Each new black cell has exactly one black parent among its two neighbors above. Its x changes by 1 or −1 relative to that parent and n increases by 1, so the sum changes by 2 or 0. Adjacent cells cannot both be black. Input 111 never occurs, so Rule 218, differing only there, produces the same rows."],
    pitfall:["满足这个条件只表示尚未被排除。例如第 2 行 x＝0 也符合偶数条件，却因两邻都黑而留白。","Passing this test does not guarantee reachability. At x = 0 in row 2 the sum is even, yet both parents are black and the cell stays white."],
    question:["如果起点平移到 x＝1，怎样修改你要保留的关系？","If you move the starting cell to x = 1, how should the relation change?"],
    tryIt:["在规则实验只翻转 111 的输出。先用单点，再用三连黑，记下哪一次在第 1 行中心出现分歧，并回查初态。","In the rules lab, flip only the output for 111. Try a single black cell and then three adjacent ones. Record which start yields a mismatch at the center of row 1 and recheck the starting condition."],
    links:[["麻省理工学院 · 状态机与不变量原理","MIT · State machines and the invariant principle","https://ocw.mit.edu/courses/6-042j-mathematics-for-computer-science-spring-2015/mit6_042js15_textbook.pdf#page=142"]]
  },
  bounds:{
    title:["上下界与最优性","Bounds and optimality"],
    idea:["求最小时，给出一条谁都省不掉的下界，再亲手做出一个恰好达到它的方案。","For a minimum, prove a lower bound no solution can beat, then build a solution that attains it."],
    origin:["找到路线说明至多要走多远，证明最短还要排除所有更短的路线。用上下界夹住答案，就能核验最优性，无须枚举每条路。","Shortest paths pose two tasks. Finding a route puts a ceiling on the minimum cost. Proving optimality also requires ruling out every cheaper route. Matching bounds lets us certify the optimum without listing every route."],
    use:["先画一条合法路线作为上界，再找每条路线都要付出的代价，如横纵位移、必经点。只把互不重复的代价相加。若两界不同，就改走法降低上界，或找遗漏的约束提高下界。若下界反而更大，回查是否重算了同一步。","Draw a legal route as an upper bound. Look for unavoidable costs such as horizontal and vertical displacement or a forced crossing. Add only costs that do not overlap. If a gap remains, shorten the route or use an overlooked constraint to raise the lower bound. If the lower bound exceeds the upper, check for double counting."],
    example:["在坐标 0 至 4 的格点上只走上下左右。P(1,4) 到 B(4,2)，第 3 行只开放 G(0,3)。所有路都过 G。到 G 至少横走 1 步、竖走 1 步，再到 B 至少横走 4 步、竖走 1 步，共至少 7 步。左 1、下 2、右 4 正好走通，最短就是 7 步。","On a grid numbered 0 to 4, move only up, down, left or right. To get from P(1,4) to B(4,2), cross row 3 at its only opening G(0,3). Reaching G costs at least one horizontal and one vertical move. Reaching B from G takes at least four horizontal and one vertical move. That totals at least seven. Left once, down twice and right four times achieves seven, proving optimality."],
    pitfall:["若墙上再开一处缺口，只估第一处的代价会漏掉另一条路。要对所有可选缺口分别估计，再取最小下界。","With a second gap, a bound for routes through the first misses another option. Bound each alternative separately and take the smallest lower bound."],
    question:["一条路经过两个缺口时，怎样按第一次过墙的位置给它归类？","If a route uses both openings, how could its first crossing tell you which group it belongs to?"],
    tryIt:["在迷宫实验把唯一缺口移到 x＝4。为 P 到 B 分别写下分段下界和实际走法，检查两数是否相等。","Move the only opening to x = 4 in the maze lab. For P to B, write down the bound by segments and an actual route. Check whether their lengths match."],
    links:[["普林斯顿大学 · 最短路的最优性条件","Princeton University · Shortest-path optimality conditions","https://www.cs.princeton.edu/courses/archive/spr12/cos226/lectures/44ShortestPaths.pdf#page=21"]]
  },
  reverse:{
    title:["逆向推理与可逆性","Working backwards and reversibility"],
    idea:["把最后一步撤销，再看眼前的信息够不够唯一确定前一步。","Undo the last action, then ask whether the remaining information uniquely determines its predecessor."],
    origin:["逆向思考从目标寻找来路。函数的逆把问题说得更精确。若两个不同输入产生同一输出，单凭这个输出就无法辨别原来的输入，必须追查哪一步丢掉了信息。","Working backwards starts at a goal and looks for a way in. Inverse functions sharpen the question. If two inputs give the same output, that output alone cannot identify the input. Trace the step that lost information."],
    use:["写全起点与终点要记录的量，把正向动作拆开，倒序逐个撤销。遇到两种可能时，先找终态中能区分它们的线索。找不到就回头构造一对不同起点，核对完整终态能否重合。最后对任意起点检查先做后撤是否还原。","List every component of the initial and final states. Split the forward move into actions and undo them in reverse order. At a fork, look for evidence in the final state that distinguishes the alternatives. If none appears, try to construct two starts with matching complete outcomes. Finally check that doing and undoing recovers any starting state."],
    example:["蚂蚁从白色原点朝北，右转、翻黑，走到 (1,0) 朝东。倒推时沿当前朝向退一格，回到原点，把黑翻回白。白格原来要求右转，所以现在从东左转回北。其他格从未改动。换成原来是黑格，就用右转抵消原来的左转，两个颜色分支都能还原。","An ant faces north on a white origin, turns right, flips the tile black and moves east to (1,0). Step backward along its current heading to the origin and flip the square back to white. White meant a right turn, so turn left from east to recover north. All other squares stayed unchanged. For an originally black square, a right turn undoes the left turn instead. Both color cases recover the start."],
    pitfall:["若每次都涂黑，白格朝北和黑格朝南可同样向东离开。其余格相同时，完整终态重合，唯一还原就失败了。","If every move paints black, north on white and south on black both leave eastward. With the other cells identical, the complete final states coincide and unique recovery fails."],
    question:["先做再撤可恢复任意起点，这就说明每个想象出的终态都能到达吗？","If doing and undoing recovers every start, does it follow that every conceivable final state is reachable?"],
    tryIt:["进入证明游乐场的倒带关。把退格、恢复棋盘和还原方向各写成一句理由，核对 Lean 文件中 undoStep 证明的复合顺序。","Open Undo in the proof playground. Give one reason each for stepping back, restoring the board and reversing the turn. Check the order of composition in the Lean proof of undoStep."],
    links:[["俄亥俄州立大学 Ximera · 反函数与一一性","Ohio State Ximera · Inverse functions and one-to-one maps","https://ximera.osu.edu/csccmathematics/precalculus/precalculus/composition/inverseFunctions"]]
  }
};
