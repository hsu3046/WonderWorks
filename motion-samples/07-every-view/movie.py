"""07 One document, five views. The same ten objects rearrange themselves; nothing is swapped.

A view is a table of states (box and type). Between two views every object interpolates on its own
spring, so a bullet can become a card and the card a bar on a timeline.
"""

import math

import numpy as np
import skia as sk

import draw2d as fm
import synth as s
from draw2d import clamp, mix, out, phase, smooth, spring

W, H, FPS, FRAMES = 1920, 1080, 60, 720
B = 30
VW, VH = 1440.0, 810.0
VIEWS = ["Document", "Map", "Slides", "Board", "Timeline"]
CUTS = [0, B * 4, B * 7, B * 10 + 15, B * 13]  # when each view starts
SLIDE = B * 8 + 15
GRID, EDIT, TYPE = B * 15 + 15, B * 18, 4
MARKS = [0, B * 4, B * 7, B * 10 + 15, B * 13, GRID]

INK, WHITE = (0.075, 0.09, 0.11), (1.0, 1.0, 1.0)
COLOR = [(0.16, 0.40, 1.0), (1.0, 0.36, 0.20), (0.03, 0.60, 0.46)]
TINT = [(0.91, 0.94, 1.0), (1.0, 0.925, 0.90), (0.89, 0.965, 0.945)]
STAGE = [(0.945, 0.937, 0.915), (0.83, 0.875, 1.0), (0.22, 0.24, 0.30), (1.0, 0.845, 0.79), (0.78, 0.92, 0.875)]
BOLD, SEMI, MED, MONO = "Barlow-Bold.ttf", "Barlow-SemiBold.ttf", "Barlow-Medium.ttf", "GeistMono.ttf"

TITLE = "A small bakery"
HEADS = ["Place", "Bread", "People"]
ITEMS = ["Quiet street", "Big window", "Sourdough", "Rye", "Two bakers", "One neighbor"]
MORE = " & honey"
DOC_X = 440.0  # text margin of the document when its sheet is as wide as the others


def color(value, a=1.0):
    return sk.Color4f(*[float(clamp(v)) for v in value[:3]], float(clamp(a)))


def fill(value, a=1.0, stroke=None):
    p = sk.Paint(AntiAlias=True, Color4f=color(value, a))
    if stroke:
        p.setStyle(sk.Paint.kStroke_Style)
        p.setStrokeWidth(stroke)
        p.setStrokeCap(sk.Paint.kRound_Cap)
        p.setStrokeJoin(sk.Paint.kRound_Join)
    return p


_wide = {}


def width(font, words, size):
    if not words.strip():
        return 0.0
    key = font, words
    if key not in _wide:
        _wide[key] = max(k.ink[2] for k in fm.text(font, words, 100, 0, 0).clusters)
    return _wide[key] * size / 100


def item_words(n, typed):
    return ITEMS[n] + (MORE[:typed] if n == 3 else "")


# States ----------------------------------------------------------------------------------------
# box: x y w h r, fill rgba. type: x, baseline y, size, rgba. icon: center x y, size, rgba.

def state(box=(0, 0, 0, 0, 0), paint=(1, 1, 1, 0), words=(0, 0, 0), tone=(*INK, 1), lift=0.0):
    return np.array([*box, *paint, *words, *tone, lift], "f8")


