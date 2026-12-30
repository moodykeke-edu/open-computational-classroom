# Open Computational Classroom · 开放计算思维课堂

**OCC 教学手册与项目章程 0.30.0**　|　首次公开试教　|　代码 [MIT](LICENSE)　·　原创教材与插图 [CC BY 4.0](CONTENT-LICENSE.txt)

**两组人都能用符号准确指路，换了搭档还听得懂吗？**　先预测，再改变一个条件，把实验交给同伴复算。OCC 提供双语、离线的课堂和可修改的仿真实验台，包含 12 课、14 个实验页和每种语言 442 份可编辑素材。

**Start in three minutes**　Download and extract the entire folder. Open `index.html` and select English. No server, account or installation is needed. Choose **Can a code evolve?** Try seeds 0 and 13 with the default settings. Swap listeners and compare the leaders with all 144 pairings. Share the trial for a classmate to replay.

| 想做什么 · Goal | 完整解压后打开 · Open locally | 第一个问题 · First question |
|---|---|---|
| 研究符号 · Evolve a code | `index.html` → 没有词典，能沟通吗？ | 会使用同一组符号就能彼此理解吗？ Can shared symbols carry different meanings? |
| 做一次干预 · Intervene | `index.html` → 旗升了，灯就会亮吗？ | 相同的观测能区分两套接线吗？ Can identical observations distinguish two wirings? |
| 练一个概念 · Practise | `index.html` → 概念索引 → 广度优先 → 学懂 | 换一张地图，怎样构造反例？ Can you find a counterexample on a different map? |
| 上一节课 · Teach | `index.html` → 第 1 课 | 一堵墙能改变最近的地点吗？ Can a wall change which place is nearest? |
| 传递信息 · Transmit | `universe.html` → 自由公式 → 信息 | 误码为零时，图案还会失真吗？ Can a perfect transmission still lose detail? |
| 生成规则 · Evolve | `universe.html` → 自由公式 → 公式 → 多代演练 | 改变选择标准，哪些差异会留下？ Which differences survive a new selection rule? |
| 贡献反例 · Contribute | [参与指南 / Contributing](CONTRIBUTING.md) | 把实验缩小到同伴能重复的最少步骤。 Share a minimal case. |

源码仓库包含教师材料。课堂发放请使用学生包。The source includes teacher material. Distribute the Student archive to learners. [安全与隐私 / Privacy](SECURITY.md)

