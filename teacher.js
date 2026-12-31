"use strict";

const teacherGuide = {
  polyhedra: {
    answer: ["正方体的 (V,E,F) 为 (8,12,6)。每个面心连出 4 条线，每条算了两次，共 6×4÷2＝12 条。对偶正八面体为 (6,12,8)。两体每个顶点的角亏分别为 360°−3×90°＝90°、360°−4×60°＝120°，总角亏均为 720°。", "The cube has (V,E,F) = (8,12,6). Four links per face center give 6 × 4 ÷ 2 = 12 distinct edges. Its dual octahedron has (6,12,8). The vertex defects are 360° − 3 × 90° = 90° and 360° − 4 × 60° = 120°. Both totals are 720°."],
    debrief: ["正十二面体的对偶体是正二十面体 (12,30,20)。原体棱长加倍，体积乘 8。若学生认为棱数相同就能沿用原杆，请他在棱长为 1 的正方体上，量一量相邻面心的直线距离。为何只有 √2/2？", "The dodecahedron’s dual is an icosahedron (12,30,20). Doubling the original edge length multiplies volume by eight. Could we reuse the struts just because the counts match? On a unit cube, why are adjacent face centers only √2/2 apart?"]
  },
  golden: {
    answer: ["理想等长要求 1＋r＝r²，正根为黄金比 φ。按练习球心距，A 为 100＋161.8＝261.8 mm，B 为 262 mm。B 比 A 长 0.2 mm，超过 0.1 mm 上限，恰好符合 0.2 mm 上限。", "For an exact tie, 1 + r = r², with positive root φ. With the practice center distances, A totals 100 + 161.8 = 261.8 mm and B totals 262 mm. B is 0.2 mm longer. The gap fails a 0.1 mm limit and just meets a 0.2 mm limit."],
    debrief: ["按理想值，用一长替换一短一中。两短两中先变成一短一中一长，再换一次得到两长。若学生说“通过就是等长”，请他核对，调高限值后哪串读数变了？练习值为虚构数据，限值只用于总差。实物另查孔位与方向。", "In the ideal model, trade a short and a medium for a long. Two shorts and two mediums become one of each size, then two longs. Does passing mean equality? Which reading changed with the limit? Apply it once to the total gap. Check sockets and directions on real builds."]
  },
  maze: {
    answer: ["第 1 关按 A、B 顺序记录。直线距离是 √17、√13，B 近。沿街至少走 1＋4、3＋2 步，先横后竖就能走到，两站各 5 步。若允许斜走，每步最多改变每个坐标 1 格，两站最少 4、3 步。选做第 2 关时，到 B 经左缺口至少 2＋5＝7 步，经右缺口至少 4＋1＝5 步，两条路线都能画出。", "In Stage 1, compare A then B. Straight distances are √17 and √13, so B is closer. Street walks need at least 1 + 4 and 3 + 2 steps. Walking across then down achieves both in 5. With diagonals, each coordinate changes by at most one per step, giving minima of 4 and 3. Optional Stage 2. The left and right gaps require at least 2 + 5 = 7 and 4 + 1 = 5 steps to B respectively. Draw a route attaining each bound."],
    debrief: ["40 分钟聚焦第 1 关。看街景预测 4 分钟，画草图 5 分钟，标方格 6 分钟，两人轮流试走 15 分钟，叠看直线并互相解释 10 分钟。请学生指着同一张图说清走法变了什么。第 3、4 关留到学过广搜后，分别比较步数与耗时、展开数与路线代价。", "Spend 40 minutes on Stage 1. Allow 4 minutes for predictions, 5 for sketches, 6 for the grid, 15 for paired trials and 10 to overlay the lines and explain the results. Ask partners to point out what changed on the same map. Save Stages 3 and 4 for after BFS. Compare steps with time, then expansions with route cost."],
    mission: {
      answer: [
        "城市原图 9×9 中，BFS 和 DFS 均走 6 步花 22 分（展开 44、7 格），Dijkstra 和 A* 都走 10 步花 10 分，分别展开 65、17 格。只封正中一格 (4,4) 时，BFS 变为 8 步，DFS 暴涨至 48 步，借此区分一次巧合与算法保证。尺度细分 9×9/27×27/45×45 总格数倍数为 1×/9×/25×，A* 展开 17/92/226 格；清空全部路况对照时三尺度最低折算代价均为 6。",
        "On the 9×9 city map, BFS and DFS take 6 steps (22 min, 44 vs 7 expanded), while Dijkstra and A* find 10 steps (10 min, 65 vs 17 expanded). Blocking only the center cell (4,4) sends BFS to 8 steps and DFS to 48 steps, separating a lucky run from an algorithmic guarantee. Across 9×9/27×27/45×45 (1×/9×/25× cells), A* expands 17/92/226 cells; clearing all traffic locks all three scales at scaled cost 6."
      ],
      debrief: [
        "单元一三课时递进：第 1 课距离与证明、第 2 课搜索与反例、本实践课聚焦加权路线、计算成本、规模与现实边界。C1 观测：② 先留白由学生决定删去哪些装饰再对照参考模型，③ 改变一个条件感受重算需求。C2 观测：④ 借助青底已展开区与橙框待检查区让学生直接看见 65 格与 17 格的差别；用封 (4,4) 的 8 步 vs 48 步辨析巧合与保证；⑤ 结合清空路况恒为 6 讨论精度与计算成本。C3 观测：课尾 2–3 分钟默认进入经典电子鼠赛道（原图复赛为拓展），只改每弯 0.30 秒→0.10 秒观察胜负翻转，以官道与小道收束。教师参考补充：电子鼠的本质是状态空间从位置 V 升维至 (位置, 朝向)，模型结论总受前提边界约束（等权→BFS、已知非负权→Dijkstra/A*、转向惯性→状态升维、未知路况→先探测）；学生用自然语言说清结论成立的前提即可。",
        "Unit 1 three-lesson arc: Lesson 1 (distance & proof), Lesson 2 (search & counterexamples), Practice Lesson (weighted cost, search effort, scale & reality limits). C1: start Step 2 blank so students choose what to drop before viewing the reference; change one condition in Step 3 to motivate algorithms. C2: use Closed/Open overlays in Step 4 so 65 vs 17 cells is visually immediate, block (4,4) (8 vs 48 steps) to separate luck from guarantees, and run the clear-terrain control (all 6) in Step 5. C3: open the classic robot track by default for the last 2–3 minutes, change only 0.30 s to 0.10 s per turn, and close with the muddy shortcut vs paved road. Teacher-only theory: the robot lifts state space from V to (vertex, heading); every optimality theorem holds only under explicit premises—students only need to state those conditions in plain words."
      ]
    }
  },
  ant: {
    answer: ["全白纸上，第 0、4 步都在原点朝北，脚下先白后黑。第 1 步到 (1,0) 朝东，第 5 步到 (−1,0) 朝西，落脚格均为白。双盘中，第 3,281 步末两蚁抵达 (3,14) 朝西。第 3,282 步 A 读黑左转向南，B 读白右转向北。", "On paper the ant faces north at the origin on white at step 0 and black at step 4. Moves 1 and 5 land on white at (1,0) east and (−1,0) west. In the lab both reach (3,14) facing west after 3,281 steps. On move 3,282 A turns south on black and B north on white."],
    debrief: ["若第 k 步末首次抵达差异格，前 k 步中两蚁每次读到的颜色都彼此相同，动作也相同。若始终未到，轨迹始终相同。请学生指出，第 k 步翻色的是离开的格还是刚到的格？", "If the ants first arrive at the changed cell after k moves, they read the same color as each other on each of those k moves. If they never reach it, the paths agree forever. On move k, did they flip the cell they left or the one they reached?"]
  },
  sierpinski: {
    answer: ["前 2、4、8 行分别有 3、9、27 个奇数。行列从 0 编号，第 n 行第 k 项对准 x＝2k−n。两项一奇一偶才得奇数，恰好对应规则 90 的左右异色。顶行相同，外侧补白，逐行推出对应格同色。", "The first 2, 4 and 8 rows contain 3, 9 and 27 odd entries. Count from zero and place entry k of row n at x = 2k − n. A sum is odd exactly when the parents differ in parity, matching Rule 90. Start with one black cell and pad with white. The match follows row by row."],
    debrief: ["换种子会换一批样点。把前进比例从 50% 改为 65%，到顶点的剩余距离从原来的 50% 变成 35%，三个角上的副本分开。固定种子和比例，增加点数后哪些空白会缩小？", "Changing the seed changes the sample. Moving 65% instead of 50% toward a vertex leaves 35% of the distance instead of half, separating the three copies. At a fixed seed and ratio, which gaps shrink as you add points?"]
  },
  rules: {
    answer: ["只改 010，B 为 90＋4＝94。从 x＝−2 到 2 读，第 1 行 A 为 01010、B 为 01110，首差在 x＝0。第 2 行分别为 10001、11011。重置后只改 111，B 为 90＋128＝218。原点单格起步，前 32 行相同，均未读到 011、110、111。", "Flip 010 for B = 90 + 4 = 94. From x = −2 to 2, row 1 reads 01010 in A and 01110 in B, differing at x = 0. Row 2 reads 10001 and 11011. Reset and flip only 111 for B = 90 + 128 = 218. From one black cell at the origin, all 32 rows match. Neither rule reads 011, 110 or 111."],
    debrief: ["为什么 32 行之后两图仍会一致？起初只有 x＝0 为黑。规则 90 下，每个新黑格都与上行某个黑格横差 1，故黑格的 x 与行号 n 同奇偶。相邻两格不可能同黑，111 始终用不到，218 就逐行跟 90 一致。改从三连黑起步，第 1 行中心 A 白、B 黑。", "Why does the match continue? Initially only x = 0 is black. Under Rule 90 each new black cell lies one place from a black parent, so its x has the parity of its row. Adjacent blacks are impossible. The rules never use 111 and stay in step. Start with 111 and row 1 has a white center in A and black in B."]
  },
  proof: {
    answer: ["保持朝向后退一格，把出发格翻回原色。恢复后若为白，向左转，若为黑，向右转。左、右转对任何朝向都互相抵消，其余格未动。Lean 中的 undoStep 证明这套逆操作对所有起始状态都成立。", "Step back without turning and flip the departure cell. If the restored cell is white, turn left. If black, turn right. Opposite turns cancel for any heading. All other cells stay unchanged. In Lean, undoStep proves recovery for every starting state."],
    debrief: ["若一律涂黑，让两种初态只在朝向和脚下颜色上不同。白格朝北右转、黑格朝南左转，都会向东走一步，留下相同棋盘。只看终态，还能区分这两种来历吗？原色丢失，无法唯一还原。", "If every move paints black, vary only the starting heading and the color underfoot. North on white turns right. South on black turns left. Both move east and leave identical boards. Can you tell the histories apart? Losing the old color prevents unique recovery."]
  },
  texture: {
    answer: ["16 倍时，窗口宽高各除以 16，跨 24×16 个纹素，输出仍为 384×256 像素。纸面放大 8÷2＝4 倍，上下两排中点灰度为 40、140，中心为 (40＋140)÷2＝90。种子 5843 的基础色平均绝对差在 1 倍为 0，16 倍约 10.07。", "At 16× the view spans 24 × 16 texels and still outputs 384 × 256 pixels. Paper zoom is 8 ÷ 2 = 4. The two row midpoints give 40 and 140, so the center is (40 + 140) ÷ 2 = 90. At seed 5843 the mean absolute base color difference is 0 at 1× and about 10.07 at 16×."],
    debrief: ["种子 5844 从 16 倍放大到 64 倍时，取样范围缩小，差值由约 9.21 降到 7.41。若学生说能凭这个数认出哪张更逼真，请他交换两图再算，差值变了吗？还缺哪份实物参照？", "With seed 5844, zooming from 16× to 64× narrows the patch and the gap falls from about 9.21 to 7.41. Could the gap tell us which looks more real? Swap the images. Does the gap change? What real sample could we use?"]
  },
  noise: {
    answer: ["左右 10×11 对，上下 9×12 对，共 218 对。纸面横条纹只有上下 3 对异向，棋盘格 7 对全异向。固定种子 2026，把尺度从 4 调到 1，A 从 29 增至 101，B 始终为 112。尺度只参与 A 的计算。", "There are 10 × 11 pairs across and 9 × 12 down, or 218 in all. The paper stripes have 3 unlike pairs, all vertical. The checkerboard has all 7. For seed 2026, changing scale from 4 to 1 raises A from 29 to 101. B stays at 112 because only A uses scale."],
    debrief: ["尺度 1、种子 2，A 为 118，B 为 92，推翻了“洗牌总有更多异向边”。多次平均反映这批种子的整体情况。均匀洗牌时，为何异向概率是 60/119？先看一块，剩余 119 块中有 60 块与它异向。期望为 218×60/119≈109.92 条。", "Seed 2 at scale 1 gives A = 118 and B = 92, refuting “the shuffle always has more unlike pairs.” A mean describes its batch. Why 60/119 for a uniform shuffle? After one tile, 60 of the remaining 119 differ. Expect 218 × 60/119 ≈ 109.92 unlike pairs."]
  },
  timber: {
    answer: ["直心木过轴纵切，圆环变成平行条带。固定 (u,v)＝(0,24) mm，偏移为 0。横切取到 (0,24,0)，半径 24 mm，在第 5 带。转到 60° 取到 (0,12,12√3)，半径为 24 cos 60°＝12 mm，在第 3 带。", "A lengthwise cut through the straight axis gives parallel stripes. Keep (u,v) = (0,24) mm and zero offset. At 0° the point is (0,24,0), radius 24 mm, band 5. At 60° it is (0,12,12√3), radius 24 cos 60° = 12 mm, band 3."],
    debrief: ["同一模型里，三个切面上的同一空间点只有一个带号，弯心木也如此。标记在切片上没动，空间坐标有哪两项变了？再固定 x、y，只改 z，弯曲的髓心到该点的横向距离还一定相同吗？", "The same spatial point has one band in all three views, even with a curved pith. The mark stayed put on the slice. Which two spatial coordinates changed? Now fix x and y and vary z. Must the distance to the pith at that height stay constant?"]
  },
  ring: {
    answer: ["向左优先时，广搜找到右路，5 步、11 拍。深搜走左路，11 步、12 拍。向右优先时都走右路 5 步，各用 10、6 拍。广搜按步数分层，深搜沿一个分支走。两边一拍做的事不同，拍数不能直接比较程序速度。", "With left first, BFS finds the right route in 11 ticks for 5 steps. DFS takes the left route in 12 ticks for 11 steps. With right first both go right for 5 steps in 10 and 6 ticks respectively. BFS explores layers, DFS a branch. Ticks measure different work."],
    debrief: ["向左优先时，前两拍都访问 P、(0,4)。先遮住第三拍。广搜队首是 (2,4)，深搜栈顶的点能往 (0,3) 走，接下来各去哪？剪断环上一条边后只剩一条链，P 到 B 的简单路径唯一。", "With left first, both visit P and then (0,4). Pause before tick 3. The queue starts with (2,4) and the top point on the stack can lead to (0,3). Where does each go? Cutting one ring edge leaves a unique simple path from P to B."]
  },
  universe: {
    answer: ["四邻均值为 (0.20＋0.40＋0.40＋0.60)÷4＝0.40，拉普拉斯项 ∇²V＝0.40−0.60＝−0.20。扩散增量 Δ＝0.4×(−0.20)＝−0.08，下一步中心格由 0.60 降至 0.52。闭球面上每条共享边两端通量一正一负抵消，纯扩散下全图总和严格守恒。", "The neighbor mean is 0.40, so ∇²V = 0.40 − 0.60 = −0.20. Diffusion adds 0.4 × (−0.20) = −0.08, lowering 0.60 to 0.52. On a closed sphere, opposite edge fluxes cancel in pairs, conserving the sum."],
    debrief: ["暂停后换透镜只改变画面。平面珊瑚十步对照以实测差值为准，浮点舍入可能造成差异。无 GPU 对照时标注“未测”，请学生用 CPU 单步收支说明变化。", "While paused, a lens changes only the image. Use the measured 10-step difference on the Coral grid. Rounding may cause drift. Without a GPU comparison, mark it “not measured” and discuss a CPU step budget."]
  }
};

