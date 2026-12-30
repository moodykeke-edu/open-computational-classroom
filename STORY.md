# 为什么做这间课堂

[English](#english) · [试一次指路实验](https://moodykeke-edu.github.io/open-computational-classroom/classroom/index.html#convention) · [教师试教单](PILOT.md)

在黑板上画一个三角形。它可以指北，也可以指西。两个人只要事先说好，怎么约定都能把路指对。要是从来没有人给过他们一本词典，他们也能慢慢学会吗？

OCC 的出发点是一个备课问题。老师能把一段漂亮的演示放给全班看。放完以后，怎样让学生接手，改一个条件，找出老师的解释在哪儿说得太满？

拿指路实验来说，先让两群各自练习。在默认条件下，种子 0 的两群代表在群内都能指对四个方向。换个接收者，四次全错。到这里，很容易把结论写成换群就会失败。把种子换成 13，练到同样的第 24 代，再换一次搭档，四次全对。现在得回到那四条消息，逐条看双方把哪个符号当成了哪个方向。

这样的转折决定了课堂里要留下什么。学生能先写预测，能改规则，也能把一次实验的条件交给同桌。对方可以在另一台电脑上重算。两人得到同一个数字之后，仍然可以争论这个数字能解释多大的问题。比如，两名代表的成绩能代表所有搭配吗？

这也解释了为什么要保留一个能整夹带走的离线版本。在有网络的地方备好课，把学生包带进机房，断网后依然能改条件、保存、复验。教师参考单独放。学生上课无需账号，也无需接入 AI。

## 谁在做，怎样核对

OCC 由 moodykeke 发起和维护。维护者与 ChatGPT（含 Codex）、DeepSeek 等一起推敲教学问题、编写程序、反复审校。一个说法听起来很顺，仍要拿具体条件去算。比如，上面两次换搭档的结果可以从[实验模型](convention.js)重算，也可以照[试教单](PILOT.md)用四张纸条核对末代读数。哪些问题值得拿进课堂、哪些改动可以发布，由人决定和负责。

模型只给了四个方向和有限的符号。它能让我们看清两套约定在什么地方对不上，真实语言怎样形成还需要别的证据。程序能重算读数，第一次带课的老师会在哪一步停下来、学生能否把理由用到新问题上，要到课堂里观察。

[回到项目首页](README.md) · [课程地图](CURRICULUM.md)

## English

### Why build this classroom?

[Try the directions activity](https://moodykeke-edu.github.io/open-computational-classroom/classroom/index.html?lang=en#convention) · [Teacher trial sheet](PILOT.md#english)

Draw a triangle on the board. It could mean north. It could mean west. Two people can give good directions either way if they agree in advance. Could they learn to understand each other without anyone handing them a dictionary?

OCC grew out of a teaching question. A teacher can show the class a beautiful demonstration. When it ends, how can students take over, change one condition and find out where the teacher’s explanation goes too far?

In the directions activity, two groups practise separately. With seed 0 and the default settings, the leading partners in each group get all four directions right. Swap listeners and they miss all four. It’s tempting to conclude that swapping always fails. Try seed 13, let the groups practise for the same 24 generations and swap again. Now they get all four right. Go back through the messages. Which direction did each partner associate with each symbol?

That second run helps explain what we want students to be able to do. Write down a prediction. Change a rule. Pass the conditions to someone who can repeat the experiment on another computer. Even after both people agree on a number, they can still disagree about how much it tells them. Can two representatives speak for every possible pairing?

That’s also why the whole classroom fits in a folder. A teacher can prepare online, take the student kit to a computer room, disconnect and still let students change conditions, save and replay. Teacher notes stay in a separate kit. Students need neither an account nor an AI service.

### Who makes OCC?

moodykeke started OCC and maintains it. The maintainers have worked closely with ChatGPT, including Codex, and DeepSeek on lesson design, programming and review. A plausible explanation still needs a check. You can rerun the two swaps with the [model](convention.js) or use four paper cards from the [trial sheet](PILOT.md#english) to check the final readings. People decide what to teach and what to release, and take responsibility for those decisions.

Four directions and a handful of symbols let us see exactly where two codes disagree. Explaining how human languages develop takes other evidence. And a program can verify a number, but it takes a classroom to find out where a first-time teacher gets stuck or whether students can use their reasoning in a new situation.

[Project home](README.en.md) · [Curriculum map](CURRICULUM.md)
