"""Where the tools, fonts and heavy intermediates live. Nothing here is committed."""

import os
import sys
from pathlib import Path

CACHE = Path(os.environ.get("MOTION_CACHE", Path.home() / ".cache" / "motion-samples"))
FONTS = CACHE / "fonts"
STUDIO = CACHE / "cinetic-studio" / "scripts"
ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "out"
BLENDER = os.environ.get("BLENDER", "/Applications/Blender.app/Contents/MacOS/Blender")

if str(STUDIO) not in sys.path:
    sys.path.insert(0, str(STUDIO))


def work(name: str) -> Path:
    folder = CACHE / "work" / name
    folder.mkdir(parents=True, exist_ok=True)
    return folder
