"""Read-only SHA-256, coverage and Git attribute verification from the repository root."""
from hashlib import sha256
from pathlib import Path
import re
import subprocess

MANIFEST = "evidence/checksums.sha256"


def git(*args, data=None):
    return subprocess.run(["git", "--no-optional-locks", *args], input=data,
                          stdout=subprocess.PIPE, check=True).stdout


def verify():
    names = git("ls-files", "--cached", "--others", "--exclude-standard", "-z")
    paths = names.decode().split("\0")[:-1]
    if MANIFEST not in paths or len(set(paths)) != len(paths):
        raise ValueError("Missing manifest or duplicate Git paths")
    entries = {}
    raw = Path(MANIFEST).read_bytes()
    for line in raw.decode().splitlines():
        match = re.fullmatch(r"([a-f0-9]{64})  (.+)", line)
        if not match or match[2] in entries:
            raise ValueError("Malformed or duplicate digest")
        entries[match[2]] = match[1]
    if set(paths) - {MANIFEST} != set(entries):
        raise ValueError("Manifest coverage differs from Git files")

    # Resolve effective attributes for untracked as well as tracked files.
    attrs = git("check-attr", "-z", "--stdin", "text", "eol", "binary", data=names).decode().split("\0")[:-1]
    table = {(name, key): value for name, key, value in zip(attrs[::3], attrs[1::3], attrs[2::3])}
    bad_hash, bad_eol, bad_attr = [], [], []
    media = 0
    for name in paths:
        file = Path(name)
        if (re.search(r"(^|/)(work|\.env[^/]*|\.ssh|\.aws|\.npmrc|AGENTS\.md|HANDOFF\.md)(/|$)", name, re.I)
                or file.is_symlink() or not file.resolve().is_relative_to(Path.cwd().resolve())):
            raise ValueError("Unsafe candidate path")
        content = file.read_bytes()
        if name != MANIFEST and sha256(content).hexdigest() != entries[name]:
            bad_hash.append(name)
        if file.suffix.lower() in (".png", ".mp4"):
            media += 1
            if table[name, "binary"] != "set" or table[name, "text"] != "unset":
                bad_attr.append(name)
        else:
            if "\r" in content.decode("utf-8"):
                bad_eol.append(name)
            if table[name, "text"] != "set" or table[name, "eol"] != "lf":
                bad_attr.append(name)

    print("Git candidates", len(paths), "entries", len(entries), "coverageDiff 0")
    print("matches", len(entries)-len(bad_hash), "mismatches", len(bad_hash), bad_hash)
    print("LF violations", len(bad_eol), "binary files", media, "attribute errors", len(bad_attr))
    print("manifest SHA-256", sha256(raw).hexdigest())
    return int(bool(bad_hash or bad_eol or bad_attr))


if __name__ == "__main__":
    raise SystemExit(verify())
