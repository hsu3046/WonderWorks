// SPDX-License-Identifier: GPL-3.0-only
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Box3, BoxGeometry, Mesh, Vector3 } from 'three'
import { sofa } from '../src/sofa.ts'

// Substitute paper bounds for the browser-only textures, preserving every hinge.
function furniture() {
  return sofa({
    cut(_outline, w, h) {
      return new Mesh(new BoxGeometry(w, h, 0.04).translate(0, h / 2, 0))
    },
  })
}
test('seat and arm lids unfold into a deep sofa and pack flat again', () => {
  const couch = furniture()
  const bounds = (p) => {
    couch.userData.follow(p)
    couch.updateMatrixWorld(true)
    return new Box3().setFromObject(couch).getSize(new Vector3())
  }
  const closed = bounds(0),
    middle = bounds(0.5),
    open = bounds(1)
  assert.ok(closed.z < 0.2)
  assert.ok(open.z > 1.7 && open.z < 2)
  assert.ok(closed.z < middle.z && middle.z < open.z)
  assert.ok(open.x > 3.7 && open.y > 3.2)
  const normal = new Vector3(0, 0, 1)
  let upright = 0,
    lids = 0,
    sides = 0
  couch.traverse((o) => {
    if (!o.isMesh) return
    const n = normal.clone().transformDirection(o.matrixWorld)
    if (Math.abs(n.y) > 0.99) lids++
    if (Math.abs(n.x) > 0.99) sides++
    if (Math.abs(n.z) > 0.99) upright++
  })
  assert.ok(lids >= 4 && sides >= 4 && upright >= 5)
  for (const p of [0.9, 0.7, 0.5, 0.2]) bounds(p)
  assert.ok(bounds(0).distanceTo(closed) < 1e-9)
})
