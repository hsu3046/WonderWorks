// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// What changes when the Wonderworks gallery shows this page: the language follows the collection, its
// settings dialog lets the scene rest, and a recording stands in where WebGL 2 is missing.
import type {Language} from './words';

export const inGallery = document.body.dataset.wwWork === 'small-hours';
const frame = document.getElementById('ww-signature')?.lang, dialog = document.querySelector<HTMLDialogElement>('#ww-guide');
export const collection: Language | undefined = inGallery ? frame === 'ko' || frame === 'ja' ? frame : 'en' : undefined;
export const resting = () => !!dialog?.open;
export const wantsRecording = inGallery && new URLSearchParams(location.search).get('renderer') === 'recording';

const words: Record<Language, readonly [recorded: string, failed: string]> = {
  en: ['Recorded preview · Live controls need WebGL 2.', 'Could not load the recording. Reload to try again.'],
  ko: ['녹화 영상 · 직접 조작하려면 WebGL 2가 필요합니다.', '녹화 영상을 불러올 수 없습니다. 새로고침해 다시 시도해 주세요.'],
  ja: ['録画映像 · 操作にはWebGL 2が必要です。', '録画映像を読み込めません。再読み込みしてもう一度お試しください。'],
};
/** Only the gallery hosts the film. */
export function showRecording() {
  document.body.dataset.wwMode = 'recording';
  const language = collection ?? 'en', host = document.createElement('main'), film = document.createElement('video'), label = document.createElement('p');
  host.className = 'recording'; label.lang = language; label.textContent = words[language][0]; label.setAttribute('role', 'status');
  film.controls = film.playsInline = film.muted = film.loop = true; film.poster = '/media/previews/small-hours.jpg';
  film.onerror = () => { label.textContent = words[language][1]; }; film.src = '/media/previews/small-hours.mp4';
  // The shared loader notices this one leaving, and goes away as well.
  document.getElementById('loading')?.remove();
  host.append(film, label); document.querySelector('main')!.replaceWith(host);
}
