// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { weddingTemplates } from '../src/templates.ts';

const read = path => readFileSync(new URL(`../${path}`, import.meta.url));
const rerun = 'Run node projects/foil/scripts/encode-previews.mjs';
const small = file => file.replace(/\.png$/, '.webp');

test('every wedding cover has a small preview made from its current artwork', () => {
  const sources = Object.fromEntries(weddingTemplates.map(({ file }) =>
    [file, createHash('sha256').update(read(`public/templates/${file}`)).digest('hex')]));
  assert.deepEqual(JSON.parse(read('scripts/preview-sources.json')), sources, rerun);
  assert.deepEqual(readdirSync(new URL('../public/templates/previews/', import.meta.url)).sort(),
    weddingTemplates.map(({ file }) => small(file)).sort(), rerun);
  for (const { file } of weddingTemplates) {
    const preview = read(`public/templates/previews/${small(file)}`);
    assert.equal(preview.toString('latin1', 8, 16), 'WEBPVP8 ', file);
    assert.deepEqual([preview.readUInt16LE(26), preview.readUInt16LE(28)], [384, 512], file);
    assert.ok(preview.length < 100_000, `${small(file)} is too heavy for the list`);
  }
});

// Run the real list code with small host doubles, then choose every template.
test('the list shows small previews and choosing one loads its original artwork', async () => {
  const main = stripTypeScriptTypes(read('src/main.ts').toString(), { mode: 'transform' }).replaceAll('import.meta.env.BASE_URL', "'/'");
  const list = main.slice(main.indexOf('function templateUrl('), main.indexOf("element('upload').addEventListener"));
  const pictures = [], choose = [], loaded = [];
  const env = { weddingTemplates, generation: 0, artworkRevision: 0, source: null, state: {}, settingRevisions: {}, renderer: null,
    document: { createElement: tag => {
      const node = { dataset: {}, setAttribute() {}, append() {}, addEventListener: (_, chosen) => choose.push(chosen) };
      if (tag === 'img') pictures.push(node);
      return node;
    } },
    element: () => ({ append() {}, setAttribute() {} }),
    loadImage: async url => { loaded.push(url); return { naturalWidth: 1086, naturalHeight: 1448 }; },
    canvas: (width, height) => ({ width, height }), context: () => ({ drawImage() {} }),
    message() {}, thumbnail() {}, sync() {}, changed() {}, dropOriginal() {}, errorMessage: error => { throw error; } };
  new Function('env', `with (env) { ${list} }`)(env);
  assert.deepEqual(pictures.map(picture => picture.src), weddingTemplates.map(({ file }) => `/templates/previews/${small(file)}`));
  assert.deepEqual(loaded, [], 'originals wait for a choice');
  for (const chosen of choose) await chosen();
  assert.deepEqual(loaded, weddingTemplates.map(({ file }) => `/templates/${file}`));
  assert.deepEqual([env.source.width, env.source.height], [1086, 1448]);
});
