// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { box, material, mesh, oval, random, smooth } from '../shared/studio';
import { batch, finish } from './surfaces';

// Each drain has a different height as the carriage pitches. Use the same outlets for
// the accelerating drops and the low ballistic spray that breaks above the flood.
function runoff(hall: T.Group, train: T.Group) {
  const rng = random(49),
    count = 8700;
  const particles = new T.BufferGeometry();
  const seeds = new Float32Array(count * 3);
  for (let i = 0; i < seeds.length; i++) seeds[i] = rng();
  particles.setAttribute('position', new T.BufferAttribute(seeds, 3));
  const drops = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    uniforms: { time: { value: 0 }, flow: { value: 0 }, body: { value: train.matrix } },
    vertexShader: `
    uniform mat4 body;
    uniform float time,flow;
    varying float intensity;
    void main(){
      float index=floor(position.x*4.);
      vec3 top=(body*vec4(-.99,-1.12,-5.1+index*3.4,1.)).xyz;
      float seed=fract(position.x*4.);
      float angle=position.y*6.283;
      float age=fract(time*sqrt(4.9/4.6)+position.z);
      vec2 spread=vec2(cos(angle),sin(angle));
      vec3 p=top;
      float spray=step(.73,seed);
      if(spray>.5){
        p.y=-.055+age*(1.-age)*(.28+fract(seed*38.)*.64);
        p.xz+=spread*(.09+age*(.17+fract(seed*25.)*.48));
      }else{
        p.y-=(top.y+.055)*age*age;
        p.xz+=spread*seed*(.16+.25*age*age);
        p.z+=.05*sin(time*2.+index+age*3.);
      }
      vec4 eye=modelViewMatrix*vec4(p,1.);
      gl_Position=projectionMatrix*eye;
      gl_PointSize=clamp((13.+fract(seed*45.)*29.)*projectionMatrix[1][1]/-eye.z,1.,9.);
      intensity=flow*(.026+.38*pow(fract(seed*93.),4.))*(.55+spray*.75+age*.55);
    }`,
    fragmentShader: `varying float intensity;
    void main(){
      vec2 p=(gl_PointCoord-.5)*vec2(4.,2.);
      gl_FragColor=vec4(.61,.84,1.,intensity*max(0.,1.-dot(p,p)));
    }`,
  });
  const spray = new T.Points(particles, drops);
  spray.frustumCulled = false;
  hall.add(spray);
  return (t: number) => {
    drops.uniforms.time!.value = t;
    drops.uniforms.flow!.value = 0.14 + 0.86 * smooth(39, 43, t);
  };
}

