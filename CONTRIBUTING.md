# 怎样贡献一次可复验的改进 · Contributing to OCC

一份反例、一条译文、一项失败测试都可以是完整贡献。请先给出能让另一人看到同样现象的最小样例。维护者会优先核对实验条件、教学解释、离线运行和学生隐私。

A counterexample, a clearer sentence or a regression test can each be a complete contribution. Start with a small case another person can reproduce. Review covers the evidence, teaching rationale, offline behavior and learner privacy.

## 双人协作 · Working together

教师可以直接解压课堂包，打开 `index.html`，通过教学体验议题提交观察。无需安装开发工具。Teachers can open the extracted classroom kit and report one observation without installing development tools.

1. 开始前先看已有议题，认领一个教学任务。对照[参与约定](CODE_OF_CONDUCT.md)，用虚构数据说明困难。Check existing issues and agree on one task before changing shared pages.
2. 每人单独克隆，在仓库内用 `git config user.name` 和 `git config user.email` 核对自己的署名，必要时在命令后加上自己的姓名和 GitHub 已验证邮箱或隐私邮箱。Use a separate clone and your own Git identity.
3. 在干净工作区运行 `git switch main`、`git pull --ff-only`、`git switch -c simplify/home-entry`。每个议题换一个分支名。Start a fresh branch per issue.
4. 按下方说明自检，提交后检查公开清单。只推送自己的分支，向 main 发起 PR，写明修改前后如何完成同一教学任务。Run the checks and open a PR with a before/after comparison.
5. 另一位开发者复验并批准，解决讨论且 verify 通过后合并。Merge after peer approval, resolved discussions and a passing verify check.

## 第一次复验 · First reproduction

1. 完整解压或检出仓库。用浏览器打开 `universe.html`，选择“自由公式”，进入“信息”。Select **Custom formula → Signal** in the offline lab.
2. 种子 42，4 位、3 份，先预测再传输。固定同一源场，把噪声依次设为 0%、8%、100%。注意平均绝对差和误码数分别在比较什么。
3. Keep the same source, use four bits and three copies with seed 42. Compare 0%, 8% and 100% noise. Explain which errors survive voting. Save the experiment and ask someone else to replay it.
4. 报告版本、界面语言、浏览器、输入、预测与读数。可参考仓库的“实验复核或改进”问题模板。Use synthetic data and review exported notes before sharing.

## 教师、译者和开发者 · Review paths

- **课堂**　给出一个可观察的问题、预测、单一变量、反例和复验步骤。Offer one question, a prediction, a controlled change, a counterexample and a way to replay it.
- **翻译**　指出语言、页面、原句、建议与歧义，保留数量、单位和适用条件。Preserve the quantities, units and assumptions.
- **代码**　先复现，补失败测试，再修正。给出新旧结果和适用边界。Reproduce first, add a regression test and describe the outcome. Keep classroom pages offline and teacher answers out of student packages.

## 本地检查 · Local checks

Use Node.js 24 and Python 3.12 or newer with the `python` command available. 课堂可直接离线打开。首次运行测试前，请按锁文件安装依赖。The classroom is bundled for offline use. Install locked dependencies before running tests, including the Markdown rendering checks.

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run check
npm run package:classroom
npm run package:student
npm run export:geometry
```

修改编辑器引擎时，用 `npm ci --ignore-scripts` 安装锁定的开发依赖，运行 `npm run build:editor` 并复核编辑器和许可声明。Rebuild the editor after engine changes and review both generated vendor files.

新增文件时同步审查 `tools/public-files.txt`。提交后，维护者在 Git 仓库运行 `python -B tools/public_source.py --check` 检查当前提交。去掉 `--check` 生成干净源码包，用 `--verify` 读回比对。The export reads the committed tree and excludes local progress notes, agent instructions and Git metadata. It does not include uncommitted edits.

## 提交前 · Before submitting

- 请为自有工作注明来源、改编与授权。软件见 [MIT](LICENSE)，原创教学材料见 [CC BY 4.0](CONTENT-LICENSE.txt)。Credit original work and identify changes. Keep third-party notices with their materials.
- 对 AI 辅助生成的内容说明核对方法。Describe how you checked any AI-assisted work.
- 尊重师生与贡献者。讨论可复验的现象和具体措辞，避免人身攻击、歧视、骚扰或曝光身份。Maintainers may hide identifying or abusive content. Critique the work and treat people with respect.
- 安全与隐私问题请查看[私下报告说明](SECURITY.md)。Do not post sensitive cases in public.
