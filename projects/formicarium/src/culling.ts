// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { Frustum, InstancedMesh, Matrix4, Sphere, type PerspectiveCamera, type Group } from 'three'

/** The same stone appears throughout the panel. One bounding sphere around all
 * copies is useless for a close-up, so compact the visible instances instead.
 * Only the fixed habitat is culled here. The brood bake relies on fixed IDs.
 */
export class GalleryCulling {
  private frustum = new Frustum()
  private m = new Matrix4()
  private object = new Sphere()
  private sources: {
    mesh: InstancedMesh
    matrix: Float32Array
    color: Float32Array
    bounds: Float32Array
  }[] = []
  constructor(parent: Group) {
    parent.traverse((m) => {
      if (!(m instanceof InstancedMesh) || !m.instanceColor) return
      const matrix = new Float32Array(m.instanceMatrix.array)
      const color = new Float32Array(m.instanceColor.array)
      const bounds = new Float32Array(4 * m.count)
      if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere()
      for (let i = 0; i < m.count; i++) {
        m.getMatrixAt(i, this.m)
        this.object.copy(m.geometry.boundingSphere!).applyMatrix4(this.m)
        bounds.set(this.object.center.toArray(), 4 * i)
        bounds[4 * i + 3] = this.object.radius
      }
      m.frustumCulled = false
      this.sources.push({ mesh: m, matrix, color, bounds })
    })
  }
  select(c: PerspectiveCamera, walk: boolean) {
    const f = this.frustum.setFromProjectionMatrix(
      this.m.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse),
    )
    const s = this.object
    for (const { mesh, matrix, color, bounds } of this.sources) {
      if (walk && mesh.userData.glassOnly) {
        mesh.visible = false
        continue
      }
      let count = 0
      const poses = mesh.instanceMatrix.array,
        tints = mesh.instanceColor!.array
      for (let i = 0; i < bounds.length; i += 4) {
        s.center.fromArray(bounds, i)
        s.radius = bounds[i + 3]
        if (walk && s.distanceToPoint(c.position) > 26) continue
        if (!f.intersectsSphere(s)) continue
        const a = i * 4,
          b = i * 0.75
        for (let j = 0; j < 16; j++) poses[16 * count + j] = matrix[a + j]
        for (let j = 0; j < 3; j++) tints[3 * count + j] = color[b + j]
        count++
      }
      mesh.count = count
      mesh.visible = count > 0
      mesh.instanceMatrix.needsUpdate = mesh.instanceColor!.needsUpdate = true
    }
  }
}
