"""Shape text with HarfBuzz (cinetic Studio's lettering) and export the outlines for Blender.

Every glyph becomes closed cubic contours in em units, y up, with its pen position in the line,
so Blender gets the same kerning as the 2D renderer.
"""

import json
from pathlib import Path

import skia as sk

import paths
from lettering_fix import lt


def _lerp(a, b, t):
    return a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t


def contours(path: sk.Path, scale: float) -> list:
    """[[co, left handle, right handle], ...] per contour."""
    result, points, pen = [], [], (0.0, 0.0)

    def close():
        nonlocal points
        if len(points) > 1:
            first, last = points[0], points[-1]
            if abs(first[0][0] - last[0][0]) < 1e-4 and abs(first[0][1] - last[0][1]) < 1e-4:
                first[1] = last[1]
                points.pop()
            result.append(points)
        points = []

    for verb, pts in path:
        p = [(q.x() * scale, -q.y() * scale) for q in pts]
        if verb == sk.Path.kMove_Verb:
            close()
            pen = p[0]
            points = [[pen, None, None]]
        elif verb == sk.Path.kLine_Verb:
            end = p[-1]
            if abs(end[0] - pen[0]) + abs(end[1] - pen[1]) > 1e-6:
                points[-1][2] = _lerp(pen, end, 1 / 3)
                points.append([end, _lerp(end, pen, 1 / 3), None])
            pen = end
        elif verb == sk.Path.kQuad_Verb:
            c, end = p[-2], p[-1]
            points[-1][2] = _lerp(pen, c, 2 / 3)
            points.append([end, _lerp(end, c, 2 / 3), None])
            pen = end
        elif verb == sk.Path.kCubic_Verb:
            a, b, end = p[-3], p[-2], p[-1]
            points[-1][2] = a
            points.append([end, b, None])
            pen = end
        elif verb == sk.Path.kClose_Verb:
            close()
    close()
    for ring in result:
        for i, (co, left, right) in enumerate(ring):
            before, after = ring[i - 1][0], ring[(i + 1) % len(ring)][0]
            ring[i][1] = left or _lerp(co, before, 1 / 3)
            ring[i][2] = right or _lerp(co, after, 1 / 3)
    return result


def fatten(path: sk.Path, amount: float) -> sk.Path:
    """Grow an outline evenly by amount (font units) with round corners."""
    pen = sk.Paint(Style=sk.Paint.kStroke_Style, StrokeWidth=amount * 2,
                   StrokeJoin=sk.Paint.kRound_Join, StrokeCap=sk.Paint.kRound_Cap)
    edge = sk.Path()
    pen.getFillPath(path, edge)
    return sk.Simplify(sk.Op(path, sk.Simplify(edge), sk.PathOp.kUnion_PathOp))


def export(runs: dict, output: Path) -> None:
    """runs = {key: (font file name, text, {"tracking": .., "axes": .., "fatten": ems})}"""
    data = {}
    for key, (font, text, options) in runs.items():
        options = dict(options)
        grow = options.pop("fatten", 0)
        line = lt.shape(str(paths.FONTS / font), text, **options)
        em = line._em
        glyphs = []
        for start, stop, pen, advance, outline in line._groups:
            if outline.isEmpty():
                continue
            # Variable fonts overlap their strokes. One clean outline keeps fills and remeshing valid.
            outline = sk.Simplify(outline)
            if grow:
                outline = fatten(outline, grow * em)
            box = outline.computeTightBounds()
            glyphs.append({
                "text": text[start:stop],
                "index": start,
                "word": text[:start].count(" "),
                "box": [box.left() / em, -box.bottom() / em, box.right() / em, -box.top() / em],
                "contours": contours(outline, 1 / em),
            })
        data[key] = {"text": text, "width": line._width / em, "glyphs": glyphs}
    output.write_text(json.dumps(data), encoding="utf8")
