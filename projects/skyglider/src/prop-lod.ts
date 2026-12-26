// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc. https://www.aib.vote
import * as T from 'three';

/** Where the viewer stands. The shadow pass has a camera of its own and cannot tell. */
export const eye={value:new T.Vector3()};

/** Plants rise out of the ground one after another over the outer half of their range, so none appears at once and no ring sweeps past. */
export function growIn(shader:{uniforms:Record<string,T.IUniform>;vertexShader:string},enter:number){
  // Sorting happens every two metres of travel, so a plant must be fully hidden a little before its range ends.
  shader.uniforms.uReach={value:enter-2.2};shader.uniforms.uEye=eye;
  shader.vertexShader='uniform float uReach;uniform vec3 uEye;\n'+shader.vertexShader.replace('#include <project_vertex>',`vec3 rooted=(modelMatrix*vec4(instanceMatrix[3].xyz,1.)).xyz;
    float turn=uReach*mix(.50,.80,fract(sin(dot(rooted.xz,vec2(12.9898,78.233)))*43758.5453));
    transformed*=1.-smoothstep(turn,turn+uReach*.20,distance(uEye,rooted));
    #include <project_vertex>`);
}
/** Small scanned ground details retain their original transforms and return as the camera approaches. */
export function createGroundDetailLOD(mesh:T.InstancedMesh,enterRadius=38,exitRadius=48){
  const matrices:T.Matrix4[]=[],colours:T.Color[]=[],anchors:T.Vector3[]=[],matrix=new T.Matrix4(),scale=new T.Vector3();
  for(let i=0;i<mesh.count;i++){
    mesh.getMatrixAt(i,matrix);scale.setFromMatrixScale(matrix);if(scale.lengthSq()<1e-8)continue;
    matrices.push(matrix.clone());if(mesh.instanceColor){const colour=new T.Color();mesh.getColorAt(i,colour);colours.push(colour);}anchors.push(new T.Vector3().setFromMatrixPosition(matrix));
  }
  const membership=matrices.map(()=>false),last=new T.Vector3(Infinity,Infinity,Infinity);let initialized=false;
  return (camera:T.Vector3)=>{
    if(initialized&&last.distanceToSquared(camera)<4)return;last.copy(camera);let changed=!initialized;
    anchors.forEach((anchor,i)=>{const radius=membership[i]?exitRadius:enterRadius,next=anchor.distanceToSquared(camera)<radius*radius;if(next!==membership[i]){membership[i]=next;changed=true;}});
    if(!changed)return;initialized=true;let count=0;
    matrices.forEach((transform,i)=>{if(!membership[i])return;if(mesh.instanceColor)mesh.setColorAt(count,colours[i]!);mesh.setMatrixAt(count++,transform);});
    mesh.count=count;mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;mesh.computeBoundingSphere();
  };
}
