"""Build a local, offline PDF index from an Obsidian reading list."""

import argparse
import re
import unicodedata
from collections import Counter, defaultdict
from html import escape
from pathlib import Path, PureWindowsPath

PROJECT = Path(__file__).resolve().parents[1]
PDF_LINK = re.compile(
    r"\[\[((?:[^\[\]|\r\n]|\[[^\[\]\r\n]*\])+?\.pdf)(?:\|([^\]\r\n]*))?\]\]",
    re.IGNORECASE,
)
LOGIC = r"形式化|逻辑|证明|推理|猜想|布尔|\b(proofs?|prove|logic|logical|boolean|satisfiability|lean)\b|foundations of mathematics"
TOPICS = {
    "空间搭建与杆长": r"多面体|黄金(比|分割)|球杆|立体几何|空间几何|欧拉公式|折纸|晶格|zome(tool)?\b|polyhedr|platonic solid|golden ratio|tessell|origami",
    "距离与迷宫": r"迷宫|最短路|图论|图算法|计算几何|绝对值|距离|maze|shortest path|graph (theory|algorithms)|graphs? and network|grids|computational geometry|geometric algorithms|voronoi|delaunay|\bmetrics?\b",
    "兰顿蚂蚁": r"蚂蚁|自动机|海龟|有限状态|图灵|langton|cellular automata|automata|turtle|state machine|(?<![a-z])logo(?![a-z])|theory ?of ?computation",
    "谢尔宾斯基三角形": r"分形|谢尔[宾彬]斯基|递归|混沌|奇偶|元胞|生成艺术|自相似|fractal|chaos|sierpi[nń]ski|recursi|pascal|binomial|generative art|creative coding|truchet|randomized algorithms|随机算法",
    "证明游乐场": LOGIC + r"|离散数学|discrete mathematics",
    "贴图与采样": r"纹理|贴图|采样|插值|着色器|图形学|图像处理|graphics|shader|interpolation|sampling|texture|image processing|rendering",
    "密铺与噪声": r"密铺|镶嵌|铺砌|密镶|噪声|随机场|纹样|truchet|tiling|tessell|noise|random field|patterns?",
    "实体木材与切面": r"立体几何|空间几何|剖面|截面|投影|曲面|解析几何|solid geometry|3d geometry|three dimensional|analytic geometry|slices|projection|cross section|surfaces",
}
GROUPS = {
    "逻辑与证明": LOGIC,
    "离散数学与图论": r"离散|组合|图论|图算法|博弈|graph theory|graph algorithms|graphs? and network|grids|discrete|combinatori|game theory|winning ways",
    "计算艺术与设计": r"(?<!程序设计)艺术|分形|绘图|纹样|密铺|拼接|创意|形态|对称|图形学|graphics|patterns?|tilings?|tessell|symmetr|orn[ae]ment|geometrical design|quilt|patchwork|wallpaper|creative coding|generative|stitching|shader|fractal|\bart\b(?! of computer programming)|escher|truchet|turtle|aesthetic",
    "几何与拓扑": r"几何|拓扑|数形|曲线|空间|欧几里得|参数化|geometry|geometric|geometrie|topolog|curves?|grids?|polytop|polyhedr|voronoi|delaunay|euclid|convex|proportion|circle|triangle|decagon|goldene schnitt",
    "分析与概率": r"微积分|统计|概率|分析|随机|混沌|随机场|calculus|probability|statistic|stochastic|random|markov|regression|chaos|analysis|fitting",
    "代数与数论": r"代数|数论|素数|矩阵|algebra|matrices|matrix|number theory|prime |equations|book of numbers|morphisms|categories",
    "计算与程序设计": r"程序设计|算法|(?<![a-z])(?:logo|snap)(?![a-z])|编程|自动机|计算机|programming|algorithms?|computing|computer|computatio|automata|recursi|\b(scratch|python|javascript|mmix)\b|optimization|tweening|coding book|operations research",
    "科学与建模": r"科学|模型|建模|物理|控制论|biology|physic|cybernetics|mechanics|networks?|models?|natural|learning|language model|crystallograph|kristallograph",
    "数学文化与教育": r"教育|文化|高观点|数学史|科普|初等|猜想|mathematical surprises|history|elementary|ethnomathematics|education|origins?|teaching|piaget|quipu|curriculum|higher standpoint|textbook|mathematics elsewhere",
}


