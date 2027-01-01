// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {
  AlwaysDepth, DepthTexture, DoubleSide, GLSL3, HalfFloatType, LessEqualCompare, LinearFilter, Matrix4,
  Mesh, MeshBasicMaterial, NearestFilter, OrthographicCamera,
  PerspectiveCamera, Plane, PlaneGeometry, Scene, ShaderMaterial, UnsignedByteType,
  Vector2, Vector3, Vector4, WebGLRenderTarget, type WebGLRenderer,
} from 'three';
import {FXAAShader} from 'three/addons/shaders/FXAAShader.js';
import {compile, settled} from '../runtime/quality';
import {ease,water} from './route';
import type {World} from './world';
import light from './light.glsl?raw';
import fragment from './water.glsl?raw';
import haze from './haze.glsl?raw';

const vertex = `
out vec2 vUv;
void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}
`;

/** Reflected eye with the waterline as its near plane. Oblique clip method
 * after Eric Lengyel, as used in Three.js Reflector. */
function mirrorCamera(camera: PerspectiveCamera, mirror: PerspectiveCamera, level: number) {
  mirror.position.copy(camera.position);
  mirror.position.y = 2*level-camera.position.y;
  mirror.rotation.set(-camera.rotation.x,camera.rotation.y,0,'YXZ');
  mirror.updateMatrixWorld();
  mirror.projectionMatrix.copy(camera.projectionMatrix);
  const sign = camera.position.y > level ? 1 : -1;
  const plane = new Plane(new Vector3(0,sign,0), -level*sign+.003).applyMatrix4(mirror.matrixWorldInverse);
  const clip = new Vector4(...plane.normal.toArray(),plane.constant);
  const p = mirror.projectionMatrix.elements;
  const q = new Vector4((Math.sign(clip.x)+p[8])/p[0],(Math.sign(clip.y)+p[9])/p[5],-1,(1+p[10])/p[14]);
  clip.multiplyScalar(2/clip.dot(q));
  p[2]=clip.x; p[6]=clip.y; p[10]=clip.z+1; p[14]=clip.w;
  mirror.projectionMatrixInverse.copy(mirror.projectionMatrix).invert();
}

