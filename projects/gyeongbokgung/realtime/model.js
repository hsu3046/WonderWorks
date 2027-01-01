// SPDX-License-Identifier: GPL-3.0-only © 2026 AIB Inc.
import * as T from 'three';
import {samo, dress} from './regalia.js';
import {detailSurface, portraitSurface} from './surfaces.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {Reflector} from 'three/addons/objects/Reflector.js';

// export_web.py stores one copy per mesh with consecutive deltas per axis.
function unpack(buffer, [stream, origin, step]) {
  const values = new Uint16Array(buffer, ...stream);
  const result = new Float32Array(values.length);
  const width = origin.length;
  let i = 0;
  for (let axis = 0; axis < width; axis++) {
    let sum = 0;
    for (let j = axis; j < result.length; j += width) {
      sum = (sum + values[i++]) & 65535;
      result[j] = origin[axis] + sum * step[axis];
    }
  }
  return new T.BufferAttribute(result, width);
}

function geometry(buffer, [position, normal, color, uv, index, groups]) {
  const g = new T.BufferGeometry();
  g.setAttribute('position', unpack(buffer, position));
  g.setAttribute('normal', new T.BufferAttribute(new Int8Array(buffer, ...normal).slice(), 3, true));
  g.setAttribute('color', new T.BufferAttribute(new Uint8Array(buffer, ...color).slice(), 3, true));
  if (uv) g.setAttribute('uv', unpack(buffer, uv));
  const ids = new Uint32Array(buffer, ...index);
  for (let i = 1; i < ids.length; i++) ids[i] += ids[i-1];
  g.setIndex(new T.BufferAttribute(g.attributes.position.count < 65535 ? new Uint16Array(ids) : ids.slice(), 1));
  let start = 0;
  groups.forEach(([,n], i) => { g.addGroup(start, n, i); start += n; });
  g.computeBoundingSphere();
  return g;
}

async function readModel() {
  const file = await fetch(new URL('palace.bin', import.meta.url));
  if (!file.ok) throw Error('Palace model HTTP ' + file.status);
  const decoded = file.body.pipeThrough(new DecompressionStream('gzip'));
  const buffer = await new Response(decoded).arrayBuffer();
  const size = new DataView(buffer).getUint32(0, true);
  const model = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, size)));
  // Shift the streams over the header in place to avoid a second large allocation.
  new Uint8Array(buffer).copyWithin(0, size + 4);
  return {model, buffer};
}

async function textures() {
  const names = ['north','summit','west','granite','east','ridge','village','grove',
    'paint','screen','pigments','49596','49599'];
  const detail = ['stone','pine','weave'];
  const loader = new T.TextureLoader();
  const maps = {};
  await Promise.all(names.concat(detail).map(async name => {
    const map = await loader.loadAsync(new URL(name + '.webp', import.meta.url).href);
    if (detail.includes(name)) map.wrapS = map.wrapT = T.RepeatWrapping;
    else map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 4;
    maps[name] = map;
  }));
  return maps;
}

function landscape(name, maps) {
  const trees = name.endsWith('slopes');
  const north = name.includes('Bugaksan');
  const west = name.endsWith('evening');
  const base = trees ? (name.includes('morning') ? 'grove' : 'village')
    : north ? 'north' : west ? 'west' : name.includes('Hanyang') ? 'east' : 'ridge';
  const mat = new T.MeshBasicMaterial({
    map: maps[base], side:T.DoubleSide, alphaTest: trees ? .48 : 0, fog:false
  });
  if (trees) {
    // The foothill plate already contains aerial perspective.
    mat.onBeforeCompile = shader => {
      shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>',
        '#include <map_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb,vec3(.16,.18,.20),.11);');
    };
    return mat;
  }
  // A cylindrical projection. Keep sky above the crest and compress the horizontal
  // span of the summit detail to restore the native proportions of the granite.
  mat.onBeforeCompile = shader => {
    // Morning haze gathers near the eastern horizon. Sample world direction
    // so the glow remains fixed when the visitor pans or looks into the pond.
    const morning = north || base === 'ridge';
    if (morning) {
      const varying = 'varying vec3 skyRay;\n';
      shader.vertexShader = varying + shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\nskyRay = (modelMatrix * vec4(position,1.)).xyz - cameraPosition;');
      shader.fragmentShader = varying + shader.fragmentShader;
    }
    shader.uniforms.detail = {value:maps[north ? 'summit' : 'granite']};
    shader.fragmentShader = 'uniform sampler2D detail;\n' + shader.fragmentShader.replace(
      '#include <map_fragment>', `
      vec2 coord = vMapUv;
      vec3 ridge = texture2D(map,coord).rgb;
      ${north ? `
        // Hold the summit scale at the camera axis. Widen the left and right
        // flanks gradually and join the outer panorama near its tree line.
        float d = coord.x - .33;
        float edge = d < 0. ? .4 : .6;
        float u = .4 + edge*tanh(d/(edge*.405));
        float v = (coord.y-.038)/.835;
        vec3 peak = texture2D(detail,vec2(u,v)).rgb;
        float flank = smoothstep(.23,.34,abs(d));
        float rise = d < 0. ? .105 : .095;
        float h = coord.y + rise*(1.-smoothstep(.60,.9,coord.y));
        vec3 woods = texture2D(map, vec2(coord.x,h)).rgb;
        ridge = mix(peak,woods,flank);
      ` : west ? `
        vec2 uv = (coord-vec2(.033,.024))/vec2(.936,.899);
        vec2 w = 1. - smoothstep(vec2(.40,.39),vec2(.5),abs(uv-.5));
        ridge = mix(ridge, texture2D(detail,uv).rgb, w.x*w.y);
      ` : ''}
      vec3 air = ${base === 'east' || west ? 'vec3(.32,.217,.148)' : 'vec3(.22,.27,.32)'};
      vec3 zenith = ${base === 'east' || west ? 'vec3(.275,.31,.409)' : 'vec3(.224,.404,.647)'};
      ridge = mix(ridge, air, .06+.23*(1.-smoothstep(.22,.73,coord.y)));
      diffuseColor.rgb = mix(ridge,zenith,smoothstep(.81,.995,coord.y));
      ${morning ? `
        vec3 ray = normalize(skyRay);
        float east = smoothstep(-.35,1.,ray.x);
        float low = 1. - smoothstep(.08,.68,abs(ray.z));
        float warmth = low*(.055 + .32*east*east);
        diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.99,.62,.32),warmth);
      ` : ''}`);
  };
  mat.customProgramCacheKey = () => base;
  return mat;
}