const pilotLog=(()=>{
  const version="occ-pilot-1";
  const choices={
    lesson:[["flags","旗与灯","Flag and lamp"],["signal","传一幅图","Send a picture"],["rules","演化规则","Evolve rules"],
      ["convention","符号约定","Signal conventions"]],
    support:[["alone","独立带课","Independent"],["help","有人协助","Assisted"],["dry","备课演练","Rehearsal"]],
    device:[["desktop","台式机 / 笔记本","Computer"],["touch","触屏","Touchscreen"],["mixed","多种设备","Mixed"]],
    obstacle:[["none","未遇到","None"],["start","进入实验","Getting started"],["control","控制变量","Holding variables fixed"],
      ["measure","解读读数","Reading results"],["replay","同伴复验","Peer replay"],["apply","迁移解释","Transfer"],["speed","设备性能","Device speed"]]
  };
  const numbers={prep:["备课分钟数","Preparation in minutes"],duration:["课堂分钟数","Lesson in minutes"],
    total:["参与组数","Groups taking part"],predict:["预先写下判断","Made a prediction"],
    replay:["同伴独立复验成功","Replayed by peers"],transfer:["新问题中能给出理由","Reasoned in a new case"],
    help:["需要额外提示","Needed extra prompts"]};
  const fields=[...Object.keys(choices),...Object.keys(numbers)];
  const blank=()=>Object.fromEntries(fields.map(key=>[key,key==="lesson"?"flags":""]));
  let draft=blank(),serial=0,dirty=false;
  function record(values){
    const observation={},rates={};
    for(const [key,options] of Object.entries(choices)){
      if(!options.some(([id])=>id===values[key]))throw new RangeError(key);
      observation[key]=values[key];
    }
    for(const key of Object.keys(numbers)){
      const val=values[key],timing=key==="prep"||key==="duration",counted=!timing&&key!=="total";
      if(!Number.isInteger(val)||val<0||val>(timing?1440:counted?observation.total:1000)||key==="total"&&!val)
        throw new RangeError(key);
      if(!val&&key==="duration"&&values.support!=="dry")throw new RangeError(key);
      observation[key]=val;
      if(counted)rates[key]=Math.round(1000*val/observation.total)/10;
    }
    return {version,observation,rates};
  }
  function read(file){
    if(file?.version!==version||!file.rates)throw new Error("Format");
    const result=record(file.observation);
    if(Object.entries(result.rates).some(([key,value])=>file.rates[key]!==value))
      throw new Error("Counts do not match");
    return result.observation;
  }
  function show(){
    serial++;
    const $=id=>document.getElementById("pilot-"+id);
    const wrap=(name,caption)=>`<label>${t(caption)}<select id="pilot-${name}"><option value="">${say("请选择","Choose")}</option>${choices[name].map(([key,zh,eng])=>`<option value="${key}">${say(zh,eng)}</option>`).join("")}</select></label>`;
    content.innerHTML=`<div class="ev-lead"><div><h1>${say("教师试教记录","Teacher pilot log")}</h1>
      <p>${say("一节课记录一次。每项独立清点小组，共用参与组数作分母。只记汇总数，不写姓名、学校和学生原话。","One entry per lesson. Count groups independently for each task, using all participating groups as the denominator. Keep totals only. Omit names, schools and quotes.")}</p></div>
      <a class="textlink" href="#teach">${say("返回备课","Lesson sheets")}</a></div>
      <div class="pilot-layout"><section>${wrap("lesson",["试教主题","Lesson"])}
        <div id="pilot-plan"></div>
        <h3>${say("怎样清点","How to count")}</h3>
        <p>${say("同伴应只凭收到的文件和条件重做出同一项读数。迁移时先收起原实验，换一个情境，请学生独立给出判断与证据。仅说出结论的组单独辅导。","A peer should reproduce a reading using only the file and settings. For transfer, put the original away and ask for a judgment and evidence in a new context. Follow up on answers without reasons.")}</p>
        <p>${say("每项同一组最多计一次。若某项没有开展，保留草稿并补做，零表示已观察且没有组达到该项。","Count each group at most once per item. Zero means observed with no qualifying groups. Complete any unobserved activity before saving.")}</p></section>
      <section><div class="pilot-fields">
        ${wrap("support",["带课方式","Facilitation"])}${wrap("device",["设备","Device"])}
        ${Object.entries(numbers).map(([key,label])=>`<label>${t(label)}<input type="number" id="pilot-${key}" step="1" min="${key==="total"?1:0}"></label>`).join("")}
        ${wrap("obstacle",["最主要的困难","Main obstacle"])}
      </div>
      <p id="pilot-rates" aria-live="polite"></p>
      <div class="buttons"><button id="pilot-save" class="primary">${say("保存匿名汇总","Save totals")}</button>
        <button id="pilot-load">${say("打开汇总","Open totals")}</button><button id="pilot-new">${say("新建记录","New entry")}</button><input type="file" id="pilot-file" accept=".json" hidden></div>
      <output id="pilot-msg" role="status"></output>
      <small>${say("切换语言会保留当前填写。刷新或打开其他记录前先保存。备课演练可用虚拟组数，单独保存。","Language changes keep this draft. Save before refreshing or opening a file. Use fictional counts for rehearsals and keep them separate.")}</small>
      </section></div>`;
    function plan(){
      const [link,prompt,transfer]={
        convention:["#convention",say("先猜换搭档的结果。固定发送者与词表，比较原搭档、切断信号与换群解读。检查 16 对相邻种子，注意相邻两行共用一个群。","Predict a partner swap. Freeze the sender and compare the original, disconnected and visiting listeners. Check 16 seed pairs. Adjacent rows share a group."),
          say("两支救援队各自能用手势指路，合队后却频繁走错。如何区分是看不清手势，还是对同一手势的理解不同？","Two rescue teams can each navigate by gestures. After merging they make mistakes. How could you distinguish poor visibility from different interpretations?")],
        flags:["#evidence",say("只翻第 2 拍的旗。两塔的灯会怎样？对比逐拍和只记奇数拍。","Flip only the second flag. Compare all beats and odd beats in both towers."),
          say("手环收到通知时会振动并亮屏。怎样检验亮屏是由振动触发，还是由通知分别触发两者？","A wristband vibrates and lights up on a notification. How could you tell whether the vibration triggers the light or the notification triggers both?")],
        signal:["universe.html?model=custom&panel=info",say("固定原场，试 0%、8%、100% 的噪声，比较三份消息。","Hold the source fixed. Compare three copies at 0%, 8% and 100% noise."),
          say("三张抄自同一张错表的地图能互相纠错吗？","Could three copies of a faulty map correct one another?")],
        rules:["universe.html?model=custom&panel=code&practice=population",say("固定两名亲本，比较随机保留和有选择的保留。","Keep the founders fixed. Compare random and targeted selection."),
          say("把目标从生长速度换成抗旱，怎样公平比较两种策略？","Switch from fast growth to drought tolerance. How would you compare strategies fairly?")]
      }[draft.lesson];
      const href=link.startsWith("#")?"index.html"+(en?"?lang=en":"")+link:link+(en?"&lang=en":"");
      $("plan").innerHTML=`<h2>${say("十五分钟试教","15-minute trial")}</h2><ol>
        <li>${say("2 分钟，独立预测。","2 min. Predict independently. ")}${prompt}</li>
        <li>${say("6 分钟，操作并记录一条可重做的证据。","6 min. Run the experiment and record one testable observation.")}</li>
        <li>${say("4 分钟，保存文件、交换，复验时不提供口头提示。","4 min. Exchange files and replay without coaching.")}</li>
        <li>${say("3 分钟，换情境。","3 min. Transfer. ")}${transfer}</li></ol>
        <a class="link" target="_blank" rel="noopener" href="${href}">${say("另开实验","Open activity")} ↗</a>`;
    }
    function summary(){
      let result;
      try{
        const values={...draft};
        for(const key of Object.keys(numbers))values[key]=draft[key]===""?NaN:Number(draft[key]);
        result=record(values);
        $("rates").textContent=Object.entries(result.rates).map(([k,v])=>t(numbers[k])+" "+v+"%").join(" · ");
      }catch(e){
        $("rates").textContent=say("请检查各项选择和分钟数，各项组数须在 0 到参与组数之间。","Complete the choices and times. Each group count must be between zero and the total.");
      }
      $("save").disabled=!result;
      return result;
    }
    function populate(){for(const k of fields)$(k).value=String(draft[k]);plan();summary();}
    for(const key of fields)$(key).oninput=()=>{
      serial++;$("msg").textContent="";
      const value=$(key).value;
      if(key==="lesson"&&value!==draft.lesson){
        if(!value){$(key).value=draft.lesson;return;}
        if(Object.keys(numbers).some(k=>draft[k]!=="")){
          $(key).value=draft.lesson;
          $("msg").textContent=say("已填写组数或时间，请先保存，再新建记录换课。","Save the recorded counts or times, then start a new entry.");return;
        }
        draft.lesson=value;plan();
      }
      draft[key]=value;dirty=true;summary();
    };
    $("save").onclick=()=>{
      const data=summary();
      if(data){zgDownload("occ-pilot-"+data.observation.lesson+".json","application/json",JSON.stringify(data,null,2));dirty=false;}
    };
    $("new").onclick=()=>{
      if(dirty&&!window.confirm(say("新建会清空本页记录，已保存了吗？","Start over and clear this page? Save a copy first.")))return;
      serial++;dirty=false;draft=blank();populate();$("msg").textContent="";
    };
    $("load").onclick=()=>$("file").click();
    $("file").onchange=async()=>{
      const input=$("file"),file=input.files[0];input.value="";
      if(!file)return;
      const token=++serial;
      try{
        if(file.size>4096)throw new Error("File size");
        const observation=read(JSON.parse(await file.text()));
        if(serial!==token||!input.isConnected)return;
        if(dirty&&!window.confirm(say("用已核验的记录替换当前草稿？","Replace this draft with the verified report?")))return;
        dirty=false;draft=observation;populate();
        $("msg").textContent=say("已按原组数重算比例。","Rates recomputed from counts.");
      }catch{
        if(serial===token&&input.isConnected)$("msg").textContent=say("记录格式或数据有误，原表保留。","Invalid record. Form retained.");
      }
    };
    populate();
  }
  return {show,record,read};
})();
