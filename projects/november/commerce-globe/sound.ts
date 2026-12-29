// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Urethane wheels on concrete, trucks on a rail, the sea around the deck and a speaker beside it.
import { drop, gusts } from '../../shared/runtime/nature.ts';
import { createSound, near, type Mixer, type Part, type Score } from '../../shared/runtime/sound.ts';
import { studyHidden } from '../shared/reference.ts';
import { halfDepth, halfWidth, parkHeight, wheelRadius, type Inputs, type Rider } from './physics.ts';
import { cadence, kicks } from './stance.ts';

/** How loud the recordings are, so that they take the place of the sounds made in code. */
const WHEELS = 0.75,
  TRUCKS = 0.35,
  LANDING = 1.4;
const wheelbase = 0.57,
  slab = 2.4;
/** Twenty-four bars at 92 beats a minute, after one bar that is heard once. */
const session: Part = { from: 0, loop: [2.6207, 65.2294] };
/** Shouts of four friends in one recording. After each one the silence behind it repeats, so it is heard once. */
export const cheers: readonly Part[] = [
  [0.08, 0.992], // Great!
  [1.572, 2.664], // Nice!
  [3.244, 4.286], // Perfect!
  [4.866, 5.938], // Awesome!
  [6.518, 7.678], // Amazing!
  [8.258, 9.51], // Let's go!
].map(([from, to]) => ({ from: from! - 0.03, loop: [to! + 0.1, to! + 0.4] }));
/** Seconds from one shout to the next, at least. */
const breath = 1.2;

/** From 0 to 1 along the ground, the same at the same place, with a feature about every metre. */
function rough(metres: number) {
  const at = Math.floor(metres),
    t = metres - at;
  const value = (n: number) => {
    const s = Math.sin(n * 127.1) * 43758.5453;
    return s - Math.floor(s);
  };
  return value(at) + (value(at + 1) - value(at)) * t * t * (3 - 2 * t);
}

export function hear(rider: Rider, input: Inputs, time: number, gull = { distance: Infinity, pan: 0 }) {
  return {
    time,
    gullDistance: gull.distance,
    gullPan: gull.pan,
    pace: Math.hypot(rider.vx, rider.vz),
    turn: rider.turn,
    impact: rider.impact,
    grounded: rider.grounded,
    grinding: rider.grinding,
    /** The bare deck is on the rail, not the trucks. */
    sliding: rider.grind === 'boardslide',
    manual: rider.manual,
    /** The board is turning under the feet. */
    flipping: !!rider.trick,
    catches: rider.catches,
    grabbed: rider.reach === 1,
    down: rider.bail > 0,
    jumped: rider.jumped || !!rider.runIn,
    swimming: rider.splash > 0,
    brake: input.brake,
    /** Metres rolled since the skater set off. */
    rolled: rider.roll * wheelRadius,
    flat: parkHeight(rider.x, rider.z) < 0.02,
    /** Strokes a second, or 0 when the foot is on the deck. */
    push: kicks(rider, input) ? cadence(rider.speed) : 0,
    /** Changes with every trick that is landed well. An ollie alone is no trick. */
    landed: rider.award?.mark === 'clean' && (rider.award.combo || rider.award.challenge) ? rider.award.id : 0,
    shore: Math.max(0, Math.min(halfWidth - Math.abs(rider.x), halfDepth - Math.abs(rider.z))),
  };
}
export type Moment = ReturnType<typeof hear>;

