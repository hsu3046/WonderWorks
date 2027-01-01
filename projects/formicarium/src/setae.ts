// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { BufferGeometry, Float32BufferAttribute, Vector3 } from 'three'
import { random } from './world'

/** Sparse, tapered guard hairs on the actual cuticle. Two crossed ribbons
 * per hair keep them visible from either side, including in grazing light. */
export function setae(base: BufferGeometry, seed: number, total: number, fly = false) {
  const rng = random(seed)
  const positions = base.getAttribute('position'),
    normals = base.getAttribute('normal')
  const p = new Vector3(),
    n = new Vector3(),
    a = new Vector3(),
    t = new Vector3()
  const vertices: number[] = [],
    slopes: number[] = [],
    tints: number[] = []
  function vertex(p: Vector3, f: number) {
    vertices.push(...p.toArray())
    slopes.push(...n.toArray())
    tints.push(f, f, f)
  }
  const vertexA = new Vector3(),
    vertexB = new Vector3()
  // The film shares the vertex list of the body, but carries no bristles.
  const skin = fly && base.index ? new Set(base.index.array) : undefined
  for (let k = 0; k < total; k++) {
    const id = Math.floor(rng() * positions.count)
    if (skin && !skin.has(id)) continue
    p.fromBufferAttribute(positions, id)
    if (p.z < -0.24) continue
    if (
      fly &&
      ((p.x > 0.278 && Math.abs(p.y) > 0.055 && p.z > 0.073) ||
        (Math.abs(p.z - 0.185) < 0.012 && Math.abs(p.y) > 0.08) ||
        (p.z < -0.13 && Math.abs(p.y) < 0.12))
    )
      continue
    n.fromBufferAttribute(normals, id).normalize()
    const l = fly ? 0.011 + 0.027 * rng() : 0.029 + 0.053 * rng(),
      r = fly ? 0.00076 + 0.00116 * rng() : 0.0015 + 0.0021 * rng()
    t.copy(n)
      .multiplyScalar(l)
      .addScaledVector(a.set(-0.8 + rng() * 0.53, rng() * 0.63 - 0.31, 0.5), l * 0.71)
      .add(p)
    p.addScaledVector(n, -0.003)
    a.set(rng() - 0.5, rng() - 0.5, rng() - 0.5)
      .cross(n)
      .normalize()
    for (let j = 0; j < 2; j++) {
      vertexA.copy(p).addScaledVector(a, -r)
      vertexB.copy(p).addScaledVector(a, r)
      vertex(vertexA, 0.47)
      vertex(vertexB, 0.47)
      vertex(t, 1)
      a.cross(n).normalize()
    }
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(vertices, 3))
  g.setAttribute('normal', new Float32BufferAttribute(slopes, 3))
  g.setAttribute('color', new Float32BufferAttribute(tints, 3))
  return g
}
