// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// The bathroom floor, dry at both ends and under water between them, and the beach of bath salt on it.
import * as T from 'three';
import {HALF_X, HALF_Z, bed, salt, start, towelEdge} from './bath';
import {contact, contactGlsl, noiseGlsl, patch} from './glsl';
import {box} from './kit';
import {dice, smooth} from './place';
import {seaGlsl, underGlsl, type Sea} from './sea';
import type {Area} from './tracks';

/** Where wheels leave prints. */
export const printed: Area = {x: -HALF_X, z: -HALF_Z, w: HALF_X * 2, h: HALF_Z * 2};
const over = `(P+vec2(${HALF_X}.,${HALF_Z}.))/vec2(${HALF_X * 2}.,${HALF_Z * 2}.)`;

export function buildShore(sea: Sea, trail: T.Texture, phone: boolean) {
  const group = new T.Group(), marks = {trail: {value: trail}};

  // Tiles: hexagons of white glaze, and among them flowers of petrol blue -------------------------
  const cell = phone ? 1.5 : 1, tiles = new T.PlaneGeometry(HALF_X * 2 + 16, HALF_Z * 2 + 16, Math.round((HALF_X * 2 + 16) / cell), Math.round((HALF_Z * 2 + 16) / cell)).rotateX(-Math.PI / 2);
  const p = tiles.getAttribute('position');
  // The towel is drawn on its own, so the tiles stay below it.
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, bed(x, z) - .5 * smooth(-3, 0, towelEdge(x, z))); }
  const glaze = new T.MeshPhysicalMaterial({color: 0xffffff, roughness: .2, specularIntensity: .9});
  patch(glaze, 'mosaic', {...sea.uniforms, ...marks, ...contact}, [
    ['common', 'varying vec3 vPlace;'], ['begin_vertex', 'vPlace=transformed;'],
  ], [
    ['common', noiseGlsl + seaGlsl + underGlsl + contactGlsl + /* glsl */`
      varying vec3 vPlace;uniform sampler2D trail;
      // The hexagon that a place lies in: its middle in xy, the distance to its rim in z.
      vec3 hexagon(vec2 p){const vec2 s=vec2(1.,1.7320508);vec4 c=floor(vec4(p,p-vec2(.5,1.))/s.xyxy)+.5;
        vec4 h=vec4(p-c.xy*s,p-(c.zw+.5)*s);bool near=dot(h.xy,h.xy)<dot(h.zw,h.zw);
        vec2 q=near?h.xy:h.zw,a=abs(q);return vec3(p-q,.5-max(dot(a,s*.5),a.x));}`],
    ['=map_fragment', /* glsl */`
      vec2 at=vPlace.xz;const float wide=5.4;
      vec3 tile=hexagon(at/wide);vec2 id=floor(tile.xy*4.+.5);
      vec3 flower=hexagon(tile.xy/7.);float petal=length(tile.xy-flower.xy*7.);
      float pick=hash21(id+3.),turn=hash21(id+31.);
      vec3 glazed=mix(vec3(.60,.62,.575),vec3(.74,.73,.67),pick);
      glazed=mix(glazed,mix(vec3(.030,.135,.165),vec3(.055,.20,.225),pick),step(petal,1.2));
      glazed=mix(glazed,vec3(.50,.27,.075),step(petal,.3));
      // Glaze runs together a little and is thinner at the rim.
      glazed*=.90+.20*noise2(at*.9+pick*40.);
      float seam=tile.z*wide,gap=1.-smoothstep(.10,.17,seam);glazed*=mix(1.10,1.,smoothstep(.15,.42,seam));
      float height=vPlace.y-surfAt(at),wet=smoothstep(.34,.02,height+.25*noise2(at*.4));
      vec4 print=texture2D(trail,${over.replace('P', 'at')});
      vec3 grout=mix(vec3(.33,.33,.30),vec3(.15,.16,.15),max(wet,print.b))*(.8+.4*noise2(at*6.));
      // Lime where the sea has stood and dried.
      float lime=smoothstep(.05,.0,abs(height-.42-.16*noise2(at*.35)))*.35*(1.-wet);
      diffuseColor.rgb=mix(glazed,grout,gap)*(1.-.10*wet)+lime*.10;`],
    ['roughnessmap_fragment', 'roughnessFactor=mix(mix(.16+.14*noise2(at*.35+9.),.07,max(wet,print.b*.9)),mix(.85,.35,wet),gap);'],
    ['normal_fragment_maps', /* glsl */`{
      // No tile lies quite level, and each is a little rounded.
      vec2 lean=(vec2(pick,turn)-.5)*.030,out_=normalize(at/wide-tile.xy+1e-4)*(1.-smoothstep(.12,.42,seam))*.26*(1.-gap);
      vec3 up=normalize(vec3(lean.x+out_.x,1.,lean.y+out_.y));
      up=normalize(up+vec3(noise2(at*2.3)-.5,0.,noise2(at*2.3+7.)-.5)*.05*max(wet,print.b));
      normal=normalize(normal+(viewMatrix*vec4(up-vec3(0.,1.,0.),0.)).xyz);}`],
    ['aomap_fragment', /* glsl */`
      float open=floorAt(at).a*underCar(vPlace);
      reflectedLight.indirectDiffuse*=open;reflectedLight.indirectSpecular*=open*open;reflectedLight.directDiffuse*=mix(.45,1.,open);
      vec4 sunk=through(vPlace,normalize(cameraPosition-vPlace));
      reflectedLight.directDiffuse*=sunk.rgb*sunk.w;reflectedLight.indirectDiffuse*=sunk.rgb*mix(1.,sunk.w,.75);
      float dry=smoothstep(.12,-.02,seaTop(at)-vPlace.y);reflectedLight.directSpecular*=dry;reflectedLight.indirectSpecular*=dry;`],
  ]);
  const floor = new T.Mesh(tiles, glaze);
  floor.receiveShadow = true;
  group.add(floor);

  // Bath salt -------------------------------------------------------------------------------------
  const X = -HALF_X, Z = 22, W = 62, D = HALF_Z - Z, fine = phone ? .5 : .28, heap = new T.PlaneGeometry(W, D, Math.round(W / fine), Math.round(D / fine)).rotateX(-Math.PI / 2).translate(X + W / 2, 0, Z + D / 2);
  const q = heap.getAttribute('position'), much = new Float32Array(q.count);
  for (let i = 0; i < q.count; i++) { const x = q.getX(i), z = q.getZ(i), m = salt(x, z); much[i] = m; q.setY(i, bed(x, z) + m * .55 - .02); }
  heap.setAttribute('much', new T.BufferAttribute(much, 1));
  heap.computeVertexNormals();
  const rut = `texture2D(trail,${over.replace('P', 'P_')})`;
  const crystal = new T.MeshPhysicalMaterial({color: 0xffffff, roughness: .42, specularIntensity: .55});
  patch(crystal, 'salt', {...sea.uniforms, ...marks, ...contact}, [
    ['common', 'attribute float much;varying float vMuch;varying vec3 vPlace;uniform sampler2D trail;'],
    ['begin_vertex', `vMuch=much;{vec4 t=${rut.replace('P_', 'position.xz')};transformed.y+=min(much*.5,.42)*(-.85*t.r+.42*t.g);}vPlace=transformed;`],
  ], [
    ['common', noiseGlsl + seaGlsl + underGlsl + contactGlsl + /* glsl */`
      varying float vMuch;varying vec3 vPlace;uniform sampler2D trail;
      // One grain: how near its middle, and a number of its own.
      vec3 grain(vec2 p){vec2 i=floor(p),q=fract(p);float a=9.;vec2 which=i;
        for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 c=vec2(x,y);vec2 o=c+vec2(hash21(i+c),hash21(i+c+57.))-q;vec2 e=abs(o);float d=max(e.x,e.y)*.7+length(o)*.4;if(d<a){a=d;which=i+c;}}
        return vec3(a,hash21(which+5.),hash21(which+91.));}`],
    ['=map_fragment', /* glsl */`
      vec2 at=vPlace.xz;vec3 a=grain(at*4.6),b=grain(at*9.7+20.);
      if(vMuch*2.4<a.x*.9+a.y*.35)discard;
      vec4 print=texture2D(trail,${over.replace('P', 'at')});
      vec3 tint=mix(vec3(.80,.72,.69),vec3(.86,.45,.43),smoothstep(.55,1.,a.y)*.8);
      tint=mix(tint,vec3(.42,.62,.66),smoothstep(.965,.97,a.z));
      float wet=smoothstep(.55,.15,vPlace.y-surfAt(at)+.2*noise2(at*.7));
      diffuseColor.rgb=tint*(.34+.78*smoothstep(.66,.12,a.x))*(.86+.24*b.y)*mix(1.,.78,wet)*mix(1.,.84,print.r);`],
    ['roughnessmap_fragment', 'roughnessFactor=mix(.44,.16,wet)+.16*a.z;'],
    ['normal_fragment_maps', /* glsl */`{
      vec3 tip=vec3(a.y-.5,0.,a.z-.5)*mix(1.15,.55,print.r)+vec3(b.y-.5,0.,b.z-.5)*.7;
      normal=normalize(normal+(viewMatrix*vec4(tip,0.)).xyz);}`],
    ['aomap_fragment', /* glsl */`
      float open=mix(floorAt(at).a,1.,.25)*underCar(vPlace)*(.55+.45*smoothstep(.7,.1,a.x));
      reflectedLight.indirectDiffuse*=open;reflectedLight.indirectSpecular*=open;reflectedLight.directDiffuse*=mix(.5,1.,open);
      vec4 sunk=through(vPlace,normalize(cameraPosition-vPlace));reflectedLight.directDiffuse*=sunk.rgb*sunk.w;reflectedLight.indirectDiffuse*=sunk.rgb;`],
  ]);
  const beach = new T.Mesh(heap, crystal);
  beach.receiveShadow = true;
  group.add(beach);

  // Whole crystals on top of it.
  const random = dice(44), count = phone ? 1800 : 5200, clear = new T.MeshPhysicalMaterial({color: 0xffffff, roughness: .20, clearcoat: .4, transparent: true, opacity: .80});
  patch(clear, 'crystal', {...marks}, [
    ['common', 'uniform sampler2D trail;'],
    ['begin_vertex', `{vec2 P_=instanceMatrix[3].xz;vec4 t=${rut};transformed*=mix(1.,.72,t.r);transformed.y-=t.r*.42/max(.2,length(instanceMatrix[1].xyz));}`],
  ], []);
  const stones = new T.InstancedMesh(box(1, .82, .9, .16, 1), clear, count), m = new T.Matrix4(), turn = new T.Quaternion(), way = new T.Euler(), color = new T.Color();
  for (let i = 0; i < count;) {
    const x = X + random() * W, z = Z + random() * D, much = salt(x, z);
    if (much * 1.3 < random() ** 2 + .04) continue;
    // None of them so big that the car would stand in it.
    const lane = smooth(2.2, 5, Math.abs(z - start.z)) * smooth(0, 1, Math.max(0, Math.hypot(x - start.x, z - start.z) - 3.4)), s = .10 + (.05 + .34 * lane) * random() ** 3.2;
    m.compose(new T.Vector3(x, bed(x, z) + much * .55 + s * .22, z), turn.setFromEuler(way.set(random() * 6, random() * 6, random() * 6)), new T.Vector3(s * (.8 + .5 * random()), s * (.7 + .5 * random()), s));
    stones.setMatrixAt(i, m);
    const k = random(); stones.setColorAt(i++, color.set(k > .97 ? 0x8fd0d8 : k > .66 ? 0xf0aaa8 : k > .4 ? 0xf5d3cd : 0xf7f1ee).multiplyScalar(.8 + .3 * random()));
  }
  stones.castShadow = stones.receiveShadow = true;
  group.add(stones);
  return group;
}
