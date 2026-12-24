"""Letters for the lane, set in Noto Sans KR and Maru Buri (both OFL). Shop names are invented; the street plates and the public hanok's number are real.

python3 model/signs.py <out dir> <Noto Sans KR folder>      needs Pillow; writes signs.png and signs.json
"""
# SPDX-License-Identifier: GPL-3.0-only © 2026 AIB Inc.
import json
import random
import sys
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont

OUT, FONTS = Path(sys.argv[1]), Path(sys.argv[2])
SERIF = Path(__file__).resolve().parents[2]/'jelly/assets/MaruBuri-Regular.otf'
K = 2       # supersampling


def font(px, weight='Bold'):
    return ImageFont.truetype(str(SERIF if weight == 'Serif' else FONTS/f'NotoSansKR-{weight}.otf'), max(4, round(px*K)))


class Plate:
    """A drawing surface measured in atlas pixels."""

    def __init__(self, w, h, fill=(0, 0, 0, 0)):
        self.w, self.h = w, h
        self.im = Image.new('RGBA', (w*K, h*K), fill)
        self.d = ImageDraw.Draw(self.im)

    def box(self, x0, y0, x1, y1, fill, r=0):
        self.d.rounded_rectangle([x0*K, y0*K, x1*K, y1*K], r*K, fill)

    def poly(self, p, fill):
        self.d.polygon([(x*K, y*K) for x, y in p], fill)

    def line(self, p, fill, w=1.):
        self.d.line([(x*K, y*K) for x, y in p], fill, max(1, round(w*K)), 'curve')

    def dot(self, x, y, r, fill, ry=None):
        self.d.ellipse([(x-r)*K, (y-(ry or r))*K, (x+r)*K, (y+(ry or r))*K], fill)

    def text(self, x, y, s, px, fill, weight='Bold', anchor='mm', gap=0., wide=1.):
        f = font(px, weight)
        if gap or wide != 1:
            w = sum(f.getlength(c) for c in s)*wide+gap*K*(len(s)-1)
            x0 = x*K-(w/2 if anchor[0] == 'm' else 0)
            for c in s:
                g = Image.new('L', (int(f.getlength(c))+8, int(px*K*1.6)))
                ImageDraw.Draw(g).text((4, g.height/2), c, 255, f, 'lm')
                g = g.resize((max(1, int(g.width*wide)), g.height), 3)
                self.im.paste(Image.new('RGBA', g.size, fill), (int(x0-4*wide), int(y*K-g.height/2)), g)
                x0 += f.getlength(c)*wide+gap*K
        else:
            self.d.text((x*K, y*K), s, fill, f, anchor)

    def rows(self, x0, y0, x1, n, step, fill, h=1.6, seed=0):
        """Copy too small to read."""
        r = random.Random(seed)
        for i in range(n):
            x = x0
            end = x1-(x1-x0)*(r.random()*.35 if i == n-1 else r.random()*.08)
            while x < end:
                w = r.uniform(3, 11)*h/1.6
                self.box(x, y0+i*step, min(x+w, end), y0+i*step+h, fill)
                x += w+h*1.1

    def done(self):
        return self.im.resize((self.w, self.h), 1)


def notice():
    p = Plate(248, 380, (91, 166, 224, 255))
    for i in range(170):
        t = i/170
        p.box(0, i, 248, i+1.2, (int(108-30*t), int(182-30*t), int(236-18*t), 255))
    p.dot(124, 82, 46, (244, 248, 250, 255))
    p.text(124, 74, '겨울', 40, (54, 112, 186, 255))
    p.text(124, 108, '골목 산책', 19, (54, 112, 186, 255))
    for k, x in enumerate(range(8, 248, 26)):
        h = 26+(k*17 % 30)
        p.box(x, 172-h, x+18, 176, (150, 206, 240, 255))
    p.box(0, 172, 248, 380, (46, 101, 184, 255))
    p.rows(24, 186, 226, 2, 11, (232, 241, 250, 255), 4, 1)
    p.box(18, 214, 230, 346, (225, 238, 249, 255), 5)
    p.text(124, 232, '공방 문 여는 날', 13, (40, 86, 160, 255))
    p.rows(34, 250, 214, 7, 12, (96, 126, 170, 255), 3.2, 2)
    p.text(124, 363, '우리동네 공방길', 13, (240, 246, 252, 255))
    return p.done()


