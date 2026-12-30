# 生态演化工作台 · Living worlds

[开始实验](biosphere.html?case=rain) · [English guide](#living-worlds) · [课程地图](CURRICULUM.md)

**雨下得更多，草就一定长得更好吗？** 先写下你愿意检验的判断。用哪一格、哪一轮、哪个数值来判断“更好”？如果同伴选了另一个时刻，你们的结论还会相同吗？

## 两人一组，追踪一次判断的改变

1. **预测。** 打开[降雨实验](biosphere.html?case=rain)，选 A | B。两边的起点相同，使用 225 个不规则地块，尺寸 15，种子 39。A 的降雨强度为 0.52，B 为 0.90。预测第 12 轮与第 48 轮哪边植被更茂盛。
2. **观察。** 先单步一次。甲看含水量，乙看植被。两边的水分已经不同，为什么植被仍然相同？再推进一步。记录你第一次看见植被差异的时刻。
3. **定位。** 推进到第 48 轮，用时间轴查看第 12、17、18 轮。记录 B 与 A 的植被均值之差。显示位数不足时，导出 CSV，对同一轮的两行比较 `grass` 列。
4. **解释。** 各选一处高地和低地，比较含水量与植被。请同伴指出你结论中适用的地块和时间范围。换一颗种子，检验原来的转折时刻是否仍然成立。

### 核对记录

下表按格等权求平均，保留四位小数。每格先依规则计算，再取全图平均。面积较大的多边形和较小的多边形各占一份。

| 轮次 | A 含水量 | B 含水量 | A 植被 | B 植被 |
|---:|---:|---:|---:|---:|
| 1 | 0.4215 | 0.4442 | 0.4398 | 0.4398 |
| 2 | 0.4217 | 0.4655 | 0.4325 | 0.4358 |
| 12 | 0.4205 | 0.6047 | 0.4382 | 0.4796 |
| 17 | 0.4202 | 0.6438 | 0.4486 | 0.4584 |
| 18 | 0.4203 | 0.6505 | 0.4507 | 0.4502 |
| 48 | 0.4597 | 0.8076 | 0.3641 | 0.1540 |

第 1 轮的植被读取第 0 轮的水分，所以水分变化到下一轮才影响植被。第 17 轮 B 的植被均值仍较高，第 18 轮首次低于 A。这个例子足以反驳“在这套模型中，增加降雨总会使植被均值上升”。[附注 · 反例](index.html#methods/counterexample)

水分适宜度可直接写成表达式。

```text
max(0, 1 - 2 * abs(water - 0.47))
```

一格水分为 0.47 时，这一项为 1。水分升至 0.80 时，它降到 0.34。试找出另一个能得到 0.34 的水分值。再考虑两格水分分别为 0.14 和 0.80 的土地。它们的平均水分恰好是 0.47，平均适宜度是多少？

## 研究台 · 同一问题的四种检验

**哪一轮值得解释？** 打开[自动观测](biosphere.html?case=rain&panel=watch)。用第 17 轮和第 18 轮核对差值符号。选第 17 轮并继续，点“最大差异”，切换到“单步收支”。先把各项带正负号相加，再核对第 18 轮。邻格编号可点击。每项以百分点显示，CSV 保存原始相对量。学生公式覆盖内置规则时，表中只计实际使用的变化。若从过去某一轮开始，研究台沿用当轮规则，略去后续手动编辑。

**一张图能代表其他地图吗？** 在[参数扫描](biosphere.html?case=rain&panel=sweep)点“用三个种子复验”。只改 X 轴与 Y 轴指定的参数。每个种子各有一条独立基准，基准采用 B 的原参数与规则。留下空白种子时使用当前 B 的完整环境，填写种子时从对应的新地图第 0 轮开始。热图按组展示，点具体种子可打开 A/B 对照。这里的 A 使用扫描基准，B 使用选定参数。

以 39、40、41 为种子，在第 24 轮比较植被均值。日照均为 72%，降雨从 90% 调到 70%。计算每个种子的差值，再比较三者的均值。

| 种子 | 原降雨 90% | 新降雨 70% | 首次反转步 |
|---:|---:|---:|---:|
| 39 | 38.739% | 47.083% | 14 |
| 40 | 41.601% | 50.070% | 11 |
| 41 | 40.600% | 51.813% | 10 |
| 等权均值 | 40.313% | 49.655% | 12 |

第 12 步没有一张地图恰好首次反转。为什么三者的平均差却在这一步变号？下载 CSV，按种子作图。将推演轮数改为 12 或换一组取值，检查原来的最高组是否仍在首位。σ 描述这一组终值在所选种子间的总体标准差。每轴最多 11 个取值，最多 8 个种子，每组至多 240 轮，一次扫描最多计算 600 万格次。

**怎样构造初始条件？** 在[空间赋值](biosphere.html?case=predator&panel=brush)选择“对角种植带”。把条件改为 `x=y`，观察格子数量。再把条件换成 `abs(x-y)<.1`。在不规则地块上重做，为什么恰好相等的点很少？试用 `d<=3` 选择附近三步内的格子，以 `1/(1+d)` 赋值。`d` 是邻接图上的最短步数，`noise` 是由种子和格号确定的数。连通模式只保留从观察格出发、沿满足条件的格子能到达的区域。选择 A+B 时两边分别读取自身原值。空间赋值只写入一次，持续演化请用“规则”。

**图案能换一种含义吗？** 从[生命游戏](life-lab.html?mode=demo)、[兰顿蚂蚁](ant-lab.html?mode=demo)或[谢尔宾斯基三角形](sierpinski-lab.html?mode=demo)点“保存现场”，在小图旁选择植被、地形或含水量，点“带入生态演化”。只转入 23 × 23 的二值取样，两案使用同一初态。蚂蚁与生命游戏以视图中心为准。杨辉三角按行、列排列，规则 90 静态取中央部分，连续推演时取最近 23 行的左端。混沌游戏将画面中的点按落格记为有或无。查看同一图形作为草地和作为山脊时的不同结果。

**同伴怎样复验？** 自动观测可连续计算 10,000 轮并从任意结果轮继续。CSV 保留本次全程，普通现场保留最近 96 帧。自动观测和扫描的“保存复验包”包含起点、条件和 CSV，省去作品标题、笔记、历史与备用轨迹。用“打开”载入复验包，按原条件运行，核对逐行比对提示。文本差异可由舍入或计算环境引起，先核对首个不同值。选择“记入作品”可将结果写入笔记，再导出 Markdown 或打印。撤销与重做只保留在当前实验中。

## 四个迁移实验

每次从对应链接重新开始，保留 A 的默认条件。下列数值均来自第 24 轮，使用同一套等权统计。先预测，再展开观察，最后尝试用一个局部过程解释整体差异。

| 实验与条件 | 观察任务 | 复验线索 |
|---|---|---|
| [污染扩散](biosphere.html?case=spill) · 六边形，尺寸 17，种子 21 | B 的风由 0.65 改为 0。找到两边污染值最高的格。全图均值接近时，污染带是否仍在同一处？ | 污染峰值位于 A 的 216 号格和 B 的 214 号格，均值四舍五入后同为 0.0204。 |
| [食物网](biosphere.html?case=predator) · 方格，尺寸 17，种子 42 | B 的捕食强度由 0.55 降到 0。按狼、食草动物、植被的顺序解释变化。 | 狼密度均值从 A 的 0.0201 降到 B 的 0.0140，食草动物由 0.1607 升至 0.1727，植被由 0.5086 降至 0.5011。 |
| [球面群落](biosphere.html?case=planet) · 球面，尺寸 13，种子 53 | B 的共生强度由 0.50 升到 1。旋转球体，找出一处极区和一处中纬度地块，比较邻格数。 | 288 格之中，每个极区有 26 个邻格，其他地块各有 4 个。养分均值 A 为 0.5549，B 为 0.5929。 |
| [立体水分](biosphere.html?case=caves) · 三层方格，尺寸 9，种子 28 | B 的降雨由 0.52 降至 0.12。分层查看同一位置，哪层较湿？再选一个位置核对。 | B 的含水量均值由底层到顶层依次为 0.2098、0.1381、0.0981，每层 81 格。局部排序可能不同。 |

**进一步探究。** 在污染实验中，把两边设为同一初态，让风保持 0.50，只改变扩散强度。比较峰值下降速度和污染范围。再从原起点试一组强度相同、方向相反的风，A 取 0.65，B 取 0.35。怎样区分“更分散”和“被吹走”？[附注 · 控制变量](index.html#methods/experiment)

### 追踪一只动物

在[食物网](biosphere.html?case=predator)里打开“个体追踪”，选择食草动物或狼。选定观察格，把 A、B 两边的同种个体放在这里。先圈出最可能到达的邻格，再单步核对。试着把 B 的迁徙强度设为 0，观察 12 轮。个体停在原处时，所在格的种群密度还会变化吗？

每边各有一只食草动物和一只狼作为独立观察个体，初始位置取对应物种密度最高的格，并列时选编号最小的一格。每轮以迁徙强度为尝试移动的概率。尝试时有 12% 的机会随机探索一个邻格，其余情况按上一轮的数值比较下列评分。只有评分更高才移入，最优邻格并列时选编号较小的一格。

| 个体 | 评分 |
|---|---|
| 食草动物 | `grass - 0.6 * wolf - 0.4 * toxin` |
| 狼 | `grazer - 0.25 * toxin` |

探索取决于种子、轮次、当前位置和物种，重放同一现场可以复核路径。观察个体只读取环境，移动和重新放置均不影响九个场。狼追踪的是食草动物的密度，即使屏幕上的那只食草动物在别处，狼也可能走向一片密度较高的草地。

## 模型附注

- **量与时间。** 九个场的取值范围均为 0 到 1。地形、含水量、光照、温度、养分、污染描述环境，植被、食草动物和狼表示相对密度。一步是一次同步更新。日照调制以 96 步为一个周期。
- **流动与扩散。** 平面和球面上的水势为 `0.75 * height + 0.45 * water`。立体空间另加 `0.27 * z`。水沿势差流动，含水量的差异还产生扩散。风为 0.50 时静止，小于 0.50 向西，大于 0.50 向东。风搬运污染并影响种子传播。每格每轮分解的污染量为 `(0.012 + 0.038 * grass) * toxin`。
- **竞争与互利。** 植被增长受水热适宜度、光照、养分、污染和空余空间影响。邻格植被参与遮阴和竞争。食草量为 `0.32 * grass * grazer`，捕食量为 `0.48 * hunt * grazer * wolf`。共生强度调节养分回补与植被恢复。先结算种群增减，再迁移。默认规则下，同轮迁移在相邻两格之间等量转出和转入。
- **解释范围。** 模型用若干简化关系展示反馈、时滞与空间差异。参数没有按真实物种或实地气象标定，密度不能直接换算为动物只数。球面和不规则地块统计时按格等权，计算实际地表面积需要另加面积权重。单张切片只改变显示范围，其他层继续演化。

## 自己写一条规则

选择污染场，在规则编辑区试算以下表达式。

```text
env + 0.2 * (n - env)
```

`env` 是本格当前污染值，`n` 是相邻格当前污染值的平均数。若本格为 0.8，邻格平均为 0.3，下一轮为 0.7。应用后，这条公式接管 B 的污染更新，原来的风输运与分解项随之停用。其他场仍可读取污染值。把 0.2 改成 0.8，预测峰值的变化。不同地块邻格数不同时，这种平均法是否保持全图总量？试用一处极区检验。

**纸上复验。** 想象球面上只有一个极区的污染值为 1，其余全为 0。用系数 0.2 更新一次，极区剩下 0.8。相邻的 26 格各有 4 个邻格，每格得到 0.05。全图直接相加得到 2.1。若改为每格数值乘以邻格数再求和，原来是 26，现在是 `26 × 0.8 + 26 × 4 × 0.05 = 26`。你能说明为什么这样的加权和保持不变吗？[附注 · 不变量](index.html#methods/invariant)

**交换作品。** 交给同伴一份现场和一句可被检验的判断。写清空间、尺寸、种子、改动、轮次与测量对象。时间轴保留最近 96 个状态，长期实验请另存起点。若同伴得出不同结论，先比较两份记录中最早出现差异的轮次。[附注 · 波利亚的解题方法](index.html#methods/polya) · [附注 · 苏格拉底式追问](index.html#methods/socrates)

---

## Living worlds

[Open the experiment](biosphere.html?case=rain&lang=en) · [Curriculum](CURRICULUM.md)

**Will more rain always produce more grass?** Agree on a place, a time and a measure of growth. Could two observers reach different conclusions by measuring at different times?

### Trace a reversal in pairs

1. Open [Rainfall](biosphere.html?case=rain&lang=en) and choose A | B. Both runs start with the same 225 irregular cells, size 15, seed 39. Rain is 0.52 in A and 0.90 in B. Predict which run will have more vegetation at steps 12 and 48.
2. Advance once. One partner observes water and the other observes grass. Water has changed. Why are the two grass fields still identical? Step again and compare.
3. Run to step 48. Use the timeline to inspect steps 12, 17 and 18. Subtract the mean for A from the mean for B. If rounding hides the sign change, export the CSV and compare the two entries in the `grass` column for each step.
4. Select a high and a low cell. Compare moisture and grass. Ask your partner to explain where and when the claim holds. Repeat with a new seed and look for a shift in timing.

All means give **each cell equal weight**, regardless of area. The model updates each cell before computing a mean. Figures below are rounded to four decimal places.

| Step | Water A | Water B | Grass A | Grass B |
|---:|---:|---:|---:|---:|
| 1 | 0.4215 | 0.4442 | 0.4398 | 0.4398 |
| 2 | 0.4217 | 0.4655 | 0.4325 | 0.4358 |
| 12 | 0.4205 | 0.6047 | 0.4382 | 0.4796 |
| 17 | 0.4202 | 0.6438 | 0.4486 | 0.4584 |
| 18 | 0.4203 | 0.6505 | 0.4507 | 0.4502 |
| 48 | 0.4597 | 0.8076 | 0.3641 | 0.1540 |

Grass at step 1 depends on water at step 0. The first difference in grass appears one step after the first difference in water. B still leads at step 17 and first falls below A at step 18. This gives a [counterexample](index.html?lang=en#methods/counterexample) to the claim that increasing rain always increases mean vegetation in this model.

The water suitability factor is `max(0, 1 - 2 * abs(water - 0.47))`. A cell at 0.47 scores 1. A cell at 0.80 scores 0.34. Find a second water value with the same score. Two cells with water values 0.14 and 0.80 have a mean of 0.47. What is their mean suitability?

### Four ways to test a claim

1. [Observe](biosphere.html?case=rain&panel=watch&lang=en) the first reversal. Select round 17 and continue from it. Find the largest local gap. Open Drivers and use the signed contributions to predict round 18. The forecast uses the present rules and excludes later manual edits. An override replaces the built-in change. CSV stores fractions, the table shows percentage points.
2. [Sweep](biosphere.html?case=rain&panel=sweep&lang=en) with three seeds. At 72% sunlight, compare 90% rain with 70%. With seeds 39, 40 and 41, the respective gaps reverse at steps 14, 11 and 10. Their mean reverses at step 12. Why? At step 24 the mean changes from 40.313% to 49.655%. Try a shorter horizon. Open a seed to see A with the original B settings and B with your selected pair. A blank seed list uses the current B fields. Entering seeds regenerates maps and retains B settings and rules. σ is the population standard deviation across the selected endpoints. Each axis allows 11 values, with 8 seeds, 240 steps per group and a combined budget of 6 million cell steps.
3. [Paint fields](biosphere.html?case=predator&panel=brush&lang=en) using `x=y` and compare with `abs(x-y)<.1` on squares and irregular cells. Try `d<=3` and `1/(1+d)`. The variable `d` counts edges from the probe and `noise` is fixed by seed and cell. Connected selection follows matching cells from the probe. Each side reads its own original values. Painting changes one instant. Rules change the update at every step.
4. In Life, Langton’s ant or Sierpinski, open Save session. Choose a destination layer and send the preview to Living worlds. This transfers a 23 × 23 binary sample. The two grid labs sample around the camera center. Pascal uses row and column indices. Rule 90 takes the middle of the static plot. A moving band takes the left edge of up to 23 recent rows. Chaos points mark the bins they occupy. Compare a pattern used as vegetation with the same pattern used as relief.

Observe can record 10,000 steps at a time. Continue from any measured step. CSV retains the full run, projects retain 96 frames. Save study includes the starting state, settings and CSV without the project title, notes or alternate history. Open the file and run again to compare every line. Investigate the first mismatch, including possible rounding differences. Add a result to the notes before exporting Markdown or printing.

### Four transfer experiments

Start each example from its link. Leave A unchanged. Predict the direction of change before checking the equal-cell means at step 24.

| Starting conditions | Investigation | Evidence at step 24 |
|---|---|---|
| [Pollution](biosphere.html?case=spill&lang=en) · Hexagons, size 17, seed 21 | B changes wind from 0.65 to 0. Find the peak in each run. Can similar means hide different locations? | Both means round to 0.0204. The peak is in cell 216 in A and cell 214 in B. |
| [Food web](biosphere.html?case=predator&lang=en) · Squares, size 17, seed 42 | B sets hunting from 0.55 to 0. Explain what happens to wolves, grazers and grass, in that order. | From A to B, wolves fall from 0.0201 to 0.0140, grazers rise from 0.1607 to 0.1727, and grass falls from 0.5086 to 0.5011. |
| [Spherical habitat](biosphere.html?case=planet&lang=en) · Sphere, size 13, seed 53 | B raises mutual benefit from 0.50 to 1. Rotate the sphere and count neighbors at a pole and at mid-latitudes. | Among 288 cells each polar cap has 26 neighbors and every other cell has four. Nutrient means are 0.5549 in A and 0.5929 in B. |
| [Layers](biosphere.html?case=caves&lang=en) · Three layers, size 9, seed 28 | B lowers rain from 0.52 to 0.12. Compare one vertical column and then another. Which layer is wetter? | B has mean water values 0.2098, 0.1381 and 0.0981 from bottom to top. Each layer has 81 cells. Individual columns may differ. |

**Separate two effects.** In the pollution experiment, start both runs with wind at 0.50. Vary only diffusion. Compare the peak and the area affected. Then start over with equal winds in opposite directions, 0.65 in A and 0.35 in B. What distinguishes spreading from drifting? [Controlling variables](index.html?lang=en#methods/experiment)

### Track an animal

In [Food web](biosphere.html?case=predator&lang=en), select a grazer or a wolf under **Track an animal**. Pick a cell and place the same species there in both runs. Predict which neighbor it will visit, then step once. Set migration in B to 0 and observe 12 more steps. Can the local population density change while the tracked animal stays in place?

Each run has one independent grazer and one independent wolf. Each starts in the cell with the highest density of its species. The migration setting gives the probability of attempting a move. Each attempt has a 12% chance of exploring a random neighbor. Otherwise the grazer scores cells by `grass - 0.6 * wolf - 0.4 * toxin` and the wolf by `grazer - 0.25 * toxin`, using the previous frame. A move requires a strictly better score. Ties for the best destination or starting position favor the lowest cell number.

The seed, step, location and species determine the exploratory choices. Replay the session to check the path. These observers read the fields without altering them, even when you move them by hand. A wolf may turn toward a high density of grazers even when the single tracked grazer is elsewhere.

### Model notes

- All nine fields lie between 0 and 1. Height, water, light, heat, nutrients and pollution describe the environment. Grass, grazers and wolves are relative densities. All cells advance together. The light cycle lasts 96 steps.
- The water potential is `0.75 * height + 0.45 * water`. A three-dimensional grid adds `0.27 * z`. Water moves down the potential gradient and diffuses between wetter and drier cells. Wind is still at 0.50, westward below and eastward above. It carries pollution and steers seed dispersal. Each cell loses `(0.012 + 0.038 * grass) * toxin` to decay per step.
- Grass growth depends on water, temperature, light, nutrients, pollution and available space. Neighbors provide shade and compete for resources. Grazing removes `0.32 * grass * grazer`, and predation removes `0.48 * hunt * grazer * wolf` from grazers. Mutual benefit helps replenish nutrients and vegetation. Population changes precede migration. Each default movement transfers the same amount out of one cell and into another.
- This teaching model illustrates feedback, delays and spatial differences. The parameters have no field calibration. Densities do not translate directly into animal counts. For an area-weighted estimate on a sphere or irregular mesh, supply cell areas separately. Selecting a layer changes the view while every layer keeps evolving.

### Write a rule and exchange a result

Choose the pollution field and preview `env + 0.2 * (n - env)`. Here `env` is the current value and `n` is the current neighbor mean. A cell at 0.8 with neighbors averaging 0.3 will reach 0.7. Applying this expression replaces B's pollution update, including wind and decay. Other fields can still read pollution. Change 0.2 to 0.8. What happens to the peak? Does this averaging rule preserve the total when cells have different numbers of neighbors? Test it near a pole.

**Check on paper.** Imagine a spherical grid with a pollution value of 1 at one polar cap and 0 everywhere else. After one update with coefficient 0.2 the cap retains 0.8. Each of its 26 neighbors has four neighbors and receives 0.05. The direct sum is now 2.1. Weight each value by its neighbor count instead. The initial sum was 26 and the new sum is `26 × 0.8 + 26 × 4 × 0.05 = 26`. Why does that weighted sum stay constant? [Invariants](index.html?lang=en#methods/invariant)

Give a partner a saved session and one testable claim. Include the mesh, size, seed, change, step and measure. The timeline retains the most recent 96 states. Save the starting state separately for long runs. If your results differ, find the earliest step where they diverge. [Pólya’s method](index.html?lang=en#methods/polya) · [Socratic questions](index.html?lang=en#methods/socrates)
