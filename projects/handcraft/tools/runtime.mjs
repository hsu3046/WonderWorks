import fs from 'node:fs'
import { newPlayer } from '../preview/player.js'
import { T } from '../preview/studio.js'

const read = (name) => fs.readFileSync('library/' + name)
export const props = JSON.parse(read('objects.json'))
export const player = await newPlayer(
  { studio: new T.Scene() },
  read('hands.glb'),
  JSON.parse(read('catalog.json')),
  props
)
props[player.sequence.id] = props.TakeHold
export function* takes(filter = []) {
  for (const m of player.lookup.values()) {
    if (filter.length && !filter.includes(m.id)) continue
    for (const hand of 'rl') {
      Object.assign(player.state, { id: m.id, hand, pair: true, wrist: true, prop: true, showTarget: false })
      yield { m, hand, name: 'HC_' + m.id + '_' + hand }
    }
  }
}
export function sample(frame) {
  player.state.frame = frame
  player.apply()
}
