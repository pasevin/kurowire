"""The film's music and its sounds, made here from nothing: sines, saws and noise, on the beats film.ts moves to.

    python3 score.py out.wav        (numpy, scipy)

120 beats a minute: one each half second, a bar each two. Seconds 40 to 48 are the app itself, a cut a bar.
"""

import sys

import numpy as np
from scipy.signal import butter, fftconvolve, sosfilt

SR = 48_000
LONG = 68.0
N = int(SR * (LONG + 4))
rng = np.random.default_rng(7)
dry = np.zeros((N, 2))
wet = np.zeros((N, 2))
beat = np.zeros((N, 2))


def add(bus, at, sound, gain=1.0, pan=0.0, send=0.0):
    """Puts `sound` at second `at`; `pan` -1 to 1; `send`: how much of it the room hears."""
    start = int(at * SR)
    if sound.ndim == 1:
        left, right = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
        sound = np.stack([sound * left, sound * right], 1) * 1.2
    end = min(N, start + len(sound))
    if start >= N or end <= start:
        return
    piece = sound[: end - start] * gain
    bus[start:end] += piece
    if send:
        wet[start:end] += piece * send


def times(seconds):
    return np.arange(int(seconds * SR)) / SR


def low(x, hz, order=4):
    return sosfilt(butter(order, min(hz, SR * 0.45), "low", fs=SR, output="sos"), x, axis=0)


def high(x, hz, order=2):
    return sosfilt(butter(order, hz, "high", fs=SR, output="sos"), x, axis=0)


def band(x, a, b, order=2):
    return sosfilt(butter(order, [a, b], "band", fs=SR, output="sos"), x, axis=0)


def swept(x, start, end, curve=1.0, blocks=160, q="low"):
    """A filter that opens from `start` to `end` Hz over the sound."""
    out = np.zeros_like(x)
    size = int(np.ceil(len(x) / blocks))
    state = None
    for n in range(blocks):
        k = (n / max(1, blocks - 1)) ** curve
        hz = start * (end / start) ** k
        sos = butter(2, hz, q, fs=SR, output="sos") if q != "band" else butter(1, [hz * 0.7, min(hz * 1.4, SR * 0.45)], "band", fs=SR, output="sos")
        if state is None:
            state = np.zeros((sos.shape[0], 2) + x.shape[1:])
        out[n * size : (n + 1) * size], state = sosfilt(sos, x[n * size : (n + 1) * size], axis=0, zi=state)
    return out


def fade(x, attack=0.005, release=0.05):
    a, r = int(attack * SR), int(release * SR)
    x = x.copy()
    shape = (-1,) + (1,) * (x.ndim - 1)
    if a:
        x[:a] *= np.linspace(0, 1, a).reshape(shape)
    if r:
        x[-r:] *= (np.linspace(1, 0, r) ** 1.5).reshape(shape)
    return x


def hz(note):
    return 440 * 2 ** ((note - 69) / 12)


def saw(f, t, phase=0.0):
    return 2 * ((f * t + phase) % 1) - 1


# ---- Instruments


def kick(hard=1.0):
    t = times(0.42)
    pitch = 46 + 120 * np.exp(-t * 34)
    body = np.sin(2 * np.pi * np.cumsum(pitch) / SR) * np.exp(-t * 8.5)
    click = high(rng.standard_normal(len(t)), 2_500) * np.exp(-t * 320) * 0.22
    return np.tanh((body * 1.5 + click) * hard)


def hat(open_=False):
    t = times(0.26 if open_ else 0.07)
    return high(rng.standard_normal(len(t)), 7_500, 4) * np.exp(-t * (15 if open_ else 72)) * 0.5


def clap():
    t = times(0.3)
    x = band(rng.standard_normal(len(t)), 900, 5_200)
    shape = sum(np.exp(-np.maximum(0, t - d) * 95) * (t >= d) for d in (0, 0.011, 0.023)) * 0.5 + np.exp(-t * 17) * 0.55
    return x * shape