def local_path(root, name, extension):
    part = PureWindowsPath(name)
    if part.anchor or ".." in part.parts or ":" in name or part.suffix.lower() != extension:
        raise ValueError(f"请输入库内相对 {extension} 路径")
    target = root
    for item in part.parts:
        target = target / item
        if target.is_symlink() or target.is_junction():
            raise ValueError("不跟随符号链接或联接目录")
    target = target.resolve(strict=True)
    if not target.is_relative_to(root) or not target.is_file():
        raise ValueError("目标必须是库内文件")
    return target


def pdf_names(root):
    found = defaultdict(list)
    for base, dirs, files in root.walk(on_error=raise_error):
        dirs[:] = [d for d in dirs if not (base / d).is_junction() and not (base / d).is_symlink()]
        for name in files:
            if name.lower().endswith(".pdf") and not (base / name).is_symlink():
                found[name.casefold()].append(base / name)
    return found


def raise_error(error):
    raise error


def parse_index(source):
    heading = ""
    for number, line in enumerate(source.splitlines(), 1):
        title = re.match(r"^#{1,6}\s+(.+)", line)
        if title:
            heading = re.sub(r"\[([^]]+)\]\([^)]+\)", r"\1", title[1]).strip("# *")
            if re.search(r"\[\[|https?://|私人|登录|账号|密钥|口令|密码|网盘|下载", heading):
                heading = ""
        for match in PDF_LINK.finditer(line):
            yield number, match[1], match[2] or "", heading


def display_title(path):
    title = re.sub(r"\s+--\s+.*$", "", path.stem)
    title = re.sub(r"\s*\((?:z-lib\.org|z-library)\)$", "", title, flags=re.IGNORECASE)
    return title.strip() or path.stem


def classify(label):
    key = unicodedata.normalize("NFKC", label).casefold()
    key = re.sub(r"[_‐‑–—-]", " ", key)
    group = next((name for name, rule in GROUPS.items() if re.search(rule, key)), "综合与待分组")
    topics = [name for name, rule in TOPICS.items() if re.search(rule, key)]
    return group, topics


def entry(path, title, heading, number):
    group, topics = classify(title + " " + heading)
    return {
        "path": path, "title": title, "heading": heading, "line": number,
        "group": group, "topics": topics,
    }


def collect(root, index, notes):
    source = local_path(root, index, ".md").read_text(encoding="utf-8-sig")
    names = pdf_names(root)
    entries = []
    for number, raw, alias, heading in parse_index(source):
        part = PureWindowsPath(raw)
        if len(part.parts) == 1:
            candidates = names[raw.casefold()]
            if len(candidates) != 1:
                raise ValueError(f"原索引第 {number} 行的 PDF 匹配到 {len(candidates)} 份，需唯一定位")
            raw = str(candidates[0].relative_to(root))
        target = local_path(root, raw, ".pdf")
        title = alias.strip() or display_title(target)
        entries.append(entry(target, title, heading, number))
    if not entries:
        raise ValueError("没有找到 PDF 双链")
    for note in dict.fromkeys(notes):
        path = local_path(root, note, ".md")
        entries.append(entry(path, path.stem, "", None))
    return entries


