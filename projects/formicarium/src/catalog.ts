// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import type { Point } from './world'

// A tour starts at a representative specimen. Picking the mesh instead
// supplies the exact position of the grain, egg or animal that was pressed.
export const subjects = [
  { key: 'sunflower', name: '해바라기씨', icon: 'granary', x: -59.5, y: 8.5, h: 10.5 },
  { key: 'wheat', name: '밀알', icon: 'granary', x: 7.57, y: -33.84, h: 8.9 },
  { key: 'fennel', name: '회향 씨앗', icon: 'granary', x: -43.6, y: 8, h: 8.3 },
  { key: 'millet', name: '기장 낟알', icon: 'granary', x: -54.1, y: 11.98, h: 7.5 },
  { key: 'egg', name: '개미 알', icon: 'brood', x: -35, y: -22.42, h: 8.6 },
  { key: 'larva', name: '개미 유충', icon: 'brood', x: -43.5, y: -19.65, h: 9.3 },
  { key: 'dung-beetle', name: '쇠똥구리', icon: 'pantry', x: 45.47, y: 12.53, h: 12.45 },
  { key: 'common-housefly', name: '집파리', icon: 'pantry', x: 55.8, y: 13.47, h: 10.5 },
  { key: 'weevil', name: '도토리바구미', icon: 'pantry', x: 67.88, y: -13.86, h: 10.25 },
  { key: 'ladybug', name: '무당벌레', icon: 'pantry', x: 44.2, y: 34.86, h: 11.5 },
  { key: 'acorn', name: '어린 도토리', icon: 'granary', x: -38, y: 37.6, h: 16.2 },
] as const
export type Subject = (typeof subjects)[number]
export interface Selection extends Point {
  item: Subject
}
export function pageOf(item: Subject | undefined, delta: number) {
  const i = item ? subjects.indexOf(item) : delta > 0 ? -1 : 0
  const next = subjects[(i + delta + subjects.length) % subjects.length]
  return { x: next.x, y: next.y, item: next }
}
