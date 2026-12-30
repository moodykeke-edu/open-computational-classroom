import unittest
from io import BytesIO
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch
from zipfile import ZipFile

from tools import build_site as site
from tools import package, public_source


class Site(unittest.TestCase):
    def test_site_contains_only_landing_gallery_and_exact_student_payload(self):
        files = site.build()
        landing = {"index.html", "style.css", "site.js", "mark.svg"}
        gallery = set(public_source.GALLERY_SHA256)
        with ZipFile(BytesIO(package.build(False, student=True))) as archive:
            self.assertEqual(set(files), landing | gallery | {"classroom/" + n for n in archive.namelist()})
            for name in archive.namelist():
                self.assertEqual(files["classroom/" + name], archive.read(name))
        for name in landing | gallery:
            path = package.ROOT / ("site/" + name if name in landing else name)
            self.assertEqual(files[name], path.read_bytes())
        self.assertNotIn("classroom/teacher.js", files)
        self.assertFalse(any(n.startswith("classroom/examples/") or n.endswith(".md") for n in files))
        self.assertFalse(any(b"occ-pilot-1" in data for data in files.values()))
        self.assertNotIn(b"teacher.js", files["classroom/index.html"])
        self.assertNotIn(b"debrief:", files["classroom/catalog.js"])
        home = site.Page(files["index.html"].decode())
        self.assertTrue({"style.css", "mark.svg"} <= set(home.resources))
        self.assertTrue(any(link.startswith("classroom/") for link in home.links))
        self.assertIn("classroom/expedition.html", home.links)
        self.assertIn(b'data-en="Challenges"', files["index.html"])
        for game in ("territory.html", "channels.html", "harbor.html", "tidal-duel.html",
                     "shipyard.html", "cargo.html", "oracle.html"):
            self.assertIn(f"classroom/{game}", files)

    def test_reject_wrong_archive_and_broken_local_navigation(self):
        with patch.object(package, "build", return_value=package.build(False)):
            with self.assertRaisesRegex(ValueError, "student archive"):
                site.build()
        for href in ("missing.html?lang=en#lesson", "/index.html", "../teacher.js"):
            with self.subTest(href=href), self.assertRaisesRegex(ValueError, "Broken link"):
                site.check_links({"classroom/index.html": f'<a href="{href}">Go</a>'.encode()})

    def test_home_reuses_classroom_model_after_its_grid_dependency(self):
        def home(scripts):
            tags = "".join(f'<script src="{name}"></script>' for name in scripts)
            return {**dict.fromkeys(scripts, b""), "index.html": tags.encode()}

        files = ["classroom/world-grid.js", "classroom/convention.js", "classroom/evidence.js", "site.js"]
        site.check_links(home(files))
        for scripts in (files[1:], files[::-1]):
            with self.assertRaisesRegex(ValueError, "script order"):
                site.check_links(home(scripts))
        for extra in (b'<img src="gallery/missing.png">', b'<link rel="stylesheet" href="missing.css">'):
            incomplete = home(files)
            incomplete["index.html"] += extra
            with self.assertRaisesRegex(ValueError, "Missing or external resource"):
                site.check_links(incomplete)

    def test_repeat_build_refuses_stale_files_and_linked_destinations(self):
        with TemporaryDirectory() as tmp, patch.object(site, "OUTPUT", Path(tmp) / ".local" / "site"):
            files = site.build()
            with patch.object(site, "build", return_value=files):
                site.write_site()
                site.write_site()
                actual = {p.relative_to(site.OUTPUT).as_posix(): p.read_bytes()
                          for p in site.OUTPUT.rglob("*") if p.is_file()}
                self.assertEqual(actual, files)
                with patch.object(Path, "is_symlink", return_value=True), self.assertRaisesRegex(ValueError, "link"):
                    site.write_site()
                stale = site.OUTPUT / "classroom" / "teacher.js"
                stale.write_bytes(b"unrelated")
                with self.assertRaisesRegex(ValueError, "Unexpected site output"):
                    site.write_site()
                self.assertEqual(stale.read_bytes(), b"unrelated")
