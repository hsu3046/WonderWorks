// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Small copies of the wedding covers for the template list. Choosing a template still loads its original.
// Needs cwebp (brew install webp). Run it after adding, replacing or removing a cover:
//   node projects/foil/scripts/encode-previews.mjs
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { weddingTemplates } from '../src/templates.ts';

const covers = fileURLToPath(new URL('../public/templates/', import.meta.url));
const previews = `${covers}previews/`;
mkdirSync(previews, { recursive: true });
const sources = {}, made = new Set();
for (const { file } of weddingTemplates) {
  const preview = file.replace(/\.png$/, '.webp');
  // The list is at most 190 CSS pixels wide per cover, on a tablet. This is twice that, in the covers' 3:4 shape.
  execFileSync('cwebp', ['-quiet', '-q', '90', '-m', '6', '-sharp_yuv', '-metadata', 'none', '-resize', '384', '512',
    covers + file, '-o', previews + preview], { stdio: 'inherit' });
  made.add(preview); sources[file] = createHash('sha256').update(readFileSync(covers + file)).digest('hex');
}
for (const name of readdirSync(previews)) if (!made.has(name)) rmSync(previews + name);
// Written last, so an interrupted run leaves the preview test failing. The test compares these with the covers.
writeFileSync(new URL('preview-sources.json', import.meta.url), JSON.stringify(sources, null, 2) + '\n');
