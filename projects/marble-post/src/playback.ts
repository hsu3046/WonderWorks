// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { asset } from './assets.ts';
import { decode, playTake, type Bank } from './sampler.ts';
import { arrange, letterPeak } from './soundtrack.ts';
import type { Tracks } from './track.ts';

// The shared Wonderworks foley mixer remains independent of the score.
// Decode only after a sound gesture. A silent viewer reads no audio assets.
export function soundtrack(
  button: HTMLButtonElement,
  tracks: Tracks,
  signal: AbortSignal,
  warn: (text: string) => void,
) {
  const peak = letterPeak(tracks);
  let context: AudioContext | undefined,
    bank: Bank | undefined,
    loading = false;
  let take: ReturnType<typeof playTake> | undefined;
  let music = true,
    rate = -1,
    origin = 0,
    heartbeat = 0,
    watch = 0,
    rest = 0;
  const enabled = () => button.getAttribute('aria-pressed') === 'true';
  function stop() {
    take?.stop();
    take = undefined;
    window.clearInterval(watch);
    window.clearTimeout(rest);
    rest = window.setTimeout(() => {
      if (!take && context?.state === 'running') context.suspend().catch(unavailable);
    }, 90);
  }
  function unavailable(error: unknown) {
    if (signal.aborted) return;
    console.warn('Could not play the recorded soundtrack', error);
    warn('녹음된 소리를 열 수 없어 장치 효과음만 재생합니다. 소리를 껐다 켜면 다시 시도합니다.');
  }
  button.addEventListener(
    'click',
    () => {
      if (!enabled()) {
        stop();
        return;
      }
      try {
        window.clearTimeout(rest);
        rest = 0;
        context ??= new AudioContext({ latencyHint: 'interactive' });
        void context.resume().catch(unavailable);
        if (bank || loading) return;
        loading = true;
        decode(context, async file => {
          const response = await fetch(asset('sound/' + file), { signal });
          if (!response.ok) throw Error('Audio ' + file + ' (' + response.status + ')');
          return response.arrayBuffer();
        })
          .then(value => {
            if (!signal.aborted) bank = value;
          })
          .catch(unavailable)
          .finally(() => {
            loading = false;
          });
      } catch (cause) {
        unavailable(cause);
      }
    },
    { signal },
  );
  signal.addEventListener(
    'abort',
    () => {
      take?.stop();
      window.clearInterval(watch);
      window.clearTimeout(rest);
      void context?.close().catch(cause => console.warn('Could not close sound', cause));
      context = undefined;
      bank = undefined;
    },
    { once: true },
  );
  return {
    // This is time on the edited timeline, even in slow motion.
    position(speed: number) {
      if (take && rate === speed && context?.state === 'running') return context.currentTime - origin;
    },
    setMusic(value: boolean) {
      music = value;
      take?.setMusic(value);
    },
    update(playing: boolean, elapsed: number, speed: number) {
      if (!context || signal.aborted) return;
      if (!playing || !enabled()) {
        if (take || (!rest && context.state === 'running')) stop();
        return;
      }
      if (!bank) return;
      heartbeat = performance.now();
      const now = context.currentTime;
      // The audio clock runs freely between frames. Rebuild from the current
      // playhead after a seek, a loop, a speed change or a long GPU stall.
      if (take && rate === speed && Math.abs(now - origin - elapsed) < 0.085) return;
      take?.stop();
      window.clearTimeout(rest);
      window.clearInterval(watch);
      rest = 0;
      if (context.state !== 'running') void context.resume().catch(unavailable);
      rate = speed;
      origin = now - elapsed;
      take = playTake(context, context.destination, bank, arrange(speed, peak), elapsed, music, now);
      watch = window.setInterval(() => {
        if (performance.now() - heartbeat > 420) stop();
      }, 180);
    },
  };
}
