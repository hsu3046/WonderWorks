// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { dice } from './loop.ts';
import { kinds, type Kind } from './prizes.ts';
import type { Machine } from './machine.ts';
import { Stuffing,warp } from './stuffing.ts';
import { bindPanels,FingerFrames,contact } from './contact.ts';

// The shelf and the cabinet of won toys have no moving fingers.
const idleArms=[new T.Matrix4(),new T.Matrix4()];
const uniforms = (filling:Stuffing) => ({
  uStuffing:{value:filling.texture},
  uSeats:{value:filling.seats},uNormals:{value:filling.normals},
  uHang:{value:new T.Vector4(0,0,0,0)},
  uRest:{value:new T.Vector4(0,0,0,0)},
  uVicinity:{value:Array.from({length:5},()=>new T.Vector4(5,5,5,0))},
  uFlex:{value:new T.Vector3()},
  uDeck:{value:-1},
  uArms:{value:idleArms},uSpan:{value:0},
});
type Cotton = ReturnType<typeof uniforms>;

// Fibres and the solid fabric share the same pressure field. All distances in metres.
const pressure = warp+/* glsl */`
  #ifndef AWAY_FROM_CLAW
    ${contact}
  #endif
  attribute vec2 padding;
  #ifdef HAS_TRIM
    attribute vec4 fastener;
  #endif
  uniform vec4 uSeats[4];
  uniform vec3 uNormals[4];
  uniform vec4 uHang;
  uniform vec4 uRest;
  uniform vec3 uFlex;
  uniform vec4 uVicinity[5];
  uniform float uDeck;
  vec3 sew(vec3 point, out float ambient) {
    // Glass eyes and the bell move with the seam they are sewn to. Their shape stays round.
    #ifdef HAS_TRIM
      vec4 fold=loft(mix(point,fastener.xyz,fastener.w));
    #else
      vec4 fold=loft(point);
    #endif
    vec3 cut=point;
    point+=fold.xyz;
    vec3 w = (modelMatrix * vec4(point,1.)).xyz;
    vec3 shift = vec3(0.);
    float shade = .83*fold.w;
    float size = length(modelMatrix[0].xyz);
    for (int i=0;i<5;i++) {
      vec3 d = w-uVicinity[i].xyz;
      float l=length(d);
      float dist=l-uVicinity[i].w;
      shift+=d/max(.001,l)*min(.006,max(0.,.007-dist)*.43);
      shade+=.29*(1.-smoothstep(-.019,.044,dist));
    }
    float floorDistance=w.y-uDeck;
    shade+=.59*(1.-smoothstep(.0,.046,floorDistance));
    // The bottom of the cover folds flat when its rigid core reaches the deck.
    shift.y+=max(0.,-floorDistance)*.93;
    shift.xz+=(w.xz-modelMatrix[3].xz)*.077*(1.-smoothstep(.0,.028*size,floorDistance));
    shift+=uFlex*uv.y*uv.y*size;
    float squish=uRest.w;
    vec3 delta=w-modelMatrix[3].xyz;
    shift+=vec3(delta.x,-2.*delta.y,delta.z)*squish*.083;
    // Let the stuffing below the grip trail the carrier. Material at the
    // support itself stays planted. That way the feet can sway under a steady head.
    shift+=uHang.xyz*size*smoothstep(.015,.117,(uHang.w-delta.y)/size);
    point+=(shift*mat3(modelMatrix))/(size*size);
    // Flatten against measured contact planes. A repelling halo around an
    // unloaded finger would open a visible air gap before it touched the cloth.
    for(int i=0;i<4;i++){
      vec4 seat=uSeats[i];
      if(seat.w<=0.)break;
      vec3 inward=uNormals[i];
      vec3 d=cut-seat.xyz;
      float h=dot(d,inward);
      float r=length(d-h*inward);
      float influence=(1.-smoothstep(.38*seat.w,seat.w,r))*
        smoothstep(-.031,-.016,h)*(1.-smoothstep(.0,.007,h));
      float separation=dot(point-seat.xyz,inward);
      point-=inward*clamp(separation,-.018,.010)*influence;
      shade+=.115*influence;
    }
    #ifndef AWAY_FROM_CLAW
    if(uSpan>0.){
      vec3 world=(modelMatrix*vec4(point,1.)).xyz;
      vec3 anchor=(modelMatrix*vec4(backing,1.)).xyz;
      vec3 offset=pressClaw(world,anchor,uArms[0])+pressClaw(world,anchor,uArms[1]);
      point+=offset*mat3(modelMatrix)/(size*size);
      shade+=.095*smoothstep(0.,.003,length(offset)/uSpan);
    }
    #endif
    ambient=padding.x*max(.32,1.-shade);
    return point;
  }
`;

