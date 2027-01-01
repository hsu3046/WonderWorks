// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Sound effects made in code, which can follow the scene, recorded ones, and music in parts.
// Recordings load only when the visitor activates sound.

/** A sound that lasts, such as wind or an engine. It is silent until it is given a level. */
export interface Layer {
  level(amount: number, ease?: number): void;
  /** The centre of its filter, or the pitch of a drone, in hertz. */
  tone(hz: number, ease?: number): void;
  /** -1 is left and 1 is right. */
  pan(side: number, ease?: number): void;
}

/** A stretch of a recording, in seconds. It is heard from `from`, and `loop` then repeats without a gap. */
export interface Part { from: number; loop: readonly [start: number, end: number] }
interface Change {
  /** Seconds the last part takes to fade. */
  fade?: number;
  /** Seconds to wait before the next one begins. */
  delay?: number;
  /** Seconds in a bar. The change waits for the next bar line of the part that is playing. */
  bar?: number;
}
/** Recorded music. Nothing is heard before it has loaded, and the work goes on without it if it cannot. */
export interface Track {
  /** False while it loads, and for good if it cannot. */
  readonly ready: boolean;
  /** Move to another part. Asking for the one that is playing changes nothing. */
  play(part: Part, change?: Change): void;
  level(amount: number, ease?: number): void;
  /** Dull it, as when it is heard under water. */
  tone(hz: number, ease?: number): void;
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
/** A recording that repeats, such as wheels or a waterfall. It is silent until it has loaded. */
export interface Loop extends Layer {
  /** False while it loads, and for good if it cannot. Sound made in code can stand in. */
  readonly ready: boolean;
  /** 1 as recorded. Faster is also higher. */
  speed(rate: number, ease?: number): void;
}
export interface Take extends Pick<Hit, 'level' | 'pan' | 'echo' | 'delay'> { speed?: number }
export interface Strike extends Hit { wave?: OscillatorType }
export interface Burst extends Hit { filter?: BiquadFilterType; q?: number }

export interface Mixer {
  noise(options: {filter?: BiquadFilterType; hz: number; q?: number}): Layer;
  drone(options: {wave: OscillatorType; hz: number; cutoff?: number}): Layer;
  track(url: string): Track;
  /** Call play each frame to queue full recordings in shuffled order on the audio clock. */
  playlist(urls: readonly string[]): Pick<Track, 'level' | 'tone'> & { play(): void };
  /** `seconds` is the length that repeats. Some browsers add silence to the end of a file. */
  loop(url: string, seconds: number): Loop;
  /** Recordings of one event. Each call plays one of them, a little different every time, and returns false if none has loaded. */
  takes(...urls: string[]): (take: Take) => boolean;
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
  /** Seconds for a manual sound toggle, independent of tab suspension. */
  toggleFade?: number;
  /** Connect a work-specific soundtrack to the same mute, limiter and pause clock. */
  connectMusic?: (context: AudioContext, output: AudioNode) => void;
  volume?: number;
  /** Arm sound on load. Call unlock() from the work's first user gesture. */
  defaultOn?: boolean;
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
export function pinkNoise(context: BaseAudioContext, seconds = 7): AudioBuffer {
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

/** A frame often asks for the value something already has. Only schedule real changes. */
function glide(context: BaseAudioContext, param: AudioParam) {
  let last = param.value;
  return (value: number, ease = .15) => {
    if (Math.abs(value - last) <= Math.max(Math.abs(last) * .004, 1e-5)) return;
    last = value;
    param.setTargetAtTime(value, context.currentTime, ease);
  };
}

/** Download and decode one recording. */
export async function recording(context: BaseAudioContext, url: string): Promise<AudioBuffer> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${response.status} ${response.statusText}`);
  return context.decodeAudioData(await response.arrayBuffer());
}
const missing = (cause: unknown) => console.warn('A recorded sound is unavailable. The others go on.', cause);

export function createTrack(context: BaseAudioContext, output: AudioNode, url: string): Track {
  const shape = context.createBiquadFilter(), gain = context.createGain();
  shape.type = 'lowpass';
  shape.frequency.value = CLEAR;
  gain.gain.value = 0;
  shape.connect(gain).connect(output);
  let buffer: AudioBuffer | undefined, wanted: Part | undefined;
  let playing: {source: AudioBufferSourceNode; gain: GainNode; start: number} | undefined;

  function begin(part: Part, {fade = .03, delay = 0, bar = 0}: Change = {}) {
    if (!buffer) return;
    const now = context.currentTime;
    let start = now + delay;
    if (playing && playing.start > now) {
      // It was still waiting its turn, so nobody misses it.
      start = Math.max(start, playing.start);
      playing.source.stop(now);
    } else if (playing) {
      if (bar) start = playing.start + Math.ceil((start - playing.start) / bar) * bar;
      // With a wait the old part leaves first. Without one it fades under the new part.
      const leave = delay ? now : start, end = leave + fade;
      playing.gain.gain.setValueAtTime(1, leave);
      playing.gain.gain.linearRampToValueAtTime(0, end);
      playing.source.stop(end + .02);
    }
    const source = context.createBufferSource(), voice = context.createGain();
    source.buffer = buffer;
    source.loop = true;
    [source.loopStart, source.loopEnd] = part.loop;
    source.connect(voice).connect(shape);
    source.onended = () => voice.disconnect();
    source.start(start, part.from);
    playing = {source, gain: voice, start};
  }
  recording(context, url).then(decoded => {
    buffer = decoded;
    if (wanted) begin(wanted);
  }).catch(cause => console.warn('Music is unavailable. The other sounds go on.', cause));

  return {
    get ready() { return !!buffer; },
    play(part, change) {
      if (part === wanted) return;
      wanted = part;
      begin(part, change);
    },
    level: glide(context, gain.gain),
    tone: glide(context, shape.frequency),
  };
}

function createPlaylist(context: BaseAudioContext, output: AudioNode, urls: readonly string[]) {
  const shape = context.createBiquadFilter(), gain = context.createGain();
  shape.frequency.value = CLEAR;
  gain.gain.value = 0;
  shape.connect(gain).connect(output);
  const available = new Set(urls);
  // Equal-power curves keep two unrelated recordings at a steady combined level.
  const fadeIn = Float32Array.from({length: 129}, (_, i) => Math.sin(i * Math.PI / 256));
  const fadeOut = fadeIn.slice().reverse();
  let remaining: string[] = [], last = '', loading = false;
  let previous: {level: AudioParam; end: number; overlap: number} | undefined;

  async function queue() {
    if (!remaining.length) remaining = [...available];
    const choices = remaining.length > 1 ? remaining.filter(url => url !== last) : remaining;
    const url = choices[Math.floor(Math.random() * choices.length)]!;
    remaining.splice(remaining.indexOf(url), 1);
    loading = true;
    try {
      const buffer = await recording(context, url);
      const source = context.createBufferSource(), voice = context.createGain();
      source.buffer = buffer;
      source.connect(voice).connect(shape);
      source.onended = () => voice.disconnect();
      // Start fading the old voice only once its replacement has decoded.
      const overlap = Math.min(4, buffer.duration / 2);
      const start = Math.max(context.currentTime, previous ? previous.end - Math.min(previous.overlap, overlap) : 0);
      if (previous && previous.end > start) {
        previous.level.setValueCurveAtTime(fadeOut, start, previous.end - start);
        voice.gain.setValueCurveAtTime(fadeIn, start, previous.end - start);
      } else {
        voice.gain.setValueCurveAtTime(fadeIn, start, Math.min(.3, overlap));
      }
      source.start(start);
      previous = {level: voice.gain, end: start + buffer.duration, overlap};
      last = url;
    } catch (cause) {
      available.delete(url);
      missing(cause);
    } finally {
      loading = false;
    }
  }
  return {
    play() {
      // Keep only the current song and, near its end, the next one in decoded memory.
      if (available.size && !loading && (!previous || context.currentTime >= previous.end - 10)) void queue();
    },
    level: glide(context, gain.gain),
    tone: glide(context, shape.frequency),
  };
}

function createMixer(context: BaseAudioContext, output: AudioNode, room: number) {
  const lid = context.createBiquadFilter(), floor = context.createBiquadFilter();
  const layers = context.createGain(), hits = context.createGain(), music = context.createGain();
  lid.type = 'lowpass';
  lid.frequency.value = CLEAR;
  // Pink noise holds most of its power below what small speakers can play. Left in, it only
  // booms on large ones and uses up the room that the audible part needs.
  floor.type = 'highpass';
  floor.frequency.value = 95;
  layers.gain.value = 0;
  layers.connect(floor).connect(lid);
  hits.connect(lid);
  music.gain.value = 0;
  music.connect(lid);
  lid.connect(output);
  const noise = pinkNoise(context);
  let echo: ConvolverNode | undefined;
  if (room) {
    echo = context.createConvolver();
    echo.buffer = roomEcho(context, room);
    echo.connect(lid);
  }

  function layer(source: AudioNode, pitch: AudioParam): Layer {
    const gain = context.createGain(), side = context.createStereoPanner();
    gain.gain.value = 0;
    source.connect(gain).connect(side).connect(layers);
    return {level: glide(context, gain.gain), tone: glide(context, pitch), pan: glide(context, side.pan)};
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
    track: url => createTrack(context, music, url),
    playlist: urls => createPlaylist(context, music, urls),
    loop(url, seconds) {
      const source = context.createBufferSource(), shape = context.createBiquadFilter();
      let ready = false;
      source.loop = true;
      source.loopEnd = seconds;
      shape.type = 'lowpass';
      shape.frequency.value = CLEAR;
      source.connect(shape);
      recording(context, url).then(buffer => {
        source.buffer = buffer;
        source.start(0, Math.random() * seconds);
        ready = true;
      }).catch(missing);
      return {...layer(shape, shape.frequency), speed: glide(context, source.playbackRate), get ready() { return ready; }};
    },
    takes(...urls) {
      const buffers: AudioBuffer[] = [];
      let last = -1;
      for (const url of urls) recording(context, url).then(buffer => { buffers.push(buffer); }).catch(missing);
      return ({level, pan = 0, echo: send = 0, delay = 0, speed = 1}) => {
        const count = buffers.length;
        if (!count) return false;
        if (level < FAINT) return true;
        // Never the same one twice in a row.
        last = count === 1 ? 0 : (last + 1 + Math.floor(Math.random() * (last < 0 ? count : count - 1))) % count;
        const source = context.createBufferSource(), gain = context.createGain(), side = context.createStereoPanner();
        source.buffer = buffers[last]!;
        source.playbackRate.value = speed * (.97 + Math.random() * .06);
        gain.gain.value = level * (.9 + Math.random() * .2);
        side.pan.value = Math.max(-1, Math.min(1, pan));
        source.connect(gain).connect(side).connect(hits);
        if (echo && send) {
          const wet = context.createGain();
          wet.gain.value = send;
          side.connect(wet).connect(echo);
        }
        source.start(context.currentTime + delay);
        return true;
      };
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
    muffle: glide(context, lid.frequency),
  };
  const beds = [glide(context, layers.gain), glide(context, music.gain)];
  return {mixer, layers: (level: number, ease?: number) => { for (const bed of beds) bed(level, ease); }};
}

/**
 * Put level control after the authored mix, independent of pause and mute fades.
 * A scene can start its audio long after the gallery restored the slider.
 */
export function workOutput(context: AudioContext, signal?: AbortSignal): AudioNode {
  const slider = document.getElementById?.('ww-volume') as HTMLInputElement | null;
  if (!slider) return context.destination;
  const output = context.createGain();
  output.gain.value = slider.valueAsNumber / 100;
  output.connect(context.destination);
  slider.addEventListener('input', () => {
    const now = context.currentTime;
    const level = slider.valueAsNumber / 100;
    output.gain.cancelScheduledValues(now);
    output.gain.setValueAtTime(output.gain.value, now);
    output.gain.linearRampToValueAtTime(level, now + 0.025);
  }, {signal});
  return output;
}

/**
 * Connect a score to a work's sound button. Call `update` once a frame. The state is only
 * read while the sound is on, so a silent work does no extra work.
 */
export function createSound<S>(button: HTMLButtonElement, compose: (mixer: Mixer) => Score<S>, {volume = .8, room = 0, quiet = () => document.hidden, onDemand = false, defaultOn = false, connectMusic, toggleFade = 0}: Options = {}) {
  let context: AudioContext | undefined, master: GainNode | undefined;
  let layers: ReturnType<typeof createMixer>['layers'] | undefined, score: Score<S> | undefined;
  let on = defaultOn, resting = false, before: S | undefined, peek: (() => S) | undefined, last = 0, seen = 0, sleep = 0, watch = 0;
  button.setAttribute('aria-pressed', String(on));

  function start() {
    context = new AudioContext();
    master = context.createGain();
    // A release can be the very gesture that unlocks a pre-armed work.
    master.gain.value = defaultOn && !toggleFade ? volume : 0;
    // Two loud moments can land together. Hold them below clipping.
    const limiter = context.createDynamicsCompressor();
    limiter.threshold.value = -9;
    limiter.knee.value = 6;
    limiter.ratio.value = 14;
    limiter.attack.value = .003;
    limiter.release.value = .2;
    master.connect(limiter).connect(workOutput(context));
    const desk = createMixer(context, master, room);
    layers = desk.layers;
    score = compose(desk.mixer);
    connectMusic?.(context, master);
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
  function fade(level:number, seconds:number, ease:number) {
    if (!master || !context) return;
    const gain=master.gain, time=context.currentTime;
    if (!seconds) {
      gain.setTargetAtTime(level,time,ease);
      return;
    }
    // Catch a quick reversal at the current level, without a discontinuity.
    const start=gain.value;
    gain.cancelScheduledValues(time);
    gain.setValueAtTime(start,time);
    for(let i=1;i<=24;i++) {
      const fraction=.5-.5*Math.cos(Math.PI*i/24);
      gain.linearRampToValueAtTime(start+(level-start)*fraction,time+seconds*i/24);
    }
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
      fade(volume,toggleFade,.12);
      watch = window.setInterval(() => {
        // A paused scene may simply stop drawing, so nothing tells its sound to stop.
        if (performance.now() - seen <= STALL) return;
        if (onDemand) layers?.(0, .3);
        else rest(true);
      }, STALL / 2);
    } else {
      const duration=on ? 0 : toggleFade;
      if (toggleFade && !duration) master.gain.cancelScheduledValues(context.currentTime);
      fade(0,duration,.04);
      sleep = window.setTimeout(() => void context?.suspend(), duration ? duration*1000+50 : 250);
    }
  }
  function fail(cause: unknown) {
    console.warn('Sound is unavailable.', cause);
    on = false;
    button.setAttribute('aria-pressed', 'false');
    button.title = 'Sound is unavailable in this browser';
  }
  function activate() {
    try {
      if (on && !context) start();
      // Nothing may move for a while. Compare the next change with the scene as it is now.
      before = on && onDemand ? peek?.() : undefined;
    } catch (cause) {
      fail(cause);
      return;
    }
    apply().catch(fail);
  }
  button.addEventListener('click', () => {
    on = !on;
    button.setAttribute('aria-pressed', String(on));
    activate();
  });
  const visibility = () => { if (context && on) apply().catch(fail); };
  for (const event of ['visibilitychange', 'study-visibility']) document.addEventListener(event, visibility);
  window.addEventListener('pageshow', visibility);

  return {
    unlock() {
      if (on && !context) activate();
    },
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

/** In the gallery the common toolbar mirrors this switch. Standalone pages use it directly. */
export function effectButton(before: string): HTMLButtonElement {
  const button = document.createElement('button');
  button.id = 'sound';
  button.type = 'button';
  if (document.body.dataset.wwWork) {
    button.hidden = true;
    document.body.append(button);
  } else {
    button.ariaLabel = button.title = 'Sound effects';
    button.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M3 9h4l5-4v14l-5-4H3Z"/><path d="M16 8q4 4 0 8M19 5q7 7 0 14"/></svg>';
    const show = () => { button.style.opacity = button.ariaPressed === 'true' ? '1' : '.55'; };
    new MutationObserver(show).observe(button, {attributes: true, attributeFilter: ['aria-pressed']});
    document.querySelector(before)?.before(button);
  }
  return button;
}

/** Event-driven studios have no continuous audio clock. Each update is one completed action. */
export function createCue<T = void>(before: string, play: (mixer: Mixer, detail: T) => void) {
  const sound = createSound<T>(effectButton(before), mixer => detail => play(mixer, detail), {onDemand: true});
  return (detail: T) => sound.update(true, () => detail);
}
