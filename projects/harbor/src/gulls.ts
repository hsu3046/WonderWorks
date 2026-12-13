// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';

const count=18;
const {lerp,smoothstep}=T.MathUtils;

// Local +Z points along the bill. Use one indexed surface for the entire flock.
function gullGeometry(){
 const points:number[]=[],colors:number[]=[],indices:number[]=[],wing:number[]=[];
 const chalk=new T.Color(0xfffdf4),mantle=new T.Color(0x96a9bb),ink=new T.Color(0x252938);
 const shade=new T.Color();
 function vertex(x:number,y:number,z:number,color:T.Color,moving=0){
  points.push(x,y,z);colors.push(color.r,color.g,color.b);wing.push(moving);
 }
 function join(start:number,n:number,reverse=false){
  for(let i=0;i<n;i++){
   const a=start+i,b=start+(i+1)%n;
   if(reverse)indices.push(a,a+n,b,b,a+n,b+n);
   else indices.push(a,b,a+n,b,b+n,a+n);
  }
 }
 // Breast, nape and crown share a continuous profile. Each row is
 // longitudinal position, half width, height of belly and height of back.
 function loft(rows:number[][],sides:number,tint:(z:number,v:number)=>T.Color){
  rows.forEach(([z,width,bottom,top],j)=>{
   const offset=wing.length;
   for(let i=0;i<sides;i++){
    const a=i*2*Math.PI/sides,v=Math.sin(a);
    vertex(Math.cos(a)*width,lerp(bottom,top,.5+.5*v),z,tint(z,v));
   }
   if(j)join(offset-sides,sides);
  });
 }
 loft([
  [-.39,.005,.017,.022],[-.32,.048,-.016,.054],[-.23,.080,-.062,.080],
  [-.10,.111,-.099,.108],[.025,.12,-.116,.118],[.125,.108,-.102,.116],
  [.19,.086,-.066,.113],[.24,.068,-.024,.128],[.286,.075,-.006,.153],
  [.325,.078,.007,.16],[.36,.069,.017,.15],[.388,.048,.036,.126],[.405,.012,.065,.097]
 ],16,(z,v)=>shade.copy(chalk).lerp(mantle,smoothstep(v,.12,.66)*(1-smoothstep(z,.02,.22))));
 const yellow=new T.Color(0xf5ad26),red=new T.Color(0xcf5222);
 loft([[.374,.031,.05,.11],[.416,.026,.052,.097],[.478,.019,.051,.09],
  [.501,.016,.046,.084],[.521,.009,.045,.069],[.53,.001,.047,.049]],10,
  (z,v)=>z>.47&&z<.52&&v<-.3?red:yellow);
 for(const side of [-1,1]){
  // Dark eye with a fine warm orbital ring.
  for(const [radius,x,hex] of [[.016,.073,0xe7a83b],[.0125,.077,0x171820],[.0035,.082,0xffffff]]){
   const eye=new T.SphereGeometry(radius,8,5);
   const start=wing.length,p=eye.attributes.position,color=new T.Color(hex);
   for(let i=0;i<p.count;i++)vertex(side*x+p.getX(i)*.48,.093+p.getY(i)+(radius<.01?.004:0),.338+p.getZ(i),color);
   for(const index of eye.index!.array)indices.push(start+index);
   eye.dispose();
  }
  // Cross sections along the arm and swept hand. An arched upper surface,
  // thin trailing edge and darker primaries read from above and below.
  const stations=[
   [.058,.045,.137,-.163,.04],[.16,.072,.128,-.212,.038],[.33,.105,.109,-.243,.032],
   [.49,.131,.15,-.213,.028],[.58,.125,.17,-.192,.022],[.66,.106,.15,-.192,.019],
   [.74,.079,.108,-.202,.016],[.81,.05,.05,-.215,.013],[.88,.017,-.017,-.226,.011],
   [.96,-.012,-.103,-.234,.009],[1.025,-.032,-.186,-.246,.006],[1.064,-.039,-.248,-.251,.001]
  ];
  const sections=16;
  stations.forEach(([span,h,front,back,thickness],j)=>{
   const start=wing.length;
   for(let i=0;i<sections;i++){
    const a=i*2*Math.PI/sections,u=.5+.5*Math.cos(a);
    const y=h+thickness*(Math.sin(a)*(.38+.72*u)+.7*Math.sin(u*Math.PI)-.36);
    const black=smoothstep(span-.105*u,.69,.82)*(1-smoothstep(span,1.022,1.06));
    shade.copy(mantle).lerp(chalk,Math.max(smoothstep(-Math.sin(a),0,.78),1-smoothstep(u,.025,.16)))
      .lerp(ink,black);
    vertex(side*span,y,lerp(back,front,u),shade,1);
   }
   if(j)join(start-sections,sections,side>0);
  });
  // Overlapping flight feathers taper into separate pale tips.
  for(let j=0;j<6;j++){
   const [x,y,front,back,thickness]=stations[j+4];
   const start=wing.length;
   for(const t of [0,.38,.68,.86,.94,.983,1]){
    const span=x+(.097+.004*j)*t,cy=y-.048*t-thickness*.25;
    const z=lerp(lerp(front,back,.55),-.245-.016*j,t);
    const width=.047*(.66+.34*Math.sin(t*Math.PI))*Math.sqrt(1-t**6);
    shade.copy(j<2?mantle:ink).lerp(chalk,smoothstep(t,j<2?.58:.89,1));
    vertex(side*(span-width),cy+width*.38,z-width*.43,shade,1);
    vertex(side*(span+width),cy-width*.38,z+width*.43,shade,1);
   }
   for(let k=start;k<start+12;k+=2)indices.push(k,k+1,k+2,k+1,k+3,k+2);
  }
 }
 // Slightly fanned tail with scalloped edges.
 for(let i=-5;i<=5;i++){
  const a=i*.059,start=wing.length;
  for(const t of [0,.82,.96,1]){
   const half=(.014+.008*t)*Math.sqrt(1-t**12);
   const x=Math.sin(a)*(.1+t*.35),y=.015+.048*t-.018*(i/5)**2;
   const z=-.23-Math.cos(a)*t*.33;
   for(const s of [-1,1])vertex(x+half*s,y+.004*s,z,shade.copy(chalk).multiplyScalar(.94+s*.04));
  }
  for(let k=start;k<start+6;k+=2)indices.push(k,k+1,k+2,k+1,k+3,k+2);
 }
 const geometry=new T.BufferGeometry();
 geometry.setIndex(indices);
 geometry.setAttribute('position',new T.Float32BufferAttribute(points,3));
 geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 geometry.setAttribute('wing',new T.Float32BufferAttribute(wing,1));
 geometry.computeVertexNormals();
 return geometry;
}

