// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {
  Box3, Color, DoubleSide, Frustum, GLSL3, Matrix4, Mesh, MeshBasicMaterial, PerspectiveCamera, PlaneGeometry,
  Scene, ShaderMaterial, Vector2, Vector3, type BufferAttribute, type Group, type Raycaster, type DepthTexture, type InstancedMesh,
} from 'three';
import type {Library, Maps} from './assets';
import light from './light.glsl?raw';
import vertex from './rock.vert.glsl?raw';
import fragment from './rock.frag.glsl?raw';
import {flora} from './foliage';
import {grass} from './grass';
import {waterfalls} from './falls';
import {Splashes} from './splashes';
import {Animals} from './animals';
import {Air} from './air';
import {pools} from './pools';
import type {Explorer} from './route';

export const lighting = (lib: Library) => ({
  tNoise: {value:lib.noise}, tSun: {value:lib.sun}, tFocus: {value:lib.caustic},
  tPenumbra: {value:lib.penumbra},
  uEye: {value:new Vector3()}, uView: {value:new Vector3()}, uAim: {value:new Vector3()},
  uLamp: {value:new Vector3()}, tLamp: {value:null as DepthTexture|null},
  uBeam: {value:new Matrix4()}, uCast: {value:0},
  tOpaque: {value:null as DepthTexture|null}, uSeparate:{value:0},
  uTime: {value:0}, uTorch: {value:0},
});
export type Light = ReturnType<typeof lighting>;

export class World {
  readonly scene = new Scene();
  readonly live = new Scene();
  readonly falls = new Scene();
  readonly aim = new Vector2();
  swayEnabled=true;
  readonly camera = new PerspectiveCamera(59,1,.054,63);
  readonly light: Light;
  readonly splashes:Splashes;
  readonly animals: Animals;
  readonly meadow: Group;
  readonly air: Air;
  readonly steps: ReturnType<typeof pools>;
  private frustum = new Frustum();
  private clip = new Matrix4();
  private plants: Group;

  private batches:{mesh:Mesh; full:BufferAttribute; coarse:BufferAttribute; box:Box3}[]=[];
  quality = 1;
  constructor(lib: Library) {
    this.scene.background = new Color().setRGB(.005,.013,.017);
    const sky = new MeshBasicMaterial({color:new Color().setRGB(3.8,4.1,4.5), side:DoubleSide});
    for(const [x,s,rx,rz] of lib.passage.survey.eyes){
      const cap = new Mesh(new PlaneGeometry(rx*4,rz*4),sky);
      cap.rotation.x = Math.PI/2;
      cap.position.set(x,35,-s);
      this.scene.add(cap);
    }
    this.light = lighting(lib);
    this.plants = flora(lib,this.light);
    this.live.add(this.plants);
    this.meadow=grass(lib,this.light);
    this.live.add(this.meadow);
    this.falls.add(waterfalls(lib.passage.survey.falls,this.light));
    this.splashes=new Splashes(this.light);
    this.falls.add(this.splashes.points);
    this.animals = new Animals(lib,this.light);
    this.live.add(this.animals.group);
    this.air = new Air(lib.passage.survey,this.light);
    this.live.add(this.air.group);
    this.steps=pools(lib.passage.survey.pools,this.light);
    this.live.add(this.steps);
    const stone = (map: Maps, defines: Record<string, number>) => new ShaderMaterial({
      glslVersion: GLSL3, defines, vertexShader: vertex, fragmentShader: light + '\n' + fragment,
      uniforms: {...this.light,
        tBase: {value: map.colour}, tBump: {value: map.normal},
        tLayer: {value: lib.stratum.colour}, tLayerN: {value: lib.stratum.normal}},
    });
    const rock = stone(lib.rock,{}), flow = stone(lib.calcite,{FLOW:1}), bed = stone(lib.shingle,{BED:1});
    const rim=stone(lib.calcite,{RIM:1});
    const veil=stone(lib.calcite,{FLOW:1, VEIL:1});
    lib.chambers.forEach(({scene}) => {
      scene.updateMatrixWorld();
      scene.traverse(child => {
        if (!(child instanceof Mesh)) return;
        child.material = child.name.startsWith('flow') ? flow : child.name.startsWith('bed') ? bed :
          child.name.startsWith('rim') ? rim : child.name.startsWith('veil') ? veil : rock;
        child.geometry.computeBoundingSphere();
        child.geometry.computeBoundingBox();
        const box = child.geometry.boundingBox!.clone().applyMatrix4(child.matrixWorld);
        this.batches.push({mesh:child, box, full:child.geometry.index, coarse:child.userData.coarse || child.geometry.index});
      });
      this.scene.add(scene);

    });
    this.camera.rotation.order = 'YXZ';
  }
  detail(mirror:boolean, camera=this.camera){
    this.frustum.setFromProjectionMatrix(this.clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    // Keep topology invariant as the eye moves and adaptive resolution
    // changes. Only the half-resolution reflection uses the compact index.
    for(const entry of this.batches) {
      entry.mesh.visible=this.frustum.intersectsBox(entry.box);
      if(!entry.mesh.visible)continue;
      entry.mesh.geometry.setIndex(mirror || this.quality<.4 ? entry.coarse : entry.full);
    }
  }
  blocked(ray:Raycaster){
    return this.batches.some(({box,mesh})=>mesh.parent?.visible && ray.ray.intersectsBox(box) &&
      ray.intersectObject(mesh,false).length>0);
  }
  update(view: Explorer, time: number, torch: number) {
    const sway=this.swayEnabled?view.sway:0, bob=this.swayEnabled?view.bob:0;
    this.camera.position.set(view.x+Math.cos(view.yaw)*sway,view.y+bob,-view.s+Math.sin(view.yaw)*sway);
    this.camera.rotation.set(view.pitch-.075*bob,-view.yaw+.072*sway,0,'YXZ');
    this.camera.updateMatrixWorld();
    this.light.uEye.value.copy(this.camera.position);
    this.light.uLamp.value.set(.102,.078,-.024).applyMatrix4(this.camera.matrixWorld);
    this.camera.getWorldDirection(this.light.uView.value);
    // The camera's forward vector still defines the lens at the waterline.
    // Use a separate world-space ray for the beam, including portrait FOV.
    this.light.uAim.value.set(this.aim.x,this.aim.y,.5).unproject(this.camera)
      .sub(this.camera.position).normalize();
    this.light.uTime.value = time;
    this.light.uTorch.value = torch;
    this.animals.update(time,this.camera.position,this.light.uView.value);
    this.plants.visible = view.s < 118;
    for(const bed of this.meadow.children){
      const ball=(bed as InstancedMesh).boundingSphere!;
      bed.visible=ball.distanceToPoint(this.camera.position)<24;
    }
  }
}
