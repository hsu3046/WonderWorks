// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// A ram-air wing and its line plan. Local -Z is the leading edge, the
// origin lies on the harness. u is half-span, t is chord, both dimensionless.
import * as T from 'three';
import {flightSun,type Environment} from './air';
import {geography} from './alps';
import {clamp} from './relief';
import type {Flight} from './flight';

const CELLS = 50;
const V = T.Vector3;
const arc = (u: number) => 6.17*u - 1.39*u**3;
const camber = (u: number) => 7.36 - 1.945*u*u - .874*u**6;
const chord = (u: number) => 2.81 * Math.sqrt(1 - .81*u*u) - .64*u**12;

function panel(u: number, t: number, top: boolean, pillow = 0) {
  const a = Math.abs(u), c = chord(a);
  const airfoil = .2969*Math.sqrt(t) - .126*t - .3516*t*t + .2843*t**3 - .1036*t**4;
  const bulge = Math.sin(Math.PI*Math.pow(t,.72))**.5;
  const height = (top ? 1 : -1) * (c*airfoil*.85 + pillow*.024*bulge + .003);
  const outward = Math.atan2(3.89*u + 5.244*u**5, 6.17 - 4.17*u*u);
  const rise = height + c*(.08*Math.sin(t*Math.PI) - .099*t - .038*t**6);
  return new V(arc(u) + rise*Math.sin(outward), camber(u) + rise*Math.cos(outward),
    c*(t-.45) + .59*u*u + .2*u**6 + pillow*.012*(2*t-1));
}

export function sail(compact=false,detail=6) {
  const g = new T.BufferGeometry();
  const vertices:number[]=[], uv:number[]=[], skin:number[]=[], indices:number[]=[];
  const across=compact?32:CELLS*detail, along=compact?6:detail===6?22:11;
  for (const upper of [true,false]) {
    const origin=vertices.length/3;
    for (let i=0; i<=across; i++) {
      const u=2*i/across-1;
      const pillow=compact?0:Math.sin(Math.PI*(i%detail)/detail)**.78;
      for (let j=0; j<=along; j++) {
        const t=.5-.5*Math.cos(j*Math.PI/along);
        const p=panel(u,t,upper,pillow);
        vertices.push(p.x,p.y,p.z);uv.push(i/across,t);skin.push(upper?1:0);
        if (!i || !j) continue;
        const d=origin+i*(along+1)+j, a=d-along-2, b=d-1, c=a+1;
        if (upper) indices.push(a,c,d,a,d,b);
        else indices.push(a,b,d,a,d,c);
      }
    }
  }
  // Tip walls join the two skins. Narrow air inlets stay dark just aft of
  // the leading edge. Internal ribs cast a shadow through the ripstop nylon.
  const bottom=(across+1)*(along+1);
  for (const i of [0,across]) for(let j=0;j<along;j++){
    const a=i*(along+1)+j;
    indices.push(a,a+1,a+bottom,a+1,a+bottom+1,a+bottom);
  }
  g.setIndex(indices);
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setAttribute('skin',new T.Float32BufferAttribute(skin,1));
  g.computeVertexNormals();
  return g;
}

