// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { material, random, tex } from '../shared/studio';

/** Where water lies, for the mirror and for the damp rim of the floor around it. `p` is (x, −z). */
export const puddles = `
  float grain(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  float noise(vec2 p){vec2 a=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(grain(a),grain(a+vec2(1,0)),f.x),mix(grain(a+vec2(0,1)),grain(a+1.),f.x),f.y);}
  float wetness(vec2 p){return noise(p*vec2(1.2,.54))*.58 + noise(p*3.6)*.26 + noise(p*14.)*.16;}`;

export function surface(color: string, grit: number, seed: number, lines = false) {
  const rng = random(seed);
  const texture = tex(512, 512, (ctx) => {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 35000; i++) {
      ctx.fillStyle =
        rng() < 0.55 ? 'rgba(0,0,0,' + rng() * 0.25 + ')' : 'rgba(230,221,201,' + rng() * 0.18 + ')';
      ctx.fillRect(rng() * 512, rng() * 512, 1 + rng() * grit, 1 + rng() * grit);
    }
    if (lines)
      for (let i = 0; i < 12; i++) {
        const x = rng() * 512;
        ctx.fillStyle = 'rgba(18,15,12,.13)';
        ctx.fillRect(x, 0, 0.4 + rng(), 512);
      }
  });
  texture.anisotropy = 4;
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  const m = material(0xffffff, 0.72, 0.18);
  m.map = texture;
  m.bumpMap = texture;
  m.bumpScale = 0.08;
  return m;
}
export function wetFloor(
  scene: T.Scene,
  width: number,
  depth: number,
  x: number,
  z: number,
  y: number,
  tint: string,
  kind: 'asphalt' | 'flood' | 'puddles' = 'asphalt',
) {
  const flooded = kind === 'flood';
  const mirror = new Reflector(new T.PlaneGeometry(width, depth), {
    color: tint,
    textureWidth: 640,
    textureHeight: 448,
    clipBias: 0.005,
  });
  mirror.rotation.x = -Math.PI / 2;
  mirror.position.set(x, y, z);
  // Perturb the projected scene at fixed world positions so puddles stay on the floor as the camera moves.
  const reflection = mirror.material as T.ShaderMaterial;
  const clock = { value: 0 };
  reflection.uniforms.rippleClock = clock;
  reflection.uniforms.waveSize = { value: flooded ? 0.008 : 0.0036 };
  reflection.vertexShader = reflection.vertexShader
    .replace('varying vec4 vUv;', 'varying vec4 vUv; varying vec2 floorPoint;')
    .replace('vUv = textureMatrix', 'floorPoint = position.xy; vUv = textureMatrix');
  reflection.fragmentShader = reflection.fragmentShader
    .replace(
      'varying vec4 vUv;',
      `varying vec4 vUv; varying vec2 floorPoint;
      uniform float rippleClock, waveSize;${puddles}`,
    )
    .replace(
      'vec4 base = texture2DProj( tDiffuse, vUv );',
      `vec2 p=floorPoint;
      float crest=sin(p.y*10. + 4.*noise(p*.8) + rippleClock);
      vec2 slope=vec2(noise(p*vec2(3.,13.))-.5, crest*.55 + noise(p*21.)-.5);
      vec2 uv=vUv.xy/vUv.w+slope*waveSize;
      vec4 base=texture2D(tDiffuse,uv)*.50 + texture2D(tDiffuse,uv+slope*waveSize*.8)*.25
        + texture2D(tDiffuse,uv-slope*waveSize*.8)*.25;`,
    );
  const update = (seconds: number) => {
    clock.value = flooded ? seconds * 1.4 : 0;
  };
  scene.add(mirror);
  if (kind === 'puddles') {
    reflection.transparent = true;
    reflection.depthWrite = false;
    reflection.fragmentShader = reflection.fragmentShader.replace(
      '#include <tonemapping_fragment>',
      `
      float wet = wetness(floorPoint);
      if(wet<.44) discard;
      gl_FragColor.a = smoothstep(.44,.63,wet)*.88;
      #include <tonemapping_fragment>`,
    );
    return update;
  }
  const rng = random(17);
  const film = tex(512, 512, (c) => {
    c.fillStyle = '#4c4c4c';
    c.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 4500; i++) {
      const v = Math.floor(rng() * 120);
      c.fillStyle = 'rgba(' + v + ',' + v + ',' + v + ',.3)';
      c.beginPath();
      c.ellipse(rng() * 512, rng() * 512, 1 + rng() * 20, 1 + rng() * 6, rng() * 0.6, 0, 2 * Math.PI);
      c.fill();
    }
  });
  film.wrapS = film.wrapT = T.RepeatWrapping;
  film.repeat.set(width / 5, depth / 5);
  const m = new T.MeshStandardMaterial({
    color: tint,
    map: film,
    transparent: true,
    opacity: flooded ? 0.28 : 0.6,
    roughness: 0.33,
    metalness: 0.45,
    depthWrite: false,
  });
  const skin = new T.Mesh(mirror.geometry, m);
  skin.rotation.copy(mirror.rotation);
  skin.position.copy(mirror.position);
  skin.position.y += 0.009;
  scene.add(skin);
  return update;
}
