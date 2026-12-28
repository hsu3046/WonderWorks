import { T, v } from './studio.js'

export const { sin, cos, PI, exp, abs, min, max } = Math
export const Y = v(0, 1, 0),
  Z = v(0, 0, 1)
export const handSign = (side) => (side === 'r' ? 1 : -1)
export const s = (f, a, b) => {
  const u = max(0, min(1, (f - a) / (b - a)))
  return u * u * u * (10 + u * (-15 + 6 * u))
}
export const load = (f, a, b, c, d) => s(f, a, b) * s(f, d, c)
export const wave = (f, t, d = 7) => {
  const x = max(0, (f - t) / d)
  return exp(-1.5 * x) * sin(3.67 * x)
}
export function add(p, geometry, color, metalness = 0.37, roughness = 0.45) {
  const mesh = new T.Mesh(geometry, new T.MeshStandardMaterial({ color, metalness, roughness }))
  p.add(mesh)
  mesh.receiveShadow = mesh.castShadow = true
  return mesh
}
export function rotate(a, center, axis, angle) {
  const turn = new T.Quaternion().setFromAxisAngle(axis, angle)
  a.position.sub(center).applyQuaternion(turn).add(center)
  a.quaternion.premultiply(turn)
}
export const pairable = (m) => !!m.partner || m.id === 'Toss' || m.id === 'Catch'
