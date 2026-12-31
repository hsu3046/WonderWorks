// SPDX-License-Identifier: GPL-3.0-only
import {
  AdditiveBlending, BackSide, BoxGeometry, DoubleSide, InstancedMesh,
  Mesh, PlaneGeometry, Scene, ShaderMaterial, TorusGeometry, Vector3, type Vector4, type Texture,
} from 'three'
import { Mason, TAU, bronze, gilt, matrix, trim } from './mason'
import { fern, shoots, ivy } from './growth'
import { CELL, CEILING as H, HALF, FIRST_RISER, TREAD, RISE, RISERS, random, type Plan } from './maze.ts'

export function skylight(coarse=false) {
  const b = new Mason(coarse)
  for(const s of [-1,1]) {
    b.block([s*(HALF+.83)*.5,H+.096,0],[HALF-.83,.225,CELL],0x736c60)
    b.block([0,H+.096,s*(HALF+.74)*.5],[1.67,.225,HALF-.74],0x655c53)
    b.block([s*.916,H+.15,0],[.232,.717,1.94],0x8d8378)
    b.block([0,H+.15,s*.824],[1.68,.717,.225],0x8d8378)
  }
  for(let i=-2;i<=2;i++) b.bar([i*.292,H,-.805],[i*.292,H,.805],.042,0x191b1f)
  b.block([0,H+.43,0],[1.82,.125,1.74],0x89ceff,0,2)
  return b.build()
}

export function stairs(coarse=false) {
  const b = new Mason(coarse), rng=random(9790)
  b.block([0,-.082,-.347],[3,.159,.75],trim)
  for(let i=0;i<RISERS;i++) {
    const d=FIRST_RISER+TREAD*(i+.5),h=(i+1)*RISE
    b.block([0,h-.141,-d],[3.42,.282,TREAD+.016],0xe7d5b9,.017,0,undefined,rng())
    b.block([0,h-.107,-d+TREAD*.49],[2.65,.029,.034],0x9b8769,.007)
  }
  const top=RISERS*RISE
  for(const s of [-1,1]) {
    for(let i=0;i<9;++i){
      for(let k=0;k<5;++k){
        const width=1.136, d=width*(k+.5)
        b.block([s*1.695,.277+i*.563,-d],[.66,.565,width+.004],
          [0xcbc4b4,0xd4ccb9,0xb8b2a3][Math.floor(rng()*3)],.017,0,undefined,rng())
      }
    }
    // Worn rails follow the slope down to the sanctuary.
    for(let k=0;k<5;k++) {
      const y=.423+RISE*k*2, d=1.02+TREAD*k*2
      b.block([s*1.338,y,-d],[.188,.365,.937],0x917c69,.013,0,[.308,0,0])
      b.block([s*1.323,y+.214,-d],[.238,.1,.948],0xcbbd9c,.012,0,[.308,0,0])
    }
    // Pair of inscribed jambs between the shaded steps and the bright terrace.
    b.block([s*1.497,2.79,-5.287],[.542,3.422,.72],0xbeb59d,.024)
    for(const y of [1.573,1.74,3.948,4.17]) {
      b.block([s*1.434,y,-5.281],[.697,.157,.892],0xe7d8b7,.015)
      b.block([s*1.412,y+.098,-5.282],[.644,.039,.846],bronze,.006,1)
    }
    for(let j=0;j<4;j++) {
      const z=-5.487+j*.139
      b.bar([s*1.226,1.8,z],[s*1.226,4.011,z],.061,0xe7d5b9)
    }
    b.block([s*1.31,4.11,-2.91],[.341,.228,5.27],0x91836a,.018)
    b.block([s*1.307,3.94,-2.91],[.255,.114,5.27],0xcdbb97,.013)
    for(let k=0;k<4;k++) {
      const d=5.937+k*.732
      const h=.33+rng()*.103
      b.block([s*1.61,top+h*.5-.09,-d],[.536,h+.25,.737],0xbaac8c,.026,0,undefined,rng())
      b.block([s*1.59,top+h+.07,-d],[.56,.124,.742],0xdbccae,.021,0,[.006,rng()*.05,.011],rng())
    }
    // Two bases from the ruined portico, only one still bearing a shaft.
    b.block([s*1.491,top+.29,-7.97],[.707,.77,.766],0x9b907c,.024)
    b.block([s*1.491,top+.714,-7.97],[.774,.129,.805],0xcdbda2,.024)
    b.lathe([s*1.491,top+.75,-7.97],[[.36,0],[.36,.062],[.319,.089],[.332,.128],[.32,.174],[.251,.201]],trim)
    const length=s<0 ? 2.83 : .435
    const column=(u:number,v:number)=>{
      const a=TAU*u, r=.255-.03*v+.018*Math.cos(16*a)
      const nick=s<0 ? 0 : .094*Math.sin(a*4)+.034*Math.cos(18*a)
      return new Vector3(s*1.491+Math.sin(a)*r,top+.943+(length+nick)*v,-7.97+Math.cos(a)*r)
    }
    b.patch(coarse?32:80,4,column,0xded4bb,0,[.98,.63*length])
    if(s<0) {
      b.block([s*1.491,top+3.83,-7.97],[.655,.237,.691],0xcabc9e,.027)
      b.block([s*1.49,top+3.997,-7.97],[.731,.138,.76],trim,.02)
    } else {
      const centre=new Vector3(s*1.491,top+1.298,-7.97)
      b.patch(coarse?32:80,2,(u,v)=>column(u,1).lerp(centre,v),trim)
    }
    b.add(fern(s+1,coarse),matrix([s*1.32,top-.013,-6.3],[0,-s*Math.PI/2,0],[1.18,1.32,1.07]))
    b.add(shoots((s+1)/2,coarse),matrix([s*1.29,top,-7.11],[0,-s*Math.PI/2,0],[.74,1.61,.77]))
    b.add(ivy(s+1,coarse),matrix([s*1.1,1.76,-5.04],[0,-.68*s,0],[.32,.611,.52]))
  }
  for(let j=0;j<7;j++) b.block([0,4.435,-.399-.784*j],[3.73,.546,.791],0xb9a98f,.014,0,undefined,rng())
  // A waist-high broken parapet frames the bay. Plants inhabit the joints
  // between the slabs, never the central part of the steps.
  for(let j=0;j<5;j++) for(let i=-1;i<=1;i++) {
    b.block([i*1.17,top-.142,-5.421-j*.712],[1.176,.292,.713],0xe6d4b4,.015,0,undefined,rng())
  }
  b.add(shoots(0,coarse),matrix([-.074,top,-8.19],[0,0,0],[.7,1.23,.89]))
  for(let i=-2;i<=2;i++) {
    const z=-8.447+.05*rng()
    const h=top+.073+.064*rng()
    b.block([i*.713,h,z],[.718,.25,.643],0x938b78,.028,0,undefined,rng())
  }
  return b.build()
}