export class Picture {
  readonly colour: WebGLRenderTarget;
  readonly mirror: WebGLRenderTarget;
  private cascades: WebGLRenderTarget;
  private rock: WebGLRenderTarget;
  private reflectedRock: WebGLRenderTarget;
  private previous = new Matrix4();
  private previousAim = new Vector3();
  private prevPower = -1;
  private stored = false;
  private backdrop = new Scene();
  private copy: ShaderMaterial;
  private shafts: WebGLRenderTarget;
  private film = new WebGLRenderTarget(1,1,{depthBuffer:false});
  private edges = new Scene();
  private smooth = new ShaderMaterial({
    ...FXAAShader, depthTest:false,depthWrite:false,
    uniforms:{tDiffuse:{value:this.film.texture},resolution:{value:new Vector2()}},
  });
  private air = new Scene();
  readonly drops = Array.from({length:8},()=>new Vector4(0,0,-10,0));
  private finish = new Scene();
  private flat = new OrthographicCamera(-1,1,1,-1,0,1);
  private reflected = new PerspectiveCamera();
  private lamp = new PerspectiveCamera(108,1,.09,30);
  private stoneDepth = new MeshBasicMaterial({side:DoubleSide, colorWrite:false});
  private shadowTarget = new Vector3();
  private shadows: WebGLRenderTarget;
  private material: ShaderMaterial;
  private world: World;
  private renderer: WebGLRenderer;
  private drop = 0;
  constructor(renderer: WebGLRenderer, world: World) {
    this.world = world;
    this.renderer = renderer;
    renderer.setOpaqueSort((a,b) => a.z-b.z);
    const type = renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float') ? HalfFloatType : UnsignedByteType;
    const depth = new DepthTexture(1,1);
    depth.minFilter = depth.magFilter = NearestFilter;
    this.colour = new WebGLRenderTarget(1,1,{type,depthTexture:depth});
    this.cascades = new WebGLRenderTarget(1,1,{type,depthBuffer:false});
    this.mirror = new WebGLRenderTarget(1,1,{type});
    this.rock = new WebGLRenderTarget(1,1,{type,depthTexture:new DepthTexture(1,1)});
    this.reflectedRock = new WebGLRenderTarget(1,1,{type,depthTexture:new DepthTexture(1,1)});
    const shadow = new DepthTexture(896,896);
    shadow.compareFunction=LessEqualCompare;
    shadow.minFilter=shadow.magFilter=LinearFilter;
    this.shadows=new WebGLRenderTarget(896,896,{depthTexture:shadow});
    renderer.initRenderTarget(this.shadows);
    world.light.tLamp.value=shadow;
    this.shafts = new WebGLRenderTarget(1,1,{type,depthBuffer:false});
    this.material = new ShaderMaterial({
      glslVersion: GLSL3, depthTest:false, depthWrite:false, vertexShader:vertex, fragmentShader:light+'\n'+fragment,
      uniforms: {...world.light, tPicture:{value:this.colour.texture},tDepth:{value:depth},tMirror:{value:this.mirror.texture},
        tFalls:{value:this.cascades.texture}, tHaze:{value:this.shafts.texture}, uUnproject:{value:new Matrix4()}, uSize:{value:new Vector2()},
        uLevel:{value:0}, uReflection:{value:1}, uDrops:{value:this.drops}},
    });
    const plane = new PlaneGeometry(2,2);
    this.copy = new ShaderMaterial({
      glslVersion:GLSL3, depthFunc:AlwaysDepth, vertexShader:vertex,
      uniforms:{tRock:{value:null},tFloor:{value:null}},
      fragmentShader:`
        uniform sampler2D tRock, tFloor;
        out vec4 frag;
        void main(){
          ivec2 p = ivec2(gl_FragCoord.xy);
          gl_FragDepth = texelFetch(tFloor,p,0).r;
          frag = texelFetch(tRock,p,0);
        }`,
    });
    this.backdrop.add(new Mesh(plane,this.copy));
    this.air.add(new Mesh(plane,new ShaderMaterial({
      glslVersion:GLSL3, depthTest:false, depthWrite:false, vertexShader:vertex, fragmentShader:light+'\n'+haze,
      uniforms:this.material.uniforms,
    })));
    this.finish.add(new Mesh(plane,this.material));
    this.edges.add(new Mesh(plane,this.smooth));
  }
  size(w: number,h: number) {
    this.colour.setSize(w,h);
    this.cascades.setSize(w,h);
    this.mirror.setSize(Math.round(w*.55),Math.round(h*.55));
    this.rock.setSize(w,h);
    this.reflectedRock.setSize(this.mirror.width,this.mirror.height);
    this.prevPower=-1;
    this.stored=false;
    this.shafts.setSize(Math.ceil(w*.375),Math.ceil(h*.375));
    this.film.setSize(w,h);
    this.smooth.uniforms.resolution.value.set(1/w,1/h);
    this.material.uniforms.uSize.value.set(w,h);
  }
  async warm() {
    const {renderer,world} = this;
    await Promise.all([
      compile(renderer,world.scene,world.camera,this.colour),
      compile(renderer,world.falls,world.camera,this.cascades),
      compile(renderer,world.live,world.camera,this.colour),
      compile(renderer,this.backdrop,this.flat,this.colour),
      compile(renderer,this.air,this.flat,this.shafts),
      compile(renderer,this.finish,this.flat,this.film),
      compile(renderer,this.edges,this.flat),
    ]);
    this.draw();
    await settled(renderer.getContext() as WebGL2RenderingContext);
  }
  ring(x:number, z:number, time:number, amount=1) {
    this.drops[this.drop].set(x,z,time,amount);
    this.drop = (this.drop+1) % this.drops.length;
  }
  dispose(){
    for(const target of [this.colour,this.mirror,this.cascades,this.shafts,this.rock,this.reflectedRock,this.shadows,this.film])target.dispose();
    this.stoneDepth.dispose();
    this.smooth.dispose();
  }
  private shadow(){
    const {world,renderer,lamp}=this;
    const {uLamp,uBeam,uCast,uTorch}=world.light;
    uCast.value=0;
    if(uTorch.value<.225 || world.quality<.4)return;
    lamp.position.copy(uLamp.value);
    // Converge the offset shadow camera on the illuminated surface region.
    lamp.up.set(0,1,0).applyQuaternion(world.camera.quaternion);
    lamp.lookAt(this.shadowTarget.copy(world.camera.position).addScaledVector(world.light.uAim.value,5));
    lamp.updateMatrixWorld();
    uBeam.value.multiplyMatrices(lamp.projectionMatrix,lamp.matrixWorldInverse);
    // Both passes must use the same triangles to avoid false self-shadowing.
    world.detail(false,lamp);
    world.scene.overrideMaterial=this.stoneDepth;
    renderer.setRenderTarget(this.shadows);
    renderer.render(world.scene,lamp);
    world.scene.overrideMaterial=null;
    uCast.value=1;
  }
  /** Only keep geometry once the visitor stops. Copy true depth too, so a
   * moving wing or splash can pass behind a column in either view. */
  private layer(camera:PerspectiveCamera,mirror:boolean,still:boolean){
    const {world,renderer}=this;
    const target=mirror?this.mirror:this.colour;
    const cache=mirror?this.reflectedRock:this.rock;
    if(!still || !this.stored){
      world.detail(mirror,camera);
      renderer.setRenderTarget(still?cache:target);
      renderer.render(world.scene,camera);
    }
    if(still){
      this.copy.uniforms.tRock.value=cache.texture;
      this.copy.uniforms.tFloor.value=cache.depthTexture;
      renderer.setRenderTarget(target);
      renderer.render(this.backdrop,this.flat);
    }
    renderer.autoClear=false;
    world.meadow.visible=!mirror || world.camera.position.y<0;
    if(mirror)renderer.render(world.falls,camera);
    renderer.render(world.live,camera);
    renderer.autoClear=true;
  }
  draw() {
    const {world:{camera}, renderer,material:{uniforms:u}} = this;
    const still=this.previous.equals(camera.matrixWorld) && this.prevPower===u.uTorch.value
      && (!u.uTorch.value || this.previousAim.equals(u.uAim.value));
    this.previousAim.copy(u.uAim.value);
    this.previous.copy(camera.matrixWorld);
    this.prevPower=u.uTorch.value;
    if(!still)this.shadow();
    const s = -camera.position.z;
    const level = water(s);
    const visible = camera.position.y>level ? camera.rotation.x < camera.fov*.00874 : camera.rotation.x > -camera.fov*.00874;
    const upper = s>=62 && s<99 && camera.position.y>3.05;
    const reflected = ((s < 62 || s > 99) && visible && Math.abs(camera.position.y-level)>.012);
    const steps=this.world.steps;
    steps.visible=false;
    if (reflected || upper) {
      const plane=upper?Math.min(camera.position.y-.34,Math.max(3.4,Math.min(7.17,(s-69.)*.26+3.92))):level;
      mirrorCamera(camera,this.reflected,plane);
      this.layer(this.reflected,true,still);
      if(upper){
        const u=steps.material.uniforms;
        u.tReflection.value=this.mirror.texture;
        u.uStrength.value=ease(62,65,s)*(1-ease(91,99,s))*ease(3.05,3.44,camera.position.y);
        u.uReflect.value.multiplyMatrices(this.reflected.projectionMatrix,this.reflected.matrixWorldInverse);
        steps.visible=true;
      }
    }
    this.layer(camera,false,still);
    // Water is a screen-space surface. Composite the translucent falls
    // *over* it, testing against the opaque scene without ever overwriting
    // its depth. Otherwise even a wisp of spray cuts the whole lake away.
    u.tOpaque.value=this.colour.depthTexture;
    u.uSeparate.value=1;
    const alpha=renderer.getClearAlpha();
    renderer.setClearAlpha(0);
    renderer.setRenderTarget(this.cascades);
    renderer.render(this.world.falls,camera);
    renderer.setClearAlpha(alpha);
    u.uSeparate.value=0;
    u.tOpaque.value=null;
    this.stored=still;
    u.uLevel.value = level;
    u.uReflection.value = reflected ? (s<62?1-ease(55,62,s):ease(99,106,s))*ease(.012,.083,Math.abs(camera.position.y-level)) : 0;
    u.uUnproject.value.multiplyMatrices(camera.matrixWorld,camera.projectionMatrixInverse);
    renderer.setRenderTarget(this.shafts);
    renderer.render(this.air,this.flat);
    renderer.setRenderTarget(this.film);
    renderer.render(this.finish,this.flat);
    renderer.setRenderTarget(null);
    renderer.render(this.edges,this.flat);
  }
}
