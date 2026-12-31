// SPDX-License-Identifier: GPL-3.0-only — Copyright 2026 AIB Inc.
import { nativeShader } from './native-shader';

export const waterNoise = nativeShader<'float'>(`
fn waterNoise(p: vec2<f32>) -> f32 {
  let i=floor(p);let f=fract(p);let w=f*f*(3.0-2.0*f);
  let a=fract(sin(dot(i,vec2<f32>(127.1,311.7)))*43758.5453);
  let b=fract(sin(dot(i+vec2<f32>(1.0,0.0),vec2<f32>(127.1,311.7)))*43758.5453);
  let c=fract(sin(dot(i+vec2<f32>(0.0,1.0),vec2<f32>(127.1,311.7)))*43758.5453);
  let d=fract(sin(dot(i+vec2<f32>(1.0,1.0),vec2<f32>(127.1,311.7)))*43758.5453);
  return mix(mix(a,b,w.x),mix(c,d,w.x),w.y);
}`);

export const waterCloud = nativeShader<'float'>(`
fn waterCloud(p: vec2<f32>) -> f32 {
  return waterNoise(p)*.54+waterNoise(p*2.03+13.1)*.27+waterNoise(p*4.11-7.2)*.13+waterNoise(p*8.07)*.06;
}`, [waterNoise]);

// Approximate focusing by the local area change of a refracted wave field.
// Crossed swells form broken arcs; filter narrow folds as they recede.
export const causticField = nativeShader<'float'>(`
fn causticField(p: vec2<f32>, t: f32) -> f32 {
  let warp=vec2<f32>(sin(p.y*2.7+p.x+t*.36),cos(p.x*2.1-p.y-t*.44));
  let q=p+warp*.19;
  let a=sin(dot(q,vec2<f32>(3.7,1.4))+t*.48);
  let b=sin(dot(q,vec2<f32>(-1.8,5.1))-t*.52);
  let c=sin(dot(q,vec2<f32>(5.9,-3.6))+t*.66+a*.58);
  let d=sin(dot(q,vec2<f32>(3.6,6.8))+t*.59-b*.67);
  let shear=.24*a-.23*b-.18*c+.14*d;
  let det=(1.+.65*a+.08*b+.31*c+.08*d)*(1.+.09*a+.68*b+.11*c+.26*d)-shear*shear;
  let footprint=max(length(dpdx(p)),length(dpdy(p)));
  let width=.105+min(.5,footprint*2.);
  let focus=width*.105/(width*width+det*det);
  return mix(focus,.13,smoothstep(.065,.28,footprint));
}`);

// The distant floor and open water approach the same radiance along each view ray.
const waterColumn = nativeShader<'vec3'>(`
fn waterColumn(y: f32) -> vec3<f32> {
  let deep=mix(vec3<f32>(.001,.022,.048),vec3<f32>(.003,.082,.143),smoothstep(-.55,.07,y));
  return mix(deep,vec3<f32>(.018,.296,.36),smoothstep(.0,.79,y));
}`);

export const waterFog = nativeShader<'vec3'>(`
fn waterFog(c: vec3<f32>, p: vec3<f32>, eye: vec3<f32>, density: f32) -> vec3<f32> {
  let d = distance(p, eye);
  let farColor = waterColumn((p.y-eye.y)/max(d,.001));
  let transmission = exp(-d * vec3<f32>(density*2.05,density*.98,density*.79));
  return c * transmission + farColor * (1.0 - transmission);
}`, [waterColumn]);

const reefHaze = nativeShader<'vec3'>(`
fn reefHaze(c:vec3<f32>, reef:vec3<f32>, y:f32, fog:f32) -> vec3<f32> {
  let horizon=smoothstep(-.31,-.08,y)*(1.-smoothstep(.2,.49,y));
  let tint=reef*reef*vec3<f32>(.12,.36,.41)+vec3<f32>(.001,.009,.015);
  return mix(c,tint,horizon*.93*exp(-fog*11.));
}`);

