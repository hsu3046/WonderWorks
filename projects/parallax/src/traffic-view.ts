// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import {mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js';
import {ImprovedNoise} from 'three/addons/math/ImprovedNoise.js';
import {hardware} from './models';
import {type Traffic,type Contact,seeded,X,Z,satellitePosition} from './objects';

function decode(buffer:ArrayBuffer){
  const bytes=new DataView(buffer),list=new Map<number,T.BufferGeometry>();
  for(let o=0;o<bytes.byteLength;){
    const id=bytes.getUint32(o,true),count=bytes.getUint32(o+4,true),tri=bytes.getUint32(o+8,true);
    o+=12;
    const positions=new Float32Array(count*3);
    for(let i=0;i<positions.length;i++,o+=2)positions[i]=bytes.getInt16(o,true)/32767;
    const indices=new Uint32Array(tri*3);
    for(let i=0;i<indices.length;i++,o+=4)indices[i]=bytes.getUint32(o,true);
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.BufferAttribute(positions,3));geo.setIndex(new T.BufferAttribute(indices,1));
    geo.computeVertexNormals();list.set(id,geo);
  }
  return list;
}
function regolith(){
  return new T.ShaderMaterial({
    uniforms:{light:{value:new T.Vector3()}},side:T.DoubleSide,
    vertexShader:`
      varying vec3 point,n,mineral,oriented;
      void main(){
        point=position;
        #ifdef USE_INSTANCING_COLOR
          mineral=instanceColor;
        #else
          mineral=vec3(1.);
        #endif
        #ifdef USE_INSTANCING
          mat3 frame=mat3(instanceMatrix);
          oriented=frame*position/length(frame[0]);
          n=frame*normal;
          gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
        #else
          oriented=point;n=normal;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        #endif
      }`,
    fragmentShader:`
      varying vec3 point,n,mineral,oriented;
      uniform vec3 light;
      float hash(vec3 p){
        p=fract(p*.1031);
        p+=dot(p,p.yzx+33.33);
        return fract((p.x+p.y)*p.z);
      }
      float noise(vec3 p){
        vec3 a=floor(p),b=fract(p);
        b=b*b*(3.-2.*b);
        vec3 d=vec3(1.,0.,0.);
        return mix(mix(mix(hash(a),hash(a+d),b.x),mix(hash(a+d.yxz),hash(a+d+d.yxz),b.x),b.y),
          mix(mix(hash(a+d.zyx),hash(a+d.zyx+d),b.x),mix(hash(a+d.zyx+d.yxz),hash(a+1.),b.x),b.y),b.z);
      }
      void main(){
        // Ridged stone, shadowed cracks and fine regolith, filtered at a grain's
        // projected footprint. All texture coordinates rotate with the stone.
        float px=length(fwidth(point));
        float coarse=noise(point*6.);
        vec3 rock=point+vec3(.031*coarse);
        float cleft=abs(noise(rock*10.+.43*noise(rock*22.))-.47);
        float mid=noise(rock*28.);
        float grit=mix(noise(rock*92.),.5,smoothstep(.007,.035,px));
        float sand=mix(noise(rock*275.),.5,smoothstep(.002,.014,px));
        float cavity=1.-smoothstep(.004,.09,cleft);
        float h=.022*mid+.007*grit+.002*sand-.0038*cavity;
        vec3 N=normalize(n);
        vec3 dx=dFdx(oriented),dy=dFdy(oriented);
        vec3 t=cross(dy,N),b=cross(N,dx);
        float det=dot(dx,t);
        vec3 perturb=dFdx(h)*t+dFdy(h)*b;
        vec3 detail=normalize(N-perturb*sign(det)/max(1.e-9,abs(det)));
        float curvature=dot(N,light);
        float sun=pow(max(0.,dot(detail,light)),.64)*smoothstep(-.19,.18,curvature);
        float grey=.32+.31*coarse+.22*mid+.23*grit+.19*sand;
        float cracks=1.-cavity*.19*(1.-smoothstep(.02,.08,px));
        vec3 fill=vec3(.083,.096,.12)*(.55+mid);
        gl_FragColor=vec4(vec3(.91,.874,.84)*mineral*grey*cracks*(fill+sun),1.);
      }`});
}