export function createGulls(scene:T.Scene,clock:{value:number}){
 const geometry=gullGeometry();
 geometry.setAttribute('seed',new T.InstancedBufferAttribute(Float32Array.from({length:count},(_,i)=>i*1.71),1));
 const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.88,side:T.DoubleSide});
 mat.onBeforeCompile=s=>{
  s.uniforms.lifeTime=clock;
  s.vertexShader='uniform float lifeTime;attribute float seed;attribute float wing;\n'+s.vertexShader;
  s.vertexShader=s.vertexShader.replace('#include <beginnormal_vertex>',`#include <beginnormal_vertex>
    float side=sign(position.x);
    float beat=lifeTime*(11.+fract(seed)*2.)+seed;
    float effort=smoothstep(.02,.7,sin(lifeTime*.92+seed));
    float arm=side*wing*(.035+effort*(.47*sin(beat)-.04));
    float wrist=side*wing*smoothstep(.46,.69,abs(position.x))
      *effort*(.36*sin(beat-1.42)-.16);
    mat2 shoulder=mat2(cos(arm),sin(arm),-sin(arm),cos(arm));
    mat2 hand=mat2(cos(wrist),sin(wrist),-sin(wrist),cos(wrist));
    objectNormal.xy=shoulder*hand*objectNormal.xy;`);
  s.vertexShader=s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    if(wing>.5){
      vec2 root=vec2(side*.075,.055),joint=vec2(side*.54,.127);
      transformed.xy=joint+hand*(transformed.xy-joint);
      transformed.xy=root+shoulder*(transformed.xy-root);
      transformed.z-=abs(wrist)*.14;
    }`);
 };
 const birds=new T.InstancedMesh(geometry,mat,count);
 birds.name='HarborGulls';birds.frustumCulled=false;birds.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(birds);
 const pose=new T.Object3D();pose.rotation.order='YXZ';
 function update(time:number){
  for(let i=0;i<count;i++){
   const near=i<6,rate=near?.18+.013*(i%3):.054+.004*(i%5);
   const a=time*rate+i*2.399,rx=near?14+i*.52:28+i*.6,rz=near?7+i*.44:18;
   const rise=a*1.7+i,dy=1.7*Math.cos(rise)*(near?1.45:2);
   const dx=-Math.sin(a)*rx,dz=Math.cos(a)*rz,speed=Math.hypot(dx,dz);
   pose.position.set((near?4:0)+Math.cos(a)*rx,(near?3.7:12+i*.35)+Math.sin(rise)*(near?1.45:2),(near?19:-21)+Math.sin(a)*rz);
   // Pitch follows the climb. Roll into tight turns, level out along the straights.
   pose.rotation.set(-Math.atan2(dy,speed),Math.atan2(dx,dz),Math.atan(rx*rz*rate*rate/(speed*3.6))+.045*Math.sin(3*a+i));
   pose.scale.setScalar((near?.72:.62)+.035*Math.sin(i*1.7));
   pose.updateMatrix();birds.setMatrixAt(i,pose.matrix);
  }
  birds.instanceMatrix.needsUpdate=true;
 }
 return {count,update};
}
