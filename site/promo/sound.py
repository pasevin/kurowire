"""What score.py plays on: recorded instruments, a synthesizer, and sounds made here.

Recordings, both in the public domain (CC0), cloned into $SAMPLES:
    vcsl    https://github.com/sgossner/VCSL           piano, drums, cymbals, mallets
    vsco    https://github.com/sgossner/VSCO-2-CE      strings, brass
The synthesizer is Surge XT (GPL; what is played on it is ours), with its presets in $SURGE.
Python: numpy scipy soundfile soxr pedalboard mido numba
"""

import glob
import os
import re
import struct

import numba
import numpy as np
import soundfile as sf
import soxr
from scipy.signal import butter, fftconvolve, sosfilt, sosfiltfilt

SR = 48_000
SAMPLES = os.environ.get("SAMPLES", "/tmp/audio/samples/")
SURGE = os.environ.get("SURGE", "/tmp/audio/surge/")
rng = np.random.default_rng(184)

# ---- Small things


def times(seconds):
    return np.arange(int(seconds * SR)) / SR


def hz(note):
    return 440 * 2 ** ((note - 69) / 12)


def db(x):
    return 10 ** (x / 20)


def low(x, f, order=2):
    return sosfilt(butter(order, min(f, SR * 0.45), "low", fs=SR, output="sos"), x, axis=0)


def high(x, f, order=2):
    return sosfilt(butter(order, f, "high", fs=SR, output="sos"), x, axis=0)


def band(x, a, b, order=2):
    return sosfilt(butter(order, [a, min(b, SR * 0.45)], "band", fs=SR, output="sos"), x, axis=0)


def shelf(x, f, gain, kind):
    """More or less of everything above (`high`) or below (`low`) `f`."""
    part = high(x, f, 1) if kind == "high" else low(x, f, 1)
    return x + part * (db(gain) - 1)


def bell(x, f, gain, q=1.0):
    """The equalizer's bell (RBJ)."""
    a, w = 10 ** (gain / 40), 2 * np.pi * f / SR
    alpha = np.sin(w) / (2 * q)
    b = np.array([1 + alpha * a, -2 * np.cos(w), 1 - alpha * a])
    c = np.array([1 + alpha / a, -2 * np.cos(w), 1 - alpha / a])
    return sosfilt(np.concatenate([b, c])[None] / c[0], x, axis=0)


def stereo(x):
    return x if x.ndim == 2 else np.stack([x, x], 1)


def pan(x, where):
    """`where` -1 to 1, as loud everywhere."""
    x = stereo(x)
    left, right = np.cos((where + 1) * np.pi / 4), np.sin((where + 1) * np.pi / 4)
    mid = x.mean(1)
    side = (x[:, 0] - x[:, 1]) / 2
    return np.stack([mid * left * 1.414 + side, mid * right * 1.414 - side], 1)


def wide(x, much):
    """0: mono, 1: as it is, above: wider."""
    mid, side = (x[:, 0] + x[:, 1]) / 2, (x[:, 0] - x[:, 1]) / 2 * much
    return np.stack([mid + side, mid - side], 1)


def fade(x, attack=0.004, release=0.02):
    x = np.array(x, dtype=np.float64)
    a, r = min(len(x), int(attack * SR)), min(len(x), int(release * SR))
    shape = (-1,) + (1,) * (x.ndim - 1)
    if a:
        x[:a] *= np.sin(np.linspace(0, np.pi / 2, a)).reshape(shape) ** 2
    if r:
        x[-r:] *= np.cos(np.linspace(0, np.pi / 2, r)).reshape(shape) ** 2
    return x


def noise(seconds, channels=1):
    n = int(seconds * SR)
    return rng.standard_normal(n) if channels == 1 else rng.standard_normal((n, channels))


def ladder(x, cutoff, resonance=0.2, drive=1.0):
    """A moving low-pass of four poles; `cutoff`: a number or one per sample."""
    cut = np.full(len(x), float(cutoff)) if np.isscalar(cutoff) else np.asarray(cutoff, dtype=np.float64)
    if x.ndim == 1:
        return _ladder(x.astype(np.float64), cut, resonance, drive)
    return np.stack([_ladder(x[:, c].astype(np.float64), cut, resonance, drive) for c in range(x.shape[1])], 1)


