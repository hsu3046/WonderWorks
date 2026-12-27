// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three'
import type {Body} from '../physics.ts'
import {inPiazza} from './sun.ts'
import type {Lighting,Textures} from '../light.ts'
import {random} from './kit.ts'

export const featherSpine=(t:number)=>new T.Vector3(.059*Math.sin(t*3.75),.041*Math.sin(t*Math.PI),.5-t)
function feather(){
  const rand=random(105)
  const pos:number[]=[],uv:number[]=[],indices:number[]=[]
  function add(p:T.Vector3,x:number,y:number){pos.push(p.x,p.y,p.z);uv.push(x,y)}
  for(const sign of [-1,1]){
    for(let i=0;i<167;i++){
      const t=.135+.86*i/167
      const notch=i%37===2?.73:i%23===0?.86:1
      const sweep=(1-t)*(1-Math.exp(-(.18+.49*t)/(1-t)**.416))
      const width=(.126+sign*.02)*(.68+.32*Math.sin(t*Math.PI))*Math.sin((t-.135)*Math.PI/.866)**.62
      const reach=notch*(.971+rand()*.048)*(i<13?.7+rand()*.48:1)
      let last=pos.length/3
      for(let j=0;j<7;j++){
        const q=j/6
        // Follow the curved shaft toward a rounded point. Clipping the
        // longer barbs against a plane would shear off the end of the vane.
        const v=featherSpine(t+sweep*q*Math.min(1,reach))
        v.x+=sign*width*reach*Math.sin(q*1.27)
        v.y+=(.016*Math.sin(q*3.74)-.016*q)*Math.min(1,(1-t)*6)+rand()*.0017
        add(v,sign*q,t)
        v.z+=.0087-.0037*q
        add(v,sign*q,t)
        if(j)indices.push(last-2,last-1,last,last,last-1,last+1)
        last+=2
      }
    }
  }
  const rachis=14,shaftStart=pos.length/3
  for(let i=0;i<=48;i++){
    const a=featherSpine(i/48)
    for(let j=0;j<rachis;j++){
      const t=j*Math.PI*2/rachis,r=.0078*(1-.91*i/48)
      add(a.clone().add(new T.Vector3(r*Math.cos(t),r*Math.sin(t)+.003,0)),2,i/48)
      if(!i)continue
      const f=shaftStart+(i-1)*rachis+j,g=f+(j+1)%rachis-j
      indices.push(f,g,g+rachis,f,g+rachis,f+rachis)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(indices);g.computeVertexNormals()
  return g
}
function paper(){
  const g=new T.PlaneGeometry(.21/.297,1,15,18)
  g.rotateX(-Math.PI/2)
  const p=g.attributes.position
  for(let i=0;i<p.count;i++)p.setY(i,.034*p.getX(i)**2+.008*Math.sin(9*p.getZ(i)))
  g.computeVertexNormals()
  return g
}
const finishes=['steel','wood','feather','basketball','tennis','ping','paper','marble']

// Keep an immutable rest shape. Deflection, normals and ground support
// are evaluated from it even for reverse seeks, never from the last frame.
export function flexibleSurface(g:T.BufferGeometry,quill:boolean){
  const p=g.getAttribute('position')
  if(p instanceof T.BufferAttribute)p.setUsage(T.DynamicDrawUsage)
  const weights=new Float32Array(p.count*3)
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i),u=.5-z
    weights[3*i]=p.getY(i)
    weights[3*i+1]=quill?u*u*(u-.23):.39*(z*z+.6*x*x)
    weights[3*i+2]=quill?(x-.059*Math.sin(u*3.75))*u:1.1*z*x
  }
  let lastBend=0,lastTwist=0
  return (bend:number,twist:number)=>{
    if(lastBend===bend&&lastTwist===twist)return
    lastBend=bend;lastTwist=twist
    for(let i=0;i<p.count;i++){
      const j=i*3
      p.setY(i,weights[j]+bend*weights[j+1]+twist*weights[j+2])
    }
    p.needsUpdate=true
    g.computeVertexNormals()
    g.computeBoundingSphere()
  }
}

