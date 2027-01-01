import base64
import re
import unittest
from io import BytesIO
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import Mock, patch
from zipfile import ZipFile

from tools import bookshelf, package


class LocalAssets(unittest.TestCase):
    def test_teacher_room_keeps_only_the_shared_engine_and_explicit_runtime(self):
        with ZipFile(BytesIO(package.room_bundle())) as archive:
            core = set(package.CHALLENGE_SCRIPTS["channels.html"][:-1])
            core.update({"harbor-map.js", "harbor.js", "harbor-program.js", "harbor-view.js",
                         "tools/channel_room.mjs", "tools/harbor_room.mjs"})
            self.assertEqual(set(archive.namelist()), core | {"Start.cmd", "LICENSE", "CONTENT-LICENSE.txt"})
            self.assertIsNone(archive.testzip())
            for name in core:
                self.assertEqual(archive.read(name), package.reviewed_file(name))
            self.assertIn(b"--menu", archive.read("Start.cmd"))
            self.assertNotIn(b"--lan", archive.read("Start.cmd"))
        with TemporaryDirectory() as folder:
            node = Path(folder)
            (node / "node.exe").write_bytes(b"runtime")
            with self.assertRaises(FileNotFoundError):
                package.room_bundle(node)
            (node / "LICENSE").write_bytes(b"license")
            with ZipFile(BytesIO(package.room_bundle(node))) as archive:
                self.assertEqual(archive.read("runtime/LICENSE.txt"), b"license")
                self.assertEqual(archive.read("runtime/node.exe"), b"runtime")
                self.assertIn(b"runtime\\node.exe", archive.read("Start.cmd"))

    def assert_challenge_pages(self, archive):
        pages = {"expedition.html", "territory.html", "channels.html", "harbor.html", "tidal-duel.html",
                 "shipyard.html", "cargo.html", "lychee.html", "voyages.html", "oracle.html", "atlas.html", "scout.html",
                 "scout-inquiry.html"}
        self.assertEqual({name for name in archive.namelist()
                          if name.startswith(("expedition", "territory", "channel", "harbor", "tidal-",
                                              "shipyard", "oracle", "cargo", "lychee", "voyages", "atlas", "scout"))}, pages)
        self.assertFalse(any(name.startswith("tools/") for name in archive.namelist()))
        for path in pages:
            page = archive.read(path).decode()
            self.assertFalse(package.PageResources(page).resources, path)
            offset = 0
            for name in package.CHALLENGE_SCRIPTS[path]:
                script = (package.ROOT / name).read_bytes().decode("utf-8-sig")
                offset = page.index(script, offset) + len(script)

    def assert_idea_pages(self, archive):
        pages = {name for name in archive.namelist() if name.endswith(".html")}
        self.assertEqual(len(pages), 30)
        pair = ["editor-runner.js", "idea-bench.js"]
        source = [package.reviewed_file(name).decode("utf-8-sig") for name in pair]
        for name, code in zip(pair, source):
            self.assertEqual(archive.read(name).decode(), code.replace("\r\n", "\n"), name)
        provider = re.compile(r"\b(?:globalThis|window)\.occIdeaSample\s*=")
        for name in pages:
            page = archive.read(name).decode()
            refs = package.PageResources(page).scripts
            if name in ("index.html", "editor.html"):
                self.assertEqual([ref for ref in refs if ref in pair], pair, name)
                self.assertFalse(any(code in page for code in source), name)
            else:
                self.assertFalse(refs, name)
                for code in source:
                    self.assertEqual(page.count(code), 1, name)
                self.assertLess(page.index(source[0]), page.index(source[1]), name)
            self.assertTrue(provider.search(page) or any(provider.search(archive.read(ref).decode()) for ref in refs), name)

    def test_complete_editor_library_has_two_portable_copies_and_no_orphan_topics(self):
        with ZipFile(BytesIO(package.knowledge_bundle())) as archive:
            self.assertIsNone(archive.testzip())
            names = set(archive.namelist())
            self.assertTrue({"README.md", "LICENSE", "CONTENT-LICENSE.txt"} <= names)
            for lang in ("zh", "en"):
                index = archive.read(f"{lang}/README.md").decode()
                items = re.findall(r"\]\(([a-z]+/[^()]+\.md)\)", index)
                self.assertEqual(len(items), 442)
                self.assertEqual(len(set(items)), len(items))
                self.assertEqual({n[3:] for n in names if n.startswith(lang + "/")}, {*items, "README.md"})
                for item in items:
                    text = archive.read(f"{lang}/{item}").decode()
                    self.assertTrue(text.startswith("# "), item)
                    self.assertNotIn("](occ:", text)
                    self.assertIn("CC BY 4.0", text)
                    for svg in re.findall(r"data:image/svg\+xml;base64,([A-Za-z0-9+/=]+)", text):
                        drawing = base64.b64decode(svg, validate=True).decode()
                        self.assertIn(f"<metadata>OCC Geometry fieldbook {package.VERSION} ·", drawing, item)
                self.assertIn(b"data:image/svg+xml;base64,", archive.read(f"{lang}/task/7.3.md"))
                self.assertIn(b"```js", archive.read(f"{lang}/investigation/rules.md"))

    def test_printed_sheets_need_a4_and_one_correct_folio(self):
        page = Mock()
        page.get.return_value = None
        page.mediabox.width, page.mediabox.height = 595, 842
        body = f"OCC contributors · CC BY 4.0 v{package.VERSION} · ZH 01 / 12"
        page.extract_text.return_value = body
        self.assertEqual(package.check_print_page(page, 0, 1, 12), body)
        for wrong in (body + body, body.replace("ZH", "EN"), body.replace("01 /", "03 /"), body + "\ufffd"):
            page.extract_text.return_value = wrong
            with self.assertRaises(ValueError):
                package.check_print_page(page, 0, 1, 12)
        page.extract_text.return_value = body
        page.mediabox.width = 612
        with self.assertRaises(ValueError):
            package.check_print_page(page, 0, 1, 12)

    def test_index_preserves_brackets_line_numbers_and_html_safety(self):
        with TemporaryDirectory() as folder:
            root = Path(folder).resolve()
            (root / "ref [1].pdf").touch()
            index = root / "reading.md"
            index.write_text("# Logic\n\n![[ref [1].pdf|Proof <img onerror=x>]]", encoding="utf-8")
            entries = bookshelf.collect(root, index.name, [index.name])
            self.assertEqual([item["line"] for item in entries], [3, None])
            page = bookshelf.render(entries)
            self.assertIn("ref%20%5B1%5D.pdf", page)
            self.assertIn("Proof &lt;img onerror=x&gt;", page)
            self.assertNotIn("<img onerror=x>", page)

    def test_index_rejects_ambiguous_matches_and_paths_outside_the_library(self):
        with TemporaryDirectory() as folder:
            root = Path(folder).resolve()
            (root / "reading.md").write_text("[[t.pdf]]", encoding="utf-8")
            for name in ("one", "two"):
                (root / name).mkdir()
                (root / name / "t.pdf").touch()
            with self.assertRaises(ValueError):
                bookshelf.collect(root, "reading.md", [])
            for unsafe in ("../t.pdf", "C:/t.pdf", "//server/share/t.pdf", "other.txt"):
                with self.assertRaises(ValueError):
                    bookshelf.local_path(root, unsafe, ".pdf")

    def test_printed_lesson_numbers_are_independent_of_learning_paths(self):
        package.check_lesson_title("OCC 第 12 课 多维场与着色器", 0, 11)
        package.check_lesson_title("OCC Lesson 12 Multi-field & shaders", 1, 11)
        with self.assertRaises(ValueError):
            package.check_lesson_title("OCC 第 12 课 黄金比与测量", 0, 11)

    def test_classroom_bundle_is_repeatable_and_excludes_private_work(self):
        first = package.build(False)
        self.assertEqual(first, package.build(False))
        with ZipFile(BytesIO(first)) as archive:
            self.assertIn("index.html", archive.namelist())
            self.assertEqual(sum(n.endswith("-lab.html") for n in archive.namelist()), 12)
            self.assertIn("THIRD-PARTY-ANT.txt", archive.namelist())
            self.assertEqual(len(package.NOTEBOOKS), 9)
            self.assertIn("ZOME.md", archive.namelist())
            self.assertIn("MANUAL.md", archive.namelist())
            self.assertIn("evidence.js", archive.namelist())
            self.assert_challenge_pages(archive)
            self.assert_idea_pages(archive)
            for script in ("world-grid.js", "convention.js", "convention-lab.js"):
                self.assertIn(script, archive.namelist())
            for script in ("zome.js", "zome-extensions.js", "zome-guides.js", "zome-reader.js",
                           "zome-figures-a.js", "zome-figures-b.js"):
                self.assertIn(script, archive.namelist())
            for lab in (*package.NOTEBOOKS, "maze", "proof", "world"):
                page = archive.read(f"{lab}-lab.html")
                self.assertNotIn(b"<script src=", page)
                self.assertIn(b"occ-observations-1", page)
                self.assertIn(b"occ-demo", page)
                self.assertEqual(b"const occViewport=" in page, lab in ("life", "ant"))
                self.assertIn(f'<script data-lab="{lab}">'.encode(), page)
            self.assertEqual({n for n in archive.namelist() if "/" in n},
                             {f"examples/{lab}.json" for lab in package.NOTEBOOKS}
                             | {"vendor/NOTICE.txt", "vendor/editor.js", "art/moon-rule.json", "art/moon-style.json"})
            self.assertIsNone(archive.testzip())

    def test_student_bundle_contains_labs_without_the_teaching_guide_or_worked_examples(self):
        first = package.build(False, student=True)
        self.assertEqual(first, package.build(False, student=True))
        with ZipFile(BytesIO(first)) as archive:
            self.assertEqual(set(archive.namelist()), set(package.STUDENT_FILES))
            self.assertIn(b"MIT License", archive.read("LICENSE"))
            self.assertIn(b"https://creativecommons.org/licenses/by/4.0/", archive.read("CONTENT-LICENSE.txt"))
            self.assertIn(b"SIL OPEN FONT LICENSE", archive.read("vendor/NOTICE.txt").upper())
            self.assertIn(b"vendor/editor.js", archive.read("editor.html"))
            self.assertNotIn("teacher.js", archive.namelist())
            self.assert_challenge_pages(archive)
            self.assert_idea_pages(archive)
            self.assertIn(b"occ-evidence-1", archive.read("evidence.js"))
            self.assertIn(b"occ-convention-1", archive.read("convention-lab.js"))
            for script in ("world-grid.js", "convention.js", "convention-lab.js"):
                self.assertIn(script, archive.namelist())
                self.assertIn(f'src="{script}"'.encode(), archive.read("index.html"))
            self.assertFalse(any(b"occ-pilot-1" in archive.read(n) for n in archive.namelist()))
            self.assertNotIn(b"teacher.js", archive.read("index.html"))
            self.assertFalse(any(n.startswith("examples/") or n.endswith(".md") for n in archive.namelist()))
            self.assertNotIn(b"debrief:", archive.read("catalog.js"))
            for lab in (*package.NOTEBOOKS, "maze", "proof", "world"):
                self.assertIn(f'<script data-lab="{lab}" data-student>'.encode(), archive.read(f"{lab}-lab.html"))
            biosphere = archive.read("biosphere.html").decode()
            self.assertNotIn("<script src=", biosphere)
            offset = 0
            for name in ("coordinates", "rule-graph", "records", "world-grid", "world-space", "world-habitat",
                         "world-timeline", "world-paint", "world-studio", "world-publish",
                         "world-brush", "world-sweep", "world-watch", "biosphere-research", "universe-bridge", "tour", "biosphere"):
                source = (package.ROOT / f"{name}.js").read_bytes().decode("utf-8-sig")
                offset = biosphere.index(source, offset) + len(source)
            universe = archive.read("universe.html").decode()
            self.assertNotIn("<script src=", universe)
            mission = archive.read("mission.html").decode()
            self.assertNotIn("<script src=", mission)
            self.assertIn('<script data-lab="mission" data-student>', mission)
            m_offset = 0
            for name in ("maze-engine", "mission-scenes", "mission-art", "mission-ui", "mission-scale", "records"):
                source = (package.ROOT / f"{name}.js").read_bytes().decode("utf-8-sig")
                m_offset = mission.index(source, m_offset) + len(source)
            offset = 0
            for name in ("coordinates", "rule-graph", "records", "universe-space", "universe-arena", "universe-shader",
                         "universe-atlas", "universe-session", "universe-bridge", "tour",
                         "universe-atlas-ui", "universe-bridge-ui", "universe-information", "universe-parallel", "universe"):
                source = (package.ROOT / f"{name}.js").read_bytes().decode("utf-8-sig")
                offset = universe.index(source, offset) + len(source)
            for lab, scripts in {
                "maze": ("maze-engine.js", "maze-view.js", "maze-ui.js", "records.js"),
                "life": ("coordinates.js", "rule-graph.js", "life-rules.js", "records.js"),
                "world": ("coordinates.js", "rule-graph.js", "editor-runner.js", "world-grid.js", "world-wfc.js",
                          "world-flow.js", "world-eco.js", "world-route.js", "world-network.js", "world-settlement.js",
                          "world-allocation.js", "world-trial.js", "world-view.js",
                          "world-presets.js", "world-ui-core.js", "world-ui-town.js", "world-ui-network.js",
                          "universe-bridge.js", "tour.js", "world-ui.js", "records.js"),
            }.items():
                page = archive.read(f"{lab}-lab.html").decode()
                offset = 0
                for name in scripts:
                    source = (package.ROOT / name).read_bytes().decode("utf-8-sig")
                    offset = page.index(source, offset) + len(source)

    def test_distribution_rejects_network_access_and_missing_dependencies(self):
        original = package.reviewed_file
        for file, extra in [
            ("editor.html", '<img src="https://example.invalid/a.png">'),
            ("editor.html", '<link rel="stylesheet" href="missing.css">'),
            ("editor.html", '<script src="missing.js"></script>'),
            ("editor.html", '<img srcset="vendor/editor.js 1x, //example.invalid/a.png 2x">'),
            ("editor.html", '<style>body{background:url(missing.png)}</style>'),
            ("editor.js", 'fetch("https://example.invalid")'),
            ("life-rules.js", 'new WebSocket("wss://example.invalid")'),
            ("life-rules.js", 'lib.src="missing.js"'),
            ("tidal-strategy.js", 'fetch("https://example.invalid")'),
            ("vendor/editor.js", 'window.fetch("https://example.invalid")'),
            ("vendor/editor.js", 'new XMLHttpRequest()'),
            ("vendor/editor.js", 'const css="@import url(//example.invalid/style.css)"'),
        ]:
            page = {"life-rules.js": "life-lab.html", "tidal-strategy.js": "tidal-duel.html"}.get(file, file)
            files = (page, "vendor/editor.js") if page.endswith(".html") else (page,)
            payload = (b"" if file == "editor.html" else original(file)) + extra.encode()

            def changed(name, target=file, content=payload):
                return content if name == target else original(name)

            with (self.subTest(file=file, extra=extra),
                  patch.object(package, "FILES", files),
                  patch.object(package, "reviewed_file", side_effect=changed),
                  self.assertRaisesRegex(ValueError, rf"(offline file|resource in) {re.escape(page)}")):
                package.build(False)

    def test_reordered_lab_scripts_are_rejected_before_inlining(self):
        for page in ("maze-lab.html", "mission.html", "world-lab.html", "biosphere.html", "universe.html", *package.CHALLENGE_SCRIPTS):
            text = package.reviewed_file(page)
            first, second = (name.encode() for name in package.PageResources(text.decode()).scripts[:2])
            reordered = text.replace(first, b'swap.js').replace(second, first).replace(b'swap.js', second)
            with (self.subTest(page=page), patch.object(package, "FILES", (page,)),
                  patch.object(package, "reviewed_file", return_value=reordered),
                  self.assertRaisesRegex(ValueError, "offline script order")):
                package.build(False)

    def test_package_rejects_a_private_link_in_an_allowed_file(self):
        with TemporaryDirectory() as folder:
            root = Path(folder)
            (root / "index.html").write_text("file:///X:/private/read.pdf", encoding="utf-8")
            with (patch.object(package, "ROOT", root.resolve()),
                  patch.object(package, "FILES", ("index.html",)),
                  self.assertRaisesRegex(ValueError, "local filesystem reference")):
                package.build(False)
