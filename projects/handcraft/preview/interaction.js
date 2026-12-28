import { pack, unpack, encode } from '../retarget/glb.js'
import { recorder } from './record.js'
import { weave, graphite } from './deform.js'

function template({ doc, bin }, tracks) {
  const active = (name) => name === 'root' || tracks['hand_' + name.slice(-1)]
  const keep = doc.nodes.map((n) => (active(n.name) ? 1 : 0))
  const mapped = new Map()
  const nodes = []
  doc.nodes.forEach((node, i) => {
    if (!keep[i]) return
    mapped.set(i, nodes.length)
    nodes.push({ ...node })
  })
  const remap = (list) => list.filter((i) => keep[i]).map((i) => mapped.get(i))
  const meshes = [],
    skins = []
  for (const node of nodes) {
    if (node.children) node.children = remap(node.children)
    if (node.mesh == null) continue
    const skin = doc.skins[node.skin]
    node.mesh = meshes.push(doc.meshes[node.mesh]) - 1
    node.skin = skins.push({ ...skin, joints: remap(skin.joints), skeleton: mapped.get(skin.skeleton) }) - 1
  }
  const scenes = doc.scenes.map((s) => ({ ...s, nodes: remap(s.nodes) }))
  return { doc: { ...doc, nodes, meshes, skins, scenes, animations: [] }, bin }
}
export function interaction(player, objects) {
  const { id, hand } = player.state
  const m = player.lookup.get(id)
  const name = 'HC_' + id + '_' + hand
  const bank = recorder(player, objects)
  const original = { ...player.state }
  let tracks
  try {
    Object.assign(player.state, { pair: true, wrist: true, prop: true, showTarget: false })
    tracks = bank.capture(m, hand, name).tracks
  } finally {
    Object.assign(player.state, original)
    player.apply()
  }
  const { doc, bin } = unpack(pack(template(player.source, tracks), []))
  const parts = [bin]
  const scene = doc.scenes[doc.scene]
  scene.name = name
  let offset = bin.byteLength
  function add(array, type, bounds = false, componentType = 5126) {
    const values =
      componentType === 5125
        ? new Uint32Array(array)
        : componentType === 5123
          ? new Uint16Array(array)
          : new Float32Array(array)
    const bufferView =
      doc.bufferViews.push({ buffer: 0, byteOffset: offset, byteLength: values.byteLength }) - 1
    offset += values.byteLength
    parts.push(new Uint8Array(values.buffer))
    const width = { SCALAR: 1, VEC3: 3, VEC4: 4, MAT4: 16 }[type]
    const acc = { bufferView, componentType, type, count: values.length / width }
    if (bounds) {
      acc.min = Array(width).fill(Infinity)
      acc.max = Array(width).fill(-Infinity)
      for (let i = 0; i < values.length; i++) {
        const j = i % width
        acc.min[j] = Math.min(values[i], acc.min[j])
        acc.max[j] = Math.max(values[i], acc.max[j])
      }
    }
    return doc.accessors.push(acc) - 1
  }
  const input = add(
    Array.from({ length: m.frames }, (_, i) => i / 60),
    'SCALAR',
    true
  )
  const anim = {
    name,
    samplers: [],
    channels: [],
    extras: { id, side: hand, rate: 60, events: m.events, contacts: m.contacts, partner: m.partner }
  }
  doc.animations = [anim]
  const root = doc.nodes.findIndex((node) => node.name === 'root')
  const joints = [],
    ibm = [],
    binding = new Map()
  for (const [key, rows] of Object.entries(tracks)) {
    let index = doc.nodes.findIndex((node) => node.name === key)
    if (index < 0) {
      const [x, y, z] = bank.bones[key]
      index = doc.nodes.push({ name: key, translation: [x, y, z] }) - 1
      doc.nodes[root].children.push(index)
      binding.set(key, joints.length)
      joints.push(index)
      ibm.push(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -x, -y, -z, 1)
    }
    const n = rows[0].length
    const addTrack = (path, start, size) => {
      const values = new Float32Array(rows.length * size)
      for (const [i, row] of rows.entries()) {
        const slice = row.slice(start, start + size)
        let sign = 1
        if (i && size === 4 && slice.reduce((d, x, k) => d + x * values[4 * (i - 1) + k], 0) < 0) sign = -1
        for (let j = 0; j < size; j++) values[i * size + j] = sign * slice[j]
      }
      const output = add(values, size === 4 ? 'VEC4' : 'VEC3')
      const sampler = anim.samplers.push({ input, output, interpolation: 'LINEAR' }) - 1
      anim.channels.push({ sampler, target: { node: index, path } })
    }
    const fingertip = key.includes('_03_') && n === 7
    if (n >= 7 && !fingertip) addTrack('translation', 0, 3)
    addTrack('rotation', n === 4 || fingertip ? 0 : 3, 4)
    if (n === 10 || fingertip) addTrack('scale', fingertip ? 4 : 7, 3)
  }
  if (joints.length) {
    const skin =
      doc.skins.push({ name: 'Interaction', joints, skeleton: root, inverseBindMatrices: add(ibm, 'MAT4') }) -
      1
    const batches = new Map()
    function batch(chunk, key) {
      const { slot, pos, norm, colors, color, indices, weights } = chunk
      const array = batches.get(slot) ?? { position: [], normal: [], rgb: [], tri: [], joint: [], weight: [] }
      batches.set(slot, array)
      const start = array.position.length / 3
      for (let i = 0; i < pos.length; i += 3) {
        array.position.push(pos[i], pos[i + 1], pos[i + 2])
        array.normal.push(norm[i], norm[i + 1], norm[i + 2])
        if (colors) array.rgb.push(colors[i], colors[i + 1], colors[i + 2])
        else array.rgb.push(...color)
        const bindings = weights ? weights[i / 3] : [[key, 1]]
        for (let k = 0; k < 4; k++) {
          const entry = bindings[k]
          array.joint.push(entry ? binding.get(entry[0]) : 0)
          array.weight.push(entry ? entry[1] : 0)
        }
      }
      for (const i of indices) array.tri.push(start + i)
    }
    for (const [key, list] of Object.entries(bank.meshes)) for (const chunk of list) batch(chunk, key)
    if (tracks.rope_000) batch(weave(bank.sections))
    if (tracks.stroke_0_000) batch(graphite(bank.strokes, bank.bones))
    const primitives = []
    for (const [slot, data] of batches) {
      const source = doc.materials.find((m) => m.name === slot)
      const { metallicFactor = 0.1, roughnessFactor = 0.48 } = source?.pbrMetallicRoughness || {}
      const material =
        doc.materials.push({
          name: 'Prop ' + slot,
          pbrMetallicRoughness: { metallicFactor, roughnessFactor },
          doubleSided: slot === 'Crease'
        }) - 1
      const attributes = {
        POSITION: add(data.position, 'VEC3', true),
        NORMAL: add(data.normal, 'VEC3'),
        COLOR_0: add(data.rgb, 'VEC3'),
        JOINTS_0: add(data.joint, 'VEC4', false, 5123),
        WEIGHTS_0: add(data.weight, 'VEC4')
      }
      primitives.push({ attributes, indices: add(data.tri, 'SCALAR', false, 5125), material })
    }
    const mesh = doc.meshes.push({ name: 'Props', primitives }) - 1
    scene.nodes.push(doc.nodes.push({ name: 'Props', mesh, skin }) - 1)
  }
  return encode(doc, parts)
}
