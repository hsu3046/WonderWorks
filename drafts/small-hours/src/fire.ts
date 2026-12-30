// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// A fire that has burnt down: glowing logs, a few low flames, sparks, and the light they throw across the floor.
import * as T from 'three';
import {noiseGlsl, patch} from './glsl';
import {Kit, box, extrude, finish, matrix, tube, warp} from './kit';
import {WALL, hearth} from './living';
import {dice, noise} from './place';
import {follower} from './stage';

export const fireAt = new T.Vector3(hearth.x, 19, WALL - 5);
const BACK = WALL - 26;

/** Bricks by position: each face of the wall takes its own pair of axes. */
function brick(dark: boolean) {
  const m = new T.MeshStandardMaterial({vertexColors: true, roughness: .92});
  patch(m, 'brick' + dark, {}, [['common', 'varying vec3 vSpot;'], ['begin_vertex', 'vSpot=(modelMatrix*vec4(transformed,1.)).xyz;']], [
    ['common', noiseGlsl + 'varying vec3 vSpot;'],
    ['color_fragment', /* glsl */`
      vec3 face=abs(normalize(cross(dFdx(vSpot),dFdy(vSpot))));
      vec2 p=face.y>.6?vSpot.xz:face.z>.5?vSpot.xy:vSpot.zy;
      p/=vec2(9.2,3.5);float row=floor(p.y);p.x+=mod(row,2.)*.5;vec2 id=vec2(floor(p.x),row),f=fract(p);
      float r=hash21(id),n=noise2(vSpot.xy*1.7+vSpot.zz)*.6+noise2(vSpot.xy*6.+vSpot.zz*3.)*.4;
      vec2 e=min(f,1.-f)*vec2(9.2,3.5)+.16*(n-.5);float solid_=smoothstep(.12,.30,min(e.x,e.y));
      vec3 clay=mix(vec3(.30,.115,.070),vec3(.42,.20,.125),r)*(.72+.5*n);
      diffuseColor.rgb*=mix(vec3(.23,.20,.17),clay,solid_)*${dark ? '.30' : '1.'};`],
    ['normal_fragment_maps', `{vec2 s=(1.-smoothstep(.1,.45,e))*sign(f-.5)*.5;vec3 k=face.y>.6?vec3(s.x,0.,s.y):face.z>.5?vec3(s,0.):vec3(0.,s.y,s.x);
      normal=normalize(normal+(viewMatrix*vec4(k+(n-.5)*.25,0.)).xyz);}`],
  ]);
  return m;
}
const flicker = {value: 0};

