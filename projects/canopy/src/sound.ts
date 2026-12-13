// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import soundtrack from './canopy.mp3?url';
import { duration } from './flight';

export function sound(time: () => number, playing: () => boolean) {
  const button = document.querySelector<HTMLButtonElement>('#sound')!;
  const status = document.querySelector('output')!;
  let context: AudioContext | undefined;
  let buffer: AudioBuffer | undefined;
  let source: AudioBufferSourceNode | undefined;
  let volume: GainNode | undefined;
  let origin = 0;
  let enabled = true;
  let pending = false;

  function sync() {
    if (source && volume && context) {
      const now = context.currentTime;
      volume.gain.cancelScheduledValues(now);
      volume.gain.setTargetAtTime(0, now, 0.006);
      source.stop(now + 0.04);
      source = undefined;
    }
    if (!enabled || !playing()) return;
    if (!buffer) {
      void load();
      return;
    }
    if (context?.state !== 'running') return;
    const now = context.currentTime;
    const elapsed = time();
    // The soundtrack runs continuously across six visual cycles.
    const length = duration * 6;
    source = context.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.loopEnd = length;
    volume = context.createGain();
    volume.gain.setValueAtTime(0, now);
    volume.gain.linearRampToValueAtTime(1, now + 0.04);
    source.connect(volume).connect(context.destination);
    origin = now - elapsed;
    source.start(now, ((elapsed % length) + length) % length);
  }

  function update() {
    button.setAttribute('aria-pressed', String(enabled));
    button.title = enabled ? 'Mute (M)' : 'Turn sound on (M)';
  }

  function fail(error: unknown) {
    enabled = false;
    update();
    status.value = 'Unable to load sound. Press M to retry.';
    console.error(error);
  }

  async function load() {
    if (pending) return;
    pending = true;
    status.value = '';
    try {
      if (!context) {
        context = new AudioContext();
        context.onstatechange = () => {
          if (buffer && (context?.state !== 'running' || !source)) sync();
        };
      }
      // A blocked resume can stay pending until a gesture. Decode independently.
      const response = await fetch(soundtrack);
      if (!response.ok) throw new Error('Audio request failed (' + response.status + ')');
      buffer = await context.decodeAudioData(await response.arrayBuffer());
      sync();
    } catch (error) {
      fail(error);
    } finally {
      pending = false;
    }
  }

  function unlock() {
    if (!enabled || !context || context.state === 'running') return false;
    void context.resume().catch(fail);
    return true;
  }
  function toggle() {
    enabled = !enabled;
    update();
    sync();
    unlock();
  }
  button.hidden = false;
  update();
  button.addEventListener('click', toggle);
  return {
    sync,
    unlock,
    toggle,
    button,
    clock: () => (source && context?.state === 'running' ? context.currentTime - origin : undefined),
  };
}
