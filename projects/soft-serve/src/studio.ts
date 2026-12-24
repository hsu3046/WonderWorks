// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {BackSide, BoxGeometry, Color, CubeCamera, DirectionalLight, HalfFloatType, HemisphereLight, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, NeutralToneMapping, PCFShadowMap, PlaneGeometry, PMREMGenerator, Scene, ShaderChunk, Vector3, WebGLCubeRenderTarget, WebGLRenderer, type Object3D, type Texture} from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {textured} from './glsl.ts';

/** Toward the window, upper left and in front of the machine. */
export const SUN = new Vector3(-.62, .82, .66).normalize();
export const SUN_COLOR = new Color('#fff5e8');
export const SUN_POWER = 3.7;

// Three.js reads five points of the shadow map. A window needs a softer edge than that.
const five = /shadow = \(\s*(?:texture\( shadowMap[^\n]+\n\s*){5}\) \* 0\.2;/;
if (!five.test(ShaderChunk.shadowmap_pars_fragment)) throw Error('Three.js shadow sampling changed');
ShaderChunk.shadowmap_pars_fragment = ShaderChunk.shadowmap_pars_fragment.replace(five, `shadow = 0.0;
  for ( int i = 0; i < 18; i ++ ) shadow += texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( i, 18, phi ) * radius, shadowCoord.z ) );
  shadow /= 18.0;`);

export function createRenderer(canvas: HTMLCanvasElement): WebGLRenderer {
  const renderer = new WebGLRenderer({canvas, antialias: true, powerPreference: 'high-performance'});
  renderer.toneMapping = NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  return renderer;
}

/** A room that exists only in reflections: one tall window, a soft ceiling and a warm floor. */
export function roomLight(renderer: WebGLRenderer): Texture {
  const room = new Scene(), box = new BoxGeometry();
  const add = (color: string, power: number, size: [number, number, number], at: [number, number, number], back = false) => {
    const material = new MeshBasicMaterial({color: new Color(color).multiplyScalar(power), side: back ? BackSide : 0});
    const mesh = new Mesh(box, material);
    mesh.scale.set(...size);
    mesh.position.set(...at);
    room.add(mesh);
    return mesh;
  };
  add('#ebe6df', .62, [20, 12, 20], [0, 2, 0], true);
  add('#a98c70', .3, [19.8, .2, 19.8], [0, -3.8, 0]);
  add('#fff9f0', 1.15, [15, .2, 15], [0, 7.8, 0]);
  // Window panes, then a paler one behind the viewer and a narrow one on the right.
  for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) add('#fff6e6', 9.5, [.2, 2.7, 2.5], [-9.7, 1.1 + j * 3.1, -1.6 + i * 2.9]);
  add('#eef4ff', 3.4, [5, 4.4, .2], [-3.4, 3, 9.7]);
  add('#fff2e2', 4.2, [.2, 5.4, 1.5], [9.7, 2.6, 3.4]);
  add('#3a332e', 1, [.24, 7, 4], [9.7, 1, -4]);
  add('#2b2725', .5, [2.2, 6, .22], [1.6, .5, 9.6]);
  add('#2b2725', .5, [.24, 6, 1.2], [-9.6, 1, 6]);
  const pmrem = new PMREMGenerator(renderer), map = pmrem.fromScene(room, .015).texture;
  pmrem.dispose();
  box.dispose();
  return map;
}

/** What polished metal near the nozzle sees, including the machine itself. */
export function localLight(renderer: WebGLRenderer, scene: Scene, at: Vector3, hide: Object3D[]): Texture {
  const target = new WebGLCubeRenderTarget(512, {type: HalfFloatType, generateMipmaps: false}), camera = new CubeCamera(.5, 400, target);
  const {toneMapping} = renderer, shown = hide.map(o => o.visible);
  camera.position.copy(at);
  hide.forEach(o => { o.visible = false; });
  const {background} = scene;
  scene.background = scene.environment;
  scene.backgroundIntensity = .8;
  renderer.shadowMap.needsUpdate = true;
  camera.update(renderer, scene);
  scene.background = background;
  renderer.toneMapping = toneMapping;
  hide.forEach((o, i) => { o.visible = shown[i]; });
  const pmrem = new PMREMGenerator(renderer), map = pmrem.fromCubemap(target.texture).texture;
  pmrem.dispose();
  target.dispose();
  return map;
}

