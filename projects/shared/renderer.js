// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// A WebGPU work always starts its authored scene unless the recording is requested.
import {label} from './session-tools.js';
const config = document.querySelector('script[data-advanced]');
const url = new URL(location.href);
const requested = url.searchParams.get('renderer') === 'recording';
const recording = new URL(url);
recording.searchParams.set('renderer', 'recording');
const live = new URL(url);
live.searchParams.delete('renderer');

function showRecording() {
  // Drop the scene's styles and placeholders before loading its existing film.
  for (const el of document.querySelectorAll('body > :not(#ww-guide,#ww-tools,#ww-signature,script),head > style,link[rel=stylesheet]:not([href*="/experiments/shared/"],[href="/signature.css"])')) el.remove();
  document.body.dataset.wwMode = 'recording';
  const host = document.createElement('main');
  host.className = 'ww-screening';
  host.lang = document.getElementById('ww-signature').lang;
  const description = label('Recorded preview','미리 녹화한 영상','プレビュー動画');
  const explanation = label('Live rendering requires WebGPU.', '실시간으로 감상하려면 WebGPU를 지원하는 브라우저가 필요합니다.', 'リアルタイムでの表示には、WebGPU対応のブラウザが必要です。');
  host.innerHTML = `<div class="ww-film-title"><span>${description}</span></div>
    <video controls muted playsinline></video>
    <div class="ww-film-note"><span role="status">${explanation}</span><a>${label('Try live','실시간으로 보기','リアルタイムで見る')}</a></div>`;
  const title = document.querySelector('#ww-title').textContent;
  const message = host.querySelector('[role=status]');
  const retry = host.querySelector('a');
  retry.href = live.href;
  if (!navigator.gpu) {
    retry.href = document.getElementById('ww-back').href;
    retry.textContent = label('Collection','작품 목록','作品一覧');
  }
  const video = host.querySelector('video');
  video.setAttribute('aria-label',title + ' · ' + description);
  video.poster = config.dataset.poster;
  video.muted = true;
  video.autoplay = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  video.loop = video.autoplay;
  video.addEventListener('error', () => {
    message.textContent = label('Recording unavailable.','영상을 불러올 수 없습니다.','動画を読み込めませんでした。');
    const reload = document.createElement('button');
    reload.textContent = label('Reload video','영상 다시 불러오기','動画を再読み込み');
    reload.onclick = () => video.load();
    message.append(' ', reload);
  });
  video.addEventListener('loadeddata', () => {
    message.textContent = explanation;
  });
  video.src = config.dataset.movie;
  document.body.prepend(host);
}

function startLive() {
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
