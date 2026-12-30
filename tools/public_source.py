"""Check or export a public OCC source snapshot from committed Git blobs."""
import argparse
import re
import subprocess
from collections.abc import Mapping
from hashlib import sha256
from io import BytesIO
from pathlib import Path
from tempfile import NamedTemporaryFile
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parents[1]
MANIFEST = "tools/public-files.txt"
LOCAL = {"AGENTS.md", "PROGRESS.md"}
REQUIRED = {MANIFEST, "LICENSE", "CONTENT-LICENSE.txt", "THIRD-PARTY-ANT.txt", "THIRD-PARTY-LIFE.txt",
            "vendor/NOTICE.txt", "vendor/OFL.txt", "tools/package.py", "README.md", "package-lock.json"}
GALLERY_SHA256 = {
    "gallery/fog.gif": "ef6704aa61d3187be6a40eb26078497bf68f81dea1f29bedb4bed843ad2b7f90",
    "gallery/fog.png": "efd855237a9ba6cee5d432f12acc0d5aaeaab10aef365ccafd7cff907519c471",
    "gallery/bay.png": "31cfd6bf9d04c2905929804d644d6d089473e56ef96bea6700a4aea657658c23",
    "gallery/signals.png": "ef30075edfdb4b085d2185659b28cb603cd3437550a020f0930b200660320e92",
    "gallery/world.png": "c306c6f9458369a7d515b066297e75cd3eafd77adfc0867c1b3904a9d4a35996",
    "gallery/lab.png": "23021e6b7d18d50301f44e6fce018be63daf92b41a4fa6a4d9916b4a9f9e892f",
}

# Existing negative tests use these exact synthetic literals. Scan the rest of each file normally.
URI = "file:" + "///"
SAMPLES = {
    "tests/catalog.test.mjs": ("'E:" + r"\\course'", "'" + URI + "notes'"),
    "tests/editor-engine.test.mjs": ("'" + URI + "example.txt'", "'" + URI + "photo.png'",
                                     "'https:" + "//name:pass@example.org/'"),
    "tests/test_tools.py": ('"C:' + '/t.pdf"', '"' + URI + 'X:' + '/private/read.pdf"'),
    "tools/package.py": ('r"' + URI + '|',),
}
CHECKS = {
    "local path": re.compile(
        r"""(?<![^\s"\x60'(<>;=])(?:[a-z]:[\\/]|~[\\/]|/(?:users|home|root|media|mnt|volumes)/"""
        r"""|file:[\\/]{2,}|\\\\[\w.-]+\\[\w.-]+|%USERPROFILE%[\\/])""", re.I),
    "private address": re.compile(
        r"\b(?:10\.\d{1,3}|127\.\d{1,3}|192\.168|172\.(?:1[6-9]|2\d|3[01]))\.\d{1,3}\.\d{1,3}\b"
        r"|https?://(?:localhost\b|\[::1\])", re.I),
    "credential": re.compile(
        r"""-----BEGIN (?:[A-Z0-9 ]+ )?PRIVATE KEY-----|(?:https?|ssh|ftp)://[^/\s"'<>():]+:[^/\s"'<>]+@"""
        r"""|\b(?:gh[porus]_|github_pat_|sk-|bearer\s+)[a-z0-9_-]{20,}|\bAKIA[A-Z0-9]{16}\b"""
        r"""|\b(?:api[_-]?key|(?:access|auth)[_-]?token|token|password|secret)\b["']?\s*[:=]\s*["'][-\w./+=]{8,}""", re.I),
    "external redirect": re.compile(
        r"""<meta\b[^>]*http-equiv\s*=\s*["']?refresh\b"""
        r"""|\blocation(?:\.href\s*=|\.(?:assign|replace)\s*\(|\s*=)\s*["'\x60](?:https?:)?//""", re.I),
}


def validate_name(name: str) -> None:
    if name.lower().endswith((".key", ".pem", ".p12", ".pfx", ".lnk", ".url", ".kdbx")):
        raise ValueError("Unsafe archive file type")
    for part in name.split("/"):
        if (not re.fullmatch(r"[A-Za-z0-9_.-]+", part) or part.endswith(".")
                or (part.startswith(".") and part not in {".github", ".gitignore"})
                or re.fullmatch(r"con|prn|aux|nul|(?:com|lpt)[1-9]", part.split(".")[0], re.I)):
            raise ValueError("Unsafe archive path")


def validate_text(name: str, payload: bytes) -> None:
    text = payload.decode("utf-8-sig")
    if "\0" in text:
        raise ValueError(f"Unexpected binary content in {name}")
    for sample in SAMPLES.get(name, ()):
        text = text.replace(sample, "")
    for label, pattern in CHECKS.items():
        match = pattern.search(text)
        if match:
            line = text.count("\n", 0, match.start()) + 1
            raise ValueError(f"Review {label} in {name} near line {line}")


