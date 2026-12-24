"""Draws the picture at the top of the README, `.github/header.svg`: one wire from its K to the four strokes of 黒.

    python -m pip install fonttools brotli && python site/press/header.py

Letters are drawn as shapes: a picture on GitHub loads no fonts. It moves by CSS alone, and stands still for whoever
asked for less motion.
"""
import re
from pathlib import Path

from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

SITE = Path(__file__).resolve().parent.parent
RED, INK, LIGHT = "#ff3a1d", "#0a0a0c", "#fff4ef"
W, H = 1280, 428

dela = TTFont(SITE / "fonts/dela.woff2")
saira = {w: instantiateVariableFont(TTFont(SITE / "fonts/saira.woff2"), {"wght": w}) for w in (500, 600, 700)}


def words(font, text, x, y, size, tracking=0.0):
    """`text` as one path, its baseline at (x, y); and where it ends."""
    scale, cmap, glyphs = size / font["head"].unitsPerEm, font.getBestCmap(), font.getGlyphSet()
    pen = SVGPathPen(glyphs, ntos=lambda n: f"{n:.1f}".rstrip("0").rstrip("."))
    for char in text:
        glyph = cmap[ord(char)]
        glyphs[glyph].draw(TransformPen(pen, (scale, 0, 0, -scale, x, y)))
        x += font["hmtx"][glyph][0] * scale + tracking * size
    return pen.getCommands(), x - tracking * size


# 黒, as in kuro.svg: its body, and the four strokes it stands on. The last is one shape with the body there.
KURO = re.search(r' d="([^"]+)"', (SITE / "press/kuro.svg").read_text())[1]
STROKES = [
    "M108 182Q167 177 255 177Q266 176 287 176Q283 118 275 78Q267 39 251 -7Q129 11 14 21Q54 63 73 98Q92 133 108 182Z",
    "M467 180 478 128Q495 56 503 6Q404 6 302 -5Q308 121 307 173Q359 172 467 180Z",
    "M656 185Q676 152 698 104Q719 55 733 6Q644 7 535 -5Q526 41 513 94Q500 147 491 172Q600 178 656 185Z",
    "M686 170Q786 184 844 196H856L896 146Q946 85 982 35Q886 22 777 -4Q757 38 734 82Q712 127 686 170Z",
]
FEET = [(136, 24), (404, 14), (634, 14), (872, 34)]
K0, X0, Y0 = 0.42, 814, 34
at = lambda x, y: (X0 + (x - 14) * K0, Y0 + (743 - y) * K0)
kuro = f'transform="translate({X0 - 14 * K0:.2f} {Y0 + 743 * K0:.2f}) scale({K0} {-K0})"'

# The wire: out of the K, down, along the foot of the picture, and up into each stroke.
LEFT, FOOT, BEND, START, OUTLET = 50, 388, 12, 116, 103
feet = [at(*foot) for foot in FEET]
routes = [
    f"M{START} {OUTLET}H{LEFT + BEND}Q{LEFT} {OUTLET} {LEFT} {OUTLET + BEND}V{FOOT - BEND}Q{LEFT} {FOOT} {LEFT + BEND} {FOOT}H{x - BEND:.1f}Q{x:.1f} {FOOT} {x:.1f} {FOOT - BEND}V{y:.1f}"
    for x, y in feet
]
curve = BEND * 1.62
length = [
    (START - LEFT - BEND) + curve + (FOOT - OUTLET - 2 * BEND) + curve + (x - LEFT - 2 * BEND) + curve + (FOOT - BEND - y) for x, y in feet
]

