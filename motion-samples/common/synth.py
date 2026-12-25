"""A small NumPy instrument box. Every sound in these films is computed here, no recordings."""

import numpy as np
from scipy import signal

SR = 48000
TAU = 2 * np.pi


def hz(note):
    """'A4' or 'C#5' to hertz."""
    names = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}
    step = names[note[0]] + note.count("#") - note.count("b")
    return 440.0 * 2 ** ((step - 9) / 12 + int(note[-1]) - 4)


def time(seconds):
    return np.arange(int(seconds * SR)) / SR


def noise(seconds, seed=0):
    return np.random.default_rng(seed).standard_normal(int(seconds * SR))


def fade(x, attack=0.002, release=0.01):
    a, b = max(1, int(attack * SR)), max(1, int(release * SR))
    x = x.copy()
    x[:a] *= np.sin(np.linspace(0, np.pi / 2, len(x[:a]))) ** 2
    x[-b:] *= np.cos(np.linspace(0, np.pi / 2, len(x[-b:]))) ** 2
    return x


def band(x, low=None, high=None, order=2):
    if low and high:
        sos = signal.butter(order, (low, high), "bandpass", fs=SR, output="sos")
    elif low:
        sos = signal.butter(order, low, "highpass", fs=SR, output="sos")
    else:
        sos = signal.butter(order, high, "lowpass", fs=SR, output="sos")
    return signal.sosfilt(sos, x)


def paint(seconds, center, width, level, seed=0):
    """Noise whose spectrum follows curves. center(t) in Hz, width in octaves, level(t) as gain; t in 0..1."""
    x = noise(seconds + 0.1, seed)
    f, t, z = signal.stft(x, SR, nperseg=2048, noverlap=1536)
    p = np.clip(t / seconds, 0, 1)
    c = center(p)
    octaves = np.log2(np.maximum(f, 20)[:, None] / c[None])
    z = z * np.exp(-0.5 * (octaves / width) ** 2) / np.sqrt(np.maximum(c, 60) * width / 1500)[None]
    y = signal.istft(z, SR, nperseg=2048, noverlap=1536)[1][: int(seconds * SR)]
    return y * level(np.linspace(0, 1, len(y))) * 6


# Pitched -------------------------------------------------------------------------------------------

def marimba(note, seconds=0.9, hard=1.0):
    f, t = hz(note), time(seconds)
    y = np.sin(TAU * f * t) * np.exp(-t * (5 + f / 260))
    y += 0.34 * hard * np.sin(TAU * f * 3.93 * t) * np.exp(-t * 26)
    y += 0.16 * hard * np.sin(TAU * f * 9.6 * t) * np.exp(-t * 60)
    y += 0.22 * hard * band(noise(seconds, 3), 900, 3200) * np.exp(-t * 170)
    return fade(y, 0.0008, 0.05)


def piano(note, seconds=2.4, touch=0.6, seed=1):
    f, t = hz(note), time(seconds)
    y = np.zeros_like(t)
    stiff = 0.00035 * (f / 220) ** 0.8
    for detune in (-0.0004, 0.0003):
        for n in range(1, 16):
            fn = f * n * np.sqrt(1 + stiff * n * n) * (1 + detune)
            if fn > 14000:
                break
            gain = np.exp(-n * (0.62 - 0.36 * touch)) * (1 - 0.55 * (n % 7 == 0))
            decay = 0.75 + 0.55 * n + f / 520
            y += gain * np.sin(TAU * fn * t + n * 1.3) * (0.72 * np.exp(-t * decay * 1.8) + 0.28 * np.exp(-t * decay * 0.42))
    y += 0.10 * touch * band(noise(seconds, seed), 160, 1900) * np.exp(-t * 75)
    return fade(y, 0.0015, 0.25)


def strings(note, seconds, attack=0.28, release=0.35, bright=0.55, vibrato=0.35, voices=5, seed=2):
    f, t = hz(note), time(seconds)
    rng = np.random.default_rng(seed)
    y = np.zeros_like(t)
    swell = np.clip(t / 0.5, 0, 1)
    for _ in range(voices):
        rate, depth = rng.uniform(5.1, 6.1), vibrato * rng.uniform(0.6, 1.2)
        cents = rng.normal(0, 4) + depth * 22 * swell * np.sin(TAU * rate * t + rng.uniform(0, 6))
        phase = TAU * np.cumsum(f * 2 ** (cents / 1200)) / SR + rng.uniform(0, 6)
        for n in range(1, 22):
            if f * n > 9000:
                break
            y += np.sin(n * phase) / n ** (1.75 - bright)
    return fade(y / voices, attack, release)