export interface Fire { group: T.Group; light: T.SpotLight; aim: T.Vector3; burn: (time: number) => number }
export function buildFire(shadowSize: number): Fire {
  const group = new T.Group(), kit = new Kit(), random = dice(15), free = -Infinity;
  // The chimney breast with its arch.
  // (The arch is part of the outline: a hole that touches the outline would be filled in.)
  const breast = new T.Shape(), m = hearth.mouth, spring = hearth.arch - 13;
  breast.moveTo(-hearth.hw, 0); breast.lineTo(-m, 0); breast.lineTo(-m, spring);
  breast.bezierCurveTo(-m, spring + 9, -m * .55, hearth.arch, 0, hearth.arch); breast.bezierCurveTo(m * .55, hearth.arch, m, spring + 9, m, spring);
  breast.lineTo(m, 0); breast.lineTo(hearth.hw, 0); breast.lineTo(hearth.hw, 118); breast.lineTo(-hearth.hw, 118); breast.closePath();
  kit.add(brick(false), extrude(breast, 10, .3, 2, 24), {x: hearth.x, z: WALL - 4}, 0xffffff, 0);
  const soot = brick(true);
  kit.add(soot, new T.PlaneGeometry(m * 2 + 2, 60), {x: hearth.x, y: 28, z: BACK}, 0xffffff, free);
  for (const s of [-1, 1]) kit.add(soot, new T.PlaneGeometry(26, 60), {x: hearth.x + s * m, y: 28, z: WALL - 13, ry: -s * Math.PI / 2}, 0xffffff, free);
  kit.add(soot, new T.PlaneGeometry(m * 2, 26), {x: hearth.x, y: hearth.top, z: WALL - 13, rx: -Math.PI / 2}, 0x9a9088, free);
  // A stone slab in front of it.
  const stone = finish(new T.MeshStandardMaterial({vertexColors: true, roughness: .8}), {scale: .5, bump: .10, speck: .16, cloud: .16, rough: .15});
  for (let i = 0; i < 3; i++) kit.add(stone, box(hearth.hw * 2 / 3 - .25, hearth.top, hearth.hd * 2 + 6, .55, 4), {x: hearth.x + (i - 1) * hearth.hw * 2 / 3, y: hearth.top / 2, z: hearth.z - 3}, [0x7a746a, 0x868076, 0x716b63][i]!, 0);
  const beam = finish(new T.MeshStandardMaterial({vertexColors: true, roughness: .6}), {scale: .3, cloud: .2, bump: .1});
  kit.add(beam, box(hearth.hw * 2 + 12, 7, 20, .8), {x: hearth.x, y: 80, z: WALL + 6}, 0x5a3519, free);
  // Fire irons, and a grate that holds the logs.
  const iron = finish(new T.MeshStandardMaterial({vertexColors: true, metalness: .75, roughness: .55}), {scale: .8, cloud: .2, rough: .2, bump: .03}), o = {x: -72, z: -70};
  kit.add(iron, new T.CylinderGeometry(5, 5.4, 1, 40), {...o, y: .5}, 0x2a2624, 0);
  kit.add(iron, new T.CylinderGeometry(.5, .5, 34, 10), {...o, y: 17}, 0x2a2624, 0);
  for (let i = 0; i < 3; i++) { const a = i * 2.1; kit.add(iron, tube([[o.x + Math.cos(a) * 1.6, 30, o.z + Math.sin(a) * 1.6], [o.x + Math.cos(a) * 3, 16, o.z + Math.sin(a) * 3], [o.x + Math.cos(a) * 3.2, 2.4, o.z + Math.sin(a) * 3.2]], .34, 14, 7), {}, 0x35302c, 0); }
  for (let i = -3; i <= 3; i++) kit.add(iron, tube([[hearth.x + i * 5.4, hearth.top + 7, WALL - 4], [hearth.x + i * 5.4, hearth.top + 2.6, WALL - 6], [hearth.x + i * 5.4, hearth.top + 2.4, WALL - 20]], .42, 10, 7), {}, 0x241f1c, free);
  kit.build(group, false);

  // Logs: bark outside, and embers wherever it has cracked.
  const logs = new Kit(), ember = new T.MeshStandardMaterial({vertexColors: true, roughness: 1, emissive: 0xffffff});
  patch(ember, 'ember', {time: flicker}, [['common', 'varying vec3 vSpot;'], ['begin_vertex', 'vSpot=(modelMatrix*vec4(transformed,1.)).xyz;']], [
    ['common', noiseGlsl + 'varying vec3 vSpot;uniform float time;'],
    ['=emissivemap_fragment', /* glsl */`
      vec3 q=vSpot*vec3(.42,.9,.9);float n=noise3(q)*.6+noise3(q*2.7)*.4;
      float crack=1.-smoothstep(.0,.10,abs(n-.5));
      float hot=smoothstep(.38,.72,noise3(vSpot*.16+vec3(0.,time*.10,time*.07)))*(.75+.35*sin(time*2.1+vSpot.x));
      float low=1.-smoothstep(${(hearth.top + 1).toFixed(1)},${(hearth.top + 9).toFixed(1)},vSpot.y);
      vec3 heat=mix(vec3(1.,.10,.012),vec3(1.,.44,.10),crack*hot);
      totalEmissiveRadiance=heat*(crack*(.6+5.*hot)+low*(.8+3.6*hot)*smoothstep(.35,.62,n));
      diffuseColor.rgb*=.35+.5*n;`],
  ]);
  const log = (length: number, r: number, seed: number) => {
    const g = new T.CylinderGeometry(r, r * .94, length, 22, 14).rotateZ(Math.PI / 2), p = g.getAttribute('position');
    for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getY(i)), k = 1 + .16 * (noise(a * 3 + seed, p.getX(i) * .5) - .5) + .08 * Math.sin(a * 9 + seed); p.setY(i, p.getY(i) * k); p.setZ(i, p.getZ(i) * k); }
    g.computeVertexNormals();
    return g;
  };
  for (const [x, y, z, ry, rz, l, r] of [[-3, 5.4, -14, .10, .02, 37, 3.0], [3, 5.2, -8.5, -.14, -.03, 33, 2.6], [-1, 10.0, -11.5, .34, .10, 30, 2.5], [6, 13.2, -12, -.55, -.16, 21, 1.9]] as const) logs.add(ember, log(l, r, random() * 9), {x: hearth.x + x, y: hearth.top + y, z: WALL + z, ry, rz}, 0x3a2a20, free);
  logs.add(ember, warp(new T.SphereGeometry(1, 40, 14, 0, 6.283, 0, 1.6).scale(21, 3.4, 8.5), 1.2, .3), {x: hearth.x, y: hearth.top - .4, z: WALL - 11.5}, 0x5a4a40, free);
  logs.build(group, false);

  // Low flames.
  const flames = new T.InstancedMesh(new T.PlaneGeometry(1, 1, 1, 1).translate(0, .5, 0), new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, uniforms: {time: flicker},
    vertexShader: 'varying vec2 v;varying float s;void main(){v=uv;s=instanceMatrix[3].x;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',
    fragmentShader: noiseGlsl + /* glsl */`varying vec2 v;varying float s;uniform float time;
      void main(){vec2 p=vec2((v.x-.5)*2.,v.y);float t=time*1.15+s;
        p.x+=(noise2(vec2(p.y*2.4-t*1.9,s*3.))-.5)*1.1*p.y+(noise2(vec2(p.y*6.-t*3.6,s))-.5)*.45*p.y;
        float tall=.52+.46*noise2(vec2(t*.9,s*7.));float body=1.-smoothstep(.0,1.,abs(p.x)/(.62*pow(max(0.,1.-p.y/tall),.75)+.001));
        float f=body*smoothstep(0.,.10,p.y)*(1.-smoothstep(tall*.4,tall,p.y))*(.65+.6*noise2(vec2(p.x*3.,p.y*3.4-t*3.)));
        vec3 c=mix(vec3(1.,.20,.025),vec3(1.,.62,.20),smoothstep(.12,.75,f));gl_FragColor=vec4(c*f*5.2,1.);}`,
  }), 9);
  for (let i = 0; i < 9; i++) flames.setMatrixAt(i, matrix({x: hearth.x - 16 + i * 4 + random() * 2, y: hearth.top + 4 + random() * 5, z: WALL - 13 + random() * 5, ry: (random() - .5) * .7, s: [6 + random() * 4, 10 + 8 * random(), 1]}));
  flames.frustumCulled = false;
  group.add(flames);

  const light = new T.SpotLight(0xffa160, 3200, 0, 1.34, .5, 1.55);
  light.position.copy(fireAt); light.target.position.set(4, 0, 20);
  light.castShadow = true;
  light.shadow.mapSize.set(shadowSize, shadowSize);
  light.shadow.bias = -.0006; light.shadow.normalBias = .05; light.shadow.radius = 4;
  const glow = new T.PointLight(0xff7428, 420, 60, 1.6);
  glow.position.set(hearth.x, 15, WALL - 6);
  group.add(light, light.target, glow);
  const aim = follower(light, 62, 400, 90);
  return {group, light, aim, burn(time) {
    flicker.value = time;
    const beat = .84 + .20 * noise(time * 2.3, 1) + .16 * noise(time * 6.1, 5) - .05;
    light.intensity = 3200 * beat; glow.intensity = 420 * beat;
    // The brightest flame wanders, and every shadow in the room with it.
    light.position.set(fireAt.x + 3.2 * (noise(time * .9, 11) - .5), fireAt.y + 2 * (noise(time * 1.3, 17) - .5), fireAt.z);
    return beat;
  }};
}