export function sunDisc(coarse=false) {
  const b = new Mason(coarse)
  b.cylinder([0,0,.06],.523,.584,.178,0x815f3f,1,36,[Math.PI/2,0,0])
  b.add(new TorusGeometry(.49,.033,coarse?4:8,coarse?18:48),matrix([0,0,.155]),gilt,1)
  b.oval([0,0,.18],[.196,.196,.089],0xffc449,2)
  for(let i=0;i<20;i++){
    const theta = i*TAU/20, p = Math.cos(theta), q = Math.sin(theta)
    const r = i%2 ? .659 : .416
    b.bar([p*.25,q*.25,.19],[p*r,q*r,.19],.019,i%2 ? 0xffcb57 : bronze,i%2 ? 2 : 1)
  }
  return b.build()
}

export function daylight(scene: Scene, plan: Plan, noise: Texture, sky: Texture, clock: {value: number}, reveal:{value:number}, exitLight:{value:Vector4}) {
  const wells = plan.pieces.filter(p=>p.kind === 'well')
  const shafts = new InstancedMesh(new BoxGeometry(3.83,H-.06,3.83),new ShaderMaterial({
    transparent:true,blending:AdditiveBlending,depthWrite:false,side:BackSide,
    uniforms: { noiseMap:{value:noise},clock },
    vertexShader:/* glsl */`
      varying vec3 vPoint,vCenter;
      void main(){
        vPoint = (instanceMatrix*vec4(position,1.)).xyz;
        vCenter = instanceMatrix[3].xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(vPoint,1.);
      }`,
    fragmentShader:/* glsl */`
      uniform float clock;
      uniform sampler2D noiseMap;
      varying vec3 vPoint, vCenter;
      void main(){
        // Intersect the view ray with a column of dust slanting from the grille.
        vec3 P = cameraPosition - vCenter;
        vec3 V = vPoint - cameraPosition;
        float d = length(V);
        V /= d;
        // vCenter is halfway up the room. Back-project to the actual top
        // grille so each shaft originates between its five iron bars.
        vec2 slope = vec2(.214,.061);
        vec2 aperture = vec2(.796,.707);
        vec2 q = (P.xz + (P.y-vCenter.y)*slope)/aperture;
        vec2 v = (V.xz + V.y*slope)/aperture;
        float vv = max(.001,dot(v,v));
        float closest = -dot(q,v)/vv;
        float r2 = dot(q+v*closest,q+v*closest);
        float e = sqrt(max(.0,1.-r2)/vv);
        vec2 caps = (vec2(-2.3,2.3)-P.y)/(V.y+.00001);
        float start = max(.0,max(closest-e,min(caps.x,caps.y)));
        float end = min(d,min(closest+e,max(caps.x,caps.y)));
        float through = clamp(end-start,.0,3.5);
        vec3 p = P+V*(start+end)*.5;
        vec2 section = p.xz+(p.y-vCenter.y)*slope;
        float bar = abs(mod(section.x+.146,.292)-.146);
        float rays = smoothstep(.018,.091,bar);
        float haze = texture2D(noiseMap,p.xy*.28+clock*vec2(.009,-.014)).g;
        float height = clamp(.53+.21*p.y,.0,1.);
        float value = through* (.19+.81*height) * (.4+.6*haze) * (.83+.6*rays);
        value *= 1.12*pow(max(.0,1.-r2),1.12)*(1.-smoothstep(15.,24.,d));
        gl_FragColor = vec4(vec3(.093,.204,.283)*value,1.);
      }`,
  }),wells.length)
  wells.forEach((p,i)=>shafts.setMatrixAt(i,matrix([p.x,H/2,p.z])))
  shafts.renderOrder = 1
  scene.add(shafts)
  const {gate}=plan
  // The sky sits beyond the last lintel. Sample by viewing direction, so the
  // mountains stay at infinity while the parapet and its plants have parallax.
  const outside=new Mesh(new PlaneGeometry(38,32),new ShaderMaterial({
    side:DoubleSide,
    uniforms:{radiance:{value:sky},reveal,exitLight},
    vertexShader:/* glsl */`
      varying vec3 bearing;
      void main(){
        vec4 world=modelMatrix*vec4(position,1.);
        bearing=(world.xyz-cameraPosition)*mat3(modelMatrix);
        gl_Position=projectionMatrix*viewMatrix*world;
      }`,
    fragmentShader:/* glsl */`
      varying vec3 bearing;
      uniform sampler2D radiance;
      uniform float reveal;
      uniform vec4 exitLight;
      // Distant gulls bank through the haze above the bay.
      float gull(vec2 q, float phase, float span) {
        vec2 p=q/span;
        float x=abs(p.x);
        float beat=sin(phase)*(.33+.19*sin(phase*.36));
        float wing=.29*sin(x*3.47)+x*beat+.11*sin(phase*.37)*p.x;
        float feather=abs(p.y-wing)-.092*(1.-smoothstep(.12,1.,x));
        float edge=max(.025,.7*fwidth(q.x)/span);
        return 1.-smoothstep(-edge,edge,max(feather,x-1.));
      }
      void main(){
        vec3 r=normalize(bearing);
        vec2 uv=vec2(atan(r.x,-r.z),asin(r.y))/3.14159265+vec2(.438,.5);
        // Diffuse the horizon behind sea mist until the eyes adjust.
        float focus=exitLight.y;
        vec3 env=(exp2(texture2D(radiance,uv,2.6*(1.-focus)).rgb*10.)-1.)/95.;
        vec3 x=env*vec3(1.08,1.,.87);
        x/=1.+.58*sqrt(x);
        vec3 color=clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);
        float sun=length(uv-vec2(.4766,.5229));
        float mist=smoothstep(-.27,.02,r.y);
        color+=vec3(1.,.694,.356)*(.008/(sun+.009))*mist;
        float scatter=exp(-sun*15.);
        vec3 haze=vec3(1.,.786,.49)*(.036+.22*mist+.91*scatter);
        vec3 veiled=mix(haze,color,.47)*(.28+.62*exitLight.x);
        veiled*=mix(.33+.67*exp(-abs(r.y-.09)*4.),1.,exitLight.x);
        color=mix(veiled,color,focus);
        float flight=smoothstep(.7,2.25,reveal)*(1.-smoothstep(6.2,7.7,reveal));
        vec2 p=uv-vec2(.355+.032*reveal,.518+.004*sin(reveal*.9));
        float birds=gull(p,reveal*7.,.0051);
        birds+=gull(p+vec2(.018,-.009),reveal*6.2+.8,.0038);
        birds+=gull(p+vec2(.031,.003),reveal*7.8+.2,.0031);
        color*=1.-.68*flight*birds*smoothstep(.012,.046,sun);
        gl_FragColor=vec4(color,1.);
      }`,
  }))
  const m = matrix([gate.x,1.5,gate.z],[0,-gate.dir*Math.PI/2,0])
  outside.position.copy(new Vector3(0,0,-9.54).applyMatrix4(m))
  outside.rotation.y = -gate.dir*Math.PI/2
  outside.renderOrder=3
  scene.add(outside)
  return outside
}
