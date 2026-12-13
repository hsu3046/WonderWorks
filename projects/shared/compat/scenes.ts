// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import type {Artwork} from '../runtime/stage';
import {atmosphere,dust} from '../runtime/effects';
import {center,lap,speed} from '../../afterglow/src/live/route';
import {Flight,shots,motion,type Manifest} from '../../kyoto/web/flight';

const {sin,cos,PI}=Math;

// Procedural detail stays on the GPU and needs no per-frame texture uploads.
function shade(material:T.Material,code:string){
  material.customProgramCacheKey=()=>code;
  material.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 wPos;\n'+shader.vertexShader.replace('#include <project_vertex>',`
      vec4 local=vec4(transformed,1.);
      #ifdef USE_INSTANCING
        local=instanceMatrix*local;
      #endif
      wPos=(modelMatrix*local).xyz;
      #include <project_vertex>`);
    shader.fragmentShader='varying vec3 wPos;\n'+shader.fragmentShader.replace('#include <color_fragment>',
      '#include <color_fragment>\n'+code);
  };
}

function instances(scene:T.Scene,geometry:T.BufferGeometry,n:number,color:number,place:(o:T.Object3D,i:number)=>void){
  const mesh=new T.InstancedMesh(geometry,new T.MeshStandardMaterial({color}),n);
  const dummy=new T.Object3D();
  for(let i=0;i<n;i++){
    place(dummy,i);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);
  }
  scene.add(mesh);return mesh;
}