def render_item(item):
    number = item["line"]
    path = item["path"]
    group = escape(item["group"])
    topics = " ".join(item["topics"])
    extra = item["heading"]
    context = "" if not extra or extra.casefold() in item["title"].casefold() else escape(extra)
    ref = f"PDF　·　第 {number} 行" if number else "延伸笔记"
    tags = "".join(f"<span>{escape(t)}</span>" for t in item["topics"])
    return (
        f'<li data-kind="{path.suffix.lower()[1:]}" data-subjects="{escape(topics)}" '
        f'data-group="{group}" data-file="{escape(path.name)}">'
        f'<a href="{escape(path.as_uri())}" title="{escape(path.name)}">'
        f'<small>{ref}</small><strong>{escape(item["title"])}</strong>'
        f'<em>{context}</em><footer>{group}{tags}</footer></a></li>'
    )


def render(entries):
    books = [item for item in entries if item["line"]]
    notes = [item for item in entries if not item["line"]]
    counts = Counter(item["group"] for item in entries)
    buttons = "".join(
        f'<button type="button" aria-pressed="false" data-subject="{name}">{name}</button>'
        for name in TOPICS
    )
    options = "".join(
        f'<option value="{name}">{name} · {counts[name]}</option>'
        for name in [*GROUPS, "综合与待分组"] if counts[name]
    )
    cards = "\n".join(render_item(item) for item in notes + books)
    return HEAD + f"""
<main>
<header><a href="../index.html">← OCC　/　返回课堂</a><span>私人索引　·　仅本机使用</span></header>
<h1>教学<em>书架</em></h1>
<p>从一道课堂问题，找到可以继续读的书与笔记。</p>
<section aria-label="查找资料">
<div class="search">
  <input type="search" id="query" aria-label="搜索题名、分组、原文件名" placeholder="搜索题名、分组、原文件名…">
  <select id="group" aria-label="知识分组"><option value="">所有分组</option>{options}</select>
  <button id="reset" type="button">清除筛选</button>
</div>
<nav aria-label="课堂主题"><button type="button" data-subject="" aria-pressed="true">全部主题</button>{buttons}</nav>
</section>
<p id="count" role="status">共 {len(books)} 条 PDF 索引，{len(notes)} 篇延伸笔记</p>
<p class="hint">分组与主题根据题名和书目小标题初筛。一项可关联多个课堂主题。行号指向原始书目，点击卡片打开对应本地文件。请勿分享此页。</p>
<ul>{cards}</ul>
<p id="empty" hidden>暂时没有匹配项。试着缩短关键词，或清除筛选。</p>
</main>
""" + TAIL

HEAD = """<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<title>教学书架 · OCC 本机索引</title>
<style>
*{box-sizing:border-box}
:root{--ink:#152c37;--red:#ad3723;--line:#c8c7ba;--paper:#fffef8}
body{margin:0;background:#f8f5ec;color:var(--ink);font:16px/1.6 system-ui,"Microsoft YaHei",sans-serif}
main{max-width:1100px;margin:auto;padding:22px clamp(15px,4vw,42px) 36px}
header,nav,.search,footer{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
header{justify-content:space-between;padding-bottom:15px;border-bottom:1px solid var(--ink);font-size:13px;font-weight:630;letter-spacing:.05em}
header a,h1 em,small{color:var(--red);font-style:normal}
a{text-decoration:none;color:var(--ink)}
header a:hover{text-decoration:underline}
h1{margin:20px 0 4px;font:700 clamp(36px,4vw,52px)/1.2 Georgia,"Songti SC",SimSun,serif;letter-spacing:.05em}
p{margin:0 0 14px}
button,input,select{min-height:44px;min-width:0;border-radius:4px;border:1px solid #98a39d;font:inherit;font-size:15px;background:var(--paper);color:inherit;padding:8px 12px}
button,select{cursor:pointer}
button:hover{border-color:var(--ink)}
button[aria-pressed=true]{background:var(--ink);color:white;border-color:var(--ink)}
:focus-visible{outline:3px solid #157994;outline-offset:3px}
input{flex:1 1 300px}
nav{margin:12px 0 18px}
#count{font-weight:680;font-variant-numeric:tabular-nums;margin:0}
.hint,li em,footer{color:#53625f;font-size:13px;font-style:normal}
.hint{margin-top:3px}
ul{list-style:none;padding:0;margin:0;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:11px}
li a{display:flex;flex-direction:column;gap:4px;background:var(--paper);padding:14px 18px;border:1px solid var(--line);border-radius:3px;height:100%;overflow-wrap:anywhere}
li a:hover{border-color:var(--red);box-shadow:inset 3px 0 var(--red)}
small{font-size:12px;font-weight:640;letter-spacing:.04em}
strong{line-height:1.4}
footer{margin-top:auto;padding-top:7px}
footer span{color:#145d57;background:#e3ede7;padding:2px 6px;border-radius:3px}
[hidden],li em:empty{display:none}
@media(max-width:640px){ul{grid-template-columns:1fr}nav{gap:6px}nav button{padding:7px 9px;font-size:14px}header{font-size:12px}select{flex:1}.search input{flex-basis:100%}}
</style>
</head>
<body>"""

