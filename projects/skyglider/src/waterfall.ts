// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc. https://www.aib.vote
// Falling water. Every pattern is a function of "seconds since the lip, minus now", so strands, clumps and the
// ragged edges all travel with the water: they gather speed, draw out as they drop and never repeat.
import * as T from 'three';
import {random} from './landscape.ts';
import {STREAMS,streamHalf} from './streams.ts';
import {FALL_GRID,FALL_SITES,SEA,fallPoint,fallProfile,fallTimes,secondsToLip,streamPoint} from './water-layout.ts';
import {hazeFragment,hazeUniforms,hazeVaryings,hazeVertex,mood} from './mood.ts';

const chance=`
float dice(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float drift(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(dice(i),dice(i+vec2(1,0)),f.x),mix(dice(i+vec2(0,1)),dice(i+1.),f.x),f.y);}
`;
const airy=(uniforms:Record<string,T.IUniform>)=>Object.assign(T.UniformsUtils.merge([T.UniformsLib.fog]),mood,uniforms);
const finish=`#include <tonemapping_fragment>
      #include <colorspace_fragment>
      ${hazeFragment}`;
const place=`gl_Position=projectionMatrix*mvPosition;
      #include <fog_vertex>
      ${hazeVertex}`;

const sheetVertex=`attribute vec4 fall;varying vec4 vFall;
  #include <fog_pars_vertex>
  ${hazeVaryings}
  void main(){vFall=fall;vec4 mvPosition=modelViewMatrix*vec4(position,1.);${place}
  }`;
const sheetFragment=`uniform float uTime;uniform float uSeed;
  /** Metres across, seconds since the lip, share of the height, and -1 to 1 from bank to bank. Above the lip the seconds are negative, and so is the share: a tenth for every metre of stream. */
  varying vec4 vFall;${chance}
  #include <fog_pars_fragment>
  ${hazeVaryings}${hazeUniforms}
  /** Fade a pattern out before it becomes finer than the pixels that show it. */
  float seen(vec2 cycles){return 1.-smoothstep(.28,.80,max(cycles.x,cycles.y));}
  /** Heavy masses let go one after another in every lane: a blunt head leads and a tail thins out behind it. */
  float masses(vec2 p,float lane,float beat,float salt){
    float column=p.x/lane-.5,first=floor(column),most=0.;
    for(int k=0;k<2;k++){
      float id=first+float(k),own=dice(vec2(id,salt)),along=p.y*beat*(.8+.4*own)+own*19.,turn=floor(along),f=along-turn,luck=dice(vec2(id*3.+salt,turn));
      float across=(column-id-(luck-.5)*.55)/mix(.20,.50,f);
      most=max(most,f*f*(1.-smoothstep(.86,1.,f))*exp(-across*across)*smoothstep(.12,.55,luck));
    }
    return most*1.5;
  }
  void main(){
    float down=max(vFall.z,0.),up=max(-vFall.z,0.)*10.,still=smoothstep(.2,6.,up),side=abs(vFall.w),loose=smoothstep(.06,.85,down);
    vec2 grain=fwidth(vFall.xy),p=vec2(vFall.x+uSeed*37.,vFall.y-uTime);
    p.x+=(drift(vec2(vFall.x*.24+uSeed*7.,p.y*1.3))-.5)*2.2*loose;
    float rope=drift(vec2(p.x*1.05,p.y*1.7)),left=drift(vec2(p.x*1.05-.30,p.y*1.7));
    float thread=mix(.5,drift(vec2(p.x*2.9,p.y*3.1)),seen(grain*vec2(2.9,3.1)));
    float froth=mix(.5,drift(vec2(p.x*3.6+9.,p.y*11.)),seen(grain*vec2(3.6,11.)));
    float big=masses(p,3.0,1.5,uSeed+2.),small=masses(p+vec2(1.3,.4),1.35,2.9,uSeed+5.)*seen(grain*vec2(1.,3.4));
    float water=rope*.34+thread*.26+froth*.16+big*.70+small*.42;
    // The banks are torn by the same falling water: tongues reach out, lag behind and close again.
    float bank=sign(vFall.w)*11.+uSeed*5.,torn=drift(vec2(bank,p.y*2.1))*.58+drift(vec2(bank+31.,p.y*6.3))*.42;
    float reach=mix(.90,.30+.78*torn,smoothstep(.0,.22,down));
    // A stream keeps its banks: their line stands still while the water passes.
    reach=mix(reach,.80+.17*drift(vec2(bank,up*.9)),smoothstep(0.,3.,up));
    float body=1.-smoothstep(reach-mix(.10,.20,loose),reach+.05,side+(thread-.5)*.30*loose);
    float need=loose*mix(.30,.62,side*side)+.04;
    float alpha=body*mix(mix(.86,.93-.30*smoothstep(.45,1.,side),still),smoothstep(need-.10,need+.17,water),smoothstep(.0,.08,down));
    // Loose drops and strings fly beside the stream.
    alpha=max(alpha,loose*.75*smoothstep(.62,.80,thread*.55+froth*.30+small*.55)*(1.-smoothstep(.80,1.,side)));
    alpha*=1.-.45*smoothstep(.94,1.,down);
    float white=smoothstep(.22,.95,water+.10*loose);
    vec3 colour=mix(vec3(.40,.57,.66),vec3(.99,.98,.94),mix(.60,white,smoothstep(.0,.06,down)));
    colour*=1.+(rope-left)*.62+(froth-.5)*.16;
    // Above the lip runs a clear stream. Its glints and lines of foam gather as it hurries towards the edge.
    float glance=pow(1.-abs(normalize(vHaze).y),3.),line=smoothstep(.53,.78,rope*.34+thread*.34+froth*.32),rim=smoothstep(reach-.26,reach-.02,side+(froth-.5)*.30);
    vec3 stream=mix(mix(vec3(.040,.205,.225),vec3(.150,.340,.285),smoothstep(.30,.95,side)),vec3(.70,.68,.64),glance*.42);
    stream+=vec3(.80,.86,.84)*(line*mix(.62,.26,still)+rim*(.10+.30*froth));
    colour=mix(colour,stream,smoothstep(.0,5.,up));
    colour*=mix(vec3(1.02,.955,.86),vec3(.57,.51,.83),uNight);
    gl_FragColor=vec4(colour,alpha*.95);
    ${finish}
  }`;

