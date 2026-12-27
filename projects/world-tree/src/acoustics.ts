// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Project-local adaptation of Wonderworks' shared runtime/sound.ts.
// The shared sound button owns a private AudioContext. Expose the same
// impulse response to the recorded bells and use one clock for all stems.
import type {Mixer,Layer,Strike as Hit} from '../runtime/sound.ts';

// The forest schedules its recordings in noel.ts. Only the synthesizer is shared.
export type ForestMixer = Pick<Mixer, 'noise' | 'drone' | 'strike' | 'burst' | 'muffle'>;
const CLEAR=20000,FAINT=5e-4;

function pinkNoise(context: BaseAudioContext, seconds = 7): AudioBuffer {
  const buffer = context.createBuffer(2, Math.round(context.sampleRate * seconds), context.sampleRate);
  for (let side = 0; side < 2; side++) {
    const data = buffer.getChannelData(side);
    let a = 0, b = 0, c = 0;
    for (let i = 0; i < data.length; i++) {
      const white = Math.random() * 2 - 1;
      a = .99765 * a + white * .099046;
      b = .963 * b + white * .2965164;
      c = .57 * c + white * 1.0526913;
      data[i] = (a + b + c + white * .1848) * .16;
    }
  }
  return buffer;
}

function roomEcho(context: BaseAudioContext, seconds: number): AudioBuffer {
  const buffer = context.createBuffer(2, Math.round(context.sampleRate * seconds), context.sampleRate);
  for (let side = 0; side < 2; side++) {
    const data = buffer.getChannelData(side);
    let dull = 0;
    for (let i = 0; i < data.length; i++) {
      const t = i / data.length;
      // Walls take the highs first, so the tail grows duller as it fades.
      dull += (Math.random() * 2 - 1 - dull) * (.62 - .5 * t);
      data[i] = dull * (1 - t) * Math.exp(-5 * t);
    }
  }
  return buffer;
}

export function createMixer(context: BaseAudioContext, output: AudioNode, room: number) {
  const lid = context.createBiquadFilter(), floor = context.createBiquadFilter();
  const layers = context.createGain(), hits = context.createGain();
  lid.type = 'lowpass';
  lid.frequency.value = CLEAR;
  // Pink noise holds most of its power below what small speakers can play. Left in, it only
  // booms on large ones and uses up the room that the audible part needs.
  floor.type = 'highpass';
  floor.frequency.value = 95;
  layers.gain.value = 0;
  layers.connect(floor).connect(lid);
  hits.connect(lid);
  lid.connect(output);
  const noise = pinkNoise(context);
  let echo: ConvolverNode | undefined;
  if (room) {
    echo = context.createConvolver();
    echo.buffer = roomEcho(context, room);
    echo.connect(lid);
  }

  // A frame often asks for the value a layer already has. Only schedule real changes.
  function glide(param: AudioParam) {
    let last = param.value;
    return (value: number, ease = .15) => {
      if (Math.abs(value - last) <= Math.max(Math.abs(last) * .004, 1e-5)) return;
      last = value;
      param.setTargetAtTime(value, context.currentTime, ease);
    };
  }
  function layer(source: AudioNode, pitch: AudioParam): Layer {
    const gain = context.createGain(), side = context.createStereoPanner();
    gain.gain.value = 0;
    source.connect(gain).connect(side).connect(layers);
    return {level: glide(gain.gain), tone: glide(pitch), pan: glide(side.pan)};
  }
  /**
   * Shape one hit from `start`, which is also when its source starts. The clock moves while
   * this code runs. Reading it twice would let the source through before its gain closes.
   */
  function envelope({level, length, attack = .004, pan = 0, echo: send = 0}: Hit, start: number, source: AudioScheduledSourceNode, tail: AudioNode) {
    const gain = context.createGain(), side = context.createStereoPanner();
    gain.gain.value = 0;
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(level, start + attack);
    gain.gain.exponentialRampToValueAtTime(1e-4, start + Math.max(length, attack + .01));
    side.pan.value = Math.max(-1, Math.min(1, pan));
    tail.connect(gain).connect(side).connect(hits);
    if (echo && send) {
      const wet = context.createGain();
      wet.gain.value = send;
      side.connect(wet).connect(echo);
    }
    source.stop(start + Math.max(length, attack + .01) + .02);
  }
  function slide(param: AudioParam, {hz, to, length}: Hit, start: number) {
    param.setValueAtTime(hz, start);
    if (to) param.exponentialRampToValueAtTime(to, start + length);
  }

  const mixer: ForestMixer = {
    noise({filter = 'lowpass', hz, q = .7}) {
      const source = context.createBufferSource(), shape = context.createBiquadFilter();
      source.buffer = noise;
      source.loop = true;
      shape.type = filter;
      shape.frequency.value = hz;
      shape.Q.value = q;
      source.connect(shape);
      // Layers read the same noise from different places, so they never move as one.
      source.start(0, Math.random() * noise.duration);
      return layer(shape, shape.frequency);
    },
    drone({wave, hz, cutoff = CLEAR}) {
      const source = context.createOscillator(), shape = context.createBiquadFilter();
      source.type = wave;
      source.frequency.value = hz;
      shape.type = 'lowpass';
      shape.frequency.value = cutoff;
      source.connect(shape);
      source.start();
      return layer(shape, source.frequency);
    },
    strike(hit) {
      if (hit.level < FAINT) return;
      const source = context.createOscillator(), start = context.currentTime + (hit.delay ?? 0);
      source.type = hit.wave ?? 'sine';
      slide(source.frequency, hit, start);
      source.start(start);
      envelope(hit, start, source, source);
    },
    burst(hit) {
      if (hit.level < FAINT) return;
      const source = context.createBufferSource(), shape = context.createBiquadFilter();
      const start = context.currentTime + (hit.delay ?? 0);
      source.buffer = noise;
      source.loop = true;
      shape.type = hit.filter ?? 'bandpass';
      shape.Q.value = hit.q ?? .8;
      source.connect(shape);
      slide(shape.frequency, hit, start);
      source.start(start, Math.random() * noise.duration);
      envelope(hit, start, source, shape);
    },
    muffle: glide(lid.frequency),
  };
  return {mixer, layers: glide(layers.gain),echo};
}