def brass(note, seconds, blast=1.0, voices=3, seed=4):
    """Upper partials open after the attack and close with the breath."""
    f, t = hz(note), time(seconds)
    rng = np.random.default_rng(seed)
    y = np.zeros_like(t)
    breath = np.clip(t / 0.045, 0, 1) * (0.72 + 0.28 * np.exp(-t * 7))
    breath *= np.clip((seconds - t) / 0.09, 0, 1)
    for _ in range(voices):
        cents = rng.normal(0, 5) - 40 * np.exp(-t * 60)
        phase = TAU * np.cumsum(f * 2 ** (cents / 1200)) / SR + rng.uniform(0, 6)
        for n in range(1, 26):
            if f * n > 10500:
                break
            open_at = 250 + 5200 * blast * breath ** 2.2
            y += np.sin(n * phase) * breath / n ** 0.55 / np.sqrt(1 + (f * n / open_at) ** 6)
    return fade(y / voices, 0.004, 0.03)


def stab(notes, seconds=0.35, bite=3.0):
    """Dry FM chord."""
    t = time(seconds)
    y = np.zeros_like(t)
    for note in notes:
        f = hz(note)
        y += np.sin(TAU * f * t + bite * np.exp(-t * 22) * np.sin(TAU * f * 2.003 * t))
    return fade(y * np.exp(-t * 11) / len(notes), 0.001, 0.03)


def saw_bass(note, seconds, cutoff=520, sharp=9):
    f, t = hz(note), time(seconds)
    y = np.zeros_like(t)
    for n in range(1, 40):
        if f * n > 6000:
            break
        lid = cutoff * (0.35 + 2.4 * np.exp(-t * sharp))
        y += np.sin(TAU * f * n * t) / n / np.sqrt(1 + (f * n / lid) ** 5)
    return fade(y, 0.002, 0.02)


def bell(note, seconds=2.2, shine=1.0):
    f, t = hz(note), time(seconds)
    y = np.zeros_like(t)
    for ratio, gain, decay in ((1, 1, 2.0), (2.0, 0.55 * shine, 3.2), (3.01, 0.32 * shine, 5), (4.17, 0.18 * shine, 7), (6.8, 0.08 * shine, 12)):
        y += gain * np.sin(TAU * f * ratio * t) * np.exp(-t * decay)
    return fade(y, 0.001, 0.2)


# Hits ----------------------------------------------------------------------------------------------

def kick(seconds=0.34, low=46, start=170, click=0.35, drop=34):
    t = time(seconds)
    pitch = low + (start - low) * np.exp(-t * drop)
    y = np.sin(TAU * np.cumsum(pitch) / SR) * np.exp(-t * 9)
    y += click * band(noise(seconds, 5), 2000, 9000) * np.exp(-t * 420)
    return fade(y, 0.0005, 0.03)


def boom(seconds=1.6, low=33, start=88, dirt=0.35, seed=6):
    t = time(seconds)
    pitch = low + (start - low) * np.exp(-t * 9)
    y = np.sin(TAU * np.cumsum(pitch) / SR) * np.exp(-t * 2.6)
    y += dirt * band(noise(seconds, seed), 50, 420) * np.exp(-t * 8)
    y += dirt * 0.5 * band(noise(seconds, seed + 1), 800, 6000) * np.exp(-t * 34)
    return np.tanh(fade(y, 0.0008, 0.3) * 1.6)


def clap(seconds=0.3, seed=8):
    t = time(seconds)
    shape = sum(np.where(t >= d, np.exp(-(t - d) * 190), 0) for d in (0, 0.011, 0.021)) * 0.6
    shape = shape + np.where(t >= 0.028, np.exp(-(t - 0.028) * 26), 0)
    return fade(band(noise(seconds, seed), 850, 4200) * shape, 0.0005, 0.03)


def hat(seconds=0.05, seed=9, low=7500):
    t = time(seconds)
    return fade(band(noise(seconds, seed), low, order=4) * np.exp(-t * 95), 0.0004, 0.01)


def tick(freq=2400, seconds=0.03, seed=10):
    t = time(seconds)
    return fade((np.sin(TAU * freq * t) + 0.5 * band(noise(seconds, seed), 3000)) * np.exp(-t * 210), 0.0003, 0.005)


def boing(low, high, seconds=0.36):
    """A rubber ball: the pitch dips on contact and springs up."""
    t = time(seconds)
    bend = low + (high - low) * (1 - np.exp(-t * 11)) + low * 0.10 * np.exp(-t * 9) * np.sin(TAU * 13 * t)
    phase = TAU * np.cumsum(bend) / SR
    return fade((np.sin(phase) + 0.25 * np.sin(2 * phase)) * np.exp(-t * 8.5), 0.002, 0.05)


# Space ---------------------------------------------------------------------------------------------