const flex = geography+/* glsl */`
uniform float brakeL,brakeR,uTime,speedBar,waterTime,landTime,flutter;
uniform vec3 landingOrigin;
// The wing carries forward as the seat slows. Keep the line forks and
// their attached ribs in the same frame as the fabric loses pressure.
vec3 slack(vec3 p){
  if(landTime>0.){
    // Pulling both brakes checks the canopy. One tip settles first as
    // the trailing edge folds onto the same height map as the pilot.
    float tip=smoothstep(.38,3.85,landTime+.10*p.x);
    float sink=smoothstep(2.35,4.65,landTime+.115*p.x);
    float a=1.32*tip-.7*sink;
    float ridge=p.y;
    p.yz=mat2(cos(a),sin(a),-sin(a),cos(a))*(p.yz-vec2(.76,0.))+vec2(.76,0.);
    p.x=p.x*(1.-.17*sink)+tip*2.15;
    p.z+=2.45*sink;
    p.z+=sink*(.14*sin(4.*p.x)+.09*sin(3.*p.z+p.x));
    if(tip>0.){
      vec3 q=mat3(modelMatrix)*p;
      float floorY=heightAt(landingOrigin.xz+q.xz)-landingOrigin.y;
      float folds=.155+.082*sin(6.*p.x+3.4*p.z)+.048*sin(3.3*p.x+2.*p.z)
        +.035*(ridge-6.)+.028*sin(11.*p.z+p.x)+.012*sin(4.1*p.x-uTime*2.);
      p.y=max(floorY+.018,mix(p.y,floorY+folds,sink));
    }
    return p;
  }
  if(waterTime<=0.)return p;
  float tip=smoothstep(.04,2.5,waterTime+.055*p.x);
  float sink=smoothstep(1.44,3.5,waterTime+.1*p.x);
  float a=1.32*tip;
  p.yz=mat2(cos(a),-sin(a),sin(a),cos(a))*(p.yz-vec2(.76,0.))+vec2(.76,0.);
  p.x*=1.-.14*sink;
  p.y=mix(p.y,.095+.058*sin(p.x*6.+p.z*4.)+.05*sin(2.*p.x-uTime*3.),sink);
  return p;
}
vec3 loaded(vec3 p,vec2 st) {
  float u=st.x*2.-1., t=st.y;
  float brake=mix(brakeL,brakeR,smoothstep(-.18,.18,u));
  float bow=brake*(.36+.64*smoothstep(.04,.52,abs(u)))*t*t*t;
  p.y-=.47*bow+speedBar*(1.-t)*.176;
  p.z-=.21*bow*bow;
  p.y+=flutter*.033*sin(2.3*uTime+u*5.)*(.1+u*u);
  p.z+=flutter*.024*sin(1.31*uTime+u*3.);
  return slack(p);
}
`;
const cloth = /* glsl */`
uniform vec3 uSun,uBeam,uFill;
uniform sampler2D tLogo;
varying float vSunlit;
varying vec3 vN,vEye;
varying vec2 vUv;
varying float vTop;

float seam(float d,float w) {
  float size=max(.0001,fwidth(d));
  return (1.-smoothstep(w*.45,w+size,d))*min(1.,w*1.7/size);
}
void main(){
  vec3 n=normalize(vN), v=normalize(vEye);
  float u=vUv.x*2.-1., s=abs(u), t=vUv.y;
  float rib=abs(fract(vUv.x*${CELLS}.-.5)-.5);
  float edge=1.-t;
  // The livery is cut in the cloth. The cream chevron curls around the
  // stabilisers, with a thin second band visible on both sides of the wing.
  float cut=s+.155*t*t-.17*(1.-t)*(1.-t);
  float stripe=cut+.08*sin(3.9*t+1.);
  vec3 orange=mix(vec3(1.,.255,.008),vec3(.96,.032,.005),smoothstep(.04,.62,t+s*.17));
  orange=mix(orange,vec3(.72,.013,.009),.35*smoothstep(.42,.88,s));
  vec3 pearl=vec3(.96,.927,.802),navy=vec3(.012,.033,.065);
  vec3 dye=orange;
  dye=mix(dye,pearl,smoothstep(.683,.69,stripe));
  dye=mix(dye,navy,smoothstep(.748,.755,stripe));
  dye=mix(dye,vec3(1.,.32,.004),smoothstep(.786,.793,stripe));
  dye=mix(dye,navy,smoothstep(.974,.984,cut));
  dye=mix(dye,pearl,seam(abs(stripe-.875),.005));
  // Print on the upper skin before applying seam shadows and sunlight.
  // Use undeformed fabric metres so the mark follows the cells under load.
  vec2 clothMetres=vec2(6.17*u,2.81*(t-.57));
  vec4 printInk=texture(tLogo,clothMetres/4.36+.5,-.35);
  dye=mix(dye,printInk.rgb,printInk.a*vTop);
  dye=mix(dye,navy,.88*seam(edge,.016));
  float pipe=abs(t-(.075+.02*s));
  float binding=seam(pipe,.003)+seam(abs(t-.91),.0018);
  float line=seam(rib,.019);
  float gap=(1.-vTop)*(1.-smoothstep(.048,.059,t))*smoothstep(.0001,.006,t)*smoothstep(.038,.071,rib)*(1.-smoothstep(.77,.85,s));
  // Soft transmission through two skins, stronger on the sunward side.
  float facing=dot(n,uSun);
  float diffuse=max(facing,0.);
  float glancing=pow(1.-abs(dot(n,v)),3.);
  float crown=.76+.18*vTop+.08*n.y;
  vec3 light=(uFill+vec3(.23,.206,.187)*(.37+.63*vSunlit))*crown
      +uBeam*vSunlit*(.67*diffuse+vec3(.42,.33,.24)*max(0.,-facing));
  float curvature=.87+.13*smoothstep(.0,.29,rib);
  vec3 nylon=dye*light*(curvature-.315*line-.12*binding);
  nylon+=.115*glancing*vec3(1.,.73,.52);
  nylon+=.18*vSunlit*pow(max(0.,dot(n,normalize(uSun+v))),22.);
  nylon+=.033*seam(abs(rib-.055),.017);
  nylon=mix(nylon,vec3(.021,.014,.018),gap*.92);
  gl_FragColor=vec4(nylon,1.);
  #include <colorspace_fragment>
}`;

