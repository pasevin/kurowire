"""The film's music and its sounds, on the beats film.ts moves to (beats.json).

    python score.py guide.wav --music            the music alone, as played here
    python takes.py guide.wav takes              the same, recorded again by a music model that keeps to it
    python score.py --take takes/best.wav        out/<story>.wav, which render.mjs puts under the pictures

`--story opening-day` (what it is without) or `--story 184-days`: stories.ts has them. They share all but both ends.

Needs what sound.py says it needs. Without a take the film gets what was played here.

The music does what the film shows. Four agents join, each with one note: D, A, E, F. Those four are the theme: alone on
a piano while one sentence is typed, then a crew, one by one. A task brings an instrument in. A commit is a note, a merge
a chord. The server's stop is a full stop, and the four come back in the order they came. At the end the F is sharp.
"Opening day" has three chords for going live, B flat, C and D major: cut short by the way back at the start, whole at 62.
The chat is one note from one place, again and again, until it is so fast that it is a string; that snaps, and the grid is
wide.

120 beats a minute: a beat is half a second, a bar two.
"""

import json
import os
import sys
import time

from sound import *

HERE = os.path.dirname(os.path.abspath(__file__))
args = sys.argv[1:]
STORY = args[args.index("--story") + 1] if "--story" in args else "opening-day"
LAUNCH = STORY == "opening-day"
SHEET = json.load(open(f"{HERE}/beats.json"))
BEATS = {**SHEET, **SHEET[STORY]}
LONG = BEATS["length"]
#: The story's second 0 is this far into the film; everything here counts in the story's seconds.
LEAD_IN = BEATS["lead"]
#: The red card.
E = BEATS["end"]
#: Here the story waits for something with a clock of its own (film.ts); `aside(s)`: its second `s`, as a time to play at.
ASIDE = BEATS["aside"]
FROM, HELD = ASIDE["at"], ASIDE["long"]
aside = lambda s: 1_000 + s


def clock(at):
    """The second of the film at which `at`, one of the story's or the aside's, is."""
    if at >= 1_000:
        return LEAD_IN + FROM + at - 1_000
    # What is played by hand is a little early now and then.
    return LEAD_IN + at + (HELD if at >= FROM - 0.03 else 0)
N = int((LONG + 4) * SR)
S = 0.125
OUT = args[0] if args and not args[0].startswith("--") else f"{HERE}/out/{STORY}.wav"
STEMS = args[args.index("--stems") + 1] if "--stems" in args else None
TAKE = args[args.index("--take") + 1] if "--take" in args else None
#: `--music`: without the sounds of what is seen.
SOUNDS = {"keys", "small", "thuds", "air sounds", "stop", "applause"}
began = time.time()

tracks = {}


def add(name, at, x, gain=1.0, where=None, before=0, film=None):
    """Puts `x` on a track at second `at`, or so many samples `before`; `film`: at that second of the film. `where`: left -1, right 1."""
    track = tracks.setdefault(name, np.zeros((N, 2)))
    x = stereo(x) if where is None else pan(x, where)
    a = int(round((clock(at) if film is None else film) * SR)) - before
    if a < 0:
        x, a = x[-a:], 0
    b = min(N, a + len(x))
    if b > a:
        track[a:b] += x[: b - a] * gain


def until(name, at, x, gain=1.0, where=None):
    """The same, ending at `at`."""
    add(name, at, x, gain, where, len(x))


#: The story's second at each sample, which stands still in the aside; and the aside's.
OWN = np.arange(N) / SR - LEAD_IN - FROM
STORY_AT = np.where(OWN < 0, OWN + FROM, np.maximum(FROM, OWN + FROM - HELD))
INSIDE = (OWN >= 0) & (OWN < HELD)


def shape(points, inside=()):
    """A line through (second, value) points, for the whole film; `inside`: another one for the aside, by its clock."""
    line_ = np.interp(STORY_AT, [p[0] for p in points], [p[1] for p in points])
    if inside:
        line_[INSIDE] = np.interp(OWN[INSIDE], [p[0] for p in inside], [p[1] for p in inside])
    return line_


def told(points, start, finale):
    """A line through a film: "Opening day" has a start (to 2) and a finale (60 to 66) of its own."""
    if not LAUNCH:
        return points
    return (*start, *(p for p in points if 2 <= p[0] <= 60), *finale, *((p[0] + 2, *p[1:]) for p in points if p[0] >= 64))


# ---- Harmony

Dm = (38, (50, 57, 62, 64, 65))
Bb = (34, (46, 53, 58, 62, 65, 69))
F = (29, (41, 48, 57, 60, 65, 67))
C = (36, (48, 55, 60, 62, 64, 67))
Gm = (31, (43, 50, 58, 62, 65, 69))
As = (33, (45, 52, 57, 62, 64))
A = (33, (45, 52, 57, 61, 64))
DM = (26, (50, 57, 62, 66, 69, 76))
#: From, to, chord. What isn't here has no chord.
HARMONY = (
    (8, 10, F),
    (10, 12, C),
    (12, 14, Dm),
    (14, 16, Bb),
    (16, 18, C),
    (18, 20, Dm),
    (20, 22, Bb),
    (22, 23, F),
    (23, 23.5, Bb),
    (23.5, 24, C),
    (24, 26, Dm),
    (30, 32, F),
    (32, 34, Bb),
    (34, 36, F),
    (36, 38, C),
    (38, 40, Dm),
    (40, 42, Bb),
    (42, 43, C),
    (43, 44, A),
    (48, 50, Dm),
    (50, 52, Bb),
    (52, 54, F),
    (54, 56, C),
    (56, 58, Gm),
    (58, 59, Bb),
    (59, 60, C),
    *(((61.25, 61.625, Bb), (61.625, 62, C), (62, 64, DM), (64, 65, Bb), (65, 66, C)) if LAUNCH else ((62, 63, Bb), (63, 64, C))),
)
#: "Opening day" starts where it ends.
FIRST = ((-1, -0.5, Bb), (-0.5, 0, C), (0, 2, DM)) if LAUNCH else ()


def chord(t):
    return next((each[2] for each in HARMONY if each[0] <= t < each[1]), None)


# ---- The band

print("instruments")
piano = Recorded("vcsl/Chordophones/Zithers/Grand Piano, Steinway B/Sus", body=(0.02, 0.5))
violins = Recorded("vsco/Strings/Violin Section/susVib", up=12, body=(0.3, 2.0), holds=True)
violas = Recorded("vsco/Strings/Viola Section/susvib", up=12, body=(0.3, 2.0), holds=True)
celli = Recorded("vsco/Strings/Cello Section/susvib", up=12, body=(0.3, 2.0), holds=True)
basses = Recorded("vsco/Strings/Solo Contrabass/SusVib", up=12, body=(0.3, 2.0), holds=True)
tremolo = Recorded("vsco/Strings/Violin Section/Trem", up=12, body=(0.3, 2.0), holds=True)
violins_short = Recorded("vsco/Strings/Violin Section/Spic", up=12, tight=0.12, body=(0.0, 0.15))
violas_short = Recorded("vsco/Strings/Viola Section/spic", up=12, tight=0.12, body=(0.0, 0.15))
celli_short = Recorded("vsco/Strings/Cello Section/spic", up=12, tight=0.12, body=(0.0, 0.15))
plucked = Recorded("vsco/Strings/Violin Section/Pizz", up=12, tight=0.12, body=(0.0, 0.12))
horns = Recorded("vsco/Brass/F Horn/sus", up=12, body=(0.2, 1.2), holds=True)
trombones = Recorded("vsco/Brass/Tenor Trombone/sus", up=12, body=(0.1, 0.9), holds=True)
vibes = Recorded("vcsl/Idiophones/Struck Idiophones/Vibraphone/Soft Mallets", up=12, tight=0.08, body=(0.0, 0.3))
glock = Recorded("vcsl/Idiophones/Struck Idiophones/Glockenspiel", up=12, only="medium", tight=0.08, body=(0.0, 0.3))

STRUCK = "vcsl/Membranophones/Struck Membranophones"
METAL = "vcsl/Idiophones/Struck Idiophones"
OLD = "vsco/VSCO 1 Percussion"
big_drum = [f"{OLD}/drums/bass/bdrum_fff_1.wav", f"{OLD}/drums/bass/bdrum_fff_2.wav", f"{OLD}/drums/bass/bdrum_ff_1.wav"]
toms = [f"{STRUCK}/Tom 1/Mallet/TomH_HitM_v4_rr{n}_Mid.wav" for n in (1, 2)]
claps = [f"{METAL}/Claps/Clap_rr{n}.wav" for n in range(1, 7)]
crashes = [f"{OLD}/varMetal/Cymbals/clash/crash_hit_fff_loose.wav", f"{OLD}/varMetal/Cymbals/clash/crash_hit_fff_loose_2.wav"]
SWELL = {1.5: f"{METAL}/Suspended Cymbal 1/susCymb1_cresc_1.5s.wav", 2: f"{METAL}/Suspended Cymbal 1/susCymb1_cresc_2s.wav", 4: f"{METAL}/Suspended Cymbal 1/susCymb1_cresc_4s.wav"}

THEME = (62, 69, 76, 77)
#: Where each of the four stands in the picture.
PLACE = (-0.32, 0.42, -0.2, 0.5)
STEPS = (0, 1, 2, 3, 2, 1, 2, 3, 0, 1, 2, 3, 2, 3, 2, 1)
human = lambda much=0.004: rng.uniform(-much, much)


def ostinato(a, b, much=1.0, who=lambda t: (0, 1, 2, 3), up=0):
    """The theme as a figure of sixteenths; each note is one of the four's."""
    out = []
    for k in range(int(round(a / S)), int(round(b / S))):
        t = k * S
        voice = STEPS[k % 16]
        if voice in who(t):
            out.append((t, S * 0.92, THEME[voice] + up, much * (1.0 if k % 4 == 0 else 0.72 if k % 2 == 0 else 0.6)))
    return out


# ---- 1. The hook, to 2

print("music")


def boom(note=26, seconds=2.4, drop=2.2, hard=1.6):
    """A low note that falls into place."""
    t = times(seconds)
    f = hz(note) * (1 + drop * np.exp(-t * 26))
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 2.1)
    x += 0.35 * np.sin(4 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 4.5)
    return fade(np.tanh(x * hard) / np.tanh(hard), 0.001, 0.3)


def blow(at, much=1.0, low_note=26, crash=True, where=0.0):
    """Everything at once."""
    add("sub", at, boom(low_note), 0.9 * much)
    add("drums low", at, hit(big_drum[int(at * 2) % 2], seconds=3.2, semitones=-2), 0.95 * much)
    add("drums low", at + 0.004, hit(toms[0], seconds=1.4, semitones=-9), 0.5 * much, 0.15)
    if crash:
        add("metal", at, hit(crashes[int(at) % 2], seconds=4.5), 0.5 * much, where)


def brass(at, seconds, notes, much=0.9):
    for n, note in enumerate(notes):
        play = trombones if note < 55 else horns
        add("brass", at + human(), play.play(note, seconds, much, 0.004, 0.35), 0.9, (-0.35, 0.3, -0.12, 0.45)[n % 4])


THEN = (62, 69, 76, 78)
#: What the four stages of a deployment play, up to the D it lands on.
STAGES = (74, 77, 79, 84)