// Narrow, moving ridges over the broader light pools, only on the sand.
const sandRidges = nativeShader<'float'>(`
fn sandRidges(p:vec2<f32>,t:f32) -> f32 {
  let warp = vec2<f32>(sin(p.y*2.0+p.x*.35+t*.42),cos(p.x*1.9-p.y*.3-t*.33));
  let q = p + warp*.34 + vec2<f32>(sin(p.y*3.1-p.x*1.2-t*.23),sin(p.x*2.8+p.y*1.1+t*.31))*.13;
  let cell = floor(q);
  let f = fract(q);
  var d1 = 8.0;
  var d2 = 8.0;
  for (var y = -1; y <= 1; y++) {
    for (var x = -1; x <= 1; x++) {
      let g = vec2<f32>(f32(x), f32(y));
      let h = fract(sin(vec2<f32>(dot(cell + g, vec2<f32>(127.1,311.7)), dot(cell + g, vec2<f32>(269.5,183.3)))) * 43758.5453);
      let v = g + .5 + .36 * sin(6.2831 * h + t * .55) - f;
      let d = dot(v, v);
      if (d < d1) { d2 = d1; d1 = d; } else { d2 = min(d2, d); }
    }
  }
  let blur=min(.18,max(length(dpdx(p)),length(dpdy(p)))*1.2);
  let width=.124+blur;
  let edge=(d2-d1)/max(.64,sqrt(d2)+sqrt(d1));
  return (1.-smoothstep(.0,width,edge))*(.124/width);
}`);

export const terrainShade = nativeShader<'vec3'>(`
fn terrainShade(reef:vec3<f32>, size: f32, whale: vec3<f32>, heading: vec3<f32>, gravel: vec3<f32>, relief: vec3<f32>, p: vec3<f32>, normal: vec3<f32>, eye: vec3<f32>, t: f32, strength: f32, fog: f32, shadow: f32) -> vec3<f32> {
  let n = normalize(normal+vec3<f32>(relief.x-.5,0.,.5-relief.y)*1.22);
  let sun = normalize(vec3<f32>(-.38,.9,-.18));
  let lit = max(dot(n,sun),0.0);
  let footprint=max(length(dpdx(p)),length(dpdy(p)));
  let drift=waterNoise(p.xz*.39);
  let silt=waterNoise(p.xz*1.8+drift);
  let profile=p.z*11.4+p.x*3.7+drift*6.0+silt*.48;
  let ripple=(sin(profile)+.34*sin(profile*2.0+.52))*(1.0-smoothstep(.06,.26,footprint));
  let grit=(waterNoise(p.xz*36.0)-.5)*(1.0-smoothstep(.009,.055,footprint));
  let sand=mix(vec3<f32>(.044,.137,.128),vec3<f32>(.19,.28,.215),drift*.67+silt*.33);
  let sediment=mix(.56,1.52,dot(gravel,vec3<f32>(.30,.55,.15)));
  let base=sand*sediment*vec3<f32>(.76,1.17,1.26)*(.28+lit*.72+ripple*.059+grit*.18);
  let coord=p.xz*.72+p.y*.22+waterNoise(p.xz*1.68+t*.085)*.16;
  let pool=causticField(coord,t);
  let ridges=sandRidges(coord,t)*(1.-smoothstep(.09,.35,footprint));
  let mask=waterNoise(p.xz*.26+vec2<f32>(t*.15,t*.09));
  let caustic=.52*pool+(.43+.27*pool)*ridges;
  let light=base*vec3<f32>(.77,1.11,1.13)*caustic*strength*lit*(.21+.96*smoothstep(.15,.89,mask));
  // A diffuse penumbra follows the projected spine across the sand.
  let offset=p.xz-whale.xz+sun.xz*(whale.y-p.y)/sun.y;
  let axis=normalize(heading.xz);
  let local=vec2<f32>(dot(offset,axis)*.26/size,dot(offset,vec2<f32>(-axis.y,axis.x))*.8/size);
  let shade=exp(-dot(local,local));
  let bed=waterFog((base*(1.-.36*shade)+light*(1.-.75*shade))*(1.0-shadow*.83),p,eye,fog);
  let y=normalize(p-eye).y;
  return mix(bed,reefHaze(waterColumn(y),reef,y,fog),smoothstep(40.,95.,distance(p,eye)));
}`, [waterNoise,causticField,sandRidges,waterFog,reefHaze]);

