"""Export the lettering used by the 3D scenes of sample 01."""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "common"))
import paths  # noqa: E402
import outlines  # noqa: E402

CONDENSED = "BarlowCondensed-Black.ttf"
TOY = {"axes": {"wght": 700, "wdth": 100, "opsz": 96}, "tracking": 0.06}

outlines.export(
    {
        "noir1": (CONDENSED, "SAME QUESTION.", {"tracking": 0.02}),
        "noir2": (CONDENSED, "DIFFERENT ANSWERS.", {"tracking": 0.02}),
        "noirq": (CONDENSED, "?", {}),
        "toy1": ("BricolageGrotesque.ttf", "Same question.", TOY),
        "toy2": ("BricolageGrotesque.ttf", "Different answers.", TOY),
        "arena1": (CONDENSED, "SAME QUESTION.", {"tracking": 0.01}),
        "arena2": (CONDENSED, "DIFFERENT ANSWERS.", {"tracking": 0.01}),
        "arenaq": (CONDENSED, "?", {}),
    },
    paths.work("01") / "glyphs.json",
)