def validate_file(name: str, payload: bytes) -> None:
    if name.lower().endswith((".png", ".gif")):
        signature = b"GIF89a" if name.endswith(".gif") else b"\x89PNG\r\n\x1a\n"
        if not payload.startswith(signature) or GALLERY_SHA256.get(name) != sha256(payload).hexdigest():
            raise ValueError(f"Unreviewed screenshot in {name}")
    else:
        validate_text(name, payload)


def parse_tree(tree: bytes) -> dict[str, str]:
    index = {}
    for row in tree.removesuffix(b"\0").split(b"\0"):
        meta, raw = row.split(b"\t", 1)
        mode, kind, oid = meta.decode("ascii").split()
        name = raw.decode()
        validate_name(name)
        if mode != "100644" or kind != "blob":
            raise ValueError("Expected only regular, non-executable files in the source tree")
        if name not in LOCAL:
            index[name] = oid
    return index


def reviewed(manifest: bytes, index: Mapping[str, object]) -> list[str]:
    names = manifest.decode("utf-8").splitlines()
    for name in names:
        validate_name(name)
    paths = set(names)
    if len({name.casefold() for name in names}) != len(names) or not REQUIRED <= paths or LOCAL & paths:
        raise ValueError("Duplicate, private or missing required entry in public source list")
    extra, missing = set(index) - paths, paths - set(index)
    if extra or missing:
        raise ValueError(f"Review {MANIFEST} before export ({len(extra)} unreviewed, {len(missing)} missing)")
    return sorted(names)


def snapshot(root: Path, revision: str) -> dict[str, bytes]:
    if not (root / ".git").exists():
        raise ValueError("Source export needs a Git checkout at the project root")

    def git(*args, data=None):
        return subprocess.check_output(["git", "--no-replace-objects", "-C", str(root), *args], input=data)

    commit = git("rev-parse", "--verify", "--end-of-options", revision + "^{commit}").decode().strip()
    index = parse_tree(git("ls-tree", "-rz", "--full-tree", commit))
    if MANIFEST not in index:
        raise ValueError(f"Commit {MANIFEST} before export")
    names = reviewed(git("cat-file", "blob", index[MANIFEST]), index)
    request = "".join(index[name] + "\n" for name in names).encode()
    stream = BytesIO(git("cat-file", "--batch", data=request))
    files = {}
    for name in names:
        oid, kind, size = stream.readline().decode().split()
        payload = stream.read(int(size))
        if oid != index[name] or kind != "blob" or len(payload) != int(size) or stream.read(1) != b"\n":
            raise ValueError(f"Unexpected object for {name}")
        files[name] = payload
    return files


def bundle(files: dict[str, bytes]) -> tuple[str, bytes]:
    names = reviewed(files[MANIFEST], files)
    edition = re.search(rb'^VERSION = "(\d+\.\d+\.\d+)"\r?$', files["tools/package.py"], re.M)
    if not edition:
        raise ValueError("Missing OCC edition in committed tools/package.py")
    out = BytesIO()
    with ZipFile(out, "w") as archive:
        for name in names:
            data = files[name]
            validate_file(name, data)
            info = ZipInfo(name)
            info.create_system = 3
            info.external_attr = 0o100644 << 16
            archive.writestr(info, data, compress_type=ZIP_DEFLATED)
    with ZipFile(out) as archive:
        if archive.namelist() != names or archive.testzip() is not None:
            raise ValueError("Source archive verification failed")
    return f"OCC-Source-{edition[1].decode()}.zip", out.getvalue()


def write_or_verify(root: Path, name: str, payload: bytes, verify: bool) -> None:
    if not re.fullmatch(r"OCC-Source-\d+\.\d+\.\d+\.zip", name):
        raise ValueError("Unexpected output name")
    folder = root / ".local"
    path = folder / name
    if folder.is_symlink() or folder.is_junction() or path.is_symlink() or path.is_junction():
        raise ValueError("Unexpected output link")
    if not verify:
        folder.mkdir(exist_ok=True)
        with NamedTemporaryFile(dir=folder, delete_on_close=False) as tmp:
            tmp.write(payload)
            tmp.close()
            Path(tmp.name).replace(path)
    if path.read_bytes() != payload:
        raise ValueError("Source ZIP differs from the selected revision")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--rev", default="HEAD", help="Committed revision to inspect")
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--check", action="store_true", help="Check in memory only")
    mode.add_argument("--verify", action="store_true", help="Verify the existing local ZIP")
    args = parser.parse_args()
    files = snapshot(ROOT, args.rev)
    name, data = bundle(files)
    if not args.check:
        write_or_verify(ROOT, name, data, args.verify)
    print(name, len(files), "files", len(data), "bytes", sha256(data).hexdigest())


if __name__ == "__main__":
    main()
