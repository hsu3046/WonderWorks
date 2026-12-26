// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {sole} from './imprint';
import {pieces,terrain} from "./detail";
import {Box3,BufferGeometry, Float32BufferAttribute, Frustum, HalfFloatType, Matrix4, PerspectiveCamera, PlaneGeometry,
  Scene, Vector2, WebGLRenderTarget, type WebGLRenderer} from 'three';
import {anchors,deerSites,bank,centre,ground,halfWidth,noise,random,riverHeight,verge,trailX} from './land';
import {Batch,V,offset,surface,type Uniforms} from './model';
import {air,fragment,plain} from './light';
import {tracks,shelters,wildlifeSpace} from './habitat';
import {veil} from './nursery';
import {Sprays} from './sprays';
import type {Pool} from './glade';

const powder=fragment+sole+/* glsl */`
uniform vec4 uTracks[5],uHoof[8];
// At eye height, single shadow texels on the snow can cover a palm. Reconstruct a
// continuous tent over the comparisons, preserving the larger moonlit clearings.
float sifted(vec3 p){
  if(distance(p,cameraPosition)>61.)return moonlight(p);
  vec3 q=(uLight*vec4(p,1.)).xyz*.5+.5;
  vec2 size=vec2(textureSize(uShadow,0)),uv=q.xy*size-.5;
  float sum=0.;
  for(int y=-1;y<=2;y++)for(int x=-1;x<=2;x++){
    vec2 tap=floor(uv)+vec2(float(x),float(y));
    vec2 weight=2.-abs(uv-tap);
    float blocker=texture2D(uShadow,(tap+.5)/size).r;
    sum+=weight.x*weight.y*smoothstep(q.z-.00118,q.z-.00038,blocker);
  }
  return mix(.185+.815*sum/16.,1.,smoothstep(.455,.499,max(abs(q.x-.5),abs(q.y-.5))));
}
// Two narrow hollows in a soft rim. A walking hart sets alternate hooves to either
// side of a winding track. Its trail stops at the feet, before the untouched glade.
// One fox padded across the bend. Vary the line, gait and heel rotation together.
float paw(vec2 p){
  if(p.y<215.46||p.y>226.2)return 0.;
  float t=(p.y-215.31)*2.63,id=floor(t),z=(id+.5)/2.63;
  float salt=windHash(vec2(.9,id));
  float x=21.37+.42*z+1.48*sin(z*.245)+.121*(mod(id,2.)-.5)+.094*(salt-.5);
  vec2 q=vec2(p.x-x-.053*(salt-.5),(fract(t)-.5)*.38-.155*(salt-.5));
  float angle=atan(.42+.36*cos(.245*z))+.19*(salt-.5);
  q=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*q;
  q*=12.3+3.71*salt;
  float heel=length((q-vec2(.0,.23))*vec2(1.62,2.07));
  vec2 toes=vec2(abs(q.x),q.y);
  float pad=min(length((toes-vec2(.171,-.446))*vec2(5.4,3.85)),length((toes-vec2(.501,-.247))*vec2(5.8,4.15)));
  float border=length(q*vec2(1.24,.99));
  return .48*(1.-smoothstep(.74,1.26,min(heel,pad)))+.16*(1.-smoothstep(.69,1.1,border))-.18*exp(-44.*sq(border-1.13));
}
float prints(vec2 p){
  float along=p.y-${deerSites[1][1].toFixed(2)};
  if(along<.4||along>13.)return 0.;
  float id=floor(along*1.88),d=(id+.5)/1.88;
  float a=windHash(vec2(id,71.));
  float x=${deerSites[1][0].toFixed(3)}-1.84*sin(d*.51)+.39*d-.21+(mod(id,2.)-.5)*.38;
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
  vec4 boot=winterBoot(vP.xz+.0026*small.xz,length(vP-cameraPosition),length(fwidth(vP.xz)));
  n=normalize(n+vec3(boot.x,0.,boot.y)*.674);
  float sun=sifted(vP+n*.11);
  float occlusion=vTint.y;
  vec3 c=snowLight(vP,n,sun,1.)*occlusion;
  vec2 granule=vP.xz*73.;
  float glitter=windHash(floor(granule));
  glitter*=.69+.31*exp(-24.*dot(fract(granule)-.5,fract(granule)-.5));
  c+=silver*(smoothstep(.965,1.,glitter)*.27*sun*(1.-smoothstep(22.,52.,length(vP-cameraPosition))));
  float gap=windNoise(uv*.76);
  c*=.91+.14*gap;
  // The hard crust is slightly bluer than the fleece on the lip of the path.
  float walk=abs(vTint.x+.49*(windNoise(vP.xz*1.6)-.5)+.14*small.x);
  float path=1.-smoothstep(.52,.97+.3*gap,walk);
  c*=mix(vec3(1.),vec3(.72,.82,.924),path*(.36+.64*windNoise(uv*4.6)));
  c+=exp(-sq((walk-1.08-.23*gap)*3.))*vec3(.005,.009,.014)*occlusion*gap;
  float bank=smoothstep(-.09,.7,vP.y+small.x*.095);
  c=mix(c*vec3(.22,.38,.49),c,bank);
  c+=gold*exp(-.00088*dot(vP.xz,vP.xz))*.092*occlusion;
  c+=mix(gold,ice,step(.0,vTint.z))*(1.-exp(-abs(vTint.z)))*(.091+.054*gap);
  c*=1.-paw(vP.xz+small.xz*.006);
  c*=1.-boot.z*vec3(.74,.66,.56)+boot.w*(.14+.18*gap);
  c+=silver*boot.w*(.004+.016*sun)*occlusion*(.4+.7*max(0.,dot(n,uMoon)));
  c*=1.+.21*boot.z*dot(boot.xy,vec2(.75,-.36));
  if(abs(vP.x)<8.)c*=1.-.54*prints(vP.xz+small.xz*.014);
  if(abs(vP.z-${deerSites[1][1].toFixed(2)})<2.4||abs(vP.z-${deerSites[0][1].toFixed(2)})<2.65){
    for(int i=0;i<8;i++){
      vec4 foot=uHoof[i];
      vec2 d=(vP.xz-foot.xy)/foot.z;
      c*=1.-foot.w*exp(-dot(d,d));
    }
  }
  // Fine contact ellipses survive close, low-angle views where the terrain grid is too coarse.
  if(abs(vTint.x)<5.){
    for(int i=0;i<5;i++){
      vec4 mark=uTracks[i];
      if(abs(vP.z-mark.y)>1.2)continue;
      vec2 q=(vP.xz-mark.xy)/mark.z;
      c*=1.-mark.w*(.48*exp(-16.*dot(q,q))+.34*exp(-3.1*dot(q,q)));
    }
    ${tracks.filter(a=>a.name==='fox').map(({p,size,yaw,name})=>{
      const f=(n:number)=>n.toFixed(5);
      const sin=f(Math.sin(yaw)),cos=f(Math.cos(yaw));
      return `{
        vec2 q=mat2(${cos},${sin},${f(-Math.sin(yaw))},${cos})*(vP.xz-vec2(${f(p.x)},${f(p.z)}))/${f(size)};
        vec2 d=q*vec2(2.91,2.64);
        c*=1.-.71*exp(-dot(d,d));
        ${name==='fox'?'q+=vec2(.36,-.21);c*=1.-.58*exp(-23.*dot(q,q));':''}
      }`;
    }).join('\n')}
  }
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
  const stone=new Batch(true),sprigs=new Sprays();
  const rnd=random(2746);
  const shade:{x:number;z:number;r:number}[]=[...anchors.map(({x,z})=>({x,z,r:x===0?24:8}))];
  for(const [x,z,,r] of veil)shade.push({x,z,r:r*1.92});
  for(const {trunk:{x,z}} of shelters)shade.push({x,z,r:1.18});
  for(const {p:{x,z},size,name} of tracks)if(name==='fox')shade.push({x,z,r:size*.58});
  for(const [x,z,,size] of deerSites) {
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
    if(wildlifeSpace(x,z,w*1.51))continue;
    if([z-d,z-.5*d,z,z+.5*d,z+d].some(at=>verge(x,at)<1.68+1.34*w))continue;
    stone.ellipsoid(new V(x,y,z),new V(w,h,d),[tint,1,1],w>1?12:7,w>1?9:5,n=>
      1+.16*noise(n.x*2+v,n.z*2+n.y)+.21*Math.sin(n.y*3.8+v)*Math.sin(n.x*3.1+v));
    if(w>1)shade.push({x,z,r:w*1.42});
  }
  for(let i=0;i<900;i++){
    const z=rnd(40,202),x=(i%2===0?-1:1)*rnd(1,48);
    if(bank(x,z)<.3) continue;
    const h=rnd(.23,1.18);
    if(verge(x,z)<1.1+h*.65||wildlifeSpace(x,z,h*.54))continue;
    const foot=new V(x,ground(x,z)-.16*h,z);
    for(let j=0;j<3;j++)sprigs.upright(foot,h,h*1.5,i+j*1.047,4+i%2,.81,.09);
    if(i%5===0)for(let j=0;j<2;j++)sprigs.upright(offset(foot,j,.24),h*1.18,h,i+j*1.55,6,.66);
  }
  const grass=random(823);
  for(let k=0;k<580;k++){
    const z=grass(27,230),sign=k%2===0?-1:1,h=grass(.19,.72),x=trailX(z)+sign*grass(1.32+h*.7,4.2);
    if(bank(x,z)<.6||wildlifeSpace(x,z,h*.47))continue;
    const v=new V(x,ground(x,z)-h*.14,z);
    for(let i=0;i<3;i++)sprigs.upright(v,h,h*grass(.88,1.55),z+i*1.047,4+(k%3===0?2:k%2),.88,.07);
  }
  const xs=coordinate(-510,510,-38,38), zs=coordinate(-516,413,0,244);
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
  const wet=Array.from({length:52},()=>new Box3()),sample=new V();
  for(let j=0;j<zs.length;j++)for(let i=0;i<xs.length;i++){
    const k=i+j*xs.length,x=xs[i],z=zs[j],y=ground(x,z);
    positions.push(x,y,z);
    if(z>=32&&z<240&&Math.abs(x)<29&&y<=riverHeight+.04){
      wet[Math.floor((z-32)/4)].expandByPoint(sample.set(x,riverHeight,z));
    }
    tint.push(z>=10&&z<265?x-trailX(z):100,ao[k],bounce[k]);
    if(i&&j)index.push(k-xs.length-1,k-1,k,k-xs.length-1,k,k-xs.length);
  }
  geometry.setAttribute('position',new Float32BufferAttribute(positions,3));
  geometry.setAttribute('tint',new Float32BufferAttribute(tint,3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  const floor=surface(scene,'Glacial basin · snowdrifts',geometry,uniforms,plain,powder);
  terrain(floor,xs.length,zs.length);
  pieces(surface(scene,'Snow-capped erratics',stone.geometry(true),uniforms,plain,granite),stone.shapes,64,0,7.8);
  sprigs.build(scene,uniforms,'Heather and bent sedges',1,2);
  // The largest coarse triangle spans four 44 cm grid steps. Include any
  // shallows it could cut out of the bank, even when the eye is high above.
  const margin=new V(1.8,.035,1.8);
  return wet.filter(box=>!box.isEmpty()).map(box=>box.expandByVector(margin));
}

const surfaceWater=air+/* glsl */`
uniform sampler2D tReflection;
varying vec3 vP;
varying vec4 reflected;
void main(){
  vec2 st=.5+.5*reflected.xy/reflected.w;
  float dist=length(cameraPosition-vP);
  vec2 p=vP.xz;
  float gust=gustAt(p);
  float ripples=windNoise(p*vec2(1.6,7.4)-vec2(uTime*.12,uTime*.77))
    +.49*windNoise(p*vec2(3.3,18.3)+vec2(-uTime*.18,uTime*1.24));
  float r=(ripples-.74)*(.45+.55*gust);
  vec2 uv=st+vec2(.0018*r,.031*r)*(1.-smoothstep(50.,198.,dist));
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
export function creek(scene:Scene,uniforms:Uniforms,reaches:Box3[]) {
  const mirror=new WebGLRenderTarget(640,410,{type:HalfFloatType});
  const reflected=new Matrix4();
  const mat={...uniforms,tReflection:{value:mirror.texture},uRiver:{value:reflected}};
  const water=surface(scene,'Stream under the ice',new PlaneGeometry(53,204).rotateX(-Math.PI/2).translate(0,riverHeight,136),mat,
    `uniform mat4 uRiver;varying vec4 reflected;varying vec3 vP;
      void main(){vP=position;reflected=uRiver*vec4(position,1.);gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,surfaceWater);
  const lens=new PerspectiveCamera();
  const frustum=new Frustum(),matrix=new Matrix4();
  const pixels=uniforms.uPixels.value as Vector2,mainSize=new Vector2();
  const from=new V();
  let last=-10,zoom=0,yaw=0,tilt=0;
  return {
    update(renderer:WebGLRenderer,camera:PerspectiveCamera,time:number,force=false){
      const height=camera.position.y;
      frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
      // With this roll-free camera the lower screen edge has a single pitch.
      // When even that edge is above the horizon the coarse AABB may give a
      // false positive, especially in a narrow lens aimed up at a bird.
      const field=camera.getEffectiveFOV()*Math.PI/360;
      let nearest=Infinity;
      if(camera.rotation.x<field)for(const box of reaches){
        if(frustum.intersectsBox(box))nearest=Math.min(nearest,box.distanceToPoint(camera.position));
      }
      water.visible=Number.isFinite(nearest);
      if(!water.visible){last=-10;return}
      // Project from the previous mirror camera, never from the current
      // screen UV. Tiny steps and head bob then keep the image on the water.
      const margin=.077*field*Math.min(1,camera.aspect);
      const moved=Math.hypot(camera.rotation.x-tilt,camera.rotation.y-yaw)>margin||
        from.distanceTo(camera.position)>Math.min(.56,nearest*margin*.71)||Math.abs(field-zoom)>.038*field;
      const step=nearest>64?.28:nearest>22?.115:.066;
      if(!force&&!moved&&time>=last&&time-last<step)return;
      lens.copy(camera,false);
      lens.position.y=2*riverHeight-height;
      lens.zoom*=.875; // border for ripples and reprojection
      lens.updateProjectionMatrix();
      lens.rotation.order='YXZ';
      lens.rotation.x=-camera.rotation.x;
      const old=renderer.getRenderTarget();
      water.visible=false;
      lens.layers.disable(1);
      try{
        uniforms.uReflection.value=true;
        mainSize.copy(pixels);pixels.set(mirror.width,mirror.height);
        renderer.setRenderTarget(mirror);
        renderer.render(scene,lens);
        reflected.multiplyMatrices(lens.projectionMatrix,lens.matrixWorldInverse);
        zoom=field;yaw=camera.rotation.y;tilt=camera.rotation.x;
        from.copy(camera.position);last=time;
      } finally {
        uniforms.uReflection.value=false;
        pixels.copy(mainSize);
        water.visible=true;
        renderer.setRenderTarget(old);
      }
    },
    dispose:()=>mirror.dispose(),
  };
}