def launched(at, much=1.0, crash=True):
    """It is live: the third of the three chords, with its tune."""
    blow(at, 1.2 * much, crash=crash)
    brass(at, 0.9, (38, 45, 50, 57, 62, 66), 1.0)
    for n, note in enumerate((26, 38, 50, 57, 62, 66, 69, 74)):
        add("piano", at + n * 0.002, piano.play(note, 1.9, 0.95 * much, 0.001, 0.6), 0.75, (note - 55) / 60)
    for after, long, note in TUNE:
        add("piano", at + after, piano.play(note, long + 0.5, 0.92, 0.001, 0.4), 1.1)
        add("piano", at + after, piano.play(note - 12, long + 0.5, 0.8, 0.001, 0.4), 0.7)
        add("strings lead", at + after - 0.03, violins.play(note, long, 0.95, 0.03, 0.22, 0.05), 1.0, -0.12)
        add("strings lead", at + after - 0.03, violins.play(note - 12, long, 0.9, 0.03, 0.22, 0.05), 0.7, 0.2)
        add("brass", at + after - 0.02, horns.play(note - 12, long, 0.9, 0.03, 0.2), 0.7, 0.25)


TUNE = ((0, 0.75, 81), (0.75, 0.25, 78), (1, 0.95, 86))
if LAUNCH:
    # The tests: up two octaves as they pass, one that fails, and the bell that says all.
    OPENING = BEATS["opening"]
    blow(OPENING["tests"], 0.62, crash=False)
    for note, much in ((26, 0.8), (38, 0.75), (50, 0.5)):
        add("piano", OPENING["tests"], piano.play(note, 1.0, much, 0.001, 0.3), 0.8)
    for k in range(20):
        note = (62, 65, 69, 72, 74)[k % 5] + 12 * (k // 5) - (12 if k >= 15 else 0)
        at = OPENING["tests"] + 0.03 * k
        add("voices", at, plucked.play(note, 0.3, 0.5 + 0.02 * k, 0.001, 0.15), 0.6, -0.7 + 1.4 * k / 19)
        if k % 2 == 0:
            add("voices", at, vibes.play(note, 0.5, 0.6, 0.001, 0.3), 0.5, -0.7 + 1.4 * k / 19)
    for note in (81, 86, 93):
        add("voices", OPENING["last"], glock.play(note, 1.2, 0.85), 0.6, 0.55)
    # It goes out: B flat, C, and a note for each stage.
    for at, root, much in ((-1, 34, 0.8), (-0.5, 36, 0.66)):
        blow(at, much, root - 12, crash=at == -1)
        brass(at, 0.42, (root + 4, root + 11, root + 16), 0.9)
        for k in range(4):
            for note in (root + 24, root + 31, root + 36):
                add("strings short", at + k * S, (violas_short if note < 70 else violins_short).play(note, 0.25, 0.7 + 0.07 * k), 0.8, (note - 64) / 30)
    for at, note in zip(OPENING["stages"], STAGES):
        add("voices", at, vibes.play(note, 0.8, 0.95), 1.2, -0.6 + 1.2 * (at + 1))
        add("voices", at, plucked.play(note, 0.5, 0.95), 1.0, -0.6 + 1.2 * (at + 1))
        add("piano", at, piano.play(note, 0.7, 0.75), 0.7, -0.4 + 0.8 * (at + 1))
    launched(OPENING["live"])
    # Thanks: the four notes at once, the way they end the film.
    for n, note in enumerate(THEN):
        add("voices", OPENING["thanks"] + n * 0.055, glock.play(note + 12, 1.2, 0.8), 0.4, PLACE[n])
        add("voices", OPENING["thanks"] + n * 0.055, vibes.play(note, 1.2, 0.9), 1.0, PLACE[n])
else:
    blow(0, 1.1)
    for note, much in ((26, 1.0), (38, 1.0), (45, 0.7), (50, 0.6)):
        add("piano", 0, piano.play(note, 1.7, much, 0.001, 0.4), 1.0)
    brass(0, 0.85, (38, 45, 50), 1.0)
    add("piano", BEATS["hook"]["line"], piano.play(62, 1.2, 0.75), 0.9, -0.1)
    add("piano", BEATS["hook"]["line"], piano.play(50, 1.2, 0.6), 0.7)
    add("piano", BEATS["hook"]["day"], piano.play(69, 1.0, 0.75), 0.9, 0.1)
    add("piano", BEATS["hook"]["day"], piano.play(57, 1.0, 0.6), 0.7)

# ---- 2. One sentence, 4 to 8: the theme, alone

for at, note, much in ((4.0, 62, 0.5), (5.0, 69, 0.48), (6.0, 76, 0.52), (7.0, 77, 0.5)):
    add("piano", at + human(), piano.play(note, 1.9, much, 0.002, 0.9), 0.95, (note - 69) / 60)
for at, note in ((4.0, 38), (4.0, 50), (6.0, 34), (6.0, 46)):
    add("piano", at, piano.play(note, 2.0, 0.34, 0.002, 0.8), 0.8, -0.1)
add("sub", BEATS["send"], boom(26, 2.6, 0.8, 1.1), 0.55)
add("piano", BEATS["send"], piano.play(38, 2.2, 0.6, 0.002, 0.9), 0.8)

# ---- The thread has snapped: a chord as wide as it goes, in the aside

SNAP = aside(ASIDE["snap"])
#: B flat with everything on it: from the middle outwards, each further to the side.
OPEN_CHORD = (58, 62, 53, 65, 69, 46, 74, 60, 77, 81, 84, 89)
add("sub", SNAP, boom(34, 3.4, 1.4, 1.2), 1.0)
add("drums low", SNAP, hit(big_drum[2], seconds=3.4, semitones=-3), 0.8)
add("metal", SNAP, hit(crashes[0], seconds=5), 0.5)
for n, note in enumerate(OPEN_CHORD):
    side = (-1) ** n * n / 11
    add("piano", SNAP + 0.034 * n, piano.play(note, 3.6, 0.78 - 0.02 * n, 0.001, 1.8), 0.95, side * 0.9)
for n, (note, wide_) in enumerate(((34, 0.0), (46, -0.5), (53, 0.5), (60, -0.8), (62, 0.75), (65, -0.55), (69, 0.6), (74, -0.9), (77, 0.9), (84, 0.0))):
    play = celli if note < 56 else violas if note < 65 else violins
    add("strings", SNAP, play.play(note, 2.1, 0.8, 0.16, 1.5), 0.95, wide_)
# Where the light runs over the grid it rings, further and further out.
for n in range(26):
    k = n / 26
    note = (86, 89, 81, 93, 84, 98, 88, 96)[n % 8]
    add("voices", SNAP + 0.1 + 1.5 * k**0.8 + human(0.012), glock.play(note, 1.6, 0.75 - 0.4 * k), 0.42 * (1 - 0.6 * k), (-1) ** n * (0.15 + 0.85 * k))

# ---- 3. The crew, 8 to 12: four agents, four notes

for at, notes, much in ((8, (41, 53, 60, 65), 0.42), (9, (41, 57, 64), 0.36), (9.5, (43, 55, 62), 0.4)):
    for note in notes:
        add("piano", at + human(), piano.play(note, 1.5, much, 0.002, 0.8), 0.7, (note - 55) / 50)

LANDS = BEATS["crew"]
crew_notes = [each for each in ostinato(10, 12, 0.72, lambda t: [n for n in range(4) if t >= LANDS[n] - 1e-6])]
VOICES = (
    lambda note, much: celli_short.play(note, 0.5, much, 0.001, 0.2),
    lambda note, much: vibes.play(note, 1.2, much, 0.001, 0.4),
    lambda note, much: glock.play(note, 1.4, much, 0.001, 0.4) * 0.55,
    lambda note, much: plucked.play(note, 0.5, much, 0.001, 0.2),
)
for n, at in enumerate(LANDS):
    add("voices", at, VOICES[n](THEME[n], 0.95), 1.35, PLACE[n])
    add("piano", at, piano.play(THEME[n], 1.6, 0.6, 0.001, 0.6), 0.7, PLACE[n] * 0.6)
    add("piano", at, piano.play(THEME[n] - 24, 1.4, 0.45, 0.001, 0.6), 0.5, PLACE[n] * 0.4)

# ---- 4. Tasks, 12 to 18: each brings an instrument

TASKS = BEATS["tasks"]
bells = [(BEATS["answers"][0], 84), (BEATS["answers"][1], 83 - 1), (BEATS["answers"][2], 81), (BEATS["answers"][3], 79)]
for (at, note), where in zip(bells, (0.45, 0.1, 0.35, 0.0)):
    add("voices", at + 0.02, glock.play(note, 1.6, 0.8), 0.5, where)
    add("voices", at + 0.02, vibes.play(note - 12, 1.6, 0.8), 1.0, where)
    add("piano", at + 0.02, piano.play(note, 1.2, 0.6), 0.5, where * 0.5)

# ---- 5. Three branches, 18 to 26: a commit is a note

LANES = (
    {Dm[0]: (81, 86, 89, 88), Bb[0]: (82, 86, 89, 84), F[0]: (84, 89, 93, 91)},
    {Dm[0]: (74, 77, 76, 69), Bb[0]: (74, 77, 70, 72), F[0]: (77, 81, 79, 72)},
    {Dm[0]: (62, 65, 64, 57), Bb[0]: (58, 65, 62, 60), F[0]: (65, 69, 67, 60)},
)
WHERE = (-0.5, 0.05, 0.5)
commits = []
turns = [0, 0, 0]
for at, lane in BEATS["commits"]:
    here = LANES[lane][chord(at)[0]]
    note = here[turns[lane] % 4]
    turns[lane] += 1
    commits.append((lane, at, note))
    voice = (glock, vibes, celli_short)[lane]
    add("voices", at, voice.play(note, 0.9, 0.7, 0.001, 0.4), (0.34, 0.75, 0.9)[lane], WHERE[lane])
for n, at in enumerate(BEATS["branches"]):
    note = (81, 74, 62)[n]
    for k, step in enumerate((0, 3 if n else 5, 7)):
        add("voices", at + k * 0.0625, plucked.play(note + step - 12, 0.4, 0.85), 0.8, WHERE[n])
    add("piano", at, piano.play(note - 12, 1.2, 0.6), 0.5, WHERE[n] * 0.6)

for n, at in enumerate(BEATS["merges"]):
    blow(at, (0.66, 0.74, 1.0)[n], (34, 36, 38)[n] - 12, crash=n == 2)
    root = (34, 36, 38)[n]
    brass(at, 0.4 if n < 2 else 1.5, (root + 12, root + 19, root + 24), (0.8, 0.88, 1.0)[n])
    for note in (root + 24, root + 31, root + 36, root + 40 - (n != 1)):
        add("strings short", at, (violas_short if note < 70 else violins_short).play(note, 0.5, 0.95), 0.9, (note - 66) / 40)

# ---- 6. Off by one cent, 26 to 32: two tones that all but agree, until somebody finds out why

at = BEATS["issue"]
found = BEATS["found"]
for note, much in ((26, 0.7), (38, 0.7), (39, 0.45)):
    add("piano", at, piano.play(note, 3.0, much, 0.001, 1.0), 0.8, -0.2)
t = times(found - at + 1.6)
off = np.where(t < found - at, 38.0, 0.0)
off = np.interp(t, [0, found - at - 0.02, found - at + 0.12], [38.0, 38.0, 0.0])
tone = lambda cents: np.sin(2 * np.pi * np.cumsum(hz(81) * 2 ** (cents / 1200)) / SR)
swell = np.interp(t, [0, 0.4, found - at - 0.1, found - at + 0.02, found - at + 0.5, found - at + 1.6], [0, 0.35, 0.8, 1.0, 0.45, 0])
add("tones", at, np.stack([tone(0 * t), tone(off)], 1) * swell[:, None] * 0.12)
add("tones", at, np.stack([tone(off) * 0.4, tone(0 * t) * 0.4], 1) * swell[:, None] * 0.12)
SEATS = (74, 69, 76, 65)
HOPS = ((0, 1), (1, 0), (0, 2), (2, 0), (0, 1), (1, 3))
for k, (when, (_, to)) in enumerate(zip(BEATS["hops"], HOPS)):
    much = 0.55 + 0.06 * k
    add("voices", when + 0.27, plucked.play(SEATS[to], 0.6, much), 1.0, (-0.3, 0.3, -0.1, 0.2)[to])
    add("voices", when + 0.27, vibes.play(SEATS[to], 1.0, much), 0.7, (-0.3, 0.3, -0.1, 0.2)[to])
for n, note in enumerate((62, 63, 69)):
    x = tremolo.play(note + 12, 3.4, 0.4 + 0.1 * n, 1.6, 0.12) if n else violas.play(note, 3.4, 0.4, 1.6, 0.12)
    add("strings", 26.6, x * np.linspace(0.25, 1.0, len(x))[:, None], 0.55, (-0.4, 0.2, 0.4)[n])
add("piano", found, piano.play(29, 2.4, 0.7, 0.001, 1.0), 0.8)
for note in (53, 60, 65, 69, 72):
    add("piano", found + (note - 53) * 0.0022, piano.play(note, 2.2, 0.62, 0.001, 1.0), 0.55, (note - 62) / 40)
add("voices", found, glock.play(93, 2.0, 0.7), 0.35, 0.1)

# ---- 7. What was decided, 32 to 36: the theme again, an octave up

for n, at in enumerate(BEATS["notes"]):
    add("piano", at + human(), piano.play(THEME[n] + 12, 1.7, 0.58, 0.001, 0.8), 0.85, PLACE[n] * 0.5)
    add("voices", at, vibes.play(THEME[n], 1.6, 0.6), 0.6, PLACE[n])
for at, note, much in ((32, 34, 0.5), (32, 46, 0.42), (34, 29, 0.5), (34, 41, 0.42), (34.5, 81, 0.5), (35, 79, 0.48), (35.5, 77, 0.46), (36, 36, 0.5), (36, 48, 0.42), (36, 76, 0.5), (37, 72, 0.46), (37.5, 74, 0.5)):
    add("piano", at + human(), piano.play(note, 1.9, much, 0.001, 0.9), 0.85, (note - 60) / 60)

# ---- 8. Nights, 35.5 to 44: each week a scale, each week one step up, faster and faster

SCALE = (50, 52, 53, 55, 57, 58, 60)
degree = lambda n: SCALE[n % 7] + 12 * (n // 7)
nights = []
for day in range(1, 132):
    at = 35.5 + day / 52 * 2.4 if day <= 52 else BEATS["nights"][day - 53]
    week, weekday = (day - 1) // 7, (day - 1) % 7
    if day <= 52:
        note, much = degree(weekday + 7), 0.3 + 0.12 * (weekday == 0)
    else:
        note, much = degree(weekday + 7 + (week - 7)), 0.5 + 0.35 * (at - 38) / 6 + 0.1 * (weekday == 0)
    wrong = 45 <= day <= 47
    nights.append((at, 0.1 if at < 42 else 0.05, note - (13 if wrong else 0), min(1, much)))
build = ostinato(32, 38, 0.5) + ostinato(38, 44, 0.8)

# ---- 9. Back, 46 to 48

for n, at in enumerate(BEATS["back"]):
    add("voices", at, VOICES[n](THEME[n], 0.95), 1.3, PLACE[n])
    add("piano", at, piano.play(THEME[n], 1.4, 0.62, 0.001, 0.5), 0.75, PLACE[n] * 0.6)
add("piano", 46, piano.play(38, 1.6, 0.6, 0.001, 0.4), 0.8)
add("sub", 46, boom(26, 1.6, 0.6, 1.0), 0.5)

# ---- 10. The app itself, 48 to 56, and service after service, 56 to 60: all of it

LEAD = (
    (48, 0.75, 69),
    (48.75, 0.75, 74),
    (49.5, 0.5, 76),
    (50, 0.75, 77),
    (50.75, 0.75, 74),
    (51.5, 0.5, 77),
    (52, 0.75, 81),
    (52.75, 0.75, 77),
    (53.5, 0.5, 79),
    (54, 0.75, 79),
    (54.75, 0.75, 76),
    (55.5, 0.5, 84),
    (56, 1.5, 86),
    (57.5, 0.5, 84),
    (58, 1.0, 86),
    (59, 0.92, 88),
)
blow(48, 1.05)
blow(56, 0.8, 31 - 5)
for at, long, note in LEAD:
    add("piano", at, piano.play(note, long + 0.4, 0.9, 0.001, 0.4), 1.3, 0.0)
    add("piano", at, piano.play(note + 12, long + 0.4, 0.8, 0.001, 0.4), 0.8, 0.05)
    if at < 52:
        continue
    # The strings and the horns come in halfway.
    add("strings lead", at - 0.03, violins.play(note, long, 0.95, 0.03, 0.22, 0.05), 1.0, -0.12)
    add("strings lead", at - 0.03, violins.play(note - 12, long, 0.9, 0.03, 0.22, 0.05), 0.7, 0.2)
    add("strings short", at, violins_short.play(note, 0.4, 0.9), 0.5, -0.1)
    add("brass", at - 0.02, horns.play(note - 12, long, 0.85, 0.03, 0.2), 0.62, 0.25)
stamps = []
for n, at in enumerate(BEATS["stamps"]):
    note = degree(n) + 12
    stamps.append((at, 0.11, note, 0.85))
    add("voices", at, plucked.play(note, 0.4, 0.9), 0.9, -0.6 + 1.2 * (n % 2))
    add("strings short", at, violas_short.play(note, 0.3, 0.9), 0.7, 0.5 - (n % 2))
for n, at in enumerate(BEATS["late_merges"]):
    note = degree(n + 4) + 12
    stamps.append((at, 0.11, note, 0.95))
    add("voices", at, glock.play(note + 12 if note < 84 else note, 0.7, 0.8), 0.3, 0.3 - 0.6 * (n % 2))
    add("strings short", at, violins_short.play(note, 0.3, 0.95), 0.8, 0.3 - 0.6 * (n % 2))
    add("drums low", at, hit(toms[n % 2], seconds=0.6, semitones=-7 + n * 0.5), 0.22 + 0.03 * n, 0.4 - 0.8 * (n % 2))

# ---- 11. What it was all for, from 60 to the red card

if LAUNCH:
    # The tests once more, held breath, two gates, and it is live.
    blow(60, 1.0, 26)
    brass(60, 0.42, (50, 57), 0.95)
    for note in (26, 38, 50):
        add("piano", 60, piano.play(note, 1.4, 0.85, 0.001, 0.5), 0.8)
    for k, at in enumerate(BEATS["tests"]):
        note = (62, 65, 69, 72, 74, 77, 81, 84, 86, 89, 93, 96)[k]
        add("voices", at, plucked.play(note, 0.4, 0.55 + 0.03 * k, 0.001, 0.2), 0.7, -0.1 + 0.8 * k / 11)
        add("voices", at, vibes.play(min(note, 89), 0.7, 0.7, 0.001, 0.3), 0.6, -0.1 + 0.8 * k / 11)
    for note in (81, 86, 93):
        add("voices", BEATS["last_test"], glock.play(note, 1.4, 0.85), 0.55, 0.5)
    x = tremolo.play(74, 1.0, 0.8, 0.4, 0.05)
    add("strings high", 60.95, x * np.linspace(0.2, 1.0, len(x))[:, None], 0.8, 0.1)
    for at, root, much, note in zip(BEATS["gates"], (34, 36), (0.85, 0.95), (79, 84)):
        blow(at, much, root - 12)
        brass(at, 0.32, (root + 4, root + 11, root + 16, root + 28), 0.95)
        for k in range(3):
            for each in (root + 24, root + 31, root + 36):
                add("strings short", at + k * S, (violas_short if each < 70 else violins_short).play(each, 0.25, 0.8 + 0.06 * k), 0.85, (each - 64) / 30)
        add("voices", at, vibes.play(note, 0.9, 0.95), 1.0)
        add("piano", at, piano.play(note, 0.8, 0.85), 0.8)
        add("piano", at, piano.play(root, 0.8, 0.9), 0.8)
    launched(BEATS["live"], 1.05)
    # Thanks: quietly, a note for each light on its way home.
    for at, note, much in ((64, 34, 0.5), (64, 46, 0.45), (64, 53, 0.4), (65, 36, 0.52), (65, 48, 0.46), (65, 55, 0.42)):
        add("piano", at, piano.play(note, 1.5, much, 0.001, 0.8), 0.9, (note - 50) / 60)
    for n, at in enumerate(BEATS["thanks"]):
        note = (74, 77, 82, 86, 82, 77, 76, 79, 84, 88, 91, 96)[n]
        where = 0.55 * (-1) ** n * (0.4 + 0.05 * n)
        add("piano", at + human(), piano.play(note, 1.4, 0.5 + 0.02 * n, 0.001, 0.7), 0.9, where * 0.6)
        add("voices", at, vibes.play(min(note, 89), 1.4, 0.7), 0.8, where)
        add("voices", at, glock.play(note, 1.4, 0.55), 0.2, where)
else:
    # The old code goes, 60 to 62: down, half a bar a step, and look back.
    blow(60, 1.15, 26)
    FALL = ((60, 38), (60.5, 36), (61, 34), (61.5, 33))
    for at, note in FALL:
        brass(at, 0.42, (note + 12, note + 19), 0.95 if at == 60 else 0.75)
        add("piano", at, piano.play(note, 0.8, 0.85, 0.001, 0.3), 0.9)
        add("piano", at, piano.play(note - 12, 0.8, 0.8, 0.001, 0.3), 0.8)
        if at > 60:
            add("drums low", at, hit(big_drum[2], seconds=1.4, semitones=-1), 0.6)
            add("sub", at, boom(note - 12, 0.6, 0.7, 1.2), 0.5)
    blow(62, 0.8, 34 - 12, crash=True)
    WIDE = ((62, 0.5, 74), (62.5, 0.5, 77), (63, 0.5, 76), (63.5, 0.5, 79))
    for at, long, note in WIDE:
        add("strings lead", at - 0.03, violins.play(note + 12, long + 0.05, 0.95, 0.04, 0.3, 0.05), 0.9, -0.12)
        add("strings lead", at - 0.03, violins.play(note, long + 0.05, 0.95, 0.04, 0.3, 0.05), 0.9, 0.15)
        add("brass", at - 0.02, horns.play(note - 12, long, 0.95, 0.03, 0.25), 0.8, 0.2)
        add("piano", at, piano.play(note, 1.0, 0.8, 0.001, 0.5), 0.6)

# ---- 12. The red card: the same four, and the F is sharp

at = BEATS["end"]
blow(at, 1.2)
brass(at, 2.4, (38, 45, 50, 57, 62), 1.0)
for n, note in enumerate((26, 38, 45, 50, 57, 62, 66, 74)):
    add("piano", at + n * 0.003, piano.play(note, 3.4, 0.95, 0.001, 1.6), 0.6, (note - 55) / 60)
LAST = (62, 69, 76, 78)
for n, when in enumerate(BEATS["strokes"]):
    add("voices", when, VOICES[n](LAST[n], 0.95), 1.3, (0.35, 0.5, 0.62, 0.75)[n])
    add("piano", when, piano.play(LAST[n] + 12, 2.6, 0.62, 0.001, 1.0), 0.8, (0.2, 0.3, 0.4, 0.5)[n])
    add("piano", when, piano.play(LAST[n], 2.6, 0.55, 0.001, 1.0), 0.6, (0.2, 0.3, 0.4, 0.5)[n])
at = BEATS["home"]
for note, much in ((26, 0.55), (38, 0.6), (57, 0.45), (62, 0.55), (74, 0.6), (86, 0.55)):
    add("piano", at, piano.play(note, 4.0, much, 0.001, 2.0), 0.8, (note - 60) / 60)
add("voices", at, glock.play(86, 2.8, 0.7), 0.45, -0.25)
add("sub", at, boom(26, 3.0, 0.4, 1.0), 0.45)

# ---- Chords: strings and the synthesizer's

CHORDED = [each for each in (*FIRST, *HARMONY) if not 23 <= each[0] < 24] + [(E, E + 6.5, DM)]
LEVEL = shape(
    told(
        ((0, 0), (8, 0.3), (12, 0.45), (18, 0.6), (24, 0.8), (26, 0.4), (30, 0.7), (38, 0.6), (43.9, 1.0), (48, 0.85), (60, 0.95), (62, 1.0), (64, 1.0), (72, 0.5)),
        ((-1, 0.8), (0, 1.0), (1.99, 1.0), (2, 0)),
        ((61.25, 0.85), (62, 1.0), (63.95, 1.0), (64, 0.45), (65, 0.65), (65.9, 0.85)),
    )
)
level = lambda t: LEVEL[int(clock(t) * SR)]
for a, b, (_, notes) in CHORDED:
    much = level(a)
    if a >= 12 or a < 2:
        for n, note in enumerate(notes):
            play = celli if note < 56 else violas if note < 65 else violins
            slow = 0.5 if a in (30, 32, 34, 36) else 0.12
            x = play.play(note, b - a - (0.0 if b < E else 0.3), 0.35 + 0.5 * much, slow, 0.45 if b < E else 1.8)
            add("strings", a - 0.05, x, (0.25 + 0.6 * much) * 0.8, (note - 60) / 34)
pads = [(a, b - a - 0.02, note, 0.55 + 0.35 * level(a)) for a, b, (_, notes) in CHORDED for note in notes]
pads += [(26.2, 3.7, note, 0.5) for note in (50, 57, 62)]
pads += [(SNAP, 2.2, note, 0.95) for note in (46, 53, 58, 60, 62, 65, 69, 74, 77)]
# A line that climbs from the first branch to the last merge.
for a, b, note in ((18, 20, 81), (20, 22, 82), (22, 23, 84), (23, 23.5, 86), (23.5, 24, 88), (24, 25.6, 89)):
    add("strings high", a - 0.04, violins.play(note, b - a, 0.8, 0.06, 0.3), 0.5 + 0.04 * (a - 18), 0.05)
    add("strings high", a - 0.04, violins.play(note - 12, b - a, 0.8, 0.06, 0.3), 0.5 + 0.04 * (a - 18), -0.2)
for a, b, notes in ((40, 42, (74, 77)), (42, 43, (76, 79)), (43, 43.97, (76, 81))):
    for note in notes:
        x = tremolo.play(note, b - a, 0.9, 0.05, 0.06)
        add("strings high", a, x * np.linspace(0.4 + (a - 40) * 0.13, 0.6 + (a - 40) * 0.13, len(x))[:, None], 0.8, (note - 77) / 10)

# ---- Low strings and the bass

for a, b, pattern in ((13.5, 18, (0, 0, 12, 0)), (18, 23, (0, 0, 12, 0)), (24, 25.5, (0, 0, 12, 0)), (38, 43.9, (0, 0, 12, 0)), (48, 60, (0, 0, 12, 0, 0, 12, 0, 12))):
    for k in range(int(round((b - a) / 0.25))):
        t = a + k * 0.25
        root = chord(t)[0] + 12
        root += 12 if root < 45 else 0
        much = (0.9 if k % 2 == 0 else 0.66) * (0.7 if t < 18 else 0.5 + 0.08 * (t - 38) if 38 <= t < 44 else 1.0)
        add("strings short", t + human(), celli_short.play(root + pattern[k % len(pattern)] - 0, 0.22, min(1, much)), 0.9, -0.3)
        if t >= 18:
            add("strings short", t + human(), violas_short.play(root + pattern[k % len(pattern)] + 7, 0.22, min(1, much)), 0.45, 0.35)
bass = []
for a, b, every, much in ((12, 18, 0.25, 0.7), (18, 23, 0.25, 0.85), (24, 25.5, 0.25, 0.7), (38, 42, 0.25, 0.7), (42, 43.95, 0.125, 0.8), (48, 60, 0.125, 0.9)):
    for k in range(int(round((b - a) / every))):
        t = a + k * every
        root = chord(t)[0]
        root += 12 if root < 33 else 0
        # Off the kick: it leaves the beat to the drum.
        first = every == 0.125 and k % 4 == 0 and t >= 48
        bass.append((t, every * (0.8 if not first else 0.5), root + (12 if every == 0.125 and k % 8 == 6 and t >= 48 else 0), much * (0.7 if first else 1.0)))
LOW_END = ((60, 0.46, 38), (60.5, 0.46, 36), (61, 0.46, 34), (61.5, 0.46, 33), (62, 0.96, 34), (63, 0.96, 36))
if LAUNCH:
    LOW_END = ((-1, 0.46, 34), (-0.5, 0.46, 36), (60, 0.46, 38), (61.25, 0.34, 34), (61.625, 0.34, 36), (64, 0.96, 34), (65, 0.9, 36))
    for start in (0, 62):
        LOW_END += tuple((start + k * 0.25, 0.2, 38) for k in range(8))
for at, long, note in ((23, 0.45, 34), (23.5, 0.45, 36), (24, 0.24, 38), *LOW_END, (E, 3.2, 38)):
    bass.append((at, long, note, 1.0))
pulse = [(26 + k * 0.5 + d, 0.2, 38, 0.5 if d else 0.7) for k in range(8) for d in (0, 0.25)]
pulse += [(8 + k * 0.25, 0.18, 41 if k < 8 else 36, 0.35 + 0.02 * k) for k in range(16)]
pulse += [(32 + k * 0.25, 0.18, chord(32 + k * 0.25)[0] + (12 if chord(32 + k * 0.25)[0] < 34 else 0), 0.4 + 0.014 * k) for k in range(24)]

# ---- Drums


def kick(hard=1.0):
    t = times(0.46)
    f = 47 + 165 * np.exp(-t * 58) + 60 * np.exp(-t * 14)
    body = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 7.2) * (1 - np.exp(-t * 900))
    click = band(noise(0.46), 1_800, 7_500) * np.exp(-t * 420) * 0.32
    return fade(np.tanh((body * 1.7 + click) * (0.8 + 0.5 * hard)), 0, 0.05) * 0.85


def hat(open_=False, bright=1.0):
    seconds = 0.3 if open_ else 0.09
    t = times(seconds)
    ring = sum(np.sign(np.sin(2 * np.pi * f * t + p)) for f, p in ((3_140, 0), (4_233, 1), (5_441, 2), (6_810, 3), (8_022, 4), (9_610, 5))) / 6
    x = high(ring * 0.5 + noise(seconds) * 0.6, 7_000, 4) * np.exp(-t * (11 if open_ else 62))
    return fade(x, 0.0005, 0.02) * 0.5 * bright


def clap(n, much=1.0):
    real = hit(claps[n % 6], start=0.1, seconds=0.35) * 0.55
    t = times(0.35)
    body = band(noise(0.35, 2), 700, 7_000) * (np.exp(-t * 26) * 0.5 + np.exp(-((t % 0.0105) * 260)) * (t < 0.0315) * 0.6)[:, None]
    snap = np.sin(2 * np.pi * np.cumsum(185 + 160 * np.exp(-t * 90)) / SR) * np.exp(-t * 32) * 0.35
    out = np.zeros((max(len(real), len(t)), 2))
    out[: len(real)] += real
    out[: len(t)] += body * 0.7 + snap[:, None]
    return out * much


kicks = [(12 + 0.5 * k, 0.72) for k in range(11)] + [(18 + 0.5 * k, 0.95) for k in range(10)] + [(23, 1.1), (23.5, 1.1), (24, 1.15), (24.5, 0.8), (25, 0.8)]
kicks += [(38 + 0.5 * k, 0.5 + 0.045 * k) for k in range(10)] + [(48 + 0.5 * k, 1.0) for k in range(24)] + [(57.75, 0.6), (59.75, 0.6)]
if LAUNCH:
    kicks += [(-2, 0.7), (-1, 1.0), (-0.5, 0.9), (60, 1.2), (61.25, 1.0), (61.625, 1.0), (E, 1.2)]
    kicks += [(start + 0.5 * k, 1.2 if k == 0 else 0.95) for start in (0, 62) for k in range(4)]
else:
    kicks += [(60, 1.2), (61, 0.8), (62, 1.0), (63, 0.8), (64, 1.2)]
kicks = [each for each in kicks if each[0] not in (55.5, 59.5)] + [(55.75, 0.55)]
# Under the app's own pictures a big, slow beat; it runs again when the services come.
kicks = [each for each in kicks if not 48 <= each[0] < 55.5] + [(48 + 2 * k + d, m) for k in range(4) for d, m in ((0, 1.1), (0.75, 0.8), (1.25, 0.7)) if 48 + 2 * k + d < 55.5]
for at, much in kicks:
    add("kick", at, kick(much), much)
for k in range(8):
    # A heart, while they look for the cent.
    add("kick", 26 + 0.5 * k, low(stereo(kick(0.4)), 130, 2), 0.42)
beats = [(a + 0.5 + k, m) for a, b, m in ((14, 18, 0.55), (18, 23, 0.9), (24, 26, 0.8), (40, 43, 0.6), (48, 59, 1.0)) for k in range(int(b - a))]
beats = [each for each in beats if not 48 <= each[0] < 56] + [(49 + 2 * k, 1.2) for k in range(4)]
beats += [(at, 1.05) for at in (0.5, 1.5, 62.5, 63.5)] if LAUNCH else []
for n, (at, much) in enumerate(beats):
    add("clap", at + 0.001, clap(n, much), much)
for k in range(int((23 - 12.5) / S)):
    at = 12.5 + k * S
    accent = (1.0, 0.45, 0.75, 0.5)[k % 4]
    add("hats", at + human(0.002), hat(False), accent * (0.42 if at < 18 else 0.6), 0.25)
    if at >= 18 and k % 4 == 0:
        add("hats", at + 0.25, hat(True), 0.55, -0.2)
for k in range(int((59.5 - 48) / S)):
    at = 48 + k * S
    if 55.5 <= at < 56:
        continue
    add("hats", at + human(0.002), hat(False), (0.7, 0.45, 0.8, 0.5)[k % 4], 0.25)
    if k % 4 == 2:
        add("hats", at, hat(True), 0.75, -0.2)
if LAUNCH:
    for start in (0, 62):
        for k in range(16):
            add("hats", start + k * S, hat(k % 4 == 2), (0.7, 0.45, 0.75, 0.5)[k % 4], 0.25)
shaker = [hit(f"{METAL}/Shaker, Small/{name}", start=0.05, seconds=0.16) for name in sorted(os.listdir(f"{SAMPLES}{METAL}/Shaker, Small")) if name.endswith(".wav")][:4]
for a, b in ((14, 23), (24, 25.5), (35.5, 44), (48, 55.5), (56, 59.5)):
    for k in range(int((b - a) / S)):
        add("hats", a + k * S + human(0.004), shaker[k % len(shaker)], (0.5, 0.28, 0.42, 0.3)[k % 4], -0.45)
# Big drums under the big parts.
for a, b in ((20, 23), (52, 60)):
    for k in range(int((b - a) / 2) + 1):
        for d, much, tone_ in ((0, 0.8, -3), (0.75, 0.5, 0), (1.25, 0.42, 2), (1.5, 0.6, -1), (1.75, 0.4, 2)):
            at = a + k * 2 + d
            if at < b:
                add("drums low", at + human(0.003), hit(toms[int(at * 8) % 2], seconds=0.9, semitones=tone_ - 5), much * 0.62, 0.3 - 0.6 * (int(at * 8) % 2))


def roll(a, b, start, end, steps):
    """A snare that runs up to something."""
    path = "vcsl/Membranophones/Struck Membranophones/Snare Drum, Modern 1/Snare2_HitSN_v{}_rr{}_Mid.wav"
    at, n = a, 0
    while at < b - 0.01:
        k = (at - a) / (b - a)
        x = hit(path.format(6 if k < 0.5 else 7, 1 + n % 2), start=0.08, seconds=0.22, semitones=k * 2.5)
        add("clap", at, high(x, 160 + 240 * k), start + (end - start) * k**1.6, 0.08 * (-1) ** n)
        at += next(step for until_, step in steps if k < until_)
        n += 1


roll(17.25, 18, 0.12, 0.42, ((0.67, 0.125), (9, 0.0625)))
roll(41, 44, 0.08, 0.72, ((0.34, 0.25), (0.67, 0.125), (9, 0.0625)))
roll(47, 47.8, 0.12, 0.6, ((0.5, 0.125), (9, 0.0625)))
roll(58, 59.6, 0.12, 0.66, ((0.5, 0.125), (9, 0.0625)))
if LAUNCH:
    roll(-0.5, -0.02, 0.15, 0.6, ((9, 0.0625),))
    roll(61, 61.95, 0.1, 0.72, ((0.3, 0.125), (9, 0.0625)))
SWELLS = ((0, 1.5, 0.45), (2.0, 1.5, 0.35), (62, 1.5, 0.6)) if LAUNCH else ((2.0, 1.5, 0.35),)
for at, long, much in (*SWELLS, (18, 2, 0.4), (24, 1.5, 0.35), (44, 4, 0.55), (47.9, 1.5, 0.6), (56, 1.5, 0.3), (60, 2, 0.6), (E, 2, 0.75)):
    x = read(f"{SAMPLES}{SWELL[long]}")
    peak = int(np.argmax(np.convolve(np.abs(x).max(1), np.ones(2_400) / 2_400, "same")))
    x = fade(x[: peak + 600] / np.abs(x).max(), 0.05, 0.012)
    until("metal", at, x, much)

# ---- The synthesizer

print("synthesizer", round(time.time() - began), "s")
PRESETS = json.load(open(f"{HERE}/presets.json"))


def synth(name, preset, notes):
    """What a preset plays, as a track of its own; three seconds more for its tail."""
    # What lies before the aside, in it and after it, each by itself: its time runs on, the story's doesn't.
    for part_ in (lambda at: at < FROM - 0.03, lambda at: FROM - 0.03 <= at < 1_000, lambda at: at >= 1_000):
        some = [(clock(at), long, note, much) for at, long, note, much in notes if part_(at)]
        if not some:
            continue
        first = min(each[0] for each in some) - 0.05
        last = max(each[0] + each[1] for each in some) + 3
        x = surge(preset, [(at - first, long, note, much) for at, long, note, much in some], last - first)
        add(name, 0, x, film=first)


arp = crew_notes + ostinato(12, 18, 0.7) + ostinato(18, 23, 0.42) + ostinato(24, 25.75, 0.6) + build + ostinato(48, 56, 0.95) + ostinato(56, 60, 0.6)
arp += [(at, 0.4, THEME[n], 0.95) for n, at in enumerate(BEATS["back"])] + [(at, 0.6, LAST[n], 0.95) for n, at in enumerate(BEATS["strokes"])]
if LAUNCH:
    # Over D major the fourth note is sharp.
    arp += [(at, long, 78 if note == 77 else note, much) for start in (0, 62) for at, long, note, much in ostinato(start, start + 2, 0.95)]
    arp += [(at, 0.3, note, 0.95) for at, note in (*zip(OPENING["stages"], STAGES), *zip(BEATS["gates"], (79, 84)))]
synth("arp", PRESETS["pluck"], arp)
synth("runs", PRESETS["run"], [(at, 0.11, note, 0.8) for lane, at, note in commits] + nights + stamps)
synth("pad", PRESETS["pad"], pads)
synth("air", PRESETS["air"], [(at, long, note + 12, much * 0.8) for at, long, note, much in pads if note >= 57])
synth("bass", PRESETS["bass"], bass)
synth("pulse", PRESETS["bass"], pulse)
WIDE = [(start + after, long, note) for start in (0, 62) for after, long, note in TUNE] if LAUNCH else WIDE
synth("lead", PRESETS["lead"], [(at, long * 0.96, note, 0.95) for at, long, note in LEAD] + [(at, long * 0.96, note, 0.95) for at, long, note in WIDE] + [(E, 2.6, 78, 0.9), (E, 2.6, 74, 0.9), (E, 2.6, 81, 0.9)])
for at, long, note, much in bass:
    # Its bite: two saws through a filter that snaps shut.
    t = times(long + 0.09)
    f = hz(note)
    x = ((f * 1.003 * t) % 1 * 2 - 1) * 0.5 + ((f * 0.997 * t + 0.37) % 1 * 2 - 1) * 0.5
    open_ = 0.25 + 0.75 * (np.interp(at, [12, 18, 23, 38, 43.9, 48, 60], [0.1, 0.35, 0.7, 0.1, 1.0, 0.8, 1.0]) if at >= 2 else 1.0)
    x = ladder(x, 90 + 2_600 * open_ * np.exp(-t * (9 if long < 0.2 else 3.5)), 0.28, 1.6)
    add("bite", at, fade(x, 0.002, 0.06), much)
    t = times(long + 0.05)
    x = np.sin(2 * np.pi * hz(note if note < 40 else note - 12) * t) * np.minimum(1, t / 0.006)
    add("sub", at, fade(x, 0.004, 0.05), 0.42 * much)

# ---- Sounds: what is seen is heard


def key(big=False):
    """A key of a keyboard: it lands, and comes up again."""
    t = times(0.16)
    down = band(noise(0.16), 1_300, 4_200) * np.exp(-t * 460) * rng.uniform(0.35, 0.6)
    tone_ = (185 if big else 265) * rng.uniform(0.93, 1.07)
    body = np.sin(2 * np.pi * tone_ * t) * np.exp(-t * 95) * 0.55 + band(noise(0.16), 350, 1_300) * np.exp(-t * 150) * 0.55
    up = np.roll(band(noise(0.16), 1_800, 5_000) * np.exp(-t * 600) * 0.1, int(rng.uniform(0.055, 0.085) * SR))
    return fade(down + body * (1.5 if big else 1.0) + up, 0.0004, 0.02)


def tick(note=93, seconds=0.05, noise_=0.4):
    t = times(seconds)
    return fade(np.sin(2 * np.pi * hz(note) * t) * np.exp(-t * 90) + high(noise(seconds), 5_000) * np.exp(-t * 420) * noise_, 0.0004, 0.01)


def wind(seconds, a, b, peak=0.8, q=0.5, width=0.7):
    """Air that something moves: from `a` to `b` Hz, loudest at `peak` of the way."""
    n = int(seconds * SR)
    k = np.linspace(0, 1, n)
    f = a * (b / a) ** k
    x = noise(seconds, 2)
    x = ladder(x, f, q * 0.4) - ladder(x, f * 0.45, 0.0)
    form = np.where(k < peak, (k / peak) ** 2.2, ((1 - k) / (1 - peak)) ** 1.6)
    return wide(x * form[:, None], width)


def go(seconds=0.4, note=74, up=7):
    """A task on its way along an uplink."""
    t = times(seconds)
    k = t / seconds
    f = hz(note) * 2 ** (up / 12 * k**1.5)
    phase = 2 * np.pi * np.cumsum(f) / SR
    x = (np.sin(phase) + 0.4 * np.sin(2 * phase) + 0.2 * np.sin(3.01 * phase)) * np.sin(np.pi * k**1.4) ** 2 * 0.22
    return stereo(x) + wind(seconds, 700, 5_200, 0.85) * 0.5


def thud(note=45, much=1.0):
    """A card that lands."""
    t = times(0.3)
    x = np.sin(2 * np.pi * np.cumsum(hz(note) * (1 + 1.4 * np.exp(-t * 70))) / SR) * np.exp(-t * 17)
    return fade(np.tanh(x * 1.2) + band(noise(0.3), 700, 2_800) * np.exp(-t * 190) * 0.28, 0.001, 0.08) * much


def relay():
    """Power comes on."""
    t = times(0.5)
    click = band(noise(0.5), 900, 9_000) * np.exp(-t * 330)
    hum = np.tanh(3 * np.sin(2 * np.pi * 73.4 * t)) * np.exp(-t * 7) * (1 - np.exp(-t * 60)) * 0.35
    flutter = np.where(t < 0.05, 1, np.where(t < 0.1, 0.15, np.where(t < 0.17, 0.9, np.where(t < 0.21, 0.4, 1))))
    return fade(click + low(hum, 1_400) * flutter, 0.0004, 0.1)


def refused(much=1.0):
    """Two tones that don't agree."""
    t = times(0.5)
    x = np.sign(np.sin(2 * np.pi * 220 * t)) * np.exp(-t * 14) + np.sign(np.sin(2 * np.pi * 233.1 * t)) * np.exp(-t * 14)
    return low(fade(x * 0.3, 0.001, 0.1), 2_400) * much


def applause(seconds, shape_, hands=34):
    """A hall that claps: every pair of hands at its own pace, each somewhere else."""
    out = np.zeros((int((seconds + 0.5) * SR), 2))
    for _ in range(hands):
        every, at, where = rng.uniform(0.19, 0.3), rng.uniform(0, 0.3), rng.uniform(-0.95, 0.95)
        up, near = rng.uniform(-3, 4), rng.uniform(0.25, 1.0)
        while at < seconds:
            x = pan(hit(ALONE[int(rng.integers(len(ALONE)))], start=0.03, seconds=0.2, semitones=up), where)
            a = int(at * SR)
            out[a : a + len(x)] += x * near * rng.uniform(0.6, 1.0) * np.interp(at, *zip(*shape_))
            at += every * rng.uniform(0.9, 1.12)
    return high(out, 350)


ALONE = [f"{METAL}/Claps/SoloClap_vl{n}.wav" for n in range(1, 5)]


def sold(a, b, much):
    """Seats that go, more and more of them."""
    at = a
    while at < b:
        k = (at - a) / (b - a)
        note = (74, 78, 81, 86, 88, 90)[int(rng.integers(6))] + 12
        add("small", at, tick(note, 0.05, 0.3), much * (0.5 + 0.5 * k), rng.uniform(0.0, 0.85))
        at += rng.uniform(0.6, 1.4) * (0.11 - 0.075 * k)


if LAUNCH:
    # 2,304 tests: a run of ticks, one that fails, then every light is green.
    a = OPENING["tests"]
    for k in range(44):
        add("small", a + 0.62 * k / 44, tick(74 + k // 3, 0.03, 0.9), 0.5, -0.8 + 1.6 * k / 44)
    add("small", a + 0.34, stereo(refused()), 0.75, 0.6)
    add("thuds", OPENING["last"], thud(57, 0.6), 0.7, 0.5)
    # Out it goes, from the left to the right, through every stage.
    add("air sounds", OPENING["deploy"], wind(0.5, 6_000, 400, 0.08), 0.5)
    until("air sounds", OPENING["live"], wind(0.98, 260, 9_000, 0.985), 0.85)
    for n, at in enumerate(OPENING["stages"]):
        add("thuds", at, relay(), 0.6, -0.8 + 0.53 * n)
        add("small", at, tick(86 + 2 * n, 0.06, 0.8), 0.7, -0.8 + 0.53 * n)
    # Live: its seats land like rain, and are sold.
    add("air sounds", OPENING["live"], wind(1.0, 300, 5_000, 0.2, 0.4, 1.4), 0.7)
    for k in range(30):
        add("small", OPENING["live"] + 0.18 + 0.3 * k / 30 + human(0.006), tick(96 - k // 3, 0.025, 1.0), 0.3, 0.1 + 0.7 * k / 30)
    sold(OPENING["live"] + 0.55, 1.97, 0.45)
    add("applause", OPENING["live"] + 0.35, applause(1.63, ((0, 0), (0.5, 0.45), (0.8, 1.0), (1.63, 1.0))), 1.0)
else:
    # A counter that runs out.
    for k in range(16):
        at = 0.75 * (k / 16) ** 1.9
        add("small", at, tick(86 - k // 3, 0.04), 0.5 * (1 - k / 22), 0.5 - k / 16)
# Air drawn in before the way back.
until("air sounds", 2.0, wind(0.9, 300, 7_000, 0.97), 0.55)
# Back over 184 days: a tick for every fourth.
line = np.linspace(0, 1, 4_000)
soft = (line * line * (3 - 2 * line)) ** 1.15
a, b = BEATS["rewind"]
for day in range(4, 184, 4):
    at = a + (b - a) * np.interp((184 - day) / 183, soft, line)
    add("small", at, tick(86 + day // 15, 0.03, 1.4), 0.36, 0.6 - 1.2 * (at - a) / (b - a))
# The sentence.
a, b = BEATS["typing"]
GOAL = "Build a ticket shop that survives opening day." if LAUNCH else "Move billing out of the monolith. No downtime."
for n, letter in enumerate(GOAL):
    add("keys", a + (n + 1) * (b - a) / len(GOAL) + human(0.004), key(letter == " "), rng.uniform(0.6, 1.0), 0.25 + rng.uniform(-0.12, 0.12))
add("keys", BEATS["send"], key(True), 1.5, 0.3)
add("air sounds", BEATS["send"] - 0.02, wind(1.1, 5_200, 260, 0.08), 0.42)
for n, at in enumerate(LANDS):
    until("air sounds", at + 0.03, go(0.4, 69 + n * 2, 5), 0.6, PLACE[n])
    add("thuds", at, thud(45 + n), 0.85, PLACE[n])
for n, at in enumerate(TASKS):
    add("air sounds", at, go(0.42, 74, 7), 0.62, (-0.35, -0.3, 0.35, 0.35)[n])
    add("small", at + 0.22, tick(86, 0.06), 0.5, (-0.2, -0.2, 0.3, 0.3)[n])
    add("thuds", at + 0.4, thud(52, 0.5), 0.6, (-0.1, -0.1, 0.5, 0.5)[n])
for at, where in zip(BEATS["answers"], (0.4, 0.0, 0.4, 0.0)):
    add("air sounds", at, go(0.46, 86, -5)[::-1], 0.5, where)
for n, at in enumerate(BEATS["branches"]):
    add("air sounds", at, go(0.6, 57 + 5 * (2 - n), 12), 0.6, WHERE[n])
    add("thuds", at, thud(50), 0.6, WHERE[n])
for lane, at, note in commits:
    add("small", at, tick(note + (12 if lane == 2 else 0), 0.04, 0.8), 0.3, WHERE[lane])
for n, at in enumerate(BEATS["merges"]):
    until("air sounds", at + 0.02, wind(0.42, 500, 6_500, 0.96), 0.5, (0.0, 0.2, 0.4)[n])
# One cent.
t = times(0.5)
wrong = np.sign(np.sin(2 * np.pi * 220 * t)) * np.exp(-t * 14) + np.sign(np.sin(2 * np.pi * 233.1 * t)) * np.exp(-t * 14)
add("thuds", BEATS["issue"], thud(38, 1.2), 1.0, -0.25)
add("small", BEATS["issue"], low(fade(wrong * 0.3, 0.001, 0.1), 2_400), 0.5, -0.2)
add("thuds", BEATS["issue"] + 0.5, thud(45), 0.8, 0.25)
for k in range(8):
    add("small", 26 + k * 0.5, tick(79 if k % 2 else 81, 0.05, 1.2), 0.24, 0.55)
add("air sounds", BEATS["found"], wind(1.5, 600, 7_000, 0.12), 0.26)
add("air sounds", BEATS["noted"] - 0.7, go(1.15, 69, 12), 0.5, 0.1)
add("thuds", 32, thud(41), 0.7, 0.2)
for n, at in enumerate(BEATS["notes"]):
    for k in range(((31, 27, 37, 29) if LAUNCH else (24, 26, 19, 31))[n]):
        add("small", at + k / 44, tick(100 + (k * 3) % 5, 0.02, 0.7), 0.1, 0.1 + k / 90)
for at, _, note, much in nights:
    add("small", at, tick(note + 24, 0.03, 0.9), 0.16 if at > 38 else 0.12, 0.3 if at > 38 else -0.1)
t = times(5.9)
k = t / 5.9
rise = ladder(noise(5.9, 2), 260 * (9_000 / 260) ** k**1.5, 0.35) * (k**2.4)[:, None]
saws = sum(((np.cumsum(hz(n) * 2 ** (k**2 * 1.0)) / SR) % 1) * 2 - 1 for n in (50, 50.08, 57, 57.07)) / 4
rise += ladder(stereo(saws), 200 * (6_000 / 200) ** k**1.4, 0.3) * (k**2)[:, None] * 0.5
until("air sounds", 44, fade(rise, 0.1, 0.004), 0.85)
# The full stop: what was there falls away in a third of a second.
t = times(0.7)
down = 220 * np.exp(-t * 6.5) + 24
x = np.tanh(2.2 * np.sin(2 * np.pi * np.cumsum(down) / SR)) * np.exp(-t * 5)
add("stop", 44, low(x, 1_800), 0.75)
add("stop", 44, relay(), 0.7)
a, b = BEATS["terminal"]
for n, letter in enumerate("pi-roam restart"):
    add("keys", a + (n + 1) * (b - a) / 15 + human(0.005), key(letter == " "), rng.uniform(0.75, 1.1), -0.25 + rng.uniform(-0.1, 0.1))
add("keys", b + 0.12, key(True), 1.7, -0.15)
add("small", b + 0.5, tick(69, 0.08, 0.3), 0.4, -0.3)
until("air sounds", 46, wind(0.42, 90, 900, 0.97), 0.55)
for n, at in enumerate(BEATS["back"]):
    add("thuds", at, relay(), 0.95, (-0.35, 0.0, 0.4, 0.05)[n])
    add("thuds", at, thud(38 + (n == 3) * 7, 0.7), 0.8, (-0.35, 0.0, 0.4, 0.05)[n])
a, b = BEATS["pending"]
add("air sounds", a, go(b - a, 74, 12), 0.75, 0.1)
until("air sounds", 47.86, wind(0.86, 240, 9_500, 0.98), 0.8)
add("voices", b, vibes.play(81, 0.6, 0.9), 0.9, -0.2)
# The app: a cut a bar, and what its cursor does.
for at in BEATS["cuts"][1:]:
    until("air sounds", at + 0.03, wind(0.3, 900, 6_000, 0.9), 0.32)
    add("thuds", at, thud(43), 0.7)
PRESSES = json.load(open(f"{HERE}/presses.json"))[STORY]
for at in PRESSES.get("zooms", ()):
    # Out, until all of it is there.
    add("air sounds", at, wind(1.5, 5_600, 190, 0.3, 0.45, 1.3), 1.0)
    add("thuds", at, thud(33, 1.2), 1.0)
for at in PRESSES["keys"]:
    add("keys", at, key(), 0.55, 0.35)
for at in PRESSES["clicks"]:
    add("small", at, tick(88, 0.05, 1.4), 0.7, 0.35)
for at in PRESSES["wires"]:
    until("air sounds", at + 0.02, go(0.42, 74, 7), 0.5, 0.3)
    add("thuds", at, thud(57, 0.7), 0.7, 0.45)
for n, at in enumerate(PRESSES["lands"]):
    add("thuds", at, thud(45 + n * 2, 0.6), 0.6, (0.0, 0.3, 0.6, 0.3, 0.6)[n])
for n, at in enumerate(BEATS["stamps"]):
    add("thuds", at, thud(45 + n, 0.7), 0.32, -0.6 + 1.2 * (n % 2))
for n, at in enumerate(BEATS["late_merges"]):
    until("air sounds", at + 0.02, go(0.24, 74 + n, 7), 0.18, 0.5 - (n % 2))
if LAUNCH:
    # The tests on their wall, the road through both gates, and the shop.
    for k in range(40):
        add("small", 60 + 0.6 * k / 40, tick(74 + k // 3, 0.03, 0.9), 0.4, -0.1 + 0.8 * k / 40)
    add("small", 60.45, stereo(refused()), 0.5, 0.5)
    add("thuds", BEATS["last_test"], thud(57, 0.6), 0.7, 0.4)
    add("air sounds", 60.8, wind(0.5, 400, 2_600, 0.7), 0.5)
    for n, at in enumerate(BEATS["gates"]):
        until("air sounds", at + 0.04, wind(0.36, 300, 6_500, 0.93), 0.85)
        add("thuds", at, relay(), 1.0)
        add("thuds", at, thud(43 + 2 * n), 0.9)
    until("air sounds", BEATS["live"], wind(0.36, 400, 9_500, 0.97), 0.9)
    sold(62.55, 65.9, 0.4)
    # A light for everybody who had a part in it.
    for n, at in enumerate(BEATS["thanks"]):
        add("air sounds", at, go(0.75, 81 + (n % 4) * 2, -7), 0.32, 0.6 * (-1) ** n)
    add("applause", 63.9, applause(4.6, ((0, 0), (0.6, 0.6), (2.0, 1.0), (2.6, 0.9), (4.6, 0))), 1.0)
else:
    # 18,402 lines: each beat takes some, and paper tears.
    for n, at in enumerate(BEATS["deletes"]):
        column, down = divmod(n, 28 / 3)
        where = (-0.1, 0.35, 0.75)[int(column)]
        x = band(noise(0.09, 2), 900 + 260 * (9 - down), 7_500) * np.exp(-times(0.09) * 38)[:, None]
        add("small", at, fade(x, 0.0005, 0.02), 0.62, where)
        add("small", at, tick(88 - int(down) * 2, 0.05, 0.2), 0.42, where)
        add("thuds", at, thud(50 - int(down), 0.4), 0.42, where)
add("air sounds", 61.95, wind(1.3, 180, 2_600, 0.45, 0.4, 1.4), 0.9)
until("air sounds", E, wind(1.4, 260, 9_000, 0.985), 0.7)
# The wire is drawn, the goal runs along it, the answers come home.
for n in range(8):
    add("small", BEATS["end"] + 0.22 + n * 0.035, tick(74 + (0, 4, 7, 12, 16, 19, 24, 28)[n], 0.05, 0.4), 0.26, -0.7 + n * 0.12)


def wire(seconds, backwards=False):
    """What runs along the wire: a string that is stroked, from one side to the other, up an octave or down."""
    t = times(seconds)
    k = t / seconds
    rise = (1 - k if backwards else k) ** 1.3
    x = np.zeros(len(t))
    for part, much in ((1, 1.0), (1.5, 0.5), (2, 0.35), (3, 0.16), (4.01, 0.08)):
        x += np.sin(2 * np.pi * np.cumsum(hz(62) * part * 2**rise) / SR + 0.4 * np.sin(2 * np.pi * 5.5 * t)) * much
    x = x * 0.4 + band(noise(seconds), 2_500, 7_000) * 0.05
    x = x * np.sin(np.pi * np.clip(k, 0, 1)) ** 1.5
    where = 0.75 - 1.6 * k if backwards else -0.85 + 1.6 * k
    return np.stack([x * np.cos((where + 1) * np.pi / 4), x * np.sin((where + 1) * np.pi / 4)], 1)


a, b = BEATS["wire"]
add("air sounds", a, wire(0.95), 0.34)
add("air sounds", b - 0.9, wire(1.1), 0.22)
add("air sounds", E + 2.75, wire(0.75, True), 0.26)
for n, at in enumerate(BEATS["strokes"]):
    add("thuds", at, relay(), 0.6, (0.35, 0.5, 0.62, 0.75)[n])
add("thuds", BEATS["home"], relay(), 0.6, -0.8)
add("thuds", BEATS["home"], thud(38, 0.8), 0.8, -0.3)

# ---- The chat: everything from one place, dry, as from a small loudspeaker

paper = np.zeros(N)


def dot(s, x, gain=1.0):
    """Puts `x` into the aside at its second `s`: one voice, in the middle."""
    x = x if x.ndim == 1 else x.mean(1)
    a = int(round((LEAD_IN + FROM + s) * SR))
    b = min(N, a + len(x))
    paper[a:b] += x[: b - a] * gain


#: One note for everything that is said, whoever says it.
SAYS = band(piano.play(62, 0.42, 0.55, 0.001, 0.12).mean(1), 240, 3_200)
SAYS = SAYS / np.abs(SAYS).max()


def pop(low_=False):
    t = times(0.09)
    x = np.sin(2 * np.pi * np.cumsum((410 if low_ else 620) * (1 + 0.5 * np.exp(-t * 120))) / SR) * np.exp(-t * 62)
    return fade(x, 0.0006, 0.02)


for n, s_ in enumerate(ASIDE["rows"]):
    dot(s_ + 0.02, SAYS, 0.62)
    dot(s_ + 0.02, pop(n % 2 == 1), 0.5)
# Faster and faster, until it is a rattle; then it stands still.
at, halt = ASIDE["rows"][-1], ASIDE["asks"][0]
while at < halt - 0.03:
    k = (at - ASIDE["rows"][-1]) / (halt - ASIDE["rows"][-1])
    at += 1 / (9 + 60 * k**1.3)
    dot(at, SAYS[: int(0.12 * SR)] * np.exp(-times(0.12) * 26), 0.5 - 0.18 * k)
    dot(at, pop(), 0.22)
for n, s_ in enumerate(ASIDE["asks"]):
    dot(s_ + 0.02, SAYS if n % 2 == 0 else band(piano.play(50, 0.5, 0.5, 0.001, 0.15).mean(1), 160, 2_400) * 9, 0.85 if n % 2 == 0 else 0.6)
    dot(s_ + 0.02, pop(n % 2 == 1), 0.75)
for after, f in ((0, 466), (0.11, 349)):
    t = times(0.3)
    dot(ASIDE["notice"] + 0.03 + after, fade((np.sin(2 * np.pi * f * t) + 0.35 * np.sin(4 * np.pi * f * t)) * np.exp(-t * 17), 0.001, 0.05), 0.55)
# One steps back: all that was said, so fast that it is a tone. It ends on the D the string is tuned to.
a, b = ASIDE["away"], ASIDE["string"]
at = a
while at < b:
    k = (at - a) / (b - a)
    rate = 9 * (146.83 / 9) ** (k**0.8)
    grain = min(0.09, 2.6 / rate)
    dot(at, SAYS[: int(grain * SR)] * np.exp(-times(grain) * (18 + 60 * k)), 0.55 + 0.35 * k)
    dot(at, pop()[: int(0.02 * SR)], 0.3 * (1 - k))
    at += 1 / rate


@numba.njit(cache=True)
def _string(length, tune, bright, seed):
    """A plucked string (Karplus and Strong) whose pitch `tune` (Hz, by sample) goes along as it is wound up."""
    np.random.seed(seed)
    size = 1_200
    ring = np.zeros(size)
    for n in range(size):
        ring[n] = np.random.random() * 2 - 1
    out_, write, last = np.zeros(length), 0, 0.0
    for n in range(length):
        delay = 48_000 / tune[n]
        at_ = write - delay
        while at_ < 0:
            at_ += size
        i = int(at_)
        frac = at_ - i
        value = ring[i % size] * (1 - frac) + ring[(i + 1) % size] * frac
        last = bright * value + (1 - bright) * last
        ring[write] = last * 0.9985
        out_[n] = last
        write = (write + 1) % size
    return out_


long_ = ASIDE["snap"] - ASIDE["string"]
t = times(long_)
k = t / long_
# Tighter and tighter: up a fourth, and it trembles.
tune = 146.83 * 2 ** ((5 * k**2.6 + 0.35 * k**3 * np.sin(2 * np.pi * 27 * t)) / 12)
strung = _string(len(t), tune, 0.62, 7)
strung = strung / np.abs(strung).max() * (0.55 + 0.75 * k**1.6)
creak = band(noise(long_), 500, 2_600) * (np.abs(np.sin(np.cumsum(2 * np.pi * (24 + 60 * k**2)) / SR)) ** 14) * k**2.2
dot(ASIDE["string"], fade(strung, 0.0006, 0.004), 2.3)
dot(ASIDE["string"], fade(creak, 0.05, 0.004), 3.0)
# A room with a computer in it.
dot(0, fade(low(noise(ASIDE["snap"] - 0.02), 420, 1) * 0.02, 0.02, 0.01), 1.0)
paper = high(low(paper, 4_200, 2), 150, 2)
# It snaps: a crack, and an end that flies to each side.
t = times(0.5)
crack = high(noise(0.5), 1_800) * np.exp(-t * 95) + band(noise(0.5), 300, 1_600) * np.exp(-t * 40) * 0.7
add("stop", SNAP, stereo(fade(crack, 0.0002, 0.05)), 1.1)
for side in (-1, 1):
    flies = np.sin(2 * np.pi * np.cumsum(420 + 2_900 * np.exp(-t * (13 + side))) / SR) * np.exp(-t * 13) * 0.35 + band(noise(0.5), 1_200, 7_000) * np.exp(-t * 11) * 0.3
    add("air sounds", SNAP + 0.012, fade(flies, 0.001, 0.05), 0.85, side * 0.95)
add("air sounds", SNAP, wind(2.4, 240, 8_500, 0.16, 0.3, 1.5), 1.0)

KEPT = args[args.index("--kept") + 1] if "--kept" in args else None
if KEPT:
    np.savez(KEPT, kicks=np.array(kicks), **{name: x.astype(np.float32) for name, x in tracks.items()})
if "--music" in args:
    tracks = {name: x for name, x in tracks.items() if name not in SOUNDS}
if TAKE:
    # The hook is what was played here, whole; so is the blow of each great hit, and the four notes when they matter.
    t = STORY_AT
    # What is played here is what one hears at the start, and as the grid opens.
    first = np.maximum((t < 1.98) * 1.0, np.where(OWN >= ASIDE["snap"] - 0.02, np.clip((HELD + 0.9 - OWN) / 1.2, 0, 1), 0))
    window = first.copy()
    LAST_HITS = ((60, 0.7), (61.25, 0.6), (61.625, 0.6), (62, 0.9)) if LAUNCH else ((60, 0.8), (62, 0.6))
    for at, much in ((23, 0.35), (23.5, 0.35), (24, 0.45), (48, 0.7), (56, 0.6), *LAST_HITS, (E, 0.8)):
        window = np.maximum(window, np.where((t >= at - 0.01) & (t < at + 2), np.exp(-(t - at) / 0.5), 0) * much)
    four = ((t > 9.9) & (t < 12.5)) | ((t > 45.9) & (t < 48)) | ((t > E + 1.4) & (t < E + 7))
    if LAUNCH:
        four |= ((t > 60) & (t < 60.98)) | ((t > 64.2) & (t < 66))
    keep = {**{name: 1.0 for name in SOUNDS}, "voices": np.maximum(four * 1.0, first), **{name: window for name in ("drums low", "metal", "brass", "sub", "piano")}}
    keep = {**{name: first for name in tracks}, **keep}
    tracks = {name: x * (keep[name] if np.isscalar(keep[name]) else keep[name][:, None]) for name, x in tracks.items() if name in keep}

# ---- The desk

print("desk", round(time.time() - began), "s")
#: As loud as each is where it plays (LUFS), and how much of it goes to the hall, the room and the echo (dB; None: nothing).
DESK = {
    "kick": (-17.5, None, -28, None),
    "sub": (-20.5, None, None, None),
    "bass": (-22.0, None, None, None),
    "bite": (-25.5, None, -22, None),
    "pulse": (-30.0, -20, None, None),
    "clap": (-26.0, -20, -11, None),
    "hats": (-33.0, None, -14, None),
    "drums low": (-22.0, -11, -13, None),
    "metal": (-28.0, -14, None, None),
    "piano": (-25.5, -9, -15, -18),
    "voices": (-27.0, -8, None, -10),
    "strings": (-30.0, -7, -16, None),
    "strings high": (-30.0, -6, None, None),
    "strings lead": (-25.5, -7, None, None),
    "strings short": (-28.5, -10, -11, None),
    "brass": (-26.5, -8, -14, None),
    "arp": (-27.5, -14, None, -9),
    "runs": (-28.5, -12, None, -11),
    "pad": (-31.5, -11, None, None),
    "air": (-34.0, -9, None, None),
    "lead": (-26.5, -11, None, -12),
    "tones": (-35.0, -8, None, -12),
    "keys": (-31.0, -26, -12, None),
    "small": (-33.0, -14, -14, -14),
    "thuds": (-27.0, -15, -12, None),
    "air sounds": (-29.0, -10, None, None),
    "stop": (-22.0, -12, None, None),
    "applause": (-33.0, -9, -16, None),
}
#: What gives way to the kick, and how far.
DUCKED = {"bite": 0.62, "bass": 0.62, "sub": 0.5, "pad": 0.5, "air": 0.45, "strings": 0.34, "arp": 0.22, "runs": 0.15, "strings lead": 0.12, "lead": 0.2, "brass": 0.12}
CUT = {"pad": 170, "air": 420, "strings": 120, "strings high": 300, "strings lead": 220, "strings short": 90, "arp": 200, "runs": 220, "voices": 160, "lead": 200, "brass": 90, "hats": 4_500, "clap": 150, "metal": 260, "small": 300, "keys": 110, "air sounds": 170, "piano": 34, "tones": 300}
OPEN = {
    # How far the filter is open.
    "arp": ((0, 1_100), (10, 1_300), (12, 2_200), (18, 5_200), (23, 8_000), (26, 900), (32, 420), (38, 900), (40, 1_300), (43.9, 9_000), (46, 3_000), (48, 13_000), (60, 13_000), (64, 4_200), (72, 1_500)),
    "runs": ((0, 9_000), (18, 7_000), (23, 11_000), (35.4, 1_600), (38, 2_200), (43.9, 14_000), (56, 14_000), (72, 9_000)),
    "bass": ((0, 700), (12, 420), (18, 900), (23, 1_600), (26, 300), (38, 260), (43.9, 3_600), (48, 2_400), (60, 2_800), (64, 900), (72, 300)),
    "pad": ((0, 900), (8, 700), (18, 2_200), (24, 5_000), (26, 700), (30, 2_400), (38, 1_200), (43.9, 7_000), (48, 6_500), (64, 9_000), (72, 1_200)),
}
duck = np.zeros(N)
for at, much in kicks:
    a = int(clock(at) * SR)
    b = min(N, a + int(0.42 * SR))
    t = np.arange(b - a) / SR
    duck[a:b] = np.maximum(duck[a:b], min(1, much) * np.minimum(1, t / 0.006) * np.exp(-np.maximum(0, t - 0.05) / 0.11))

hall = room(3.4, 5_000, 0.024, 210, 1)
small_room = room(0.55, 7_000, 0.004, 260, 2)
halves = shape(((0, 1), (43.985, 1), (43.99, 0), (99, 0)))
rooms = np.zeros((N, 2))
dry = {}
for name, x in tracks.items():
    want = DESK[name][0]
    if name in OPEN:
        x = ladder(x, shape(told(OPEN[name], ((-2, 6_000), (1.99, 12_000)), ((63.9, 13_000), (64.1, 3_000)))), 0.12, 0.9)
    if name in CUT:
        x = high(x, CUT[name], 2)
    if name in ("strings lead", "lead"):
        x = bell(x, 2_800, -2.5, 1.0)
    if name in ("strings", "pad", "piano", "brass", "strings short"):
        # Room for what leads.
        x = bell(x, 620, -3.0, 0.7)
    if name == "clap":
        x = compress(x, -20, 3, 0.004, 0.08, 2)
    if name in ("drums low", "piano"):
        x = compress(x, -20, 2.2, 0.02, 0.2, 2)
    if name in ("bass", "bite", "kick", "sub"):
        x = wide(x, 0.35 if name == "bass" else 0.0)
    if TAKE and name == "voices":
        want -= 5
    is_ = loudness(x[: int(LONG * SR)])
    x = x * db(want - is_) if np.isfinite(is_) else x
    if name in DUCKED:
        x = x * (1 - DUCKED[name] * duck)[:, None]
    dry[name] = x
# What rings when the server stops goes with it: the rooms before the stop, and those after.
for part, gate in ((halves, shape(((0, 1), (43.985, 1), (44.04, 0), (99, 0)))), (1 - halves, np.ones(N))):
    sends = [np.zeros((N, 2)) for _ in range(3)]
    for name, x in dry.items():
        for bus, send in zip(sends, DESK[name][1:]):
            if send is not None:
                bus += x * part[:, None] * db(send)
    tail = echo(sends[2], 0.375, 0.44)
    wet = through(high(sends[0], 180), hall) * 0.75 + through(sends[1], small_room) * 0.9 + tail * 0.75 + through(tail, hall) * 0.2
    rooms += bell(wet, 500, -2.5, 0.8) * (gate * (1 - 0.32 * duck))[:, None]
before = shape(((0, 1), (43.985, 1), (44.0, 0), (45.98, 0), (46, 1), (99, 1)))
after = {"keys", "small", "stop", "air sounds"}
music = sum(x * (1 if name in after else before[:, None]) for name, x in dry.items()) + rooms

# Air: the difference between silence and a file that ended.
air = low(high(noise(LONG + 4, 2), 90), 3_800, 1) * db(-66)
music = music + air

# ---- The way back is the film's own end, backwards and seven times as fast, as a tape does it



def tape_of(film):
    a, b = BEATS["rewind"]
    piece = film[int(clock(50) * SR) : int(clock(64) * SR)][::-1]
    fast = soxr.resample(piece, SR * 7, SR)
    t = np.arange(len(fast)) / SR
    wow = np.interp(np.clip(t + 0.004 * np.sin(2 * np.pi * 7 * t), 0, t[-1]), t, np.arange(len(fast)))
    fast = fast[np.clip(wow.astype(int), 0, len(fast) - 2)]
    fast = high(low(fast, 6_500, 2), 320, 2) * np.interp(t, [0, 0.1, 1.55, 2.0], [0.2, 1, 0.8, 0.0])[:, None]
    tape = np.zeros((N, 2))
    fast = fast[: int((b - a) * SR)]
    a = int(clock(a) * SR)
    tape[a : a + len(fast)] = fast
    return tape


if not TAKE and "--music" not in args:
    music = music + tape_of(music) * db(-9)

# ---- The aside goes in: nothing rings on into it, and what is in it has no room

SNAPS = ASIDE["snap"]
PAPER_GATE = np.where((OWN >= 0) & (OWN < SNAPS - 0.004), np.clip(1 - OWN / 0.03, 0, 1), 1.0)
paper = paper * db(-25.5 - loudness(stereo(paper[int((LEAD_IN + FROM) * SR) : int((LEAD_IN + FROM + SNAPS) * SR)])))
music = music * PAPER_GATE[:, None]

# ---- The master

print("master", round(time.time() - began), "s")
#: How loud each part of the film may be (dB): it whispers before it shouts.
ARC = (
    (0, 0.5), (1.9, 0), (2, -4), (3.9, -4), (4, -8), (8, -8), (9.9, -7), (10, -5.5), (12, -5), (12.1, -5), (18, -3.5),
    (18.1, -2.2), (22.9, -1.8), (23, -0.2), (25, -0.2), (26, -7.5), (29.5, -5.5), (30, -7), (32, -7), (36, -6.5), (38, -5.5), (42, -2.5),
    (43.98, 0.5), (44, 0), (44.4, -1), (46, -4.5), (47.8, -2), (48, 0), (60, 0.3), (62, 0), (64, 0.8), (66, -0.5), (68, -2), (72, -5),
)
ARC = told(ARC, ((-2, -2), (-1, -3.5), (-0.02, -2), (0, 0.8), (1.9, 0.5)), ((60.7, -1), (61.25, -0.5), (62, 0.8), (63.9, 0), (64, -4.5), (65.9, -2.5)))
#: What a take still needs (dB): its quiet parts heard on a phone, too.
RISE = (
    (0, -60), (1.97, -60), (2, 0), (3.9, 0), (4, 5), (9.9, 5), (10, 2), (14, 0.5), (18, 0), (25.4, 0), (26, 4), (30, 4.5), (37.9, 4.5), (38, 1.5),
    (43, 0), (46, 2), (47.9, 0.5), (48, 0), (59.9, 0), (60, 1.5), (62, 1), (64, 1.5), (67, 1.5), (68, 2), (72, 3),
)
RISE = told(RISE, ((-2, -60), (1.97, -60)), ((60.7, 1), (62, 1), (63.9, 1), (64.1, 2), (65.9, 2)))
#: How far the sounds come forward: more where the music is loud, or nobody hears them.
HEARD = (
    (0, 2), (1.99, 2), (2, -1), (3.99, -1), (4, -3), (7.4, -3), (9.6, -4), (12, 0), (18, 2), (25, 2), (26, -1), (30, -1), (35.4, -2), (35.5, -5),
    (38, -1), (43.9, 1), (44, 2), (44.4, 4), (45.9, 4), (46, -1), (47.9, 0), (48, 4.5), (55.9, 4.5), (56, 1), (60, 2), (62, 2), (64, 0), (67, 0), (72, 0),
)
#: Going live is the loudest there is, both times: what comes before it holds back.
HEARD = told(HEARD, ((-2, 0), (-1.02, 0), (-1, -3), (-0.02, -1.5), (0, 3), (1.99, 2.5)), ((61.2, 0), (61.97, 0.5), (62, 3), (63.9, 2), (64, 1), (65.9, 1)))
if TAKE:
    take = np.zeros((N, 2))
    x, rate = sf.read(TAKE, always_2d=True)
    x = soxr.resample(x, rate, SR) if rate != SR else x
    take[: min(N, len(x))] = x[: int((LONG - 0.0) * SR)][:N]
    # A model fills a silence with something: the full stop stays one.
    take *= shape(((0, 1), (43.985, 1), (44.01, 0), (45.97, 0), (45.985, 1), (99, 1)))[:, None]
    take *= db(-14.0 - loudness(take[: int(LONG * SR)]))
    a, b = BEATS["rewind"]
    take *= db(shape(RISE, ((0, -90), (ASIDE["snap"] - 0.03, -90), (ASIDE["snap"], 0), (HELD - 0.6, 1), (HELD, 5))))[:, None]
    x = take + music * db(shape(HEARD, ((0, 4), (HELD - 1, 3), (HELD, -3))))[:, None] * PAPER_GATE[:, None]
    b = int(clock(b) * SR)
    x[:b] += tape_of(take)[:b] * db(-8)
    x = high(x, 24, 2)
    x = shelf(x, 8_500, 2.0, "high")
else:
    x = high(music, 24, 2)
    x = bell(x, 260, -1.5, 0.8)
    x = bell(x, 800, -2.0, 0.6)
    x = shelf(x, 9_000, 2.5, "high")
    x = compress(x, -17, 1.6, 0.03, 0.22, 0)
    x = x * db(shape(ARC, ((0, -4), (HELD - 1.2, -4), (HELD, -8))))[:, None]
x = x + stereo(paper) * (1 if TAKE or "--music" not in args else 0)
x = np.tanh(x * 1.15) / 1.15
x = x[: int(LONG * SR)]
TARGET = -13.0
gain = db(TARGET - loudness(x))
for _ in range(3):
    y = limit(x * gain, -1.2)
    gain *= db(TARGET - loudness(y))
y = limit(x * gain, -1.2)
y = fade(y, 0.002, 1.2)
os.makedirs(os.path.dirname(os.path.abspath(OUT)), exist_ok=True)
sf.write(OUT, y.astype(np.float32), SR, subtype="PCM_24")
print(f"{OUT}: {loudness(y):.1f} LUFS, peak {20 * np.log10(np.abs(y).max()):.1f} dB, {time.time() - began:.0f} s")
if STEMS:
    os.makedirs(STEMS, exist_ok=True)
    for name, x in dry.items():
        sf.write(f"{STEMS}/{name}.wav", (x[: int(LONG * SR)] * gain).astype(np.float32), SR)
    sf.write(f"{STEMS}/rooms.wav", (rooms[: int(LONG * SR)] * gain).astype(np.float32), SR)
