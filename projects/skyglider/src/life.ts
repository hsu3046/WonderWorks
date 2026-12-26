// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc. https://www.aib.vote
// Quiet movement: balloons, boats, chimney smoke, butterflies by day and fireflies by night.
import * as T from 'three';
import {random} from './landscape.ts';
import {lit,type ModelShape} from './local-scenery.ts';
import {hazeFragment,hazeUniforms,hazeVaryings,hazeVertex,mood,pointScale} from './mood.ts';
import {renderedTerrainHeight} from './terrain-surface.ts';
import {SEA} from './water-layout.ts';

export interface Orbit {x:number;y:number;z:number;radius:number;period:number;phase:number;size:number;}
export const BALLOONS:readonly Orbit[]=[
  {x:-100,y:112,z:-220,radius:16,period:260,phase:.4,size:21},{x:-40,y:143,z:-340,radius:20,period:310,phase:2.2,size:22},
  {x:60,y:143,z:-200,radius:12,period:280,phase:4.1,size:19},{x:-200,y:127,z:-280,radius:26,period:340,phase:1.3,size:22},
  {x:240,y:159,z:-300,radius:12,period:300,phase:5.2,size:21},{x:200,y:127,z:-60,radius:16,period:270,phase:3.1,size:20},
  {x:-140,y:143,z:-20,radius:26,period:330,phase:.9,size:22},{x:80,y:159,z:-540,radius:30,period:360,phase:2.8,size:24},
];
export const BOATS:readonly Orbit[]=[
  {x:4,y:0,z:-30,radius:34,period:210,phase:3.4,size:8.4},{x:-14,y:0,z:-132,radius:25,period:170,phase:1.1,size:7.8},
  {x:-74,y:0,z:-186,radius:15,period:120,phase:4.6,size:7},{x:64,y:0,z:-246,radius:13,period:110,phase:.5,size:6.8},
  {x:-158,y:0,z:-252,radius:40,period:260,phase:2.4,size:8.4},{x:166,y:0,z:-264,radius:20,period:150,phase:5.4,size:7.4},
  {x:82,y:0,z:36,radius:40,period:240,phase:2.9,size:8.4},{x:250,y:0,z:-42,radius:44,period:280,phase:.2,size:8.4},
];
export function orbitAt(o:Orbit,time:number,out:T.Vector3){const a=o.phase+time/o.period*Math.PI*2;return out.set(o.x+Math.cos(a)*o.radius,o.y,o.z+Math.sin(a)*o.radius);}

/** One draw call per model part; only a handful of matrices change each frame. */
export function createDrifters(balloon:ModelShape,boat:ModelShape){
  const group=new T.Group(),dummy=new T.Object3D(),at=new T.Vector3();group.name='Balloons and boats';dummy.rotation.order='YXZ';
  const fleet=(shape:ModelShape,orbits:readonly Orbit[],name:string)=>shape.parts.map(p=>{const m=new T.InstancedMesh(p.geometry,p.material,orbits.length);m.name=name;m.frustumCulled=false;m.instanceMatrix.setUsage(T.DynamicDrawUsage);group.add(m);return m;});
  // The burner lights a balloon from inside at dusk.
  for(const p of balloon.parts)lit(p.material,'balloon','vec3(1.15,.62,.30)');
  const balloons=fleet(balloon,BALLOONS,'Patchwork balloons'),boats=fleet(boat,BOATS,'Sailing boats');
  function update(time:number){
    BALLOONS.forEach((o,i)=>{orbitAt(o,time,at);dummy.position.copy(at);dummy.position.y+=Math.sin(time*.13+o.phase*3)*2.2;dummy.rotation.set(Math.sin(time*.31+i)*.022,o.phase+time*.015,Math.cos(time*.27+i*2)*.022);dummy.scale.setScalar(o.size/balloon.height);dummy.updateMatrix();for(const m of balloons)m.setMatrixAt(i,dummy.matrix);});
    BOATS.forEach((o,i)=>{const a=o.phase+time/o.period*Math.PI*2;orbitAt(o,time,at);dummy.position.set(at.x,SEA.level-o.size*.035+Math.sin(time*.9+i*2)*.07,at.z);dummy.rotation.set(Math.sin(time*.8+i)*.025,-a+Math.PI,-.05+Math.sin(time*.63+i*1.7)*.045);dummy.scale.setScalar(o.size/boat.height);dummy.updateMatrix();for(const m of boats)m.setMatrixAt(i,dummy.matrix);});
    for(const m of [...balloons,...boats])m.instanceMatrix.needsUpdate=true;
  }
  update(0);return {group,update};
}

