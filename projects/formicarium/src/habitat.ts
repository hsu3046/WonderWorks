// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {
  BufferGeometry,
  DoubleSide,
  Euler,
  Float32BufferAttribute,
  Group,
  IcosahedronGeometry,
  Mesh,
  Quaternion,
  ShaderMaterial,
  Vector3,
} from 'three'
import { Batch, type Tint } from './batch'
import { common, type Light, type Shadows } from './light'
import type { Library } from './library'
import { BOTTOM, clamp, mix, random, TAU, type Terrain } from './world'

// Everything along the rim is in the same coordinates as the foraging paths.
// The surface continues behind the glass for about one centimetre.
export function habitat(lib: Library, field: Terrain, light: Light, shadow: Shadows) {
  const rng = random(1398),
    rnd = (a: number, b: number) => mix(a, b, rng())
  const group = new Group(),
    crown = new Group()
  group.add(crown)
  const position = new Vector3(),
    orientation = new Quaternion(),
    euler = new Euler()
  const pose = (a: number, b: number, c: number) => orientation.setFromEuler(euler.set(a, b, c, 'YXZ'))
  const pick = (x: number) => Math.floor(rng() * x)
  const shapes = lib.shapes,
    maps = lib.textures
  const species = ['clover-a', 'clover-c', 'moss-a', 'moss-c', 'root2', 'root']
  const plants = species.map(
    (id, i) => new Batch(group, shapes[id], i < 2 ? 60 : 800, light, i < 4 ? 7 : 9, maps[id.split('-')[0]]),
  )
  // The moss carpets have a flat underside cut for the front of the
  // exhibit. At the mouths of the tunnels use the full stems and leaves.
  for (const patch of plants.slice(2, 4)) patch.mesh.userData.glassOnly = true
  const stone = ['a', 'b', 'c', 'd'].map(
    (id) => new Batch(group, shapes['stone-' + id], 100, light, 6, maps.stone),
  )
  const swatches: Tint[] = [
    [1.05, 0.86, 0.76],
    [0.78, 0.68, 0.51],
    [0.76, 0.55, 0.4],
    [1.42, 1.27, 1.05],
    [1.16, 1.05, 0.98],
    [0.62, 0.64, 0.61],
  ]
  const openings = (x: number) => Math.min(Math.abs(x + 66), Math.abs(x + 9), Math.abs(x - 69))
  const hush = (x: number) => Math.min(Math.abs(x + 38), Math.abs(x - 44)) < 5
  const clumps = [-91, -82, -61, -54, -29, -22, -15, 3, 13, 32, 40, 55, 73, 80, 91]
  for (const centre of clumps) {
    const vigorous = rnd(0.6, 1.16)
    for (let j = 0; j < 2; j++) {
      const x = clamp(centre + rnd(-5, 5), -90, 90)
      const h = rnd(12, 25) * vigorous
      const y = field.top(x)
      const z = -rnd(6.1, 10.5)
      const leaf = pick(2),
        g = rnd(0.69, 1.13)
      plants[leaf].push(
        position.set(x, y + h * (leaf ? 0.13 : 0.085), z),
        pose(rnd(-0.37, 0.22), rng() * TAU, rnd(-0.38, 0.38)),
        h * 0.93,
        h * (hush(x) ? 0.91 : 1.58),
        h * 0.65,
        [g, 1.13 * g, 0.81 * g],
      )
      shadow.mark(x, y, 9, 2, 0, 0.53)
    }
  }
  for (let i = 0; i < 542; i++) {
    const x = rnd(-95, 95)
    if (openings(x) < 2.8) continue
    const t = rng(),
      s = t > 0.63 ? rnd(0.7, 3.7) : rnd(2.5, 7.5)
    const y = field.top(x) + rnd(-0.32, 0.27) + s * (t > 0.63 ? 0.27 : 0.038)
    const g = rnd(0.5, 1.17)
    plants[t > 0.63 ? 3 : 2].push(
      position.set(x, y, rnd(-8.2, -0.41)),
      pose(rnd(-0.4, 0.67), rnd(-1.2, 1.2), rnd(-0.62, 0.62)),
      s,
      s * rnd(0.78, 1.5),
      s,
      [g * 1.15, g * 1.05, g * 0.85],
    )
    shadow.mark(x, y, s, 0.46 * s, 0, 0.44)
  }
  for (const [x, s, rot] of [
    [-75, 14, -0.12],
    [-51, 11, 0.2],
    [-22, 16, 0.07],
    [24, 24, -0.09],
    [58, 15, 0.21],
    [87, 15, -0.33],
  ]) {
    plants[pick(2) + 4].push(
      position.set(x, field.top(x) + s * 0.049, -4.6),
      pose(rnd(-1.2, 0.6), 0, rot),
      s,
      s,
      s * 0.72,
      [0.94, 0.86, 0.72],
    )
  }
  for (let i = 0; i < 45; i++) {
    const x = rnd(-93, 93),
      s = rnd(1.2, 6.3)
    if (openings(x) < 3) continue
    stone[pick(4)].push(
      position.set(x, field.top(x) + s * 0.061, rnd(-8, -2)),
      pose(1.32, rnd(-0.6, 0.64), rnd(-2, 2)),
      s,
      s,
      s,
      swatches[pick(6)],
    )
  }
  for (const p of plants) p.done()

  // Irregular quartz, dark clay and sandy inclusions. Chips accumulate
  // at the feet of walls and at breaks between the sediment layers.
  const gem = new IcosahedronGeometry(0.5)
  const corners = gem.getAttribute('position')
  for (let i = 0; i < corners.count; i++) {
    const x = corners.getX(i),
      y = corners.getY(i),
      z = corners.getZ(i)
    const f = 0.91 + 0.28 * Math.sin(x * 5 + y * 24 + z * 43)
    corners.setXYZ(i, f * x, f * y, f * z)
  }
  gem.computeVertexNormals()
  const clod = new IcosahedronGeometry(0.5, 1)
  const skin = clod.getAttribute('position')
  for (let i = 0; i < skin.count; i++) {
    const x = skin.getX(i),
      y = skin.getY(i),
      z = skin.getZ(i)
    const f = 0.965 + 0.073 * Math.cos(x * 9 + y * 13 - z * 5) + 0.101 * Math.sin(x * 7 - y * 3 + z * 8)
    skin.setXYZ(i, f * x, f * y, f * z)
  }
  const pebbles = new Batch(group, gem, 6200, light, 12, maps.gravelly_sand)
  const larger = new Batch(group, clod, 2500, light, 12, maps.gravelly_sand)
  const shades: Tint[] = [
    [0.4, 0.258, 0.186],
    [0.265, 0.164, 0.109],
    [0.51, 0.36, 0.253],
    [0.67, 0.545, 0.393],
    [0.193, 0.16, 0.136],
    [0.4, 0.336, 0.28],
    [0.65, 0.552, 0.45],
    [0.23, 0.14, 0.086],
    [0.54, 0.352, 0.222],
  ]
  const centres: { x: number; y: number; a: number }[] = []
  for (let i = 0; i < 124; i++) centres.push({ x: rnd(-96, 96), y: rnd(-48, 34), a: rnd(-0.46, 0.46) })
  for (let i = 0; i < 6200; i++) {
    const centre = centres[pick(centres.length)]
    const x = rng() < 0.47 ? rnd(-96, 96) : centre.x + rnd(-6, 6)
    const y =
      Math.abs(x - centre.x) < 6 ? centre.y + (x - centre.x) * centre.a + rnd(-2.5, 2.5) : rnd(-49, 34)
    if (Math.abs(x) > 95.3 || y < BOTTOM + 0.7 || y > field.top(x)) continue
    const d = field.clearance(x, y)
    if ((d > 2.2 && rng() > 0.28) || field.pile(x, y) > 0.12) continue
    const direction = rnd(-0.4, 0.4) + 0.32 * Math.sin(y * 0.2 + x * 0.16)
    const boulder = i < 145 && d < -1.55
    const size = boulder
      ? rnd(1.34, Math.min(5.7, -d * 1.45))
      : 0.083 + Math.pow(rng(), 3) * (d > -0.5 ? 0.56 : 1.32)
    const bright = y > 24 ? 0.67 : 1
    const base = shades[pick(shades.length)]
    const g = rnd(0.82, 1.08) * bright
    const tilt = boulder ? 0.15 : 0.36
    const q = pose(rnd(-tilt, tilt), rnd(-tilt, tilt), direction + (rng() < 0.5 ? Math.PI : 0))
    const width = rnd(0.37, 0.96),
      height = rnd(0.36, 0.9)
    const z = field.height(x, y) + size * (boulder ? -0.074 : rnd(-0.14, 0.08))
    position.set(x, y, Math.min(0.18, z))
    if (boulder) stone[pick(4)].push(position, q, size, size * width, size * height, swatches[pick(6)])
    else {
      const layer = size > 0.48 ? larger : pebbles
      layer.push(position, q, size, size * width, size * height, [base[0] * g, base[1] * g, base[2] * g])
    }
    shadow.mark(
      x + 0.097 * size,
      y - 0.12 * size,
      size * 0.79,
      size * width * 0.91,
      direction,
      boulder ? 0.84 : 0.76,
    )
  }
  for (const b of stone) b.done()
  pebbles.done()
  larger.done()
  const fibres = roots(field, light, shadow)
  group.add(fibres)
  crown.add(blades(field, light, clumps))
  // Little clods break up the cut across the upper rim in macro views.
  // They use a separate stream so the habitat beneath never shifts when
  // changing the amount of detail held in the observation lens.
  const fringe = new Group()
  group.add(fringe)
  const turf = new Batch(fringe, clod, 3100, light, 12, maps.gravelly_sand)
  const r = random(190201)
  for (let j = 0; j < 2640; j++) {
    const x = 190 * (r() - 0.5)
    if (openings(x) < 2.1) continue
    const u = r(),
      s = 0.08 + (hush(x) ? 0.48 : 0.82) * r() ** 2
    const y = field.top(x) + 0.12 - 0.47 * u * u + 0.085 * (r() - 0.5)
    const z = -(hush(x) ? 1.16 : 0.23) - r() ** 2 * 2.8
    const g = 0.135 + r() * 0.237
    turf.push(
      position.set(x, y, z),
      pose(r() * 2, r() * 1.2, r() * 3.6),
      s,
      s * (0.46 + 0.46 * r()),
      s * (0.57 + 0.49 * r()),
      [g, g * (0.55 + 0.25 * r()), g * (0.29 + 0.25 * r())],
    )
  }
  turf.done()
  return { group, crown, fibres, turf: fringe }
}

