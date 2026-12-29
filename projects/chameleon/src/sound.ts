// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Wildlife, moving leaf foley and the score share the same Web Audio clock.
import {birds, crickets, drop, gusts} from '../runtime/nature.ts';
import {chance, type Mixer, type Score, type Part} from '../runtime/sound.ts';
import type {BiomeId} from './biomes.ts';

export interface SoundState {
  readonly time: number;
  readonly biome: BiomeId;
  readonly musicLevel: number;
  readonly zoomLevel: number; // 0 = wide, 1 = macro close-up
  readonly yaw: number;
  readonly strikes: number;
  readonly foundCount: number;
  readonly rustles: number;
  readonly lures: number;
  readonly camoWaves: number;
  readonly steps: number;
}

// Bird calls have two separate sources in the canopy. The same bird remains
// in place during an orbit. Night and the dry habitat have no forest song.
const soundscape = {
  rainforest: {birds: 0.29, canopy: 0.24, insects: 0.068, wind: 0.075, air: 4600},
  autumn: {birds: 0.36, canopy: 0.055, insects: 0.028, wind: 0.12, air: 6200},
  desert: {birds: 0, canopy: 0, insects: 0.022, wind: 0.09, air: 1250},
  conservatory: {birds: 0, canopy: 0, insects: 0.15, wind: 0.032, air: 2200},
} satisfies Record<BiomeId, Record<'birds' | 'canopy' | 'insects' | 'wind' | 'air', number>>;

/** Compose adaptive biome ambiance and tactile chameleon foley for createSound(). */
export function compose(mixer: Mixer): Score<SoundState> {
  // The 27-bar loop retains the opening once. Keep this Part object stable
  // so changes of habitat never restart the music.
  const theme: Part = {from: 0, loop: [3.684, 98.9831]};
  const music = mixer.track('./beneath-the-moving-leaf.m4a');
  let dip = 0;
  const breeze = mixer.loop('./sound/wind.mp3', 20);
  const songbirds = mixer.loop('./sound/birds.mp3', 31);
  const chorus = mixer.loop('./sound/insects.mp3', 21);
  const canopy = mixer.loop('./sound/canopy.m4a', 27);
  const brush = mixer.takes('./sound/leaf-1.m4a', './sound/leaf-2.m4a', './sound/leaf-3.m4a');
  const lowWind = mixer.noise({filter: 'bandpass', hz: 350, q: 0.75});
  const singBirds = birds(mixer);
  const singCrickets = crickets(mixer);

  return (now, before, seconds) => {
    const g = gusts(now.time);
    dip = Math.max(0, dip - seconds);
    if (now.strikes > before.strikes || now.foundCount > before.foundCount) dip = 0.63;
    music.play(theme);
    music.level(now.musicLevel * (dip > 0 ? 0.25 : 0.46) * (1 - 0.1 * now.zoomLevel), dip > 0 ? 0.045 : 0.5);

    const scene = soundscape[now.biome];
    const near = now.zoomLevel;
    const wildlife = (1 - 0.23 * near) * (dip > 0 ? 0.62 : 1);
    const isDesert = now.biome === 'desert';
    const isNight = now.biome === 'conservatory';

    // The loops start at independent offsets. Vary their presence slowly
    // to leave audible gaps without resetting a loop at a biome transition.
    const phrase = 0.78 + 0.22 * Math.sin(now.time * 0.127);
    songbirds.level(scene.birds * wildlife * phrase, 0.65);
    songbirds.pan(0.48 * Math.sin(now.yaw - 2.32), 0.18);
    songbirds.tone(11000 - near * 3500, 0.4);
    canopy.level(scene.canopy * wildlife * (1.7 - phrase), 0.8);
    canopy.pan(0.37 * Math.sin(now.yaw + 0.81), 0.25);
    chorus.level(scene.insects * (0.72 + g * 0.44), 0.85);
    chorus.tone(isNight ? 8200 : 6000, 0.55);
    breeze.level(scene.wind * (0.45 + g * 0.8), 0.6);
    breeze.tone(scene.air * (0.7 + 0.3 * g), 0.7);
    lowWind.level((breeze.ready ? 0.025 : 0.1) * (0.4 + g), 0.4);
    lowWind.tone(isDesert ? 245 + g * 190 : 340 + g * 160, 0.5);
    lowWind.pan(Math.sin(now.yaw + now.time * 0.11) * 0.32, 0.55);

    if (scene.birds && !songbirds.ready && !canopy.ready) singBirds(0.041, seconds, 0.16);
    if (!chorus.ready && (isDesert || isNight)) singCrickets(isNight ? 0.028 : 0.012, seconds);
    if ((now.biome === 'rainforest' || isNight) && chance(isNight ? 0.1 : 0.15, seconds)) {
      drop(mixer, 0.018 + Math.random() * 0.018, Math.random() * 1.4 - 0.7);
    }

    // A short, damp contact at the instant the prey sticks to the tongue.
    if (now.strikes > before.strikes) {
      mixer.burst({filter: 'bandpass', hz: 1840, q: 0.86, level: 0.26, length: 0.102, attack: 0.003, echo: 0.09});
      mixer.strike({hz: 460, to: 178, level: 0.092, length: 0.062, attack: 0.002, echo: 0.08});
      mixer.burst({filter: 'lowpass', hz: 720, level: 0.14, length: 0.142, attack: 0.008, delay: 0.09});
    }

    // Event: Chameleon spotted! (botanical harmonic chime + rustle)
    if (now.foundCount > before.foundCount) {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((hz, idx) => {
        mixer.strike({
          wave: 'sine',
          hz,
          level: 0.056 - idx * 0.008,
          length: 0.42 + idx * 0.08,
          attack: 0.012,
          delay: idx * 0.065,
          pan: -0.3 + idx * 0.2,
          echo: 0.55,
        });
      });
      mixer.burst({filter: 'bandpass', hz: 2200, q: 1.5, level: 0.075, length: 0.16, attack: 0.01});
    }

    if (now.rustles > before.rustles || now.camoWaves > before.camoWaves) {
      const pan = Math.random() * 1.2 - 0.6;
      if (!brush({level: 0.52, pan, echo: 0.08, speed: 0.92})) {
        mixer.burst({filter: 'bandpass', hz: 1700, q: 0.86, level: 0.08, length: 0.22, attack: 0.024, pan});
      }
    }

    // Short flutter as a moth lifts from a leaf.
    if (now.lures > before.lures) {
      brush({level: 0.31, speed: 1.15, pan: -0.29});
      for (let i = 0; i < 4; i++) {
        mixer.burst({
          filter: 'bandpass',
          hz: 1150 + 240 * i,
          q: 0.75,
          level: 0.073 - 0.009 * i,
          length: 0.086,
          attack: 0.014,
          delay: 0.048 * i,
          pan: -0.31 + i * 0.055,
        });
      }
    }

    if (now.steps > before.steps) {
      const side = now.steps % 2 ? 1 : -1;
      if (now.steps % 3 !== 0)
        brush({level: 0.072 + 0.066 * near, pan: 0.22 * side, speed: 0.79 + Math.random() * 0.17});
      mixer.burst({
        filter: 'bandpass',
        hz: 760 + 380 * Math.random(),
        q: 1.25,
        level: 0.026 + near * 0.043,
        length: 0.072,
        attack: 0.004,
        pan: 0.12 * side,
      });
    }
  };
}
