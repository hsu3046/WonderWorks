// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {Box3,BufferGeometry, Float32BufferAttribute, Frustum, HalfFloatType, Matrix4, PerspectiveCamera, PlaneGeometry,
  Scene, WebGLRenderTarget, type WebGLRenderer} from 'three';
import {anchors,bank,centre,ground,halfWidth,noise,random,riverHeight} from './land';
import {Batch,V,offset,surface,type Uniforms} from './model';
import {air,fragment,plain} from './light';
import {Sprays} from './sprays';
import type {Pool} from './glade';

const powder=fragment+/* glsl */`
// Two narrow hollows in a soft rim. A walking hart sets alternate hooves to either
// side of a winding track. Its trail stops at the feet, before the untouched glade.
float prints(vec2 p){
  float along=p.y-33.;
  if(along<.4||along>13.)return 0.;
  float id=floor(along*1.88),d=(id+.5)/1.88;
  float a=windHash(vec2(id,71.));
  float x=-1.3-1.84*sin(d*.51)+.39*d-.21+(mod(id,2.)-.5)*.38;
  vec2 v=vec2(p.x-x-.14*(a-.5),along-d-.095*(a-.5));
  float yaw=atan(.39-.94*cos(d*.51))+.12*(a-.5);
  v=mat2(cos(yaw),sin(yaw),-sin(yaw),cos(yaw))*v;
  v.x=abs(v.x)-.036-.078*v.y;
  float r=length(v*vec2(24.,10.4));
  return (1.-smoothstep(.64,1.2,r))-.32*exp(-42.*sq(r-1.36));
}
void main(){
  if(uCasting){gl_FragColor=vec4(0.);return;}
  vec2 uv=vP.xz*.34;
  vec3 bump=texture2D(tStoneN,uv).xzy*2.-1.;
  vec3 small=texture2D(tBarkN,uv*1.8).xzy*2.-1.;
  vec3 n=normalize(vN+bump*.105+small*.069);
  float sun=moonlight(vP+n*.12);
  float occlusion=vTint.y;
  vec3 c=snowLight(vP,n,sun,1.)*occlusion;
  float glitter=windHash(floor(vP.xz*35.));
  c+=silver*(smoothstep(.965,1.,glitter)*.27*sun*(1.-smoothstep(22.,52.,length(vP-cameraPosition))));
  float gap=windNoise(uv*.76);
  c*=.91+.14*gap;
  float bank=smoothstep(-.09,.7,vP.y+small.x*.095);
  c=mix(c*vec3(.22,.38,.49),c,bank);
  c+=gold*exp(-.00088*dot(vP.xz,vP.xz))*.092*occlusion;
  c+=mix(gold,ice,step(.0,vTint.z))*(1.-exp(-abs(vTint.z)))*(.091+.054*gap);
  if(abs(vP.x)<8.)c*=1.-.54*prints(vP.xz+small.xz*.014);
  gl_FragColor=vec4(fog(c,vP),1.);
}`;
const granite=fragment+/* glsl */`
void main(){
  if(uCasting){gl_FragColor=vec4(0.);return;}
  vec3 normal=normalize(vN), w=pow(abs(normal),vec3(4.));
  w/=max(.001,dot(w,vec3(1.)));
  vec3 p=vP*.33;
  vec3 detail=texture2D(tStone,p.zy).rgb*w.x+texture2D(tStone,p.xz).rgb*w.y+texture2D(tStone,p.xy).rgb*w.z;
  vec3 bump=texture2D(tStoneN,p.zy).zyx*w.x+texture2D(tStoneN,p.xz).xzy*w.y+texture2D(tStoneN,p.xy).xyz*w.z;
  vec3 n=normalize(normal+(bump*2.-1.)*.61);
  float dust=windNoise(p.xz*6.+p.y);
  float sun=moonlight(vP+normal*.09);
  vec3 base=detail*(.56+.44*vTint.x)*mix(vec3(.62,.83,.74),vec3(.85,.86,.92),dust);
  vec3 c=base*(vec3(.047,.088,.157)+silver*(.087+.68*max(0.,dot(n,uMoon)))*sun);
  c+=base*gold*(resin(vP)+.54*pulse(vP));
  float snow=smoothstep(.39,.69,normal.y*.75+n.y*.25+.29*dust);
  c=mix(c,snowLight(vP,n,sun,.83),snow*vTint.y);
  gl_FragColor=vec4(fog(c,vP),1.);
}`;
function coordinate(low:number,high:number,near:number,far:number) {
  const out:number[]=[];
  for(let v=low;v<high;){
    out.push(v);
    v+=.44+Math.min(8,.053*Math.max(near-v,0,v-far));
  }
  return out;
}
export function valley(scene:Scene,uniforms:Uniforms,pools:Pool[]) {
  const stone=new Batch(),sprigs=new Sprays();
  const rnd=random(2746);
  const shade:{x:number;z:number;r:number}[]=[...anchors.map(({x,z})=>({x,z,r:x===0?24:8}))];
  for(const [x,z,size] of [[8.17,165.85,.92],[-1.3,33,1.22]]) {
    shade.push({x,z,r:.87*size});
    for(const side of [-1,1])shade.push({x:x+side*.54*size,z:z-side*.31*size,r:.36*size});
  }
  for(let k=0;k<740;k++){
    const near=k<330,side=k%2===0?-1:1, z=rnd(33,210);
    const x=near?centre(z)+side*(halfWidth(z)+rnd(-1.6,4.5)):rnd(-93,93);
    const w=(near?.19:1.25)+(near?1.4:5.5)*rnd()**3;
    const h=w*rnd(.42,1.16), y=ground(x,z)-h*.35;
    const v=rnd(0,64), d=w*rnd(.64,1.72), tint=rnd();
    // Preserve a clear flight corridor at the spring. Sample all dimensions before culling,
    // otherwise removing one stone changes the positions of every later one.
    if(z>43&&z<59&&Math.abs(x)-w<3.7&&y+h>2.2) continue;
    stone.ellipsoid(new V(x,y,z),new V(w,h,d),[tint,1,1],w>1?12:7,w>1?9:5,n=>
      1+.16*noise(n.x*2+v,n.z*2+n.y)+.21*Math.sin(n.y*3.8+v)*Math.sin(n.x*3.1+v));
    if(w>1)shade.push({x,z,r:w*1.42});
  }
  for(let i=0;i<900;i++){
    const z=rnd(40,202),x=(i%2===0?-1:1)*rnd(1,48);
    if(bank(x,z)<.3) continue;
    const h=rnd(.23,1.18);
    const foot=new V(x,ground(x,z)-.16*h,z);
    for(let j=0;j<3;j++)sprigs.upright(foot,h,h*1.5,i+j*1.047,4+i%2,.81,.09);
    if(i%5===0)for(let j=0;j<2;j++)sprigs.upright(offset(foot,j,.24),h*1.18,h,i+j*1.55,6,.66);
  }
  const xs=coordinate(-510,510,-38,38), zs=coordinate(-516,413,3,208);
  const geometry=new BufferGeometry(), positions:number[]=[], index:number[]=[], tint:number[]=[];
  // Contact shadows are accumulated once on the heightfield, including under exposed roots.
  const ao=new Float32Array(xs.length*zs.length).fill(1);
  // Bake the small two-colour pools of reflected light using the same positions as
  // the fruit bodies. No separate light source or overdraw per mushroom.
  const bounce=new Float32Array(ao.length);
  for(const {x,z,radius,tint} of pools)for(let j=0;j<zs.length;j++){
    const v=(zs[j]-z)/radius;
    if(Math.abs(v)>2.25)continue;
    for(let i=0;i<xs.length;i++){
      const q=v*v+((xs[i]-x)/radius)**2;
      if(q<5)bounce[i+xs.length*j]+=Math.exp(-q)*tint;
    }
  }
  for(const {x,z,r} of shade)for(let j=0;j<zs.length;j++){
    const f=(zs[j]-z)/r;
    if(Math.abs(f)>2)continue;
    for(let i=0;i<xs.length;i++){
      const d=f*f+((xs[i]-x)/r)**2;
      if(d<4)ao[i+xs.length*j]*=1-.80*Math.exp(-d);
    }
  }
  for(let j=0;j<zs.length;j++)for(let i=0;i<xs.length;i++){
    const k=i+j*xs.length,x=xs[i],z=zs[j];
    positions.push(x,ground(x,z),z);
    tint.push(bank(x,z),ao[k],bounce[k]);
    if(i&&j)index.push(k-xs.length-1,k-1,k,k-xs.length-1,k,k-xs.length);
  }
  geometry.setAttribute('position',new Float32BufferAttribute(positions,3));
  geometry.setAttribute('tint',new Float32BufferAttribute(tint,3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  const floor=surface(scene,'Glacial basin · snowdrifts',geometry,uniforms,plain,powder);
  surface(scene,'Snow-capped erratics',stone.geometry(true),uniforms,plain,granite);
  sprigs.build(scene,uniforms,'Heather and bent sedges',1,2);
  return floor;
}

const surfaceWater=air+/* glsl */`
uniform sampler2D tReflection;
varying vec3 vP;
void main(){
  vec2 st=gl_FragCoord.xy/uPixels;
  float dist=length(cameraPosition-vP);
  vec2 p=vP.xz;
  float gust=gustAt(p);
  float ripples=windNoise(p*vec2(1.6,7.4)-vec2(uTime*.12,uTime*.77))
    +.49*windNoise(p*vec2(3.3,18.3)+vec2(-uTime*.18,uTime*1.24));
  float r=(ripples-.74)*(.45+.55*gust);
  vec2 uv=vec2(st.x,1.-st.y)+vec2(.0018*r,.031*r)*(1.-smoothstep(50.,198.,dist));
  vec3 reflection=texture2D(tReflection,uv).rgb;
  vec3 v=normalize(cameraPosition-vP);
  float fresnel=.13+.8*pow(1.-clamp(v.y,0.,1.),3.1);
  vec3 c=mix(vec3(.004,.022,.039)+.012*r,reflection*vec3(.81,.95,1.),fresnel);
  float frost=smoothstep(.72,.93,windNoise(p*.4)*.72+.28*windNoise(p*3.5));
  c+=vec3(.13,.22,.27)*frost;
  c+=gold*(.023+.019*r)*exp(-.007*p.x*p.x);
  gl_FragColor=vec4(fog(c,vP),1.);
}`;

// The reflection follows the lens. A second, lower-resolution draw skips the opaque bed
// and the snow in front of the camera. The ripple field stays live between captures.
export function creek(scene:Scene,uniforms:Uniforms,floor:ReturnType<typeof valley>) {
  const mirror=new WebGLRenderTarget(640,410,{type:HalfFloatType});
  const mat={...uniforms,tReflection:{value:mirror.texture}};
  const water=surface(scene,'Stream under the ice',new PlaneGeometry(53,204).rotateX(-Math.PI/2).translate(0,riverHeight,136),mat,
    `varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,surfaceWater);
  const lens=new PerspectiveCamera();
  const frustum=new Frustum(),matrix=new Matrix4();
  const bounds=new Box3(new V(-22,riverHeight-.03,34),new V(22,riverHeight+.03,238));
  let last=-10;
  return {
    update(renderer:WebGLRenderer,camera:PerspectiveCamera,time:number,force=false){
      const height=camera.position.y;
      frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
      water.visible=frustum.intersectsBox(bounds);
      if(!water.visible){last=-10;return}
      const step=height>45?.5:.11;
      if(!force && time>=last&&time-last<step) return;
      lens.copy(camera,false);
      lens.position.y=-height;
      lens.rotation.order='YXZ';
      lens.rotation.x=-camera.rotation.x;
      const old=renderer.getRenderTarget();
      floor.visible=water.visible=false;
      lens.layers.disable(1);
      try{
        renderer.setRenderTarget(mirror);
        renderer.render(scene,lens);
        last=time;
      } finally {
        floor.visible=water.visible=true;
        renderer.setRenderTarget(old);
      }
    },
    dispose:()=>mirror.dispose(),
  };
}
