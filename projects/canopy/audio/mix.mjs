// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Run from projects/canopy. Only the completed stereo mix ships with the scene.
import { execFileSync } from 'node:child_process';
import { duration, flight, random } from '../src/flight.ts';

const rate = 44100;
const length = rate * duration * 6;
const tau = Math.PI * 2;
const rng = random(8503);
const noise = () => 2 * rng() - 1;
const mix = new Float32Array(2 * length);

// Difference of two low passes. Air pressure, feather rustle and wind each
// occupy a different band, with a common envelope for the two wings.
function band(low, high) {
  const a = 1 - Math.exp((-tau * low) / rate);
  const b = 1 - Math.exp((-tau * high) / rate);
  let slow = 0,
    fast = 0;
  return () => {
    const x = noise();
    slow += a * (x - slow);
    fast += b * (x - fast);
    return fast - slow;
  };
}
function place(i, sample, pan) {
  const j = 2 * (i % length);
  mix[j] += sample * Math.sqrt(1 - pan);
  mix[j + 1] += sample * Math.sqrt(1 + pan);
}
for (const side of [-1, 1]) {
  const wind = band(80, 650),
    leaves = band(600, 4900);
  const air = band(50, 235),
    silk = band(220, 1550),
    tips = band(1450, 5600);
  let down = 0,
    up = 0,
    pan = 0;
  for (let i = 0; i < length; i++) {
    const t = i / rate;
    const breeze =
      0.72 + 0.19 * Math.sin((2 * tau * i) / length + side) + 0.09 * Math.cos((5 * tau * i) / length);
    place(i, breeze * (0.057 * wind() + 0.008 * leaves()), side * 0.78);
    if (i % 64 === 0) {
      // Sample the same motion as the shader, including wrist lag.
      const pose = flight(t);
      const speed = (flight(t - 0.115).stroke - flight(t - 0.085).stroke) / 0.18;
      const proximity = Math.pow(pose.span / 0.35, 2);
      down = proximity * Math.max(0, speed) ** 2;
      up = proximity * Math.max(0, -speed) ** 2;
      pan = (pose.x - 0.5) * 1.15 + side * 0.23;
    }
    const ruffle = 0.85 + 0.1 * Math.sin(197 * t + side) + 0.05 * Math.sin(93 * t);
    const flap =
      down * (0.44 * air() + 0.096 * silk()) +
      (down + 0.65 * up) * ruffle * 0.029 * tips() +
      up * 0.048 * silk();
    place(i, flap, pan);
  }
}

// Two distant songbirds answer one another between the louder passes.
function call(start, pan, level, notes) {
  for (const [delay, seconds, from, to, arc] of notes) {
    const offset = Math.round((start + delay) * rate);
    const wobble = 25 + rng() * 15;
    let phase = rng() * tau;
    for (let i = 0; i < seconds * rate; i++) {
      const t = i / rate,
        u = t / seconds;
      const hz = from + (to - from) * u + arc * Math.sin(Math.PI * u) + 37 * Math.sin(tau * wobble * t);
      phase += (tau * hz) / rate;
      const env = Math.sin(Math.PI * u) ** 1.45 * (1.17 - 0.53 * u);
      const sample = level * env * (Math.sin(phase) + 0.088 * Math.sin(2 * phase) + 0.025 * noise());
      place(offset + i, sample, pan);
    }
  }
}
const phrase = [
  [0, 0.16, 1950, 2720, 610],
  [0.189, 0.094, 3130, 2150, 190],
  [0.32, 0.18, 2210, 1870, 765],
];
const reply = [
  [0, 0.125, 2850, 3120, 660],
  [0.21, 0.11, 3130, 2360, 610],
  [0.35, 0.07, 2850, 2410, 520],
  [0.451, 0.07, 2750, 2170, 450],
];
for (let pass = 0; pass < 6; pass++) {
  const start = pass * duration;
  const side = pass % 2 ? -1 : 1;
  if (pass % 3 !== 1) call(start + 0.3 + rng() * 0.48, -side * 0.6, 0.041, phrase);
  if (pass % 2 === 0) call(start + 3 + rng(), side * 0.68, 0.017, reply.slice(0, 2));
  call(start + 5.76 + rng() * 0.55, side * 0.59, 0.037, reply);
  if (pass !== 3) call(start + 7.05 + rng() * 0.65, -side * 0.47, 0.03, phrase.slice(0, 2));
  if (pass % 2 === 0) call(start + 8.02, -side * 0.45, 0.024, phrase.slice(2));
  if (pass % 3 === 0) call(start + 11.28, side * 0.65, 0.015, reply.slice(1));
  call(start + 14.39 + rng() * 0.6, -side * 0.54, 0.034, phrase);
  if (pass % 3 !== 2) call(start + 16.05 + rng() * 0.55, side * 0.52, 0.028, reply);
}

// Short diffuse forest reflections, wrapped across the loop boundary.
const dry = mix.slice();
for (let j = 0; j < 43; j++) {
  const delay = 0.037 + j * 0.012 + 0.009 * rng();
  const gain = 0.143 * Math.exp(-delay * 6) * Math.sign(noise());
  const offset = 2 * Math.round(rate * delay);
  for (let i = 0; i < mix.length; i++) mix[(i + offset) % mix.length] += dry[i ^ j % 2] * gain;
}
const pcm = ['-f', 'f32le', '-ar', String(rate), '-ac', '2'];
const score = execFileSync('ffmpeg', ['-v', 'error', '-i', 'audio/forest.mp3', ...pcm, '-'], {
  maxBuffer: 64 * 1024 * 1024,
});
const music = new Float32Array(score.buffer, score.byteOffset, score.length / 4);
// Overlap the final two bars with the first two using equal-power fades.
// Sample 107.999... thus leads straight into sample 108 of the original score.
const overlap = rate * 2 * 6;
if (music.length < mix.length + overlap - rate * 0.1) throw new Error('Score is too short for the loop');
for (let i = 0; i < mix.length; i += 2) {
  const angle = (Math.min(1, i / overlap) * Math.PI) / 2;
  for (let channel = 0; channel < 2; channel++) {
    const j = i + channel;
    const tail = music[mix.length + j] ?? 0;
    mix[j] += 0.71 * (music[j] * Math.sin(angle) + tail * Math.cos(angle));
  }
}
const output = process.argv[2] ?? 'src/canopy.mp3';
execFileSync(
  'ffmpeg',
  [
    '-v',
    'error',
    '-y',
    ...pcm,
    '-i',
    '-',
    ...(output.endsWith('.mp3') ? ['-c:a', 'libmp3lame', '-b:a', '160k'] : []),
    output,
  ],
  { input: Buffer.from(mix.buffer) },
);
