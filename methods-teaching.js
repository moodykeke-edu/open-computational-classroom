"use strict";

const teachingMethods = {
  worked: {
    title:["范例教学与逐步撤架","Worked examples and fading"],
    idea:["先展示一条完整的推理，再把其中最需要判断的步骤逐个交还学生。","Show a complete argument, then hand the decisions back to the learner one at a time."],
    origin:["初学者忙着试路，很容易漏看证明。伦克尔等人研究了从读范例到独立解题的过渡，让学习者逐渐补出省去的步骤。","Beginners can get so busy trying routes that they miss the proof. Renkl and colleagues studied the transition to independent problem solving by asking learners to supply more and more of the steps in a worked solution."],
    use:["教师边画边说出每步的理由。第二张图只给下界，让学生补一条达到它的路。第三张图连必经点也留空。若学生卡住，问他下一步需要知道什么，只补那一处。","Draw the route and explain each decision. On a second map give just the lower bound and ask for a route that attains it. On a third map leave the crossing unmarked too. If a learner stalls, ask what they need next and supply just that piece."],
    example:["在横纵坐标均为 0 到 4 的格点图上，每步只走上下左右一格。封住 y=3 一行，只留 (0,3)。从 P(1,4) 到 B(4,2) 必过缺口。到缺口至少 2 步，再到 B 至少 5 步。向左一步、向下两步、向右四步恰好走完，所以最短是 7 步。","Use points numbered 0 to 4 on both axes and move one unit horizontally or vertically. Block row y=3 except at (0,3). From P(1,4) to B(4,2) the gap is unavoidable. Reaching it takes at least 2 steps and leaving it for B takes at least 5. One left, two down and four right attain the bound, so the minimum is 7."],
    pitfall:["会补最后一行算式，仍可能没看懂为何要分段。撤去提示的快慢取决于学生能解释到哪一步。","A learner who completes the arithmetic may still miss why the path was split. Fade cues at a pace guided by what the learner can explain."],
    question:["若墙上有两个缺口，还能把经过其中一个的下界当作所有路线的下界吗？","With two gaps, when would a bound for paths through one gap apply to every route?"],
    tryIt:["把唯一缺口移到 (4,3)。合上范例，先交分段下界和路线，再用迷宫实验核对步数。","Move the only gap to (4,3). Close the example, submit a bound for each part and a route, then check the length in the maze."],
    links:[
      ["伦克尔等 · 撤去范例步骤的研究摘要","Renkl et al. · How fading worked solution steps works","https://eric.ed.gov/?id=EJ732331"],
      ["美国教育科学研究院 · 范例与独立练习","IES · Alternating worked examples and independent practice","https://ies.ed.gov/ncee/wwc/PracticeGuide/1"]
    ]
  },
  retrieval: {
    title:["提取练习与间隔复习","Retrieval practice and spacing"],
    idea:["隔一段时间，先凭记忆重建规则，再看记录，找出漏掉的条件。","After a delay, reconstruct the rule from memory. Then reopen the record and find the missing conditions."],
    origin:["重读时觉得熟悉，合上书却未必能用。记忆研究把主动回想和再次阅读分开比较。美国教育科学研究院的教学指南还建议把复习分散到不同时间。","A familiar page can be hard to use once the book is shut. Memory studies compare active recall with restudy. A practice guide from the US Institute of Education Sciences also recommends spreading review over time."],
    use:["课末合上屏幕，各自画出一步操作。下次课凭记忆排出读色、转向、翻色和移动的次序，再打开记录订正。隔几周换掉方向与位置，请同伴只听解释来执行。","At the end of class, turn off the display and draw one move individually. Next lesson, recall the order of reading, turning, flipping and moving, then check the record. A few weeks later, change the heading and position and have a partner follow spoken instructions alone."],
    example:["两只蚂蚁第 3281 步结束时刚到 (3,14)，都朝西。下一步才读脚下颜色。A 读黑，左转向南。B 读白，右转向北。各自翻色后前进，因此首次分岔在第 3282 步。把抵达写成读取，就会早算一步。","At the end of move 3281 both ants have just reached (3,14) facing west. They read that square on the next move. A reads black and turns left to face south. B reads white and turns right to face north. Each flips its square and advances. They first diverge on move 3282. Counting arrival as reading puts the split one move early."],
    pitfall:["先学会规则，再做低压力回想。词汇记忆实验给出的结果，不能直接当作数学迁移的成绩。","Teach the rule before low-stakes recall. A vocabulary retention experiment does not measure transfer to a new mathematical task."],
    question:["忘掉具体步数后，凭哪条操作顺序仍能断定分岔发生在抵达之后？","If the move numbers slip your mind, what part of the update order still places the split after arrival?"],
    tryIt:["点“分岔前”，遮住说明，写下两个方向。点“走一步”复查，把改动理由和原预测一起保存。","Select Before the split, hide the explanation and write both headings. Select Step forward to check. Save the prediction with the reason for any revision."],
    links:[
      ["美国教育科学研究院 · 间隔与主动提取","IES · Spacing and active retrieval","https://ies.ed.gov/ncee/wwc/PracticeGuide/1"],
      ["卡皮克与罗迪格 · 词汇提取实验","Karpicke and Roediger · The critical importance of retrieval for learning","https://pubmed.ncbi.nlm.nih.gov/18276894/"]
    ]
  },
  dialogue: {
    title:["同伴教学与对话","Peer instruction and dialogue"],
    idea:["让每个人先做判断，再听取不同的理由，最后独立决定是否改判。","Make a judgment alone, listen to a different justification, then decide independently whether to revise."],
    origin:["马祖尔在大学物理课中用概念题听取学生的想法。学生即使算出同一个数，也可能对这个数意味着什么有完全不同的理解。","Eric Mazur used conceptual questions in university physics to find out what students were thinking. Even students who compute the same number may disagree about what it means."],
    use:["先匿名投票，暂不公布票数。两人互述依据，再把对方的话复述到对方认可。各自重投并补一句理由。教师挑出两种说法，追问分歧来自测量、计算还是判定条件。","Take a private vote and hold back the tally. In pairs, exchange reasons and restate each other's argument until both agree it was heard accurately. Vote again individually and give a reason. The teacher asks whether two arguments differ in measurement, calculation or the decision rule."],
    example:["三档练习球心距为 100、161.8、262 毫米。一短一中共 261.8 毫米，比一长少 0.2 毫米。甲说“不等长”，乙说“合格”。若允许总差至多 0.2 毫米，两人都对。改为 0.1 毫米，乙必须改判，甲的计算仍成立。","Practice center distances are 100, 161.8 and 262 mm. A short and a medium total 261.8 mm, falling 0.2 mm short of a long. One student says “unequal” and another says “passes.” Both are right with a maximum total gap of 0.2 mm. At 0.1 mm the second verdict changes while the arithmetic stands."],
    pitfall:["若大家都把允许总差看成每根杆的余量，先示范怎样量整串。票数的变化也可能来自从众。","If everyone applies the allowance to each strut, demonstrate how to measure an entire build. A shift in votes can also reflect conformity."],
    question:["同一组读数，哪句话只需尺子就能回答，哪句话还得先商定标准？","With the same readings, which question can a ruler answer and which also needs an agreed standard?"],
    tryIt:["在杆长实验把两串根数都翻倍，总差上限仍取 0.2 毫米。先各自投票，再用两串总长解释第二票。","Double both builds in the strut lab while keeping the total allowance at 0.2 mm. Vote privately, then justify a second vote using both totals."],
    links:[
      ["克劳奇与马祖尔 · 十年物理课堂研究","Crouch and Mazur · Peer Instruction: Ten Years of Experience and Results","https://mazur.harvard.edu/publications/peer-instruction-ten-years-experience-and-results"]
    ]
  },
  constructionism: {
    title:["帕普特的建造主义","Papert’s constructionism"],
    idea:["做一件别人能使用、质疑和改造的作品，让藏在头脑里的规则显露出来。","Make something another person can use, challenge and change so that the rules in your head become visible."],
    origin:["帕普特与哈雷尔讨论了建造可分享作品时，学习者怎样建构知识。一个几何关系说起来容易，写成让别人也能复建的说明，遗漏的条件就会暴露。","Seymour Papert and Idit Harel explored how learners build knowledge while constructing something others can inspect. A geometric relation may sound simple until someone tries to rebuild it from your instructions."],
    use:["给纸盒的六个面编号。每组自选图纸或文字，给另一组做一份面心连线说明。交换后作者暂时不说话，在接收者第一次犹豫处做记号。双方对照模型，修改说明，再请第三人试用。","Number the six faces of a box. Use drawings or words to tell another group how to connect the face centers. Trade instructions. Authors stay silent and mark the first point of hesitation. Compare models, revise the instructions and invite a third person to try them."],
    example:["正方体六个面心若两两相连，共有 6×5÷2＝15 条线。三对相对面没有共棱，删去这三条穿心线，剩下 12 条。每个原顶点处的三个面围成一个新三角形，得到 6 个顶点、12 条棱、8 个面的正八面体。","Joining every pair of the six face centers of a cube gives 6×5÷2 = 15 segments. The three pairs of opposite faces share no edge. Remove those three segments through the center, leaving 12. The centers of the three faces at each old vertex form a triangle. The result is a regular octahedron with 6 vertices, 12 edges and 8 faces."],
    pitfall:["照着成品拼对，可能只是模仿。保留初稿和修改稿，请作者解释自己为什么改了那一句。","A good copy may reflect imitation. Keep both drafts and ask the author to explain one specific edit."],
    question:["接收者连出了 15 条线，说明书里的“相邻”应该换成什么可检查的条件？","If a reader drew 15 segments, what testable condition could replace “adjacent” in the instructions?"],
    tryIt:["选正方体，叠合对偶体，旋转检查背面。再让同伴用同一规则处理正八面体，核对新面数。","Select the cube, overlay its dual and rotate to inspect the back. Have a partner apply the same rule to the octahedron and check the new face count."],
    links:[
      ["帕普特与哈雷尔 · 建造主义导论","Papert and Harel · Situating Constructionism","https://pirun.ku.ac.th/~btun/papert/sitcons.pdf"]
    ]
  },
  failure: {
    title:["生产性失败","Productive failure"],
    idea:["先让学生发明一种量法，再用分不出高下的例子找出这种量法缺了什么。","Invite learners to invent a measure, then find cases it cannot distinguish and ask what it leaves out."],
    origin:["卡普尔研究了先探索、后讲授的课程设计。学生尝试的办法即使不完整，也能为随后比较不同表示、提炼正式概念提供材料。","Manu Kapur studied designs in which exploration comes before instruction. Even partial solutions can give a class material for comparing representations and developing a formal concept."],
    use:["给每组两种朝向各三块砖，请他们定义“零碎”。保留每组的图和算法，寻找按某种算法得分相同、看起来却很不同的一对图。教师据此引入共边计数，带全班重算并比较各自指标。","Give each group three tiles of each orientation and ask them to define fragmentation. Keep the layouts and procedures. Look for visually distinct arrangements tied by one measure. Use them to introduce shared-edge counts, then recompute together and compare measures."],
    example:["两行三列，不跨边界。按行分成两种朝向和棋盘交替两种铺法，朝向比例都是一半。左右相邻有 2×2 对，上下有 3 对，共 7 对。分行铺时只有上下 3 对异向，交替铺时 7 对全异向。比例相同，邻接关系却不同。","Use two rows of three with no wraparound. A layout with one orientation per row and a checkerboard both have equal shares of the two orientations. There are 2×2 horizontal pairs and 3 vertical pairs, 7 in all. Only the 3 vertical pairs differ in the first layout. All 7 differ in the second. Equal shares can hide different neighbor relations."],
    pitfall:["要有数邻居的基础，也要给比较和讲解留时间。若学生连起手式都没有，先请他们标出一条共边。","Learners need a way to count neighbors and time for comparison and instruction. If nobody can start, ask them to mark a single shared edge."],
    question:["两张图的异向边总数一样，横向与纵向各占多少也一定一样吗？","If two layouts have the same total of unlike pairs, must their horizontal and vertical counts agree too?"],
    tryIt:["回到密铺实验，取尺度 1、种子 6，分别抄下两盘横向、纵向与总数。用一处差异修订自己的定义。","In the tile lab use scale 1 and seed 6. Record horizontal, vertical and total counts for both layouts. Use one difference to refine your definition."],
    links:[
      ["卡普尔 · 生产性失败的研究设计","Kapur · Research design for productive failure","https://www.manukapur.com/the-research-project/"]
    ]
  },
  mastery: {
    title:["掌握学习","Mastery learning"],
    idea:["先说清独立完成什么才算学会，再按具体困难调整时间、材料和反馈。","Define what learners should do independently, then adapt time, materials and feedback to the difficulty each encounters."],
    origin:["布卢姆在 1968 年讨论了同一教学进度下学习时间不足的问题。他提出先明确掌握标准，再为不同学生提供达到目标的条件。","In 1968 Benjamin Bloom examined how a uniform pace could leave some students short of learning time. He proposed defining mastery and adapting the conditions under which different learners work toward it."],
    use:["把倒退一步分成找旧格、恢复颜色、还原方向三项。教师先看学生独立演示。退错格就用箭头走回去，转错向就用双色硬币复演。换一道同结构的题独立复查，已掌握者尝试破坏可逆性。","Check three actions separately when undoing a move. Ask for an independent demonstration of finding the old square, restoring its color and recovering the heading. Use an arrow for a location error or a two-sided token for a turning error. Recheck on a fresh case. Learners who succeed can try to break reversibility."],
    example:["白右黑左，翻色后前进。终态在 (1,0) 朝东，(0,0) 为黑。沿朝向后退一格到 (0,0)，把黑翻回白。原来遇白右转，故从东向左转回北。从原点朝北再做正向一步，位置、方向和棋盘全部复原到给定终态。","Turn right on white and left on black, flip and advance. Finish at (1,0) facing east with (0,0) black. Step backward to (0,0) and flip it back to white. The original turn was right, so turn left from east to recover north. A forward step from the origin facing north now reproduces the given final position, heading and board."],
    pitfall:["一次通关只检验了给定任务。把具体动作说清与证明任意状态可逆，需分别检查。","Clearing a level checks a particular task. Assess performing the undo operation separately from proving that it works for every state."],
    question:["若只把终态中旧格的颜色换成白，三项操作中哪一项的选择会改变？","If the previous square is white in the final board instead, which decision changes in the three-step procedure?"],
    tryIt:["在证明游乐场完成“倒带”。合上答案，用另一种终态逐步复原，再指出哪条引理保证棋盘的其他格子不受影响。","Complete Undo in the proof playground. Close the solution, reverse a different final state and identify the lemma that accounts for the rest of the board."],
    links:[
      ["布卢姆 · 掌握学习原文","Bloom · Learning for Mastery","https://files.eric.ed.gov/fulltext/ED053419.pdf"],
      ["教育捐赠基金会 · 掌握学习证据综述","EEF · Mastery learning evidence review","https://educationendowmentfoundation.org.uk/education-evidence/teaching-learning-toolkit/mastery-learning"]
    ]
  },
  udl: {
    title:["通用学习设计","Universal Design for Learning"],
    idea:["消除与数学目标无关的障碍，让学生有多种方式表达证据。","Remove barriers unrelated to the mathematics and offer several ways to communicate evidence."],
    origin:["CAST 从参与、信息呈现、行动与表达三个方面回应学习者差异。看不清色带的人也应有机会解释空间关系。","CAST’s Universal Design for Learning framework addresses learner variability through engagement, representation, and action and expression. A learner who cannot distinguish colored bands still needs a way to reason about space."],
    use:["可选纸筒剖面或坐标表。纸筒用凸线标边界，表格列半径和带号。学生可以口述、画图或列算式，大家都需指出固定了什么、空间点是否移动、凭什么确定带号。","Offer a choice of a paper cylinder with raised boundaries or a table of radii and band numbers. Accept a spoken account, a drawing or equations. Everyone must identify what stayed fixed, whether the spatial point moved and how the band was determined."],
    example:["直心木从半径 0 起每 5 毫米一带，从 1 编号。偏移为 0，固定片内坐标 (0,24) 毫米。横切时半径 24，落在第 5 带。转到 60°，半径变为 24×cos 60°＝12，落在第 3 带。片上记号没挪，它在木头里的位置变了。","For a straight pith, number bands from 1 in 5 mm intervals starting at radius zero. With zero offset hold slice coordinates at (0,24) mm. The crosscut radius is 24 mm, in band 5. At 60° the radius is 24×cos 60° = 12 mm, in band 3. The mark stays put on the slice while its location in the wood changes."],
    pitfall:["让学生随时换用不同表示。固定给每个人指定一种“学习风格”，会限制他们核对两种表示的机会。","Allow learners to switch representations. Assigning a permanent learning style can keep someone from checking one representation against another."],
    question:["若只给坐标和带宽，怎样让看不到颜色的同伴也能检验你的判断？","Given just the coordinates and band width, how could a partner check your verdict without seeing any color?"],
    tryIt:["在木材实验用三个正交切面核对同一空间点。记录三维坐标和带号，再与固定片内坐标的结果对照。","Check the same spatial point on three orthogonal cuts in the wood lab. Record its coordinates and band, then compare with the fixed slice-coordinate experiment."],
    links:[
      ["CAST · 通用学习设计及三项原则","CAST · About Universal Design for Learning","https://www.cast.org/resources/about-universal-design-for-learning/"]
    ]
  },
  critical: {
    title:["弗雷雷的批判教育学","Freire’s critical pedagogy"],
    idea:["谁提出问题、谁选了标准、哪些人的经验会改变模型？","Who posed the problem, who chose the criterion and whose experience might change the model?"],
    origin:["弗雷雷从巴西成人识字实践出发，批评灌输式教育。他主张师生从日常处境中共同提问，经由对话与行动检验理解。","Drawing on adult literacy work in Brazil, Paulo Freire criticized a banking model of education. He advocated posing problems together from everyday experience and testing understanding through dialogue and action."],
    use:["把有环迷宫想成一张校园图。各组提出一种出行需求，互问哪段路的代价被忽略。全班选一个可计算的标准重画路线牌，再请提出需求的小组检验新牌，保留不同意见。","Treat the ring maze as a fictional campus. Ask each group to propose a travel need and question which costs the map omits. Choose a measurable criterion together, redraw the sign and ask the group that proposed the need to review it. Keep dissenting views."],
    example:["5×5 格点只走外圈，从 P(1,4) 到 B(4,2) 两条简单路线分别为 5 步和 11 步。假设短路有一段需等候，该边耗时 9 分钟，其余边各 1 分钟。短路需 4＋9＝13 分钟，长路需 11 分钟。按步数和按时间，指路箭头正好相反。","Use only the rim of a 5×5 point grid. The two simple routes from P(1,4) to B(4,2) take 5 and 11 steps. Suppose a wait makes one edge on the shorter route take 9 minutes and every other edge takes 1. The short route takes 4+9 = 13 minutes, the long route 11. Signs for fewest steps and least time point in opposite directions."],
    pitfall:["等候时间是课堂假设。现实中的路线设计还需听取使用者意见，核实路况，并让他们参与修改。","The wait is hypothetical. Real route planning requires hearing from users, checking conditions and involving those users in revisions."],
    question:["如果有人根本无法经过那一段，给它多加几分钟能表达这种处境吗？","If a traveler cannot use that edge at all, can adding a few minutes represent their situation?"],
    tryIt:["在有环迷宫先核对两条路线的步数，再在纸上标时间。把两版路线牌交给同伴，检查每版对谁有用。","Verify both step counts in the ring maze, then mark times on paper. Give both signs to a partner and ask who can use each one."],
    links:[
      ["互联网哲学百科全书 · 弗雷雷与问题化教育","Internet Encyclopedia of Philosophy · Paulo Freire","https://iep.utm.edu/freire/"]
    ]
  },
  ai: {
    title:["生成式 AI 辅助反思","Reflecting with generative AI"],
    idea:["先写自己的主张，请模型只提一个能检验它的问题，最后关掉工具独立作答。","Write your claim, ask a model for one question that could test it, then close the tool and answer independently."],
    origin:["巴斯塔尼等人分别考察高中数学课上有工具的练习与撤去工具后的独立测验。OCC 据此设计了反问练习。","Bastani and colleagues examined high school mathematics practice with a tool separately from later performance without it. That distinction inspired this OCC questioning exercise."],
    use:["教师给出公开规则和虚构猜想，请工具“只追问漏掉了哪类输入，不给解法”。学生筛选问题，改成可运行的测试。离线时由同伴提问。","The teacher supplies public rules and a fictional conjecture. Ask the tool to question a missing class of inputs without giving a solution. Learners select a useful question and turn it into a runnable test. Offline, a partner can ask."],
    example:["规则 90 和 218 仅在 111 的输出不同。单个黑格起步，前 32 行一致。若断言所有初态都一致，可问“哪次读到了 111？”改用三连黑，左右邻格同黑，规则 90 在第 1 行中心输出 0，218 输出 1。反例成立。","Rules 90 and 218 differ only on 111. Starting with one black cell, the first 32 rows agree. If someone claims agreement for all starts, ask when 111 was read. Start with three adjacent black cells. Both neighbors of the center are black, so Rule 90 gives 0 at the center of row 1 and Rule 218 gives 1. That refutes the claim."],
    pitfall:["工具也可能误读条件，需逐格复算。遵守学校的数据保护约定。换模型或年龄段后，教学效果仍需检验。","A tool can misread a condition. Recompute cell by cell and follow school guidance on personal information. Check the effects again with other models and ages."],
    question:["原猜想里哪个词让一个反例就足够？","Which word in the original claim makes one counterexample sufficient?"],
    tryIt:["选“只改 111”，比较“单格”和“三连格”。独立设计只改 010 的新检验，交出首差坐标与理由。","Choose Only flip 111 and compare Single with Triple. Independently design a new test changing only 010. Give the first differing coordinates and your reasoning."],
    links:[
      ["巴斯塔尼等 · 高中数学课堂实验","Bastani et al. · High school mathematics field experiment","https://pubmed.ncbi.nlm.nih.gov/40560616/"],
      ["联合国教科文组织 · 生成式人工智能教育与研究指南","UNESCO · Guidance for generative AI in education and research","https://www.unesco.org/en/articles/guidance-generative-ai-education-and-research"]
    ]
  }
};
