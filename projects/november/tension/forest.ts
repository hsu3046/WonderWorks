// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import type { Version } from './vendor/versions';

// Share world-space lighting and the same defocused panorama with the dew.
export const sampleForest = `
  uniform sampler2D garden;
  uniform vec3 grade;
  uniform float saturation, moonlight;
  uniform vec3 moonDirection;
  vec3 forest(vec3 ray, float lod) {
    vec3 d=normalize(ray);
    d.yz=mat2(.98,.199,-.199,.98)*d.yz;
    d=normalize(d);
    vec2 uv=vec2(.676+atan(d.x,-d.z)/6.2831853,.5+asin(clamp(d.y,-1.,1.))/3.14159265);
    vec3 c=textureLod(garden,uv,lod).rgb;
    float lum=dot(c,vec3(.2126,.7152,.0722));
    vec3 light=(mix(vec3(lum),c,saturation)+.009)*grade;
    if(moonlight>0.){
      // A veiled moon behind the canopy. The glow stays fixed in world space.
      vec3 delta=normalize(ray)-moonDirection;
      float r2=dot(delta,delta);
      float opening=smoothstep(.008,.16,lum);
      float halo=exp(-r2*14.)*.095 + exp(-r2*95.)*.22 + exp(-r2*630.)*.47;
      light+=vec3(.46,.72,1.)*halo*(.27+.73*opening);
    }
    return light;
  }
`;

export function woodland(scene: T.Scene, map: T.Texture) {
  map.wrapS = T.RepeatWrapping;
  map.colorSpace = T.SRGBColorSpace;
  const uniforms = {
    garden: {value: map},
    grade: {value: new T.Vector3()},
    saturation: {value: 1},
    moonlight: {value: 0},
    moonDirection: {value:new T.Vector3(.32,.285,-1).normalize()},
  };
  const sky = new T.Mesh(new T.SphereGeometry(25,48,32),new T.ShaderMaterial({
    uniforms, side:T.BackSide, depthWrite:false,
    vertexShader: `varying vec3 ray;
      void main(){
        ray=position;
        gl_Position=(projectionMatrix*vec4(mat3(viewMatrix)*position,1.)).xyww;
      }`,
    fragmentShader: `varying vec3 ray;
      ${sampleForest}
      void main(){
        gl_FragColor=vec4(forest(ray,1.48),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  sky.frustumCulled = false;
  sky.renderOrder = -1;
  scene.add(sky);
  function weather(version: Version) {
    const [r,g,b,sat] = {
      dawn: [1.1,1.03,.88,.84], golden: [1.75,1.02,.42,.75],
      moonlit: [.065,.145,.32,.22], storm: [.47,.63,.76,.32],
    }[version];
    uniforms.moonlight.value = version === 'moonlit' ? 1 : 0;
    uniforms.grade.value.set(r,g,b);
    uniforms.saturation.value = sat;
  }
  return {uniforms, weather};
}