const airPoint=(uniforms:Record<string,T.IUniform>)=>Object.assign(T.UniformsUtils.merge([T.UniformsLib.fog]),mood,uniforms);
export function createSmoke(chimneys:readonly T.Vector3[],time:{value:number}){
  const PUFFS=11,position:number[]=[],seed:number[]=[];chimneys.forEach((c,k)=>{for(let i=0;i<PUFFS;i++){position.push(c.x,c.y,c.z);seed.push(i/PUFFS,(k*.37+i*.113)%1);}});
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(position,3));g.setAttribute('seed',new T.Float32BufferAttribute(seed,2));
  const smoke=new T.Points(g,new T.ShaderMaterial({transparent:true,depthWrite:false,fog:true,uniforms:airPoint({uTime:time,uScale:pointScale}),
    vertexShader:`attribute vec2 seed;uniform float uTime;uniform float uScale;varying float vAge;varying float vSeed;
      #include <fog_pars_vertex>
      ${hazeVaryings}
      void main(){vSeed=seed.y;vAge=fract(uTime*.045+seed.x);vec3 p=position;float a=vAge;
        p.y+=a*13.-a*a*2.5;p.x+=a*a*6.5+sin(uTime*.5+a*7.+seed.y*6.)*a*1.0;p.z-=a*a*2.4+cos(uTime*.4+a*6.)*a*.7;
        vec4 mvPosition=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mvPosition;gl_PointSize=clamp((.85+a*4.2)*uScale/-mvPosition.z,1.,170.);
      #include <fog_vertex>
      ${hazeVertex}
      }`,
    fragmentShader:`varying float vAge;varying float vSeed;
      #include <fog_pars_fragment>
      ${hazeVaryings}${hazeUniforms}
      void main(){vec2 q=gl_PointCoord-.5;q+=vec2(sin(q.y*9.+vSeed*20.),cos(q.x*8.+vSeed*13.))*.035;float r=length(q)*2.;float a=pow(max(0.,1.-r*r),2.)*smoothstep(0.,.08,vAge)*pow(1.-vAge,1.5)*.40;
        gl_FragColor=vec4(mix(vec3(1.,.93,.84),vec3(.60,.52,.76),uNight),a);
      ${hazeFragment}
      }`}));
  smoke.renderOrder=4;smoke.name='Chimney smoke';smoke.frustumCulled=false;return smoke;
}

export function createButterflies(beds:ReadonlyArray<readonly [number,number]>,time:{value:number}){
  const COUNT=30,g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute([0,0,-.16, .20,0,-.30, .30,0,-.06, 0,0,.05, .24,0,.20, .08,0,.30, 0,0,-.16, -.20,0,-.30, -.30,0,-.06, 0,0,.05, -.24,0,.20, -.08,0,.30],3));
  g.setIndex([0,1,2,0,2,3,3,2,4,3,4,5,6,8,7,6,9,8,9,10,8,9,11,10]);
  const mesh=new T.InstancedMesh(g,new T.ShaderMaterial({side:T.DoubleSide,fog:true,uniforms:airPoint({uTime:time}),
    vertexShader:`uniform float uTime;uniform float uNight;varying vec3 vTint;varying float vWing;
      #include <fog_pars_vertex>
      ${hazeVaryings}
      void main(){float id=float(gl_InstanceID);vec3 p=position;vWing=length(position.xz);
        float flap=.35+1.05*abs(sin(uTime*(9.+mod(id,5.))+id*2.));p.y=abs(p.x)*sin(flap)*1.1;p.x*=cos(flap);
        float t=uTime*(.42+mod(id,7.)*.035)+id*2.4,turn=t+1.57;p*=1.5*(1.-smoothstep(.25,.7,uNight));
        p.xz=mat2(cos(turn),sin(turn),-sin(turn),cos(turn))*p.xz;
        p+=vec3(cos(t)*(1.4+mod(id,3.)*.8),1.15+sin(t*2.3+id)*.45,sin(t*1.31)*(1.2+mod(id,4.)*.55));
        float pick=mod(id,4.);vTint=pick<1.?vec3(1.,.56,.12):pick<2.?vec3(1.,.90,.70):pick<3.?vec3(.62,.50,.95):vec3(1.,.42,.36);
        vec4 mvPosition=modelViewMatrix*instanceMatrix*vec4(p,1.);gl_Position=projectionMatrix*mvPosition;
      #include <fog_vertex>
      ${hazeVertex}
      }`,
    fragmentShader:`varying vec3 vTint;varying float vWing;
      #include <fog_pars_fragment>
      ${hazeVaryings}${hazeUniforms}
      void main(){gl_FragColor=vec4(vTint*mix(1.02,.34,smoothstep(.20,.31,vWing)),1.);
      ${hazeFragment}
      }`}),COUNT),dummy=new T.Object3D(),rng=random(515);
  for(let i=0;i<COUNT;i++){const [x,z]=beds[i%beds.length]!;const px=x+(rng()-.5)*4,pz=z+(rng()-.5)*4;dummy.position.set(px,renderedTerrainHeight(px,pz),pz);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);}
  mesh.name='Butterflies';mesh.frustumCulled=false;return mesh;
}

