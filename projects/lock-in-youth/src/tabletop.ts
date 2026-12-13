// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { SimplexNoise } from 'three/addons/math/SimplexNoise.js';

// Metres in the local frame of the island. The glass fits inside the
// 850 mm marble recess. All feet rest on the same polished datum.
export const insert = { radius: 0.8496, level: 1.094, depth: 0.0118 };
// Keep both utility sets clear of the far caps from the two product cameras.
export function pairAngle(i: number) {
  const slot = i < 8 ? i : 15 - i;
  const direction = i < 8 ? 1 : -1;
  if (slot === 1) return direction * 0.805;
  if (slot === 5) return direction * 1.924;
  return (direction * Math.PI * (slot + 0.5)) / 8;
}

export const supplies = { bin: 0.598, tray: 0.746, z: 0.012 };
const smooth = T.MathUtils.smoothstep;

function relief(random: () => number) {
  const field = new SimplexNoise({ random });
  // Off-centre, overlapping impressions give the mould rounded irregular
  // lenses. Sample their slopes from the same surface as the actual vertices.
  const dies = Array.from({ length: 64 * 64 }, () => ({
    x: 0.15 + 0.7 * random(),
    z: 0.15 + 0.7 * random(),
    a: 0.83 + 0.56 * random(),
    b: 0.89 + 0.58 * random(),
    skew: (random() - 0.5) * 0.74,
    strength: 0.62 + 0.55 * random(),
  }));
  return (x: number, z: number) => {
    const r = Math.hypot(x, z);
    const dx = Math.abs(x),
      dz = Math.abs(z - supplies.z);
    const cut =
      smooth(r, 0.119, 0.144) *
      smooth(insert.radius - r, 0.004, 0.019) *
      smooth(Math.max(Math.abs(dx - supplies.bin), dz), 0.055, 0.067) *
      smooth(Math.max(Math.abs(dx - supplies.tray) - 0.049, dz - 0.066), 0, 0.013);
    if (!cut) return 0;
    const u = x * 27 + 0.2 * field.noise(12 * x, 15 * z);
    const v = z * 29 + 0.17 * field.noise(16 * z + 8, 13 * x);
    let height = 0;
    const ix = Math.floor(u),
      iz = Math.floor(v);
    for (let i = ix - 1; i <= ix + 1; i++)
      for (let j = iz - 1; j <= iz + 1; j++) {
        const die = dies[(i + 32) * 64 + j + 32];
        const p = u - i - die.x,
          q = v - j - die.z;
        const l = Math.max(0, 1 - die.a * p * p - die.b * q * q - die.skew * p * q);
        height += l * l * l * die.strength;
      }
    return cut * (0.00445 * (height - 0.59) + 0.00048 * field.noise(54 * x, 54 * z));
  };
}

export function castPlate(random: () => number) {
  const sample = relief(random);
  // Map a square grid onto a disc to avoid the pinched centre of a radial fan.
  const n = 352,
    stride = n + 1,
    count = stride * stride;
  const rim: number[] = [];
  const positions = new Float32Array((count + 4 * n + 1) * 3);
  const normals = new Float32Array(positions.length);
  const indices = new Uint32Array(6 * n * n + 9 * 4 * n);
  const normal = new T.Vector3();
  const h = 0.0012;
  let face = 0;
  for (let j = 0; j <= n; j++)
    for (let i = 0; i <= n; i++) {
      const k = j * stride + i;
      const a = (2 * i) / n - 1,
        b = (2 * j) / n - 1;
      const x = insert.radius * a * Math.sqrt(1 - (b * b) / 2);
      const z = insert.radius * b * Math.sqrt(1 - (a * a) / 2);
      positions.set([x, sample(x, z), z], k * 3);
      normal
        .set(sample(x - h, z) - sample(x + h, z), 2 * h, sample(x, z - h) - sample(x, z + h))
        .normalize()
        .toArray(normals, k * 3);
      if (i < n && j < n) {
        indices.set([k, k + stride, k + 1, k + 1, k + stride, k + stride + 1], face);
        face += 6;
      }
    }
  // Close the perimeter and underside. The embedded edge is hidden by the
  // stone lip, but the exported volume still has a real bottom and thickness.
  for (let i = 0; i < n; i++) rim.push(i);
  for (let i = 0; i < n; i++) rim.push(n + i * stride);
  for (let i = 0; i < n; i++) rim.push(count - 1 - i);
  for (let i = 0; i < n; i++) rim.push((n - i) * stride);
  const base = count + rim.length;
  positions[base * 3 + 1] = -insert.depth;
  normals[base * 3 + 1] = -1;
  for (let i = 0; i < rim.length; i++) {
    const j = (i + 1) % rim.length,
      k = rim[i] * 3;
    positions.set([positions[k], -insert.depth, positions[k + 2]], (count + i) * 3);
    normals[(count + i) * 3 + 1] = -1;
    indices.set([rim[i], rim[j], count + i, rim[j], count + j, count + i, base, count + i, count + j], face);
    face += 9;
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new T.BufferAttribute(normals, 3));
  geo.setIndex(new T.BufferAttribute(indices, 1));
  return geo;
}