def bass(note, seconds, bright=420):
    t = times(seconds)
    f = hz(note)
    x = saw(f, t) * 0.55 + saw(f * 1.004, t, 0.3) * 0.35 + np.sin(2 * np.pi * f * t) * 0.8
    x = low(x, bright, 2) * (0.55 + 0.45 * np.exp(-t * 7))
    return fade(np.tanh(x * 1.3), 0.004, 0.04)


def pluck(note, seconds=0.5, bright=3_200, decay=8.0):
    t = times(seconds)
    f = hz(note)
    x = saw(f, t) * 0.5 + np.sign(np.sin(2 * np.pi * f * 1.003 * t)) * 0.22 + np.sin(2 * np.pi * f * 2 * t) * 0.2
    soft_ = low(x, bright * 0.35, 2)
    x = low(x, bright, 2) * np.exp(-t * decay * 2.2) + soft_ * np.exp(-t * decay)
    return fade(x, 0.002, 0.03)


def bell(note, seconds=2.2):
    t = times(seconds)
    f = hz(note)
    x = np.sin(2 * np.pi * f * t + 1.6 * np.exp(-t * 5) * np.sin(2 * np.pi * f * 2.01 * t)) * np.exp(-t * 2.4)
    x += 0.3 * np.sin(2 * np.pi * f * 3.98 * t) * np.exp(-t * 7)
    return fade(x, 0.002, 0.1)


def pad(notes, seconds, start=500, end=1_600, attack=0.5, release=0.6, voices=6):
    t = times(seconds)
    x = np.zeros((len(t), 2))
    for note in notes:
        for v in range(voices):
            detune = 2 ** ((v - (voices - 1) / 2) * 7.5 / 1200)
            side = (v / (voices - 1)) * 1.7 - 0.85
            tone = saw(hz(note) * detune, t, rng.random())
            x[:, 0] += tone * np.cos((side + 1) * np.pi / 4)
            x[:, 1] += tone * np.sin((side + 1) * np.pi / 4)
    x /= len(notes) * voices * 0.36
    return fade(swept(x, start, end), attack, release)


def whoosh(seconds, peak=0.6, start=260, top=4_200):
    n = int(seconds * SR)
    t = np.linspace(0, 1, n)
    x = rng.standard_normal((n, 2))
    k = np.where(t < peak, (t / peak) ** 2.2, ((1 - t) / (1 - peak)) ** 1.5)
    up = swept(x, start, top, 0.8, q="band")
    down = swept(x, top, start * 1.4, 0.8, q="band")
    return (up * (t < peak)[:, None] + down * (t >= peak)[:, None]) * k[:, None]


def riser(seconds, low_note=50):
    t = times(seconds)
    k = t / seconds
    noise = swept(rng.standard_normal((len(t), 2)), 300, 9_500, 1.3, q="band") * (k**2.2)[:, None] * 1.3
    f = hz(low_note) * 2 ** (k**1.5 * 2)
    phase = np.cumsum(f) / SR
    tone = low(sum(2 * ((phase * d) % 1) - 1 for d in (1, 1.006, 0.994)) / 3, 3_800) * k**2 * 0.5
    trem = 0.5 + 0.5 * np.sign(np.sin(2 * np.pi * np.cumsum(4 + 12 * k**2) / SR))
    return noise + (tone * (0.4 + 0.6 * trem))[:, None]


def impact(deep=1.0):
    t = times(2.8)
    boom = np.sin(2 * np.pi * np.cumsum(33 + 70 * np.exp(-t * 11)) / SR) * np.exp(-t * 1.9)
    crash = high(rng.standard_normal((len(t), 2)), 2_200) * (np.exp(-t * 3.4) * 0.34)[:, None]
    thump = low(rng.standard_normal(len(t)), 320) * np.exp(-t * 17) * 1.3
    return np.tanh((boom * 1.35 * deep + thump)[:, None] + crash)


