// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { packaging, products, selections, type Product } from './labels';
import type { Kit } from './geometry';

// Radius and elevation in mm. Rings describe the feet, grip, rolled can seams,
// clear headspace, tamper seal and lid, without a second overlapping label mesh.
type Profile = [number, number][];
export function profile(shape: Product[2]): Profile {
  if (shape === 'can' || shape === 'slim') {
    const h = shape === 'slim' ? 168 : 127,
      r = shape === 'slim' ? 30 : 34;
    return [
      [0, 2],
      [r - 6, 0],
      [r - 4, 1],
      [r - 3, 5],
      [r, 10],
      [r, 13],
      [r, h - 12],
      [r, h - 10],
      [r - 3, h - 6],
      [r - 3, h - 4],
      [r - 2, h - 4],
      [r - 2, h - 1],
      [r - 3, h],
      [r - 5, h],
      [r - 6, h - 3],
      [0, h - 3],
    ];
  }
  if (shape === 'coffee') {
    return [
      [0, 2],
      [28, 0],
      [30, 2],
      [30, 6],
      [34, 11],
      [34, 14],
      [34, 117],
      [34, 119],
      [33, 123],
      [31, 126],
      [21, 136],
      [20, 139],
      [20, 141],
      [21, 141],
      [21, 145],
      [21, 146],
      [22, 147],
      [22, 162],
      [21, 164],
      [0, 164],
    ];
  }
  const h = { water: 240, tea: 219, fruit: 182, sport: 227, soda: 235, latte: 199 }[shape];
  const base: Profile = [
    [0, 6],
    [17, 4],
    [23, 0],
    [29, 1],
    [33, 4],
    [35, 11],
    [35, 15],
    [34, 17],
    [34, 20],
    [35, 22],
  ];
  if (shape === 'soda')
    base.push([34, 28], [31, 46], [30, 53], [30, 61], [33, 78], [35, 95], [35, h - 80], [34, h - 69]);
  else if (shape === 'water' || shape === 'tea') {
    for (const y of [25, 32, 39, 46]) base.push([35, y], [33, y + 2], [35, y + 4]);
    base.push([35, 56], [35, h - 82], [34, h - 79], [34, h - 77], [35, h - 75], [35, h - 67]);
  } else base.push([36, 32], [36, h - 78], [35, h - 66]);
  const shoulder = shape === 'tea' || shape === 'latte' || shape === 'fruit';
  return [
    ...base,
    [35, h - 62],
    [34, h - 56],
    [shoulder ? 30 : 27, h - 47],
    [18, h - 36],
    [14, h - 31],
    [14, h - 28],
    [18, h - 27],
    [18, h - 25],
    [14, h - 24],
    [14, h - 23],
    [16, h - 22],
    [16, h - 19],
    [15, h - 18],
    [16, h - 17],
    [16, h - 2],
    [15, h],
    [0, h],
  ];
}

function bottle(id: number) {
  const [, , shape, , , , liquid, lid] = products[id];
  const rings = profile(shape);
  const h = rings[rings.length - 1][1] + (shape === 'can' || shape === 'slim' ? 3 : 0);
  const can = shape === 'can' || shape === 'slim',
    metal = can || shape === 'coffee';
  const low = can ? 9 : shape === 'water' ? 54 : shape === 'soda' ? 60 : shape === 'tea' ? 47 : 15;
  const high = can ? h - 10 : metal ? 119 : h - (shape === 'water' ? 82 : shape === 'soda' ? 68 : 56);
  const g = new T.LatheGeometry(
    rings.map(([r, y]) => new T.Vector2(r / 1000, y / 1000)),
    32,
    -Math.PI / 2,
  );
  const { uv } = g.attributes;
  const pattern: number[] = [],
    fill: number[] = [],
    caps: number[] = [];
  const volume = new T.Color(liquid),
    cap = new T.Color(lid);
  for (let i = 0; i < uv.count; i++) {
    const y = rings[i % rings.length][1];
    uv.setY(i, y / h);
    pattern.push(id, (y - low) / (high - low), metal ? 1 : 0, can ? 128 : y - (h - 22));
    fill.push(volume.r, volume.g, volume.b);
    caps.push(cap.r, cap.g, cap.b);
  }
  g.setAttribute('pattern', new T.Float32BufferAttribute(pattern, 4));
  g.setAttribute('liquid', new T.Float32BufferAttribute(fill, 3));
  g.setAttribute('lid', new T.Float32BufferAttribute(caps, 3));
  return g;
}

