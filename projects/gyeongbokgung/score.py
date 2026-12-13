"""Music and location sound for the sixty-second film. See SOURCE_NOTICE.md."""
# SPDX-License-Identifier: GPL-3.0-only © 2026 AIB Inc.
from pathlib import Path
import subprocess
import sys
import wave

import numpy as np

RATE = 48000
N = RATE * 60
ASSETS = Path(__file__).resolve().parent / 'music'

# Seconds in the two independent performances followed by the cue on the vocal.
# Preserve the original order and attack of each strike. Only shorten its decay.
BELLS = [.20,2.37,4.52,6.63,9.93,10.67,12.21,12.95,16.12,18.36,20.57,
         23.86,24.59,26.07,26.77,28.24,28.96,32.14,34.33,36.51,38.65,
         42.02,44.23,47.61,49.81,53.21,55.32,57.38,59.39,63.08,63.76,
         65.19,65.89,67.34,68.02]
STONES = [.18,2.32,4.41,6.58,9.88,10.61,12.17,12.94,16.02,18.17,20.29,
          23.68,24.44,25.95,26.71,28.18,28.95,31.92,33.97,36.08,38.23,
          41.41,43.61,46.85,48.96,52.24,54.31,56.29,58.19,61.64,62.37,
          63.86,64.61,66.11,66.85]
CUES = [4.68,6.37,8.08,9.72,12.00,12.56,13.69,14.26,16.79,18.55,20.24,
        22.73,23.30,24.46,25.03,26.20,26.79,28.62,30.26,31.95,33.63,
        36.22,37.91,40.56,42.34,44.91,46.59,48.24,49.92,52.64,53.22,
        54.37,54.95,56.12,56.71]


def read(file):
    raw = subprocess.check_output(['ffmpeg','-v','error','-xerror','-i',file,
                                   '-ac','2','-ar',str(RATE),'-f','f32le','-'])
    return np.frombuffer(raw, '<f4').reshape(-1, 2)


def envelope(points):
    x, y = zip(*points)
    return np.interp(np.arange(N) / RATE, x, y).astype('f')[:, None]


def place(bus, sound, start, fade):
    i = round(start * RATE)
    part = sound[:N-i].copy()
    # Use a short lead-in before the transient and a smooth tail between hits.
    for span, seconds in [(part, .025), (part[::-1], fade)]:
        count = min(len(span), round(seconds * RATE))
        span[:count] *= np.sin(np.linspace(0, np.pi/2, count))[:, None]**2
    bus[i:i+len(part)] += part


def chimes(bus, stem, times, balance, lag):
    sound = read(ASSETS / (stem + '.flac'))
    end = len(sound) / RATE
    for j, (hit, next_hit, cue) in enumerate(zip(times, times[1:] + [end], CUES, strict=True)):
        clip = sound[round((hit-.055)*RATE):round((next_hit-.055)*RATE)]
        early = clip[:RATE//4]
        # Keep the players' accents while softening the brightest attacks.
        level = np.sqrt(np.mean(early**2))
        gain = (.067 / max(.01, level))**.55
        place(bus, clip * balance * gain, cue-.055+lag, .22 if j < 34 else .65)


def reflections(bus):
    # Independent early reflections and a diffuse tail between the wooden columns.
    mono = bus.mean(axis=1)
    size = 1 << (N + 2*RATE - 1).bit_length()
    spectrum = np.fft.rfft(mono, size)
    rng = np.random.default_rng(1889)
    t = np.arange(RATE*2)/RATE
    for channel, taps in enumerate([(.031,.054,.099),(.043,.067,.087)]):
        tail = rng.standard_normal(len(t))*np.exp(-4.2*t)*np.clip((t-.044)/.07,0,1)
        tail *= .26 / np.linalg.norm(tail)
        for delay, gain in zip(taps, [.16,-.09,.07]):
            tail[round(delay*RATE)] += gain
        response = np.fft.rfft(tail, size)
        response /= 1 + (np.fft.rfftfreq(size, 1/RATE)/3900)**2
        wet=np.fft.irfft(spectrum * response, size)
        bus[:,channel] += wet[:N]
        bus[:2*RATE,channel] += wet[N:N+2*RATE]


def mix(root):
    room = read(root / 'Courtyard.wav').copy()
    if len(room) != N:
        raise ValueError('The ambience must be exactly 60 seconds.')
    music = np.zeros_like(room)
    voice = read(ASSETS / 'voice.flac')
    place(music, voice, 0, .19)
    music *= envelope([(0,1.72),(9,1.72),(16,1.34),(25,1.32),(34,1.54),
                       (40,1.18),(49,1.04),(52,1.18),(54,1.95),(58,1.95)])
    chimes(music, 'bells', BELLS, [.69,.46], -.016)
    chimes(music, 'stones', STONES, [.32,.52], .015)
    drum = read(ASSETS / 'drum.flac')
    for cue, gain in [(.62,.59),(4.68,.69),(16.79,.53),(28.62,.65),(40.56,.52),(52.64,.47)]:
        place(music, drum*gain, cue-.19, .32)
    reflections(music)
    music *= envelope([(0,1),(20,1),(25,1.05),(35,1.05),(38,.89),
                       (51,.89),(55,1),(60,1)])
    # Leave the approach and water audible. Reduce the three synthetic resonances.
    room *= envelope([(0,.40),(4,.40),(7,.48),(22,.48),(25,.73),(29,.72),
                      (30,.4),(35,.49),(38,.57),(48,.57),(50,.34),(54,.49),(58,.5),(60,.40)])
    result = (room + music) * 1.4
    peak = np.max(np.abs(result))
    print('Peak before export', round(20*np.log10(peak),2), 'dBFS')
    if not np.isfinite(peak) or peak <= 0:
        raise ValueError('Invalid mix')
    result *= min(1., .77/peak)
    with (root/'Soundtrack.wav').open('xb') as output, wave.open(output, 'wb') as f:
        f.setparams((2,2,RATE,N,'NONE','not compressed'))
        f.writeframes(np.rint(result*32767).astype('<i2').tobytes())


if __name__ == '__main__':
    mix(Path(sys.argv[1]))
