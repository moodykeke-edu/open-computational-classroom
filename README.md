# OCC · 开放计算思维课堂

[**打开在线课堂**](https://moodykeke-edu.github.io/open-computational-classroom/)　·　[English](README.en.md)　·　[教师包][classroom]　·　[学生包][student]　·　[分语言打印包][print]　·　[可编辑讲义][knowledge]

**在黑板上画一个 ▲。问全班，它指哪边？**

先别转动黑板。有人答“北”，就在旁边写下“北”。再问一句，如果隔壁班拿它表示“西”，谁错了？

![指路实验的第 24 代，0 号群发出三角形表示北，1 号群读成西。四条消息全部误读。](gallery/signals.png)

*两群各自都能指对四个方向。一换搭档，四条消息全错了。*

OCC 是一套给老师和学生用的中英双语计算思维课。把文件夹拷进机房，断开网络，照样可以改规则、做实验、把过程交给同桌复算。12 节课，14 个实验页。今天留三分钟就能试第一题。

[现在就试指路实验](https://moodykeke-edu.github.io/open-computational-classroom/classroom/index.html#convention)　·　[十五分钟试教](PILOT.md)　·　[为什么做这间教室](STORY.md)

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

这是 [v0.30.0 首次公开试教版][release]。我们想知道，一位第一次打开它的老师，在哪一步需要停下来猜按钮的意思。欢迎[留一条课堂反馈][feedback]，写下你点了什么、原以为会怎样、实际看到了什么。**请用虚构数据，别贴学生姓名、学校、原始作业或带身份信息的截图。** [安全与隐私](SECURITY.md)

一条反例、一句更顺口的译文、一份能复现问题的测试，都欢迎。参与开发请看[贡献指南](CONTRIBUTING.md)。用 Node.js 24 和 Python 3.12 或更高版本，在仓库根目录运行以下命令。

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run check
```

### 谁做的，怎样借用

OCC 由人发起和维护。教学设计、程序实现和反复审校的过程中，项目维护者与 ChatGPT（含 Codex）、DeepSeek 等都深度参与。课堂取舍与发布由人负责。学生使用时无需接入任何 AI 服务。

代码采用 [MIT](LICENSE)，原创教学材料与图解采用 [CC BY 4.0](CONTENT-LICENSE.txt)。欢迎改编并注明出处和改动。第三方内容保留各自的声明，见[编辑器与字体](vendor/NOTICE.txt)、[蚂蚁](THIRD-PARTY-ANT.txt)和[生命游戏](THIRD-PARTY-LIFE.txt)。

[classroom]: https://github.com/moodykeke-edu/open-computational-classroom/releases/download/v0.30.0/OCC-Classroom-0.30.0.zip
[student]: https://github.com/moodykeke-edu/open-computational-classroom/releases/download/v0.30.0/OCC-Student-0.30.0.zip
[print]: https://github.com/moodykeke-edu/open-computational-classroom/releases/download/v0.30.0/OCC-Print-0.30.0.zip
[knowledge]: https://github.com/moodykeke-edu/open-computational-classroom/releases/download/v0.30.0/OCC-Knowledge-0.30.0.zip
[release]: https://github.com/moodykeke-edu/open-computational-classroom/releases/tag/v0.30.0
[feedback]: https://github.com/moodykeke-edu/open-computational-classroom/issues/new?template=experiment.md
