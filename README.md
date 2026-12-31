# OCC · 开放计算思维课堂

[**打开在线课堂**](https://moodykeke-edu.github.io/open-computational-classroom/)　·　[English](README.en.md)　·　[教师包][classroom]　·　[学生包][student]　·　[分语言打印包][print]　·　[可编辑讲义][knowledge]

## 30 秒选对入口与下载包

| 你的场景 | 直接选这一项 | 需要装开发工具吗？ |
| --- | --- | --- |
| 教师备课与投影演示 | 下载 [教师包 (`OCC-Classroom-0.30.0.zip`)][classroom]，完整解压后双击 `index.html` | **不需要** |
| 发给机房学生上机 | 下载 [学生包 (`OCC-Student-0.30.0.zip`)][student]，完整解压后双击 `index.html`（不含参考答案） | **不需要** |
| 在线先逛一圈 | 打开 [在线体验网站](https://moodykeke-edu.github.io/open-computational-classroom/)（对应 `site/index.html`），点「进入完整课堂」进学生版 | **不需要** |
| 只想玩策略游戏 / 分桌赛 | [离线游戏包](https://github.com/moodykeke-edu/open-computational-classroom/releases/download/web-v1.1.0/OCC-Games.zip) · [Windows 分桌实战室](https://github.com/moodykeke-edu/open-computational-classroom/releases/download/web-v1.1.0/OCC-Room-Windows.zip) | **不需要** |
| 参与源码共建与回归测试 | 克隆本仓库，运行 `npm ci` 与 `npm run check` | Node.js 24、Python 3.12+、Git |

- **版本号关系**：`0.30.0` 是离线课堂核心与教学包版本；`web-v1.1.0` 是网站及游戏的发布标签。
- **页面数量关系**：全套包含 **12 节主课**、**14 个实验页**（12 个 `*-lab.html` + `biosphere.html` + `universe.html`），加上课堂首页 `index.html`、编辑器 `editor.html` 与 8 个闯关/游戏页，共 **24 个根目录 HTML**；`site/index.html` 是独立在线引导页。
- **课堂投影与翻页笔**：课堂首页及全部实验页右上角均提供**「大屏字号」**与**「亮屏投影 / 暗光机房 / 自动」**切换；进入演示模式（`?mode=demo`）或交互舞台页后，支持用翻页笔 `PageDown / PageUp` 推进与回退步骤（普通阅读保留原生滚动，输入或弹窗时不抢键）。

**连走两次上路，赤港已经在等你了。第三波，你走哪儿？**

[![雾港实战，第 16 号海图第六波，四座塔同时开火。](gallery/fog.gif)](https://moodykeke-edu.github.io/open-computational-classroom/classroom/harbor.html?mode=fog)

[直接玩雾港](https://moodykeke-edu.github.io/open-computational-classroom/classroom/harbor.html?mode=fog) · [挑一道知识挑战](https://moodykeke-edu.github.io/open-computational-classroom/classroom/expedition.html) · [下载离线游戏](https://github.com/moodykeke-edu/open-computational-classroom/releases/download/web-v1.1.0/OCC-Games.zip) · [Windows 分桌实战室](https://github.com/moodykeke-edu/open-computational-classroom/releases/download/web-v1.1.0/OCC-Room-Windows.zip)

先试 13 号图的上路。BFS 和 A* 画出的航线一模一样。翻开账单，BFS 搜了 30 格，A* 只搜了 11 格。每 18 格收一点能量，省下的那一点，下一波正好够看一眼对岸的炮塔。

动图取自 16 号海图第六波。点图就能开一局。机房没网也行，把游戏解压到 U 盘，打开 `index.html`。

### 换个题目，四张纸条也能玩

**在黑板上画一个 ▲。问全班，它指哪边？**

先别转动黑板。有人答“北”，就在旁边写下“北”。再问一句，如果隔壁班拿它表示“西”，谁错了？

![指路实验的第 24 代，0 号群发出三角形表示北，1 号群读成西。四条消息全部误读。](gallery/signals.png)

*两群各自都能指对四个方向。一换搭档，四条消息全错了。*

OCC 是一套给老师和学生用的中英双语计算思维课。把文件夹拷进机房，断开网络，照样可以改规则、做实验、把过程交给同桌复算。12 节课，14 个实验页。今天留三分钟就能试第一题。

[现在就试指路实验](https://moodykeke-edu.github.io/open-computational-classroom/classroom/index.html#convention)　·　[十五分钟试教](PILOT.md)　·　[为什么做这间教室](STORY.md)

**知识闯关**　打开解压后文件夹里的 `index.html`，点「知识闯关」，也可以直接打开 `expedition.html`。从 56 个知识点里挑一道，先自己猜，再和同桌互换解法。小组可以一人出招、一人记录、一人找反例，下一轮换手。全程可离线，没电脑的班级可以提前打印任务卡。

**打了六发，还漏了一艘？** 打开 [双港塔防](https://moodykeke-edu.github.io/open-computational-classroom/classroom/harbor.html)，在 13 号海图直接出航。对面的两艘装甲舰走上路。速射塔花了 4 点，冰塔也花 4 点。点战报里的「只改一处」，把速射塔换成冰塔，猜完再试播。哪一拍改变了结果？打印第二页，拿两枚硬币就能算。

同桌合作时，一人出船，一人拿剩下的能量建塔。想比一场，切到「双人对抗」，锁定后换手。想让船队自己打，去「编程台」把上波敌人走的路记进 M，跑完整局。再去「策略生态」，让一支船队从六成起步，看看二十代后是谁占了上风。

**快艇晚到三拍，能多送几艘进港？** 在 13 号图点「关卡设计」。上路放快艇，给对岸 2 号位放一座试验用的速射塔。先遮住伤害一列。只算用时，11 拍到港。把每级塔风险设成 2，A* 绕到北边，得走 14 拍。揭开最后一列，猜对了吗？

想直接开打，回到攻防战，点海图下方的「三波挑战 · 上湾绕行」。要自己出题，留在设计室，给这一关起名。设三波，目标选「造成伤害至少」，填 8。下载关卡交给同桌，再点「应用并开局」。两人各画一条航线，约定哪一步算进塔的射程。谁能提前看出快艇会从哪里绕过去？

在「编程台」选「积木智能体」里的「勘测员」，单步看看它怎么比三条航道。先到「博物馆」收藏一版，再去「育种场」让条件规则卡互换、变异，积木程序当陪练。把冠军也收进去，换 20 张图再测。两版各打 40 场，多赢的那版多花了多少能量？下课前下载成长档案，下一次可以接着改。

**少看一条航道，能买回一座冰塔吗？** 打开「三波挑战 · 上湾绕行」，进「编程台 → 积木智能体 → 勘测员」。算力选每点 4 单位，对手选铁甲，点「跑两局对照」。先记下青港耐久和造成的伤害，再删掉主程序第 4 块「调用 B」，重新对照。你多守住了几点耐久？还够完成 8 点伤害的任务吗？

**七步，还是九步？** 打开[航道争夺战](https://moodykeke-edu.github.io/open-computational-classroom/classroom/channels.html)，在 13 号海图上点中央灯塔 F4。让一半同学数格子，另一半算能量。等两边都报完数，再把 BFS 换成 A*。要是有人发现九步反而省了六点，先别急着出航。第一站就去 F4，回头还够点亮另外两座塔吗？

**只改一行，能让船队翻盘吗？** 打开 [算法工坊](https://moodykeke-edu.github.io/open-computational-classroom/classroom/shipyard.html)，点「作品集」里的「试一试」。在同一张海图上，把抢塔时机从第一轮挪到最后一轮。翻盘之后，看看另外 19 张图。你还会保留这次修改吗？

一台电脑可以分组轮换。分桌对抗时，在可信的教室内网使用独立的实战室。教师用 Node.js 24 在源码目录运行 `node tools/channel_room.mjs --menu`，也可以解压 Windows 实战室包，双击 `Start.cmd`。回车仅在本机试讲，选择自己的内网地址才会开放同网访问。接着选 **1** 开航道争夺战，或选 **2** 开双港塔防，输入桌数（1–12）。主持口令留给教师，各队只拿自己席位的地址和口令。双港主持页可以在「新开全班对局」载入教师关卡，这会重置所有桌。投影只开观战页。两队锁定后教师逐桌揭晓，也可以等各桌就绪再一起揭晓。活动结束按 Ctrl+C。传输使用 HTTP，进程结束即清空本局。

## 上课前，先分两个文件夹

| 拿给谁 | 下载后怎么用 |
| --- | --- |
| 自己备课 | [教师包][classroom]，含追问、教师参考、9 份示范记录和 7 册双语 PDF。 |
| 发给学生 | [学生包][student]，保留实验、空白记录单和自查反馈。教师参考和示范记录留在教师包。 |
| 教室里只有纸和笔 | [打印包][print]，中文和英文分开装。打印前先挑出教师参考。 |
| 想把题目改成自己班的事 | [讲义源稿][knowledge]，每种语言 442 份 Markdown 素材，也可以在课堂包的 `editor.html` 里改写。 |

**完整解压教师包或学生包，双击 `index.html`。** 不用安装软件、注册账号或启动服务器。投影前先在教室电脑试开一次。多维场实验需要 WebGL 2，下面的指路实验用普通浏览器即可。

## 三分钟，把隔壁班请进来

1. **先猜。** 在首页选「没有词典，能沟通吗？」。发信的人看得见方向，只能送出一个符号。收信的人看得见符号，要猜方向。请同桌各写下换搭档后能猜对几次。
2. **只换收信人。** 把「随机种子」改为 `0`，其余保持默认。点「开始演化」，依次看「原搭档」「切断信号」「换群解读」。让学生用手指沿着图里第一行走一遍。
3. **找反例。** 换成种子 `13`，重新演化，再换群。请刚才给出解释的同学只改一句话，让它能同时解释两次结果。

<details>
<summary><strong>备课时展开 · 第二次会怎样？</strong></summary>

| 第 24 代的代表搭档 | 两群各用原搭档 | 切断信号 | 换群解读 |
| --- | --- | --- | --- |
| 群 0 → 群 1 | 各 100% | 25% | 0% |
| 群 13 → 群 14 | 各 100% | 25% | 100% |

切断信号时，发出去的永远是圆。四个方向等可能，只猜一个方向也能中四分之一。

再看图里那个小数 **0.35%**。大字的 0% 说的是两群挑出的代表，小字算的是全部 144 种跨群搭配。可以追问，挑两名代表，能替全班下结论吗？

还有时间就点「对照 16 组种子」。想留到下节课，点「保存复验包」，把文件交给同桌用「打开复验包」复算。文件里也有你写的预测和解释，分享前请检查。

</details>

## 下一节，你想把哪件事弄明白？

![世界生成实验的海湾灯影，沿海道路用不同颜色标出通行流量，灯塔标出各处出口。](gallery/world.png)

**最近的出口满了，下一户往哪儿走？** 打开 `world-lab.html`，在「海湾灯影」看道路流量。换到「雨后巷口」，先替 4 号住宅画一条路，再点「逐步寻路」。从哪一步开始，程序和你想的不一样？

![反应扩散实验中相同种子下的两幅珊瑚图案。第 720 步，左图的亮带已抵达边缘，右图仍在中央。](gallery/lab.png)

**第一处差别出现在什么时候？** 打开 `universe.html`，保留「珊瑚斑纹」的两组初始设置。图里是种子 42、第 720 步。把时间轴拖回去，找出你愿意指给别人看的第一处差别。换一种配色，你还会选同一步吗？

[教学手册与项目章程](MANUAL.md)　·　[课程地图](CURRICULUM.md)　·　[生态实验台](BIOSPHERE.md)　·　[空间搭建](ZOME.md)

## 借一节课，还一个问题

这是 [Web 1.1 · 雾港][release]。我们想知道，一位第一次打开它的老师，在哪一步需要停下来猜按钮的意思。欢迎[留一条课堂反馈][feedback]，写下你点了什么、原以为会怎样、实际看到了什么。**请用虚构数据，别贴学生姓名、学校、原始作业或带身份信息的截图。** [安全与隐私](SECURITY.md)

一条反例、一句更顺口的译文、一份能复现问题的测试，都欢迎。参与开发请看[贡献指南](CONTRIBUTING.md)。用 Node.js 24 和 Python 3.12 或更高版本，在仓库根目录运行以下命令。

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run check
```

### 谁做的，怎样借用

OCC 由 moodykeke 发起和维护。教学设计、程序实现和反复审校的过程中，项目维护者与 ChatGPT（含 Codex）、DeepSeek 等都深度参与。课堂取舍与发布由人负责。学生使用时无需接入任何 AI 服务。

代码采用 [MIT](LICENSE)，原创教学材料与图解采用 [CC BY 4.0](CONTENT-LICENSE.txt)。欢迎改编并注明出处和改动。第三方内容保留各自的声明，见[编辑器与字体](vendor/NOTICE.txt)、[蚂蚁](THIRD-PARTY-ANT.txt)和[生命游戏](THIRD-PARTY-LIFE.txt)。

[classroom]: https://github.com/moodykeke-edu/open-computational-classroom/releases/download/web-v1.1.0/OCC-Classroom-0.30.0.zip
[student]: https://github.com/moodykeke-edu/open-computational-classroom/releases/download/web-v1.1.0/OCC-Student-0.30.0.zip
[print]: https://github.com/moodykeke-edu/open-computational-classroom/releases/download/v0.30.0/OCC-Print-0.30.0.zip
[knowledge]: https://github.com/moodykeke-edu/open-computational-classroom/releases/download/v0.30.0/OCC-Knowledge-0.30.0.zip
[release]: https://github.com/moodykeke-edu/open-computational-classroom/releases/tag/web-v1.1.0
[feedback]: https://github.com/moodykeke-edu/open-computational-classroom/issues/new?template=experiment.md