@numba.njit(cache=True)
def _ladder(x, cut, res, drive):
    s1 = s2 = s3 = s4 = 0.0
    out = np.empty_like(x)
    k = 4 * res
    for n in range(len(x)):
        g = np.tan(np.pi * min(cut[n], 20_000.0) / 48_000)
        gg = g / (1 + g)
        # Without the delay in the loop (Zavalishin).
        big = gg**4
        s = (gg**3 * s1 + gg**2 * s2 + gg * s3 + s4) / (1 + g)
        u = (x[n] * drive * (1 + k * 0.5) - k * s) / (1 + k * big)
        u = np.tanh(u)
        v = (u - s1) * gg
        y1 = v + s1
        s1 = y1 + v
        v = (y1 - s2) * gg
        y2 = v + s2
        s2 = y2 + v
        v = (y2 - s3) * gg
        y3 = v + s3
        s3 = y3 + v
        v = (y3 - s4) * gg
        y4 = v + s4
        s4 = y4 + v
        out[n] = y4
    return out


# ---- Recorded instruments

PITCH = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}
_files = {}


def read(path):
    if path not in _files:
        x, rate = sf.read(path, always_2d=True)
        x = stereo(x[:, 0]) if x.shape[1] == 1 else x[:, :2]
        _files[path] = soxr.resample(x, rate, SR).astype(np.float64) if rate != SR else x
    return _files[path]


class Recorded:
    """Notes that were recorded, at any pitch between: the nearest one is taken, played faster or slower."""

    def __init__(self, folder, up=0, only="", tight=0.03, body=(0.05, 0.6), holds=False):
        self.takes = []
        for path in sorted(glob.glob(f"{SAMPLES}{glob.escape(folder)}/*{only}*.wav")):
            name = os.path.basename(path)
            found = re.search(r"_([A-G])(#?)(-?\d)_", name)
            if found is None:
                continue
            note = PITCH[found[1]] + (found[2] == "#") + 12 * (int(found[3]) + 1) + up
            layer = re.search(r"_vl?(\d)", name)
            self.takes.append((note, int(layer[1]) if layer else 1, path))
        assert self.takes, folder
        self.tight, self.body, self.holds, self.turn = tight, body, holds, 0
        self.ready = {}

    def take(self, note, much):
        near = min(abs(each[0] - note) for each in self.takes)
        at = min((each[0] for each in self.takes if abs(each[0] - note) == near))
        layers = sorted({each[1] for each in self.takes if each[0] == at})
        layer = layers[min(len(layers) - 1, int(much * len(layers)))]
        these = [each[2] for each in self.takes if each[0] == at and each[1] == layer]
        self.turn += 1
        path = these[self.turn % len(these)]
        if (path, note) not in self.ready:
            x = read(path)
            # From where it can be heard, all as loud as each other.
            env = np.abs(x).max(1)
            start = max(0, int(np.argmax(env > env.max() * self.tight)) - 96)
            x = x[start:]
            a, b = (int(k * SR) for k in self.body)
            x = x / (np.sqrt((x[a:b] ** 2).mean()) + 1e-9) * 0.12
            if note != at:
                x = soxr.resample(x, SR * hz(note) / hz(at), SR)
            self.ready[path, note] = x
        return self.ready[path, note]

    def play(self, note, seconds, much=0.7, attack=0.002, release=0.25, skip=0.0):
        x = self.take(note, much)[int(skip * SR) :]
        want = int((seconds + release) * SR)
        if len(x) < want and self.holds:
            # Goes on from its middle.
            a, b = int(len(x) * 0.35), int(len(x) * 0.8)
            loop, over = x[a:b], int(0.35 * SR)
            whole = x[:b].copy()
            ramp = np.sin(np.linspace(0, np.pi / 2, over))[:, None]
            while len(whole) < want:
                joined = np.zeros((len(whole) + len(loop) - over, 2))
                joined[: len(whole)] = whole
                joined[len(whole) - over : len(whole)] *= ramp[::-1]
                joined[len(whole) - over :][:over] += loop[:over] * ramp
                joined[len(whole) :] = loop[over:]
                whole = joined
            x = whole
        x = x[:want].copy()
        return fade(x, attack, min(release, len(x) / SR * 0.9)) * (0.25 + 0.75 * much) ** 1.3


