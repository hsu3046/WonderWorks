# SPDX-License-Identifier: GPL-3.0-only
"""Package this work and the precise subset of the collection needed to rebuild it."""
import argparse
import hashlib
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

work = Path(__file__).resolve().parents[1]
repo = work.parents[1]
main = Path('Where-Water-Sleeps')
ap = argparse.ArgumentParser(description=__doc__)
ap.add_argument('output', type=Path)
ap.add_argument('--originals', type=Path, help='Optionally include CC0 downloads for offline re-authoring')
args = ap.parse_args()
args.output.parent.mkdir(parents=True,exist_ok=True)
with ZipFile(args.output, 'w', compression=ZIP_DEFLATED, compresslevel=6) as archive:
    def put(path, name=None):
        path=Path(path)
        archive.write(path,main/(name or path.relative_to(repo)))
    for d in ['public','src','tests','scripts']:
        for item in sorted((work/d).rglob('*')):
            if item.is_file() and '__pycache__' not in item.parts and item.suffix!='.pyc':
                put(item)
    for name in ['LICENSE','README.md','SOURCE_NOTICE.md','index.html','work.ts',
                 'tsconfig.json','package.json','package-lock.json','vite.config.mjs']:
        put(work/name)
    # Replace the development symlink with real files, including the Web Audio
    # layers imported by nature.ts. No dependency directory is copied.
    for name in ['quality','walk-keys','sound','nature']:
        put(work/'runtime'/(name+'.ts'))
    project=repo/'projects'
    put(project/'shared/tests/mixer.mjs')
    for name in ['aquarium','moonlit-river','fog-mountain']:
        put(project/name/'SOURCE_NOTICE.md')
    for name in ['fog-mountain/public/assets/rocks.glb','moonlit-river/public/assets/rocks.glb',
                 'moonlit-river/public/assets/river_small_rocks-colour.webp',
                 'moonlit-river/public/assets/river_small_rocks-normal.webp',
                 'moonlit-river/public/assets/leaves.webp','aquarium/public/fish/kawamutsu_lo.glb',
                 'aquarium/public/fish/dojou_lo.glb','aquarium/public/objects/vallis.glb',
                 'aquarium/vendor/fish/LICENSE.txt','aquarium/vendor/objects/LICENSE.txt',
                 'chromatography/public/fonts/GowunBatang-Regular.ttf',
                 'chromatography/public/fonts/OFL-GowunBatang.txt']:
        put(project/name)
    if args.originals:
        for row in (work/'scripts/originals.sha256').read_text().splitlines():
            digest,name=row.split()
            path=args.originals/name
            if hashlib.sha256(path.read_bytes()).hexdigest()!=digest:
                raise RuntimeError('Unexpected file '+name)
            put(path,Path('originals')/name)
    archive.writestr(str(main/'README.md'),
        '# 물이 잠든 곳 · Where Water Sleeps\n\n'
        'Node 24에서 다음 명령으로 로컬 탐험을 시작합니다.\n\n'
        '~~~sh\ncd projects/karst\nnpm ci\nnpm run dev\n~~~\n\n'
        '[조작법과 제작 방법](projects/karst/README.md) · [원본 출처](projects/karst/SOURCE_NOTICE.md) · '
        '[GNU GPL v3](projects/karst/LICENSE)\n')
with ZipFile(args.output) as archive:
    if archive.testzip():
        raise RuntimeError('Archive damaged')
    print(f'{len(archive.namelist())} files, {args.output.stat().st_size/1048576:.2f} MiB')
