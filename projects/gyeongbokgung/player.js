// SPDX-License-Identifier: GPL-3.0-only © 2026 AIB Inc.
// Both renderers expose a media clock to the shared transport and archive.
export async function palacePlayer() {
  const stage = document.querySelector('#stage');
  const canvas = document.querySelector('#palace-view');
  const recording = document.querySelector('#film');
  const clock = new Audio();
  const fallback = () => {
    canvas.remove();
    recording.src = './watch/Gyeongbokgung.mp4';
    recording.hidden = false;
    stage.dataset.renderer = 'video';
    return recording;
  };
  try {
    if (new URLSearchParams(location.search).has('film') || !window.DecompressionStream) return fallback();
    const gl = canvas.getContext('webgl2',{
      antialias:false,
      powerPreference:'high-performance',alpha:false
    });
    if (!gl || !gl.getExtension('EXT_color_buffer_float')) return fallback();
    clock.loop = true;
    clock.preload = 'auto';
    const ready = new Promise((resolve,reject) => {
      clock.addEventListener('loadedmetadata',resolve,{once:true});
      clock.addEventListener('error',()=>reject(Error('Palace soundtrack unavailable')),{once:true});
    });
    // Share one download between the seekable clock and the Web Audio mix.
    const score = fetch('./watch/Soundtrack.wav').then(async response => {
      if (!response.ok) throw Error('Palace soundtrack HTTP ' + response.status);
      clock.src = URL.createObjectURL(await response.blob());
    });
    const scene = import('./realtime/tour.js').then(({createTour})=>createTour(canvas,clock,gl));
    await Promise.all([ready,score,scene]);
    if (gl.isContextLost()) throw Error('WebGL context lost');
    recording.replaceWith(clock);
    clock.id = 'film';
    stage.dataset.renderer = 'webgl';
    canvas.addEventListener('webglcontextlost',()=>{
      clock.pause();
      document.querySelector('#error').hidden = false;
    });
    return clock;
  } catch (error) {
    console.warn('Using the recorded palace tour',error);
    return fallback();
  } finally {
    document.querySelector('#loading').hidden = true;
  }
}