def view(kind, typed=0, slide=0.0, wide=False):
    """All objects of one view on a 1440x810 sheet."""
    v = {}
    if kind == 0:
        v["page"] = state((0, 0, VW, VH, 22) if wide else (340, 0, 760, VH, 22), (1, 1, 1, 1))
        x = DOC_X if wide else 420
        v["title"] = state((x, 130, 60, 0, 0), (*INK, 0), (x, 128, 80), (*INK, 1))
        for k in range(3):
            y = 214 + k * 190
            v[f"pane{k}"] = state((x, y, 600, 170, 20), (*TINT[k], 0))
            v[f"icon{k}"] = state(words=(x + 25, y + 26, 50), tone=(*COLOR[k], 1))
            v[f"head{k}"] = state((x + 66, y, 300, 52, 26), (*COLOR[k], 0), (x + 66, y + 41, 46), (*INK, 1))
            for j in range(2):
                n = k * 2 + j
                yy = y + 98 + j * 52
                v[f"item{n}"] = state((x + 18, yy - 18, 14, 14, 7), (*COLOR[k], 1), (x + 66, yy, 36), (0.25, 0.28, 0.33, 1))
    elif kind == 1:
        v["page"] = state((0, 0, VW, VH, 22), (0.985, 0.99, 1.0, 1))
        w = width(BOLD, TITLE, 56) + 90
        v["title"] = state((770 - w / 2, 405 - 54, w, 108, 54), (*INK, 1), (770 - w / 2 + 43, 405 + 19, 56), (1, 1, 1, 1))
        spots = [(1040, 190), (1040, 620), (356, 405)]
        leaves = [((1272, 104), (1272, 276)), ((1272, 534), (1272, 706)), ((172, 262), (172, 548))]
        for k in range(3):
            cx, cy = spots[k]
            w = width(SEMI, HEADS[k], 44) + 120
            v[f"pane{k}"] = state((cx - w / 2, cy - 40, w, 80, 40), (*COLOR[k], 0))
            v[f"head{k}"] = state((cx - w / 2, cy - 40, w, 80, 40), (*COLOR[k], 1), (cx - w / 2 + 80, cy + 15, 44), (1, 1, 1, 1))
            v[f"icon{k}"] = state(words=(cx - w / 2 + 44, cy, 46), tone=(1, 1, 1, 1))
            for j in range(2):
                n = k * 2 + j
                lx, ly = leaves[k][j]
                w = width(MED, item_words(n, typed), 34) + 56
                v[f"item{n}"] = state((lx - w / 2, ly - 33, w, 66, 33), (*TINT[k], 1), (lx - w / 2 + 27, ly + 12, 34), (*INK, 1))
    elif kind == 2:
        v["page"] = state((0, 0, VW, VH, 22), (0.10, 0.11, 0.14, 1))
        v["title"] = state((60, 40, 60, 0, 0), (*INK, 0), (62, 66, 32), (1, 1, 1, 0.75))
        for k in range(3):
            cx = 720 + (k - slide) * 1010
            x, y = cx - 470, 104
            v[f"pane{k}"] = state((x, y, 940, 610, 28), (*COLOR[k], 1))
            v[f"head{k}"] = state((x + 70, y + 60, 300, 120, 20), (*COLOR[k], 0), (x + 66, y + 206, 158), (1, 1, 1, 1))
            v[f"icon{k}"] = state(words=(x + 720, y + 330, 350), tone=(1, 1, 1, 1))
            for j in range(2):
                n = k * 2 + j
                yy = y + 388 + j * 92
                v[f"item{n}"] = state((x + 74, yy - 34, 34, 34, 17), (1, 1, 1, 0.45), (x + 134, yy, 58), (1, 1, 1, 1))
    elif kind == 3:
        v["page"] = state((0, 0, VW, VH, 22), (1, 1, 1, 1))
        v["title"] = state((60, 70, 60, 0, 0), (*INK, 0), (60, 88, 56), (*INK, 1))
        for k in range(3):
            x, y = 60 + k * 450, 136
            v[f"pane{k}"] = state((x, y, 420, 620, 22), (*TINT[k], 1))
            v[f"icon{k}"] = state(words=(x + 48, y + 54, 48), tone=(*COLOR[k], 1))
            v[f"head{k}"] = state((x + 82, y + 30, 200, 50, 25), (*COLOR[k], 0), (x + 86, y + 68, 40), (*INK, 1))
            for j in range(2):
                n = k * 2 + j
                yy = y + 112 + j * 168
                v[f"item{n}"] = state((x + 20, yy, 380, 146, 16), (1, 1, 1, 1), (x + 48, yy + 62, 38), (*INK, 1), 1)
    else:
        v["page"] = state((0, 0, VW, VH, 22), (1, 1, 1, 1))
        v["title"] = state((60, 70, 60, 0, 0), (*INK, 0), (60, 88, 56), (*INK, 1))
        bars = [(0.0, 2.6), (1.4, 2.4), (2.1, 2.5), (3.6, 2.4), (4.4, 2.2), (5.6, 2.4)]
        for k in range(3):
            y = 176 + k * 204
            v[f"pane{k}"] = state((40, y, 1360, 190, 20), (*TINT[k], 1))
            v[f"icon{k}"] = state(words=(92, y + 95, 56), tone=(*COLOR[k], 1))
            v[f"head{k}"] = state((134, y + 70, 200, 50, 25), (*COLOR[k], 0), (136, y + 109, 40), (*INK, 1))
            for j in range(2):
                n = k * 2 + j
                a, w = bars[n]
                v[f"item{n}"] = state((306 + a * 134, y + 18 + j * 82, w * 134, 70, 35), (*COLOR[k], 1), (306 + a * 134 + 32, y + 18 + j * 82 + 47, 34), (1, 1, 1, 1))
    return v


