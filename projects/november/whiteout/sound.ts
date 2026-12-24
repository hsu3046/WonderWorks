// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// The taxi, the snow under it and the patrol behind it, heard from above the player.
import { gusts } from '../../shared/runtime/nature';
import { createSound, near } from '../../shared/runtime/sound';
import { studyHidden } from '../shared/reference';
import type { Game } from './physics';

export function hear(game: Game, time: number, driving: boolean, caught: boolean) {
  const [player, ...patrol] = game.cars;
  let distance = Infinity,
    side = 0;
  for (const car of patrol) {
    const away = Math.hypot(car.x - player.x, car.z - player.z);
    if (away >= distance) continue;
    distance = away;
    // From this camera, +x is on the left of the screen.
    side = (player.x - car.x) / 12;
  }
  return {
    time,
    driving,
    caught,
    speed: Math.hypot(player.vx, player.vz),
    slip: player.slip,
    charge: player.charge,
    boost: player.boost,
    impact: player.impact,
    ice: player.onIce,
    pressure: game.pressure,
    traps: game.traps,
    cones: game.hits,
    siren: near(distance, 7),
    side: Math.max(-1, Math.min(1, side)),
  };
}
export type Moment = ReturnType<typeof hear>;

export const createChaseSound = (button: HTMLButtonElement) =>
  createSound<Moment>(
    button,
    (mixer) => {
      const engine = mixer.drone({ wave: 'sawtooth', hz: 48, cutoff: 330 }),
        rasp = mixer.drone({ wave: 'square', hz: 24, cutoff: 620 });
      const snow = mixer.noise({ filter: 'bandpass', hz: 520, q: 0.5 }),
        slide = mixer.noise({ filter: 'bandpass', hz: 1250, q: 0.9 });
      const wind = mixer.noise({ filter: 'bandpass', hz: 480, q: 0.6 }),
        siren = mixer.drone({ wave: 'triangle', hz: 700, cutoff: 1900 });
      let wail = 0;
      return (now, before, seconds) => {
        const pace = Math.min(1.5, now.speed / 9.3);
        wind.level(0.09 + gusts(now.time) * 0.14, 0.5);
        if (now.caught) {
          for (const layer of [engine, rasp, snow, slide, siren]) layer.level(0, 0.12);
          if (before.caught) return;
          mixer.burst({ filter: 'lowpass', hz: 900, to: 70, length: 0.6, level: 0.6 });
          mixer.strike({ wave: 'triangle', hz: 240, to: 58, length: 1.1, attack: 0.02, level: 0.34 });
          return;
        }
        // Charging a drift strains the engine; releasing it lets the pitch leap.
        const revs = 46 + pace * 52 + now.charge * 26 + Math.min(1, now.boost * 4) * 34;
        engine.level(now.driving ? 0.15 + pace * 0.07 : 0.07, 0.12);
        rasp.level(now.driving ? 0.035 + now.charge * 0.05 : 0.018, 0.12);
        engine.tone(revs, 0.09);
        rasp.tone(revs * 0.502, 0.09);
        snow.level(now.driving ? pace * 0.12 : 0, 0.15);
        const sliding = now.driving ? Math.min(1, now.slip / 6) : 0;
        slide.level(sliding * (now.ice ? 0.16 : 0.42), 0.06);
        slide.tone((now.ice ? 2600 : 950) + sliding * 600, 0.1);
        // The wail quickens as the patrol closes in.
        wail += seconds * (0.42 + now.pressure * 1.5);
        siren.tone(720 + 330 * Math.sin(wail * Math.PI * 2), 0.03);
        siren.level(now.driving ? now.siren * 0.07 : now.siren * 0.02, 0.2);
        siren.pan(now.side, 0.2);
        if (now.impact > before.impact + 0.05) {
          mixer.burst({ filter: 'lowpass', hz: 1300, to: 110, length: 0.24, level: 0.16 + now.impact * 0.46 });
          mixer.strike({ hz: 130, to: 46, length: 0.22, level: 0.12 + now.impact * 0.24 });
        }
        if (now.cones > before.cones) {
          mixer.strike({ wave: 'triangle', hz: 760, to: 330, length: 0.09, level: 0.2 });
          mixer.burst({ hz: 1700, q: 1.4, length: 0.08, level: 0.24 });
        }
        if (now.traps > before.traps) {
          for (const [i, hz] of [612, 947, 1633].entries())
            mixer.strike({ hz, length: 0.55 - i * 0.12, level: 0.09 });
          mixer.burst({ filter: 'highpass', hz: 1400, to: 3200, length: 1.5, attack: 0.05, level: 0.32 });
        }
        if (now.boost > before.boost + 0.05)
          mixer.burst({ hz: 420, to: 2400, q: 0.8, length: 0.7, attack: 0.09, level: 0.2 + now.boost * 0.4 });
      };
    },
    { quiet: studyHidden },
  );
