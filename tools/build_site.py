"""Build the public landing page and student classroom in .local/site."""
from io import BytesIO
from pathlib import Path, PurePosixPath
from tempfile import TemporaryDirectory
from urllib.parse import unquote, urlsplit
from zipfile import ZipFile

from . import package, public_source

OUTPUT = package.ROOT / ".local" / "site"
LANDING = ("index.html", "style.css", "site.js", "mark.svg")
EXPERIMENT = ["classroom/world-grid.js", "classroom/convention.js", "site.js"]


class Page(package.PageResources):
    def __init__(self, text):
        self.links = []
        super().__init__(text)

    def handle_starttag(self, tag, attrs):
        if tag == "base":
            raise ValueError("Site links must work under a project subdirectory")
        if tag in ("a", "area") and (href := dict(attrs).get("href")):
            self.links.append(href)
        super().handle_starttag(tag, attrs)


def check_links(files):
    for name, data in files.items():
        if name in LANDING:
            text = data.decode("utf-8-sig")
            package.check_private_paths(text, name)
            package.check_offline(text, name, tuple(files))
        if not name.endswith(".html"):
            continue
        page = Page(data.decode("utf-8-sig"))
        if name == "index.html":
            scripts = [PurePosixPath(urlsplit(ref).path).as_posix() for ref in page.scripts]
            if [ref for ref in scripts if ref in EXPERIMENT] != EXPERIMENT:
                raise ValueError("Check the landing page experiment script order")
        for href in page.links:
            url = urlsplit(href.strip())
            if url.scheme == "https" and url.netloc:
                continue
            path = unquote(url.path)
            if path.endswith("/"):
                path += "index.html"
            target = PurePosixPath(name).parent / path
            if url.scheme or url.netloc or (path and target.as_posix() not in files):
                raise ValueError(f"Broken link in {name}: {href[:100]}")


def build() -> dict[str, bytes]:
    files = {}
    with ZipFile(BytesIO(package.build(False, student=True))) as archive:
        if archive.namelist() != list(package.STUDENT_FILES):
            raise ValueError("Unexpected student archive contents")
        for name in package.STUDENT_FILES:
            public_source.validate_name(name)
            data = archive.read(name)
            if name == "teacher.js" or name.startswith("examples/") or name.endswith(".md") or b"occ-pilot-1" in data:
                raise ValueError(f"Teacher material in {name}")
            files["classroom/" + name] = data
    for name in (*LANDING, *public_source.GALLERY_SHA256):
        public_source.validate_name(name)
        path = "site/" + name if name in LANDING else name
        data = package.reviewed_file(path)
        public_source.validate_file(path, data)
        files[name] = data
    check_links(files)
    return files


def write_site():
    files = build()
    folders = {(OUTPUT / name).parent for name in files}
    # Fail closed on stale files or links. Never clean a pre-existing directory.
    for folder in [OUTPUT.parent, *sorted(folders)]:
        if folder.is_symlink() or folder.is_junction():
            raise ValueError(f"Unexpected site output link: {folder}")
        folder.mkdir(exist_ok=True)
        if folder != OUTPUT.parent:
            for path in folder.iterdir():
                if path in folders:
                    continue
                if path.relative_to(OUTPUT).as_posix() not in files or not path.is_file() or path.is_symlink():
                    raise ValueError(f"Unexpected site output entry: {path}")
    with TemporaryDirectory(dir=OUTPUT.parent) as tmp:
        staged = Path(tmp) / "asset"
        for name, data in files.items():
            staged.write_bytes(data)
            staged.replace(OUTPUT / name)
    return len(files)


if __name__ == "__main__":
    print(f"Built {write_site()} files in .local/site/")