function napMap() {
  const n=64, data=new Uint8Array(n*n*n*4), random=dice(86);
  for(let i=0;i<data.length;i++)data[i]=random.whole(256);
  const texture=new T.Data3DTexture(data,n,n,n);
  texture.wrapS=texture.wrapT=texture.wrapR=T.RepeatWrapping;
  texture.magFilter=T.LinearFilter;texture.minFilter=T.LinearMipMapLinearFilter;
  texture.generateMipmaps=true;texture.needsUpdate=true;
  return texture;
}

function fabric(u:Cotton,noise:T.Data3DTexture) {
  const m=new T.MeshStandardMaterial({vertexColors:true,roughness:.91});
  m.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,u,{uNap:{value:noise}});
    shader.vertexShader='#define HAS_TRIM\n'+pressure+`
      varying vec3 vPattern;
      varying vec2 vCloth;
    `+shader.vertexShader.replace('#include <begin_vertex>',`
      float light;
      vec3 transformed=sew(position,light);
      vPattern=position*vec3(1.,.78,1.);
      vCloth=vec2(uv.x,light);
    `);
    shader.fragmentShader=`
      uniform highp sampler3D uNap;
      varying vec3 vPattern;
      varying vec2 vCloth;
    `+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      // Sample a volume of carded cotton in pattern coordinates. This avoids a projection seam
      // or stretched fibres around the cheek and crown as the prize rolls over.
      vec4 wave=texture(uNap,vPattern*1.72)-.5;
      vec4 looped=texture(uNap,vPattern*3.73+wave.xyz*.014)-.5;
      vec4 tuft=texture(uNap,vPattern*7.32+looped.xyz*.018)-.5;
      vec4 fine=texture(uNap,vPattern*16.7+tuft.xyz*.017)-.5;
      float thread=dot(fine,vec4(.28,.17,.07,.23))+dot(tuft,vec4(.15,.085,.12,.14));
      float fleece=dot(looped,vec4(.136,.12,.055,.110))+.044*wave.a;
      float pile=vCloth.x;
      diffuseColor.rgb *= 1. + pile*(thread*.62+fleece);
    `).replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      roughnessFactor=clamp(.30+.71*pile+thread*.23,.22,1.);
    `).replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      vec3 quilt=normalize(cross(dFdx(-vViewPosition),dFdy(-vViewPosition)));
      normal=normalize(mix(normal,quilt,.28*pile)+(fine.xyz*.17+tuft.xyz*.27+wave.xyz*.13+looped.xyz*.26)*pile);
    `).replace('#include <opaque_fragment>',`
      float grazing=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
      vec3 fleeceColor=sqrt(max(diffuseColor.rgb,vec3(.0)));
      float napLight=pow(1.-abs(dot(normal,normalize(vViewPosition))),1.35);
      outgoingLight+=pile*(.019+.5*grazing+.22*napLight)*fleeceColor;
      outgoingLight*=vCloth.y;
      #include <opaque_fragment>
    `);
  };
  return m;
}

function cottonGeometry(mesh:T.Mesh) {
  const src=mesh.geometry;
  // The compressor encodes a small uniform scale on the node. Expand once so the shader uses real metres.
  const position=src.getAttribute('position'), normal=src.getAttribute('normal');
  const geo=new T.BufferGeometry();
  const p=new Float32Array(position.count*3), n=new Float32Array(p.length);
  const v=new T.Vector3();
  for(let i=0;i<position.count;i++) {
    v.fromBufferAttribute(position,i).applyMatrix4(mesh.matrixWorld).toArray(p,i*3);
    v.fromBufferAttribute(normal,i).transformDirection(mesh.matrixWorld).toArray(n,i*3);
  }
  geo.setAttribute('position',new T.BufferAttribute(p,3));geo.setAttribute('normal',new T.BufferAttribute(n,3));
  geo.setAttribute('color',src.getAttribute('color'));geo.setAttribute('uv',src.getAttribute('uv'));
  geo.setAttribute('padding',src.getAttribute('uv1'));
  // In the second UV layer, V is a quarter-step per fitting. All vertices of one
  // fitting (including its highlights) sample the same part of the 3D padding.
  const tags=src.getAttribute('uv1');
  const fitting=new Float32Array(position.count*4);
  const boxes=Array.from({length:4},()=>new T.Box3());
  for(let i=0;i<position.count;i++) {
    const id=Math.round(tags.getY(i)*4);
    if(id)boxes[id].expandByPoint(v.fromArray(p,3*i));
  }
  const anchors=boxes.map(b=>b.getCenter(new T.Vector3()));
  if(boxes[1].isEmpty()||boxes[2].isEmpty())throw Error('Missing trim anchors for '+mesh.name);
  for(let i=0;i<position.count;i++) {
    const id=Math.round(tags.getY(i)*4);
    if(!id)continue;
    anchors[id].toArray(fitting,i*4);fitting[i*4+3]=1;
  }
  geo.setAttribute('fastener',new T.BufferAttribute(fitting,4));
  geo.setIndex(src.getIndex());
  geo.computeBoundingBox();geo.computeBoundingSphere();
  return geo;
}

// Sample the triangle area once per species. A thin fringe is visible against the glass at grazing angles.
function fibres(geo:T.BufferGeometry,kind:Kind) {
  const long=kind==='bear'||kind==='puppy';
  const lengthScale=long?1.28:kind==='penguin'||kind==='seal'?.86:kind==='rabbit'?1.12:1;
  const random=dice(379),index=geo.index!,pos=geo.getAttribute('position'),norm=geo.getAttribute('normal');
  const nap=geo.getAttribute('uv'),dye=geo.getAttribute('color'),shade=geo.getAttribute('padding');
  const anchor=geo.getAttribute('backing'),backing:number[]=[];
  const q=new T.Triangle(),pt=new T.Vector3(),w=new T.Vector3(),n=new T.Vector3(),d=new T.Vector3(),rgb=new T.Vector3();
  const vectors:number[]=[], normals:number[]=[], uv:number[]=[], padding:number[]=[], colors:number[]=[];
  for(let i=0;i<index.count;i+=3){
    const a=index.getX(i),b=index.getX(i+1),c=index.getX(i+2);
    if(nap.getX(a)<.68)continue;
    q.a.fromBufferAttribute(pos,a);q.b.fromBufferAttribute(pos,b);q.c.fromBufferAttribute(pos,c);
    const count=Math.floor(154000*q.getArea()+random());
    const blend=(attr:T.BufferAttribute|T.InterleavedBufferAttribute,v:T.Vector3)=>
      v.set(0,0,0).addScaledVector(d.fromBufferAttribute(attr,a),w.x)
        .addScaledVector(d.fromBufferAttribute(attr,b),w.y).addScaledVector(d.fromBufferAttribute(attr,c),w.z);
    for(let k=0;k<count;k++) {
      const x=Math.sqrt(random()), y=random();w.set(1-x,x*(1-y),x*y);
      blend(pos,pt);blend(norm,n).normalize();blend(dye,rgb);
      const flex=nap.getY(a)*w.x+nap.getY(b)*w.y+nap.getY(c)*w.z;
      const occlusion=shade.getX(a)*w.x+shade.getX(b)*w.y+shade.getX(c)*w.z;
      // Correlated curl with a preferred downward lay makes locks of pile rather than straight spikes.
      const tuft=Math.sin(549*pt.x+235*pt.y+201*pt.z)+Math.cos(678*pt.z-417*pt.y+130*pt.x);
      const wave=Math.cos(495*pt.x-178*pt.y+292*pt.z);
      const faceX=kind==='seal'?-.048:0;
      const clearFace=pt.z>.029&&pt.y>-.015&&pt.y<.052&&Math.abs(pt.x-faceX)<.052;
      const length=random.between(.0023,.0057)*lengthScale*(1+.143*tuft)*(clearFace?.52:1);
      pt.addScaledVector(n,-.00057);
      const tilt=random.between(-.4,.4)+.43*tuft;
      const sweep=-.36+random.between(-.46,.42)+.22*wave;
      const bend=random.between(-.47,.46)+.53*wave;
      rgb.multiplyScalar(.97+.037*tuft+random.between(-.12,.12));
      // Bend the tips back into the nap. Roots remain dense, but the ends taper into the light.
      for(const tip of [0,.56,.56,1]) {
        const rise=length*(tip===0?0:tip<1?.62:.85),drift=length*tip*tip;
        vectors.push(pt.x+n.x*rise+tilt*drift,pt.y+n.y*rise+sweep*drift,pt.z+n.z*rise+bend*drift);
        backing.push(anchor.getX(a),anchor.getY(a),anchor.getZ(a));
        normals.push(n.x,n.y,n.z);
        colors.push(rgb.x,rgb.y,rgb.z);uv.push(tip,flex);padding.push(occlusion,0);
      }
    }
  }
  const hair=new T.BufferGeometry();
  for(const [key,values] of Object.entries({position:vectors,normal:normals,color:colors,padding,uv,backing})){
    hair.setAttribute(key,new T.Float32BufferAttribute(values,key==='uv'||key==='padding'?2:3));
  }
  // A dispersed subset for the smallest mascots. Keep the silhouette even when they are far away.
  const short=new T.BufferGeometry();
  for(const [key,attribute] of Object.entries(hair.attributes))short.setAttribute(key,attribute);
  short.setIndex(Array.from({length:4*Math.floor(vectors.length/36)},(_,i)=>Math.floor(i/4)*12+(i%4)));
  return {long:hair,short};
}

function fringe(u:Cotton) {
  return new T.ShaderMaterial({
    uniforms:u, vertexColors:true, transparent:true, depthWrite:false,
    vertexShader: pressure+`
      varying vec4 pigment;
      void main() {
        float ao;
        vec3 pt=sew(position,ao);
        vec3 viewPos=(modelViewMatrix * vec4(pt,1.)).xyz;
        vec3 n=normalize(normalMatrix*normal);
        float edge=1.-abs(dot(n,normalize(viewPos)));
        float lum=.61+.46*dot(n,normalize(vec3(-.3,.85,.5)));
        vec3 shade=lum*color+(.065+.23*uv.x+.13*edge)*sqrt(color);
        pigment=vec4(ao*shade,(.27+.51*edge*edge)*(1.-.95*uv.x*uv.x));
        gl_Position=projectionMatrix*vec4(viewPos,1.);
      }
    `,
    fragmentShader:`
      varying vec4 pigment;
      void main(){
        gl_FragColor=pigment;
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

export async function makeWardrobe() {
  const gltf=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('./friends.glb');
  gltf.scene.updateMatrixWorld(true);
  const noise=napMap();
  const templates=new Map(kinds.map(kind=>{
    const child=gltf.scene.getObjectByName(kind);
    if(!(child instanceof T.Mesh)||!child.geometry.hasAttribute('color')||!child.geometry.hasAttribute('uv1'))throw new Error('Missing fabric data for '+kind);
    const solid=cottonGeometry(child);
    bindPanels(solid,kind);
    return [kind,{solid,hair:fibres(solid,kind)}] as const;
  }));
  function stitch(kind:Kind,scale=1,furry=true) {
    const filling=new Stuffing(),u=uniforms(filling),{solid,hair}=templates.get(kind)!;
    const obj=new T.Mesh(solid,fabric(u,noise));
    obj.name=kind;obj.castShadow=true;obj.receiveShadow=true;
    // Retain the same silhouette in the shadow atlas while a pad compresses the cover.
    const depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking});
    depth.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,u);
      shader.vertexShader='#define HAS_TRIM\n'+pressure+shader.vertexShader.replace('#include <begin_vertex>',
        'float absorption;vec3 transformed=sew(position,absorption);');
    };
    obj.customDepthMaterial=depth;
    obj.scale.setScalar(scale);
    const materials:T.Material[]=[obj.material,depth];
    if(furry){
      const fur=fringe(u);
      obj.add(new T.LineSegments(scale<.805?hair.short:hair.long,fur));
      materials.push(fur);
    }
    // Drop the additional attribute and contact math entirely for the rest of the pile.
    const variants=materials.map(m=>[m.defines,{...m.defines,AWAY_FROM_CLAW:1}]);
    let near=true;
    function reach(enabled:boolean) {
      if(near===enabled)return;
      near=enabled;
      materials.forEach((m,i)=>{m.defines=variants[i][near?0:1];m.needsUpdate=true;});
    }
    reach(false);
    return {obj,u,filling,reach,dispose(){
      filling.texture.dispose();
      for(const m of materials)m.dispose();
    }};
  }
  return {stitch,templates,dispose(){
    for(const v of templates.values()){v.solid.dispose();v.hair.long.dispose();v.hair.short.dispose();}
    noise.dispose();
  }};
}

