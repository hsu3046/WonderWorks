// SPDX-License-Identifier: GPL-3.0-only
import * as THREE from 'three';

// Bake the light strips once. The chrome, clear coat and glass read the same
// filtered environment as the sculpture turns, without live reflection probes.
function studioReflection(renderer:THREE.WebGLRenderer){
 const room=new THREE.Scene();
 const shell=new THREE.BoxGeometry(2,2,2);
 const light=new THREE.ShaderMaterial({
  side:THREE.BackSide,
  vertexShader:`
   varying vec3 ray;
   void main(){
    ray=position;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }`,
  fragmentShader:`
   varying vec3 ray;
   // Project each strip onto a plane facing the studio centre.
   float strip(vec3 d, vec3 normal, vec2 size, float feather){
    vec3 n=normalize(normal);
    vec3 u=normalize(cross(vec3(0,1,0),n));
    vec3 v=cross(n,u);
    float depth=dot(n,d);
    vec2 p=abs(vec2(dot(d,u),dot(d,v)))/max(depth,.001);
    vec2 edge=1.-smoothstep(size*(1.-feather),size*(1.+feather),p);
    return step(.001,depth)*edge.x*edge.y;
   }
   void main(){
    vec3 d=normalize(ray);
    float horizon=d.y+.09*d.x;
    vec3 c=mix(vec3(.015,.019,.033),vec3(.39,.48,.69),smoothstep(.02,.96,horizon));
    c+=vec3(.24,.17,.12)*smoothstep(.05,.84,-horizon);
    c+=vec3(.53,.64,.78)*exp(-abs(horizon+.22)*11.);
    c+=vec3(5.4,6.2,7.)*strip(d,vec3(-.48,1.,.32),vec2(1.34,.38),.32);
    c+=vec3(2.3,3.8,7.)*strip(d,vec3(.88,.14,-.65),vec2(.15,1.5),.36);
    c+=vec3(6.,6.8,7.)*strip(d,vec3(.96,.26,-.17),vec2(.046,1.15),.28);
    c+=vec3(4.2,1.96,.64)*strip(d,vec3(-1.,.06,.1),vec2(.12,1.32),.48);
    c+=vec3(4.,3.8,3.6)*strip(d,vec3(-.68,.22,.95),vec2(.22,.72),.33);
    c+=vec3(2.1,1.23,3.2)*strip(d,vec3(-.26,-.28,-1.),vec2(1.22,.07),.34);
    c+=vec3(3.,3.8,4.1)*strip(d,vec3(.24,-.54,.9),vec2(.85,.085),.42);
    gl_FragColor=vec4(c,1.);
   }`,
 });
 room.add(new THREE.Mesh(shell,light));
 const pmrem=new THREE.PMREMGenerator(renderer);
 try{return pmrem.fromScene(room);}
 finally{shell.dispose();light.dispose();pmrem.dispose();}
}

// A perfectly smooth sphere reflects the same image at every orientation.
// Bake shallow curved flutes into the normals, leaving the silhouette and
// collision radius untouched. Object-space coordinates keep the UV seam smooth.
function flutedSphere(radius:number,segments:number,strength:number){
 const geometry=new THREE.SphereGeometry(radius,segments,segments*2/3);
 const normals=geometry.getAttribute('normal');
 const n=new THREE.Vector3();
 const tangent=new THREE.Vector3();
 for(let i=0;i<normals.count;i++){
  n.fromBufferAttribute(normals,i);
  const phase=3*n.x+2*n.z;
  const band=n.y+.14*Math.sin(phase);
  const slope=.14*Math.cos(phase);
  tangent.set(3*slope,1,2*slope);
  tangent.addScaledVector(n,-tangent.dot(n));
  const relief=Math.sin(9*band)+.45*Math.sin(17*band+.6);
  n.addScaledVector(tangent,strength*relief).normalize();
  normals.setXYZ(i,n.x,n.y,n.z);
 }
 return geometry;
}

