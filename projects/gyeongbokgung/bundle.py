"""Assemble a self-contained viewer, research notes and editable source bundle."""
# SPDX-License-Identifier: GPL-3.0-only
import html
import os
import re
import shutil
import subprocess
import sys
import zipfile
from pathlib import Path

src = Path(__file__).resolve().parent
root = Path(sys.argv[1]).resolve()
dest = root/'release'
plates = dest/'plates'
plates.mkdir(parents=True,exist_ok=True)
materials = {
    'canopy.jpg':'research/canopy.jpg','brackets.jpg':'research/brackets.jpg','interior.jpg':'research/interior.jpg','city.png':'research/Gyeongbokgung_(1886).png','court.jpg':'research/court.jpg',
    'tigers.jpg':'inputs/49596.jpg','cranes.jpg':'inputs/49599.jpg','hall.jpg':'research/hall.jpg',
    'screen.jpg':'inputs/screen.jpg','inside.jpg':'research/5675.jpg','ceiling.jpg':'research/ceiling.jpg',
    'lowell.jpg':'research/Gyeonghoeru_1884.jpg','columns.jpg':'research/5721.jpg',
    'pavilion.jpg':'research/5718.jpg','overview.jpg':'research/5717.jpg'
}
def copy(a,b):
    if b.exists():
        import filecmp
        if filecmp.cmp(a,b,shallow=False):return
        raise FileExistsError(b)
    shutil.copy2(a,b)

def viewer_index(folder, asset_root):
    # The working tree, the release and its source subdirectory share one viewer.
    template = (src/'index.html').read_text(encoding='utf-8')
    content, count = re.subn(r'^<base href="[^"]+">$', f'<base href="{asset_root}">',
                             template, flags=re.MULTILINE)
    if count != 1:
        raise ValueError('Expected one viewer asset root in index.html')
    target = folder/'index.html'
    if target.exists():
        if target.read_text(encoding='utf-8') == content:
            return
        raise FileExistsError(target)
    with target.open('x', encoding='utf-8') as out:
        out.write(content)

def page(article):
    # Restricted local document format. Escape the text first, only allow HTTPS links.
    def links(line):
        return re.sub(r'\[([^\]]+)\]\((https://[^)\s]+)\)',r'<a rel="noopener" href="\2">\1</a>',html.escape(line))
    out=['''<!doctype html><html lang="en"><meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <title>A Day at Gyeongbokgung (경복궁) · Sources</title>
    <style>
    *{box-sizing:border-box}body{color:#292822;background:#f5f1e7;margin:0;font:17px/1.88 "Apple SD Gothic Neo","Malgun Gothic",sans-serif;word-break:keep-all;overflow-wrap:anywhere}
    main{max-width:780px;margin:auto;padding:5vmin 5vw 10vh;box-sizing:content-box}
    header,footer{display:flex;flex-wrap:wrap;justify-content:space-between;border-bottom:1px solid #958871;gap:1em;padding-bottom:.7em;font-size:14px}
    footer{margin-top:3em}a{color:#8e321d;text-underline-offset:.25em;text-decoration-thickness:1px}
    h1,h2{font:normal clamp(30px,6vw,55px)/1.34 AppleMyungjo,Batang,serif;letter-spacing:-.05em;margin:.82em 0 .45em}
    h2{font-size:clamp(23px,4vw,33px);margin-top:2.08em}
    p{margin:1em 0}.note{border-left:2px solid #b9a385;padding-left:1.2em;font-size:.945em}
    figure{margin:1.7em 0;display:grid;gap:10px;grid-template-columns:1fr 1fr;align-items:center;background:#ebe5d8;padding:12px}
    figure a:only-of-type{grid-column:span 2}img{width:100%;display:block;max-height:445px;object-fit:contain}
    figcaption{grid-column:span 2;color:#665e50;font-size:13px;line-height:1.55}
    @media(max-width:500px){body{font-size:16px}figure a{grid-column:span 2}}
    </style><main><header><a href="index.html">← Film</a><span>Joseon (조선) · c. 1889</span></header>''']
    photos={
        '00':['city.png','Ogawa Kazumasa · Gyeongbokgung (경복궁), 1886'],
        '06':['court.jpg','hall.jpg','Government-General of Chōsen · Court and hall plans, 1930'],
        '25':['inside.jpg','interior.jpg','brackets.jpg','canopy.jpg','ceiling.jpg','screen.jpg','Royal Palaces and Tombs Center, KOGL Type 1 · Interior, brackets and the two ceilings, 1930 · Screen via Gongu Madang (공유마당)'],
        '37':['lowell.jpg','Percival Lowell · Gyeonghoeru (경회루), 1884'],
        '55':['overview.jpg','Royal Palaces and Tombs Center · KOGL Type 1']
    }
    for line in article.splitlines():
        if line.startswith('# '):out.append('<h1>'+links(line[2:])+'</h1>')
        elif line.startswith('## '):
            anchor=' id="music"' if line.startswith('## Music') else ''
            out.append(f'<h2{anchor}>'+links(line[3:])+'</h2>')
            group=photos.get(line[3:5])
            if group:
                out.append('<figure>')
                for photo in group[:-1]:
                    out.append(f'<a href="plates/{photo}"><img loading="lazy" src="plates/{photo}" alt="{group[-1]}"></a>')
                out.append('<figcaption>'+group[-1]+'</figcaption></figure>')
        elif line.startswith('- '):out.append('<p class="note">'+links(line[2:])+'</p>')
        elif line:out.append('<p>'+links(line)+'</p>')
    out.append('<h2 id="stills">Image gallery</h2><p>Select an image to open it at full size.</p>')
    for number,title in [(27,'Bugaksan (북악산)'),(655,'The throne hall'),(747,'Painted canopy'),(841,'Ceiling dragons'),(942,'East bridge'),(1190,'Gyeonghoeru (경회루)'),(1413,'Inwangsan (인왕산)')]:
        url=f'stills/{number:04d}.jpg'
        out.append(f'<figure><a href="{url}"><img loading="lazy" src="{url}" alt="{title}"></a><figcaption>{title} · <a href="{url}" download>Save image ↓</a></figcaption></figure>')
    out.append('<footer><a href="index.html">Return to film</a><a href="SOURCE_NOTICE.md">Music and image credits</a></footer></main></html>')
    return '\n'.join(out)