# One beat: the goal goes out, splits, and wakes each stroke as it gets there; then the answers come back to the K.
BEAT, SPEED, PULSE, HOLD = 7.0, 640.0, 46, 1.1
OUT = [run / SPEED for run in length]
turn = max(OUT) + HOLD
part = lambda seconds: f"{100 * seconds / BEAT:.2f}%"
css = [
    f".wire{{fill:none;stroke:{INK};stroke-width:13}}",
    f".go,.back{{fill:none;stroke-width:5;stroke-linecap:butt;stroke-dasharray:{PULSE} 9999;stroke-dashoffset:{PULSE + 1}}}",
    f".go{{stroke:{RED}}}.back{{stroke:{LIGHT}}}.lit{{fill:{LIGHT};opacity:0}}",
    "@media (prefers-reduced-motion:no-preference){",
]
for n, (run, out) in enumerate(zip(length, OUT)):
    css += [
        f".go.r{n}{{animation:go{n} {BEAT}s linear infinite}}.back.r{n}{{animation:back{n} {BEAT}s linear infinite}}"
        f".lit.r{n}{{animation:lit{n} {BEAT}s steps(1) infinite}}",
        f"@keyframes go{n}{{0%{{stroke-dashoffset:{PULSE}}}{part(out + PULSE / SPEED)},100%{{stroke-dashoffset:{-run - 4:.0f}}}}}",
        f"@keyframes back{n}{{0%,{part(turn)}{{stroke-dashoffset:{-run - 4:.0f}}}"
        f"{part(turn + out + PULSE / SPEED)},100%{{stroke-dashoffset:{PULSE}}}}}",
        f"@keyframes lit{n}{{0%{{opacity:0}}{part(out)}{{opacity:1}}{part(out + 0.09)}{{opacity:0}}{part(out + 0.16)}{{opacity:1}}"
        f"{part(turn)}{{opacity:0}}}}",
    ]
home = turn + min(OUT)
css += [
    f".home{{animation:home {BEAT}s steps(1) infinite}}",
    f"@keyframes home{{0%{{opacity:0}}{part(home)}{{opacity:1}}{part(home + 0.09)}{{opacity:0}}{part(home + 0.16)}{{opacity:1}}"
    f"{part(turn + max(OUT) + 0.35)}{{opacity:0}}}}",
    "}",
]

first, after = words(dela, "K", 98, 152, 130)
name, _ = words(dela, "urowire", after - 0.03 * 130, 152, 130, -0.03)
line, _ = words(saira[700], "Nobody thinks in threads.", 104, 216, 44, -0.005)
more, _ = words(saira[600], "An infinite grid for your agents.", 104, 258, 30)
tag, end = words(saira[600], "A plugin for Pi Roam", 153, 317, 25)
pi = re.search(r"<path.*</svg>", (SITE / "assets/pi/pi-logo-on-dark.svg").read_text())[0].replace("</svg>", "")

svg = f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}" role="img" aria-labelledby="t d">
<title id="t">Kurowire</title><desc id="d">Nobody thinks in threads. An infinite grid for your agents, a plugin for Pi Roam. One wire runs from its K and splits into the four strokes of 黒.</desc>
<style>{"".join(css)}</style>
<rect width="{W}" height="{H}" fill="{RED}"/>
<path fill="{INK}" {kuro} d="{KURO}"/>
{"".join(f'<path class="lit r{n}" {kuro} d="{stroke}"/>' for n, stroke in enumerate(STROKES))}
{"".join(f'<path class="wire" d="{route}"/>' for route in routes)}
{"".join(f'<path class="go r{n}" d="{route}"/><path class="back r{n}" d="{route}"/>' for n, route in enumerate(routes))}
<path fill="{INK}" d="{first}"/><path class="lit home" d="{first}"/><path fill="{INK}" d="{name}"/><path fill="{INK}" d="{line}"/><path fill="{INK}" d="{more}"/>
<path fill="{INK}" d="M104 284H{end + 17:.0f}V334H104Z"/><g transform="translate(115 295) scale(.05)">{pi}</g><path fill="#fff" d="{tag}"/>
</svg>
"""
out = SITE.parent / ".github/header.svg"
out.parent.mkdir(exist_ok=True)
out.write_text(svg)
print(out, f"{len(svg) / 1024:.0f} KB", f"out {max(OUT):.1f}s, back by {turn + max(OUT):.1f}s of {BEAT}s")