class Strips {
  p: number[] = []
  rgb: number[] = []
  ij: number[] = []
  add(a: Vector3, c: Tint) {
    this.p.push(a.x, a.y, a.z)
    this.rgb.push(...c)
  }
  surface(light: Light, vertex: string, fragment: string) {
    const g = new BufferGeometry()
    g.setAttribute('position', new Float32BufferAttribute(this.p, 3))
    g.setAttribute('color', new Float32BufferAttribute(this.rgb, 3))
    g.setIndex(this.ij)
    g.computeVertexNormals()
    const mat = new ShaderMaterial({
      uniforms: light,
      vertexColors: true,
      side: DoubleSide,
      vertexShader: vertex,
      fragmentShader: common + fragment,
    })
    return new Mesh(g, mat)
  }
}

function blades(field: Terrain, light: Light, clumps: number[]) {
  const rng = random(1229),
    rnd = (a: number, b: number) => mix(a, b, rng())
  const grass = new Strips()
  const p = new Vector3()
  for (const centre of clumps) {
    for (let j = 0; j < 6; j++) {
      const root = clamp(centre + rnd(-7.3, 7.3), -95, 95)
      // Leave the exposed lip of the western tunnel free of suspended roots.
      const x = root > -67 && root < -61.9 ? root + 5.1 : root
      const y = field.top(x) - 0.44,
        z = rnd(-12, -3.6)
      const scale = rnd(0.41, 1.56)
      for (let k = 0; k < 12; k++) {
        const a = grass.p.length / 3,
          phi = TAU * rng()
        const h = rnd(2.7, 10.7) * scale,
          lean = rnd(0.11, 0.92),
          width = rnd(0.042, 0.23)
        const w = Math.sin(phi),
          u = Math.cos(phi),
          g = rnd(0.68, 1.25)
        const gold = rng() < 0.13 ? 1.6 : 1
        for (let i = 0; i <= 6; i++) {
          const t = i / 6,
            rise = h * t * (1 - lean * 0.55 * t)
          const dx = h * lean * t * (0.22 + 0.69 * t),
            r = width * (1 - t * t)
          const tint: Tint = [(0.135 + 0.24 * t) * g * gold, (0.183 + 0.32 * t) * g, (0.04 + 0.07 * t) * g]
          const v = a + i * 2
          grass.add(p.set(x + dx * u - r * w, y + rise, z + dx * w * 0.52 + r * u), tint)
          grass.add(p.set(x + dx * u + r * w, y + rise + r * 0.28, z + dx * w * 0.52 - r * u), tint)
          if (i) grass.ij.push(v - 2, v - 1, v, v, v - 1, v + 1)
        }
      }
    }
  }
  return grass.surface(
    light,
    `
    varying vec3 p,tint,n;
    uniform float clockTime;
    void main(){
      p=position; n=normal;tint=color;
      p.x+=max(0.,position.y-34.)*.077*sin(clockTime*1.2+position.x*.25);
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`,
    `
    varying vec3 p,tint,n;
    void main() {
      vec3 c=tint*(.81+.68*abs(dot(n,beam)))*leafShadow(p.xy);
      if(antEye>.5){
        float veins=noise(vec2(27.*(p.x+.35*p.z),p.y*2.));
        c*=.81+.4*veins;
        c+=vec3(.174,.159,.042)*pow(max(0.,normalize(p-cameraPosition).y),3.)*(.34+.66*veins);
      }
      gl_FragColor=vec4(finish(c,p),1.);
    }`,
  )
}

