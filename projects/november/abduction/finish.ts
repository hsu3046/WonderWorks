// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc. (https://www.aib.vote)
import * as T from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { material, mesh, random, tex } from './runtime/studio';

// Tileable height, aggregate and fine grain. Share the same field across the
// paving, peeling enamel and cloud layers without fetching any image assets.
const size = 512;
const rng = random(971);
const field = new Float32Array(size * size);
for (let cells = 4; cells <= size; cells *= 2) {
  const grid = Float32Array.from({ length: cells * cells }, () => rng() - 0.5);
  const at = (x: number, y: number) => grid[(y % cells) * cells + (x % cells)]!;
  const fade = (v: number) => v * v * (3 - 2 * v);
  const scale = cells / size;
  const gain = 0.32 * (cells / 4) ** -0.19;
  for (let y = 0; y < size; y++) {
    const j = Math.floor(y * scale),
      v = fade(y * scale - j);
    for (let x = 0; x < size; x++) {
      const i = Math.floor(x * scale),
        u = fade(x * scale - i);
      const low = T.MathUtils.lerp(at(i, j), at(i + 1, j), u);
      const high = T.MathUtils.lerp(at(i, j + 1), at(i + 1, j + 1), u);
      field[y * size + x] += T.MathUtils.lerp(low, high, v) * gain;
    }
  }
}
const noise = tex(size, size, (c) => {
  const data = c.createImageData(size, size);
  for (let i = 0; i < field.length; i++) {
    const j = i * 4;
    data.data[j] = 128 + field[i]! * 255;
    data.data[j + 1] = rng() * 255;
    data.data[j + 2] = rng() * 255;
    data.data[j + 3] = 255;
  }
  c.putImageData(data, 0, 0);
});
noise.wrapS = noise.wrapT = T.RepeatWrapping;
noise.colorSpace = T.NoColorSpace;
export const weather = noise;

// Distance to a panel edge depends only on the shared atlas dimensions.
const edgeWear = Float64Array.from({ length: size / 2 }, (_, i) => Math.exp(-i * 0.16));
export function enamel(base: string, wear: number, seed: number, wood = false) {
  const r = random(seed);
  const rgb = new T.Color(base).convertLinearToSRGB();
  const map = tex(size, size, (c) => {
    const pixels = c.createImageData(size, size);
    const shift = Math.floor(r() * field.length);
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        const i = y * size + x;
        const n = field[(i + shift) % field.length]!;
        const streak = field[(Math.floor(y / 9) * size + x + shift) % field.length]!;
        const g = r() - 0.5;
        const edge = edgeWear[Math.min(x, y, size - 1 - x, size - 1 - y)]!;
        const corroded = n + 0.48 * streak + g * 0.16 + edge * 0.18 > 0.53 - wear;
        const light =
          255 * (0.95 + (0.32 + wear * 2.4) * (n + 0.2 * g + streak * (wood ? 1.4 : 0.43)) - edge * 0.18);
        const rust = corroded ? 0.26 + r() * 0.23 : 1;
        const j = i * 4;
        pixels.data[j] = rgb.r * light * rust + (corroded ? 35 : 0);
        pixels.data[j + 1] = rgb.g * light * rust;
        pixels.data[j + 2] = rgb.b * light * rust;
        pixels.data[j + 3] = 255;
      }
    c.putImageData(pixels, 0, 0);
    if (wood) {
      c.fillStyle = 'rgba(32,18,8,.23)';
      for (let i = 0; i < 800; i++) c.fillRect(r() * size, r() * size, r() * 130, 1);
    }
  });
  map.anisotropy = 4;
  map.wrapS = map.wrapT = T.RepeatWrapping;
  const m = material('#ffffff', wood ? 0.86 : 0.61, 0.12);
  m.map = m.bumpMap = map;
  m.bumpScale = 0.022;
  return m;
}

// Small fittings, lamp bulbs and facial details project to only a few pixels.
// Keep the same smooth normals with a smaller shared sphere.
const fitting = new T.SphereGeometry(1, 12, 8);
export function detail(
  parent: T.Object3D,
  mat: T.Material,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
) {
  const part = mesh(parent, fitting, mat, x, y, z);
  part.scale.set(w, h, d);
  return part;
}

// Static geometry sharing a material can use one draw in each of the main
// and mirror passes. Keep all moving parts and translucent layers separate.
export function batch(parent: T.Group) {
  const buckets = new Map<T.Material, Map<T.BufferGeometry, T.Mesh[]>>();
  parent.traverse((o) => {
    if (!(o instanceof T.Mesh) || o instanceof T.InstancedMesh || o.material.transparent) return;
    const group = buckets.get(o.material) ?? new Map<T.BufferGeometry, T.Mesh[]>();
    buckets.set(o.material, group);
    const list = group.get(o.geometry) ?? [];
    group.set(o.geometry, list);
    list.push(o);
  });
  parent.updateWorldMatrix(true, true);
  const inverse = parent.matrixWorld.clone().invert();
  const local = new T.Matrix4();
  for (const [mat, groups] of buckets)
    for (const [geometry, objects] of groups) {
      if (objects.length < 3) continue;
      const instances = new T.InstancedMesh(geometry, mat, objects.length);
      objects.forEach((o, i) => {
        instances.setMatrixAt(i, local.multiplyMatrices(inverse, o.matrixWorld));
        o.removeFromParent();
      });
      parent.add(instances);
    }
}

