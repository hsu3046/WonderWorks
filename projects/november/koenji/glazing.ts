// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';

// A stationary probe at the front of the machines. The reflected direction and
// its intersection with the opposite wall are evaluated from the moving eye.
const reflection = { value: null as T.CubeTexture | null };
export function varnish(strength: number, tint: number) {
  return new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { reflection, strength: { value: strength }, tint: { value: new T.Color(tint) } },
    vertexShader: `varying vec3 worldPt,worldN;varying vec2 v;
  void main(){
    mat4 model=modelMatrix*instanceMatrix;
    vec4 p=model*vec4(position,1.);
    worldPt=p.xyz;worldN=normalize(mat3(model)*normal);v=uv;
    gl_Position=projectionMatrix*viewMatrix*p;
  }`,
    fragmentShader: `varying vec3 worldPt,worldN;varying vec2 v;
  uniform samplerCube reflection;uniform float strength;uniform vec3 tint;
  void main(){
    vec3 ray=normalize(worldPt-cameraPosition),R=reflect(ray,worldN);
    float grazing=pow(1.-abs(dot(ray,worldN)),3.);
    vec3 offset=worldPt-vec3(.83,1.35,-7.45);
    vec3 probe=normalize(R+offset*.18);
    vec3 c=textureCube(reflection,probe).rgb;
    float rim=1.-smoothstep(.0,.022,min(min(v.x,1.-v.x),min(v.y,1.-v.y)));
    c+=vec3(.27,.4,.52)*rim;
    gl_FragColor=vec4(c*.81+tint*.19,strength*(.66+1.75*grazing));
  }`,
  });
}
export function reflectPlatform(renderer: T.WebGLRenderer, scene: T.Scene) {
  const size = innerWidth > 650 ? 384 : 192;
  const probe = new T.WebGLCubeRenderTarget(size, {
    generateMipmaps: true,
    minFilter: T.LinearMipmapLinearFilter,
  });
  const capture = new T.CubeCamera(0.045, 160, probe);
  capture.position.set(0.83, 1.35, -7.45);
  const hidden: T.Mesh[] = [];
  scene.traverse((o) => {
    if (o instanceof T.Mesh && o.visible && o.material.uniforms?.reflection === reflection) {
      o.visible = false;
      hidden.push(o);
    }
  });
  try {
    capture.update(renderer, scene);
    reflection.value = probe.texture;
  } finally {
    for (const m of hidden) m.visible = true;
  }
}