TAIL = """
<script>
"use strict";
const query=document.getElementById("query");
const group=document.getElementById("group");
const buttons=document.querySelectorAll("nav button");
const normalize=s=>s.normalize("NFKC").toLowerCase();
const entries=Array.from(document.querySelectorAll("li"),row=>({
  row,
  tokens:normalize(row.textContent+" "+row.dataset.file),
  subjects:row.dataset.subjects.split(" "),
  note:row.dataset.kind==="md"
}));
let topic="";
function filter(){
  const words=normalize(query.value.trim()).split(/\\s+/);
  let notes=0,books=0;
  for(const {row,tokens,subjects,note} of entries){
    row.hidden=Boolean((topic&&!subjects.includes(topic))||
      (group.value&&row.dataset.group!==group.value)||
      !words.every(word=>tokens.includes(word)));
    if(!row.hidden){if(note)notes++;else books++}
  }
  for(const button of buttons)button.setAttribute("aria-pressed",String(topic===button.dataset.subject));
  document.getElementById("count").textContent="当前显示 "+books+" 条 PDF 索引，"+notes+" 篇延伸笔记";
  document.getElementById("empty").hidden=notes+books>0;
}
for(const button of buttons)button.addEventListener("click",()=>{topic=button.dataset.subject;filter()});
query.addEventListener("input",filter);
group.addEventListener("change",filter);
document.getElementById("reset").addEventListener("click",()=>{
  topic="";query.value="";group.value="";filter();query.focus();
});
filter();
</script>
</body>
</html>
"""


def main():
    parser = argparse.ArgumentParser(description="从本机 Markdown 书目生成 OCC 私人书架（Python 3.12+）")
    parser.add_argument("root", type=Path, help="笔记库根目录")
    parser.add_argument("--index", required=True, help="书目相对路径")
    parser.add_argument("--note", action="append", default=[], help="延伸笔记相对路径，可重复")
    args = parser.parse_args()
    try:
        root = args.root.resolve(strict=True)
        if not root.is_dir() or root.anchor.startswith("\\\\"):
            raise ValueError("请选择本机笔记库目录")
        entries = collect(root, args.index, args.note)
        output = PROJECT / ".local" / "教学书架.html"
        if output.parent.is_symlink() or output.parent.is_junction() or output.is_symlink():
            raise ValueError("输出位置不能是链接")
        output.parent.mkdir(exist_ok=True)
        output.write_text(render(entries), encoding="utf-8")
    except (OSError, ValueError) as error:
        parser.error(str(error))
    print(f"已生成 {output.relative_to(PROJECT)}")
    print("PDF 索引", sum(bool(item["line"]) for item in entries),
          "延伸笔记", sum(not item["line"] for item in entries))
    for topic in TOPICS:
        print(topic, sum(topic in item["topics"] for item in entries))


if __name__ == "__main__":
    main()