ORDER = ["page", "pane0", "pane1", "pane2", "title", "head0", "head1", "head2", "icon0", "icon1", "icon2", *[f"item{n}" for n in range(6)]]
LAG = {"page": 0, "title": 1, **{f"pane{k}": 1 + k * 2 for k in range(3)}, **{f"head{k}": 2 + k * 3 for k in range(3)},
       **{f"icon{k}": 3 + k * 3 for k in range(3)}, **{f"item{n}": 5 + n * 2 for n in range(6)}}


def live(t):
    """States during the main act, and how present each view is."""
    index = max(k for k, at in enumerate(CUTS) if t >= at)
    advance = smooth(t, SLIDE, SLIDE + 24)
    now = view(index, slide=advance)
    if index == 0:
        return now, [1.0, 0, 0, 0, 0]
    before = view(index - 1, slide=1.0)
    mixed = {}
    for name, target in now.items():
        start = CUTS[index] + LAG[name]
        p = spring(t, start, 30, 8.5) if name != "page" else spring(t, start, 34, 11)
        q = clamp((t - start) / 13)
        a, b = before[name], target
        x = a + (b - a) * p
        # Colors and transparency never overshoot. Boxes keep a positive size.
        x[5:9] = a[5:9] + (b[5:9] - a[5:9]) * q
        x[12:16] = a[12:16] + (b[12:16] - a[12:16]) * q
        x[2:5] = np.maximum(x[2:5], 0)
        x[11] = max(x[11], 1)
        # An arc, so crossing objects pass around each other.
        bend = math.sin(math.pi * clamp(p)) * 0.10
        dx, dy = b[9] - a[9], b[10] - a[10]
        if name[:4] in ("item", "head", "icon"):
            x[[0, 9]] += -dy * bend
            x[[1, 10]] += dx * bend
        mixed[name] = x
    fade = clamp((t - CUTS[index]) / 14)
    there = [0.0] * 5
    there[index - 1], there[index] = 1 - clamp(fade * 2), fade
    return mixed, there


# Drawing ---------------------------------------------------------------------------------------

def icon(c, k, x, y, size, tone, accent):
    """Drawn on a 100-unit square around the origin."""
    c.save()
    c.translate(x, y)
    c.scale(size / 100, size / 100)
    p, cut = fill(tone[:3], tone[3]), fill(accent[:3], accent[3])
    if k == 0:  # shop
        fm.rounded(c, -40, -8, 80, 50, 6, p)
        c.save()
        roof = sk.Path()
        roof.moveTo(-38, -42)
        roof.lineTo(38, -42)
        roof.lineTo(48, -12)
        roof.lineTo(-48, -12)
        roof.close()
        c.drawPath(roof, p)
        for j in range(4):
            c.drawCircle(-36 + j * 24, -12, 12, p)
        c.restore()
        fm.rounded(c, 6, 10, 22, 32, 3, cut)
        fm.rounded(c, -30, 10, 26, 18, 3, cut)
    elif k == 1:  # loaf
        loaf = sk.Path()
        loaf.addRoundRect(fm.rect(-46, -22, 92, 52), 26, 26)
        loaf.addRoundRect(fm.rect(-40, 4, 80, 30), 10, 10)
        loaf.setFillType(sk.PathFillType.kWinding)
        c.drawPath(loaf, p)
        for j in range(3):
            c.drawLine(-22 + j * 22 - 5, 4, -22 + j * 22 + 7, -14, fill(accent[:3], accent[3], 6))
    else:  # two people
        for side, z in ((1, 0.86), (-1, 1.0)):
            c.save()
            c.translate(side * 22, 4 if side > 0 else 0)
            c.scale(z, z)
            if side < 0:
                c.drawCircle(0, -20, 23, cut)
                fm.rounded(c, -33, 4, 66, 47, 26, cut)
            c.drawCircle(0, -20, 18, p)
            body = sk.Path()
            body.addRoundRect(fm.rect(-28, 9, 56, 64), 28, 28)
            clip = sk.Path()
            clip.addRect(sk.Rect.MakeLTRB(-40, 0, 40, 40))
            c.drawPath(sk.Op(body, clip, sk.kIntersect_PathOp), p)
            c.restore()
    c.restore()


