// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import type { Handled } from './foley.ts';

export type Action = Handled | 'step' | 'fall' | 'hurt' | 'attack' | 'expire' | 'death' | 'cycle' | 'blow' | 'snap';

/** One mono AAC file in playback order. Each padded take has 40 ms of silence before the sound. */
const cues: Record<Action, [slotMs: number, takes: number]> = {
  out: [400, 2],
  in: [400, 2],
  pull: [200, 1],
  slide: [300, 1],
  empty: [250, 1],
  clatter: [550, 2],
  pocket: [1000, 2],
  step: [400, 5],
  fall: [700, 2],
  hurt: [950, 3],
  attack: [1050, 3],
  expire: [1200, 2],
  death: [3250, 1],
  cycle: [450, 3],
  blow: [500, 3],
  snap: [400, 3],
};

/** Cut at the device's sample rate. Independent buffers keep a slowed-down take inside its slot. */
export function splitActions(ctx: BaseAudioContext, reel: AudioBuffer) {
  return split(ctx, reel, cues);
}

export type Pursuit = 'shuffle' | 'claw' | 'rasp' | 'snarl';
export function splitPursuit(ctx: BaseAudioContext, reel: AudioBuffer) {
  return split<Pursuit>(ctx, reel, { shuffle: [550, 8], claw: [250, 6], rasp: [1650, 2], snarl: [1150, 3] });
}

function split<K extends string>(ctx: BaseAudioContext, reel: AudioBuffer, slots: Record<K, [number, number]>) {
  const rate = reel.sampleRate,
    pcm = reel.getChannelData(0),
    sounds = {} as Record<K, AudioBuffer[]>;
  let ms = 0;
  for (const name of Object.keys(slots) as K[]) {
    const [length, count] = slots[name];
    sounds[name] = Array.from({ length: count }, () => {
      const from = Math.round(((ms + 36) * rate) / 1000);
      ms += length;
      const to = Math.round(((ms - 8) * rate) / 1000);
      if (to > pcm.length) throw new Error('Incomplete Zombie Ward effects');
      const take = ctx.createBuffer(1, to - from, rate);
      take.copyToChannel(pcm.subarray(from, to), 0);
      return take;
    });
  }
  return sounds;
}
