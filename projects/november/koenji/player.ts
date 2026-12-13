// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { btn, instructions } from '../shared/studio';
import { studyHidden } from '../shared/reference';
import { rate, soundtrack } from './ambience';
import { duration } from './walk';
import mixUrl from './collision.mp3?url';

async function track(ctx: AudioContext) {
  try {
    const response = await fetch(mixUrl, { signal: AbortSignal.timeout(12000) });
    if (!response.ok) throw new Error('Film mix unavailable');
    const audio = await ctx.decodeAudioData(await response.arrayBuffer());
    // Decoders may include MP3 frame padding. The film clock still stops at duration.
    if (Math.abs(audio.duration - duration) > 0.06) throw new Error('Wrong cut length');
    return audio;
  } catch (error) {
    console.warn('Collision unavailable, using station effects.', error);
    instructions('Music unavailable. Playing station effects only.');
  }
  const samples = soundtrack();
  const output = ctx.createBuffer(2, samples.length / 2, rate);
  for (let ch = 0; ch < 2; ch++) {
    const out = output.getChannelData(ch);
    for (let i = 0; i < out.length; i++) out[i] = samples[2 * i + ch];
  }
  return output;
}

export function audioControl(refresh: () => void) {
  let ctx: AudioContext | undefined,
    source: AudioBufferSourceNode | undefined,
    buffer: AudioBuffer | undefined;
  let base = 0,
    enabled = true,
    loading = false;
  function silence() {
    source?.stop();
    source?.disconnect();
    source = undefined;
  }
  function failed() {
    enabled = false;
    silence();
    button.textContent = 'Sound';
    instructions('Audio unavailable. Select Sound to retry.');
    refresh();
  }
  // resume() can stay pending until a gesture. Decode independently and let
  // statechange release the first frame only when the audio clock can run.
  function prepare() {
    if (!enabled) return;
    try {
      if (!ctx) {
        ctx = new AudioContext();
        ctx.onstatechange = refresh;
      }
      if (ctx.state !== 'running') void ctx.resume().catch(refresh);
      if (!buffer && !loading) {
        loading = true;
        void track(ctx)
          .then((audio) => {
            buffer = audio;
          })
          .catch(failed)
          .finally(() => {
            loading = false;
            refresh();
          });
      }
    } catch {
      failed();
    }
  }
  const button = btn('Mute', () => {
    enabled = !enabled;
    button.textContent = enabled ? 'Mute' : 'Sound';
    if (enabled) prepare();
    else silence();
    refresh();
  });
  for (const evt of ['visibilitychange', 'study-visibility'])
    document.addEventListener(evt, () => {
      if (studyHidden()) silence();
    });
  window.addEventListener('pagehide', silence);
  return {
    prepare,
    silence,
    blocked: () => enabled && ctx?.state !== 'running',
    ready: () => !enabled || (!!buffer && ctx?.state === 'running'),
    // The decoded track is the master clock even when a GPU drops a frame.
    position(time: number, dt: number) {
      if (!enabled) return Math.min(time + dt, duration);
      if (!ctx || !buffer || studyHidden()) return time;
      if (!source) {
        source = ctx.createBufferSource();
        source.buffer = buffer;
        source.connect(ctx.destination);
        base = ctx.currentTime - time;
        source.start(0, time);
      }
      return Math.min(ctx.currentTime - base, duration);
    },
  };
}
