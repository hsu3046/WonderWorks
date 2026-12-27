// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import './style.css';
import { asset } from './assets.ts';
import { createWorld } from './world.ts';
import { player } from './player.ts';

const controller = new AbortController();
const stage = document.getElementById('stage')!;
const loading = document.getElementById('loading')!;
const params = new URLSearchParams(location.search);
const notice = (s: string) => {
  document.getElementById('loadText')!.textContent = s;
};
const recordOnly = params.get('renderer') === 'recording';
function recording(reason: string) {
  if (controller.signal.aborted) return;
  controller.abort();
  document.querySelector<HTMLDialogElement>('dialog[open]')?.close();
  document.getElementById('interface')!.hidden = true;
  const container = document.createElement('section'),
    video = document.createElement('video');
  const label = document.createElement('p'),
    restart = document.createElement('button');
  container.className = 'recording';
  label.textContent = reason + ' · 30초 녹화 영상';
  video.controls = true;
  video.muted = true;
  video.playsInline = true;
  video.loop = true;
  video.autoplay = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  video.setAttribute('aria-label', '피타고라스위치 녹화 영상');
  video.onerror = () => {
    label.textContent = '녹화 영상도 읽지 못했습니다. 연결을 확인한 뒤 다시 시도해 주세요.';
  };
  video.src = asset('preview.mp4');
  restart.textContent = '3D 다시 열기';
  restart.onclick = () => {
    const url = new URL(location.href);
    url.searchParams.delete('renderer');
    location.replace(url);
  };
  container.append(video, label, restart);
  stage.replaceChildren(container);
  document.body.dataset.ready = 'recording';
  document.body.dataset.wwMode = 'recording';
  loading.hidden = true;
}
async function boot() {
  if (recordOnly) return recording('피타고라스위치');
  const canvas = document.createElement('canvas');
  canvas.tabIndex = 0;
  canvas.setAttribute('aria-label', '피타고라스위치 3D 장치 · 스페이스로 재생과 정지 · 드래그로 회전');
  stage.append(canvas);
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' });
  if (!gl?.getExtension('EXT_color_buffer_float'))
    return recording('이 환경에서는 고정밀 3D 렌더링을 지원하지 않습니다');
  canvas.addEventListener('webglcontextlost', () => recording('그래픽 연결이 끊어졌습니다'), {
    once: true,
    signal: controller.signal,
  });
  notice('나무와 종이의 결을 불러오는 중');
  const world = await createWorld(canvas, gl, controller.signal, notice);
  player(canvas, world, controller.signal);
  loading.hidden = true;
  document.body.dataset.ready = '1';
}
boot().catch((err: unknown) => {
  if (controller.signal.aborted) return;
  console.error('Could not open Pythagora Switch', err);
  recording('장치를 불러올 수 없습니다');
});
if (import.meta.hot) import.meta.hot.dispose(() => controller.abort());
