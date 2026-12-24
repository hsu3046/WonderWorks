// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Gloved hands: one skinned mesh (site/hand.json), every finger bends at three joints, the long cuff follows the forearm.
// Shape after ordinary cleanroom nitrile gloves: white, 30 cm long, rolled hem, pulled over the coverall sleeve.
import { gl, Mesh, Program, V, mix } from './gl.js';
import { asset } from './assets.js';

export const HANDV = `in vec3 aP,aN,aC;in vec4 i0,i1,i2,i3,i4;out vec3 vP,vN,vL;flat out vec3 vH;out vec4 vC;flat out vec4 vM;invariant gl_Position;
const vec3 B[5]=vec3[5](vec3(-0.0290,0.0005,0.0880),vec3(-0.0088,0.0025,0.0920),vec3(0.0115,0.0015,0.0870),vec3(0.0300,-0.0025,0.0780),vec3(-0.0180,-0.0070,0.0200));const float AG[4]=float[4](-0.085,-0.012,0.060,0.150);const vec2 LN[5]=vec2[5](vec2(0.0430,0.0260),vec2(0.0470,0.0300),vec2(0.0430,0.0280),vec2(0.0340,0.0210),vec2(0.0435,0.0333));const vec3 TU=vec3(-0.5141,-0.1361,0.8468);
void bend(inout vec3 p,inout vec3 n,vec3 j,vec3 a,float t){float c=cos(t),s=sin(t);p-=j;p=p*c+cross(a,p)*s+a*dot(a,p)*(1.-c)+j;n=n*c+cross(a,n)*s+a*dot(a,n)*(1.-c);}
void main(){vec3 p=aP,n=aN;int f=int(aC.x+.5);float s=aC.y;
  if(f<4){float c=i3[f],a=AG[f];vec3 u=vec3(sin(a),0.,cos(a)),x=vec3(cos(a),0.,-sin(a));vec2 l=LN[f];float m=l.x+l.y;
    bend(p,n,B[f]+u*m,x,c*.75*smoothstep(-.007,.007,s-m));bend(p,n,B[f]+u*l.x,x,c*1.45*smoothstep(-.008,.008,s-l.x));bend(p,n,B[f],x,c*1.10*smoothstep(-.013,.010,s));}
  else if(f==4){vec2 l=LN[4];vec3 x=normalize(vec3(.10,.80,.35));float m=l.x+l.y;bend(p,n,B[4]+TU*m,x,i1.w*.85*smoothstep(-.007,.007,s-m));bend(p,n,B[4]+TU*l.x,x,i1.w*.75*smoothstep(-.010,.010,s-l.x));bend(p,n,B[4],vec3(0.,0.,1.),i2.w*smoothstep(-.006,.030,s));}
  float g=sign(i4.w),blue=abs(i4.w)-1.;p.x*=g;n.x*=g;
  vec3 F=normalize(i1.xyz),Y=-normalize(i2.xyz-F*dot(i2.xyz,F)),X=cross(Y,F),A=normalize(i4.xyz),v=cross(F,A);float c=dot(F,A),q=1./(1.+max(c,-.9));mat3 R=mat3(X,Y,F),Q=mat3(X*c+cross(v,X)+v*dot(v,X)*q,Y*c+cross(v,Y)+v*dot(v,Y)*q,A);
  float w=smoothstep(.014,-.040,aP.z);vP=i0.xyz+mix(R*p,Q*p,w)*i0.w;vN=mix(R*n,Q*n,w);vL=aP;vH=vec3(1.);vC=vec4(mix(vec3(.60,.655,.71),vec3(.085,.25,.47),blue)*(.18+.82*aC.z*aC.z),0.);vM=vec4(.33,12.,0.,0.);gl_Position=uVP*vec4(vP,1.);}`;

