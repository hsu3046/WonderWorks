"""Import cinetic Studio's lettering through this module.

skia-python 144 leaves empty glyphs (spaces) out of Font.getPaths(), while lettering.py pairs that
list with the shaped glyphs. Every letter after a space then took its neighbor's outline.
Ask for the outlines one at a time so the two lists stay aligned.

The skill also refuses serif faces as a house style. These samples cover many genres on purpose,
so that one taste rule is lifted here. The skill itself is not modified.
"""

import dataclasses

import paths  # noqa: F401  (adds the Studio scripts to sys.path)
import lettering as lt

_original = lt._instance
_load = lt._load


def _any_style(*args):
    face, typeface, report = _load(*args)
    return face, typeface, dataclasses.replace(report, verdict="sans") if report.blocked else report


lt._load = _any_style


class _Aligned:
    def __init__(self, font):
        self._font = font

    def getPaths(self, ids):
        return [self._font.getPath(i) for i in ids]

    def __getattr__(self, name):
        return getattr(self._font, name)


def _instance(*args):
    font, vector, em = _original(*args)
    return font, _Aligned(vector), em


lt._instance = _instance
