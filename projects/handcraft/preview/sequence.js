import { unpack, pack, motions } from '../retarget/glb.js'
import recipe from '../examples/recover.json' with { type: 'json' }

export function sequence(source, catalog, props) {
  const anim = motions(source)
  const order = recipe.sequence.map((id) => catalog.takes.find((m) => m.id === id))
  const parts = [],
    events = [],
    contacts = [],
    path = []
  let start = 0,
    localSyncFrame
  for (const [i, m] of order.entries()) {
    if (i && order[i - 1].exit !== m.entry) throw Error('Incompatible sequence transitions.')
    const end = start + m.frames - 1
    parts.push({ action: m.id, start, end })
    const s = props[m.id]
    path.push(...s.path.slice(i ? 1 : 0))
    for (const e of m.events) {
      const hit = start + e.frame
      if (i === recipe.sync.part && e.label === recipe.sync.event) localSyncFrame = hit
      events.push({ ...e, frame: hit, action: m.id, part: i })
    }
    for (const w of m.contacts)
      contacts.push({ ...w, action: m.id, first: start + w.first, last: start + w.last })
    start = end
  }
  if (localSyncFrame == null) throw Error('Missing synchronization marker.')
  const frames = start + 1,
    rate = catalog.rate
  const id = recipe.name,
    hostSyncFrame = recipe.sync.targetFrame
  const data = {
    id,
    parts,
    contacts,
    events,
    entry: order[0].entry,
    exit: order.at(-1).exit,
    rate,
    frames,
    localSyncFrame,
    hostSyncFrame,
    startOnHost: hostSyncFrame - localSyncFrame,
    loop: false,
    group: 'Climbing',
    label: 'Catch and recover',
    description:
      'Five clips in sequence. Start on frame ' +
      (hostSyncFrame - localSyncFrame) +
      ' of a 60 fps shot to close the hand on frame ' +
      hostSyncFrame +
      '.'
  }
  const item = { ...data, duration: start / rate, handClips: {}, wristClips: {}, prop: order[0].prop }
  const time = Float32Array.from({ length: frames }, (_, i) => i / rate)
  for (const side of 'lr') {
    for (const layer of ['handClips', 'wristClips']) {
      const mask = layer === 'handClips' ? 'fingers' : 'wrist'
      const name = id + '_' + side + (mask === 'wrist' ? '_wrist' : '')
      item[layer][side] = name
      const all = order.map((m) => anim.get(m[layer][side]))
      const keys = all[0].keys.map(({ node }) => {
        const values = new Float32Array(frames * 4)
        let offset = 0
        for (const [i, clip] of all.entries()) {
          const q = clip.keys.find((t) => t.node === node).values
          let sign = 1
          if (i) {
            let dot = 0
            for (let k = 0; k < 4; k++) dot += values[offset - 4 + k] * q[k]
            if (Math.abs(dot) < 0.999999) throw Error('Mismatched boundary pose')
            if (dot < 0) sign = -1
          }
          for (let k = i ? 4 : 0; k < q.length; k++) values[offset++] = q[k] * sign
        }
        return { node, times: time, values }
      })
      anim.set(name, { name, keys, extra: { ...data, side, mask } })
    }
  }
  const prop = { ...props[order[0].id], path }
  return { item, prop, bank: unpack(pack(source, [...anim.values()])) }
}
