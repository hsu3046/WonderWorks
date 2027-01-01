// SPDX-License-Identifier: GPL-3.0-only
import { asset } from './assets'
import { chalkPatterns } from './traces'
import { spiderSilk } from './silk'
import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, SRGBColorSpace, TextureLoader } from 'three'
import { fissures } from './weather'
import { ornament } from './ornament'
import { random } from './maze.ts'

function noiseMap() {
  const side = 512, pixels = new Uint8Array(side*side*4), roll = random(16)
  for (let c = 0; c < 3; c++) {
    const accum = new Float32Array(side*side)
    let gain = .56
    for (let n = 4 << c; n <= side; n *= 2) {
      const lattice = Float32Array.from({length:n*n}, () => roll()-.5)
      const cell = (x: number, y: number) => lattice[(y%n)*n + x%n]
      const mix = (a: number,b: number,t: number) => a + (b-a)*t*t*(3-2*t)
      for (let j = 0; j < side; j++) for (let i = 0; i < side; i++) {
        const x = i*n/side, y = j*n/side, xx = x|0, yy = y|0
        const low = mix(cell(xx,yy),cell(xx+1,yy),x-xx)
        const high = mix(cell(xx,yy+1),cell(xx+1,yy+1),x-xx)
        accum[j*side + i] += mix(low,high,y-yy)*gain
      }
      gain *= .57
    }
    for (let i = 0; i < accum.length; ++i) {
      pixels[4*i+c] = Math.min(255,Math.max(0,(.5 + accum[i]*1.17) * 255))
      pixels[4*i+3] = roll() * 255
    }
  }
  const tex = new DataTexture(pixels,side,side)
  tex.minFilter = LinearMipmapLinearFilter
  tex.magFilter = LinearFilter
  tex.wrapS = tex.wrapT = RepeatWrapping
  tex.generateMipmaps = tex.needsUpdate = true
  return tex
}

export async function loadMaps(progress: (value: number) => void) {
  const loader = new TextureLoader()
  let loaded = 0
  async function get(surface: string) {
    const [color,normal,properties] = await Promise.all(['.webp','-normal.jpg','-surface.jpg'].map(async ext => {
      const t = await loader.loadAsync(asset('stone/'+surface+ext))
      t.wrapS = t.wrapT = RepeatWrapping
      t.anisotropy = surface === 'floor' ? 2 : 1
      progress(++loaded / 9)
      return t
    }))
    color.colorSpace = SRGBColorSpace
    return {color,normal,properties}
  }
  const jobs = [get('floor'),get('wall'),get('rock')]
  const sky = loader.loadAsync(asset('stone/horizon.webp'))
  const growth = loader.loadAsync(asset('stone/lichen.webp'))
  const noise = noiseMap()
  const cracks = fissures()
  const [floor,wall,rock] = await Promise.all(jobs)
  const lichen = await growth
  lichen.wrapS=lichen.wrapT=RepeatWrapping
  lichen.colorSpace=SRGBColorSpace
  return {floor,wall,rock,noise,stamp:chalkPatterns(),silk:spiderSilk(),art:ornament(),cracks,lichen,sky:await sky}
}
export type Maps = Awaited<ReturnType<typeof loadMaps>>

// These textures are shared by consecutive mazes. Only the browser losing
// its context or leaving the game should release their GPU copies.
export function releaseMaps(maps:Maps) {
  const {floor,rock,wall,...individual}=maps
  for (const set of [floor,rock,wall,individual])
    for (const texture of Object.values(set)) texture.dispose()
}