def zap(seconds=0.6, a=420, b=1_900):
    t = times(seconds)
    k = t / seconds
    f = a * (b / a) ** (k**0.6)
    x = np.sin(2 * np.pi * np.cumsum(f) / SR + 1.2 * np.sin(2 * np.pi * 61 * t))
    return fade(x * np.exp(-k * 3.2) * 0.6 + band(rng.standard_normal(len(t)), 2_500, 8_000) * np.exp(-k * 7) * 0.16, 0.004, 0.08)


def key():
    t = times(0.05)
    x = band(rng.standard_normal(len(t)), 1_700, 6_800) * np.exp(-t * 170)
    return x * 0.85 + np.sin(2 * np.pi * (170 + rng.random() * 50) * t) * np.exp(-t * 105) * 0.5


def tick(pitch=1_900):
    t = times(0.05)
    return np.sin(2 * np.pi * pitch * t) * np.exp(-t * 130) + high(rng.standard_normal(len(t)), 5_000) * np.exp(-t * 400) * 0.35


# ---- The tune: D minor, that ends in F major

D, F, G, A, Bb, C = 50, 53, 55, 57, 58, 60
CHORDS = {
    "Dm": (38, (62, 65, 69, 76)),
    "Bb": (34, (58, 62, 65, 69)),
    "F": (41, (60, 65, 69, 72)),
    "C": (36, (60, 64, 67, 74)),
    "Gm": (43, (58, 62, 67, 70)),
    "Am": (45, (60, 64, 69, 72)),
}
BARS = [
    (6, "Dm"), (8, "Bb"),
    (10, "Dm"), (12, "F"), (14, "Bb"), (16, "C"),
    (18, "Gm"), (20, "Dm"), (22, "Bb"),
    (24, "F"), (26, "C"), (28, "Dm"), (30, "Bb"), (32, "C"),
    (34, "Dm"), (36, "Bb"), (38, "F"),
    (40, "Dm"), (42, "Bb"), (44, "F"), (46, "C"),
    (48, "C"), (50, "Dm"), (52, "Bb"), (54, "F"), (56, "Gm"), (58, "C"),
]

# The start: a room with a clock in it, and somebody who types.
t = times(6)
hum = (np.sin(2 * np.pi * hz(26) * t) + 0.45 * np.sin(2 * np.pi * hz(38) * t * 1.002)) * np.minimum(1, t / 2.5)
add(dry, 0, fade(hum, 0.4, 0.15), 0.05)
for n in range(1, 11):
    add(dry, n * 0.5, tick(1_650 if n % 2 else 2_050), 0.055, 0.35 if n % 2 else -0.35, 0.35)
for n in range(27):
    add(dry, 0.72 + n / 24 + rng.random() * 0.012, key(), 0.13 + rng.random() * 0.06, rng.random() * 0.3 - 0.15, 0.1)
add(dry, 2.1, tick(880), 0.2, 0, 0.5)
add(dry, 2.16, tick(1_320), 0.16, 0, 0.5)
for n, note in enumerate((50, 50, 49, 48)):
    at = 3.5 + n * 0.5
    add(dry, at, kick(1.2), 0.6)
    add(dry, at, clap(), 0.3, 0, 0.5)
    add(dry, at, pluck(note, 0.45, 1_500, 9), 0.5, 0, 0.6)
    add(dry, at, bass(note - 12, 0.42, 520), 0.3)
add(dry, 3.9, fade(riser(1.98), 0.2, 0.02), 0.34)

# The crew.
for at in (6,):
    add(dry, at, impact(1.1), 0.85, 0, 0.35)
quiet = [(24, 29.9), (33.0, 34)]


def is_quiet(at):
    return any(a <= at < b for a, b in quiet)


duck = np.ones(N)


def pump(at, depth=0.62, long=0.34):
    i, n = int(at * SR), int(long * SR)
    if i + n < N:
        k = np.linspace(0, 1, n)
        duck[i : i + n] = np.minimum(duck[i : i + n], 1 - depth * (1 - k) ** 1.6)


