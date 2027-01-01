"""Build the offline classroom from an explicit list of reviewed files."""

import argparse
import json
import re
import subprocess
from functools import cache
from hashlib import sha256
from html.parser import HTMLParser
from io import BytesIO
from pathlib import Path
from urllib.parse import unquote, urlsplit
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parents[1]
VERSION = "0.30.0"
LESSONS = 12
NOTEBOOKS = ("ant", "sierpinski", "texture", "noise", "timber", "rules", "polyhedra", "golden", "life")
EDITOR = ("editor.html", "editor.js", "editor-material.js", "editor-runner.js",
          "vendor/editor.js", "vendor/NOTICE.txt")
CHALLENGE_SCRIPTS = {
    "expedition.html": (
        "catalog.js", "concept-examples.js", "expedition-cards.js", "expedition-puzzles.js", "expedition.js",
    ),
    "territory.html": ("territory.js", "territory-ui.js"),
    "channels.html": (
        "territory.js", "world-grid.js", "world-route.js", "channel-map.js", "channels.js", "channels-ui.js",
    ),
    "harbor.html": (
        "territory.js", "world-grid.js", "world-route.js", "tidal-league.js",
        "harbor-map.js", "harbor.js", "harbor-blocks.js", "harbor-program.js",
        "harbor-evolution.js", "harbor-view.js", "harbor-studio.js", "harbor-ui.js",
    ),
    "shipyard.html": (
        "territory.js", "world-grid.js", "world-route.js", "channel-map.js", "channels.js",
        "tidal-league.js", "shipyard.js", "shipyard-ui.js",
    ),
    "cargo.html": ("world-grid.js", "cargo.js", "cargo-ui.js"),
    "scout.html": (
        "maze-engine.js", "mission-scenes.js", "mission-art.js", "scout.js",
        "scout-book.js", "scout-map.js", "scout-ui.js",
    ),
    "scout-inquiry.html": (
        "maze-engine.js", "mission-scenes.js", "mission-art.js", "scout.js",
        "scout-book.js", "scout-map.js", "scout-rules.js", "scout-inquiry.js",
    ),
    "lychee.html": ("maze-engine.js", "lychee.js", "voyages-pen.js", "lychee-map.js", "lychee-ui.js"),
    "atlas.html": (
        "maze-engine.js", "voyages-pen.js", "lychee.js", "lychee-map.js",
        "voyages.js", "voyages-capacity.js", "voyages-coast.js", "voyages-canal.js",
        "voyages-stone.js", "voyages-sea.js", "atlas-scenes.js", "atlas-model.js", "atlas-ui.js",
    ),
    "voyages.html": (
        "voyages.js", "voyages-capacity.js", "voyages-pen.js", "voyages-coast.js",
        "voyages-sea.js", "voyages-canal.js", "voyages-stone.js", "voyages-ui.js",
    ),
    "oracle.html": ("world-grid.js", "coordinates.js", "oracle.js", "oracle-ui.js"),
    "tidal-duel.html": (
        "world-grid.js", "tidal-engine.js", "tidal-horizon.js", "tidal-sea.js",
        "tidal-workshop.js", "tidal-league.js", "tidal-strategy.js", "tidal-app.js",
    ),
}
STUDENT_FILES = (
    "LICENSE", "CONTENT-LICENSE.txt",
    *EDITOR, "idea-bench.js",
    "art/moon-rule.json", "art/moon-style.json",
    "index.html", "catalog.js", "zome.js", "zome-extensions.js", "classroom.js", "print-work.js",
    "concept-examples.js", "methods-core.js", "methods-lab.js", "methods-teaching.js", "methods.js",
    "reference.js", "growth.js", "evidence.js", "world-grid.js", "convention.js", "convention-lab.js",
    "transfer.js", "transfer-view.js",
    "maze-lab.html", "mission.html", "world-lab.html", "biosphere.html", "universe.html", *CHALLENGE_SCRIPTS,
    "zome-guides.js", "zome-figures-a.js", "zome-figures-b.js", "zome-reader.js",
    "proof-lab.html", "Ant.lean", "THIRD-PARTY-ANT.txt", "THIRD-PARTY-LIFE.txt",
    *(f"{lab}-lab.html" for lab in NOTEBOOKS),
)
FILES = (
    *STUDENT_FILES, "teacher.js",
    *(f"examples/{lab}.json" for lab in NOTEBOOKS),
    "MANUAL.md", "CONTRIBUTING.md", "SECURITY.md", "ANT.md", "CURRICULUM.md", "STRATEGY.md", "ZOME.md", "BIOSPHERE.md",
)
SHEETS = tuple(f"output/pdf/OCC-{role}-{VERSION}.pdf" for role in ("Student", "Teacher"))
WORKBOOK = f"output/pdf/OCC-Zome-{VERSION}.pdf"
INQUIRY = f"output/pdf/OCC-Inquiry-{VERSION}.pdf"
REFERENCES = f"output/pdf/OCC-Methods-{VERSION}.pdf"
TRANSFER = f"output/pdf/OCC-Transfer-{VERSION}.pdf"
INVESTIGATION = f"output/pdf/OCC-Investigation-{VERSION}.pdf"
BOOKS = (WORKBOOK, INQUIRY, REFERENCES, TRANSFER, INVESTIGATION)


