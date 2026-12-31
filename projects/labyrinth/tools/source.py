# SPDX-License-Identifier: GPL-3.0-only
"""Pack a portable source tree. Resolve only the shared files the game uses."""
from pathlib import Path
from zipfile import ZipFile,ZIP_DEFLATED
import argparse
parser=argparse.ArgumentParser()
parser.add_argument('output',type=Path)
args=parser.parse_args()
root=Path(__file__).resolve().parents[1]
items=[root/item for item in [
    'package.json','package-lock.json','tsconfig.json','work.ts','index.html',
    'SOURCE_NOTICE.md','LICENSE','README.md','SOUND.md',
    'runtime/quality.ts','runtime/sound.ts','runtime/walk-keys.ts'
]]
for folder in ['LICENSES','src','public','tests','tools']:
    for p in (root/folder).rglob('*'):
        if not p.is_file() or '__pycache__' in p.parts or p.suffix in ('.pyc','.log') or p.name.startswith('.'): continue
        if p.is_symlink(): assert p.relative_to(root).as_posix()=='tests/support/mixer.mjs'
        assert p.suffix not in ('.dat','.f32le','.part')
        items.append(p)
assert root/'public/labyrinth.mp4' in items
args.output.parent.mkdir(parents=True,exist_ok=True)
with ZipFile(args.output,'w',compression=ZIP_DEFLATED,compresslevel=6) as bundle:
    for p in sorted(items):
        bundle.write(p,'labyrinth/'+p.relative_to(root).as_posix())
with ZipFile(args.output) as bundle:
    assert bundle.testzip() is None
    assert not any('node_modules' in x or '/dist/' in x for x in bundle.namelist())
print(args.output,len(items),'files',args.output.stat().st_size,'bytes')