def craft():
    p = Plate(98, 484, (196, 154, 66, 255))
    for i in range(98):
        g = 12*random.Random(i).random()
        p.box(i, 0, i+1, 332, (int(192+g), int(150+g), int(62+g), 255))
    p.dot(80, 18, 5, (110, 78, 30, 255))
    for k, c in enumerate('쪽빛물들임방'):
        p.text(49, 54+k*31, c, 27, (52, 34, 14, 255), 'Serif')
    p.rows(22, 246, 78, 4, 9, (78, 54, 22, 255), 3, 4)
    p.line([(8, 322), (22, 300), (34, 316), (48, 294), (64, 314), (76, 302), (90, 322)], (92, 64, 26, 255), 2)
    p.box(0, 332, 98, 484, (30, 38, 47, 255))
    p.text(49, 352, '개방화장실', 13, (236, 238, 240, 255))
    for x, skirt in ((32, 0), (66, 1)):
        p.dot(x, 380, 7, (240, 242, 243, 255))
        p.poly([(x-5, 390), (x+5, 390), (x+(12 if skirt else 8), 420), (x-(12 if skirt else 8), 420)], (240, 242, 243, 255))
        p.box(x-5, 418, x-1, 440, (240, 242, 243, 255))
        p.box(x+1, 418, x+5, 440, (240, 242, 243, 255))
    p.text(49, 456, 'RESTROOM', 10.5, (232, 236, 238, 255))
    p.rows(14, 469, 86, 1, 8, (190, 196, 200, 255), 3, 5)
    return p.done()


def number():
    """The public hanok's house number, shaped like a gabled roof."""
    p = Plate(300, 300)
    ink, pale = (24, 40, 38, 255), (236, 240, 238, 255)
    p.poly([(4, 84), (40, 70), (98, 34), (104, 20), (120, 24), (180, 24), (196, 20), (202, 34), (260, 70), (296, 84), (280, 104), (264, 108), (264, 284), (252, 296), (48, 296), (36, 284), (36, 108), (20, 104)], ink)
    p.text(150, 74, '북촌로5길', 32, pale)
    p.text(150, 107, 'Bukchon-ro 5-gil', 19, pale, 'Regular')
    p.text(150, 204, '19-12', 78, pale)
    for x in (62, 238):
        p.box(x-9, 62, x+9, 80, (126, 142, 138, 255), 2)
    return p.done()


def street(name, latin, right):
    p = Plate(480, 180)
    blue, white = (26, 38, 142, 255), (240, 243, 248, 255)
    o = [(4, 4), (426, 4), (476, 90), (426, 176), (4, 176)]
    q = [(10, 10), (422, 10), (468, 90), (422, 170), (10, 170)]
    if not right:
        o, q = ([(480-x, y) for x, y in v] for v in (o, q))
    p.poly(o, white)
    p.poly(q, blue)
    x, side = (24, 'l') if right else (456, 'r')
    p.text(x, 46, name, 52, white, anchor=side+'m')
    p.text(x, 97, latin, 33, white, 'Regular', side+'m')
    p.text(x, 141, '北村路' if right else '北村路 5街', 26, white, 'Regular', side+'m')
    p.text(480-x+(0 if right else 20)-(20 if right else 0), 44, '← →', 24, white, 'Regular', ('r' if right else 'l')+'m')
    return p.done()


