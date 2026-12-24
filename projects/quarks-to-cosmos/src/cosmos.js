// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// The way up: Moon, planets, Oort cloud, near stars, Milky Way, Local Group, galaxies, quasars, oldest light, and what lies past it.
// Everything sits at its measured place in one coordinate system (Sun at the origin, equatorial axes, metres in double precision);
// only the camera moves. Each layer is drawn in a unit of its own, so single-precision shaders stay exact.
import { gl, Program, Mesh, V, FSV, fullscreen, loadTex, quadGeo, clamp, smooth, mix, rng } from './gl.js';
import { asset } from './assets.js';
import { T as earthTex } from './macro.js';
import { BGF, phase } from './unknown.js';
import { voyager } from './voyager.js';

export const AU = 1.495978707e11, LY = 9.4607305e15, PC = 3.0856776e16, KPC = PC * 1e3, MPC = PC * 1e6;
export const GUESS_UP = [['Does it go on forever?', 'An infinite universe'], ['One bubble among many?', 'The eternal inflation hypothesis'], ['Would a full circle lead back here?', 'The closed universe hypothesis']];
const D = Math.PI / 180, CE = Math.cos(23.4392911 * D), SE = Math.sin(23.4392911 * D), ecl = p => [p[0], p[1] * CE - p[2] * SE, p[1] * SE + p[2] * CE], sph = (ra, de, d = 1) => [Math.cos(de * D) * Math.cos(ra * D) * d, Math.cos(de * D) * Math.sin(ra * D) * d, Math.sin(de * D) * d];
const ECLN = ecl([0, 0, 1]), NGP = sph(192.85948, 27.12825), GC = sph(266.40499, -28.93617), GY = V.cross(NGP, GC), SGN = sph(283.75, 15.71);
const SLC = sph(185, 32), SLN = V.cross(SLC, [-Math.sin(185 * D), Math.cos(185 * D), 0]);   // the thin slice of the galaxy survey: its middle and its normal
const GCD = 8.178 * KPC, C0 = V.mul(GC, GCD), M31 = V.mul([.5687, .1073, .5079], MPC), M33 = V.mul([.6707, .2911, .4335], MPC), LMC = V.mul([.0027, .0171, -.0469], MPC), SMC = V.mul([.0173, .0040, -.0573], MPC), LGC = V.mul(V.add(C0, M31), .5), RCMB = 45.3e9 * LY;

// ---------- planets: mean orbital elements for 1800-2050 (JPL), value and change per century ----------
const EL = [
  [.38709927, .20563593, 7.00497902, 252.25032350, 77.45779628, 48.33076593, 3.7e-7, 1.906e-5, -.00594749, 149472.67411175, .16047689, -.12534081],
  [.72333566, .00677672, 3.39467605, 181.97909950, 131.60246718, 76.67984255, 3.9e-6, -4.107e-5, -.00078890, 58517.81538729, .00268329, -.27769418],
  [1.00000261, .01671123, -.00001531, 100.46457166, 102.93768193, 0, 5.62e-6, -4.392e-5, -.01294668, 35999.37244981, .32327364, 0],
  [1.52371034, .09339410, 1.84969142, -4.55343205, -23.94362959, 49.55953891, 1.847e-5, 7.882e-5, -.00813131, 19140.30268499, .44441088, -.29257343],
  [5.20288700, .04838624, 1.30439695, 34.39644051, 14.72847983, 100.47390909, -1.1607e-4, -1.3253e-4, -.00183714, 3034.74612775, .21252668, .20469106],
  [9.53667594, .05386179, 2.48599187, 49.95424423, 92.59887831, 113.66242448, -.00125060, -5.0991e-4, .00193609, 1222.49362201, -.41897216, -.28867794],
  [19.18916464, .04725744, .77263783, 313.23810451, 170.95427630, 74.01692503, -.00196176, -4.397e-5, -.00242939, 428.48202785, .40805281, .04240589],
  [30.06992276, .00859048, 1.77004347, -55.12002969, 44.96476227, 131.78422574, 2.6291e-4, 5.105e-5, 3.5372e-4, 218.45945325, -.32241464, -.00508664]];
const NOW = Date.now() / 864e5 + 2440587.5, EPOCH = 2461397.5;             // Julian day of the visit; day the small bodies are given for
function orbit(k, jd) { const c = (jd - 2451545) / 36525, e = EL[k], [a, ec, i, L, w, O] = [0, 1, 2, 3, 4, 5].map(j => e[j] + e[j + 6] * c); return { a, ec, i: i * D, O: O * D, w: (w - O) * D, M: (((L - w) % 360) + 540) % 360 - 180 }; }
function onOrbit(o, E) { const x = o.a * (Math.cos(E) - o.ec), y = o.a * Math.sqrt(1 - o.ec ** 2) * Math.sin(E), cw = Math.cos(o.w), sw = Math.sin(o.w), cO = Math.cos(o.O), sO = Math.sin(o.O), ci = Math.cos(o.i), si = Math.sin(o.i), u = x * cw - y * sw, v = x * sw + y * cw; return ecl([u * cO - v * ci * sO, u * sO + v * ci * cO, v * si]); }
const ecc = o => { let M = o.M * D, E = M; for (let i = 0; i < 8; i++) E -= (E - o.ec * Math.sin(E) - M) / (1 - o.ec * Math.cos(E)); return E; };
//            name     radius m  drawn radius in px (1000 px screen)  atlas tile  pole (equatorial)
const PL = [['Mercury', 2.4397e6, 4.6, 0, [281, 61.4]], ['Venus', 6.0518e6, 7.6, 1, [272.8, 67.2]], ['Earth', 6.371e6, 8.2, -1, [0, 90]], ['Mars', 3.3895e6, 5.8, 2, [317.7, 52.9]], ['Jupiter', 6.9911e7, 21, 3, [268.1, 64.5]], ['Saturn', 5.8232e7, 17, 4, [40.6, 83.5]], ['Uranus', 2.5362e7, 11, 5, [257.3, -15.2]], ['Neptune', 2.4622e7, 11, 6, [299.4, 43]]];
const VOYAGER = V.mul(ecl([-32.2622, -137.4771, 99.4665]), AU);            // 2026-12-23, JPL Horizons

// ---------- frames: which way is up at each scale ----------
const quat = m => { const [a, b, c] = m, t = a[0] + b[1] + c[2]; let q; if (t > 0) { const s = Math.sqrt(t + 1) * 2; q = [(b[2] - c[1]) / s, (c[0] - a[2]) / s, (a[1] - b[0]) / s, s / 4]; } else if (a[0] > b[1] && a[0] > c[2]) { const s = Math.sqrt(1 + a[0] - b[1] - c[2]) * 2; q = [s / 4, (b[0] + a[1]) / s, (c[0] + a[2]) / s, (b[2] - c[1]) / s]; } else if (b[1] > c[2]) { const s = Math.sqrt(1 + b[1] - a[0] - c[2]) * 2; q = [(b[0] + a[1]) / s, s / 4, (c[1] + b[2]) / s, (c[0] - a[2]) / s]; } else { const s = Math.sqrt(1 + c[2] - a[0] - b[1]) * 2; q = [(c[0] + a[2]) / s, (c[1] + b[2]) / s, s / 4, (a[1] - b[0]) / s]; } return q; };
const mat = q => { const [x, y, z, w] = q; return [[1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w)], [2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w)], [2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y)]]; };
const slerp = (a, b, t) => { let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]; if (d < 0) { b = b.map(v => -v); d = -d; } const o = Math.acos(Math.min(1, d)), s = Math.sin(o); const p = s < 1e-4 ? 1 - t : Math.sin((1 - t) * o) / s, q = s < 1e-4 ? t : Math.sin(t * o) / s; return a.map((v, i) => v * p + b[i] * q); };
const upZ = (y, z) => { z = V.norm(V.sub(z, V.mul(y, V.dot(z, y)))); return [V.cross(y, z), y, z]; }, turnAbout = (v, n, a) => V.add(V.add(V.mul(v, Math.cos(a)), V.mul(V.cross(n, v), Math.sin(a))), V.mul(n, V.dot(n, v) * (1 - Math.cos(a))));
const apply = (m, v) => V.add(V.add(V.mul(m[0], v[0]), V.mul(m[1], v[1])), V.mul(m[2], v[2])), back = (m, v) => [V.dot(m[0], v), V.dot(m[1], v), V.dot(m[2], v)];