export function compose(mixer: Mixer): Score<Moment> {
  const speaker = mixer.track(new URL('./session.mp3', import.meta.url).href),
    friends = mixer.track(new URL('./cheers.mp3', import.meta.url).href);
  const wheels = mixer.loop(new URL('./sounds/wheels.m4a', import.meta.url).href, 6.5),
    trucks = mixer.loop(new URL('./sounds/grind.m4a', import.meta.url).href, 4),
    touchdown = mixer.takes(new URL('./sounds/landing.m4a', import.meta.url).href);
  const sea = mixer.noise({ hz: 430 }),
    wash = mixer.noise({ filter: 'bandpass', hz: 950, q: 0.5 }),
    wind = mixer.noise({ filter: 'bandpass', hz: 700, q: 0.5 });
  // Until the recorded wheels have loaded, the deck carries a dull rumble, the wheels roar in the middle,
  // where small speakers can be heard too, and the grain of the concrete hisses under them.
  const rumble = mixer.noise({ filter: 'lowpass', hz: 300, q: 0.4 }),
    roar = mixer.noise({ filter: 'bandpass', hz: 780, q: 0.5 }),
    grain = mixer.noise({ filter: 'bandpass', hz: 2300, q: 0.45 }),
    scrub = mixer.noise({ filter: 'bandpass', hz: 1900, q: 1.3 });
  const steel = mixer.noise({ filter: 'bandpass', hz: 3100, q: 2.2 }),
    ring = mixer.drone({ wave: 'triangle', hz: 620, cutoff: 2600 });
  const pier = mixer.loop(new URL('./sounds/pier.m4a', import.meta.url).href, 8);
  const call = mixer.takes(
    new URL('./sounds/gull.m4a', import.meta.url).href,
    new URL('./sounds/gull-pair.m4a', import.meta.url).href,
  );
  let nextCall = 2.4;
  let stroke = 0,
    shout = -1,
    since = Infinity;
  const clack = (level: number, delay = 0) =>
    mixer.burst({ filter: 'lowpass', hz: 1500, to: 320, length: 0.055, level, delay });

  return (now, before, seconds) => {
    speaker.play(session);
    friends.level(1);
    since += seconds;
    if (now.landed > before.landed && since > breath) {
      // Any of them but the last one, just after the wheels are down.
      shout = (shout + 1 + Math.floor(Math.random() * (shout < 0 ? cheers.length : cheers.length - 1))) % cheers.length;
      friends.play(cheers[shout]!, { delay: 0.1 });
      since = 0;
    }
    // The music makes room for a voice.
    speaker.level(now.swimming || since < 0.9 ? 0.55 : 0.8, 0.08);
    // Under water only the bass line comes through.
    speaker.tone(now.swimming ? 420 : 20000, now.swimming ? 0.03 : 0.2);

    // Waves draw back before they break, so the wash follows the swell.
    const swell = gusts(now.time * 0.9),
      breaking = gusts(now.time * 0.9 - 1.1) ** 2,
      close = 0.45 + near(now.shore, 7) * 0.55;
    const surf = pier.ready ? 0.58 : 1;
    sea.level((0.1 + swell * 0.16) * close * surf, 0.4);
    wash.level(breaking * 0.2 * close * surf, 0.4);
    pier.level(now.swimming ? 0.17 : (0.08 + 0.24 * near(now.shore, 5)) * (0.85 + 0.15 * swell), 0.35);
    pier.tone(now.swimming ? 450 : 2600 + close * 7500, 0.18);
    // Leave room for a cheer, and let the nearest passing bird choose the stereo position.
    nextCall -= seconds;
    if (!now.swimming && nextCall <= 0 && since > 1.6 && now.gullDistance < 38) {
      const pan = now.gullPan * 0.83;
      const level = 0.12 + 0.2 * near(now.gullDistance, 18);
      if (!call({ pan, level, echo: 0.13 })) {
        const hz = 1350 + Math.random() * 350;
        for (let i = 0; i < 2; i++)
          mixer.strike({ wave: 'triangle', hz, to: hz * 0.68, length: 0.3, attack: 0.05, level: 0.029, pan, delay: i * 0.36, echo: 0.3 });
      }
      nextCall = 8 + Math.random() * 9;
    }

    const rolling = now.grounded && !now.grinding && !now.swimming && !now.down,
      fast = Math.min(1, now.pace / 12);
    // Speed makes it louder and hardly higher. No two metres of the slab are alike,
    // so it is never steady like wind or an engine. Two wheels carry a manual.
    const patch = (0.6 + 0.8 * rough(now.rolled * 1.7)) * (now.manual ? 0.6 : 1),
      made = rolling && !wheels.ready;
    wheels.level(rolling ? fast ** 0.8 * WHEELS * (0.5 + 0.5 * patch) : 0, 0.03);
    wheels.speed(0.84 + fast * 0.32, 0.1);
    wheels.tone(2600 + now.pace * 950, 0.1);
    rumble.level(made ? fast ** 0.7 * 0.17 * patch : 0, 0.03);
    rumble.tone(260 + now.pace * 14, 0.1);
    roar.level(made ? fast ** 0.8 * 0.26 * patch : 0, 0.03);
    roar.tone(690 + now.pace * 18, 0.1);
    grain.level(made ? fast ** 1.2 * 0.06 * patch : 0, 0.02);
    wind.level(now.swimming ? 0 : Math.max(0, fast - 0.3) * (now.grounded ? 0.16 : 0.26), 0.2);
    const sliding = rolling ? Math.abs(now.turn) * fast * 0.06 + (now.brake ? Math.min(1, now.pace / 7) * 0.4 : 0) : 0;
    scrub.level(sliding, 0.06);
    scrub.tone(1300 + now.pace * 110, 0.1);
    // Trucks scream on a rail, and lacquered wood hisses. Only the trucks were recorded.
    const scream = now.grinding && !now.sliding && trucks.ready;
    trucks.level(scream ? TRUCKS * (0.7 + fast * 0.6) : 0, 0.03);
    trucks.speed(0.9 + fast * 0.24, 0.1);
    steel.level(now.grinding && !scream ? 0.16 + fast * (now.sliding ? 0.26 : 0.2) : 0, 0.03);
    steel.tone(now.sliding ? 1150 : 3100, 0.03);
    ring.level(now.grinding ? (now.sliding || scream ? 0.016 : 0.05) : 0, 0.05);
    ring.tone(560 + now.pace * 14, 0.1);

    // Front wheels, then rear, over every joint between the slabs.
    const joints = Math.floor(now.rolled / slab) - Math.floor(before.rolled / slab);
    if (rolling && now.flat && joints === 1) {
      // The recording has joints of its own.
      const level = (0.04 + fast * 0.12) * (wheels.ready ? 0.5 : 1);
      if (!now.manual) clack(level);
      clack(level * 0.8, wheelbase / Math.max(2, now.pace));
    }
    const last = stroke;
    stroke = now.push ? (stroke + seconds * now.push) % 1 : 0;
    if (last < 0.27 && stroke >= 0.27)
      mixer.burst({ filter: 'bandpass', hz: 900, to: 1700, q: 0.7, length: 0.26, attack: 0.03, level: 0.3 });

    if (now.swimming) {
      if (before.swimming) return;
      mixer.burst({ filter: 'lowpass', hz: 2800, to: 260, length: 1, attack: 0.015, level: 0.85 });
      mixer.strike({ hz: 170, to: 58, length: 0.3, level: 0.3 });
      for (let i = 0; i < 7; i++) drop(mixer, 0.05, Math.random() - 0.5, 0.25 + Math.random() * 0.8);
      return;
    }
    // The skater starts again on the ramp. That is not a landing.
    if (before.swimming) return;
    if (now.grinding && !before.grinding && now.sliding) {
      mixer.strike({ wave: 'triangle', hz: 260, to: 170, length: 0.13, level: 0.3 });
      mixer.strike({ hz: 1180, length: 0.34, level: 0.05 });
      mixer.burst({ hz: 1100, to: 700, length: 0.08, level: 0.34 });
    } else if (now.grinding && !before.grinding)
      for (const [i, hz] of [1180, 1870, 2730].entries())
        mixer.strike({ hz, length: 0.5 - i * 0.12, level: 0.1 - i * 0.02 });
    else if (now.grounded && !before.grounded) {
      const level = 0.2 + now.impact * 0.5;
      // A hard landing is louder and lower.
      if (!touchdown({ level: level * LANDING, speed: 1.07 - now.impact * 0.14, echo: 0.15 })) {
        mixer.burst({ filter: 'lowpass', hz: 1300, to: 130, length: 0.17, level });
        mixer.strike({ hz: 150, to: 62, length: 0.14, level: level * 0.6 });
        clack(level * 0.5, 0.05);
      }
    } else if (now.impact > before.impact + 0.05) {
      // Wood against a trunk or a post.
      mixer.strike({ wave: 'triangle', hz: 210, to: 88, length: 0.16, level: 0.14 + now.impact * 0.4 });
      mixer.burst({ hz: 760, to: 260, length: 0.11, level: 0.2 + now.impact * 0.4 });
    }
    if (now.flipping && !before.flipping) {
      // The side of the shoe drags off the grip, and the board cuts the air.
      mixer.burst({ filter: 'bandpass', hz: 3400, to: 2300, q: 0.8, length: 0.09, level: 0.26 });
      mixer.burst({ filter: 'bandpass', hz: 620, to: 1500, q: 0.7, length: 0.34, attack: 0.1, level: 0.13 });
    }
    if (now.catches > before.catches) {
      mixer.burst({ filter: 'lowpass', hz: 1700, to: 420, length: 0.05, level: 0.42 });
      mixer.strike({ wave: 'triangle', hz: 285, to: 170, length: 0.07, level: 0.2 });
    }
    if (now.grabbed && !before.grabbed)
      mixer.burst({ filter: 'bandpass', hz: 1250, to: 640, q: 0.8, length: 0.06, level: 0.24 });
    if (now.down && !before.down) {
      // Hips and hands first, then the board goes on alone.
      mixer.burst({ filter: 'lowpass', hz: 700, to: 90, length: 0.3, level: 0.6 });
      mixer.burst({ filter: 'bandpass', hz: 1500, to: 700, q: 0.6, length: 0.6, attack: 0.08, level: 0.2 });
      for (const at of [0.06, 0.17, 0.25, 0.38]) clack(0.5 - at, at);
    }
    if (now.jumped && !before.jumped) {
      mixer.burst({ hz: 1900, to: 620, q: 0.9, length: 0.07, level: 0.6 });
      mixer.strike({ wave: 'triangle', hz: 430, to: 190, length: 0.08, level: 0.24 });
    }
  };
}

/** Keys that are not for the game. Browsers do not count Escape as a wish to hear anything either. */
const elsewhere = /^(Escape|Tab|CapsLock|F\d+|(Shift|Control|Alt|Meta)(Left|Right))$/;

/**
 * Browsers keep a page silent until the visitor does something. The first key of the ride
 * is enough, so it turns the sound on. Once the speaker has been pressed, only it decides.
 */
export function createSkateSound(button: HTMLButtonElement) {
  const sound = createSound(button, compose, { room: 0.9, quiet: studyHidden });
  const first = (e: KeyboardEvent) => {
    const typed = e.target instanceof Element && e.target.closest('button, a, input, dialog');
    if (e.ctrlKey || e.metaKey || e.altKey || elsewhere.test(e.code) || typed) return;
    if (document.body.dataset.state === 'ready') button.click();
  };
  window.addEventListener('keydown', first);
  button.addEventListener('click', () => window.removeEventListener('keydown', first), { once: true });
  return sound;
}
