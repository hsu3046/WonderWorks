// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import {plumage} from '../../../projects/world-tree/src/plumage';
import {air,type Environment} from './air';
import {meadowCentre,sites,type Flight} from './flight';
import {sail} from './canopy';
import {Kit} from './gear';
import {smooth} from './relief';
import type {Assets} from './assets';

const finish=air+/* glsl */`
varying vec3 vP,vHue,vN;
void main(){
  vec3 n=normalize(vN);
  if(dot(n,cameraPosition-vP)<0.)n=-n;
  float key=max(dot(n,uSun),0.)+.193;
  vec3 c=vHue*(uFill+key*shadow(vP)*openSky(vP)*uBeam);
  gl_FragColor=vec4(grade(haze(c,vP)),1.);
  #include <colorspace_fragment>
}`;
function eagles(scene:T.Scene,env:Environment) {
  const geometry=plumage('eagle',true);
  const material=new T.ShaderMaterial({uniforms:env,side:T.DoubleSide,fragmentShader:finish,
    vertexShader:/* glsl */`
      varying vec3 vP,vHue,vN;
      attribute vec3 tint;
      attribute float joint;
      uniform float uTime;
      mat2 swivel(float angle){float c=cos(angle),s=sin(angle);return mat2(c,s,-s,c);}
      void main(){
        vec3 p=position,n=normal;
        float seed=3.78*float(gl_InstanceID);
        if(abs(joint)==1.){
          float flap=uTime*15.1+seed;
          float effort=smoothstep(.86,.987,sin(uTime*.53+seed));
          float outer=smoothstep(.3,1.1,uv.x);
          float angle=.08+.074*outer+effort*(.53*sin(flap-uv.x*.48)+.26*outer*sin(flap-1.36));
          mat2 shoulder=swivel(angle*joint);
          p.xy=shoulder*(p.xy-vec2(joint*.122,.07))+vec2(joint*.122,.07);
          n.xy=shoulder*n.xy;
          p.yz=swivel(-effort*outer*.194*cos(flap-.48))*p.yz;
        }else if(joint==3.)p.yz=swivel(1.49)*(p.yz-vec2(-.12,.02))+vec2(-.12,.02);
        vHue=tint;
        vN=mat3(instanceMatrix)*n;
        vP=(instanceMatrix*vec4(p,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
      }`,
  });
  const birds=new T.InstancedMesh(geometry,material,9);
  birds.frustumCulled=false;
  birds.instanceMatrix.setUsage(T.DynamicDrawUsage);
  scene.add(birds);
  const frame=new T.Object3D();
  return (f:Flight)=>{
    birds.count=0;
    const {time,ground}=f;
    for(let k=0;k<f.columns.length;k++){
      const cell=f.columns[k];
      if(Math.abs(cell.x-f.x)>850||Math.abs(cell.z-f.z)>850)continue;
      const start=k<3 ? sites[k] : null;
      const ref=start ? ground.height(start.x,start.z)+start.clearance : cell.base+275;
      const count=start?3:2;
      for(let j=0;j<count;j++){
        const rate=[.13,.18,.105][j],r=[99,67,128][j];
        const theta=-3.73+j*2.8+time*rate;
        const h=ref+[-20,6,-53][j]+9*Math.sin(time*.073+2.64*j);
        const core=f.centre(cell,h);
        const x=core.x+r*Math.cos(theta),z=core.z+r*Math.sin(theta);
        const y=Math.max(h,ground.height(x,z)+23);
        const distance=Math.hypot(x-f.x,y-f.y,z-f.z);
        if(distance>785||birds.count===9)continue;
        frame.position.set(x,y,z);
        frame.rotation.set(-.067*Math.sin(time*.57+j),-theta,.21+.06*Math.sin(time*1.13+j),'YXZ');
        frame.scale.setScalar(1.09*smooth(785,560,distance));
        frame.updateMatrix();
        birds.setMatrixAt(birds.count++,frame.matrix);
      }
    }
    birds.visible=birds.count>0;birds.instanceMatrix.needsUpdate=true;
  };
}

