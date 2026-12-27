// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {cutFlower,varieties} from './florist';
import * as T from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { bouquetColours, qrColour, templates } from './state';
import type { StudioState } from './state';
const rand=(n:number)=>{const x=Math.sin(n*127.1+31.7)*43758.5453;return x-Math.floor(x);};
const capacity=Math.max(...templates.map(t=>t.count));
function flowerMesh(index:number){
  const geometry=cutFlower(index);
  const material=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.69});
  material.onBeforeCompile=shader=>{
    shader.vertexShader='attribute float petal;\n'+shader.vertexShader.replace('#include <color_vertex>',`
      float shade=max(max(color.r,color.g),color.b);
      vColor=vec4(mix(color.rgb,instanceColor.rgb*shade,petal),1.);
    `);
  };
  material.customProgramCacheKey=()=>'florist-petals-v1';
  const mesh=new T.InstancedMesh(geometry,material,capacity);
  mesh.name=geometry.name;mesh.castShadow=true;mesh.visible=false;
  return mesh;
}
interface Bloom {position:T.Vector3;rotation:T.Quaternion;scale:number;target:T.Vector3;ink:T.Color;colour:T.Color;}
export class Garden {
  private renderer:T.WebGLRenderer;
  private scene=new T.Scene();
  private environment:T.WebGLRenderTarget;
  private camera=new T.OrthographicCamera(-4.5,4.5,4, -4,.1,80);
  private controls:OrbitControls;
  private flowers=varieties.map((_,i)=>flowerMesh(i));
  private modules:T.InstancedMesh;
  private props=new T.Group();
  private ground:T.Mesh;
  private blooms:Bloom[]=[];
  private dummy=new T.Object3D();
  private state:StudioState;
  private size=29;
  private count=0;
  private progress=0;
  private target=0;
  private raf=0;
  private last=0;
  private time=0;
  private closed=false;
  private observer:ResizeObserver;
  private abort=new AbortController();
  private reduced=matchMedia('(prefers-reduced-motion: reduce)');
  private viewPosition=new T.Vector3(5,3.3,8);
  private viewTarget=new T.Vector3(0,-.1,0);
  private pointer:{x:number;y:number;id:number}|null=null;
  private tileMaterial=new T.MeshBasicMaterial({color:'#ffffff',toneMapped:false});
  private countMax=2600;
  constructor(private host:HTMLElement,state:StudioState,private toggle:()=>void,private settled:()=>void){
    this.state=state;
    this.renderer=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:false});
    this.renderer.setClearColor('#f6f4ec',0);
    this.renderer.outputColorSpace=T.SRGBColorSpace;this.renderer.toneMapping=T.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.05;
    const pmrem=new T.PMREMGenerator(this.renderer),room=new RoomEnvironment();
    this.environment=pmrem.fromScene(room,.08);this.scene.environment=this.environment.texture;this.scene.environmentIntensity=.55;room.dispose();pmrem.dispose();
    this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=T.PCFShadowMap;host.append(this.renderer.domElement);
    this.camera.position.copy(this.viewPosition);this.camera.lookAt(this.viewTarget);
    this.controls=new OrbitControls(this.camera,this.renderer.domElement);this.controls.target.copy(this.viewTarget);this.controls.enableDamping=true;this.controls.dampingFactor=.07;this.controls.enablePan=false;this.controls.enableZoom=false;this.controls.minPolarAngle=.25;this.controls.maxPolarAngle=Math.PI*.52;this.controls.rotateSpeed=.6;
    this.scene.add(new T.HemisphereLight('#fff9e9','#8b927e',1.1));
    const light=new T.DirectionalLight('#fff5e9',2.1);light.position.set(-4,8,5);light.castShadow=true;light.shadow.mapSize.set(2048,2048);light.shadow.camera.left=-6;light.shadow.camera.right=6;light.shadow.camera.top=6;light.shadow.camera.bottom=-6;light.shadow.normalBias=.025;light.shadow.bias=-.0003;light.shadow.radius=4;this.scene.add(light);
    const fill=new T.DirectionalLight('#e8eaf8',.65);fill.position.set(5,2,-3);this.scene.add(fill);
    this.ground=new T.Mesh(new T.PlaneGeometry(200,200),new T.ShadowMaterial({opacity:.025}));this.ground.rotation.x=-Math.PI/2;this.ground.position.y=-2.15;this.ground.receiveShadow=true;this.scene.add(this.ground);
    this.modules=new T.InstancedMesh(new T.PlaneGeometry(1,1),this.tileMaterial,this.countMax);
    for(const mesh of [...this.flowers,this.modules]){mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);this.scene.add(mesh);}
    this.scene.add(this.props);
    this.observer=new ResizeObserver(()=>this.resize());this.observer.observe(host);
    const opts={signal:this.abort.signal};
    // Capture the current flower or QR pose without advancing the transition.
    this.renderer.domElement.addEventListener('ww-redraw',()=>{
      if(!this.closed&&!this.raf)this.renderer.render(this.scene,this.camera);
    },opts);
    host.addEventListener('pointerdown',e=>{if(e.isPrimary&&e.button===0)this.pointer={x:e.clientX,y:e.clientY,id:e.pointerId};},opts);
    host.addEventListener('pointerup',e=>{const p=this.pointer;this.pointer=null;if(p&&p.id===e.pointerId&&Math.hypot(e.clientX-p.x,e.clientY-p.y)<5)this.toggle();},opts);
    host.addEventListener('pointercancel',()=>{this.pointer=null;},opts);
    host.addEventListener('pointerleave',()=>{this.pointer=null;},opts);
    host.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();this.toggle();}},opts);
    document.addEventListener('visibilitychange',()=>{if(document.hidden){cancelAnimationFrame(this.raf);this.raf=0;}else{this.last=0;this.run();}},opts);
    this.renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();this.closed=true;cancelAnimationFrame(this.raf);host.dispatchEvent(new CustomEvent('garden-error',{detail:'The garden lost its graphics connection. Reload to continue.'}));},opts);
    this.controls.addEventListener('change',this.run);this.resize();this.run();
  }
  private resize(){const r=this.host.getBoundingClientRect();if(!r.width||!r.height)return;
    const canvas=this.renderer.domElement,ratio=Math.min(devicePixelRatio,1.75);
    if(canvas.width!==Math.floor(r.width*ratio)||canvas.height!==Math.floor(r.height*ratio)||ratio!==this.renderer.getPixelRatio())this.renderer.setDrawingBufferSize(r.width,r.height,ratio);
    const aspect=r.width/r.height;const h=Math.max(3.7,3.7/aspect);this.camera.left=-h*aspect;this.camera.right=h*aspect;this.camera.top=h;this.camera.bottom=-h;this.camera.updateProjectionMatrix();this.run();}
  update(state:StudioState,matrix:{size:number;data:Uint8Array}){
    this.state={...state};this.size=matrix.size;
    const indices:number[]=[];matrix.data.forEach((v,i)=>{if(v)indices.push(i);});this.count=indices.length;
    if(this.count>this.countMax)throw new Error('This link needs too many flowers. Try a shorter address.');
    const bouquet=templates[state.template]!;
    const colours=bouquetColours(state.template,state.palette);
    this.blooms=[];const qrWidth=5.6,step=qrWidth/this.size;
    for(let i=0;i<this.count;i++){
      const a=i*2.399963,ratio=((i%bouquet.count)+.5)/bouquet.count,j=indices[i]!;
      const elevation=Math.acos(1-ratio*.82);
      const radius=bouquet.radius*(.94+rand(i+52)*.15);
      const pos=new T.Vector3(Math.sin(elevation)*Math.cos(a)*radius,Math.cos(elevation)*bouquet.height+.10+(rand(i+7)-.5)*.33,Math.sin(elevation)*Math.sin(a)*radius);
      // Aim the intact stem from inside the neck towards its place in the vase.
      const base=new T.Vector3(pos.x*.09,-.76,pos.z*.09);
      const axis=pos.clone().sub(base);
      const specimen=bouquet.heads[i%bouquet.heads.length]!;
      const scale=axis.length()/this.flowers[specimen]!.geometry.userData.anchorHeight;
      const q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),axis.normalize());
      // Seed 88 tilts the blooms 2.46 radians from +Z. Turn them outwards.
      q.multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),Math.PI/2-a-2.46+(rand(i+11)-.5)*1.24));
      const rgb=qrColour(state.palette,j%this.size,Math.floor(j/this.size),this.size,state.template);
      const ink=new T.Color().setRGB(rgb[0]!/255,rgb[1]!/255,rgb[2]!/255,T.SRGBColorSpace);
      this.modules.setColorAt(i,ink);
      // Distribute all three chosen pigments, with a few pale accents.
      const slot=[1,2,0,1,0,2,1][i%7]!;
      const colour=new T.Color(colours[slot]!).offsetHSL(0,0,(rand(i+16)-.5)*.045);
      this.blooms.push({position:pos,rotation:q,scale,ink,colour,target:new T.Vector3((j%this.size-(this.size-1)/2)*step,((this.size-1)/2-Math.floor(j/this.size))*step,0)});
    }
    this.modules.count=this.count;this.modules.instanceColor!.needsUpdate=true;
    this.makeProps();this.writeInstances();this.run();
  }
  private mesh(g:T.BufferGeometry,m:T.Material,x=0,y=0,z=0){const o=new T.Mesh(g,m);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;this.props.add(o);return o;}
  private makeProps(){
    this.props.traverse(o=>{if(o instanceof T.Mesh){o.geometry.dispose();if(o.userData.ownedTexture instanceof T.Texture)o.userData.ownedTexture.dispose();const m=o.material;if(Array.isArray(m))m.forEach(v=>v.dispose());else m.dispose();}});this.props.clear();
    const glazeCanvas=document.createElement('canvas');glazeCanvas.width=128;glazeCanvas.height=128;
    const ctx=glazeCanvas.getContext('2d')!;const image=ctx.createImageData(128,128);
    for(let i=0;i<128*128;i++){const v=180+rand(i+83)*45;image.data.set([v,v,v,255],i*4);}ctx.putImageData(image,0,0);
    const glaze=new T.CanvasTexture(glazeCanvas);glaze.wrapS=glaze.wrapT=T.RepeatWrapping;glaze.repeat.set(3,2);
    const ceramic=new T.MeshPhysicalMaterial({color:'#eee4ce',roughness:.3,clearcoat:.65,clearcoatRoughness:.24,bumpMap:glaze,bumpScale:.008,roughnessMap:glaze});
    // Continuous outside, rounded lip and inside wall: the neck has real thickness.
    const profile=[[0,-2.1],[.48,-2.1],[.62,-2.03],[.78,-1.83],[.85,-1.48],[.81,-1.15],[.64,-.84],[.49,-.69],[.48,-.56],[.51,-.51],[.49,-.48],[.44,-.49],[.43,-.57],[.44,-.7],[.59,-.88],[.74,-1.18],[.77,-1.5],[.7,-1.81],[.53,-1.99],[0,-1.99]];
    const curve=new T.SplineCurve(profile.map(([x,y])=>new T.Vector2(x!,y!)));
    const vase=this.mesh(new T.LatheGeometry(curve.getPoints(120),96),ceramic);
    vase.userData.ownedTexture=glaze;
    const shadowCanvas=document.createElement('canvas');shadowCanvas.width=shadowCanvas.height=128;
    const shadowContext=shadowCanvas.getContext('2d')!;const gradient=shadowContext.createRadialGradient(64,64,10,64,64,64);
    gradient.addColorStop(0,'rgba(45,39,23,0.22)');gradient.addColorStop(.45,'rgba(45,39,23,0.09)');gradient.addColorStop(1,'rgba(45,39,23,0)');shadowContext.fillStyle=gradient;shadowContext.fillRect(0,0,128,128);
    const shadowTexture=new T.CanvasTexture(shadowCanvas);
    const contact=this.mesh(new T.PlaneGeometry(3,3),new T.MeshBasicMaterial({map:shadowTexture,transparent:true,depthWrite:false}),0,-2.12);
    contact.rotation.x=-Math.PI/2;contact.castShadow=false;contact.receiveShadow=false;contact.userData.ownedTexture=shadowTexture;
    const foot=this.mesh(new T.TorusGeometry(.48,.025,12,72),new T.MeshStandardMaterial({color:'#cfc1a6',roughness:.85}),0,-2.08);foot.rotation.x=Math.PI/2;
  }

  setQR(open:boolean){this.target=open?1:0;if(open){this.viewPosition.copy(this.camera.position);this.viewTarget.copy(this.controls.target);}this.controls.enabled=false;this.run();}
  reset(){if(this.target)return;this.camera.position.set(5,3.3,8);this.controls.target.set(0,-.1,0);this.controls.update();}
  private writeInstances(){
    const t=this.progress,s=t*t*(3-2*t),step=5.6/this.size;
    const bouquet=templates[this.state.template]!;
    for(const mesh of this.flowers)mesh.count=0;
    const qrQ=new T.Quaternion().setFromEuler(new T.Euler(Math.PI/2,0,0));
    const o=this.dummy;
    for(let i=0;i<bouquet.count;i++){
      const b=this.blooms[i]!,top=b.position.clone();
      if(this.state.wind&&!this.reduced.matches)top.x+=Math.sin(this.time*.65+i*1.7)*.035*(1-s);
      if(t<.96){
        const head=this.flowers[bouquet.heads[i%bouquet.heads.length]!]!;
        o.position.copy(top).lerp(b.target,s);
        o.quaternion.copy(b.rotation).slerp(qrQ,s);
        o.scale.setScalar(T.MathUtils.lerp(b.scale,step*1.2,s)*(1-T.MathUtils.smoothstep(t,.78,.96)));
        o.updateMatrix();head.setMatrixAt(head.count,o.matrix);
        head.setColorAt(head.count++,b.colour.clone().lerp(b.ink,s));
      }
    }
    // Only the QR tiles need one instance per dark module. Emerge from
    // the bouquet, then settle on the exact, unobstructed square grid.
    this.modules.visible=t>.24;
    if(this.modules.visible){
      const size=step*T.MathUtils.smoothstep(t,.24,.92);
      o.rotation.set(0,0,0);o.scale.setScalar(size);
      for(let i=0;i<this.count;i++){
        const b=this.blooms[i]!;
        o.position.copy(b.position).lerp(b.target,s);o.position.z-=.025;
        o.updateMatrix();this.modules.setMatrixAt(i,o.matrix);
      }
      this.modules.instanceMatrix.needsUpdate=true;
    }
    for(const mesh of this.flowers){
      mesh.visible=mesh.count>0;
      if(mesh.visible){
        mesh.instanceMatrix.needsUpdate=true;
        if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
      }
    }
    this.camera.zoom=1+.16*(1-s);this.camera.updateProjectionMatrix();
    this.props.scale.setScalar(Math.max(.0001,1-T.MathUtils.smoothstep(t,0,.65)));this.props.visible=t<.66;this.ground.visible=t<.85;
  }
  private run=()=>{if(!this.raf&&!this.closed&&!document.hidden)this.raf=requestAnimationFrame(this.draw);};
  private draw=(now:number)=>{
    this.raf=0;if(this.closed)return;const dt=Math.min(.04,(now-(this.last||now-16))/1000);this.last=now;this.time+=dt;
    const old=this.progress;this.progress=T.MathUtils.damp(this.progress,this.target,this.reduced.matches?1000:4.4,dt);
    if(Math.abs(this.progress-this.target)<.001)this.progress=this.target;
    if(this.progress!==old){const s=this.progress*this.progress*(3-2*this.progress);this.camera.position.copy(this.viewPosition).lerp(new T.Vector3(0,0,12),s);this.controls.target.copy(this.viewTarget).lerp(new T.Vector3(),s);this.camera.lookAt(this.controls.target);}
    let moving=false;if(this.progress===0){this.controls.enabled=true;moving=this.controls.update();}
    if(this.progress!==old||this.progress<1)this.writeInstances();
    this.renderer.render(this.scene,this.camera);
    if(this.progress!==old&&this.progress===this.target)this.settled();
    if(this.progress!==this.target||moving||(this.state.wind&&!this.reduced.matches&&this.progress<1))this.run();
  };
  pixels(){
    this.renderer.render(this.scene,this.camera);
    const canvas=document.createElement('canvas');canvas.width=this.renderer.domElement.width;canvas.height=this.renderer.domElement.height;
    const context=canvas.getContext('2d');if(!context)throw new Error('The preview could not be checked.');
    context.fillStyle='#ffffff';context.fillRect(0,0,canvas.width,canvas.height);context.drawImage(this.renderer.domElement,0,0);
    const image=context.getImageData(0,0,canvas.width,canvas.height);return {data:image.data,width:image.width,height:image.height};
  }
  dispose(){this.closed=true;cancelAnimationFrame(this.raf);this.abort.abort();this.observer.disconnect();this.controls.dispose();this.scene.traverse(o=>{if(o instanceof T.Mesh){if(o instanceof T.InstancedMesh)o.dispose();o.geometry.dispose();if(o.userData.ownedTexture instanceof T.Texture)o.userData.ownedTexture.dispose();const m=o.material;Array.isArray(m)?m.forEach(v=>v.dispose()):m.dispose();}});this.environment.dispose();this.renderer.dispose();this.renderer.domElement.remove();}
}
