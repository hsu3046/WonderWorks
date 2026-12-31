"""Keep only the interface glyphs of the SIL OFL fonts, with new family names."""

import shutil
import sys
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

source = Path(sys.argv[1])
root = Path(__file__).resolve().parents[1]
out = root / "public/type"
out.mkdir(exist_ok=True)
alphabet = (root / "index.html").read_text() + "".join(p.read_text() for p in (root / "src").glob("*.ts"))
alphabet += (root / "SOURCE_NOTICE.md").read_text()
latin = "".join(chr(i) for i in range(32, 256)) + "·←↑↓→×＋−…“”‘’—–°"
hangul = "".join(c for c in set(alphabet) if ord(c) > 255)
for family, name, axes in [
    ("Newsreader", "FieldRoman", {"opsz": 28, "wght": 505}),
    ("Newsreader-Italic", "FieldItalic", {"opsz": 16, "wght": 460}),
    ("Pretendard", "FieldSans", {"wght": (400, 700)}),
]:
    f = TTFont(source / (family + ".ttf"))
    instantiateVariableFont(f, axes, inplace=True)
    for entry in f["name"].names:
        if entry.nameID in [1, 3, 4, 6, 16, 21, 25]:
            entry.string = name.encode(entry.getEncoding())
    opt = subset.Options()
    opt.name_IDs = [0, 1, 2, 3, 4, 5, 6, 13, 14, 16, 17, 25]
    sub = subset.Subsetter(options=opt)
    sub.populate(text=latin + (hangul if name == "FieldSans" else ""))
    sub.subset(f)
    f.flavor = "woff2"
    f.save(out / (name + ".woff2"))
for n in ["Newsreader", "Pretendard"]:
    shutil.copyfile(source / (n + ".txt"), out / (n + "-OFL.txt"))
