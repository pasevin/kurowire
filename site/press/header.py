"""Draws the picture at the top of the README, `.github/header.svg`: one wire from its K to the four strokes of 黒, and
Kuro, who wakes up when something comes through it.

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
css += ["}"]
home = turn + min(OUT)

# Kuro's eyes, as in ../src/character.ts. They open when its first foot lights up, look at what comes in, go with the
# answers as they leave, and are glad when these are home. Then it sleeps again.
EYES = [(335.5, 176.5), (666.5, 176.5)]
box = lambda x, y, w, h: f"M{x} {y}h{w}v{h}h{-w}Z"
wakes, sleeps = min(OUT) + 0.12, BEAT - 0.34
looks = [(0, 0, 0), (wakes, 0, 0), (wakes + 0.2, -6, 20), (max(OUT) + 0.2, 4, 23), (turn - 0.6, 0, 0), (turn - 0.3, 0, 0)]
looks += [(turn + 0.1, -27, 20), (home - 0.5, -28, 4), (home + 1, -26, 4), (sleeps, 0, 0)]
spot = lambda x, y: f"transform:translate({x}px,{y}px)"
LID = "transform:scaleY(1)", "transform:scaleY(0)"
css += [
    ".lid{transform-box:fill-box;transform-origin:50% 0;transform:scaleY(0)}.look{transform:translate(-26px,8px)}.glad{opacity:0}",
]
moving = [
    f".lid{{animation:lid {BEAT}s ease-in-out infinite}}.look{{animation:look {BEAT}s ease-in-out infinite}}"
    f".glad{{animation:glad {BEAT}s steps(1) infinite}}",
    f"@keyframes lid{{0%,{part(wakes)}{{{LID[0]}}}{part(wakes + 0.16)},{part(turn - 0.5)}{{{LID[1]}}}{part(turn - 0.42)}{{{LID[0]}}}"
    f"{part(turn - 0.32)},{part(sleeps)}{{{LID[1]}}}{part(sleeps + 0.2)},100%{{{LID[0]}}}}}",
    "@keyframes look{" + "".join(f"{part(t)}{{{spot(x, y)}}}" for t, x, y in looks) + f"100%{{{spot(0, 0)}}}}}",
    f"@keyframes glad{{0%{{opacity:0}}{part(home + 0.12)}{{opacity:1}}{part(home + 1.02)}{{opacity:0}}}}",
]
eyes = "".join(
    f'<g transform="translate({X0 + (x - 14) * K0:.2f} {Y0 + (y - 17) * K0:.2f}) scale({K0})">'
    f'<path fill="{RED}" d="{box(-61.5, -57.5, 123, 115)}"/><g class="look"><path fill="{INK}" d="{box(-31, -31, 62, 62)}"/>'
    f'<path fill="{RED}" d="{box(-22, -22, 17, 17)}"/></g><path class="lid" fill="{INK}" d="{box(-63, -38.5, 126, 77)}"/>'
    f'<g class="glad"><path fill="{INK}" d="{box(-63, -59, 126, 118)}"/><path fill="{RED}" d="M-66 44L0 -34L66 44L51 59L0 -2L-51 59Z"/></g></g>'
    for x, y in EYES
)
css += [
    "@media (prefers-reduced-motion:no-preference){",
    *moving,
    "}",
    "@media (prefers-reduced-motion:no-preference){",
    f".home{{animation:home {BEAT}s steps(1) infinite}}",
    f"@keyframes home{{0%{{opacity:0}}{part(home)}{{opacity:1}}{part(home + 0.09)}{{opacity:0}}{part(home + 0.16)}{{opacity:1}}"
    f"{part(turn + max(OUT) + 0.35)}{{opacity:0}}}}",
    "}",
]

first, after = words(dela, "K", 98, 152, 130)
name, _ = words(dela, "urowire", after - 0.03 * 130, 152, 130, -0.03)
line, _ = words(saira[700], "Break out of threads.", 104, 212, 42, -0.005)
more, _ = words(saira[700], "Create your own workflow.", 104, 258, 42, -0.005)
tag, end = words(saira[600], "A plugin for Pi Roam", 153, 317, 25)
pi = re.search(r"<path.*</svg>", (SITE / "assets/pi/pi-logo-on-dark.svg").read_text())[0].replace("</svg>", "")

svg = f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}" role="img" aria-labelledby="t d">
<title id="t">Kurowire</title><desc id="d">Break out of threads. Create your own workflow. A plugin for Pi Roam. One wire runs from its K and splits into the four strokes of 黒, whose eyes open when something comes through it.</desc>
<style>{"".join(css)}</style>
<rect width="{W}" height="{H}" fill="{RED}"/>
<path fill="{INK}" {kuro} d="{KURO}"/>{eyes}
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
