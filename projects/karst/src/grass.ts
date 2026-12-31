// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {DoubleSide, GLSL3, Group, InstancedMesh, Mesh, Object3D, ShaderMaterial, type MeshStandardMaterial} from 'three';
import type {Library} from './assets';
import type {Light} from './world';
import {random} from './route';
import light from './light.glsl?raw';

const vertex=`
out vec2 vUv;
out vec3 vPoint,vNormal,vTint;
void main(){
  vec3 base=instanceMatrix[3].xyz;
  vec3 p=(instanceMatrix*vec4(position,1.)).xyz;
  float h=max(0.,position.y);
  float flow=sin(uTime*.97+p.z*.71+p.x*.58+h*2.35);
  float drift=.42*flow+.18*sin(uTime*1.2+h*7.53-p.x*.82);
  p.xz+=pow(h,1.71)*vec2(.24*drift,-.31+.34*drift);
  p=mix(base,p,1.-smoothstep(15.,23.,distance(uEye,base)));
  vUv=uv;
  vPoint=p;
  vNormal=normalize(mat3(instanceMatrix)*normal);
  vTint=color.rgb*(.14+.86*smoothstep(.01,.32,h))*(1.+.25*sin(base.x*8.7+base.z*.34));
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}
`;
const fragment=`
uniform sampler2D tBlade;
in vec2 vUv;
in vec3 vPoint,vNormal,vTint;
out vec4 frag;
void main(){
  vec3 n=normalize(vNormal);
  vec3 eye=normalize(uEye-vPoint);
  float light=sunAt(vPoint)+.48*cone(vPoint,eye);
  float sheen=pow(max(0.,dot(n,normalize(eye+sunRay))),17.);
  vec3 pigment=vTint*vec3(.57,.63,.68);
  #ifdef BLADE
    pigment*=texture(tBlade,vUv).rgb;
  #endif
  vec3 col=pigment*(.64+light*.89)*(.69+.41*abs(dot(n,sunRay)));
  col+=vec3(.12,.31,.18)*sheen*light;
  frag=vec4(col,1.);
}
`;

/** Vallisneria blades bend at the tips. Splitting the bank into beds lets
 * the renderer cull the plants hidden beyond a bend or deep in the murk. */
export function grass(lib:Library, sky:Light) {
  const group=new Group(), positions=lib.passage.survey.weeds;
  const node=new Object3D(), rng=random(754);
  const roots=positions.map(([x,s,y,r])=>{
    node.position.set(x,y,-s);
    node.scale.set(r*(.82+.48*rng()),r,r);
    node.rotation.y=rng()*6.28;
    node.updateMatrix();
    return node.matrix.clone();
  });
  lib.vallis.scene.traverse(child=>{
    if(!(child instanceof Mesh))return;
    const map=(child.material as MeshStandardMaterial).map;
    const mat=new ShaderMaterial({
      uniforms:{...sky,tBlade:{value:map}},defines:map?{BLADE:1}:{},
      glslVersion:GLSL3,vertexColors:true,side:DoubleSide,
      vertexShader:light+'\n'+vertex,fragmentShader:light+'\n'+fragment,
    });
    for(let j=0;j<roots.length;j+=9){
      const row=roots.slice(j,j+9);
      const mesh=new InstancedMesh(child.geometry,mat,row.length);
      row.forEach((r,k)=>mesh.setMatrixAt(k,r));
      mesh.computeBoundingSphere();
      mesh.boundingSphere!.radius+=.42;
      group.add(mesh);
    }
  });
  return group;
}
