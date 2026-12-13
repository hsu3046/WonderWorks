import * as T from 'three'
import {
  paperTextures,
  paperLights,
  enableSoftShadows,
  PaperPost,
  PAPER_LIGHT,
} from '../vendor/paperkit-3d.js'
import { Studio } from './art.ts'
export function stage() {
  const renderer = new T.WebGLRenderer({ canvas: document.querySelector('canvas')!, antialias: false })
  renderer.localClippingEnabled = true
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.BasicShadowMap
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(28, 1, 0.4, 180)
  const studio = new Studio(paperTextures(renderer, { unitsPerTile: 4, color: '#faf7f0', mottle: 0.055 }))
  const lights = paperLights(scene, {
    key: '#ffecd5',
    keyIntensity: 2.65,
    keyDir: [-0.85, 1.14, 0.64],
    fill: '#d2e2ff',
    fillIntensity: 0.88,
    sky: '#cbdcff',
    ground: '#e7baa0',
    skyIntensity: 0.76,
    shadowExtent: 16,
    mapSize: 2048,
  })
  PAPER_LIGHT.leak.value.set('#46527d')
  enableSoftShadows(lights.key, { blockerSamples: 7, filterSamples: 12, softness: 0.21, maxPenumbra: 1.1 })
  const post = new PaperPost(renderer, scene, camera, {
    focusBand: 0.39,
    ramp: 0.4,
    maxBlur: 9,
    taps: 18,
    depthWeight: 0.66,
    ao: 0.86,
    aoRadius: 0.55,
    aoBias: 0.028,
    aoTint: '#4a4465',
    contrast: 1.04,
    saturation: 1.08,
    shadowTint: '#1b263a',
    shadowLift: 0.025,
    vignette: 0.17,
    vignetteColor: '#071423',
    exposure: 0.86,
    grain: 0.017,
    hazeAmount: 0,
  })
  function resize() {
    const w = innerWidth,
      h = innerHeight
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2, Math.sqrt(2400000 / (w * h))))
    renderer.setSize(w, h)
    post.setSize(w, h)
    post.bandScale = Math.min(1, w / h)
  }
  resize()
  return { scene, camera, studio, lights, post, resize }
}
