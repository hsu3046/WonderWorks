// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { createSound } from '../runtime/sound'
import { url, type Library } from './library'
import { clips, macroSounds } from './macro'
import type { Colony } from './colony'
import type { Terrain } from './world'
import type { Observer } from './view'
import { smooth } from './world'

type Sample = { outside: number; effects: number; moving: number; volume: number; music: number; time: number; ant: boolean }
export function soundscape(
  button: HTMLButtonElement,
  eye: Observer,
  colony: Colony,
  terrain: Terrain,
  specimens: Library['rest'],
  volume: HTMLInputElement,
  effects: HTMLInputElement,
  music: HTMLInputElement,
) {
  const audio = createSound<Sample>(
    button,
    (mixer) => {
      // The piece plays whole. Its quiet ending crosses into the next opening.
      const theme = mixer.playlist([url('sound/queens-chamber.m4a')])
      const wind = mixer.loop(url('sound/wind.mp3'), 20)
      const birds = mixer.loop(url('sound/birds.mp3'), 31)
      const insects = mixer.loop(url('sound/insects.mp3'), 21)
      const voices = new Map(
        Object.entries(clips).map(([key, n]) => {
          const ext = key === 'leaf' ? 'm4a' : 'mp3'
          const files = Array.from({ length: n }, (_, i) => url(`sound/${key}-${i + 1}.${ext}`))
          return [key, mixer.takes(...files)]
        }),
      )
      const nearby = macroSounds(eye, colony, terrain, specimens, (effect, take) => {
        if (!voices.get(effect)!(take) && effect === 'foot')
          mixer.burst({
            level: take.level * 0.17,
            hz: 1180,
            to: 473,
            length: 0.077,
            pan: take.pan,
            filter: 'bandpass',
          })
      })
      const air = mixer.noise({ filter: 'lowpass', hz: 800 })
      const burrow = mixer.noise({ filter: 'bandpass', hz: 175, q: 0.74 })
      return (s, prev) => {
        const w = s.outside,
          v = s.volume
        const gust = 0.82 + 0.1 * Math.sin(s.time * 0.315) + 0.08 * Math.cos(s.time * 0.65)
        // Seen through the glass the nest is a quiet thing on a table. The wind
        // recording is steady broadband noise, so there it is only a breath.
        wind.level(v * (s.ant ? 0.19 + 0.38 * w : 0.05 * w) * gust, 0.48)
        wind.tone(510 + w * 2890, 0.33)
        birds.level(v * 0.24 * w, 0.54)
        birds.tone(882 + 7800 * w, 0.48)
        birds.pan(0.28 * Math.sin(s.time * 0.23))
        insects.level(v * (0.032 + w * (s.ant ? 0.29 : 0.13)), 0.42)
        insects.tone(830 + 8300 * w, 0.31)
        air.level(wind.ready ? 0 : 0.027 * v)
        burrow.level((s.ant ? 0.058 : 0.02) * v, 0.5)
        burrow.tone(146 + 39 * gust + 24 * s.moving, 0.27)
        if (s.music > 0) theme.play()
        theme.level(0.55 * s.music, 0.4)
        nearby(s.time, s.effects, prev === s)
      }
    },
    { room: 0.19, volume: 0.82, toggleFade: 0.18, onDemand: true },
  )
  return (active: boolean, time: number) =>
    audio.update(active, () => ({
      ant: eye.ant,
      time,
      effects: effects.valueAsNumber,
      volume: Number(volume.value),
      music: music.valueAsNumber,
      outside: eye.ant
        ? 0.065 + 0.6 * smooth(12, 34, eye.pawn.y)
        : 0.46 + 0.39 * smooth(30, 115, eye.viewHeight) + 0.15 * smooth(7, 30, eye.current.y),
      moving: smooth(0, 6, eye.speed),
    }))
}
