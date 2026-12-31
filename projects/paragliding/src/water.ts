// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Water at two scales. Dreaming of the Amazon supplies the mirror view
// and crossed wave trains. Moonlit River supplies the slope distributions,
// unresolved variance and sun flecks. See SOURCE_NOTICE.md.
import * as T from 'three';
import {windGLSL} from '../runtime/wind';
import {air, type Environment} from './air';
import type {Alps} from './alps';
import {BRIENZ, THUN} from './relief';

const sheet=air+windGLSL+/* glsl */`
varying vec3 vPlace;
uniform mat4 uReflect;
uniform vec4 uHull;
uniform vec3 uImpact,uSeatEntry;
uniform sampler2D tPattern,tTexture,tRipple,tFroth,tChart,tBed,tReflection;

vec2 wavelets(vec2 p,vec2 flow){
  vec2 q=p+1.12*flow;
  vec2 drift=vec2(.006,.022)*uTime;
  mat2 turn=mat2(.8,.6,-.6,.8);
  q+=.32*(texture(tPattern,p*.047+drift*.49).rb-.5);
  float a=texture(tTexture,q*.037+drift).a-.5;
  float b=texture(tTexture,turn*q*.059-drift*.81).a-.5;
  float c=texture(tTexture,q.yx*.093+drift.yx*1.24).a-.5;
  return vec2(.23*a-.55*b+.63*c,a+.76*b+.16*c);
}
// Beckmann microfacets, using the variance of all slopes that fell
// within a pixel. A filtered wave still spreads the sun's reflection.
float glint(vec3 n,vec3 v,vec3 l,float a2){
  vec3 h=normalize(v+l);
  float nh=clamp(dot(n,h),1e-3,1.),nl=max(dot(n,l),0.),nv=max(dot(n,v),.03),c2=nh*nh;
  float d=exp((c2-1.)/(c2*a2))/(3.14159*a2*c2*c2);
  return d*min(1.,2.*nh*min(nv,nl)/max(dot(v,h),1e-3))/(4.*nv);
}
float points(vec2 p,float size){
  vec2 cell=floor(p/size);
  float when=windHash(cell),rate=windHash(cell+37.);
  float on=.5+.5*sin(6.2832*(when+uTime*(.57+1.42*rate)));
  on*=on*on;
  return on*on/.2256;
}
float variance(vec4 s){return max(0.,s.z-dot(s.xy,s.xy));}
void main(){
  vec3 p=vPlace, toEye=cameraPosition-p;
  float dist=length(toEye);
  vec3 v=toEye/dist;
  vec2 dx=dFdx(p.xz), dy=dFdy(p.xz);
  float span=max(length(dx),length(dy));
  vec2 mapUV=(p.xz+vec2(26000.,10000.))/vec2(34000.,12000.);
  vec2 chart=textureLod(tChart,mapUV,0.).rg*255.;
  if(chart.g<3.5) discard;
  float depth=sq(chart.r/15.);
  float shore=sq(chart.g*.2);

  // Wind streaks run hundreds of metres across the basin. Smaller wave
  // trains cross them. The last centimetres are the river's capillaries.
  mat2 turn=mat2(.84,.5426,-.5426,.84);
  vec2 q=p.xz-uTravel*.41;
  vec2 lakeWind=vec2(.61,-.7924);
  vec2 drift=vec2(dot(q,lakeWind),dot(q,lakeWind.yx*vec2(-1.,1.)));
  vec3 large=texture(tPattern,q*.000167).rgb;
  vec2 trail=(drift+large.rr*28.)*vec2(.00041,.0021);
  vec3 gust=texture(tPattern,trail,-.66).rgb;
  float airFlow=smoothstep(.204,.766,gust.r+.45*(large.b-.5));
  float blow=(.41+airFlow*.82)*uWind.z;
  float lost=.00095+.00104*blow;
  vec2 slope=vec2(0.);
  vec4 a=texture(tRipple,(p.xz-uTravel*.82)*vec2(.0032,.00187),-.96);
  float k=.008+.0055*blow;
  slope+=a.xy*k;lost+=sq(k)*variance(a);
  vec4 b=texture(tRipple,turn*(p.xz-uTravel*.55)*.017,-.78);
  k=.008+.0074*blow;
  slope+=b.xy*turn*k;lost+=sq(k)*variance(b);
  vec2 wake=texture(tPattern,drift*vec2(.0033,.014),-.72).rb-.5;
  if(dist<1400.){
    float near=1.-smoothstep(520.,1400.,dist);
    vec2 cap=wavelets(p.xz*.86,slope);
    vec4 chop=texture(tFroth,(turn*(p.xz-uTravel*.61))*vec2(.053,.027),-.39);
    k=(.016+.0042*blow)*near;
    slope+=chop.xy*turn*k;lost+=sq(k)*variance(chop);
    vec2 along=vec2(dot(p.xz,lakeWind),dot(p.xz,vec2(-lakeWind.y,lakeWind.x)));
    vec4 fine=texture(tRipple,vec2(along.x-.79*uTime,along.y*.54)/6.2,-.46);
    k=(.014+.007*blow)*near;
    slope+=cap*near*.099+(fine.x*lakeWind+fine.y*vec2(-lakeWind.y,lakeWind.x)*.54)*k;
    lost+=sq(k)*variance(fine);
    vec4 s=texture(tRipple,(p.xz-uTravel*.16)/1.36,-.55);
    k=.013*min(2.5,blow*gustAt(p.xz))*near;
    slope+=s.xy*k;lost+=sq(k)*variance(s);
  }
  // Bow and quarter waves radiate from the moving hull. The same
  // disturbances bend the reflection, catch sunlight and lift foam.
  float froth=0.,hullShade=0.;
  vec2 rel=p.xz-uHull.xy;
  if(dot(rel,rel)<48400. && dot(uHull.zw,uHull.zw)>.5){
    vec2 dir=uHull.zw,side=vec2(-dir.y,dir.x);
    float aft=23.8-dot(rel,dir),X=dot(rel,side),crossing=abs(X);
    float bow=4.3*(1.-exp(-max(0.,aft)*.146));
    float margin=crossing-bow;
    float envelope=smoothstep(-3.,3.,aft)*(1.-smoothstep(36.,52.,aft));
    hullShade=envelope*(1.-smoothstep(.12,3.24,margin));
    vec4 cap=texture(tFroth,vec2(X,aft-uTime*4.1)*vec2(.156,.069));
    float run=max(aft,0.);
    float damper=(1.-smoothstep(66.,203.,run))*smoothstep(-2.8,2.3,aft);
    float width=.56+.034*run;
    float front=crossing-1.16-.291*run;
    float quarter=crossing-3.17-.273*max(0.,aft-43.);
    float a=exp(-sq(front/width))*damper;
    float b=exp(-sq(quarter/width))*smoothstep(30.,54.,run)*damper;
    float impact=exp(-sq(margin/(.83+.31*cap.x)))*envelope;
    float waves=(.17*sin(front*2.4)*a+.108*sin(quarter*3.26)*b+.057*impact);
    slope+=waves*(sign(X)*side+dir*.31)+cap.xy*.066*(impact+a+b);
    lost+=.017*(a+b+impact);
    froth=sat((a*.58+b*.63+impact)*smoothstep(-1.14,.71,cap.a+.53*cap.y));
  }
  // Feet enter first, then the harness. Both events disturb the reflected
  // sky, with a short trail of broken foam between them.
  float age=uImpact.z;
  if(age>0. && dist<48.){
    vec2 path=uPilot.xz-uImpact.xy;
    vec2 local=p.xz-uImpact.xy;
    float along=sat(dot(local,path)/max(.001,dot(path,path)));
    float trailDist=length(local-path*along);
    vec4 bubbles=texture(tFroth,local*.32-uTravel*.086);
    float trailAge=max(0.,age-along*min(age,1.1));
    float wash=exp(-sq(trailDist/(.36+.42*trailAge)))*exp(-.81*trailAge);
    for(int i=0;i<2;i++){
      float t=age-uSeatEntry.z*float(i);
      vec2 rad=local-uSeatEntry.xy*float(i);
      float r=length(rad),front=r-2.07*t+.065*bubbles.x;
      float crest=smoothstep(0.,.16,t)*exp(-sq(front/(.38+.27*t)))*exp(-.57*t);
      slope+=rad/max(r,.01)*sin(12.*front)*crest*.39;
      wash+=crest*.66;
    }
    slope+=bubbles.xy*wash*.082;
    froth=sat(froth+wash*smoothstep(-1.1,.6,bubbles.a+bubbles.x*.57));
    lost+=.022*wash;
  }
  vec3 n=normalize(vec3(-slope.x,1.,-slope.y));
  if(dot(n,v)<.06)n=normalize(n+v*(.06-dot(n,v)));
  float nv=max(.025,dot(n,v));
  float fresnel=.062+.938*pow(1.-nv,3.58);
  vec4 uv=uReflect*vec4(p,1.);
  vec2 coord=uv.xy/uv.w*.5+.5;
  vec2 spread=vec2(.118,.226)*(.57+fresnel);
  vec2 offset=(slope+wake*.024)*spread;
  vec3 mirror=textureLod(tReflection,clamp(coord+offset,.0001,.9999),clamp(log2(1.+lost*93.),0.,3.)).rgb;

  // Water absorbs reds rapidly. A thin, mineral-rich surface layer
  // turns the deep trough turquoise. The shelf is green and bright.
  float sun=openSky(p)*shadow(p)*contact(p)*(1.-.92*wingShadow(p));
  float stream=.69*large.r+.31*gust.r;
  float sediment=clamp(.5+1.2*(large.r-.5)+.43*(large.b-.5),.05,1.);
  float edge=(1.-smoothstep(18.,335.,shore))*.42+.58*(1.-smoothstep(7.,112.,depth));
  vec3 clear=mix(vec3(.001,.106,.168),vec3(.004,.284,.318),sediment);
  clear=mix(clear,vec3(.012,.452,.389),edge);
  if(p.y<560.)clear*=vec3(.67,.67,.91);
  clear*=.855+.183*stream+.099*airFlow+.221*wake.x-.52*slope.y;
  vec3 through=clear*(uFill*.98+uBeam*sun*max(uSun.y,.185));
  if(depth<21. || shore<25.){
    vec2 wet=p.xz+refract(-v,n,.751).xz*min(depth,4.);
    vec3 shingle=texture(tBed,wet*.143).rgb;
    vec3 sand=mix(vec3(.433,.536,.311),shingle*vec3(.98,1.27,1.08),.67);
    float optical=depth/max(.65,nv);
    vec3 keep=exp(-vec3(.71,.185,.261)*optical);
    vec4 caustic=texture(tPattern,wet*.028+slope*.045+uTime*.0018);
    sand+=vec3(.32,.29,.193)*pow(1.-caustic.a,6.);
    through=mix(through,sand*(uFill+sun*uBeam*.61),keep);
    float crest=sin(shore*1.36-uTime*2.91+3.7*gust.r);
    float wash=1.-smoothstep(.2,2.4+crest,shore);
    vec4 lace=texture(tFroth,wet*.15-uTravel*.044);
    through+=vec3(.62,.68,.69)*wash*smoothstep(-.67,.92,lace.a);
  }

  float reflectance=sat(.104+fresnel*.872+.063*airFlow+.155*(gust.b-.5)-.054*edge+.52*(slope.x-.69*slope.y));
  // At grazing angles one sample spans the last few metres of a
  // shore. Occlusion along that edge stops the sky leaking under cliffs.
  float bank=(1.-smoothstep(.001,.046,v.y))*(1.-smoothstep(2.,min(230.,8.+1.68*span),shore));
  vec3 col=mix(through,mirror,reflectance*(1.-.76*bank));
  col*=1.-.34*bank;
  float level=log2(max(span/.011,1.)),sz=.011*exp2(floor(level));
  float sparkle=mix(points(q,sz),points(q,2.*sz),fract(level));
  float glitter=glint(n,v,uSun,lost);
  float broad=glint(n,v,uSun,lost*4.6);
  float side=1.-sat(dot(normalize(v+uSun),v));
  float reflectSun=.021+.979*pow(side,5.);
  float spark=3.14159*sun*reflectSun*(.36*glitter*mix(1.,sparkle,.84)+.172*broad);
  col+=uBeam*spark*(1.-bank)/(1.+spark*.125);
  col*=1.-.673*hullShade;
  col=mix(col,vec3(.93,.984,1.06)*(uFill+.62*sun*uBeam),froth*.94);
  gl_FragColor=vec4(grade(haze(col,p)),1.);
  #include <colorspace_fragment>
}`;

