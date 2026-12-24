// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Below the quark: nobody knows. An endless fall through veils, dust that briefly takes the shape of a guess, and falls apart when looked at.
import { gl, Program, Mesh, FSV, fullscreen, rng, smooth, clamp } from './gl.js';

export const GUESS = [['A vibrating string?', 'A hypothesis from string theory'], ['Space woven like a net?', 'A hypothesis from loop quantum gravity'], ['Even smaller grains?', 'A hypothesis from preon models']];
const HOLD = 11, REST = 7, LOOP = HOLD * 3 + REST;
// seconds since arrival -> weights of the three guesses, the collapse at the end of the round, caption
export function phase(s) {
  const o = { w: [0, 0, 0], fall: 0, flash: 0, i: -1, a: 0 }; if (s < 0) return o; const u = s % LOOP, i = Math.floor(u / HOLD);
  if (i < 3) { const p = u / HOLD - i; o.w[i] = smooth(.06, .38, p) * smooth(.98, .80, p); o.i = i; o.a = smooth(.36, .46, p) * smooth(.88, .80, p); }
  else { const p = (u - HOLD * 3) / REST; o.fall = smooth(0, .42, p) * (p < .46 ? 1 : smooth(.60, .46, p)); o.flash = p > .44 ? Math.exp(-(p - .44) * 16) : 0; }
  return o;
}
export const BGF = `in vec2 vUv;out vec4 o;uniform vec2 uTan,uPar;uniform vec3 uPtr;uniform float uFall,uFl,uForm,uAll;
float gy(vec3 p){return dot(sin(p),cos(p.yzx));}
vec2 h2(vec2 p){vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
void main(){vec2 s=(vUv*2.-1.)*uTan/uTan.y,q0=s-uPtr.xy;float r=length(s),near=exp(-dot(q0,q0)*6.)*uPtr.z;
  s+=(h2(floor(s*64.)+floor(uT*8.))-.5)*near*near*.14;                       // looking closely scatters what is there
  vec3 c=vec3(0.);float f0=fract(uFall),b=floor(uFall);
  for(int i=0;i<9;i++){float k=float(i)+1.-f0,id=mod(b+float(i),97.),fd=smoothstep(0.,2.4,k)*smoothstep(9.,5.,k),z=exp2(k*.66-2.5),a=id*2.399,ca=cos(a),sa=sin(a);
    vec2 p=mat2(ca,-sa,sa,ca)*((s+uPar/(1.+k))*z);vec3 P=vec3(p*1.8,id*5.3+uT*.045);P+=.95*sin(P.yzx*.8+id)+.36*sin(P.zxy*2.3+uT*.06);
    float g=gy(P),d=abs(g),fil=.010/(d*d+.010),m=smoothstep(.15,1.25,gy(P*.41+id*3.1)+.25*gy(P*1.7));
    vec3 t=.62+.38*cos(6.2832*(vec3(0.,.08,.20)+id*.071+g*.35));c+=t*vec3(.80,.96,1.22)*fil*m*fd*(.20+.30/(1.+k));}
  c*=mix(.40,1.,smoothstep(.15,1.05,r))*(1.-.6*uForm)*(.62+2.6*near);
  c+=vec3(.55,.62,.75)*.010*exp(-r*r*3.)*(.7+.3*sin(uT*.5));
  c+=vec3(1.,.93,.82)*uFl*(.20/(r*r+.02)+.14);o=vec4(c*uAll,uAll);}`;