for n in range(int((58 - 6) * 2)):
    at = 6 + n * 0.5
    if is_quiet(at):
        if (at - 24) % 2 == 0:
            add(beat, at, kick(0.9), 0.42)
            pump(at, 0.35)
        continue
    add(beat, at, kick(1.25), 0.54)
    pump(at)
    if n % 2 == 1 and at >= 10:
        add(beat, at, clap(), 0.5, 0, 0.25)
    add(beat, at + 0.25, hat(at >= 14), 0.32 if at < 40 else 0.42, 0.2)
    if at >= 14:
        for q in (0.125, 0.375):
            add(beat, at + q, hat(), 0.17 + 0.08 * (at >= 40), -0.3 if q < 0.2 else 0.35)
# Into the last bars: a roll.
for n in range(16):
    add(beat, 56 + n * 0.125, clap(), 0.07 + 0.02 * n, 0, 0.2)

music = np.zeros((N, 2))
for at, name in BARS:
    root, notes = CHORDS[name]
    calm = is_quiet(at) or 24 <= at < 30
    big = at >= 40 or at in (6, 8)
    level = 0.27 if calm else 0.33 if big else 0.25
    add(music, at, pad(notes, 2.35, 700 if calm else 500 + (at >= 48) * (at - 48) * 130, 2_300 if calm else 1_500 + 900 * big + (at >= 48) * (at - 48) * 420, 0.25 if not big else 0.03, 0.45), level, 0, 0.35)
    if big:
        add(music, at, pad([n + 12 for n in notes[:3]], 2.3, 1_400, 5_600, 0.03, 0.4), 0.17, 0, 0.4)
    if not calm:
        for n, step in enumerate((0, 0, 12, 0, 0, 12, 0, 7)):
            add(music, at + n * 0.25, bass(root + step * (step != 7) + 7 * (step == 7), 0.23, 620 + 420 * big), 0.27)
    else:
        add(music, at, bass(root, 1.9, 260), 0.19)
    # Sixteenths that climb through the chord.
    ladder = [*notes, notes[1] + 12, notes[2] + 12, notes[3] + 12, notes[2] + 12]
    order = (0, 2, 4, 1, 3, 5, 2, 6, 4, 7, 3, 5, 1, 4, 2, 6)
    if at >= 10:
        for n, step in enumerate(order):
            if calm and n % 2:
                continue
            bright = 1_900 + 1_500 * (at >= 40) + 600 * np.sin(at + n)
            strength = (0.2 if calm else 0.17) * (1.3 if n % 4 == 0 else 1)
            for echo, tail in ((0, 1), (0.375, 0.38), (0.75, 0.16)):
                add(music, at + n * 0.125 + echo, pluck(ladder[step] + (12 if calm else 0), 0.42, bright, 9), strength * tail, 0.55 * np.sin(n * 1.7 + echo * 9), 0.35)

# A tune over the last climb: what one remembers.
for at, note, long in ((50, 81, 0.75), (50.75, 79, 0.25), (51, 77, 1), (52, 74, 0.75), (52.75, 77, 0.25), (53, 79, 1), (54, 81, 0.75), (54.75, 84, 0.25), (55, 86, 1), (56, 82, 0.75), (56.75, 81, 0.25), (57, 79, 0.5), (57.5, 81, 0.5)):
    s = times(long + 0.25)
    vib = 1 + 0.0035 * np.sin(2 * np.pi * 5.4 * s) * np.minimum(1, s / 0.3)
    phase = np.cumsum(hz(note) * vib) / SR
    lead = low(sum(2 * ((phase * d) % 1) - 1 for d in (1, 1.005, 0.995, 0.5)) / 4, 4_200)
    for echo, tail in ((0, 1), (0.375, 0.33), (0.75, 0.15)):
        add(music, at + echo, fade(lead, 0.012, 0.22), 0.3 * tail, 0.3 * (echo > 0) * (1 if echo < 0.5 else -1), 0.45)

