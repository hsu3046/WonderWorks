// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {Mesh, TorusKnotGeometry, MeshStandardMaterial} from 'three';
import {mount, type Artwork} from '../runtime/stage';
import {atmosphere, dust} from '../runtime/effects';
import {createCue} from '../runtime/sound';
import work from '../work';

const scene:Artwork=({scene,camera,signal})=>{
  atmosphere(scene,0x151b28,0x304565,0xffddbb,.018);
  const particles=dust(scene,signal,1000,25);
  const knot=new Mesh(new TorusKnotGeometry(1.55,.32,256,24),new MeshStandardMaterial({color:0xffaa6f,roughness:.26}));
  scene.add(knot);
  const sweep=createCue<number>('.ww-dock [data-action=reset]', (mix,pan)=>{
    mix.burst({filter:'bandpass',hz:580,to:1550,level:.21,attack:.04,length:.32,pan});
  });
  let yaw=0,pitch=0;
  return (time,_,view)=>{
    if(Math.hypot(view.yaw-yaw,view.pitch-pitch)>.18){
      sweep(Math.sign(view.yaw-yaw)*.45);
      yaw=view.yaw;pitch=view.pitch;
    }
    particles.rotation.y=.05*time;
    knot.rotation.set(.3*time+view.pitch,.22*time+view.yaw,0);
    camera.position.z=7.5/Math.min(camera.aspect,1);
  };
};
const host=document.querySelector<HTMLElement>('#scene')!;
mount(host,scene,work.title).then(dispose=>{
  if(import.meta.hot)import.meta.hot.dispose(dispose);
}).catch(error=>{
  host.textContent='Unable to start the scene. Check WebGL 2 support and reload.';
  console.error(error);
});
