# SPDX-License-Identifier: GPL-3.0-only
"""Photograph the local record build on a fixed clock, with resumable frames."""
import argparse
from base64 import b64decode
import hashlib
import json
import os
from pathlib import Path
from shutil import which
import struct
import time
import wave

from playwright.sync_api import sync_playwright


def arguments():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('directory', type=Path)
    ap.add_argument('--url', default='http://127.0.0.1:5199/')
    ap.add_argument('--size', default='1200x800')
    ap.add_argument('--fps', type=int, default=60)
    ap.add_argument('--start', type=int, default=0)
    ap.add_argument('--stop', type=int)
    ap.add_argument('--stride', type=int, default=1)
    ap.add_argument('--jpeg', action='store_true', help='Use quality 0.99 JPEG working frames')
    ap.add_argument('--still', help='One camera view. s,yaw,pitch,height,time,x,lamp')
    ap.add_argument('--ambience', action='store_true', help='Capture only the stereo environmental mix')
    ap.add_argument('--journey', action='store_true', help='One continuous pass through the full cave')
    ap.add_argument('--software', action='store_true', help='Linux Mesa without a GPU')
    return ap.parse_args()


def main():
    args = arguments()
    w, h = map(int, args.size.split('x'))
    output = args.directory
    output.mkdir(parents=True, exist_ok=True)
    config = {'size': [w, h], 'fps': args.fps, 'still': args.still}
    if args.fps<1 or args.fps>60 or args.stride<1 or args.start<0:
        raise ValueError('Set fps between 1 and 60, and a positive frame stride')
    if args.journey:
        config['journey'] = True
    if args.jpeg:
        config['jpeg'] = True
    ext = 'jpg' if args.jpeg else 'png'
    duration = 190 if args.journey else 30
    take = 'journey' if args.journey else 'roll'
    meta = output/'session.json'
    if meta.exists() and json.loads(meta.read_text()) != config:
        raise ValueError('Start a fresh directory when changing resolution, view or rate')
    meta.write_text(json.dumps(config)+'\n')
    flags = ['--enable-webgl', '--ignore-gpu-blocklist', '--disable-background-networking',
             '--disable-extensions', '--no-first-run', '--disable-dev-shm-usage']
    if args.software:
        flags.extend(['--use-gl=angle', '--use-angle=gl-egl', '--enable-gpu'])
        os.environ.update(EGL_PLATFORM='surfaceless', LIBGL_ALWAYS_SOFTWARE='true')
    with sync_playwright() as pl:
        browser = pl.chromium.launch(executable_path=which('chromium') or which('google-chrome'), args=flags)
        page = browser.new_page(viewport={'width': w, 'height': h}, reduced_motion='reduce')
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('console', lambda e: print(e.type, e.text[:900], flush=True)
                if e.type in ('error','warning') else None)
        page.set_default_timeout(240000)
        page.goto(args.url)
        page.wait_for_function('typeof window.roll === "function" || document.body.dataset.wwMode === "recording"')
        if not page.evaluate('typeof window.roll === "function"'):
            raise RuntimeError('The recording build did not open in WebGL 2')
        print('Ready', page.evaluate('[document.querySelector("#world").width,document.querySelector("#world").height]'), flush=True)
        if args.ambience:
            page.add_script_tag(path=str(Path(__file__).with_name('ambience.js')))
            source = page.evaluate("""([take, seconds])=>Promise.race([window.captureAmbience(take,seconds),
                 new Promise((_, reject) => setTimeout(()=>reject(Error('Audio driver timeout')),
                                                        (seconds+80)*1000))])""", [take,duration])
            print('Web Audio', source, flush=True)
            with wave.open(str(output/'ambience.wav'), 'wb') as tape:
                tape.setnchannels(2)
                tape.setsampwidth(2)
                tape.setframerate(source['sampleRate'])
                for i in range(0,source['bytes'],49152):
                    tape.writeframesraw(b64decode(page.evaluate('i=>window.readAmbience(i,49152)', i)))
            browser.close()
            return
        still = list(map(float, args.still.split(','))) if args.still else None
        end = 1 if still else min(duration*args.fps, args.stop or duration*args.fps)
        start, last, done = time.monotonic(), None, 0
        for i in range(args.start, end, args.stride):
            path = output/f'{i:05d}.{ext}'
            if path.exists():
                continue
            data = page.evaluate("""([i, fps, pose, take, jpeg]) => {
              if (pose) window.shot(...pose);
              else window[take](i, fps);
              return document.querySelector('#world').toDataURL(jpeg?'image/jpeg':'image/png',.99).split(',')[1];
            }""", [i, args.fps, still, take, args.jpeg])
            if errors:
                raise RuntimeError(errors)
            image = b64decode(data)
            valid = image.startswith(b'\xff\xd8') and image.endswith(b'\xff\xd9') if args.jpeg else struct.unpack_from('>II', image, 16)==(w,h)
            if not valid or len(image) < 2048:
                raise ValueError('Unexpected frame '+str(i))
            key = hashlib.sha256(image).hexdigest()
            if last == key:
                raise ValueError('Frozen camera or simulation at '+str(i))
            last = key
            temp = path.with_suffix('.part')
            temp.write_bytes(image)
            temp.replace(path)
            done += 1
            if done == 1 or done % 10 == 0 or i+args.stride >= end:
                elapsed = time.monotonic() - start
                print(f'{i+1}/{end} · {elapsed:.1f}s · {elapsed/done:.3f}s/frame', flush=True)
        browser.close()


if __name__ == '__main__':
    main()
