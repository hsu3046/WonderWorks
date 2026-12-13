"""Render only missing frames of the 1080p movie, using one Blender process at a time."""
# SPDX-License-Identifier: GPL-3.0-only © 2026 AIB Inc.
import argparse
from pathlib import Path
import subprocess
import time
from PIL import Image

# Each range has a different reflection, light and collection budget in animation.py.
SECTIONS = ((1,144,9), (145,600,9), (601,888,11), (889,1440,8))


def complete(path):
    if not path.is_file():
        return False
    with path.open('rb') as stream:
        if path.stat().st_size < 4:
            raise ValueError(f'Incomplete frame {path}. Move it aside before resuming.')
        stream.seek(-2,2)
        closed = stream.read(2) == b'\xff\xd9'
    if not closed:
        raise ValueError(f'Interrupted frame {path}. Move it aside before resuming.')
    with Image.open(path) as im:
        if im.format!='JPEG' or im.size!=(1920,1080):
            raise ValueError(f'Unexpected format or dimensions in {path}')
    return True


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('output', type=Path, help='Folder containing Gyeongbokgung.blend')
    parser.add_argument('--blender', default='blender', help='Blender executable')
    args = parser.parse_args()
    root = args.output.resolve()
    scene = root/'Gyeongbokgung.blend'
    if not scene.is_file():
        raise FileNotFoundError(scene)
    frames = root/'frames'
    script = Path(__file__).resolve().with_name('animation.py')
    passes=[(frames,*section,[]) for section in SECTIONS]
    passes.append((root/'lead',1,48,9,['--lead']))
    for target, start, end, samples, flags in passes:
        files = [target/f'f{i:04d}.jpg' for i in range(start,end+1)]
        missing = sum(not complete(f) for f in files)
        print(f'{target.name} {start}–{end} · {missing} left', flush=True)
        if not missing:
            continue
        t = time.monotonic()
        # Blender skips existing files. Keep the original range to retain identical visibility.
        subprocess.run([args.blender, '-b', '--factory-startup', scene, '--python-exit-code','1',
                        '-P', script, '--', target, '100', str(samples), str(start), str(end), *flags],
                       check=True)
        if not all(map(complete, files)):
            raise RuntimeError(f'Frames missing after {start}–{end}')
        print(f'{(time.monotonic()-t)/missing:.2f} seconds per new frame', flush=True)
    stills = root/'release'/'stills'
    stills.mkdir(parents=True,exist_ok=True)
    for number in (27,655,747,841,942,1190,1413):
        src = frames/f'f{number:04d}.jpg'
        dest = stills/f'{number:04d}.jpg'
        if not dest.exists():
            with dest.open('xb') as out:
                out.write(src.read_bytes())
        elif dest.read_bytes()!=src.read_bytes():
            raise FileExistsError(f'Still differs from master frame {dest}')


if __name__ == '__main__':
    main()