export function createFireflies(places:ReadonlyArray<{x:number;z:number;reach:number;count:number}>,time:{value:number}){
  const rng=random(908),position:number[]=[],seed:number[]=[];
  for(const p of places)for(let i=0;i<p.count;i++){const a=rng()*6.283,r=Math.sqrt(rng())*p.reach,x=p.x+Math.cos(a)*r,z=p.z+Math.sin(a)*r,ground=Math.max(SEA.level,renderedTerrainHeight(x,z));position.push(x,ground+.5+rng()*rng()*8,z);seed.push(rng());}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(position,3));g.setAttribute('seed',new T.Float32BufferAttribute(seed,1));
  const flies=new T.Points(g,new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{uNight:mood.uNight,uTime:time,uScale:pointScale},
    vertexShader:`attribute float seed;uniform float uTime;uniform float uNight;uniform float uScale;varying float vGlow;
      void main(){vec3 p=position;float s=seed*63.;p+=vec3(sin(uTime*.33+s)+.5*sin(uTime*.71+s*2.),.6*sin(uTime*.47+s*3.),cos(uTime*.29+s*1.7)+.5*cos(uTime*.83+s))*1.5;
        vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=uNight<.02?vec4(2.,2.,2.,1.):projectionMatrix*mv;gl_PointSize=clamp(.62*uScale/-mv.z,2.2,34.);
        vGlow=uNight*(.25+.75*pow(.5+.5*sin(uTime*(.9+seed)+s*5.),2.))*exp(mv.z*.004);}`,
    fragmentShader:`varying float vGlow;void main(){float r=length(gl_PointCoord-.5)*2.;float a=max(0.,1.-r);gl_FragColor=vec4(vec3(1.,.74,.26)*(a*a*.55+pow(a,7.)*1.9)*vGlow,1.);}`}));
  flies.renderOrder=7;flies.name='Fireflies';flies.frustumCulled=false;return flies;
}

/** The warm gust that lifts the squirrel from the grass: leaves and petals spiral up around it and scatter. */
export function createGust(time:{value:number}){
  const COUNT=70,rng=random(417),seeds=new Float32Array(COUNT*4),at={value:new T.Vector3()},since={value:-1e3};for(let i=0;i<seeds.length;i++)seeds[i]=rng();
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(new Float32Array(COUNT*3),3));g.setAttribute('seed',new T.BufferAttribute(seeds,4));
  const leaves=new T.Points(g,new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{uTime:time,uSince:since,uAt:at,uScale:pointScale,uNight:mood.uNight},
    vertexShader:`attribute vec4 seed;uniform float uTime;uniform float uSince;uniform vec3 uAt;uniform float uScale;varying float vFade;varying vec4 vSeed;varying float vSpin;
      void main(){
        // The first leaves stir while the squirrel still crouches; the last are drawn up behind it.
        float age=uTime-uSince-.25-seed.x*1.5,t=clamp(age/2.6,0.,1.);vSeed=seed;vSpin=age*(3.+seed.z*4.)+seed.w*6.;vFade=age>0.&&age<2.6?smoothstep(0.,.12,t)*(1.-smoothstep(.62,1.,t)):0.;
        float turn=seed.y*6.283+age*(4.6-2.4*t),wide=1.1+seed.z*1.5+t*t*3.6;
        vec3 p=uAt+vec3(cos(turn)*wide,-.55+t*(7.+seed.w*9.)*(1.15-.35*t),sin(turn)*wide);
        vec4 mv=viewMatrix*vec4(p,1.);gl_Position=vFade>0.?projectionMatrix*mv:vec4(2.,2.,2.,1.);gl_PointSize=clamp((.20+seed.w*.20)*uScale/-mv.z,1.,40.);
      }`,
    fragmentShader:`uniform float uNight;varying float vFade;varying vec4 vSeed;varying float vSpin;
      void main(){
        // A pointed leaf that tumbles: it turns in the picture and shows its edge now and then.
        vec2 q=(gl_PointCoord-.5)*2.;float c=cos(vSpin),s=sin(vSpin);q=mat2(c,s,-s,c)*q;q.y/=.25+.75*abs(cos(vSpin*.7+vSeed.x*6.));
        float edge=(1.-q.x*q.x)*.52-abs(q.y);if(edge<0.)discard;
        vec3 colour=vSeed.y<.45?vec3(.42,.58,.16):vSeed.y<.75?vec3(.95,.66,.22):vec3(1.,.70,.76);
        gl_FragColor=vec4(colour*(.75+.35*smoothstep(0.,.3,edge))*mix(1.,.55,uNight),vFade*smoothstep(0.,.10,edge));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`}));
  leaves.name='Warm gust';leaves.frustumCulled=false;leaves.visible=false;
  return {leaves,blow(from:T.Vector3){at.value.copy(from);since.value=time.value;leaves.visible=true;}};
}
