// MIT · SamG-Coder and contributors · ProcThreeTree v2.12.1
// Batch and random from src/grow.js and src/rules.js. See README.md.
import * as T from 'three'
import { growFlowers } from './flowers.js'
import { cover } from './catalog.js'

function random(seed) {
  return () => {
    let t = (seed = (seed + 0x6d2b79f5) | 0)
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

class Batch {
  count = 0
  triangles = 0
  constructor(capacity) {
    this.capacity = capacity
    this.pos = new Float32Array(capacity * 3)
    this.nor = new Float32Array(capacity * 3)
    this.tint = new Float32Array(capacity * 3)
    this.uv = new Float32Array(capacity * 2)
    this.idx = new Uint32Array(capacity * 6)
  }
  reserve(capacity) {
    if (capacity > this.capacity) {
      for (const key of ['pos', 'nor', 'tint', 'uv', 'idx']) {
        const old = this[key]
        this[key] = new old.constructor((old.length / this.capacity) * capacity)
        this[key].set(old)
      }
      this.capacity = capacity
    }
  }
  vertex(p, n, u, v, c) {
    if (this.count === this.capacity) this.reserve(this.capacity * 2)
    const i = this.count++
    p.toArray(this.pos, i * 3)
    n.toArray(this.nor, i * 3)
    c.toArray(this.tint, i * 3)
    this.uv[i * 2] = u
    this.uv[i * 2 + 1] = v
  }
  quad(a, b, c, d) {
    let i = this.triangles * 3
    this.idx[i++] = a
    this.idx[i++] = b
    this.idx[i++] = c
    this.idx[i++] = a
    this.idx[i++] = c
    this.idx[i] = d
    this.triangles += 2
  }
  geometry() {
    const g = new T.BufferGeometry()
    for (const [key, arr, n] of [
      ['position', this.pos, 3],
      ['normal', this.nor, 3],
      ['color', this.tint, 3],
      ['uv', this.uv, 2],
    ]) {
      g.setAttribute(key, new T.BufferAttribute(arr.slice(0, this.count * n), n))
    }
    const sub = this.idx.subarray(0, this.triangles * 3)
    g.setIndex(new T.BufferAttribute(this.count < 65535 ? Uint16Array.from(sub) : sub.slice(), 1))
    if (this.triangles) g.computeBoundingSphere()
    return g
  }
}

export const species = Object.keys(cover)
export function createFlowerGeometry(name, options = {}) {
  if (!Object.hasOwn(cover, name)) throw new RangeError('Unknown flower: ' + name)
  const preset = cover[name]
  const {
    seed = preset.seed ?? 42, density = 1, variant = 'natural',
    height = preset.height, spread = preset.spread, lean = 0, variation = 0.58,
    leaf = preset.leaf, tips = preset.tips,
  } = options
  if (![seed, density, height, spread, lean, variation].every(Number.isFinite)
      || density <= 0 || density > 3 || height <= 0 || spread < 0)
    throw new RangeError('Invalid flower dimensions or density')
  const recipe = { species: name, density, variant, height, spread, lean, variation, leaf, tips }
  const { foliage, leaves } = growFlowers(recipe, new Batch(8192), random(seed))
  foliage.name = name
  foliage.userData.stems = leaves
  foliage.userData.seed = seed
  return foliage
}

// Authoring helper for the three upright cut flowers in Bloom Studio.
import { blossom } from './flowers.js'
import { surfaces } from './surfaces.js'
import { wildflowerProfile } from './wildflowers.js'
export function cutFlowerHead(species, seed = 42) {
  const s = cover[species]
  const batch = new Batch(4096)
  const p = { species, height: 1 }
  const plant = { s, form: s.form, p, leaf: new T.Color(s.leaf), core: new T.Color(s.core),
    rng: random(seed), wild: wildflowerProfile(species) }
  blossom(surfaces(batch, p), new T.Vector3(), new T.Vector3(0,1,0), .32, new T.Color(s.tips), plant)
  const g = batch.geometry()
  g.computeVertexNormals()
  return g
}