@cache
def lesson_fields() -> list[list[str]]:
    script = ("const fs=require('node:fs'),vm=require('node:vm');"
              "const book=vm.runInNewContext(fs.readFileSync('catalog.js','utf8')"
              "+'\\nObject.values(lessonBook).map(l=>l.field)');"
              "process.stdout.write(JSON.stringify(book));")
    fields = json.loads(subprocess.check_output(["node", "-e", script], cwd=ROOT))
    if len(fields) != LESSONS:
        raise ValueError("Unexpected lesson count")
    return fields


def check_lesson_title(body: str, language: int, lesson: int) -> None:
    title = lesson_fields()[lesson][language]
    if "".join(title.split()) not in "".join(body.split())[:100]:
        raise ValueError(f"Expected lesson {lesson + 1} to be {title}")


def check_print_page(page, language: int, number: int, count: int) -> str:
    body = page.extract_text()
    if (abs(float(page.mediabox.width) - 595.28) > 1
            or abs(float(page.mediabox.height) - 841.89) > 1
            or page.get("/Annots") or "\ufffd" in body
            or body.count("CC BY 4.0") != 1
            or f"v{VERSION} · {('ZH', 'EN')[language]}" not in body
            or f"{number:02} / {count:02}" not in body):
        raise ValueError(f"Check A4 size, folio, attribution or annotations on page {number}")
    return body


