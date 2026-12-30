// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// A pumice stone, and on it a night-light in the shape of a lighthouse.
import * as T from 'three';
import {bed, rock} from './bath';
import {noiseGlsl} from './glsl';
import {Kit, finish, lathe, tube} from './kit';
import {fbm, noise, smooth} from './place';
import {egg, melt, solid, type V} from './mesh';
import {soak, type Sea} from './sea';

const free = -Infinity, TAU = Math.PI * 2;
/** Where its lamp is. */
export const lampAt = new T.Vector3(rock.x + .4, 23.4, rock.z - .3);
const stone = (p: V) => {
  let d = egg(p, [0, -1.2, 0], [9.9, 6.4, 9.6]);
  d = melt(d, egg(p, [7.4, -1.6, -6.2], [6.0, 4.4, 5.6]), 1.2);
  d = melt(d, egg(p, [-8.6, -1.4, 5.4], [4.0, 3.1, 3.8]), .9);
  d = Math.max(d, p[1] - 4.9 - .3 * noise(p[0] * .3, p[2] * .3));
  return d - 1.5 * (fbm(p[0] * .24 + 3, p[2] * .24 + p[1] * .3, 4) - .5) - .5 * (noise(p[0] * 1.1 + p[1], p[2] * 1.1 - p[1]) - .5);
};