const riser = (side: number, row: number) =>
  new V(side*(.294+row*.008),.92-row*.014,-.18+row*.05);
export {riser};

function linePlan() {
  const pts:number[]=[], ends:number[]=[], edges:number[]=[], st:number[]=[], shade:number[]=[], idx:number[]=[];
  // Endpoints on a rib carry its UV so that cloth and lines deflect together.
  function segment(a:T.Vector3,b:T.Vector3,kind:number,u=0,t=-1) {
    const base=pts.length/3;
    for(const sx of [0,1])for(const sy of [-1,1]){
      pts.push(a.x,a.y,a.z); ends.push(b.x,b.y,b.z); edges.push(sx,sy);
      st.push(u*.5+.5,t); shade.push(kind);
    }
    idx.push(base,base+1,base+2,base+2,base+1,base+3);
  }
  for(const side of [-1,1]) {
    for(const [row,t] of [.107,.375,.705,.994].entries()){
      const brake=row===3;
      const root=riser(side,row);
      for(const [i,tab] of (brake ? [[2,5,8,11,14,17,20,23]] : [[1,4,7],[10,13,16],[19,22,25]]).entries()){
        const middle=tab[Math.floor(tab.length/2)]*side/25;
        const fork=root.clone().lerp(panel(middle,t,false),brake?.31:.565);
        if (brake) {fork.z+=.15;fork.y-=.21;}
        segment(root,fork,brake?3:row);
        if(brake){
          for(let j=0;j<tab.length;j+=2){
            const u=side*(tab[j]+tab[j+1])*.5/25;
            const next=fork.clone().lerp(panel(u,t,false),.58);
            segment(fork,next,4);
            for(const rib of tab.slice(j,j+2)){
              const a=side*rib/25;
              segment(next,panel(a,t,false),5,a,t);
            }
          }
        }else{
          for(const rib of tab){
            const u=side*rib/25;
            segment(fork,panel(u,t,false),i===2?5:4,u,t);
          }
        }
      }
    }
  }
  const g=new T.BufferGeometry();
  g.setIndex(idx);
  g.setAttribute('position',new T.Float32BufferAttribute(pts,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(st,2));
  g.setAttribute('endPoint',new T.Float32BufferAttribute(ends,3));
  g.setAttribute('edge',new T.Float32BufferAttribute(edges,2));
  g.setAttribute('kind',new T.Float32BufferAttribute(shade,1));
  return g;
}

export class Wing extends T.Group {
  private readonly full=sail();
  private readonly light=sail(false,3);
  private readonly fabric:T.Mesh;
  private readonly controls={
    landTime:{value:0},landingOrigin:{value:new T.Vector3()},flutter:{value:1},
    uTime:{value:0}, waterTime:{value:0}, brakeL:{value:0}, brakeR:{value:0}, speedBar:{value:0}, viewport:{value:new T.Vector4()},seat:{value:new T.Matrix4()},
  };
  constructor(env:Environment){
    super();
    const fabric=new T.ShaderMaterial({
      uniforms:{...env,...this.controls}, side:T.DoubleSide, fragmentShader:cloth,
      vertexShader:flightSun+flex+/* glsl */`
        attribute float skin;
        varying float vTop;
        varying vec3 vN,vEye;
        varying vec2 vUv;
        void main(){
          vec4 p=modelMatrix*vec4(loaded(position,uv),1.);
          vSunlit=visibleSun(p.xyz);
          vN=mat3(modelMatrix)*normal;
          vEye=cameraPosition-p.xyz;
          vUv=uv;vTop=skin;
          gl_Position=projectionMatrix*viewMatrix*p;
        }`,
    });
    this.fabric=new T.Mesh(this.full,fabric);
    this.add(this.fabric);
    // Millimetre lines would alias or disappear at 20 m. Expand the
    // projected path and integrate only its fractional pixel coverage.
    const thread=new T.ShaderMaterial({
      uniforms:{...env,...this.controls},transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
      vertexShader:flex+/* glsl */`
        attribute float kind;
        attribute vec2 edge;
        attribute vec3 endPoint;
        uniform vec4 viewport;
        uniform mat4 seat;
        varying vec3 ink;
        varying vec2 stroke;
        void main(){
          vec3 start=position;
          if(start.y<1.)start=(seat*vec4(start,1.)).xyz;
          else start=slack(start);
          vec3 end=uv.y<0.?slack(endPoint):loaded(endPoint,uv);
          vec4 a=modelViewMatrix*vec4(start,1.);
          vec4 b=modelViewMatrix*vec4(end,1.);
          if(max(-a.z,-b.z)<.028){ gl_Position=vec4(2.,2.,2.,1.);return; }
          if(a.z>-.028)a=mix(a,b,(a.z+.028)/(a.z-b.z));
          if(b.z>-.028)b=mix(b,a,(b.z+.028)/(b.z-a.z));
          vec4 p=projectionMatrix*a, q=projectionMatrix*b;
          vec2 d=(p.xy/p.w-q.xy/q.w)*viewport.zw;
          vec2 normal=vec2(-d.y,d.x)/max(length(d),1e-4);
          vec4 clip=mix(p,q,edge.x);
          float near=1.-smoothstep(.32,4.,clip.w);
          float width=kind>=4.?.00103:.00181;
          float scale=projectionMatrix[1][1]*viewport.w*.5;
          float halfWidth=min(2.4,(kind>=4.?.103:.163)+scale*.5*width/clip.w);
          float radius=halfWidth+1.;
          clip.xy+=normal*(radius*2.)*edge.y*clip.w/viewport.zw;
          stroke=vec2(radius*edge.y,halfWidth)*clip.w;
          ink=vec3(.014,.017,.023);
          if(kind==0.)ink=vec3(.434,.026,.011);
          if(kind==1.)ink=vec3(.012,.042,.059);
          if(kind==3.)ink=vec3(.83,.252,.003);
          ink*=.61+.39*near;
          gl_Position=clip;
        }`,
      fragmentShader:/* glsl */`
        varying vec3 ink;
        varying vec2 stroke;
        void main(){
          vec2 line=abs(stroke)*gl_FragCoord.w;
          float a=smoothstep(-.61,.61,line.x+line.y)-smoothstep(-.61,.61,line.x-line.y);
          gl_FragColor=vec4(ink,.89*a);
          #include <colorspace_fragment>
        }`,
    });
    const lines=new T.Mesh(linePlan(),thread);
    lines.onBeforeRender=r=>{r.getCurrentViewport(this.controls.viewport.value)};
    lines.frustumCulled=false;
    this.add(lines);
  }
  detail(full:boolean){this.fabric.geometry=full?this.full:this.light}
  get resources(){return [this.full,this.light]}
  update(f: Flight,seat:T.Matrix4){
    const brake=Math.max(0,-f.bar);
    this.controls.uTime.value=f.time;
    this.controls.waterTime.value=f.waterTime;
    this.controls.landTime.value=f.wingTime;
    this.controls.landingOrigin.value.set(f.x,f.y,f.z);
    this.fabric.frustumCulled=!f.contact;
    this.controls.seat.value.copy(seat);
    this.controls.speedBar.value=clamp(f.bar);
    this.controls.flutter.value=1-.8*f.brakeHold;
    this.controls.brakeL.value=clamp(brake-f.steer*.82);
    this.controls.brakeR.value=clamp(brake+f.steer*.82);
  }
}
