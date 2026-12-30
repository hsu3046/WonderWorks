// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc. https://www.aib.vote
// Trees grown branch by branch. Near ones keep their leaves, far ones are flat pictures of the
// same trees that carry normals and thickness, so the sun still models them.
import * as T from 'three';
import { caster, env, matter, type Noise, type Shadows } from './env';
import { BARN, type Land } from './land';

type Kind = 'oak' | 'ash' | 'birch' | 'spruce' | 'bush';
interface Spec { height: number; trunk: number; crown: number; first: number; leaf: number; size: number; cell: number; leaves: number; tint: T.Color; bark: T.Color; droop: number }
const SPECS: Record<Kind, Spec> = {
  oak: { height: 8.6, trunk: .27, crown: 3.9, first: .24, leaf: 2900, size: .60, cell: 0, leaves: 1, tint: new T.Color(.078, .122, .024), bark: new T.Color(.62, .54, .46), droop: .1 },
  ash: { height: 10.4, trunk: .22, crown: 3.1, first: .30, leaf: 2500, size: .58, cell: 0, leaves: 1, tint: new T.Color(.092, .134, .028), bark: new T.Color(.70, .64, .56), droop: .1 },
  birch: { height: 9.8, trunk: .13, crown: 2.0, first: .26, leaf: 1900, size: .50, cell: 1, leaves: 1, tint: new T.Color(.112, .152, .032), bark: new T.Color(2.3, 2.2, 2.0), droop: .55 },
  spruce: { height: 12.5, trunk: .19, crown: 2.3, first: .08, leaf: 1500, size: .95, cell: 2, leaves: 1, tint: new T.Color(.038, .068, .024), bark: new T.Color(.55, .44, .36), droop: .35 },
  bush: { height: 1.25, trunk: .03, crown: 1.05, first: .05, leaf: 620, size: .30, cell: 3, leaves: 1, tint: new T.Color(.070, .115, .022), bark: new T.Color(.5, .42, .34), droop: 0 },
};
/** Height of each picture in trunk heights, so that no bough is cut off. */
const FRAME: Record<Kind, number> = { oak: 1.40, ash: 1.26, birch: 1.22, spruce: 1.12, bush: 1 };
const random = (seed: number) => () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;