/** Rings and foam travel outwards from where the water lands. */
const poolFragment=`uniform float uTime;uniform float uSeed;uniform float uReach;uniform float uLast;varying vec2 vUv;${chance}
  #include <fog_pars_fragment>
  ${hazeVaryings}${hazeUniforms}
  /** Foam carried outwards for one short spell. Two spells take turns, so the pattern never shears apart. */
  float carried(vec2 p,vec2 away,float shift){
    float clock=uTime/1.7+shift,f=fract(clock);vec2 q=p-away*f*3.6+floor(clock)*vec2(17.3,9.1);
    return (drift(q*1.15)*.5+drift(q*2.6+7.)*.32+drift(q*5.6+3.)*.18-.5)*(1.-abs(f*2.-1.));
  }
  void main(){
    vec2 p=(vUv-.5)*2.*uReach;
    // Metres from the line on which the sheet lands, rather than from one point.
    vec2 off=vec2(max(abs(p.x)-uReach*.34,0.)*sign(p.x),p.y);float metres=length(off),share=metres/(uReach*.66);vec2 away=off/max(metres,.3);
    float surge=drift(vec2(uSeed*3.,(uLast-uTime)*1.6));
    float churn=.5+carried(p,away,0.)+carried(p,away,.5);
    float lap=metres-uTime*2.1+(drift(p*.55+uSeed*9.)-.5)*3.2,crest=smoothstep(.62,1.,.5+.5*sin(lap*2.7))*smoothstep(.34,.62,drift(p*.7-vec2(uTime*.22,uTime*.31)));
    float thick=churn+.62*(1.-share)-.30+(surge-.5)*.26,froth=smoothstep(.26,.74,thick)*(1.-smoothstep(.40,1.05,share));
    float a=(1.-smoothstep(.60,1.,length(vUv-.5)*2.))*max(froth*.84,crest*.34*smoothstep(.12,.40,share)*(1.-smoothstep(.55,1.45,share))*(1.-smoothstep(.5,1.4,length(fwidth(p))*2.7)));
    gl_FragColor=vec4(mix(vec3(1.,.96,.87),vec3(.58,.52,.80),uNight)*mix(.80,1.,smoothstep(.35,.85,thick)),a);
    ${finish}
  }`;

/** Drops leap from the pool and fall back; mist rolls out, swells and thins. Both are worked out from the clock alone. */
const sprayVertex=`attribute vec4 seed;attribute vec3 leap;uniform float uTime;uniform float uNight;uniform float uScale;varying float vClear;varying float vSoft;${chance}
  #include <fog_pars_vertex>
  ${hazeVaryings}
  void main(){
    float mist=step(.5,leap.x),life=mix(.75+seed.x*.7,3.4+seed.x*2.8,mist),clock=uTime/life+seed.y*17.,turn=floor(clock),f=clock-turn,age=f*life;
    float a=dice(vec2(turn,seed.z*911.)),b=dice(vec2(turn+5.,seed.w*733.)),c=dice(vec2(turn+11.,seed.x*577.));
    vec3 p=position;p.x+=(a-.5)*leap.y;float size;
    if(mist>.5){
      p+=vec3((b-.5)*3.2,.5+1.5*c,1.4+2.2*b)*vec3(1.,sqrt(f)*1.6,1.)*vec3(age*.35,1.3,age*.55);
      size=mix(2.6,8.2,sqrt(f))*(.7+.5*c)*mix(.75,1.15,leap.z/11.);vClear=smoothstep(0.,.16,f)*pow(1.-f,1.3)*(.40+.14*b)*mix(1.,.80,uNight);vSoft=1.;
    }else{
      vec3 go=vec3((b-.5)*4.2,leap.z*(.45+.75*c*c),.6+2.8*b);p+=go*age;p.y-=4.9*age*age;
      size=.13+.24*b*b;vClear=.85*smoothstep(0.,.06,f)*smoothstep(1.,.7,f)*step(${(SEA.level-.05).toFixed(2)},p.y);vSoft=0.;
    }
    vec4 mvPosition=modelViewMatrix*vec4(p,1.);${place}
    // A drop smaller than a pixel keeps its light by growing clearer instead.
    float wide=size*uScale/max(-mvPosition.z,.5);gl_PointSize=clamp(wide,1.6,220.);if(mist<.5){float shown=min(1.,wide/1.6);vClear*=shown*shown;}
  }`;