// ---------- shaders ----------
const PJ = `uniform vec3 uX,uY,uZ,uC;uniform vec2 uTan;vec4 pj(vec3 p){vec3 q=p-uC;return vec4(dot(uX,q)/uTan.x,dot(uY,q)/uTan.y,0.,-dot(uZ,q));}\n`;
const RAY = `uniform vec3 uX,uY,uZ;uniform vec2 uTan;vec3 ray(vec2 uv){vec2 p=(uv*2.-1.)*uTan;return normalize(uX*p.x+uY*p.y-uZ);}\n`;
const TINT = `vec3 star(float c){return c<.45?mix(vec3(.60,.74,1.),vec3(1.,.97,.93),smoothstep(-.25,.45,c)):mix(vec3(1.,.97,.93),vec3(1.,.62,.32),smoothstep(.45,1.7,c));}\n`;
const DOT = `in vec3 vC;out vec4 o;void main(){vec2 q=gl_PointCoord*2.-1.;float r=dot(q,q);o=vec4(vC*(exp(-r*4.)-.018)*step(r,1.),0.);}`;
const STARV = PJ + TINT + `in vec3 aP;in vec2 aC;out vec3 vC;uniform float uM,uK,uNear;void main(){gl_Position=pj(aP);float d=length(aP-uC),m=aC.x+5.*log2(max(d,1e-6))/3.321928-5.,x=pow(10.,-.4*(m-uM));x=max(x,uNear*smoothstep(4.4,3.9,length(aP))*3.2);
float s=1.25+1.7*pow(x,.27);gl_PointSize=clamp(s*uRes.y/900.,1.3,15.);vC=star(aC.y)*min(pow(x,.62),4.5)*uK*smoothstep(0.,.02,gl_Position.w/d);}`;
const GALV = PJ + `in vec3 aP;in vec2 aC;out vec3 vC;uniform float uK,uSz,uFoc,uFar;uniform vec3 uA,uB;void main(){gl_Position=pj(aP);float d=length(aP-uC)/uFoc;gl_PointSize=clamp(uSz*uRes.y/900.*(.75+.75*aC.x)*clamp(1./d,.6,1.9),1.2,46.);
vC=mix(uA,uB,aC.y)*(.22+.95*aC.x*aC.x)*uK*pow(clamp(1./d,.05,1.9),uFar)*smoothstep(.02,.16,d);}`;
const KEPV = PJ + `in vec4 aN;in vec2 aC;out vec3 vC;uniform float uDay,uK,uSz;uniform vec3 uA;void main(){float a=aN.x,e=aN.y,M=aC.y+mod(uDay*.017202099/(a*sqrt(a)),6.2831853);float E=M;for(int i=0;i<5;i++)E-=(E-e*sin(E)-M)/(1.-e*cos(E));
float x=a*(cos(E)-e),y=a*sqrt(1.-e*e)*sin(E),cw=cos(aC.x),sw=sin(aC.x),cO=cos(aN.w),sO=sin(aN.w),ci=cos(aN.z),si=sin(aN.z),u=x*cw-y*sw,v=x*sw+y*cw;vec3 p=vec3(u*cO-v*ci*sO,u*sO+v*ci*cO,v*si);p=vec3(p.x,p.y*.91748206-p.z*.39777716,p.y*.39777716+p.z*.91748206);
gl_Position=pj(p);gl_PointSize=uSz*uRes.y/900.;float h=fract(sin(aC.y*91.7+a*13.)*4375.5);vC=uA*uK*(.35+h*h*1.4);}`;
const LINEV = PJ + `in vec3 aP;in vec4 aN;in vec2 aC;out float vF;out float vE;uniform float uW;void main(){vec4 a=pj(aP),b=pj(aN.xyz);vF=aC.x;vE=sign(aN.w);if(a.w<=0.||b.w<=0.){gl_Position=vec4(2.,2.,2.,1.);return;}vec2 r=uRes,d=normalize((b.xy/b.w-a.xy/a.w)*r+1e-6)*sign(aN.w)*(abs(aN.w)>1.5?-1.:1.);a.xy+=vec2(-d.y,d.x)*(uW+.7)*uRes.y/900./r*a.w;gl_Position=a;}`;
const LINEF = `in float vF,vE;out vec4 o;uniform vec3 uA;uniform float uPh,uK;void main(){float k=uPh<-.5?1.:mix(.16,1.,pow(1.-fract(uPh-vF),2.6));o=vec4(uA*k*uK*(1.-smoothstep(.45,1.,abs(vE))),0.);}`;
// a lit ball on a screen-facing square; textures are equirectangular tiles
const BALLV = PJ + `in vec2 aP;out vec2 vQ;uniform float uR,uGrow;void main(){vec4 p=pj(vec3(0.));vQ=aP*uGrow;p.xy+=aP*uGrow*uR/uTan;gl_Position=p;}`;
const BALLF = `in vec2 vQ;out vec4 o;uniform vec3 uX,uY,uZ,uSun,uPole,uSide;uniform sampler2D tA;uniform vec4 uTile;uniform float uKind,uSpin,uGlow;
vec3 lin(vec3 c){return pow(c,vec3(2.2));}
void main(){float r=length(vQ),w=fwidth(r),a=smoothstep(1.+w*.5,1.-w*.5,r);if(a<=0.)discard;vec3 q=vec3(vQ,sqrt(max(1.-r*r,0.)));vec3 n=uX*q.x+uY*q.y+uZ*q.z;vec3 e2=cross(uPole,uSide);float la=asin(clamp(dot(n,uPole),-1.,1.)),lo=atan(dot(n,e2),dot(n,uSide))/6.2831853+uSpin;
vec2 uv=vec2(fract(lo),clamp(.5-la/3.14159265,.004,.996));float lod=max(log2(uTile.w*w*.9),0.);vec3 N=n,c;
if(uKind>1.5){vec2 h=vec2(1./1280.,1./640.)*exp2(lod);float s=.5;vec2 b=uv*vec2(1.,.5);float d0=textureLod(tA,b+vec2(0.,.5),lod).r,dx=textureLod(tA,vec2(fract(b.x+h.x),b.y+.5),lod).r-d0,dy=textureLod(tA,b+vec2(0.,.5+h.y*s),lod).r-d0;vec3 te=normalize(cross(uPole,n)),tn=cross(n,te);N=normalize(n-(te*dx-tn*dy)*9./exp2(lod));c=vec3(textureLod(tA,b,lod).r);c=c*c*vec3(1.,.965,.92)*.95;}
else c=lin(textureLod(tA,uTile.xy+uv*uTile.z*vec2(1.,uTile.z>.9?1.:.5),lod).rgb)*(uKind>.5?vec3(.9,1.05,1.35)*1.5:vec3(1.25));
float s=dot(N,uSun),l=smoothstep(-.04,.10,dot(n,uSun))*max(s,0.)*1.5+.006+uGlow*(.30+.30*q.z);c*=l;if(uKind>.5&&uKind<1.5)c+=vec3(.12,.30,.75)*pow(1.-q.z,2.5)*smoothstep(-.2,.5,s)*.9;o=vec4(c,1.)*a;}`;
const RINGV = PJ + `in vec2 aP;out vec3 vW;uniform vec3 uE1,uE2;uniform float uR;void main(){vW=(uE1*aP.x+uE2*aP.y)*2.36;gl_Position=pj(vW*uR);}`;
const RINGF = `in vec3 vW;out vec4 o;uniform sampler2D tA;uniform vec3 uZ,uSun;uniform float uFront;void main(){float r=length(vW),k=(r-1.11)/1.22;if(k<0.||k>1.||(dot(vW,uZ)>0.)!=(uFront>.5))discard;vec4 c=texture(tA,vec2(k,.5));float b=dot(vW,uSun),sh=1.-.70*smoothstep(1.05,.80,length(vW-uSun*b))*smoothstep(0.,-.35,b);o=vec4(pow(c.rgb,vec3(1.8))*1.6*sh*c.a,c.a*.9);}`;
const GLOWF = `in vec2 vQ;out vec4 o;uniform vec3 uA;uniform float uK,uCore;void main(){float r=length(vQ);if(r>1.)discard;float c=uCore/(r+uCore*.35);float g=pow(c,2.1)*.55+exp(-r*r*46.)*.35+exp(-r*3.4)*.035;g*=pow(1.-r,2.);float d=smoothstep(uCore*1.15,uCore*.85,r);o=vec4((uA*g+vec3(1.,.95,.86)*d*2.2)*uK,d*min(uK,1.));}`;
const SKYF = RAY + `in vec2 vUv;out vec4 o;uniform sampler2D tA;uniform float uK;void main(){vec3 d=ray(vUv);vec2 uv=vec2(fract(.5-atan(d.y,d.x)/6.2831853),.5-asin(clamp(d.z,-1.,1.))/3.14159265);vec2 R=vec2(1024.,512.),q=uv*R-.5,i=floor(q),f=q-i,f2=f*f,f3=f2*f,w0=(1.-3.*f+3.*f2-f3)/6.,w1=(4.-6.*f2+3.*f3)/6.,w3=f3/6.,w2=1.-w0-w1-w3,g0=w0+w1,g1=w2+w3,a=(i-.5+w1/g0)/R,b=(i+1.5+w3/g1)/R;vec3 c=(textureLod(tA,a,0.).rgb*g0.x+textureLod(tA,vec2(b.x,a.y),0.).rgb*g1.x)*g0.y+(textureLod(tA,vec2(a.x,b.y),0.).rgb*g0.x+textureLod(tA,b,0.).rgb*g1.x)*g1.y;c+=(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)/200.;c=pow(max(c,0.),vec3(2.2));c=mix(vec3(dot(c,vec3(.3,.5,.2))),c,.8);o=vec4(c*uK,1.);}`;
// disc galaxy: march through a thin slab, sampling finely around the mid-plane; light is dimmed and reddened by the dust in front of it
const GALF = RAY + `in vec2 vUv;out vec4 o;uniform sampler2D tA;uniform vec3 uG1,uG2,uG3,uO,uOld,uYng;uniform float uK,uDust,uFace;
vec4 mp(vec2 p,float l){vec2 q=clamp(vec2(p.x,-p.y)/36.+.5,.004,.996)*.5;vec4 v=vec4(textureLod(tA,q,l).r,textureLod(tA,q+vec2(.5,0.),l).r,textureLod(tA,q+vec2(0.,.5),l).r,textureLod(tA,q+vec2(.5,.5),l).r);return v*v*vec4(2.6,2.2,1.8,1.4);}
float hs(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
void main(){vec3 w=ray(vUv),d=vec3(dot(w,uG1),dot(w,uG2),dot(w,uG3));if(abs(d.z)<1e-4)d.z=1e-4;float b=dot(uO,d),q=b*b-dot(uO,uO)+17.8*17.8;if(q<0.)discard;q=sqrt(q);float H=2.3,a0=(-H-uO.z)/d.z,a1=(H-uO.z)/d.z,t0=max(max(min(a0,a1),-b-q),0.),t1=min(max(a0,a1),-b+q);if(t1<=t0)discard;
float tc=clamp(-uO.z/d.z,t0,t1),j=hs(gl_FragCoord.xy)-.5,pt=t0;vec3 c=vec3(0.),T=vec3(1.);const int n=40;
for(int i=0;i<n;i++){float s=(float(i)+1.+j*.9)/float(n)*2.-1.,g=abs(s);g=g*(.10+.90*g*g);float t=s<0.?mix(tc,t0,min(g,1.)):mix(tc,t1,min(g,1.)),dt=max(t-pt,0.);float tm=(t+pt)*.5;pt=t;if(dt<=0.)continue;
  vec3 p=uO+d*tm;float R2=dot(p.xy,p.xy);if(R2>317.)continue;float az=abs(p.z),l=max(log2(tm*uPx/.028),0.);vec4 m=mp(p.xy,l);float hz=.24+.75*exp(-R2/5.);
  vec3 e=uOld*m.x*exp(-az/hz)/(2.*hz)+uYng*m.y*exp(-az/.045)/.09+vec3(1.,.25,.42)*m.w*exp(-az/.035)/.07*.8;float k=m.z*exp(-az/.055)/.11*uDust;vec3 x=exp(-k*dt*vec3(1.,1.45,2.05));c+=T*e*dt*(.5+.5*x);T*=x;}
c*=uK;o=vec4(c*(1.+uFace*0.),1.-T.g);}`;
const CMBF = RAY + `in vec2 vUv;out vec4 o;uniform sampler2D tA;uniform vec3 uO;uniform float uK,uFront,uOut;
float sm(vec3 h){vec2 uv=vec2(fract(.5-atan(h.y,h.x)/6.2831853),.5-asin(clamp(h.z,-1.,1.))/3.14159265);return textureLod(tA,uv,0.).r;}
vec3 ember(float x){return x<.5?mix(vec3(.15,.075,.17),vec3(.66,.23,.10),x*2.):mix(vec3(.66,.23,.10),vec3(1.,.74,.45),x*2.-1.);}
void main(){vec3 d=ray(vUv);float b=dot(uO,d),h2=max(dot(uO,uO)-b*b,0.),h=sqrt(h2);if(h>=1.){if(uFront>.5||b>0.)discard;o=vec4(vec3(1.,.42,.18)*(exp(-(h-1.)*20.)*.05+exp(-(h-1.)*120.)*.12)*uK*uOut,0.);return;}
float q=sqrt(1.-h2),qi=sqrt(max(.9409-h2,0.)),t=uFront>.5?-b-q:-b+q;if(t<=0.)discard;float x=clamp((sm(uO+d*t)-.5)*1.5+.5,0.,1.),I=pow((q-qi)*4.122,1.75)*smoothstep(0.,.13,q)*(.42+.95*x*x);o=vec4((ember(.18+.82*x)*I*mix(1.1,mix(.62,.34,smoothstep(.10,.45,q)),uOut)+vec3(1.,.42,.18)*smoothstep(.16,0.,q)*.085*uOut)*uK,0.);}`;
// galaxies through all of space: a slab of cosmic web through the middle, facing the viewer. The threads keep their width on screen, so two sizes are blended while zooming.
// Farther out is longer ago: fewer galaxies, redder, then none
const FOGF = RAY + `in vec2 vUv;out vec4 o;uniform sampler3D tW;uniform vec3 uO;uniform float uK,uF,uMix,uIn;
float web(vec3 p){float a=textureLod(tW,p,0.).r;if(a<.15)return 0.;float b=textureLod(tW,p.yzx*2.7+.37,.4).r;return a*(.45+1.15*b);}
void main(){vec3 d=ray(vUv);float b=dot(uO,d),q=b*b-dot(uO,uO)+.64;if(q<=0.)discard;q=sqrt(q);float t1=-b+q,c=dot(d,-uZ),m=dot(uO,uZ)/c,w=uIn/c;float t0=max(max(-b-q,0.),m-w);t1=min(t1,m+w);if(t1<=t0)discard;
const int N=10;float dt=(t1-t0)/float(N),t=t0+dt*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));vec3 s=vec3(0.);for(int i=0;i<N;i++){vec3 p=uO+d*t;float r=length(p),z=(t-m)/w,v=0.;if(uMix<1.)v+=web(p*uF)*(1.-uMix);if(uMix>0.)v+=web(p*uF*2.)*uMix;
float e=(1.-smoothstep(.34,.80,r))*(1.-z*z),g=v*v*v;vec3 k=mix(vec3(.34,.47,1.),vec3(1.,.90,.78),smoothstep(.20,.62,v));k=mix(k,vec3(1.,.74,.46),smoothstep(.14,.46,r)*.92);k=mix(k,vec3(1.,.30,.12),smoothstep(.42,.78,r)*.92);s+=k*g*e;t+=dt;}o=vec4(s/float(N)*uK,0.);}`;
// a soft halo that starts at the rim of a body
const HALOF = `in vec2 vQ;out vec4 o;uniform vec3 uA;uniform float uK,uCore;void main(){float r=length(vQ);if(r>1.)discard;float x=max(r-uCore,0.)/(1.-uCore);o=vec4(uA*(exp(-x*4.5)*.42+exp(-x*15.)*.75)*pow(1.-x,1.6)*uK,0.);}`;
// past the horizon: dust gathers into three guesses
const FARV = `in vec3 aP;in vec4 aN,aC,i0;out vec3 vC;uniform vec3 uW,uPtr;uniform vec2 uTan;uniform float uFall,uFallIn;mat3 ry(float a){float c=cos(a),s=sin(a);return mat3(c,0.,-s,0.,1.,0.,s,0.,c);}mat3 rx(float a){float c=cos(a),s=sin(a);return mat3(1.,0.,0.,0.,c,s,0.,-s,c);}
void main(){float h=aN.w,u=length(aP);vec3 dir=aP/u;float st=fract(h*17.31+u*3.1);vec3 m=clamp(uW*1.7-st*.7,0.,1.);m=m*m*(3.-2.*m);float g=fract(u*7.13+h-uT*.028+uFall*.1),dr=.035*exp2(g*5.6);vec3 dust=dir*dr;
vec3 A=ry(uT*.05)*aN.xyz,B=ry(uT*.08)*(aC.xyz+.004*sin(aC.xyz*40.+uT)),C=i0.xyz;float an=uT*.35;C=rx(1.05+.15*sin(uT*.21))*ry(uT*.16)*C;
vec3 p=mix(mix(mix(dust,A,m.x),B,m.y),C,m.z);float mm=max(m.x,max(m.y,m.z));p+=.30*sin(p.yzx*7.+uT*.6+h*5.)*mm*(1.-mm);float f=clamp(uFallIn*1.6-st*.6,0.,1.);p=mix(p,dir*.004,f*f);
gl_Position=uVP*vec4(p,1.);vec2 s=gl_Position.xy/gl_Position.w*uTan/uTan.y,d=s-uPtr.xy;float e=uPtr.z*exp(-dot(d,d)*22.);s+=normalize(d+1e-4)*e*.15*(.3+h);gl_Position.xy=s*uTan.y/uTan*gl_Position.w;
float fl=.72+.28*sin(uT*(1.5+3.*st)+h*40.),k=mix(sin(3.1416*g)*.55,.55+.5*step(.93,st),mm);gl_PointSize=clamp(uRes.y/900.*(1.5+1.4*st*st+1.2*step(.985,st)),1.,7.);vC=mix(vec3(1.,.84,.62),vec3(.66,.80,1.),smoothstep(.3,.8,fract(h*9.7)))*fl*k*(1.+1.5*f);}`;

