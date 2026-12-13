// SPDX-License-Identifier: GPL-3.0-only
import * as T from 'three'
import { closedAt, duration, ease, turns, mix, random, pivots, leafAngle, opening } from './time.ts'
import type { stage } from './stage.ts'

export function direction({ scene, post, camera, lights }: ReturnType<typeof stage>) {
  const target = new T.Vector3()
  const rng = random(888)
  const flakes = new T.InstancedMesh(
    new T.CircleGeometry(0.046, 6),
    new T.MeshBasicMaterial({ color: '#fff4da', side: T.DoubleSide }),
    470,
  )
  const snow = Array.from({ length: flakes.count }, () => [
    rng() * 21 - 10.5,
    rng() * 11,
    rng() * 10.3 - 5.25,
    rng() + 0.6,
  ])
  const pin = new T.Object3D()
  flakes.frustumCulled = false
  scene.add(flakes)
  const lanterns = [-1, 1, 0].map(() => {
    const light = new T.PointLight('#ffad48', 0, 5, 1.7)
    scene.add(light)
    return light
  })
  const key = new T.Color('#96bafa'),
    fill = new T.Color('#99a6f5')
  return (t: number) => {
    const aspect = camera.aspect
    const front = 1 - ease(0.61, 3.48, t)
    const back = ease(44.54, 47.36, t)
    const closed = front + back
    const i = pivots.filter((x) => x < t).length - 1
    const u = i < 0 ? 0 : t - turns[i]
    const dive = i < 0 || i >= 4 ? 0 : ease(2.69, 5.91, u) * ease(turns[i + 1] - 0.08, turns[i + 1] - 3.1, t)
    const sweep = ease(2.48, 9.42, u)
    const indoors = leafAngle(2, t) / Math.PI - leafAngle(3, t) / Math.PI
    const night = 1 - closed - indoors
    const flying = i === 1
    // Hold a steady three-quarter view while the fold is under tension.
    // Look into the opening half, then follow the main character.
    const turning = Math.max(...pivots.map((mark) => ease(1.8, 0.36, Math.abs(t - mark))))
    const pitch =
      (mix(mix(40 + turning * 5, 67, closed), flying ? (aspect < 0.85 ? 28 : 19) : i === 3 ? 29 : 24, dive) *
        Math.PI) /
      180
    const yaw = mix(-0.108 - 0.046 * closed, (sweep - 0.5) * (flying ? -0.45 : 0.54), dive)
    const width =
      turning * 1.4 + mix(mix(24.65, 13.3, closed), aspect < 1 ? (flying ? 12.5 : 10) : 14.6, dive)
    const height =
      turning * 1.65 +
      mix(mix(15.8, 16.7, closed), flying ? 6.7 : i === 2 ? 8.22 : i === 3 ? 10.35 : 9.07, dive)
    // Let the camera drift back gently during the last bell.
    const release = ease(closedAt + 0.14, duration - 0.3, t)
    const dist = (Math.max(height, width / aspect) / 0.49865) * (1 + 0.046 * release)
    const x =
      i === 0
        ? mix(0.3, 3.5, sweep)
        : flying
          ? mix(-5.3, 1.8, sweep) + (aspect < 1 ? 1.25 : 0)
          : i === 2
            ? 0.42
            : 0
    target.set(
      5.15 * (front - back) + dive * x,
      turning * 1.27 +
        mix(2.18, 0.04, closed) +
        dive * (flying ? 2.11 : i === 3 ? 1.36 : i === 2 ? 0.46 : 0.63),
      0.55 - dive * 0.57,
    )
    camera.position
      .set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch))
      .multiplyScalar(dist)
      .add(target)
    camera.lookAt(target)
    post.focus.copy(target)
    lights.key.color.set('#ffead2').lerp(key, night)
    lights.fill.color.set('#ffe6cc').lerp(fill, night)
    lights.key.intensity = 2.72 - 1.34 * night - 0.54 * indoors
    lights.fill.intensity = 0.88 - 0.32 * night
    lights.sky.intensity = 0.71 - 0.39 * night
    const open = i < 0 || i >= 4 ? 0 : ease(0.58, 0.99, opening(i, t) / Math.PI)
    lanterns.forEach((lamp, j) => {
      const side = j * 2 - 1
      if (j === 2) {
        lamp.position.set(i === 3 ? 0 : x, i === 3 ? 3.4 : flying ? 4.65 : 2.53, 1.6)
        lamp.intensity = open * (flying ? 5 : i === 3 ? 4.6 * ease(3, 4.23, u) : i === 0 ? 2.6 : 0)
        return
      }
      if (i === 2) lamp.position.set(j ? -1 : 2.37, j ? 1.27 : 2.56, j ? -2.13 : 2.16)
      else lamp.position.set(side * (i === 3 ? 4.5 : 3.16), 1.43, i === 3 ? 2.09 : 2.93)
      lamp.intensity = open * (i === 2 ? (j ? 8 + 1.2 * Math.sin(9 * t) : 2.72) : 4.6)
    })
    flakes.visible = i !== 2 && open > 0
    if (flakes.visible) {
      snow.forEach(([x, y, z, v], j) => {
        pin.position.set(x + 0.45 * Math.sin(t * 0.74 + j), ((y + 99 - t * v) % 11) - 0.4, z)
        pin.rotation.set(0.67 * Math.sin(t * v + j), 0.43 * Math.sin(j + t), t + j)
        pin.scale.setScalar(v * open * 0.8)
        pin.updateMatrix()
        flakes.setMatrixAt(j, pin.matrix)
      })
      flakes.instanceMatrix.needsUpdate = true
    }
    post.render(t)
  }
}
