"""Fetch the original, credited inputs outside public/, or verify a local cache.

The 3D work already ships its compressed meshes. This is only needed to
repeat the original reductions and texture conversions.
"""

import argparse
import json
from hashlib import sha256
from pathlib import Path

import requests


def matches(path, record):
    if not path.is_file() or path.stat().st_size != record["bytes"]:
        return False
    digest = sha256()
    with path.open("rb") as handle:
        for block in iter(lambda: handle.read(1 << 20), b""):
            digest.update(block)
    return digest.hexdigest() == record["sha256"]


def fetch(dest, verify):
    files = json.loads(Path(__file__).with_name("sources.json").read_text())
    for name, record in files.items():
        target = dest / name
        if matches(target, record):
            continue
        if verify:
            raise SystemExit("Missing or different input: " + name)
        if target.exists():
            raise SystemExit("Refusing to replace a different input: " + name)
        target.parent.mkdir(parents=True, exist_ok=True)
        tmp = target.with_suffix(target.suffix + ".part")
        print(name, flush=True)
        with requests.get(record["url"], stream=True, timeout=(20, 150)) as response:
            response.raise_for_status()
            with tmp.open("wb") as file:
                for block in response.iter_content(1 << 18):
                    file.write(block)
        if not matches(tmp, record):
            raise SystemExit("The source has changed: " + name)
        tmp.replace(target)
    print("Verified", len(files), "original files")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("cache", type=Path)
    parser.add_argument("--verify", action="store_true", help="Check local files without downloading")
    args = parser.parse_args()
    fetch(args.cache.resolve(), args.verify)
