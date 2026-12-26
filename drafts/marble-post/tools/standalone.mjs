// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Produce one playable file, including a local recording for unsupported GPUs.
import { readFile, writeFile, mkdir, readdir } from 'node:fs/promises';
import { resolve, extname } from 'node:path';
import assert from 'node:assert/strict';

const out = resolve(process.argv[2] || process.env.OUT || '../../docs/validation/marble-post');
await mkdir(out, { recursive: true });
const read = path => readFile(resolve('dist', path));
const types = {
  '.avif': 'image/avif',
  '.jpg': 'image/jpeg',
  '.mp4': 'video/mp4',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.bin': 'application/octet-stream',
  '.hdr': 'application/octet-stream',
};
const materials = (await readdir('dist/materials')).filter(f => !f.startsWith('.')).sort();
const sounds = (await readdir('dist/sound')).filter(f => !f.startsWith('.')).sort();
const media = {};
for (const file of [
  'motion.bin',
  'preview.mp4',
  ...sounds.map(f => 'sound/' + f),
  ...materials.map(f => 'materials/' + f),
]) {
  const type = types[extname(file)];
  assert.ok(type, 'Unsupported file ' + file);
  media[file] = [type, (await read(file)).toString('base64')];
}
// A copied or renamed standalone must never redirect back into the build.
const source = (await read('index.html')).toString().replace(/^  <script id="file-entry">[\s\S]*?<\/script>\r?\n/m, '');
assert.ok(!source.includes('file-entry'), 'The local entry script was not removed');
const js = source.match(/<script type="module" crossorigin src="(.+?)"><\/script>/);
const css = source.match(/<link rel="stylesheet" crossorigin href="(.+?)">/);
assert.ok(js && css, 'The build entry has changed');
assert.equal(source.match(/<script /g).length, 1);
const icon = 'data:image/svg+xml;base64,' + (await read('post.svg')).toString('base64');
const program = (await read(js[1])).toString().replace(/<\/script/gi, '<\\/script');
const sheet = (await read(css[1])).toString();
const notices = await Promise.all(['SOURCE_NOTICE.md', 'LICENSE'].map(f => readFile(f, 'utf8')));
const setup = `
<script>
(() => {
 const media=${JSON.stringify(media)};
 const files=Object.create(null);
 window.marblePostFiles=new Proxy(files,{get(cache,name){
   if(name in cache)return cache[name];
   if(!Object.hasOwn(media,name))return;
   const [mime,raw]=media[name];
   let bytes;
   if(Uint8Array.fromBase64)bytes=Uint8Array.fromBase64(raw);
   else {
     const encoded=atob(raw);
     bytes=new Uint8Array(encoded.length);
     for(let i=0;i<encoded.length;i++)bytes[i]=encoded.charCodeAt(i);
   }
   const url=URL.createObjectURL(new Blob([bytes],{type:mime}));
   delete media[name];
   cache[name]=url;
   return url;
 }});
})();
</script>
<script type="module">${program}</script>
`;
const portable = source
  .replace(js[0], '')
  .replace(css[0], () => '<style>' + sheet + '</style>')
  .replaceAll('./post.svg', () => icon)
  .replace('</body>', () => setup + '\n<!--\n' + notices.join('\n').replaceAll('-->', '-- >') + '\n-->\n</body>');
const destination = resolve(out, 'AIB-Post.html');
await writeFile(destination, portable);
console.log(destination, Buffer.byteLength(portable), 'bytes ·', Object.keys(media).length, 'embedded files');
