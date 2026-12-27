// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// A sequence of overlapping cirques rises behind the tree line. Each slope starts
// under the neighbouring foot and has its own watershed and prevailing snow line.
import type {Scene} from 'three';
import {cirques} from './detail';
import {Batch,V,surface,type Uniforms} from './model';
import {TAU,noise,mix} from './land';
import {fragment,plain} from './light';

const glacier=fragment+/* glsl */`
void main(){
  vec3 p=vP, N=normalize(vN);
  vec3 d=normalize(p-cameraPosition);
  float row=vTint.x;
  vec2 st=vec2(vUv.x*72.,p.y*.021);
  vec3 bump=texture2D(tStoneN,st*1.3).xyz*2.-1.;
  vec3 n=mapped(N,p,st,bump,.56);
  float cut=texture2D(tStone,st).r;
  float strata=windNoise(st*vec2(1.7,8.)+vTint.y*.17);
  float flank=max(0.,dot(n,uMoon));
  float rim=pow(max(0.,1.-abs(dot(d,N))),3.);
  float sun=pow(max(0.,dot(d,uMoon)),4.);
  float side=dot(N,normalize(vec3(.81,.51,.1)));
  float dust=.47*windNoise(st*2.7)+.53*windNoise(st*8.);
  float snow=smoothstep(.30,.58,.52*n.y+.46*N.y+.41*dust+.055*bump.y
    -.21*(1.-smoothstep(62.,185.,p.y))-.158);
  float light=.42+.46*side+.21*strata;
  vec3 rock=vec3(.006,.012,.027)+silver*(.005+cut*.22)*max(.0,light);
  vec3 white=vec3(.057,.115,.203)*(.32+.88*light)+silver*(.171*flank+.047*rim);
  vec3 stone=mix(rock,white,snow);
  float heights=smoothstep(34.,196.+152.*row,p.y);
  vec2 q=p.xz*.0103+vec2(0.,p.y*.013)-uWindTravel*.0027;
  float cloud=windNoise(q)*.66+windNoise(q*2.76)*.34;
  float belt=exp(-abs(p.y-100.-cloud*48.)*.016)*smoothstep(.16,.88,cloud);
  vec3 haze=mix(vec3(.029,.063,.137),vec3(.066,.135,.224),row);
  haze+=sun*vec3(.014,.034,.056)+vec3(.043,.064,.093)*belt;
  float coverage=clamp(.15+.36*row+.46*(1.-heights)+.49*belt,.0,.91);
  gl_FragColor=vec4(mix(stone,haze,coverage),1.);
}`;

// Sampling periodic coordinates instead of an angular noise argument closes the last seam.
export function ranges(scene:Scene,uniforms:Uniforms){
  const mesh=new Batch(), normal=new V(0,1,0), count=1152, steps=25;
  for(let ring=0;ring<3;ring++){
    const foot=[361,495,694][ring], peak=[572,807,1094][ring];
    const seed=91.2+ring*617.45;
    const height=[123,210,326][ring];
    for(let j=0;j<=steps;j++){
      const u=j/steps, t=1-(1-u)**1.33;
      for(let i=0;i<=count;i++){
        const a=i*TAU/count,s=Math.sin(a),c=Math.cos(a);
        const bend=.059*noise(5.3*s+seed,5.3*c);
        const r=mix(foot,peak,t)*(1.+.048*noise(8*s,8*c+seed));
        const x=Math.sin(a+bend*(1.-t)),z=Math.cos(a+bend*(1.-t));
        const field=(k:number,drift=0)=>noise(x*k+seed+(1-t)*drift,z*k+seed*.64-(1-t)*drift);
        const face=(k:number,v:number)=>.52-Math.abs(field(k,v));
        // Concave talus, wind-cut ridges, then the narrow crest.
        const crest=.90+.19*field(4)+.34*face(8,1.7)+.115*field(13,3.1)+.077*face(27,6.7)
          +.036*face(52,14.4)+.02*field(122,22.3);
        const y=-47*(1-t)+height*(.63*t+.37*t*t)*crest;
        const gully=(1-t)*(.24*field(6,1.4)+.22*face(15,3.5)+.109*face(34,9.6)+.063*field(60,11.7));
        const id=mesh.length;
        mesh.point(new V(x*r,y+height*gully*Math.sqrt(t),z*r),normal,i/count,t,[ring*.5,crest,t]);
        if(i&&j)mesh.quad(id-count-2,id-1,id,id-count-1);
      }
    }
  }
  const range=surface(scene,'Three snow lines · fjell',mesh.geometry(true),uniforms,plain,glacier);
  range.renderOrder=7;
  cirques(range,count,32);
}
