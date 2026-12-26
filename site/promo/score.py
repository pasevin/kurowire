"""The film's music and its sounds, on the beats film.ts moves to (beats.json).

    python score.py guide.wav --music            the music alone, as played here
    python takes.py guide.wav takes              the same, recorded again by a music model that keeps to it
    python score.py --take takes/best.wav        out/opening-day.wav, which render.ts puts under the pictures
                    [--after takes/other.wav]    another take from the silence on in which everything stops

Needs what sound.py says it needs. Without a take the film gets what was played here.

The music does what the film shows. Four agents join, each with one note: D, A, E, F. Those four are the theme: alone on
a piano while a prompt is typed, then a crew, one by one. A task brings an instrument in. A commit is a note, a merge a
chord. What the project remembers is a melody that grows. When everything stops, the music loses its power as well, in
the middle of a phrase; the four come back in the order they came, and the phrase goes on where it was. At the end the F
is sharp.
Going live has three chords, B flat, C and D major: at the start, and again at the end.
A chat is one note from one place, again and again; each new one has a note of its own. Then there are nine of them, and
each is so fast that it is a string. They are strummed, wound up, and they snap; and the grid is wide.

120 beats a minute: a beat is half a second, a bar two. Every scene starts with a bar.
"""

import json
import os
import sys
import time

from sound import *

HERE = os.path.dirname(os.path.abspath(__file__))
args = sys.argv[1:]
BEATS = json.load(open(f"{HERE}/beats.json"))
LONG = BEATS["length"]
OPENING = BEATS["opening"]
#: Where each part begins.
TOOL, CHAT, SNAP, GRID = BEATS["tool"], BEATS["chat"], BEATS["snap"], BEATS["snap"] + 2
CREW, CAST, WORK, LANES_ = BEATS["crew"][0], BEATS["tasks"][0] - 2, BEATS["tasks"][0], BEATS["branches"][0]
BUG, MEMORY, NIGHTS, PEAK = BEATS["issue"], BEATS["roadmap"][0] - 0.5, BEATS["nights"], BEATS["stop"] - 2
STOP, BACK, APP, ZOOM = BEATS["stop"], BEATS["back"][0], BEATS["app"], BEATS["zoom"]
DOZEN, ROAD, LIVE = BEATS["stamps"][0], BEATS["gates"][0] - 1, BEATS["live"]
#: The red card.
E = BEATS["end"]
N = int((LONG + 4) * SR)
#: A sixteenth.
S = 0.125
OUT = args[0] if args and not args[0].startswith("--") else f"{HERE}/out/opening-day.wav"
STEMS = args[args.index("--stems") + 1] if "--stems" in args else None
TAKE = args[args.index("--take") + 1] if "--take" in args else None
ANOTHER = args[args.index("--after") + 1] if "--after" in args else None
#: `--music`: without the sounds of what is seen.
SOUNDS = {"keys", "small", "thuds", "air sounds", "stop", "applause"}
began = time.time()

tracks = {}


def add(name, at, x, gain=1.0, where=None, before=0):
    """Puts `x` on a track at second `at`, or so many samples `before`; `where`: left -1, right 1."""
    track = tracks.setdefault(name, np.zeros((N, 2)))
    x = stereo(x) if where is None else pan(x, where)
    a = int(round(at * SR)) - before
    if a < 0:
        x, a = x[-a:], 0
    b = min(N, a + len(x))
    if b > a:
        track[a:b] += x[: b - a] * gain


def until(name, at, x, gain=1.0, where=None):
    """The same, ending at `at`."""
    add(name, at, x, gain, where, len(x))


#: The film's second at each sample.
AT = np.arange(N) / SR


def shape(points):
    """A line through (second, value) points, for the whole film."""
    return np.interp(AT, [p[0] for p in points], [p[1] for p in points])


# ---- Harmony

Dm = (38, (50, 57, 62, 64, 65))
Bb = (34, (46, 53, 58, 62, 65, 69))
F = (29, (41, 48, 57, 60, 65, 67))
C = (36, (48, 55, 60, 62, 64, 67))
Gm = (31, (43, 50, 58, 62, 65, 69))
G = (31, (43, 50, 59, 62, 67, 69))
A = (33, (45, 52, 57, 61, 64))
DM = (26, (50, 57, 62, 66, 69, 76))
#: From, to, chord. What isn't here has no chord.
HARMONY = (
    (2, 3, Bb),
    (3, 4, C),
    (4, 6, DM),
    (6, 7, G),
    (7, 8, A),
    (32, 34, F),
    (34, 36, C),
    (36, 38, Dm),
    (38, 40, F),
    (40, 42, Bb),
    (42, 44, C),
    (44, 46, Dm),
    (46, 47, Bb),
    (47, 48, F),
    (48, 48.5, Bb),
    (48.5, 49, C),
    (49, 50, Dm),
    (54, 56, F),
    (56, 58, Bb),
    (58, 60, F),
    (60, 62, Gm),
    (62, 64, C),
    (64, 66, Dm),
    (66, 68, Bb),
    (68, 69, C),
    (69, 70, A),
    (70, 72, Dm),
    (78, 79, Bb),
    (79, 80, C),
    (80, 82, Dm),
    (82, 84, Bb),
    (84, 86, F),
    (86, 88, C),
    (88, 90, Dm),
    (90, 92, Gm),
    (92, 93, Bb),
    (93, 94, C),
    (95, 95.5, Bb),
    (95.5, 96, C),
    (96, 98, DM),
    (98, 99, Bb),
    (99, 100, C),
    (100, 101, G),
    (101, 102, A),
)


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



# ---- 1. The end first, to 8: a bar for each thing that is said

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


def sings(at, tune, much=1.0):
    """A tune, by everybody who can play one."""
    for after, long, note in tune:
        add("piano", at + after, piano.play(note, long + 0.5, 0.92, 0.001, 0.4), 1.1 * much)
        add("piano", at + after, piano.play(note - 12, long + 0.5, 0.8, 0.001, 0.4), 0.7 * much)
        add("strings lead", at + after - 0.03, violins.play(note, long, 0.95, 0.03, 0.22, 0.05), 1.0 * much, -0.12)
        add("strings lead", at + after - 0.03, violins.play(note - 12, long, 0.9, 0.03, 0.22, 0.05), 0.7 * much, 0.2)
        add("brass", at + after - 0.02, horns.play(note - 12, long, 0.9, 0.03, 0.2), 0.7 * much, 0.25)


def launched(at, much=1.0, crash=True):
    """It is live: the third of the three chords, with its tune."""
    blow(at, 1.2 * much, crash=crash)
    brass(at, 0.9, (38, 45, 50, 57, 62, 66), 1.0)
    for n, note in enumerate((26, 38, 50, 57, 62, 66, 69, 74)):
        add("piano", at + n * 0.002, piano.play(note, 1.9, 0.95 * much, 0.001, 0.6), 0.75, (note - 55) / 60)
    sings(at, TUNE)


TUNE = ((0, 0.75, 81), (0.75, 0.25, 78), (1, 0.95, 86))
#: And thanks: a step higher, and it ends on a question. How did that come about?
THANKED = ((0, 0.75, 83), (0.75, 0.25, 81), (1, 0.95, 88))
# The tests: a run that climbs as they pass, one that fails, and the bell that says all.
tests, fails, passed = OPENING["tests"], OPENING["fails"], OPENING["last"]
blow(tests, 0.7, crash=False)
for note, much in ((26, 0.8), (38, 0.75), (50, 0.5)):
    add("piano", tests, piano.play(note, 1.6, much, 0.001, 0.4), 0.8)
RUN = [note + 12 * octave for octave in range(3) for note in (62, 64, 65, 69, 72, 74, 76)][:20]
for k, note in enumerate(RUN):
    at = tests + 0.0625 * k
    add("voices", at, plucked.play(note, 0.3, 0.5 + 0.02 * k, 0.001, 0.15), 0.6, -0.7 + 1.4 * k / 19)
    if k % 2 == 0:
        add("voices", at, vibes.play(min(note, 89), 0.5, 0.6, 0.001, 0.3), 0.5, -0.7 + 1.4 * k / 19)
        add("strings short", at, violas_short.play(note - 12, 0.25, 0.45 + 0.02 * k), 0.5, -0.5 + k / 19)
for note in (81, 86, 93):
    add("voices", passed, glock.play(note, 1.6, 0.85), 0.6, 0.55)
for note in (62, 69, 74, 81):
    add("piano", passed, piano.play(note, 0.9, 0.7, 0.001, 0.4), 0.7, (note - 62) / 40)
# It goes out: B flat, C, and a note for each stage.
deploy = OPENING["deploy"]
for at, root, much in ((deploy, 34, 0.85), (deploy + 1, 36, 0.75)):
    blow(at, much, root - 12, crash=at == deploy)
    brass(at, 0.8, (root + 4, root + 11, root + 16), 0.9)
    for k in range(8):
        for note in (root + 24, root + 31, root + 36):
            add("strings short", at + k * S, (violas_short if note < 70 else violins_short).play(note, 0.25, 0.62 + 0.035 * k), 0.8, (note - 64) / 30)
for n, (at, note) in enumerate(zip(OPENING["stages"], STAGES)):
    where = -0.6 + 0.4 * n
    add("voices", at, vibes.play(note, 0.8, 0.95), 1.2, where)
    add("voices", at, plucked.play(note, 0.5, 0.95), 1.0, where)
    add("piano", at, piano.play(note, 0.9, 0.75), 0.7, where * 0.6)
launched(OPENING["live"])
# Thanks: the four notes at once, the way they end the film, and the tune once more.
thanks = OPENING["thanks"]
blow(thanks, 0.8, 31, crash=False)
brass(thanks, 0.9, (43, 50, 55, 59), 0.95)
sings(thanks, THANKED, 0.95)
for n, note in enumerate(THEN):
    add("voices", thanks + n * 0.055, glock.play(note + 12, 1.2, 0.8), 0.4, PLACE[n])
    add("voices", thanks + n * 0.055, vibes.play(note, 1.2, 0.9), 1.0, PLACE[n])

