// SPDX-License-Identifier: GPL-3.0-only
// npm run build, then node tools/portable.mjs /path/to/Fossil-Valley.html
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { extname } from 'node:path';

const dist = new URL('../dist/', import.meta.url);
const mime = {
  '.webp': 'image/webp',
  '.bin': 'application/octet-stream',
  '.glb': 'model/gltf-binary',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.mp4': 'video/mp4',
  '.mp3': 'audio/mpeg',
};
const fast = process.argv.includes('--fast');
const files = {};
for (const path of await readdir(dist, { recursive: true })) {
  const type = mime[extname(path)];
  if (type)
    files[path.replaceAll('\\', '/')] = [type, (await readFile(new URL(path, dist))).toString('base64')];
}
const licenses = await readFile(new URL('THIRD_PARTY.txt', dist), 'utf8');
const notice = await readFile(new URL('../SOURCE_NOTICE.md', import.meta.url), 'utf8');
const html = await readFile(new URL('index.html', dist), 'utf8');
const js = await readFile(new URL(html.match(/src="(\.\/assets\/.*?\.js)"/)[1], dist), 'utf8');
const css = await readFile(new URL(html.match(/href="(\.\/assets\/.*?\.css)"/)[1], dist), 'utf8');
const inline = html
  .replace(/<script type="module"[^>]*><\/script>/, '')
  .replace(/<link rel="stylesheet"[^>]*>/, () => '<style>' + css + '</style>')
  .replace(
    '</body>',
    () => `<!--
${licenses}
${notice}
-->
<script>
    function decode(data) {
      const s=atob(data), b=new Uint8Array(s.length);
      for(let i=0;i<s.length;i++) b[i]=s.charCodeAt(i);
      return b;
    }
    window.museumCompact=${fast};
    window.museumFiles={};
    const packed=${JSON.stringify(files)};
    for (const path of Object.keys(packed)) {
      Object.defineProperty(window.museumFiles,path,{enumerable:true, configurable:true, get(){
        const [type,data]=packed[path];
        const bytes=Uint8Array.fromBase64 ? Uint8Array.fromBase64(data) : decode(data);
        const value=URL.createObjectURL(new Blob([bytes],{type}));
        Object.defineProperty(window.museumFiles,path,{value,enumerable:true});
        delete packed[path];
        return value;
      }});
    }
  </script><script type="module">${js.replaceAll('</script', '<\\/script')}</script></body>`,
  );
await writeFile(process.argv[2] ?? new URL('Fossil-Valley.html', dist), inline);
