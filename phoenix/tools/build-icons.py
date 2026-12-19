"""Builds phoenix/fonts/discord-rice-icons.ttf: the home logos and the folder icon as a small font.

Sunbird's theme rules can draw text but not pictures, so the drawings the old theme uses as masks become
glyphs here. They are read from discord-rice.theme.css (the `--<name>-logo` and `--folder-glyph` lines), so
that file stays the one place they live. Needs fonttools (`pip install fonttools`).

    python phoenix/tools/build-icons.py

Prints the character each drawing got; phoenix/discord-rice.js and the Phoenix theme use those.
"""

import re
import sys
from pathlib import Path
from urllib.parse import unquote

from fontTools.fontBuilder import FontBuilder
from fontTools.pens.cu2quPen import Cu2QuPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.svgLib.path import parse_path

ROOT = Path(__file__).resolve().parents[2]
THEME = ROOT / "discord-rice.theme.css"
OUT = ROOT / "phoenix" / "fonts" / "discord-rice-icons.ttf"

EM = 1000
FIRST = 0xE000  # private use area
# the order is the order of the characters: add new ones at the end, so the old ones keep theirs
NAMES = [
    "folder", "arch", "alpine", "artix", "cachyos", "debian", "endeavouros", "fedora", "garuda", "gentoo",
    "kali", "manjaro", "mint", "nixos", "nobara", "opensuse", "popos", "tux", "ubuntu", "void", "zorin",
]


def drawings(css: str) -> dict[str, tuple[float, list[str]]]:
    """name -> (viewBox size, path data) for every drawing in the theme."""
    found = {}
    for name, uri in re.findall(r"--([a-z0-9]+)-(?:logo|glyph):\s*url\(\"data:image/svg\+xml,([^\"]+)\"\)", css):
        svg = unquote(uri)
        box = re.search(r"viewBox='([^']+)'", svg)
        size = float(box.group(1).split()[3]) if box else 24.0
        if "fill-rule" in svg or re.search(r"<(circle|rect|polygon|ellipse)", svg):
            sys.exit(f"{name}: the drawing uses something this script does not read")
        found[name] = (size, re.findall(r"<path[^>]*\sd='([^']+)'", svg))
    return found


def main() -> None:
    found = drawings(THEME.read_text(encoding="utf-8"))
    missing = [name for name in NAMES if name not in found]
    extra = [name for name in found if name not in NAMES]
    if missing or extra:
        sys.exit(f"not in the theme: {missing}; not in NAMES: {extra}")

    glyphs = {".notdef": TTGlyphPen(None).glyph()}
    cmap = {}
    for index, name in enumerate(NAMES):
        size, paths = found[name]
        pen = TTGlyphPen(None)
        # SVG's y grows downwards, a font's upwards; the drawing fills the em square
        scale = EM / size
        flipped = TransformPen(Cu2QuPen(pen, max_err=0.5), (scale, 0, 0, -scale, 0, EM))
        for data in paths:
            parse_path(data, flipped)
        glyphs[name] = pen.glyph()
        cmap[FIRST + index] = name

    builder = FontBuilder(EM, isTTF=True)
    builder.setupGlyphOrder(list(glyphs))
    builder.setupCharacterMap(cmap)
    builder.setupGlyf(glyphs)
    builder.setupHorizontalMetrics({name: (EM, 0) for name in glyphs})
    # the em square is the whole line, so a glyph fills a box of font-size by font-size
    builder.setupHorizontalHeader(ascent=EM, descent=0)
    builder.setupOS2(sTypoAscender=EM, sTypoDescender=0, sTypoLineGap=0, usWinAscent=EM, usWinDescent=0)
    builder.setupNameTable({"familyName": "discord-rice icons", "styleName": "Regular"})
    builder.setupPost()
    OUT.parent.mkdir(parents=True, exist_ok=True)
    builder.save(OUT)

    print(f"{OUT.relative_to(ROOT)}: {OUT.stat().st_size} bytes")
    for index, name in enumerate(NAMES):
        print(f"  U+{FIRST + index:04X}  {name}")


if __name__ == "__main__":
    main()
