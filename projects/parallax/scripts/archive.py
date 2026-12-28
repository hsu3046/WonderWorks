# SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
"""Bundle the implementation with its offline assets and the one shared source file."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import sys

root = Path(__file__).resolve().parent.parent
dest = Path(sys.argv[1]) if len(sys.argv) > 1 else root / 'offline'
dest.mkdir(exist_ok=True, parents=True)
roots = ['docs', 'src', 'scripts', 'public']
files = [p for d in roots for p in sorted((root / d).rglob('*'))
         if p.is_file() and '__pycache__' not in p.parts and not p.name.startswith('.')]
files.extend(root / n for n in ['LICENSE', 'README.md', 'SOURCE_NOTICE.md', 'index.html', 'work.ts',
                                'package.json', 'package-lock.json', 'tsconfig.json', 'runtime/quality.ts'])
files.extend(sorted(root.glob('*-LICENSE.txt')))
with ZipFile(dest / 'Parallax-source.zip', 'w', ZIP_DEFLATED) as archive:
    for p in files:
        archive.write(p, 'parallax/' + p.relative_to(root).as_posix())
print(f'{len(files)} files')
