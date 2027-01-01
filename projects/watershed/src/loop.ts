// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { pinkNoise } from '../../shared/runtime/sound.ts'
import { duration, shotAt } from './flight.ts'

// Normal speed uses a single audio-clock loop. No seeking, network, or JS
// callback at the splice. For other speeds the media element preserves pitch.
export class MusicLoop {
  private context?: AudioContext
  private buffer?: Promise<AudioBuffer>
  private source?: AudioBufferSourceNode
  private gain?: GainNode
  private water?: AudioBufferSourceNode
  private noise?: AudioBuffer
  private surf?: GainNode
  private origin = 0
  private unavailable = false

  // Rapids, distant air, surf, then wind. Follow the film even across a seek.
  ambience(time: number) {
    const level = [.34, .055, .038, .095, .38, .19, .065, .04][shotAt(time)]
    this.surf?.gain.setTargetAtTime(level * (.85 + .15 * Math.sin(time * Math.PI / 2)), this.surf.context.currentTime, .28)
  }

  get position() {
    if (!this.source || !this.context) return undefined
    return (this.context.currentTime - this.origin + duration) % duration
  }

  stop() {
    if (!this.source || !this.gain || !this.context) return
    const now = this.context.currentTime
    this.gain.gain.cancelScheduledValues(now)
    this.gain.gain.setTargetAtTime(0, now, 0.004)
    this.source.stop(now + 0.025)
    this.water?.stop(now + 0.025)
    this.water = undefined
    this.surf = undefined
    this.source = undefined
    this.gain = undefined
  }

  async start(url: string, time: number, current: () => boolean) {
    if (this.unavailable || typeof AudioContext === 'undefined') return false
    try {
      const ctx = (this.context ??= new AudioContext())
      // A blocked context may never settle resume(). Let the native player
      // report autoplay denial, and retry from the music button gesture.
      if (ctx.state !== 'running') {
        if (!navigator.userActivation?.isActive) return false
        await ctx.resume()
      }
      const requested = performance.now()
      this.buffer ??= fetch(url).then(async (response) => {
        if (!response.ok) throw Error('Music unavailable')
        const decoded = await ctx.decodeAudioData(await response.arrayBuffer())
        if (Math.abs(decoded.duration - duration) > 0.08) throw Error('Unexpected music length')
        return decoded
      })
      const buffer = await this.buffer
      if (!current()) return false
      this.stop()
      const source = ctx.createBufferSource()
      source.buffer = buffer
      source.loop = true
      source.loopEnd = Math.min(duration, buffer.duration)
      const gain = ctx.createGain()
      const now = ctx.currentTime
      gain.gain.setValueAtTime(0, now)
      gain.gain.linearRampToValueAtTime(1, now + 0.015)
      source.connect(gain).connect(ctx.destination)
      const water = ctx.createBufferSource()
      water.buffer = this.noise ??= pinkNoise(ctx, 4)
      water.loop = true
      const wash = ctx.createBiquadFilter()
      wash.type = 'bandpass'
      wash.frequency.value = 780
      wash.Q.value = .55
      const surf = ctx.createGain()
      surf.gain.value = 0
      water.connect(wash).connect(surf).connect(gain)
      this.surf = surf
      this.water = water
      this.ambience(time)
      water.start(now)
      const offset = (time + (performance.now() - requested) / 1000) % duration
      source.start(now, offset)
      this.origin = now - offset
      this.source = source
      this.gain = gain
      return true
    } catch {
      // Streaming playback still works on devices without a usable decoder.
      this.unavailable = true
      this.buffer = undefined
      this.stop()
      return false
    }
  }
}