const PV = `in vec3 aP;in vec4 aN,aC;out vec3 vC;uniform vec3 uW,uPtr;uniform vec2 uTan;uniform float uFall,uFallIn;
float h1(float x){return fract(sin(x*127.1+3.7)*43758.55);}
mat3 ry(float a){float c=cos(a),s=sin(a);return mat3(c,0.,-s,0.,1.,0.,s,0.,c);}mat3 rx(float a){float c=cos(a),s=sin(a);return mat3(1.,0.,0.,0.,c,s,0.,-s,c);}
void main(){float h=aC.w,u=length(aP);vec3 dir=aP/u;float st=fract(h*17.31+u*3.1);vec3 m=clamp(uW*1.7-st*.7,0.,1.);m=m*m*(3.-2.*m);
  float g=fract(u*7.13+h+uT*.030+uFall*.10),dr=.035*exp2(g*5.6);vec3 dust=dir*dr;
  float id=aN.x,th=aN.y*6.28319,big=step(id,.5),R=mix(.060+.075*h1(id),.33,big),n1=2.+floor(h1(id+9.)*2.);
  float rr=R*(1.+.17*sin(n1*th+uT*1.5)*sin(uT*.7+id)+.09*sin((n1+2.)*th-uT*2.1));vec3 A=vec3(cos(th)*rr,R*.30*sin((n1+big)*th+uT*1.2),sin(th)*rr);
  A=rx(.5+h1(id+3.)*2.5*(1.-big)+.25*sin(uT*.2))*ry(uT*.22+id)*A;if(big<.5){float q=id*2.4+uT*.05;A+=vec3(cos(q),.55*sin(id*4.1),sin(q))*(.21+.07*h1(id+5.));}A+=(aN.zwz-.5)*vec3(1.,1.,-1.)*.006;
  vec3 B=aC.xyz;B+=.016*sin(B.yzx*17.+uT*1.7)+(aN.zwy-.5)*.005;B=ry(uT*.13)*B;
  vec3 C=vec3(0.);float q=floor(h*81.),rad=.185;for(int l=0;l<3;l++){float k=mod(q,3.);q=floor(q/3.);float a=k*2.0944+uT*(.34+.30*float(l))*(mod(float(l),2.)<.5?1.:-1.);C+=rx(1.22-.22*float(l))*(vec3(cos(a),0.,sin(a))*rad);rad*=.45;}C+=dir*.021*pow(u,.6);C=ry(.70+.25*sin(uT*.23))*C;
  A.y+=.055;B=B*.86+vec3(0.,.05,0.);C.y+=.05;vec3 p=mix(mix(mix(dust,A,m.x),B,m.y),C,m.z);float mm=max(m.x,max(m.y,m.z));p+=.30*sin(p.yzx*7.+uT*.6+h*5.)*mm*(1.-mm);
  float f=clamp(uFallIn*1.6-st*.6,0.,1.);p=mix(p,dir*.004,f*f);
  gl_Position=uVP*vec4(p,1.);vec2 s=gl_Position.xy/gl_Position.w*uTan/uTan.y,d=s-uPtr.xy;float e=uPtr.z*exp(-dot(d,d)*22.);s+=normalize(d+1e-4)*e*.15*(.3+h)+(aN.zw-.5)*e*.16;gl_Position.xy=s*uTan.y/uTan*gl_Position.w;
  float fl=.72+.28*sin(uT*(1.5+3.*st)+h*40.),k=mix(sin(3.1416*g)*.55,.62+.5*step(.93,st),mm);gl_PointSize=clamp(uRes.y/900.*(1.5+1.5*st*st+1.2*step(.985,st)),1.,7.);
  vC=mix(vec3(.62,.76,1.),vec3(1.,.86,.66),smoothstep(.35,.8,h1(floor(h*40.))))*fl*k*(1.+1.5*f)*step(.0,gl_Position.w);}`;
const PF = `in vec3 vC;out vec4 o;void main(){vec2 q=gl_PointCoord*2.-1.;float a=exp(-dot(q,q)*2.6);o=vec4(vC*a,0.);}`;

export const unknown = {
  id: 'unknown', U: L => 10 ** L, w: L => smooth(-18.5, -19.3, L), far: 60, target: () => [0, 0, 0], t0: 0, eye: [9, 9, 0],
  init() {
    const r = rng(77), N = 15000, a = [], b = [], c = [], node = [], edge = []; const ball = R => { for (;;) { const p = [r() * 2 - 1, r() * 2 - 1, r() * 2 - 1], l = Math.hypot(...p); if (l < 1 && l > .05) return p.map(v => v * R); } };
    while (node.length < 74) { const p = ball(.37); if (node.every(q => Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) > .085)) node.push(p); else if (r() < .02) node.push(p); }
    node.forEach((p, i) => node.map((q, j) => [Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]), j]).sort((x, y) => x[0] - y[0]).slice(1, 5).forEach(([, j]) => { if (!edge.some(e => e[0] === j && e[1] === i)) edge.push([i, j]); }));
    for (let i = 0; i < N; i++) {
      const p = ball(1); a.push(...p); b.push(i < N * .42 ? 0 : 1 + Math.floor(r() * 8), r(), r(), r());
      if (r() < .24) { const n = node[Math.floor(r() * node.length)], q = ball(.011); c.push(n[0] + q[0], n[1] + q[1], n[2] + q[2], r()); } else { const [s, e] = edge[Math.floor(r() * edge.length)], t = r(); c.push(node[s][0] + (node[e][0] - node[s][0]) * t, node[s][1] + (node[e][1] - node[s][1]) * t, node[s][2] + (node[e][2] - node[s][2]) * t, r()); }
    }
    this.m = new Mesh({ aP: [3, new Float32Array(a)], aN: [4, new Float32Array(b)], aC: [4, new Float32Array(c)] });
    this.b = new Program(FSV, BGF); this.p = new Program(PV, PF); return [this.b, this.p];
  },
  draw(c, f) {
    if (f.L > -33) this.t0 = f.t + 1.6; const s = phase(f.t - this.t0), L = f.L, fall = Math.abs(L + 19) * 1.55 + (f.t % 3600) * .10, pass = Math.exp(-((L + 19.2) ** 2) / .16) * 1.3;
    const u = { ...c, uTan: f.tan, uPtr: this.eye, uPar: [f.dir[0] * .5, f.dir[1] * .5], uFall: fall, uFl: pass + s.flash * .22, uForm: Math.max(...s.w, s.fall), uAll: 1, uW: s.w, uFallIn: s.fall };
    gl.disable(gl.DEPTH_TEST); this.b.use(u); fullscreen(); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); this.p.use(u); this.m.draw(gl.POINTS); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.BLEND);
  },
};
