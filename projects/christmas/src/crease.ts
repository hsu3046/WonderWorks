// SPDX-License-Identifier: GPL-3.0-only
import { Matrix4, Vector3 } from 'three'

// Both halves of the sky share a single upright crease. Their bottom edges are
// scored diagonally from the gutter towards the two back corners of the book.
export const slope = 0.235
export const panelWidth = 8.78
export function vFold(left: number, right: number, side: number) {
  const half = (left - right) / 2
  const mid = (left + right - Math.PI) / 2
  const c = Math.cos(half)
  const spine = new Vector3(0, 0, 1)
  const along = new Vector3(Math.sin(half), side * c, -side * slope).normalize().applyAxisAngle(spine, mid)
  // A rigid panel preserves the right angle between the crease and its bottom edge.
  const up = new Vector3(0, slope, c).normalize().applyAxisAngle(spine, mid)
  return new Matrix4().makeBasis(along, up, new Vector3().crossVectors(along, up))
}