export function trafficView(scene:T.Scene,traffic:Traffic,buffer:ArrayBuffer,vehicles:Record<'iss'|'hst',T.Group>,camera:T.PerspectiveCamera){
  const shapes=decode(buffer);
  const models=hardware();
  const lamps=new T.Group();
  const key=new T.DirectionalLight(0xfff2dd,2.55);
  const fill=new T.DirectionalLight(0x91bdff,1.03);
  lamps.add(key,fill,new T.AmbientLight(0xd6e7ff,.19));scene.add(lamps);
  const geology=regolith();

  const random=seeded(5);
  // Twelve instanced shapes use continuous radial displacement at shared vertices.
  const grains=regolith(),field=new ImprovedNoise();
  const chunks=Array.from({length:12},(_,index)=>{
    // Weld UV seams for uninterrupted surface normals and a small index buffer.
    const base=new T.IcosahedronGeometry(1,index===0?54:21);
    base.deleteAttribute('uv');base.deleteAttribute('normal');
    const geometry=mergeVertices(base);
    base.dispose();
    const p=geometry.attributes.position;
    const ratio=.47+random()*.47;
    const rng=seeded(index*2651+101);
    const impacts=Array.from({length:5},()=>{
      const v=new T.Vector3(rng()-.5,rng()-.5,rng()-.5).normalize();
      return {v,size:.105+rng()*.21};
    });
    for(let n=0;n<p.count;n++){
      const x=p.getX(n),y=p.getY(n),z=p.getZ(n);
      const rough=(k:number)=>field.noise(x*k+index*4.7,y*k+2.3,z*k+.5);
      let pits=0;
      for(const {v,size} of impacts){
        const q=2*(1-x*v.x-y*v.y-z*v.z)/(size*size);
        if(q<2.25)pits+=size*(.113*Math.exp(-9*(q-1)**2)-.32*Math.max(0,1-q)**2);
      }
      const height=Math.min(1,.81+.244*rough(1.25)+.16*rough(2.4)+.074*rough(5)+.042*rough(12)+.025*rough(29)+pits);
      p.setXYZ(n,x*height,y*height*ratio,z*height*.83);
    }
    geometry.computeVertexNormals();
    const g=new T.InstancedMesh(geometry,grains,Math.ceil(traffic.fragments.length/12)+64);
    g.setColorAt(0,new T.Color(1,1,1));
    g.instanceMatrix.setUsage(T.DynamicDrawUsage);
    g.frustumCulled=false;g.count=0;scene.add(g);return g;
  });
  const scratch=new T.Object3D();
  const local=traffic.nearby.map((c,i)=>{
    const index=c.kind==='sat'?(i===3?7:0):c.kind==='stage'?1:c.kind==='panel'?2:c.kind==='foil'?3:4+i%3;
    const obj=models[index].clone();
    const q=new T.Quaternion().setFromEuler(new T.Euler(.32,-.37,.37));
    if(i===1)q.setFromEuler(new T.Euler(-.47,.14,-.81));
    if(i>1)q.setFromEuler(new T.Euler(random()*2,random()-.5,random()*6));
    const spin=c.kind==='sat'?.005:(random()-.47)*.5;
    const scale=index<=2||index===7?1:c.r*1000;
    scene.add(obj);return {obj,q,spin,scale};
  });
  const rock=new T.Mesh<T.BufferGeometry,T.ShaderMaterial>(chunks[0].geometry,geology);
  const profiles=models.map(model=>{
    const obj=model.clone();
    let radius=0;
    for(const child of obj.children){
      if(!(child instanceof T.Mesh))continue;
      const positions=child.geometry.getAttribute('position');
      for(let k=0;k<positions.count;k++){
        radius=Math.max(radius,Math.hypot(positions.getX(k),positions.getY(k),positions.getZ(k)));
      }
    }
    scene.add(obj);return {obj,radius};
  });
  // The same model kits as at departure, batched by finish. Only intersecting
  // instances submit geometry. No extra textures or per-contact materials.
  const debris=models.map(model=>{
    const meshes:T.InstancedMesh[]=[];
    for(const child of model.children){
      if(!(child instanceof T.Mesh))continue;
      const mesh=new T.InstancedMesh(child.geometry,child.material,64);
      mesh.frustumCulled=false;mesh.count=0;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      meshes.push(mesh);scene.add(mesh);
    }
    return meshes;
  });
  const inverse=new T.Quaternion(),screenPoint=new T.Vector3();
  const mineral=new T.Color(),white=new T.Color(1,1,1);
  const foreground=(eye:T.Vector3)=>{
    const volume=traffic.passage;
    for(const batch of debris)for(const g of batch){g.visible=false;g.count=0}
    inverse.copy(camera.quaternion).invert();
    const ty=Math.tan(camera.fov*Math.PI/360),tx=ty*camera.aspect;
    for(const c of volume.visible){
      const rel=scratch.position.subVectors(c.p,eye);
      const d=rel.length();
      const v=screenPoint.copy(rel).applyQuaternion(inverse);
      if(v.z>c.r||Math.abs(v.x)>-v.z*tx+c.r*2||Math.abs(v.y)>-v.z*ty+c.r*2)continue;
      const scale=10/(d+.065),isRock=c.kind==='rock';
      rel.multiplyScalar(scale);
      // Feather new contacts at the boundary of the local volume.
      const size=c.r*scale*Math.sqrt(c.opacity);
      const angle=c.phase+c.tumble*volume.seconds;
      scratch.rotation.set(c.phase*.7,angle,c.phase*2.4+angle*.42);
      if(isRock){
        const g=chunks[-c.variant];if(g.count>=g.instanceMatrix.count)continue;
        scratch.scale.setScalar(size);scratch.updateMatrix();
        const f=c.tint;
        mineral.setRGB(.66+f*.51,.72+f*.32,.82+f*.14).multiplyScalar(.6+.4*c.opacity);
        g.setMatrixAt(g.count,scratch.matrix);g.setColorAt(g.count++,mineral);
      }else{
        scratch.scale.setScalar(size/profiles[c.variant].radius);scratch.updateMatrix();
        for(const g of debris[c.variant]){
          if(g.count>=g.instanceMatrix.count)continue;
          g.setMatrixAt(g.count++,scratch.matrix);
        }
      }
    }
    for(const batch of debris)for(const g of batch){
      if(g.count){g.visible=true;g.instanceMatrix.needsUpdate=true}
    }
    for(const g of chunks){
      g.visible=g.count>0;
      if(g.visible){g.instanceMatrix.needsUpdate=true;g.instanceColor!.needsUpdate=true}
    }
  };
  scene.add(rock,vehicles.iss,vehicles.hst);
  const delta=new T.Vector3(),light=new T.Vector3();
  // Local objects and natural bodies share the camera. Preserve angular radius
  // while mapping metre-scale hardware into the camera's near depth range.
  function place(obj:T.Object3D,c:Contact,observer:T.Vector3,scale:number){
    delta.subVectors(c.p,observer);
    const d=delta.length();
    const depth=10*d/(d+.065);
    obj.position.copy(delta).setLength(depth);
    obj.scale.setScalar(scale*depth/Math.max(d,.00001));
    obj.visible=true;
  }
  return (eye:T.Vector3)=>{
    const home=traffic.planets[3].p;
    light.subVectors(traffic.planets[0].p,eye).normalize();
    key.position.copy(light);fill.position.subVectors(home,eye).normalize();
    const inBelt=traffic.cluster.p.distanceToSquared(eye)<40000;
    for(const g of chunks){g.count=0;g.visible=inBelt}
    grains.uniforms.light.value.copy(light);
    if(inBelt){
      traffic.fragments.forEach((c,i)=>{
        const d=c.p.distanceTo(eye);
        if(c.r/d<.00024)return;
        const g=chunks[i%12];
        scratch.position.subVectors(c.p,eye).multiplyScalar(5);
        scratch.scale.setScalar(5*c.r);
        scratch.rotation.set(i*2.314+.002*traffic.age,i+.007*traffic.age,i*7.08);
        scratch.updateMatrix();
        g.setColorAt(g.count,white);g.setMatrixAt(g.count++,scratch.matrix);
      });
    }
    foreground(eye);
    const near=traffic.origin.distanceToSquared(eye)<16;
    for(let i=0;i<local.length;i++){
      const {obj,q,spin,scale}=local[i],c=traffic.nearby[i];
      obj.visible=near && c.p.distanceToSquared(eye)<(c.r*3000)**2;
      if(!obj.visible)continue;
      place(obj,c,eye,scale*.001);
      obj.quaternion.copy(traffic.pose).multiply(q);
      obj.rotateOnAxis(i%2?X:Z,spin*traffic.age);
    }
    rock.visible=vehicles.iss.visible=vehicles.hst.visible=false;
    for(const profile of profiles)profile.obj.visible=false;
    let largest:Contact|undefined,best=.00032;
    const consider=(c:Contact)=>{
      const d=c.p.distanceToSquared(eye);
      if(c.r*c.r>best*best*d){best=c.r/Math.sqrt(d);largest=c}
    };
    for(const c of traffic.rocks)consider(c);
    if(eye.distanceToSquared(home)<3e9)for(const c of traffic.spacecraft)consider(c);
    if(largest){
      const c:Contact=largest;
      if(c.kind==='rock'){
        rock.geometry=shapes.get(c.id)??chunks[c.id%chunks.length].geometry;
        place(rock,c,eye,c.r);
        rock.rotation.set(-.44,.33+traffic.age*.00018,.39);
        geology.uniforms.light.value.copy(light).applyQuaternion(rock.quaternion.clone().invert());
      }else if(c.vehicle){
        const model=vehicles[c.vehicle];
        place(model,c,eye,.001);
        // Local vertical and orbit normal frame. Attitudes are illustrative.
        const up=c.p.clone().sub(home).normalize();
        const future=new T.Vector3();
        satellitePosition(c,traffic.last+5000,traffic.satelliteFrame,future);
        const pole=up.clone().cross(future).normalize();
        const tangent=pole.clone().cross(up);
        model.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(tangent,up,pole.negate()));
        if(c.vehicle==='hst')model.rotateX(.38).rotateZ(.62);
      }else{
        const index=c.kind==='debris'?[3,4,5,6,9][c.id%5]:c.profile==='broadband'?7:c.profile==='compact'?8:0;
        const {obj,radius}=profiles[index];
        place(obj,c,eye,c.r/radius);
        if(c.kind==='sat'){
          obj.quaternion.setFromUnitVectors(Z,light);
          obj.rotateY(.62);obj.rotateZ(c.id%17*.23+.0009*traffic.age);
        }else obj.rotation.set(c.id%13,traffic.age*(.11+.019*(c.id%7)),.32);
      }
    }
  };
}
