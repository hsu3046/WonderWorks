// SPDX-License-Identifier: GPL-3.0-only
import * as T from 'three';

// Shared by the ground, river, track effects and plant placement.
export const surface = -0.036;
export const channel = (z: number) => -29 + 6.1 * Math.sin(0.081 * z + 0.85) + 4.9 * Math.sin(0.138 * z - 0.2);
export const halfWidth = (z: number) =>
  3.85 +
  1.25 * Math.sin(z * 0.176) +
  0.61 * Math.cos(0.41 * z) +
  0.115 * Math.sin(z * 1.53) +
  0.046 * Math.cos(z * 3.24 + 1.5);
export const bank = (x: number, z: number) => Math.abs(x - channel(z)) - halfWidth(z);
// The wet line and the planted feet use the same profile, in metres.
// A damp lip meets the water at exactly edge = 0.
export function bankHeight(edge: number) {
  if (edge >= 0) return surface + 0.028 * T.MathUtils.smoothstep(edge, 0, 0.43);
  return surface - 0.32 * T.MathUtils.smoothstep(-edge, 0, 2.05);
}
export const fordDepth = (x: number, z: number) => Math.max(0, -0.008 - bankHeight(bank(x, z)));
export const meadow = (x: number, z: number) =>
  0.42 +
  0.24 * Math.cos(x * 0.34 + 1.39 * Math.sin(z * 0.23)) +
  0.18 * Math.sin(0.53 * z - 0.28 * x) +
  0.088 * Math.sin(x * 0.91 + z * 0.317) +
  0.043 * Math.sin(2.3 * z + 0.72 * x);

// One instanced draw for all live spray. Foot impacts and lifted toes use
// separate rings of droplets. Drinking never spawns a burst.
const footSlots = 12;
// Reserve two contacts so a passing herd can't erase a drinking ripple.
export const waveSlots = footSlots + 2;
const drops = 76;
function spray(scene: T.Scene) {
  const g = new T.PlaneGeometry(1, 1);
  const origins = new T.InstancedBufferAttribute(new Float32Array(footSlots * drops * 4), 4);
  const launches = new T.InstancedBufferAttribute(new Float32Array(footSlots * drops * 4), 4);
  g.setAttribute('origin', origins);
  g.setAttribute('launch', launches);
  const clock = { value: 0 };
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { clock },
    vertexShader: `
      uniform float clock;
      attribute vec4 origin, launch;
      varying vec2 disc;
      varying float amount;
      void main(){
        float t=clock-origin.w;
        float h=t*(launch.y-4.905*t);
        if(t<0. || h<0. || launch.w<=0.) {gl_Position=vec4(2.,2.,2.,1.);return;}
        vec3 p=origin.xyz + vec3(t*launch.x,h,t*launch.z);
        vec4 eye=modelViewMatrix*vec4(p,1.);
        vec2 v=mat3(viewMatrix)[0].xy*launch.x+mat3(viewMatrix)[1].xy*(launch.y-9.81*t)+mat3(viewMatrix)[2].xy*launch.z;
        vec2 axis=v/max(length(v),.001);
        float size=launch.w*(1.-smoothstep(.08,.62,t)*.52);
        eye.xy+=size*(vec2(axis.y,-axis.x)*position.x + axis*position.y*(1.12+min(2.5,length(v)*.64)));
        disc=2.*position.xy;
        amount=(.47+.31*smoothstep(.022,.063,launch.w))*smoothstep(0.,.014,h);
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader: `
      varying vec2 disc;
      varying float amount;
      void main(){
        float d=dot(disc,disc);
        float rim=1.-smoothstep(.24,1.,d);
        vec3 tint=mix(vec3(.23,.47,.47),vec3(1.9,2.,2.1),smoothstep(-.63,.74,disc.y-.6*disc.x));
        gl_FragColor=vec4(tint,amount*rim);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new T.InstancedMesh(g, material, footSlots * drops);
  mesh.name = 'Foot spray';
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  mesh.visible = false;
  scene.add(mesh);
  let next = 0,
    until = -1;
  return {
    burst(x: number, z: number, time: number, weight: number, entering: boolean, yaw: number) {
      const size = Math.sqrt(weight) * (entering ? 1 : 0.56);
      const reach = 0.12 + 0.26 * size;
      for (let i = 0; i < drops; i++) {
        const a =
          yaw + (entering ? (6.283 * i) / drops : 3.14 + 2.9 * (Math.random() - 0.5)) + 0.28 * Math.random();
        const dx = Math.sin(a),
          dz = Math.cos(a),
          r = reach * (0.5 + 0.65 * Math.random());
        // Low sprays close to the foot break up the base of the taller jets.
        const jet = i % 3 === 0;
        const lift = (0.65 + size * 2.65) * (jet ? 0.69 + 0.62 * Math.random() : 0.28 + 0.55 * Math.random());
        const speed = (0.44 + size * 1.68) * (0.38 + Math.random() * 0.82);
        const ox = x + r * dx,
          oz = z + r * dz,
          k = next * drops + i;
        origins.setXYZW(k, ox, surface + 0.004, oz, time + Math.random() * 0.076);
        const width =
          (0.012 + 0.037 * size) * (jet ? 0.29 + 0.75 * Math.random() : 0.52 + 0.99 * Math.random());
        launches.setXYZW(k, dx * speed, lift, dz * speed, bank(ox, oz) < 0 ? width : 0);
      }
      next = (next + 1) % footSlots;
      origins.needsUpdate = launches.needsUpdate = true;
      until = time + 1.2;
    },
    update(time: number) {
      mesh.visible = time < until;
      clock.value = time;
    },
  };
}

export function splashes(scene?: T.Scene) {
  const events = new Float32Array(4 * waveSlots);
  const directions = new Float32Array(2 * waveSlots);
  const droplets = scene && spray(scene);
  let nextSip = 0;
  let next = 0;
  const eye = new T.Vector3();
  function emit(x: number, z: number, time: number, strength: number, yaw: number) {
    if (bank(x, z) > -0.055) return false;
    const slot = strength < 0 ? footSlots + nextSip : next;
    events.set([x, z, time, strength], slot * 4);
    directions[slot * 2] = Math.sin(yaw);
    directions[slot * 2 + 1] = Math.cos(yaw);
    if (strength < 0) nextSip = 1 - nextSip;
    else next = (next + 1) % footSlots;
    return true;
  }
  return {
    events,
    directions,
    step(x: number, z: number, time: number, weight: number, entering: boolean, yaw: number) {
      if (scene && (x - eye.x) ** 2 + (z - eye.z) ** 2 > 35 ** 2) return false;
      if (!emit(x, z, time, Math.sqrt(weight) * (entering ? 1 : 0.48), yaw)) return false;
      droplets?.burst(x, z, time, weight, entering, yaw);
      return true;
    },
    sip(x: number, z: number, time: number, weight: number, yaw = 0) {
      emit(x, z, time, -Math.sqrt(weight), yaw);
    },
    update(time: number, camera: T.Camera) {
      eye.copy(camera.position);
      droplets?.update(time);
    },
  };
}
