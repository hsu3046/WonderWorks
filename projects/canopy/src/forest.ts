// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { random, travel } from './flight';

const tau = Math.PI * 2;
const V = T.Vector3;

// A small translucent spray, built entirely from branchlets and individual leaves.
// Its red channel stores light transmission. Use four silhouettes to avoid repetition.
function leafMap() {
  const rng = random(284);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;
  for (let tile = 0; tile < 4; tile++) {
    ctx.save();
    ctx.translate(512 * (tile % 2) + 256, 512 * Math.floor(tile / 2) + 256);
    for (let i = 0; i < 6; i++) {
      ctx.save();
      ctx.rotate((tau * (i + rng() * 0.65)) / 6);
      const length = 70 + rng() * 100;
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#141414';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(length, 0);
      ctx.stroke();
      for (let j = 0; j < 7; j++) {
        ctx.save();
        ctx.translate(length * (0.08 + 0.15 * j), 0);
        ctx.rotate((j === 6 ? 0 : (j % 2 ? 1 : -1) * (0.55 + rng() * 0.98)) + rng() * 0.25);
        ctx.scale(45 + rng() * 40, 15 + rng() * 23);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.bezierCurveTo(0.04, -0.85, 0.38, -1.19, 0.73, -0.57);
        ctx.lineTo(1, 0);
        ctx.bezierCurveTo(0.68, 0.64, 0.21, 1.55, 0, 0);
        const shade = Math.floor(48 + rng() * 206);
        ctx.fillStyle = 'rgb(' + shade + ',0,0)';
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0.87, 0);
        ctx.lineWidth = 0.045;
        ctx.strokeStyle = 'rgba(255,0,0,.35)';
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    }
    ctx.restore();
  }
  return new T.CanvasTexture(canvas);
}

// The alpha channel encodes optical distance for the light scattering pass.
// 1 is reserved for unobstructed sky.
const distanceGLSL = `
  varying float depth;
  float atmosphere() { return clamp(depth / 48.,.046,.97); }
`;

