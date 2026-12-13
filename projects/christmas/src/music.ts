// SPDX-License-Identifier: GPL-3.0-only
import { encodeWav16 } from '../vendor/paper-sound.js'
import { duration, pivots, songOffset, starAt } from './time.ts'
import { christmas, fadeClip, leaves, manualPages, openingBells, place, starChime } from './foley.ts'
import carol from './audio/tap-tap-tap.mp3?inline'
import opening from './audio/open.mp3?inline'
import first from './audio/turn-1.mp3?inline'
import second from './audio/turn-2.mp3?inline'
import third from './audio/turn-3.mp3?inline'
import closing from './audio/close.mp3?inline'
import bells from './audio/bells.mp3?inline'
import fire from './audio/hearth.mp3?inline'
import chime from './audio/chime.mp3?inline'
import knocks from './audio/knocks.mp3?inline'

// The film and browser share this mix. Keep the individual sheets available
// so the reader can turn a page while the vocal is paused.
async function compose() {
  const sampleRate = 44100
  const ctx = new OfflineAudioContext(2, 1, sampleRate)
  const clips = await Promise.all(
    [carol, bells, fire, chime, knocks, opening, first, second, third, closing].map((url) => {
      const bytes = Uint8Array.from(atob(url.split(',')[1]), (c) => c.charCodeAt(0))
      return ctx.decodeAudioData(bytes.buffer)
    }),
  )
  const [song, jingle, hearth, chimes, taps, ...pages] = clips
  // Let the heavy boards settle longer than the thin leaves.
  for (const [index, page] of pages.entries()) {
    fadeClip(page, index === 0 || index === pages.length - 1 ? [0.23, 0.31] : [0.18, 0.3])
  }
  const mix = ctx.createBuffer(2, duration * sampleRate, sampleRate)
  const clip = (seconds: number) => ctx.createBuffer(2, Math.round(seconds * sampleRate), sampleRate)
  const cover = clip(3.51),
    shortCover = clip(1.72),
    star = clip(3.6)
  openingBells(cover, jingle)
  openingBells(shortCover, jingle)
  starChime(star, chimes)
  // Align the three wooden knocks with the consonants at 8.04, 8.73 and 9.39 s.
  place(mix, taps, 8.005, 0.435, 1, 0, 0, [0.006, 0.11])
  place(mix, cover, 0.04, 1)
  place(mix, star, starAt, 1)
  place(mix, song, songOffset, 0.64)
  christmas(mix, jingle, hearth)
  for (const [i, mark] of pivots.entries()) {
    // Keep the original front sheet only for turning back to the cover.
    if (i === 0) continue
    const { lead, gain, rate } = leaves[i]
    place(mix, pages[i], mark - lead, gain, rate, 0.38, -0.38)
  }
  return { mix, pages, shortCover, star }
}
let recording: ReturnType<typeof compose> | undefined
export const track = () => (recording ??= compose())
export async function wav() {
  return encodeWav16((await track()).mix)
}
export class Music {
  private context?: AudioContext
  private playing?: AudioBufferSourceNode
  private sheets: AudioBufferSourceNode[] = []
  private output?: GainNode
  private start = 0
  private generation = 0
  enabled = true
  silence() {
    this.generation++
    // A seek, mute or second gesture can interrupt a bell halfway through.
    // Release the old mix independently, even if a new turn starts immediately.
    if (this.context && this.output) {
      const now = this.context.currentTime
      const stopAt = now + 0.085
      const level = this.output.gain
      const current = level.value
      level.cancelScheduledValues(now)
      level.setValueAtTime(current, now)
      level.setTargetAtTime(0, now, 0.014)
      this.playing?.stop(stopAt)
      for (const node of this.sheets) node.stop(stopAt)
      this.output = undefined
    }
    this.playing = undefined
    this.sheets = []
  }
  async sync(seek: () => number, active: boolean, destination?: number, revealStar = false) {
    this.silence()
    if (!this.enabled || (!active && destination === undefined && !revealStar)) return
    const id = this.generation
    const ctx = (this.context ??= new AudioContext())
    await ctx.resume()
    const { mix, pages, shortCover, star } = await track()
    if (id !== this.generation) return
    const t = seek()
    if (t >= duration && destination === undefined && !revealStar) return
    const output = ctx.createGain()
    this.output = output
    output.gain.setValueAtTime(0, ctx.currentTime)
    output.gain.linearRampToValueAtTime(1, ctx.currentTime + 0.052)
    output.connect(ctx.destination)
    if (revealStar) {
      this.playCue(ctx, output, star)
      return
    }
    if (destination !== undefined) {
      for (const { index, delay, backward, rate } of manualPages(
        t,
        destination,
        pages.map((p) => p.duration),
      )) {
        if (index === 0 && !backward) {
          this.playCue(ctx, output, shortCover)
          continue
        }
        const node = ctx.createBufferSource()
        const gain = ctx.createGain(),
          pan = ctx.createStereoPanner()
        const when = ctx.currentTime + delay
        node.buffer = pages[index]
        node.playbackRate.value = rate
        gain.gain.value = leaves[index].gain * 0.63
        const side = backward ? -0.38 : 0.38
        pan.pan.setValueAtTime(side, when)
        pan.pan.linearRampToValueAtTime(-side, when + node.buffer.duration / node.playbackRate.value)
        node.connect(gain).connect(pan).connect(output)
        node.start(when)
        this.sheets.push(node)
      }
      return
    }
    this.playing = ctx.createBufferSource()
    this.playing.buffer = mix
    this.playing.connect(output)
    this.start = ctx.currentTime - t
    this.playing.start(0, t)
  }
  private playCue(ctx: AudioContext, output: GainNode, clip: AudioBuffer) {
    const node = ctx.createBufferSource()
    node.buffer = clip
    node.connect(output)
    node.start()
    this.sheets.push(node)
  }
  time() {
    return this.context && this.playing ? this.context.currentTime - this.start : undefined
  }
}
