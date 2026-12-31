// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { Mesh, MeshBasicNodeMaterial, DoubleSide, Vector3, type PerspectiveCamera, type Scene } from 'three/webgpu';
import { attribute, float, normalWorld, positionLocal, positionWorld, sin, uniform, vec3 } from 'three/tsl';
import { fishGeometry } from './geometry';
import { fishShade } from './shaders';
import type { OceanUniforms } from './shared';

export function fishPointer(scene:Scene,camera:PerspectiveCamera,canvas:HTMLCanvasElement,u:OceanUniforms,signal:AbortSignal){
  const material=new MeshBasicNodeMaterial({side:DoubleSide,depthTest:false,depthWrite:false});
  const axis=uniform(new Vector3(1,0,0)),beat=uniform(0);
  const tail=float(.4).sub(positionLocal.x).max(0);
  const wave=sin(beat.sub(tail.mul(5))).mul(tail.pow(2));
  material.positionNode=positionLocal.add(vec3(-.32,wave.mul(.085),wave.mul(.15)));
  material.colorNode=fishShade({p:positionWorld,normal:normalWorld,color:attribute('color','vec3'),
    skin:attribute('skinUV','vec2'),part:attribute('fishPart','float'),axis,variation:float(0),eye:u.eye,t:u.time,fog:u.fog});
  const fish=new Mesh(fishGeometry(),material);
  fish.name='Pointer';fish.visible=false;fish.frustumCulled=false;fish.renderOrder=100;scene.add(fish);
  let x=0,y=0,angle=0,goal=0,moving=0,active=false;
  const hide=()=>{active=fish.visible=false;canvas.style.cursor='';};
  canvas.addEventListener('pointermove',e=>{
    if(e.pointerType!=='mouse'||document.querySelector('dialog[open]')){hide();return;}
    if(active){
      const dx=e.clientX-x,dy=e.clientY-y;
      if(dx*dx+dy*dy>1){goal=Math.atan2(-dy,dx);moving=1;}
    }
    x=e.clientX;y=e.clientY;active=true;
  },{signal});
  canvas.addEventListener('pointerleave',hide,{signal});
  window.addEventListener('blur',hide,{signal});
  signal.addEventListener('abort',hide,{once:true});
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  return {hide,update(dt:number){
    if(!active)return;
    fish.visible=true;canvas.style.cursor='none';
    angle+=Math.atan2(Math.sin(goal-angle),Math.cos(goal-angle))*(1-Math.exp(-dt*24));
    moving*=Math.exp(-dt*6);
    if(!reduced.matches)beat.value+=dt*(5+moving*12);
    // Keep the eye under the cursor, even when zooming or orbiting.
    const units=2*Math.tan(camera.fov*Math.PI/360)/innerHeight;
    fish.position.set((x-innerWidth/2)*units,(innerHeight/2-y)*units,-1).applyMatrix4(camera.matrixWorld);
    fish.scale.setScalar(43*units);
    fish.quaternion.copy(camera.quaternion);fish.rotateZ(angle);
    if(Math.cos(angle)<0)fish.rotateX(Math.PI);
    axis.value.set(1,0,0).applyQuaternion(fish.quaternion);
  }};
}
