// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import {seeded} from './objects.ts';
import {positionOn,vertical,type Surface,type Terrain} from './terrain.ts';

// These are illustrative stands and neighbourhoods on measured terrain.
// Tile coordinates are fixed in degrees, not relative to the moving camera.
export const district=(lon:number,lat:number)=>{
  const x=(lon-126.563)*92.9,y=(lat-33.248)*111;
  return Math.max(0,1-Math.hypot(x/2.95,y/1.46),
    .87-Math.hypot((x+2.6)/1.5,(y+.19)/.98),
    .93-Math.hypot((x-2.23)/1.4,(y-.43)/1.1));
};
export const blockStep=.0036/14;
const step=blockStep*14;
type Tile={origin:T.Vector3,items:T.InstancedMesh[]};

// A ring profile supports the lower trunk, three irregular whorls of
// foliage, and the parapet and rooftop equipment of the buildings.
function profile(house:boolean){
  const points:number[]=[],parts:number[]=[];
  const n=house?4:6;
  function band(y:number,r:number,top:number,r2:number,part:number,offset=0){
    function vertex(i:number,h:number,radius:number){
      const angle=Math.PI*2*(i+(house?.5:0))/n;
      points.push(Math.cos(angle)*radius+offset,h,Math.sin(angle)*radius);
      parts.push(part);
    }
    for(let k=0;k<n;k++){
      vertex(k,y,r);vertex(k,top,r2);vertex(k+1,y,r);
      if(r2){vertex(k,top,r2);vertex(k+1,top,r2);vertex(k+1,y,r)}
    }
  }
  if(house){
    band(-.9,1,.94,1,2);band(.94,1.06,1,1.06,3);band(1,1.06,1,0,3);
    band(1,.38,1.13,.38,4,.22);band(1.13,.38,1.13,0,4,.22);
  }else{
    band(-.6,.085,.54,.056,0);
    band(.21,1,.72,.05,1);band(.44,.84,.85,0,1);band(.64,.58,1,0,1);
  }
  // A solar-oriented contact shadow, drawn on the local terrain tangent.
  for(const [x,z] of [[-1,-1],[-1,1],[1,-1],[1,-1],[-1,1],[1,1]]){
    points.push(x,0,z);parts.push(-1);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(points,3));
  g.setAttribute('part',new T.Float32BufferAttribute(parts,1));
  return g;
}