// ---------- poses: F = where the fingers point, N = where the palm faces (x counts toward the body's midline), c = bend of index..little finger,
// th/op = thumb bend and its swing under the palm, at = the spot of the hand that meets the thing it touches ----------
const Q = (F, N, c, th, op, at) => ({ F, N, c, th, op, at });
export const POSE = {
  rest: Q([0, -1, .14], [.9, 0, -.4], [.26, .33, .40, .46], .30, .30, [0, 0, 0]),
  type: Q([.10, -.20, 1], [.06, -1, -.2], [.40, .40, .42, .45], .15, .35, [0, -.060, .147]),
  point: Q([.10, -.04, 1], [.30, -1, 0], [.05, .95, 1.0, 1.04], .75, .60, [.034, -.006, .176]),
  flat: Q([.16, -.05, 1], [0, -1, -.05], [.05, .04, .05, .07], .05, 0, [0, -.018, .07]),
  side: Q([.04, .05, 1], [1, 0, 0], [.07, .07, .08, .10], .10, -.10, [0, -.018, .09]),
  bar: Q([.04, -.30, 1], [0, -1, -.30], [1.0, 1.02, 1.04, 1.06], .85, .80, [0, -.031, .084]),
  under: Q([.85, .2, .5], [0, .85, -.52], [.10, .12, .14, .18], .20, -.35, [0, -.018, .10]),
  tap: Q([.45, -.55, .7], [.2, -.75, -.6], [.10, .85, .92, .96], .60, .50, [.034, -.006, .176]),
  open: Q([.28, .30, .9], [.75, .45, -.25], [.22, .32, .40, .46], .15, .20, [0, 0, .05]),
  press: Q([.12, 1, .10], [0, -.1, 1], [.05, .05, .06, .07], 0, 0, [0, -.018, .08]),
  tool: Q([.12, .04, 1], [.95, -.25, 0], [.98, 1.0, 1.02, 1.05], .80, .75, [0, -.031, .095]),
};
const lv = (a, b, t) => a.map((v, i) => mix(v, b[i], t));
export const blend = (a, b, t) => t <= 0 ? a : t >= 1 ? b : { F: lv(a.F, b.F, t), N: lv(a.N, b.N, t), c: lv(a.c, b.c, t), th: mix(a.th, b.th, t), op: mix(a.op, b.op, t), at: lv(a.at, b.at, t) };
export function frame(F, N) { F = V.norm(F); N = V.norm(V.sub(N, V.mul(F, V.dot(N, F)))); const Y = V.mul(N, -1); return [V.cross(Y, F), Y, F]; }

export class Hands {
  constructor() { this.depth = new Program(HANDV, 'in vec3 vP;out vec4 o;void main(){o=vec4(0.);}'); this.n = [0, 0]; this.a = [new Float32Array(20 * 40), new Float32Array(20 * 40)];
    fetch(asset('hand.json')).then(r => r.json()).then(d => { const f = (a, k) => Float32Array.from(a, v => v * k), b = new Float32Array(d.b.length); for (let i = 0; i < b.length; i += 3) { b[i] = d.b[i]; b[i + 1] = d.b[i + 1] * 1e-5; b[i + 2] = d.b[i + 2] * .01; } const g = { aP: [3, f(d.p, 1e-5)], aN: [3, f(d.n, 1 / 127)], aC: [3, b] }; this.m = [0, 1].map(() => new Mesh(g, new Uint16Array(d.i), new Float32Array(20), 5)); }).catch(e => console.warn(e)).finally(() => { this.on = 1; }); }
  clear() { this.n = [0, 0]; }
  add(left, p, k, F, N, A, c, th, op, blue) { const i = left ? 0 : 1, a = this.a[i], j = this.n[i] * 20; if (j + 20 > a.length) return; this.n[i]++; a.set([p[0], p[1], p[2], k, F[0], F[1], F[2], th, N[0], N[1], N[2], op, c[0], c[1], c[2], c[3], A[0], A[1], A[2], (left ? 1 : -1) * (1 + blue)], j); }
  upload() { if (this.m) this.m.forEach((m, i) => m.update(this.a[i].subarray(0, this.n[i] * 20))); }
  draw() { if (!this.m) return; this.m[0].draw(); gl.frontFace(gl.CW); this.m[1].draw(); gl.frontFace(gl.CCW); }
}
