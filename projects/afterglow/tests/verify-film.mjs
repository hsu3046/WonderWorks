// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Optional local check for a render. Website builds require neither FFmpeg nor Metal.
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {duration, fps} from '../src/time.ts';

for (const path of process.argv.length > 2 ? process.argv.slice(2) : ['out/afterglow.mp4']) {
  const probe = JSON.parse(execFileSync('ffprobe', [
    '-v', 'error', '-show_streams', '-of', 'json', path,
  ], {encoding:'utf8'}));
  assert.equal(probe.streams.length, 1);
  const [video] = probe.streams;
  assert.equal(video.codec_name, 'h264');
  assert.equal(video.pix_fmt, 'yuv420p');
  assert.ok([[1920,804],[3840,1608]].some(([w,h]) => w === video.width && h === video.height));
  assert.equal(video.avg_frame_rate, fps + '/1');
  assert.equal(video.r_frame_rate, fps + '/1');
  assert.equal(Number(video.duration), duration);
  const size = 160 * 67;
  const pixels = execFileSync('ffmpeg', [
    '-v', 'error', '-xerror', '-i', path, '-vf', 'scale=160:67', '-pix_fmt', 'gray',
    '-fps_mode', 'passthrough', '-f', 'rawvideo', '-',
  ], {maxBuffer: 2 * size * duration * fps});
  assert.equal(pixels.length, size * fps * duration);
  let minimum = Infinity, maximum = 0, largestChange = 0, smallestChange = Infinity;
  for (let i = 0; i < pixels.length; i += size) {
    let sum = 0, change = 0;
    for (let j = i; j < i + size; j++) {
      sum += pixels[j];
      if (i) change += Math.abs(pixels[j] - pixels[j - size]);
    }
    assert.ok(sum > 5 * size && sum < 250 * size, 'Blank frame at ' + i / size);
    minimum = Math.min(minimum, sum / size);
    maximum = Math.max(maximum, sum / size);
    if (i) {
      assert.ok(change > 0, 'Repeated frame at ' + i / size);
      largestChange = Math.max(largestChange, change / size);
      smallestChange = Math.min(smallestChange, change / size);
    }
  }
  console.log(path, video.width, video.height, pixels.length / size, 'frames',
    {minimum, maximum, smallestChange, largestChange});
}
