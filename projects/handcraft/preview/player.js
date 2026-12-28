import { pairable, handSign, wave, load } from './contact.js'
import { dynamics, carry } from './dynamics.js'
import { ballMotion, companion, fitSleeve } from './ball.js'
import { T, v, parse, prepare } from './studio.js'
import { pack, motions, unpack } from '../retarget/glb.js'
import { adapter } from '../retarget/adapter.js'
import { sequence } from './sequence.js'
import { effort, applyPressure, pickup, brace, seatPalm } from './pressure.js'
import seat from '../library/seat.json' with { type: 'json' }
import { tripodGrip } from './stylus.js'
import { buildProp } from './objects.js'
const PI = Math.PI,
  axis = v(0, 1, 0)
const quat = () => new T.Quaternion()
const clamp = (x, a, b) => Math.max(a, Math.min(b, x))
const ease = (x, a, b) => {
  const t = clamp((x - a) / (b - a), 0, 1)
  return t * t * (3 - 2 * t)
}
const fade = (x, a, b, c, d) => ease(x, a, b) * ease(x, d, c)
const right = v(1, 0, 0)
const q0 = quat(),
  q1 = quat(),
  q2 = quat()
const opposite = (s) => (s === 'l' ? 'r' : 'l')
const svgAngle = Math.PI / 180
const keys = ['index', 'middle', 'ring', 'pinky', 'thumb']
function at(buf, t, out) {
  const n = buf.length / 4,
    j = Math.min(Math.floor(t), n - 2)
  return out
    .fromArray(buf, j * 4)
    .slerp(q0.fromArray(buf, j * 4 + 4), t - j)
    .normalize()
}
function geomForActors(gl, bank) {
  const nodes = []
  for (const [obj, def] of gl.parser.associations) if (def.nodes != null) nodes[def.nodes] = obj
  for (const [i, n] of bank.doc.nodes.entries()) nodes[i] ??= gl.scene.getObjectByName(n.name)
  return nodes
}
function sample(clip, nodes, f) {
  for (const { node, values } of clip.keys) at(values, f, nodes[node].quaternion)
}
function wrap(clip, nodes, id, frame) {
  const line = id === 'Line'
  const atGrip = line ? 68 : 72
  const blend = line
    ? {
        pinky: fade(frame, 30, 45, 114, 135),
        ring: fade(frame, 33, 49, 109, 130),
        middle: fade(frame, 41, 55, 107, 125),
        index: fade(frame, 46, 59, 105, 119),
        thumb: fade(frame, 48, 60, 105, 117)
      }
    : {
        pinky: fade(frame, 42, 61, 146, 163),
        ring: fade(frame, 47, 63, 149, 162) * 0.79,
        middle: fade(frame, 51, 64, 146, 159) * 0.42
      }
  for (const { node, values } of clip.keys) {
    const bone = nodes[node]
    const t = blend[bone.name.split('_')[0]]
    if (t) bone.quaternion.slerp(q2.fromArray(values, atGrip * 4).normalize(), t)
  }
}
function seatFingers(actor, id, f) {
  const curves = seat[id + '_' + actor.side]
  if (!curves) return
  for (const [i, data] of curves.entries()) {
    if (!data) continue
    const [first, frames] = data
    const k = f - first
    if (k < 0 || k > frames.length / 3 - 1) continue
    const read = (t, q) => {
      const j = t * 3,
        x = frames[j] / 1e5,
        y = frames[j + 1] / 1e5,
        z = frames[j + 2] / 1e5
      return q.set(x, y, z, Math.sqrt(1 - x * x - y * y - z * z))
    }
    const lo = Math.floor(k),
      hi = Math.ceil(k)
    const turn = read(lo, q1).slerp(read(hi, q2), k - lo)
    actor.tips[i].parent.parent.quaternion.multiply(turn)
  }
}
function paintGlove(gl, bank, rig) {
  const nodes = geomForActors(gl, bank)
  const targets = new Set(rig.target.map.map((j) => nodes[j]))
  const wrist = nodes[rig.target.map[0]],
    parent = wrist.parent
  const field = new Set(targets)
  wrist.traverse((k) => field.add(k))
  const world = rig.target.refs[0].position
  const length = rig.target.refs[4].position.distanceTo(world)
  const height = 0.102 / length
  const swatch = new T.MeshStandardMaterial({
    color: 0xddd9ce,
    roughness: 0.51,
    metalness: 0.055,
    side: T.DoubleSide
  })
  let total = 0
  gl.scene.traverse((node) => {
    if (node.isLight || node.isCamera) {
      node.visible = false
      return
    }
    if (!node.isMesh) return
    if (!node.isSkinnedMesh) {
      node.visible = false
      return
    }
    const { geometry: g, skeleton } = node
    const { position: p, skinIndex: j, skinWeight: w } = g.attributes
    const allowed = Uint8Array.from(skeleton.bones.map((k) => (field.has(k) ? 2 : k === parent ? 1 : 0)))
    const visible = new Uint8Array(p.count)
    const point = v()
    for (let i = 0; i < p.count; i++) {
      let k = 0
      for (let l = 1; l < 4; l++) if (w.getComponent(i, l) > w.getComponent(i, k)) k = l
      const level = allowed[j.getComponent(i, k)]
      visible[i] =
        level === 2 ||
        (level === 1 &&
          point.fromBufferAttribute(p, i).applyMatrix4(node.matrixWorld).distanceTo(world) * height < 0.126)
          ? 1
          : 0
    }
    const index = g.index?.array || Array.from({ length: p.count }, (_, k) => k)
    const select = []
    for (let i = 0; i < index.length; i += 3) {
      const a = index[i],
        b = index[i + 1],
        c = index[i + 2]
      if (visible[a] || visible[b] || visible[c]) select.push(a, b, c)
    }
    if (!select.length) {
      node.visible = false
      return
    }
    const temp = g.clone()
    temp.clearGroups()
    temp.setIndex(select)
    node.geometry = temp
    node.material = swatch
    node.castShadow = node.receiveShadow = true
    node.frustumCulled = false
    total += select.length / 3
  })
  if (!total) throw Error('No weighted hand surface found. Try a skinned GLB including its mesh.')
  const model = new T.Group()
  model.add(gl.scene)
  model.scale.setScalar(height)
  model.quaternion.copy(rig.align).invert()
  model.position.copy(world).negate().applyQuaternion(model.quaternion).multiplyScalar(height)
  return { model, nodes, rig, wrist, neutral: wrist.quaternion.clone(), curves: new Map() }
}
function driveRing(entry, role, side, f) {
  const turn = quat(),
    at = v()
  const sign = side === 'r' ? 1 : -1
  if (entry.layout === 'opposed') {
    turn.setFromAxisAngle(axis, role ? PI : 0)
    at.set(0.041 + 0.075 * ease(f, 23, 173), 0.014 * fade(f, 29, 91, 119, 189), 0)
  }
  if (entry.layout === 'bar') {
    const tension = load(f, 101, 129, 151, 181)
    const rebound = tension * (0.012 * wave(f, 121, 12) - 0.005 * wave(f, 154, 9))
    turn.setFromAxisAngle(
      v(1, 0, 0),
      -PI / 2 + sign * (role ? -1 : 1) * (0.038 * tension + 0.014 * wave(f, 112, 14) * tension)
    )
    at.set(0.099 + 0.017 * tension, -0.064 + 0.093 * tension - rebound, 0)
  }
  if (entry.layout === 'line') {
    at.set(0.105, 0, -0.043)
  }
  if (entry.layout === 'cap') {
    const opening = role
      ? 40 * ease(f, 61, 85) - 38 * ease(f, 85, 111) + 46 * ease(f, 114, 148)
      : 6 * fade(f, 42, 87, 139, 174)
    turn.setFromAxisAngle(axis, opening * svgAngle)
    const distance = (role ? 0.0725 : 0.0747) + (role ? 0.05 * ease(f, 138, 194) : 0)
    at.set(
      0.1 + (role ? 0.043 * ease(f, 165, 197) : 0),
      -sign * distance,
      -0.042 + (role ? 0.017 * ease(f, 148, 197) : 0)
    )
  }
  return { turn, at }
}
function nearestPad(s, f) {
  if (!s.pads) return null
  const i = Math.min(s.pads.length - 2, Math.floor(f)),
    a = f - i
  return s.pads[i].map((p, j) => p.map((v, k) => T.MathUtils.lerp(v, s.pads[i + 1][j][k], a)))
}
function dispose(root) {
  const seen = new Set()
  root.traverse((x) => {
    if (x.geometry) x.geometry.dispose()
    if (x.isSkinnedMesh && !seen.has(x.skeleton)) {
      x.skeleton.dispose()
      seen.add(x.skeleton)
    }
    for (const m of Array.isArray(x.material) ? x.material : [x.material]) {
      if (!m || seen.has(m)) continue
      seen.add(m)
      for (const t of Object.values(m)) if (t?.isTexture) t.dispose()
      m.dispose()
    }
  })
  root.removeFromParent()
}
export async function newPlayer(stage, bytes, catalog, props) {
  const joined = sequence(unpack(bytes), catalog, props)
  const source = joined.bank
  props = { ...props, [joined.item.id]: joined.prop }
  const base = pack(source, [])
  const anim = motions(source)
  const gl = await parse(base.buffer)
  const root = prepare(gl.scene)
  const nodes = geomForActors(gl, source)
  stage.studio.add(root)
  const actors = {},
    lookup = new Map(catalog.takes.map((a) => [a.id, a.interaction ? { ...a, ...a.interaction } : a]))
  lookup.set(joined.item.id, joined.item)
  let target = null
  const state = { id: 'Loop', hand: 'r', pair: true, prop: true, wrist: true, frame: 81, showTarget: false }
  for (const side of 'lr') {
    const by = (k) => root.getObjectByName(k + '_' + side)
    const fore = by('lowerarm')
    const hand = by('hand')
    const shell = by('Shell')
    const tips = keys.map((k) => by(k + '_03'))
    actors[side] = { side, fore, hand, shell, tips, rest: fore.quaternion.clone(), extras: new Map() }
  }
  for (const side of 'lr') {
    sample(anim.get(lookup.get('Rest').handClips[side]), nodes, 18)
    actors[side].restPose = fitSleeve(actors[side])
  }
  const forces = dynamics(root, actors)
  function item(id, side, s) {
    const actor = actors[side]
    if (!actor.extras.has(id)) {
      const p = buildProp(s)
      actor.hand.add(p.holder)
      actor.extras.set(id, p)
    }
    return actor.extras.get(id)
  }
  function role(m, side, f, pair) {
    const { fore, hand, shell, rest } = actors[side],
      s = props[m.id]
    shell.visible = true
    const clip = anim.get(m.handClips[side])
    sample(clip, nodes, f)
    if (m.id === 'Line' || m.id === 'Feed') wrap(clip, nodes, m.id, f)
    if (m.id === 'TwistCap' || m.id === 'Case') {
      const cap = m.id === 'TwistCap'
      const mix = cap ? fade(f, 49, 61, 63, 71) : fade(f, 65, 76, 79, 89) + fade(f, 134, 144, 146, 155)
      for (const { node, values } of clip.keys) {
        const bone = nodes[node]
        if (bone.name.startsWith(cap ? 'index_' : 'middle_'))
          bone.quaternion.slerp(q2.fromArray(values, (cap ? 65 : f < 110 ? 81 : 142) * 4).normalize(), mix)
      }
    }
    if (state.seat !== false) seatFingers(actors[side], m.id, f)
    const force = state.seat === false ? 0 : effort(m, f)
    if (state.wrist) sample(anim.get(m.wristClips[side]), nodes, f)
    else hand.quaternion.identity()
    fore.position.set(0, 0, 0)
    fore.quaternion.copy(rest)
    if (!s) {
      applyPressure(actors[side], m.id, f, false)
      return
    }
    const p = item(m.id, side, s)
    p.sample(f, side, nearestPad(s, f), m.id)
    p.node.position.z -= seatPalm(m.id, force)
    if (m.id === 'Stylus') tripodGrip(actors[side], p.node, f)
    applyPressure(actors[side], m.id, f, state.seat !== false && !state.fitting)
    const sync = m.synchronization
    const lifting = ['Case', 'Cup', 'Loop'].includes(m.id)
    if (lifting || sync?.layout === 'bar') {
      const height = p.node.position.z - s.center[2]
      if (height > 27) p.node.position.z -= 0.75 * (height - 27) * ease(height, 27, 66)
    }
    const double = sync && (pair || sync.layout === 'line' || sync.layout === 'cap' || sync.layout === 'bar')
    p.holder.visible =
      state.prop &&
      sync?.layout !== 'line' &&
      (!double || sync.role === 0 || sync.layout === 'cap' || (sync.layout === 'bar' && !pair))
    const pos = p.node.position.clone().multiply(p.holder.scale)
    const home = v(...s.center)
      .multiply(p.holder.scale)
      .applyQuaternion(rest)
    let desired = home
    if (double) {
      const { turn, at } = driveRing(sync, sync.role, side, f)
      desired = at
      fore.quaternion.copy(turn).multiply(rest).multiply(q1.copy(hand.quaternion).invert())
    } else if (lifting) {
      desired = pickup(actors[side], m.id, f, home)
    } else if (s.attachment === 'fixed') {
      const roll =
        m.id === 'RollGrip'
          ? 0.39 * fade(f, 14, 43, 66, 102)
          : m.id === 'Dial'
            ? svgAngle * (26 * ease(f, 61, 85) - 23 * ease(f, 84, 100) + 19 * ease(f, 118, 143))
            : 0
      const pivot = quat().setFromAxisAngle(axis, roll)
      if (m.id === 'Feed') {
        const t = 0.028 * (ease(f, 91, 122) - 0.5)
        const line = v(0.173648, 0.984808, 0).applyQuaternion(rest)
        desired.addScaledVector(line, t)
      }
      fore.quaternion.copy(pivot).multiply(rest).multiply(q1.copy(hand.quaternion).invert())
    } else if (m.id === 'Toss' || m.id === 'Catch') {
      return
    } else {
      const manual = pos.clone().applyQuaternion(hand.quaternion).applyQuaternion(rest)
      desired = carry(m.id, f, home, manual)
    }
    if (state.wrist) brace(actors[side], m, f, force)
    fore.position.copy(desired).sub(pos.applyQuaternion(hand.quaternion).applyQuaternion(fore.quaternion))
  }
  function apply(id = state.id, frame = state.frame, side = state.hand) {
    const m = lookup.get(id)
    const f = clamp(frame, 0, m.frames - 1)
    const pair = state.pair && pairable(m) && !state.showTarget
    for (const a of Object.values(actors)) {
      a.shell.visible = false
      a.restPose.casing.visible = false
      for (const o of a.extras.values()) o.holder.visible = false
    }
    if (target && state.showTarget) {
      const rig = getCustom(side)
      for (const o of Object.values(target.variants)) o.model.visible = rig === o
      rig.wrist.quaternion.copy(rig.neutral)
      const k = m.handClips[side] + (state.wrist ? 'W' : '')
      if (!rig.curves.has(k)) rig.curves.set(k, rig.rig.track(m.handClips[side], state.wrist))
      sample(rig.curves.get(k), rig.nodes, f)
    } else {
      if (target) for (const o of Object.values(target.variants)) o.model.visible = false
      role(m, side, f, pair)
      if (m.id === 'Catch' || m.id === 'Toss') {
        if (pair) {
          const [id2, frame2] = companion(m.id, f)
          role(lookup.get(id2), opposite(side), frame2, false)
        }
        ballMotion(actors, m, f, side, pair, state)
      } else if (pair) role(lookup.get(m.partner), opposite(side), f, true)
    }
    forces.apply(m, f, side, pair, state)
    stage.studio.updateMatrixWorld(true)
    return m
  }
  function getCustom(s) {
    if (!target?.variants[s])
      throw Error('This skeleton does not include a mapped ' + (s === 'r' ? 'right' : 'left') + ' hand.')
    return target.variants[s]
  }
  function remove() {
    if (target) for (const o of Object.values(target.variants)) dispose(o.model)
    target = null
    state.showTarget = false
  }
  async function importRig(raw, params = {}, title = 'Imported hand') {
    const data = unpack(raw)
    if (!Array.isArray(data.doc.skins) || !data.doc.skins.length)
      throw Error('Use a skinned character or hand skeleton.')
    if (data.doc.nodes.length > 18000) throw Error('Use a single character with fewer than 18,000 nodes.')
    const tiny = pack(data, [])
    const variants = {},
      errors = []
    for (const s of 'lr') {
      try {
        const rig = adapter(source, data, s, params)
        const model = await parse(tiny.buffer.slice(0))
        model.scene.updateMatrixWorld(true)
        variants[s] = paintGlove(model, data, rig)
      } catch (e) {
        errors.push(e.message)
      }
    }
    if (!Object.keys(variants).length) throw Error(errors.join(' '))
    remove()
    for (const { model } of Object.values(variants)) stage.studio.add(model)
    target = { variants, data, title }
    if (!variants[state.hand]) state.hand = opposite(state.hand)
    state.showTarget = true
    apply()
    return { sides: Object.keys(variants), title }
  }
  function exportMotion(keys, side, wrist, custom = false) {
    const clips = keys.map((id) => {
      const m = lookup.get(id),
        k = m.handClips[side]
      if (custom) return getCustom(side).rig.track(k, wrist)
      const a = anim.get(k)
      if (!wrist) return a
      return {
        name: k + '_with_wrist',
        extra: { ...a.extra, mask: 'full' },
        keys: [...anim.get(m.wristClips[side]).keys, ...a.keys]
      }
    })
    return pack(custom ? target.data : source, clips)
  }
  function focus() {
    const m = lookup.get(state.id)
    const which = actors[state.hand]
    const palm = which.hand.getWorldPosition(v())
    const mid = which.tips[1].getWorldPosition(v())
    const blend = palm.lerp(mid, 0.565)
    const duet = state.pair && m.partner && !state.showTarget
    if (state.showTarget) return [0.057, 0, -0.018]
    if (m.id === 'Cup' || m.id === 'Case') return [0.067, m.id === 'Cup' ? -0.007 : -0.025, 0]
    if (m.id === 'Loop') return [0.072, -0.035, 0]
    if (m.synchronization?.layout === 'bar') return [0.071, -0.02, 0]
    if (['Rail', 'Handle', 'RollGrip'].includes(m.id)) return [0.069, -0.005, -0.023]
    if (m.id === 'Toss' || m.id === 'Catch') {
      return state.pair ? [0, -0.015, 0] : [-0.105 * handSign(state.hand), -0.022, 0]
    }
    if (m.synchronization?.layout === 'line')
      return [
        0.08,
        duet ? -0.034 * handSign(state.hand) * (m.synchronization.role ? -1 : 1) : palm.y * 0.7,
        -0.04
      ]
    if (m.id === 'Stylus') return [0.028 * handSign(state.hand), 0.042, 0]
    if (m.id === 'Pinch') return [0.105, 0.021 * handSign(state.hand), -0.046]
    if (m.id === 'Cover') return [0.103, 0.012 * handSign(state.hand), -0.032]
    if (m.id === 'Drum') return [0.112, 0, -0.045]
    if (m.group === 'Climbing') return blend.lerp(v(0.087, 0, -0.02), 0.68).toArray()
    if (duet) {
      const o = actors[opposite(state.hand)].hand.getWorldPosition(v())
      return blend
        .lerp(o, 0.39)
        .lerp(v(0.067, 0, -0.025), 0.6)
        .toArray()
    }
    const prop = which.extras.get(m.id)
    if (prop?.holder.visible && m.id !== 'Toss' && m.id !== 'Catch') {
      blend.lerp(prop.node.getWorldPosition(v()), m.id === 'Loop' ? 0.36 : 0.22)
    }
    return blend.toArray()
  }
  return {
    state,
    catalog,
    lookup,
    root,
    actors,
    source,
    anim,
    apply,
    ropeClearance: forces.clearance,
    focus,
    importRig,
    remove,
    exportMotion,
    sequence: joined.item,
    custom: () => target
  }
}
