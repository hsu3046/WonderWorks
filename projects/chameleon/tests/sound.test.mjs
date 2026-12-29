// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import assert from 'node:assert/strict';
import test from 'node:test';
import {listen} from '../../../projects/shared/tests/mixer.mjs';
import {compose} from '../src/sound.ts';

test('chameleon soundscape validates levels and triggers event foley safely across biomes', () => {
  const session = listen(compose);
  const base = {
    time: 0,
    biome: 'rainforest',
    zoomLevel: 0.2,
    yaw: 0.5,
    musicLevel: 0.6,
    strikes: 0,
    foundCount: 0,
    rustles: 0,
    lures: 0,
    camoWaves: 0,
    steps: 0,
  };

  session.play(base);
  for (const biome of ['rainforest', 'autumn', 'desert', 'conservatory']) {
    for (let i = 1; i <= 15; i++) {
      session.play({...base, biome, time: i * 0.2, zoomLevel: i / 15}, 0.2);
    }
  }

  const [theme] = session.tracks;
  assert.match(theme.url, /beneath-the-moving-leaf\.m4a$/);
  assert.equal(theme.changes.length, 1, 'Switching habitats should preserve the music clock');
  assert.deepEqual(theme.part.loop, [3.684, 98.9831]);
  const regular = theme.loudness;
  assert.ok(regular > 0);
  const strikeHits = session.play({...base, time: 4, strikes: 1}, 1 / 60);
  assert.ok(theme.loudness < regular, 'A catch briefly lowers the score');
  assert.ok(strikeHits.length >= 3, 'Expected ballistic tongue strike foley');

  const foundHits = session.play({...base, time: 4.1, strikes: 1, foundCount: 1}, 1 / 60);
  assert.ok(foundHits.length >= 5, 'Expected spotted harmonic chime + rustle');

  const rustleHits = session.play({...base, time: 4.2, strikes: 1, foundCount: 1, rustles: 1}, 1 / 60);
  assert.ok(
    rustleHits.some((h) => h.kind === 'burst'),
    'Expected foliage rustle burst',
  );

  const lureHits = session.play({...base, time: 4.3, strikes: 1, foundCount: 1, rustles: 1, lures: 1}, 1 / 60);
  assert.ok(lureHits.length >= 2, 'Expected lure buzz strikes');

  session.play({...base, time: 4.45, musicLevel: 0});
  assert.equal(theme.loudness, 0);
  const stepHits = session.play(
    {...base, time: 4.4, strikes: 1, foundCount: 1, rustles: 1, lures: 1, steps: 1},
    1 / 60,
  );
  assert.ok(
    stepHits.some((h) => h.kind === 'burst'),
    'Expected subtle branch footstep burst',
  );
});

test('field recordings move with the camera and survive a music-only mute', () => {
  const periods = [];
  const session = listen(
    (mixer) =>
      compose({
        ...mixer,
        loop(url, seconds) {
          periods.push([url.split('/').pop(), seconds]);
          return mixer.loop(url, seconds);
        },
      }),
    {recorded: true},
  );
  const scene = {
    time: 0,
    biome: 'rainforest',
    zoomLevel: 0.4,
    musicLevel: 0,
    yaw: 0,
    strikes: 0,
    foundCount: 0,
    rustles: 0,
    lures: 0,
    camoWaves: 0,
    steps: 0,
  };
  session.play(scene);
  assert.deepEqual(periods, [
    ['wind.mp3', 20],
    ['birds.mp3', 31],
    ['insects.mp3', 21],
    ['canopy.m4a', 27],
  ]);
  const [wind, birds, insects, canopy] = session.loops;
  assert.ok(birds.loudness > 0 && insects.loudness > 0 && canopy.loudness > 0 && wind.loudness > 0);
  const birdPan = birds.side,
    day = insects.loudness;
  const leaf = session.play({...scene, yaw: Math.PI, rustles: 1});
  assert.ok(leaf.some((h) => h.kind === 'take'));
  assert.ok(birdPan * birds.side < 0);
  assert.equal(session.tracks[0].loudness, 0);
  session.play({...scene, biome: 'conservatory'});
  assert.equal(canopy.loudness, 0);
  assert.equal(birds.loudness, 0);
  assert.ok(insects.loudness > day);
  session.play({...scene, biome: 'desert'});
  assert.ok(wind.loudness > 0 && insects.loudness < day);
  assert.equal(birds.loudness, 0);
});
