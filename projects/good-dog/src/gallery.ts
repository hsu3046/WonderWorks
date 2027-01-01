// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc. https://www.aib.vote
// What changes when the Wonderworks gallery shows this page: its language, and a recording where WebGL 2 is missing.
const words = {
  en: { run: 'Run', walk: 'Walk', click: 'Click where the ball should go', tap: 'Tap where the ball should go', recorded: 'Recorded preview · Live controls need WebGL 2.', failed: 'Could not load the recording. Reload to try again.' },
  ko: { run: '달리기', walk: '걷기', click: '공을 던질 곳을 클릭하세요', tap: '공을 던질 곳을 누르세요', recorded: '녹화 영상 · 직접 조작하려면 WebGL 2가 필요합니다.', failed: '녹화 영상을 불러올 수 없습니다. 새로고침해 다시 시도해 주세요.' },
  ja: { run: '走る', walk: '歩く', click: 'ボールを投げる場所をクリック', tap: 'ボールを投げる場所をタップ', recorded: '録画映像 · 操作にはWebGL 2が必要です。', failed: '録画映像を読み込めません。再読み込みしてもう一度お試しください。' },
} as const;
const spoken = document.getElementById('ww-signature')?.lang, lang = spoken === 'ko' || spoken === 'ja' ? spoken : 'en';
export const say = words[lang];

export const inGallery = document.body.dataset.wwWork === 'good-dog';
export const wantsRecording = inGallery && new URLSearchParams(location.search).get('renderer') === 'recording';

/** Only the gallery hosts the film. */
export function showRecording(): void {
  document.body.dataset.wwMode = 'recording';
  const host = document.createElement('main'), video = document.createElement('video'), label = document.createElement('p');
  host.className = 'recording'; label.lang = lang; label.textContent = say.recorded; label.setAttribute('role', 'status');
  video.controls = video.playsInline = video.muted = video.loop = true; video.poster = '/media/previews/good-dog.jpg';
  video.onerror = () => { label.textContent = say.failed; }; video.src = '/media/previews/good-dog.mp4';
  for (const id of ['view', 'load', 'ui', 'panel']) document.getElementById(id)?.remove();
  host.append(video, label); document.body.prepend(host);
}