# ---- 2. The prompt, 12 to 18: the theme, alone; and what comes after the pause has weight

for at, note, much in ((0, 62, 0.5), (1, 69, 0.48), (2, 76, 0.52), (3, 77, 0.5)):
    add("piano", TOOL + at + human(), piano.play(note, 2.2, much, 0.002, 0.9), 0.95, (note - 69) / 60)
for at, note, much in ((0, 38, 0.34), (0, 50, 0.34), (2, 34, 0.34), (2, 46, 0.34), (4, 31, 0.42), (4, 43, 0.4), (4, 58, 0.34), (4.5, 62, 0.36), (5, 33, 0.44), (5, 45, 0.4), (5, 61, 0.36)):
    add("piano", TOOL + at, piano.play(note, 2.0, much, 0.002, 0.8), 0.8, -0.1)
add("sub", BEATS["send"], boom(26, 1.6, 0.5, 1.0), 0.45)
add("piano", BEATS["send"], piano.play(38, 1.4, 0.55, 0.002, 0.6), 0.8)

# ---- 3. The threads have snapped, 30: a chord as wide as it goes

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

# A slow step to the first card on it, and it says who it is.
for at, notes, much in ((0, (29, 41, 53, 60, 65), 0.46), (1, (57, 64, 72), 0.36), (2, (24, 36, 48, 55, 64), 0.56), (2.5, (62, 74), 0.5), (3, (55, 60, 67), 0.36), (3.5, (69, 81), 0.42)):
    for note in notes:
        add("piano", GRID + at + human(), piano.play(note, 1.9, much, 0.002, 0.9), 0.75, (note - 55) / 50)
add("sub", BEATS["operator"], boom(24, 2.6, 0.5, 1.1), 0.85)
for note, where in ((62, -0.25), (69, 0.3)):
    add("voices", BEATS["operator"] + 0.5, vibes.play(note, 1.6, 0.8), 0.9, where)

# ---- 4. The crew, 36 to 40: four agents, four notes; and each gets a word for what it is

LANDS = BEATS["crew"]
crew_notes = [each for each in ostinato(CREW, CREW + 2, 0.72, lambda t: [n for n in range(4) if t >= LANDS[n] - 1e-6])]
crew_notes += ostinato(CAST, CAST + 2, 0.5)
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
# The same four an octave up, twice as fast, each with a little turn of its own.
TOLD = ((74, 81, 86), (81, 84, 88), (88, 84, 93), (89, 93, 96))
for n, (at, turn) in enumerate(zip(BEATS["roles"], TOLD)):
    for k, note in enumerate(turn):
        add("voices", at + k * 0.0625, vibes.play(min(note, 89), 1.0, 0.8 - 0.12 * k, 0.001, 0.4), 1.0, PLACE[n])
        add("voices", at + k * 0.0625, glock.play(note, 1.2, 0.7 - 0.1 * k, 0.001, 0.4), 0.26, PLACE[n])
    add("piano", at, piano.play(turn[0], 1.4, 0.58, 0.001, 0.6), 0.75, PLACE[n] * 0.6)
    add("piano", at, piano.play(turn[0] - 24, 1.2, 0.42, 0.001, 0.6), 0.45, PLACE[n] * 0.4)

# ---- 5. Tasks and answers, 40 to 44: each brings an instrument

TASKS = BEATS["tasks"]
bells = [(BEATS["answers"][0], 84), (BEATS["answers"][1], 83 - 1), (BEATS["answers"][2], 81), (BEATS["answers"][3], 79)]
for (at, note), where in zip(bells, (0.45, 0.1, 0.35, 0.0)):
    add("voices", at + 0.02, glock.play(note, 1.6, 0.8), 0.5, where)
    add("voices", at + 0.02, vibes.play(note - 12, 1.6, 0.8), 1.0, where)
    add("piano", at + 0.02, piano.play(note, 1.2, 0.6), 0.5, where * 0.5)

# ---- 6. Three branches, 44 to 50: a commit is a note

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

# ---- 7. One hard bug, 50 to 56: two tones that all but agree, until somebody finds out why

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
    add("strings", at + 0.6, x * np.linspace(0.25, 1.0, len(x))[:, None], 0.55, (-0.4, 0.2, 0.4)[n])
add("piano", found, piano.play(29, 2.4, 0.7, 0.001, 1.0), 0.8)
for note in (53, 60, 65, 69, 72):
    add("piano", found + (note - 53) * 0.0022, piano.play(note, 2.2, 0.62, 0.001, 1.0), 0.55, (note - 62) / 40)
add("voices", found, glock.play(93, 2.0, 0.7), 0.35, 0.1)

# ---- 8. What the project knows, 56 to 64: the tune of going live, slowly; every other bar brings more of it

#: How long after it begins, how long, note. Its rhythm is TUNE's.
REMEMBERS = (
    (0, 0.75, 74), (0.75, 0.25, 77), (1, 1.0, 81),
    (2, 0.75, 79), (2.75, 0.25, 77), (3, 1.0, 72),
    (4, 0.75, 74), (4.75, 0.25, 77), (5, 1.0, 82),
    (6, 0.75, 81), (6.75, 0.25, 79), (7, 0.5, 76), (7.5, 0.5, 79),
)
for n, (after, long, note) in enumerate(REMEMBERS):
    at = MEMORY + after
    add("piano", at + human(), piano.play(note, long + 0.7, 0.56 + 0.012 * n, 0.001, 0.8), 1.0, 0.05)
    if after >= 2:
        add("piano", at + human(), piano.play(note - 12, long + 0.6, 0.46, 0.001, 0.8), 0.6, -0.1)
    if after >= 4:
        add("strings lead", at - 0.03, violins.play(note, long + 0.05, 0.62, 0.08, 0.35, 0.05), 0.55 + 0.05 * (after - 4), -0.12)
    if after >= 6:
        add("strings lead", at - 0.03, violins.play(note - 12, long + 0.05, 0.62, 0.08, 0.35, 0.05), 0.5, 0.2)
for after, (low_, *rest) in ((0, (34, 46, 53, 62)), (2, (33, 45, 53, 60)), (4, (31, 43, 50, 58)), (6, (36, 48, 55, 64))):
    at = MEMORY + after
    add("piano", at, piano.play(low_, 2.4, 0.5, 0.001, 0.9), 0.85, -0.2)
    for n, note in enumerate(rest):
        for k in range(2):
            add("piano", at + 0.25 + n * 0.25 + k + human(), piano.play(note, 1.4, 0.36 + 0.02 * after, 0.001, 0.7), 0.7, (note - 58) / 40)
# A step done is a bell, a task ticked off a pluck, an idea something light, somewhere.
KNOWS = {Bb[0]: (74, 77, 81, 86), F[0]: (72, 77, 81, 84), Gm[0]: (74, 79, 82, 86), C[0]: (76, 79, 84, 88)}
for n, at in enumerate(BEATS["roadmap"]):
    add("voices", at, vibes.play(KNOWS[chord(at)[0]][n % 4], 1.4, 0.72), 0.85, -0.45)
for n, at in enumerate(BEATS["todo"]):
    add("voices", at, plucked.play(KNOWS[chord(at)[0]][(n + 1) % 4], 0.6, 0.75), 0.8, 0.4)
for n, at in enumerate(BEATS["ideas"]):
    add("voices", at, glock.play(KNOWS[chord(at)[0]][(n * 3 + 2) % 4] + 12 * (n % 2), 1.2, 0.5), 0.16, -0.6 + 0.12 * n)
