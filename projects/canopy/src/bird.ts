// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { flight, focal, phase } from './flight';

export function bird() {
  const root = new T.Group();
  const body = new T.Group();
  root.add(body);
  body.scale.setScalar(0.86);
  const down = new T.ShaderMaterial({
    vertexShader: `
      varying vec3 n;
      void main(){
        vec4 v=modelViewMatrix*vec4(position,1.);
        n=normalMatrix*normal;
        gl_Position=projectionMatrix*v;
      }`,
    fragmentShader: `
      varying vec3 n;
      void main(){
        float rim = pow(1.-abs(normalize(n).z),3.);
        gl_FragColor=vec4(vec3(.012,.019,.021)+rim*vec3(.074,.069,.05),0.);
      }`,
  });
  const sphere = new T.SphereGeometry(1, 32, 18);
  function oval(x: number, y: number, z: number, w: number, h: number, d: number) {
    const part = new T.Mesh(sphere, down);
    part.scale.set(w, h, d);
    part.position.set(x, y, z);
    body.add(part);
  }
  oval(0, 0, 0, 0.22, 0.205, 0.49);
  oval(0, -0.038, -0.294, 0.176, 0.175, 0.188);
  oval(0, -0.073, -0.448, 0.052, 0.057, 0.073);
  for (const s of [-1, 1]) {
    oval(0.135 * s, -0.08, 0.21, 0.069, 0.095, 0.24);
  }

  // A single articulated mesh of curved, overlapping vanes. Local +Z is the tail.
  const points: number[] = [],
    coord: number[] = [],
    indices: number[] = [];
  function feather(
    x: number,
    z: number,
    tipX: number,
    tipZ: number,
    width: number,
    layer: number,
    id: number,
  ) {
    const start = points.length / 3;
    const length = Math.hypot(tipX - x, tipZ - z);
    for (let j = 0; j <= 16; j++) {
      const v = 1 - (1 - j / 16) ** 1.5;
      const primary = id >= 13 && id <= 22;
      const cap = Math.max(0, 1 - ((1 - v) * length) / (width * (primary ? 1.48 : 1)));
      const taper = primary ? 1 - 0.33 * v ** 3 : 1;
      const radius = width * taper * Math.sqrt(1 - cap * cap) * (0.68 + 0.32 * Math.sin(v * 2.1));
      for (let k = 0; k <= 4; k++) {
        const u = k * 0.5 - 1;
        const offset = u * radius;
        points.push(
          x + (tipX - x) * v + (offset * (tipZ - z)) / length,
          layer + 0.028 * Math.sin(v * Math.PI) + (1 - cap) * (-0.017 * u * u + 0.009 * u),
          z + (tipZ - z) * v - (offset * (tipX - x)) / length + 0.043 * Math.sin(v * Math.PI),
        );
        coord.push(u, v, id);
        if (j === 0 || k === 0) continue;
        const a = start + j * 5 + k;
        indices.push(a - 6, a - 1, a, a - 6, a, a - 5);
      }
    }
  }
  for (const side of [-1, 1]) {
    // The leading edge shares the flight feathers' deformation all the way to the body.
    feather(0.08 * side, -0.14, 1.54 * side, -0.132, 0.086, -0.025, 25);

    for (let i = 0; i < 13; i++) {
      const f = i / 12;
      feather(
        side * (0.1 + 0.93 * f),
        -0.12,
        side * (0.16 + 1.03 * f),
        0.329 + 0.046 * Math.sin(f * Math.PI),
        0.084,
        0.036 - i * 0.002,
        i,
      );
    }
    // The primary feathers fan out at each wrist, with individually rounded tips.
    for (let i = 0; i < 10; i++) {
      const a = (i / 9) * 1.68;
      feather(
        side * (0.831 + (0.29 * i) / 9),
        -0.08 - (0.062 * i) / 9,
        side * (1.1 + 0.693 * Math.sin(a)),
        0.419 - 0.58 * (1 - Math.cos(a)),
        0.091 - i * 0.002,
        0.014 - i * 0.003,
        i + 13,
      );
    }
    for (let i = 0; i < 17; i++) {
      const f = i / 16;
      feather(
        side * (0.11 + 0.99 * f),
        -0.116,
        side * (0.18 + 1.22 * f),
        0.136 + 0.042 * Math.sin(f * 3.5),
        0.086,
        -0.031 - i * 0.001,
        26 + i,
      );
    }
  }
  for (let i = -5; i <= 5; i++) {
    const f = i / 5;
    feather(0.07 * f, 0.19, 0.201 * f, 0.737 - 0.054 * f * f, 0.054, 0.025 + Math.abs(f) * 0.019, 50 + i);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(points, 3));
  geometry.setAttribute('plume', new T.Float32BufferAttribute(coord, 3));
  geometry.setIndex(indices);
  const shoulder = { value: 0 },
    wrist = { value: 0 };
  const wings = new T.Mesh(
    geometry,
    new T.ShaderMaterial({
      uniforms: { shoulder, wrist },
      side: T.DoubleSide,
      vertexShader: `
      attribute vec3 plume;
      uniform float shoulder, wrist;
      varying vec3 feather;
      void main() {
        feather = plume;
        vec3 p=position;
        float x=abs(p.x);
        float s=max(0.,x-.17);
        float lift=smoothstep(.05,.96,wrist);
        // Integrate the wing tangent so the wrist bends over a span rather than
        // folding the outer feathers around a single hard hinge.
        vec2 span=vec2(0.);
        for(int i=0;i<8;i++) {
          float d=s*(float(i)+.5)/8.;
          float angle=mix(shoulder,wrist,smoothstep(.42,1.17,d));
          angle-=lift*smoothstep(.57,1.55,d)*.49;
          span+=vec2(cos(angle),sin(angle))*(s/8.);
        }
        p.x+=sign(p.x)*(span.x-s);
        p.y+=span.y-.057*s*s-.068*lift*sin(3.8*min(s,1.65));
        // Twist the lifted hand forward and keep the primaries fanned out.
        float hand=smoothstep(.78,1.7,x);
        p.z+=.055*s*shoulder+.023*hand*wrist+hand*lift*(.076-.105*p.z);
        vec4 v=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*v;
      }`,
      fragmentShader: `
      varying vec3 feather;
      void main() {
        float u=abs(feather.x), v=feather.y;
        float bar=.5+.5*sin(v*30.+u*1.4+feather.z*.51);
        float strand=.5+.5*cos(v*158.-u*11.);
        float cover=step(24.,feather.z)*(1.-step(44.,feather.z));
        float light=(.24+.75*bar+.23*strand)*(1.-.58*u)*smoothstep(.03,.63,v);
        light*=1.-.63*cover;
        vec3 color=vec3(.013,.019,.02)+light*vec3(.157,.131,.084);
        gl_FragColor=vec4(color,0.);
      }`,
    }),
  );
  body.add(wings);
  return {
    root,
    update(time: number) {
      const pose = flight(time);
      const distance = (body.scale.x * 3.6 * focal) / pose.span;
      // Screen-space path converted to a perspective flight path. Foreground trees
      // and illuminated particles naturally pass in front of the bird in the depth test.
      root.position.set(((pose.x - 0.5) * distance) / focal, ((0.5 - pose.y) * distance) / focal, -distance);
      root.rotation.z = pose.bank;
      body.rotation.x = -0.625 + (pose.y - 0.34) * 0.86;
      // Let the outer feathers follow the shoulder through each reversal.
      // Small periodic adjustments keep the wings responsive during glides.
      const trim = phase(time) * 7;
      shoulder.value = 0.12 + 0.58 * pose.stroke + 0.044 * Math.sin(trim);
      wrist.value = -0.04 + 1.04 * flight(time - 0.16).stroke + 0.086 * Math.sin(trim - 0.55);
    },
  };
}