// A second, smaller silhouette reveals the scale of the lift column.
// It stays on the far side of the ridge from the default flight line.
function company(scene:T.Scene,env:Environment){
  const companion=new T.Group();
  const wing=new T.Mesh(sail(true),new T.ShaderMaterial({
    side:T.DoubleSide,uniforms:env,fragmentShader:finish,vertexShader:/* glsl */`
      varying vec3 vP,vHue,vN;
      void main(){
        vP=(modelMatrix*vec4(position,1.)).xyz;
        vN=mat3(modelMatrix)*normal;
        float a=abs(uv.x-.5)+uv.y*.13;
        vHue=a>.5?vec3(.002,.119,.326):a>.411?vec3(1.,.91,.72):vec3(.988,.541,.018);
        gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
      }`,
  }));
  const k=new Kit();
  k.ball(0,.084,.046,.266,.508,.259,0x14223b,8);
  k.ball(0,.65,.145,.147,.153,.162,0xe9eff6,7);
  for(const s of [-1,1])k.pipe([[.11*s,.05,.08],[.14*s,.05,-.41],[.169*s,-.26,-.71]],.113,0x172334,5);
  const pilot=k.mesh(new T.ShaderMaterial({uniforms:env,fragmentShader:finish,vertexShader:/* glsl */`
    varying vec3 vP,vHue,vN;
    attribute vec3 tint;
    void main(){
      vHue=tint;vN=mat3(modelMatrix)*normal;
      vP=(modelMatrix*vec4(position,1.)).xyz;
      gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
    }`}));
  const points=[];
  for(const s of [-1,1])for(const [x,y] of [[4.61,5.35],[2.57,6.98],[.48,7.22]]){
    points.push(new T.Vector3(s*.2,.42,-.08),new T.Vector3(s*x,y,.31));
  }
  const lines=new T.LineSegments(new T.BufferGeometry().setFromPoints(points),new T.LineBasicMaterial({color:0x1c2934,transparent:true,opacity:.31}));
  companion.add(wing,pilot,lines);scene.add(companion);
  return (f:Flight)=>{
    companion.visible=f.site<3;
    if(!companion.visible)return;
    const site=sites[f.site];
    const y=f.ground.height(site.x,site.z)+site.clearance-67+28*Math.sin(f.time*.036);
    const core=f.centre(f.columns[f.site],y);
    const theta=.55+f.time*.071;
    const x=core.x+144*Math.cos(theta),z=core.z+144*Math.sin(theta);
    companion.position.set(x,Math.max(y,f.ground.height(x,z)+45),z);
    companion.rotation.set(.02*Math.sin(f.time),Math.PI-theta,.085+.035*Math.cos(f.time*.63),'YXZ');
    const d=companion.position.distanceTo(env.uPilot.value);
    companion.visible=d<1510;
    lines.visible=d<620;
  };
}

function windsock(scene:T.Scene,env:Environment,a:Assets){
  const x=meadowCentre.x-17,z=meadowCentre.z-29;
  const y=a.ground.height(x,z);
  const pole=new T.Mesh(new T.CylinderGeometry(.039,.065,6.45,9),new T.MeshBasicMaterial({color:0x495563}));
  pole.position.set(x,y+3.13,z);
  const sleeve=new T.Mesh(new T.CylinderGeometry(.162,.344,2.85,18,16,true).rotateZ(-Math.PI/2).translate(1.425,0,0),
    new T.ShaderMaterial({side:T.DoubleSide,uniforms:env,fragmentShader:finish,vertexShader:/* glsl */`
      varying vec3 vP,vHue,vN;
      uniform vec4 uWind;
      uniform float uTime;
      void main(){
        float t=uv.y;
        vec3 p=position;
        float flutter=sin(uTime*8.46-11.*t)*.053+sin(uTime*5.5-8.*t)*.087;
        p.y+=t*(flutter-.16)-t*t*(1.85-.442*min(uWind.z,4.));
        p.xz=mat2(uWind.x,uWind.y,-uWind.y,uWind.x)*p.xz;
        vHue=mod(floor(t*5.),2.)<.5 ? vec3(1.,.054,.005) : vec3(1.);
        vN=normal;vP=(modelMatrix*vec4(p,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
      }`}));
  sleeve.position.set(x,y+6.06,z);
  scene.add(pole,sleeve);
}

export function soaring(scene:T.Scene,env:Environment,a:Assets){
  const birds=eagles(scene,env);
  const leader=company(scene,env);
  windsock(scene,env,a);
  return (f:Flight)=>{birds(f);leader(f)};
}