reference=src/'REFERENCE.md'
if not reference.is_file():reference=src.parents[1]/'docs'/'gyeongbokgung'/'REFERENCE.md'
viewer_index(dest, './')
for name in ['SOURCE_NOTICE.md','LICENSE']:
    copy(src/name,dest/name)
copy(reference,dest/reference.name)
for script in ['chapters.js','viewer.js']:
    if not (dest/script).exists():raise FileNotFoundError(f'Missing compiled viewer file {script}')
for name,rel in materials.items():copy(root/rel,plates/name)
if not (dest/'research.html').exists():
    (dest/'research.html').write_text(page(reference.read_text(encoding='utf-8')), encoding='utf-8')
frames=root/('proof' if '--proof' in sys.argv else 'frames')
# Size the sidebar for its actual display. Retain the originals for the
# magnifier and research page, where resolution matters.
def preview_image(source, path, size):
    if path.is_file():return
    subprocess.run(['ffmpeg','-v','error','-n','-i',source,
                    '-vf',f'scale={size}:force_original_aspect_ratio=decrease:force_divisible_by=2',
                    '-q:v','3',path],check=True)

small=plates/'small'
small.mkdir(exist_ok=True)
for name in ('city.png','court.jpg','tigers.jpg','hall.jpg','canopy.jpg','ceiling.jpg',
             'lowell.jpg','columns.jpg','pavilion.jpg','overview.jpg'):
    preview_image(plates/name,small/(Path(name).stem+'.jpg'),'800:540')
preview_image(dest/'stills'/'0027.jpg',plates/'cover.jpg','1440:810')
for i,num in enumerate([27,167,393,550,655,840,942,1095,1190,1390],1):
    thumb=plates/f'{i:02d}.jpg'
    if not thumb.exists():
        subprocess.run(['ffmpeg','-n','-v','error','-i',frames/f'f{num|1 if "--proof" in sys.argv else num:04d}.jpg',
                        '-vf','scale=400:-2','-q:v','3',thumb],check=True)
if '--viewer' in sys.argv:sys.exit()
for number in (27,655,747,841,942,1190,1413):
    if not (dest/'stills'/f'{number:04d}.jpg').is_file():raise FileNotFoundError(f'Still {number}')
copy(root/'Gyeongbokgung.blend',dest/'Gyeongbokgung.blend')
copy(root/'Courtyard.wav',dest/'Courtyard.wav')
copy(root/'Soundtrack.wav',dest/'Soundtrack.wav')
assert (dest/'Gyeongbokgung.mp4').is_file()
code=dest/'source'
code.mkdir(exist_ok=True)
viewer_index(code, '../')
for name in [*src.glob('*.py'),src/'chapters.ts',src/'viewer.ts',src/'sources.json',
             src/'LICENSE',src/'README.md',src/'SOURCE_NOTICE.md',reference]:
    copy(name,code/name.name)
(code/'art').mkdir(exist_ok=True)
for path in (src/'art').glob('*'):
    if path.suffix not in {'.png','.jpg'}:continue
    copy(path,code/'art'/path.name)
copy(src/'PROMPTS.md',code/'PROMPTS.md')
(code/'music').mkdir(exist_ok=True)
for filename in ('voice.flac','bells.flac','stones.flac','drum.flac','CREDIT.txt'):
    copy(src/'music'/filename,code/'music'/filename)
archive=root/'Gyeongbokgung-1889.zip'
with zipfile.ZipFile(archive,'x',zipfile.ZIP_DEFLATED,compresslevel=3) as f:
    for path in sorted(dest.rglob('*')):
        if path.is_file() and not path.name.startswith('.') and not path.name.endswith('.blend1'):
            f.write(path,Path('Gyeongbokgung-1889')/path.relative_to(dest))
with zipfile.ZipFile(archive,'r') as f:
    assert f.testzip() is None
    print('Verified ZIP',len(f.namelist()),'entries',archive.stat().st_size,'bytes')