# ---- What one sees, heard

for at, note, side in ((10.5, 62, -0.35), (11, 69, 0.2), (11.5, 74, 0.45), (12, 77, 0.6)):
    add(dry, at, bell(note, 1.4), 0.2, side, 0.6)
    add(dry, at, pluck(note + 12, 0.4, 5_200, 10), 0.13, side, 0.4)
for at, long, side in ((10.1, 0.6, -0.4), (10.5, 0.6, -0.1), (11.05, 0.5, 0.3), (11.55, 0.5, 0.5), (12.55, 0.85, -0.3), (12.62, 0.85, 0.1), (14.5, 0.5, 0.3), (14.8, 0.5, 0.4)):
    add(dry, at, zap(long), 0.09, side, 0.5)
for at, long, gain in ((5.98, 1.7, 0.34), (9.3, 1.3, 0.3), (12.6, 1.4, 0.22), (17.0, 1.7, 0.4), (23.8, 1.7, 0.36), (29.0, 1.2, 0.16), (32.9, 1.6, 0.36), (39.4, 0.9, 0.3), (47.6, 4.5, 0.26)):
    add(dry, at, whoosh(long), gain, 0, 0.3)
for n in range(24):
    add(dry, 7 + n / 19 + rng.random() * 0.01, key(), 0.13 + rng.random() * 0.05, -0.1, 0.08)
add(dry, 8.66, tick(1_500), 0.3, 0, 0.4)
add(dry, 8.72, bell(81, 0.9), 0.16, 0, 0.5)
# The cell hands its light round.
for at, note in ((19, 74), (19.5, 77), (20, 72), (20.5, 79), (21, 77), (21.5, 74)):
    add(dry, at, zap(0.36, 620, 1_100), 0.055, 0.25, 0.5)
    add(dry, at + 0.36, bell(note, 1.3), 0.17, 0.25, 0.6)
add(dry, 22, bell(86, 2), 0.18, 0.2, 0.7)
add(dry, 22, bell(77, 2), 0.16, 0.1, 0.7)
# Three copies rise, and land.
for at, note in ((25.5, 65), (26, 69), (26.5, 72)):
    add(dry, at, whoosh(1.0, 0.75, 500, 3_000), 0.14, 0, 0.3)
    add(dry, at + 0.1, bell(note, 2.4), 0.19, 0.3, 0.8)
for at, note in ((30.8, 62), (31.3, 65), (31.8, 69)):
    add(dry, at, impact(0.8), 0.46, 0, 0.3)
    add(dry, at, bell(note + 12, 1.8), 0.24, 0, 0.7)
    add(dry, at, pad([note, note + 7, note + 12], 0.9, 3_800, 700, 0.004, 0.5), 0.17, 0, 0.5)
for at, note in ((34, 69), (35, 72), (36, 74), (37, 77)):
    add(dry, at, bell(note, 1.2), 0.17, -0.35 if at in (34,) else 0.4, 0.6)
    add(dry, at, pluck(note + 12, 0.3, 6_000, 14), 0.11, 0.2, 0.4)
for line in range(4):
    for n in range(20):
        add(dry, 34.5 + line + n / 34 + rng.random() * 0.01, key(), 0.055, 0.15, 0.1)
# Hundreds light up.
for n in range(110):
    k = (n / 110) ** 0.75
    add(dry, 48.7 + k * 6.2, bell(int(rng.choice([74, 77, 79, 81, 84, 86, 89, 91])), 0.7), 0.018 + 0.016 * k, rng.random() * 1.8 - 0.9, 0.7)
# All of it comes in.
add(dry, 57.9, fade(riser(1.98, 53), 0.3, 0.02), 0.24)
back = bell(77, 2.4)[::-1]
add(dry, 57.5, fade(back, 0.05, 0.01), 0.2, 0, 0.5)

