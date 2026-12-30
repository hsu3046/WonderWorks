// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// The oak counter with the flour that lies on it, as one surface.
import * as T from 'three';
import {HALF_X, HALF_Z, coffee, clamp, flour, outline, solids, type Near} from './layout';
import {area} from './tracks';
import {contact, contactGlsl, noiseGlsl, patch} from './glsl';
import oakUrl from './assets/oak.webp';
import grainUrl from './assets/oak-normal.webp';

const W = 1200, H = 368;
/** Red: depth of flour. Green: coffee. Blue: how much of the room each spot can see. */
export function bakeSurface() {
  const data = new Uint16Array(W * H * 4), half = T.DataUtils.toHalfFloat, near: Near = {d: 0, nx: 0, nz: 0};
  const cw = W / 4 + 1, ch = H / 4 + 1, coarse = new Float32Array(cw * ch);
  for (let j = 0; j < ch; j++) for (let i = 0; i < cw; i++) {
    const x = i - HALF_X, z = j - HALF_Z;
    // The wall behind takes some light away too.
    let open = 1 - .42 * Math.exp(-(z + HALF_Z) / 7);
    for (const s of solids) {
      if (s.kind === 'ramp' || s.dome) continue;
      const reach = Math.min(6.5, .5 + s.top * .42), d = outline(s, x, z, near).d;
      if (d < reach * 3.5) open *= 1 - (s.bare ? .25 : .78) * Math.exp(-Math.max(0, d) / reach);
    }
    coarse[j * cw + i] = open;
  }
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const u = (i + .5) / 4, v = (j + .5) / 4, x = u - HALF_X, z = v - HALF_Z, k = (j * W + i) * 4;
    const a = Math.min(cw - 2, Math.floor(u)), b = Math.min(ch - 2, Math.floor(v)), f = u - a, g = v - b, n = b * cw + a;
    const open = (coarse[n]! * (1 - f) + coarse[n + 1]! * f) * (1 - g) + (coarse[n + cw]! * (1 - f) + coarse[n + cw + 1]! * f) * g;
    data[k] = half(flour(x, z));
    data[k + 1] = half(coffee(x, z));
    data[k + 2] = half(open);
    data[k + 3] = half(1);
  }
  const map = new T.DataTexture(data, W, H, T.RGBAFormat, T.HalfFloatType);
  map.minFilter = map.magFilter = T.LinearFilter;
  map.needsUpdate = true;
  return map;
}

export const surfaceGlsl = /* glsl */`
uniform sampler2D surfaceMap, trailMap;
vec4 surfaceAt(vec2 p){return texture2D(surfaceMap,(p+vec2(${HALF_X}.,${HALF_Z}.))/vec2(${HALF_X * 2}.,${HALF_Z * 2}.));}
vec4 trailAt(vec2 p){vec2 q=(p-vec2(${area.x}.,${area.z}.))/vec2(${area.w}.,${area.h}.);
  vec2 inside=step(vec2(0.),q)*step(q,vec2(1.));return texture2D(trailMap,q)*inside.x*inside.y;}
float flourTop(vec2 p){float d=surfaceAt(p).r;vec4 t=trailAt(p);
  return d-min(.62*d,.5)*t.r+.26*min(d,.8)*t.g*(1.-t.r);}
`;

function spread(from: number, to: number, points: readonly (readonly [at: number, step: number])[]) {
  const out = [from];
  let at = from;
  while (at < to) {
    let step = points[points.length - 1]![1];
    for (const [edge, size] of points) if (at < edge) { step = size; break; }
    at = Math.min(to, at + step);
    out.push(at);
  }
  return out;
}

