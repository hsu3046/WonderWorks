// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import test from 'node:test'
import assert from 'node:assert/strict'
import { createScore } from '../src/score.ts'

function setup() {
  const audio = {
    paused: true,
    currentTime: 0,
    playbackRate: 1,
    readyState: 4,
    pause() {
      this.paused = true
    },
    async play() {
      this.paused = false
    },
  }
  const button = { dataset: {}, setAttribute() {}, querySelector: () => ({}) }
  return { audio, button, score: createScore(audio, button) }
}

test('music follows playback, manual navigation, muting and the loop boundary', () => {
  const { audio, score } = setup()
  score.sync(28, 1, true)
  assert.equal(audio.currentTime, 28)
  assert.equal(audio.paused, false)
  score.sync(28, 1, false)
  assert.equal(audio.paused, true)
  score.sync(6.1, 0.5, true)
  assert.equal(audio.currentTime, 6.1)
  assert.equal(audio.playbackRate, 0.5)
  audio.currentTime = 39.96
  score.check(1000, 0.02)
  assert.equal(audio.currentTime, 39.96)
  score.check(2000, 1.1)
  assert.equal(audio.currentTime, 1.1)
  score.toggle()
  score.sync(3, 1, true)
  assert.equal(audio.paused, true)
  score.toggle()
  score.sync(4, 1, true)
  assert.equal(audio.currentTime, 4)
  assert.equal(audio.paused, false)
})

test('autoplay denial offers a manual retry at the current flight time', async () => {
  const { audio, score, button } = setup()
  const play = audio.play
  audio.play = async () => {
    throw new DOMException('Gesture required', 'NotAllowedError')
  }
  score.sync(0, 1, true)
  await Promise.resolve()
  assert.equal(button.dataset.state, 'blocked')
  audio.play = play
  score.toggle()
  score.sync(7.5, 1, true)
  assert.equal(audio.currentTime, 7.5)
  assert.equal(audio.paused, false)
})

test('music and water loop together, ignore stale starts and stop together', async () => {
  const { MusicLoop } = await import('../src/loop.ts')
  const sources = []
  class Context {
    state = 'running'
    currentTime = 0
    async decodeAudioData() {
      return { duration: 40 }
    }
    sampleRate = 800
    createBuffer(channels, length) {
      return { getChannelData: () => new Float32Array(length) }
    }
    createBiquadFilter() {
      return { frequency: {}, Q: {}, connect: dest => dest }
    }
    createBufferSource() {
      const source = {
        connect: (dest) => dest,
        start: () => sources.push(source),
        stop: () => {
          source.stopped = true
        },
      }
      return source
    }
    createGain() {
      return {
        context: this,
        connect: dest => dest,
        gain: {
          setValueAtTime() {},
          linearRampToValueAtTime() {},
          cancelScheduledValues() {},
          setTargetAtTime() {},
        },
      }
    }
  }
  const ctx = new Context()
  const original = globalThis.AudioContext
  globalThis.AudioContext = class {
    constructor() {
      return ctx
    }
  }
  try {
    const loop = new MusicLoop()
    const url = 'data:audio/mpeg;base64,AAAA'
    assert.equal(await loop.start(url, 39, () => true), true)
    assert.ok(sources.some(source => source.loopEnd === 40))
    assert.ok(sources.every(source => source.loop))
    const first = loop.position
    ctx.currentTime += 2
    assert.ok(Math.abs(loop.position - ((first + 2) % 40)) < 1e-6)
    assert.equal(await loop.start(url, 7, () => false), false)
    assert.equal(sources.length, 2)
    assert.ok(sources.every(source => !source.stopped))
    loop.stop()
    assert.ok(sources.every(source => source.stopped))
    assert.equal(loop.position, undefined)
  } finally {
    if (original === undefined) delete globalThis.AudioContext
    else globalThis.AudioContext = original
  }
})
