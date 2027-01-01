// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { MusicLoop } from './loop.ts'
import { duration } from './flight.ts'

export function createScore(audio: HTMLAudioElement, button: HTMLButtonElement) {
  const loop = new MusicLoop()
  const label = button.querySelector('span')!
  let state: 'on' | 'off' | 'blocked' | 'failed' = 'on'
  let generation = 0
  let lastCheck = 0

  function display() {
    const enabled = state === 'on'
    const action = enabled ? 'Mute music' : state === 'failed' ? 'Retry music' : 'Play music'
    label.textContent = action
    button.title = action + ' (M)'
    button.setAttribute('aria-label', action)
    button.dataset.state = state
  }

  function pause() {
    generation++
    loop.stop()
    audio.pause()
  }

  function failed() {
    pause()
    state = 'failed'
    display()
  }

  // Keep visual playback independent of a denied autoplay request, a slow
  // audio decoder or an unavailable file. A button press retries in a gesture.
  function sync(time: number, rate: number, running: boolean) {
    if (state !== 'on' || !running) {
      pause()
      return
    }
    const ticket = ++generation
    if (rate === 1 && typeof AudioContext !== 'undefined') {
      audio.pause()
      void loop
        .start(audio.src, time, () => ticket === generation)
        .then((started) => {
          if (!started && ticket === generation) stream(time, rate, ticket)
        })
    } else {
      loop.stop()
      stream(time, rate, ticket)
    }
  }

  function stream(time: number, rate: number, ticket: number) {
    try {
      if (audio.playbackRate !== rate) audio.playbackRate = rate
      if (audio.paused || Math.abs(audio.currentTime - time) > 0.06) audio.currentTime = time
      if (audio.paused) {
        void audio.play().catch((error: unknown) => {
          if (generation !== ticket) return
          if (error instanceof DOMException && error.name === 'NotAllowedError') {
            state = 'blocked'
            display()
          } else failed()
        })
      }
    } catch {
      failed()
    }
  }

  function toggle() {
    if (state === 'failed') audio.load()
    state = state === 'on' ? 'off' : 'on'
    display()
  }

  // Correct accumulated drift without repeatedly seeking across the loop seam.
  function check(now: number, time: number) {
    if (state !== 'on' || now - lastCheck < 750) return
    lastCheck = now
    loop.ambience(time)
    const position = loop.position
    if (position === undefined && (audio.paused || audio.seeking || audio.readyState < 2)) return
    const delta = Math.abs((position ?? audio.currentTime) - time)
    if (Math.min(delta, Math.abs(duration - delta)) <= 0.16) return
    if (position !== undefined) sync(time, 1, true)
    else audio.currentTime = time
  }

  audio.onerror = failed
  if (audio.error) failed()
  else display()
  return { sync, toggle, pause, check }
}