def sheet_text(content: bytes, name: str) -> str:
    from pypdf import PdfReader

    pdf = PdfReader(BytesIO(content))
    if name == INVESTIGATION:
        if len(pdf.pages) != 2 or pdf.attachments:
            raise ValueError("Expected one rule investigation per language")
        text = [str(pdf.metadata)]
        for language, page in enumerate(pdf.pages):
            body = check_print_page(page, language, 1, 1)
            parts = (("从图案反推规则", "计算候选数", "设计补充实验"),
                     ("Inferring a rule", "Count possible rules", "Design a second trial"))[language]
            if not all(part in body for part in ("R09", *parts)):
                raise ValueError("Check rule investigation headings")
            text.append(body)
        return "\n".join(text)
    if name == TRANSFER:
        if len(pdf.pages) != 8 or pdf.attachments:
            raise ValueError("Expected four transfer sheets per language")
        text = [str(pdf.metadata)]
        for i, page in enumerate(pdf.pages):
            language, index = divmod(i, 4)
            body = check_print_page(page, language, index + 1, 4)
            stages = (("先做判断", "对照两次实验", "改变一个条件", "用数据说明理由"),
                      ("Predict", "Compare two trials", "Change one condition", "Explain with evidence"))[language]
            if not all(part in body for part in (f"T{index+1:02}", *stages)):
                raise ValueError(f"Check transfer stages on page {i+1}")
            text.append(body)
        return "\n".join(text)
    if name == REFERENCES:
        if len(pdf.pages) != 52 or pdf.attachments:
            raise ValueError("Expected 26 method notes per language")
        text = [str(pdf.metadata)]
        for i, page in enumerate(pdf.pages):
            language, index = divmod(i, 26)
            body = check_print_page(page, language, index + 1, 26)
            parts = (("问题的来历", "怎样操作", "推演一例", "适用边界", "再追问一步", "回到实验", "资料出处"),
                     ("Origins", "How to use it", "Worked example", "Limits", "A question to pursue", "Try it", "Sources"))
            if not all(part in body for part in (f"N{index+1:02}", *parts[language])):
                raise ValueError(f"Check reference sections on page {i+1}")
            text.append(body)
        return "\n".join(text)
    if name == INQUIRY:
        count = LESSONS + 25
        if len(pdf.pages) != count * 2 or pdf.attachments:
            raise ValueError(f"Expected {LESSONS} lessons and 25 geometry inquiries per language")
        text = [str(pdf.metadata)]
        for i, page in enumerate(pdf.pages):
            language, index = divmod(i, count)
            body = check_print_page(page, language, index + 1, count)
            if index < LESSONS:
                check_lesson_title(body, language, index)
            code = (f"第 {index+1} 课", f"Lesson {index+1}")[language] if index < LESSONS else f"ZG-{index-LESSONS+1:02}"
            stages = (("理解问题", "拟订计划", "实施与核查", "回顾与迁移"),
                      ("Understand the problem", "Devise a plan", "Carry out and check", "Look back"))[language]
            if not all(part in body for part in (code, *stages)):
                raise ValueError(f"Missing inquiry prompt or lesson code on page {i+1}")
            text.append(body)
        return "\n".join(text)
    if name == WORKBOOK:
        if len(pdf.pages) != 104 or pdf.attachments:
            raise ValueError("Zome workbook needs two complete sets of 52 pages")
        text = [str(pdf.metadata)]
        for i, page in enumerate(pdf.pages):
            lang, index = divmod(i, 52)
            unit = min(index // 2 + 1, 25)
            part = index - 2 * (unit - 1) + 1
            marker = f"ZG-{unit:02}.{part}"
            body = check_print_page(page, lang, index + 1, 52)
            if marker not in body:
                raise ValueError(f"Check Zome workbook page {i+1}")
            text.append(body)
        return "\n".join(text)
    if len(pdf.pages) != 2 * LESSONS or pdf.attachments:
        raise ValueError(f"Expected {LESSONS} bilingual lessons without attachments in {name}")
    teacher = name == SHEETS[1]
    text = [str(pdf.metadata)]
    for i, page in enumerate(pdf.pages):
        label = ("教师参考", "Teacher copy") if teacher else ("学生记录单", "Student worksheet")
        answers = ("参考答案与讨论要点", "Answers and discussion points")
        language, lesson = divmod(i, LESSONS)
        body = check_print_page(page, language, lesson + 1, LESSONS)
        check_lesson_title(body, language, lesson)
        if label[language] not in body or (answers[language] in body) != teacher:
            raise ValueError(f"Check audience, answers or annotations in {name} page {i+1}")
        text.append(body)
    return "\n".join(text)


def reviewed_file(name: str) -> bytes:
    path = ROOT / name
    if path.resolve(strict=True) != path:
        raise ValueError(f"Unexpected file indirection in {name}")
    return path.read_bytes()


def check_private_paths(text: str, name: str):
    if re.search(r"file:///|\b[a-z]:[\\/]|\.local[\\/]|/Users/|/home/", text, re.IGNORECASE):
        raise ValueError(f"Review local filesystem reference in {name}")


class PageResources(HTMLParser):
    def __init__(self, text):
        super().__init__()
        self.scripts = []
        self.resources = []
        self.feed(text)
        self.close()

    def handle_starttag(self, tag, attrs):
        for key, value in attrs:
            if not value:
                continue
            if key in ("src", "poster") or (key == "href" and tag in ("link", "base")):
                self.resources.append(value)
                if tag == "script":
                    self.scripts.append(value)
            if key == "srcset":
                self.resources.extend(item.split()[0] for item in value.split(",") if item.strip())


def check_offline(text: str, name: str, files: tuple[str, ...]):
    # KaTeX's parser has a zero-argument fetch() method. CodeMirror lists CSS keywords as strings.
    fetch = r"fetch\s*\((?!\s*\))" if name == "vendor/editor.js" else r"fetch\s*\("
    if re.search(rf"\b(?:{fetch}|(?:import|XMLHttpRequest|WebSocket|EventSource|sendBeacon)\s*\()"
                 r"""|@import\b(?=\s|url\(|['"](?:https?:|//))""", text, re.I):
        raise ValueError(f"Network access in offline file {name}")
    refs = PageResources(text).resources if name.endswith(".html") else []
    refs.extend(re.findall(r"""\.src\s*=\s*["']([^"']+)["']""", text))
    refs.extend(re.findall(r"""(?<!new )\burl\(\s*["']?([^"')\s]+)""", text, re.I))
    for ref in refs:
        ref = ref.strip()
        if ref.startswith(("#", "data:", "blob:")):
            continue
        url = urlsplit(ref)
        path = Path(name).parent / unquote(url.path)
        if url.scheme or url.netloc or path.as_posix() not in files:
            raise ValueError(f"Missing or external resource in {name}: {ref[:100]}")


def print_bundle() -> bytes:
    from pypdf import PdfReader, PdfWriter

    output = BytesIO()
    with ZipFile(output, "w") as archive:
        for name, labels in zip((*SHEETS, *BOOKS), (
            ("学生记录单", "Student worksheets"), ("教师参考", "Teacher notes"),
            ("空间搭建手册", "Geometry fieldbook"),
            ("四步探究单", "Inquiry sheets"),
            ("方法附注", "Reference notes"),
            ("迁移挑战", "Transfer challenges"),
            ("从图案反推规则", "Inferring a rule"),
        ), strict=True):
            content = reviewed_file(name)
            check_private_paths(sheet_text(content, name), name)
            pdf = PdfReader(BytesIO(content))
            count = len(pdf.pages) // 2
            for language, folder in enumerate(("中文", "English")):
                writer = PdfWriter()
                start = language * count
                writer.append(pdf, pages=(start, start + count))
                writer.add_metadata({"/Title": labels[language], "/Author": pdf.metadata.author,
                                     "/Subject": pdf.metadata.subject})
                stream = BytesIO()
                writer.write(stream)
                entry = ZipInfo(f"{folder}/{labels[language]}.pdf")
                archive.writestr(entry, stream.getvalue(), compress_type=ZIP_DEFLATED)
    return output.getvalue()


def knowledge_bundle() -> bytes:
    entries = json.loads(subprocess.check_output(
        ["node", str(ROOT / "tools/export-geometry.mjs"), "--library"], cwd=ROOT))
    titles = {"zh": "课堂素材", "en": "Classroom materials"}
    catalogs = {lang: {} for lang in titles}
    files = {}
    paths = set()
    for entry in entries:
        lang, path = entry["lang"], entry["path"]
        if lang not in titles or not re.fullmatch(r"[a-z]+/[a-zA-Z0-9_-]+(?:\.\d+)?\.md", path):
            raise ValueError(f"Invalid material path: {path}")
        name = f"{lang}/{path}"
        text = entry["text"]
        if name.casefold() in paths or "CC BY 4.0" not in text:
            raise ValueError(f"Duplicate or uncredited material: {name}")
        paths.add(name.casefold())
        files[name] = text
        label = re.sub(r"([\\\[\]])", r"\\\1", entry["name"])
        catalogs[lang].setdefault(entry["group"], []).append(f"- [{label}]({path})")
    if not paths or {s[3:] for s in paths if s.startswith("zh/")} != {s[3:] for s in paths if s.startswith("en/")}:
        raise ValueError("Different Chinese and English material sets")
    for lang, title in titles.items():
        toc = [f"# OCC · {title} · {VERSION}"]
        for group, links in catalogs[lang].items():
            toc.extend(["", f"## {group} · {len(links)}", "", *links])
        files[lang + "/README.md"] = "\n".join(toc) + "\n"
    files["README.md"] = (f"# OCC · {VERSION}\n\n[中文目录](zh/README.md) · [English index](en/README.md)\n\n"
                          "用 OCC 编辑器打开 Markdown 可查看公式和图解，运行代码。\n\n"
                          "Open Markdown in OCC Studio to view the math and diagrams and run code.\n\n"
                          "[教材与插图 · CC BY 4.0](CONTENT-LICENSE.txt) · [Code · MIT](LICENSE)\n")
    for file in ("LICENSE", "CONTENT-LICENSE.txt"):
        files[file] = reviewed_file(file).decode("utf-8-sig")
    output = BytesIO()
    with ZipFile(output, "w") as archive:
        for name, content in files.items():
            check_private_paths(content, name)
            archive.writestr(ZipInfo(name), content.encode(), compress_type=ZIP_DEFLATED)
    return output.getvalue()


def room_bundle(runtime: Path | None = None) -> bytes:
    """Package only the host and the same rule scripts used in the offline game."""
    output = BytesIO()
    engine = (*CHALLENGE_SCRIPTS["channels.html"][:-1],
              "harbor-map.js", "harbor.js", "harbor-program.js", "harbor-view.js")
    with ZipFile(output, "w") as archive:
        for name in ("LICENSE", "CONTENT-LICENSE.txt", "tools/channel_room.mjs", "tools/harbor_room.mjs", *engine):
            archive.writestr(ZipInfo(name), reviewed_file(name), compress_type=ZIP_DEFLATED)
        if runtime is not None:
            for source, target in (("node.exe", "node.exe"), ("LICENSE", "LICENSE.txt")):
                archive.writestr(ZipInfo("runtime/"+target), (runtime/source).read_bytes(), compress_type=ZIP_DEFLATED)
        exe = "runtime\\node.exe" if runtime is not None else "node"
        launch = ("@echo off\r\nchcp 65001 >nul\r\npushd \"%~dp0\" || exit /b 1\r\n"
                  f'\"{exe}\" tools\\channel_room.mjs --menu --open --port 0\r\n'
                  "if errorlevel 1 pause\r\npopd\r\n")
        archive.writestr(ZipInfo("Start.cmd"), launch.encode("ascii"))
    return output.getvalue()


def build(with_pdf: bool, *, student: bool = False) -> bytes:
    files = STUDENT_FILES if student else FILES
    if with_pdf:
        files += (SHEETS[:1] if student else SHEETS) + BOOKS
    data = BytesIO()
    with ZipFile(data, "w") as archive:
        for name in files:
            content = reviewed_file(name)
            if name in (*SHEETS, *BOOKS):
                text = sheet_text(content, name)
            else:
                text = content.decode("utf-8-sig").replace("\r\n", "\n")
                if student and name == "index.html":
                    guide = '<script src="teacher.js"></script>'
                    if text.count(guide) != 1:
                        raise ValueError("Check teacher guide in index.html")
                    text = text.replace(guide, "")
                if name.endswith("-lab.html") or name in ("mission.html", "biosphere.html", "universe.html", *CHALLENGE_SCRIPTS):
                    lab = name.removesuffix("-lab.html")
                    audience = " data-student" if student else ""
                    scripts = [("records.js", f' data-lab="{lab}"', audience)]
                    if name == "mission.html":
                        scripts = [("maze-engine.js", "", ""), ("mission-scenes.js", "", ""),
                                   ("mission-art.js", "", ""), ("mission-ui.js", "", ""),
                                   ("mission-scale.js", "", ""), ("records.js", ' data-lab="mission"', audience)]
                    if name in CHALLENGE_SCRIPTS:
                        scripts = [(file, "", "") for file in CHALLENGE_SCRIPTS[name]]
                    if name == "biosphere.html":
                        scripts = [(file, "", "") for file in (
                            "coordinates.js", "rule-graph.js", "records.js", "world-grid.js", "world-space.js",
                            "world-habitat.js", "world-timeline.js", "world-paint.js", "world-studio.js",
                            "world-publish.js", "world-brush.js", "world-sweep.js", "world-watch.js",
                            "biosphere-research.js", "universe-bridge.js", "tour.js", "biosphere.js",
                        )]
                    if name == "universe.html":
                        scripts = [(file, "", "") for file in (
                            "coordinates.js", "rule-graph.js", "records.js",
                            "universe-space.js", "universe-arena.js", "universe-shader.js",
                            "universe-atlas.js", "universe-session.js", "universe-bridge.js", "tour.js",
                            "universe-atlas-ui.js", "universe-bridge-ui.js", "universe-information.js",
                            "universe-parallel.js", "universe.js",
                        )]
                    if lab == "maze":
                        scripts[0:0] = [("maze-engine.js", "", ""), ("maze-view.js", "", ""), ("maze-ui.js", "", "")]
                    if lab in ("ant", "life"):
                        scripts[0:0] = [("coordinates.js", "", ""), ("field.js", "", "")]
                    if lab == "life":
                        scripts[1:1] = [("rule-graph.js", "", "")]
                        scripts[3:3] = [("editor-runner.js", "", ""), ("life-rules.js", "", "")]
                    if lab == "world":
                        scripts[0:0] = [("coordinates.js", "", ""), ("rule-graph.js", "", ""), ("editor-runner.js", "", ""), ("world-grid.js", "", ""), ("world-wfc.js", "", ""),
                                        ("world-flow.js", "", ""), ("world-eco.js", "", ""),
                                        ("world-route.js", "", ""), ("world-network.js", "", ""),
                                        ("world-settlement.js", "", ""), ("world-allocation.js", "", ""),
                                        ("world-trial.js", "", ""), ("world-view.js", "", ""),
                                        ("world-presets.js", "", ""), ("world-ui-core.js", "", ""),
                                        ("world-ui-town.js", "", ""), ("world-ui-network.js", "", ""),
                                        ("universe-bridge.js", "", ""), ("tour.js", "", ""), ("world-ui.js", "", "")]
                    if lab not in ("world", "life"):
                        scripts.insert(-1, ("editor-runner.js", "", ""))
                    scripts.insert(-1, ("idea-bench.js", "", ""))
                    if PageResources(text).scripts != [source for source, _, _ in scripts]:
                        raise ValueError(f"Check offline script order in {name}")
                    for source, attrs, extra in scripts:
                        src = f'<script src="{source}"{attrs}></script>'
                        code = reviewed_file(source).decode("utf-8-sig")
                        if text.count(src) != 1 or "</script" in code.lower():
                            raise ValueError(f"Check {source} in {name}")
                        text = text.replace(src, f'<script{attrs}{extra}>\n{code}</script>')
                content = text.encode()
                if name.endswith((".html", ".js", ".css")):
                    check_offline(text, name, files)
            check_private_paths(text, name)
            info = ZipInfo(name)
            info.create_system = 3
            info.external_attr = 0o100644 << 16
            archive.writestr(info, content, compress_type=ZIP_DEFLATED)
    with ZipFile(data) as archive:
        if archive.namelist() != list(files) or archive.testzip() is not None:
            raise ValueError("Archive verification failed")
    return data.getvalue()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--with-pdf", action="store_true", help="Include the matching reviewed A4 sheets")
    parser.add_argument("--student", action="store_true", help="Omit teacher notes and worked examples")
    group = parser.add_mutually_exclusive_group()
    group.add_argument("--print-only", action="store_true", help="Split the A4 handouts by language")
    group.add_argument("--knowledge-only", action="store_true", help="Export all bilingual editor templates")
    group.add_argument("--room", action="store_true", help="Separate classroom host for Node.js 24")
    group.add_argument("--room-win", type=Path, metavar="NODE_DIR",
                       help="Include a reviewed Windows node.exe and its LICENSE in the separate host")
    options = parser.parse_args()
    if (options.print_only or options.knowledge_only or options.room or options.room_win) and (options.student or options.with_pdf):
        parser.error("Separate collections cannot be combined with --student or --with-pdf")
    if options.room or options.room_win:
        payload, audience = room_bundle(options.room_win), "Room-Windows" if options.room_win else "Room"
    elif options.knowledge_only:
        payload, audience = knowledge_bundle(), "Knowledge"
    elif options.print_only:
        payload, audience = print_bundle(), "Print"
    else:
        payload = build(options.with_pdf, student=options.student)
        audience = "Student" if options.student else "Classroom"
    folder = ROOT / ".local"
    folder.mkdir(exist_ok=True)
    path = folder / f"OCC-{audience}-{VERSION}.zip"
    if folder.is_symlink() or folder.is_junction() or path.is_symlink():
        raise ValueError("Unexpected output link")
    path.write_bytes(payload)
    print(path, len(payload), "bytes", sha256(payload).hexdigest())
