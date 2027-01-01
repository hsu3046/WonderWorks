// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { Float32BufferAttribute, InstancedMesh, Mesh, MeshBasicNodeMaterial, MeshStandardMaterial, Object3D, Raycaster, Vector3, type Scene } from 'three/webgpu';
import { normalWorld, positionGeometry, positionWorld, texture } from 'three/tsl';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { nativeShader } from './native-shader';
import { causticField, waterCloud, waterNoise, waterFog } from './shaders';
import { randomGenerator, type OceanUniforms } from './shared';

const coralShade=nativeShader<'vec3'>(`
fn coralShade(p:vec3<f32>,n:vec3<f32>,pigment:vec3<f32>,local:vec3<f32>,kind:f32,height:f32,eye:vec3<f32>,t:f32,strength:f32,fog:f32) -> vec3<f32> {
  let sun=max(0.,dot(n,normalize(vec3<f32>(-.38,.9,-.18))));
  let light=causticField(p.xz*.72+p.y*.22,t);
  let coord=local.xy+vec2<f32>(.74*local.z,-.91*local.z);
  let fade=1.-smoothstep(.008,.053,max(length(dpdx(local)),length(dpdy(local))));
  let marbling=waterCloud(coord*6.);
  let pores=waterNoise(coord*66.);
  let speckle=(pores-.5)*fade;
  var colour=pigment;
  if(kind==0.){
    let tips=smoothstep(.72,1.,height+.2*(marbling-.5));
    colour*=mix(vec3<f32>(.96,.36,.23),vec3<f32>(1.,.93,.75),tips);
  }else if(kind==1.){
    // Branches radiate from the holdfast, connected by a fine porous web.
    let xy=local.xy+vec2<f32>(.035*sin(12.*local.y),.02*sin(9.*local.x));
    let angle=atan2(xy.x,max(.01,xy.y+.06));
    let rib=abs(sin(angle*15.+.53*sin(xy.y*9.+angle*7.)+.9*marbling));
    let vein=1.-smoothstep(.02,.12+.16*(1.-height),rib);
    let lace=waterNoise(xy*vec2<f32>(39.,32.));
    let twigs=sin(angle*62.+sin(31.*xy.y+xy.x*12.)+2.*lace);
    let crossLinks=sin(length(xy)*76.+3.*marbling+2.*lace);
    let opening=abs(twigs*crossLinks);
    if(height>.06 && opening>.16+.7*vein+.18*lace){discard;}
    colour=mix(vec3<f32>(.17,.037,.061),pigment*vec3<f32>(1.48,.71,.61),.28+.72*height);
    colour*=.59+vein*.56+.61*lace;
  }else if(kind==2.){
    colour*=mix(vec3<f32>(.67,.45,.29),vec3<f32>(1.,.86,.69),smoothstep(.66,.98,length(local.xz)));
  }
  let shade=(.29+.71*smoothstep(.0,.42,height))*(.38+sun*(.8+.4*light*strength));
  return waterFog(colour*shade*(.64+.61*marbling+.53*speckle),p,eye,fog);
}`,[waterFog,causticField,waterNoise,waterCloud]);

const varieties=['staghorn','sea-fan','table','brain'] as const;

export async function plantCorals(scene:Scene,u:OceanUniforms,rocks:Mesh[]){
  const random=randomGenerator(711),loader=new GLTFLoader();
  const samples=varieties.map(()=>[] as Object3D[]);
  const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0));
  // Intersect actual displaced rock faces once so even slender fan stems meet stone.
  rocks.forEach((rock,index)=>{
    const vertices=rock.geometry.getAttribute('position');
    const contact=new Float32BufferAttribute(new Float32Array(vertices.count).fill(1),1);
    rock.geometry.setAttribute('contact',contact);
    const radius=Math.min(rock.scale.x,rock.scale.z);
    if(radius<.78 || index%6===5)return;
    rock.updateMatrixWorld();
    const count=radius>1.95?3:radius>1.3?2:1;
    const phase=random()*Math.PI*2;
    for(let i=0;i<count;i++){
      const angle=phase+i*2*Math.PI/count;
      const distance=count===1?0:radius*.45;
      ray.ray.origin.set(rock.position.x+distance*Math.cos(angle),6,rock.position.z+distance*Math.sin(angle));
      const hit=ray.intersectObject(rock,false)[0];
      if(!hit)continue;
      const kind=(index+i)%varieties.length;
      const coral=new Object3D();
      const scale=Math.min(1.14,radius*.51)*(.73+.3*random())*(kind===3 ? .66 : i===0 ? 1 : .77);
      // Bake a soft shadow under each holdfast on the actual rock surface.
      const point=new Vector3();
      for(let v=0;v<vertices.count;v++){
        point.fromBufferAttribute(vertices,v).applyMatrix4(rock.matrixWorld);
        const r=point.distanceToSquared(hit.point)/(scale*scale);
        contact.setX(v,contact.getX(v)*(1-.68*Math.exp(-2.9*r)));
      }
      coral.position.copy(hit.point);
      coral.rotation.set((random()-.5)*.21,kind===1?(random()-.5)*1.8:angle,(random()-.5)*.18,'YXZ');
      coral.scale.set(scale,scale*(.82+random()*.26),scale);
      coral.updateMatrix();samples[kind].push(coral);
    }
  });

  const maps=await Promise.all(varieties.map(async(id,i)=>{
    const asset=await loader.loadAsync('./marine/'+id+'-coral.glb');
    const mesh=asset.scene.getObjectByProperty('isMesh',true);
    if(!(mesh instanceof Mesh && mesh.material instanceof MeshStandardMaterial && mesh.material.map))
      throw new Error('Missing coral material for '+id);
    const map=mesh.material.map,geometry=mesh.geometry;
    mesh.material.dispose();
    geometry.computeBoundingBox();
    const bounds=geometry.boundingBox!;
    const height=bounds.max.y-bounds.min.y;
    const inset=[.25,.21,.30,.77][i];
    geometry.translate(0,-bounds.min.y-inset,0);
    if(id==='table'){
      // The specimen's flat display disc sits below its stem.
      const indices=geometry.getIndex()!,v=geometry.getAttribute('position');
      const kept:number[]=[];
      for(let j=0;j<indices.count;j+=3){
        const a=indices.getX(j),b=indices.getX(j+1),c=indices.getX(j+2);
        if(Math.max(v.getY(a),v.getY(b),v.getY(c))>.125-inset)kept.push(a,b,c);
      }
      geometry.setIndex(kept);
    }
    if(id==='staghorn'){
      // Break up uniformly straight tips without separating vertices at UV seams.
      const v=geometry.getAttribute('position');
      for(let k=0;k<v.count;k++){
        const x=v.getX(k),y=v.getY(k),z=v.getZ(k);
        v.setXYZ(k,x+.087*y*y*Math.cos(5*z+2*y),y*(1+.14*Math.sin(5*x+3*z)),z+.07*y*y*Math.sin(7*x));
      }
      geometry.computeBoundingSphere();
    }
    const material=new MeshBasicNodeMaterial();
    material.colorNode=coralShade({p:positionWorld,n:normalWorld,pigment:texture(map).rgb,
      local:positionGeometry,kind:i,height:positionGeometry.y.div(height-inset),eye:u.eye,t:u.time,strength:u.caustics,fog:u.fog});
    const batch=new InstancedMesh(geometry,material,samples[i].length);
    batch.name=id+'-coral';
    samples[i].forEach((coral,j)=>batch.setMatrixAt(j,coral.matrix));
    scene.add(batch);
    return map;
  }));
  return ()=>maps.forEach(map=>map.dispose());
}
