// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import test from 'node:test';
import assert from 'node:assert/strict';
import { albumAt, albums, citation, findAlbums, poolSize, wrap } from './catalog.ts';

test('100 distinct pre-2000 records retain their source, ranking and display order', () => {
  assert.equal(albums.length, 100);
  assert.equal(new Set(albums.map((a) => a.artist + '/' + a.title)).size, 100);
  assert.equal(new Set(albums.map((a) => a.source + a.rank)).size, 100);
  for (const album of albums) {
    assert.ok(album.year >= 1950 && album.year <= 1999);
    const url = new URL(citation(album).url);
    if (album.source === 'RS') {
      assert.equal(url.hash, '#list-item-' + album.rank);
      assert.equal(Number(url.searchParams.get('list_page')), Math.ceil((501 - album.rank) / 50));
    } else assert.equal(url.host, 'pedia.watcha.com');
  }
});

test('search handles Korean, diacritics, punctuation, genres and decade filters', () => {
  assert.equal(findAlbums('', 'KR').length, 15);
  assert.equal(findAlbums('', '').length, 100);
  assert.deepEqual(findAlbums('유재하 사랑하기때문에', '1980'), [5]);
  assert.deepEqual(findAlbums('BEATLES Abbey', ''), [0]);
  assert.deepEqual(
    findAlbums('ACDC', '1980').map((i) => albums[i].title),
    ['Back in Black'],
  );
  assert.deepEqual(findAlbums('bjork 1997', ''), [45]);
  assert.deepEqual(findAlbums('hip hop', 'KR'), [88]);
  assert.deepEqual(findAlbums('beatles', '1990'), []);
});

test('recycling works in both directions across repeated trips around the collection', () => {
  for (let center = -205; center <= 205; center++) {
    const slots = Array.from({ length: poolSize }, (_, i) => albumAt(i, center));
    assert.ok(slots.includes(center));
    assert.equal(new Set(slots.map((index) => wrap(index))).size, poolSize);
    assert.equal(albumAt(wrap(center, poolSize), center), center);
    for (const index of slots) {
      assert.ok(Math.abs(index - center) <= poolSize / 2);
      assert.ok(albums[wrap(index)]);
    }
  }
  assert.equal(wrap(-1), 99);
  assert.equal(wrap(100), 0);
});