export class Lakes extends T.Group {
  private readonly camera=new T.PerspectiveCamera();
  private readonly projection=new T.Matrix4();
  private readonly map=new T.WebGLRenderTarget(640,384,{
    generateMipmaps:true, minFilter:T.LinearMipmapLinearFilter,magFilter:T.LinearFilter,
  });
  private readonly forward=new T.Vector3();
  private readonly view=new T.Frustum();
  private readonly vp=new T.Matrix4();
  private readonly extents:T.Box3[]=[];
  private readonly env:Environment;
  private readonly world:T.Scene;
  private readonly alps:Alps;
  private lastEye=new T.Vector3(Infinity,0,0);
  private lastTurn=new T.Quaternion();
  private lastTime=-1;
  private lastLight=-1;
  private lastFov=0;
  private lastAspect=0;

  constructor(scene:T.Scene,env:Environment,alps:Alps){
    super();
    this.world=scene;
    this.env=env;
    this.alps=alps;
    const material=new T.ShaderMaterial({
      uniforms:{...env,tReflection:{value:this.map.texture},uReflect:{value:this.projection}},
      polygonOffset:true,polygonOffsetUnits:-8,polygonOffsetFactor:-1,fragmentShader:sheet,
      vertexShader:/* glsl */`
        varying vec3 vPlace;
        void main(){
          vPlace=(modelMatrix*vec4(position,1.)).xyz;
          gl_Position=projectionMatrix*viewMatrix*vec4(vPlace,1.);
        }`,
    });
    const basin=(x:number,z:number,level:number,width:number,depth:number)=>{
      const plane=new T.Mesh(new T.PlaneGeometry(width,depth).rotateX(-Math.PI/2),material);
      plane.position.set(x,level+.33,z);
      // Where the chart has water, this opaque pass already includes the
      // refracted bed. Write its depth before shading distant terrain so
      // the hidden lake floor doesn't run the whole alpine land shader.
      plane.renderOrder=-1;
      this.extents.push(new T.Box3().setFromObject(plane));
      this.add(plane);
    };
    basin(0,-5500,BRIENZ,14500,9000);
    basin(-17400,-4000,THUN,17200,12000);
    scene.add(this);
  }
  dispose(){this.map.dispose()}
  // Mirror the eye and its reference frame. Retain that frame's projection
  // even between updates. Otherwise the mountains slip as the pilot turns.
  reflect(renderer:T.WebGLRenderer,eye:T.PerspectiveCamera,pilot:T.Scene,low=false){
    const {env,camera,projection,map}=this;
    this.view.setFromProjectionMatrix(this.vp.multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse));
    const [east,west]=this.extents;
    if(!this.view.intersectsBox(east)&&!this.view.intersectsBox(west))return;
    const a=eye.position, t=env.uTime.value;
    const sun=env.uLight.value.y+env.uLight.value.z*2;
    const altitude=Math.min(east.distanceToPoint(a),west.distanceToPoint(a));
    if(map.width===(low?336:736) && altitude>79 && Math.abs(t-this.lastTime)<(low?.53:.17) && sun===this.lastLight
       && this.lastEye.distanceToSquared(a)<Math.max(low?9:1,altitude*.017)**2
       && this.lastTurn.angleTo(eye.quaternion)<.047 && Math.abs(this.lastFov-eye.getEffectiveFOV())<.42
       && this.lastAspect===eye.aspect)return;
    this.lastEye.copy(a);this.lastTurn.copy(eye.quaternion);
    this.lastLight=sun;this.lastTime=t;this.lastFov=eye.getEffectiveFOV();this.lastAspect=eye.aspect;
    const border=1.14;
    const width=low?336:736;
    map.setSize(width,Math.min(width,Math.ceil(width/eye.aspect)));
    const plane=(east.distanceToPoint(a)<=west.distanceToPoint(a)?BRIENZ:THUN)+.33;
    camera.position.copy(a);
    camera.position.y=2*plane-a.y;
    eye.getWorldDirection(this.forward);
    this.forward.y*=-1;
    camera.up.set(0,1,0).applyQuaternion(eye.quaternion);
    camera.up.x*=-1;camera.up.z*=-1;
    camera.lookAt(this.forward.add(camera.position));
    camera.projectionMatrix.copy(eye.projectionMatrix);
    camera.projectionMatrix.elements[0]/=border;
    camera.projectionMatrix.elements[5]/=border;
    camera.updateMatrixWorld();
    projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    const old=renderer.getRenderTarget();
    this.visible=false;
    env.uMirror.value=plane;
    this.alps.update(camera,Math.max(70,Math.abs(a.y-plane)),low?36:65,true);
    renderer.setRenderTarget(map);
    renderer.clear();
    renderer.render(this.world,camera);
    if(altitude<180){
      // The pilot's meshes live in a metre-scale reference frame.
      camera.position.sub(env.uPilot.value);
      camera.updateMatrixWorld();
      renderer.render(pilot,camera);
    }
    renderer.setRenderTarget(old);
    env.uMirror.value=0;
    this.visible=true;
  }
}
