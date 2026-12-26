// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Print the live score through the same Web Audio mixer and limiter offline.
import { readFile, writeFile } from 'node:fs/promises';
import { stripTypeScriptTypes } from 'node:module';
import { compose, soundState, volume } from '../src/audio.ts';
import { filmLength, simulationTime } from '../src/clock.ts';
import { readTracks } from '../src/track.ts';
import { arrange, letterPeak } from '../src/soundtrack.ts';
import { clips } from '../src/sampler.ts';
import { withChrome } from './browser.mjs';

const bytes = await readFile(new URL('../public/motion.bin', import.meta.url));
const tracks = readTracks(new Float32Array(bytes.buffer, bytes.byteOffset, bytes.length / 4));
const sample = soundState(tracks);
const take = arrange(0, letterPeak(tracks));
const effectsOnly = process.argv.includes('--effects');
if (effectsOnly) take.voices = take.voices.filter(v => v.clip !== 'express');
const media = Object.fromEntries(
  await Promise.all(
    Object.values(clips).map(async file => [
      file,
      (await readFile(new URL('../public/sound/' + file, import.meta.url))).toString('base64'),
    ]),
  ),
);
// Only this authoring tool needs the lower level offline mixer. Leave the
// collection's shared runtime unchanged.
// Repeat the same felt, air and room noise in the effects-only print.
const source =
  'const Math=Object.create(globalThis.Math); let rng=9137; ' +
  'Math.random=()=>((rng=(Math.imul(rng,1664525)+1013904223)>>>0)/4294967296);\n' +
  stripTypeScriptTypes(await readFile(new URL('../runtime/sound.ts', import.meta.url), 'utf8')) +
  '\nexport {createMixer};\n' +
  stripTypeScriptTypes(await readFile(new URL('../src/sampler.ts', import.meta.url), 'utf8'));
const commands = [];
let clock = 0,
  count = 0;
function layer(settings) {
  const i = count++;
  commands.push([0, 'noise', i, settings]);
  const property = key => (value, ease) => commands.push([clock, key, i, value, ease]);
  return { tone: property('tone'), level: property('level'), pan: property('pan') };
}
const score = compose({
  noise: layer,
  burst: h => commands.push([clock, 'burst', 0, h]),
  strike: h => commands.push([clock, 'strike', 0, h]),
});
const frames = 120;
let prior = sample(0);
for (let i = 1; i <= filmLength * frames; i++) {
  clock = (i - 1) / frames;
  const current = sample(simulationTime(i / frames));
  score(current, prior, 1 / frames);
  prior = current;
}
await withChrome(async tab => {
  const { page, dir } = await tab();
  const pcm = await page.evaluate(
    async (source, commands, duration, volume, media, take) => {
      const url = URL.createObjectURL(new Blob([source], { type: 'text/javascript' }));
      const { createMixer, decode, playTake } = await import(url);
      URL.revokeObjectURL(url);
      const rate = 48000,
        context = new OfflineAudioContext(2, duration * rate, rate);
      const master = context.createGain(),
        limiter = context.createDynamicsCompressor();
      master.gain.setValueAtTime(0, 0);
      master.gain.linearRampToValueAtTime(volume, 0.06);
      master.gain.setValueAtTime(volume, duration - 0.24);
      master.gain.linearRampToValueAtTime(0, duration - 0.001);
      limiter.threshold.value = -9;
      limiter.knee.value = 6;
      limiter.ratio.value = 14;
      limiter.attack.value = 0.003;
      limiter.release.value = 0.2;
      master.connect(limiter).connect(context.destination);
      let offset = 0;
      const clock = new Proxy(context, {
        get(target, key) {
          if (key === 'currentTime') return offset;
          const item = Reflect.get(target, key, target);
          return typeof item === 'function' ? item.bind(target) : item;
        },
      });
      const stem = createMixer(clock, master, 0.37),
        layers = [];
      stem.layers(1, 0.1);
      for (const [stamp, kind, id, p, q] of commands) {
        offset = stamp;
        if (kind === 'noise') layers[id] = stem.mixer.noise(p);
        else if (kind === 'strike' || kind === 'burst') stem.mixer[kind](p);
        else layers[id][kind](p, q);
      }
      const bank = await decode(
        context,
        async file => Uint8Array.from(atob(media[file]), x => x.charCodeAt(0)).buffer,
      );
      playTake(context, limiter, bank, take);
      const wave = await context.startRendering();
      const data = new Float32Array(wave.length * 2);
      const left = wave.getChannelData(0),
        right = wave.getChannelData(1);
      for (let i = 0; i < wave.length; i++) {
        data[i * 2] = left[i];
        data[i * 2 + 1] = right[i];
      }
      return new Promise((resolve, reject) => {
        const file = new FileReader();
        file.onload = () => resolve(file.result.split(',')[1]);
        file.onerror = reject;
        file.readAsDataURL(new Blob([data.buffer]));
      });
    },
    source,
    commands,
    filmLength,
    volume,
    media,
    take,
  );
  const file = Buffer.from(pcm, 'base64');
  if (file.length !== filmLength * 48000 * 8) throw Error('Incomplete mix export');
  const target = dir + (effectsOnly ? '/effects.f32' : '/mix.f32');
  await writeFile(target, file);
  console.log(target, file.length, commands.length, 'commands', take.voices.length, 'sample voices');
});
