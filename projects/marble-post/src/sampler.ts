// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Both the offline film and the live player run this module. All times in
// a take are seconds on the projector, even during a slow-motion cut.
// Match the recorded effects to the synthesized contacts, leaving the score at unity.
export const effectsGain = 10 ** (2 / 20);
export const clips = {
  express: 'express.mp3',
  rolling: 'rolling.wav',
  domino: 'domino.wav',
  steel: 'steel.wav',
  train: 'train.wav',
  letter: 'letter.wav',
} as const;
export type Clip = keyof typeof clips;
export type Bank = Record<Clip, AudioBuffer>;
export type Voice = {
  clip: Clip;
  at: number;
  from: number;
  length: number;
  rate: number;
  gain: number;
  pan: number;
  attack: number;
  release: number;
};
export type Take = { voices: Voice[]; levels: [number, number][]; duration: number };
export async function decode(context: BaseAudioContext, read: (file: string) => Promise<ArrayBuffer>): Promise<Bank> {
  const sounds = await Promise.all(
    Object.entries(clips).map(async ([key, file]) => {
      const raw = await read(file);
      return [key, await context.decodeAudioData(raw)] as const;
    }),
  );
  return Object.fromEntries(sounds) as Bank;
}
// A seek into a phrase must restore its envelope too, including the
// quieter passages under the metallophone and Newton's cradle.
function automate(param: AudioParam, envelope: [number, number][], head: number, start: number) {
  let prev = envelope[0];
  for (const mark of envelope) {
    if (mark[0] <= head) {
      prev = mark;
      continue;
    }
    if (prev[0] <= head) {
      const f = (head - prev[0]) / (mark[0] - prev[0]);
      param.setValueAtTime(prev[1] + f * (mark[1] - prev[1]), start);
    }
    param.linearRampToValueAtTime(mark[1], start + mark[0] - head);
    prev = mark;
  }
  if (prev[0] <= head) param.setValueAtTime(prev[1], start);
}
export function playTake(
  context: BaseAudioContext,
  output: AudioNode,
  bank: Bank,
  take: Take,
  head = 0,
  music = true,
  start = context.currentTime,
) {
  const active: AudioBufferSourceNode[] = [];
  const sum = context.createGain(),
    song = context.createGain(),
    fader = context.createGain();
  sum.connect(output);
  song.connect(fader).connect(sum);
  fader.gain.value = music ? 1 : 0;
  automate(song.gain, take.levels, head, start);
  sum.gain.setValueAtTime(0, start);
  sum.gain.linearRampToValueAtTime(1, start + 0.014);
  for (const v of take.voices) {
    const local = Math.max(0, head - v.at);
    if (local >= v.length) continue;
    const when = start + Math.max(0, v.at - head);
    const gain = context.createGain();
    const src = context.createBufferSource();
    src.buffer = bank[v.clip];
    src.playbackRate.value = v.rate;
    src.connect(gain);
    if (v.clip === 'express') gain.connect(song);
    else {
      const pan = context.createStereoPanner();
      pan.pan.value = v.pan;
      gain.connect(pan).connect(sum);
    }
    const level = v.clip === 'express' ? v.gain : v.gain * effectsGain;
    automate(
      gain.gain,
      [
        [0, 0],
        [v.attack, level],
        [v.length - v.release, level],
        [v.length, 0],
      ],
      local,
      when,
    );
    src.start(when, v.from + local * v.rate);
    src.stop(when + v.length - local);
    active.push(src);
  }
  let stopped = false;
  return {
    setMusic(on: boolean) {
      fader.gain.setTargetAtTime(on ? 1 : 0, context.currentTime, 0.024);
    },
    stop() {
      if (stopped) return;
      stopped = true;
      const now = context.currentTime;
      sum.gain.cancelScheduledValues(now);
      sum.gain.setTargetAtTime(0, now, 0.004);
      for (const src of active) src.stop(now + 0.026);
    },
  };
}
