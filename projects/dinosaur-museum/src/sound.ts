// SPDX-License-Identifier: GPL-3.0-only
import cues from './cues.json';
import { waterSounds, type WaterCue } from './wading';
import { file } from './files';
import { el, label } from './guide';

export type Clip = keyof typeof cues | WaterCue;
export type Play = (name: Clip, x: number, z: number, level: number, speed: number) => void;

export function galleryAudio() {
  const wade = waterSounds();
  const button = el('sound');
  const isSpeaker = (target: EventTarget | null) => target instanceof Element && target.closest('#sound,#ww-sound');
  // Stream one copy across all three modes. Only the short spatial cues
  // need to be decoded and kept in memory for sample-accurate triggering.
  const music = new Audio();
  music.loop = true;
  music.preload = 'none';
  music.src = file('triple-crown.mp3');
  let score: GainNode | undefined;
  let stopped = false;
  let volume = 0.21;
  function syncMusic() {
    if (!score || !ctx) return;
    if (document.hidden || stopped || !enabled) {
      music.pause();
      return;
    }
    if (music.paused && !music.error) {
      // Mobile browsers can require a second gesture on pointerup.
      void music.play().catch(() => {});
    }
  }
  function musicMode(mode: string) {
    volume = mode === 'night' ? 0.115 : mode === 'plains' ? 0.24 : 0.21;
    if (ctx && score) score.gain.setTargetAtTime(volume, ctx.currentTime, 0.65);
  }
  document.addEventListener('visibilitychange', syncMusic);
  const source = fetch(file('gallery.mp3'))
    .then((r) => r.arrayBuffer())
    .catch(() => null);
  let ctx: AudioContext | undefined,
    water: AudioBuffer | undefined,
    bank: AudioBuffer | undefined,
    mix: GainNode,
    air: GainNode,
    reflections: GainNode;
  let enabled = true,
    silent = false,
    level = 0,
    failed = false;
  let x = 0,
    z = 0,
    yaw = 0;
  function refresh() {
    const unlocked = ctx?.state === 'running';
    const audible = enabled && unlocked && (!failed || !!score);
    if (button.getAttribute('aria-pressed') !== String(audible) || failed)
      label(
        'sound',
        audible ? 'speaker' : 'quiet',
        failed && !score ? '소리를 불러오지 못했습니다' : audible ? '소리 끄기 (M)' : '소리 켜기 (M)',
      );
    button.setAttribute('aria-pressed', String(audible));
    if (ctx && mix) {
      mix.gain.setTargetAtTime(enabled && !silent ? 0.84 : 0, ctx.currentTime, 0.029);
      const outside = document.body.dataset.mode === 'plains';
      reflections.gain.setTargetAtTime(outside ? 0.013 : 0.13, ctx.currentTime, 0.045);
      air.gain.setTargetAtTime(outside ? 0.087 : 0.024 + 0.027 * level, ctx.currentTime, 0.22);
    }
  }
  function start() {
    if ((failed && !score) || !enabled) return;
    try {
      if (!ctx) {
        const ac = (ctx = new AudioContext({ latencyHint: 'interactive' }));
        mix = ac.createGain();
        air = ac.createGain();
        air.gain.value = 0;
        air.connect(mix);
        const limiter = ac.createDynamicsCompressor();
        limiter.threshold.value = -11;
        limiter.ratio.value = 5;
        limiter.knee.value = 8;
        limiter.attack.value = 0.005;
        limiter.release.value = 0.21;
        const master = ac.createGain();
        mix.connect(limiter).connect(master).connect(ac.destination);
        const slider = document.querySelector<HTMLInputElement>('#ww-volume');
        if (slider) {
          master.gain.value = slider.valueAsNumber / 100;
          slider.addEventListener('input', () => master.gain.setTargetAtTime(slider.valueAsNumber / 100, ac.currentTime, 0.02));
        }
        // Keep the score clear of the delay used for indoor reflections.
        const gain = ac.createGain();
        gain.gain.value = volume;
        ac.createMediaElementSource(music).connect(gain).connect(limiter);
        score = gain;
        // A short, quiet pair of wall reflections past the dry signal.
        reflections = ac.createGain();
        reflections.gain.value = 0.13;
        const delay = ac.createDelay();
        delay.delayTime.value = 0.125;
        mix.connect(delay).connect(reflections).connect(limiter);
        reflections.connect(delay);
        ac.onstatechange = refresh;
        fetch(file('wade.mp3'))
          .then((r) => r.arrayBuffer())
          .then((bytes) => ac.decodeAudioData(bytes))
          .then((audio) => {
            water = audio;
          })
          .catch(() => console.warn('Water sounds unavailable'));
        source
          .then(async (bytes) => {
            if (!bytes) throw Error('gallery.mp3');
            bank = await ac.decodeAudioData(bytes);
            const bed = ac.createBufferSource();
            bed.buffer = bank;
            bed.loop = true;
            bed.loopStart = cues.air[0];
            bed.loopEnd = bed.loopStart + cues.air[1];
            bed.connect(air);
            bed.start(0, bed.loopStart);
            refresh();
          })
          .catch(() => {
            failed = true;
            refresh();
          });
      }
      syncMusic();
      if (ctx.state !== 'running') void ctx.resume().then(refresh);
      refresh();
    } catch {
      failed = true;
      refresh();
    }
  }
  function toggle() {
    enabled = !(enabled && ctx?.state === 'running');
    if (enabled) start();
    else syncMusic();
    refresh();
  }
  window.addEventListener(
    'pointerdown',
    (e) => {
      if (!isSpeaker(e.target)) start();
    },
    true,
  );
  window.addEventListener(
    'pointerup',
    (e) => {
      if (
        e.pointerType === 'touch' &&
        !isSpeaker(e.target) &&
        (ctx?.state !== 'running' || music.paused)
      )
        start();
    },
    true,
  );
  window.addEventListener(
    'keydown',
    (e) => {
      if (e.code === 'KeyM' && !e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey) toggle();
      else if (e.code !== 'KeyM' && !isSpeaker(e.target)) start();
    },
    true,
  );
  button.onclick = toggle;
  refresh();
  const play: Play = (name, px, pz, volume, speed) => {
    if (!enabled || silent || !bank || !ctx || ctx.state !== 'running' || level < 0.06) return;
    const dx = px - x,
      dz = pz - z,
      range = Math.hypot(dx, dz);
    const call = ['roar', 'bellow', 'grunt', 'cry'].includes(name);
    let gain = (volume * level) / (1 + (range / (call ? 10 : 8)) ** 2.8);
    if (gain < 0.018 || range > (call ? 31 : 22)) return;
    const pan = (0.92 * (dx * Math.cos(yaw) - dz * Math.sin(yaw))) / Math.max(1, range);
    let offset,
      duration,
      delay = 0,
      buffer = bank;
    if (name === 'splash' || name === 'drip') {
      if (!water) return;
      const cue = wade(name, ctx.currentTime, gain, speed);
      if (!cue || cue.gain < 0.012) return;
      ({ offset, duration, delay, gain, speed } = cue);
      buffer = water;
    } else [offset, duration] = cues[name];
    const sound = ctx.createBufferSource(),
      g = ctx.createGain(),
      stereo = ctx.createStereoPanner();
    sound.buffer = buffer;
    sound.playbackRate.value = speed;
    g.gain.value = gain;
    stereo.pan.value = pan;
    sound.connect(g).connect(stereo).connect(mix);
    sound.start(ctx.currentTime + delay, offset, duration);
  };
  return {
    play,
    musicMode,
    stop() {
      stopped = true;
      syncMusic();
    },
    mute(value: boolean) {
      silent = value;
      refresh();
    },
    listen(px: number, pz: number, angle: number, n: number) {
      x = px;
      z = pz;
      yaw = angle;
      if (level !== n) {
        level = n;
        refresh();
      }
    },
  };
}