export function createSculpture(canvas:HTMLCanvasElement){
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 let renderer:THREE.WebGLRenderer;
 try{renderer=new THREE.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'});}catch{canvas.hidden=true;document.querySelector<HTMLImageElement>('.stage-fallback')!.hidden=false;return {setActive:(_active:boolean)=>{},dispose:()=>{}};}
 renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.3;
 const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(36,1,.1,50);camera.position.set(0,.1,8.6);
 const env=studioReflection(renderer);scene.environment=env.texture;
 const key=new THREE.DirectionalLight('#ffb890',5);key.position.set(-3,5,5);scene.add(key);
 const fill=new THREE.DirectionalLight('#7caeff',4);fill.position.set(4,1,-2);scene.add(fill);
 const group=new THREE.Group();scene.add(group);
 const chrome=new THREE.MeshPhysicalMaterial({color:'#f1f3ff',metalness:1,roughness:.085,clearcoat:.62,clearcoatRoughness:.09,iridescence:.38,iridescenceIOR:1.35,iridescenceThicknessRange:[120,420]});
 const coral=new THREE.MeshPhysicalMaterial({color:'#ff763d',metalness:.72,roughness:.13,clearcoat:1,clearcoatRoughness:.085,transmission:.12,thickness:.5,ior:1.45});
 const glass=new THREE.MeshPhysicalMaterial({color:'#c4e6fa',metalness:.04,roughness:.05,transmission:.94,thickness:1.4,ior:1.33,iridescence:1,iridescenceThicknessRange:[180,600],clearcoat:1});
 // Keep the knot and its satellites in a common frame. Each small part
 // has clearance for its entire swept volume, independent of the user's pose.
 const assembly=new THREE.Group();
 group.add(assembly);
 const knot=new THREE.Mesh(new THREE.TorusKnotGeometry(1.08,.245,252,44,2,3),chrome);
 knot.rotation.set(-.4,1.3,.1);
 const sphere=new THREE.Mesh(flutedSphere(.65,96,.065),glass);
 sphere.position.set(.99,.96,.62);
 const orange=new THREE.Mesh(new THREE.TorusGeometry(.47,.17,36,112),coral);
 orange.position.set(-1.31,-.83,.65);
 orange.rotation.set(.7,.7,-.5);
 const satellite=new THREE.Mesh(flutedSphere(.21,60,.085),chrome);
 satellite.position.set(1.7,-.7,.2);
 assembly.add(knot,sphere,orange,satellite);
 const glassAxis=new THREE.Vector3(.45,1,-.36).normalize();
 const metalAxis=new THREE.Vector3(-.6,.68,.5).normalize();
 // Both orbit lines sit outside the assembly, on separate spherical shells.
 const orbitMaterial=new THREE.MeshBasicMaterial({color:'#919bad',transparent:true,opacity:.25});
 // Rotate a pivot in the torus's local XY plane so each planet stays
 // centered on its line, even while the entire sculpture is being dragged.
 function addOrbit(radius:number,tube:number,tilt:THREE.Euler,size:number,material:THREE.Material,phase:number){
  const ring=new THREE.Mesh(new THREE.TorusGeometry(radius,tube,6,180),orbitMaterial);
  ring.rotation.copy(tilt);
  const pivot=new THREE.Group();
  const planet=new THREE.Mesh(new THREE.SphereGeometry(size,20,14),material);
  planet.position.x=radius;
  pivot.rotation.z=phase;
  pivot.add(planet);
  ring.add(pivot);
  group.add(ring);
  return pivot;
 }
 const outer=addOrbit(2.44,.006,new THREE.Euler(.95,.24,-.3),.037,coral,2.95);
 const inner=addOrbit(2.36,.005,new THREE.Euler(-.6,.5,.9),.029,chrome,-.4);
 const points=new Float32Array(64*3);for(let i=0;i<64;i++){const a=i*2.399;const r=2.2+(Math.sin(i*91.3)*.5+.5)*.9;points[i*3]=Math.cos(a)*r;points[i*3+1]=Math.sin(a)*r*.8;points[i*3+2]=Math.sin(i*1.7)*1.5;}
 const dustGeometry=new THREE.BufferGeometry();dustGeometry.setAttribute('position',new THREE.BufferAttribute(points,3));const dust=new THREE.Points(dustGeometry,new THREE.PointsMaterial({color:'#d7dcef',size:.012,transparent:true,opacity:.5}));group.add(dust);
 let active=true,visible=true,raf=0,last=0,time=0;
 const draw=(now:number)=>{
  raf=0;
  if(!active||!visible||document.hidden)return;
  const dt=last?Math.min((now-last)/1000,.05):0;
  last=now;
  if(!reduced.matches){
   controls.advance(dt);
   time+=dt;
   assembly.rotation.y=time*.095;
   assembly.rotation.z=Math.sin(time*.18)*.18;
   sphere.position.y=.96+Math.sin(time*.65)*.035;
   sphere.quaternion.setFromAxisAngle(glassAxis,time*Math.PI/8);
   satellite.quaternion.setFromAxisAngle(metalAxis,-time*Math.PI/5);
   orange.rotation.y=.7+time*.2;
   outer.rotation.z+=dt*Math.PI/11;
   inner.rotation.z-=dt*Math.PI/7;
   group.position.y=Math.sin(time*.38)*.05;
   dust.rotation.z=time*.01;
   scene.environmentRotation.y=.24*Math.sin(time*.34);
  }
  renderer.render(scene,camera);
  if(!reduced.matches)raf=requestAnimationFrame(draw);
 };
 const wake=()=>{if(!raf&&active&&visible&&!document.hidden){last=0;raf=requestAnimationFrame(draw);}};
 const controls=bindRotation(canvas,group,wake,reduced);
 const pause=()=>{
  controls.cancel();
  cancelAnimationFrame(raf);
  raf=last=0;
 };
 const setActive=(value:boolean)=>{active=value;if(value)wake();else pause();};
 const resize=()=>{
  controls.cancel();
  const {width,height}=canvas.getBoundingClientRect();
  if(!width||!height)return;
  const ratio=Math.min(devicePixelRatio,1.5);
  if(canvas.width!==Math.floor(width*ratio)||canvas.height!==Math.floor(height*ratio)||ratio!==renderer.getPixelRatio())renderer.setDrawingBufferSize(width,height,ratio);
  camera.aspect=width/height;camera.updateProjectionMatrix();group.scale.setScalar(Math.min(1,camera.aspect));wake();
 };
 const observer=new ResizeObserver(resize);
 observer.observe(canvas);
 const visibility=new IntersectionObserver(([entry])=>{
  visible=entry.isIntersecting;
  if(visible)wake();else pause();
 });
 visibility.observe(canvas);
 const onVisibility=()=>{if(document.hidden)pause();else wake();};
 document.addEventListener('visibilitychange',onVisibility);
 reduced.addEventListener('change',wake);
 resize();
 return {setActive,dispose(){
  pause();
  observer.disconnect();
  visibility.disconnect();
  controls.dispose();
  document.removeEventListener('visibilitychange',onVisibility);
  reduced.removeEventListener('change',wake);
  scene.traverse(o=>{if(o instanceof THREE.Mesh||o instanceof THREE.Points){o.geometry.dispose();const materials=Array.isArray(o.material)?o.material:[o.material];materials.forEach(m=>m.dispose());}});
  env.dispose();
  renderer.dispose();
 }};
}

// The camera faces down -Z. Pre-multiply in screen space so each new drag
// follows the pointer even after turning the sculpture upside down.
function bindRotation(canvas:HTMLCanvasElement,group:THREE.Group,wake:()=>void,reduced:MediaQueryList){
 const axis=new THREE.Vector3(),delta=new THREE.Quaternion();
 // Screen-space angular velocity in radians per second.
 const velocity=new THREE.Vector2(),sample=new THREE.Vector2();
 const controller=new AbortController();
 const {signal}=controller;
 let drag:{id:number;x:number;y:number;scale:number;pending:boolean;lastMove:number}|undefined;
 function rotate(dx:number,dy:number,scale:number){
  const distance=Math.hypot(dx,dy);
  if(!distance)return;
  axis.set(dy,dx,0).normalize();
  group.quaternion.premultiply(delta.setFromAxisAngle(axis,distance*scale)).normalize();
 }
 function advance(dt:number){
  if(drag||!velocity.lengthSq()||dt<=0)return;
  // Integrate exponential drag over the frame, independent of refresh rate.
  const damping=1.05;
  const decay=Math.exp(-damping*dt);
  rotate(velocity.x,velocity.y,(1-decay)/damping);
  velocity.multiplyScalar(decay);
  if(velocity.length()<.16)velocity.set(0,0);
 }
 function release(){
  if(!drag)return;
  const {id}=drag;
  drag=undefined;
  canvas.classList.remove('dragging');
  if(canvas.hasPointerCapture(id))canvas.releasePointerCapture(id);
 }
 function cancel(){
  velocity.set(0,0);
  release();
 }
 function finish(event:PointerEvent){
  if(!drag||event.pointerId!==drag.id)return;
  // A quick flick can end between move events. Include the actual endpoint
  // before measuring the throw, even if there was no intervening pointermove.
  if(event.type==='pointerup')move(event);
  if(!drag||drag.pending||reduced.matches){cancel();return;}
  // Lifting a finger or releasing a mouse often trails the actual swipe.
  // Keep the throw through that gap, then brake if the user holds the object.
  const idle=event.timeStamp-drag.lastMove;
  velocity.clampLength(0,10).multiplyScalar(1-THREE.MathUtils.smoothstep(idle,180,450));
  if(velocity.length()<.35)velocity.set(0,0);
  release();
 }
 reduced.addEventListener('change',cancel,{signal});
 window.addEventListener('pointerdown',event=>{
  if(event.pointerType==='touch'&&!event.isPrimary)cancel();
 },{capture:true,signal});
 canvas.addEventListener('pointerdown',event=>{
  if(!event.isPrimary||event.button!==0)return;
  if(drag&&drag.id!==event.pointerId)return;
  const diameter=Math.max(260,Math.min(canvas.clientWidth,canvas.clientHeight)*.8);
  velocity.set(0,0);
  drag={id:event.pointerId,x:event.clientX,y:event.clientY,scale:Math.PI/diameter,pending:event.pointerType==='touch',lastMove:event.timeStamp};
  canvas.setPointerCapture(event.pointerId);
  if(!drag.pending)canvas.classList.add('dragging');
 },{signal});
 function move(event:PointerEvent){
  if(!drag||drag.id!==event.pointerId)return;
  const dx=event.clientX-drag.x,dy=event.clientY-drag.y;
  if(!dx&&!dy)return;
  // Let vertical swipes scroll the gallery. A horizontal start unlocks both axes.
  if(drag.pending){
   if(Math.hypot(dx,dy)<6)return;
   if(Math.abs(dx)<=Math.abs(dy)*1.15){cancel();return;}
   drag.pending=false;
   canvas.classList.add('dragging');
  }
  // Limit speed only at release. Clipping each sample makes a small return
  // movement at the end of a fast swipe erase the entire forward impulse.
  const ms=Math.max(1,event.timeStamp-drag.lastMove);
  sample.set(dx,dy).multiplyScalar(drag.scale*1000/ms);
  if(ms>=450)velocity.set(0,0);
  const easing=sample.lengthSq()<velocity.lengthSq()&&sample.dot(velocity)>=0;
  velocity.lerp(sample,1-Math.exp(-ms/(easing?200:65)));
  drag.lastMove=event.timeStamp;
  rotate(dx,dy,drag.scale);
  wake();
  drag.x=event.clientX;
  drag.y=event.clientY;
 }
 // Only the canvas may start a drag. Keep tracking its mouse across the
 // window if native capture is lost before the button is released.
 window.addEventListener('pointermove',event=>{
  if(!drag||drag.id!==event.pointerId)return;
  // A release outside the window can leave only a hover on re-entry.
  if(event.pointerType==='mouse'&&!(event.buttons&1))finish(event);
  else move(event);
 },{capture:true,signal});
 window.addEventListener('pointerup',finish,{capture:true,signal});
 window.addEventListener('pointercancel',event=>{
  if(event.pointerId===drag?.id)cancel();
 },{capture:true,signal});
 canvas.addEventListener('lostpointercapture',event=>{
  if(event.pointerId===drag?.id&&event.pointerType!=='mouse')cancel();
 },{signal});
 window.addEventListener('blur',cancel,{signal});
 canvas.addEventListener('keydown',event=>{
  if(event.ctrlKey||event.altKey||event.metaKey)return;
  const step=Math.PI/12;
  switch(event.key){
   case 'ArrowLeft':rotate(-1,0,step);break;
   case 'ArrowRight':rotate(1,0,step);break;
   case 'ArrowUp':rotate(0,-1,step);break;
   case 'ArrowDown':rotate(0,1,step);break;
   case 'Home':group.quaternion.identity();break;
   default:return;
  }
  cancel();
  wake();
  event.preventDefault();
 },{signal});
 return {advance,cancel,dispose:()=>controller.abort()};
}
