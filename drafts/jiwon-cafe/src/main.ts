// SPDX-License-Identifier: GPL-3.0-only
import { daylight } from './daylight'
import './performance'
import './frame.js'
import { installRoom } from './room'
import { workOutput } from '../runtime/sound'

declare global {
  interface Window {
    cafeOutput(context: AudioContext, signal: AbortSignal): AudioNode
  }
}

// Reuse the same gain for every excerpt and seek. The gallery's volume
// remains independent of mute, and no audio context starts without a gesture.
const sound = document.querySelector<HTMLButtonElement>('#sound')!
let output: GainNode | undefined
let master: AudioNode | undefined
installRoom(() => output)
const subtitles = document.querySelector<HTMLInputElement>('#subtitles')!
subtitles.onchange = () => document.querySelector('#text')!.toggleAttribute('hidden', !subtitles.checked)
let enabled = true
window.cafeOutput = (context, signal) => {
  if (output?.context !== context) {
    output = context.createGain()
    output.gain.value = Number(enabled)
    master = workOutput(context, signal)
    output.connect(master)
  }
  // The settings sheet pauses playback. A ramp on the silent graph can
  // stop short in Chrome, so apply the exact mix before starting each cue.
  const slider = document.querySelector<HTMLInputElement>('#ww-volume')
  if (slider && master instanceof GainNode) {
    const now = context.currentTime
    master.gain.cancelScheduledValues(now)
    master.gain.setValueAtTime(slider.valueAsNumber / 100, now)
  }
  return output
}
sound.addEventListener('click', () => {
  enabled = !enabled
  sound.setAttribute('aria-pressed', String(enabled))
  sound.textContent = enabled ? '소리 켜짐' : '소리 꺼짐'
  if (output) output.gain.setTargetAtTime(Number(enabled), output.context.currentTime, 0.008)
})

window.addEventListener('keydown', event => {
  if (event.defaultPrevented || event.code !== 'Space' || event.repeat ||
      event.altKey || event.ctrlKey || event.metaKey || document.querySelector('dialog[open]')) return
  if (event.target instanceof Element && event.target.closest('input,button,a,textarea,[contenteditable]')) return
  event.preventDefault()
  document.querySelector<HTMLButtonElement>('#play')?.click()
})

// The WebGL surface is transparent. Reproduce the CSS cover, crop and
// camera transform in buffer coordinates only when taking a photograph.
const photo = document.querySelector<HTMLButtonElement>('#photo')!
photo.addEventListener('click', async () => {
  photo.disabled = true
  try {
    const face = document.querySelector<HTMLCanvasElement>('#face')!
    const stage = face.parentElement!
    const room = new Image()
    const css = getComputedStyle(stage, '::before')
    room.src = css.backgroundImage.slice(5, -2)
    await room.decode()
    face.dispatchEvent(new Event('ww-redraw'))
    const frame = document.createElement('canvas')
    frame.width = face.width
    frame.height = face.height
    const ctx = frame.getContext('2d')
    if (!ctx) throw Error('Canvas unavailable')
    const width = parseFloat(css.width), height = parseFloat(css.height)
    const ratio = Math.max(width / room.width, height / room.height)
    const w = room.width * ratio, h = room.height * ratio
    ctx.save()
    ctx.scale(frame.width / face.clientWidth, frame.height / face.clientHeight)
    ctx.translate(parseFloat(css.left) + width / 2, parseFloat(css.top) + height / 2)
    if (css.transform !== 'none') {
      const {a,b,c,d,e,f} = new DOMMatrix(css.transform)
      ctx.transform(a,b,c,d,e,f)
    }
    ctx.filter = css.filter
    ctx.drawImage(room, -w / 2, -height / 2 + (height - h) * .2, w, h)
    ctx.restore()
    ctx.save()
    ctx.scale(frame.width / face.clientWidth, frame.height / face.clientHeight)
    ctx.translate(face.clientWidth/2, face.clientHeight/2)
    if (css.transform !== 'none') {
      const {a,b,c,d,e,f} = new DOMMatrix(css.transform)
      ctx.transform(a,b,c,d,e,f)
    }
    ctx.drawImage(daylight, -face.clientWidth/2, -face.clientHeight/2, face.clientWidth, face.clientHeight)
    ctx.restore()
    ctx.drawImage(face, 0, 0)
    const blob = await new Promise<Blob | null>(resolve => frame.toBlob(resolve))
    if (!blob) throw Error('PNG unavailable')
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = 'Wonderworks-jiwon-cafe.png'
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 30000)
  } catch (error) {
    console.error(error)
    document.querySelector('#notice')!.textContent = '사진을 저장하지 못했습니다. 장면이 나타나면 다시 시도해 주세요.'
  } finally {
    photo.disabled = false
  }
})