// Shelf lights: the brushed can and moulded PET use different reflection widths.
// The atlas follows the cylindrical UVs through every camera angle.
const finish = new T.ShaderMaterial({
  uniforms: { atlas: { value: packaging() } },
  vertexShader: `
 attribute vec4 pattern; attribute vec3 liquid,lid;
 varying vec2 wrapUV;
 varying vec4 sku;
 varying vec3 nrm,body,cap,eye;
 void main(){
   wrapUV=uv;sku=pattern;body=liquid;cap=lid;
   nrm=normal;eye=cameraPosition-position;
   gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
 }`,
  fragmentShader: `
 uniform sampler2D atlas;
 varying vec2 wrapUV;
 varying vec4 sku;
 varying vec3 nrm,body,cap,eye;
 float lobe(float a,float b,float spread){return exp(-spread*(a-b)*(a-b));}
 void main(){
   vec3 N=normalize(nrm),V=normalize(eye),R=reflect(-V,N);
   float incidence=max(dot(N,V),0.);
   float y=wrapUV.y;
   bool metal=sku.z>.5;
   bool can=sku.w>100.;
   float head=step(.0,sku.w);
   float label=step(0.,sku.y)*step(sku.y,1.);
   vec2 cell=vec2(mod(sku.x,4.),5.-floor(sku.x/4.));
   vec2 q=clamp(vec2(wrapUV.x,sku.y),.006,.994);
   vec3 pigment=texture2D(atlas,(cell+q)/vec2(4.,6.)).rgb;
   float edge=pow(1.-incidence,2.);
   // Curved shoulders and the ring above the bottom catch light transmitted from behind.
   vec3 pet=mix(body,vec3(.30,.50,.67),smoothstep(.78,.86,y)*.74);
   pet*=.39+.61*incidence+.34*abs(N.y)+.57*edge;
   pet+=vec3(.39,.72,.97)*(.34*edge+.34*abs(N.y)+lobe(y,.84,15800.)*.36);
   pet+=body*.93*lobe(y,.046,1256.);
   vec3 paint=metal?vec3(.58,.59,.66):pet;
   if(!can&&head>.5){
     float ridge=.81+.16*cos(wrapUV.x*276.46);
     paint=cap*mix(ridge,1.,smoothstep(.4,.78,N.y));
     paint*=1.-.51*lobe(sku.w,4.,.93);
   }
   paint=mix(paint,pigment,label);
   float shelf=.47+.36*N.x+.09*N.y-.14*N.z;
   float side=.94-.79*edge;
   vec3 c=paint*shelf*side*vec3(.95,1.05,1.11);
   float spec=metal?1.:.81;
   float gloss=1.-.75*head*(can?0.:1.);
   float stripe=lobe(R.z,.66,182.)+.75*lobe(R.z,-.75,370.);
   float soft=.24*lobe(R.z,.39,15.)+.16*lobe(R.z,-.65,19.);
   float led=lobe(R.y,.85,190.)+lobe(R.y,-.74,320.)*.56;
   c+=vec3(.79,.925,1.)*spec*gloss*((stripe*.63+soft*.52)*max(R.x,0.)+.83*led+.14*edge);
   c+=vec3(.38,.67,1.)*edge*.18;
   c*=.41+.59*smoothstep(.003,.115,y);
   gl_FragColor=vec4(c,1.);
 }`,
});
export const spacing = 0.091;
export const shelf = (row: number) => 1.484 - row * 0.328;
export const machineZ = [-6.88, -8.18];
export function stock(k: Kit) {
  const items: T.BufferGeometry[] = [];
  const shapes = products.map((_, n) => bottle(n));
  for (const [j, rows] of selections.entries())
    for (const [r, row] of rows.entries())
      for (const [i, id] of row.entries()) {
        const geometry = shapes[id].clone();
        geometry.rotateY(0.13 * Math.sin(id * 2.31 + i * 1.77 + j * 0.64));
        geometry.translate(0.641, shelf(r) + 0.048, machineZ[j] + (5.5 - i) * spacing);
        items.push(geometry);
      }
  // Geometry is static, so the whole assortment can share one draw call and one atlas.
  const merged = mergeGeometries(items);
  if (!merged) throw new Error('Failed to assemble the drinks display.');
  k.put(merged, finish, 0, 0, 0, 1, 1, 1);
}