def booth():
    p = Plate(936, 480, (222, 232, 240, 255))
    soft = Image.new('RGBA', p.im.size, (222, 232, 240, 255))
    d = ImageDraw.Draw(soft)
    for x, y, r, c in ((130, 470, 190, (240, 196, 205)), (330, 500, 160, (196, 216, 236)), (40, 60, 120, (250, 236, 214)), (880, 40, 150, (206, 222, 240))):
        d.ellipse([(x-r)*K, (y-r)*K, (x+r)*K, (y+r)*K], (*c, 255))
    p.im = Image.alpha_composite(p.im, soft.filter(ImageFilter.GaussianBlur(40*K)))
    p.d = ImageDraw.Draw(p.im)
    # A hanok roof, a hill and a scarf-red sun.
    p.dot(210, 150, 62, (232, 120, 112, 255))
    p.poly([(20, 380), (120, 250), (220, 330), (320, 230), (420, 380)], (148, 178, 196, 255))
    p.poly([(60, 372), (110, 336), (330, 336), (380, 372), (360, 384), (80, 384)], (74, 86, 104, 255))
    p.box(110, 384, 330, 440, (240, 234, 222, 255))
    for x in (110, 176, 254, 322):
        p.box(x, 384, x+9, 440, (134, 88, 66, 255))
    p.text(640, 128, '골목길 걷는 날', 74, (176, 72, 120, 255))
    p.text(640, 262, '느린산책', 124, (112, 62, 142, 255))
    p.rows(450, 372, 836, 2, 24, (120, 128, 148, 255), 9, 6)
    return p.done()


def cafe_menu():
    p = Plate(276, 996, (112, 30, 44, 255))
    c = (232, 214, 196, 255)
    p.text(138, 80, 'Winter', 46, c, 'Serif')
    p.text(138, 128, 'at the lane', 26, c, 'Serif')
    p.text(138, 190, '겨울 한정', 32, c)
    p.dot(138, 384, 98, (196, 132, 84, 255))
    p.dot(138, 384, 88, (238, 226, 208, 255))
    p.dot(138, 384, 62, (110, 62, 38, 255))
    p.dot(118, 368, 20, (214, 178, 140, 255), 14)
    p.text(138, 540, '대추 라떼', 42, c)
    p.text(138, 588, 'Jujube latte', 24, c, 'Regular')
    p.line([(60, 630), (216, 630)], (190, 140, 130, 255), 2)
    p.rows(64, 664, 212, 6, 26, (214, 178, 170, 255), 7, 8)
    p.text(138, 900, '온유', 60, c, 'Serif')
    p.text(138, 950, 'ONYU', 22, c, 'Regular', gap=6)
    return p.done()


def card():
    p = Plate(320, 230, (236, 238, 238, 255))
    r = random.Random(4)
    p.box(18, 22, 142, 208, (216, 222, 224, 255))
    for k in range(9):
        x = 38+k*11
        p.line([(x, 206), (x+r.uniform(-8, 8), 120), (x+r.uniform(-20, 20), 50+r.uniform(0, 40))], (120, 104, 92, 255), 1.6)
    for _ in range(26):
        p.dot(30+r.random()*100, 46+r.random()*90, r.uniform(2, 5), (196, 116, 104, 255))
    p.text(168, 52, '오늘의 자리', 21, (70, 74, 78, 255), anchor='lm')
    p.rows(168, 82, 296, 8, 14, (142, 148, 152, 255), 4, 9)
    return p.done()


def hills(flip):
    """Frosted window film with a ridge line in white."""
    p = Plate(520, 178)
    x = [i*5 for i in range(105)]
    import math
    f = (lambda t: .40-.34*math.exp(-((t-.45)/.24)**2)+.24*t) if not flip else (lambda t: .72+.09*math.sin(t*5.2+.9)-.20*t)
    for off, w in ((0, 3.6), (9, 3.0)):
        p.line([(v, 178*f(v/520)+off) for v in x], (228, 233, 234, 215), w)
    if flip:
        p.text(150, 26, '느린 창가', 19, (232, 236, 236, 210), 'Regular', gap=3)
    return p.done()


