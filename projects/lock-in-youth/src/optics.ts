// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { clock, emitter, solid } from './materials';
import { balls, cards, rods, v } from './model';

// A lens and its soft halo always share one pivot. Offset only the
// clip-space depth of the flare, keeping the optical axis fixed even with lens shift.
function aperture() {
  return new T.ShaderMaterial({
    name: 'Roof optics',
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    uniforms: { t: clock },
    vertexShader: `
      uniform float t;
      varying vec2 plane;
      varying float power;
      void main() {
        vec4 point = modelViewMatrix * instanceMatrix[3];
        vec4 clip = projectionMatrix * point;
        float z = max(.15, -point.z);
        float radius = length(instanceMatrix[0].xyz);
        vec4 front = projectionMatrix * vec4(0.,0.,point.z+min(.115,.2*z),1.);
        plane = position.xy * 2.;
        clip.xy += radius * plane * vec2(projectionMatrix[0].x,projectionMatrix[1].y);
        clip.z = clip.w * front.z / front.w;
        power = smoothstep(.02,.35, -point.z) * (1. - .39 * smoothstep(19.,62.,z));
        float phase=dot(instanceMatrix[3].xyz,vec3(1.81,3.7,2.13));
        power *= .96+.043*sin(1.13*t+phase)+.021*cos(1.83*t-phase);
        gl_Position = clip;
      }`,
    fragmentShader: `
      varying vec2 plane;
      varying float power;
      void main(){
        float r=length(plane);
        float cut=1.-smoothstep(.48,1.,r);
        float core=1.56*exp(-r*r*165.);
        float halo=.243*exp(-r*r*39.)+.052*exp(-r*r*8.7);
        vec3 c=core*vec3(1.,.853,.644)+halo*vec3(1.,.692,.411);
        gl_FragColor=vec4(c*power*cut,1.);
        #include <colorspace_fragment>
      }`,
  });
}

export function exteriorLights() {
  const ghosts = cards(aperture());
  const housing = rods(solid(0x423c39, 0.38, 0.46), 24);
  const rim = rods(solid(0xa09282, 0.31, 0.79), 24);
  const opal = emitter('Roof opal lens', 0xffe3bc, 3.75);
  const lenses = balls(opal);

  function roof(x: number, z: number, side = false) {
    const lens = v(x, 11.168, z);
    const axis = side ? v(-0.265, 0.964, 0) : v(0, 0.964, 0.265);
    const along = (d: number) => lens.clone().addScaledVector(axis, d);
    housing.rod(along(0.013), along(0.091), 0.063);
    housing.rod(along(0.09), along(0.104), 0.045);
    rim.rod(along(0.007), along(0.019), 0.066);
    rim.rod(along(0.065), along(0.071), 0.064);
    lenses.put(lens.x, lens.y, lens.z, 0.044);
    ghosts.put(lens.x, lens.y, lens.z, 0.88);
  }

  return {
    roof,
    street(x: number, y: number, z: number) {
      ghosts.put(x, y, z, 0.55);
    },
    finish(parent: T.Group) {
      for (const batch of [housing, rim, lenses]) batch.finish(parent);
      const glare = ghosts.finish(parent);
      glare.userData.omit = true;
      glare.frustumCulled = false;
      return (night: boolean) => {
        glare.visible = night;
        opal.emissiveIntensity = night ? 3.75 : 0.48;
      };
    },
  };
}