**[三分钟符号实验](index.html#convention)**　选种子 0，保留 24 代、4 个符号、零替换和零成本。先写预测，点“开始演化”，依次试“切断信号”和“换群解读”。再换种子 13。两次的双方代表在各自群内都能全对，为什么换搭档后一次全错、一次仍然全对？对照 16 对相邻种子，然后保存复验包。记录包含手写说明，分享前请清除个人信息。

**[Try the signal experiment](index.html?lang=en#convention)**　Twelve senders know only the target direction. Twelve listeners see just a symbol. Both evolve small lookup tables over four equally likely directions. Compare the original, disconnected and swapped leaders. The neighboring seed supplies the new listeners. The history plot always shows the original group. Consecutive rows of the seed comparison share a group.

**复核读数**　每代按全群表现各选一名代表。表中四行展示无替换时的映射，百分数是按替换率计算的期望。原群均值覆盖 12 × 12 对搭配，换群均值使用原群全体发送者和另一群全体接收者。逐代 CSV 保存主实验，后几列只在末代记录冻结对照。试着增加每种符号的成本，再把噪声从 0% 提至 50%。哪些约定还能保留？

**[三分钟认识实验](index.html#evidence)**　点第 2 拍的旗，预测灯 A 和灯 B 是否仍同步。运行干预后改为只记奇数拍。再翻第 1 拍的旗，重新运行，比较只看总数与逐拍观察。下载一份复验包，请同伴换一组八拍指令挑战你的解释。

**[Try the flag experiment](index.html?lang=en#evidence)**　Flip flag 2. Predict what will change, then run the intervention. Compare every beat with odd beats only. Flip flag 1 as well, rerun and compare totals. Save the trial and ask a partner to challenge your explanation with a different sequence.

**[教师试教](index.html#pilot) / [Pilot log](index.html?lang=en#pilot)**　教师版可选四条十五分钟路线。每节课只记汇总组数，独立带课、协助带课与备课演练分开。演练时使用虚拟数据。The teacher edition includes four 15-minute activities. Record group counts only. Keep rehearsals separate.

*Can a wall change which place is nearest?* Start with a prediction on paper. Change one rule, run the model, and explain what changed. OCC aims to give teachers open, bilingual, offline experiments that students can inspect, modify and challenge.

**首次试教建议从第一课开始。** 同一组点，三种关于“最近”的答案。学生先在纸上猜，再操作、看算法、改规则，最后用一张新地图检验自己的解释。试教时请记录独立备课用时、卡住的操作和学生能否解释新地图。

**[打开课堂](index.html)**　解压整个文件夹，用浏览器打开 `index.html`。无需账号、服务器或安装依赖。首页的语言按钮切换简体中文与英文。外部原文与在线 Lean 编辑器需要联网。

**[实验台](index.html#demo) · [Workbench](index.html?lang=en#demo)**　打开实验，直接操纵图形或修改初始条件。按空格运行或暂停，按 → 单步，R 复位，F 切换专注视图，Esc 退出专注。带参数栏的实验可按 P 收起或展开，按 ? 查看当前快捷键。切到“讲解”可在原页读题、核对和记录，选“阅读”另开资料页。

### [多维场与着色器演化](universe.html) · [Universe & shaders](universe.html?lang=en)

**同一条规则，如何在平面 GPU 着色器、均匀球面与上千个体中涌现出宏观结构？** 选[均匀球面 · 行星气候](universe.html?model=planet)拖拽旋转细分正二十面体星球（12 个五边形与全六边形胞腔，零极点畸变），点任意胞腔查看测地单步收支拆账；切到[生命集群 · 信息素脉络](universe.html?model=swarm)观察 512–2,048 只个体绕障织网；在[反应扩散 · 珊瑚斑纹](universe.html?model=coral)中对比 WebGL2 `RGBA32F` GPU 实时演化与 CPU `Float32Array` 10 步数值误差，并切换离散网格、物理场、水墨与 3D 浮雕等六种着色透镜，检查呈现方式是否影响状态。

*Explore [Geodesic planet](universe.html?model=planet&lang=en) on a pole-free icosphere, [Emergent swarm](universe.html?model=swarm&lang=en) with 512–2,048 coupled agents, or [Reaction-diffusion](universe.html?model=coral&lang=en) comparing real-time WebGL2 shaders against exact CPU Float32 verification.*

**[规则演练](universe.html?model=custom)**　打开“公式”，改写 B 的 U 或 V，点“编译并应用到 B”。先写下预测，再点“生成并比较”。A、B 与两组交叉变体都从当前 B 场开始。核对 U、V 均值、相对 A 的平均绝对差和首个差异格。点“用于 B 案”把选中的变体带回同一起点，换种子或换观察时长，再找一个能推翻预测的例子。

**[多代演练](universe.html?model=custom&panel=code&practice=population)**　选“从当前 B 推演”。载入谱系后，选“固定起点重试”沿用谱系的原场和两名亲本，改变选择压力，比较随机保留与按目标保留的结果。每代两名亲本搭配四个后代，成对比较只做交叉和交叉后再变异的结果。查看谱系，选择任一代的有效规则回到实验台。多代指标比较 U、V 两个通道，主舞台差异图显示当前单通道。规则代数和场推演步数是两个不同的量。

**公式图与新颖性**　选“改写公式图”和“跨代新颖性”，从相同的场和两名亲本出发，分别试 100% 和 0% 选择压力。后代可以增添、替换或裁剪运算节点。每个候选都要和以往保留者及本次搭档比较 U、V 终场逐格平均绝对差，取最小距离。按目标筛选时让两者的最小距离之和最大。终场差异可以衡量新颖性，解释用途还需另设任务。

**Expression graphs and novelty**　Choose Edit expression graph and Novelty across generations. A mutation can insert, replace or prune an operation. Compare 100% and 0% selection pressure from the same origin. The archive tracks distances between final U and V fields. Trajectories that reach identical endpoints receive zero distance.

**双生态位**　选“改变通道连接”，以 W=0 和 W=1 构造两种初始环境。选择双生态位分工或逐代轮换目标。按目标选择时，分别安排两个不同的候选，让两地指定通道的终场均值之和最大。每次比较从同一原场重置，U 和 V 的指标分开解读。Two niches use W=0 and W=1 as initial conditions. Compare selection on U alone with alternating U and V targets.

**WebGPU 试算**　进入“公式”，用珊瑚、行星、波动或自由公式，从 B 场单独计算平面或体素版本。上限为 512² 或 64³。选择放大时按格中心最近邻取样，格距与邻域会变。默认同时核对 CPU 四通道差值。关闭核对只看预览，缺少设备时使用 CPU。Under Rules, run a grid or voxel batch from B. Resizing changes the lattice. CPU verification compares all four channels at the same resolution. The stage keeps its original state.

**给同伴的数值反例**　选择自由公式，在 B 的 U 中输入 `1 % 0.1`，应用后用 WebGPU 试算一步，保留 CPU 核对。检查偏差最大处。十进制小数在两种精度下的取余可能得出相差明显的结果。Replace U with `1 % 0.1` and compare one step. Inspect the largest discrepancy to explore how rounding affects a remainder.

**[信息传递](universe.html?model=custom&panel=info)**　固定 B 场和通道，编码后加入可控噪声，再从冗余副本重构。分别检查量化损失、传输误码和实际用掉的位数。试着用两张均值相同的图案，反驳“知道均值就知道图案”。[十五分钟教学安排](CURRICULUM.md)

**交给同伴复验**　保存 `occ-universe-2` 现场，记下提示的起止时刻。CPU 按记录重演画笔、配方和同步操作。跨台输入、GPU 结果或较长的实验可从中途保存点开始。起止时刻相同时还会核对下一步。旧版现场只带最终配方，缺失的操作无法恢复。展页只展示到所选时刻，可下载同一份现场。

*In [Rule practice](universe.html?model=custom&lang=en), edit and apply B under Rules. Predict what will persist, then compare both parents and two variants from the same B field. Inspect the first differing cell. Choose a variant, change the observation window and look for a counterexample. Share the JSON with its verified time interval.*

### [生态演化工作台](biosphere.html) · [Living worlds](biosphere.html?lang=en)

**雨水越多，植被就越茂盛吗？** 选 [雨季河谷](biosphere.html?case=rain)，切换到 A | B，点两次“+24”。拖动时间轴回到第 12 轮，再比较第 17、18、48 轮。点含水量查看分布，用“最大差异”定位一处需要解释的格子。两个方案从同一片土地开始，A 的降雨强度为 52%，B 为 90%。[模型、课堂提问与核对表](BIOSPHERE.md)

**[研究台](biosphere.html?panel=watch)**　从曲线上选一轮继续实验。查看[单格收支](biosphere.html?panel=cause)，推算邻格的影响。用[参数扫描](biosphere.html?panel=sweep)比较多组降雨、日照与种子，选一格重开对照。点“保存复验包”，同伴用“打开”载入，重新计算并逐行核对。用[空间赋值](biosphere.html?panel=brush)创建自己的初始条件。生命游戏、兰顿蚂蚁和谢尔宾斯基三角形的“保存现场”窗口也可以将当前图案带入生态实验。

**[Investigate](biosphere.html?panel=watch&lang=en)** a reversal, explain a local change, compare parameter combinations across seeds and use a formula to set a field. Save a study, open it on another device and run it again to compare the data. In Life, Langton’s ant or Sierpinski, use Save session to send a pattern into Living worlds.

**更换空间和规则**　[方格食物网](biosphere.html?case=predator) · [六边形河湾](biosphere.html?case=spill) · [球面群落](biosphere.html?case=planet) · [立体水层](biosphere.html?case=caves)。在“实验”下方可以设置种子、尺寸和拼接。世界生成的“带入生态演化”会把同一拓扑上的高度、水深和已有植被带入新实验。画笔按邻接范围给 B 赋值。打开“规则”，选字段、填写公式，点“规则图”查看每个节点。先试算，应用到 B 后再单步。将“起伏山脊”写入海拔，旋转视角观察动态地形。色标仅控制显示。

**交换作品**　打开“作品”，保存现场后可在另一台设备继续推演。导出组件可把 B 的全部参数、各场的自定义公式和配色用在另一张地图上。离线展页包含时间点对照、曲线和可下载的原作品。CSV 按轮给出两案的全图均值和参数。Markdown 方便后续编辑，PDF 按钮打开浏览器的打印窗口。学生自行选择是否填写观察记录。现场和展页含填写的内容，分享前请核对。

**Try it offline.** In [Rain valley](biosphere.html?case=rain&lang=en), choose A | B. Advance twice by 24, then compare rounds 12, 17, 18 and 48. Switch to water and find the largest local gap. Use Rules to edit one field and View to adjust the palette. Export a kit to reuse your model on a new mesh or share a self-contained HTML exhibit with the original project. [English teaching notes](BIOSPHERE.md#living-worlds)

### [规则图](life-lab.html?mode=demo&preset=blinker&graph=life) · [Rule graphs](life-lab.html?mode=demo&preset=blinker&graph=life&lang=en)

**改一个数，下一代会剩几格？** 打开闪烁器，点“试算”观察横排如何变为竖排。选中常数 3，改为 4 后回车，再次试算。图下方的两幅小图以观察格为中心，显示 7×7 的局部，计数覆盖整盘。用“逐点读数”解释中心格为何保留。右栏输入仅供单格推算。“还原”取回实验样本。

**从连线到作品** 先加节点，再从右侧输出端连到另一节点的左侧输入端。也可以选中节点，在侧栏为 A、B 分别选择来源。点“设为输出”决定整条规则的结果。直接改下方表达式，按回车重绘。用“保存图”保留连线、位置与备用节点。用“写回表达式”把结果放入草稿，核对并应用后再保存实验现场。

**换一个问题**　[环境如何影响生长](life-lab.html?mode=demo&preset=barrier&graph=field) · [路线附加代价](world-lab.html?mode=demo&preset=portfolio&graph=cost) · [住宅优先顺序](world-lab.html?mode=demo&preset=portfolio&graph=priority) · [海湾流量着色](world-lab.html?mode=demo&preset=lights&graph=ink)

**Try it offline.** Preview the blinker, change 3 to 4 and press Enter. Predict the next generation, then trace the values. Each inset shows seven rows and columns around the probe. Counts cover the entire board. Drag between ports or select each input in the side panel. Save the graph to keep its layout. Choose **Use expression**, review the draft and apply it to run the experiment. Try the [field](life-lab.html?mode=demo&preset=barrier&graph=field&lang=en), [cost](world-lab.html?mode=demo&preset=portfolio&graph=cost&lang=en), [priority](world-lab.html?mode=demo&preset=portfolio&graph=priority&lang=en) and [color](world-lab.html?mode=demo&preset=lights&graph=ink&lang=en) graphs.

### [世界生成](world-lab.html?mode=demo) · [World growth](world-lab.html?mode=demo&lang=en)

**改变一条路，能多安置几户？**　在[山城调度](world-lab.html?mode=demo&preset=portfolio)点“编写 B 案”，把 185 号节点的附加代价设为 7。试算后应用，核对 169 号住宅的新出口。点“全局分配”查看同一批楼层的容量，再点“多轮比较”观察四种策略的长期差异。在[海湾灯影](world-lab.html?mode=demo&preset=lights)改流量配色，到[庭院迁居](world-lab.html?mode=demo&preset=drift)观察人口变化。[探究与复验](CURRICULUM.md#改变一条路能多安置几户)

*In [Hillside dispatch](world-lab.html?mode=demo&preset=portfolio&lang=en), choose Code B and give node 185 a toll of 7. Preview, apply and follow home 169. Check Capacity with buildings fixed. Compare four policies over 300 rounds. Explore [Bay lights](world-lab.html?mode=demo&preset=lights&lang=en) and [Courtyard moves](world-lab.html?mode=demo&preset=drift&lang=en) to design a palette for traffic or migration.*

**交给同伴继续做**　“保存现场”下载可重开的 JSON，含视角、材质、路线策略、色标和最近一次完整比较的逐轮记录。把它拖进世界生成，点“多轮比较”核对已存数据。重新推演后可以载入两案继续运行。“导出展页”生成可离线查看的 HTML，附带现场、代码和数据下载。导入的 JavaScript 只按文本显示，审阅后再运行。

**最近的出口满了，还能走哪条路？**　在[雨后巷口](world-lab.html?mode=demo&preset=crossing)按“逐步寻路”，查看 4 号住宅如何避开满载与积水。到[海湾远路](world-lab.html?mode=demo&preset=lagoon)试 1 户、2 户和 3 户，再[修改寻路程序](editor.html#spare/2-171_140-2-1-155_154-2-0-155_155-1-1-140-154-171_171-0-2-155-187_187-1-2-171-188_188-1-2-187-189_189-2-2-188)。用[三户同行](world-lab.html?mode=demo&preset=junction)和[山城分流](world-lab.html?mode=demo&preset=terrace)检验路线。最后打开[先后之别](world-lab.html?mode=demo&preset=queue)，比较第 4 轮通行量和第 5 轮的新出口。[课堂探究](CURRICULUM.md#最近的出口满了还能走哪条路)

*Choose Trace search in [After the rain](world-lab.html?mode=demo&preset=crossing&lang=en). In [The longer way](world-lab.html?mode=demo&preset=lagoon&lang=en), try groups of one, two and three at home 171. Change the code and check the route. In [Who goes first?](world-lab.html?mode=demo&preset=queue&lang=en), compare the traffic at round 4 with the new exits at round 5.*

**修一条路，水会往哪里流？**　在[路基与水流](world-lab.html?mode=demo&preset=embank)回到第 2 轮，比较 49 号出口两案的水深和地表，点“复算下一步”运行分流程序。用[抬高出口](world-lab.html?mode=demo&preset=levee)和[开挖支渠](world-lab.html?mode=demo&preset=ditch)练习挖填，再到[山道分水](world-lab.html?mode=demo&preset=ridge)观察相邻住宅，或在[潮湾绕行](world-lab.html?mode=demo&preset=refuge)追踪一条新通道。点击“编辑地形与通道”可在当前方案拖画，松开后回到同一轮比较。

*In [Roads and runoff](world-lab.html?mode=demo&preset=embank&lang=en), inspect exit 49 at round 2. Run the next flow calculation, then check the actual result. [Raise the exit](world-lab.html?mode=demo&preset=levee&lang=en) or [dig a channel](world-lab.html?mode=demo&preset=ditch&lang=en). Trace the effect [on a hillside](world-lab.html?mode=demo&preset=ridge&lang=en) or find [a way around](world-lab.html?mode=demo&preset=refuge&lang=en) a flooded lane.*

**主路会往哪里延伸？**　在[巷道延伸](world-lab.html?mode=demo&preset=artery)回到第 4 轮，选出最可能升级的巷道。单步后点 70 号住宅，切换 A、B 看出口怎样改变。用[雨后回迁](world-lab.html?mode=demo&preset=recede)检查水深上限，再到[山城雨季](world-lab.html?mode=demo&preset=cascade)和[潮湾选路](world-lab.html?mode=demo&preset=causeway)改写评分式。点“复算标准规则”可在编辑器中运行当轮候选、改写代码、导出 Markdown 和打印讲义。

*In [A new exit](world-lab.html?mode=demo&preset=artery&lang=en), predict the next road from four competing lanes. Follow house 70 under both plans. Check the depth limit [after the rain](world-lab.html?mode=demo&preset=recede&lang=en), then change the rule [on the hillside](world-lab.html?mode=demo&preset=cascade&lang=en) and [by the bay](world-lab.html?mode=demo&preset=causeway&lang=en). Save the session and exchange it with a partner.*

**同一座小镇，两种安置方案。**　[巷口的容量](world-lab.html?mode=demo&preset=doorstep)有剩余建材，为什么仍有 14 户在等候？打开[山城加层](world-lab.html?mode=demo&preset=switchback)，比较同一轮 A、B 方案的入住、空层和建材，点“最早差异”查找不同的第一处决策。在[潮湾迁居](world-lab.html?mode=demo&preset=inlet)编辑逐轮评分式，或用 JavaScript 给每个地块赋分。保存现场可交换两案，另可导出逐轮 CSV 和可切换视图的展页。

*Compare the two plans in [A busy crossroads](world-lab.html?mode=demo&preset=doorstep&lang=en). Why do 14 households wait even with materials left? Try [Building uphill](world-lab.html?mode=demo&preset=switchback&lang=en) and [The changing bay](world-lab.html?mode=demo&preset=inlet&lang=en). Change one priority rule, inspect the first difference and [run the household balance](editor.html?lang=en#residents/30-23-5-0-5-0-23).*

**为什么要给巷子留出一格？**　在[巷口人家](world-lab.html?mode=demo&preset=courtyard)选中 16 号住宅，沿亮起的支巷找到 60 号站。按“复位”逐轮营建，再[运行通道程序](editor.html#frontage/16-27-38-49-60_2-2-6-7)核对步数和层数。到[山坡上的街巷](world-lab.html?mode=demo&preset=hilltown)比较同一条路旁的 33 号和 46 号住宅。在[潮湾新镇](world-lab.html?mode=demo&preset=tideway)只改“允许水深”，观察哪些住宅用地改作巷道。也可以在自己的路网上点“沿路建镇”。

*Open [A lane to every door](world-lab.html?mode=demo&preset=courtyard&lang=en). Trace the path from lot 16 to station 60, then [run the code](editor.html?lang=en#frontage/16-27-38-49-60_2-2-6-7) to check the steps and floors. Why do lots 33 and 46 on [Hillside streets](world-lab.html?mode=demo&preset=hilltown&lang=en) have different heights? Change only Max depth in [Tidal town](world-lab.html?mode=demo&preset=tideway&lang=en). Which lots become lanes? Choose Grow town to try your own network.*

**让五个站点连成一张网。**　[五站一网](world-lab.html?mode=demo&preset=knots)停在第 4 步。先沿已选的边找一条从 2 号站到 13 号站的路，再解释为什么跳过两站之间的直连边。切换“抽象图”“规划图”“实景图”，看看图上的一条边经过了哪些地块。到[海峡两岸](world-lab.html?mode=demo&preset=strait)试试架桥，在[灯塔群岛](world-lab.html?mode=demo&preset=beacons)找出共用路段。

**从空白图纸开始。**　在[我的图纸](world-lab.html?mode=demo&preset=slate)用画笔设站，或展开“用坐标表达式创作”，点“按式重绘”生成九站方阵。选“编辑并运行这张图”修改候选边的代价。给作品命名，点“导出展页”保存单个离线 HTML。同伴可以从展页下载现场，拖入世界生成实验台继续创作。

*Start with [Five stations](world-lab.html?mode=demo&preset=knots&lang=en). Why skip the fourth link? Compare the graph, the plan and the landscape. Try a bridge [across the strait](world-lab.html?mode=demo&preset=strait&lang=en) or trace shared roads on [Beacon islands](world-lab.html?mode=demo&preset=beacons&lang=en). Open [My blueprint](world-lab.html?mode=demo&preset=slate&lang=en) to place sites by hand or by formula. Save an offline exhibit with a session your classmates can reopen.*

**少走两步，代价会降低吗？**　打开[翻山还是绕行](world-lab.html?mode=demo&preset=hops)，在同一张方格地图上切换 BFS、Dijkstra 和 A*。按“复位”逐步观察搜索，点选分段图查看代价。再到[雨后择路](world-lab.html?mode=demo&preset=ford)试算[从 64 号格到 65 号格](editor.html#route/64-65-48-48-10-0-0-1-0-10)的代价。在[山海行旅](world-lab.html?mode=demo&preset=trail)中勾选“仅沿道路”，核对从 A 可达的地块数。

*Compare [a ridge crossing](world-lab.html?mode=demo&preset=hops&lang=en) by steps and by cost. Replay the search or inspect a segment. Try [a flooded route](world-lab.html?mode=demo&preset=ford&lang=en) and [an island passage](world-lab.html?mode=demo&preset=trail&lang=en). Change one travel cost at a time. Use Roads only to test connectivity.*

**从一粒种子到林间四季**　[种子的旅程](world-lab.html?mode=demo&preset=seedling)以 38 号格的乔木为种源。关注 37 号格，展开“预测下一步”，再用[本格程序](editor.html#eco/37-1-0-0-50-2-1-16-1-1-85-12-1-41)核算。连续点击“下次变化”，观察第 1、3、6、10 步。打开“同图对照”，只改变邻株竞争。拖动滑块，比较第 6、12 和 48 步的阶段分布。

**换一个观察尺度**　[山地草甸](world-lab.html?mode=demo&preset=meadow)在第 18 步完成降雨。查看 97 号格的湿度和适宜度，预测第 25 步。[林间四季](world-lab.html?mode=demo&preset=woodland)提供同一时刻的四季画面，切换植被、适宜度和林境，核对五个阶段的格数。水文和生态同步推演，季节仅改变画面。见[实验说明](world-lab.html#guide)。

*Open [One seed](world-lab.html?mode=demo&preset=seedling&lang=en) and watch cell 37. Try Next change, then compare competition on and off. Trace an [upland meadow](world-lab.html?mode=demo&preset=meadow&lang=en) as rain ends. View [four seasons](world-lab.html?mode=demo&preset=woodland&lang=en) on one fixed frame and check what stays the same.*

**从一格雨水到一幅河湾图**　打开[山巅一滴雨](world-lab.html?mode=demo&preset=river)，按“单步”查看 24 号格把 12 单位水分向何处。点“复位”后展开预测表，核对水头和分配量。打开[本格计算](editor.html#flow/1-24-76-12-17-48-25-48-31-32-23-48)，把 `split` 改为 `false`，先预测结果再运行。选择“四组对照”，只改变其中一个条件，比较第 32 步的入海量。点击结果可以回看任一步，撤销可返回原实验。

**时间、地形与绘画**　在[雨过梯田](world-lab.html?mode=demo&preset=basin)选择一格，沿最少共边数的剖面观察地表和积水。在[河湾暮色](world-lab.html?mode=demo&preset=estuary)切换“汇流”和“画作”，辨认仍在流动的河道。点“分阶段播放”从头追踪同一场雨。每张有陆地且已求解的地图均可切入水文，降雨、地表冲淤和外观分开控制。[模型说明](world-lab.html#guide)给出计算规则和适用范围。

*Trace [rain on the ridge](world-lab.html?mode=demo&lang=en&preset=river) from plot 24. Run the code for one step, then open Four trials and change one factor at a time. Inspect [terraces after rain](world-lab.html?mode=demo&lang=en&preset=basin). In [River at dusk](world-lab.html?mode=demo&lang=en&preset=estuary), compare the active streams with the channels in the artwork.*

**先看算法**　打开[方格推演](world-lab.html?mode=demo&preset=primer)，按“下次选择”停在第 14 步。5 号格已选定树林。正下方的 12 号格还能建几层？先预测，再按“单步”，最后打开邻接规则核对。选“分阶段播放”，在同一次推演中观察候选、图块、地形、营造和聚落。点选阶段可固定显示方式，继续单步或回看。

**[单步计算与代码](editor.html#world/15-0-5-12-4-126-15-63-31-127-62-122-104)**　“算法”内点选事件行设置断点。监视 12 号格并勾选“变化时暂停”。第 15 步可直接进入图文编辑器，运行 JavaScript 核对候选交集。修改一个来源条件再运行，写下对照结果，另存为 Markdown、PDF 或离线网页。

**同图对照**　在“算法”中打开“九组对照”，核对当前种子下的三种选格与三种取值策略。选择表中的步数跳到首次差异，撤销回到原实验。另存现场可保留监视地块、断点、当前步数和素材。0.8.0 的世界生成文件按原策略载入。

**场景素材**　[潮湾聚落](world-lab.html?mode=demo&preset=harbor)中打开“素材”，分别更换屋顶、树冠、道路和帆船。四项可独立组合，素材的显隐与绘制风格由相机设置保存。单独保存条件时仅保留实验本身。

**同一幅地图的三种画法**　在“营造”或“聚落”中选择晴湾、灯火或水墨。旋转、平移和缩放取景。用“外观”导出 PNG。需要保留可继续操作的阶段、步数、风格和视角时，请另存现场。

*Begin with [First grid](world-lab.html?lang=en&mode=demo&preset=primer). Choose Next choice and predict which options survive in plot 12. Advance one step. Play stages follows the same run through five views. In the last two, compare Daylight, Lanterns and Ink. Save a scene to continue the experiment later.*

**再改局部条件**　从[潮湾聚落](world-lab.html?mode=demo&preset=harbor)出发，找到一座一层小屋。选择“一圈”和“加层”，点击屋顶。比较金色边界内外的变化。撤销后，改选“两圈”，再点同一座房子。哪几块地在两次实验中有了不同的结果？“全图重算”保留手动固定的地块，“生成全图”会清除这些固定条件。

换到[六角梯田](world-lab.html?mode=demo&preset=terraces)或[方格街区](world-lab.html?mode=demo&preset=crossroads)，在同一个现场切换高程、候选熵、邻接图和聚落。滚轮或双指缩放，拖动平移，按住 Shift 拖动旋转。聚落中可单独调整高程和楼层，改动相邻许可后可以从头回放，另存 CSV 逐行核查。

**[奇环挑战](world-lab.html?mode=demo&preset=triangle)**　12、13、17 号地块两两相邻。一块地涂橙色，另外两块地各能涂什么颜色？逐步查看两色方案的冲突与回退，换成三色，再解释两次实验的差异。见[实验说明与 CSV 读法](world-lab.html#guide)。

*Open [Odd cycle](world-lab.html?mode=demo&lang=en&preset=triangle). Replay the two-color conflict one step at a time. Predict the color of the last site before you allow a third color. Then try a local edit in [Tidal village](world-lab.html?mode=demo&lang=en&preset=harbor). Which neighbors are fixed outside the ring? [Read the experiment notes](world-lab.html?lang=en#guide).*

### 操作与保存

**保存与接续**　“保存条件”导出可复算的参数，讲解页可另存学习记录。将任一文件拖入同一实验即可载入条件，文件最大 1 MiB。蚂蚁、生命游戏、分形和世界生成另有“保存现场”，可带上当前进度、参数、外观及可选备注，下载为最大 8 MiB 的 JSON。打开同一实验，选择“载入文件”或拖入现场文件，暂停在保存处。学生版与教师版通用，分享前请检查备注。

**画布外观**　蚂蚁、生命游戏、分形、一维元胞、密铺与世界生成实验可从八套配色起步。按 G 显隐网格，或修改格线颜色、线宽和不透明度。网格密集时自动略去细线。蚂蚁和生命游戏可另选笔触、边缘与格子大小。选“导出 PNG”保存当前画布，双图左右排列。“下载外观”另存配色、分区与格线。拖到另一座支持外观的实验台即可套用其中适用的设置。

**分区与分代**　蚂蚁和生命游戏可填写四条分区条件，按顺序使用首个命中的颜色。试试 `x<0`、`y>0` 或 `(x+y+t)%2=0`。未命中的位置可按六种自定颜色循环，或保留基本配色。生命游戏单图还可按回看范围内本次连续存活的起始代着色。对照图保留共有、仅 A、仅 B 三种集合。分形和一维元胞按行号或批号着色。

**[坐标与规则](life-lab.html?mode=demo)**　打开参数栏，选择“坐标与规则”。从单图开始，以下操作都可以单独下载为规则文件。将规则文件拖入生命游戏后先审阅，再决定是否启用。

| 模式 | 可直接试用的内容 | 观察方法 |
|---|---|---|
| 坐标点亮 | `x=y` 或 `x^2+y^2<=100` | R 取 15。第一式点亮 31 格，第二式得到实心圆盘。生成后从第 0 代开始。 |
| 逐格规则 | `n=3 \|\| (alive && n=2)` | 在指定方窗内更新。让滑翔机走到边界，与默认无限方格的结果比较。 |
| 双规则对照 | A 用上式，B 在上式外加括号并接 `&& env < 0.75` | 设环境为 `(x+4)/12`。两盘从当前同一组活格出发，首次出现分歧时自动暂停。 |
| JavaScript | `return cells.map(([x,y]) => [x+1,y])` | 每次单步横移一格。固定视图，核对坐标和全场活格数。 |

坐标原点为 (0, 0)，x 向右，y 向上。方窗的两轴均从 −R 到 R，R 为 1 至 96 的整数。逐格规则从上一代读取八邻居活格数 `n`、自身 `alive` 与代数 `t`，默认在方窗内生成下一代。公式最多 512 字符，支持比较、布尔组合、次方和 `abs`、`sqrt`、`min`、`max`、`floor`、`sin`、`cos`，三角函数用弧度。坐标点亮与逐格规则需要可精确表示的安全整数代数。

JavaScript 接收 `cells` 与 `t`，返回不重复的整数坐标对数组。大代数用十进制字符串。每代独立隔离执行，单次上限 1.5 秒，源代码最多 32,768 字符，坐标输入输出各限 1 MiB，输出最多 40,000 格。出错时保留上一代。JavaScript 用于单图。切换规则前可先保存现场，载入含规则的现场可回看已有画面，续推前请审阅并启用。

**[跨越边界的滑翔机](life-lab.html?mode=demo&preset=travel)**　选择“快进”推演 80 代。黄色方框以 (16, −16) 为中心，半径 2，包含 25 格。预测滑翔机首次进入方框和首次点亮中心格的时刻。两次事件相隔多少代？第 74 代框内已没有活格，下一代会怎样？

**随活格扩展**　在“坐标与规则”中勾选。单盘和双盘分别计算每个活格及其八邻格，使用 16 × 16 的格块，远处保持空白。每盘最多 40,000 个活格。底图仅计算视口中心附近最多 193 × 193 格。波纹等会在远处自发生成新格的规则请用方窗。

**测量**　选“测量”，输入 x、y、R 后点“应用”，或选“选点”再点画布。R 为 0 至 96，改变测量位置不会增删活格。上图从左到右显示中心横行，白线标出中心，双盘上排为 A、下排为 B。下图统计每代区内活格数。“区内首见”和“中心首见”从保留记录的开头查到当前代，双盘取任一盘最早的记录。CSV 也只导出这段区间，含绝对代数、盘面代数、中心状态、邻居数、区域计数及逐代增减、横截面、环境值和双盘差异。

**分支**　回看至要改变的那一代，选“分支 → 新建分支”。在新分支编辑格子或规则，原分支的后续记录仍可查看。各分支保留独立的历史、规则、测量点和视图，共用外观。新分支从零累计推演次数，盘面代数沿用分支点的时间。在双规则分支中修改规则，新对照以当前 B 的格子为共同起点，沿用绝对代数。保存现场默认包含所有分支和备注，分享时可勾选“仅保存当前分支”，单独保存会保留名称与分支代数。载入现场后，每个分支的自定义规则均需审阅后启用。

**[Glider across tiles](life-lab.html?mode=demo&preset=travel&lang=en)**　Advance 80 generations. When does the first cell enter the marked square? When does its center first come alive? Compare generations 74 and 75. Use Measure to move the probe and export the visible history. Choose Branches → Fork here to try an edit while keeping the original future. To share one result, select “Save only this branch”. Expanding rules evaluate live cells and their eight neighbors on each board. Keep the fixed square for spontaneous births elsewhere.

**[滑翔机与阈值](life-lab.html?mode=demo&preset=barrier)**　先预测哪一列会出现分歧，再点“快进”。点“前一代”，在画面中心的小框周围数一数活邻居。点“定位分歧”，核对两盘结果。把 B 的 `<` 改成 `<=`，从同一起点再试一次。哪一代的哪一格会最先改变？

**[双源波纹](life-lab.html?mode=demo&preset=ripples)**　两列波相遇，底图显示当前环境，亮格表示上一时刻环境超过 0.68 的位置。初态取自 `t = −1`。在“编辑底图”中切换 `env`、`n/8` 或“波纹”，观察同一代的亮格。再改动规则中的 0.68，单步比较。

**环境与着色**　环境公式只取 `x, y, t`，其中 `t` 为绝对代数。结果限制在 0 到 1，留空取 0。规则可用 `env` 决定下一代。底图还可读取当前的 `n, alive`，双盘时读取 B。底图数值在 0 到 1 之间映射到两端颜色，换色、显隐和缩放都保留推演结果。环境值无效时停止推演，底图公式的无效值只留空对应位置。

**[Glider threshold](life-lab.html?mode=demo&preset=barrier&lang=en)**　Advance to the first difference. Inspect the previous frame and count the neighbors. Change `<` to `<=` in rule B and repeat. Which cell differs first now?

**[Twin ripples](life-lab.html?mode=demo&preset=ripples&lang=en)**　The field at time `t` determines live cells at `t+1`. The first frame uses `t = −1`. Switch between `env` and `n/8` to recolor a frame. Changing the threshold in the rule affects the next frame. Both rules use the same absolute time and a shared field in [0, 1]. The color formula reads board B in a comparison.

**分享**　条件文件传递状态，规则文件传递计算方法，外观文件传递画法，现场文件可将它们一并保存。导入外观保持实验状态。改变规则或改用预设时从新的起点观察。无需登记个人信息。

**《山月》**　新开[生命游戏](life-lab.html?mode=demo)，载入 [moon-rule.json](art/moon-rule.json)，检查逐格公式后选“应用规则”。载入 [moon-style.json](art/moon-style.json)，取消“标出起始位置”，快进 8 代并点“全景”。两份文件也在课堂包的 `art` 文件夹。先把倒影换成另一种颜色，核对活格数。再改动水波公式中的 `t/4`，观察水纹的位置。用同样的方法分辨画面变化与状态变化。

**Moon over the hills**　In a fresh [Life lab](life-lab.html?mode=demo&lang=en), load `art/moon-rule.json`, review the expression and apply it. Load `art/moon-style.json`, clear “Outline initial cells”, advance eight generations and select “Fit”. Compare the live cell count after recoloring the reflection. Then change `t/4` in the rule and follow the ripples.

**配色参考**　[莫奈的吉维尼时期](https://resources.metmuseum.org/resources/metpublications/pdf/Monets_Years_at_Giverny_Beyond_Impressionism.pdf#page=131)、[梵高《星月夜》](https://www.moma.org/collection/works/79802)、[米友仁《云山图》](https://www.metmuseum.org/art/collection/search/40007)、[葛饰北斋《神奈川冲浪里》](https://www.metmuseum.org/art/collection/search/45434)。实验台以自主选择的色值和程序绘制的笔触表现这些色彩关系。原作和馆藏图像均留在原站。

**[构型库](index.html#demo/patterns) · [Pattern library](index.html?lang=en#demo/patterns)**　71 个可直接操作的起点。可用中英文名称、作者和问题检索。先试[九种单格删除](ant-lab.html?mode=demo&preset=deletions)，选出你预测最早分岔的一格，复算后点相邻两个步数，检查相同位置上的颜色和转向。蚂蚁和生命游戏都支持双指缩放，按住 Shift 拖动可框选放大。

**[星河花窗](life-lab.html?mode=demo&preset=lattice)**　十五朵脉冲星之间分布着三十二个闪烁器。先预测整幅图要经过多少代才会恢复原状。看第 3 代和第 6 代，比较花心与花间的短线。活格总数的变化能告诉你哪些信息？还需要检查什么？

**观察代数**　选择[双滑翔机碰撞](life-lab.html?mode=demo&preset=collision)，依次查看第 14、15、24 代。再打开[十格增长](life-lab.html?mode=demo&preset=ten-cell)，比较第 576、864、1,152 代的全场活格数。观察按钮用绝对代数，“快进”从当前代追加，速度选“全速”可连续计算。浏览器限制后台线程时自动逐代推演。用“全景”看全场，用“复位”重新查看已移出回看范围的早期图案。[经典构型与来源](THIRD-PARTY-LIFE.txt)列有可复算的观测。

**构型编辑**　兰顿蚂蚁从初始黑格打开草稿，生命游戏从正在查看的一代打开草稿。点格可增删，框选后用鼠标拖动或按方向键移动。旋转以选区外框左上角定位，镜像沿竖轴翻转。复制后点选粘贴位置的左上角。在双盘中也可以从 A 复制，切换到 B 后选“粘贴”。重叠时保留原状。撤销和重做只影响本次草稿。取消保留打开前的盘面，应用后从第 0 步或相对第 0 代开始。

**同一起点，改变一个条件**　兰顿蚂蚁选“以 A 为基准建立对照”，保留 A 的初始黑格，在 B 上改一格。不同格数统计两盘颜色不同的位置，蚂蚁格距是横向和纵向距离之和。生命游戏可从当前代建立 A/B 对照。默认配色下，橙、蓝两色分别表示仅在 A、仅在 B 中存活的格子，青色表示两图共有。点“退出对照”可回到原实验。

| 直接试验 | 先预测，再核对 |
|---|---|
| [R 五连格减一格](life-lab.html?mode=demo&preset=r-minus) | 只在 B 中删去 (0, 1)。第 4 代两图各有几个活格？其中几个位置重合？检验“差异格数 = A 活格数 + B 活格数 − 2 × 共有活格数”。 |
| [R 五连格加一格](life-lab.html?mode=demo&preset=r-plus) | 在 B 中加入 (1, −1)。第 8 代和第 32 代，哪一幅图的活格更多？用全景观察，再从折线图旁下载 CSV。它包含回看窗口起点至当前选定代的读数。 |
| [同源混沌游戏](sierpinski-lab.html?mode=demo&challenge=center) | 两图共用同一串顶点选择。把 B 改成与 A 相同的比例，检验读数是否同步。依次改用 50% 和 65%，对照最近 16 批各自的中央落点占比。 |

**回看与续推**　生命游戏和分形推演都可以按 ← 回看、输入整数定位、按 End 返回最新。回看滑翔机时可对照第 0 代和第 4 代的全场形状与位移。生命游戏最多保留 512 个状态，双盘合计按 131,072 个活格控制，至少留相邻两代。回到较早一代继续推演，会替换本分支在该代之后的记录。要保留原记录，可先新建分支。混沌游戏可回看前 128 批。杨辉三角和规则 90 可按行号或代数重算。回看历史留在本页，条件文件仅保存各实验的起点或当前快照。生命游戏对照快照包含两盘、起始代与相对代数。蚂蚁保存双盘初态，混沌游戏保存主图的生成参数。

**三项对照挑战**　展开标题旁的菜单，可另开实验并排比较。三项共用实验台的操作、条件文件和记录方式。每项都可以重新选择起点。

| 实验 | 改动与核对 |
|---|---|
| [高速公路挑战](ant-lab.html?mode=demo&challenge=highway) | 对照 18 格与全白初态。比较两个 104 步区间的转向与位移，再用 741 格、9 格或删去一格的构型复查。[数据、证据和证明入口](ANT.md) |
| [生命游戏](life-lab.html?mode=demo&challenge=glider) | 比较滑翔机第 0 代和第 4 代，预测第 40 代。将一个活格移到别处，再检查推测。这里保存当前活格和代数，载入时从这一代继续。 |
| [分形变化](sierpinski-lab.html?mode=demo&challenge=center) | 保持种子不变，每次向顶点移动 35% 或 50%。按批增加样本，比较中央区域的落点数。图上保留最近 32,768 点，累计读数覆盖全部样本。 |

- [兰顿蚂蚁](ant-lab.html?mode=demo)　选择“全白棋盘”，在任一盘点一格，再选“查找首次分岔”。按 ← 回退。拖动或滚轮缩放可固定观察位置，暂停后指向任一格可对照两盘颜色。“跟随”追踪蚂蚁，“全景”查看整体。“逆推核验”在副本上还原初态。
- [一维元胞自动机](rules-lab.html?mode=demo#live)　直线模式下输入 1，两侧初始全白。设规则 170 和 240，观察两个黑格向相反方向移动。缩小窗口让两格离开画面，再把窗口中心调到当前行号。对照窗口差异和全行差异，双击复位视图。选择周期环时，环宽会改变实验本身。
- [谢尔宾斯基三角形](sierpinski-lab.html?mode=demo)　选“逐行生成”，跳至第 2⁶⁰ − 1 行，再走一步。窗口只显示杨辉三角的一部分，右侧读数另列整行的奇数个数。
- [迷宫](maze-lab.html?mode=demo)和[有环迷宫](maze-lab.html?lesson=2&mode=demo)逐图改变一处墙点。[证明](proof-lab.html?mode=demo)逐例验证前进与撤销。材质三课依次提供移动采样、连续换种子和扫切面。几何两课可测量旋转中的正投影，或逐组比较杆长。

演算与视野分开。移出画面的格子仍参与推演。有限地图和有限材料组合遍历后会循环。连续计算受设备内存和数值精度约束。逐例验证可找出反例，普遍性结论请查阅相应证明。

**[方法附注](index.html#methods)　·　[四步探究](index.html#path/search)　·　[可选成长记录](index.html#growth)**　26 篇双语附注与 56 个概念互相链接。网页中的〔方法名称〕可另开详页，原题和草稿留在原处。试着[撤去归纳起点](index.html#methods/peano)、[追问同伴的判断](index.html#methods/socrates)或[重新审视杆长实验](index.html#methods/polya)。普通任务单和探究稿不印网页旁注，查阅资料时可以单独打印附注或[下载可编辑稿](editor.html#method/polya)。

**换个条件，再试一次**　从[迷宫的费用](index.html#transfer/search)、[规则的区别](index.html#transfer/proof)、[纹理的方向](index.html#transfer/materials)或[拼接的误差](index.html#transfer/zome)进入。先写判断，点开两组实验，回原页填读数。再调一个量或改一幅图，找出原来解释的适用范围。网页核对读数，解释留给同伴复核。[教师追问与复算](CURRICULUM.md#迁移挑战)

**保留自己的版本**　实验课、几何笔记与迁移挑战都可选择“加入成长记录”。草稿随刷新清除。只带走本次作品可下载 MD。保留多版请在刷新前到成长记录中“备份全部”。文件含所选文字、课题、保存时间及挑战的读数和设置。对外分享前先选课题，再点“仅下载本课”，并核对文件内容。实验原始记录与几何自查进度单独保存。

“打开记录”替换当前集合。“合并记录”保留已有记录，跳过课题、时间和内容均相同的条目。合计最多 120 份。按课题对照后选“从这版继续”可恢复草稿。下一课优先展示上一课的当前修订，若为空则回看最近保存的非空修订。

**[空间搭建手册](index.html#zome)　·　[教师教案](ZOME.md)　·　[试写一份讲义](editor.html)　·　[English editor](editor.html?lang=en)**　用 25 个项目串起 63 项图解活动和 170 道拓展。按题号找任务，点击“编辑与分享”另开可改写的副本。第 25 单元用项目和拓展组织开放研究。

**课前分发**　给学生发 `OCC-Student-0.30.0.zip`，教师自留 `OCC-Classroom-0.30.0.zip`。学生包保留实验、札记、自查反馈和空白记录单。教师包另附参考答案、追问、项目文档和九份示范记录。先让学生独立预测，再按需分享示范记录。两包都能打开同一份学生实验记录。

**[Open in English](index.html?lang=en)**　Extract the folder and open `index.html` in a browser. Choose English. Start with the station puzzle, then try a ring maze. Use Print for student sheets and teacher notes. The classroom works offline.

| 试教顺序 | 课堂任务 | 备课 |
|---|---|---|
| 01 · 40 分钟 | [哪一站更近](maze-lab.html)　先预测，再切换直线、格点与两种缺口 | [第一课记录单](index.html#teach/maze) |
| 02 · 40 分钟 | [走通就是最短吗](maze-lab.html?lesson=2)　改邻点顺序，保存一份地图和实验进度，再导入重放 | [第二课记录单](index.html#teach/ring) |
| 03 · 40 分钟 | [一格之差](ant-lab.html)　停在第 3,281 步，各指一次方向，再走一步 | [第三课记录单](index.html#teach/ant) · [深入讨论](ANT.md) |
| 04 · 40 分钟 | [四种方法，同一幅图](sierpinski-lab.html)　对齐三种逐格构造，再固定种子改变前进比例 | [第四课记录单](index.html#teach/sierpinski) |
| 05 · 25 分钟 | [证明游乐场](proof-lab.html)　完成六关引导练习，用 [Lean 源码](Ant.lean) 复核 | [第五课记录单](index.html#teach/proof) |
| 06 · 35 分钟 | [放大以后，细节从哪来](texture-lab.html)　量化固定贴图插值与同一区域重新取样的差异，导出通道 PNG | [第六课记录单](index.html#teach/texture) |
| 07 · 40 分钟 | [砖一样多，图案为什么不同](noise-lab.html)　圈出异向边，比较单次反例与多次平均，导出 CSV | [第七课记录单](index.html#teach/noise) |
| 08 · 40 分钟 | [同一块木头，切面为何不同](timber-lab.html)　转动切面、追踪同一空间点，导出切面 PNG | [第八课记录单](index.html#teach/timber) |
| 09 · 40 分钟 | [改一条规则，哪一格先变](rules-lab.html)　编辑真值表，构造让两规则产生分歧的初态 | [第九课记录单](index.html#teach/rules) |
| 10 · 40 分钟 | [连接相邻面心，会得到什么](polyhedra-lab.html)　转动五种正凸多面体，交换原体与对偶体的计数 | [第十课记录单](index.html#teach/polyhedra) · [示范](examples/polyhedra.json) |
| 11 · 40 分钟 | [三种杆长，哪两种拼法一样长](golden-lab.html)　区分精确比例、读数和容差，再交给同伴复测 | [第十一课记录单](index.html#teach/golden) · [示范](examples/golden.json) |
| 12 · 45 分钟 | [同一条局部规则，怎样在不同空间长出宇宙？](universe.html)　从邻格推算一步，换空间、换画风，再独立复验 | [第十二课记录单](index.html#teach/universe) · [规则演练](universe.html?model=custom) |

按[空间几何与搭建](index.html#path/zome)、[程序生成的世界](index.html#path/materials)、[距离与搜索](index.html#path/search)或[从猜想到证明](index.html#path/proof)选一条路线。先修概念、实作任务、同伴复核要求和自查题在同一页。也可从[十篇札记](index.html#notes)进入，或在[双语概念索引](index.html#concepts)里查 `BFS`、`奇偶性`、`∀` 或 `MAE`，再选择“完整先修路线与任务”。学生记录单每课一页。证明练习按预设步骤给反馈，正式检查可运行 `lean Ant.lean`。闯关与自查进度只保留在当前页。

### A4 打印

只需要纸本时，解压 `OCC-Print-0.30.0.zip`，选择“中文”或“English”文件夹，按需打印。教师参考含答案，请单独保管。方法附注含推演，宜在独立尝试后发放。已有七册双语 PDF 时，可用 `python -B tools/package.py --print-only` 重新分册。

每种语言的探究单共 37 页，前 12 页按课号排列，后 25 页对应几何单元。每种语言的方法附注共 26 页，按 N01 至 N26 查找。在学习路线或几何单元里选择“打印空白探究单”，草稿和成长记录不会印到学生纸上。

迁移挑战每种语言 4 页，T01 至 T04。每组一张，配合网页做两次实验。共用设备时，由一人操作并报读数，其余人独立填表，再交换解释。网页直接打印同样给出空白单。

在[备课与打印](index.html#teach)选课程与身份。学生单每课一张，配好纸笔底稿。教师单把四步任务、核验、追问和观察区放在同一面。双语成册版前 12 页为中文，英文从第 13 页起。几何手册前 52 页为中文，英文从第 53 页起。打印第 1 至 24 单元时，每个单元可双面印一张纸，第 25 单元用两张。

按 A4 纵向、实际大小打印，关闭浏览器页眉页脚，无需打开背景图形。第 8 课使用直尺和圆规，按 100% 打印。混合语言发放时先选页码范围。

### 让学习材料能传给下一位老师

**整套取用**　解压 `OCC-Knowledge-0.30.0.zip`，从 `README.md` 选择中文或英文目录。每种语言有 442 份独立文稿。两种语言的同一题使用相同的相对路径，例如 `zh/task/7.3.md` 与 `en/task/7.3.md`。图解随 Markdown 保存。将一份文稿拖入编辑器即可改编、运行示例或打印。若需教师讲解，可在素材库勾选“附自查讲解”后再打开对应素材。

1. **挑一份材料。** 打开[角亏小实验](editor.html)试用。可以从[第 7.3 题](editor.html#task/7.3)、[对偶概念](editor.html#concept/dual)或[整单元](editor.html#unit/21)直接开始。用“素材”查编号、概念或关键词，可单插图解、插到光标处或另起新稿。需要核对思路时勾选“附自查讲解”。学生版仍保留可展开的自学讲解。
2. **改一个量。** 在代码块上点击“编辑”，将 `const n = 3` 改为 `const n = 4`。先猜四张正方形在一个顶点如何相遇，再点“运行 JS”。控制台里四张的角亏应为 0°。修改表格并写出理由。用“查找”批量替换，点击公式复制 LaTeX，代码可单独复制或下载。用“版本”临时保留修改前后的文稿。
3. **按收件人选择文件。** 继续修改用“下载 MD”（Ctrl+S），另一个人可直接拖回编辑器。OCC 图以嵌入式 SVG 引用随文保存，第三方阅读器若过滤图片数据可改用“分享网页”（Ctrl+Shift+S）。它生成自带字体与图解的单文件 HTML，代码只作阅读。印刷时选“存为 PDF”，在浏览器打印窗口选择“另存为 PDF”，使用 A4，关闭浏览器自带页眉页脚。需要看输出时，先将结果写入正文。
4. **更新与交接。** 用“打开”读取收到的 MD，标出所改条件和改编者，保留署名，再另存新版。文稿与最近十次快照只在本页保留。关闭前保存所需版本。分发前核查是否包含答案和个人信息。几何自查 JSON、实验记录 JSON、编辑文稿 MD 各有不同入口。

编辑器支持 Markdown、表格、脚注、行内与独立公式、代码折叠和查找替换。同步 JS 在隔离环境中按需执行，限时 1.5 秒，单段最多 32,768 字符，最多 80 行控制台输出。HTML 只预览常用结构和基本样式。其他代码可编辑、复制和下载。外部图片保留替代文字，课堂插图从本地图集选取。

### 一次可以互相复核的编程挑战

**[从图案反推规则](index.html#investigation/rules)**　每种语言一张 R09 探究单。先在纸上圈出每次更新用到的三格输入，再到[网页实验](rules-lab.html#identify)改变中间三格。点选已知输入可看到证据出现在哪里，点选候选编号可在上方对比图案。“将观察结果写入记录”仅追加到当前页，请在关闭前保存实验记录。

[可编辑的双语程序](editor.html#investigation/rules)从 256 条规则中逐步筛选。把第一行的 `"011"` 换成另一种排列，运行 JS，核对剩余编号。教师可在[课程地图](CURRICULUM.md#从图案反推规则)查阅十五分钟教学建议、完整论证及匿名小组观察表。

**从比较两条规则开始**

1. 打开[真值表先修路线](index.html#study/truthTable)，让同伴用一个三格例子解释输入和输出。进入实验，A 固定为规则 90。先在纸上写下把 B 的 010 输出翻转后，第 1、2 行中间五格的预测。
2. 点击 010，B 变为 94。定位首次分歧，再用向下按钮逐行核验。记录两组中心五格。橙色斜线标出 B 与 A 不同的位置。
3. 选“只改 111”。保持单个黑格起步，读出 111 使用次数，点“记下本次”。先找理由，再改成“三连格”，再记一次。解释为什么第一组相同、第二组不同。读到的三格必须来自上一行。
4. 保存 JSON，交换回放。用 CSV 的 `different` 列求和，核对图上 65 列、32 行内的差异总数。最后只翻转 001，看同伴能否在不运行程序的情况下指出第一次分歧的坐标。

[生命游戏示例](examples/life.json)可在[独立实验](life-lab.html)中回放第 0、4 代。第 3、4、9 课共用[一格之差](examples/ant.json)、[分形抽样](examples/sierpinski.json)、[规则反例](examples/rules.json)三份配套示例，各文件在对应实验打开。第 1、2 课沿用迷宫地图文件。第 5 课用纸笔步骤和 Lean 文件交接。

### 第一次带班，先用十分钟做一组对照

1. **用 2 分钟猜。** 进入第 7 课。每盘两种朝向各 60 块，先猜哪盘的异向边更多。用一个格子示范，共用一条边才算邻居。
2. **用 3 分钟量。** 核对后点击“记下本次”。保留种子 2026，把尺度从 4 改到 1，重新预测并核对，再记一次。比对哪一盘保持了原值。
3. **用 3 分钟反驳。** 保持尺度 1，种子改成 2。写下原猜想和反例，说明一张图能否概括所有排列。
4. **用 2 分钟交换。** 选择“保存记录”。同伴在相同实验中打开 JSON，逐行回放。只看单张截图能恢复种子和尺度吗？

第 6–8 课分别提供 [采样对照](examples/texture.json)、[排列反例](examples/noise.json)、[切面旋转](examples/timber.json)。打开对应实验，在记录区选“打开记录”并选择样例。每份文件最多 12 组，另存当前设置和 480 字符内的解释。回放按参数重新计算，记录区不自动上传或持久保存。PNG 和 CSV 用于分析或插图，复现实验请同时保留 JSON。不要在解释中输入身份信息。

**English quick start.** Distribute the Student ZIP. Keep the Classroom ZIP for teachers. Choose [Procedural worlds](index.html?lang=en#path/materials). For lessons 6–8, choose Open JSON and select the matching file in the teacher pack’s `examples/` folder. For lesson 12, start a [Signal experiment](universe.html?model=custom&panel=info&lang=en) and export your own JSON. Replay the rows. Change one variable, record again and save a new copy. Share the JSON along with a PNG or CSV.

## 一、课程选题与优先级

| 顺序 | 学生遇到的问题 | 从已有资源中取什么 | 做成什么，如何验收 |
|---|---|---|---|
| 1 · **哪一站更近** | 地点没动，为什么答案会变？ | 网格绘图的距离着色、等距边界、迷宫地图 | 一张可改墙的图，能切换三种距离。得到 B、平手、A 三个结论，能解释各自的条件 |
| 2 · **走通就是最短吗** | 两段程序都到终点，凭什么选一条？ | 迷宫制造局、生成树、回溯、巡线小车 | 同图逐步对照深搜和广搜。提交一张有环反例图，解释队列、回溯和无路终止 |
| 3 · **蚂蚁真的在随机走吗** | 确定规则为什么也会让人意外？ | 兰顿蚂蚁、自学教程、Snap! 起步工程 | 预测四步、回放、翻转一个初始格再对比。能找出首次分歧，区分观察与证明 |
| 4 · **怎样证明边界公平** | 看上去等距的线，怎样构造和证明？ | 尺规作图、数学思维学院、辅助线 | 用纸笔和可拖动图做一题双向论证，再回到第 1 课检验适用条件 |
| 5 · **随机怎样生成秩序** | 随机选点，为什么会留下空洞？ | 混沌游戏、网格、纹样、递归、风场 | 固定顶点选择序列只改收缩比，再固定收缩比改变抽样。提交对照及解释 |
| 6 · **模型怎样接受数据检验** | 行星越远，周期按什么规律改变？ | 太阳系数据与互动世界、科学计算资料 | 选三颗行星，统一单位，比较周期平方与轨道半长轴立方之比，说明近似和数据来源 |

**首轮独立试教优先选择前三个题目。** 第 1、2 课共用地图与实验记录，第 3 课换模型，检验哪些功能真正通用。分形和证明已有扩展课。等距边界作图与行星建模仍在选题阶段。表内序号表示选题优先级，试教版页码见上表。

**先验证需求。** 首次试教时收集两类证据。教师在哪一步需要额外解释，学生离开软件后还能否解释答案为何改变。如果同一脚本用纸笔即可达到目标，保留纸笔版，把开发时间用于手工难以完成的操作，例如同时比较多张地图、回放搜索过程和定位首次分歧。

### 第一课样张　Which station is closer?

5×5 格点，横轴向右、纵轴向上，相邻点相距 1。两站是 A(0,0)、B(4,2)，出发点 P(1,4)。方格移动只许上下左右，步长相同。图中 × 表示不可进入的格点。

```text
  y
  4   · P · · ·
  3   ○ × × × ×     ○ 为唯一缺口
  2   · · · · B
  1   · · · · ·
  0   A · · · ·
      0 1 2 3 4   x
```

| 轮次 | 只改变一项条件 | 到 A | 到 B | 如何说服同伴 |
|---|---|---:|---:|---|
| ① | 暂时撤墙，允许直线 | √17 | √13 | 比较距离平方，B 近 |
| ② | 仍无墙，只沿方格走 | 5 | 5 | 写出必需的横、纵位移，给出达到下界的路线 |
| ③ | 加上图中的墙 | 5 | 7 | 两条路都必须过 (0,3)，分段求最短，A 近 |
| 迁移 | 缺口改到 (4,3)，原缺口封闭 | 11 | 5 | 先独立画路线，再用逐层搜索复核，B 近 |

**40 分钟试教脚本**　0–5 分钟投票并写理由。5–12 分钟纸上求距离。12–22 分钟开关墙和移动缺口。22–32 分钟逐层点亮格点，与手算互证。32–38 分钟交换自制地图。最后两分钟交一张包含“我的结论在什么条件下失效”的离堂条。

**教师追问**　“画出一条 7 步路线，能排除 6 步吗？”从 P 到唯一缺口至少 2 步，从缺口到 B 至少 5 步，两段都能走到这个下界。若学生只会读屏，关掉着色再说一次。小学高年级可用线绳比较直线，初中加入平方与路径，高中延伸至带权图及 Voronoi 分区。

**评价量规**　0 级只报答案。1 级能给路线。2 级能解释为什么更短的路线不存在。3 级能改一个条件构造反例并验证。课堂仅留匿名分布与常见误解，缺答单列。

## 二、三项值得投入的公共能力

1. **把同一个问题放到纸面、交互图和程序中。** 学生页有“先猜、单步、重置、改一个量”；教师页有误解、追问、板书和无设备备用活动；程序页先附一份可读算法和一份许可清楚的 Snap! 起步作品。三者共用同一题设和数值样例。
2. **让同伴能复现实验。** 前两课可导出当前地图、规则、预测和进度，在另一台设备导入后逐拍复核。记录保存在本地，不含身份信息。先观察教师需要重放哪些步骤，再决定是否需要跨实验的交换格式。
3. **让教师能改课。** 第一位外部贡献者应能只改一张地图、一句问题或一条译文，通过预览和样例检查。验收方式是由另一位教师改出一张会让原结论反转的地图并教给同伴。

## 三、90 天实施顺序

以下按一名兼职维护者每周约 6 小时估算，首季度约 78 小时。每个阶段都可单独交付，时间不足时削减范围。工时、试教人数与指标均为建议值。

| 时间与预算 | 交付与责任 | 继续投入的条件 |
|---|---|---|
| 第 1–2 周 · 12 h | 维护者确认首课素材权属和引用，教师审一次数学与中英文题面，打印样张并做无设备走查 | 另一位教师读完一页纸能复述目标、算出四组结果。受限素材改用原创数据与图形 |
| 第 3–4 周 · 12 h | 选型确认后实现最小交互，输出离线包、打印页、双语题面和 4 个基准案例 | 断网冷开、键盘和触控可完成主任务，换语言保留地图；封死缺口显示不可达 |
| 第 5–6 周 · 12 h | 教师试教第 1 课，维护者修复阻断，完善匿名量规、发布检查和贡献说明 | 目标为 2 位非作者教师独立备课，每人用时 ≤15 分钟。任何人需作者现场解围，先修再扩 |
| 第 7–9 周 · 18 h | 复用第 1 课地图制作迷宫对照，分清生成与求解，附一张有环图、一张无路图 | 既能重放又能手算，学生能举出深搜首次到达路径较长的例子。关键误解未消除则回改题面 |
| 第 10–11 周 · 12 h | 制作蚂蚁纸模和单步对照，验证不同模型如何复用已有部件 | 另一位教师能指出首次分歧；记录无需新增账户或服务。时间不足只交纸模 |
| 第 12–13 周 · 12 h | 复审许可、双语、可访问性与离线包，准备首个公开候选、维护成本表和试教小结 | 达标几课发几课。仓库归属、许可与公开范围确认后才执行 GitHub 发布 |

**停做清单**　首季不建账户、排行榜、通用题库、云端作品库、教务后台或在线 AI 助教。已有平台各自维护。未通过一次独立试教前，暂停扩大题量和搭建大型编辑器。

## 四、项目章程

- **使命**　让不同地区、语言和设备条件下的学习者，能通过观察、实验、编程和论证理解数学与计算。服务教师、学生、教育研究者和开发者。课堂可用性、学科正确性、可改编性依次优先于规模。
- **项目边界**　核心交付是可独立学习和修改的实验。教务、考试、班级监控、设备管理只作为外部系统；OCC 不接收其生产数据。教学知识与底层程序分别审核。
- **进入标准**　一个可讨论的问题、一项可操作的变量、一组可复算的结果、一个常见误解、一次迁移、一份无设备替代方案。允许纯纸笔探究作为实验的等价入口。
- **决策权**　发起人负责范围、预算与发布。学科审校人复算并检查教学误导；工程维护者负责构建、测试与回滚；语言审校人试走完整任务。角色可兼任，公开课例至少一位非作者复核。无人复核则保留候选状态。
- **公开协作**　小改动以问题单和合并请求处理。改变许可、采集数据、引入付费依赖或破坏旧实验的变更，先写明替代选项、成本与迁移方案，征求意见 7 天，由发起人记录结论。涉及权属变更须由权利人决定。争议期间保留上一稳定版。
- **维护与退出**　每月一次缺陷分诊，每季度复核课例与成本。重大数学错误、隐私或授权问题立即撤下相关包，保留更正说明并指回安全版本。无人维护的实验冻结、标记最后验证日期并提供接管方式。
- **成功指标**　记录独立备课中位分钟数、完成试教的教师数、在迁移题达到 2 级及以上的人数及有效作答分母、缺答人数、次月复用数、外部改编数和每课维护时数。小样本同时报告原数与教学条件，避免将课堂观察写成因果结论。

## 五、下一次技术讨论

可从 [六域课程地图](CURRICULUM.md) 查找问题与练习。[架构、开源与资助方案](STRATEGY.md) 记录长期设计选项。课堂版使用浏览器原生 JavaScript，可从本地文件夹运行。

## 六、从源码复核

运行 `python -B tools/package.py --knowledge-only` 可直接从编辑器的素材目录生成双语 Markdown 压缩包。命令调用本地 Node.js 生成文稿与配图，逐份验证图解回读、署名和目录配对。无需预先导出几何资料或准备 PDF。

编辑器与课堂共用静态文件。源码包附带已编译的浏览器脚本。更新编辑器引擎时，在源码根目录用 `npm ci --ignore-scripts` 按锁文件安装依赖，再运行 `npm run build:editor`。打包会同时整理第三方声明和本地数学字体。读者可[查看依赖与授权](vendor/NOTICE.txt)。

运行 `node tools/export-geometry.mjs` 可导出 258 行双语任务表、中英各 64 张 SVG 和各 26 份可编辑的 Markdown（25 单元含自学讲解，另附 1 份编程例文）。表中的题号与印刷页用于定位原书主题，题目、推理和作图来自 OCC。图解保存了作者与许可信息，改编时注明改动。

开发者首次运行测试前，在源码目录用 Node.js 24 执行 `npm ci --ignore-scripts --no-audit --no-fund` 安装锁定依赖。随后运行 `node --test`，用 Python 3.12 或更高版本运行 `python -B -m unittest discover -s tests`（或直接运行 `npm run check`）。运行 `python -B tools/package.py` 生成教师包，追加 `--student` 单独生成学生包。打包时将十四个实验页面（十二座 `*-lab.html`、`biosphere.html` 与 `universe.html`）共用的 `records.js` 等脚本嵌入各自 HTML。若已从打印页核对并合并双语 PDF，安装 `pypdf` 后追加 `--with-pdf` 可检查并附带对应讲义。七册均为中文在前、英文在后。课堂运行无需开发工具。

可选的私人索引在源码目录运行 `python -B tools/bookshelf.py <笔记库> --index <相对书目路径>`，可重复追加 `--note <相对笔记路径>`。它读取 Markdown 书目并按文件名定位 PDF，生成的私人页面只在本机使用。分享前只选教学包。
