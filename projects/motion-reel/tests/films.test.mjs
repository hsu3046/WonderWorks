// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import test from 'node:test';
import { clock, films } from '../src/films.ts';

const folder = new URL('../src/films/', import.meta.url);

/** Length and picture size, read from the header boxes of an MP4. */
function facts(name) {
  const data = readFileSync(new URL(name, folder));
  const moov = data.indexOf('moov');
  assert.ok(moov > 0 && moov < data.indexOf('mdat'), name + ' must support fast start');
  const mvhd = data.indexOf('mvhd') + 4, tkhd = data.indexOf('tkhd') + 4;
  assert.equal(data[mvhd], 0, 'Movie header version');
  return {
    seconds: data.readUInt32BE(mvhd + 16) / data.readUInt32BE(mvhd + 12),
    ratio: data.readUInt32BE(tkhd + 76) / data.readUInt32BE(tkhd + 80),
    tracks: data.toString('latin1').match(/trak/g).length,
  };
}

test('the programme lists twenty films in order', () => {
  assert.deepEqual(films.map(film => film.number), Array.from({ length: 20 }, (_, i) => String(i + 1).padStart(2, '0')));
  assert.equal(new Set(films.map(film => film.kind)).size, 20, 'Every film has its own genre');
});

test('every film has its three files and nothing is left over', () => {
  const expected = films.flatMap(({ number }) => [number + '-loop.mp4', number + '.jpg', number + '.mp4']);
  assert.deepEqual(readdirSync(folder).filter(name => !name.startsWith('.')).sort(), expected.sort());
});

test('the listed shape and length match the files', () => {
  for (const film of films) {
    const whole = facts(film.number + '.mp4'), loop = facts(film.number + '-loop.mp4');
    assert.ok(Math.abs(whole.seconds - film.seconds) < .1, film.number + ' runs ' + whole.seconds);
    assert.ok(Math.abs(loop.seconds - film.seconds) < .1, film.number + ' loop runs ' + loop.seconds);
    assert.ok(Math.abs(whole.ratio - film.ratio) < .01, film.number + ' is ' + whole.ratio);
    assert.ok(Math.abs(loop.ratio - film.ratio) < .02, film.number + ' loop is ' + loop.ratio);
    assert.ok(whole.tracks >= 2, film.number + ' keeps its sound');
  }
});

test('the wall stays light', () => {
  const sum = films.reduce((all, { number }) => all + statSync(new URL(number + '-loop.mp4', folder)).size, 0);
  assert.ok(sum < 25e6, 'Loops weigh ' + sum);
});

test('time is written in minutes and seconds', () => {
  assert.deepEqual([clock(0), clock(8.4), clock(238.2)], ['0:00', '0:08', '3:58']);
});
