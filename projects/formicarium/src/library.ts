// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {
  BufferGeometry,
  DataTexture,
  RedFormat,
  ClampToEdgeWrapping,
  Mesh,
  RepeatWrapping,
  Texture,
  TextureLoader,
} from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

declare global {
  interface Window {
    formicariumFiles?: Record<string, string>
  }
}
export const url = (path: string) => window.formicariumFiles?.[path] ?? './' + path

const earth = [
  'relief',
  'forest',
  'garden',
  'brown_mud_dry',
  'brown_mud_dry-n',
  'gravelly_sand',
  'gravelly_sand-n',
  'damp_sand',
  'damp_sand-n',
  'stone',
]
const specimens = [
  'support',
  'wheat',
  'fennel',
  'sunflower',
  'acorn',
  'common-housefly',
  'weevil',
  'dung-beetle',
  'ladybug',
  'common-housefly-n',
  'weevil-n',
  'dung-beetle-n',
  'ladybug-n',
  'fennel-n',
  'wheat-n',
  'root2',
  'root',
  'clover',
  'moss',
]

export class Library {
  readonly textures: Record<string, Texture> = {}
  readonly shapes: Record<string, BufferGeometry> = {}
  edge!: Float32Array
  pixels!: Uint8ClampedArray
  support!: Uint8ClampedArray
  offsets!: Record<string, [number, number]>
  rest!: [string, ...number[]][]

  async load(progress: (ratio: number) => void) {
    const loader = new TextureLoader(),
      glb = new GLTFLoader()
    const files = [...earth, ...specimens]
    const meshes = [
      'earth/rocks.glb',
      'specimens/antscan.glb',
      'specimens/harvest.glb',
      'specimens/outlines.glb',
    ]
    let count = 0
    const mark = () => progress(++count / (files.length + meshes.length + 4))
    await Promise.all([
      ...(['rest', 'offsets'] as const).map(async (id) => {
        const r = await fetch(url('specimens/' + id + '.json'))
        if (!r.ok) throw Error('Missing arrangement ' + id)
        this[id] = await r.json()
        mark()
      }),
      (async () => {
        const r = await fetch(url('specimens/ambient.bin'))
        if (!r.ok) throw Error('Missing ambient map')
        const data = new Uint8Array(await r.arrayBuffer())
        const ao = new DataTexture(data, 1024, data.length / 1024, RedFormat)
        ao.needsUpdate = true
        this.textures.ambient = ao
        mark()
      })(),
      ...files.map(async (name) => {
        const folder = earth.includes(name) ? 'earth' : 'specimens'
        const path = folder + '/' + name + (name === 'relief' || name === 'support' ? '.png' : '.webp')
        const t = await loader.loadAsync(url(path))
        t.name = name
        t.flipY = false
        t.wrapS = t.wrapT = name === 'relief' || name === 'support' ? ClampToEdgeWrapping : RepeatWrapping
        t.anisotropy = name === 'relief' || name === 'support' ? 1 : 4
        this.textures[name] = t
        if (name === 'relief' || name === 'support') {
          const img = t.image as HTMLImageElement
          const c = document.createElement('canvas')
          c.width = img.width
          c.height = img.height
          const context = c.getContext('2d')!
          context.drawImage(img, 0, 0)
          this[name === 'relief' ? 'pixels' : 'support'] = context.getImageData(0, 0, c.width, c.height).data
        }
        mark()
      }),
      ...meshes.map(async (path) => {
        const file = await glb.loadAsync(url(path))
        file.scene.updateMatrixWorld()
        file.scene.traverse((m) => {
          if (!(m instanceof Mesh)) return
          const geo = m.geometry as BufferGeometry
          geo.applyMatrix4(m.matrixWorld)
          geo.computeBoundingBox()
          if (path === 'earth/rocks.glb') {
            const { max, min } = geo.boundingBox!
            const s = 1 / Math.max(max.x - min.x, max.y - min.y, max.z - min.z)
            geo
              .center()
              .rotateX(Math.PI * 0.5)
              .scale(s, s, s)
            geo.computeBoundingBox()
          }
          this.shapes[m.name] = geo
          if (!Array.isArray(m.material)) m.material.dispose()
        })
        mark()
      }),
      (async () => {
        const r = await fetch(url('earth/edge.bin'))
        if (!r.ok) throw Error('The soil profile is missing.')
        this.edge = new Float32Array(await r.arrayBuffer())
        mark()
      })(),
    ])
    for (const name of specimens)
      if (this.textures[name + '-n']) this.textures[name].userData.normal = this.textures[name + '-n']
    if (!this.shapes['head-near'] || !this.shapes['wheat'] || !this.shapes['stone-a'])
      throw Error('The specimen library is incomplete.')
  }
  dispose() {
    for (const texture of Object.values(this.textures)) texture.dispose()
    for (const shape of Object.values(this.shapes)) shape.dispose()
  }
}