/** Four sprays: broad lobed leaves, small birch leaves, needles and round bush leaves. */
function leafAtlas(): T.CanvasTexture {
  const size = 1024, half = size / 2, canvas = document.createElement('canvas'); canvas.width = canvas.height = size;
  const g = canvas.getContext('2d')!, rnd = random(77);
  const leaf = (x: number, y: number, a: number, l: number, w: number, tone: number, lobes: number) => {
    g.save(); g.translate(x, y); g.rotate(a);
    const outline = () => { g.beginPath(); g.moveTo(0, 0); for (const s of [1, -1]) { const steps = 14; for (let i = s > 0 ? 0 : steps; s > 0 ? i <= steps : i >= 0; i += s) { const t = i / steps, r = Math.sin(Math.PI * Math.min(1, t * .92 + .05)) ** .8 * w * (1 + (lobes ? .24 * Math.sin(t * Math.PI * lobes * 2) : 0)); g.lineTo(t * l, s * r); } } g.closePath(); };
    const shade = g.createLinearGradient(0, -w, 0, w), c = (k: number) => { const v = Math.round(255 * Math.min(1, tone * k)); return `rgb(${v},${v},${v})`; };
    shade.addColorStop(0, c(.82)); shade.addColorStop(.48, c(1.02)); shade.addColorStop(.52, c(.74)); shade.addColorStop(1, c(.96)); g.fillStyle = shade; outline(); g.fill();
    g.strokeStyle = c(1.3); g.lineWidth = Math.max(1, l * .022); g.beginPath(); g.moveTo(0, 0); g.lineTo(l * .94, 0); for (let i = 1; i < 6; i++) for (const s of [1, -1]) { g.moveTo(l * i * .14, 0); g.lineTo(l * (i * .14 + .15), s * w * .62); } g.globalAlpha = .45; g.stroke(); g.restore();
  };
  const spray = (cx: number, cy: number, draw: (put: (x: number, y: number) => [number, number]) => void) => { g.save(); g.beginPath(); g.rect(cx + 3, cy + 3, half - 6, half - 6); g.clip(); draw((x, y) => [cx + half * (.5 + x), cy + half * (1 - y)]); g.restore(); };
  const twig = (points: [number, number][], w: number) => { g.strokeStyle = 'rgb(96,86,74)'; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); points.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); };
  const bough = (cx: number, cy: number, n: number, l: number, w: number, lobes: number) => spray(cx, cy, put => {
    for (let b = 0; b < 5; b++) {
      const s = b === 0 ? 0 : b % 2 ? 1 : -1, y0 = .04 + .13 * b, a = s * (.95 - .08 * b), len = b === 0 ? .9 : .50 - .05 * b, points: [number, number][] = [];
      for (let i = 0; i <= 8; i++) { const t = i / 8; points.push(put(Math.sin(a) * len * t + .03 * Math.sin(t * 5 + b), y0 + Math.cos(a) * len * t - .05 * t * t * Math.abs(s))); } twig(points, b ? 2.2 : 3.4);
      for (let i = 0; i < n; i++) { const t = .16 + .84 * (i + rnd() * .5) / n, p = points[Math.min(8, Math.floor(t * 8))]!, side = i % 2 ? 1 : -1, dir = -Math.PI / 2 + a + side * (.55 + rnd() * .6) * (i === n - 1 ? .1 : 1); leaf(p[0], p[1], dir, half * l * (.7 + .5 * rnd()), half * w * (.75 + .4 * rnd()), .52 + .30 * rnd(), lobes); }
    }
  });
  bough(0, 0, 11, .135, .036, 3); bough(half, 0, 15, .070, .026, 0);
  spray(0, half, put => { for (let b = 0; b < 15; b++) { const s = b === 0 ? 0 : b % 2 ? 1 : -1, y0 = b === 0 ? 0 : .02 + .058 * b, len = b === 0 ? .97 : .46 * (1 - (b / 15) ** 1.6) + .05, a = s * 1.02, points: [number, number][] = []; for (let i = 0; i <= 26; i++) { const t = i / 26; points.push(put(Math.sin(a) * len * t, y0 + Math.cos(a) * len * t - .10 * t * t * Math.abs(s))); } twig(points, 2); for (const [i, p] of points.entries()) for (const q of [-1, 1]) for (let k = 0; k < 2; k++) { const v = Math.round(95 + 105 * rnd()); g.strokeStyle = `rgb(${v},${v},${v})`; g.lineWidth = 2.5; const d = -Math.PI / 2 + a + q * (.75 + .3 * rnd()), l = half * (.034 + .012 * rnd()) * (i < 2 ? .6 : 1); g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(p[0] + Math.cos(d) * l, p[1] + Math.sin(d) * l); g.stroke(); } } });
  bough(half, half, 12, .088, .040, 0);
  // Spread the colour under the empty parts, or dark rims appear around every leaf from afar.
  const image = g.getImageData(0, 0, size, size), px = image.data;
  for (let i = 0; i < px.length; i += 4) if (px[i + 3]! < 250) { const a = px[i + 3]! / 255; for (let k = 0; k < 3; k++) px[i + k] = px[i + k]! * a + 150 * (1 - a); }
  const data = new T.DataTexture(new Uint8Array(px.buffer.slice(0) as ArrayBuffer), size, size, T.RGBAFormat); data.flipY = false; data.generateMipmaps = true; data.minFilter = T.LinearMipmapLinearFilter; data.magFilter = T.LinearFilter; data.anisotropy = 4; data.needsUpdate = true;
  return data as unknown as T.CanvasTexture;
}