export function forest() {
  const rng = random(4039);
  const group = new T.Group();
  // The fixed seed emits 94,606 vertices and 34,410 sprays. Write directly into
  // GPU-ready storage, then upload only the used portion of each buffer.
  const bark = new Float32Array(100_000 * 3);
  const normals = new Float32Array(bark.length);
  const indices = new Uint32Array(bark.length);
  const spray = new Float32Array(36_000 * 4);
  const tint = new Float32Array(spray.length);
  let vertex = 0,
    instance = 0;
  const bounds = new T.Box3();
  let padding = 0;
  const wind = { value: 0 };
  const signed = () => rng() * 2 - 1;

  const n = new V(),
    xAxis = new V(),
    yAxis = new V(),
    d = new V(),
    point = new V();
  const rings = [3, 5, 9].map((sides) =>
    Array.from(
      { length: sides },
      (_, j) => new T.Vector2(Math.cos((tau * j) / sides), Math.sin((tau * j) / sides)),
    ),
  );
  function branch(a: T.Vector3, b: T.Vector3, r0: number, r1: number) {
    n.subVectors(b, a).normalize();
    xAxis.set(0, 0, 1).cross(n).normalize();
    yAxis.crossVectors(n, xAxis);
    const ring = rings[r0 > 0.16 ? 2 : r0 > 0.05 ? 1 : 0];
    const base = vertex;
    if ((base + ring.length * 2) * 3 > bark.length) throw new RangeError('Branch buffer full');
    for (let j = 0; j < ring.length; j++) {
      const offset = vertex * 3;
      d.copy(xAxis).multiplyScalar(ring[j].x).addScaledVector(yAxis, ring[j].y);
      point
        .copy(a)
        .addScaledVector(d, r0)
        .addScaledVector(n, -r0 * 0.34)
        .toArray(bark, offset);
      point
        .copy(b)
        .addScaledVector(d, r1)
        .addScaledVector(n, r1 * 0.34)
        .toArray(bark, offset + 3);
      d.toArray(normals, offset);
      d.toArray(normals, offset + 3);
      const next = j + 1 === ring.length ? base : vertex + 2;
      indices.set([vertex, next, vertex + 1, next, next + 1, vertex + 1], offset);
      vertex += 2;
    }
  }

  function crown(p: T.Vector3, size: number, sunny: number) {
    const light = Math.max(0, 1 - Math.abs(p.x) / 11) * sunny;
    for (let i = 0; i < 15; i++) {
      const a = rng() * tau,
        r = rng() ** 0.45;
      const dx = size * Math.cos(a) * r,
        dz = size * Math.sin(a) * r;
      const dy = size * (signed() * 0.49 + 0.19);
      const q = p.clone().add(new V(dx, dy, dz));
      if (i % 3 === 0) branch(p, q, 0.018, 0.004);
      const radius = size * (0.54 + rng() * 0.49);
      bounds.expandByPoint(q);
      padding = Math.max(padding, radius);
      spray.set([q.x, q.y, q.z, radius], instance * 4);
      tint.set(
        [rng() * tau, Math.floor(rng() * 4), light * (0.32 + 1.68 * rng() ** 2) * (0.84 + dy * 0.28), rng()],
        instance * 4,
      );
      instance++;
    }
  }

  function limb(a: T.Vector3, b: T.Vector3, radius: number, size: number, light: number) {
    const m = a
      .clone()
      .lerp(b, 0.56)
      .add(new V(signed() * 0.35, signed() * 0.5, signed() * 0.5));
    branch(a, m, radius, radius * 0.54);
    branch(m, b, radius * 0.59, 0.025);
    crown(b, size, light);
    for (let k = 0; k < 3; k++) {
      const q = b.clone().add(new V(signed() * 1.25, signed(), signed() * 1.3).multiplyScalar(size));
      branch(m, q, radius * 0.36, 0.012);
      crown(q, size * 0.76, light);
    }
  }

  for (const side of [-1, 1]) {
    for (let row = 0; row < 2; row++) {
      const count = row === 0 ? 10 : 14;
      for (let i = 0; i < count; i++) {
        const z = (-(i + rng() * 0.72) * travel) / count;
        const x = side * (5.5 + row * 5.5 + rng() * 3);
        const h = 11 + rng() * 9 + row * 4,
          radius = 0.18 + rng() * 0.26;
        let p = new V(x, -4, z);
        const lean = signed() * 1.45;
        for (let j = 0; j < 8; j++) {
          const f = (j + 1) / 8;
          const next = new V(x + lean * f + signed() * 0.34, -4 + (h + 4) * f, z + signed() * 0.59);
          branch(p, next, radius * (1 - j / 9), radius * (1 - f * 0.93));
          if (j >= 2 && j <= 6) {
            for (let k = 0; k < 2; k++) {
              const angle = tau * rng();
              const tx =
                side * Math.max(3.19 + rng() * 1.67, Math.abs(next.x) + Math.cos(angle) * (2 + rng() * 3.4));
              const end = new V(tx, next.y + 1.5 + rng() * 3.8, next.z + Math.sin(angle) * 3.4);
              limb(next, end, radius * (1 - f * 0.68) * 0.44, 0.83 + rng() * 0.71, 0.56 + rng() * 0.9);
            }
          }
          p = next;
        }
        crown(p, 1.7, 1.4);
      }
    }
  }

  // Openings over the trail, including a low bough in front of the first bank.
  function overhang(x: number, y: number, z: number, side: number, size: number) {
    const foot = new V(side * 6.4, -3, z + 1.5);
    const fork = new V(side * 4.7, y * 0.63, z + 0.7);
    const end = new V(x, y, z);
    branch(foot, fork, 0.26, 0.16);
    if (y < 10) branch(fork, new V(side * 5.8, 14, z - 2), 0.18, 0.05);
    limb(fork, end, 0.096, size, 1.28);
    limb(fork, new V(x + side * 1.25, y + 0.76, z - 1.35), 0.078, size * 1.14, 1.5);
  }
  overhang(1.35, 4.32, -7.06, 1, 1.06);
  overhang(2.77, 4.25, -17.35, 1, 1.32);
  overhang(-4.48, 6.7, -16, -1, 1.14);
  overhang(-1.35, 15, -1.2, -1, 1.1);
  overhang(0.25, 17.5, -7.1, 1, 1.24);
  overhang(-1.77, 14, -21.5, -1, 1.13);

  // Thin emergent crowns break up the view beyond the clearing.
  for (const [x, z, h, lean] of [
    [3.7, -14, 19, -1.58],
    [-4.35, -4, 17, 1.4],
    [3.47, -24, 18, -1.42],
    [-4.65, -19, 20, 1.6],
  ]) {
    let p = new V(x, -2, z);
    for (let j = 1; j <= 8; j++) {
      const q = new V(x + (lean * j) / 8 + signed() * 0.18, (j * h) / 8, z + signed() * 0.42);
      branch(p, q, 0.254 - 0.027 * j, 0.23 - 0.027 * j);
      if (j > 3) {
        for (let k = 0; k < 2; k++) {
          const ang = j * 2.4 + Math.PI * k;
          const r = 1.28 + rng() * 0.85;
          const end = q.clone().add(new V(Math.cos(ang) * r, 1.4 + rng() * 2, Math.sin(ang) * r));
          limb(q, end, 0.071, 0.76 + rng() * 0.37, 0.58);
        }
      }
      p = q;
    }
  }

  const leading = new V(3.1, 3.43, -6.9);
  branch(new V(4.7, 2.78, -6.36), leading, 0.093, 0.062);
  limb(leading, new V(1.24, 4.36, -6.34), 0.048, 1.02, 1.04);
  limb(leading, new V(1.84, 4.84, -5.24), 0.076, 1.25, 1.23);
  limb(leading, new V(1.41, 4.2, -8.02), 0.063, 0.84, 0.91);
  // Sparse shoots sticking out beyond the main leaf clusters.
  for (const [x, y, z, side] of [
    [1.45, 4.45, -7.2, 1],
    [1.36, 4.6, -6.6, 1],
    [2.83, 4.33, -17.4, 1],
    [-3.5, 6.6, -16, -1],
  ]) {
    const source = new V(x + side * 1.55, y - 0.52, z + 0.1);
    for (let i = 0; i < 8; i++) {
      const shoot = new V(x + signed() * 0.73, y + signed() * 1.15, z + signed() * 0.82);
      branch(source, shoot, 0.028, 0.008);
      for (let j = 0; j < 4; j++) {
        const bud = shoot.clone().add(new V(-side * rng() * 0.48, signed() * 0.42, signed() * 0.29));
        branch(shoot, bud, 0.012, 0.004);
        if (rng() < 0.82) crown(bud, 0.26 + rng() * 0.29, 0.96);
      }
    }
  }
  const wood = new T.BufferGeometry();
  wood.setAttribute('position', new T.BufferAttribute(bark.subarray(0, vertex * 3), 3));
  wood.setAttribute('normal', new T.BufferAttribute(normals.subarray(0, vertex * 3), 3));
  wood.setIndex(new T.BufferAttribute(indices.subarray(0, vertex * 3), 1));
  const trunks = new T.Mesh(
    wood,
    new T.ShaderMaterial({
      vertexShader: `
      varying vec3 N, P;
      varying float depth;
      void main() {
        vec4 v = modelViewMatrix*vec4(position,1.);
        depth = -v.z;
        N = normal;
        P = position;
        gl_Position = projectionMatrix*v;
      }`,
      fragmentShader:
        distanceGLSL +
        `
      varying vec3 N, P;
      void main() {
        vec3 n = normalize(N);
        float bounce = .5+.5*dot(n,normalize(vec3(-P.x,2.,1.)));
        float rim = pow(max(0.,dot(n,vec3(0.,.84,-.54))),5.);
        float grain = sin(P.x*146.+sin(P.y*3.)+P.z*157.);
        vec3 wood = vec3(.004,.017,.024)+vec3(.03,.074,.085)*bounce
                    + vec3(.21,.22,.16)*rim;
        gl_FragColor = vec4(wood*(.88+.06*grain),atmosphere());
      }`,
    }),
  );
  const leaves = new T.InstancedBufferGeometry();
  const quad = new T.PlaneGeometry(1, 1);
  leaves.index = quad.index;
  leaves.setAttribute('position', quad.attributes.position);
  leaves.setAttribute('uv', quad.attributes.uv);
  leaves.setAttribute('spray', new T.InstancedBufferAttribute(spray.subarray(0, instance * 4), 4));
  leaves.setAttribute('tint', new T.InstancedBufferAttribute(tint.subarray(0, instance * 4), 4));
  leaves.instanceCount = instance;
  // The vertex shader positions the quads. Include their extent and wind sway
  // when culling whole repetitions in the sun and viewing cameras.
  leaves.boundingSphere = bounds.getBoundingSphere(new T.Sphere());
  leaves.boundingSphere.radius += padding + 0.05;
  const canopy = new T.Mesh(
    leaves,
    new T.ShaderMaterial({
      uniforms: { map: { value: leafMap() }, wind },
      vertexShader: `
      attribute vec4 spray,tint;
      uniform float wind;
      varying float depth, sunlit, hue;
      varying vec2 leaf;
      void main() {
        leaf = (uv + vec2(mod(tint.y,2.),floor(tint.y*.5)))*.5;
        vec3 p = spray.xyz;
        p.x += .034*sin(2.*wind+p.z*1.4+p.y);
        p.y += .018*sin(3.*wind+p.x+tint.x);
        vec4 v = modelViewMatrix*vec4(p,1.);
        float a = tint.x;
        vec2 q = mat2(cos(a),sin(a),-sin(a),cos(a))*position.xy;
        v.xyz += vec3(q.x,q.y*(.56+.44*tint.w),q.y*(tint.w-.5))*spray.w;
        gl_Position = projectionMatrix*v;
        depth = -v.z;
        sunlit = tint.z;
        hue = tint.w;
      }`,
      fragmentShader:
        distanceGLSL +
        `
      uniform sampler2D map;
      varying vec2 leaf;
      varying float sunlit, hue;
      void main() {
        vec4 c = texture2D(map,leaf);
        if(c.a<.42) discard;
        float l = sunlit*c.r;
        vec3 col = vec3(.002,.011,.01)+vec3(.006,.062,.034)*min(1.,l*2.);
        col += mix(vec3(.21,.36,.03),vec3(.48,.47,.045),hue)*smoothstep(.19,1.21,l);
        gl_FragColor = vec4(col,atmosphere());
      }`,
    }),
  );
  // Share the same geometry across the seam, wrapping once it is behind the camera.
  for (let i = 0; i < 4; i++) {
    const grove = new T.Group();
    grove.add(trunks.clone(), canopy.clone());
    group.add(grove);
  }
  return {
    group,
    update(distance: number, angle: number) {
      wind.value = angle;
      group.children.forEach((grove, i) => {
        grove.position.z = distance + (1 - i) * travel;
        if (grove.position.z > travel + 12) grove.position.z -= 4 * travel;
      });
    },
  };
}