const vertexShader=`
attribute float part;
uniform vec3 light;
uniform float radius;
varying vec3 local,point;
varying float type,tone,day,fade;
void main(){
  vec3 location=instanceMatrix[3].xyz;
  vec3 east=instanceMatrix[0].xyz,up=instanceMatrix[1].xyz;
  vec3 north=cross(up,east);
  float w=instanceMatrix[0].w,h=instanceMatrix[1].w;
  vec3 params=instanceMatrix[2].xyz;
  float d=length((modelViewMatrix*vec4(location,1.)).xyz);
  fade=1.-smoothstep(radius*.7,radius,d);
  type=part;tone=params.z;day=dot(light,up);local=position;
  float turn=instanceMatrix[3].w;
  vec2 x=vec2(cos(turn),sin(turn)),z=vec2(-x.y,x.x);
  float y=position.y*h;
  vec2 ground;
  if(part<0.){
    vec2 sun=vec2(dot(light,east),dot(light,north));
    float ext=h*min(2.,length(sun)/max(.24,day));
    vec2 axis=length(sun)>.01?normalize(sun):x;
    ground=axis*(position.x*(.5*ext+w)-.45*ext)+vec2(axis.y,-axis.x)*position.z*w;
    y=.00062+dot(ground,params.xy);
  }else{
    if(part==1.){
      float b=fract(18.91*tone+dot(position,vec3(77.,28.,11.)));
      float oak=step(.54,tone);
      local.xz*=.76+.48*b;
      local.xz+=vec2(tone-.5,b-.5)*position.y*.41;
      y+=h*(b-.5)*.082;
      if(oak>.5){
        local.xz*=1.16;
        y=h*(.34+position.y*.58+.13*(b-.5));
      }
    }
    ground=w*(x*local.x+z*local.z*(.68+.32*tone));
  }
  point=location+(east*ground.x+north*ground.y+up*y)*fade;
  vec4 clip=projectionMatrix*modelViewMatrix*vec4(point,1.);
  float dist=length((modelViewMatrix*vec4(point,1.)).xyz);
  clip.z=clip.w*(1.-.1*(.009+.58/(.18+dist)));
  gl_Position=fade>0.?clip:vec4(0.,0.,-2.,1.);
}`;
const fragmentShader=`
varying vec3 local,point;
varying float type,tone,day,fade;
uniform vec3 light;
void main(){
  float daylight=smoothstep(-.12,.14,day);
  if(type<0.){
    float dark=(1.-smoothstep(.32,1.,dot(local.xz,local.xz)))*fade;
    if(dark<.02)discard;
    gl_FragColor=vec4(.009,.013,.022,dark*(.19+.54*daylight));
    return;
  }
  vec3 n=normalize(cross(dFdx(point),dFdy(point)));
  float sunlight=max(0.,dot(n,light));
  float glow=0.;
  vec3 color;
  if(type<.5)color=vec3(.24,.16,.09);
  else if(type<1.5){
    float seed=fract(tone*9.13);
    color=mix(vec3(.045,.132,.104),vec3(.24,.32,.106),seed);
    if(tone>.54)color=mix(color,vec3(.37,.43,.16),.41);
    color*=.52+.62*local.y;
  }else if(type<2.5){
    vec2 windowUV=vec2((local.x+local.z)*3.54+.5,local.y*floor(2.+tone*5.));
    vec2 panes=abs(fract(windowUV)-.5);
    vec2 a=min(vec2(.34),fwidth(windowUV)*.55);
    float glass=(1.-smoothstep(.29-a.x,.3+a.x,panes.x))*(1.-smoothstep(.29-a.y,.3+a.y,panes.y));
    glass*=step(.015,local.y)*(1.-smoothstep(.45,1.35,length(fwidth(windowUV))));
    color=mix(mix(vec3(.57,.53,.48),vec3(.94,.91,.84),tone),vec3(.13,.22,.29),glass);
    glow=glass*step(.69,fract(tone*189.+dot(floor(windowUV),vec2(.72,.47))));
  }else{
    color=type>3.5?vec3(.77,.74,.67):
      tone<.14?vec3(.54,.215,.124):tone<.49?vec3(.18,.41,.42):mix(vec3(.32,.38,.46),vec3(.76,.74,.69),tone);
  }
  vec3 lit=color*(vec3(.37,.415,.49)+vec3(1.,.94,.78)*sunlight)*(.07+.93*daylight);
  gl_FragColor=vec4(lit+vec3(1.,.74,.41)*glow*(1.-daylight),1.);
}`;