def room(seconds, dark=5000, seed=20, early=0.012):
    """Stereo impulse response: decaying noise whose highs die first."""
    n = int(seconds * 1.4 * SR)
    t = np.arange(n) / SR
    out = []
    for side in range(2):
        x = noise(n / SR, seed + side)[:n]
        wet = band(x, 180, dark) * np.exp(-6.9 * t / seconds) + 0.7 * band(x, 180, dark * 0.35) * np.exp(-5.6 * t / seconds)
        wet[: int(early * SR)] = 0
        out.append(wet / np.sqrt(np.sum(wet ** 2)))
    return np.stack(out, 1)


class Desk:
    """Stereo bus with named reverb sends. Times are in frames of the picture."""

    def __init__(self, frames, fps, spaces, tail=2.0):
        self.fps, self.length = fps, round(frames / fps * SR)
        self.size = self.length + int(tail * SR)
        self.dry = np.zeros((self.size, 2))
        self.spaces = spaces
        self.curve = None  # [(frame, gain dB)] applied to the finished mix
        self.sends = {name: np.zeros((self.size, 2)) for name in spaces}

    def play(self, x, frame, gain=0.0, pan=0.0, **sends):
        """Place a sound. gain and sends in dB; pan from -1 to 1, or a pair to travel."""
        start = round(frame / self.fps * SR)
        if start < 0:
            x, start = x[-start:], 0
        x = x[: max(0, self.size - start)]
        pans = np.linspace(pan[0], pan[1], len(x)) if isinstance(pan, tuple) else np.full(len(x), pan)
        angle = (pans + 1) * np.pi / 4
        y = np.stack((np.cos(angle), np.sin(angle)), 1) * x[:, None] * 10 ** (gain / 20) * 1.414
        self.dry[start:start + len(x)] += y
        for name, level in sends.items():
            self.sends[name][start:start + len(x)] += y * 10 ** (level / 20)

    def mix(self, extra=0.0):
        out = self.dry.copy()
        for name, impulse in self.spaces.items():
            send = self.sends[name]
            if send.any():
                for side in range(2):
                    out[:, side] += signal.fftconvolve(send[:, side], impulse[:, side])[: self.size]
        if self.curve:
            frames, gains = zip(*self.curve)
            out *= 10 ** (np.interp(np.arange(self.size) / SR * self.fps, frames, gains) / 20)[:, None]
        return out[: self.length + int(extra * SR)]


def loudness(x):
    """Integrated loudness of one block, BS.1770 weighting without gates."""
    b1, a1 = [1.53512485958697, -2.69169618940638, 1.19839281085285], [1, -1.69065929318241, 0.73248077421585]
    b2, a2 = [1, -2, 1], [1, -1.99004745483398, 0.99007225036621]
    y = signal.lfilter(b2, a2, signal.lfilter(b1, a1, x, axis=0), axis=0)
    return -0.691 + 10 * np.log10(np.sum(np.mean(y ** 2, axis=0)) + 1e-12)


def master(x, target=-15.0, knee=0.62, ceiling=0.90, end=0.15):
    """Bring one program to a loudness, round its peaks and close the last moments."""
    x = x * 10 ** ((target - loudness(x)) / 20)
    size = np.abs(x)
    x = np.where(size > knee, np.sign(x) * (knee + (ceiling - knee) * np.tanh((size - knee) / (ceiling - knee))), x)
    n = int(end * SR)
    if n:
        x[-n:] *= (np.cos(np.linspace(0, np.pi / 2, n)) ** 2)[:, None]
    return x


def add(*sounds):
    """Sum sounds of different lengths from a common start."""
    y = np.zeros(max(len(x) for x in sounds))
    for x in sounds:
        y[: len(x)] += x
    return y


def pluck(note, seconds=1.6, bright=0.5, seed=0):
    """Karplus-Strong string, tuned with a fractional delay."""
    f0 = hz(note)
    n = int(seconds * SR)
    size = SR / f0 - 0.5
    whole = int(size)
    part = size - whole
    rng = np.random.default_rng(seed)
    x = np.zeros(n + whole + 2)
    burst = rng.uniform(-1, 1, whole + 2)
    burst = np.convolve(burst, np.ones(3) / 3, "same") * (1 - bright) + burst * bright
    x[: whole + 2] = burst
    loss = 0.996 if f0 < 300 else 0.993
    # Whole periods at a time: each depends only on the one before it.
    k = whole + 2
    while k < len(x):
        m = min(whole - 1, len(x) - k)
        i = np.arange(k, k + m)
        near = (1 - part) * x[i - whole] + part * x[i - whole - 1]
        last = (1 - part) * x[i - whole - 1] + part * x[np.maximum(i - whole - 2, 0)]
        x[k: k + m] = loss * 0.5 * (near + last)
        k += m
    y = x[whole + 2:][:n]
    return fade(y / (np.abs(y[:4000]).max() + 1e-9), 0.0008, 0.08)