interface Grown { wood: T.BufferGeometry; leaves: T.InstancedBufferGeometry; spec: Spec }
function grow(kind: Kind, seed: number): Grown {
  const spec = SPECS[kind], rnd = random(seed), p: number[] = [], n: number[] = [], uv: number[] = [], ix: number[] = [];
  const hang: { at: T.Vector3; dir: T.Vector3 }[] = [], up = new T.Vector3(0, 1, 0);
  const tube = (points: T.Vector3[], r0: number, r1: number, sides: number) => {
    const base = p.length / 3, u = new T.Vector3(), v = new T.Vector3(), d = new T.Vector3(); let run = 0;
    points.forEach((q, i) => {
      d.subVectors(points[Math.min(points.length - 1, i + 1)]!, points[Math.max(0, i - 1)]!).normalize(); if (i) run += q.distanceTo(points[i - 1]!);
      if (!i) u.set(1, 0, 0).cross(d).normalize(); u.addScaledVector(d, -u.dot(d)).normalize(); v.crossVectors(d, u);
      const t = i / (points.length - 1), r = r0 + (r1 - r0) * t ** .8;
      for (let s = 0; s <= sides; s++) { const a = s / sides * Math.PI * 2, c = Math.cos(a), e = Math.sin(a), flare = sides > 7 ? 1 + .75 * Math.exp(-q.y * 5) * (1 + .5 * Math.sin(a * 5 + 1)) : 1; p.push(q.x + (u.x * c + v.x * e) * r * flare, q.y + (u.y * c + v.y * e) * r, q.z + (u.z * c + v.z * e) * r * flare); n.push(u.x * c + v.x * e, u.y * c + v.y * e, u.z * c + v.z * e); uv.push(s / sides * Math.max(1, Math.round(r0 * 9)), run * .75); }
    });
    for (let i = 0; i < points.length - 1; i++) for (let s = 0; s < sides; s++) { const a = base + i * (sides + 1) + s, b = a + sides + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); }
  };
  const branch = (from: T.Vector3, dir: T.Vector3, length: number, r: number, level: number) => {
    const steps = level === 0 ? 14 : level === 1 ? 8 : 5, points = [from.clone()], d = dir.clone(), q = from.clone();
    for (let i = 1; i <= steps; i++) {
      const wild = level === 0 ? .055 : .17; d.x += (rnd() - .5) * wild; d.z += (rnd() - .5) * wild; d.y += (rnd() - .5) * wild + (kind === 'spruce' ? (level ? -.02 : 0) : level === 0 ? .02 : .055 - spec.droop * .16 * level); d.normalize(); q.addScaledVector(d, length / steps); points.push(q.clone());
    }
    tube(points, r, level === 0 ? r * .10 : r * .22, level === 0 ? 11 : level === 1 ? 6 : 4);
    const along = (t: number) => { const f = t * steps, i = Math.min(steps - 1, Math.floor(f)); return points[i]!.clone().lerp(points[i + 1]!, f - i); };
    if (level === 0) {
      const count = kind === 'spruce' ? 60 : kind === 'bush' ? 16 : kind === 'birch' ? 30 : 24;
      for (let i = 0; i < count; i++) {
        const t = spec.first + (1 - spec.first) * ((i + rnd() * .8) / count) ** (kind === 'spruce' ? 1 : .86) * .97, a = i * 2.39996 + rnd() * .7, k = (t - spec.first) / (1 - spec.first);
        const reach = kind === 'spruce' ? spec.crown * (1 - k) ** .85 + .12 : spec.crown * (.42 + .72 * Math.sin(Math.PI * Math.min(1, .20 + k * .72))) * (.8 + .4 * rnd()), lift = kind === 'spruce' ? -.10 + .4 * k : .34 + .75 * k;
        branch(along(t), new T.Vector3(Math.cos(a), lift, Math.sin(a)).normalize(), reach, r * (.42 - .26 * k), 1);
      }
      hang.push({ at: along(1), dir: up.clone() });
    } else if (level === 1 && kind !== 'spruce') {
      const count = kind === 'bush' ? 3 : 7;
      for (let i = 0; i < count; i++) { const t = .25 + .72 * (i + rnd()) / count, a = rnd() * Math.PI * 2; branch(along(t), dir.clone().multiplyScalar(.9).add(new T.Vector3(Math.cos(a) * .85, .28 - spec.droop * .8 + rnd() * .3, Math.sin(a) * .85)).normalize(), length * (.30 + .22 * rnd()), r * .36, 2); }
      for (let i = 0; i < 3; i++) { const t = .55 + .45 * i / 2; hang.push({ at: along(t), dir: d.clone() }); }
    } else for (let i = 0; i <= 5; i++) hang.push({ at: along(.12 + .88 * i / 5), dir: d.clone() });
  };
  branch(new T.Vector3(0, -.08, 0), up.clone(), spec.height, spec.trunk, 0);
  const wood = new T.BufferGeometry(); wood.setAttribute('position', new T.Float32BufferAttribute(p, 3)); wood.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); wood.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); wood.setIndex(ix);

  const count = spec.leaf, at = new Float32Array(count * 4), dir = new Float32Array(count * 4), out = new Float32Array(count * 4), v = new T.Vector3(), o = new T.Vector3(), middle = new T.Vector3(0, spec.height * (kind === 'spruce' ? .30 : .60), 0);
  for (let i = 0; i < count; i++) {
    const h = hang[Math.floor(rnd() * hang.length)]!, spread = kind === 'spruce' ? .10 : spec.size * .42; v.copy(h.at).add(o.set(rnd() - .5, rnd() - .5, rnd() - .5).multiplyScalar(spread * 2));
    if (kind === 'spruce') o.set(v.x, 0, v.z).normalize().multiplyScalar(1).add(new T.Vector3((rnd() - .5) * .7, -.16 + (rnd() - .5) * .25, (rnd() - .5) * .7)).normalize();
    else o.copy(h.dir).add(new T.Vector3(rnd() - .5, (rnd() - .5) - spec.droop, rnd() - .5).multiplyScalar(1.7)).normalize();
    at.set([v.x, v.y, v.z, spec.size * (.72 + .55 * rnd())], i * 4); dir.set([o.x, o.y, o.z, rnd() * 6.283], i * 4);
    const c = v.clone().sub(middle); if (kind === 'spruce') c.set(v.x, .28 * Math.hypot(v.x, v.z), v.z); const deep = Math.min(1, Math.hypot(c.x / spec.crown, c.y / (spec.height * .42), c.z / spec.crown)); c.normalize(); out.set([c.x, c.y, c.z, kind === 'spruce' ? .35 + .65 * Math.min(1, Math.hypot(v.x, v.z) / (spec.crown * (1 - v.y / spec.height) + .2)) : deep], i * 4);
  }
  const leaves = new T.InstancedBufferGeometry(); leaves.setAttribute('position', new T.Float32BufferAttribute([-.5, 0, 0, .5, 0, 0, -.5, .5, .06, .5, .5, .06, -.5, 1, -.03, .5, 1, -.03], 3)); leaves.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 1, 0, 0, .5, 1, .5, 0, 1, 1, 1], 2)); leaves.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4, 3, 5, 4]);
  leaves.setAttribute('aAt', new T.InstancedBufferAttribute(at, 4)); leaves.setAttribute('aDir', new T.InstancedBufferAttribute(dir, 4)); leaves.setAttribute('aOut', new T.InstancedBufferAttribute(out, 4)); leaves.instanceCount = count;
  leaves.boundingSphere = new T.Sphere(new T.Vector3(0, spec.height * .5, 0), spec.height * .66); wood.boundingSphere = leaves.boundingSphere.clone();
  return { wood, leaves, spec };
}

