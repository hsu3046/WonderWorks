// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// The song and the walk share one beat. The song keeps its own time and the walk leans towards it, too little to be seen.
import {createSound, recording} from '../runtime/sound.ts';
import {BEAT} from './gait.ts';

const BAR = 4 * BEAT;
/** The file is cut to whole bars, so that its end meets its beginning on the beat. */
export const SONG = 91 * BAR;

/** What `value` lacks to the nearest multiple of `unit`, from -unit / 2 to unit / 2. */
const short = (value: number, unit: number): number => Math.round(value / unit) * unit - value;
/**
 * Seconds by which a walk at `t` is behind the song, which is at `heard`. At half speed she steps on every second beat and at
 * double speed twice on each, so in her own time the song runs slower or faster too.
 */
export const behind = (heard: number, t: number, speed: number): number => -short(heard * speed - t, BEAT);
/** The place in the song nearest to `heard` that fits a walk at `t`. Unless she is slowed down, whole bars of hers fit as well. */
export const fitting = (heard: number, t: number, speed: number): number => heard + short(heard * speed - t, speed >= 1 ? BAR : BEAT) / speed;
/** How far the walk is moved on in a frame of `dt` seconds: never more than a twelfth of its pace. */
export const lean = (late: number, dt: number, speed: number): number => {
  const most = dt * speed / 12, k = 1 - Math.exp(-dt * 4);
  return Math.max(-most, Math.min(most, late * k));
};

export interface Music {
  /** Call once a frame, and with `running` false when the walk stops. */
  update(running: boolean, landing?: number): void;
  /** Seconds to add to the walk so that it stays on the beat. */
  lead(t: number, dt: number, speed: number): number;
}
export function makeMusic(button: HTMLButtonElement, url: string, quiet: () => boolean, missing: () => void): Music {
  let context: AudioContext | undefined, output: AudioNode | undefined, song: AudioBuffer | undefined;
  /** `zero` is the moment on the clock of the device at which the song would have begun. */
  let playing: {source: AudioBufferSourceNode; gain: GainNode; zero: number} | undefined;
  const sound = createSound<number | undefined>(button, mix => side => {
    if (side === undefined) return;
    const pan = side ? .16 : -.16;
    // Hard heel tip, the hollow knock of the floor, then the front of the shoe.
    const pitch = (side ? 1.03 : .97) + (Math.random() - .5) * .05;
    mix.burst({hz: 4050, to: 1820, q: .75, length: .06, level: .55, attack: .0006, pan});
    mix.strike({hz: 1840 * pitch, to: 1450, length: .041, level: .105, attack: .0006, pan});
    mix.strike({hz: 492 * pitch, to: 335, length: .108, level: .15, attack: .001, pan});
    const delay = .068 + Math.random() * .009;
    mix.burst({hz: 2320, to: 940, q: .68, length: .07, level: .38, attack: .001, delay, pan});
    mix.strike({hz: 345 * pitch, to: 225, length: .10, level: .092, attack: .001, delay, pan});
  }, {
    volume: .75, toggleFade: .25, quiet,
    connectMusic: (device, out) => {
      context = device; output = out;
      recording(device, url).then(found => { song = found; }).catch((cause: unknown) => { console.warn('The music is unavailable.', cause); missing(); });
    },
  });
  /** Start the song at `from`. A song that is playing already moves there within a blink. */
  function cue(device: AudioContext, out: AudioNode, buffer: AudioBuffer, from: number): void {
    const now = device.currentTime, source = device.createBufferSource(), gain = device.createGain();
    if (playing) { playing.gain.gain.setTargetAtTime(0, now, .012); playing.source.stop(now + .08); }
    source.buffer = buffer; source.loop = true; source.loopEnd = Math.min(SONG, buffer.duration);
    gain.gain.value = 0; gain.gain.setTargetAtTime(1, now, .012);
    source.connect(gain).connect(out); source.onended = () => gain.disconnect();
    source.start(now, (from % SONG + SONG) % SONG); playing = {source, gain, zero: now - from};
  }
  return {
    update: (running, landing) => sound.update(running, () => landing),
    lead(t, dt, speed) {
      if (!context || !output || !song || context.state !== 'running' || button.ariaPressed !== 'true') return 0;
      // What is heard now left the program a moment ago, much longer ago with wireless headphones.
      const delay = Math.min(.4, context.outputLatency || context.baseLatency || 0), heard = playing ? context.currentTime - playing.zero - delay : 0;
      const late = behind(heard, t, speed);
      if (playing && Math.abs(late) < BEAT / 8) return lean(late, dt, speed);
      const place = fitting(heard, t, speed); cue(context, output, song, (place < 0 ? place + BAR / speed : place) + delay);
      return 0;
    },
  };
}
