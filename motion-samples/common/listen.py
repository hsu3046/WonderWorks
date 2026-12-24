"""See a mix: loudness curve, spectrogram and stereo balance with cut marks. python listen.py in.wav out.png [cut frames] [fps]"""

import sys

import cv2
import numpy as np
from scipy import signal
from scipy.io import wavfile

import synth as s

source, target = sys.argv[1:3]
cuts = [int(v) for v in sys.argv[3].split(",")] if len(sys.argv) > 3 else []
fps = int(sys.argv[4]) if len(sys.argv) > 4 else 60
rate, x = wavfile.read(source)
x = x.astype("f4")
width, seconds = 1800, len(x) / rate
f, t, z = signal.stft(x.mean(1), rate, nperseg=4096, noverlap=3072)
rows = np.geomspace(30, 16000, 420)
db = 20 * np.log10(np.abs(z) + 1e-7)
picture = np.stack([np.interp(rows, f, db[:, k]) for k in np.linspace(0, len(t) - 1, width).astype(int)], 1)[::-1]
image = cv2.applyColorMap((np.clip((picture + 90) / 72, 0, 1) * 255).astype("u1"), cv2.COLORMAP_MAGMA)
strip = np.zeros((200, width, 3), "u1")
edges = np.linspace(0, len(x), width + 1).astype(int)
for i in range(width):
    part = x[edges[i]:edges[i + 1]]
    for side, color in ((0, (255, 170, 60)), (1, (90, 200, 255))):
        h = int(np.abs(part[:, side]).max() * 95)
        a, b = (100 - h, 100) if side == 0 else (100, 100 + h)
        strip[a:b, i] = color
image = np.vstack((image, strip))
for c in cuts:
    k = int(c / fps / seconds * width)
    image[:, k:k + 2] = (255, 255, 255)
cv2.imwrite(target, image)
bounds = cuts + [round(seconds * fps)]
for a, b in zip(bounds, bounds[1:]):
    part = x[a * rate // fps:b * rate // fps]
    m, d = part.mean(1), (part[:, 0] - part[:, 1]) / 2
    print(f"{a:4d}-{b:<4d} {s.loudness(part):6.1f} LUFS  peak {np.abs(part).max():.2f}  side/mid {np.sqrt((d ** 2).mean() / (m ** 2).mean()):.2f}")