def shadow(c, x, y, w, h, r, strength, blur=16, drop=10):
    p = sk.Paint(AntiAlias=True, Color4f=color((0.05, 0.07, 0.14), strength), MaskFilter=sk.MaskFilter.MakeBlur(sk.kNormal_BlurStyle, blur))
    c.drawRoundRect(fm.rect(x, y + drop, w, h), r, r, p)


def sheet(c, v, there, typed=0, glow=0.0, typing=None, shade=1.0):
    """Draw one 1440x810 sheet. `there` says how present each view's own furniture is."""
    page = v["page"]
    x, y, w, h, r = page[:5]
    shadow(c, x, y, w, h, r, 0.20 * page[8] * shade, 26, 18)
    c.save()
    hull = sk.Path()
    hull.addRoundRect(fm.rect(x, y, w, h), r, r)
    c.clipPath(hull, True)
    c.drawRect(fm.rect(x, y, w, h), fill(page[5:8], page[8]))
    if there[1] > 0:  # dot grid
        for gx in range(24, 1440, 48):
            for gy in range(21, 810, 48):
                c.drawCircle(gx, gy, 2.2, fill((0.70, 0.75, 0.88), there[1]))
    for k in range(3):
        b = v[f"pane{k}"]
        if b[8] > 0:
            fm.rounded(c, *b[:5], fill(b[5:8], b[8]))
    if there[4] > 0:  # weeks
        for k in range(8):
            gx = 306 + k * 134
            c.drawLine(gx, 176, gx, 774, fill((0.10, 0.13, 0.2), 0.10 * there[4], 2))
            t0 = fm.text(MONO, f"{k + 1:02d}", 24, gx + 10, 158)
            c.drawPath(t0.path, fill((0.35, 0.38, 0.45), there[4]))
        t0 = fm.text(MONO, "Week", 24, 210, 158)
        c.drawPath(t0.path, fill((0.35, 0.38, 0.45), there[4]))
    if there[1] > 0:  # links follow the moving objects
        q = clamp(there[1] * 2.2 - 1.2)
        a = v["title"]
        ax, ay = a[0] + a[2] / 2, a[1] + a[3] / 2
        for k in range(3):
            b = v[f"head{k}"]
            bx, by = b[0] + b[2] / 2, b[1] + b[3] / 2
            link(c, ax, ay, bx, by, COLOR[k], 9, q)
            for j in range(2):
                d = v[f"item{k * 2 + j}"]
                link(c, bx, by, d[0] + d[2] / 2, d[1] + d[3] / 2, COLOR[k], 6, clamp(q * 1.6 - 0.6))
    for name in ORDER[4:]:
        b = v[name]
        if name.startswith("icon"):
            k = int(name[-1])
            behind = np.array([*page[5:8], 1.0])
            for under in (v[f"pane{k}"], v[f"head{k}"] if there[1] else v[f"pane{k}"]):
                behind[:3] = behind[:3] * (1 - under[8]) + under[5:8] * under[8]
            icon(c, k, b[9], b[10], b[11], b[12:16], behind)
            continue
        if b[16] > 0.02:
            shadow(c, *b[:5], 0.13 * b[16], 9, 5)
        if b[8] > 0.003 and b[2] > 0.5:
            fm.rounded(c, *b[:5], fill(b[5:8], b[8]))
        if name == "item3" and glow > 0:  # the change, marked in every view
            tw = width(MED, item_words(3, typed), b[11])
            pad = b[11] * 0.22
            fm.rounded(c, b[9] - pad, b[10] - b[11] * 0.86, tw + 2 * pad, b[11] * 1.14, b[11] * 0.18, fill((1.0, 0.84, 0.20), glow))
        font = BOLD if name == "title" else SEMI if name.startswith("head") else MED
        words = TITLE if name == "title" else HEADS[int(name[-1])] if name.startswith("head") else item_words(int(name[-1]), typed)
        tone = b[12:16].copy()
        if name == "item3" and glow > 0:
            tone[:3] = tone[:3] * (1 - glow) + np.array(INK) * glow
        reveal = 1.0 if typing is None else typing.get(name, 1.0)
        if reveal <= 0:
            continue
        run = fm.text(font, words, max(b[11], 1), b[9], b[10])
        if reveal >= 1:
            c.drawPath(run.path, fill(tone[:3], tone[3]))
        else:
            for piece in run.clusters[: math.ceil(len(run.clusters) * reveal)]:
                c.drawPath(piece.path, fill(tone[:3], tone[3]))
        if name.startswith("item") and there[3] > 0:  # board: what a card carries besides its name
            k = int(name[-1])
            a = there[3]
            tint = COLOR[k // 2]
            for j in range(3):
                c.drawCircle(b[0] + 52 + j * 26, b[1] + 106, 15, fill((1, 1, 1), a))
                c.drawCircle(b[0] + 52 + j * 26, b[1] + 106, 12.5, fill([m * (1 - j * 0.28) + j * 0.28 for m in tint], a if j < 1 + (k * 2 + 1) % 3 else 0))
            fm.rounded(c, b[0] + 190, b[1] + 100, 160, 12, 6, fill((0.90, 0.91, 0.93), a))
            fm.rounded(c, b[0] + 190, b[1] + 100, 160 * (0.35 + (k * 37 % 60) / 100), 12, 6, fill(tint, a))
    c.restore()


def link(c, ax, ay, bx, by, tone, thick, q):
    if q <= 0:
        return
    path = sk.Path()
    path.moveTo(ax, ay)
    path.cubicTo(mix(ax, bx, 0.55), ay, mix(ax, bx, 0.45), by, bx, by)
    if q < 1:
        measure = sk.PathMeasure(path, False)
        part = sk.Path()
        measure.getSegment(0, measure.getLength() * q, part, True)
        path = part
    c.drawPath(path, fill(tone, 1, thick))


def pointer(c, x, y, press=0.0, size=1.0):
    path = sk.Path()
    for k, (px, py) in enumerate(((0, 0), (0, 46), (10.5, 36.5), (18, 54), (26.5, 50.5), (19, 33.5), (33, 33.5))):
        path.moveTo(px, py) if k == 0 else path.lineTo(px, py)
    path.close()
    c.save()
    c.translate(x, y)
    z = size * (1 - 0.14 * press)
    c.scale(z, z)
    c.drawPath(path, sk.Paint(AntiAlias=True, Color4f=color((0, 0, 0), 0.35), MaskFilter=sk.MaskFilter.MakeBlur(sk.kNormal_BlurStyle, 7)))
    c.drawPath(path, fill((1, 1, 1), 1, 7))
    c.drawPath(path, fill(INK))
    c.restore()


# Tabs --------------------------------------------------------------------------------------------

TAB_Y, TAB_H = 986.0, 72.0
_tabs = None


def tabs():
    global _tabs
    if _tabs is None:
        spans = [width(SEMI, name, 32) + 64 for name in VIEWS]
        x, _tabs = (W - sum(spans)) / 2, []
        for w in spans:
            _tabs.append((x, w))
            x += w
    return _tabs


def bar(c, t):
    show = spring(t, B * 2 + 15, 26, 9) * (1 - phase(t, GRID - 8, GRID + 6) ** 2)
    if show <= 0.001:
        return
    places = tabs()
    left, right = places[0][0] - 10, places[-1][0] + places[-1][1] + 10
    c.save()
    c.translate(0, (1 - show) * 170)
    shadow(c, left, TAB_Y - TAB_H / 2, right - left, TAB_H, TAB_H / 2, 0.22, 18, 10)
    fm.rounded(c, left, TAB_Y - TAB_H / 2, right - left, TAB_H, TAB_H / 2, fill(WHITE))
    x, w = places[0]
    active = [1.0, 0, 0, 0, 0]
    for k in range(1, 5):
        if t >= CUTS[k] - 4:
            p = spring(t, CUTS[k] - 4, 22, 9)
            x, w = mix(places[k - 1][0], places[k][0], p), mix(places[k - 1][1], places[k][1], p)
            q = clamp((t - CUTS[k] + 4) / 8)
            active = [0.0] * 5
            active[k - 1], active[k] = 1 - q, q
    fm.rounded(c, x, TAB_Y - TAB_H / 2 + 9, w, TAB_H - 18, (TAB_H - 18) / 2, fill(INK))
    for k, name in enumerate(VIEWS):
        run = fm.text(SEMI, name, 32, places[k][0] + 32, TAB_Y + 11)
        a = active[k]
        c.drawPath(run.path, fill([m * (1 - a) + a for m in (0.30, 0.33, 0.38)]))
    c.restore()


def cursor(t):
    """Position, press and visibility."""
    places = tabs()
    keys = [(B * 2 + 24, 1500, 1160)]
    for k in range(1, 5):
        x = places[k][0] + places[k][1] * 0.62
        keys += [(CUTS[k] - 8, x, TAB_Y + 8), (CUTS[k] + 14, x + 6, TAB_Y + 14)]
    cell = CELLS[0]
    z = cell[2] / VW
    rest = (cell[0] + (DOC_X + 66 + width(MED, "Rye", 36) + 26) * z, cell[1] + (214 + 190 + 98 + 52 - 8) * z)
    keys += [(GRID + 4, W / 2 + 300, 930), (EDIT - 14, *rest), (EDIT - 2, *rest), (EDIT + 34, rest[0] + 230, rest[1] + 90)]
    x, y = keys[0][1:]
    for (t0, x0, y0), (t1, x1, y1) in zip(keys, keys[1:]):
        if t >= t0:
            p = smooth(t, t0, t1)
            bow = math.sin(math.pi * p) * 0.10
            x, y = mix(x0, x1, p) + (y1 - y0) * bow, mix(y0, y1, p) - (x1 - x0) * bow
    press = max(math.exp(-((t - at) / 3.2) ** 2) for at in [*CUTS[1:], EDIT - 10])
    if t < EDIT - 10:
        for at in CUTS[1:]:
            if at < t < at + 30:
                press = math.exp(-((t - at) / 5) ** 2)
    return x, y, press


# Stage --------------------------------------------------------------------------------------------

MAIN = (W / 2 - 700, 96.0, 1400.0)  # x, y, width of the sheet during the main act
_cw, _gap = 562.0, 34.0
_left, _top = (W - 3 * _cw - 2 * _gap) / 2, (H - 2 * _cw * VH / VW - _gap) / 2
CELLS = [(_left + col * (_cw + _gap), _top + row * (_cw * VH / VW + _gap), _cw) for col, row in ((1, 0), (2, 0), (0, 1), (1, 1), (2, 1))]


def headline(c, lines, size, x, y, t, start, leave=None, lead=0.92):
    for n, line in enumerate(lines):
        run = fm.text("Barlow-Bold.ttf", line, size, x, y + n * size * lead, tracking=-0.018)
        for i, piece in enumerate(run.clusters):
            p = out(t, start + n * 10 + i * 1.3, start + n * 10 + i * 1.3 + 26)
            q = phase(t, leave + i * 0.6, leave + i * 0.6 + 12) ** 2 if leave else 0
            if p <= 0 or q >= 1:
                continue
            c.save()
            c.clipRect(sk.Rect.MakeLTRB(0, y + n * size * lead - size * 0.86, W, y + n * size * lead + size * 0.24), True)
            c.translate(0, (1 - p) * size * 1.12 - q * size * 1.12)
            c.drawPath(piece.path, fill(INK))
            c.restore()


def draw(c, t):
    t = max(t, 0.0)
    index = max(k for k, at in enumerate(CUTS) if t >= at)
    base = np.array(STAGE[index])
    c.drawColor(color(base))
    if index and t < CUTS[index] + 40:  # the new stage color opens from the pressed tab
        place = tabs()[index]
        x, y = place[0] + place[1] / 2, TAB_Y
        c.drawColor(color(STAGE[index - 1]))
        c.drawCircle(x, y, 2100 * out(t, CUTS[index], CUTS[index] + 40, 3), fill(base))
    if t >= GRID:
        q = smooth(t, GRID, GRID + 26)
        c.drawColor(color(STAGE[4]))
        c.drawCircle(W / 2, H / 2, 1300 * q, fill(STAGE[0]))

    if t < GRID:
        headline(c, ["One", "document."], 166, 120, 520, t, -26, B * 3 + 18)
        slide_in = smooth(t, B * 3 + 18, B * 4 + 6)
        x = mix(MAIN[0] + 330, MAIN[0], slide_in)
        v, there = live(t)
        typing = None
        if t < B * 4:
            typing = {"title": clamp((t + 14) / 26)}
            for k in range(3):
                typing[f"head{k}"] = clamp((t - 14 - k * 15) / 7)
                for j in range(2):
                    typing[f"item{k * 2 + j}"] = clamp((t - 20 - k * 15 - j * 6) / 9)
            for k in range(3):
                v[f"icon{k}"][11] *= max(0.001, spring(t, 13 + k * 15, 18, 7))
                for j in range(2):
                    grow = max(0.0, spring(t, 19 + k * 15 + j * 6, 16, 7))
                    b = v[f"item{k * 2 + j}"]
                    cx, cy = b[0] + b[2] / 2, b[1] + b[3] / 2
                    b[2:5] *= grow
                    b[0], b[1] = cx - b[2] / 2, cy - b[3] / 2
        press = sum(math.exp(-((t - at - 4) / 5) ** 2) for at in CUTS[1:]) * 0.012
        z = MAIN[2] / VW * (1 - press)
        c.save()
        c.translate(x + MAIN[2] / 2, MAIN[1] + VH * MAIN[2] / VW / 2)
        c.scale(z, z)
        c.translate(-VW / 2, -VH / 2)
        sheet(c, v, there, typing=typing)
        c.restore()
        bar(c, t)
    else:
        push = 1 + 0.035 * smooth(t, EDIT - 20, FRAMES)
        c.save()
        c.translate(W / 2, H / 2)
        c.scale(push, push)
        c.translate(-W / 2, -H / 2)
        headline(c, ["Every", "view."], 182, _left - 6, _top + 130, t, GRID + 22)
        typed = int(clamp((t - EDIT) / TYPE, 0, len(MORE)))
        for k in (0, 1, 2, 3, 4):
            p = spring(t, GRID + (4 - k) * 2.0, 40, 9.5)
            cell = CELLS[k]
            x, y, w = (mix(MAIN[i], cell[i], p) for i in range(3))
            z = w / VW
            c.save()
            c.translate(x, y)
            c.scale(z, z)
            there = [0.0] * 5
            there[k] = 1.0
            glow = clamp((t - EDIT) / 5)
            bump = 1 + 0.018 * math.exp(-max(0, t - EDIT) / 14) * math.sin(max(0, t - EDIT) * 0.5) * (t >= EDIT)
            c.translate(VW / 2, VH / 2)
            c.scale(bump, bump)
            c.translate(-VW / 2, -VH / 2)
            sheet(c, view(k, typed=typed, slide=1.0, wide=True), there, typed=typed, glow=glow, shade=1.0 if k == 4 else clamp(p * 1.6 - 0.6))
            if k == 0 and t > EDIT - 8 and (t < EDIT + TYPE * len(MORE) or (t // 30) % 2 == 0):  # caret
                tw = width(MED, item_words(3, typed), 36)
                fm.rounded(c, DOC_X + 66 + tw + 7, 214 + 190 + 98 + 52 - 34, 5, 44, 2, fill(COLOR[0]))
            c.restore()
        c.restore()
        bar(c, t)
    if B * 2 + 24 < t:
        x, y, press = cursor(t)
        pointer(c, x, y, press, 1.0)


_surface = None


def frame(f):
    global _surface
    if _surface is None:
        _surface = fm.Surface(W, H)
    moving = any(0 <= f - at < 34 for at in (*CUTS, SLIDE, GRID, GRID + 20)) or 0 <= f - B * 3 - 14 < 30
    return fm.exposed(lambda t: _surface.draw(lambda c: draw(c, t))[:, :, :3], f, 6 if moving else 2, 0.45)


# Sound -------------------------------------------------------------------------------------------

def sound():
    d = s.Desk(FRAMES, FPS, {"room": s.room(0.9, 7000, 701, 0.01), "far": s.room(2.4, 5200, 702, 0.02)})
    roots = [("F2", ("A3", "C4", "E4", "G4")), ("D2", ("F3", "A3", "C4", "E4")), ("Bb1", ("D4", "F4", "A4", "C5")), ("C2", ("E4", "G4", "Bb4", "D5"))]
    for beat in range(24):
        at = beat * B
        root, chord = roots[(beat // 4) % 4]
        if 4 <= beat < 15 or 18 <= beat < 23:
            d.play(s.kick(0.3, 48, 150, 0.25, 30), at, -9, 0)
        if 4 <= beat < 15 and beat % 2:
            d.play(s.clap(0.14, 710), at, -21, 0.1, room=-10)
        if 2 <= beat < 23:
            for k in range(2):
                d.play(s.hat(0.03, 711 + beat * 2 + k), at + 15 * k + 7.5, -26, 0.3 * (-1) ** k)
        if beat < 23:
            d.play(s.marimba(root, 0.5, 0.35), at, -13, 0, room=-18)
        n = chord[(beat * 3) % 4]
        d.play(s.marimba(n, 0.6, 0.7), at + 15, -17, 0.35 * (-1) ** beat, room=-10, far=-14)
        d.play(s.marimba(chord[(beat * 3 + 2) % 4], 0.5, 0.6), at + 22.5, -20, -0.4 * (-1) ** beat, room=-10, far=-14)
    for k in range(6):  # lines of the document
        d.play(s.tick(1500 + 120 * k, 0.03, 720 + k), 14 + k * 7.5, -19, 0.35, room=-14)
    for n, at in enumerate(CUTS[1:]):
        d.play(s.add(s.tick(900, 0.03, 730), 0.6 * s.tick(2600, 0.02, 731)), at - 3, -9, 0.1, room=-16)
        d.play(s.paint(0.42, lambda p: 500 + 2600 * p ** 0.7, 0.8, lambda p: np.sin(np.pi * p) ** 1.6, 732 + n), at, -20, (-0.4, 0.5) if n % 2 else (0.5, -0.4), room=-12)
        chord = roots[(at // B // 4) % 4][1]
        for j in range(6):  # objects landing
            d.play(s.marimba(chord[j % 4][:-1] + str(int(chord[j % 4][-1]) + 1), 0.35, 0.9), at + 12 + j * 2.4, -22, -0.6 + 0.24 * j, room=-8)
    d.play(s.paint(0.35, lambda p: 900 + 900 * p, 0.7, lambda p: np.sin(np.pi * p) ** 2, 740), SLIDE + 2, -21, (0.6, -0.6), room=-12)
    d.play(s.paint(0.9, lambda p: 300 + 3000 * p ** 1.4, 0.9, lambda p: np.sin(np.pi * p ** 0.7) ** 1.6, 741), GRID - 4, -23, 0, far=-10)
    for k in range(5):
        d.play(s.bell(("F5", "A5", "C6", "E6", "G6")[k], 1.0, 0.5), GRID + 14 + k * 4, -23, -0.7 + 0.35 * k, far=-6)
    d.play(s.add(s.tick(900, 0.03, 742), 0.6 * s.tick(2600, 0.02, 743)), EDIT - 11, -10, 0, room=-16)
    rng = np.random.default_rng(744)
    for k in range(len(MORE)):
        d.play(s.tick(1300 + rng.uniform(0, 700), 0.025, 745 + k), EDIT + k * TYPE, -14, 0, room=-16)
    for k, n in enumerate(("F4", "A4", "C5", "E5", "G5")):  # five views, one chord
        d.play(s.add(s.marimba(n, 1.8), 0.7 * s.bell(n, 2.6, 0.6)), EDIT, -18, -0.8 + 0.4 * k, far=-6)
    for k, n in enumerate(("F4", "A4", "C5", "F5")):
        d.play(s.add(s.marimba(n, 2.0), 0.5 * s.bell(n, 2.4, 0.5)), B * 23, -19, -0.5 + 0.33 * k, far=-6)
    d.play(s.marimba("F2", 1.0, 0.4), B * 23, -13, 0)
    return s.master(d.mix(), end=0.25)
