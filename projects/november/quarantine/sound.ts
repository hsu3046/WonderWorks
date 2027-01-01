// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { btn } from '../shared/studio';
import { recording, workOutput } from '../../shared/runtime/sound';
import { studyHidden } from '../shared/reference';
import { splitActions, splitPursuit, type Action, type Pursuit } from './actions';
import { houndMix, perspective, type Bearing } from './pursuit';
import { LANDING } from './vitals';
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

/** One groan while it is heard. */
export interface Groan {
  /** Where it comes from now: metres away, and from -1 on the left to 1 on the right. False once it is over. */
  place(where: Bearing): boolean;
  /** End it early. */
  hush(): void;
}

/** Real sounds, and how loud each is played. The first three take the place of the ones that `foley.ts` makes. */
type Recorded = 'shot' | 'shell' | 'glass' | 'groan';
type Cue = Sample | 'groan' | Action | Pursuit;
export const recordings: Record<Recorded, { files: string[]; level: number }> = {
  shot: { files: [new URL('./sounds/shot.m4a', import.meta.url).href], level: 1.25 },
  shell: { files: [new URL('./sounds/shell.m4a', import.meta.url).href], level: 2.2 },
  glass: { files: [new URL('./sounds/glass.m4a', import.meta.url).href], level: 0.7 },
  groan: { files: [new URL('./sounds/groan-1.m4a', import.meta.url).href, new URL('./sounds/groan-2.m4a', import.meta.url).href], level: 1 },
};
/** Short stretches of the groans, in seconds, that end by themselves: the last breath of somebody who falls. */
const breaths = [
  { take: 0, from: 1.95, seconds: 1.45 },
  { take: 0, from: 2.62, seconds: 0.78 },
  { take: 1, from: 0.28, seconds: 0.95 },
];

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
  // A shot must not push down the player's own hit or final breath. Both paths share the output ceiling.
  function channel(level: number) {
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -11;
    limiter.knee.value = 8;
    limiter.ratio.value = 12;
    limiter.attack.value = 0.005;
    limiter.release.value = 0.14;
    limiter.connect(gain(level, headroom));
    return limiter;
  }
  const effects = channel(0.62),
    injury = channel(1.12);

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

  const originals = {} as Record<Sample, AudioBuffer[]>,
    loud: Partial<Record<Cue, number>> = {};
  for (const name of Object.keys(takes) as Sample[])
    originals[name] = takes[name].map((data) => {
      const buffer = ctx.createBuffer(1, data.length, 48000);
      buffer.copyToChannel(data, 0);
      return buffer;
    });
  const buffers: Record<Cue, AudioBuffer[]> = {
    ...originals, groan: [], shuffle: [], claw: [], rasp: [], snarl: [], step: [], hurt: [], attack: [], expire: [], death: [], cycle: [], blow: [], snap: [],
  };
  /** From now on these recordings are heard instead. */
  function use(name: Recorded, recorded: AudioBuffer[], level: number) {
    buffers[name] = recorded;
    loud[name] = level;
  }
  function actions(reel: AudioBuffer) {
    // Install the whole set at once. A bad download leaves the original foley intact.
    Object.assign(buffers, splitActions(ctx, reel));
    Object.assign(loud, { out: 1.5, in: 2, pull: 1.35, slide: 2, empty: 1.12, clatter: 1.75, pocket: 1.1 });
  }
  function pursuit(reel: AudioBuffer) {
    Object.assign(buffers, splitPursuit(ctx, reel));
  }
  const last: Partial<Record<Cue, number>> = {};
  /** Any take but the one that played last. */
  function pick(name: Cue): AudioBuffer {
    const all = buffers[name],
      before = last[name],
      next = before === undefined ? Math.floor(Math.random() * all.length) : (before + 1 + Math.floor(Math.random() * (all.length - 1))) % all.length;
    last[name] = next;
    return all[next]!;
  }
  interface Voice {
    at: number;
    level: number;
    bus?: AudioNode;
    /** How much of it reaches the room. */
    wet: number;
    pan?: number;
    /** Walls and air take the high sound away. */
    dull?: number;
    speed?: number;
    /** Seconds into the recording. */
    from?: number;
  }
  const playing = new Map<AudioBufferSourceNode, GainNode>();
  /** End scheduled echoes and close sounds too. A quick restart can interrupt the last breath. */
  function clear() {
    const at = ctx.currentTime;
    for (const [source, volume] of playing) {
      volume.gain.cancelScheduledValues(at);
      volume.gain.setTargetAtTime(0, at, 0.006);
      source.stop(at + 0.035);
    }
    playing.clear();
    growl = undefined;
    duck.gain.cancelScheduledValues(at);
    duck.gain.setTargetAtTime(1, at, 0.025);
  }
  function play(buffer: AudioBuffer, { at, level, wet, pan = 0, dull, speed = 1, from = 0, bus = effects }: Voice) {
    const source = ctx.createBufferSource(),
      volume = ctx.createGain(),
      side = ctx.createStereoPanner(),
      send = gain(wet, room);
    source.buffer = buffer;
    source.playbackRate.value = speed;
    volume.gain.value = level;
    side.pan.value = Math.max(-1, Math.min(1, pan));
    let filter: BiquadFilterNode | undefined;
    if (dull) {
      filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = dull;
      filter.Q.value = 0.4;
      source.connect(filter).connect(volume);
    } else source.connect(volume);
    volume.connect(side);
    side.connect(bus);
    side.connect(send);
    playing.set(source, volume);
    source.onended = () => {
      playing.delete(source);
      side.disconnect();
      send.disconnect();
    };
    source.start(at, from);
    return { source, volume, side, filter, send };
  }
  const some = (spread: number) => 1 + (Math.random() * 2 - 1) * spread;
  function duckMusic(at: number, level: number, hold: number, recover = 0.24) {
    duck.gain.cancelScheduledValues(at);
    duck.gain.setTargetAtTime(level, at, 0.012);
    duck.gain.setTargetAtTime(1, at + hold, recover);
  }

  function shot(at: number, z: number, angle: number) {
    const buffer = pick('shot'),
      speed = some(0.035),
      level = some(0.07) * (loud.shot ?? 1);
    play(buffer, { at, level: 1.15 * level, wet: 0.21, pan: 0.06, speed });
    // Only the report echoes down the hall. The cycling slide is close to the ear.
    if (buffers.cycle.length) {
      play(pick('cycle'), { at: at + 0.018, level: 0.45 * some(0.1), wet: 0.04, pan: 0.16, speed: some(0.035) });
    }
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
    play(pick('shell'), { at: at + 0.46 + Math.random() * 0.12, level: 0.085 * some(0.3) * (loud.shell ?? 1), wet: 0.1, pan: 0.42 + Math.random() * 0.3, speed: some(0.06) });
    duckMusic(at, 0.6, 0.11);
  }
  /** The shotgun: the crack of the pistol an octave lower, with a push of air under it that the walls send back for longer. */
  function blast(at: number, z: number, angle: number) {
    const buffer = pick('shot'),
      speed = 0.66 * some(0.03),
      level = some(0.05) * (loud.shot ?? 1);
    play(buffer, { at, level: 1.3 * level, wet: 0.3, pan: 0.05, speed });
    play(buffer, { at: at + 0.004, level: 1.25 * level, wet: 0.36, speed: speed * 0.56, dull: 620 });
    // The crack on top, sharp and short of the room.
    play(buffer, { at, level: 1.05 * level, wet: 0.16, pan: -0.06, speed: speed * 1.5 });
    for (const end of [-1, 1])
      for (const again of [0, 1]) {
        const away = END - end * z + again * 2 * END;
        play(buffer, {
          at: at + (2 * away) / SOUND,
          level: (0.62 * level) / (1 + away / 30) / (1 + again),
          wet: 0.7,
          pan: -end * Math.sin(angle) * 0.75,
          dull: 1700 / (1 + away / 30),
          speed: speed * 0.9,
        });
      }
    duckMusic(at, 0.42, 0.22);
  }
  /** The hands on the shotgun: the fore-end back and forth, the empty case, a shell pushed into the tube. */
  function pump(kind: 'back' | 'forth' | 'insert', at: number) {
    const close = { wet: 0.07, pan: 0.05 };
    if (kind === 'insert') {
      play(pick('in'), { ...close, at, level: 0.42 * some(0.1) * (loud.in ?? 1), speed: 1.32 * some(0.05) });
      return;
    }
    play(pick(kind === 'back' ? 'pull' : 'slide'), { ...close, at, level: 0.62 * (loud[kind === 'back' ? 'pull' : 'slide'] ?? 1), speed: (kind === 'back' ? 0.74 : 0.82) * some(0.03) });
    if (kind === 'back') play(pick('shell'), { at: at + 0.4 + Math.random() * 0.1, level: 0.09 * (loud.shell ?? 1), wet: 0.1, pan: 0.5, speed: 0.55 * some(0.06), dull: 2600 });
  }
  /** Something that a bullet met, `away` metres ahead. */
  function hit(kind: Struck, at: number, away: number, head = false, bus = effects) {
    const near = 1 / (1 + away / 7);
    const contact = {
      bus,
      at: at + away / BULLET + away / SOUND,
      wet: 0.13 + 0.1 * (1 - near),
      dull: 1800 + 13000 * near * near,
      pan: (Math.random() - 0.5) * 0.2,
      speed: some(0.07),
    };
    play(pick(kind), { ...contact, level: (kind === 'body' ? 0.62 : 0.5) * near * some(0.12) * (loud[kind] ?? 1) });
    if (kind === 'body' && buffers.blow.length) {
      play(pick(head ? 'snap' : 'blow'), { ...contact, level: (head ? 0.84 : 0.65) * near });
      if (head) play(pick('blow'), { ...contact, at: contact.at + 0.032, speed: 0.83, level: 0.4 * near });
    }
  }
  function fall(at: number, away: number, bus = effects) {
    const near = 1 / (1 + away / 7);
    play(pick('fall'), { bus, at: at + away / SOUND, level: 0.62 * near * some(0.12), wet: 0.16, dull: 1500 + 9000 * near, speed: some(0.08) });
  }
  function footstep(at: number, foot: number, running: number) {
    if (!buffers.step.length) return;
    play(pick('step'), {
      at, level: (0.4 + 0.21 * running) * some(0.1), wet: 0.12,
      pan: foot * 0.16, speed: (0.97 + running * 0.11) * some(0.045),
    });
  }
  /** The attacker has a bearing. The player's own breath stays in the centre. */
  function wound(at: number, side: number, fatal: boolean, dog: boolean) {
    hit('body', at, 0, false, injury);
    if (fatal) {
      duckMusic(at, 0.1, 2.1, 0.65);
      if (buffers.death.length) play(pick('death'), { bus: injury, at: at + 0.035, level: 1.4, wet: 0.055 });
      fall(at + LANDING, 0, injury);
      return;
    }
    duckMusic(at, 0.36, 0.36);
    const attack = dog ? 'snarl' : 'attack';
    // The first canine take is a short bark. Save the two low growls for pursuit.
    if (buffers[attack].length) play(dog ? buffers.snarl[0]! : pick(attack), { bus: injury, at, level: 0.52 * some(0.1), wet: 0.12, pan: side * 0.8, speed: some(0.055) });
    if (buffers.hurt.length) play(pick('hurt'), { bus: injury, at: at + 0.085, level: 1.08 * some(0.08), wet: 0.05, speed: some(0.03) });
  }
  /** What the hands do, close to the ear, or a magazine that lands `away` metres off. */
  function handle(kind: Handled, at: number, away = 0) {
    const near = 1 / (1 + away / 5);
    if (kind === 'out') duckMusic(at, 0.61, 0.89);
    if (kind === 'pull') duckMusic(at, 0.61, 0.2);
    play(pick(kind), {
      at: at + away / SOUND,
      level: (kind === 'clatter' ? 0.3 : 0.4) * near * some(0.1) * (loud[kind] ?? 1),
      wet: 0.05 + 0.1 * (1 - near),
      pan: away ? 0 : 0.16,
      speed: some(0.03),
    });
  }
  /** A pair of swing doors is thrown open, `away` metres off: the blow of a body and the clatter of steel. */
  function door(at: number, away: number, side: number) {
    const near = 1 / (1 + away / 9),
      common = { at: at + away / SOUND, pan: side * 0.85, wet: 0.2 + 0.4 * (1 - near), dull: 1100 + 8000 * near * near };
    play(pick('fall'), { ...common, level: 0.95 * near, speed: 0.78 * some(0.06) });
    play(pick('metal'), { ...common, at: common.at + 0.012, level: 0.36 * near, speed: 0.42 * some(0.08) });
    play(pick('metal'), { ...common, at: common.at + 0.21 + 0.05 * Math.random(), level: 0.17 * near, speed: 0.5 * some(0.08) });
  }
  /** A voice in the corridor. It carries further than the small sounds. */
  function voiced(away: number, side: number) {
    const near = 1 / (1 + away / 6);
    return { level: near * (loud.groan ?? 1), dull: 900 + 11000 * near * near, pan: side * 0.85, wet: 0.1 + 0.35 * (1 - near) };
  }
  /** A soft shoe impact underneath the hard nail clicks gives the dog weight. */
  function tread(at: number, where: Bearing, pitch: number, dog: boolean) {
    const mix = dog ? houndMix(where, true) : perspective(where, true),
      name = dog && buffers.claw.length ? 'claw' : buffers.shuffle.length ? 'shuffle' : buffers.step.length ? 'step' : 'fall';
    if (!mix.level) return;
    play(pick(name), {
      ...mix, at: at + where.away / SOUND, level: mix.level * (name === 'fall' ? 0.23 : dog ? 0.91 : 0.64) * some(0.08),
      speed: (name === 'fall' ? 1.7 : name === 'step' ? 0.72 : pitch) * some(0.055),
    });
    if (name === 'claw' && buffers.step.length)
      play(pick('step'), { ...mix, at: at + where.away / SOUND, level: mix.level * 0.28, speed: 1.22 * some(0.06) });
  }
  // Only one hound can arrive in a wave. Its warning never waits for a free human voice.
  let growl: ReturnType<typeof play> | undefined, nextGrowl = 0, take = 1;
  function silenceHound(at: number) {
    if (!growl) return;
    growl.volume.gain.setTargetAtTime(0, at, 0.029);
    growl.source.stop(at + 0.16);
    growl = undefined;
  }
  function hunt(at: number, where: Bearing, landed: boolean, pitch: number) {
    if (landed) tread(at, where, pitch, true);
    const mix = houndMix(where);
    if (mix.level === 0 || where.away <= 0.94) {
      silenceHound(at);
      return;
    }
    if (growl && at < nextGrowl && playing.has(growl.source)) {
      growl.volume.gain.setTargetAtTime(mix.level, at, 0.035);
      growl.filter!.frequency.setTargetAtTime(mix.dull, at, 0.035);
      growl.side.pan.setTargetAtTime(mix.pan, at, 0.035);
      growl.send.gain.setTargetAtTime(mix.wet, at, 0.035);
      return;
    }
    const sound = buffers.snarl[take];
    if (!sound) return;
    const speed = pitch * some(0.055), start = at + where.away / SOUND;
    if (!growl) duckMusic(at, 0.57, 0.86);
    growl = play(sound, { ...mix, at: start, speed });
    nextGrowl = start + sound.duration / speed;
    take = take === 1 ? 2 : 1;
  }
  /** Follow the speaker even while the listener turns away. */
  function groan(at: number, where: Bearing, pitch: number, warn: boolean): Groan | undefined {
    const name = warn && buffers.rasp.length ? 'rasp' : 'groan';
    if (!buffers[name].length) return;
    const strength = (name === 'groan' ? loud.groan ?? 1 : 0.92) * some(0.06),
      mix = perspective(where),
      voice = play(pick(name), { ...mix, level: mix.level * strength, at: at + where.away / SOUND, speed: pitch * some(0.04) });
    if (warn) duckMusic(at, 0.43, 0.65, 0.36);
    let over = false;
    voice.source.addEventListener('ended', () => (over = true));
    return {
      place(position) {
        if (over || !playing.has(voice.source)) return false;
        const { level, dull, pan, wet } = perspective(position), now = ctx.currentTime;
        voice.volume.gain.setTargetAtTime(level * strength, now, 0.04);
        voice.filter?.frequency.setTargetAtTime(dull, now, 0.04);
        voice.side.pan.setTargetAtTime(pan, now, 0.04);
        voice.send.gain.setTargetAtTime(wet, now, 0.04);
        return true;
      },
      hush() {
        if (over) return;
        over = true;
        const now = ctx.currentTime;
        voice.volume.gain.setTargetAtTime(0, now, 0.03);
        voice.source.stop(now + 0.2);
      },
    };
  }
  let gasp = 0;
  /** The last breath of somebody who falls. It sinks as the air leaves, just behind the crack of the shot. */
  function cry(at: number, away: number, side: number, pitch: number) {
    const count = buffers.expire.length + (buffers.groan.length ? breaths.length : 0);
    if (!count) return;
    gasp = (gasp + 1 + Math.floor(Math.random() * (count - 1))) % count;
    if (gasp < buffers.expire.length) {
      play(buffers.expire[gasp]!, { ...voiced(away, side), at: at + 0.09 + away / SOUND, speed: pitch * some(0.05) });
      return;
    }
    const { take, from, seconds } = breaths[gasp - buffers.expire.length]!,
      sound = voiced(away, side),
      speed = pitch * some(0.05),
      start = at + 0.09 + away / SOUND,
      end = start + seconds / (speed * 0.89),
      { source, volume } = play(buffers.groan[take]!, { ...sound, at: start, from, speed });
    source.playbackRate.setValueAtTime(speed, start);
    source.playbackRate.linearRampToValueAtTime(speed * 0.78, end);
    volume.gain.setValueAtTime(0, start);
    volume.gain.linearRampToValueAtTime(sound.level, start + 0.03);
    volume.gain.setValueAtTime(sound.level, start + (end - start) * 0.6);
    volume.gain.linearRampToValueAtTime(0, end);
    source.stop(end);
  }
  return { out, music, duck, use, actions, pursuit, tread, hunt, silenceHound, clear, shot, blast, pump, hit, fall, door, footstep, wound, handle, groan, cry };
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
    muted = false,
    paused = false;
  const waiting: ((context: AudioContext, music: GainNode) => void)[] = [];
  function mix() {
    if (!ctx || !desk) return;
    if (muted || paused) desk.clear();
    desk.out.gain.setTargetAtTime(muted || paused ? 0 : 1, ctx.currentTime, 0.012);
  }
  const toggle = btn('Sound on', () => {
    muted = !muted;
    toggle.setAttribute('aria-pressed', String(!muted));
    toggle.textContent = muted ? 'Sound off' : 'Sound on';
    if (!muted) unlock();
    mix();
  });
  toggle.id = 'sound';
  toggle.setAttribute('aria-pressed', String(!muted));
  function failed() {
    muted = true;
    toggle.setAttribute('aria-pressed', 'false');
    toggle.textContent = 'Audio unavailable';
    toggle.disabled = true;
  }
  /** Until they are here, and if they never come, the sounds made in code go on. */
  function load(ctx: AudioContext, desk: ReturnType<typeof mixingDesk>) {
    void recording(ctx, new URL('./sounds/pursuit.m4a', import.meta.url).href)
      .then(desk.pursuit)
      .catch((cause: unknown) => console.warn('Using fallback footsteps.', cause));
    void recording(ctx, new URL('./sounds/actions.m4a', import.meta.url).href)
      .then(desk.actions)
      .catch((cause: unknown) => console.warn('Using the original action sounds.', cause));
    for (const [name, { files, level }] of Object.entries(recordings) as [Recorded, (typeof recordings)[Recorded]][])
      Promise.all(files.map((file) => recording(ctx, file))).then(
        (recorded) => desk.use(name, recorded, level),
        (cause: unknown) => console.warn('A recorded sound is unavailable. The others go on.', cause),
      );
  }
  function unlock() {
    if (muted) return;
    try {
      if (!ctx) {
        ctx = new AudioContext();
        desk = mixingDesk(ctx, takes);
        desk.out.connect(workOutput(ctx));
        for (const join of waiting.splice(0)) join(ctx, desk.music);
        load(ctx, desk);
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
    if (!muted && !paused && ctx && desk) act(desk, ctx.currentTime);
  }
  return {
    unlock,
    pause(value: boolean) {
      paused = value;
      mix();
    },
    reset: () => desk?.clear(),
    get on() {
      return !muted;
    },
    toggle: () => toggle.click(),
    shot: () => now((desk, at) => desk.shot(at, read().z, read().angle)),
    blast: () => now((desk, at) => desk.blast(at, read().z, read().angle)),
    pump: (kind: 'back' | 'forth' | 'insert') => now((desk, at) => desk.pump(kind, at)),
    hit: (kind: Struck, away: number, head = false) => now((desk, at) => desk.hit(kind, at, away, head)),
    fall: (away: number) => now((desk, at) => desk.fall(at, away)),
    door: (away: number, side: number) => now((desk, at) => desk.door(at, away, side)),
    footstep: (foot: number, running: number) => now((desk, at) => desk.footstep(at, foot, running)),
    wound: (side: number, fatal: boolean, dog: boolean) => now((desk, at) => desk.wound(at, side, fatal, dog)),
    handle: (kind: Handled, away?: number) => now((desk, at) => desk.handle(kind, at, away)),
    tread: (where: Bearing, pitch: number) => now((desk, at) => desk.tread(at, where, pitch, false)),
    hunt: (where: Bearing, landed: boolean, pitch: number) => now((desk, at) => desk.hunt(at, where, landed, pitch)),
    silenceHound: () => now((desk, at) => desk.silenceHound(at)),
    groan: (where: Bearing, pitch: number, warn: boolean) => {
      let voice: Groan | undefined;
      now((desk, at) => (voice = desk.groan(at, where, pitch, warn)));
      return voice;
    },
    cry: (away: number, side: number, pitch: number) => now((desk, at) => desk.cry(at, away, side, pitch)),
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
