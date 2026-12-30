import unittest
from io import BytesIO
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch
from zipfile import ZipFile

from tools import public_source as source


def example():
    files = dict.fromkeys(source.REQUIRED, b"Example\n")
    files["tools/package.py"] = b'VERSION = "1.2.3"\n'
    files[source.MANIFEST] = "\n".join(sorted(files)).encode()
    return files


class PublicSource(unittest.TestCase):
    def test_only_reviewed_regular_blobs_from_the_selected_revision_are_exported(self):
        expected = example()
        blobs = {**expected, "AGENTS.md": b"machine", "PROGRESS.md": b"private"}
        ids = {name: f"{n:040x}" for n, name in enumerate(blobs, 1)}
        tree = "".join(f"100644 blob {oid}\t{name}\0" for name, oid in ids.items())
        batch = b"".join(f"{ids[name]} blob {len(data)}\n".encode() + data + b"\n"
                         for name, data in sorted(expected.items()))
        replies = [b"f" * 40 + b"\n", tree.encode(), expected[source.MANIFEST], batch]
        with TemporaryDirectory() as folder, patch("subprocess.check_output", side_effect=replies) as git:
            root = Path(folder)
            with self.assertRaises(ValueError):
                source.snapshot(root, "HEAD")
            (root / ".git").mkdir()
            (root / "README.md").write_bytes(b"Uncommitted edits")
            actual = source.snapshot(root, "HEAD")
            self.assertEqual(actual, expected)
            self.assertIn("HEAD^{commit}", git.call_args_list[0].args[0])
            self.assertIn("f" * 40, git.call_args_list[1].args[0])
            self.assertEqual(git.call_args.kwargs["input"].decode().splitlines(),
                             [ids[name] for name in sorted(expected)])
        name, data = source.bundle(actual)
        self.assertEqual(name, "OCC-Source-1.2.3.zip")
        self.assertEqual(source.bundle(dict(reversed(list(actual.items())))), (name, data))
        with ZipFile(BytesIO(data)) as archive:
            self.assertFalse(archive.comment)
            self.assertEqual(archive.namelist(), sorted(expected))
            for item in archive.infolist():
                self.assertFalse(item.extra or item.comment)
                self.assertEqual(item.date_time, (1980, 1, 1, 0, 0, 0))
                self.assertEqual(archive.read(item), expected[item.filename])

    def test_gallery_exports_only_the_reviewed_image_at_each_exact_path(self):
        names = {"gallery/bay.png", "gallery/signals.png", "gallery/world.png", "gallery/lab.png",
                 "gallery/fog.gif", "gallery/fog.png"}
        self.assertEqual(set(source.GALLERY_SHA256), names)
        images = {name: (source.ROOT / name).read_bytes() for name in names}
        files = {**example(), **images}
        files[source.MANIFEST] = "\n".join(sorted(files)).encode()
        with ZipFile(BytesIO(source.bundle(files)[1])) as archive:
            for name, payload in images.items():
                self.assertEqual(archive.read(name), payload)
        image = images["gallery/signals.png"]
        for name, payload in (("gallery/fog.gif", images["gallery/fog.gif"] + b"changed"),
                              ("gallery/signals.png", image + b"changed"),
                              ("gallery/signals.png", b"replacement text"),
                              ("gallery/world.png", image), ("gallery/renamed.png", image),
                              ("gallery/Signals.png", image), ("gallery/signals.md", image)):
            with self.subTest(name=name), self.assertRaises(ValueError):
                source.validate_file(name, payload)

    def test_reject_unreviewed_files_missing_attribution_links_and_ambiguous_paths(self):
        files = example()
        with self.assertRaises(ValueError):
            source.bundle({**files, "unreviewed.md": b""})
        with self.assertRaises(ValueError):
            source.bundle({k: v for k, v in files.items() if k != "LICENSE"})
        for extra in ("AGENTS.md", "PROGRESS.md", "Readme.md", "README.md"):
            with self.subTest(extra=extra), self.assertRaises(ValueError):
                source.reviewed(files[source.MANIFEST] + b"\n" + extra.encode(), {**files, extra: b""})
        for bad in ("../bad", "/bad", "d:" + "/bad", ".git/HEAD", ".local/cache", "config/.env",
                    "aux.txt", "a//b", "a\\b", "a:b", "a.", "name\nother", "other.LnK", "files/key.pem"):
            with self.subTest(bad=bad), self.assertRaises(ValueError):
                source.parse_tree(f"100644 blob abc\t{bad}\0".encode())
        for mode in ("120000 blob", "160000 commit", "100755 blob"):
            with self.subTest(mode=mode), self.assertRaises(ValueError):
                source.parse_tree(f"{mode} abc\tREADME.md\0".encode())

    def test_content_checks_do_not_expose_matched_values_or_exempt_entire_test_files(self):
        synthetic = ["C:" + "/" + "Users/example", "file:" + "///sample", "/" + "home/example",
                     "https:" + "//user:password@example.invalid/", "ghp_" + "a" * 28,
                     "github_pat_" + "b" * 48, "sk-" + "c" * 30, "-----BEGIN " + "PRIVATE KEY-----",
                     "api_key=" + "'example-synthetic-value'", "<me" + 'ta http-equiv="refresh">',
                     'location.href=' + '"https://example.invalid"', "binary\0data", "192." + "168.0.20"]
        for text in synthetic:
            with self.subTest(kind=text[:3]), self.assertRaises(ValueError) as error:
                source.validate_text("tests/test_tools.py", text.encode())
            self.assertNotIn(text, str(error.exception))
        for name in (*source.SAMPLES, "tools/public_source.py", "tests/test_public_source.py"):
            source.validate_text(name, (source.ROOT / name).read_bytes())

    def test_local_verification_is_read_only_and_output_links_are_rejected(self):
        name, data = source.bundle(example())
        with TemporaryDirectory() as folder:
            root = Path(folder)
            with patch.object(Path, "is_symlink", return_value=True), self.assertRaises(ValueError):
                source.write_or_verify(root, name, data, False)
            source.write_or_verify(root, name, data, False)
            source.write_or_verify(root, name, data, True)
            with self.assertRaises(ValueError):
                source.write_or_verify(root, name, data + b"changed", True)
            self.assertEqual((root / ".local" / name).read_bytes(), data)


if __name__ == "__main__":
    unittest.main()
