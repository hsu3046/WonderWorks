// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { R } from './plan.ts';
import { key } from './light.ts';
import { canvas, rand } from './kit.ts';

// Short-range sphere occlusion and an analytic ball-lens caustic. For air
// around crown glass the paraxial focal length from the centre is nR/2(n-1).
// Read the real sun shadow just ahead of each marble. No light in a shadow.
const lens = /* glsl */ `
  uniform vec3 ballCentre[4];
  uniform vec3 ballSun;
  uniform mat4 deskToShadow;
  const vec3 inkFilter[4]=vec3[4](
    vec3(1.,.36,.145), vec3(.14,.66,1.), vec3(1.,.58,.08), vec3(.2,1.,.42)
  );
`;
const contactLight = /* glsl */ `
  vec3 surfacePoint=cameraPosition-vViewPosition*mat3(viewMatrix);
  for(int j=0; j<4; ++j) {
    vec3 delta=surfacePoint-ballCentre[j];
    float d2=dot(delta,delta);
    if(d2>31.) continue;
    float gap=max(0.,sqrt(d2)-${R});
    float facing=clamp(dot(-delta,normal*mat3(viewMatrix))/sqrt(max(.0001,d2)),0.,1.);
    outgoingLight*=1.-facing*(.51*exp(-gap*5.8)+.22*exp(-gap*1.8));
    float along=-dot(delta,ballSun);
    if(along<1.)continue;
    float r2=max(0.,d2-along*along);
    if(r2>3.6)continue;
    float available=1.;
    #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
      vec4 samplePos=deskToShadow*vec4(ballCentre[j]+ballSun*${R + 0.06},1.);
      available=getShadow(directionalShadowMap[0],directionalLightShadows[0].shadowMapSize,
        1.,0.,2.,samplePos);
    #endif
    float z=along-${((1.515 * R) / (2 * 0.515)).toFixed(4)};
    float spread=.14+.23*z*z;
    float bright=exp(-r2/spread)*.16/spread;
    float border=exp(-50.*pow(abs(sqrt(r2)-.34+.13*z),2.));
    float tint=exp(-r2*.95);
    vec3 cone=mix(vec3(1.),inkFilter[j],.74)*(.11*tint+1.04*bright+.17*border/(1.+z*z));
    outgoingLight+=cone*available*sunWindow(ballCentre[j])*smoothstep(.3,.64,facing)*(1.-smoothstep(4.,5.5,along))
      *(vec3(.17)+diffuseColor.rgb*.86);
  }
  #include <opaque_fragment>
`;
// Fine abrasion in the clear coat. Keep the grain in object space even
// when an axle spins or the viewer walks around a paused mechanism.
function finishTexture() {
  const grain = canvas(768, 768, (c, w, h) => {
    const rng = rand(751),
      raster = c.createImageData(w, h);
    for (let i = 0; i < w * h; i++) {
      const n = (rng() + rng() - 1) * 39;
      raster.data.set([127 + n, 117 + n, 127 + n, 255], i * 4);
    }
    c.putImageData(raster, 0, 0);
    c.lineCap = 'round';
    for (let i = 0; i < 6200; i++) {
      const x = rng() * w,
        y = rng() * h,
        l = rng() ** 5 * 175 + 2;
      c.lineWidth = 0.32 + rng() * 0.61;
      c.strokeStyle = i % 3 ? '#e3ffe82e' : '#27322928';
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + l, y + l * (0.03 + 0.012 * rng()));
      c.stroke();
    }
    for (let i = 0; i < 580; i++) {
      const x = rng() * w,
        y = rng() * h,
        a = rng() * 6.28,
        d = 4 + rng() ** 3 * 116;
      c.strokeStyle = i % 3 ? '#5af27458' : '#ccffcf66';
      c.lineWidth = 0.38 + 0.8 * rng();
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + d * Math.cos(a), y + d * Math.sin(a));
      c.stroke();
    }
  });
  grain.colorSpace = T.NoColorSpace;
  return grain;
}
const wearVertex = /* glsl */ `
  vLocalMetal=vec2(position.x+position.z*.34,position.y+position.z*.927)/15.5;
  #include <begin_vertex>
`;
const wearFragment = /* glsl */ `
  #include <roughnessmap_fragment>
  vec2 patina=texture2D(grazes,vLocalMetal).rg;
  float oxidation=(patina.x-.498)*.27-(patina.y-.46)*.47;
  // Keep isolated scratches from turning into pinpoint mirrors.
  roughnessFactor=clamp(roughnessFactor+(patina.y-.46)*.43,.2,1.);
  diffuseColor.rgb*=1.+oxidation;
`;
export function glassLight(scene: T.Scene, actors: Record<string, T.Group>, sun: T.DirectionalLight) {
  const scratches = finishTexture();
  const positions = ['poppy', 'tide', 'honey', 'jade'].map(id => actors[id].position);
  const materials = new Set<T.MeshStandardMaterial>();
  scene.traverse(o => {
    if (o instanceof T.Mesh && o.material instanceof T.MeshStandardMaterial && !o.material.transparent)
      materials.add(o.material);
  });
  for (const material of materials) {
    const worn = !material.map && !material.emissiveMap && material.roughness < 0.65;
    material.customProgramCacheKey = () => (worn ? 'desk-worn' : 'desk');
    const indoor = material.onBeforeCompile;
    material.onBeforeCompile = (shader, renderer) => {
      indoor.call(material, shader, renderer);
      if (worn) {
        shader.uniforms.grazes = { value: scratches };
        const uv = 'varying vec2 vLocalMetal;\n';
        shader.vertexShader = uv + shader.vertexShader.replace('#include <begin_vertex>', wearVertex);
        shader.fragmentShader =
          uv +
          'uniform sampler2D grazes;\n' +
          shader.fragmentShader.replace('#include <roughnessmap_fragment>', wearFragment);
      }
      shader.uniforms.ballCentre = { value: positions };
      shader.uniforms.ballSun = { value: key };
      shader.uniforms.deskToShadow = { value: sun.shadow.matrix };
      shader.fragmentShader = lens + shader.fragmentShader.replace('#include <opaque_fragment>', contactLight);
    };
    material.needsUpdate = true;
  }
  return scratches;
}
