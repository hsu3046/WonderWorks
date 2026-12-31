// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {
  BufferGeometry, Float32BufferAttribute, GLSL3, Matrix4, Mesh, ShaderMaterial, type Texture,
} from 'three';
import type {Point} from './route';
import type {Light} from './world';
import light from './light.glsl?raw';
import fragment from './pool.frag.glsl?raw';

const vertex=`
uniform mat4 uReflect;
out vec3 vPoint;
out vec4 vMirror;
void main(){
  vPoint=position;
  vMirror=uReflect*vec4(position,1.);
  gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
}
`;

/** Only the upper pools are visible on the saddle. Project the view reflected
 * at the adjacent step into each scalloped rim and refract the lit calcite below. */
export function pools(rings:Point[][], sky:Light) {
  const points:number[]=[], faces:number[]=[];
  for(const ring of rings){
    const [cx,cs]=ring.reduce(([a,b],[x,s])=>[a+x/ring.length,b+s/ring.length],[0,0]);
    const j=points.length/3;
    points.push(cx,ring[0][2],-cs);
    ring.forEach(([x,s,y],i)=>{
      points.push(x,y,-s);
      faces.push(j,j+1+i,j+1+(i+1)%ring.length);
    });
  }
  const geometry=new BufferGeometry();
  geometry.setAttribute('position',new Float32BufferAttribute(points,3));
  geometry.setIndex(faces);
  const material=new ShaderMaterial({
    uniforms:{...sky,uStrength:{value:0},tReflection:{value:null as Texture|null},uReflect:{value:new Matrix4()}},
    vertexShader:vertex,fragmentShader:light+'\n'+fragment,glslVersion:GLSL3,
    transparent:true,depthWrite:true,
  });
  const mesh=new Mesh(geometry,material);
  mesh.renderOrder=1;
  return mesh;
}