def hit(path, start=0.02, seconds=None, semitones=0.0, level=0.8):
    """One recorded sound, from where it can be heard."""
    x = read(f"{SAMPLES}{path}")
    env = np.abs(x).max(1)
    x = x[max(0, int(np.argmax(env > env.max() * start)) - 48) :]
    if semitones:
        x = soxr.resample(x, SR * 2 ** (semitones / 12), SR)
    if seconds is not None:
        x = fade(x[: int(seconds * SR)], 0, min(0.4, seconds / 2))
    return x / np.abs(x).max() * level


# ---- Surge XT, from Python: any of its presets, as a list of notes

_ABC = ".ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+"
_plugin = None


def _surge(preset):
    """The plugin with `preset` in it: its state is JUCE's own base64 around the file's inside."""
    global _plugin
    from pedalboard import load_plugin

    if _plugin is None:
        _plugin = load_plugin(f"{SURGE}Surge XT.vst3")
    state = _plugin.raw_state
    found = re.search(rb"<IComponent>([^<]*)</IComponent>", state)
    count, letters = found[1].decode().split(".", 1)
    values = np.array([_ABC.index(each) for each in letters], np.uint8)
    bits = ((values[:, None] >> np.arange(6)) & 1).reshape(-1)[: int(count) * 8]
    old = np.packbits(np.pad(bits, (0, int(count) * 8 - len(bits))).reshape(-1, 8), axis=1, bitorder="little").tobytes()
    (path,) = glob.glob(f"{SURGE}Surge Synth Team/SurgeXTData/patches_*/**/{glob.escape(preset)}.fxp", recursive=True)[:1]
    data = open(path, "rb").read()
    inside = data[60 : 60 + struct.unpack(">I", data[56:60])[0]]
    tail = old.find(b"JUCEPrivateData")
    new = inside + (old[tail - 16 :] if tail >= 0 else b"")
    bits = np.unpackbits(np.frombuffer(new, np.uint8), bitorder="little")
    size = -(-len(bits) // 6)
    values = (np.pad(bits, (0, size * 6 - len(bits))).reshape(-1, 6) * (1 << np.arange(6))).sum(1)
    text = f"{len(new)}." + "".join(_ABC[each] for each in values)
    state = state[: found.start(1)] + text.encode() + state[found.end(1) :]
    _plugin.raw_state = b"VC2!" + struct.pack("<I", len(state[8:]) - 1) + state[8:]
    return _plugin


def surge(preset, notes, seconds, bend=None):
    """`notes`: (at, seconds, note, how hard 0 to 1). As loud whatever the preset."""
    from mido import Message

    plugin = _surge(preset)
    events = []
    for at, long, note, much in notes:
        events.append((at, 1, Message("note_on", note=int(note), velocity=int(np.clip(much * 127, 1, 127)), time=at)))
        events.append((at + long, 0, Message("note_off", note=int(note), time=at + long)))
    events.sort(key=lambda each: each[:2])
    # It takes a preset in as it plays, and until then drops notes.
    plugin([], duration=0.5, sample_rate=SR, num_channels=2, buffer_size=256, reset=True)
    x = plugin([each[2] for each in events], duration=seconds, sample_rate=SR, num_channels=2, buffer_size=256, reset=True).T
    x = np.asarray(x, dtype=np.float64)
    loud = np.sqrt((x**2).mean(1))
    busy = loud[loud > loud.max() * 0.05]
    return x / (np.sqrt((busy**2).mean()) + 1e-9) * 0.12


# ---- Rooms


def room(seconds, bright=6_000, before=0.018, dark=250, seed=1):
    """A room's answer to a clap: noise that dies away, high notes first; left and right their own."""
    own = np.random.default_rng(seed)
    n = int(seconds * 1.25 * SR)
    t = np.arange(n) / SR
    out = np.zeros((n, 2))
    edges = [(60, 250, 1.12), (250, 800, 1.0), (800, 2_500, 0.86), (2_500, 6_000, 0.62), (6_000, 14_000, 0.36)]
    for a, b, long in edges:
        x = own.standard_normal((n, 2))
        x = sosfilt(butter(2, [a, b], "band", fs=SR, output="sos"), x, axis=0)
        level = 1.0 if a < bright else 0.35
        out += x * np.exp(-6.9 * t / (seconds * long))[:, None] * level
    # It builds up for a moment, as in a hall.
    out *= (1 - np.exp(-t / 0.012))[:, None]
    out = high(out, dark, 1)
    early = np.zeros_like(out)
    for k in range(9):
        at = int((0.007 + 0.052 * own.random()) * SR)
        early[at, k % 2] += 0.6 * own.choice([-1, 1]) * (1 - k / 14)
        early[at + int(0.0007 * SR), 1 - k % 2] += 0.35 * (1 - k / 14)
    out = out / np.sqrt((out**2).sum(0)) + early * 0.16
    return np.concatenate([np.zeros((int(before * SR), 2)), out])


def through(x, answer):
    return np.stack([fftconvolve(x[:, c], answer[:, c])[: len(x)] for c in (0, 1)], 1)


def echo(x, every, again=0.42, bright=3_200, wide_=True):
    """Repeats that go from side to side, each darker."""
    out = np.zeros_like(x)
    now = x.copy()
    step = int(every * SR)
    for _ in range(9):
        now = np.concatenate([np.zeros((step, 2)), now[:-step]]) * again
        now = high(low(now, bright, 1), 160, 1)
        if wide_:
            now = now[:, ::-1] * np.array([1.0, 0.92])
        out += now
    return out


# ---- The desk


@numba.njit(cache=True)
def _follow(level, attack, release):
    out = np.empty_like(level)
    now = 0.0
    for n in range(len(level)):
        k = attack if level[n] > now else release
        now += (level[n] - now) * k
        out[n] = now
    return out


def compress(x, threshold=-18.0, ratio=2.5, attack=0.012, release=0.16, make_up=0.0, knee=6.0, key=None):
    level = np.sqrt((sosfilt(butter(1, 90, "high", fs=SR, output="sos"), x if key is None else key, axis=0) ** 2).mean(1))
    env = _follow(level, 1 - np.exp(-1 / (attack * SR)), 1 - np.exp(-1 / (release * SR)))
    over = 20 * np.log10(env + 1e-9) - threshold
    down = np.where(over <= -knee / 2, 0, np.where(over >= knee / 2, over, (over + knee / 2) ** 2 / (2 * knee))) * (1 / ratio - 1)
    return x * (10 ** ((down + make_up) / 20))[:, None]


@numba.njit(cache=True)
def _ahead(need, window):
    """The least gain in the next `window` samples, for each."""
    n = len(need)
    out = np.empty(n)
    queue = np.empty(n, np.int64)
    head = tail = 0
    for k in range(n + window):
        if k < n:
            while tail > head and need[queue[tail - 1]] >= need[k]:
                tail -= 1
            queue[tail] = k
            tail += 1
        at = k - window
        if at >= 0:
            while queue[head] < at:
                head += 1
            out[at] = need[queue[head]]
    return out


def limit(x, ceiling=-1.0, ahead=0.004, release=0.09):
    """Nothing above `ceiling`, measured between the samples too; it turns down before the peak comes."""
    fine = np.abs(soxr.resample(x, SR, SR * 4)).max(1)
    peak = fine[: len(fine) // 4 * 4].reshape(-1, 4).max(1)
    peak = np.maximum(np.pad(peak, (0, max(0, len(x) - len(peak))))[: len(x)], np.abs(x).max(1))
    top = db(ceiling)
    need = np.minimum(1.0, top / np.maximum(peak, 1e-9))
    window = int(ahead * SR)
    least = _ahead(need, window)
    back = 1 - np.exp(-1 / (release * SR))
    gain = 1 - _follow(1 - least, 1.0, back)
    gain = np.minimum(gain, least)
    smooth = np.hanning(window + 2)[1:-1]
    gain = fftconvolve(np.pad(gain, (window // 2, window - window // 2 - 1), mode="edge"), smooth / smooth.sum(), "valid")
    out = x * gain[: len(x), None]
    return np.clip(out, -top, top)


def loudness(x):
    import pyloudnorm

    return pyloudnorm.Meter(SR).integrated_loudness(x)