// ---------- data ----------
const bytes = s => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < a.length; i++) a[i] = b.charCodeAt(i); return new DataView(a.buffer); };
function starMesh(d) { const v = bytes(d.b), P = new Float32Array(d.n * 3), C = new Float32Array(d.n * 2); for (let i = 0; i < d.n; i++) { const o = i * 10, r = 10 ** (v.getUint16(o + 6, true) / 65535 * 6 - 1) / 32767; for (let k = 0; k < 3; k++) P[i * 3 + k] = v.getInt16(o + k * 2, true) * r; C[i * 2] = v.getUint8(o + 8) / 255 * 32 - 12; C[i * 2 + 1] = v.getUint8(o + 9) / 255 * 2.4 - .4; } return [new Mesh({ aP: [3, P], aC: [2, C] }), P]; }
function galMesh(d) { const v = bytes(d.b), P = new Float32Array(d.n * 3), C = new Float32Array(d.n * 2); for (let i = 0; i < d.n; i++) { const o = i * 8; for (let k = 0; k < 3; k++) P[i * 3 + k] = v.getInt16(o + k * 2, true) * d.s; C[i * 2] = v.getUint8(o + 6) / 255; C[i * 2 + 1] = v.getUint8(o + 7) / 255; } return new Mesh({ aP: [3, P], aC: [2, C] }); }
function keplerMesh(list) { const n = list.reduce((s, d) => s + d.n, 0), N = new Float32Array(n * 4), C = new Float32Array(n * 2); let j = 0; for (const d of list) { const v = bytes(d.b); for (let i = 0; i < d.n; i++, j++) { const g = k => v.getUint16(i * 12 + k * 2, true) / 65535; N[j * 4] = g(0) * d.s; N[j * 4 + 1] = g(1); N[j * 4 + 2] = g(2) * Math.PI; N[j * 4 + 3] = g(3) * 2 * Math.PI; C[j * 2] = g(4) * 2 * Math.PI; C[j * 2 + 1] = g(5) * 2 * Math.PI; } } return new Mesh({ aN: [4, N], aC: [2, C] }); }
function lineMesh(paths) { const P = [], N = [], C = [], I = []; for (const p of paths) for (let i = 0; i < p.length - 1; i++) { const a = p[i], b = p[i + 1], j = P.length / 3, f = i / (p.length - 1), g = (i + 1) / (p.length - 1); for (const [q, r, s, h] of [[a, b, 1, f], [a, b, -1, f], [b, a, 2, g], [b, a, -2, g]]) { P.push(...q); N.push(...r, s); C.push(h, 0); } I.push(j, j + 1, j + 2, j + 2, j + 1, j + 3); } return new Mesh({ aP: [3, new Float32Array(P)], aN: [4, new Float32Array(N)], aC: [2, new Float32Array(C)] }, new Uint32Array(I)); }
async function volume(url, n) { const b = await createImageBitmap(await (await fetch(url)).blob()), c = document.createElement('canvas'); c.width = b.width; c.height = b.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(b, 0, 0); const q = x.getImageData(0, 0, c.width, c.height).data, a = new Uint8Array(n ** 3), m = c.width / n; for (let z = 0, i = 0; z < n; z++) for (let v = 0; v < n; v++) for (let u = 0; u < n; u++) a[i++] = q[(((z / m | 0) * n + v) * c.width + z % m * n + u) * 4]; const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_3D, t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage3D(gl.TEXTURE_3D, 0, gl.R8, n, n, n, 0, gl.RED, gl.UNSIGNED_BYTE, a); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.generateMipmap(gl.TEXTURE_3D); gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); for (const w of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(gl.TEXTURE_3D, w, gl.REPEAT); return t; }
const circle = (r, e1, e2, n = 160) => Array.from({ length: n + 1 }, (_, i) => { const a = i / n * 2 * Math.PI; return V.add(V.mul(e1, Math.cos(a) * r), V.mul(e2, Math.sin(a) * r)); });
const ramp = K => x => { if (x <= K[0][0]) return K[0][1]; for (let i = 1; i < K.length; i++) if (x <= K[i][0]) return mix(K[i - 1][1], K[i][1], (x - K[i - 1][0]) / (K[i][0] - K[i - 1][0])); return K[K.length - 1][1]; };
const RATE = ramp([[8.2, 0], [8.9, .10], [9.6, .15], [11.4, 2.2], [12.3, 9], [13.1, 90], [14.4, 200], [15.4, 0]]);   // days per second