const patterns = [
  ['Dancheong · border','paint'],['Changho','paint'],['Irworobongdo','screen'],
  ['Civil badge','49599'],['Military badge','49596'],['Dancheong (','pigments']
];

function surface(name, maps) {
  if (/산\)|Hanyang/.test(name)) return landscape(name, maps);
  const map = maps[patterns.find(([prefix])=>name.startsWith(prefix))?.[1]];
  const gold = name === 'Gilding';
  const mat = new T.MeshStandardMaterial({
    vertexColors:!map, map:map || null, side:T.DoubleSide,
    roughness:gold ? .36 : .83, metalness:gold ? .36 : .025
  });
  if (!map) mat.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <color_vertex>',
      '#include <color_vertex>\nvColor.rgb *= vColor.rgb;');
  };
  detailSurface(mat, name, maps);
  return mat;
}

function pond(g, small, time) {
  const water = new Reflector(g, {
    textureWidth:small ? 512 : 960, textureHeight:small ? 288 : 540,
    multisample:0, clipBias:.0001, color:0x799184
  });
  water.material.uniforms.uTime = time;
  water.material.fragmentShader = `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    varying vec4 vUv;
    void main(){
      vec2 uv = vUv.xy / vUv.w;
      float phase = uTime * 6.2831853;
      float ripple = sin(uv.y * 510. + phase * 11. + sin(uv.x*54. + phase*3.)*2.);
      ripple += .6 * sin(uv.y * 1260. - phase*16. + sin(uv.x*125. - phase*5.));
      vec2 q = uv + vec2(.00075,.0055)*ripple;
      vec3 reflection = texture2D(tDiffuse, q).rgb * .36;
      for(int i=1;i<=3;i++){
        vec2 stepUV = vec2(.0008,.0055)*float(i);
        reflection += (texture2D(tDiffuse,q+stepUV).rgb + texture2D(tDiffuse,q-stepUV).rgb)*.107;
      }
      gl_FragColor = vec4(mix(vec3(.022,.05,.049), reflection, .59) + .007*ripple,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`;
  return water;
}

export async function loadModel(scene, small, time) {
  const [{model, buffer}, maps, portraits] = await Promise.all([
    readModel(), textures(),
    new GLTFLoader().loadAsync(new URL('portraits.glb', import.meta.url).href)
  ]);
  const heads = portraits.scene.children;
  portraitSurface(heads[0].material);
  const materials = new Map(), meshes = new Map(), hats = new Map();
  for (const [key, data] of Object.entries(model.meshes)) {
    const group = data[5].map(([name]) => {
      if (key === 'Walls' && name === 'Granite · stippled') name = 'Boundary wall';
      if (!materials.has(name)) materials.set(name, surface(name, maps));
      return materials.get(name);
    });
    meshes.set(key, [geometry(buffer, data), group]);
  }
  const animations = model.tracks.map(([first, stream]) =>
    ({first, poses:new Float32Array(buffer,...stream).slice()}));
  const objects = model.objects.map(([name,key,group,matrix,track]) => {
    const [g,mats] = meshes.get(key);
    const obj = name === 'Pond ripples' ? pond(g,small,time) : new T.Mesh(g,mats);
    obj.name = name;
    obj.matrixAutoUpdate = false;
    obj.matrix.fromArray(matrix);
    obj.matrixWorldNeedsUpdate = true;
    obj.castShadow = obj.receiveShadow = group !== 7 && !obj.isReflector;
    // The open ground lies below everything. Casting a shadow only stripes it with its own.
    if (name === 'Palace precinct') obj.castShadow = false;
    obj.userData = {group,track:animations[track]};
    // The portrait and fitted cap share the animated neck pivot.
    if (name.startsWith('Head and samo ')) {
      const cap = model.meshes[key][5].findIndex(([label]) => label.startsWith('Samo'));
      obj.material = mats[cap];
      const id = Number(name.split(' ').pop());
      // Alternate the order across rows of four, including the four walkers.
      const row = Math.floor(id / 4);
      const face = heads[(2 + id * 5 + row % 2) % heads.length].clone();
      face.castShadow = face.receiveShadow = true;
      if (!hats.has(face.geometry)) hats.set(face.geometry, samo(face));
      obj.geometry = hats.get(face.geometry);
      obj.add(face);
    } else if (name.startsWith('Shoulders and badge ')) {
      const labels = model.meshes[key][5].map(([label]) => label);
      const fitted = new T.Mesh(dress(g, labels, Number(name.split(' ').pop())), mats);
      fitted.castShadow = fitted.receiveShadow = true;
      obj.add(fitted);
    }
    scene.add(obj);
    return obj;
  });
  return {objects,frames:model.camera,materials:{gilding:materials.get('Gilding'),pavers:materials.get('Burnished clay pavers')}};
}