export function specimen(body:Body,maps:Textures,lights?:Lighting){
  const shade=inPiazza(lights)
  const index=finishes.indexOf(body.id)
  const geo=body.id==='feather'?feather():body.id==='paper'?paper():body.id==='marble'
    ?new T.SphereGeometry(.5,112,76):new T.SphereGeometry(.5,64,44)
  const material=new T.ShaderMaterial({
    side:T.DoubleSide,
    uniforms:{...shade.uniforms,captured:{value:false},plazaLow:{value:null},plazaMid:{value:null},plazaHigh:{value:null},
      direction:{value:new T.Vector3(.48,1.,.79).normalize()},warmth:{value:0},metal:{value:maps.alloy},
      timber:{value:maps.wood},aggregate:{value:maps.granite},sky:{value:maps.sky},item:{value:index}},
    vertexShader:`
      varying vec3 P,N,face;
      varying vec2 tex;
      void main(){
        tex=uv;
        P=(modelMatrix*vec4(position,1.)).xyz;
        N=normalize(mat3(modelMatrix)*normal);
        face=position*2.;
        gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
      }
    `,
    fragmentShader:shade.glsl+`
      varying vec3 P,N,face;
      varying vec2 tex;
      uniform sampler2D metal, timber, sky, aggregate;
      uniform int item;
      uniform bool captured;
      uniform float warmth;
      uniform vec3 direction;
      uniform samplerCube plazaLow,plazaMid,plazaHigh;
      float random(vec2 v){
        vec3 a=fract(v.xyx*vec3(.103,.097,.124));
        a+=dot(a,a.yzx+33.33);
        return fract((a.x+a.y)*a.z);
      }
      float stroke(float x,float r){float e=fwidth(x)*.55;return 1.-smoothstep(r-e,r+e,abs(x));}
      vec3 city(vec3 ray,float bias){
        vec3 paving=textureCube(plazaLow,ray,bias).rgb;
        vec3 square=textureCube(plazaMid,ray,bias).rgb;
        vec3 roof=textureCube(plazaHigh,ray,bias).rgb;
        return mix(mix(paving,square,smoothstep(.4,23.,P.y)),roof,smoothstep(23.,56.,P.y));
      }
      // Fold two mineral beds through the local volume. Their branches and
      // fine grain follow the rolling stone without a UV seam at either pole.
      float cloud(vec2 p){
        vec2 a=floor(p),q=fract(p);
        q=q*q*(3.-2.*q);
        return mix(mix(random(a),random(a+vec2(1,0)),q.x),
                   mix(random(a+vec2(0,1)),random(a+vec2(1,1)),q.x),q.y);
      }
      float rock(vec2 p){
        mat2 drift=mat2(1.68,1.23,-1.23,1.68);
        float v=0.,weight=.5;
        for(int i=0;i<6;i++){
          v+=weight*cloud(p);
          weight*=.51;p=drift*p+vec2(3.16,1.42);
        }
        return v;
      }
      vec3 marble(vec3 p){
        vec2 bed=vec2(p.x-.41*p.z,p.y+.57*p.z-.43*p.x);
        vec2 cut=vec2(p.z+.29*p.y,p.y-.17*p.x);
        float folds=rock(2.67*bed+1.04*cut);
        float sheet=rock(4.6*cut+folds+1.68*bed);
        float grain=texture2D(aggregate,bed*1.74+cut*.29).r-.31;
        float d=bed.y*.974+1.08*(folds-.48)+.25*(sheet-.43)+.036*grain;
        float parallel=abs(fract(d*1.24+.45)-.5);
        float first=abs(d+.036),second=abs(d-.176+.32*(sheet-.37));
        float clouds=smoothstep(.35,.7,.71*sheet+.29*folds);
        float grey=.26*(1.-smoothstep(.0,.14,parallel))+.22*(1.-smoothstep(.0,.155,second));
        grey+=.42*(1.-smoothstep(.0,.056,first))+.22*stroke(first,.006);
        grey+=.20*stroke(second,.005)+.22*stroke(parallel,.008);
        grey+=.39*stroke(d+.072+.2*(sheet-.48),.004);
        vec3 stone=mix(vec3(.992,.967,.909),vec3(.738,.773,.794),clouds*.82);
        stone=mix(stone,vec3(.19,.24,.282),min(.96,grey)*(.62+.61*sheet));
        stone=mix(stone,vec3(.67,.446,.295),.5*stroke(d-.36+.81*(folds-.5),.006));
        return stone+.126*grain;
      }
      void main(){
        vec3 n=normalize(N)*(gl_FrontFacing?1.:-1.);
        vec3 eye=normalize(P-cameraPosition);
        vec3 sun=normalize(direction);
        float light=sunlightAt(P);
        float diff=clamp(dot(n,sun),0.,1.)*light;
        float fresnel=pow(1.-abs(dot(n,eye)),3.);
        vec3 lamp=mix(vec3(.399,.356,.326),vec3(.544,.636,.731),.5+.5*n.y)+mix(vec3(.661,.559,.398),vec3(.821,.403,.206),warmth)*diff;
        vec3 reflected=reflect(eye,n);
        float spec=max(0.,dot(reflected,sun))*light;
        float grain=random(floor(tex*vec2(812.,436.)));
        vec3 col=vec3(.95);
        if(item==0){
          vec2 st=vec2(.5+atan(reflected.z,reflected.x)/6.283185,.5+asin(clamp(reflected.y,-1.,1.))/3.141593);
          vec3 up=texture2D(sky,st).rgb;
          vec3 horizon=vec3(.15,.168,.188)+.118*sin(58.*st.x+1.5*cos(93.*st.x));
          float band=.093+.078*sin(st.x*74.)+.041*cos(st.x*115.);
          vec3 steel=mix(vec3(.359,.331,.305)+reflected.y*.21,horizon,smoothstep(-.29,.03,reflected.y));
          steel=mix(steel,pow(up*1.147,vec3(.44)),smoothstep(band-.16,band+.062,reflected.y));
          if(captured){
            steel=mix(steel,city(reflected,.32)*.949,.914);
          }
          steel=mix(steel,vec3(.48,.565,.618),.155)*mix(vec3(.77,.829,.898),vec3(1.),light);
          steel+=.195*(texture2D(metal,tex*vec2(2.,1.)).r-.44);
          steel+=vec3(.341,.413,.488)*fresnel+.153*pow(spec,4.)+.9*pow(spec,95.);
          gl_FragColor=vec4(steel,1.);return;
        }else if(item==1){
          float a=sin(51.*face.y+4.2*sin(face.z*2.)+1.13*cos(11.*face.x));
          vec3 wood=texture2D(timber,vec2(tex.x,tex.y+.038*cos(tex.x*6.3))*.96).rgb;
          col=wood*vec3(1.187,.811,.592)*(.91+.061*a+.032*sin(face.y*119.));
        }else if(item==2){
          float shaft=step(1.3,tex.x);
          float fibre=min(1.,abs(tex.x));
          // Cross-bars run across the vane rather than following the UV
          // seams. Each individual barb carries its own short streaks.
          float u=.5-.5*face.z;
          float fibreTint=random(vec2(tex.y,sign(tex.x)));
          float t=u-.049*fibre+.013*(fibreTint-.5);
          float bars=smoothstep(.54,.91,sin(60.*t+.57*cos(21.*t)));
          float glint=1.-abs(dot(n,eye));
          vec3 blue=mix(vec3(.051,.284,.518),vec3(.059,.578,.704),.72*glint+.22*sin(9.*u));
          vec3 ink=vec3(.039,.091,.157),ivory=vec3(.991,.942,.798);
          vec3 barb=mix(blue,ink,.31*fibre+.18*step(tex.x,0.));
          barb=mix(barb,ink,.87*bars*smoothstep(.44,.59,t));
          barb=mix(barb,ink,smoothstep(.82,.91,t));
          barb=mix(barb,ivory,smoothstep(.924,.941,t));
          barb=mix(barb,ivory,.91*(1.-smoothstep(.18,.42,u+.09*tex.x)));
          barb=mix(barb,ivory,.73*smoothstep(.85,1.,fibre)*smoothstep(.05,.21,tex.x));
          float vanes=.881+.202*fibreTint+.049*sin(941.*tex.y)+.062*grain;
          vec3 stem=mix(vec3(.837,.651,.438),ivory,smoothstep(0.,.55,u));
          col=mix(barb*vanes,stem,shaft);
          lamp=mix(lamp,vec3(.958,.957,.994),.36)+.074*abs(dot(n,sun))*light;
          gl_FragColor=vec4(col*lamp+.053*fresnel+.091*pow(spec,23.),1.);return;
        }else if(item==3){
          vec3 p=normalize(face);
          vec3 leather=vec3(.908,.385,.123)*(.88+.179*grain);
          float seam=min(abs(p.x),min(abs(p.y),abs(abs(p.z)-(.529+.181*cos(p.y*4.1)))));
          col=mix(leather,vec3(.168,.106,.082),stroke(seam,.027));
        }else if(item==4){
          vec3 p=normalize(face);
          float seam=p.y-.648*cos(2.*atan(p.z,p.x));
          col=mix(vec3(.81,.883,.096),vec3(.963,.971,.809),stroke(seam,.072))*(.928+.125*grain);
        }else if(item==7){
          vec3 stone=marble(normalize(face));
          vec3 glaze=captured?city(reflected,2.5):vec3(.831,.897,.998);
          vec3 lit=stone*(lamp*.93+.067);
          lit=mix(lit,glaze,.067+.34*fresnel)+.09*fresnel+.094*pow(spec,21.)+.81*pow(spec,290.);
          gl_FragColor=vec4(lit,1.);return;
        }else if(item==6){
          lamp=mix(lamp,vec3(.811),.173);
          col=vec3(.99,.981,.939)*(.93+.07*grain);
        }
        gl_FragColor=vec4(col*lamp+.14*fresnel+.136*pow(spec,19.),1.);
      }
    `
  })
  const mesh=new T.Mesh(geo,material)
  mesh.name=body.id;mesh.scale.setScalar(body.diameter)
  return mesh
}
