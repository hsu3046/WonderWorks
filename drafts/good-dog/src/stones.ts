// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc. https://www.aib.vote
// Loose stones, for the track and for the shore of the pond.
import * as T from 'three';
import { caster, matter, type Shadows } from './env';
import { PEBBLE } from './land';

const random = (seed: number) => () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;

/** A stone as a river leaves it: a ball cut by a few planes, with every edge worn round. */
export function worn(seed: number, detail: number, rough: number): T.InstancedBufferGeometry {
  const rnd = random(seed), cuts = Array.from({ length: 9 }, () => { const y = rnd() * 2 - 1, a = rnd() * 6.283, s = Math.sqrt(1 - y * y); return [Math.cos(a) * s, y, Math.sin(a) * s, .66 + .30 * rnd()] as const; }), k = [rnd() * 9, rnd() * 9, rnd() * 9] as const;
  const far = (x: number, y: number, z: number) => { let s = 1; for (const c of cuts) { const d = (x * c[0] + y * c[1] + z * c[2]) / c[3]; if (d > 0) s += d ** 9; } let w = 0, f = 2.1, h = 1; for (let i = 0; i < 4; i++) { w += h * Math.sin(x * f + k[0] + 1.7 * Math.sin(y * f * 1.3 + i)) * Math.sin(y * f * 1.1 + k[1] + z * f * .4) * Math.cos(z * f + k[2] + x * f * .6); f *= 2.05; h *= .5; } return s ** (-1 / 9) * (1 + rough * w); };
  const ball = new T.IcosahedronGeometry(1, detail), q = ball.getAttribute('position'), base = new T.InstancedBufferGeometry(), seen = new Map<string, number>(), pos: number[] = [], nor: number[] = [], index: number[] = [], v = new T.Vector3(), t = new T.Vector3(), b = new T.Vector3(), at = (d: T.Vector3) => d.normalize().multiplyScalar(far(d.x, d.y, d.z)), e = .02;
  for (let i = 0; i < q.count; i++) {
    v.fromBufferAttribute(q, i).normalize(); const key = v.toArray().map(t => t.toFixed(4)).join(); let j = seen.get(key);
    if (j === undefined) { j = pos.length / 3; seen.set(key, j); t.set(Math.abs(v.y) > .9 ? 1 : 0, Math.abs(v.y) > .9 ? 0 : 1, 0).cross(v).normalize(); b.crossVectors(v, t); const du = at(v.clone().addScaledVector(t, e)).sub(at(v.clone().addScaledVector(t, -e))), dv = at(v.clone().addScaledVector(b, e)).sub(at(v.clone().addScaledVector(b, -e))), n = du.cross(dv).normalize(), p = at(v.clone()); pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z); }
    index.push(j);
  }
  base.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); base.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); base.setIndex(index); return base;
}