export function landscape(scene:T.Scene,terrain:Terrain,compact:boolean,light:{value:T.Vector3}){
  const tiles=new Map<string,Tile>(),radius=compact?1.04:1.62;
  const models=[profile(false),profile(true)];
  const material=new T.ShaderMaterial({uniforms:{light,radius:{value:radius}},vertexShader,fragmentShader,
    transparent:true,side:T.DoubleSide,depthWrite:true});
  material.forceSinglePass=true;
  function create(s:Surface,i:number,j:number){
    const lon=(i+.5)*step,lat=(j+.5)*step;
    const origin=positionOn(s.b,vertical(lat,lon),terrain.elevation(s.b,lon,lat));
    const tile:Tile={origin,items:[]};
    for(let kind=0;kind<2;kind++){
      const house=kind===1;
      if(house&&district(lon,lat)===0&&Math.abs(lon-126.56)>.07)continue;
      const count=house?14:compact?24:34;
      const data:number[]=[];
      for(let v=0;v<count;v++)for(let u=0;u<count;u++){
        const a=i*count+u,b=j*count+v;
        const rng=seeded(Math.imul(a,73856093)^Math.imul(b,19349663)^kind);
        let x=(i+(u+.5+(rng()-.5)*(house?.14:.95))/count)*step;
        const y=(j+(v+.5+(rng()-.5)*(house?.14:.95))/count)*step;
        const strip=(y-33.246)/blockStep;
        if(house)x+=blockStep*(1.18*Math.sin(strip*.142)+.11*strip);
        const town=district(x,y);
        if(town>.05&&!house){
          const col=x/blockStep-1.18*Math.sin(strip*.142)-.11*strip;
          const avenue=Math.abs((col%5)-.5);
          const cross=Math.abs((y/blockStep%6)-.5);
          // Leave the carriageways clear, planting rows at their edges.
          if(avenue<.26||cross<.23||avenue>.67&&cross>.68)continue;
        }
        if(house&&(town<.06||a%5===0||b%6===0||rng()>.41+.72*town))continue;
        const z=terrain.elevation(s.b,x,y);
        if(z<.003||z>1.74||house&&z>.135)continue;
        const dx=(terrain.elevation(s.b,x+.00009,y)-terrain.elevation(s.b,x-.00009,y))/.016;
        const dz=(terrain.elevation(s.b,x,y+.000075)-terrain.elevation(s.b,x,y-.000075))/.0166;
        const slope=Math.hypot(dx,dz);
        const grove=.69+.22*Math.sin(x*3700+y*820)*Math.cos(y*2850)+.12*Math.sin(y*923+x*773);
        if(house?slope>.29:slope>.78||rng()>grove-Math.max(0,z-1.4)*1.95)continue;
        const up=vertical(y,x),p=positionOn(s.b,up,z).sub(origin);
        const east=new T.Vector3(0,1,0).cross(up).normalize();
        const tone=rng(),width=house?8.2+5.6*rng():town>.05?2+1.5*rng():3+4*rng();
        const height=house?6+tone**2*(8+19*town):(town>.05?5+5*rng():7+12*rng())*(1-.45*Math.max(0,z-1));
        const turn=house?-.11-.16*Math.cos(strip*.142)+.065*(rng()-.5):rng()*6.28;
        data.push(east.x,east.y,east.z,width*.001,up.x,up.y,up.z,height*.001,
          dx,dz,tone,0,p.x,p.y,p.z,turn);
      }
      if(!data.length)continue;
      const mesh=new T.InstancedMesh(models[kind],material,data.length/16);
      mesh.instanceMatrix.array.set(data);
      mesh.boundingSphere=new T.Sphere(new T.Vector3(),.58);
      mesh.renderOrder=2.35;tile.items.push(mesh);scene.add(mesh);
    }
    return tile;
  }
  let last='';
  return (s?:Surface)=>{
    const active=s?.b.id===399&&s.clearance<radius&&
      (s.lat>33.15&&s.lat<33.53&&s.lon>126.335&&s.lon<126.712||
       s.lat>38&&s.lat<38.272&&s.lon>128.32&&s.lon<128.59);
    const x=active?Math.floor(s.lon/step):0,y=active?Math.floor(s.lat/step):0,key=x+','+y;
    if(key!==last){
      last=key;
      const keep=new Set<string>();
      if(active){
        const range=Math.ceil(radius/.31);
        for(let j=-range;j<=range;j++)for(let i=-range;i<=range;i++){
          if(Math.hypot(i*.31,j*.39)>radius+.55)continue;
          const k=(x+i)+','+(y+j);
          keep.add(k);
          if(!tiles.has(k))tiles.set(k,create(s,x+i,y+j));
        }
      }
      for(const [k,tile] of tiles)if(!keep.has(k)){
        for(const m of tile.items){scene.remove(m);m.dispose()}
        tiles.delete(k);
      }
    }
    if(active)for(const tile of tiles.values())for(const mesh of tile.items){
      mesh.quaternion.copy(s.q);
      mesh.position.subVectors(tile.origin,s.local).applyQuaternion(s.q);
    }
  };
}
