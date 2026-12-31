// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// node tools/encode.cjs /path/to/frames /path/to/Formicarium.mp4
// Use the exact frame cadence of film.cjs. The small copy belongs in the
// web build. Leave the larger movie with the exhibition photographs.
const { execFileSync } = require('node:child_process')
const { statSync, mkdirSync, readFileSync } = require('node:fs')
const { resolve, join, dirname } = require('node:path')
const assert = require('node:assert/strict')
const folder = resolve(process.argv[2] || 'dist/frames')
const master = resolve(process.argv[3] || 'dist/Formicarium.mp4')
const fallback = resolve(__dirname, '../public/recording.mp4')
const notice = readFileSync(resolve(__dirname, '../SOURCE_NOTICE.md'), 'utf8')
assert.notEqual(master, fallback)
for (let i = 0; i < 1800; i++) {
  const jpg = join(folder, String(i).padStart(4, '0') + '.jpg')
  assert(statSync(jpg).size > 4096, 'Incomplete frame ' + jpg)
}
function encode(input, output, width, height, quality) {
  mkdirSync(dirname(output), { recursive: true })
  const resize = 'scale=' + width + ':' + height + ':flags=lanczos:out_color_matrix=bt709:out_range=tv'
  const options = [
    '-v',
    'error',
    '-xerror',
    '-nostdin',
    ...input,
    '-frames:v',
    '1800',
    '-vf',
    resize,
    '-an',
    '-c:v',
    'libx264',
    '-threads',
    process.env.THREADS || '4',
    ...quality,
    '-pix_fmt',
    'yuv420p',
    '-colorspace',
    'bt709',
    '-color_trc',
    'bt709',
    '-color_primaries',
    'bt709',
    '-metadata',
    'title=Formicarium · 아크릴 너머의 개미굴',
    '-metadata',
    'artist=AIB Inc.',
    '-metadata',
    'comment=' + notice,
    '-movflags',
    '+faststart',
    '-y',
    output,
  ]
  execFileSync('ffmpeg', options, { stdio: 'inherit' })
  const meta = JSON.parse(
    execFileSync('ffprobe', ['-v', 'error', '-show_streams', '-of', 'json', output], { encoding: 'utf8' }),
  )
  assert.equal(meta.streams.length, 1)
  const video = meta.streams[0]
  assert.equal(video.codec_name, 'h264')
  assert.equal(video.width, width)
  assert.equal(video.height, height)
  assert.equal(video.pix_fmt, 'yuv420p')
  assert.equal(video.avg_frame_rate, '60/1')
  assert.equal(Number(video.duration), 30)
  assert.equal(Number(video.nb_frames), 1800)
  console.log(output, width + '×' + height, (statSync(output).size / 1048576).toFixed(2) + ' MiB')
}
encode(['-framerate', '60', '-start_number', '0', '-i', join(folder, '%04d.jpg')], master, 1200, 800, [
  '-preset',
  'medium',
  '-crf',
  '18',
])
encode(['-i', master], fallback, 720, 480, [
  '-preset',
  'slow',
  '-crf',
  '22',
  '-maxrate',
  '1080k',
  '-bufsize',
  '1440k',
])
