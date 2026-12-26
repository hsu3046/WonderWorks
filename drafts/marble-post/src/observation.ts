// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { cue } from './cues.ts';
import { tiles } from './plan.ts';
import { hits, type Tracks } from './track.ts';
import run from './run.json' with { type: 'json' };

// Only the first strike of each main handoff is useful for navigation.
// The position and normal approach speed come from the same contact patch.
function impact(a: string, b: string, title: string) {
  const i = hits.findIndex(h => h.includes(a) && h.includes(b));
  const point = run.points[i];
  if (!point) throw Error('Missing impact point ' + a + ' / ' + b);
  return { title, time: hits[i][0], speed: hits[i][3], point: new T.Vector3().fromArray(point) };
}
export const impacts = [
  impact('poppy', 'mill', '바람개비'),
  impact('poppy', 'tile0', '도미노 1'),
  ...Array.from({ length: tiles - 1 }, (_, i) => impact('tile' + i, 'tile' + (i + 1), '도미노 ' + (i + 2))),
  impact('tile' + (tiles - 1), 'tide', '파란 구슬'),
  ...Array.from({ length: 8 }, (_, i) => impact('key' + i, 'tide', '철금 건반 ' + (i + 1))),
  impact('tongue', 'tide', '나선길 입구'),
  impact('coil-rim', 'tide', '바깥 난간'),
  impact('exit-lip', 'tide', '나선길 출구'),
  impact('tide', 'pan', '저울 접시'),
  impact('pan', 'travel-base', '저울 받침'),
  impact('honey', 'bob0', '진자 1'),
  ...Array.from({ length: 3 }, (_, i) => impact('bob' + i, 'bob' + (i + 1), '진자 ' + (i + 2))),
  impact('bob3', 'jade', '초록 구슬'),
  impact('bend-rim', 'jade', '회전 난간'),
  impact('jump-lip', 'jade', '도약대 입구'),
  impact('drum', 'jade', '빨간 강철 원반'),
  impact('bowl-lip', 'jade', '깔때기 테두리'),
  impact('funnel', 'jade', '법랑 안쪽'),
  impact('jade', 'scale', '지레 접시'),
  ...Array.from({ length: 5 }, (_, i) => impact('coach', 'tag' + i, '우편 표찰 ' + (i + 1))),
  impact('coach', 'button', '우체통 단추'),
];

export function selection(t: number) {
  // A one millisecond scrubber can round to either side of an impact.
  const selected = impacts.findIndex(e => Math.abs(e.time - t) <= 0.00055);
  const after = impacts.findIndex(e => e.time > t + 0.00055);
  const before = selected >= 0 ? selected - 1 : (after < 0 ? impacts.length : after) - 1;
  const next = selected >= 0 ? selected : after < 0 ? before : after;
  return { selected, before, after, next };
}

// Dots laid down at equal intervals of physical time. Depth testing keeps a
// dot on the far side of a coffee tin or below a rail properly occluded.
export function trail(scene: T.Scene, tracks: Tracks) {
  const position: number[] = [],
    moment: number[] = [];
  const scratch = new T.Vector3();
  function path(id: string, from: number, to: number, lift = 0) {
    for (let i = 0; from + i * 0.04 < to; i++) {
      const t = from + i * 0.04;
      tracks[id].sample(t, scratch);
      position.push(scratch.x, scratch.y + lift, scratch.z);
      moment.push(t);
    }
  }
  path('poppy', 0, cue.first);
  path('tide', cue.blue, cue.gate);
  path('honey', cue.pan + 0.08, cue.strike);
  path('jade', cue.green, cue.scale + 0.085);
  path('coach', cue.scale + 0.22, cue.button, 4.24);
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(position, 3));
  geometry.setAttribute('moment', new T.Float32BufferAttribute(moment, 1));
  const uniforms = { now: { value: 0 }, pixels: { value: 1 } };
  const material = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: `
      attribute float moment;
      uniform float now,pixels;
      varying float delta;
      void main(){
        delta=moment-now;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        gl_PointSize=(delta<0.?9.:6.5)*pixels;
      }`,
    fragmentShader: `
      varying float delta;
      void main(){
        if(delta < -1.2 || delta > .48)discard;
        float r=length(gl_PointCoord-.5)*2.;
        if(r>.99)discard;
        float life=1.-smoothstep(.12,delta<0.?1.20:.48,abs(delta));
        vec3 ink=delta<0.?vec3(2.75,1.47,.35):vec3(1.9,2.4,2.7);
        vec3 tint=mix(ink,vec3(.048,.026,.018),smoothstep(.46,.71,r));
        gl_FragColor=vec4(tint,life*(1.-smoothstep(.75,1.,r)));
      }`,
  });
  const dots = new T.Points(geometry, material);
  dots.visible = false;
  dots.renderOrder = 6;
  scene.add(dots);
  return {
    toggle(on: boolean) {
      dots.visible = on;
    },
    update(t: number, density: number) {
      uniforms.now.value = t;
      uniforms.pixels.value = density;
    },
    dispose() {
      geometry.dispose();
      material.dispose();
    },
  };
}