export class Stones {
  private readonly look: T.ShaderMaterial; private readonly depth: T.ShaderMaterial; private readonly near = new Map<string, number[]>();
  constructor(private readonly shadows: Shadows, rock: T.Texture, relief: T.Texture) {
    const vertex = /* glsl */`in vec4 aAt,aSome;out vec3 vP,vN,vR,vO;out vec4 vK;void main(){float a=aSome.x;vec2 l=(fract(aSome.zw*vec2(17.31,23.17))-.5)*mix(.95,.30,smoothstep(.05,.12,aAt.w));vec3 c=cos(vec3(l.x,a,l.y)),s=sin(vec3(l.x,a,l.y));
      mat3 turn=mat3(c.y,0.,-s.y,0.,1.,0.,s.y,0.,c.y)*mat3(1.,0.,0.,0.,c.x,s.x,0.,-s.x,c.x)*mat3(c.z,s.z,0.,-s.z,c.z,0.,0.,0.,1.);vec3 e=vec3(1.,aSome.y,.66+.30*aSome.w),q=turn*(position*e);
      vP=aAt.xyz+q*aAt.w;vN=normalize(turn*(normal/e));vO=normal;vR=position*e*aAt.w+aSome.zwx*3.7;vK=vec4(aSome.z,aAt.w,aSome.w,q.y/aSome.y);gl_Position=clip(vP);}`;
    this.look = matter({
      name: 'cobble', uniforms: { uRock: { value: rock }, uRockRelief: { value: relief } }, vertex,
      fragment: PEBBLE + /* glsl */`in vec3 vP,vN,vR,vO;in vec4 vK;uniform sampler2D uRock,uRockRelief;
        void main(){vec3 n=normalize(vN),w=pow(abs(normalize(vO)),vec3(5.));w/=w.x+w.y+w.z;float large=smoothstep(.07,.13,vK.y),f=mix(4.6,1.75,large);
          vec3 a=texture(uRock,vR.zy*f).rgb*w.x+texture(uRock,vR.xz*f).rgb*w.y+texture(uRock,vR.xy*f).rgb*w.z,g=(texture(uRockRelief,vR.zy*f).xyz*w.x+texture(uRockRelief,vR.xz*f).xyz*w.y+texture(uRockRelief,vR.xy*f).xyz*w.z)*2.-1.;a*=a;
          vec4 d=texture(uNoise,vR.xz*11.+vR.y*7.);vec3 grey=vec3(dot(a,vec3(.36)));
          // Small stones each have a colour of their own, some with a band of quartz; the big ones show the photographed rock itself.
          vec3 alb=pebble(vK.x)*mix(vec3(1.),mix(grey,a,.6)/.345,.85)*(.74+.52*d.a);float band=dot(vR-vK.xzx*3.7,normalize(vec3(vK.z-.5,.45,vK.x-.5)))/vK.y+.35*(d.g-.5);
          alb=mix(alb,vec3(.46,.43,.38),step(.86,fract(vK.z*7.7))*smoothstep(.10,.03,abs(band-.15))*(.5+.5*d.b));alb=mix(alb,mix(grey,a,.62)*vec3(.62,.60,.58)*(.8+.4*vK.x),large);
          vec3 t=normalize(cross(n,vec3(.31,.2,.93))),b=cross(n,t);n=normalize(n+(t*g.x+b*g.y)*mix(.55,1.05,large));
          float h=under(vP),damp=wetAt(vP),shine=damp*step(h,0.),up=(vP.y-landY(vP.xz))/vK.y;
          // On the dry track every stone wears its dust. By the water earth sticks only to the foot.
          if(h<=-1.)alb=mix(alb*1.5,vec3(.300,.212,.142),mix(.34,.55,smoothstep(.1,.9,n.y)*d.g*1.6)*(1.-.75*large));
          alb=mix(alb,vec3(.105,.080,.052),(1.-smoothstep(.02,.30,up+(d.r-.5)*.3))*.7);alb*=mix(vec3(1.),vec3(.46,.43,.40),damp);
          vec3 at=h>0.?entry(vP,h):vP+n*.004;float sun=min(farShadow(at),nearShadow(at,.0009,ign(gl_FragCoord.xy)));if(h>0.)sun*=webAt(at,h);
          float ao=mix(.42,1.,smoothstep(-.05,.62,up))*mix(.80,1.,smoothstep(-.4,.6,n.y));vec3 c=shade(alb,n,vP,mix(.86,.34,shine),h>0.?.004:.035,ao,sun,vec3(0.));
          c+=alb*uSunCol*uSunDir.y*farShadow(vP)*vec3(.052,.043,.031)*(.55-.45*n.y);if(h>0.)c=sunk(c,vP,h);outColor=vec4(air(c,vP),1.);}`,
    }); this.depth = caster('cobble', vertex.replace('out vec3 vP,vN,vR,vO;out vec4 vK;', 'vec3 vP,vN,vR,vO;vec4 vK;'));
  }
  /** Where small feet can stand: the ground, or the top of a stone. NaN at the side of one. */
  foothold(x: number, z: number, ground: number): number {
    let y = ground; const list = this.near.get(`${Math.floor(x * 4)},${Math.floor(z * 4)}`) ?? [];
    for (let i = 0; i < list.length; i += 8) { const dx = x - list[i]!, dz = z - list[i + 2]!, r = list[i + 3]! * .92, c = Math.cos(list[i + 4]!), s = Math.sin(list[i + 4]!), d = Math.hypot((c * dx - s * dz) / r, (s * dx + c * dz) / (r * (.66 + .30 * list[i + 7]!))), tall = list[i + 1]! + r * list[i + 5]! * .95 - ground; if (tall < .010) continue; if (d < .55) y = Math.max(y, list[i + 1]! + r * list[i + 5]! * .95 * Math.sqrt(1 - d * d)); else if (d < 1 + (tall > .03 ? .034 : .012) / r) return NaN; }
    return y;
  }
  /** Eight numbers for each stone: middle x, y, z, radius, turn, flatness and two that choose its colour and tilt. */
  lay(list: number[], base: T.InstancedBufferGeometry, near: boolean, far: boolean): T.Mesh | null {
    const n = list.length / 8, a = new Float32Array(n * 4), b = new Float32Array(n * 4); if (!n) return null; for (let i = 0; i < n; i++) { { const one = list.slice(i * 8, i * 8 + 8), r = one[3]! + .04; if (r > .05) for (let X = Math.floor((one[0]! - r) * 4); X <= Math.floor((one[0]! + r) * 4); X++) for (let Z = Math.floor((one[2]! - r) * 4); Z <= Math.floor((one[2]! + r) * 4); Z++) { const key = `${X},${Z}`, cell = this.near.get(key); if (cell) cell.push(...one); else this.near.set(key, [...one]); } } a.set(list.slice(i * 8, i * 8 + 4), i * 4); b.set(list.slice(i * 8 + 4, i * 8 + 8), i * 4); }
    base.setAttribute('aAt', new T.InstancedBufferAttribute(a, 4)); base.setAttribute('aSome', new T.InstancedBufferAttribute(b, 4)); base.instanceCount = n; const mesh = new T.Mesh(base, this.look); mesh.frustumCulled = false; mesh.renderOrder = 6; if (near || far) this.shadows.add(mesh, this.depth, near, far); return mesh;
  }
}