def folding():
    p = Plate(280, 630)
    c = (238, 232, 218, 255)
    for y, s, px in ((110, 'Slow', 62), (182, 'days', 62), (262, 'in the', 40), (322, 'alley', 62)):
        p.text(140, y, s, px, c, 'Serif')
    p.line([(74, 382), (206, 382)], c, 2)
    p.text(140, 424, '천천히 둘러보세요', 25, c, 'Serif')
    return p.done()


def store():
    p = Plate(660, 90)
    p.text(330, 43, 'SOLBAT', 74, (22, 58, 38, 255), gap=20, wide=1.18)
    return p.done()


def picture():
    """Ink hills for the shop's back wall."""
    p = Plate(450, 250, (222, 214, 198, 255))
    r = random.Random(11)
    for k in range(5):
        y0 = 96+k*28
        x, pts = 0, [(0, 250)]
        y = y0
        while x <= 470:
            y += r.uniform(-13, 13)+(y0-y)*.2
            pts.append((x, y))
            x += 14
        g = 178-k*30
        p.poly(pts+[(470, 250)], (g, g-2, g-8, 255))
    p.dot(340, 56, 17, (186, 74, 58, 255))
    p.im = Image.blend(p.im, p.im.filter(ImageFilter.GaussianBlur(6)), .5)
    return p.done()


def gate_text():
    p = Plate(330, 255)
    c = (226, 229, 230, 255)
    p.text(12, 62, 'Studio Haneul', 40, c, anchor='lm')
    p.text(12, 122, 'West Gallery', 40, c, anchor='lm')
    p.rows(14, 170, 230, 2, 20, (196, 200, 202, 255), 7, 12)
    return p.done()


def smoke():
    p = Plate(410, 140, (74, 88, 112, 255))
    p.box(6, 6, 404, 134, (92, 106, 130, 255), 4)
    p.box(22, 24, 112, 116, (232, 234, 236, 255), 4)
    p.d.ellipse([30*K, 33*K, 104*K, 107*K], outline=(200, 44, 50, 255), width=8*K)
    p.box(44, 66, 84, 75, (60, 62, 66, 255))
    p.line([(42, 46), (92, 96)], (200, 44, 50, 255), 8)
    p.text(136, 52, '금연', 44, (240, 242, 244, 255), anchor='lm')
    p.text(236, 52, '구역', 44, (236, 214, 92, 255), anchor='lm')
    p.text(138, 100, 'No smoking in the lane', 20, (220, 226, 232, 255), 'Regular', 'lm')
    return p.done()


def posters():
    """Flower photographs behind glass and the restaurant's magenta plate."""
    p = Plate(648, 688)
    r = random.Random(21)
    for y0, y1 in ((0, 196), (208, 236), (394, 520), (532, 688)):
        w, h = 648*K, (y1-y0)*K
        a = Image.new('RGB', (w, h), (150, 146, 164))
        d = ImageDraw.Draw(a)
        for i in range(h):
            t = i/h
            d.line([(0, i), (w, i)], (int(176-60*t), int(172-66*t), int(190-80*t)))
        for _ in range(260):
            x, y, s = r.uniform(0, w), h*(.45+.6*r.random()), r.uniform(4, 16)*K
            c = r.choice([(92, 104, 84), (120, 116, 128), (70, 82, 70), (150, 120, 150)])
            d.ellipse([x-s, y-s*.6, x+s, y+s*.6], c)
        a = a.filter(ImageFilter.GaussianBlur(5*K))
        d = ImageDraw.Draw(a)
        for _ in range(7):
            x, y = r.uniform(.05, .95)*w, h*r.uniform(.35, .7)
            d.line([(x, y), (x+r.uniform(-20, 20)*K, h)], (78, 96, 66), 3*K)
            for _ in range(26):
                u, v, s = r.gauss(0, 13)*K, r.gauss(0, 8)*K, r.uniform(4, 9)*K
                c = r.choice([(206, 92, 128), (226, 128, 156), (186, 66, 104), (236, 170, 186)])
                d.ellipse([x+u-s, y+v-s*.7, x+u+s, y+v+s*.7], c)
        a = a.filter(ImageFilter.GaussianBlur(1.2*K)).convert('RGBA')
        p.im.paste(a, (0, y0*K))
    p.d = ImageDraw.Draw(p.im)
    p.box(0, 236, 648, 394, (160, 30, 112, 255))
    p.text(324, 296, 'MUHWAGWA', 74, (244, 232, 240, 255), 'Regular', gap=6)
    p.text(324, 358, 'Table & Kitchen', 38, (244, 232, 240, 255), 'Regular')
    return p.done()


