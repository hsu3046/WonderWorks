// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Recut the original instrumental in the sound archive. No network needed.
// Reprise four bars with bass as the cart takes off. Both joins are just
// before a downbeat so the short wooden attacks survive the crossfades.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { readTracks } from '../src/track.ts';
import { filmTime, filmLength } from '../src/clock.ts';
import { letterPeak } from '../src/soundtrack.ts';

const input = process.argv[2];
if (!input) throw new Error('Pass the path to the original Marble Express MP3');
const bytes = readFileSync(new URL('../public/motion.bin', import.meta.url));
const tracks = readTracks(new Float32Array(bytes.buffer, bytes.byteOffset, bytes.byteLength / 4));
const arrival = filmTime(letterPeak(tracks));
const rate = 44100;
const bar = n => Math.round((rate * 240 * n) / 176);
const x = Math.round(rate * 0.018);
const join = bar(32);
const reprise = bar(24) - bar(20);
const speed = Math.round((rate * 43.659 + reprise) / arrival);
const edit = [
  '[0:a]asplit=3[a][b][c]',
  `[a]atrim=end_sample=${join},asetpts=PTS-STARTPTS[intro]`,
  `[b]atrim=start_sample=${bar(20) - x}:end_sample=${bar(24)},asetpts=PTS-STARTPTS[train]`,
  `[c]atrim=start_sample=${join - x},asetpts=PTS-STARTPTS[tail]`,
  `[intro][train]acrossfade=ns=${x}[body]`,
  `[body][tail]acrossfade=ns=${x},asetrate=${speed},aresample=48000,highpass=f=38,` +
    `volume=-3dB,afade=t=out:st=45.14:d=0.46,apad,atrim=end_sample=${filmLength * 48000}[mix]`,
].join(';');
execFileSync(
  'ffmpeg',
  [
    '-nostdin',
    '-v',
    'error',
    '-y',
    '-i',
    input,
    '-filter_complex',
    edit,
    '-map',
    '[mix]',
    '-map_metadata',
    '-1',
    '-metadata',
    'title=Marble Express',
    '-metadata',
    'album=AIB POST',
    '-metadata',
    'comment=Original instrumental generated via Higgsfield for AIB POST',
    '-c:a',
    'libmp3lame',
    '-b:a',
    '192k',
    process.argv[3] || 'public/sound/express.mp3',
  ],
  { stdio: 'inherit' },
);
console.log({ speed, bpm: (176 * speed) / rate, arrival, reprise: join / speed });