# The app itself: each cut has a hit, and what one sees in it a voice.
for n, at in enumerate((40, 42, 44, 46)):
    add(dry, at, impact(0.7), 0.34 if n else 0.55, 0, 0.3)
    add(dry, at, zap(0.5, 300, 1_500), 0.1, -0.4 if n % 2 else 0.4, 0.5)
    add(dry, at + 1.62, whoosh(0.5, 0.8, 500, 5_200), 0.17, 0, 0.2)
add(dry, 41.1, bell(81, 1), 0.17, 0.2, 0.6)
for at, note in ((44.6, 74), (45, 77), (45.4, 81)):
    add(dry, at, bell(note, 1), 0.15, -0.5, 0.6)

# The name.
add(dry, 60, impact(1.25), 0.85, 0, 0.45)
add(dry, 60, pad((53, 57, 60, 64, 67, 72), 8, 3_600, 480, 0.01, 4.5, 7), 0.4, 0, 0.7)
add(dry, 60, pad((41, 48), 8, 900, 260, 0.02, 4.5), 0.26)
add(dry, 60, fade(bass(29, 7.8, 170), 0.004, 5.0), 0.4)
for at, note, gain in ((60.05, 77, 0.2), (60.6, 81, 0.2), (60.75, 84, 0.22), (62, 88, 0.12), (63, 84, 0.13), (63.02, 91, 0.08)):
    add(dry, at, bell(note, 3), gain, 0, 0.9)
for n in range(9):
    add(dry, 60.9 + n * 0.045, tick(2_400 + n * 160), 0.05, -0.4 + n * 0.1, 0.5)

# ---- The room, and the desk

t = times(2.9)
room = rng.standard_normal((len(t), 2)) * np.exp(-t * 2.5)[:, None]
room = high(low(room, 6_200, 2), 240)
room /= np.sqrt((room**2).sum(0)).max()
hall = np.stack([fftconvolve(wet[:, c], room[:, c])[:N] for c in (0, 1)], 1)
# Silence before both landings: that is what makes them land.
hush = np.ones(N)
for at in (6.0, 60.0):
    a, b = int((at - 0.11) * SR), int(at * SR)
    hush[a - 1_200 : a] = np.minimum(hush[a - 1_200 : a], np.linspace(1, 0.02, 1_200))
    hush[a:b] = 0.02
mix_ = beat * 0.92 + (music * duck[:, None]) * 0.95 + dry + hall * 0.5 * (0.55 + 0.45 * duck)[:, None]
mix_ *= hush[:, None]
mix_ = high(mix_, 28)
# Air on top, and less of what muddies: small speakers have only the middle.
mix_ = mix_ + 0.55 * high(mix_, 2_600, 1) - 0.32 * band(mix_, 130, 330, 1)
mix_ = mix_[: int(LONG * SR)]
end = int(1.4 * SR)
mix_[-end:] *= (np.linspace(1, 0, end) ** 1.6)[:, None]
mix_ = np.tanh(mix_ * 1.12) / np.tanh(1.12)
mix_ *= 0.8 / np.abs(mix_).max()

from scipy.io import wavfile  # noqa: E402

wavfile.write(sys.argv[1], SR, (mix_ * 32_767).astype(np.int16))
loud = [np.sqrt((mix_[int(a * SR) : int((a + 2) * SR)] ** 2).mean()) for a in range(0, 68, 2)]
bands = [(20, 80), (80, 200), (200, 500), (500, 1_500), (1_500, 5_000), (5_000, 16_000)]
power = [np.sqrt((band(mix_[: 58 * SR].mean(1), a, b, 3) ** 2).mean()) for a, b in bands]
print("bands, in dB:", " ".join(f"{a}-{b}: {20 * np.log10(p):.0f}" for (a, b), p in zip(bands, power)))
print("two seconds each, in dB:", " ".join(f"{20 * np.log10(max(1e-5, x)):.0f}" for x in loud))