def alarm():
    p = Plate(190, 282, (206, 34, 46, 255))
    p.text(95, 82, '지킴이', 50, (246, 240, 240, 255))
    p.rows(28, 124, 162, 2, 15, (240, 190, 194, 255), 5, 14)
    p.box(0, 176, 190, 282, (228, 230, 232, 255))
    p.text(95, 216, 'JIKIM', 44, (54, 58, 66, 255))
    p.rows(30, 248, 160, 1, 12, (150, 154, 160, 255), 5, 15)
    return p.done()


def onyu():
    p = Plate(560, 234)
    p.text(120, 117, 'ONYU', 76, (242, 244, 245, 255), anchor='mm', gap=2)
    p.text(262, 124, 'bldg.', 48, (242, 244, 245, 255), 'Regular', 'lm')
    return p.done()


def eleven():
    p = Plate(200, 300)
    p.text(100, 104, '21', 118, (238, 240, 241, 255))
    p.box(38, 196, 162, 208, (232, 234, 235, 255))
    p.rows(40, 226, 160, 2, 17, (204, 208, 210, 255), 6, 16)
    return p.done()


ART = {
    'alarm': alarm, 'notice': notice, 'craft': craft, 'no1912': number, 'union': onyu, 'no55': eleven, 'menu': cafe_menu, 'card': card, 'hill': lambda: hills(False), 'hill2': lambda: hills(True),
    'road-a': lambda: street('북촌로', 'Bukchon-ro', True), 'road-b': lambda: street('북촌로5길', 'Bukchon-ro 5-gil', False), 'board': folding, 'store': store,
    'print': picture, 'gate-text': gate_text, 'smoke': smoke, 'posters': posters, 'booth': booth,
}


def main():
    W = H = 2048
    atlas = Image.new('RGBA', (W, H))
    items = sorted(((n, f()) for n, f in ART.items()), key=lambda v: -v[1].height)
    rects, shelf, x, y = {}, 0, 0, 0
    skyline = [0]*W
    for n, im in items:
        # Eight pixels of bled edge keep neighbours out of the mip levels.
        w, h = im.width+16, im.height+16
        best = min((max(skyline[i:i+w]), i) for i in range(0, W-w+1, 4))
        y, x = best
        assert y+h <= H, n
        pad = Image.new('RGBA', (w, h))
        for dx in range(-8, 9, 2):
            for dy in range(-8, 9, 2):
                pad.paste(im, (8+dx, 8+dy))
        pad.paste(im, (8, 8))
        atlas.paste(pad, (x, y))
        skyline[x:x+w] = [y+h]*w
        rects[n] = [round((x+8)/W, 5), round((y+8)/H, 5), round(im.width/W, 5), round(im.height/H, 5)]
    # Transparent texels take the colour of the nearest ink, so filtered edges stay clean.
    solid = atlas.copy()
    for r in (2, 6, 18, 50):
        b = atlas.filter(ImageFilter.GaussianBlur(r))
        solid = Image.composite(solid, b, ImageChops.lighter(solid.getchannel('A'), Image.new('L', (W, H))).point(lambda v: 255 if v > 3 else 0))
    rgb = solid.convert('RGB')
    rgb.putalpha(atlas.getchannel('A'))
    OUT.mkdir(parents=True, exist_ok=True)
    rgb.save(OUT/'signs.png')
    (OUT/'signs.json').write_text(json.dumps(rects))
    print('used', max(skyline), 'of', H)


main()