# Somebody new, and all of it is theirs: the theme at a run, up to where it opens.
JOINS = BEATS["joins"]
for k in range(12):
    note = (62, 69, 76, 77, 81, 84)[k % 6] + 12 * (k // 6)
    add("voices", JOINS + 0.5 + k * 0.0625, vibes.play(min(note, 89), 0.9, 0.6 + 0.02 * k), 0.6, -0.2 + 0.07 * k)
    add("voices", JOINS + 0.5 + k * 0.0625, plucked.play(note, 0.4, 0.6 + 0.02 * k), 0.5, -0.2 + 0.07 * k)
for note in (84, 88, 91):
    add("voices", JOINS + 1.25, glock.play(note, 2.0, 0.7), 0.3, 0.6)

# ---- 9. Nights, 64 to 70: each week a scale, each week one step up, faster and faster; then all of them at work

SCALE = (50, 52, 53, 55, 57, 58, 60)
degree = lambda n: SCALE[n % 7] + 12 * (n // 7)


def night(day):
    """When night `day` comes: sixteenths for a bar's half, then twice as fast, and twice as fast again."""
    k = day - 1
    return NIGHTS + (k * 0.125 if k < 8 else 1 + (k - 8) * 0.0625 if k < 40 else 3 + (k - 40) * 0.03125)


nights = []
for day in range(1, 137):
    at = night(day)
    week, weekday = (day - 1) // 7, (day - 1) % 7
    much = 0.42 + 0.42 * (at - NIGHTS) / 6 + 0.1 * (weekday == 0)
    # Three nights it went wrong.
    wrong = 45 <= day <= 47
    # At the end only every other one is heard.
    if day > 40 and day % 2 == 0:
        continue
    nights.append((at, 0.1 if at < NIGHTS + 3 else 0.06, degree(weekday + 7 + week // 2) - (13 if wrong else 0), min(1, much)))
build = ostinato(MEMORY, MEMORY + 4, 0.34) + ostinato(MEMORY + 4, NIGHTS, 0.44) + ostinato(NIGHTS, NIGHTS + 3, 0.6) + ostinato(NIGHTS + 3, PEAK, 0.85)
#: The first half of a phrase. Its other half comes after everything has stood still.
PHRASE = ((0, 0.75, 69), (0.75, 0.75, 74), (1.5, 0.5, 76))
AND_ON = ((0, 0.75, 77), (0.75, 0.75, 74), (1.5, 0.5, 77))
blow(PEAK, 1.0)
brass(PEAK, 1.2, (38, 45, 50, 57, 62), 0.95)
sings(PEAK, PHRASE)
for k in range(8):
    for note in (62, 69, 74):
        add("strings short", PEAK + k * 0.25, (violas_short if note < 70 else violins_short).play(note, 0.25, 0.9 if k % 2 == 0 else 0.7), 0.7, (note - 66) / 30)

# ---- 10. Back, 76 to 80: the four, in the order they came; an answer that was on its way arrives, and the phrase goes on

for n, at in enumerate(BEATS["back"]):
    add("voices", at, VOICES[n](THEME[n], 0.95), 1.3, PLACE[n])
    add("piano", at, piano.play(THEME[n], 1.4, 0.62, 0.001, 0.5), 0.75, PLACE[n] * 0.6)
add("piano", BACK, piano.play(38, 2.4, 0.6, 0.001, 0.4), 0.8)
add("sub", BACK, boom(26, 1.6, 0.6, 1.0), 0.5)
# `main` runs on through the days that nothing was done.
for k in range(8):
    note = (62, 65, 69, 74, 77, 81, 86, 89)[k]
    add("voices", BEATS["resume"] + k * 0.0625, plucked.play(note, 0.4, 0.6 + 0.04 * k), 0.7, -0.7 + 0.2 * k)
    add("voices", BEATS["resume"] + k * 0.0625, vibes.play(note, 0.9, 0.5 + 0.04 * k), 0.6, -0.7 + 0.2 * k)
at = BEATS["pending"][1]
add("sub", at, boom(34, 2.0, 0.7, 1.0), 0.6)
for note in (34, 46, 53, 62, 65):
    add("piano", at, piano.play(note, 1.6, 0.66, 0.001, 0.6), 0.7, (note - 55) / 60)
for note in (36, 48, 55, 64, 67):
    add("piano", at + 1, piano.play(note, 1.2, 0.74, 0.001, 0.4), 0.7, (note - 55) / 60)
sings(at, AND_ON, 0.8)

# ---- 11. The app itself, 80 to 90, and twelve branches, 90 to 94: all of it

LEAD = (
    (0, 0.75, 69),
    (0.75, 0.75, 74),
    (1.5, 0.5, 76),
    (2, 0.75, 77),
    (2.75, 0.75, 74),
    (3.5, 0.5, 77),
    (4, 0.75, 81),
    (4.75, 0.75, 77),
    (5.5, 0.5, 79),
    (6, 0.75, 79),
    (6.75, 0.75, 76),
    (7.5, 0.5, 84),
    (8, 0.75, 81),
    (8.75, 0.75, 77),
    (9.5, 0.5, 81),
    (10, 1.5, 86),
    (11.5, 0.5, 84),
    (12, 1.0, 86),
    (13, 0.92, 88),
)
LEAD = tuple((APP + after, long, note) for after, long, note in LEAD)
blow(APP, 1.05)
blow(ZOOM, 1.0, 29, crash=True)
blow(DOZEN, 0.8, 31 - 5)
for at, long, note in LEAD:
    add("piano", at, piano.play(note, long + 0.4, 0.9, 0.001, 0.4), 1.3, 0.0)
    add("piano", at, piano.play(note + 12, long + 0.4, 0.8, 0.001, 0.4), 0.8, 0.05)
    if at < ZOOM:
        continue
    # The strings and the horns come in as the picture opens.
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

# ---- 12. What it was all for, from 94 to the red card: held breath, two gates, and it is live

blow(ROAD, 1.0, 26)
brass(ROAD, 0.42, (50, 57), 0.95)
for note in (26, 38, 50):
    add("piano", ROAD, piano.play(note, 1.4, 0.85, 0.001, 0.5), 0.8)
x = tremolo.play(74, 1.9, 0.8, 0.5, 0.05)
add("strings high", ROAD + 0.1, x * np.linspace(0.1, 1.0, len(x))[:, None], 0.9, 0.1)
for at, root, much, note in zip(BEATS["gates"], (34, 36), (0.85, 0.95), (79, 84)):
    blow(at, much, root - 12)
    brass(at, 0.42, (root + 4, root + 11, root + 16, root + 28), 0.95)
    for k in range(4):
        for each in (root + 24, root + 31, root + 36):
            add("strings short", at + k * S, (violas_short if each < 70 else violins_short).play(each, 0.25, 0.8 + 0.05 * k), 0.85, (each - 64) / 30)
    add("voices", at, vibes.play(note, 0.9, 0.95), 1.0)
    add("piano", at, piano.play(note, 0.8, 0.85), 0.8)
    add("piano", at, piano.play(root, 0.8, 0.9), 0.8)
launched(LIVE, 1.05)
# The light goes home: quietly, a note for each agent it reaches, and four chords up to the last one.
for after, notes, much in ((2, (34, 46, 53), 0.5), (3, (36, 48, 55), 0.5), (4, (31, 43, 50, 59), 0.54), (5, (33, 45, 52, 61), 0.6)):
    for note in notes:
        add("piano", LIVE + after, piano.play(note, 1.5, much, 0.001, 0.8), 0.9, (note - 50) / 60)
for n, at in enumerate(BEATS["gold"]):
    note = (77, 82, 79, 84, 88, 91, 83, 86, 91, 95, 88, 93)[n]
    where = 0.55 * (-1) ** n * (0.4 + 0.05 * n)
    add("piano", at + human(), piano.play(note, 1.4, 0.5 + 0.025 * n, 0.001, 0.7), 0.9, where * 0.6)
    add("voices", at, vibes.play(min(note, 89), 1.4, 0.7), 0.8, where)
    add("voices", at, glock.play(note, 1.4, 0.55), 0.2, where)

# ---- 13. The red card: the same four, and the F is sharp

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

CHORDED = [each for each in HARMONY if not 48 <= each[0] < 49] + [(E, E + 5.5, DM)]
LEVEL = shape((
    (0, 0.8), (2, 0.8), (4, 1.0), (8, 1.0), (8.01, 0), (32, 0.35), (36, 0.42), (38, 0.5), (40, 0.45), (44, 0.6), (49, 0.8), (50, 0.4), (54, 0.7), (56, 0.42), (60, 0.55),
    (63.9, 0.75), (64, 0.6), (69.9, 1.0), (70, 0.95), (72, 1.0), (78, 0.6), (79.9, 0.95), (80, 0.6), (83.9, 0.7), (84, 0.9), (94, 0.95), (95, 0.85), (96, 1.0), (97.95, 1.0), (98, 0.42), (100, 0.6), (101.95, 0.95),
    (102, 1.0), (108, 0.5),
))
level = lambda t: LEVEL[int(t * SR)]
for a, b, (_, notes) in CHORDED:
    much = level(a)
    for n, note in enumerate(notes):
        play = celli if note < 56 else violas if note < 65 else violins
        slow = 0.5 if a in (32, 34, 38, 54, 56, 58, 60, 62, 98) else 0.12
        x = play.play(note, b - a - (0.0 if b < E else 0.3), 0.35 + 0.5 * much, slow, 0.45 if b < E else 1.4)
        add("strings", a - 0.05, x, (0.25 + 0.6 * much) * 0.8, (note - 60) / 34)
pads = [(a, b - a - 0.02, note, 0.55 + 0.35 * level(a)) for a, b, (_, notes) in CHORDED for note in notes]
pads += [(BUG + 0.2, 3.7, note, 0.5) for note in (50, 57, 62)]
pads += [(BACK + 0.8, 1.15, note, 0.45) for note in (50, 57, 62)]
pads += [(SNAP, 1.98, note, 0.95) for note in (46, 53, 58, 60, 62, 65, 69, 74, 77)]
# A line that climbs from the first branch to the last merge.
for a, b, note in ((0, 2, 81), (2, 3, 82), (3, 4, 84), (4, 4.5, 86), (4.5, 5, 88), (5, 5.8, 89)):
    for down, where in ((0, 0.05), (12, -0.2)):
        add("strings high", LANES_ + a - 0.04, violins.play(note - down, b - a, 0.8, 0.06, 0.3), 0.5 + 0.06 * a, where)
for a, b, notes in ((66, 68, (74, 77)), (68, 69, (76, 79)), (69, 69.97, (76, 81)), (70, 71.97, (77, 81)), (78, 79, (74, 77)), (79, 79.9, (76, 79)), (101, 101.9, (76, 81))):
    for note in notes:
        x = tremolo.play(note, b - a, 0.9, 0.05, 0.06)
        much = 0.4 + (a - 66) * 0.13 if a < 72 else 0.45 + 0.25 * (a == 79)
        add("strings high", a, x * np.linspace(much, much + 0.25, len(x))[:, None], 0.8, (note - 77) / 10)

# ---- Low strings and the bass

for a, b, pattern in (
    (40.5, 44, (0, 0, 12, 0)), (44, 48, (0, 0, 12, 0)), (49, 50, (0, 0, 12, 0)), (64, 70, (0, 0, 12, 0)), (70, 72, (0, 0, 12, 0, 0, 12, 0, 12)), (78, 79.9, (0, 0, 12, 0)), (80, 84, (0, 0, 12, 0)), (84, 94, (0, 0, 12, 0, 0, 12, 0, 12)),
):
    for k in range(int(round((b - a) / 0.25))):
        t = a + k * 0.25
        root = chord(t)[0] + 12
        root += 12 if root < 45 else 0
        much = (0.9 if k % 2 == 0 else 0.66) * (0.7 if t < 44 else 0.45 + 0.09 * (t - 64) if 64 <= t < 70 else 0.6 + 0.15 * (t - 78) if 78 <= t < 80 else 0.6 if 80 <= t < 84 else 1.0)
        add("strings short", t + human(), celli_short.play(root + pattern[k % len(pattern)], 0.22, min(1, much)), 0.9, -0.3)
        if t >= 44:
            add("strings short", t + human(), violas_short.play(root + pattern[k % len(pattern)] + 7, 0.22, min(1, much)), 0.45, 0.35)
bass = []
for a, b, every, much in ((40, 44, 0.25, 0.75), (44, 48, 0.25, 0.9), (49, 49.75, 0.25, 0.7), (64, 68, 0.25, 0.65), (68, 70, 0.125, 0.8), (70, 72, 0.125, 0.95), (80, 84, 0.25, 0.7), (84, 94, 0.125, 0.9)):
    for k in range(int(round((b - a) / every))):
        t = a + k * every
        root = chord(t)[0]
        root += 12 if root < 33 else 0
        # Off the kick: it leaves the beat to the drum.
        first = every == 0.125 and k % 4 == 0 and t >= PEAK
        bass.append((t, every * (0.8 if not first else 0.5), root + (12 if every == 0.125 and k % 8 == 6 and t >= PEAK else 0), much * (0.7 if first else 1.0)))
LONG_NOTES = (
    (2, 0.9, 34), (3, 0.9, 36), (34, 1.9, 36), (38, 1.9, 29), (48, 0.45, 34), (48.5, 0.45, 36), (49, 0.24, 38), (56, 1.9, 34), (58, 1.9, 33), (60, 1.9, 31), (62, 1.9, 36),
    (78, 0.96, 34), (79, 0.9, 36), (94, 0.9, 38), (95, 0.46, 34), (95.5, 0.46, 36), (98, 0.96, 34), (99, 0.96, 36), (100, 0.96, 31), (101, 0.9, 33), (E, 3.2, 38),
    *((k * 0.25, 0.2, 38) for k in range(6)),
    *((start + k * 0.25, 0.2, note) for start, note in ((4, 38), (5, 38), (6, 31), (7, 33), (LIVE, 38), (LIVE + 1, 38)) for k in range(4)),
)
#: Where it only carries what is above it.
SOFT = lambda at: 56 <= at < 64 or at in (34, 38)
for at, long, note in LONG_NOTES:
    bass.append((at, long, note, 0.62 if SOFT(at) else 0.8 if at < 2 else 1.0))
pulse = [(BUG + k * 0.5 + d, 0.2, 38, 0.5 if d else 0.7) for k in range(8) for d in (0, 0.25)]
pulse += [(GRID + k * 0.25, 0.18, 41 if k < 8 else 36, 0.35 + 0.02 * k) for k in range(16)]
pulse += [(CAST + k * 0.25, 0.18, 41, 0.4 + 0.02 * k) for k in range(8)]
pulse += [(MEMORY + k * 0.25, 0.18, chord(MEMORY + k * 0.25)[0] + (12 if chord(MEMORY + k * 0.25)[0] < 34 else 0), 0.32 + 0.011 * k) for k in range(32)]
pulse += [(BACK + 0.75 + k * 0.25, 0.18, 38, 0.4 + 0.045 * k) for k in range(5)]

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


HALF = tuple((2 * k + d, m) for k in range(4) for d, m in ((0, 1.1), (0.75, 0.8), (1.25, 0.7)))
kicks = [
    *((0.5 * k, 0.75 if k == 0 else 0.55) for k in range(4)),
    *((2 + 0.5 * k, (1.05, 0.8, 0.95, 0.85)[k]) for k in range(4)),
    *((start + 0.5 * k, 1.2 if k == 0 else 0.95) for start in (4, 6, LIVE) for k in range(4)),
    # A crew at work, and three branches.
    *((WORK + 0.5 * k, 0.72) for k in range(7)),
    *((LANES_ + 0.5 * k, 0.95) for k in range(8)),
    *((at, 1.12) for at in BEATS["merges"]), (49.5, 0.8),
    # It starts to grow.
    *((MEMORY + 4 + 0.5 * k, 0.34 + 0.02 * k) for k in range(8)),
    *((NIGHTS + 0.5 * k, 0.5 + 0.04 * k) for k in range(10)), (69, 0.9), (69.25, 0.9), (69.5, 0.95), (69.75, 0.95),
    # All of them at work, and then nothing.
    *((PEAK + 0.5 * k, 1.1) for k in range(4)),
    (78, 0.9), (78.5, 0.55), (79, 0.7), (79.5, 0.75),
    # Under the app a big, slow beat, quiet until the picture opens; it runs again when the branches come.
    *((APP + at, much * 0.8) for at, much in HALF if at < 3.5), (83.75, 0.5),
    *((ZOOM + at, much) for at, much in (*HALF, (8, 1.1), (8.75, 0.8), (9.25, 0.7)) if at < 5.5), (89.75, 0.55),
    *((DOZEN + 0.5 * k, 1.0) for k in range(8) if k != 7), (91.75, 0.6), (93.75, 0.6),
    (ROAD, 1.2), *((at, 1.0) for at in BEATS["gates"]), (E, 1.2),
]
for at, much in kicks:
    add("kick", at, kick(much), much)
for k in range(8):
    # A heart, while they look for the bug.
    add("kick", BUG + 0.5 * k, low(stereo(kick(0.4)), 130, 2), 0.42)
beats = [(a + 0.5 + k, m) for a, b, m in ((2, 4, 0.7), (42, 44, 0.55), (44, 48, 0.9), (49, 50, 0.8), (66, 69, 0.6), (70, 72, 1.0), (90, 93, 1.0)) for k in range(int(b - a))]
beats += [(81 + 2 * k, 0.9 if k < 2 else 1.2) for k in range(5)] + [(at, 1.05) for at in (4.5, 5.5, 6.5, 7.5, LIVE + 0.5, LIVE + 1.5)]
for n, (at, much) in enumerate(sorted(beats)):
    add("clap", at + 0.001, clap(n, much), much)
for k in range(int((LANES_ + 4 - WORK - 0.5) / S)):
    at = WORK + 0.5 + k * S
    accent = (1.0, 0.45, 0.75, 0.5)[k % 4]
    add("hats", at + human(0.002), hat(False), accent * (0.42 if at < LANES_ else 0.6), 0.25)
    if at >= LANES_ and k % 4 == 0:
        add("hats", at + 0.25, hat(True), 0.55, -0.2)
for a, b, much in ((0.5, 2, 0.5), (2, 3.5, 0.7), (PEAK, STOP, 1.0), (APP, ZOOM - 0.5, 0.55), (ZOOM, DOZEN - 0.5, 1.0), (DOZEN, DOZEN + 3.5, 1.0)):
    for k in range(int((b - a) / S)):
        at = a + k * S
        add("hats", at + human(0.002), hat(False), (0.7, 0.45, 0.8, 0.5)[k % 4] * much, 0.25)
        if k % 4 == 2 and a >= PEAK:
            add("hats", at, hat(True), 0.75 * much, -0.2)
for start in (4, 6, LIVE):
    for k in range(16):
        add("hats", start + k * S, hat(k % 4 == 2), (0.7, 0.45, 0.75, 0.5)[k % 4], 0.25)
shaker = [hit(f"{METAL}/Shaker, Small/{name}", start=0.05, seconds=0.16) for name in sorted(os.listdir(f"{SAMPLES}{METAL}/Shaker, Small")) if name.endswith(".wav")][:4]
for a, b, much in ((41, 48, 1.0), (49, 49.75, 1.0), (60, 64, 0.6), (64, 72, 1.0), (78, 79.5, 1.0), (80, 83.5, 0.7), (84, 89.5, 1.0), (90, 93.5, 1.0)):
    for k in range(int((b - a) / S)):
        add("hats", a + k * S + human(0.004), shaker[k % len(shaker)], (0.5, 0.28, 0.42, 0.3)[k % 4] * much, -0.45)
# Big drums under the big parts.
for a, b in ((46, 48), (70, 72), (84, 94)):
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


roll(3, 3.98, 0.1, 0.66, ((0.5, 0.125), (9, 0.0625)))
roll(43.25, 44, 0.12, 0.42, ((0.67, 0.125), (9, 0.0625)))
roll(67, 70, 0.08, 0.72, ((0.34, 0.25), (0.67, 0.125), (9, 0.0625)))
roll(79, 79.95, 0.1, 0.5, ((0.5, 0.125), (9, 0.0625)))
roll(83, 83.95, 0.1, 0.62, ((0.5, 0.125), (9, 0.0625)))
roll(92, 93.6, 0.12, 0.66, ((0.5, 0.125), (9, 0.0625)))
roll(95, 95.95, 0.1, 0.72, ((0.3, 0.125), (9, 0.0625)))
for at, long, much in ((2, 1.5, 0.3), (4, 1.5, 0.5), (8, 1.5, 0.35), (44, 2, 0.4), (49, 1.5, 0.35), (70, 4, 0.55), (79.9, 1.5, 0.45), (84, 2, 0.65), (90, 1.5, 0.3), (94, 2, 0.6), (LIVE, 1.5, 0.6), (E, 2, 0.75)):
    x = read(f"{SAMPLES}{SWELL[long]}")
    peak = int(np.argmax(np.convolve(np.abs(x).max(1), np.ones(2_400) / 2_400, "same")))
    x = fade(x[: peak + 600] / np.abs(x).max(), 0.05, 0.012)
    until("metal", at, x, much)

# ---- The synthesizer

print("synthesizer", round(time.time() - began), "s")
PRESETS = json.load(open(f"{HERE}/presets.json"))


def synth(name, preset, notes):
    """What a preset plays, as a track of its own; three seconds more for its tail."""
    first = max(0, min(each[0] for each in notes) - 0.05)
    last = max(each[0] + each[1] for each in notes) + 3
    add(name, first, surge(preset, [(at - first, long, note, much) for at, long, note, much in notes], last - first))


arp = crew_notes + ostinato(WORK, WORK + 4, 0.7) + ostinato(LANES_, LANES_ + 4, 0.42) + ostinato(49, 49.75, 0.6) + build + ostinato(PEAK, STOP, 0.95)
arp += ostinato(BACK + 2, APP, 0.6) + ostinato(APP, ZOOM, 0.6) + ostinato(ZOOM, DOZEN, 0.95) + ostinato(DOZEN, ROAD, 0.6)
arp += [(at, 0.4, THEME[n], 0.95) for n, at in enumerate(BEATS["back"])] + [(at, 0.6, LAST[n], 0.95) for n, at in enumerate(BEATS["strokes"])]
# Over D major the fourth note is sharp.
arp += [(at, long, 78 if note == 77 else note, much) for start in (4, LIVE) for at, long, note, much in ostinato(start, start + 2, 0.95)]
arp += [(at, long, dict(zip(THEME, (62, 67, 74, 79) if at < 7 else (64, 69, 76, 81)))[note], much) for at, long, note, much in ostinato(6, 8, 0.9)]
arp += [(at, 0.3, note, 0.95) for at, note in (*zip(OPENING["stages"], STAGES), *zip(BEATS["gates"], (79, 84)))]
synth("arp", PRESETS["pluck"], arp)
synth("runs", PRESETS["run"], [(at, 0.11, note, 0.8) for lane, at, note in commits] + nights + stamps)
synth("pad", PRESETS["pad"], pads)
synth("air", PRESETS["air"], [(at, long, note + 12, much * 0.8) for at, long, note, much in pads if note >= 57])
synth("bass", PRESETS["bass"], bass)
synth("pulse", PRESETS["bass"], pulse)
WIDE = [(start + after, long, note) for start, tune in ((4, TUNE), (6, THANKED), (LIVE, TUNE), (PEAK, PHRASE)) for after, long, note in tune]
synth("lead", PRESETS["lead"], [(at, long * 0.96, note, 0.95 if at < APP or at >= ZOOM else 0.6) for at, long, note in (*LEAD, *WIDE)] + [(E, 2.6, note, 0.9) for note in (74, 78, 81)])
for at, long, note, much in bass:
    # Its bite: two saws through a filter that snaps shut.
    t = times(long + 0.09)
    f = hz(note)
    x = ((f * 1.003 * t) % 1 * 2 - 1) * 0.5 + ((f * 0.997 * t + 0.37) % 1 * 2 - 1) * 0.5
    open_ = 0.25 + 0.75 * np.interp(at, [0, 1.9, 2, 8, 9, 40, 44, 48, 56, 64, 69.9, 70, 80, 83.9, 84, 94], [0.4, 0.5, 1.0, 1.0, 0.1, 0.15, 0.45, 0.7, 0.05, 0.15, 1.0, 0.9, 0.4, 0.5, 0.8, 1.0])
    x = ladder(x, 90 + 2_600 * open_ * np.exp(-t * (9 if long < 0.2 else 3.5)), 0.28, 1.6)
    add("bite", at, fade(x, 0.002, 0.06), much * (0.3 if SOFT(at) else 1.0))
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


# 2,304 tests: a run of ticks, one that fails, then every light is green.
for k in range(80):
    add("small", tests + 1.2 * k / 80, tick(74 + k // 5, 0.03, 0.9), 0.42, -0.8 + 1.6 * k / 80)
add("small", fails, stereo(refused()), 0.75, 0.6)
add("thuds", passed, thud(57, 0.6), 0.7, 0.5)
# Out it goes, from the left to the right, through every stage.
live = OPENING["live"]
add("air sounds", deploy, wind(0.5, 6_000, 400, 0.08), 0.5)
until("air sounds", live, wind(1.0, 260, 9_000, 0.985), 0.85)
for n, at in enumerate(OPENING["stages"]):
    if n:
        until("air sounds", at + 0.03, go(0.42, 62 + 3 * n, 7), 0.5, -0.8 + 0.53 * n)
    add("thuds", at, relay(), 0.6, -0.8 + 0.53 * n)
    add("small", at, tick(86 + 2 * n, 0.06, 0.8), 0.7, -0.8 + 0.53 * n)
# Live: its seats land like rain, and are sold.
add("air sounds", live, wind(1.0, 300, 5_000, 0.2, 0.4, 1.4), 0.7)
for k in range(30):
    add("small", live + 0.18 + 0.3 * k / 30 + human(0.006), tick(96 - k // 3, 0.025, 1.0), 0.3, 0.1 + 0.7 * k / 30)
sold(live + 0.8, 7.9, 0.4)
add("applause", live + 0.5, applause(3.5, ((0, 0), (0.6, 0.4), (1.5, 0.75), (2.0, 1.0), (3.5, 1.0))), 1.0)
# Air drawn in before the way back.
until("air sounds", BEATS["rewind"][0], wind(0.9, 300, 7_000, 0.97), 0.55)


def back_by(t):
    """How much of the way back is behind it at `t`: way.ts goes by the same line."""
    k = np.clip((t - BEATS["count"][0]) / (BEATS["count"][1] - BEATS["count"][0]), 0, 1)
    return (k * k * (3 - 2 * k)) ** 1.1


# Back over 184 days: a tick for every third.
line = np.linspace(*BEATS["rewind"], 8_000)
gone = back_by(line)
for day in range(2, 184, 3):
    k = (184 - day) / 183
    at = np.interp(k, gone, line)
    add("small", at, tick(86 + day // 15, 0.03, 1.4), 0.36, 0.6 - 1.2 * k)
# The prompt: two lines, a pause, and two words.
PROMPT = "Let's build a ticket shop\nthat survives opening day.\n"
TWIST = "No mistakes."
for words, (a, b), much in ((PROMPT, BEATS["typing"], 1.0), (TWIST, BEATS["twist"], 1.35)):
    for n, letter in enumerate(words):
        add("keys", a + (n + 1) * (b - a) / len(words) + human(0.006), key(letter in " \n"), rng.uniform(0.6, 1.0) * much, 0.1 + rng.uniform(-0.12, 0.12))
add("keys", BEATS["send"], key(True), 1.9, 0.15)
add("air sounds", BEATS["send"], go(0.42, 69, 7), 0.4, 0.15)
# The tool opens, out of the place where the grid will begin.
add("air sounds", TOOL - 0.02, wind(0.6, 500, 3_800, 0.3), 0.55, 0.1)
add("thuds", TOOL, thud(50, 0.7), 0.6, 0.1)


def whip(large=True):
    """Words that come up: hardly more than air."""
    x = wind(0.26, 900, 7_500, 0.9, 0.5, 1.2) * 0.8
    return x


for at, large, gone_ in BEATS["titles"].values():
    until("air sounds", large + 0.03, whip(), 0.34, -0.5)
    add("thuds", large, thud(38, 0.6), 0.34, -0.45)
# The first card is a beacon: scenes/operator.ts sends a ring out from it on each of these.
for n, at in enumerate(SNAP + 1 + 0.5 * np.arange(6)):
    t = times(0.9)
    ping = (np.sin(2 * np.pi * hz(86) * t) + 0.3 * np.sin(2 * np.pi * hz(98) * t)) * np.exp(-t * 7.5) * (1 - np.exp(-t * 400))
    add("small", at, fade(ping, 0.001, 0.1), 0.5 if n % 2 == 0 else 0.26, -0.05)
# Who comes to the grid first.
until("air sounds", BEATS["operator"], wind(1.3, 180, 2_400, 0.9, 0.4, 1.2), 0.7)
add("thuds", BEATS["operator"], relay(), 0.7, 0.2)
for n, at in enumerate(LANDS):
    until("air sounds", at + 0.03, go(0.4, 69 + n * 2, 5), 0.6, PLACE[n])
    add("thuds", at, thud(45 + n), 0.85, PLACE[n])
# Each is told what it is for: the word goes out from the operator, and is written.
for n, (at, words) in enumerate(zip(BEATS["roles"], ("Booking engineer", "Bug hunter", "Seat map artist", "Load tester"))):
    until("air sounds", at + 0.03, go(0.3, 74 + 3 * n, 5), 0.55, PLACE[n] * 0.6)
    add("thuds", at, thud(52 + 2 * n, 0.55), 0.6, PLACE[n])
    for k in range(len(words)):
        add("small", at + 0.3 * k / len(words) + human(0.003), tick(98 + (k * 5) % 7, 0.02, 0.8), 0.2, PLACE[n])
for n, at in enumerate(TASKS):
    add("air sounds", at, go(0.42, 74, 7), 0.62, (-0.35, -0.3, 0.35, 0.35)[n])
    add("small", at + 0.22, tick(86, 0.06), 0.5, (-0.2, -0.2, 0.3, 0.3)[n])
    add("thuds", at + 0.4, thud(52, 0.5), 0.6, (-0.1, -0.1, 0.5, 0.5)[n])
for at, where in zip(BEATS["answers"], (0.4, 0.0, 0.4, 0.0)):
    add("air sounds", at, go(0.46, 86, -5)[::-1], 0.5, where)
until("air sounds", LANES_ + 0.1, wind(0.9, 260, 3_200, 0.8), 0.5)
for n, at in enumerate(BEATS["branches"]):
    add("air sounds", at, go(0.6, 57 + 5 * (2 - n), 12), 0.6, WHERE[n])
    add("thuds", at, thud(50), 0.6, WHERE[n])
for lane, at, note in commits:
    add("small", at, tick(note + (12 if lane == 2 else 0), 0.04, 0.8), 0.3, WHERE[lane])
for n, at in enumerate(BEATS["merges"]):
    until("air sounds", at + 0.02, wind(0.42, 500, 6_500, 0.96), 0.5, (0.0, 0.2, 0.4)[n])
# The bug.
at = BEATS["issue"]
until("air sounds", at, wind(0.7, 2_600, 240, 0.9), 0.5)
add("thuds", at, thud(38, 1.2), 1.0, -0.25)
add("small", at, stereo(refused()), 0.5, -0.2)
add("thuds", BEATS["cell"], thud(45), 0.8, 0.25)
for k in range(8):
    add("small", at + k * 0.5, tick(79 if k % 2 else 81, 0.05, 1.2), 0.24, 0.55)
add("air sounds", BEATS["found"], wind(1.5, 600, 7_000, 0.12), 0.3)
# What was learned goes where the project keeps it.
a, b = BEATS["learned"]
add("air sounds", a, go(b - a, 69, 12), 0.7, 0.2)
until("air sounds", b + 0.02, wind(1.0, 260, 4_200, 0.9), 0.55)
add("thuds", b, thud(41), 0.7, -0.1)
for at in BEATS["roadmap"]:
    add("small", at, tick(84, 0.06, 0.5), 0.55, -0.4)
for at in BEATS["todo"]:
    add("small", at, tick(91, 0.04, 0.9), 0.45, 0.3)
    add("small", at + 0.07, tick(96, 0.05, 0.9), 0.4, 0.3)
for at in BEATS["context"]:
    for k in range(9):
        add("small", at + k * 0.026 + human(0.003), tick(100 + (k * 3) % 5, 0.02, 0.7), 0.12, 0.3 + k / 40)
for n, at in enumerate(BEATS["ideas"]):
    add("small", at, tick(79 + (n * 5) % 12, 0.07, 0.25), 0.32, -0.4)
# One of them is yours.
add("keys", BEATS["ideas"][6], key(), 1.0, -0.2)
until("air sounds", JOINS + 0.03, go(0.4, 74, 5), 0.6, 0.7)
add("thuds", JOINS, thud(49), 0.9, 0.7)
add("air sounds", JOINS + 0.5, go(0.75, 74, 12), 0.75, 0.45)
add("thuds", JOINS + 1.25, relay(), 0.5, 0.7)
until("air sounds", NIGHTS + 0.1, wind(1.0, 260, 3_200, 0.85), 0.5)
add("air sounds", BEATS["nights"] - 0.62, go(0.62, 69, 12), 0.65, 0.35)
add("thuds", BEATS["nights"], thud(41, 0.8), 0.6, -0.1)
for at, _, note, much in nights:
    add("small", at, tick(note + 24, 0.03, 0.9), 0.16, -0.5 + 1.0 * (at - NIGHTS) / 6)
t = times(5.4)
k = t / 5.4
rise = ladder(noise(5.4, 2), 260 * (9_000 / 260) ** k**1.5, 0.35) * (k**2.4)[:, None]
saws = sum(((np.cumsum(hz(n) * 2 ** (k**2 * 1.0)) / SR) % 1) * 2 - 1 for n in (50, 50.08, 57, 57.07)) / 4
rise += ladder(stereo(saws), 200 * (6_000 / 200) ** k**1.4, 0.3) * (k**2)[:, None] * 0.5
until("air sounds", PEAK, fade(rise, 0.1, 0.004), 0.85)
# On to where they are at work.
add("air sounds", PEAK - 0.7, wind(1.2, 420, 4_200, 0.55, 0.4, 1.4), 0.8)


def travels(seconds, a, b):
    """The part from `a` to `b` of something on a long way along a wire: it climbs as it nears."""
    t = times(seconds)
    k = t / seconds
    phase = 2 * np.pi * np.cumsum(hz(62) * 2 ** (1.4 * k**1.2)) / SR
    x = (np.sin(phase) + 0.45 * np.sin(2.005 * phase) + 0.2 * np.sin(3.01 * phase)) * (0.25 + 0.75 * k) * (1 - 0.35 * np.sin(2 * np.pi * 9 * t)) * 0.3
    x = stereo(x) + band(noise(seconds, 2), 1_200, 5_200) * (0.03 + 0.07 * k[:, None])
    return fade(x[int(a * seconds * SR) : int(b * seconds * SR)], 0.03, 0.02)


# An answer sets out, and is halfway as the light goes.
SENT, ARRIVES = BEATS["pending"]
add("air sounds", SENT, travels(2, 0, 0.5), 0.5, 0.35)
# The power is gone. It cracks, and everything that had light loses it, one after the other: a switch each, lower and lower.
t = times(1.1)
down = 190 * np.exp(-t * 3.4) + 22
x = np.tanh(2.4 * np.sin(2 * np.pi * np.cumsum(down) / SR)) * np.exp(-t * 3.2)
add("stop", STOP, low(x, 1_500), 0.8)
add("stop", STOP, relay(), 1.0)
add("stop", STOP + 0.004, high(noise(0.09), 2_400) * np.exp(-times(0.09) * 70), 0.4)
for n, late in enumerate((0.1, 0.15, 0.21, 0.36, 0.51, 0.63)):
    x = relay()
    x = np.interp(np.arange(0, len(x), 0.94**n), np.arange(len(x)), x)
    add("stop", STOP + late, low(x, 5_200 * 0.8**n), 0.5 * 0.88**n, (0.6, -0.1, 0.65, 0.2, -0.25, -0.65)[n])
# Nobody works. A clock, once a day; and what sleeps, breathes.
a, b = BEATS["days"]
for day in range(1, 22):
    at = a + (b - a) * day / 21
    x = tick(74 if day % 7 else 81, 0.06, 1.0) + 0.6 * np.pad(tick(62, 0.05, 0.5), (0, int(0.01 * SR)))[: int(0.06 * SR)]
    add("small", at, x, 0.17 if day % 7 else 0.24, -0.35 + 1.1 * day / 21)
for n in range(3):
    t = times(1.0)
    x = np.sin(2 * np.pi * hz(33) * t) * np.sin(np.pi * t) ** 2 + 0.3 * np.sin(2 * np.pi * hz(45) * t) * np.sin(np.pi * t) ** 3
    add("stop", STOP + 1 + n, x, 0.12)
until("air sounds", BACK, wind(0.3, 90, 900, 0.97), 0.45)
for n, at in enumerate(BEATS["back"]):
    add("thuds", at, relay(), 0.95, (-0.65, -0.25, 0.3, 0.05)[n])
    add("thuds", at, thud(38 + (n == 3) * 7, 0.7), 0.8, (-0.65, -0.25, 0.3, 0.05)[n])
# `main` runs through the days that were lost, and the answer goes on from where it was.
at = BEATS["resume"]
add("air sounds", at - 0.08, wind(0.7, 380, 6_800, 0.75, 0.4, 1.3), 0.75)
add("thuds", at + 0.5, thud(50, 0.7), 0.6, 0.7)
add("air sounds", at, travels(2, 0.5, 1), 0.6, 0.0)
add("voices", ARRIVES, vibes.play(81, 0.9, 0.9), 0.9, -0.2)
for n, at in enumerate(BEATS["next"]):
    add("air sounds", at, go(0.45, 74, 7), 0.6, 0.3)
    add("thuds", at + 0.45, thud(52, 0.5), 0.5, 0.6)
until("air sounds", APP - 0.06, wind(1.2, 240, 9_500, 0.98), 0.7)
# The app: out, until all of it is there.
at = ZOOM
until("air sounds", at, wind(0.9, 300, 6_000, 0.96), 0.75)
add("air sounds", at, wind(4.2, 6_200, 170, 0.16, 0.45, 1.3), 1.0)
add("thuds", at, thud(33, 1.2), 1.0)
for n, at in enumerate(BEATS["stamps"]):
    add("thuds", at, thud(45 + n, 0.7), 0.32, -0.6 + 1.2 * (n % 2))
for n, at in enumerate(BEATS["late_merges"]):
    until("air sounds", at + 0.02, go(0.24, 74 + n, 7), 0.18, 0.5 - (n % 2))
# The road, through both gates, and the shop.
add("air sounds", ROAD - 0.1, wind(1.3, 200, 3_400, 0.8, 0.4, 1.3), 0.9)
for n, at in enumerate(BEATS["gates"]):
    until("air sounds", at + 0.04, wind(0.46, 300, 6_500, 0.93), 0.9)
    add("thuds", at, relay(), 1.0)
    add("thuds", at, thud(43 + 2 * n), 0.9)
until("air sounds", LIVE, wind(0.46, 400, 9_500, 0.97), 0.9)
# Each frame of light on the way as it is lit: scenes/road.ts has them at the same places.
for n in range(15):
    at = np.interp(23_770 + n * 640, (23_220, 25_050, 28_250, 33_600), (BEATS["gates"][0] - 0.55, *BEATS["gates"], LIVE))
    add("small", at, tick(74 + 2 * n, 0.07, 0.5), 0.75, 0.35 * (-1) ** n)
    add("thuds", at, thud(45 + n, 0.7), 0.34, 0.35 * (-1) ** n)
sold(LIVE + 0.55, LIVE + 4.5, 0.4)
# A light for everybody who had a part in it.
for n, at in enumerate(BEATS["gold"]):
    add("air sounds", at - 0.45, go(0.7, 81 + (n % 4) * 2, -7), 0.32, 0.6 * (-1) ** n)
add("applause", LIVE + 1.2, applause(4.9, ((0, 0), (0.8, 0.7), (2.0, 1.0), (3.4, 0.8), (4.9, 0))), 1.0)
add("air sounds", LIVE - 0.05, wind(1.3, 180, 2_600, 0.45, 0.4, 1.4), 0.9)
until("air sounds", E, wind(1.4, 260, 9_000, 0.985), 0.7)
# The wire is drawn, the prompt runs along it, the answers come home.
for n in range(8):
    add("small", E + 0.22 + n * 0.035, tick(74 + (0, 4, 7, 12, 16, 19, 24, 28)[n], 0.05, 0.4), 0.26, -0.7 + n * 0.12)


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

# ---- The chats: dry, as from a small loudspeaker; one of them in the middle, and then the others left and right of it

paper = np.zeros((N, 2))
strung = np.zeros((N, 2))


def dot(at, x, gain=1.0, where=0.0, on=paper):
    """Puts `x` into the chats' world at second `at`."""
    x = x if x.ndim == 1 else x.mean(1)
    a = int(round(at * SR))
    b = min(N, a + len(x))
    on[a:b] += pan(x[: b - a], where) * gain


def said(note):
    """What a chat sounds like as something is said in it: one note, whoever says it."""
    x = band(piano.play(note, 0.42, 0.55, 0.001, 0.12).mean(1), 240, 3_200)
    return x / np.abs(x).max()


SAYS = said(62)


def pop(low_=False):
    t = times(0.09)
    x = np.sin(2 * np.pi * np.cumsum((410 if low_ else 620) * (1 + 0.5 * np.exp(-t * 120))) / SR) * np.exp(-t * 62)
    return fade(x, 0.0006, 0.02)


#: Nine chats, from the left to the right, and what each is tuned to as a string: the theme, over three octaves.
TUNED = (50, 57, 62, 64, 65, 69, 74, 76, 77)
ROWS, ASKS, NOTICE = BEATS["rows"], BEATS["asks"], BEATS["notice"]
for n, at in enumerate((BEATS["send"] + 0.3, *ROWS)):
    dot(at + 0.02, SAYS, 0.62)
    dot(at + 0.02, pop(n % 2 == 1), 0.5)
# Faster and faster, until it is a rattle; then it stands still.
at, halt = ROWS[-1], NOTICE
while at < halt - 0.03:
    k = (at - ROWS[-1]) / (halt - ROWS[-1])
    at += 1 / (9 + 60 * k**1.3)
    dot(at, SAYS[: int(0.12 * SR)] * np.exp(-times(0.12) * 26), 0.5 - 0.18 * k)
    dot(at, pop(), 0.22)
for n, at in enumerate(ASKS):
    dot(at + 0.02, SAYS if n % 2 == 0 else band(piano.play(50, 0.5, 0.5, 0.001, 0.15).mean(1), 160, 2_400) * 9, 0.85 if n % 2 == 0 else 0.6)
    dot(at + 0.02, pop(n % 2 == 1), 0.75)
for after, f in ((0, 466), (0.11, 349)):
    t = times(0.3)
    dot(NOTICE + 0.03 + after, fade((np.sin(2 * np.pi * f * t) + 0.35 * np.sin(4 * np.pi * f * t)) * np.exp(-t * 17), 0.001, 0.05), 0.55)
# A new one, and another: a click, and a note of its own for each.
dot(NOTICE + 0.6, key(), 1.6)
for n, at in enumerate(BEATS["threads"]):
    dot(at, key(), 1.5, -0.75)
    dot(at + 0.015, said((62, 65, 69, 57, 64, 74, 50, 76, 69, 77, 65, 81)[n]), 0.6, -0.6 + 0.1 * n)
    dot(at + 0.015, pop(n % 2 == 1), 0.4, -0.6 + 0.1 * n)
side = lambda n: (n - 4) * 0.2
near, far, string = BEATS["away"] + 0.9, BEATS["string"] - 0.95, BEATS["string"]
own = np.random.default_rng(9)
for n, note in enumerate(TUNED):
    voice = said(note)
    at = BEATS["away"] + 0.16 * abs(n - 4) + own.uniform(0, 0.08)
    pace = own.uniform(8, 13)
    # First each at its own pace; then all so fast that each is a tone.
    while at < string:
        k = max(0.0, (at - far) / (string - far))
        rate = pace * (hz(note) / pace) ** (k**0.8)
        grain = min(0.09, 2.6 / rate)
        much = (0.55 if n == 4 else 0.34) * (0.8 + 0.5 * k)
        dot(at, voice[: int(grain * SR)] * np.exp(-times(grain) * (18 + 60 * k)), much, side(n))
        dot(at, pop(n % 2 == 1)[: int(0.02 * SR)], 0.26 * (1 - k), side(n))
        at += own.uniform(0.9, 1.1) / rate if k == 0 else 1 / rate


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


#: One after the other they are plucked, as in thread/strings.ts, and one after the other they snap, as snap/tear.ts tears.
PLUCKED, AFTER = 0.035, 0.028
for n, note in enumerate(TUNED):
    a = string + PLUCKED * abs(n - 4)
    b = SNAP + AFTER * abs(n - 4)
    t = times(b - a)
    k = np.clip(t / (SNAP - a), 0, 1)
    # Tighter and tighter, none like the other, and it trembles.
    up = 4.2 + 0.45 * ((n * 5) % 9) / 2
    tune = hz(note) * 2 ** ((up * k**2.6 + 0.35 * k**3 * np.sin(2 * np.pi * (24 + n) * t)) / 12)
    x = _string(len(t), tune, 0.62 if note < 70 else 0.72, 7 + n)
    x = x / np.abs(x).max() * (0.62 + 1.1 * k**1.5)
    dot(a, fade(x, 0.0006, 0.004), 1.7, side(n), strung)
    creak = band(noise(b - a), 500, 2_600) * (np.abs(np.sin(np.cumsum(2 * np.pi * (20 + 3 * n + 60 * k**2)) / SR)) ** 14) * k**2.2
    dot(a, fade(creak, 0.05, 0.004), 1.7, side(n), strung)
# A room with a computer in it.
dot(CHAT, fade(low(noise(SNAP - CHAT - 0.02), 420, 1) * 0.02, 0.02, 0.01), 1.0)
paper = high(low(paper, 4_200, 2), 150, 2) + high(low(strung, 6_500, 2), 120, 2)
# They snap: a crack each, and two ends that fly.
t = times(0.5)
for n in range(9):
    at = SNAP + AFTER * abs(n - 4)
    crack = high(noise(0.5), 1_800) * np.exp(-t * 95) + band(noise(0.5), 300, 1_600) * np.exp(-t * 40) * 0.7
    add("stop", at, fade(crack, 0.0002, 0.05), 1.0 if n == 4 else 0.62, side(n))
    flies = np.sin(2 * np.pi * np.cumsum(hz(TUNED[n]) * 1.4 + 2_900 * np.exp(-t * (12 + n % 3))) / SR) * np.exp(-t * 13) * 0.35 + band(noise(0.5), 1_200, 7_000) * np.exp(-t * 11) * 0.3
    add("air sounds", at + 0.012, fade(flies, 0.001, 0.05), 0.42, side(n))
add("air sounds", SNAP, wind(2.4, 240, 8_500, 0.16, 0.3, 1.5), 1.0)
# And the cloth tears, from the middle string to both sides (snap.ts), then flies off in folds.
for side_, seconds in ((-1, 0.5), (1, 0.18)):
    t = times(seconds + 0.12)
    rips = band(noise(seconds + 0.12), 900, 7_500) * (np.abs(np.sin(np.cumsum(2 * np.pi * (150 - 90 * t / seconds) * rng.uniform(0.5, 1.5, len(t))) / SR)) ** 3 * 0.8 + 0.2) * np.exp(-t * 3.2)
    x = fade(rips, 0.001, 0.1)
    where = np.clip(0.55 + side_ * 1.4 * t / seconds, -0.95, 0.95) if side_ < 0 else np.clip(0.55 + 0.4 * t / seconds, -0.95, 0.95)
    add("air sounds", SNAP + 0.01, np.stack([x * np.cos((where + 1) * np.pi / 4), x * np.sin((where + 1) * np.pi / 4)], 1), 0.7)
t = times(1.1)
flaps = band(noise(1.1, 2), 130, 1_300) * (np.exp(-t * 2.6) * (0.35 + 0.65 * np.abs(np.sin(2 * np.pi * (7.5 * t + 1.6 * t * t))) ** 3) * np.minimum(1, t / 0.05))[:, None]
add("air sounds", SNAP + 0.03, fade(flaps, 0.004, 0.2), 1.5)

KEPT = args[args.index("--kept") + 1] if "--kept" in args else None
if KEPT:
    np.savez(KEPT, kicks=np.array(kicks), **{name: x.astype(np.float32) for name, x in tracks.items()})
if "--music" in args:
    tracks = {name: x for name, x in tracks.items() if name not in SOUNDS}
#: The grid as it opens is what was played here, whole.
FIRST = np.where(AT >= SNAP - 0.02, np.clip((SNAP + 3.4 - AT) / 1.4, 0, 1), 0)
if TAKE:
    # And the blow of each great hit, and single notes where something is seen to them.
    window = FIRST.copy()
    for at, much in ((0, 0.7), (deploy, 0.7), (deploy + 1, 0.5), (live, 0.9), (thanks, 0.6), *zip(BEATS["merges"], (0.35, 0.35, 0.5)), (PEAK, 0.6), (APP, 0.7), (ZOOM, 0.7), (DOZEN, 0.6), (ROAD, 0.7), *((at, 0.6) for at in BEATS["gates"]), (LIVE, 0.9), (E, 0.8)):
        window = np.maximum(window, np.where((AT >= at - 0.01) & (AT < at + 2), np.exp(-(AT - at) / 0.5), 0) * much)
    notes_ = np.zeros(N)
    for a, b, much in ((0, 4, 0.9), (4, 5.9, 0.4), (5.9, 8, 0.9), (33.9, 36, 0.8), (36, 38.4, 1.0), (38.4, 40, 1.0), (41.9, 43.9, 0.7), (56.4, 63.9, 0.75), (75.9, 78.6, 1.0), (98.3, 102, 0.9), (E + 1.4, LONG, 1.0)):
        notes_[(AT > a) & (AT < b)] = much
    keep = {**{name: FIRST for name in tracks}, **{name: 1.0 for name in SOUNDS}, "voices": np.maximum(notes_, FIRST), **{name: window for name in ("drums low", "metal", "brass", "sub", "piano")}}
    # Under the operator's first words it is as low as it gets.
    keep["sub"] = np.maximum(window, ((AT > 33.9) & (AT < 36)) * 0.9)
    tracks = {name: x * (keep[name] if np.isscalar(keep[name]) else keep[name][:, None]) for name, x in tracks.items()}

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
    "arp": ((0, 6_000), (7.99, 12_000), (36, 1_300), (38, 1_800), (40, 2_200), (44, 5_200), (48, 8_000), (50, 900), (56, 700), (60, 1_000), (64, 1_300), (69.9, 9_000), (70, 12_000), (76, 3_000), (79.9, 4_500), (80, 3_200), (83.9, 5_000), (84, 13_000), (97.9, 13_000), (98.1, 3_000), (102, 4_200), (108, 1_500)),
    "runs": ((0, 9_000), (44, 7_000), (48, 11_000), (64, 1_800), (69.9, 14_000), (90, 14_000), (108, 9_000)),
    "bass": ((0, 500), (2, 800), (8, 900), (34, 300), (40, 420), (44, 900), (48, 1_600), (50, 300), (56, 220), (63.9, 260), (64, 300), (69.9, 3_600), (70, 2_800), (80, 900), (83.9, 1_200), (84, 2_400), (94, 2_800), (98, 700), (101.9, 1_600), (102, 900), (108, 300)),
    "pad": ((0, 900), (8, 3_000), (30, 6_000), (32, 1_600), (36, 900), (44, 2_200), (49, 5_000), (50, 700), (54, 2_400), (56, 1_100), (64, 2_600), (69.9, 7_000), (76, 1_200), (79.9, 5_000), (80, 1_800), (83.9, 3_000), (84, 6_500), (98, 2_600), (102, 9_000), (108, 1_200)),
}
duck = np.zeros(N)
for at, much in kicks:
    a = int(at * SR)
    b = min(N, a + int(0.42 * SR))
    t = np.arange(b - a) / SR
    duck[a:b] = np.maximum(duck[a:b], min(1, much) * np.minimum(1, t / 0.006) * np.exp(-np.maximum(0, t - 0.05) / 0.11))

hall = room(3.4, 5_000, 0.024, 210, 1)
small_room = room(0.55, 7_000, 0.004, 260, 2)
halves = shape(((0, 1), (STOP - 0.015, 1), (STOP - 0.01, 0), (999, 0)))
rooms = np.zeros((N, 2))
dry = {}
for name, x in tracks.items():
    want = DESK[name][0]
    if name in OPEN:
        x = ladder(x, shape(OPEN[name]), 0.12, 0.9)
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
for part, gate in ((halves, shape(((0, 1), (STOP - 0.015, 1), (STOP + 0.04, 0), (999, 0)))), (1 - halves, np.ones(N))):
    sends = [np.zeros((N, 2)) for _ in range(3)]
    for name, x in dry.items():
        for bus, send in zip(sends, DESK[name][1:]):
            if send is not None:
                bus += x * part[:, None] * db(send)
    tail = echo(sends[2], 0.375, 0.44)
    wet = through(high(sends[0], 180), hall) * 0.75 + through(sends[1], small_room) * 0.9 + tail * 0.75 + through(tail, hall) * 0.2
    rooms += bell(wet, 500, -2.5, 0.8) * (gate * (1 - 0.32 * duck))[:, None]
before = shape(((0, 1), (STOP - 0.015, 1), (STOP, 0), (BACK - 0.02, 0), (BACK, 1), (999, 1)))
after = {"keys", "small", "stop", "air sounds"}
music = sum(x * (1 if name in after else before[:, None]) for name, x in dry.items()) + rooms

# Air: the difference between silence and a file that ended.
air = low(high(noise(LONG + 4, 2), 90), 3_800, 1) * db(-66)
music = music + air

# ---- The way back is the film's own end, backwards, as fast as the days go by


def tape_of(film):
    a, b = (int(at * SR) for at in BEATS["rewind"])
    # Four times as fast to start with: what is read from it below is never more than three times that.
    piece = soxr.resample(film[int((APP - 4) * SR) : int((LIVE + 5) * SR)][::-1], SR * 4, SR)
    gone_ = back_by(np.arange(b - a) / SR + BEATS["rewind"][0])
    # Before the tape runs and after it, it creeps.
    creep = np.linspace(0, 0.04, b - a)
    at = (gone_ * 0.96 + creep) * (len(piece) - 2)
    at = np.clip(at + 14 * np.sin(2 * np.pi * 7 * np.arange(b - a) / SR), 0, len(piece) - 2)
    i = at.astype(int)
    k = (at - i)[:, None]
    fast = piece[i] * (1 - k) + piece[i + 1] * k
    speed = np.gradient(at)
    fast = high(low(fast, 6_500, 2), 300, 2) * np.clip(speed / 0.9, 0.0, 1.0)[:, None] ** 0.7
    tape = np.zeros((N, 2))
    tape[a:b] = fade(fast, 0.08, 0.35)
    return tape


if not TAKE and "--music" not in args:
    music = music + tape_of(music) * db(-9)

# ---- The chats go in: nothing rings on into them, and what is in them has no room

PAPER_GATE = np.where((AT >= CHAT) & (AT < SNAP - 0.004), np.clip(1 - (AT - CHAT) / 0.03, 0, 1), 1.0)
paper = paper * db(-23.5 - loudness(paper[int(CHAT * SR) : int((BEATS["string"]) * SR)]))
music = music * PAPER_GATE[:, None]

# ---- The master

print("master", round(time.time() - began), "s")
#: How loud each part of the film may be (dB): it whispers before it shouts.
ARC = (
    (0, -4), (1.9, -3.5), (2, -2.5), (3.9, -1.5), (4, 0.6), (7.9, 0.4), (8, -4), (11.9, -4), (12, -8), (17.4, -7.5), (17.5, -6), (18, -5), (30, -3.5), (32, -4), (34, -5.5), (36, -5.5), (40, -5),
    (44, -3.5), (44.1, -2.2), (47.9, -1.8), (48, -0.2), (49.6, -0.2), (50, -7.5), (53.5, -5.5), (54, -7), (56, -7), (60, -6), (63.9, -5), (64, -6), (68, -2.5),
    (69.98, 0), (70, 0), (72.2, 0), (73, -1), (76, -4.5), (78, -3), (79.9, -2), (80, -3), (83.8, -2.5), (84, 0.2), (94, 0.3), (94.7, -1), (95, -0.5), (96, 0.8), (97.9, 0), (98, -4.5), (100, -3.5), (101.9, -1),
    (102, 0.8), (104, -0.5), (106, -2.5), (108, -5),
)
#: What a take still needs (dB): its quiet parts heard on a phone, too.
RISE = (
    (0, 1), (1.9, 1), (2, 0.5), (4, 0), (11.9, 0), (12, 5), (17.9, 5), (17.97, -90), (SNAP - 0.03, -90), (SNAP, 0), (33, 1.5), (35.9, 4), (36, 2), (42, 0.5), (44, 0), (49.4, 0), (50, 4), (54, 6), (55.9, 5.5), (58, 3.5), (60, 1.2),
    (63.9, 0.8), (64, 1.5), (69, 0), (72.5, 0), (76, 2), (79.9, 0.5), (80, -2), (83.9, -2.5), (84, 1), (89.9, 0.5), (90, 0), (93.9, 0), (94, 1.5), (94.7, 1), (96, 1), (97.9, 1), (98.1, 2.5), (101.9, 1.5), (102, 1.5), (103.5, 2), (108, 3),
)
#: How far the sounds come forward: more where the music is loud, or nobody hears them.
HEARD = (
    (0, -1), (1.9, -1), (2, -2), (3.98, -1), (4, 2.5), (7.99, 2), (8, -1), (11.99, -1), (12, -3), (17.4, -2), (17.5, -1), (29.9, 0), (30, 4), (32, 2), (36, -3), (38.4, -1), (40, 0), (44, 2), (49, 2), (50, -1), (54, -1),
    (56, -2), (63.9, -1.5), (64, -1), (69.9, 1), (72, 2), (72.6, 4), (75.9, 4), (76, -1), (79.9, 0), (80, 2), (84, 3), (89.9, 3), (90, 1), (94, 2), (95.2, 0), (95.97, 0.5), (96, 3), (97.9, 2), (98, 1), (101.9, 1), (102, 0), (108, 0),
)


def runs_down(x, seconds=0.95):
    """The music at STOP loses its power, as a record does whose motor is off: it turns slower and slower, and is gone."""
    a, n = int(STOP * SR), int(seconds * SR)
    k = np.arange(n) / n
    # What it plays on is its last beat, once more.
    from_ = a - int(0.5 * SR)
    at = from_ + np.cumsum((1 - k) ** 1.7)
    i = at.astype(int)
    rest = (at - i)[:, None]
    slow = x[i] * (1 - rest) + x[i + 1] * rest
    # The slower, the duller, and at last too slow to be heard.
    slow = ladder(slow, 14_000 * (1 - k) ** 2.2 + 90, 0.12) * ((1 - k) ** 0.55)[:, None]
    y = x.copy()
    y[a : int((BACK - 0.02) * SR)] = 0
    y[a : a + n] = fade(slow, 0.0, 0.08)
    joins = int(0.006 * SR)
    ramp = np.linspace(0, 1, joins)[:, None]
    y[a - joins : a] = x[a - joins : a] * (1 - ramp) + x[from_ - joins : from_] * ramp
    return y


if TAKE:

    def recorded(path):
        take = np.zeros((N, 2))
        x, rate = sf.read(path, always_2d=True)
        x = soxr.resample(x, rate, SR) if rate != SR else x
        x = x[: int(LONG * SR)][:N]
        take[: len(x)] = x
        return take * db(-14.0 - loudness(x))

    take = recorded(TAKE)
    if ANOTHER:
        half = int((STOP + 2) * SR)
        take[half:] = recorded(ANOTHER)[half:]
    # A model fills a silence with something: the full stop stays one.
    take *= shape(((0, 1), (STOP - 0.004, 1), (STOP + 0.004, 0), (BACK - 0.03, 0), (BACK - 0.015, 1), (999, 1)))[:, None]
    # Where it is as wide as can be, a telephone's one loudspeaker would hear half of it.
    mid, sides = take.mean(1), (take[:, 0] - take[:, 1]) / 2 * shape(((0, 0.9), (53.8, 0.9), (54.1, 0.5), (55.8, 0.5), (56.2, 0.8), (99.5, 0.8), (100, 0.6), (101.8, 0.6), (102, 0.9), (108, 0.9)))
    take = np.stack([mid + sides, mid - sides], 1)
    whole = take.copy()
    take = runs_down(take * db(shape(RISE))[:, None])
    x = take + music * db(shape(HEARD))[:, None]
    x += tape_of(whole) * db(-8)
    x = high(x, 24, 2)
    x = shelf(x, 8_500, 2.0, "high")
else:
    x = high(music, 24, 2)
    x = bell(x, 260, -1.5, 0.8)
    x = bell(x, 800, -2.0, 0.6)
    x = shelf(x, 9_000, 2.5, "high")
    x = compress(x, -17, 1.6, 0.03, 0.22, 0)
    x = x * db(shape(ARC))[:, None]
x = x + paper * (1 if TAKE or "--music" not in args else 0)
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
