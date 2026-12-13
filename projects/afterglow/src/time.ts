// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
export const fps = 24;
export const duration = 40;
export const lastFrame = fps * duration - 1;

export function frameAt(seconds: number): number {
  return Math.min(lastFrame, Math.max(0, Math.floor(seconds * fps + 1e-6)));
}

// Seek inside a frame. Container timestamps rounded to milliseconds can
// otherwise land just before the presentation time of the requested frame.
export function frameTime(frame: number): number {
  const index = Math.min(lastFrame, Math.max(0, Math.round(frame)));
  return index === 0 ? 0 : (index + 0.25) / fps;
}

export function timecode(seconds: number): string {
  return '00:' + Math.floor(Math.min(duration, Math.max(0, seconds))).toString().padStart(2, '0');
}