const sprayFragment=`varying float vClear;varying float vSoft;
  #include <fog_pars_fragment>
  ${hazeVaryings}${hazeUniforms}
  void main(){
    float r=length(gl_PointCoord-.5)*2.,a=mix(1.-smoothstep(.35,1.,r),pow(max(0.,1.-r*r),2.),vSoft)*vClear;if(a<.003)discard;
    gl_FragColor=vec4(mix(vec3(1.,.95,.86),vec3(.66,.58,.86),uNight),a);
    ${finish}
  }`;

const DROPS=130,PUFFS=28;
export function createWaterfalls(time:{value:number},scale:{value:number}):T.Group{
  const group=new T.Group(),rng=random(391),spot:number[]=[],seeds:number[]=[],casts:number[]=[];group.name='Waterfalls';
  FALL_SITES.forEach((site,index)=>{
    const profile=fallProfile(site),{columns,rows}=FALL_GRID,times=fallTimes(profile),crest=fallPoint(profile,0,.5).y,position:number[]=[],fall:number[]=[],indices:number[]=[],last=times[rows]!;
    // One skin from the spring to the sea: first the rows of the stream, then those of the falling sheet.
    const stream=STREAMS[index]!,above=Math.ceil(stream.reach/.36);
    for(let row=-above;row<=rows;row++)for(let column=0;column<=columns;column++){
      const t=Math.max(0,row)/rows,u=column/columns,up=Math.max(0,-row)/above*stream.reach,p=row<0?streamPoint(index,profile,up,u):fallPoint(profile,t,u);position.push(p.x,p.y,p.z);
      if(row<0)fall.push((u-.5)*site.width*streamHalf(stream,up)/stream.half,-secondsToLip(up),-up/10,u*2-1);
      else fall.push((u-.5)*site.width,times[row]!,T.MathUtils.clamp((crest-p.y)/(crest-SEA.level),0,1),u*2-1);
      if(row<rows&&column<columns){const a=(row+above)*(columns+1)+column,b=a+columns+1;indices.push(a,b,a+1,b,b+1,a+1);}
    }
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(position,3));g.setAttribute('fall',new T.Float32BufferAttribute(fall,4));g.setIndex(indices);
    const common={transparent:true,depthWrite:false,side:T.DoubleSide,fog:true} as const;
    const sheet=new T.Mesh(g,new T.ShaderMaterial({...common,uniforms:airy({uTime:time,uSeed:{value:index+1}}),vertexShader:sheetVertex,fragmentShader:sheetFragment}));
    sheet.renderOrder=1;sheet.name=`Terrain-fitted cascade ${index+1}`;group.add(sheet);
    const impact=fallPoint(profile,1,.5),reach=site.width*1.25;
    const pool=new T.Mesh(new T.PlaneGeometry(reach*2,reach*2),new T.ShaderMaterial({...common,uniforms:airy({uTime:time,uSeed:{value:index+1},uReach:{value:reach},uLast:{value:last}}),
      vertexShader:`varying vec2 vUv;
        #include <fog_pars_vertex>
        ${hazeVaryings}
        void main(){vUv=uv;vec4 mvPosition=modelViewMatrix*vec4(position,1.);${place}
        }`,fragmentShader:poolFragment}));
    pool.rotation.x=-Math.PI/2;pool.position.set(impact.x,SEA.level+.03,impact.z-.6);pool.renderOrder=2;pool.name=`Pool ${index+1}`;group.add(pool);
    // Water that has fallen further throws its drops higher.
    const height=Math.min(11,4.5+profile.crestY*.06),count=Math.round((DROPS+PUFFS)*Math.sqrt(site.width/12)),puffs=Math.round(count*PUFFS/(DROPS+PUFFS));
    for(let i=0;i<count;i++){spot.push(impact.x,SEA.level+.1,impact.z-.8+rng()*1.2);seeds.push(rng(),rng(),rng(),rng());casts.push(i<puffs?1:0,site.width*.85,height);}
  });
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(spot,3));g.setAttribute('seed',new T.Float32BufferAttribute(seeds,4));g.setAttribute('leap',new T.Float32BufferAttribute(casts,3));
  const spray=new T.Points(g,new T.ShaderMaterial({transparent:true,depthWrite:false,fog:true,uniforms:airy({uTime:time,uScale:scale}),vertexShader:sprayVertex,fragmentShader:sprayFragment}));
  spray.frustumCulled=false;spray.renderOrder=3;spray.name='Spray and mist';group.add(spray);return group;
}
