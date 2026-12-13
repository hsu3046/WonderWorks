"""Cache original, public reference material. Only publish files with matching hashes."""
# SPDX-License-Identifier: GPL-3.0-only
from pathlib import Path
import hashlib
import json
import os
import subprocess
import sys
import tempfile

root = Path(sys.argv[1]).resolve()
entries = json.loads(Path(__file__).with_name("sources.json").read_text())
for entry in entries:
    path = (root / entry['file']).resolve()
    if root not in path.parents:
        raise ValueError(path)
    path.parent.mkdir(exist_ok=True, parents=True)

    def check(p):
        if hashlib.sha256(p.read_bytes()).hexdigest() != entry['sha256']:
            raise ValueError(f'{p} differs from the documented version. Check the source before proceeding.')

    if path.exists():
        check(path)
    else:
        with tempfile.NamedTemporaryFile(dir=path.parent) as temp:
            subprocess.run(['curl', '-fSL', '--proto', '=https', '--proto-redir', '=https',
                            '--max-time', '180', '--output', temp.name, entry['url']], check=True)
            check(Path(temp.name))
            os.link(temp.name, path)
print(f"Verified {len(entries)} original files")
