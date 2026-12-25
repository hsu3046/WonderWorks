// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Sound effects made in code. There is nothing to download or license, and every layer can
// follow the scene. Sound is off until the visitor presses the work's button.

/** A sound that lasts, such as wind or an engine. It is silent until it is given a level. */
export interface Layer {
  level(amount: number, ease?: number): void;
  /** The centre of its filter, or the pitch of a drone, in hertz. */
  tone(hz: number, ease?: number): void;
  /** -1 is left and 1 is right. */
  pan(side: number, ease?: number): void;
}

interface Hit {
  level: number;
  /** Seconds until it has faded. */
  length: number;
  hz: number;
  /** Slide to this frequency by the end. */
  to?: number;
  attack?: number;
  pan?: number;
  /** How much of it reaches the room, when the work has one. */
  echo?: number;
  delay?: number;
}
export interface Strike extends Hit { wave?: OscillatorType }
export interface Burst extends Hit { filter?: BiquadFilterType; q?: number }

export interface Mixer {
  noise(options: {filter?: BiquadFilterType; hz: number; q?: number}): Layer;
  drone(options: {wave: OscillatorType; hz: number; cutoff?: number}): Layer;
  /** One pitched hit: a drop, a bell partial, a chirp. */
  strike(hit: Strike): void;
  /** One hit of filtered noise: a footfall, a splash, a crunch. */
  burst(hit: Burst): void;
  /** Dull everything, as under water or behind a wall. */
  muffle(hz: number): void;
}

/** Called once a frame with this frame, the one before it and the seconds between them. */
export type Score<S> = (now: S, before: S, seconds: number) => void;

export interface Options {
  volume?: number;
  /** Seconds a hit rings in the room. */
  room?: number;
  /** When a work that is on should fall silent. By default, when its tab is hidden. */
  quiet?: () => boolean;
  /**
   * The work draws only while something moves. A gap between its frames is a rest and not a
   * pause, so the first thing that happens after one is heard.
   */
  onDemand?: boolean;
}

/** True about `rate` times a second, however long the frame was. */
export const chance = (rate: number, seconds: number): boolean => Math.random() < 1 - Math.exp(-rate * seconds);
/** 1 at the source, half as loud `reach` away. */
export const near = (distance: number, reach: number): number => 1 / (1 + (distance / reach) ** 2);

const CLEAR = 20000, STALL = 1000, FAINT = 5e-4;

/** Two channels of pink noise. Wind and water fall off towards the top; white noise hisses. */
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

function createMixer(context: BaseAudioContext, output: AudioNode, room: number) {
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

  const mixer: Mixer = {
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
  return {mixer, layers: glide(layers.gain)};
}

/**
 * Connect a score to a work's sound button. Call `update` once a frame. The state is only
 * read while the sound is on, so a silent work does no extra work.
 */
export function createSound<S>(button: HTMLButtonElement, compose: (mixer: Mixer) => Score<S>, {volume = .8, room = 0, quiet = () => document.hidden, onDemand = false}: Options = {}) {
  let context: AudioContext | undefined, master: GainNode | undefined;
  let layers: ReturnType<typeof createMixer>['layers'] | undefined, score: Score<S> | undefined;
  let on = false, resting = false, before: S | undefined, peek: (() => S) | undefined, last = 0, seen = 0, sleep = 0, watch = 0;
  button.setAttribute('aria-pressed', 'false');

  function start() {
    context = new AudioContext();
    master = context.createGain();
    master.gain.value = 0;
    // Two loud moments can land together. Hold them below clipping.
    const limiter = context.createDynamicsCompressor();
    limiter.threshold.value = -9;
    limiter.knee.value = 6;
    limiter.ratio.value = 14;
    limiter.attack.value = .003;
    limiter.release.value = .2;
    master.connect(limiter).connect(context.destination);
    const desk = createMixer(context, master, room);
    layers = desk.layers;
    score = compose(desk.mixer);
  }
  /**
   * The scene paused or plays again. A bell may still have seconds to ring, so fading the
   * layers is not enough: the whole device rests, and rings on from there afterwards.
   */
  function rest(value: boolean) {
    if (value) {
      before = undefined;
      layers?.(0, .12);
    }
    if (resting === value) return;
    resting = value;
    apply().catch(fail);
  }
  async function apply() {
    clearTimeout(sleep);
    clearInterval(watch);
    if (!context || !master) return;
    if (!onDemand) before = undefined;
    if (on && !resting && !quiet()) {
      await context.resume();
      // The visitor may have changed their mind while the device was waking.
      if (!on || resting || quiet()) return;
      // Or changed it twice: then an earlier call has come this far too, and its watch must not stay behind.
      clearInterval(watch);
      master.gain.setTargetAtTime(volume, context.currentTime, .12);
      watch = window.setInterval(() => {
        // A paused scene may simply stop drawing, so nothing tells its sound to stop.
        if (performance.now() - seen <= STALL) return;
        if (onDemand) layers?.(0, .3);
        else rest(true);
      }, STALL / 2);
    } else {
      master.gain.setTargetAtTime(0, context.currentTime, .04);
      sleep = window.setTimeout(() => void context?.suspend(), 250);
    }
  }
  function fail(cause: unknown) {
    console.warn('Sound is unavailable.', cause);
    on = false;
    button.setAttribute('aria-pressed', 'false');
    button.title = 'Sound is unavailable in this browser';
  }
  button.addEventListener('click', () => {
    on = !on;
    button.setAttribute('aria-pressed', String(on));
    try {
      if (on && !context) start();
      // Nothing may move for a while. Compare the next change with the scene as it is now.
      before = on && onDemand ? peek?.() : undefined;
    } catch (cause) {
      fail(cause);
      return;
    }
    apply().catch(fail);
  });
  const visibility = () => { if (context && on) apply().catch(fail); };
  for (const event of ['visibilitychange', 'study-visibility']) document.addEventListener(event, visibility);
  window.addEventListener('pageshow', visibility);

  return {
    update(running: boolean, read: () => S) {
      peek = read;
      if (!on || !context) return;
      rest(!running);
      if (!running) return;
      seen = performance.now();
      if (context.state !== 'running' || !score || !layers) return;
      const state = read(), seconds = before === undefined ? 0 : Math.min((seen - last) / 1000, .1);
      last = seen;
      layers(1, .25);
      // Sound that was just turned on must not replay what it missed.
      score(state, before ?? state, seconds);
      before = state;
    },
  };
}
export type Sound<S> = ReturnType<typeof createSound<S>>;
