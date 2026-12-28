import test from 'node:test'
import assert from 'node:assert/strict'
import { player, props, sample, takes } from '../tools/runtime.mjs'
import { T, v, parse } from '../preview/studio.js'
import { interaction } from '../preview/interaction.js'
import { unpack } from '../retarget/glb.js'
import { shape, gaps } from '../tools/contacts.mjs'

test('lower fingers hook before loading the rope and stay seated through a slide', () => {
  for (const { m, hand } of takes(['Line', 'Feed'])) {
    const line = m.id === 'Line'
    const actor = player.actors[hand]
    let caught
    for (let f = line ? 45 : 63; f <= (line ? 111 : 145); f += 0.5) {
      sample(f)
      const rope = actor.extras.get(m.id).node
      const gap = gaps(hand, shape(rope, props[m.id]))
      assert(Math.abs(gap.pinky) < 0.12, [m.id, hand, f, gap.pinky])
      if (line && f >= 49) assert(Math.abs(gap.ring) < 0.12)
      if (line && f === 49) caught = actor.hand.getWorldPosition(v())
      if (line && f === 75) assert(caught.distanceTo(actor.hand.getWorldPosition(v())) > 0.014)
    }
  }
})

test('full interaction exports restore the viewer and round-trip the loaded pose', async () => {
  const all = process.env.HANDCRAFT_ALL
  const subset = [
    'Line',
    'AdvanceLine',
    'Stylus',
    'Cup',
    'Case',
    'CarryBar',
    'Toss',
    'CatchAndRecover',
    'Fidget'
  ]
  for (const { m, hand, name } of takes(all ? [] : subset)) {
    const f = Math.min(m.frames - 1, 75)
    sample(f)
    const old = { ...player.state }
    const bytes = interaction(player, props)
    assert.deepEqual(player.state, old)
    const { doc } = unpack(bytes)
    const clip = doc.animations[0]
    assert.equal(clip.name, name)
    assert.deepEqual(clip.extras.events, m.events)
    const rig = await parse(bytes.buffer)
    assert.equal(rig.animations.length, 1)
    const mixer = new T.AnimationMixer(rig.scene)
    mixer.clipAction(rig.animations[0]).setLoop(T.LoopOnce, 1).play().clampWhenFinished = true
    for (const frame of [...new Set([0, f, m.frames - 1, ...m.events.map((e) => e.frame)])].sort(
      (a, b) => a - b
    )) {
      sample(frame)
      mixer.setTime(frame / 60)
      rig.scene.updateMatrixWorld(true)
      for (const a of Object.values(player.actors)) {
        assert.equal(!!rig.scene.getObjectByName(a.shell.name), a.shell.visible)
        if (!a.shell.visible) continue
        a.fore.traverse((b) => {
          if (!b.isBone) return
          const joint = rig.scene.getObjectByName(b.name)
          assert(joint.scale.distanceTo(b.scale) < 0.000002, name + ' ' + frame + ' ' + b.name + ' scale')
          const delta = joint.getWorldPosition(v()).distanceTo(b.getWorldPosition(v()))
          assert(delta < 0.000002, name + ' ' + frame + ' ' + b.name + ' ' + delta)
        })
      }
      if (m.id === 'Line' || m.id === 'Feed') {
        const rope = player.actors[hand].extras.get(m.id).node.children[0]
        const p = rope.geometry.attributes.position
        const halfway = rope.localToWorld(
          v()
            .fromBufferAttribute(p, 80 * 49)
            .lerp(v().fromBufferAttribute(p, 80 * 49 + 24), 0.5)
        )
        const joint = rig.scene.getObjectByName('rope_048')
        assert(joint.getWorldPosition(v()).distanceTo(halfway) < 0.000002)
      }
    }
    mixer.stopAllAction()
    mixer.uncacheRoot(rig.scene)
    rig.scene.traverse((o) => {
      if (o.isMesh) {
        o.geometry.dispose()
        o.material.dispose()
        o.skeleton?.dispose()
      }
    })
  }
})
