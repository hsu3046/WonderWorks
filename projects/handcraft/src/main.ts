// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc. (https://www.aib.vote)
import bank from '../library/hands.glb?url';

const status = document.querySelector<HTMLElement>('#message')!;
async function start() {
  status.hidden = false;
  status.textContent = 'Loading 64 hand motions…';
  try {
    const [{ boot }, response] = await Promise.all([import('../preview/ui.js'), fetch(bank)]);
    if (!response.ok) throw new Error(`Motion library unavailable (HTTP ${response.status})`);
    await boot(new Uint8Array(await response.arrayBuffer()));
    status.hidden = true;
  } catch (error) {
    console.error(error);
    status.textContent = 'Could not load Handcraft. Check WebGL 2 support and reload.';
  }
}
// Only the gallery hosts a recorded alternative to the live scene.
function showRecording() {
  document.body.dataset.wwMode = 'recording';
  const video = document.createElement('video');
  video.controls = video.playsInline = video.muted = true;
  video.poster = '/media/previews/handcraft.jpg';
  const label = document.createElement('p');
  const language = document.getElementById('ww-signature')?.lang;
  label.textContent = language === 'ko' ? '녹화 미리보기 · 직접 조작하려면 WebGL 2가 필요합니다.'
    : language === 'ja' ? '録画プレビュー · 操作には WebGL 2 が必要です。'
    : 'Recorded preview · Live controls require WebGL 2.';
  video.onerror = () => { label.textContent = 'Could not load the recording. Reload to retry.'; };
  video.src = '/media/previews/handcraft.mp4';
  const player = document.getElementById('player')!;
  player.removeAttribute('aria-labelledby');
  player.replaceChildren(video, label);
}

const canvas = document.querySelector<HTMLCanvasElement>('#stage')!;
if (document.body.dataset.wwWork === 'handcraft' &&
    (new URLSearchParams(location.search).get('renderer') === 'recording' ||
     !canvas.getContext('webgl2', { alpha: true, antialias: false, powerPreference: 'high-performance' }))) {
  showRecording();
} else void start();
