// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import './style.css'
import { film } from './film.ts'
import { hearth } from './hearth.ts'
import { flight } from './santa.ts'
import { direction } from './direction.ts'
import { stage } from './stage.ts'
import { Binding } from './binding.ts'
import { village } from './village.ts'
import { player } from './player.ts'
import { track } from './music.ts'
import { stops } from './time.ts'

const loading = document.getElementById('loading')!
const canvas = document.querySelector<HTMLCanvasElement>('#stage')!
const yieldFrame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
async function start() {
  // Start decoding before the first interaction. Keep the player usable on
  // devices without offline Web Audio and report any failure on playback.
  void track().catch((error) => console.warn('Audio unavailable', error))
  const world = stage()
  const { scene, studio } = world
  const book = new Binding(scene, studio)
  for (const [n, i] of [0, 1, 3, 2].entries()) {
    loading.querySelector('p')!.textContent = 'Opening the book…  ' + (n + 1) + ' / 4'
    await yieldFrame()
    if (i === 2) hearth(book, studio)
    else village(book, studio, i)
  }
  for (const i of [1, 3]) flight(book, studio, i)
  const render = direction(world)
  function paint(t: number) {
    book.show(t)
    render(t)
  }
  const still = new URLSearchParams(location.search).has('still')
  // Upload every set to the GPU while the loading sheet is still in place.
  // Otherwise a new spread's first draw can stall the page mid-turn.
  for (const t of stops.slice(1, -1)) {
    paint(t)
    await yieldFrame()
  }
  const seek = player(canvas, paint, world.resize)
  if (still) Object.assign(window, { book: { seek, ...film(paint, canvas) } })
  loading.hidden = true
}
start().catch((error) => {
  console.error(error)
  loading.textContent = 'Please open the book in a browser that supports WebGL 2.'
})
