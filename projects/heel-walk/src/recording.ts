// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Only the gallery hosts a recording. It stands in for the live walk where WebGL 2 is missing.
const words = {
  en: ['Recorded preview · Live controls need WebGL 2.', 'Could not load the recording. Reload to try again.'],
  ko: ['녹화 영상 · 직접 조작하려면 WebGL 2가 필요합니다.', '녹화 영상을 불러올 수 없습니다. 새로고침해 다시 시도해 주세요.'],
  ja: ['録画映像 · 操作にはWebGL 2が必要です。', '録画映像を読み込めません。再読み込みしてもう一度お試しください。'],
} as const;

export const inGallery = document.body.dataset.wwWork === 'heel-walk';
export const wanted = inGallery && new URLSearchParams(location.search).get('renderer') === 'recording';

export function showRecording(): void {
  document.body.dataset.wwMode = 'recording';
  const spoken = document.getElementById('ww-signature')?.lang, lang = spoken === 'ko' || spoken === 'ja' ? spoken : 'en';
  const video = document.createElement('video'), label = document.createElement('p');
  video.controls = video.playsInline = video.muted = video.loop = true; video.poster = '/media/previews/heel-walk.jpg';
  label.lang = lang; [label.textContent] = words[lang]; label.setAttribute('role', 'status');
  video.onerror = () => { label.textContent = words[lang][1]; };
  video.src = '/media/previews/heel-walk.mp4';
  const host = document.querySelector<HTMLElement>('#scene')!; host.className = 'recording'; host.replaceChildren(video, label);
}
