// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// The oak floor of the living room, laid in a herringbone, and how much of the room each spot of it sees.
import * as T from 'three';
import {contact, contactGlsl, noiseGlsl, patch} from './glsl';
import {HALF_X, HALF_Z, rugEdge, solids, table} from './living';
import {clamp, outline, smooth, type Near} from './place';
import oakUrl from './assets/oak.webp';
import grainUrl from './assets/oak-normal.webp';

/** One texel for each centimetre: 1 in the open, darker beside and beneath things. */
export function bakeOpen() {
  const w = HALF_X * 2, h = HALF_Z * 2, data = new Uint8Array(w * h), near: Near = {d: 0, nx: 0, nz: 0};
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const x = i + .5 - HALF_X, z = j + .5 - HALF_Z;
    let open = (1 - .45 * Math.exp(-(z + HALF_Z) / 9)) * (1 - .62 * Math.exp(-(HALF_Z - z) / 12)) * (1 - .35 * Math.exp(-(HALF_X - x) / 14));
    for (const s of solids) {
      if (s.kind === 'ramp' || s.top < 1) continue;
      const reach = Math.min(6.5, .5 + s.top * .4), d = outline(s, x, z, near).d;
      if (d < reach * 3.5) open *= 1 - (s.bare ? .5 : .76) * Math.exp(-Math.max(0, d) / reach);
    }
    // Under the table only what comes in from the sides.
    const under = Math.min(table.hw - Math.abs(x - table.x), table.hd - Math.abs(z - table.z));
    open *= 1 - .74 * smooth(-10, 16, under);
    // The rug has a rim.
    const rim = rugEdge(x, z);
    if (rim < 0 && rim > -4) open *= 1 - .38 * Math.exp(rim / .9);
    data[j * w + i] = clamp(open, 0, 1) * 255;
  }
  const map = new T.DataTexture(data, w, h, T.RedFormat, T.UnsignedByteType);
  map.minFilter = map.magFilter = T.LinearFilter;
  map.unpackAlignment = 1;
  map.needsUpdate = true;
  return map;
}

export function buildParquet(open: T.Texture, loader: T.TextureLoader) {
  const tile = (url: string, color = false) => {
    const map = loader.load(url);
    map.wrapS = map.wrapT = T.RepeatWrapping; map.anisotropy = 8;
    if (color) map.colorSpace = T.SRGBColorSpace;
    return map;
  };
  const material = new T.MeshStandardMaterial({roughness: 1});
  patch(material, 'parquet', {openMap: {value: open}, oak: {value: tile(oakUrl, true)}, grain: {value: tile(grainUrl)}, ...contact}, [
    ['common', 'varying vec3 vPlace;'], ['begin_vertex', 'vPlace=transformed;'],
  ], [
    ['common', noiseGlsl + contactGlsl + /* glsl */`
      varying vec3 vPlace;uniform sampler2D openMap,oak,grain;
      // Which board of a herringbone: its corner in xy, and in zw the place within it, along and across.
      void board(vec2 p,out vec2 id,out vec2 within,out float turned){
        const float n=6.;vec2 q=floor(p),f=p-q;float k=mod(q.x-q.y,2.*n);
        if(k<n){id=vec2(q.x-k,q.y);within=vec2(k+f.x,f.y);turned=0.;}
        else{float up=2.*n-1.-k;id=vec2(q.x+.5,q.y-up);within=vec2(up+f.y,f.x);turned=1.;}
      }`],
    ['=map_fragment', /* glsl */`
      vec2 at=vPlace.xz;const float wide=7.4;
      vec2 p=mat2(.70711,.70711,-.70711,.70711)*at/wide;
      vec2 id,within;float turned;board(p,id,within,turned);
      vec2 pick=vec2(hash21(id+3.),hash21(id+31.));
      vec2 uv=within*wide/43.+pick*vec2(7.,5.);
      vec3 plank=texture2D(oak,uv).rgb;
      vec3 close_=texture2D(oak,within*wide/9.7+pick.yx*3.).rgb;
      plank*=mix(1.,dot(close_,vec3(.45))/.20,.38);
      plank*=vec3(1.02,.76,.54)*mix(.66,1.16,pick.y);
      vec2 rim=min(within,vec2(6.,1.)-within)*wide;float seam=min(rim.x,rim.y);
      float gap=1.-smoothstep(.02,.075,seam);
      plank*=1.-.74*gap;
      float worn=noise2(at*.11)*.6+noise2(at*.5+7.)*.4;
      plank*=mix(.84,1.08,worn);
      diffuseColor.rgb=plank;`],
    ['roughnessmap_fragment', 'roughnessFactor=.33+.22*(1.-worn)+.3*gap;'],
    ['normal_fragment_maps', /* glsl */`
      vec2 g=(texture2D(grain,uv).xy*2.-1.)*.42;
      // Boards never lie quite level, so each one catches the fire in its own way.
      g+=(pick-.5)*.045;
      vec2 lay=turned>.5?vec2(g.y,g.x):vec2(g.x,g.y);
      lay=mat2(.70711,-.70711,.70711,.70711)*lay;
      normal=normalize((viewMatrix*vec4(lay.x,1.,lay.y,0.)).xyz);`],
    ['aomap_fragment', /* glsl */`
      float open=texture2D(openMap,(at+vec2(${HALF_X}.,${HALF_Z}.))/vec2(${HALF_X * 2}.,${HALF_Z * 2}.)).r*underCar(vPlace);
      reflectedLight.indirectDiffuse*=open;reflectedLight.indirectSpecular*=open*open;
      reflectedLight.directDiffuse*=mix(.6,1.,min(1.,open*1.5));
      // The light from the kitchen door has no shadow map: the car's shade is drawn out away from it.
      vec2 away=normalize(at-vec2(-172.,-14.));float nearDoor=smoothstep(-60.,-112.,at.x);
      float shade=min(underCar(vPlace),1.-(1.-underCar(vPlace-vec3(away.x,0.,away.y)*1.1))*.85);
      shade=min(shade,1.-(1.-underCar(vPlace-vec3(away.x,0.,away.y)*2.5))*.6);
      reflectedLight.directDiffuse*=mix(1.,.22+.78*shade,nearDoor);reflectedLight.directSpecular*=mix(1.,shade,nearDoor);`],
  ]);
  const mesh = new T.Mesh(new T.PlaneGeometry(HALF_X * 2 + 60, HALF_Z * 2 + 120).rotateX(-Math.PI / 2).translate(0, 0, 40), material);
  mesh.receiveShadow = true;
  mesh.name = 'floor';
  return mesh;
}
