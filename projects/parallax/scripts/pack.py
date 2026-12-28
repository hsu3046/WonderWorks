# SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
"""Run with a directory of original files as listed in SOURCE_NOTICE.md."""
import csv, sys, struct, datetime as dt
from pathlib import Path
from PIL import Image
src = Path(sys.argv[1])
out = Path(__file__).resolve().parents[1] / 'public'
out.mkdir(exist_ok=True)
b = (src/'de440s.bsp').read_bytes()
assert b[:8] == b'DAF/SPK ' and b[88:96] == b'LTL-IEEE'
epoch = dt.datetime(2000,1,1,12)
start, end = [(dt.datetime(y,1,1)-epoch).total_seconds() for y in (2017,2051)]
with (out/'de440.bin').open('wb') as records:
    page = struct.unpack_from('<i', b, 76)[0]
    while page:
        offset = (page-1)*1024
        page, _, count = map(int, struct.unpack_from('<3d', b, offset))
        for i in range(count):
            _,_,item,center,frame,kind,first,last = struct.unpack_from('<dd6i',b,offset+24+40*i)
            if item not in [1,2,3,4,5,6,7,8,10,301,399]: continue
            assert kind == 2 and frame == 1
            t,step,size,n = map(int,struct.unpack_from('<4d',b,last*8-32))
            lo,hi = int((start-t)//step), int((end+100-t)//step)+1
            assert 0 <= lo < hi <= n
            records.write(struct.pack('<6d',item,center,t+lo*step,step,size,hi-lo))
            records.write(b[(first-1+lo*size)*8:(first-1+hi*size)*8])
with (out/'hyg.bin').open('wb') as stars, (src/'hyg.csv').open() as f:
    for star in csv.DictReader(f):
        if star['id'] != '0' and float(star['mag']) <= 7.5:
            stars.write(struct.pack('<4f', *(float(star[key] or 0.65) for key in ['rarad','decrad','mag','ci'])))
for f in src.glob('*k_*.jpg'):
    name=f.stem.split('_',1)[1].replace('earth_daymap','earth').replace('earth_nightmap','night').replace('earth_clouds','cloud').replace('venus_atmosphere','venus')
    im=Image.open(f)
    if name=='cloud': im=im.convert('L')
    if name not in ('earth','cloud'): im.thumbnail((4096,2048),Image.Resampling.LANCZOS)
    if name not in ("cloud","night"): im.resize((128,64)).save(out/(name+'-small.webp'),quality=86)
    im.save(out/(name+'.webp'),quality=90 if name!='cloud' else 85)
    print(name,flush=True)
Image.open(src/'8k_saturn_ring_alpha.png').crop((0,245,8192,249)).save(out/'rings.png')
moon=Image.open(src/'lroc_color_16bit_srgb_4k.tif')
moon.save(out/'moon.webp',quality=91)
moon.resize((128,64)).save(out/'moon-small.webp',quality=86)
Image.open(src/'ldem_16_uint.tif').convert('I').point(lambda v:v/115-46).convert('L').resize((4096,2048)).save(out/'relief.webp',quality=94)
Image.open(src/'sky4.png').save(out/'sky.webp',quality=90)
for key in ['earth','cloud','moon','relief','night','sky','mars','mercury','venus','saturn','jupiter']:
    im=Image.open(out/(key+'.webp'))
    w=4096 if key in ['earth','cloud'] else 2048
    im.resize((w,w//2),Image.Resampling.LANCZOS).save(out/(key+'-m.webp'),quality=88)