export function castGlass(body: T.Mesh, radius: number, ceiling: number) {
  const material = new T.MeshPhysicalMaterial({
    name: 'Cast glass tabletop',
    transmission: 0.963,
    ior: 1.51,
    thickness: insert.depth,
    roughness: 0.067,
    attenuationColor: 0xbeaba6,
    attenuationDistance: 0.025,
    envMap: body.material instanceof T.MeshPhysicalMaterial ? body.material.envMap : null,
    envMapIntensity: 0.56,
  });

  // Transmissive objects are absent from Three's refraction pass. Trace the
  // reflected direction against the lock's bounds and the real perimeter
  // light above the scrim. The same relief drives both terms, without a clock.
  body.geometry.computeBoundingBox();
  const bounds = body.geometry.boundingBox!.clone().translate(body.position);
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      lockCentre: { value: bounds.getCenter(new T.Vector3()) },
      lockSize: { value: bounds.getSize(new T.Vector3()).multiplyScalar(0.5) },
      cove: { value: new T.Vector2(radius, ceiling - insert.level) },
    });
    shader.fragmentShader =
      `
      uniform vec3 lockCentre, lockSize;
      uniform vec2 cove;
    ` +
      shader.fragmentShader.replace(
        '#include <transmission_fragment>',
        `
      #include <transmission_fragment>
      vec3 point=(pos-modelMatrix[3].xyz)*mat3(modelMatrix);
      vec3 ray=reflect(-v,n)*mat3(modelMatrix);
      vec3 fromLock=(point-lockCentre)/lockSize;
      vec3 dir=normalize(ray/lockSize);
      vec3 closest=fromLock-dir*min(0.,dot(fromLock,dir));
      float rose=(1.-smoothstep(.72,1.16,length(closest)))*smoothstep(0.,.065,ray.y);
      float grazing=pow(1.-clamp(dot(v,n),0.,1.),5.);
      float hit=length(point.xz+ray.xz*(cove.y-point.y)/max(.01,ray.y));
      float distanceToStrip=abs(hit-cove.x);
      float blur=clamp(fwidth(hit)*.38,.08,.94);
      float strip=1.-smoothstep(.02,1.04+blur,distanceToStrip);
      float halo=1.-smoothstep(.15,2.68+blur,distanceToStrip);
      float arc=.7+.3*dot(ray.xz,vec2(.96,-.28));
      float reflected=(.26*strip+.24*halo)*arc*(1.+grazing)/(.94+blur);
      // Adjacent ridges occlude rays below the plane of the plate.
      float openSky=smoothstep(-.26,.07,ray.y);
      totalSpecular=totalSpecular*openSky+vec3(1.,.941,.86)*reflected;
      totalSpecular=mix(totalSpecular,vec3(.21,.059,.05)*(.62+grazing),rose);
      // Correct the nominal thickness with each moulded peak and recess.
      totalDiffuse*=(.69+.31*openSky)*volumeAttenuation(point.y,attenuationColor,attenuationDistance);
    `,
      );
  };
  return material;
}