// Matte, mottled stone with subdued caustics and a dark contact edge in the sand.
export const rockShade = nativeShader<'vec3'>(`
fn rockShade(rock: vec3<f32>, bump: vec3<f32>, p: vec3<f32>, normal: vec3<f32>, eye: vec3<f32>, t: f32, strength: f32, fog: f32) -> vec3<f32> {
  let n=normalize(normal+1.34*bump);
  let mineral=waterCloud(p.xz*.85+vec2<f32>(p.y*.73,-p.y*.41));
  let weather=waterCloud(p.xy*1.6+vec2<f32>(p.z*.62,p.z*.37));
  let grain=waterNoise(p.xz*31.0+vec2<f32>(p.y*19.0,p.y*13.0))-.5;
  let grainFade=1.0-smoothstep(.02,.10,max(length(dpdx(p)),length(dpdy(p))));
  let pits=smoothstep(.23,.6,dot(rock,vec3<f32>(.3,.55,.15)));
  let crust=smoothstep(.49,.68,weather+grain*.11*grainFade);
  let algae=smoothstep(.46,.68,mineral)*smoothstep(-.15,.72,normal.y);
  var stone=mix(vec3<f32>(.18,.22,.24),vec3<f32>(.63,.56,.42),mineral);
  stone=mix(stone,vec3<f32>(.57,.22,.16),crust*.72);
  stone=mix(stone,vec3<f32>(.16,.32,.17),algae*.79);
  stone*=rock*(.23+1.09*pits)+grain*.15*grainFade;
  // Keep local stone contrast, letting the water supply most of its colour.
  stone=mix(vec3<f32>(dot(stone,vec3<f32>(.26,.65,.09))),stone,.23);
  let ground=-.45+sin(p.x*.11)*.2+sin(p.z*.08+p.x*.07)*.22;
  let contact=mix(.42,1.0,smoothstep(.0,.65,p.y-ground));
  let lit=.36+max(dot(n,normalize(vec3<f32>(-.38,.9,-.18))),0.0)*.64;
  let caustic=causticField(p.xz*.72+p.y*.22+waterNoise(p.xz*1.68+t*.085)*.16,t);
  let light=vec3<f32>(.09,.18,.16)*caustic*strength*max(n.y,.0)*.5;
  return waterFog((stone*lit*vec3<f32>(.86,.96,.98)+light)*contact,p,eye,fog);
}`, [waterCloud,waterNoise,causticField,waterFog]);

