// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Draws the clean-room staff. Body: MPFB2 (MakeHuman, CC0). Coverall: cut around that body and simulated as cloth for every worker's whole loop; here the result is played back.
// Step 1 poses every vertex of every person into a texture (skeleton + wrinkles). Step 2 draws them, taking exact normals from the posed neighbours.
import { gl, Program, V } from './gl.js';
import { asset } from './assets.js';
import { NOISE, LIGHT, HM } from './chunks.js';
const SUN = V.norm([.35, 1.5, .30]), W = 128, KK = 192, bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)), i16 = s => new Int16Array(bytes(s).buffer);

const POSEV = `void main(){vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.;gl_Position=vec4(p,0.,1.);}`;
const POSEF = `out uvec4 o;uniform highp sampler2D T0,T1,T3,TM;uniform highp usampler2D T2;uniform highp sampler2DArray TP;uniform vec4 uB[66],uQ[22],uC[${KK / 4}];uniform float uW,uK;uniform vec2 uO;uniform int uN,uNs;uniform ivec2 uKn;
void main(){ivec2 t=ivec2(gl_FragCoord.xy-uO);int i=t.x+t.y*${W};if(i>=uN)discard;vec4 p=vec4(texelFetch(T0,t,0).xyz+texelFetch(T1,t,0).xyz*uW,1.);uvec4 b=texelFetch(T2,t,0);vec4 w=texelFetch(T3,t,0);ivec4 j=ivec4(b)*3;
vec3 q=vec3(dot(uB[j.x]*w.x+uB[j.y]*w.y+uB[j.z]*w.z+uB[j.w]*w.w,p),dot(uB[j.x+1]*w.x+uB[j.y+1]*w.y+uB[j.z+1]*w.z+uB[j.w+1]*w.w,p),dot(uB[j.x+2]*w.x+uB[j.y+2]*w.y+uB[j.z+2]*w.z+uB[j.w+2]*w.w,p));
if(i<uNs&&uKn.x>0){vec4 d4=texelFetch(TM,t,0);vec3 d=d4.xyz;int g=int(d4.w)*uKn.y;for(int k=0;k<uKn.x+uKn.y;k++){int e=k<uKn.x?k:k+g;d+=texelFetch(TP,ivec3(t,k),0).xyz*uC[e>>2][e&3];}vec4 a=uQ[b.x],h=a*w.x,c;c=uQ[b.y];h+=c*(dot(c,a)<0.?-w.y:w.y);c=uQ[b.z];h+=c*(dot(c,a)<0.?-w.z:w.z);c=uQ[b.w];h+=c*(dot(c,a)<0.?-w.w:w.w);h=normalize(h);vec3 v=cross(h.xyz,d)*2.;q+=(d+h.w*v+cross(h.xyz,v))*uK;}
o=uvec4(clamp((q+vec3(1.6,.5,1.6))/3.3,0.,1.)*65535.+.5,0u);}`;
// Fourteen capsules stand in for each body (TB: both ends, radius in w). They shade the clothes under arms, chin and between the legs, and the floor round the feet.
export const BODY = `uniform highp sampler2D TB;
vec2 body(vec3 p,vec3 n,vec3 l,int m,float k){float ao=1.,sh=1.;vec3 q=p+n*.012;for(int i=0;i<14;i++){vec4 a=texelFetch(TB,ivec2(i*2,m),0);if(a.w<=0.)continue;vec3 e=texelFetch(TB,ivec2(i*2+1,m),0).xyz-a.xyz;float ee=dot(e,e)+1e-6;
vec3 d=a.xyz+e*clamp(dot(p-a.xyz,e)/ee,0.,1.)-p;float L=max(length(d),1e-3);ao*=1.-.80*max(dot(n,d)/L,0.)*min(a.w*a.w/(L*L),1.);
vec3 o=q-a.xyz;float od=dot(o,l),de=dot(l,e),oe=dot(o,e),y=clamp((oe-od*de)/max(ee-de*de,1e-5),0.,1.),x=max(dot(a.xyz+e*y-q,l),1e-3);float s=clamp((length(q+l*x-a.xyz-e*y)-a.w)*k/x+.5,0.,1.);sh*=mix(1.,s*s*(3.-2.*s),smoothstep(.02,.10,x));}
return vec2(mix(.30,1.,ao),sh);}
`;
const PV = `uniform highp usampler2D uPos,N0,N1;uniform highp sampler2D T0,TR,TQ;uniform vec4 uMan[16],uSkin[16];uniform int uFirst;uniform float uDim;uniform vec3 uSun;out vec3 vP,vN,vR,vQ,vRn;out vec3 vK;out float vSh;flat out vec4 vI;invariant gl_Position;
ivec2 at(int i){return ivec2(i&${W - 1},i>>7);}
void main(){int i=gl_VertexID,m=gl_InstanceID+uFirst;vec4 M=uMan[m];int tl=int(M.w);ivec2 o=ivec2(tl&3,tl>>2)*ivec2(${W},HH);
#define P(j) (vec3(texelFetch(uPos,at(j)+o,0).xyz)/65535.*3.3-vec3(1.6,.5,1.6))
vec3 p=P(i);uvec4 a=texelFetch(N0,at(i),0),b=texelFetch(N1,at(i),0);int n[6]=int[6](int(a.x),int(a.y),int(a.z),int(a.w),int(b.x),int(b.y));vec3 q[6],r[6],s=vec3(0.),sr=vec3(0.),c=vec3(0.);float k=0.;vec3 r0=texelFetch(TR,at(i),0).xyz;
for(int j=0;j<6;j++)if(n[j]<65535){q[j]=P(n[j])-p;r[j]=texelFetch(TR,at(n[j]),0).xyz-r0;c+=q[j];k+=1.;}
for(int j=0;j<6;j++){int e=(j+1)%6;if(n[j]<65535&&n[e]<65535){s+=cross(q[j],q[e]);sr+=cross(r[j],r[e]);}}
vec3 N=normalize(s);float cy=cos(M.z),sy=sin(M.z);mat3 R=mat3(cy,0.,-sy,0.,1.,0.,sy,0.,cy);c/=max(k,1.);float cav=dot(c,N)/max(length(q[0]),1e-3);
vP=R*p+vec3(M.x,uDim,M.y);vN=R*N;vRn=normalize(sr);vR=r0;vec4 t0=texelFetch(T0,at(i),0),tq=texelFetch(TQ,at(i),0);vQ=tq.xyz;float kd=t0.w;vec2 bs=body(p,N,normalize(vec3(uSun.x*cy-uSun.z*sy,uSun.y,uSun.x*sy+uSun.z*cy)),tl,2.2);vK=vec3(kd<1.5?kd:0.,bs.x,cav);vSh=bs.y;vI=vec4(kd<1.5?0.:kd,uSkin[m].xyz);
gl_Position=uVP*vec4(vP,1.);}`;
export const PF = `
in vec3 vP,vN,vR,vQ,vRn;in vec3 vK;in float vSh;flat in vec4 vI;out vec4 o;uniform float uRefl,uDim;uniform vec4 uEye;
float lamps(vec3 R,float b){vec2 g=R.xz/max(R.y,.1)*2.3;vec2 q=.5-abs(fract(g/vec2(1.2,2.4))-.5);return smoothstep(.12-b,.12+b,q.x)*smoothstep(.08-b,.08+b,q.y)*smoothstep(.05,.3,R.y);}
vec2 band(float x,float w,float f){return vec2(1.-smoothstep(w,w+f,abs(x)),0.);}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec2 a=i.xy+i.z*vec2(37.,17.),b=a+vec2(37.,17.);vec4 u=vec4(h21(a),h21(a+vec2(1,0)),h21(a+vec2(0,1)),h21(a+vec2(1,1))),v=vec4(h21(b),h21(b+vec2(1,0)),h21(b+vec2(0,1)),h21(b+vec2(1,1)));u=mix(u,v,f.z);return mix(mix(u.x,u.y,f.x),mix(u.z,u.w,f.x),f.y);}
float cr(vec3 p){return n3(p)*.8+n3(p*2.7+7.)*.35;}
void main(){vec3 N=normalize(vN),V=normalize(uCam-vP),rn=normalize(vRn),a;float front=gl_FrontFacing?1.:-1.;N*=front;float fp=length(fwidth(vR)),kd=vI.x,ro=.62,ao=1.,sd=vI.w,cav=clamp(vK.z*front,-1.,1.);vec3 r=vR,em=vec3(0.);float ey=length(vec2(r.x/.066,(r.y-1.595)/.086));
  if(kd<.5){ // polyester coverall
    float arm=vK.x,mx=smoothstep(.02,.12,arm)*smoothstep(.98,.88,arm);a=vI.y<.5?vec3(.655,.675,.705):vI.y<1.5?vec3(.47,.60,.735):vec3(.70,.74,.70);
    float u=abs(rn.x)>abs(rn.z)?vQ.z:vQ.x,v=vQ.y;vec3 tx=normalize(cross(N,vec3(.01,1.,.02)));
    // small creases, finer than the cloth mesh can hold
    float f1=smoothstep(.009,.002,fp)*(1.-smoothstep(1.50,1.53,r.y)*.6);if(f1>.01){vec3 c=r*vec3(34.,20.,34.)+sd*17.;float n0=cr(c);vec3 g=vec3(cr(c+vec3(.25,0.,0.)),cr(c+vec3(0.,.25,0.)),cr(c+vec3(0.,0.,.25)))-n0;N=normalize(N-g*.13*f1);}
    // conductive grid woven into anti-static cloth, 5 mm apart
    float gf=smoothstep(.0045,.0012,fp)*(1.-mx);a*=1.-.17*gf*max(line(u/.005,.16,fp/.005),.55*line(v/.005,.16,fp/.005));
    float boot=smoothstep(.392,.386,r.y)*(1.-step(.5,arm)),e=max(fp*.7,.0004);
    // sewn details: front zip under its flap, yoke, cuffs, overboots with straps and soles
    if(arm<.5&&r.y>.80&&r.y<1.485&&rn.z>.05){float x=r.x-.004;float fl=smoothstep(.015+e,.015,abs(x));N=normalize(N+tx*(smoothstep(.0035,0.,abs(x-.015))-smoothstep(.0035,0.,abs(x+.015)))*.55);a*=1.-.34*smoothstep(e,0.,abs(abs(x)-.0155)-.0008);a*=1.-.16*fl*smoothstep(e,0.,abs(x-.010)-.0005)*step(.4,fract(r.y/.006));}
    if(r.y>1.25){float d=(abs(r.x)-.185)*.97-(r.y-1.40)*.24;a*=1.-.26*smoothstep(e,0.,abs(d)-.0009)*smoothstep(1.25,1.29,r.y);N=normalize(N+tx*sign(r.x*rn.z)*smoothstep(.008,0.,abs(d-.004))*.10);}
    if(arm<.5&&r.y>.4){float d=abs(r.y-1.02-.01*cos(r.x*9.));a*=1.-.22*smoothstep(e,0.,d-.0009);}
    if(boot>0.){a=mix(a,vI.y>.5&&vI.y<1.5?vec3(.45,.575,.70):vec3(.62,.64,.675),boot);float t=abs(r.y-.375);a*=1.-.30*boot*smoothstep(e,0.,t-.0010);float st=max(smoothstep(e,0.,abs(r.y-.128)-.010),smoothstep(e,0.,abs(r.y-.330)-.009));a=mix(a,vec3(.16,.22,.33),st*boot*.85);float so=smoothstep(.024+e,.024,r.y);a=mix(a,vec3(.12,.15,.20),so);ro=mix(ro,.45,max(so,st));a*=1.-.20*smoothstep(e,0.,abs(abs(r.x)-.19)-.0008)*step(rn.z,0.)*boot;}
    if(ey<1.35&&r.z>.0){float b=smoothstep(1.17,1.14,ey);a*=mix(1.,.90,b);a*=1.-.35*smoothstep(.012,.0,abs(ey-1.155));N=normalize(N+vec3(0.,.0,.0));}
    if(r.y>1.46&&r.y<1.50){a*=1.-.25*smoothstep(e,0.,abs(r.y-1.478)-.0009);}
    ao*=mix(1.,.72,smoothstep(.0,.6,cav));
  }else if(kd<2.5){a=mix(vec3(.72,.79,.86),vec3(.78,.80,.82),step(.5,fract(sd*7.3)));float pl=0.;for(int i=0;i<3;i++){float y=1.585-.017*float(i)-.10*r.x*r.x*6.;pl+=smoothstep(.0026,0.,abs(r.y-y));}N=normalize(N+vec3(0.,1.,0.)*pl*.22);a*=1.-.13*pl;float t=1.6115-.020*pow(clamp(abs(r.x)/.07,0.,1.),1.6);a*=1.-.20*smoothstep(.0012,.0,abs(r.y-t+.0055)-.0004);ro=.75;ao*=mix(.45,1.,smoothstep(1.15,1.0,ey))*mix(.6,1.,smoothstep(1.505,1.535,r.y));if(front<0.)ao*=.2;}
  else if(kd<3.5){ // skin round the eyes: brows, lashes, lids
    vec3 e=vec3(abs(r.x),r.y,r.z)-uEye.xyz;float tn=vI.z;a=mix(vec3(.68,.515,.425),vec3(.57,.41,.325),tn);float bl=vn(r.xy*210.)*.5+vn(r.xy*620.)*.5;a*=.94+.12*bl;a=mix(a,a*vec3(1.02,.84,.80),.30*smoothstep(.030,.006,length(e.xy*vec2(.8,1.)+vec2(.0,.010))));
    float x=abs(r.x),t=clamp((x-.0115)/.040,0.,1.),yb=1.6525+.0055*sin(t*2.5)-.0065*t*t,w=mix(.0044,.0012,t*t)*(1.-.25*vI.w*0.),hz=vn(vec2(x*900.-r.y*700.,r.y*260.))*.6+.4;float br=smoothstep(w,w*.25,abs(r.y-yb))*smoothstep(0.,.10,t)*smoothstep(1.,.86,t)*mix(.75,hz*1.25,smoothstep(.0012,.0003,fp));a=mix(a,vec3(.035,.026,.022),clamp(br,0.,1.)*.86);
    float d=length(e)-uEye.w,up=smoothstep(-.0010,.0016,e.y);float ls=smoothstep(.0030,.0006,abs(d))*step(.0,r.z-.12);a=mix(a,vec3(.03,.022,.02),ls*mix(.20,.92,up));a*=1.-.30*smoothstep(.0012,.0,abs(e.y-.0072-.10*(.0145-abs(e.x))*step(abs(e.x),.0145)))*smoothstep(.017,.012,abs(e.x));
    ro=.46;ao*=mix(.50,1.,smoothstep(1.13,.90,ey))*mix(.62,1.,smoothstep(.0,.012,r.y-(1.6115-.020*pow(clamp(x/.07,0.,1.),1.6))))*mix(1.,.72,smoothstep(.1,.6,cav));em=a*vec3(.05,.022,.015)*ao;}
  else{ // eye
    vec3 e=normalize(vec3(r.x-sign(r.x)*uEye.x,r.yz-uEye.yz));float g=floor(uT*.45+sd*31.),h=h11(g+sd*91.),h2=h11(g*1.7+sd*17.);vec3 gz=normalize(vec3((h-.5)*.36+sign(r.x)*.05,-.02+(h2-.5)*.12,1.));float t=acos(clamp(dot(e,gz),-1.,1.));a=mix(vec3(.50,.485,.475),vec3(.42,.30,.27),smoothstep(.55,.95,abs(e.x)));vec3 ir=mix(vec3(.060,.031,.018),vec3(.018,.011,.008),smoothstep(.20,.37,t))*(.7+.6*vn(vec2(atan(e.y-gz.y,e.x-gz.x)*9.,t*14.)));a=mix(ir,a,smoothstep(.355,.395,t));a=mix(vec3(.004),a,smoothstep(.13,.155,t));ro=.06;ao*=mix(.28,1.,smoothstep(.42,-.05,e.y))*.86;}
  float sh=1.,st=1.;if(uRefl<.5){st=hao(vP,N,1.6);sh=hsh(vP,N,uKd,2.2);}bool in1=front<0.&&kd<.5;float bo=in1?(r.y>1.46?.34:r.y>.46?.48:.70):vK.y,bs=in1?.7:vSh;sh*=bs;ao*=st*mix(.60,1.,smoothstep(0.,.60,vP.y-uDim))*bo*mix(.62,1.,bs); // turned-up hems show their back
  if(kd<2.5)ao=ao/(1.-dot(a,vec3(.333))*.95*(1.-ao)); // light bouncing between folds of pale cloth
  vec3 c=shade(N,V,a,0.,ro,ao,sh)+em;float nv=max(dot(N,V),0.);if(kd<3.5)c*=1.+.34*dot(N,vec3(.80,.12,-.58)); // the aisle is brighter than the bays
  if(kd<.5){c+=a*irr(N)*pow(1.-nv,3.)*.38*ao;c+=lamps(reflect(-V,N),.42)*.035*ao;}else if(kd>3.5)c+=lamps(reflect(-V,N),.12)*.55*ao;else if(kd>2.5)c+=lamps(reflect(-V,N),.38)*.030*ao;
  float am=smoothstep(11.,14.,vP.z)*smoothstep(32.,28.,vP.z);c*=mix(vec3(1.),vec3(1.30,.88,.20),am*.9);float d=max(length(vP-uCam)-length(uCam)*1.05,0.);c=mix(c,vec3(.36,.41,.48),1.-exp(-pow(d/62.,2.)));o=vec4(c,1.);}`;