export type Wardrobe=Awaited<ReturnType<typeof makeWardrobe>>;
export function dress(machine:Machine,wardrobe:Wardrobe){
  const group=new T.Group();
  const fingers=new FingerFrames();
  const toys=machine.dolls.map(d=>{
    const doll=wardrobe.stitch(d.kind,d.scale);
    doll.u.uArms.value=fingers.inverse;
    doll.u.uDeck.value=0;
    group.add(doll.obj);
    return {...doll, centers:[new T.Vector4(),new T.Vector4()], velocity:new T.Vector3(), lag:new T.Vector3(),
      hang:new T.Vector3(),swing:new T.Vector3(),recoverUntil:0,deferred:0};
  });
  const temp=new T.Vector3(),tmp=new T.Vector3();
  const nearest:T.Vector4[]=[],distances=new Float64Array(5);
  let frame=0;
  function update(dt:number) {
    const head=machine.head.translation(),span=machine.scale;
    fingers.update(machine);
    frame++;
    toys.forEach((toy,i)=>{
      const {obj,centers,u,velocity,lag,filling,hang,swing}=toy;
      const d=machine.dolls[i],body=d.body;
      obj.visible=d.active;
      if(!d.active)return;
      const p=body.translation(),speed=body.linvel(),spin=body.angvel();
      obj.position.copy(p);obj.quaternion.copy(body.rotation());
      // One nudge wakes a whole stack. All transforms and contacts stay
      // live. Stagger only the fabric grid of near-stationary neighbours.
      const range=.155*d.scale;
      const close=Math.abs(head.x-p.x)<range+.18*span&&Math.abs(head.z-p.z)<range+.052*span&&
        head.y-p.y<range+.20*span&&p.y-head.y<range+.08*span;
      // Compile both variants during the existing first-frame warmup.
      toy.reach(close||i===0);
      u.uSpan.value=close?span:0;
      if(close||d.hit>.02||speed.x**2+speed.y**2+speed.z**2>.02**2||
          spin.x**2+spin.y**2+spin.z**2>.2**2)toy.recoverUntil=machine.time+.38;
      toy.deferred+=dt;
      if(frame===1||!dt||machine.time<=toy.recoverUntil||(frame+i)%6===0){
        filling.fit(d,machine,toy.deferred);
        toy.deferred=0;
      }
      for(const [j,c] of centers.entries()){
        const p=body.collider(j).translation();
        c.set(p.x,p.y,p.z,(j===0?.053:.042)*d.scale);
      }
      u.uDeck.value=machine.inside(obj.position)?-.32:0;
      u.uRest.value.w=d.hit;
      // A lightly damped ear tip follows accelerations and the direction of gravity.
      if(dt>0){
        const step=Math.min(.034,dt),flex=u.uFlex.value;
        const delta=temp.copy(speed).sub(velocity);
        velocity.copy(speed);
        const held=Math.min(1,filling.supported/Math.max(.13,d.mass*8))*
          T.MathUtils.smoothstep(obj.position.y/d.scale,.079,.125);
        const drape=u.uHang.value;
        if(held>0){
          const height=tmp.copy(filling.support).applyQuaternion(obj.quaternion).y*d.scale;
          drape.w+=Math.min(1,step*22)*(height-drape.w);
        }
        // A damped second mode, supported at the measured centre of pressure.
        swing.addScaledVector(delta,-.32*held).addScaledVector(hang,-184*step);
        swing.y-=held*step*1.85;
        swing.multiplyScalar(Math.exp(-9.5*step));
        hang.addScaledVector(swing,step).clampLength(0,.016);
        drape.set(hang.x,hang.y,hang.z,drape.w);
        lag.addScaledVector(delta,-.094).addScaledVector(flex,-245*step);
        lag.y-=step*1.18;
        lag.multiplyScalar(Math.exp(-10*step));
        flex.addScaledVector(lag,step).clampLength(0,.013);
      }
    });
    // Five nearest lobes are enough to indent neighbours, even in the mascot tray.
    toys.forEach(({obj,u},i)=>{
      if(!obj.visible)return;
      // Insert the five closest points in stable order without allocating
      // and sorting a list for each plush on every frame.
      distances.fill(Infinity);
      toys.forEach(({centers,obj:other},j)=>{
        if(i===j||!other.visible)return;
        for(const c of centers){
          const dist=tmp.set(c.x,c.y,c.z).distanceToSquared(obj.position);
          if(dist>.076||dist>=distances[4])continue;
          let at=4;
          while(at>0&&dist<distances[at-1]){
            distances[at]=distances[at-1];nearest[at]=nearest[at-1];at--;
          }
          distances[at]=dist;nearest[at]=c;
        }
      });
      u.uVicinity.value.forEach((v,k)=>distances[k]<Infinity?v.copy(nearest[k]):v.set(5,5,5,0));
    });
  }
  return {group,toys,update,dispose:()=>toys.forEach(t=>t.dispose())};
}