export const fishShade = nativeShader<'vec3'>(`
fn fishShade(p: vec3<f32>, normal: vec3<f32>, color: vec3<f32>, skin: vec2<f32>, part: f32, axis: vec3<f32>, variation: f32, eye: vec3<f32>, t: f32, fog: f32) -> vec3<f32> {
  let n = normalize(normal);
  let sun = normalize(vec3<f32>(-.38,.9,-.18));
  let view = normalize(eye-p);
  let halfway = normalize(sun+view);
  // Staggered scales stay attached to each body and fade below a pixel footprint.
  let height=cos(skin.y*6.283185);
  let grid=vec2<f32>(skin.x*46.+height*height*.94,skin.y*36.);
  let footprint=max(length(dpdx(grid)),length(dpdy(grid)));
  let resolved=1.-smoothstep(.26,1.,footprint);
  let body=(1.-step(.5,part))*(1.-smoothstep(.72,.81,skin.x));
  let flank=1.-smoothstep(.72,.99,abs(height));
  let row=floor(grid.y);
  let across=fract(grid.y)-.5;
  // A swept crescent is the exposed rear margin of the next scale.
  let swept=vec2<f32>(grid.x+fract(row*.5)-.92*across*across,grid.y);
  let cell=floor(swept);
  let local=fract(swept)-.5;
  let seed=fract(sin(dot(cell,vec2<f32>(127.1,311.7)))*43758.5453);
  let scales=body*flank*resolved;
  let tangent = normalize(axis-n*dot(axis,n)+vec3<f32>(.00001));
  let around = normalize(cross(n,tangent));
  // Only the thin exposed lip catches an extra glint. Keep the broad reflection
  // continuous across rows, with no hard step at the edge of a scale.
  let arc=1.-smoothstep(.27,.5,abs(across));
  let lip=arc*(1.-smoothstep(.0,.21,abs(local.x+.27)));
  let relief=(tangent*.048-around*across*.06)*lip;
  let micro=normalize(n+scales*(relief+tangent*(seed-.5)*.046));
  let diffuse=.31+.51*max(dot(n,sun),0.);
  let fresnel=pow(1.-min(1.,abs(dot(n,view))),3.);
  // The flank reflects cool open water, a narrow band of sky and a moving sun.
  // A turning school catches the light in patches, even below scale resolution.
  let mirror=reflect(-view,n);
  let wave=.065*sin(p.x*.93+p.z*.67+t*.82)+.04*sin(p.z*1.61-p.y*.52-t*1.27);
  let elevation=mirror.y+wave;
  let sky=smoothstep(.44,.83,elevation);
  let band=exp(-pow(abs(elevation-.38)*8.,2.));
  let sheen=pow(max(dot(n,halfway),0.),52.);
  let glint=pow(max(dot(micro,halfway),0.),205.);
  let pearl=mix(vec3<f32>(.62,.81,1.),vec3<f32>(.82,1.,.96),fresnel);
  let dorsal=smoothstep(.03,.97,height);
  let pigment=waterNoise(vec2<f32>(skin.x*18.,height*5.));
  let back=mix(vec3<f32>(.046,.145,.21),vec3<f32>(.008,.047,.096),dorsal);
  let belly=mix(vec3<f32>(.27,.337,.38),vec3<f32>(.105,.162,.206),smoothstep(-.88,.27,height));
  var coat=mix(belly,back,smoothstep(.09,.79,height+(pigment-.5)*.14));
  let stripe=height-.15-.055*sin(skin.x*4.);
  let line=(1.-smoothstep(.014,.139,abs(stripe)))*body;
  coat+=vec3<f32>(.12,.15,.17)*line;
  coat*=1.-dorsal*body*pigment*.23;
  coat*=1.+scales*((seed-.5)*.11+.09*lip);
  let gill=skin.x-.761-.047*height*height;
  let face=1.-smoothstep(.45,.69,abs(height));
  coat*=1.-.46*face*(1.-smoothstep(.002,.011,abs(gill)))*(1.-smoothstep(1.,3.,footprint));
  let reflectivity=(.26+.74*flank)*(1.-.7*dorsal);
  let reflected=mix(vec3<f32>(.019,.048,.076),vec3<f32>(.36,.49,.57),sky);
  // Thin iridescent layers shift hue with view and sun angle. The pigment
  // varies slowly along the flank, with a little variation per resolved scale.
  let thickness=1.15*variation+.78*sin(7.*skin.x+height*2.+variation)+.74*pigment;
  let phase=4.65+thickness+4.7*elevation-7.*(1.-abs(dot(n,view)))+scales*(seed-.5)*1.75;
  let spectrum=cos(vec3<f32>(phase)+vec3<f32>(0.,2.0944,4.1888));
  let film=body*flank*(.095+.22*sky+.19*band+.19*sheen)*(1.-smoothstep(1.2,6.,footprint));
  let nacre=vec3<f32>(1.)+spectrum*film;
  let flash=glint*mix(6.,3.6+seed*5.8,scales)*body;
  var c=(coat*diffuse+reflectivity*(reflected+pearl*band*.34))*nacre;
  c+=pearl*((sheen*.88+fresnel*.102+scales*lip*(.012+.12*sky)*(.35+seed))*nacre+flash);

  // Project the eye onto each cheek using the tapered head radius after scaling.
  // A virtual convex cornea reflects the scene without protruding geometry.
  let cheekX=(skin.x-.858)*.805;
  let eyeUV=vec2<f32>(cheekX*1.05,height*(.055-.29*cheekX)-.009)/.018;
  let radius=length(eyeUV);
  let aa=clamp(.53*max(length(dpdx(eyeUV)),length(dpdy(eyeUV))),.018,.6);
  if(part>.5){
    let rays=cos(44.*skin.x/max(.07,skin.x+skin.y));
    c=color*(.13+.17*abs(dot(n,sun))+.049*rays*resolved)+pearl*(.095*band+.13*sky+.065*fresnel);
  }else if(radius<1.7){
    let up=around*select(-1.,1.,skin.y<.5);
    let cornea=normalize(n+.78*(eyeUV.x*tangent+eyeUV.y*up));
    let socket=1.-smoothstep(.96-aa,1.12+aa,radius);
    let iris=1.-smoothstep(.84-aa,1.+aa,radius);
    let pupil=1.-smoothstep(.58-aa,.65+aa,length(eyeUV-vec2<f32>(.055,.035)));
    let silver=mix(vec3<f32>(.08,.13,.14),vec3<f32>(.55,.61,.51),smoothstep(-.7,.66,-eyeUV.y));
    let rim=mix(vec3<f32>(.012,.028,.046),c*.46,smoothstep(.0,.84,-eyeUV.y));
    var lens=mix(rim,silver*diffuse,iris);
    lens=mix(lens,vec3<f32>(.002,.006,.012),pupil);
    let catchlight=pow(max(0.,dot(cornea,halfway)),130.);
    let surface=smoothstep(.57,.92,reflect(-view,cornea).y);
    lens+=pearl*iris*(.14*surface+1.8*catchlight);
    c*=1.-.37*smoothstep(-.6,.65,eyeUV.y)*(1.-smoothstep(.98,1.68,radius));
    c=mix(c,lens,socket);
  }
  return waterFog(c,p,eye,fog);
}`, [waterFog,waterNoise]);

