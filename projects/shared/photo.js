// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Capture the actual stage at its drawing-buffer resolution. Most WebGL
// buffers are discarded after presentation. Never enable permanent readback
// or advance a paused film just to take a picture.
function source(work) {
  if (work === 'pendulum') {
    const frame = document.querySelector('iframe[data-scene]')?.contentWindow;
    frame?.cathedral?.render();
    return frame?.document.querySelector('canvas');
  }
  if (work === 'gyeongbokgung') return document.querySelector('#palace-view,video#film');
  if (work === 'christmas') return document.querySelector('canvas#stage');
  const area = node => node.clientWidth * node.clientHeight;
  return [...document.querySelectorAll('canvas')].filter(node => area(node) > 0)
    .sort((a,b) => area(b)-area(a))[0];
}
const nextPaint = () => new Promise(resolve => requestAnimationFrame(resolve));

export async function photograph(work) {
  const stage = source(work);
  if (!stage) throw Error('No image to save');
  const sample = document.createElement('canvas');
  sample.width = sample.height = 24;
  const context = sample.getContext('2d', {willReadFrequently:true});
  const ready = () => {
    context.clearRect(0,0,24,24);
    context.drawImage(stage,0,0,24,24);
    const pixels = new Uint32Array(context.getImageData(0,0,24,24).data.buffer);
    return pixels.some(value => value !== pixels[0]);
  };
  stage.dispatchEvent(new Event('ww-redraw'));
  for (let attempt=0; !ready(); attempt++) {
    if (attempt >= 8) throw Error('The renderer has no visible frame');
    await nextPaint();
  }
  const buffer = document.createElement('canvas');
  buffer.width = stage.videoWidth || stage.width;
  buffer.height = stage.videoHeight || stage.height;
  buffer.getContext('2d').drawImage(stage,0,0);
  const blob = await new Promise(resolve => buffer.toBlob(resolve,'image/png'));
  if (!blob) throw Error('The browser could not encode a PNG');
  const link = document.createElement('a');
  link.download = 'Wonderworks-' + work + '.png';
  link.href = URL.createObjectURL(blob);
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}
