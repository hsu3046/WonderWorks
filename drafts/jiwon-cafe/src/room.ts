// SPDX-License-Identifier: GPL-3.0-only
// The crowd is a separate track. Its signal never enters voice analysis.
declare global {
  interface Window {
    cafeRoom(context: AudioContext, offset: number): void
    stopRoom(): void
  }
}
// Give only the music a small wall speaker's bandwidth and a pair of
// early reflections. No feedback path or reverb tail across pauses/seeks.
function speaker(context: AudioContext, input: AudioNode, out: AudioNode) {
  const lowCut = new BiquadFilterNode(context, {type:'highpass', frequency:104, Q:-3})
  const highCut = new BiquadFilterNode(context, {type:'lowpass', frequency:6500, Q:-3})
  const presence = new BiquadFilterNode(context, {type:'peaking', frequency:1050, Q:.8, gain:1.35})
  input.connect(lowCut).connect(highCut).connect(presence)
  presence.connect(new StereoPannerNode(context, {pan:.13})).connect(out)
  const reflection = (delay: number, pan: number, gain: number) => {
    presence.connect(new DelayNode(context, {delayTime:delay, maxDelayTime:.06}))
      .connect(new GainNode(context, {gain}))
      .connect(new StereoPannerNode(context, {pan})).connect(out)
  }
  reflection(.019, -.54, .13)
  reflection(.036, .43, .08)
}

export function installRoom(output: () => GainNode | undefined) {
  const layers = [
    layer('room', 1, .12),
    layer('music', .19, .8),
  ]
  window.stopRoom = () => layers.forEach(track => track.stop())
  window.cafeRoom = (context, offset) => {
    layers.forEach(track => void track.start(context, offset))
  }

  function layer(name: string, trim: number, attack: number) {
    const volume = document.querySelector<HTMLInputElement>('#'+name+'-level')!
    const meter = document.querySelector<HTMLOutputElement>('#'+name+'-settings output')!
    const data = document.querySelector('#'+name+'-audio')!
    const bytes = Uint8Array.from(atob(data.textContent!), c => c.charCodeAt(0))
    data.remove()
    const decoded = new OfflineAudioContext(2, 1, 32000).decodeAudioData(bytes.buffer).catch(error => {
      console.error('Could not decode ' + name, error)
      volume.disabled = true
      meter.value = '오류'
      return null
    })
    let active: {source: AudioBufferSourceNode, fade: GainNode, mix: GainNode} | null = null
    let serial = 0
    volume.oninput = () => {
      meter.value = volume.value + '%'
      if (active) active.mix.gain.setTargetAtTime(trim * volume.valueAsNumber / 100, active.mix.context.currentTime, .025)
    }
    function stop() {
      serial++
      if (!active) return
      const {source,fade} = active
      active = null
      const t = source.context.currentTime
      // Some WebKit releases only support cancelScheduledValues.
      if (typeof fade.gain.cancelAndHoldAtTime === 'function') fade.gain.cancelAndHoldAtTime(t)
      else {
        const value = fade.gain.value
        fade.gain.cancelScheduledValues(t)
        fade.gain.setValueAtTime(value, t)
      }
      fade.gain.linearRampToValueAtTime(0,t + .035)
      source.stop(t + .04)
    }
    async function start(context: AudioContext, offset: number) {
      stop()
      const request = serial
      const start = context.currentTime
      const buffer = await decoded
      const bus = output()
      if (request !== serial || !buffer || !bus) return
      const t = context.currentTime
      const elapsed = offset + t - start
      const source = context.createBufferSource()
      const fade = context.createGain()
      const mix = context.createGain()
      source.buffer = buffer
      // End of speech leaves both loops playing. Explicit stops, seeks
      // and replays still retire the old nodes through the short fade.
      source.loop = true
      mix.gain.value = trim * volume.valueAsNumber / 100
      fade.gain.setValueAtTime(0, t)
      fade.gain.linearRampToValueAtTime(1, t + attack)
      if (name === 'music') speaker(context, source, fade)
      else source.connect(fade)
      fade.connect(mix).connect(bus)
      active = {source, fade, mix}
      source.onended = () => {
        if (active?.source === source) active = null
        source.disconnect()
        fade.disconnect()
        mix.disconnect()
      }
      source.start(t, elapsed % buffer.duration)
    }
    return {start,stop}
  }
}
