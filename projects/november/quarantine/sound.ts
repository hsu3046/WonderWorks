// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { btn } from '../shared/studio';
import { studyHidden } from '../shared/reference';
import { corridorEcho, foley, type Handled, type Sample, type Struck } from './foley';

/** What the sound follows. */
export interface Situation {
  /** People are coming and the game is not paused. */
  fighting: boolean;
  wave: number;
  /** Where the player stands along the corridor, and which way they look. */
  z: number;
  angle: number;
}

/** Half the length of the corridor, in metres, and the speed of sound. */
const END = 23.9,
  SOUND = 343,
  BULLET = 360;

/** The tracks, the room and the limiter. An OfflineAudioContext can run the same desk faster than time. */
export function mixingDesk(ctx: BaseAudioContext, takes: ReturnType<typeof foley>) {
  const gain = (value: number, to: AudioNode) => {
    const node = ctx.createGain();
    node.gain.value = value;
    node.connect(to);
    return node;
  };
  const out = ctx.createGain();
  // Whatever still adds up beyond the range of the device is bent, never cut off.
  const lid = ctx.createWaveShaper(),
    curve = new Float32Array(2049);
  for (let i = 0; i < curve.length; i++) {
    // The curve covers twice the range of the device.
    const x = (i / (curve.length - 1)) * 4 - 2,
      over = Math.max(0, Math.abs(x) - 0.6);
    curve[i] = Math.sign(x) * (Math.min(0.6, Math.abs(x)) + 0.34 * Math.tanh(over / 0.34));
  }
  lid.curve = curve;
  lid.connect(out);
  const headroom = gain(0.5, lid);
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -11;
  limiter.knee.value = 8;
  limiter.ratio.value = 12;
  limiter.attack.value = 0.005;
  limiter.release.value = 0.14;
  const level = gain(0.62, headroom);
  limiter.connect(level);
  const effects = gain(1, limiter);

  const room = ctx.createConvolver(),
    echo = corridorEcho(ctx.sampleRate),
    answer = ctx.createBuffer(2, echo[0].length, ctx.sampleRate);
  echo.forEach((data, side) => answer.copyToChannel(data, side));
  room.normalize = false;
  room.buffer = answer;
  // Small speakers cannot play the boom of a corridor. It would only push everything else down.
  const thin = ctx.createBiquadFilter();
  thin.type = 'highpass';
  thin.frequency.value = 130;
  thin.Q.value = 0.5;
  room.connect(thin).connect(effects);

  // The score has its own fader. It steps back for a moment behind every shot.
  const duck = gain(1, headroom),
    music = gain(1, duck);

  const buffers = {} as Record<Sample, AudioBuffer[]>;
  for (const name of Object.keys(takes) as Sample[])
    buffers[name] = takes[name].map((data) => {
      const buffer = ctx.createBuffer(1, data.length, 48000);
      buffer.copyToChannel(data, 0);
      return buffer;
    });
  const last: Partial<Record<Sample, number>> = {};
  /** Any take but the one that played last. */
  function pick(name: Sample): AudioBuffer {
    const all = buffers[name],
      before = last[name] ?? 0,
      next = (before + 1 + Math.floor(Math.random() * (all.length - 1))) % all.length;
    last[name] = next;
    return all[next]!;
  }
  interface Voice {
    at: number;
    level: number;
    /** How much of it reaches the room. */
    wet: number;
    pan?: number;
    /** Walls and air take the high sound away. */
    dull?: number;
    speed?: number;
  }
  function play(buffer: AudioBuffer, { at, level, wet, pan = 0, dull, speed = 1 }: Voice) {
    const source = ctx.createBufferSource(),
      volume = ctx.createGain(),
      side = ctx.createStereoPanner(),
      send = gain(wet, room);
    source.buffer = buffer;
    source.playbackRate.value = speed;
    volume.gain.value = level;
    side.pan.value = Math.max(-1, Math.min(1, pan));
    if (dull) {
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = dull;
      filter.Q.value = 0.4;
      source.connect(filter).connect(volume);
    } else source.connect(volume);
    volume.connect(side);
    side.connect(effects);
    side.connect(send);
    source.onended = () => {
      side.disconnect();
      send.disconnect();
    };
    source.start(at);
  }
  const some = (spread: number) => 1 + (Math.random() * 2 - 1) * spread;

  function shot(at: number, z: number, angle: number) {
    const buffer = pick('shot'),
      speed = some(0.035),
      level = some(0.07);
    play(buffer, { at, level: 1.15 * level, wet: 0.21, pan: 0.06, speed });
    // The two ends of the corridor answer late, and once more after the sound has gone the whole way.
    for (const end of [-1, 1])
      for (const again of [0, 1]) {
        const away = END - end * z + again * 2 * END;
        play(buffer, {
          at: at + (2 * away) / SOUND,
          level: (0.4 * level) / (1 + away / 26) / (1 + again),
          wet: 0.62,
          pan: -end * Math.sin(angle) * 0.75,
          dull: 2600 / (1 + away / 28),
          speed,
        });
      }
    play(pick('shell'), { at: at + 0.46 + Math.random() * 0.12, level: 0.085 * some(0.3), wet: 0.1, pan: 0.42 + Math.random() * 0.3, speed: some(0.06) });
    duck.gain.cancelScheduledValues(at);
    duck.gain.setTargetAtTime(0.6, at, 0.008);
    duck.gain.setTargetAtTime(1, at + 0.11, 0.24);
  }
  /** Something that a bullet met, `away` metres ahead. */
  function hit(kind: Struck, at: number, away: number) {
    const near = 1 / (1 + away / 7);
    play(pick(kind), {
      at: at + away / BULLET + away / SOUND,
      level: (kind === 'body' ? 0.62 : 0.5) * near * some(0.12),
      wet: 0.13 + 0.1 * (1 - near),
      dull: 1800 + 13000 * near * near,
      pan: (Math.random() - 0.5) * 0.2,
      speed: some(0.07),
    });
  }
  function fall(at: number, away: number) {
    const near = 1 / (1 + away / 7);
    play(pick('fall'), { at: at + away / SOUND, level: 0.62 * near * some(0.12), wet: 0.16, dull: 1500 + 9000 * near, speed: some(0.08) });
  }
  /** What the hands do, close to the ear, or a magazine that lands `away` metres off. */
  function handle(kind: Handled, at: number, away = 0) {
    const near = 1 / (1 + away / 5);
    play(pick(kind), {
      at: at + away / SOUND,
      level: (kind === 'clatter' ? 0.3 : 0.4) * near * some(0.1),
      wet: 0.05 + 0.1 * (1 - near),
      pan: away ? 0 : 0.16,
      speed: some(0.03),
    });
  }
  return { out, music, duck, shot, hit, fall, handle };
}

