// SPDX-License-Identifier: GPL-3.0-only
// Bake a bounded latitude-longitude strip of the HDR environment to a small
// GPU-ready sky texture. Colour is linear radiance compressed into log RGB.
import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { FloatType } from 'three'
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js'

const bytes = readFileSync(process.argv[2])
const env = new HDRLoader().setDataType(FloatType).parse(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset+bytes.byteLength))
const w = env.width / 2, h = env.height
const out = Buffer.alloc(w * h * 3)
const start = Math.round(env.width * (.613 - .25))
let peak = 0
for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
  for (let c = 0; c < 3; c++) {
    const v = env.data[4 * (j * env.width + start + i) + c]
    const t = 3 * (j * w + i) + c
    if (v>peak) {
      peak = v
      console.log(i/w, j/h, peak)
    }
    out[t] = Math.round(Math.min(255, Math.log2(1+v*95) * 25.5))
  }
}
const pack=spawnSync('magick',['-depth','8','-size',w+'x'+h,'rgb:-','-quality','93','public/stone/horizon.webp'],{input:out})
if (pack.status!==0) throw Error(pack.stderr || pack.error)
