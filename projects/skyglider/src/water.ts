// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc. https://www.aib.vote
import * as T from 'three';
import {terrainHeight} from './landscape.ts';
import {SEA,FALL_SITES} from './water-layout.ts';
import {createWaterfalls} from './waterfall.ts';
import {DAY_LIGHT,GLOW_GRID,inAir,pointScale,shoreGLSL} from './mood.ts';
import {horizonGLSL,type HorizonViews} from './sky.ts';
const sparkGLSL=`
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
`;

const blank=()=>{const map=new T.DataTexture(new Uint8Array([210,190,175,255]),1,1);map.needsUpdate=true;return map;};

export interface WaterAssets {grain?:T.Texture;views?:HorizonViews;moon?:T.Vector3;}
export function createWater(scene:T.Scene,assets:WaterAssets,time:{value:number}){
  // One small static shoreline lookup follows the same terrain as collision and rendering.
  const width=201,height=214,data=new Uint8Array(width*height);
  for(let z=0;z<height;z++)for(let x=0;x<width;x++)data[z*width+x]=Math.round(T.MathUtils.clamp((terrainHeight(x/(width-1)*800-400,z/(height-1)*850-645)+16)/128,0,1)*255);
  const shore=new T.DataTexture(data,width,height,T.RedFormat);shore.minFilter=shore.magFilter=T.LinearFilter;shore.needsUpdate=true;
  const spare=blank(),views=assets.views??{uDayView:{value:spare},uNightView:{value:spare}},{keyDirection}=DAY_LIGHT;
  const water=new T.MeshBasicMaterial({transparent:true});
  water.onBeforeCompile=s=>{
    Object.assign(s.uniforms,views,{uTime:time,uGrain:{value:assets.grain??spare},uShore:{value:shore},uMoon:{value:assets.moon??new T.Vector3(0,.3,-1)}});
    s.vertexShader='varying vec3 vWater;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvWater=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader=s.fragmentShader.replace('void main() {',`uniform float uTime;uniform sampler2D uGrain;uniform sampler2D uShore;uniform vec3 uMoon;varying vec3 vWater;
      ${horizonGLSL}${shoreGLSL}
      float landAt(vec2 p){vec2 uv=(p-vec2(-400.,-645.))/vec2(800.,850.);return any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.)))?-16.:texture2D(uShore,uv).r*128.-16.;}
      void main() {`).replace('#include <color_fragment>',`#include <color_fragment>
      vec2 p=vWater.xz;vec3 view=normalize(vHaze);float far=length(vHaze);
      vec4 g1=texture2D(uGrain,p*.031+vec2(uTime*.010,uTime*.006)),g2=texture2D(uGrain,p*.047-vec2(uTime*.008,-uTime*.007)),g3=texture2D(uGrain,p*.0061+vec2(uTime*.0009));
      vec4 g4=texture2D(uGrain,p*.19+vec2(uTime*.030,-uTime*.022));
      float land=landAt(p),shallow=smoothstep(-11.2,-1.,land);
      // The cliffs stand between the low sun and parts of the lagoon.
      vec2 toKey=vec2(${keyDirection.x.toFixed(3)},${keyDirection.z.toFixed(3)});float shade=0.;
      for(int i=0;i<5;i++){float d=9.+float(i)*float(i)*5.5+float(i)*7.;shade=max(shade,smoothstep(-5.-d*.16,6.+d*.16,landAt(p+toKey*d+(g1.rb-.5)*9.)-d*${keyDirection.y.toFixed(3)}));}
      vec3 deep=mix(vec3(.012,.150,.185),vec3(.030,.330,.310),smoothstep(.25,.75,g3.b));
      vec3 body=mix(deep,vec3(.110,.520,.420),shallow*.75);
      body=mix(body,vec3(.014,.125,.185),shade*.62);
      body=mix(body,mix(vec3(.018,.050,.092),vec3(.030,.135,.150),shallow*.85),uNight);
      float web=min(g1.a,g2.a*1.15);
      float detail=1.-smoothstep(120.,420.,far);
      body+=vec3(.42,.62,.46)*web*detail*(1.-shade*.75)*(1.-uNight*.86)*(.55+shallow);
      vec2 tilt=((g1.rg-.5)*.11+(g2.gr-.5)*.09+(g4.rb-.5)*mix(.055,.02,uNight))*mix(1.,.35,smoothstep(60.,700.,far));
      vec3 up=normalize(vec3(tilt.x,1.,tilt.y)),bounce=reflect(view,up);bounce.y=max(bounce.y,.012);bounce=normalize(bounce);
      float flat2=max(length(bounce.xz),1e-4);
      vec3 sky=horizon(atan(bounce.x,-bounce.z),bounce.y/flat2*1100.+30.,4.5);
      float fresnel=.03+.80*pow(1.-max(dot(-view,up),0.),4.);
      vec3 colour=mix(body,sky*mix(1.,.62,uNight),clamp(fresnel,0.,mix(.70,.86,uNight)));
      // Gold sparks gather in drifts under the afternoon sun; at dusk the moon lays a silver road instead.
      float sunward=.35+.65*pow(max(dot(normalize(bounce.xz),normalize(uGlowDir.xz)),0.),2.);
      vec2 bed=p*.62,cell=floor(bed);float seed=hash(cell),blink=pow(max(0.,sin(uTime*(1.2+seed*1.8)+seed*40.)),7.);
      float star=(1.-smoothstep(.03,.15,length(fract(bed)-.5-(vec2(fract(seed*17.),fract(seed*53.))-.5)*.6)))*step(.50,seed)*blink*(1.-smoothstep(.25,.9,length(fwidth(bed))));
      float glitter=smoothstep(.46,.62,g4.g*(.55+g2.g))*smoothstep(90.,500.,far);
      colour+=(1.-uNight)*(1.-shade)*sunward*smoothstep(.30,.58,g3.r)*(star*vec3(3.4,2.1,.70)+glitter*vec3(.78,.50,.20));
      float road=pow(max(dot(bounce,uMoon),0.),90.);
      colour+=uNight*vec3(1.05,.80,.84)*(road*.55+pow(max(dot(normalize(bounce.xz),normalize(uMoon.xz)),0.),40.)*glitter*.16);
      if(uNight>.004){
        // Follow the mirrored ray over the map of lamps: each lantern leaves a broken streak.
        // Each step tests lamps of one height, at the distance where the mirrored ray reaches it.
        vec2 along=normalize(vHaze.xz);float ripple=texture2D(uGrain,vec2(dot(p,vec2(-along.y,along.x))*.030,dot(p,along)*.105-uTime*.012)).r;float climb=max(bounce.y/flat2,.03),sum=0.;
        for(int i=0;i<7;i++){float up2=1.5+float(i)*float(i)*1.6,d=min(up2/climb,260.);vec2 lamp=texture2D(uGlow,(p+bounce.xz/flat2*d-vec2(${GLOW_GRID.x.toFixed(1)},${GLOW_GRID.z.toFixed(1)}))/vec2(${GLOW_GRID.width.toFixed(1)},${GLOW_GRID.depth.toFixed(1)})).rg;sum+=lamp.r*exp(-abs(up2-lamp.g*${GLOW_GRID.height.toFixed(1)})*(.42/(1.+float(i)*.45)));}
        colour+=uNight*uLamp*sum*.30*(.12+1.5*smoothstep(.46,.70,ripple));
      }
      float coast=smoothstep(-6.5,-.6,land)*(1.-smoothstep(.3,1.3,land));
      float lace=smoothstep(.40,.66,g4.r*.55+g1.g*.45+.10*sin(uTime*.7+land*1.6));
      colour=mix(colour,mix(vec3(.92,.86,.74),vec3(.46,.40,.62),uNight)*(1.-shade*.45),coast*lace*.72);
      diffuseColor=vec4(colour,1.-smoothstep(${SEA.fadeStart.toFixed(1)},${SEA.radius.toFixed(1)},distance(p,vec2(${SEA.x.toFixed(1)},${SEA.z.toFixed(1)}))));
    `).replace('#include <fog_fragment>',`#include <fog_fragment>
      // Meet the painted shore in its own colour instead of the general haze. Several wide looks along the shore
      // average its detail away: a single one would be drawn out into rays across the water.
      vec2 out2=vWater.xz-vec2(${SEA.x.toFixed(1)},${SEA.z.toFixed(1)});float sail=length(out2),rim=smoothstep(480.,${SEA.fadeStart.toFixed(1)},sail),bearing=atan(out2.x,-out2.y);
      if(rim>0.){
        vec3 shoreColour=vec3(0.);for(int i=-1;i<2;i++)shoreColour+=horizon(bearing+float(i)*.09,-24.,5.9);
        gl_FragColor.rgb=mix(gl_FragColor.rgb,painted(shoreColour/3.),rim*rim*.92);
        gl_FragColor.rgb=shoreMist(gl_FragColor.rgb,fogColor,uHazeGlow,uGlowDir,normalize(vHaze),smoothstep(620.,1460.,sail));
      }`);
    s.fragmentShader=sparkGLSL+s.fragmentShader;
  };
  const lake=new T.Mesh(new T.CircleGeometry(SEA.radius,160),inAir(water,{lamp:false}));lake.rotation.x=-Math.PI/2;lake.position.set(SEA.x,SEA.level,SEA.z);lake.renderOrder=-2;lake.name='Painted sea fading into the horizon';scene.add(lake);

  scene.add(createWaterfalls(time,pointScale));
  return {count:FALL_SITES.length,dispose:()=>{shore.dispose();spare.dispose();}};
}
