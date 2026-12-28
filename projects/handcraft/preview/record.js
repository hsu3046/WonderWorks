import { T, v } from './studio.js'
import { progress } from './stylus.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'

function assert(ok, name) {
  if (!ok) throw Error('Invalid interaction data for ' + name)
}
export function recorder(player, objects) {
  const props = { ...objects, [player.sequence.id]: objects.TakeHold }
  const meshes = {},
    bones = {}
  const sections = 96
  const strokes = [32, 16]
  const quat = () => new T.Quaternion()
  const yAxis = v(0, 1, 0)
  const tag = (i) => String(i).padStart(3, '0')
  const ropeBone = (i) => 'rope_' + tag(i)
  const inkBone = (n, i) => 'stroke_' + n + '_' + tag(i)
  for (let i = 0; i <= sections; i++) bones[ropeBone(i)] = [0, 0.5 - i / sections, 0]
  for (const [n, count] of strokes.entries())
    for (let i = 0; i <= count; i++) bones[inkBone(n, i)] = [(i / count - 0.5) * 0.048, n * 0.012, 0]

  const slots = ['Lining', 'Porcelain', 'Sole', 'Titanium', 'Signal', 'Crease', 'Bronze', 'Frost']
  function material(m) {
    if (slots.includes(m.name)) return m.name
    if (m.metalness > 0.47) return m.color.r > m.color.g * 1.35 ? 'Bronze' : 'Titanium'
    if (m.roughness > 0.52) return m.color.r < 0.085 ? 'Lining' : 'Sole'
    return m.color.r > m.color.g * 1.7 ? 'Signal' : 'Frost'
  }
  function geometry(key, group, scale, omit) {
    const basis = new T.Matrix4().makeScale(...scale.toArray()).multiply(group.matrixWorld.clone().invert())
    const chunks = []
    group.traverse((o) => {
      if (!o.isMesh || o.userData.marking || omit.includes(o.parent)) return
      const matrix = basis.clone().multiply(o.matrixWorld)
      let source = o.geometry
      if (source instanceof RoundedBoxGeometry) {
        const { width, height, depth, radius } = source.parameters
        if (Math.min(width, height, depth) < 0.001 || radius < 1)
          source = new RoundedBoxGeometry(width, height, depth, 1, radius)
      }
      const geo = (source.index ? source.clone() : mergeVertices(source)).applyMatrix4(matrix)
      const { position, normal } = geo.attributes
      const indices = Array.from(geo.index.array)
      if (matrix.determinant() < 0)
        for (let i = 0; i < indices.length; i += 3)
          [indices[i], indices[i + 1]] = [indices[i + 1], indices[i]]
      chunks.push({
        slot: material(o.material),
        color: o.material.color.toArray(),
        pos: Array.from(position.array),
        norm: Array.from(normal.array),
        indices
      })
      geo.dispose()
    })
    assert(chunks.length, key)
    meshes[key] = chunks
    bones[key] = [0, 0, 0]
  }

  function capture(m, side, name) {
    const data = { tracks: {}, check: {} }
    let frame
    const save = (key, row) => {
      const list = (data.tracks[key] ??= [])
      assert(list.length === frame, key + ' ' + name)
      assert(row.every(Number.isFinite), name + ' ' + key)
      list.push(row)
    }
    function rigid(label, group, omit = [], size = 1, mirrored = false) {
      const p = v(),
        q = quat(),
        scale = v()
      group.matrixWorld.decompose(p, q, scale)
      const key = 'prop_' + label + (mirrored && scale.x < 0 ? '_flip' : '')
      if (!meshes[key])
        geometry(
          key,
          group,
          scale.clone().divideScalar(group.scale.x === group.scale.y ? group.scale.x : 1),
          omit
        )
      save(key, [...p, ...q, size, size, size])
    }
    function rope(mesh) {
      const {
        parameters: g,
        attributes: { position }
      } = mesh.geometry
      const step = g.radialSegments + 1
      const axis = yAxis.clone().transformDirection(mesh.matrixWorld)
      const turn = quat().setFromUnitVectors(yAxis, axis)
      const read = (row, offset) =>
        v()
          .fromBufferAttribute(position, row * step + offset)
          .applyMatrix4(mesh.matrixWorld)
      for (let i = 0; i <= sections; i++) {
        const row = (i / sections) * g.heightSegments,
          j = Math.min(Math.floor(row), g.heightSegments - 1)
        const at = (d) => read(j, d).lerp(read(j + 1, d), row - j)
        const p = at(0),
          b = at(g.radialSegments / 2)
        const r = p.distanceTo(b) / 0.03
        p.lerp(b, 0.5)
        save(ropeBone(i), [...p, ...turn, r, g.height * (g.height > 1 ? 0.001 : 1), r])
      }
    }
    function draw(book) {
      const lines = book.children.filter((o) => o.userData.marking)
      for (const [n, count] of strokes.entries()) {
        const mesh = lines[n],
          pos = mesh.geometry.attributes.position
        const at = progress(n, frame)
        const last = Math.ceil(at * 128)
        for (let i = 0; i <= count; i++) {
          const row = Math.min(last, (128 * i) / count)
          const a = v()
            .fromBufferAttribute(pos, 2 * row)
            .applyMatrix4(mesh.matrixWorld)
          const b = v()
            .fromBufferAttribute(pos, 2 * row + 1)
            .applyMatrix4(mesh.matrixWorld)
          const across = b.clone().sub(a)
          const q = quat().setFromUnitVectors(yAxis, across.clone().normalize())
          const width = across.length() / 0.001
          save(inkBone(n, i), [...a.lerp(b, 0.5), ...q, 1, width, 1])
        }
      }
    }
    for (frame = 0; frame < m.frames; frame++) {
      player.apply(m.id, frame, side)
      const points = {}
      for (const a of Object.values(player.actors)) {
        if (!a.shell.visible) continue
        a.fore.traverse((o) => {
          if (!o.isBone) return
          save(
            o.name,
            o === a.fore
              ? [...o.position, ...o.quaternion]
              : a.tips.includes(o)
                ? [...o.quaternion, ...o.scale]
                : [...o.quaternion]
          )
          if (o !== a.fore) points[o.name] = o.getWorldPosition(v()).toArray()
        })
        if (a.restPose.casing.visible) rigid('sleeve_' + a.side, a.restPose.casing)
        for (const [id, item] of a.extras) {
          if (!item.holder.visible) continue
          const def = props[id],
            group = item.node
          if (def.style === 'rope') {
            rope(group.children[0])
            continue
          }
          const dots = group.children.filter((o) => o.isGroup)
          const label =
            def.size[1] === 308 ? 'crossbar' : ['button', 'spread'].includes(def.style) ? 'pad' : def.style
          rigid(label, group, dots, group.scale.x, dots.length || def.style === 'card')
          dots.forEach((o, i) => rigid('touch_' + i, o, [], o.visible ? o.scale.x : 0.0001))
          def.parts?.forEach((part, i) => rigid(part.style, item.holder.children[i + 1]))
        }
      }
      for (const g of player.root.children) {
        if (!g.visible || !g.name.startsWith('fixture_')) continue
        if (g.name === 'fixture_AdvanceLine') rope(g.children[0])
        else {
          rigid(g.name, g, [], 1, true)
          if (g.name === 'fixture_Stylus') draw(g.children[0])
        }
      }
      if (
        frame === 0 ||
        frame === m.frames - 1 ||
        m.events.some((e) => e.frame === frame) ||
        frame % 12 === 0
      )
        data.check[frame] = points
    }
    for (const track of Object.values(data.tracks)) assert(track.length === m.frames, name)
    return data
  }
  return { capture, meshes, bones, sections, strokes }
}
