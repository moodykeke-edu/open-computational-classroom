"""Stage reviewed OCC changes between independent histories. Dry run by default."""
import argparse
import subprocess
from pathlib import Path

if __package__:
    from . import public_source as source
else:
    import public_source as source


def plan(base, internal, public, incoming):
    def changed(tree):
        return {p for p in base.keys() | tree.keys() if base.get(p) != tree.get(p)}

    local, upstream = changed(internal), changed(public)
    conflicts = {p for p in local & upstream if internal.get(p) != public.get(p)}
    if conflicts:
        raise ValueError("Review concurrent edits: " + ", ".join(sorted(conflicts)))
    if not incoming and upstream - local:
        raise ValueError("Import public changes first: " + ", ".join(sorted(upstream - local)))
    return sorted(upstream - local if incoming else local - upstream)


def git(root, *args, data=None):
    return subprocess.check_output(["git", "--no-replace-objects", "-C", str(root), *args], input=data)


def sync(internal, public, local_base, public_base, incoming, apply):
    upstream = "refs/remotes/origin/main"
    git(public, "fetch", "origin", "refs/heads/main:" + upstream)
    local_tip = git(internal, "rev-parse", "HEAD").decode().strip()
    public_tip = git(public, "rev-parse", upstream).decode().strip()
    for root, base, tip in [(internal, local_base, local_tip), (public, public_base, public_tip)]:
        if not base.isalnum() or len(base) < 7:
            raise ValueError("Supply commit IDs")
        git(root, "merge-base", "--is-ancestor", base, tip)
        if git(root, "status", "--porcelain"):
            raise ValueError("Commit or set aside working changes first")
    base = source.snapshot(internal, local_base)
    if base != source.snapshot(public, public_base):
        raise ValueError("Base snapshots differ")
    local = source.snapshot(internal, local_tip)
    remote = source.snapshot(public, public_tip)
    paths = plan(base, local, remote, incoming)
    print("Internal", local_tip, "Public", public_tip)
    if not paths:
        print("No changes in this direction")
        return
    src, dst, start, end, files = ((public, internal, public_base, public_tip, remote) if incoming
                                   else (internal, public, local_base, local_tip, local))
    branch = git(dst, "branch", "--show-current").strip()
    if branch in (b"", b"main", b"master"):
        raise ValueError("Use a topic branch")
    if not incoming and git(public, "rev-parse", "HEAD").decode().strip() != public_tip:
        raise ValueError("Start a fresh branch at origin/main")
    source.bundle(files)
    print(*paths, sep="\n")
    patch = git(src, "diff", "--no-ext-diff", "--no-textconv", "--no-renames", "--binary",
                "--src-prefix=a/", "--dst-prefix=b/", start, end, "--", *paths)
    git(dst, "apply", "--index", "--check", "-", data=patch)
    if apply:
        git(dst, "apply", "--index", "-", data=patch)
        print("Staged. Review the cached diff before committing.")
    else:
        print("Dry run. Use --apply to stage.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("direction", choices=["import", "export"])
    parser.add_argument("public", type=Path)
    parser.add_argument("internal_base")
    parser.add_argument("public_base")
    parser.add_argument("--apply", action="store_true")
    args = parser.parse_args()
    sync(source.ROOT, args.public.resolve(), args.internal_base, args.public_base,
         args.direction == "import", args.apply)