const SWAY = /* glsl */`
vec3 sway(vec3 p,vec3 base){vec3 w=windAt(base.xz);float h=max(0.,p.y-base.y);p.xz+=w.xy*h*h*.0016+vec2(-w.y,w.x)*sin(uTime*.9+base.x)*h*h*.0004;return p;}`;
const LEAF_V = /* glsl */`
in vec4 aAt,aDir,aOut;uniform float uCell;out vec3 vP,vN,vO;out vec2 vUv;out vec2 vL;
${SWAY}
void main(){
  vec3 d=aDir.xyz,s=normalize(cross(d,abs(d.y)>.9?vec3(1.,0.,0.):vec3(0.,1.,0.))),n=cross(s,d);float a=aDir.w;vec3 s2=s*cos(a)+n*sin(a),n2=n*cos(a)-s*sin(a);
  vec3 q=aAt.xyz+(s2*position.x+d*(position.y-.12)+n2*position.z)*aAt.w;
  vec3 base=(modelMatrix*vec4(0.,0.,0.,1.)).xyz,p=(modelMatrix*vec4(q,1.)).xyz;p=sway(p,base);
  vec3 w=windAt(p.xz);float f=sin(uTime*(4.+3.*fract(a))+a*9.+p.x)*.022*(.25+w.z)*position.y;p+=mat3(modelMatrix)*n2*f+vec3(w.x,0.,w.y)*.03*position.y;
  vP=p;vN=normalize(mat3(modelMatrix)*n2);vO=normalize(mat3(modelMatrix)*aOut.xyz);vUv=(uv+vec2(mod(uCell,2.),floor(uCell*.5)))*.5;vUv.y=vUv.y;vL=vec2(aOut.w,fract(a*3.7));
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`;
const CUT = /* glsl */`in vec2 vUv;uniform sampler2D uLeaf;
float cover(){vec2 q=vUv;vec2 cell=floor(q*2.);q.y=(cell.y+1.-fract(q.y*2.))*.5;vec2 s=dFdx(vUv)*1024.,t=dFdy(vUv)*1024.;float m=max(0.,.5*log2(max(dot(s,s),dot(t,t))));return texture(uLeaf,q).a*(1.+.32*m);}
float tone(){vec2 q=vUv;vec2 cell=floor(q*2.);q.y=(cell.y+1.-fract(q.y*2.))*.5;return texture(uLeaf,q).r;}`;
const WOOD_V = /* glsl */`out vec3 vP,vN;out vec2 vUv;${SWAY}
void main(){vec3 base=(modelMatrix*vec4(0.,0.,0.,1.)).xyz,p=sway((modelMatrix*vec4(position,1.)).xyz,base);vP=p;vN=normalize(mat3(modelMatrix)*normal);vUv=uv;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`;

