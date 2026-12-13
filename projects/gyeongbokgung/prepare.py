"""Draw original ornament tiles, and copy the historical landscape assets."""
# SPDX-License-Identifier: GPL-3.0-only © 2026 AIB Inc.
import math
from pathlib import Path
import struct
import sys
from PIL import Image, ImageDraw, ImageFont

root = Path(sys.argv[1]).resolve()
src = root/'inputs'
pi = math.pi
cos, sin = math.cos, math.sin

# A 2048 atlas of 8x8 cells. No photographs or traced surface scans.
a = Image.new('RGB', (2048,2048), '#25463e')
d = ImageDraw.Draw(a)
c = ['#153436','#285856','#308579','#7da878','#d3c681','#f1deb5','#a44a2d','#782d25','#415777','#af8056']
def flower(x,y,r):
    for i in range(8):
        t=i*pi/4
        for j,color in enumerate([0,4,7,6]):
            s=r*(.45-.064*j)
            u,v=x+cos(t)*r*.52,y+sin(t)*r*.52
            d.ellipse((u-s,v-s,u+s,v+s),fill=c[color])
        d.line((x,y,x+cos(t)*r*.8,y+sin(t)*r*.8),fill=c[4],width=max(1,int(r/23)))
    for i,color in enumerate([0,5,2,3,0,4]):
        s=r*(.52-i*.08)
        d.ellipse((x-s,y-s,x+s,y+s),fill=c[color])
    for i in range(8):
        u,v=x+cos(i*pi/4)*r*.32,y+sin(i*pi/4)*r*.32
        d.ellipse((u-r*.05,v-r*.05,u+r*.05,v+r*.05),fill=c[5])

for k in range(8):
    x=256*k
    for i,color in enumerate([7,0,4,7,5,0,1 if k%2==0 else 8]):
        m=[0,8,12,16,22,26,33][i]
        d.rectangle((x+m,m,x+255-m,255-m),fill=c[color])
    for b in [x+50,x+206]:
        for e in [50,206]:flower(b,e,27)
    flower(x+128,128,95 if k%2 else 86)
for j in range(3):
    # layered meanders, droplet heads and painted ends of girders
    y=256*(j+1)
    d.rectangle((0,y,2047,y+255),fill=c[[1,7,8][j]])
    for i,color in enumerate([0,5,7,6,4,0,2,3,4,0]):
        for h in [y+i*5,y+250-i*5]:
            d.rectangle((0,h,2047,h+5),fill=c[color])
    for i in range(24):
        x=43+i*85
        d.polygon([(x-43,y+128),(x,y+72),(x+43,y+128),(x,y+184)],fill=c[0],outline=c[3])
        flower(x,y+128,30)
    for side in [-1,1]:
        x=0 if side==1 else 2047
        for i,t in enumerate([0,4,7,6,5,0,2,3,5,0,8,4,7,6,5,0,1,3,0]):
            px=x+side*(627-18*i)
            d.polygon([(x,y+32),(px-side*125,y+32),(px-side*92,y+66),
                       (px-side*56,y+70),(px,y+128),(px-side*56,y+186),
                       (px-side*92,y+190),(px-side*125,y+224),(x,y+224)],fill=c[t])
        for i in range(3):flower(x+side*(46+i*88),y+128,44)
plaque_font=ImageFont.truetype('/System/Library/Fonts/Supplemental/AppleMyungjo.ttf',191)
for idx,label in enumerate(['殿政勤','門政勤','樓會慶','門政思','殿政思']):
    x=(idx%2)*1024
    y=1024+idx//2*256
    for i,h in enumerate([6,4,0,3,4,0]):
        q=i*4
        d.rectangle((x+q,y+q,x+1023-q,y+255-q),fill=c[h] if i<5 else '#241c18')
    for i,ch in enumerate(label):
        # Center the ink including its outline. Font metrics leave asymmetric
        # space above and below these characters in AppleMyungjo.
        glyph=Image.new('RGBA',(256,256))
        ImageDraw.Draw(glyph).text((128,128),ch,font=plaque_font,anchor='mm',
                                   fill='#ecd092',stroke_width=3,stroke_fill='#d5af67')
        ink=glyph.crop(glyph.getbbox())
        if ink.height>216 or ink.width>309:
            raise ValueError(f'Plaque character exceeds the inner frame: {ch}')
        a.paste(ink,(x+512+309*(i-1)-ink.width//2,y+(256-ink.height)//2),ink)
for n,label in enumerate(['正一','從一','正二','從二','正三','從三','正四','正五','正六','正七','正八','正九']):
    d.rectangle((n*144,1792,n*144+143,2047),fill='#bfb6a3')
    font=ImageFont.truetype('/System/Library/Fonts/Supplemental/AppleMyungjo.ttf',70)
    for j,ch in enumerate(label+'品'):
        d.text((72+n*144,1837+79*j),ch,font=font,anchor='mm',fill='#524c41')
# crossed sal lattice over warm paper
for i in range(2):
    x=1024+i*512
    for u in range(16):
        for v in range(8):
            t=x+u*32; y=1536+v*32
            d.rectangle((t,y,t+31,y+31),fill=['#33584a','#6c3824'][i])
            for j in [0,1]:
                m=16-j*3
                mid=[t+16,y+16]
                d.polygon([(mid[0]+r*m,mid[1]+s*m) for r,s in [(0,-1),(1,0),(0,1),(-1,0)]],
                          fill=['#97885c',['#94977a','#ffdfa2'][i]][j])
a.save(src/'paint.png')

# Original panorama and pigment maps travel with the source package.
import shutil
for path in (Path(__file__).parent/'art').glob('*'):
    if path.suffix not in {'.png','.jpg'}:continue
    shutil.copyfile(path,src/path.name)