export function buildCounter(surface: T.Texture, trail: T.Texture, loader: T.TextureLoader, fine: number) {
  const xs = spread(-HALF_X, HALF_X, [[-107, 3], [-7, fine], [999, 3]]), zs = spread(-HALF_Z, HALF_Z, [[999, fine]]);
  const position = new Float32Array(xs.length * zs.length * 3), normal = new Float32Array(position.length), index: number[] = [];
  zs.forEach((z, j) => xs.forEach((x, i) => {
    const k = j * xs.length + i;
    position.set([x, 0, z], k * 3);
    normal[k * 3 + 1] = 1;
    if (i && j) index.push(k - xs.length - 1, k - 1, k, k - xs.length - 1, k, k - xs.length);
  }));
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.BufferAttribute(position, 3));
  geometry.setAttribute('normal', new T.BufferAttribute(normal, 3));
  geometry.setIndex(index);
  geometry.boundingSphere = new T.Sphere(new T.Vector3(), 160);

  const tile = (url: string, color = false) => {
    const map = loader.load(url);
    map.wrapS = map.wrapT = T.RepeatWrapping;
    map.anisotropy = 8;
    if (color) map.colorSpace = T.SRGBColorSpace;
    return map;
  };
  const oak = tile(oakUrl, true), grain = tile(grainUrl);
  const material = new T.MeshStandardMaterial({roughness: 1, metalness: 0});
  patch(material, 'counter', {surfaceMap: {value: surface}, trailMap: {value: trail}, oak: {value: oak}, grain: {value: grain}, ...contact}, [
    ['common', surfaceGlsl + 'varying vec3 vPlace;'],
    // The mesh is coarser than a tread. Averaged over its spacing, a rut keeps a clean edge.
    ['begin_vertex', `vec2 on=position.xz;const float r=${(fine * .62).toFixed(3)};
      transformed.y+=(flourTop(on)*2.+flourTop(on+vec2(r,0.))+flourTop(on-vec2(r,0.))+flourTop(on+vec2(0.,r))+flourTop(on-vec2(0.,r)))/6.;vPlace=transformed;`],
  ], [
    ['common', noiseGlsl + surfaceGlsl + contactGlsl + /* glsl */`
      varying vec3 vPlace; uniform sampler2D oak, grain;
      float dustHeight(vec2 p){
        float d=surfaceAt(p).r;
        return flourTop(p)+min(d*3.,1.)*(.13*noise2(p*.62+11.)+.055*noise2(p*1.9)+.022*noise2(p*7.1+3.)+.013*noise2(p*18.)+.007*noise2(p*43.));
      }`],
    ['=map_fragment', /* glsl */`
      vec2 at=vPlace.xz;
      vec4 lay=surfaceAt(at), mark=trailAt(at);
      // Planks run along the counter, each cut from another part of the tree.
      float row=floor((at.y+46.)/7.7), across=fract((at.y+46.)/7.7)*7.7;
      float shift=hash21(vec2(row,3.))*70.;
      float col=floor((at.x+shift)/74.), along=fract((at.x+shift)/74.)*74.;
      vec2 pick=vec2(hash21(vec2(row,col)),hash21(vec2(col+9.,row)));
      vec2 uv=at/43.+pick*vec2(7.,5.);
      if(pick.x>.5)uv.x=-uv.x;
      vec3 plank=texture2D(oak,uv).rgb;
      vec3 close=texture2D(oak,at.xy/9.7+pick.yx*3.).rgb;
      plank*=mix(1.,dot(close,vec3(.45))/.20,.42);
      plank*=vec3(1.30,1.08,.86)*mix(.80,1.24,pick.y);
      float seam=min(min(across,7.7-across),min(along,74.-along));
      float gap=1.-smoothstep(.02,.09,seam);
      plank*=1.-.72*gap;
      // Years of plates and knives.
      float worn=noise2(at*.13)*.6+noise2(at*.5+7.)*.4;
      plank*=mix(.86,1.08,worn);
      float cut=smoothstep(.988,1.,noise2(vec2(dot(at,vec2(.93,.37))*.35,dot(at,vec2(-.37,.93))*7.)));
      plank*=1.-.28*cut;
      float halo=smoothstep(.0,.1,lay.g)*(1.-smoothstep(.1,.3,lay.g));
      float wet=max(mark.b*(1.-smoothstep(.06,.2,lay.r)),max(smoothstep(.02,.12,lay.g),halo));
      plank*=mix(vec3(1.),vec3(.30,.19,.11),wet);
      // Flour: a film that breaks up into specks, then a solid layer.
      float speck=noise2(at*7.3)*.5+noise2(at*19.)*.5;
      float film=lay.r*(1.-.80*mark.r*(1.-smoothstep(.12,.55,lay.r)));
      float cover=smoothstep(.0,.15,film-.10*speck);
      cover=max(cover,smoothstep(.30,.9,mark.a*(.55+speck))*.78*(1.-wet));
      cover=max(cover,.5*smoothstep(.74,.82,speck)*smoothstep(-.02,.05,lay.r));
      vec3 powder=vec3(.64,.62,.585)*(1.-.12*speck)*(.93+.10*noise2(at*1.7));
      powder*=1.-.20*mark.r*smoothstep(.1,.6,lay.r)+.05*mark.g;
      powder=mix(powder,vec3(.36,.22,.12),mark.b*.75*smoothstep(.06,.2,lay.r));
      diffuseColor.rgb=mix(plank,powder,cover);
      `],
    ['roughnessmap_fragment', 'roughnessFactor=mix(mix(.40+.22*(1.-worn)+.3*gap,.10,wet),1.,cover);'],
    ['normal_fragment_maps', /* glsl */`
      vec2 g=(texture2D(grain,uv).xy*2.-1.)*.55;
      vec3 bare=vec3(g.x,1.,-g.y);
      bare.z+=.9*gap*sign(across-3.85);
      bare=mix(bare,vec3(0.,1.,0.),wet*.9);
      vec3 heaped=vec3(0.,1.,0.);
      if(lay.r>.004){
        const float e=.05;
        heaped=vec3(dustHeight(at-vec2(e,0.))-dustHeight(at+vec2(e,0.)),2.*e,dustHeight(at-vec2(0.,e))-dustHeight(at+vec2(0.,e)));
      }
      normal=normalize((viewMatrix*vec4(mix(normalize(bare),normalize(heaped),cover),0.)).xyz);`],
    ['aomap_fragment', /* glsl */`
      float open=lay.b*underCar(vPlace);
      float rut=1.-.35*mark.r*smoothstep(.2,.9,lay.r);
      reflectedLight.indirectDiffuse*=open*rut;
      reflectedLight.indirectSpecular*=open*open;
      reflectedLight.directDiffuse*=mix(.55,1.,min(1.,open*1.5));`],
  ]);
  const mesh = new T.Mesh(geometry, material);
  mesh.receiveShadow = true;
  mesh.name = 'counter';
  return mesh;
}
void clamp;