export const cosmos = {
  id: 'cosmos', w: L => smooth(6.2, 6.6, L), t0: 1e9, days: 0, last: 0, eye: [9, 9, 0], cam: null,
  init(S) {
    this.sunLocal = S; this.mk = [0, 1, 0]; this.jd = NOW; this.setSky(); const p = this.pr = { star: new Program(STARV, DOT), gal: new Program(GALV, DOT), kep: new Program(KEPV, DOT), line: new Program(LINEV, LINEF), ball: new Program(BALLV, BALLF), ring: new Program(RINGV, RINGF), glow: new Program(BALLV, GLOWF), sky: new Program(FSV, SKYF), disc: new Program(FSV, GALF), cmb: new Program(FSV, CMBF), fog: new Program(FSV, FOGF), halo: new Program(BALLV, HALOF), voy: voyager.init(PJ), far: new Program(FARV, DOT), veil: new Program(FSV, BGF) };
    this.q = new Mesh(...quadGeo()); this.orb = EL.map((_, k) => { const o = orbit(k, NOW); return lineMesh([Array.from({ length: 257 }, (_, i) => onOrbit(o, i / 256 * 2 * Math.PI))]); });
    const r = rng(31), ball = () => { for (;;) { const p = [r() * 2 - 1, r() * 2 - 1, r() * 2 - 1], l = Math.hypot(...p); if (l < 1 && l > .05) return p; } };
    { const P = [], C = []; for (let i = 0; i < 16000; i++) { const d = V.norm(ball()), t = r(), a = 2e3 * Math.pow(50, Math.pow(t, .62)), f = a < 2e4 ? .25 + .75 * smooth(4e3, 2e4, a) : 1, q = back([[1, 0, 0], [0, 1, 0], [0, 0, 1]], [d[0], d[1], d[2] * f]); P.push(...V.mul(ecl(V.norm(q)), a / 1e5)); C.push(.25 + .6 * r() ** 4, r()); } this.oort = new Mesh({ aP: [3, new Float32Array(P)], aC: [2, new Float32Array(C)] }); }
    { const P = [], A = [], B = [], C = [], n = 15000, bub = []; while (bub.length < 34) { const c = V.mul(ball(), .30), R = .035 + .10 * r() ** 2; if (bub.every(b => V.len(V.sub(b[0], c)) > (b[1] + R) * .92)) bub.push([c, R]); else if (r() < .004) bub.push([c, R * .4]); } const W = bub.map(b => b[1] ** 1.6), sum = W.reduce((a, b) => a + b);
      for (let i = 0; i < n; i++) { P.push(...ball()); const c = [0, 1, 2].map(() => Math.floor(r() * 5) - 2), e = V.mul(ball(), .034); A.push(...c.map((v, k) => v * .155 + e[k]), r()); let t = r() * sum, j = 0; while ((t -= W[j]) > 0 && j < bub.length - 1) j++; const d = V.norm(ball()); B.push(...V.add(bub[j][0], V.mul(d, bub[j][1])), r()); const u = Math.floor(r() * 34) / 34 * 6.2832, v = r() * 6.2832, k = r() < .5, U = k ? u : v, Q = k ? v : Math.floor(r() * 16) / 16 * 6.2832; C.push((.25 + .10 * Math.cos(Q)) * Math.cos(U), .10 * Math.sin(Q), (.25 + .10 * Math.cos(Q)) * Math.sin(U), r()); }
      this.far_ = new Mesh({ aP: [3, new Float32Array(P)], aN: [4, new Float32Array(A)], aC: [4, new Float32Array(B)], i0: [4, new Float32Array(C)] }); }
    const J = f => fetch(asset(f)).then(r => r.json()), img = (n, o) => loadTex(asset(n), o).then(t => this.tx[n.split('.')[0]] = t); this.tx = {};
    J('sky1.json').then(d => { const [m, P] = starMesh(d.star); this.star = m; this.belt = keplerMesh([d.belt, d.trojan]); this.tno = keplerMesh([d.tno]); this.local = galMesh(d.local); this.glob = d.glob && galMesh(d.glob); this.near = galMesh(d.near); const seg = [], e1 = this.ecl[0], e2 = this.ecl[2]; for (let i = 0; i < P.length; i += 3) { const s = [P[i], P[i + 1], P[i + 2]].map(v => v * 3.26156), l = V.len(s); if (l < 13 && l > .1) seg.push([s, V.sub(s, V.mul(ECLN, V.dot(s, ECLN)))]); } this.stem = lineMesh([...seg, ...seg.map(s => circle(.13, e1, e2, 14).map(q => V.add(q, s[1])))]); this.grid = lineMesh([circle(5, e1, e2), circle(10, e1, e2)]); }).catch(e => console.warn(e)).finally(() => { this.d1 = 1; });
    J('sky2.json').then(d => { this.web = galMesh(d.web); this.slice = galMesh(d.slice); this.lrg = galMesh(d.lrg); this.qso = galMesh(d.qso); }).catch(e => console.warn(e)).finally(() => { this.d2 = 1; });
    Promise.all([img('sky.webp', { repeat: 1 }), img('galaxy.webp'), img('moon.webp', { repeat: 1 }), img('planets.webp'), img('ring.png'), img('cmb.webp', { repeat: 1 }), volume(asset('web3d.webp'), 96).then(t => this.tx.web = t)]).catch(e => console.warn(e)).finally(() => { this.d3 = 1; });
    return Object.values(p);
  },
  get loaded() { return this.d1 && this.d2 && this.d3; },
  // Earth frame: the light in the Earth picture comes from where the Sun really is today, and the ecliptic runs through the line of sight, so the retreating camera meets the Moon
  setSky() {
    this.ep = V.mul(onOrbit(orbit(2, NOW), ecc(orbit(2, NOW))), AU); const A = V.norm(V.mul(this.ep, -1)), S = this.sunLocal, d = [0, Math.sin(58 * D), Math.cos(58 * D)], b = V.norm(V.sub(d, V.mul(S, V.dot(S, d)))), c = V.cross(S, b), Cw = V.mul(ECLN, -1), Bw = V.cross(Cw, A); this.F0 = [0, 1, 2].map(k => V.add(V.add(V.mul(A, S[k]), V.mul(Bw, b[k])), V.mul(Cw, c[k])));
    this.latch([0, Math.sin(58 * D), Math.cos(58 * D)], [1, 0, 0], [0, Math.cos(58 * D), -Math.sin(58 * D)]);
    this.keys = null;
  },
  latch(dir, right, up) {                              // the Moon waits just beside the line along which the camera pulls back
    const o = .0128; this.moon0 = V.norm(apply(this.F0, V.add(dir, V.add(V.mul(right, o * .86), V.mul(up, o * .5))))); this.moonN = V.norm(V.sub(ECLN, V.mul(this.moon0, V.dot(ECLN, this.moon0)))); const z = turnAbout(this.moon0, this.moonN, -72 * D); this.ecl = upZ(ECLN, z);
    this.fr = [[8.48, this.F0], [8.9, this.ecl], [18.3, this.ecl], [19.5, upZ(NGP, V.mul(GC, -1))], [21.7, upZ(NGP, V.mul(GC, -1))], [22.35, (() => { const x = V.norm(M31), y = V.norm(V.sub(NGP, V.mul(x, V.dot(NGP, x)))); return [x, y, V.cross(x, y)]; })()], [23.2, 0], [24.3, upZ(SGN, sph(42.3, 59.5))], [25.0, 0], [25.5, upZ(SLN, V.mul(SLC, -1))]]; this.fr.forEach((f, i) => { if (!f[1]) f[1] = this.fr[i - 1][1]; f[2] = quat(f[1]); });
  },
  frame(L) { const f = this.fr; if (L <= f[0][0]) return f[0][1]; for (let i = 1; i < f.length; i++) if (L <= f[i][0]) return f[i - 1][1] === f[i][1] ? f[i][1] : mat(slerp(f[i - 1][2], f[i][2], smooth(f[i - 1][0], f[i][0], L))); return f[f.length - 1][1]; },
  // what the camera looks at: the old centre stays in view until the picture is wide enough to hold both
  focus(L) {
    const H = 10 ** L, go = (a, b, l0) => { const d = V.sub(b, a), x = .36 * H / V.len(d) * smooth(l0, l0 + .6, L); return V.add(a, V.mul(d, x / Math.pow(1 + x ** 4, .25) * mix(1, 1 / (x / Math.pow(1 + x ** 4, .25) || 1), smooth(1.6, 3.2, x)))); };
    if (L < 9.4) return this.ep; let p = go(this.ep, [0, 0, 0], 9.4); if (L > 19.2) p = go(p, C0, 19.2); if (L > 21.3) p = go(p, LGC, 21.35); if (L > 22.9) p = V.mul(p, 1 - smooth(22.9, 23.8, L)); if (L > 25) p = V.add(p, V.mul(SLC, 370 * MPC * smooth(25.0, 25.6, L) * smooth(26.7, 26.0, L))); return p;
  },
  place(F) {                                           // camera in space for this frame; also gives the Earth scene its view
    const L = F.L, M = this.frame(L); if (L < 8.335) this.latch(F.dir, F.right, F.up);
    const X = apply(M, F.right), Y = apply(M, F.up), Z = apply(M, F.dir), at = V.add(this.focus(L), V.mul(Z, F.dist)); this.cam = { X, Y, Z, at, tan: F.tan, L };
    if (L > 7.9) { const m = this.F0; F.earth = { right: back(m, X), up: back(m, Y), dir: back(m, Z) }; } else F.earth = null;
  },
  ndc(p) { const c = this.cam; if (!c) return null; const q = V.sub(p, c.at), z = -V.dot(q, c.Z); return z <= 0 ? null : [V.dot(q, c.X) / (z * c.tan[0]), V.dot(q, c.Y) / (z * c.tan[1]), z]; },
  planet(k) { return V.mul(onOrbit(this.now[k], ecc(this.now[k])), AU); },
  where(k) { const s = SPOT[k]; if (s) return this.ndc(typeof s === 'function' ? s(this) : s); if (k[0] === 'p') return this.now ? this.ndc(this.planet(+k[1])) : null; if (k === 'moon') return this.ndc(this.moonAt()); if (k === 'earth') return this.ndc(this.ep); return null; },
  moonAt() { return V.add(this.ep, V.mul(turnAbout(this.moon0, this.moonN, this.days / 27.32 * 2 * Math.PI), 3.844e8)); },
  tick(f) {                                            // once per frame, before anything is drawn
    const L = f.L, dt = clamp(f.t - this.last, 0, .1); this.last = f.t; this.spring(dt); if (L < 8) this.days = 0; else this.days += dt * RATE(L);
    this.now = EL.map((_, k) => orbit(k, NOW + this.days)); if (L > 10.5) this.ep = this.planet(2); else if (L < 9.3) { const o = orbit(2, NOW); this.ep = V.mul(onOrbit(o, ecc(o)), AU); }
    this.place(f);
  },
  // the little spacecraft: a tap makes it spring up, it stays a moment and settles back
  pop: { x: 0, v: 0, to: 0, hold: 0, near: 0, live: false },
  poke() { const p = this.pop; p.v += p.to ? 6 : 5; p.to = 1; p.hold = 3.2; p.live = true; },
  spring(dt) { const p = this.pop; if (p.hold > 0 && (p.hold -= dt) <= 0) p.to = 0; const goal = p.to || p.near * .16, n = 4, h = dt / n; for (let i = 0; i < n; i++) { p.v += ((goal - p.x) * 210 - p.v * (p.to ? 8.5 : 17)) * h; p.x += p.v * h; } p.live = p.hold > 0 || Math.abs(goal - p.x) > .003 || Math.abs(p.v) > .02; },
  draw(c, f) {
    const L = f.L, cam = this.cam, { X, Y, Z } = cam, pr = this.pr, tx = this.tx, ch = c.uRes[1], base = { ...c, uX: X, uY: Y, uZ: Z, uTan: f.tan }, rel = (o, U) => V.mul(V.sub(cam.at, o), 1 / U), px = ch / 1000, O = [0, 0, 0], add = () => gl.blendFunc(gl.ONE, gl.ONE), over = () => gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.disable(gl.DEPTH_TEST); gl.depthMask(false); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.colorMask(true, true, true, false); gl.enable(gl.BLEND); add();
    const up = L > 27.2 ? smooth(27.2, 28.6, L) : 0;
    // oldest light, far half of the shell
    const kC = smooth(25.7, 26.9, L), uO = rel(O, RCMB), out = smooth(1, 1.12, V.len(uO)); if (kC > 0 && tx.cmb) { pr.cmb.use({ ...base, tA: tx.cmb, uO, uK: kC, uFront: 0, uOut: out }); fullscreen(); }
    { const k = smooth(25.75, 26.25, L) * (1 - .8 * up), hr = 10 ** Math.min(L, 27.3) / RCMB, q = Math.log2(3.6 / hr), n = Math.floor(q); if (k > 0 && tx.web) { pr.fog.use({ ...base, tW: tx.web, uO, uK: k * mix(7, 15, smooth(26.5, 27, L)), uF: 2 ** n, uMix: smooth(.33, .67, q - n), uIn: .085 * hr }); fullscreen(); } }
    // sky seen from inside the Milky Way
    const kS = smooth(20.3, 19.4, L) * mix(1, .45, smooth(18.2, 19.2, L)) * mix(.20, .85, smooth(7.6, 9.2, L)); if (kS > 0 && tx.sky) { pr.sky.use({ ...base, tA: tx.sky, uK: kS }); fullscreen(); }
    // galaxies and quasars
    const gal = (m, k, sz, A, B, far = 1, n) => { if (m && k > .003) { pr.gal.use({ ...base, uC: rel(O, MPC), uFoc: f.dist / MPC, uK: k, uSz: sz * px * 900 / ch * (ch / 900), uFar: far, uA: A, uB: B }); m.draw(gl.POINTS); if (n) { pr.gal.set({ uK: k * n, uSz: sz * 7 }); m.draw(gl.POINTS); } } }, fade = 1 - .9 * up;
    gal(this.qso, smooth(25.9, 26.5, L) * .62 * Math.min(1, 10 ** (-1.7 * (L - 26.4))) * fade, 1.9, [.48, .70, 1], [.75, .82, 1], .7); gal(this.lrg, smooth(25.4, 26.1, L) * .32 * Math.min(1, 10 ** (-1.7 * (L - 25.95))) * fade, 1.7, [1, .74, .46], [1, .50, .24], .8);
    { const k = smooth(24.6, 25.4, L) * Math.min(1, 10 ** (-1.9 * (L - 25.78))) * fade; gal(this.slice, k * .92, 1.9, [.52, .72, 1], [1, .70, .42], .4, .013); gal(this.web, k * mix(.5, .13, smooth(24.9, 25.4, L)), 1.8, [.60, .76, 1], [1, .72, .44], .8); } gal(this.near, mix(.10 * smooth(21.0, 22.3, L), 1, smooth(22.8, 24.2, L)) * mix(1, .22, smooth(25.0, 25.7, L)) * Math.min(1, 10 ** (-1.9 * (L - 25.75))) * fade, 2.3, [.66, .80, 1], [1, .76, .50], 1.0, .022); gal(this.local, smooth(20.6, 22.2, L) * smooth(24.9, 24.0, L) * 1.9, 3.4, [.62, .78, 1], [1, .84, .62], .5, .05);
    // disc galaxies
    if (L > 19.6 && L < 24.2 && tx.galaxy) {
      const g = (o, a, b, n, s, k, old, yng, dust) => { const q = rel(o, KPC * s), uO = [V.dot(q, a), V.dot(q, b), V.dot(q, n)]; pr.disc.use({ ...base, tA: tx.galaxy, uG1: a, uG2: b, uG3: n, uO, uK: k, uOld: old, uYng: yng, uDust: dust, uFace: 0 }); over(); fullscreen(); add(); }, kf = smooth(24.1, 23.2, L), boost = mix(1, 1.5, smooth(21.6, 22.5, L)) * mix(1, 2, smooth(22.8, 23.6, L));
      if (L > 21.2) { g(M33, ...DISC33, .56, .55 * kf * boost, [.9, .72, .5], [.6, .85, 1.3], .8); g(M31, ...DISC31, 1.42, .62 * kf * boost, [1.15, .86, .56], [.5, .66, 1.0], 1.5); } g(C0, V.mul(GC, 1), GY, NGP, 1, smooth(19.6, 20.5, L) * kf * boost * .66, [1.05, .80, .52], [.62, .80, 1.22], 1.15);
      if (L > 21.4) for (const [o, r] of [[C0, 95], [M31, 130], [M33, 45]]) this.glow(base, rel(o, KPC), r, [.55, .66, .95], .075 * smooth(21.5, 22.4, L) * kf, .10);
      for (const [o, r, k] of [[LMC, 4.3, .30], [SMC, 2.7, .20]]) this.glow(base, rel(o, KPC), r, [.70, .82, 1], k * smooth(20.6, 21.4, L) * kf, .16);
    }
    gal(this.glob, smooth(20, 20.8, L) * smooth(22.3, 21.6, L) * .8, 2.6, [1, .86, .62], [1, .82, .56], 0);
    // stars
    if (this.star && L < 21) { pr.star.use({ ...base, uC: rel(O, PC), uM: ramp([[7, 2.6], [9, 3.4], [16.5, 3.6], [17.4, 3.6], [18.3, 5.2], [19.3, 8.3], [20.4, 9]])(L), uK: smooth(20.7, 19.7, L) * mix(.55, 1, smooth(7.6, 9, L)), uNear: smooth(16.4, 17.1, L) * smooth(18.3, 17.7, L) }); this.star.draw(gl.POINTS); }
    const line = (m, o, U, A, k, ph = -1, w = 1) => { if (m && k > .004) { pr.line.use({ ...base, uC: rel(o, U), uA: A, uK: k, uPh: ph, uW: w }); m.draw(); } };
    { const k = smooth(16.7, 17.15, L) * smooth(18.2, 17.75, L); line(this.grid, O, LY, [.42, .58, .85], k * .26); line(this.stem, O, LY, [.42, .58, .85], k * .15); }
    // Oort cloud, icy bodies, asteroids
    { const k = smooth(14.6, 16.0, L) * smooth(17.12, 16.7, L); if (k > 0) { pr.gal.use({ ...base, uC: rel(O, AU * 1e5), uFoc: f.dist / (AU * 1e5), uK: k * .55, uSz: 2.0, uFar: 1, uA: [.55, .74, 1], uB: [.85, .92, 1] }); this.oort.draw(gl.POINTS); } }
    const day = NOW + this.days - EPOCH, kep = (m, k, A, s) => { if (m && k > .004) { pr.kep.use({ ...base, uC: rel(O, AU), uDay: day, uK: k, uA: A, uSz: s }); m.draw(gl.POINTS); } };
    kep(this.tno, smooth(12.5, 13, L) * smooth(15.4, 14.4, L) * .9, [.55, .75, 1], 2.1); kep(this.belt, smooth(11.2, 11.8, L) * smooth(14.2, 13.4, L) * .42, [1, .86, .68], 1.8);
    this.solar(base, f, line, rel);
    // oldest light, near half of the shell, then the unknown
    if (kC > 0 && tx.cmb && out > 0) { add(); pr.cmb.use({ ...base, tA: tx.cmb, uO, uK: kC, uFront: 1, uOut: out }); fullscreen(); add(); }
    if (up > 0) { if (L < 28.4) this.t0 = f.t + 1.4; const s = phase(f.t - this.t0), pass = Math.exp(-((L - 27.75) ** 2) / .03) * .0; const u = { ...c, uVP: this.vpUnit(f), uTan: f.tan, uPtr: this.eye, uPar: [f.dir[0] * .5, f.dir[1] * .5], uFall: 60 - (L - 27) * 2.2 - (f.t % 3600) * .07, uFl: pass + s.flash * .16, uForm: Math.max(...s.w, s.fall), uAll: up, uW: s.w, uFallIn: s.fall }; pr.veil.use(u); fullscreen(); if (L > 28.1) { pr.far.use(u); this.far_.draw(gl.POINTS); } this.glow(base, rel(O, RCMB), 1, [1, .82, .58], .25 * up, .05, 26 * px); }
    gl.colorMask(true, true, true, true); gl.disable(gl.BLEND); gl.depthMask(true); gl.enable(gl.DEPTH_TEST);
  },
  vpUnit(f) { const d = f.k / f.tan[1] * .5 / (f.k || 1) * f.dist / 10 ** f.L * 2 * Math.tan(16 * D), p = V.mul(f.dir, d), n = d * .03, F = d * 60, r = f.right, u = f.up, b = f.dir, t = 1 / f.tan[1], a = f.tan[1] / f.tan[0], m = [r[0], u[0], b[0], 0, r[1], u[1], b[1], 0, r[2], u[2], b[2], 0, -V.dot(r, p), -V.dot(u, p), -V.dot(b, p), 1], o = new Float32Array(16); for (let i = 0; i < 4; i++) { const x = m[i * 4], y = m[i * 4 + 1], z = m[i * 4 + 2], w = m[i * 4 + 3]; o[i * 4] = x * t * a; o[i * 4 + 1] = y * t; o[i * 4 + 2] = z * (F + n) / (n - F) + w * 2 * F * n / (n - F); o[i * 4 + 3] = -z; } return o; },
  glow(base, uC, r, A, k, core, min = 0) { const z = -V.dot(V.mul(uC, -1), base.uZ); if (z <= 0 || k <= .003) return; const R = Math.max(r, min / base.uRes[1] * 2 * base.uTan[1] * z); this.pr.glow.use({ ...base, uC, uR: R, uGrow: 1, uA: A, uK: k, uCore: core }); this.q.draw(); },
  solar(base, f, line, rel) {
    const L = f.L, tx = this.tx, ch = base.uRes[1], cam = this.cam, pr = this.pr, pxAt = (p, r) => { const z = -V.dot(V.sub(p, cam.at), cam.Z); return z <= 0 ? 0 : r / z / (2 * f.tan[1]) * ch; }, sz = ch / 1000 / Math.max(1, f.k * .75), over = () => gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA), add = () => gl.blendFunc(gl.ONE, gl.ONE);
    if (L > 19.6) { return; }
    const COL = [[.70, .62, .55], [.95, .82, .58], [.42, .66, 1], [1, .48, .28], [1, .80, .60], [1, .88, .62], [.55, .90, .95], [.36, .54, 1]];
    if (L > 9.2 && L < 15.2) for (let k = 0; k < 8; k++) { const o = this.now[k], ph = ((ecc(o) / (2 * Math.PI)) % 1 + 1) % 1, kk = k < 4 ? smooth(10.0, 11.0, L) * smooth(14.2, 13.3, L) : smooth(11.6, 12.5, L) * smooth(14.9, 13.9, L); line(this.orb[k], [0, 0, 0], AU, COL[k], kk * .75, ph, 1); }
    // Moon's path
    if (L > 8.336 && L < 10.6) { if (!this.mo || this.mn !== this.moonN) { this.mn = this.moonN; const e1 = this.moon0, e2 = V.cross(this.moonN, e1); this.mo = lineMesh([circle(1, e1, e2, 220)]); } line(this.mo, this.ep, 3.844e8, [.75, .84, 1], smooth(8.45, 8.9, L) * smooth(10.5, 9.8, L) * .55, (this.days / 27.32) % 1, 1); }
    // far to near
    const it = [], sunL = p => V.norm(V.mul(p, -1)); { const p = [0, 0, 0], r = pxAt(p, 6.957e8); it.push([V.dot(V.sub(p, cam.at), cam.Z), () => { const R = Math.max(r, 2.6 * sz * smooth(19.6, 12, L)), g = mix(90, 34, smooth(13.4, 16.5, L)) * sz * smooth(19.7, 18.2, L) + r * 5; const z = -V.dot(V.sub(p, cam.at), cam.Z); if (z > 0) { over(); pr.glow.use({ ...base, uC: V.mul(cam.at, 1 / AU), uR: g / ch * 2 * f.tan[1] * z / AU, uGrow: 1, uA: [1, .78, .48], uK: smooth(19.7, 18.6, L) * mix(1, .62, smooth(16, 17.4, L)), uCore: clamp(R / g, .01, .5) }); this.q.draw(); } }]); }
    const ball = (p, r, kind, tile, t, pole, spin, lift = 0) => { over(); pr.ball.use({ ...base, uC: V.mul(V.sub(cam.at, p), 1 / r), uR: 1, uGrow: 1.02, uSun: sunL(p), uPole: pole, uSide: V.norm(V.cross(pole, Math.abs(pole[2]) > .9 ? [1, 0, 0] : [0, 0, 1])), tA: t, uTile: tile, uKind: kind, uSpin: spin, uGlow: lift }); this.q.draw(); };
    const halo = (p, R, A, k, w = 13) => { const z = -V.dot(V.sub(p, cam.at), cam.Z), g = R * 1.75 + w * sz; if (z <= 0 || k < .01) return; add(); pr.halo.use({ ...base, uC: V.mul(V.sub(cam.at, p), 1 / AU), uR: g / ch * 2 * f.tan[1] * z / AU, uGrow: 1, uA: A, uK: k, uCore: R * .96 / g }); this.q.draw(); }, R$ = this.pxr = {};
    if (L > 7.9 && L < 9.3) { const R = pxAt(this.ep, 6.371e6); R$.earth = R; if (L < 8.74) it.push([-1e30, () => halo(this.ep, R, [.34, .58, 1], .75 * smooth(7.9, 8.5, L), 9)]); }
    PL.forEach(([, r, min, tile, po], k) => { if (k === 2 && L < 8.74) return; const vis = k < 4 ? smooth(13.7, 13.2, L) : smooth(14.9, 14.3, L), v = (k < 4 ? (k === 2 ? smooth(9.0, 11.2, L) : smooth(10.4, 11.3, L)) * mix(.42, 1, smooth(13.2, 12.5, L)) : smooth(11.7, 12.7, L) * mix(.30, 1, smooth(13.9, 13.4, L))) * vis, p = k === 2 ? this.ep : this.planet(k), t = pxAt(p, r), w = Math.max(t, min * v * sz); if (w < .35 || (v <= 0 && t < 1) || (tile >= 0 && !tx.planets)) return; const R = r * w / Math.max(t, 1e-9), pole = sph(...po); R$['p' + k] = w * (k === 5 ? 2.1 : 1); if (k === 2) R$.earth = w;
      it.push([V.dot(V.sub(p, cam.at), cam.Z), () => { const ring = k === 5 && tx.ring, rg = s => { over(); const e1 = V.norm(V.cross(pole, [0, 0, 1])), e2 = V.cross(pole, e1); pr.ring.use({ ...base, uC: V.mul(V.sub(cam.at, p), 1 / R), uR: 1, uE1: e1, uE2: e2, tA: tx.ring, uSun: sunL(p), uFront: s }); this.q.draw(); }; const hk = vis * mix(.85, .42, smooth(5, 20, w)), on = smooth(16, 7, w / sz); halo(p, w, COL[k], hk * (1 - on)); if (ring) rg(0); tile < 0 ? ball(p, R, 1, [0, 0, 1, 2048], earthTex('earth'), this.F0 ? apply(this.F0, [0, .602, -.798]) : [0, 0, 1], .3 + f.t * .004, mix(.25, 1, smooth(9.4, 11, L))) : ball(p, R, 0, [tile % 2 * .5, (tile >> 1) * .25, .5, 512], tx.planets, pole, f.t * .012 + k * .2, 1); if (ring) rg(1); halo(p, w, COL[k], hk * on * .72); }]); });
    if (L > 7 && L < 10.4 && tx.moon) { const p = this.moonAt(), t = pxAt(p, 1.7374e6); R$.moon = t; if (t > .3) it.push([V.dot(V.sub(p, cam.at), cam.Z), () => { const hk = .60 * smooth(46, 9, t) * smooth(10.4, 9.7, L), on = smooth(12, 4, t / sz); halo(p, t, [.78, .82, .92], hk * (1 - on), 9); ball(p, 1.7374e6, 2, [0, 0, 1, 1280], tx.moon, V.norm(V.add(ECLN, V.mul(this.moon0, .03))), .62, smooth(7, 2, t) * 1.3); halo(p, t, [.78, .82, .92], hk * on, 9); }]); }
    it.sort((a, b) => a[0] - b[0]).forEach(i => i[1]()); R$.sun = 7 * sz; add();
    { const p = VOYAGER, z = -V.dot(V.sub(p, cam.at), cam.Z), dish = 21 * (1 + 1.3 * this.pop.x) * sz * smooth(13.3, 13.75, L) * smooth(15.3, 14.75, L); R$.voyager = dish * .62; if (dish > 2 && z > 0) voyager.draw(base, V.sub(cam.at, p), z * 2 * f.tan[1] / ch, dish, V.norm(V.mul(p, -1)), 1.5 + .2 * Math.sin(f.t * .21), smooth(2, 12, dish)); }
  },
};
// orientation of the two big neighbours: position angle and tilt on the sky
function disc(p, pa, inc, near) { const r = V.norm(p), E = V.norm(V.cross([0, 0, 1], r)), N = V.cross(r, E), a = V.add(V.mul(N, Math.cos(pa * D)), V.mul(E, Math.sin(pa * D))), b0 = V.cross(r, a), b = V.add(V.mul(b0, Math.cos(inc * D)), V.mul(r, near * Math.sin(inc * D))); return [a, b, V.cross(a, b)]; }
const DISC31 = disc(M31, 37.7, 77, 1), DISC33 = disc(M33, 22.5, 54, -1);
// places that carry a label
const pc = (...p) => V.mul(p, PC), mp = (...p) => V.mul(p, MPC), gx = (R, b) => V.add(C0, V.add(V.mul(GC, -Math.cos(b * D) * R * KPC), V.mul(GY, Math.sin(b * D) * R * KPC)));
const onRing = (c, r) => { const g = v => V.sub(v, V.mul(ECLN, V.dot(v, ECLN))); return V.mul(V.norm(V.add(V.mul(V.norm(g(c.cam.X)), .80), V.mul(V.norm(g(c.cam.Z)), .60))), r * LY); };
const SPOT = {
  ring5: c => onRing(c, 5), ring10: c => onRing(c, 10), dark: c => V.mul(V.norm(V.add(V.mul(c.cam.X, -.80), V.add(V.mul(c.cam.Y, .52), V.mul(c.cam.Z, .1)))), RCMB * .87), mom: mp(...sph(150.09, 2.27, 33.8e9 * LY / MPC)),
  sun: [0, 0, 0], voyager: VOYAGER, belt: V.mul(ecl([-2.2, 1.7, 0]), AU), kuiper: V.mul(ecl([38, -20, 0]), AU), oort: V.mul(ecl([3e4, 1e4, 2.2e4]), AU),
  acen: pc(-.4952, -.4141, -1.1566), sirius: pc(-.4943, 2.4767, -.7585), barnard: pc(-.0174, -1.8166, .1491), procyon: pc(-1.4693, 3.1762, .32), eri: pc(1.899, 2.5414, -.5285), wolf: pc(-2.2828, .6493, .2921),
  betel: pc(3.1893, 151.3644, 19.6821), rigel: pc(51.6011, 256.7099, -37.7401), polaris: pc(1.3431, 1.0476, 132.6149), antares: pc(-58.5426, -140.3076, -75.5748), pleiades: pc(61.6645, 94.4891, 50.4836),
  gc: C0, perseus: gx(10.0, -32), scutum: gx(6.0, -58), outer: gx(12.2, 52), m31: M31, m33: M33, lmc: LMC,
  virgo: mp(-15.1, -2.0, 3.3), coma: mp(-87.9, -23.5, 48.3), persc: mp(37.9, 45.1, 52.2), norma: mp(-15.5, -31.2, -62.6), shapley: mp(-169.1, -68.3, -111.8), hercules: mp(-71.8, -131.1, 47.9),
  sloan: mp(...sph(196, 3, 325)), quasar: mp(...sph(185, 32, 7200)), cmb: c => V.mul(V.norm(V.add(V.mul(c.cam.X, .72), V.add(V.mul(c.cam.Y, .62), V.mul(c.cam.Z, .30)))), RCMB),
};