export interface Lighthouse { group: T.Group; beam: T.SpotLight; clear: T.Object3D[]; turn(time: number, dt: number, awake: number): void }
export function buildLighthouse(sea: Sea, phone: boolean): Lighthouse {
  const group = new T.Group(), kit = new Kit();
  const pumice = soak(sea, new T.MeshStandardMaterial({vertexColors: true, roughness: .95}), {scale: .62, bump: .60, speck: .62, cloud: .16});
  const g = solid(stone, [-15, -8, -14.5], [31, 16, 26], phone ? .8 : .5, p => new T.Color(0x9a8d7d).multiplyScalar(.62 + .55 * noise(p[0] * .9, p[2] * .9 + p[1]) - .16 * smooth(1.2, 0, Math.abs(p[1]))));
  kit.add(pumice, g, {x: rock.x, z: rock.z}, 0xffffff, free);
  void bed;

  // Porcelain in white and red, with a stair of windows. Each ring is a part of its own.
  const y0 = 4.4, glaze = finish(new T.MeshPhysicalMaterial({vertexColors: true, roughness: .22, clearcoat: .7}), {scale: .8, cloud: .05}), metal = finish(new T.MeshStandardMaterial({vertexColors: true, metalness: .9, roughness: .35}), {scale: 1, cloud: .15});
  const put = {x: lampAt.x, z: lampAt.z}, wide = (h: number) => 3.35 - 1.25 * (h / 16) ** .8;
  kit.add(glaze, lathe([[0, 0], [4.3, 0], [4.4, .3], [4.3, .9], [3.6, 1.1], [3.4, 1.3]], 56), {...put, y: y0 - .3}, 0xd9d6cb, y0);
  for (let i = 0; i < 5; i++) {
    const a = .8 + i * 3.1, b = a + 3.1, ring = Array.from({length: 7}, (_, k) => { const h = a + (b - a) * k / 6; return [wide(h) + .06 * Math.sin(Math.PI * k / 6), h] as const; });
    kit.add(glaze, lathe(ring, 56), {...put, y: y0}, i % 2 ? 0xe6e2d6 : 0xb32c22, free);
  }
  const door = new T.MeshStandardMaterial({color: 0xffd9a0, emissive: 0xffa040, emissiveIntensity: 3.6});
  for (const [h, a] of [[2.0, 2.4], [6.2, 2.75], [10.4, 2.2], [13.6, 2.6]] as const) {
    const r = wide(h) + .06, tall = h < 3 ? 1.9 : 1.05;
    kit.add(door, new T.CylinderGeometry(r, r, tall, 6, 1, true, -.16, .32), {...put, y: y0 + h, ry: a}, 0xffffff, free);
    kit.add(glaze, new T.TorusGeometry(.42, .10, 6, 16, Math.PI), {x: put.x + Math.sin(a) * r, y: y0 + h + tall / 2 - .1, z: put.z + Math.cos(a) * r, ry: a}, 0xe6e2d6, free);
  }
  // Gallery, lantern and cap.
  const top = y0 + 16.3;
  kit.add(glaze, lathe([[2.05, -.2], [3.1, .1], [3.15, .35], [2.0, .4]], 56), {...put, y: top}, 0x2a2f33, free);
  for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; kit.add(metal, new T.CylinderGeometry(.045, .045, 1.15, 6), {x: put.x + Math.cos(a) * 2.95, y: top + .9, z: put.z + Math.sin(a) * 2.95}, 0x2a2f33, free); }
  for (const h of [.9, 1.45]) kit.add(metal, new T.TorusGeometry(2.95, .05, 6, 48).rotateX(Math.PI / 2), {...put, y: top + h}, 0x2a2f33, free);
  for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; kit.add(metal, new T.CylinderGeometry(.07, .07, 2.7, 6), {x: put.x + Math.cos(a) * 1.7, y: top + 1.75, z: put.z + Math.sin(a) * 1.7}, 0x2a2f33, free); }
  kit.add(glaze, lathe([[2.25, 0], [2.3, .2], [1.7, 1.0], [.8, 1.8], [.3, 2.2], [.28, 2.6], [.42, 2.9], [.2, 3.25], [0, 3.3]], 48), {...put, y: top + 3.05}, 0xb32c22, free);
  // A pebble stair up from the water.
  kit.add(metal, tube([[lampAt.x - 3.9, y0 + .9, lampAt.z + 3.2], [lampAt.x - 6.4, 3.0, lampAt.z + 5.4], [lampAt.x - 8.8, .8, lampAt.z + 7.2]], .06, 12, 6), {}, 0x6a5a40, free);
  kit.build(group);

  const glass = new T.MeshStandardMaterial({color: 0xffe6b8, emissive: 0xffb84e, emissiveIntensity: 7}), lantern = new T.Mesh(new T.SphereGeometry(1.15, 24, 16), glass);
  lantern.position.copy(lampAt); lantern.position.y = top + 1.75; group.add(lantern);
  // Two beams that go round once there is somebody to be led home.
  const long = 150, cone = new T.CylinderGeometry(9.5, .9, long, 40, 24, true).translate(0, long / 2, 0).rotateZ(-Math.PI / 2), strength = {value: 0}, clock = {value: 0};
  const ray = new T.ShaderMaterial({
    transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: {strength, clock},
    vertexShader: `varying vec3 w,n;varying float far;void main(){far=position.x/${long}.;vec4 q=modelMatrix*vec4(position,1.);w=q.xyz;n=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*q;}`,
    fragmentShader: noiseGlsl + /* glsl */`uniform float strength,clock;varying vec3 w,n;varying float far;
      void main(){float e=abs(dot(normalize(cameraPosition-w),normalize(n)));float mist=noise3(w*.09+vec3(clock*.2,0.,0.))*.6+noise3(w*.3)*.4;
        float a=pow(e,2.2)*pow(1.-far,1.6)*(.35+.9*mist)*strength;gl_FragColor=vec4(vec3(1.,.70,.36)*a*.85,1.);}`,
  });
  const arms = new T.Group(); arms.position.copy(lantern.position); arms.rotation.order = 'YZX';
  for (const a of [0, Math.PI]) { const one = new T.Mesh(cone, ray); one.rotation.set(0, a, -.035); one.renderOrder = 6; arms.add(one); }
  arms.visible = false; group.add(arms);
  const beam = new T.SpotLight(0xffc27a, 0, 260, .20, 1, .55); beam.position.copy(lantern.position); group.add(beam, beam.target);
  let power = 0;
  return {
    group, beam, clear: [arms],
    turn(time, dt, awake) {
      power = awake < 0 ? Math.max(0, power - dt) : Math.min(1, power + dt * .55);
      strength.value = power; clock.value = time; arms.visible = power > .01;
      const a = time * .62; arms.rotation.y = -a;
      beam.intensity = power * 46; beam.target.position.set(lampAt.x + Math.cos(a) * 80, 0, lampAt.z + Math.sin(a) * 80);
      glass.emissiveIntensity = 7 + 9 * power + .5 * Math.sin(time * 1.1);
    },
  };
}