const tex = (ifmt, w, h, fmt, type, data) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, ifmt, w, h, 0, fmt, type, data); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, p, gl.NEAREST); for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE); return t; };

// up to six neighbours of every vertex, in order round it; 65535 closes an open edge
function rings(n, faces) {
  const nx = Array.from({ length: n }, () => new Map()); for (let i = 0; i < faces.length; i += 3) for (let k = 0; k < 3; k++) nx[faces[i + k]].set(faces[i + (k + 1) % 3], faces[i + (k + 2) % 3]);
  const out = new Uint16Array(n * 6).fill(65535); nx.forEach((m, v) => { if (!m.size) return; const to = new Set(m.values()); let s = [...m.keys()].find(k => !to.has(k)), open = s !== undefined; if (!open) s = m.keys().next().value; const L = [s]; for (let k = m.get(s); k !== undefined && k !== s && L.length < 24; k = m.get(k)) L.push(k); const max = open ? 5 : 6, q = L.length <= max ? L : Array.from({ length: max }, (_, i) => L[Math.round(i * (open ? L.length - 1 : L.length) / (open ? max - 1 : max))]); for (let i = 0; i < 6; i++) out[v * 6 + i] = i < q.length ? q[i] : open ? 65535 : q[0]; }); return out;
}

export class People {
  constructor() { this.n = 0; this.bone = tex(gl.RGBA32F, 28, 16, gl.RGBA, gl.FLOAT, new Float32Array(28 * 16 * 4)); }
  async load() {
    const d = await (await fetch(asset('crew.json'))).json(), n = d.n, H = this.H = Math.ceil(n / W), size = W * H, wide = (s, k, x) => { const a = i16(s), o = new Float32Array(size * 4); for (let i = 0; i < n; i++) { for (let j = 0; j < 3; j++) o[i * 4 + j] = a[i * 3 + j] * 1e-4; if (x) o[i * 4 + 3] = x[i]; } return tex(gl.RGBA32F, W, H, gl.RGBA, gl.FLOAT, o); }, pad = (s, m) => { const a = bytes(s), o = new Uint8Array(size * 4); o.set(a); return o; };
    const kind = bytes(d.k), full = new Uint16Array(bytes(d.f).buffer), low = new Uint16Array(bytes(d.l).buffer), nb = rings(n, full), nl = rings(n, low); for (let i = 0; i < n * 6; i++) if (nl[i] < 65535 || (nl[i - i % 6] < 65535)) nb[i] = nl[i];
    const N = [0, 1].map(k => { const o = new Uint16Array(size * 4).fill(65535); for (let i = 0; i < n; i++) for (let j = 0; j < (k ? 2 : 4); j++) o[i * 4 + j] = nb[i * 6 + k * 4 + j]; return tex(gl.RGBA16UI, W, H, gl.RGBA_INTEGER, gl.UNSIGNED_SHORT, o); });
    this.t = { T0: wide(d.p, 0, kind), T1: wide(d.d), TM: wide(d.m, 0, d.g && bytes(d.g)), TR: wide(d.r), TQ: wide(d.q), T2: tex(gl.RGBA8UI, W, H, gl.RGBA_INTEGER, gl.UNSIGNED_BYTE, pad(d.b)), T3: tex(gl.RGBA8, W, H, gl.RGBA, gl.UNSIGNED_BYTE, pad(d.w)), N0: N[0], N1: N[1] };
    // wrinkle shapes and, for every worker, how much of each at every moment of the loop
    this.K = d.K0 ? d.K0 + 5 * d.K1 : 0; this.kn = [d.K0 || 0, d.K1 || 0]; { const K = Math.max(1, this.kn[0] + this.kn[1]), Hs = Math.ceil(d.ns / W), a = new Int8Array(W * Hs * 4 * K); if (this.K) { const b = new Int8Array(bytes(d.B).buffer); for (let k = 0; k < K; k++) for (let i = 0; i < d.ns; i++) for (let j = 0; j < 3; j++) a[(k * W * Hs + i) * 4 + j] = b[(k * d.ns + i) * 3 + j]; this.sc = d.sc; this.loops = d.loops.map(l => ({ ...l, c: new Int8Array(bytes(l.c).buffer) })); this.cs = d.cs; } const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.texImage3D(gl.TEXTURE_2D_ARRAY, 0, gl.RGBA8_SNORM, W, Hs, K, 0, gl.RGBA, gl.BYTE, a); for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, p, gl.NEAREST); this.t.TP = t; }
    this.pos = tex(gl.RGBA16UI, W * 4, H * 4, gl.RGBA_INTEGER, gl.UNSIGNED_SHORT, null); this.fb = gl.createFramebuffer(); const keep = gl.getParameter(gl.FRAMEBUFFER_BINDING); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.pos, 0); this.can = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE; gl.bindFramebuffer(gl.FRAMEBUFFER, keep);
    const mk = idx => { const vao = gl.createVertexArray(), b = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW); gl.bindVertexArray(null); return { vao, n: idx.length }; }; this.full = mk(full); this.low = mk(low); this.blank = gl.createVertexArray();
    const pv = BODY + PV.replace(/HH/g, H); this.pose = new Program(POSEV, POSEF); this.look = new Program(pv, NOISE + LIGHT + HM + PF); this.depth = new Program(pv, 'in vec3 vP;out vec4 o;void main(){o=vec4(0.);}'); this.nv = n; this.ns = d.ns; this.y0 = low.reduce((a, b) => Math.min(a, b), n) >> 7; this.eye = d.eye; this.ok = true;
  }
  // list: poses from Crew. Puts everyone's vertices where they are now.
  move(list, F, cam, pix, vp4) {
    this.n = 0; this.bones(list); if (!this.ok || !this.can || !this.look.ready || !this.pose.ready || !this.depth.ready) return; const keep = gl.getParameter(gl.FRAMEBUFFER_BINDING), vp = gl.getParameter(gl.VIEWPORT), H = this.H; gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.bindVertexArray(this.blank);
    const near = [], far = [], r_ = i => [vp4[i], vp4[i + 4], vp4[i + 8], vp4[i + 12]], w4 = r_(3), planes = [0, 1].flatMap(k => [1, -1].map(g => { const q = r_(k).map((v, i) => w4[i] + g * v), l = Math.hypot(q[0], q[1], q[2]); return q.map(v => v / l); })), seen = (x, y, z) => planes.every(q => q[0] * x + q[1] * y + q[2] * z + q[3] > -1.35); gl.enable(gl.SCISSOR_TEST);
    list.slice(0, 16).forEach((q, i) => {
      const { r, s, m } = q, B = new Float32Array(66 * 4), Q = new Float32Array(88); for (let b = 0; b < 22; b++) { const [x, y, z, w] = r.G[b], j = r.J[b], h = r.H[b], k = m.k, R = [1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y), 2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x), 2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y)]; for (let c = 0; c < 3; c++) { const o = (b * 3 + c) * 4; B[o] = R[c * 3] * k; B[o + 1] = R[c * 3 + 1] * k; B[o + 2] = R[c * 3 + 2] * k; B[o + 3] = j[c] - (R[c * 3] * h[0] + R[c * 3 + 1] * h[1] + R[c * 3 + 2] * h[2]); } Q.set([x, y, z, w], b * 4); }
      const d = Math.hypot(s.x - cam[0], F + .9 - cam[1], s.z - cam[2]), full = pix / d > 70 && seen(s.x, F + .9, s.z), y0 = full ? 0 : this.y0; (full ? near : far).push(i);   // far away or out of view: only the light mesh
      gl.viewport((i & 3) * W, (i >> 2) * H, W, H); gl.scissor((i & 3) * W, (i >> 2) * H + y0, W, H - y0); this.pose.use({ ...this.t, uB: B, uQ: Q, uC: this.folds(q, i), uW: m.w ? 1 : 0, uK: m.k, uO: [(i & 3) * W, (i >> 2) * H], uN: this.nv, uNs: this.ns, uKn: this.kn }); gl.drawArrays(gl.TRIANGLES, 0, 3);
    });
    gl.disable(gl.SCISSOR_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, keep); gl.viewport(...vp); const all = [...near, ...far], M = new Float32Array(64), S = new Float32Array(64); all.forEach((i, k) => { const { s, m } = list[i]; M.set([s.x, s.z, s.yaw, i], k * 4); S.set([m.tone, m.skin, m.s, 0], k * 4); }); this.uMan = M; this.uSkin = S; this.near = near.length; this.n = all.length; this.F = F;
  }
  folds(q, i) {                                        // wrinkles for this moment: a smooth curve through the stored frames
    const o = new Float32Array(KK); if (!this.K) return o; const L = this.loops[i], u = q.s.loop / q.m.T * L.n, a = Math.floor(u), f = u - a, K = this.K, at = j => ((a + j) % L.n + L.n) % L.n * K, A = at(-1), B = at(0), C = at(1), D = at(2), w = [-.5 * f + f * f - .5 * f ** 3, 1 - 2.5 * f * f + 1.5 * f ** 3, .5 * f + 2 * f * f - 1.5 * f ** 3, -.5 * f * f + .5 * f ** 3], c = L.c; for (let k = 0; k < K; k++) o[k] = (c[A + k] * w[0] + c[B + k] * w[1] + c[C + k] * w[2] + c[D + k] * w[3]) / 127 * this.cs[k] * this.sc[k]; return o;
  }
  bones(list) {                                        // the capsules, in each person's own frame
    const a = this.tb ||= new Float32Array(28 * 16 * 4); a.fill(0); list.slice(0, 16).forEach(({ m, s, r }, i) => { const J = r.J, k = m.k; let c = 0; const put = (p, q, R) => { a.set([p[0], p[1], p[2], R], (i * 28 + c * 2) * 4); a.set([q[0], q[1], q[2], R], (i * 28 + c * 2 + 1) * 4); c++; }, md = (p, q, t) => V.add(V.mul(p, 1 - t), V.mul(q, t)); put(J[0], J[3], .125 * k); put(md(J[7], J[11], .22), md(J[7], J[11], .78), .10 * k); put(J[5], V.add(J[5], V.mul(V.norm(V.sub(J[5], J[4])), .10 * k)), .095 * k); for (const b of [14, 18]) { put(J[b], J[b + 1], .080 * k); put(J[b + 1], J[b + 2], .062 * k); put(md(J[b + 2], J[b + 3], -.25), J[b + 3], .046 * k); } for (const b of [7, 11]) { put(J[b], J[b + 1], .055 * k); put(J[b + 1], J[b + 2], .046 * k); } if (m.cart) put([0, .42, .72], [0, .42, 1.24], .26); else if (s.box === 'hand') put([-.06, 1.10, .37], [.06, 1.10, .37], .15); });
    gl.bindTexture(gl.TEXTURE_2D, this.bone); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 28, 16, gl.RGBA, gl.FLOAT, a);
  }
  use(c, depth) { this.c = c; this.p = depth ? this.depth : this.look; }
  draw(low = 0) { if (!this.n) return; const o = { ...this.c, ...this.t, uPos: this.pos, uMan: this.uMan, uSkin: this.uSkin, uEye: this.eye, uDim: this.F, TB: this.bone, uSun: SUN }; this.p.use(o); gl.disable(gl.CULL_FACE); const go = (m, a, n) => { if (!n) return; this.p.set({ uFirst: a }); gl.bindVertexArray(m.vao); gl.drawElementsInstanced(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0, n); }; if (low) go(this.low, 0, this.n); else { go(this.full, 0, this.near); go(this.low, this.near, this.n - this.near); } gl.enable(gl.CULL_FACE); }
}