const TILE = /* glsl */`
const float TILE=7.6;
vec2 cellOf(vec3 p){return floor(p.xy/TILE+vec2(.5,0.));}
float edgeOf(vec3 p){vec2 q=abs(fract(p.xy/TILE+vec2(.5,0.))-.5)*TILE;return TILE*.5-max(q.x,q.y);}`;

export function buildRoom(scene: Scene): {sun: DirectionalLight; wall: Mesh; counter: Mesh} {
  const tiles = new MeshPhysicalMaterial({color: '#cfe6db', roughness: .3, clearcoat: 1, clearcoatRoughness: .09, envMapIntensity: .8});
  textured(tiles, 'soft-serve-tiles', {
    pars: TILE,
    color: `vec2 id=cellOf(p);float e=edgeOf(p);float pick=hash31(vec3(id,2.));
      c*=mix(vec3(.9,.95,.93),vec3(1.05,1.03,1.),pick);
      c=mix(c,c*vec3(.9,1.02,1.),smoothstep(.35,.8,fbm3(vec3(p.xy*.3,pick*20.)))*.55);
      c*=1.-.12*smoothstep(.7,.12,e);
      c=mix(vec3(.78,.76,.7),c,smoothstep(.07,.14,e));`,
    rough: 'r=mix(.9,r,smoothstep(.07,.14,edgeOf(p)));',
    bump: `vec2 id=cellOf(p);float e=edgeOf(p);vec3 k=hash33(vec3(id,5.))-.5;
      return smoothstep(.05,.36,e)*(.18+dot(fract(p.xy/TILE+vec2(.5,0.))-.5,k.xy)*.5+noise3(vec3(p.xy*.5,k.z*9.))*.2);`,
    depth: .3,
  });
  // The clear glaze has to follow the uneven tile too.
  const wavy = tiles.onBeforeCompile;
  tiles.onBeforeCompile = (shader, renderer) => {
    wavy.call(tiles, shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace('#include <clearcoat_normal_fragment_begin>', 'vec3 clearcoatNormal=normal;')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.clearcoat*=smoothstep(.07,.14,edgeOf(vP));');
  };
  const wall = new Mesh(new PlaneGeometry(420, 200), tiles);
  wall.position.set(0, 70, -23);
  wall.receiveShadow = true;

  const stone = textured(new MeshPhysicalMaterial({color: '#f3ebdf', roughness: .34, clearcoat: .7, clearcoatRoughness: .12, envMapIntensity: .75}), 'soft-serve-terrazzo', {
    pars: `vec4 chip(vec2 q,float size,float fill){
        q/=size;vec2 i=floor(q);float near=9.,next=9.;vec2 id=i;
        for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=i+vec2(x,y);vec3 h=hash33(vec3(g,3.));
          float d=length(q-g-.15-h.xy*.7);if(d<near){next=near;near=d;id=g;}else next=min(next,d);}
        float k=hash31(vec3(id,9.)),w=fwidth(q.x)+fwidth(q.y);
        return vec4(k,smoothstep(.16-w,.16+w,next-near)*step(k,fill)*smoothstep(1.2,.2,w),hash31(vec3(id,4.)),0.);}`,
    color: `vec2 q=p.xz;c*=.97+.06*fbm3(p*.8);
      for(int n=0;n<2;n++){vec4 h=chip(q+float(n)*17.,n==0?1.7:.8,n==0?.2:.26);
        vec3 k=h.z<.24?vec3(.83,.45,.35):h.z<.46?vec3(.33,.5,.46):h.z<.66?vec3(.9,.74,.48):h.z<.86?vec3(.8,.74,.66):vec3(.45,.37,.33);
        c=mix(c,k*(.9+.2*h.x),h.y*.85);}`,
  });
  const counter = new Mesh(new RoundedBoxGeometry(420, 7, 70, 6, 1.6), stone);
  counter.position.set(0, -3.5, 11);
  counter.receiveShadow = true;

  const sun = new DirectionalLight(SUN_COLOR, SUN_POWER);
  sun.position.copy(SUN).multiplyScalar(120).add(new Vector3(0, 22, 0));
  sun.target.position.set(0, 22, 0);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, {left: -58, right: 58, top: 42, bottom: -42, near: 20, far: 230});
  sun.shadow.mapSize.set(4096, 4096);
  sun.shadow.radius = 7;
  sun.shadow.bias = -.0004;
  sun.shadow.normalBias = .06;
  // The poster has light bouncing off its paper. A dark twin here lets both scenes share every shader.
  scene.add(wall, counter, sun, sun.target, new HemisphereLight('#000000', '#000000', 0));
  return {sun, wall, counter};
}
