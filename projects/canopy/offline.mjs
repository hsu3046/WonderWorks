// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { readFile, readdir, writeFile } from 'node:fs/promises';

const dist = new URL('./dist/', import.meta.url);
const page = await readFile(new URL('index.html', dist), 'utf8');
const script = page.match(/<script type="module" crossorigin src="([^"]+\.js)"><\/script>/);
if (!script) throw Error('Missing built entry point');
const entry = new URL(script[1], dist);
const code = await readFile(entry, 'utf8');
const track = (await readdir(new URL('.', entry))).find((name) => name.endsWith('.mp3'));
if (!track || !code.includes(track)) throw Error('Missing soundtrack');
const music = await readFile(new URL(track, entry), 'base64');
const license = await readFile(new URL('./node_modules/three/LICENSE', import.meta.url), 'utf8');
const inline = code.replace(track, () => 'data:audio/mpeg;base64,' + music).replace(/<\/script/gi, () => '<\\/script');
const html = page.replace(script[0], () => `<!--
Under the Canopy · Code GPL v3 · © 2026 AIB Inc. (https://www.aib.vote)
Music generated with Higgsfield / ElevenLabs Music v2.5
${license}
-->
<script type="module">${inline}</script>`);
await writeFile(new URL('Under-the-Canopy.html', dist), html);
