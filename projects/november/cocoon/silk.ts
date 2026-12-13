// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { clamp, random, tex } from '../shared/studio';

function surface(v: T.Vector3, a: number, t: number, lift = 0) {
  const phi = Math.PI * clamp(t, 0.001, 0.999);
  const y = Math.cos(phi);
  const radius =
    (0.455 -
      0.022 * y +
      0.013 * Math.cos(phi * 4 + 0.8) +
      0.009 * Math.sin(5 * a + 2 * phi) +
      0.005 * Math.sin(12 * a + 9 * phi) * Math.cos(phi * 15 - a)) *
      Math.sin(phi) ** 0.83 +
    lift;
  return v.set(Math.cos(a) * radius + 0.045 * (1 - y * y), 0.835 * y, Math.sin(a) * radius);
}

// The dense undercoat lives in a mipmapped weave. Free loops, flyaway silk
// and short down above it have actual depth and catch light along the rim.
export function buildSilk() {
  const rng = random(12062026);
  const shell = new T.SphereGeometry(1, 96, 64);
  const v = new T.Vector3();
  const { position, uv } = shell.attributes;
  for (let i = 0; i < position!.count; i++) {
    surface(v, Math.PI * (1 - 2 * uv!.getX(i)), 1 - uv!.getY(i));
    position!.setXYZ(i, v.x, v.y, v.z);
  }
  shell.computeVertexNormals();
  const weave = tex(1024, 768, (c) => {
    c.fillStyle = '#808080';
    c.fillRect(0, 0, 1024, 768);
    // Broad patches of different fibre density break up the transmitted glow.
    for (let i = 0; i < 1400; i++) {
      const x = rng() * 1024,
        y = rng() * 768,
        r = 4 + 64 * rng();
      const g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, i % 2 ? '#ffffff38' : '#00000039');
      g.addColorStop(1, i % 2 ? '#ffffff00' : '#00000000');
      c.fillStyle = g;
      c.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
    for (let i = 0; i < 37000; i++) {
      const x = rng() * 1024,
        y = rng() * 768,
        a = rng() * Math.PI * 2;
      const dx = Math.cos(a) * (10 + rng() * 80),
        dy = Math.sin(a) * (10 + rng() * 66);
      c.strokeStyle = i % 2 ? '#ffffff57' : '#00000047';
      c.lineWidth = 0.45 + rng() * 0.8;
      c.beginPath();
      c.moveTo(x, y);
      c.quadraticCurveTo(x + dx * 0.45 - dy * 0.33, y + dy * 0.5 + dx * 0.33, x + dx, y + dy);
      c.stroke();
    }
  });
  weave.wrapS = T.RepeatWrapping;
  const paths: number[] = [],
    info: number[] = [],
    indices: number[] = [];
  const lowCount = 3300;
  let lowEnd = 0;
  for (let f = 0; f < 12600; f++) {
    if (f === lowCount) lowEnd = indices.length;
    const stray = f % 24 === 0,
      down = f % 3 === 0 && !stray;
    const n = stray ? 21 : down ? 2 : 7,
      height = stray ? 0.03 + rng() * 0.094 : down ? rng() * 0.044 : 0.006 + rng() * 0.037;
    const length = stray ? 0.25 + rng() * 0.5 : down ? 0.018 : 0.04 + rng() * 0.25;
    const a = rng() * Math.PI * 2,
      t = Math.acos(1 - rng() * 2) / Math.PI,
      dir = rng() * 6.28;
    const bend = (rng() - 0.5) * 3.5,
      opacity = 0.32 + rng() * 0.68;
    for (let j = 0; j <= n; j++) {
      const u = j / n,
        angle = dir + u * bend;
      const lift = height * (down ? u : Math.sin(Math.PI * u)) + 0.002;
      surface(v, a + u * length * 2.6 * Math.cos(angle), t + u * length * 0.45 * Math.sin(angle), lift);
      const id = paths.length / 3;
      paths.push(v.x + (rng() - 0.5) * 0.008, v.y + (rng() - 0.5) * 0.006, v.z);
      info.push(opacity, lift);
      if (j > 0) indices.push(id - 1, id);
    }
  }
  const fibres = new T.BufferGeometry();
  fibres.setAttribute('position', new T.Float32BufferAttribute(paths, 3));
  fibres.setAttribute('thread', new T.Float32BufferAttribute(info, 2));
  fibres.setIndex(indices);
  const far = new T.BufferGeometry();
  far.setAttribute('position', fibres.attributes.position!);
  far.setAttribute('thread', fibres.attributes.thread!);
  far.setIndex(fibres.index);
  far.setDrawRange(0, lowEnd);
  return { shell, fibres, far, weave };
}

export function silkMaterials(weave: T.Texture) {
  const uniforms = { weave: { value: weave }, heat: { value: 0 }, ambient: { value: 0 } };
  const shell = new T.ShaderMaterial({
    uniforms,
    vertexShader: `
      varying vec2 st;
      varying vec3 N, local, eye;
      void main(){
        st=uv; N=normalMatrix*normal; local=position;
        vec4 p=modelViewMatrix*vec4(position,1.);
        eye=-p.xyz;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader: `
      uniform sampler2D weave;
      uniform float heat,ambient;
      varying vec2 st;
      varying vec3 N, local, eye;
      void main(){
        vec3 n=normalize(N);
        float facing=max(0.,dot(n,normalize(eye)));
        float rim=pow(1.-facing,2.);
        float density=texture2D(weave,st).r;
        float scatter=texture2D(weave,st*vec2(2.,1.5)).r;
        float key=max(0.,dot(n,normalize(vec3(-.8,.52,.17))));
        float wrap=pow(.5+.5*dot(n,normalize(vec3(.94,.16,-.29))),3.);
        // A dark, curved form diffuses the light from the centre of the cocoon.
        vec2 p=vec2(local.x-.055+.12*sin(5.*local.y+.5),local.y+.09);
        float core=1.-smoothstep(.24,1.05,length(p*vec2(3.3,1.64))+.16*(density-.5));
        float beam=.65+.35*sin(local.y*3.+1.);
        vec3 silk=vec3(.82,.73,.62)*(.063+.54*key+.38*wrap+.24*rim);
        // A fine grazing highlight follows the lit side of the individual threads.
        silk+=vec3(.24,.19,.14)*rim*key*smoothstep(.46,.82,scatter);
        silk+=vec3(.14,.061,.014)*ambient;
        silk*=1.-.51*core;
        vec3 light=mix(vec3(1.,.71,.36),vec3(1.,.247,.018),clamp(heat,0.,1.));
        silk+=light*heat*(.56+1.12*beam+.24*rim)*(1.-.83*core);
        silk*=clamp(.1+1.34*density+.48*scatter,.22,1.9);
        gl_FragColor=vec4(silk,1.);
      }`,
  });
  const strands = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: `
      attribute vec2 thread;
      uniform float heat,ambient;
      varying vec4 tint;
      void main(){
        vec3 n=normalize(normalMatrix*(position*vec3(1.,.45,1.)));
        float edge=1.-abs(n.z);
        float highlight=max(dot(n,normalize(vec3(-.7,.6,.3))),0.);
        vec3 fiber=vec3(.89,.84,.76)*(.24+.64*highlight+.57*edge)+
          vec3(1.,.32,.064)*(heat*1.24+.18*ambient);
        tint=vec4(fiber,thread.x*(.092+.176*edge*edge+min(thread.y*1.9,.13)));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: 'varying vec4 tint; void main(){gl_FragColor=tint;}',
  });
  return { shell, strands, uniforms };
}
