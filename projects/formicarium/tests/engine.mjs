// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { rolldown } from 'rolldown'
const require = createRequire(import.meta.url)
const sharp = require('sharp')
const job = await rolldown({ input: 'tests/core.ts', platform: 'node' })
const { output } = await job.generate({ format: 'es' })
const game = await import('data:text/javascript;base64,' + Buffer.from(output[0].code).toString('base64'))
await job.close()
const bytes = readFileSync('public/earth/edge.bin')
const edge = new Float32Array(bytes.buffer, bytes.byteOffset, bytes.length / 4)
const rgba = (path) => sharp(path).ensureAlpha().raw().toBuffer()
const pixels = await rgba('public/earth/relief.png')
const support = await rgba('public/specimens/support.png')
export const terrain = new game.Terrain({ pixels, edge, support })
export default game