export const oceanShade = nativeShader<'vec3'>(`
fn oceanShade(p: vec3<f32>, eye: vec3<f32>, t: f32, strength: f32, reef: vec3<f32>, fog: f32) -> vec3<f32> {
  let d=normalize(p-eye);
  var c=reefHaze(waterColumn(d.y),reef,d.y,fog);
  let surfaceP=eye.xz+d.xz*(26.0-eye.y)/max(d.y,.035);
  // A continuous refracted surface replaces thresholded white cloud/foam patches.
  let footprint=max(length(dpdx(surfaceP)),length(dpdy(surfaceP)));
  let rippleFade=1.0-smoothstep(.4,3.0,footprint);
  let a=dot(surfaceP,vec2<f32>(.32,.18))+t*.72;
  let b=dot(surfaceP,vec2<f32>(-.21,.46))-t*.93;
  let wave=dot(surfaceP,vec2<f32>(.79,.53))+t*1.31+sin(a)*.35;
  let chop=waterNoise(surfaceP*1.23+t*.19)-.5;
  let slope=(vec2<f32>(.14,.08)*cos(a+chop)+vec2<f32>(-.065,.14)*cos(b)
    +vec2<f32>(.048,.032)*cos(wave+chop*2.4)+vec2<f32>(chop*.09,-chop*.11))*rippleFade;
  let refracted=normalize(d+vec3<f32>(slope.x,0.0,slope.y));
  let sunFacing=max(dot(refracted,normalize(vec3<f32>(-.38,.9,-.18))),0.0);
  let glow=pow(sunFacing,6.0);
  let glint=pow(sunFacing,110.0);
  let undulation=(sin(a)*.5+sin(b)*.3+sin(wave)*.2)*rippleFade;
  let surfaceColor=vec3<f32>(.01,.214,.282)+vec3<f32>(.011,.073,.076)*undulation
    +(vec3<f32>(.076,.29,.33)*glow+vec3<f32>(1.85,2.14,2.0)*glint)*strength;
  // Ripples break up the edge of the refracted sky seen from below.
  let capillary=waterCloud(surfaceP*vec2<f32>(1.3,3.7)+vec2<f32>(t*.21,-t*.35)+wave*.43);
  let incidence=refracted.y+(capillary-.5)*.32*rippleFade;
  let window=smoothstep(.61,.73,incidence);
  let sky=vec3<f32>(.21,.62,.66)*(.55+capillary*.75);
  let reflection=surfaceColor*(.56+.47*capillary);
  c=mix(c,reflection+sky*window*strength*.54,smoothstep(.12,.68,d.y));
  return c;
}`, [waterColumn,waterNoise,waterCloud,reefHaze]);

// Integrate a refracted sunlight field up to the first visible surface, at half resolution.
export const volumeLight = nativeShader<'vec3'>(`
fn volumeLight(end: vec3<f32>, eye: vec3<f32>, t: f32, strength: f32) -> vec3<f32> {
  let delta=end-eye;
  let ray=normalize(delta);
  let distance=min(length(delta),65.0);
  let stepSize=distance/20.0;
  let jitter=.25+.5*fract(sin(dot(ray.xy,vec2<f32>(12.9898,78.233)))*43758.5453);
  let sun=normalize(vec3<f32>(-.38,.9,-.18));
  // Concentrate the dazzling light toward the sun; side views retain fish silhouettes.
  let phase=.11+pow(max(dot(ray,sun),0.0),4.0)*1.15;
  let drift=vec2<f32>(-.42+sin(t*.27)*.12,-.18+cos(t*.23)*.08);
  var sum=0.0;
  for(var i=0;i<20;i++) {
    let travel=(f32(i)+jitter)*stepSize;
    let p=eye+ray*travel;
    let projected=p.xz+drift*(26.0-p.y);
    let q=projected+vec2<f32>(sin(projected.y*.31+t*.85),cos(projected.x*.27-t*.71))*.9;
    let wide=waterNoise(q*.19+vec2<f32>(t*.16,-t*.11));
    let fine=waterNoise(q*.64+vec2<f32>(t*.21,t*.14));
    // Refracted curtains sweep, widen and brighten locally without pulsing the whole screen.
    let curtain=pow(.5+.5*sin(q.x*.65+q.y*.24+t*.65+wide*2.0),3.0);
    let shimmer=.8+.2*sin(t*.8+q.x*.33-q.y*.2);
    let streak=pow(smoothstep(.2,.9,wide),1.4)*(.38+smoothstep(.2,.85,fine)*.95)*(.5+curtain*1.8)*shimmer;
    let below=1.0-smoothstep(24.0,29.0,p.y);
    sum+=streak*exp(-travel*.023)*exp(-max(26.0-p.y,0.0)*.018)*stepSize*below;
  }
  return vec3<f32>(.23,.76,.88)*sum*.047*phase*strength;
}`, [waterNoise]);