export interface Forest { group: T.Group; bake(renderer: T.WebGLRenderer): void; trunks: { x: number; z: number; r: number }[] }

export function buildForest(land: Land, noise: Noise, shadows: Shadows, bark: T.Texture, barkRelief: T.Texture): Forest {
  const group = new T.Group(), atlas = leafAtlas(), trunks: { x: number; z: number; r: number }[] = [];
  const grown: Record<string, Grown> = { oak: grow('oak', 31), ash: grow('ash', 7711), birch: grow('birch', 505), spruce: grow('spruce', 900), bush: grow('bush', 64) };
  const bakeMode = { value: 0 };
  const looks = Object.fromEntries(Object.entries(grown).map(([name, { spec }]) => {
    const uniforms = { uLeaf: { value: atlas }, uCell: { value: spec.cell }, uTint: { value: spec.tint }, uBake: bakeMode };
    const leaf = matter({
      name: 'leaf', side: T.DoubleSide, coverage: true, uniforms, vertex: LEAF_V,
      fragment: CUT + /* glsl */`in vec3 vP,vN,vO;in vec2 vL;uniform vec3 uTint;uniform float uBake;
        void main(){float a=cover();a=clamp((a-.5)/max(fwidth(a),.001)+.5,0.,1.);if(a<.08)discard;
          vec3 v=normalize(cameraPosition-vP),n=normalize(vN);if(dot(n,v)<0.)n=-n;n=normalize(mix(n,vO,.68));
          vec3 alb=uTint*(.42+1.15*tone())*mix(vec3(.86,.94,.9),vec3(1.28,1.12,.95),vL.y);
          if(uBake>.5){outColor=uBake<1.5?vec4(sqrt(alb*2.),a):vec4(normalize(mix(normalize(vN),vO,.8))*.5+.5,vL.x);if(uBake>1.5&&a<.5)discard;return;}
          float sun=farShadow(vP+uSunDir*.32),deep=smoothstep(.15,1.,vL.x);sun=mix(sun,1.,.12*deep);
          vec3 thin=alb*vec3(.98,1.08,.36);vec3 c=shade(alb,n,vP,.55,.03,mix(.28,1.,deep),sun,thin);
          c+=thin/PI*uSunCol*sun*.55*pow(max(0.,dot(-v,uSunDir)),3.);outColor=vec4(air(c,vP),a);}`,
    });
    const wood = matter({
      name: 'bark', uniforms: { uBark: { value: bark }, uRelief: { value: barkRelief }, uTone: { value: spec.bark }, uBake: bakeMode, uBirch: { value: name === 'birch' ? 1 : 0 } }, vertex: WOOD_V,
      fragment: /* glsl */`in vec3 vP,vN;in vec2 vUv;uniform sampler2D uBark,uRelief;uniform vec3 uTone;uniform float uBake,uBirch;
        void main(){vec3 n=normalize(vN);vec3 b=texture(uBark,vUv).rgb;b*=b;vec3 alb=b*uTone;
          if(uBirch>.5){vec4 q=texture(uNoise,vUv*vec2(.35,1.6));alb=mix(vec3(.52,.49,.43),vec3(.06,.05,.045),smoothstep(.60,.74,q.g*.7+q.r*.3))*(.75+b.g);}
          if(uBake>.5){outColor=uBake<1.5?vec4(sqrt(alb*2.),1.):vec4(n*.5+.5,.35);return;}
          vec3 r=texture(uRelief,vUv).xyz*2.-1.,t=normalize(cross(n,vec3(0.,1.,0.))+1e-4);n=normalize(n+t*r.x*.8+vec3(0.,r.y*.6,0.));
          float low=smoothstep(0.,1.4,vP.y-landY(vP.xz));alb=mix(alb*vec3(.7,.86,.55),alb,low);
          float sun=min(farShadow(vP+n*.07),nearShadow(vP,.001,.2));vec3 c=shade(alb,n,vP,.86,.03,mix(.5,.9,low),sun,vec3(0.));outColor=vec4(air(c,vP),1.);}`,
    });
    return [name, { leaf, wood, leafDepth: caster('leaf', LEAF_V, CUT + 'void cut(){if(cover()<.42)discard;}', uniforms), woodDepth: caster('bark', WOOD_V.replace('out vec2 vUv;', 'vec2 vUv;')) }];
  }));
  const plant = (kind: Kind, x: number, z: number, scale: number, turn: number) => {
    const g = grown[kind]!, look = looks[kind]!, y = land.height(x, z) - .04;
    for (const [geometry, material, depth] of [[g.wood, look.wood, look.woodDepth], [g.leaves, look.leaf, look.leafDepth]] as const) {
      const mesh = new T.Mesh(geometry, material); mesh.position.set(x, y, z); mesh.rotation.y = turn; mesh.scale.setScalar(scale); mesh.updateMatrixWorld(); mesh.renderOrder = 5;
      group.add(mesh); shadows.add(mesh, depth, Math.hypot(x, z) < 26, true);
    }
    if (kind !== 'bush') trunks.push({ x, z, r: g.spec.trunk * scale + .12 });
  };
  plant('ash', 9.6, -22.5, 1.02, .4); plant('birch', 7.4, -25.6, .98, 1.2); plant('ash', 12.8, -26.4, .92, 2.6); plant('birch', 14.9, -22.2, .84, 4.0);
  plant('oak', -24, -33, 1.12, 2.0); plant('oak', 17.5, 6.5, 1.05, 5.1); plant('oak', -17, 9.5, .98, 1.1); plant('ash', -27, -6, 1.0, .2); plant('birch', -9.5, 19, .95, 3.3); plant('oak', 25, -19, .9, .9);
  for (const [x, z, s] of [[-6.5, -27.5, 1.1], [3.6, -28.4, .8], [18.2, -24.8, 1.2], [-21.5, -21.5, 1], [22, -4.5, .9], [-12.6, 13, .85], [11.8, 12.5, 1.05], [-2.4, -29.4, .7]] as const) plant('bush', x, z, s, x * 1.7);

  // Pictures of the four trees, from eight sides, once.
  const kinds: Kind[] = ['oak', 'ash', 'birch', 'spruce'], SIDES = 8, W = 384, H = 384;
  const target = () => new T.WebGLRenderTarget(W * SIDES, H * kinds.length, { generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, anisotropy: 4 });
  const colour = target(), relief = target();
  const spots: number[] = [], rnd = random(1212);
  const put = (x: number, z: number, kind: number, scale: number) => spots.push(x, z, scale, kind, rnd() * 6.283, rnd());
  for (let tries = 0; tries < 6000 && spots.length < 620 * 6; tries++) {
    const a = rnd() * Math.PI * 2, r = 60 + 190 * rnd() ** 1.1, x = Math.cos(a) * r, z = Math.sin(a) * r, belt = noise.at(x * .0052 + .2, z * .0052 + .6, 0), band = Math.abs(r - (86 + 30 * noise.at(Math.cos(a) * .4, Math.sin(a) * .4, 1)));
    const want = band < 11 ? .80 : belt > .57 ? .5 : .02; if (rnd() > want) continue;
    if (Math.hypot(x, z + 0) < 48) continue;
    const pine = noise.at(x * .009 + .7, z * .009 + .1, 2) > .60; put(x, z, pine ? 3 : Math.floor(rnd() * 2.6), (.62 + .50 * rnd()) * (pine ? .98 : 1));
  }
  const n = spots.length / 6, quad = new T.InstancedBufferGeometry(); quad.setAttribute('position', new T.Float32BufferAttribute([-.5, 0, 0, .5, 0, 0, -.5, 1, 0, .5, 1, 0], 3)); quad.setIndex([0, 1, 2, 1, 3, 2]);
  const at = new Float32Array(n * 4), some = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const [x, z, s, k, t, r] = spots.slice(i * 6, i * 6 + 6) as [number, number, number, number, number, number], y = Math.hypot(x, z) < 62 ? land.height(x, z) : ground(noise, x, z); at.set([x, y - .25, z, s], i * 4); some.set([k, t, r], i * 3); }
  quad.setAttribute('aAt', new T.InstancedBufferAttribute(at, 4)); quad.setAttribute('aSome', new T.InstancedBufferAttribute(some, 3)); quad.instanceCount = n;
  const far = new T.Mesh(quad, matter({
    name: 'far-tree', side: T.DoubleSide, coverage: true, uniforms: { uPicture: { value: colour.texture }, uShape: { value: relief.texture }, uTall: { value: kinds.map(k => SPECS[k].height * FRAME[k]) } },
    vertex: /* glsl */`in vec4 aAt;in vec3 aSome;uniform float uTall[4];out vec3 vP;out vec2 vUv;flat out vec4 vSide;flat out float vTurn;out float vH;
      void main(){int k=int(aSome.x+.5);float h=uTall[k]*aAt.w,w=h*${(W / H).toFixed(5)};vec2 d=normalize(cameraPosition.xz-aAt.xz);vec3 s=vec3(d.y,0.,-d.x);
        vec3 p=aAt.xyz+s*position.x*w+vec3(0.,position.y*h,0.);vec3 g=windAt(aAt.xz);p.xz+=g.xy*position.y*position.y*.12;
        // aSome.y turns the tree; its picture is the one taken from where we stand.
        float a=(atan(d.x,d.y)-aSome.y)/(2.*PI)*${SIDES.toFixed(1)};float f=floor(a);vSide=vec4(mod(f,${SIDES.toFixed(1)}),mod(f+1.,${SIDES.toFixed(1)}),smoothstep(.25,.75,a-f),aSome.x);vTurn=aSome.y;
        vP=p;vH=position.y;vUv=vec2(position.x+.5,position.y);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragment: /* glsl */`in vec3 vP;in vec2 vUv;flat in vec4 vSide;flat in float vTurn;in float vH;uniform sampler2D uPicture,uShape;
      vec2 cell(float s){return vec2((s+clamp(vUv.x,.01,.99))/${SIDES.toFixed(1)},(vSide.w+clamp(vUv.y,.005,.995))/4.);}
      void main(){vec4 c=mix(texture(uPicture,cell(vSide.x)),texture(uPicture,cell(vSide.y)),vSide.z),r=mix(texture(uShape,cell(vSide.x)),texture(uShape,cell(vSide.y)),vSide.z);
        float a=clamp((c.a-.38)/max(fwidth(c.a),.001)+.5,0.,1.);if(a<.08)discard;vec3 alb=c.rgb/max(c.a,.05);alb=alb*alb*.5;
        vec3 q=normalize(r.xyz/max(r.a>0.?1.:1.,.01)*2.-1.);float e=vTurn;vec3 n=normalize(vec3(cos(e)*q.x+sin(e)*q.z,q.y,-sin(e)*q.x+cos(e)*q.z));
        // The rim of the picture mixes with emptiness; only the leaf's own share of it counts.
        float deep=smoothstep(.2,.95,clamp(r.a/max(c.a,.2),0.,1.));vec3 v=normalize(cameraPosition-vP),thin=alb*vec3(.92,1.02,.34)*mix(.30,1.,deep);
        float sun=mix(.34,1.,deep)*mix(.55,1.,smoothstep(.05,.45,vH));vec3 l=shade(alb,n,vP,.8,.02,mix(.35,1.,deep)*mix(.55,1.,vH),sun,thin);
        l+=thin/PI*uSunCol*sun*.40*pow(max(0.,dot(-v,uSunDir)),3.);outColor=vec4(air(l,vP),a);}`,
  }));
  far.frustumCulled = false; far.renderOrder = 20; group.add(far);

  return {
    group, trunks,
    bake(renderer) {
      const scene = new T.Scene(), camera = new T.OrthographicCamera(), keep = renderer.getRenderTarget(), clear = renderer.getClearColor(new T.Color()), alpha = renderer.getClearAlpha(), wind = env.uWind.value.z; env.uWind.value.z = 0;
      for (const [mode, map] of [[1, colour], [2, relief]] as const) {
        bakeMode.value = mode; renderer.setRenderTarget(map); renderer.setClearColor(mode === 1 ? 0x000000 : 0x8080ff, 0); map.viewport.set(0, 0, map.width, map.height); map.scissorTest = false; renderer.setRenderTarget(map); renderer.clear();
        kinds.forEach((kind, row) => {
          const g = grown[kind]!, look = looks[kind]!, tall = g.spec.height * FRAME[kind], wide = tall * W / H; scene.clear();
          for (const [geometry, material] of [[g.wood, look.wood], [g.leaves, look.leaf]] as const) { const m = new T.Mesh(geometry, material); m.frustumCulled = false; scene.add(m); }
          for (let s = 0; s < SIDES; s++) {
            const a = s / SIDES * Math.PI * 2; camera.left = -wide / 2; camera.right = wide / 2; camera.bottom = 0; camera.top = tall; camera.near = .1; camera.far = 60; camera.updateProjectionMatrix();
            camera.position.set(Math.sin(a) * 30, 0, Math.cos(a) * 30); camera.lookAt(0, 0, 0); camera.updateMatrixWorld();
            map.viewport.set(s * W, row * H, W, H); map.scissor.set(s * W, row * H, W, H); map.scissorTest = true; renderer.setRenderTarget(map); const auto = renderer.autoClear; renderer.autoClear = false; renderer.render(scene, camera); renderer.autoClear = auto;
          }
        });
      }
      scene.clear(); bakeMode.value = 0; env.uWind.value.z = wind; renderer.setClearColor(clear, alpha); renderer.setRenderTarget(keep);
    },
  };
}
const ss = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Height of the hills beyond the maps, as buildGround shapes them. */
function ground(noise: Noise, x: number, z: number): number {
  const r = Math.hypot(x, z), u = x / r * .5, v = z / r * .5, swell = noise.at(u * .9 + .3, v * .9 + r * .00016, 0) - .22;
  return -.35 + ss(70, 420, r) * 17 * swell + ss(330, 1150, r) * 118 * swell * swell * 1.7 + (noise.at(x * .004, z * .004, 1) - .5) * 5 * ss(66, 170, r);
}
export { BARN };
