# SPDX-License-Identifier: GPL-3.0-only
"""Render 1,800 ordered frames to a dedicated empty or interrupted output folder."""
from pathlib import Path
import argparse
import base64
import time
from playwright.sync_api import sync_playwright

parser=argparse.ArgumentParser()
parser.add_argument('folder', type=Path)
parser.add_argument('--port', type=int, default=4181)
parser.add_argument('--survey', action='store_true')
parser.add_argument('--aa', action='store_true')
parser.add_argument('--step', type=int, default=1)
parser.add_argument('--start', type=int, default=0)
parser.add_argument('--end', type=int, default=1800)
parser.add_argument('--binary', default='/usr/bin/chromium')
args=parser.parse_args()
args.folder.mkdir(parents=True,exist_ok=True)
code=Path(__file__).with_name('tour.js').read_text()
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=args.binary,headless=True,
        args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
    w,h=(600,400) if args.survey else (1200,800)
    pg=b.new_page(viewport={'width':w,'height':h},device_scale_factor=1)
    errors=[]
    pg.on("pageerror",lambda e: errors.append(str(e)))
    pg.on("console",lambda m: errors.append(m.text[:1000]) if m.type=='error' and '404' not in m.text else None)
    url=f'http://127.0.0.1:{args.port}/?manual&test&seed=16-7'+('' if args.aa else '&fast')
    pg.goto(url, wait_until='load', timeout=90000)
    pg.wait_for_selector('html[data-ready=live]',state='attached',timeout=120000)
    pg.evaluate(code)
    frames=[0,96,168,227,266,311,365,423,464,515,561,582,630,663,714,755,779,790,809,852,918,992,1020,1080,
            1140,1200,1236,1280,1320,1379,1380,1440,1510,1578,1620,1660,1710,1799] if args.survey else range(args.start,args.end,args.step)
    print('Ready',w,h,len(frames),flush=True)
    start=time.monotonic()
    count=0
    for n in frames:
        file=args.folder / f'{n:04d}.jpg'
        if file.is_file() and file.stat().st_size>2500: continue
        data=pg.evaluate('n=>exposeFrame(n,true)',n)
        jpg=base64.b64decode(data)
        assert jpg[:2]==b'\xff\xd8' and jpg[-2:]==b'\xff\xd9' and len(jpg)>2500, (n,len(jpg))
        assert not errors,errors
        file.with_suffix('.part').write_bytes(jpg)
        file.with_suffix('.part').replace(file)
        count+=1
        if args.survey or count==1 or n%30==0:
            print(n, len(jpg), round((time.monotonic()-start)/count,3),'s/img',flush=True)
    print('Complete',count,'frames',round(time.monotonic()-start,2),flush=True)
    b.close()
