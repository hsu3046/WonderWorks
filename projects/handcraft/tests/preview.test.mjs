import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { T, v } from '../preview/studio.js'
import { newPlayer } from '../preview/player.js'

const json = (name) => JSON.parse(fs.readFileSync('library/' + name + '.json'))
const player = await newPlayer(
  { studio: new T.Scene() },
  fs.readFileSync('library/hands.glb'),
  json('catalog'),
  json('objects')
)
function pose(id, frame, hand = 'r', pair = true, prop = true, wrist = true) {
  Object.assign(player.state, { id, frame, hand, pair, prop, wrist })
  player.apply()
  return player.actors[hand].extras.get(id)?.node
}
function gaps(side, measure) {
  const point = v(),
    gaps = {}
  player.actors[side].shell.traverse((mesh) => {
    if (!mesh.isSkinnedMesh) return
    const { position, skinIndex } = mesh.geometry.attributes
    const bones = mesh.skeleton.bones.map((b) => b.name.split('_')[0])
    for (let i = 0; i < position.count; i++) {
      const name = bones[skinIndex.getX(i)]
      if (name === 'lowerarm') continue
      point.fromBufferAttribute(position, i)
      mesh.applyBoneTransform(i, point)
      const gap = measure(point.applyMatrix4(mesh.matrixWorld))
      gaps[name] = Math.min(gaps[name] ?? Infinity, gap)
    }
  })
  return gaps
}
test('one ball follows gravity between contact frames in both directions', () => {
  for (const hand of ['l', 'r']) {
    for (const [id, start] of [
      ['Toss', 58],
      ['Catch', 38],
      ['Catch', 138]
    ]) {
      const centers = []
      for (let frame = start; frame <= start + 20; frame++) {
        centers.push(pose(id, frame, hand).getWorldPosition(v()))
      }
      for (let i = 1; i < 20; i++) {
        const acc = centers[i]
          .clone()
          .multiplyScalar(-2)
          .add(centers[i - 1])
          .add(centers[i + 1])
          .multiplyScalar(60 ** 2)
        assert.ok(acc.distanceTo(v(0, -9.81, 0)) < 1e-7)
      }
      assert.ok(Math.abs(centers[20].distanceTo(centers[0]) - 0.234) < 1e-6)
    }
    const other = hand === 'r' ? 'l' : 'r'
    for (const [id, time, side] of [
      ['Toss', 24, hand],
      ['Toss', 58, hand],
      ['Toss', 78, other],
      ['Toss', 148, other],
      ['Catch', 58, hand],
      ['Catch', 80, hand],
      ['Catch', 138, hand],
      ['Catch', 176, other]
    ]) {
      const obj = pose(id, time, hand)
      const pt = obj.getWorldPosition(v())
      const d = gaps(side, (x) => x.distanceTo(pt) * 1000 - 35 * obj.scale.x)
      assert.ok(Math.abs(Math.min(...Object.values(d))) < 0.5, [id, time, side, JSON.stringify(d)].join(' '))
    }
  }
})
test('both rope grips remain seated during each loaded pass', () => {
  for (const [id, side] of [
    ['AdvanceLine', 'r'],
    ['AdvanceLine', 'l'],
    ['FollowLine', 'l'],
    ['FollowLine', 'r']
  ]) {
    const dir = (id === 'AdvanceLine' ? 1 : -1) * (side === 'r' ? 1 : -1)
    for (const [frame, role] of [
      [8, 0],
      [43, 1],
      [77, 0],
      [98, 1],
      [125, 0],
      [157, 1],
      [174, 0]
    ]) {
      pose(id, frame, side)
      const actor = (dir === 1) === (role === 0) ? 'r' : 'l'
      const d = gaps(actor, (x) => {
        x.y *= dir
        return player.ropeClearance(x)
      })
      for (const finger of ['index', 'middle', 'ring', 'pinky', 'thumb'])
        assert.ok(Math.abs(d[finger]) < 0.65)
    }
  }
})
test('the stylus touches only during the two strokes and lifts to reseat', () => {
  for (const hand of ['l', 'r']) {
    for (const f of [0, 79, 86, 93.5, 102, 111, 128, 135, 143, 153, 181]) {
      const pen = pose('Stylus', f, hand)
      let paper
      player.root.traverseVisible((x) => {
        if (x.material?.name === 'Paper') paper = x.parent
      })
      const tip = paper.worldToLocal(pen.localToWorld(v(0, 71.5, 0)))
      const down = (f >= 86 && f <= 102) || (f >= 128 && f <= 143)
      assert.ok(down ? Math.abs(tip.z) < 0.00004 : tip.z > 0.002)
      const inv = paper.matrixWorld.clone().invert()
      const d = gaps(hand, (x) => x.applyMatrix4(inv).z)
      assert.ok(Math.min(...Object.values(d)) > 0)
    }
  }
})
test('scrubbing, hiding props and changing hands do not leak scene state into exports', () => {
  const keys = ['Catch', 'Toss', 'Stylus', 'TwistCap', 'AdvanceLine']
  const bytes = player.exportMotion(keys, 'r', true)
  for (const id of keys) {
    const start = pose(id, 78.25).matrixWorld.clone()
    pose('Flick', 56, 'l', false, false, false)
    pose('Catch', 98, 'l')
    const repeated = pose(id, 78.25)
    assert.deepEqual(repeated.matrixWorld.elements, start.elements)
    pose(id, 78.25, 'r', false, false, false)
    assert.equal(player.actors.l.shell.visible, false)
    player.root.traverseVisible((o) => {
      if (o.isMesh) assert.ok(o.isSkinnedMesh)
    })
  }
  assert.deepEqual(player.exportMotion(keys, 'r', true), bytes)
})