const ocean:Artwork=({scene,camera,signal})=>{
  atmosphere(scene,0x075469,0x073c54,0xbfffff,.047);
  const specks=dust(scene,signal,2400,55);
  const count=1250,obj=new T.Object3D();
  const fish=instances(scene,new T.SphereGeometry(1,9,6),count,0x9ec6ce,()=>{});
  const tails=instances(scene,new T.ConeGeometry(1,1,3),count,0x4898ae,()=>{});
  fish.frustumCulled=tails.frustumCulled=false;
  const rocks=instances(scene,new T.IcosahedronGeometry(1,1),450,0x315762,(o,i)=>{
    o.position.set(29*sin(i*67),-9,29*cos(i*21));o.scale.set(1+i%4,.3+i%3,2);
  });
  rocks.position.y=-1;
  const seabed=new T.Mesh(new T.PlaneGeometry(100,100),new T.MeshStandardMaterial({color:0x4c8b91}));
  seabed.rotation.x=-PI/2;seabed.position.y=-9;scene.add(seabed);
  for(const material of [seabed.material,fish.material,rocks.material])shade(material,`
    vec2 q=wPos.xz+wPos.y*.35;
    float wave=sin(q.x*2.7+sin(q.y*2.))+cos(q.y*3.1+cos(q.x*1.8));
    diffuseColor.rgb*=vec3(.55,.95,1.2)*(.85+.75*exp(-abs(wave)*6.));
  `);
  const shoalSky=new T.Mesh(new T.SphereGeometry(62,32,24),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,
    vertexShader:'varying vec3 dir; void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec3 dir;
      void main(){
        vec3 v=normalize(dir);
        float rays=pow(abs(sin(v.x*27.+v.z*14.+sin(v.x*35.))),5.)*.06;
        float sun=pow(max(0.,dot(v,normalize(vec3(.3,.78,-.7)))),12.);
        gl_FragColor=vec4(mix(vec3(.008,.095,.17),vec3(.04,.58,.68),smoothstep(-.26,.7,v.y))+(sun*.85+rays)*vec3(.4,.83,.84),1.);
      }`
  }));scene.add(shoalSky);
  const sizes=Array.from({length:count},(_,i)=>[.19+.14*(.5+.5*cos(i*31)),4+5*Math.sqrt((i+.5)/count),i*2.39996]);
  return (t,_,v)=>{
    for(let i=0;i<count;i++){
      const [s,r,a]=sizes[i],u=a+t*(.33+.035*sin(i)),d=r+sin(3*u+t);
      obj.position.set(d*cos(u),2.2*cos(a*19)+1.1*sin(2*u+t)+.28*sin(i+t*2),d*sin(u));
      obj.rotation.set(0,-u-PI/2+.07*sin(t*9+i),.12*cos(u*2+t),'YXZ');
      obj.scale.set(s,s*.34,s*.22);obj.updateMatrix();fish.setMatrixAt(i,obj.matrix);
      obj.translateX(-s);obj.rotateZ(-PI/2);obj.rotateX(.45*sin(i+t*9));obj.scale.set(.42*s,.58*s,.13*s);
      obj.updateMatrix();tails.setMatrixAt(i,obj.matrix);
    }
    fish.instanceMatrix.needsUpdate=tails.instanceMatrix.needsUpdate=true;
    specks.rotation.y=t*.016;
    const a=v.yaw+t*.04;
    camera.position.set(16*sin(a),v.pitch*10+2,16*cos(a));camera.lookAt(0,0,0);
  };
};

const pendulum:Artwork=({scene,camera,renderer,signal})=>{
  atmosphere(scene,0x514237,0x553526,0xffdfa5,.033);
  const pmrem=new T.PMREMGenerator(renderer),room=new RoomEnvironment(),env=pmrem.fromScene(room);
  scene.environment=env.texture;room.dispose();pmrem.dispose();
  signal.addEventListener('abort',()=>env.dispose(),{once:true});
  instances(scene,new T.CylinderGeometry(.48,.7,17,12),36,0x908675,(o,i)=>o.position.set(i%2?6:-6,8,19-4*Math.floor(i/2)));
  instances(scene,new T.TorusGeometry(6,.37,8,34,PI),18,0xb69b78,(o,i)=>o.position.set(0,11,19-i*4));
  const tiles=instances(scene,new T.BoxGeometry(1.98,.1,1.98),360,0x776759,(o,i)=>o.position.set(i%10*2-9,0,19-2*Math.floor(i/10)));
  shade(tiles.material,`
    float bands=smoothstep(.24,.34,abs(fract((wPos.z+wPos.x*.6)/4.)-.5));
    diffuseColor.rgb*=mix(vec3(.24,.26,.32),vec3(1.55,1.2,.75),bands);
  `);
  const glass=new T.MeshBasicMaterial({color:0xffd694});
  const slit=new T.BoxGeometry(.12,9,.5);
  for(let i=0;i<32;i++){
    const pane=new T.Mesh(slit,glass);pane.position.set(i%2?7:-7,7,17-4*Math.floor(i/2));scene.add(pane);
  }
  const bobs=[0,-8].map(z=>{
    const pivot=new T.Group();pivot.position.set(0,15,z);scene.add(pivot);
    const metal=new T.MeshStandardMaterial({color:0xdbe1e9,metalness:1,roughness:.11});
    const weight=new T.Mesh(new T.SphereGeometry(1,48,32),metal);
    weight.position.y=-13.8;
    const rope=new T.Mesh(new T.CylinderGeometry(.027,.027,13.8),metal);rope.position.y=-6.9;
    pivot.add(rope,weight);return pivot;
  });
  return(t,_,v)=>{
    bobs.forEach((p,i)=>{p.rotation.order='YXZ';p.rotation.z=.37*cos(Math.sqrt(9.81/13.8)*t+i*1.9);p.rotation.y=.065*t+i*.6});
    camera.position.set(5*sin(v.yaw+.25*sin(.14*t)),3+4*v.pitch,10);camera.lookAt(0,3,-3);
  };
};

const afterglow:Artwork=({scene,camera})=>{
  const sun=atmosphere(scene,0xe5a574,0x432a21,0xffad68,.025);
  sun.position.set(-8,4,-9);
  const road=new T.Group();scene.add(road);
  const pine=new T.CylinderGeometry(.01,1,1,14,16, true);
  const pos=pine.getAttribute('position');
  for(let i=0;i<pos.count;i++){
    const j=Math.floor(i/15),k=i%15;
    const f=(j%2===0?1:.52)*(.87+.22*sin(k*43+j*6));
    pos.setXYZ(i,pos.getX(i)*f,pos.getY(i)+.032*cos(k*51),pos.getZ(i)*f);
  }
  pine.computeVertexNormals();
  const trees=instances(scene,pine,1400,0x38463a,(o,i)=>{
    const z=i*lap/1400,side=i%2?1:-1;
    const h=7+5*cos(i*53);
    o.position.set(center(z)+side*(6+22*Math.abs(sin(i*27))),h*.55,-z);
    o.scale.set(1.25+h*.12,h,1.25+h*.12);
  });
  const trunks=instances(scene,new T.CylinderGeometry(.12,.2,1,6),1400,0x48332c,(o,i)=>{
    const z=i*lap/1400;o.position.set(center(z)+(i%2?1:-1)*(6+22*Math.abs(sin(i*27))),2,-z);o.scale.y=5;
  });
  const surface=instances(scene,new T.BoxGeometry(8,.13,1.25),lap,0x4e4843,(o,i)=>{
    o.position.set(center(i),0,-i);o.rotation.y=-Math.atan(center(i+1)-center(i));
  });
  const stripe=instances(scene,new T.BoxGeometry(.13,.01,2),lap/6,0xf8c671,(o,i)=>{
    o.position.set(center(i*6),.075,-i*6);o.rotation.y=-Math.atan(center(i*6+1)-center(i*6));
  });
  shade(trees.material,`
    vec3 cell=floor(wPos*15.);
    float f=fract(sin(dot(cell,vec3(73.,11.,43.)))*16834.);
    if(f<.19)discard;
    diffuseColor.rgb*=.6+.64*f+.15*wPos.y;
  `);
  shade(surface.material,`
    float track=abs(sin(wPos.x*.62));
    float stripe=sin(wPos.z*2.4+wPos.x*1.1+sin(wPos.z*5.));
    float grit=fract(sin(dot(floor(wPos.xz*60.),vec2(73.,43.)))*2367.);
    diffuseColor.rgb*=(.65+.36*grit+.3*track)*mix(.55,1.4,smoothstep(.15,.6,stripe));
  `);
  road.add(trees,trunks,surface,stripe);
  const next=road.clone();next.position.z=-lap;scene.add(next);
  const land=new T.Mesh(new T.PlaneGeometry(180,lap*3),new T.MeshStandardMaterial({color:0x665337}));
  land.rotation.x=-PI/2;land.position.z=-lap/2;land.position.y=-.1;scene.add(land);
  return (t,_,v)=>{
    const z=t*speed%lap;
    camera.position.set(center(z)+1.6,1.5,-z);
    camera.lookAt(center(z+14)+1.6+v.yaw*14,1.55+v.pitch*12,-z-14);
  };
};

// Decode Kyoto's own packed PLATEAU district mesh and the original 37 s flight.
const kyoto:Artwork=async({scene,camera,signal})=>{
  async function load(file:string){
    const res=await fetch('assets/'+file,{signal});
    if(!res.ok||!res.body)throw Error('Could not load '+file);
    return res;
  }
  async function unpack(name:string){
    const res=await load(name+'.binz');
    return new Response(res.body!.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  }
  const [mesh,track,manifest,bounds]=await Promise.all([unpack('districts'),unpack('track'),load('scene.json').then(r=>r.json() as Promise<Manifest>),unpack('districts-bounds')]);
  const flight=new Flight(new Float32Array(track)),out=new Float32Array(64);
  const raw=new Int16Array(mesh),bytes=new Uint8Array(mesh),boxes=new Float32Array(bounds);
  scene.background=new T.Color(0x292444);scene.fog=new T.FogExp2(0x292444,.00165);
  const mat=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
  shade(mat,`
    vec3 face=normalize(cross(dFdx(wPos),dFdy(wPos)));
    if(abs(face.z)<.62){
      vec2 uv=vec2(dot(wPos.xy,vec2(-face.y,face.x)),wPos.z)/3.25;
      vec2 local=abs(fract(uv)-.5);
      float seed=fract(sin(dot(floor(uv),vec2(123.47,11.38)))*4253.);
      float glass=1.-smoothstep(.20,.36,max(local.x,local.y));
      vec3 lamp=mix(vec3(.32,.54,.94),vec3(1.2,.54,.14),smoothstep(.72,.82,seed));
      diffuseColor.rgb=diffuseColor.rgb*.44+lamp*glass*step(.68,seed);
    }else{
      vec2 roads=abs(fract(wPos.xy/vec2(74.,98.)+.5)-.5)*vec2(74.,98.);
      float edge=min(roads.x,roads.y);
      float bulb=abs(fract((roads.x<roads.y?wPos.y:wPos.x)/16.)-.5)*16.;
      diffuseColor.rgb+=vec3(.68,.23,.062)*exp(-.09*(bulb*bulb+edge*edge));
    }
  `);
  for(let i=0;i<boxes.length;i+=8){
    const start=boxes[i],n=boxes[i+1];
    const vertices=new Float32Array(n*3),colors=new Uint8Array(n*3);
    for(let j=0;j<n;j++){
      const p=(start+j)*6,b=p*2+8;
      vertices[j*3]=raw[p]*.125+600;vertices[j*3+1]=raw[p+1]*.125;vertices[j*3+2]=raw[p+2]/128;
      for(let k=0;k<3;k++){
        const channel=bytes[b+k]/85;
        colors[j*3+k]=Math.min(255,bytes[b+3]===1?255*channel*channel:3+k*2+64*channel**4);
      }
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.BufferAttribute(vertices,3));
    g.setAttribute('color',new T.BufferAttribute(colors,3,true));
    scene.add(new T.Mesh(g,mat));
  }
  camera.up.set(0,0,1);
  return (t,_,v)=>{
    const m=motion(t,false),i=shots(m).main;
    flight.camera(out,m,manifest.sets[i],i,false,1080,v.yaw,v.pitch,0,0);
    camera.position.set(out[0]+out[56],out[1]+out[57],out[2]+out[58]+35);
    const {x,y,z}=camera.position;
    camera.lookAt(x+out[12],y+out[13],z+out[14]-.34);
  };
};
export const scenes:Record<string,Artwork>={ocean,pendulum,afterglow,kyoto};
