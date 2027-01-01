// SPDX-License-Identifier: GPL-3.0-only
import * as T from 'three';

// A previously rendered light keeps its render target when only mapSize
// changes. Recreate that target on the next shadow pass after a profile edit.
export function resizeShadow(shadow: T.DirectionalLightShadow, size: number) {
  if (shadow.mapSize.x === size) return;
  shadow.map?.dispose();
  shadow.map = null;
  shadow.mapSize.setScalar(size);
}

// The light follows the visitor in discrete steps. Fade on the receiver
// before the nearest possible edge of the shadow map, in view space.
export function fadeShadow(fragment: string, outdoor: boolean) {
  const range = outdoor ? '17.,26.' : '22.,33.';
  return fragment.replace(
    '#include <lights_fragment_begin>',
    T.ShaderChunk.lights_fragment_begin.replace(
      'directionalLightShadow.shadowIntensity',
      `directionalLightShadow.shadowIntensity * (1.-smoothstep(${range},length(vViewPosition)))`,
    ),
  );
}

// The cached sun map updates slowly. Render only the flyers into a small
// light-space silhouette each frame, including those outside the view whose
// shadows pass in front of the visitor. Share vertices and animated bones.
export function flightShadows() {
  const pass = new T.Scene();
  pass.background = new T.Color(0);
  const light = new T.OrthographicCamera(-27, 27, 27, -27, 0.1, 96);
  const target = new T.WebGLRenderTarget(512, 512, { depthBuffer: false });
  const white = new T.MeshBasicMaterial({ side: T.DoubleSide, toneMapped: false });
  const projection = new T.Matrix4();
  const centre = new T.Vector3();
  const sources: { original: T.Mesh; copy: T.Mesh }[] = [];
  const activeMask = { value: false };
  return {
    add(rig: T.Group) {
      rig.traverse((original) => {
        if (!(original instanceof T.Mesh) || !original.visible) return;
        original.castShadow = false;
        let copy: T.Mesh;
        if (original instanceof T.SkinnedMesh) {
          const skin = new T.SkinnedMesh(original.geometry, white);
          skin.bind(original.skeleton, original.bindMatrix);
          copy = skin;
        } else copy = new T.Mesh(original.geometry, white);
        copy.matrixAutoUpdate = false;
        copy.frustumCulled = false;
        sources.push({ original, copy });
        pass.add(copy);
      });
    },
    draw(renderer: T.WebGLRenderer, key: T.DirectionalLight, camera: T.Camera) {
      centre.set(camera.position.x, 0, camera.position.z);
      light.position.subVectors(key.position, key.target.position).add(centre);
      light.lookAt(centre);
      light.updateMatrixWorld();
      projection.multiplyMatrices(light.projectionMatrix, light.matrixWorldInverse);
      let active = false;
      for (const { original, copy } of sources) {
        original.castShadow = false;
        original.updateWorldMatrix(true, false);
        copy.matrix.copy(original.matrixWorld);
        copy.geometry = original.geometry;
        const m = copy.matrix.elements;
        const u = light.position.x - centre.x,
          v = light.position.z - centre.z;
        const dx = m[12] - centre.x - (m[13] * u) / light.position.y;
        const dz = m[14] - centre.z - (m[13] * v) / light.position.y;
        copy.visible = dx * dx + dz * dz < 30 * 30;
        if (copy.visible) {
          active = true;
          if (original instanceof T.SkinnedMesh) original.parent!.updateMatrixWorld(true);
        }
      }
      activeMask.value = active;
      if (!active) return;
      const previous = renderer.getRenderTarget();
      const pending = renderer.shadowMap.needsUpdate;
      renderer.shadowMap.needsUpdate = false;
      renderer.setRenderTarget(target);
      renderer.render(pass, light);
      renderer.setRenderTarget(previous);
      renderer.shadowMap.needsUpdate = pending;
    },
    receive(material: T.Material) {
      const cacheKey = material.customProgramCacheKey();
      material.customProgramCacheKey = () => cacheKey + '/wings';
      const compile = material.onBeforeCompile;
      material.onBeforeCompile = (shader, renderer) => {
        compile.call(material, shader, renderer);
        shader.uniforms.wingActive = activeMask;
        shader.uniforms.wingMap = { value: target.texture };
        shader.uniforms.wingMatrix = { value: projection };
        shader.vertexShader =
          'uniform mat4 wingMatrix; varying vec2 wingUV;\n' +
          shader.vertexShader.replace(
            '#include <project_vertex>',
            `#include <project_vertex>
           vec4 wp = vec4(transformed, 1.);
           #ifdef USE_INSTANCING
             wp = instanceMatrix * wp;
           #endif
           wingUV = (wingMatrix * modelMatrix * wp).xy * .5 + .5;`,
          );
        shader.fragmentShader =
          'uniform bool wingActive; uniform sampler2D wingMap; varying vec2 wingUV;\n' +
          shader.fragmentShader.replace(
            '#include <opaque_fragment>',
            `float nearWing = 1.-smoothstep(17.,25.,length(vViewPosition));
           if (wingActive && nearWing > 0.) {
             vec2 d = vec2(.00095);
             float shade = texture2D(wingMap,wingUV+d).r + texture2D(wingMap,wingUV-d).r
                         + texture2D(wingMap,wingUV+vec2(d.x,-d.y)).r + texture2D(wingMap,wingUV+vec2(-d.x,d.y)).r;
             outgoingLight *= 1.-.112*nearWing*shade;
           }
           #include <opaque_fragment>`,
          );
      };
    },
  };
}
