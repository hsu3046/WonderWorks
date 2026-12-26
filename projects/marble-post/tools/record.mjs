// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Render the same physical path as the interactive lens, including its exposure
// and focus. Step the projector with the frame number so no frames are dropped.
import { withChrome } from './browser.mjs';
import { filmLength, simulationTime } from '../src/clock.ts';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { access } from 'node:fs/promises';
import assert from 'node:assert/strict';

const uhd = process.argv.includes('--uhd');
const film = uhd || process.argv.includes('--film');
const fps = film ? 60 : 30,
  seconds = film ? filmLength : 30;
const width = uhd ? 3840 : film ? 2560 : 1200,
  height = uhd ? 2160 : film ? 1440 : 800;
const frames = fps * seconds,
  limit = Number(process.env.PROOF_FRAMES ?? frames);
assert.ok(limit <= frames && limit > 0);
await withChrome(async tab => {
  const { page, open, dir } = await tab({ width, height });
  const audio = dir + '/mix.f32';
  const name = (limit === frames ? '' : 'test-') + (uhd ? 'AIB-Post-4K' : film ? 'AIB-Post' : 'preview');
  const destination = dir + '/' + name + '.mp4';
  if (film) await access(audio);
  await open('?proof=1');
  const metrics = await page.evaluate(() => {
    const canvas = document.querySelector('canvas');
    return [
      canvas.width,
      canvas.height,
      document.getElementById('interface').hidden,
      !!window.audit?.engine,
      typeof window.show,
    ];
  });
  assert.deepEqual(metrics, [width, height, true, true, 'function']);
  const args = [
    '-hide_banner',
    '-loglevel',
    'error',
    '-y',
    '-f',
    'image2pipe',
    '-framerate',
    String(fps),
    '-vcodec',
    'mjpeg',
    '-i',
    'pipe:0',
    ...(film
      ? [
          '-f',
          'f32le',
          '-ar',
          '48000',
          '-ac',
          '2',
          '-i',
          audio,
          '-af',
          'loudnorm=I=-18:TP=-2:LRA=10,aresample=48000',
          '-c:a',
          'aac',
          '-b:a',
          '192k',
          '-t',
          String(limit / fps),
        ]
      : ['-an']),
    '-vf',
    'scale=' +
      [uhd ? 3840 : film ? 1920 : 1200, uhd ? 2160 : film ? 1080 : 800].join(':') +
      ':in_range=pc:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709:flags=lanczos,format=yuv420p',
    '-threads',
    '6',
    '-c:v',
    'libx264',
    '-preset',
    uhd ? 'fast' : film ? 'medium' : 'fast',
    '-crf',
    uhd ? '15' : film ? '16' : '21',
    ...(film ? [] : ['-maxrate', '2650k', '-bufsize', '4800k']),
    '-color_primaries',
    'bt709',
    '-color_trc',
    'bt709',
    '-colorspace',
    'bt709',
    '-g',
    String(fps * 2),
    '-movflags',
    '+faststart',
    '-metadata',
    'title=AIB POST',
    ...(film
      ? ['-metadata', 'comment=Original score, Marble Express • Generated for AIB POST via Higgsfield']
      : []),
    '-metadata',
    'copyright=© 2026 AIB Inc. (https://www.aib.vote)',
    destination,
  ];
  const proc = spawn('ffmpeg', args, { stdio: ['pipe', 'ignore', 'inherit'] });
  const done = once(proc, 'exit');
  let failed = false;
  proc.stdin.on('error', e => {
    console.error(e);
    failed = true;
  });
  const start = performance.now();
  try {
    for (let i = 0; i < limit; i++) {
      const t = simulationTime((filmLength * i) / frames);
      const encoded = await page.evaluate(t => {
        window.show(t);
        const canvas = document.querySelector('canvas');
        return canvas.toDataURL('image/jpeg', 0.985).split(',')[1];
      }, t);
      const frame = Buffer.from(encoded, 'base64');
      assert.ok(frame.length > 15000, 'Blank frame ' + i);
      assert.ok(!failed && proc.exitCode === null, 'Encoder stopped');
      if (!proc.stdin.write(frame)) await once(proc.stdin, 'drain');
      if (i === 0 || (i + 1) % (fps * 5) === 0)
        console.log(i + 1, 'of', limit, 'at', ((performance.now() - start) * 0.001).toFixed(1), 's');
    }
  } finally {
    proc.stdin.end();
  }
  const [code] = await done;
  assert.equal(code, 0);
  console.log(destination);
});
