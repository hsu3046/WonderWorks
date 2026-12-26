// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {Box3,DataTexture,DoubleSide,DynamicDrawUsage,Float32BufferAttribute,FloatType,InstancedBufferAttribute,
  InstancedBufferGeometry,Mesh,RGBAFormat,ShaderMaterial,type Scene} from 'three';
import {cellKey,onView} from './detail';
import {clamp,random,TAU,verge} from './land';
import {air} from './light';
import {offset,V,type Uniforms} from './model';
import {SnowBed,snowAt} from './snowfield';

// A single swept blade is also used for the stalks of the heath, its
// oval winter leaves and the occasional seed head. Lengths are in metres.
const vertex=air+/* glsl */`
uniform highp sampler2D uBlades;
attribute float shoot;
varying vec3 vP,vN;
varying vec4 vLeaf,vBotany;
void main(){
  int id=int(shoot);
  ivec2 at=ivec2((id%512)*3,id/512);
  vec4 base=texelFetch(uBlades,at,0);
  vec4 tip=texelFetch(uBlades,at+ivec2(1,0),0);
  vec4 habit=texelFetch(uBlades,at+ivec2(2,0),0);
  float t=position.x,side=position.y,seed=habit.y,species=habit.z;
  vec3 end=tip.xyz;
  vec3 p=base.xyz+t*end;
  float arc=4.*t*(1.-t);
  p.y+=habit.x*arc;
  vec3 tangent=normalize(end+vec3(0.,4.*habit.x*(1.-2.*t),0.));
  float twist=tip.w+(seed-.5)*1.68*t;
  vec3 span=vec3(cos(twist),.075*sin(twist),sin(twist));
  vec3 n=normalize(cross(tangent,span));
  if(n.y<0.)n=-n;
  span=normalize(span-dot(span,tangent)*tangent);
  // A twig is round. Keep its full diameter visible from every angle,
  // especially when it turns edge-on in front of a pale bank.
  if(species==1.25||species==2.||species==4.){
    vec3 axis=cross(tangent,cameraPosition-p);
    if(dot(axis,axis)>.000001)span=normalize(axis);
  }
  float taper=species<1.5?(.68+.47*arc)*(1.-t*t):species<2.5?1.-.34*t:arc;
  if(species==1.25)taper=max(.32,taper);
  float rime=smoothstep(.48,.94,habit.w+seed*.19)*arc*smoothstep(.41,.82,n.y);
  if(species!=2.)p.y+=base.w*rime;
  p+=span*side*base.w*taper*(1.+.38*rime);
  // Each tuft is bent in its own direction under the snow. Only the
  // free ends of the blades move, by millimetres in a gust.
  float wave=sin(dot(base.xz,vec2(2.72,1.33))+uTime*1.68+seed*.7);
  if(species<1.25)p.xz+=uWind.xy*uWind.z*.017*wave*t*t*length(end);
  vP=p;vN=n;
  vLeaf=vec4(t,side,p.y-base.y,n.y);
  vBotany=habit;
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`;
const pixel=air+/* glsl */`
varying vec3 vP,vN;
varying vec4 vLeaf,vBotany;
void main(){
  float t=vLeaf.x,seed=vBotany.y,kind=vBotany.z,side=abs(vLeaf.y);
  vec3 n=normalize(vN);
  float sun=moonlight(vP+vec3(0.,.055,0.));
  float grain=windNoise(vP.xz*135.+vec2(vP.y*89.,seed*31.));
  float broad=windNoise(vP.xz*32.+vec2(37.*seed,vP.y*38.));
  vec3 blade=mix(vec3(.061,.102,.037),vec3(.255,.238,.107),seed*seed);
  if(kind>.5)blade=mix(vec3(.146,.089,.04),vec3(.34,.246,.119),seed);
  if(kind>1.5)blade=vec3(.117,.066,.032);
  if(kind>2.5)blade=mix(vec3(.033,.095,.051),vec3(.124,.189,.107),seed);
  if(kind>3.5)blade=vec3(.32,.23,.116);
  float key=.22+.68*abs(dot(n,uMoon));
  float vein=1.+.26*exp(-28.*side*side)-.29*side*side;
  vec3 c=blade*(vec3(.107,.194,.278)+silver*sun*key+.19*vec3(.89,.64,.41)*seed);
  c*=vein*(.77+.22*grain+.19*broad);
  // Rime gathers along the upper edge and the bent portion of a leaf.
  float rim=.21*side+.69*broad+.30*grain+.39*vLeaf.w+.45*vBotany.w;
  float load=smoothstep(.994,1.317,rim)*(kind>1.5&&kind<2.5?.18:1.);
  float tip=kind>3.5?.73:0.;
  vec3 loose=vec3(.036,.074,.133)+vec3(.124,.239,.407)*sun*key;
  float seat=kind<2.5?1.-smoothstep(.022,.046+.023*broad,vLeaf.z):0.;
  c=mix(c,loose,max(max(tip,load),seat*(.42+.38*grain)));
  c*=mix(kind>2.5?.68:.45,1.,smoothstep(-.03,.58,t));
  c+=gold*.12*(resin(vP)+pulse(vP));
  gl_FragColor=vec4(fog(c,vP),1.);
}`;
type Cell={bounds:Box3; base:number[]; tip:number[]; habit:number[]};
const sedge=0,straw=1,stalk=1.25,stem=2,leaf=3,spike=4;
export class Understory {
  readonly bed=new SnowBed();
  private texture?:DataTexture;
  dispose(){this.bed.dispose();this.texture?.dispose()}
  private readonly cells=new Map<number,Cell>();
  private add(cell:Cell,root:V,end:V,width:number,arch:number,turn:number,seed:number,species:number,snow:number){
    cell.base.push(root.x,root.y,root.z,width);
    cell.tip.push(end.x-root.x,end.y-root.y,end.z-root.z,turn);
    cell.habit.push(arch,seed,species,snow);
    cell.bounds.expandByPoint(root);cell.bounds.expandByPoint(end);
  }
  tuft(p:V,height:number,seed:number,type:'grass'|'reed'|'heath'|'moss'){
    const {x,z}=p;
    if(verge(x,z)<1.05)return;
    const key=cellKey(x,0,z,3.6);
    let cell=this.cells.get(key);
    if(!cell){cell={bounds:new Box3(),base:[],tip:[],habit:[]};this.cells.set(key,cell)}
    const rand=random(Math.round(739391*x+31773*z+779*seed));
    const reed=type==='reed',moss=type==='moss',heath=type==='heath';
    const size=clamp(height*(moss?.32:reed?.59:.48),.056,reed?.42:.38);
    const bearing=rand(0,TAU),load=rand(.15,.93);
    const clump=new V(x,snowAt(x,z),z);
    this.bed.contact(x,z,.093+size*.77,moss?.32:.52);
    const count=Math.round(moss?rand(6,11):heath?rand(3,6):reed?rand(9,19):rand(19,33));
    for(let i=0;i<count;i++){
      const a=bearing+i*2.39996+rand(-.71,.71);
      const root=offset(clump,a,size*rand(.03,heath?.159:.32));
      root.y=snowAt(root.x,root.z)-.022;
      const reach=size*rand(.53,1.19),spread=rand(.1,1),arch=reach*spread*rand(.28,.66);
      const end=offset(root,a,reach*(.18+spread*(heath?.73:1.05)));
      end.x+=Math.sin(bearing)*reach*.23;
      end.z+=Math.cos(bearing)*reach*.23;
      end.y=Math.max(snowAt(end.x,end.z)+.013,root.y+reach*(1.12-1.01*spread));
      const width=clamp(size*rand(.017,.033),.002,.0067);
      const turn=-a+rand(-.59,.59);
      if(heath){
        const bow=arch*.46;
        this.add(cell,root,end,.0037,bow,turn,rand(),stem,load);
        for(let j=1;j<=6;j++){
          const t=j/6;
          const joint=root.clone().lerp(end,t);
          joint.y+=4*t*(1-t)*bow;
          if(joint.y<snowAt(joint.x,joint.z)+.009)continue;
          const angle=a+j*2.73,len=.028+size*rand(.124,.275);
          const tip=offset(joint,angle,len,len*rand(.09,.57));
          this.add(cell,joint,tip,len*rand(.165,.274),len*.159,-angle-.38,rand(),leaf,load);
        }
        continue;
      }
      const dry=reed||i%9===0,head=reed&&spread<.41&&i%3===0;
      this.add(cell,root,end,width*(dry&&!head?.68:1),arch,turn,rand(),head?stalk:dry?straw:sedge,load);
      if(head){
        // Align the head with the last bent segment and overlap its stalk.
        const axis=end.clone().sub(root);axis.y-=4*arch;axis.normalize();
        const base=end.clone().addScaledVector(axis,-.007);
        const tip=end.clone().addScaledVector(axis,.039);
        this.add(cell,base,tip,.0043,.001,turn,rand(),spike,load);
      }
    }
  }
  build(scene:Scene,uniforms:Uniforms){
    // Blade descriptions never move between CPU and GPU after planting.
    // A change of view only rewrites lists of visible IDs, one per LOD.
    const count=[...this.cells.values()].reduce((n,c)=>n+c.base.length/4,0);
    if(!count)return;
    const rows=Math.ceil(count/512),data=new Float32Array(1536*rows*4);
    this.texture=new DataTexture(data,1536,rows,RGBAFormat,FloatType);
    this.texture.needsUpdate=true;
    let start=0;
    const cells=Array.from(this.cells.values(),({bounds,base,tip,habit})=>{
      const first=start;
      for(let i=0;i<base.length;i+=4){
        for(let j=0;j<4;j++){
          data[12*start+j]=base[i+j];data[12*start+4+j]=tip[i+j];data[12*start+8+j]=habit[i+j];
        }
        start++;
      }
      return {first,end:start,bounds:bounds.expandByScalar(.29),level:-1};
    });
    this.cells.clear();
    const material=new ShaderMaterial({uniforms:{...uniforms,uBlades:{value:this.texture}},
      vertexShader:vertex,fragmentShader:pixel,side:DoubleSide});
    const batches=[12,6,2].map(divisions=>{
      const g=new InstancedBufferGeometry(),pos=[],indices=[];
      for(let i=0;i<=divisions;i++)pos.push(i/divisions,-1,0,i/divisions,1,0);
      for(let i=0;i<2*divisions;i+=2)indices.push(i,i+1,i+2,i+2,i+1,i+3);
      g.setAttribute('position',new Float32BufferAttribute(pos,3));g.setIndex(indices);
      const ids=new InstancedBufferAttribute(new Float32Array(count),1).setUsage(DynamicDrawUsage);
      g.setAttribute('shoot',ids);g.instanceCount=0;
      const mesh=new Mesh(g,material);
      mesh.name='Frosted sedge and bilberry';mesh.layers.set(1);
      mesh.frustumCulled=false;mesh.matrixAutoUpdate=false;
      scene.add(mesh);
      return {mesh,ids,g,n:0};
    });
    onView(scene,(frustum,camera,scale)=>{
      if(!camera.layers.test(batches[0].mesh.layers))return;
      let dirty=false;
      for(const c of cells){
        const d=Math.max(1,c.bounds.distanceToPoint(camera.position)),pixels=scale/d;
        const level=d>68||pixels<24||!frustum.intersectsBox(c.bounds)?-1:pixels>235?0:pixels>79?1:2;
        if(c.level!==level){c.level=level;dirty=true}
      }
      if(!dirty)return;
      for(const batch of batches)batch.n=0;
      for(const {level,first,end} of cells){
        if(level<0)continue;
        const b=batches[level];
        for(let i=first;i<end;i++)b.ids.array[b.n++]=i;
      }
      for(const {mesh,g,ids,n} of batches){
        mesh.visible=n>0;g.instanceCount=n;
        if(!n)continue;
        ids.clearUpdateRanges();ids.addUpdateRange(0,n);ids.needsUpdate=true;
      }
    });
  }
}
