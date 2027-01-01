// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { eggShell } from './egg'
import {
  Euler,
  Group,
  Matrix4,
  Quaternion,
  Raycaster,
  SphereGeometry,
  Vector2,
  Vector3,
  type PerspectiveCamera,
} from 'three'
import { subjects, type Selection } from './catalog'
import { type Tint, Batch } from './batch'
import type { Light } from './light'
import type { Library } from './library'
import { separateWings } from './fly'
import { setae } from './setae'
import { Terrain, random } from './world'

type Cluster = { batch: Batch; near?: Batch; x: number; y: number }

/** Vertices and ambient occlusion share the order of the rigid-body bake.
 * Split disjoint chambers into separate batches, retaining their bake offsets.
 */
export class Contents {
  readonly group = new Group()
  readonly moving = new Group()
  private clusters: Cluster[] = []
  private picks: { key: string; group: Batch }[] = []
  private ray = new Raycaster()
  register(key: string, group: Batch) {
    this.picks.push({ key, group })
  }
  pick(camera: PerspectiveCamera, u: number, v: number) {
    this.ray.setFromCamera(new Vector2(u * 2 - 1, 1 - v * 2), camera)
    let nearest = Infinity,
      result: Selection | undefined
    const matrix = new Matrix4()
    for (const { key, group } of this.picks) {
      const mesh = group.mesh
      if (!mesh.visible) continue
      if (!mesh.frustumCulled) mesh.computeBoundingSphere()
      const first = this.ray.intersectObject(mesh, false)[0]
      if (!first || first.instanceId === undefined || first.distance >= nearest) continue
      const item = subjects.find((s) => s.key === key)
      if (!item) continue
      nearest = first.distance
      mesh.getMatrixAt(first.instanceId, matrix)
      result = { item, x: matrix.elements[12], y: matrix.elements[13] }
    }
    return result
  }

  constructor(lib: Library, field: Terrain, light: Light) {
    const rng = random(986)
    const index: Record<string, number> = {}
    const shapes = lib.shapes
    const fly = separateWings(shapes['common-housefly'])
    const oval = new SphereGeometry(0.5, 24, 16),
      shell = eggShell()
    let last = '',
      cluster: Cluster | undefined
    for (const [key, x, y, z, qx, qy, qz, qw, sx, sy, sz] of lib.rest) {
      const egg = key === 'egg',
        larva = key === 'larva',
        millet = key === 'millet'
      if (
        key !== last ||
        !cluster ||
        Math.hypot(x - cluster.x, y - cluster.y) > (larva ? 10.6 : 21) ||
        (larva && cluster.batch.mesh.count >= 9)
      ) {
        const kind = egg
          ? 10
          : larva
            ? 4
            : millet
              ? 11
              : ['wheat', 'fennel', 'sunflower'].includes(key)
                ? 3
                : key === 'common-housefly'
                  ? 15
                  : key === 'dung-beetle'
                    ? 16
                    : 5
        const batch = (shape: string) => {
          const geo = egg ? shell : millet ? oval : kind === 15 ? fly.body : shapes[shape]
          const [base, stride] = lib.offsets[shape]
          return new Batch(larva ? this.moving : this.group, geo, 80, light, kind, lib.textures[key]).baked([
            base + stride * (index[key] || 0),
            stride,
          ])
        }
        cluster = {
          batch: batch(larva ? 'larva-far' : key),
          near: larva ? batch('larva-near') : undefined,
          x,
          y,
        }
        this.picks.push({ key, group: cluster.batch })
        if (cluster.near) this.picks.push({ key, group: cluster.near })
        this.clusters.push(cluster)
        last = key
      }
      index[key] = (index[key] || 0) + 1
      const position = new Vector3(x, y, z),
        pose = new Quaternion(qx, qy, qz, qw).normalize()
      if (key === 'common-housefly') {
        const wings = new Batch(this.moving, fly.membrane, 1, light, 14, lib.textures[key])
        const bristles = new Batch(this.group, setae(fly.body, 9854, 1460, true), 1, light, 13)
        wings.push(position, pose, sx, sy, sz)
        bristles.push(position, pose, sx, sy, sz, [0.108, 0.109, 0.091])
        this.picks.push({ key, group: wings })
        wings.done()
        bristles.done()
      }
      const g = rng()
      let color: Tint = [0.92 + 0.2 * g, 0.91 + 0.21 * g, 0.88 + 0.2 * g]
      if (millet) color = [0.71 + 0.22 * g, 0.4 + 0.31 * g, 0.127 + 0.29 * g]
      if (egg) color = [0.995, 0.939 + 0.035 * g, 0.8 + 0.114 * g]
      if (larva) color = [1.015, 0.862 + 0.147 * g, 0.69 + 0.21 * g]
      if (key === 'sunflower') color = [1.06 + 0.22 * g, 0.968 + 0.206 * g, 0.867 + 0.2 * g]
      if (key === 'wheat') color = [1.03, 0.94 + 0.28 * g, 0.94 + 0.54 * g]
      if (key === 'weevil') color = [1.34, 1.18, 1.03]
      cluster.batch.push(position, pose, sx, sy, sz, color)
      cluster.near?.push(position, pose, sx, sy, sz, color)
    }
    for (const c of this.clusters) {
      c.batch.done()
      c.near?.done()
    }
    for (const [key, x, height, z, length, roll] of [
      ['acorn', -38, 3.78, -5.75, 11.3, -0.28],
      ['ladybug', 44.2, 1.75, -2.05, 5.3, 3.06],
    ] as const) {
      const bug = key === 'ladybug'
      const display = new Batch(
        bug ? this.moving : this.group,
        shapes[key],
        1,
        light,
        bug ? 17 : 3,
        lib.textures[key],
      )
      display.push(
        new Vector3(x, field.top(x) + height, z),
        new Quaternion().setFromEuler(new Euler(0.15, key === 'acorn' ? -0.48 : -0.15, roll, 'ZYX')),
        length,
        length,
        length,
      )
      display.done()
      this.picks.push({ key, group: display })
    }
  }
  detail(p: Vector3, walk: boolean, zoom: number, transit = false) {
    for (const { batch, near } of this.clusters) {
      const sphere = batch.mesh.boundingSphere!
      const d = p.distanceTo(sphere.center) - sphere.radius
      const close = near && (walk ? d < (transit ? 3.8 : 8.6) : zoom > 5.15)
      const visible = !walk || d < 30
      if (near) near.mesh.visible = !!close
      batch.mesh.visible = visible && !close
    }
  }
}