/**
 * The sound of the piece. It starts with the first press, as browsers ask.
 *
 * A score joins in through `ready`: connect it to `music`, whose gain is its own volume.
 * Everything rests while the page is hidden, and the sound button silences the score too.
 */
export function soundscape(read: () => Situation) {
  const takes = foley();
  let ctx: AudioContext | undefined,
    desk: ReturnType<typeof mixingDesk> | undefined,
    muted = false;
  const waiting: ((context: AudioContext, music: GainNode) => void)[] = [];
  const toggle = btn('Sound on', () => {
    muted = !muted;
    toggle.textContent = muted ? 'Sound off' : 'Sound on';
    if (!muted) unlock();
    if (ctx && desk) desk.out.gain.setTargetAtTime(muted ? 0 : 1, ctx.currentTime, 0.012);
  });
  function failed() {
    muted = true;
    toggle.textContent = 'Audio unavailable';
    toggle.disabled = true;
  }
  function unlock() {
    if (muted) return;
    try {
      if (!ctx) {
        ctx = new AudioContext();
        desk = mixingDesk(ctx, takes);
        desk.out.connect(ctx.destination);
        for (const join of waiting.splice(0)) join(ctx, desk.music);
      }
      if (ctx.state !== 'running') void ctx.resume().catch(failed);
    } catch {
      failed();
    }
  }
  const visibility = () => {
    if (!ctx) return;
    if (studyHidden()) void ctx.suspend();
    else if (!muted) void ctx.resume();
  };
  for (const event of ['visibilitychange', 'study-visibility']) document.addEventListener(event, visibility);
  /** Do this now, if there is something to hear. */
  function now(act: (desk: ReturnType<typeof mixingDesk>, at: number) => void) {
    if (!muted && ctx && desk) act(desk, ctx.currentTime);
  }
  return {
    unlock,
    get on() {
      return !muted;
    },
    toggle: () => toggle.click(),
    shot: () => now((desk, at) => desk.shot(at, read().z, read().angle)),
    hit: (kind: Struck, away: number) => now((desk, at) => desk.hit(kind, at, away)),
    fall: (away: number) => now((desk, at) => desk.fall(at, away)),
    handle: (kind: Handled, away?: number) => now((desk, at) => desk.handle(kind, at, away)),
    /** Undefined until the first press. */
    get context() {
      return ctx;
    },
    /** Where a score goes in. Undefined until the first press. */
    get music() {
      return desk?.music;
    },
    /** Called once, as soon as both of them exist. */
    ready(join: (context: AudioContext, music: GainNode) => void) {
      if (ctx && desk) join(ctx, desk.music);
      else waiting.push(join);
    },
    /** True while a wave is on: false before the start, between waves, in a pause and after a loss. */
    get fighting() {
      return read().fighting;
    },
    get wave() {
      return read().wave;
    },
  };
}
