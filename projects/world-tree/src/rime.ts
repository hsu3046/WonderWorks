// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {pieces} from "./detail";
// Old man's beard, the thin ice that forms along a drip line and the bead just below it.
// Each cluster starts inside the supporting bark. Gravity determines its local vertical.
import type {Scene} from 'three';
import {Batch,V,surface,offset,type Uniforms} from './model';
import {ground,random,TAU} from './land';
import {plain,fragment} from './light';

const wet=fragment+/* glsl */`
void main(){
  if(uCasting){gl_FragColor=vec4(0.);return;}
  vec3 n=normalize(vN),v=normalize(cameraPosition-vP);
  float rim=pow(max(0.,1.-abs(dot(n,v))),2.4);
  float resinGlow=.68*resin(vP)+.76*pulse(vP);
  float sun=moonlight(vP+n*.08);
  float d=windNoise(vP.xz*5.+vP.y*13.);
  vec3 c=vec3(.045,.091,.052)*(.3+.7*d+.37*sun)+silver*rim*.027;
  c+=vec3(.016,.031,.029)*vTint.y+gold*resinGlow*.14;
  if(vTint.x>.5){
    float band=.5+.5*cos(54.*vP.y+8.*d);
    float flicker=.5+.5*sin(uTime*1.83+vP.x*2.+vP.z*.49);
    vec3 facet=normalize(cross(dFdx(vP),dFdy(vP)));
    vec3 reflected=reflect(-v,facet);
    float glint=pow(max(0.,dot(reflected,uMoon)),16.);
    c=mix(vec3(.019,.054,.089),vec3(.101,.203,.273),d)*(.46+.34*sun+.2*band);
    c+=silver*(.25*rim+.042*flicker+1.76*glint*sun);
    c+=gold*(.026+resinGlow*(.49+.23*rim));
    c+=ice*.32*step(1.5,vTint.x)*flicker;
  }
  gl_FragColor=vec4(fog(c,vP),1.);
}`;

export class Rime {
  private readonly b=new Batch(true);
  private readonly rng=random(11376);
  tuft(p:V,scale:number,lichen=true){
    const {b,rng}=this;
    const length=Math.min(scale,p.y-ground(p.x,p.z)-.3);
    if(length<.36||p.z< -3)return;
    const reach=length*rng(.59,1.);
    const n=lichen?6:4;
    for(let j=0;j<n;j++){
      const a=rng(0,TAU),h=rng(.29,1.)*reach;
      const q=offset(p,a,rng(.02,.29)*length,.08*length);
      const frozen=!lichen||rng()<.19;
      const w=(frozen?.064:.019)*h;
      const axis=Array.from({length:8},(_,i)=>{
        const t=i/7;
        const dx=frozen?.008:.084;
        return offset(q,a+t*5.23,dx*h*Math.sin(t*5.1+a),-h*t);
      });
      if(frozen){
        b.tube(axis,(t,theta)=>w*(.043+1.42*(1.-t)**1.62)*(.93+.092*Math.sin(theta*4.+t*16)),[1,0,0],6);
        if(h>.49)b.ellipsoid(axis[7],new V(w*.27,w*.39,w*.27),[2,0,0],6,4);
      }else{
        b.branch(axis,w,w*.076,[0,rng(),0],3);
        for(const k of [2,4]){
          const point=axis[k],angle=a+2.44*k;
          b.branch([point,offset(point,angle,h*.094,-h*.07),offset(point,angle,h*.107,-h*.346)],
            w*.84,.003,[0,rng(),0],3);
        }
      }
    }
  }
  build(scene:Scene,uniforms:Uniforms){
    pieces(surface(scene,'Beard lichen · frozen sap',this.b.geometry(),uniforms,plain,wet),this.b.shapes,34,6,25,false);
  }
}