export function paving(scene: T.Scene) {
  const ground = new Reflector(new T.PlaneGeometry(139, 145), {
    textureWidth: 640,
    textureHeight: 448,
    multisample: 0,
    clipBias: 0.002,
    shader: {
      name: 'Rain-dark asphalt',
      uniforms: {
        tDiffuse: { value: null },
        textureMatrix: { value: null },
        color: { value: null },
        field: { value: noise },
      },
      vertexShader: `
        uniform mat4 textureMatrix;
        varying vec4 reflected;
        varying vec2 p;
        void main(){
          reflected=textureMatrix*vec4(position,1.);
          p=(modelMatrix*vec4(position,1.)).xz;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader: `
        uniform sampler2D tDiffuse,field;
        varying vec4 reflected;
        varying vec2 p;
        float sq(vec2 v){return dot(v,v);}
        float contact(vec2 center, vec2 halfSize) {
          vec2 outside=max(abs(p-center)-halfSize,0.);
          return .13+.87*smoothstep(0.,.72,length(outside));
        }
        void main(){
          vec3 coarse=texture2D(field,p*.12).rgb;
          vec3 aggregate=texture2D(field,p*.57).rgb;
          vec3 grain=texture2D(field,p*1.63).rgb;
          float cracks=aggregate.r-.5;
          float relief=coarse.r*.65+aggregate.r*.28+grain.r*.07;
          float wet=smoothstep(.46,.59,relief);
          float road=smoothstep(12.,12.18,p.x+.24*cracks);
          float verge=smoothstep(10.3,11.8,p.x+relief)* (1.-road);
          wet*=(1.-.85*verge)*(1.-.69*road);
          vec2 eye=p-cameraPosition.xz;
          float dist=length(eye);
          vec2 bumps=(aggregate.gb-.5)*.85+(grain.gb-.5)*.45
             +vec2(cracks,grain.r-.5)*1.2+(coarse.gb-.5)*.23;
          vec2 smear=vec2(.031,.095)*(1.-.86*wet);
          vec2 uv=reflected.xy/reflected.w+bumps*smear;
          vec3 mirror=texture2D(tDiffuse,uv).rgb*.36;
          for(int i=1;i<=3;i++){
            vec2 d=vec2(.17*sin(float(i)*4.),.18*float(i))*smear;
            mirror+=.10667*(texture2D(tDiffuse,uv+d).rgb+texture2D(tDiffuse,uv-d).rgb);
          }
          // Separate old concrete slabs from the tarred highway and its broken centre stripe.
          vec2 joint=abs(fract(p/3.15+.003*cracks)-.5);
          float seam=smoothstep(.0005,.004,min(joint.x,joint.y)+.12*road);
          float stripe=(1.-smoothstep(.026,.07,abs(p.x-16.+.047*cracks)))*step(.62,fract(p.y/6.));
          float line=1.-smoothstep(.03,.068,abs(p.x-12.38+.06*cracks));
          vec3 stone=mix(vec3(.036,.033,.03),vec3(.024,.021,.024),road);
          stone+=vec3(.035,.022,.01)*verge+vec3(.087,.062,.031)*stripe+vec3(.057)*line;
          vec2 post=vec2(13.-p.x,mod(p.y+4.6-5.,9.2)-4.6);
          vec2 shop=p-vec2(-6.9,-.6);
          vec2 island=vec2(p.x-4.3,abs(p.y-.5)-3.35);
          stone+=vec3(.059,.036,.02)*exp(-sq(post)*.085)
                +vec3(.23,.105,.034)*(exp(-sq(shop)*.42)+exp(-sq(shop+vec2(2.89,0.))*.54))
                +vec3(.054,.052,.042)*exp(-sq(island)*.13);
          // The reflected sodium bulbs would be subpixel-sized in the mirror target.
          vec2 hit=p+eye*6.55/cameraPosition.y;
          vec2 lamp=vec2(hit.x-12.84,mod(hit.y-5.+4.6,9.2)-4.6);
          vec2 dir=normalize(eye);
          vec2 streak=vec2(dot(lamp,vec2(-dir.y,dir.x))*.86,dot(lamp,dir)*.21);
          float shine=exp(-sq(streak+bumps*.83)*1.55)*smoothstep(0.,2.,dot(eye,eye))*(1.-smoothstep(19.,61.,abs(hit.y)));
          float ao=contact(vec2(-4.,-3.8),vec2(5.98,2.62))
              *contact(vec2(-.04,.84),vec2(1.83,.74))
              *contact(vec2(-6.75,-.53),vec2(.77,.46))
              *(.16+.84*smoothstep(0.,.72,length(max(abs(island)-vec2(.8,1.24),0.))));
          float grit=.95+cracks*1.6+.51*(grain.g-.5)+.72*(coarse.r-.5);
          vec3 c=stone*mix(grit,1.,.44*road)*(.45+.55*seam)*(1.-.4*wet);
          // A thin film of water catches more sky at grazing angles.
          float grazing=1.-cameraPosition.y/max(.1,length(vec3(eye,cameraPosition.y)));
          c+=min(mirror,vec3(2.5))*(.08+(.32+.16*grazing*grazing)*wet)+shine*vec3(1.14,.74,.47)*(.13+.71*wet);
          c=mix(c*ao,vec3(.087,.078,.08),smoothstep(14.,60.,dist));
          gl_FragColor=vec4(c,1.);
        }`,
    },
  });
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.006;
  scene.add(ground);
}