function roots(field: Terrain, light: Light, shadow: Shadows) {
  const rng = random(580),
    rnd = (a: number, b: number) => mix(a, b, rng())
  const fibres = new Strips(),
    axis = new Vector3()
  function fork(x: number, y: number, angle: number, radius: number, length: number, depth: number) {
    const n = Math.ceil(length / 0.37),
      step = length / n
    const sides = depth > 0 ? 6 : 4
    const tone = rnd(0.58, 1.3)
    const tint: Tint = [0.43 * tone, 0.265 * tone, 0.141 * tone]
    let a = angle
    for (let i = 0; i <= n; i++) {
      const d = field.clearance(x, y)
      if (d > -0.34 || Math.abs(x) > 95.5 || y < BOTTOM + 0.25) return
      const r = radius * (1 - i / (n + 0.17)) ** 0.88
      const z = field.height(x, y) + Math.sin(i * 0.18) * r - 0.045
      const offset = fibres.p.length / 3
      for (let j = 0; j < sides; j++) {
        const b = (j / sides) * TAU,
          radial = r * Math.cos(b)
        fibres.add(axis.set(x + Math.cos(a) * radial, y + Math.sin(a) * radial, z + Math.sin(b) * r), tint)
        if (i) {
          const b = offset + j,
            c = offset + ((j + 1) % sides)
          fibres.ij.push(b - sides, c - sides, b, b, c - sides, c)
        }
      }
      if (i % 2 === 0 && r > 0.08) shadow.mark(x + 0.04, y - 0.1, r * 2.5, 0.76, a, 0.72)
      if (depth && i > 3 && i < n * 0.86 && rng() < 0.136) {
        const sign = rng() < 0.5 ? -1 : 1
        fork(x, y, a + sign * rnd(0.5, 1.56), r * 0.57, length * rnd(0.13, 0.43), depth - 1)
      }
      a += rnd(-0.26, 0.26) + 0.053 * (angle - a)
      x += Math.sin(a) * step
      y -= Math.cos(a) * step
    }
  }
  for (let i = 0; i < 64; i++) {
    const x = rnd(-94, 94)
    const size = i < 14 ? rnd(0.27, 0.63) : rnd(0.08, 0.19)
    fork(x, field.top(x), rnd(-1.19, 1.19), size, rnd(4, 11) + size * 50, 2)
  }
  return fibres.surface(
    light,
    `
    varying vec3 p,tint,n;
    void main(){
      p=position;n=normal;tint=color;
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`,
    `
    varying vec3 p,tint,n;
    void main(){
      float stria=noise(p.xy*vec2(23.,4.));
      vec3 c=tint*(.77+.42*stria)*(.61+.67*abs(dot(n,beam)))*leafShadow(p.xy);
      gl_FragColor=vec4(finish(c,p),1.);
    }`,
  )
}
