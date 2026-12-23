// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import {random,smooth} from './state.ts';
import type {LivingUniforms} from './tree';
import {meadowDrifts} from './meadow-flowers.ts';
import stems from './wildflowers.json' with {type:'json'};

const seasons = [[.21,.28,.38,.49],[.4,.5,.61,.725],[.63,.71,.805,.9],
 [.225,.36,.81,.91],[.18,.27,.77,.9],[.215,.295,.695,.885]];
export function createFlowerBeds(scene:T.Scene,u:Pick<LivingUniforms,'time'|'wind'|'year'|'snow'>,groundY:(x:number,z:number)=>number=()=>0){
 const beds=stems.map((json,i)=>{
  const rng=random(1082+i),growth={value:0};
  const g=new T.BufferGeometryLoader().parse(json);
  g.computeVertexNormals();
  const mat=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.82});
  const mesh=new T.InstancedMesh(g,mat,26*6);
  mesh.name=json.name;mesh.receiveShadow=true;
  const o=new T.Object3D();
  for(let k=0;k<26;k++){
   const a=k*2.39996+i*.25,r=2+7.4*Math.sqrt(rng());
   for(let j=0;j<6;j++){
    o.position.set(Math.sin(a)*r+rng()-.5,-.025,Math.cos(a)*r+rng()-.5);
    o.rotation.y=rng()*Math.PI*2;o.scale.setScalar(.8+rng()*.47);o.updateMatrix();
    mesh.setMatrixAt(k*6+j,o.matrix);
   }
  }
  return {mesh,growth};
 });
 for(const mesh of meadowDrifts(groundY))beds.push({mesh,growth:{value:0}});
 beds.forEach(({mesh,growth},i)=>{
  const drift=i>=stems.length;
  mesh.material.onBeforeCompile=shader=>{
   Object.assign(shader.uniforms,{uGrowth:growth,uWind:u.wind,uTime:u.time});
   if(drift)shader.vertexShader='attribute float petal;\n'+shader.vertexShader.replace('#include <color_vertex>',
    'vColor = vec4(mix(color.rgb, instanceColor.rgb*max(max(color.r,color.g),color.b), petal), 1.);');
   shader.vertexShader='uniform float uGrowth,uWind,uTime;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
    vec3 transformed=position*uGrowth;
    vec2 root=instanceMatrix[3].xz;
    float tilt=(.035+.16*uWind)*sin(uTime*1.25+dot(root,vec2(.26,.19)));
    transformed += vec3(instanceMatrix[0].x,0.,instanceMatrix[2].x)*tilt*transformed.y*transformed.y;`);
  };
  mesh.material.customProgramCacheKey=()=>drift?'meadow-drift':'meadow-stem';
  mesh.computeBoundingSphere();mesh.boundingSphere!.radius+=.35;
  scene.add(mesh);
 });
 // Keep overlapping colours in bloom between each seasonal peak.
 function update(){
  beds.forEach(({mesh,growth},i)=>{
   const [a,b,c,d]=seasons[i],year=u.year.value;
   growth.value=smooth(a,b,year)*(1-smooth(c,d,year))*(1-smooth(.08,.75,u.snow.value));
   mesh.visible=growth.value>.035;
  });
 }
 update();
 return {update,dispose(){for(const {mesh} of beds){scene.remove(mesh);mesh.dispose();mesh.material.dispose();mesh.geometry.dispose();}}};
}
