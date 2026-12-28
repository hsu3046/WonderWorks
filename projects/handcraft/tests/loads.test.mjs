import test from 'node:test'
import assert from 'node:assert/strict'
import { player, props, sample, takes } from '../tools/runtime.mjs'
import { shape, gaps, samples } from '../tools/contacts.mjs'
import { T, v } from '../preview/studio.js'

test('the stylus stays seated near the nib through both strokes and the entire transfer', () => {
  for (const { m, hand } of takes(['Stylus'])) {
    const a = player.actors[hand]
    const point = v(),
      mat = new T.Matrix4()
    sample(0)
    const pen = a.extras.get(m.id).node
    let book
    player.root.traverseVisible((o) => {
      if (o.material?.name === 'Paper') book = o.parent
    })
    for (let f = 0; f < m.frames; f += 0.5) {
      sample(f)
      const nib = book.worldToLocal(pen.localToWorld(v(0, 71.5, 0)))
      const onPage = (f >= 83 && f <= 105) || (f >= 124 && f <= 144)
      if (onPage) assert(nib.z > 0 && nib.z < 0.00004)
      const height = gaps(hand, [book.matrixWorld.clone().invert(), (p) => p.z * 1000])
      assert(Math.min(...Object.values(height)) > 0, hand + ' ' + f + ' hand below page')
      if (f < 64 || f > 162) continue
      const [view, dist] = shape(pen, props.Stylus)
      const contacts = new Set()
      for (const { digit, bone, pts } of samples[hand]) {
        if (!['index', 'middle', 'thumb'].includes(digit)) continue
        mat.multiplyMatrices(view, bone.matrixWorld)
        for (const pt of pts) {
          const gap = dist(point.copy(pt).applyMatrix4(mat))
          if (gap > 0.09) continue
          const fromNib = 71.5 - point.y
          assert(gap >= 0 && fromNib >= 22 && fromNib < 34, [digit, hand, f, gap, fromNib].join(' '))
          contacts.add(digit)
        }
      }
      assert.equal(contacts.size, 3, hand + ' ' + f + ' lost tripod contact')
    }
  }
})

test('fingers tighten before liftoff and unload after the object has landed', () => {
  const timings = {
    Cup: [79, 101, 129],
    Case: [85, 115, 143],
    Loop: [80, 102, 125],
    CarryBar: [101, 135, 181]
  }
  for (const { m, hand } of takes(Object.keys(timings))) {
    const actor = player.actors[hand],
      [start, peak, end] = timings[m.id]
    sample(0)
    const obj = actor.extras.get(m.id).node
    const height = () => obj.getWorldPosition(v()).y
    const home = height()
    for (const f of [start, peak, end]) {
      sample(f)
      assert(
        f === peak ? height() - home > 0.05 : Math.abs(height() - home) < 0.0001,
        [m.id, hand, f, height() - home].join(' ')
      )
      const tips = actor.tips.filter((tip) => tip.scale.z < 0.98)
      assert(tips.length >= 3, [m.id, hand, f, tips.length].join(' '))
    }
    sample(m.frames - 1)
    assert(actor.tips.every((t) => t.scale.z === 1))
  }
})

function clearance(mesh, point, bounds) {
  const p = mesh.geometry.parameters
  if (p.radiusTop) {
    const radius = T.MathUtils.lerp(
      p.radiusBottom,
      p.radiusTop,
      T.MathUtils.clamp(point.y / p.height + 0.5, 0, 1)
    )
    return Math.max(Math.hypot(point.x, point.z) - radius, Math.abs(point.y) - p.height * 0.5)
  }
  if (p.tube) return Math.hypot(Math.hypot(point.x, point.y) - p.radius, point.z) - p.tube
  const r = p.radius || 0
  const x = Math.abs(point.x) - bounds.max.x + r,
    y = Math.abs(point.y) - bounds.max.y + r,
    z = Math.abs(point.z) - bounds.max.z + r
  return Math.hypot(Math.max(0, x), Math.max(0, y), Math.max(0, z)) + Math.min(0, Math.max(x, y, z)) - r
}

test('fixtures, latches and weights stay clear of the fingers and the load stays above the bench', () => {
  const point = v(),
    mat = new T.Matrix4(),
    bbox = new T.Box3(),
    world = new T.Box3()
  for (const { m, hand, name } of takes([
    'Cup',
    'Case',
    'Loop',
    'CarryBar',
    'Rail',
    'Handle',
    'RollGrip',
    'CatchAndRecover'
  ])) {
    sample(0)
    const prop = player.actors[hand].extras.get(m.id).node
    const stand = player.root.children.find((o) => o.name.startsWith('fixture_') && o.visible)
    const meshes = stand.children.slice()
    if (m.id === 'Case') meshes.push(...prop.children.slice(1))
    if (m.id === 'CarryBar') meshes.push(...prop.children.filter((o) => o.geometry.parameters.radiusTop > 20))
    const hands = m.id === 'CarryBar' ? [...samples.r, ...samples.l] : samples[hand]
    const parts = hands.map((part) => ({ ...part, bounds: new T.Box3().setFromPoints(part.pts) }))
    const lifting = ['Cup', 'Case', 'Loop', 'CarryBar'].includes(m.id)
    for (let f = 0; f < m.frames; f++) {
      sample(f)
      for (const part of parts)
        part.world = (part.world ?? new T.Box3()).copy(part.bounds).applyMatrix4(part.bone.matrixWorld)
      for (const obj of meshes) {
        if (!obj.geometry.boundingBox) obj.geometry.computeBoundingBox()
        const local = obj.geometry.boundingBox
        bbox.copy(local).applyMatrix4(obj.matrixWorld)
        for (const part of parts) {
          if (!bbox.intersectsBox(part.world)) continue
          mat.copy(obj.matrixWorld).invert().multiply(part.bone.matrixWorld)
          let d = Infinity
          for (const pt of part.pts) d = Math.min(d, clearance(obj, point.copy(pt).applyMatrix4(mat), local))
          assert(d >= -1e-6, name + ' ' + f + ' ' + part.bone.name)
        }
      }
      if (lifting) {
        world.setFromObject(prop, true)
        assert(world.min.y >= stand.position.y - 1e-6, name + ' ' + f + ' below bench')
      }
    }
  }
})