export function carriage(hall: T.Group, halo: T.Texture) {
  const lost = new T.Group();
  hall.add(lost);
  const body = finish('#919fa7', 89, 'steel'),
    edge = material('#777f85', 0.34, 0.53),
    rubber = material('#12171e'),
    paint = finish('#333f3b', 104, 'paint'),
    glass = material('#152125', 0.21, 0.23);
  body.roughness = 0.47;
  // Narrow vertical wash marks under the windows, baked into the steel's colour and relief.
  const c = (body.map!.image as HTMLCanvasElement).getContext('2d')!;
  const rng = random(122);
  for (let i = 0; i < 640; i++) {
    c.fillStyle = rng() < 0.5 ? '#130c0855' : '#b5aaa933';
    c.fillRect(rng() * 512, 330 + rng() * 100, rng() * 2.3, 38 + rng() * 165);
  }
  glass.emissive.set('#222d2a');
  const strip = new T.MeshBasicMaterial({ color: new T.Color(1.46, 1.66, 1.29) });
  const rear = new T.MeshBasicMaterial({ color: new T.Color(4, 0.065, 0.013) });
  mesh(lost, new RoundedBoxGeometry(2.58, 2.24, 11.95, 4, 0.215), body);
  box(lost, paint, -1.294, -0.382, 0, 0.017, 0.198, 11.69);
  for (const y of [-0.94, -0.865, -0.787, -0.705, 0.917, 0.993])
    box(lost, edge, -1.299, y, 0, 0.029, 0.026, 11.72);
  for (const z of [-4.6, -2.16, 2.16, 4.6]) {
    box(lost, rubber, 0, 1.107, z, 1.75, 0.149, 1.84);
    box(lost, edge, 0, 1.214, z, 1.57, 0.113, 1.615);
    for (let j = -5; j <= 5; j++) box(lost, rubber, -0.795, 1.22, z + j * 0.119, 0.018, 0.074, 0.054);
  }
  const frame = new RoundedBoxGeometry(0.059, 0.816, 1, 2, 0.028);
  const pane = new RoundedBoxGeometry(0.061, 0.738, 1, 2, 0.028);
  function window(z: number, w: number, lit: boolean) {
    mesh(lost, frame, rubber, -1.34, 0.284, z).scale.z = w;
    mesh(lost, pane, glass, -1.354, 0.284, z).scale.z = w - 0.075;
    box(lost, edge, -1.391, 0.086, z, 0.015, 0.022, w - 0.08);
    if (lit) {
      box(lost, strip, -1.39, 0.485, z, 0.013, 0.057, w - 0.135);
      box(lost, paint, -1.391, 0.008, z, 0.017, 0.075, w - 0.14);
      for (const offset of [-1, 1]) box(lost, edge, -1.396, 0.305, z + offset * w * 0.29, 0.015, 0.53, 0.019);
    }
  }
  for (const z of [-5.02, 0, 5.02]) {
    box(lost, rubber, -1.299, -0.116, z, 0.023, 1.882, 1.42);
    for (const side of [-1, 1]) {
      const at = z + side * 0.344;
      box(lost, body, -1.32, -0.122, at, 0.034, 1.805, 0.655);
      window(at, 0.493, false);
      box(lost, paint, -1.344, -0.382, at, 0.016, 0.196, 0.644);
    }
  }
  for (const z of [-3.383, -1.671, 1.671, 3.383]) window(z, 1.643, true);
  // Reuse the same two cylinder meshes across both bogies for instancing.
  const axle = new T.CylinderGeometry(0.098, 0.098, 2, 16);
  const wheel = new T.CylinderGeometry(1, 1, 1, 24);
  for (const side of [-1, 1]) {
    for (const y of [-0.54, -0.14]) {
      oval(lost, rear, -1.249, y, side * 5.881, 0.101, 0.079, 0.096);
      const light = new T.Sprite(
        new T.SpriteMaterial({
          map: halo,
          color: 0xff1906,
          transparent: true,
          depthWrite: false,
          blending: T.AdditiveBlending,
        }),
      );
      light.scale.setScalar(0.915);
      light.position.set(-1.41, y, side * 5.924);
      lost.add(light);
    }
    const at = side * 3.956;
    box(lost, rubber, 0, -1.267, at, 1.78, 0.39, 2.12);
    for (const offset of [-0.669, 0.669]) {
      const z = at + offset;
      mesh(lost, axle, rubber, 0, -1.499, z).rotation.z = -Math.PI / 2;
      for (const x of [-0.93, 0.93]) {
        const tyre = mesh(lost, wheel, rubber, x, -1.499, z);
        tyre.rotation.z = -Math.PI / 2;
        tyre.scale.set(0.358, 0.164, 0.358);
      }
      const hub = mesh(lost, wheel, edge, -1.0175, -1.499, z);
      hub.rotation.z = -Math.PI / 2;
      hub.scale.set(0.219, 0.031, 0.219);
      box(lost, rubber, -1.035, -1.452, z, 0.13, 0.178, 0.217);
    }
    box(lost, paint, -1.035, -1.29, at, 0.176, 0.186, 1.958);
    box(lost, rubber, 0, -1.276, side * 5.84, 0.44, 0.226, 0.767);
  }
  for (let j = -2; j <= 2; j++) {
    box(lost, paint, -0.166, -1.278, j * 1.04, 1.684, 0.452, 0.934);
    for (let i = -3; i <= 3; i++) box(lost, rubber, -1.019, -1.297, j * 1.04 + i * 0.097, 0.035, 0.27, 0.031);
  }
  batch(lost);
  const fall = runoff(hall, lost);
  const outlets = Array.from({ length: 4 }, () => new T.Vector3());
  return (t: number) => {
    lost.position.set(24, 5.72 + Math.sin(t * 0.5) * 0.119, -0.21);
    lost.rotation.set(0.111 + 0.103 * smooth(40, 45, t) + 0.01 * Math.sin(t * 0.83), 0.12, -0.047);
    lost.updateMatrix();
    fall(t);
    outlets.forEach((pos, i) => pos.set(-0.99, -1.12, -5.1 + i * 3.4).applyMatrix4(lost.matrix));
    return outlets;
  };
}
