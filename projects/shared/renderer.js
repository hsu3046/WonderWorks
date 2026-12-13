// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// A WebGPU work always starts its authored scene unless the recording is requested.
const config = document.querySelector('script[data-advanced]');
const guide = document.querySelector('#ww-guide');
const url = new URL(location.href);
const requested = url.searchParams.get('renderer') === 'recording';
const recording = new URL(url);
recording.searchParams.set('renderer', 'recording');
const live = new URL(url);
live.searchParams.delete('renderer');

function showRecording() {
  // Drop the scene's styles and placeholders before loading its existing film.
  for (const el of document.querySelectorAll('body > :not(#ww-guide,#ww-open,#ww-brand,#ww-back,script),head > style,link[rel=stylesheet]:not([href*="/experiments/shared/"],[href="/signature.css"])')) el.remove();
  document.body.dataset.wwMode = 'recording';
  const host = document.createElement('main');
  host.className = 'ww-screening';
  host.innerHTML = `<div class="ww-film-title"><strong></strong><span>Recorded preview</span></div>
    <video controls muted playsinline></video>
    <div class="ww-film-note"><span role="status">Live rendering requires WebGPU.</span><a>Try live</a></div>`;
  const title = guide.querySelector('h2').textContent;
  host.querySelector('strong').textContent = title;
  const message = host.querySelector('[role=status]');
  const retry = host.querySelector('a');
  retry.href = live.href;
  if (!navigator.gpu) {
    retry.href = '/#project-' + document.body.dataset.wwWork;
    retry.textContent = 'Collection';
  }
  const video = host.querySelector('video');
  video.setAttribute('aria-label',title + ' · Recorded preview');
  video.poster = config.dataset.poster;
  video.muted = true;
  video.autoplay = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  video.loop = video.autoplay;
  video.addEventListener('error', () => {
    message.textContent = 'Recording unavailable.';
    const reload = document.createElement('button');
    reload.textContent = 'Reload video';
    reload.onclick = () => video.load();
    message.append(' ', reload);
  });
  video.addEventListener('loadeddata', () => {
    message.textContent = 'Live rendering requires WebGPU.';
  });
  video.src = config.dataset.movie;
  document.body.prepend(host);
  guide.querySelector('dl').textContent = 'Recorded preview · 30 seconds. Use the video controls for playback and fullscreen. The interactive work requires WebGPU.';
  let resume = false;
  document.addEventListener('study-visibility', () => {
    if (guide.open) {
      resume = !video.paused;
      video.pause();
    } else if (resume) {
      resume = false;
      video.play().catch(() => { message.textContent = 'Press play to resume the recording.'; });
    }
  });
}

function startLive() {
  const link = document.createElement('a');
  link.href = recording.href;
  link.textContent = 'Watch recorded preview · 0:30';
  guide.append(link);
  // Navigate once so failed GPU sessions, listeners and audio are released.
  const fallback = () => location.replace(recording.href);
  window.addEventListener('ww-renderer-failed',fallback,{once:true});
  const frame = document.querySelector('iframe[data-scene]');
  if (frame) {
    window.addEventListener('message',event => {
      if (event.origin === location.origin && event.source === frame.contentWindow &&
          event.data === 'ww-renderer-failed') fallback();
    });
    frame.src = frame.dataset.scene;
  } else {
    import(new URL(config.dataset.advanced,document.baseURI).href).catch(error => {
      console.warn('Scene module unavailable',error);
      fallback();
    });
  }
}

if (requested || !navigator.gpu) showRecording();
else startLive();
