// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// All distances are in metres. HDR alpha holds signed distance (negative for water).
struct Camera { eye:vec4f, right:vec4f, up:vec4f, forward:vec4f, lens:vec4f }
struct Frame { cam:Camera, old:Camera, sun:vec4f, resolution:vec4f, energy:f32, steering:f32, lap:f32, duration:f32, needles:vec2f, readings:vec2f, bridge:f32 }
@group(0) @binding(0) var<uniform> frame:Frame;
@group(0) @binding(1) var filtered:sampler;
@group(0) @binding(2) var leaves:texture_2d_array<f32>;
@group(0) @binding(3) var atlas:texture_depth_2d;
@group(0) @binding(4) var pcf:sampler_comparison;
@group(0) @binding(5) var environment:texture_2d<f32>;
@group(0) @binding(6) var raw:texture_2d<f32>;
@group(0) @binding(7) var history:texture_2d<f32>;
@group(0) @binding(8) var rear:texture_2d<f32>;
@group(0) @binding(9) var mountainMap:texture_storage_2d<rgba16float,write>;
@group(0) @binding(10) var ridges:texture_2d<f32>;
@group(0) @binding(11) var aggregate:texture_2d<f32>;
@group(0) @binding(12) var tiled:sampler;
@group(0) @binding(13) var dials:texture_2d<f32>;
const arc=select(3.2,6.2831853,lakeside);
const skyLight=vec3f(.324,.429,.586);
const mist=vec3f(.183,.194,.24);
fn solarColour()->vec3f{
  return mix(vec3f(4.5,1.54,.57),vec3f(5.43,4.19,2.03),smoothstep(.017,.226,frame.sun.y));
}
fn sunlight()->vec3f{return solarColour()*frame.energy;}
fn sq(x:f32)->f32{return x*x;}
fn hash(p:vec2f)->f32{
  var q=fract(p.xyx*vec3f(.1031,.103,.0973));
  q+=vec3f(dot(q,q.yzx+33.33));
  return fract((q.x+q.y)*q.z);
}
fn noise(p:vec2f)->f32{
  let a=floor(p);
  var f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(hash(a),hash(a+vec2f(1,0)),f.x),mix(hash(a+vec2f(0,1)),hash(a+1.),f.x),f.y);
}
fn fbm(p:vec2f,count:i32)->f32{
  var q=p;
  var y=0.;
  var a=.5;
  for(var i=0;i<count;i++){
    y+=a*noise(q);
    q=vec2f(.8*q.x-.6*q.y,.6*q.x+.8*q.y)*2.07+15.6;
    a*=.5;
  }
  return y;
}
struct Screen { @builtin(position) pos:vec4f, @location(0) uv:vec2f }
@vertex fn screen(@builtin(vertex_index) i:u32)->Screen{
  let uv=vec2f(f32((i<<1u)&2u),f32(i&2u));
  return Screen(vec4f(uv*vec2f(2,-2)+vec2f(-1,1),.999999,1),uv);
}
fn ray(uv:vec2f)->vec3f{
  let c=frame.cam;
  let p=(uv*2.-1.)*c.lens.xy+c.lens.zw;
  return normalize(c.forward.xyz+c.right.xyz*p.x-c.up.xyz*p.y);
}
fn project(c:Camera,p:vec3f)->vec2f{
  return .5+.5*(vec2f(dot(p,c.right.xyz),-dot(p,c.up.xyz))/max(.001,dot(p,c.forward.xyz))-c.lens.zw)/c.lens.xy;
}
fn mountains(p:vec2f)->f32{
  let delta=(p-vec2f(-.096,2.35))*vec2f(1.05,1.35);
  let peak=max(0.,.74-length(delta)*.92)+max(0.,.26-length(p-vec2f(.54,2.53))*.6);
  // A saddle between two alpine spurs frames the setting sun over the lake.
  let west=max(0.,.564-length((p-vec2f(-1.64,2.35))*vec2f(1.23,.93)));
  let shoulder=max(0.,.387-length((p-vec2f(-.714,2.62))*vec2f(1.25,.96)));
  let base=.065+.28*smoothstep(-1.9,.2,p.x);
  var q=p*3.15;
  var v=0.;
  var amp=.28;
  for(var i=0;i<8;i++){
    let ridge=1.-abs(2.*noise(q)-1.);
    v+=amp*(ridge*ridge-.42);
    amp*=.48;
    q=vec2f(.87*q.x+.49*q.y,.87*q.y-.49*q.x)*2.06;
  }
  return max(.016,(base+peak+max(west,shoulder)+v)*(.09+.84*smoothstep(1.1,2.2,p.y))*.603);
}
// One work item per azimuth. Store visible slopes front-to-back, once, then
// relight the normals on demand without tracing every pixel of sky again.
@compute @workgroup_size(64)
fn peaks(@builtin(global_invocation_id) gid:vec3u){
  let size=textureDimensions(mountainMap);
  let a=((f32(gid.x)+.5)/f32(size.x)-.5)*arc;
  let d=vec2f(sin(a),cos(a));
  var y=0u;
  for(var i=0;i<1120;i++){
    let t=1.11+f32(i)*.00342;
    var p=d*t;
    if(lakeside){
      // Wrap the alpine skyline around the basin, with different ridges on
      // the return shore and a notch in the west for the setting sun.
      p.y=abs(p.y);
      if(d.y<0.){p.x+=.68*d.y;}
    }
    let h=mountains(p);
    let top=min(size.y,u32(atan(h/t)*f32(size.y)/.4));
    if(top<=y){continue;}
    let k=vec2f(.001,0.);
    let n=normalize(vec3f(mountains(p-k)-mountains(p+k),.002,mountains(p-k.yx)-mountains(p+k.yx)));
    for(;y<top;y++){
      textureStore(mountainMap,vec2u(gid.x,y),vec4f(n,t));
    }
  }
}
@fragment fn panorama(s:Screen)->@location(0) vec4f{
  let a=(s.uv.x-.5)*arc;
  let e=s.uv.y*.8;
  let d=vec3f(sin(a)*cos(e),sin(e),cos(a)*cos(e));
  let radius=length(d-frame.sun.xyz);
  let haze=mix(vec3f(1.72,.623,.226),vec3f(.847,.361,.442),smoothstep(.03,.53,radius));
  var c=mix(haze,vec3f(.11,.227,.522),1.-exp(-e*5.5));
  let p=d.xz/(e+.025)*vec2f(1.25,2.6);
  let skyAngle=select(a,asin(sin(a))+.44*min(d.z,0.),lakeside);
  let wisps=fbm(vec2f(skyAngle*5.,e*32.)+fbm(p*.58,5)*1.5,7);
  let cirrus=fbm(p*.85+fbm(.71*p,5)*1.3,7)+.31*(wisps-.47);
  let cover=smoothstep(.409,.611,cirrus)*smoothstep(.026,.218,e);
  let cloud=mix(vec3f(2.51,1.03,.593),vec3f(.282,.197,.33),smoothstep(.436,.684,cirrus));
  c=mix(c,cloud,.88*cover);
  c+=vec3f(.72,.31,.18)*smoothstep(.56,.77,wisps)*(1.-cover)*smoothstep(.055,.19,e);
  c+=vec3f(1,.625,.298)*(.007/(.002+radius*radius)+1.62*exp(-radius*6.))*(1.-.59*cover);
  c+=vec3f(36,27,16)*(1.-smoothstep(.010,.012,radius));
  let slope=textureSampleLevel(ridges,filtered,s.uv*vec2f(1,2),0);
  if(slope.a>.5&&e<.4){
    let h=slope.a*tan(e);
    let folds=fbm(vec2f(117.*skyAngle,31.*e)+slope.a*8.,4);
    let snow=smoothstep(.264,.401,h+.164*(slope.y-.57)+.104*(folds-.41));
    let l=saturate(dot(slope.xyz,frame.sun.xyz));
    let facet=vec3f(.086,.077,.11)*(.37+1.31*folds);
    let rock=mix(facet,vec3f(.83,.76,.75),snow)*(skyLight*(.54+.41*slope.y)+solarColour()*l*.51);
    let air=vec3f(.238,.225,.334)+vec3f(1,.49,.21)*.043/(.055+radius);
    c=mix(rock,air,1.-exp(-.125*slope.a-.68*exp(-h*7.)));
    c+=vec3f(.134,.091,.076)*exp(-sq((e-.069)*31.))*(.28+wisps);
  }
  for(var i=0;i<3;i++){
    let angle=skyAngle+17.81*f32(i);
    let woods=fbm(vec2f(angle*78.,e*17.+24.),5);
    let hill=fbm(vec2f(angle*(4.+2.8*f32(i)),1.2),7);
    let tree=angle*(586.-104.*f32(i));
    let crown=1.-abs(2.*fract(tree)-1.);
    let pine=crown*(.0024+.0097*hash(vec2f(floor(tree),2.6)));
    let line=pine+.0033*noise(vec2f(angle*1098.,e*568.));
    let ridge=hill*array<f32,3>(.129,.08,.041)[i]-.012;
    let height=ridge+line;
    let trees=mix(vec3f(.027,.041,.066),vec3f(.12,.094,.079),woods)*(.55+.68*woods);
    let veil=vec3f(.092,.115,.171)+vec3f(1,.48,.203)*(.028/(.077+abs(a+.424)));
    let fog=exp(-sq((e-ridge*.36-.004*woods)*92.));
    let bank=trees*(.47+.53*smoothstep(-.014,height,e))+veil*(.96-.34*f32(i)+.4*fog);
    c=mix(c,bank,1.-smoothstep(height-.00053,height+.00053,e));
  }
  return vec4f(c,1);
}
fn landscape(d:vec3f)->vec3f{
  let uv=vec2f(.5+atan2(d.x,d.z)/arc,asin(clamp(d.y,-1.,1.))/.8);
  let colour=textureSampleLevel(environment,filtered,uv,0).rgb;
  return colour*(1.+(frame.energy-1.)*(.14+.42*pow(saturate(dot(d,frame.sun.xyz)),14.)));
}
@fragment fn sky(s:Screen)->@location(0) vec4f{
  return vec4f(landscape(ray(s.uv)),1000);
}

// A seamless, mipmapped surface tile. Bake the fractured cells and small
// facets once so a grazing view down the road can filter them anisotropically.
fn tileNoise(uv:vec2f,count:f32)->f32{
  let p=fract(uv)*count;
  let a=floor(p);
  let b=(a+1.)%vec2f(count);
  let f=smoothstep(vec2f(0),vec2f(1),fract(p));
  return mix(mix(hash(a),hash(vec2f(b.x,a.y)),f.x),mix(hash(vec2f(a.x,b.y)),hash(b),f.x),f.y);
}
@fragment fn geology(s:Screen)->@location(0) vec4f{
  let uv=s.uv;
  let pebbles=tileNoise(uv,219.);
  let grit=tileNoise(uv,486.);
  let sand=hash(s.pos.xy);
  let rock=.48*tileNoise(uv,27.)+.31*tileNoise(uv,59.)+.21*tileNoise(uv,117.);
  let offset=vec2f(rock,tileNoise(uv+13.57,23.))-.5;
  let cell=fract(uv+.025*offset+.004*pebbles)*5.;
  var first=4.;
  var second=4.;
  for(var i=0;i<9;i++){
    let step=vec2f(f32(i%3),f32(i/3))-1.;
    let key=(floor(cell)+step+5.)%vec2f(5);
    let seed=vec2f(hash(key),hash(key+79.));
    let v=step+.14+.72*seed-fract(cell);
    let d=dot(v,v);
    second=min(second,max(d,first));
    first=min(first,d);
  }
  let separation=sqrt(second)-sqrt(first);
  let cracks=1.-smoothstep(.004,.042,separation);
  let h=.37*rock+.31*pebbles+.2*grit+.12*sand-.15*cracks;
  let slope=vec2f(dpdx(h),dpdy(h));
  let chips=smoothstep(.63,.86,.73*pebbles+.27*grit);
  return vec4f(.5-2.4*slope,.5+(h-.5)*1.86+.24*chips,cracks);
}
struct Vertex {
  @location(0) p:vec4f, @location(1) n:vec4f, @location(2) uv:vec2f,
  @location(3) root:vec4f, @location(4) angle:vec4f, @location(5) farPoint:vec3f
}
struct Raster {
  @builtin(position) pos:vec4f, @location(0) world:vec3f, @location(1) normal:vec3f,
  @location(2) uv:vec2f, @location(3) @interpolate(flat) kind:u32, @location(4) tint:f32
}
fn rotate(v:vec3f,r:vec2f)->vec3f{
  return vec3f(v.x*r.x-v.z*r.y,v.y,v.x*r.y+v.z*r.x);
}
// sun.w is the tangent of the stepped angle used to draw the atlas, not of sun.y.
fn shadowUV(p:vec3f)->vec3f{
  let u=dot(p.xz,vec2f(.911,.4116));
  let z=dot(p.xz,vec2f(-.4116,.911));
  if(lakeside){
    return vec3f((u+810.)/1050.,(86.-p.y+frame.sun.w*(z+360.))/(129.+1160.*frame.sun.w),(820.-z)/1230.);
  }
  return vec3f((u+70.)/540.,(66.-p.y+frame.sun.w*z)/(110.+930.*frame.sun.w),(990.-z)/1150.);
}
@vertex fn scene(v:Vertex)->Raster{
  // Use one weight across the entire tree, including the outermost tips.
  // This shares the CPU's longitudinal culling distance across the lap seam.
  let range=select(abs(v.root.z-frame.cam.eye.z),distance(v.root.xz,frame.cam.eye.xz),lakeside);
  let farWeight=smoothstep(.5,1.,range*v.angle.w);
  let local=mix(v.p.xyz,v.farPoint,farWeight);
  let world=v.root.xyz+v.root.w*rotate(local,v.angle.xy);
  let p=world-frame.cam.eye.xyz;
  let z=dot(p,frame.cam.forward.xyz);
  let xy=(vec2f(dot(p,frame.cam.right.xyz),-dot(p,frame.cam.up.xyz))-frame.cam.lens.zw*z)/frame.cam.lens.xy;
  return Raster(vec4f(xy.x,-xy.y,z-.08,z),world,rotate(v.n.xyz,v.angle.xy),v.uv,u32(v.p.w),v.n.w*v.angle.z);
}
@vertex fn shadow(v:Vertex)->Raster{
  let q=shadowUV(v.root.xyz+v.root.w*rotate(v.p.xyz,v.angle.xy));
  return Raster(vec4f(q.xy*vec2f(2,-2)+vec2f(-1,1),q.z,1),q,v.n.xyz,v.uv,u32(v.p.w),1.);
}
fn cutout(v:Raster,dx:vec2f,dy:vec2f)->f32{
  let a=textureSampleGrad(leaves,filtered,v.uv,v.kind-3u,dx,dy).r;
  if(a<select(.47,.524,v.kind==3u)){discard;}
  return a;
}
@fragment fn shadowMask(v:Raster){
  let dx=dpdx(v.uv);
  let dy=dpdy(v.uv);
  if(v.kind==3u||v.kind==4u){_=cutout(v,dx,dy);}
}
fn onRoute(p:vec3f)->vec3f{
  if(lakeside){return p;}
  return vec3f(p.xy,p.z-frame.lap*floor(p.z/frame.lap));
}
fn lit(p:vec3f,bias:f32)->f32{
  let q=shadowUV(onRoute(p));
  return textureSampleCompareLevel(atlas,pcf,q.xy,q.z-bias/1150.);
}
fn lacquer(n:vec3f,d:vec3f,rough:f32)->vec3f{
  let h=normalize(frame.sun.xyz-d);
  let nh=saturate(dot(h,n));
  let spec=.25*sq(rough)/sq(1.+nh*nh*(sq(rough)-1.));
  let f=.035+.965*pow(1.-saturate(dot(-d,h)),5.);
  return sunlight()*spec*f*saturate(dot(n,frame.sun.xyz))/(saturate(dot(-d,n))+rough);
}
@fragment fn surface(v:Raster)->@location(0) vec4f{
  let p=onRoute(v.world);
  let n=normalize(v.normal);
  let d=normalize(v.world-frame.cam.eye.xyz);
  let dist=distance(v.world,frame.cam.eye.xyz);
  let uv=select(v.uv,vec2f(v.uv.x,p.z),v.kind==1u&&!lakeside);
  let dx=dpdx(uv);
  let dy=dpdy(uv);
  let wx=dpdx(p);
  let wy=dpdy(p);
  // Let the lake or the sky show through beyond the mist. Distant
  // geometry must not project a flat section of panorama over the water.
  if(lakeside&&v.kind!=10u&&dist>224.){discard;}
  let t=v.tint;
  let sun=frame.sun.xyz;
  var visibility=lit(p,.24);
  if(v.kind<=1u){
    // Jitter the sunlight footprint across the same sequence as the camera.
    let offset=(frame.cam.lens.zw*frame.resolution.xy)/frame.cam.lens.xy;
    let size=1./vec2f(textureDimensions(atlas));
    let uvz=shadowUV(p);
    let uvLight=uvz.xy+offset*size*.39*(1.-frame.bridge);
    let bias=1.35/1150.;
    visibility=0.;
    for(var i=0;i<4;i++){
      let tap=vec2f(f32(i%2),f32(i/2))-.5;
      visibility+=.25*textureSampleCompareLevel(atlas,pcf,uvLight+tap*size*(1.+.36*frame.bridge),uvz.z-bias);
    }
  }
  let incident=sunlight()*visibility;
  let ndl=saturate(dot(sun,n));
  var c:vec3f;
  switch v.kind {
    case 1u: {
      let x=abs(uv.x);
      let st=uv*vec2f(2.4,.87);
      let wash=fbm(st*.53,4);
      let fine=textureSampleGrad(aggregate,tiled,uv*.29,dx*.29,dy*.29);
      let coarse=textureSampleGrad(aggregate,tiled,p.xz*.113,wx.xz*.113,wy.xz*.113);
      let grit=(fine.b-.52)+.46*(coarse.b-.52);
      let rut=abs(abs(x-1.76+.067*(wash-.5))-.83);
      let track=1.-smoothstep(.078,.38,rut+.09*grit);
      let streaks=fbm(uv*vec2f(14.,.41),3);
      let patchy=fbm(uv*vec2f(3.15,.818),4);
      let tar=coarse.a*smoothstep(.47,.63,wash+.13*grit);
      let fractures=fine.a*smoothstep(.59,.72,patchy+.14*streaks);
      let wet=smoothstep(.27,.74,wash+.17*track+.24*grit-.08*streaks);
      let albedo=(.083-.024*track+.014*wash)*(1.-.29*wet)*(.48+.84*patchy+.32*streaks);
      var road=albedo*vec3f(.92,.924,.986)*max(.27,1.+1.41*grit);
      let edge=min(.1,abs(dx.x)+abs(dy.x))+.001;
      let line=1.-smoothstep(.054-edge,.054+edge,abs(x-.107)+grit*.032);
      let side=1.-smoothstep(.059-edge,.059+edge,abs(x-3.53)+grit*.046);
      let paint=saturate(1.06+1.17*grit-.55*patchy-.87*fine.a);
      road=mix(road,vec3f(.62,.33,.06),line*paint);
      road=mix(road,vec3f(.73,.746,.67),side*paint);
      road=mix(road,vec3f(.22,.146,.091)*(.8+grit),smoothstep(3.68,3.9,x+grit*.19));
      road*=1.-.68*tar-.48*fractures;
      let bump=(fine.rg-.5)+.59*(coarse.rg-.5);
      let normal=normalize(n+vec3f(bump.x,0,bump.y)*(.23-.123*wet));
      c=road*(skyLight*.74+incident*(.105+saturate(dot(normal,sun))));
      c+=visibility*lacquer(normal,d,mix(.18,.046,wet))*(.38+.8*wet+.47*tar);
      c+=pow(1.-abs(d.y),5.)*(.038+.185*wet)*vec3f(.51,.428,.411)*(.26+.74*visibility)*(1.+.92*grit);
    }
    case 10u: {
      let phase=6.2831853*frame.cam.eye.w/frame.duration;
      let q=p.xz+vec2f(2.16*sin(phase),.83*(1.-cos(phase)));
      let chop=noise(q*vec2f(1.24,9.2))-.5;
      let ripples=normalize(vec3f(.038*(noise(q*6.)-.5),1,.124*chop+.048*(noise(q*1.8)-.5)));
      c=landscape(reflect(d,ripples))*vec3f(.64,.71,.76)+vec3f(.046,.087,.083);
      c+=visibility*lacquer(ripples,d,mix(.021,.079,frame.bridge))*mix(.72,.35,frame.bridge);
    }
    case 3u,4u: {
      let a=cutout(v,dx,dy);
      let transmit=pow(saturate(dot(d,sun)),6.);
      var colour=select(mix(vec3f(.44,.081,.006),vec3f(.84,.512,.042),saturate(t-.44)),vec3f(.037,.074,.054),v.kind==3u);
      if(t<.54){colour=mix(vec3f(.104,.154,.043),colour,smoothstep(.22,.54,t));}
      c=colour*t*(.42+.58*uv.y)*(skyLight*.57+incident*(.19+.3*abs(dot(sun,n))+.57*transmit))*(.18+.82*a);
    }
    case 2u: {
      let grain=fbm(vec2f(uv.x*31.,p.y*2.),4);
      let wood=mix(vec3f(.039,.023,.017),vec3f(.31,.222,.151),grain*grain*1.5);
      let rim=pow(saturate(1.-abs(dot(d,n))),3.);
      c=wood*(.47+.58*t)*(skyLight*.68+incident*(ndl+rim*.43));
    }
    case 5u: {c=mix(vec3f(.074,.089,.029),vec3f(.53,.335,.082),t*.68)*(.16+.84*uv.y)*(skyLight*.43+incident*.63);}
    case 7u: {
      // A narrow steel hanger can span less than one pixel. Spread its
      // highlight over a rougher surface instead of a mirror-bright point.
      let steel=vec3f(.21,.226,.24)*t;
      c=steel*(skyLight*.63+incident*(.14+ndl))+landscape(reflect(d,n))*.09+visibility*lacquer(n,d,.13);
      let satin=steel*(skyLight*.94+sunlight()*(.17+.32*ndl))+visibility*lacquer(n,d,.42)*.18;
      c=mix(c,satin,frame.bridge);
    }
    case 8u: {c=mix(vec3f(.143,.046,.014),vec3f(.72,.329,.039),t*t)*(skyLight*.58+incident*.32);}
    case 9u: {c=vec3f(1.45,.54,.08);}
    case 11u,12u,15u,16u,17u: {
      let face=p.xz+vec2f(.173,.41)*p.y;
      let patina=fbm(face*1.63,4);
      let streaks=noise(face*vec2f(47.,4.));
      let normal=select(n,-n,dot(n,d)>0.);
      var base=vec3f(.366,.063,.027)*(.54+.79*patina+.14*streaks);
      var spec=.26;
      if(v.kind==12u){
        let joint=smoothstep(.485,.5,abs(fract(p.y*.72)-.5));
        base=vec3f(.36,.336,.284)*(.47+.83*patina+.24*streaks)*(1.-.23*joint);
        spec=.04;
      }
      if(v.kind==15u){
        base=vec3f(.058,.069,.087)*(.64+.57*patina+.11*sin(uv.x*210.));
      }
      if(v.kind>=16u){base=vec3f(.86,.77,.58)*(.76+.29*patina);}
      c=base*t*(skyLight*(.52+.27*normal.y)+incident*(.081+.82*saturate(dot(normal,sun))));
      c+=visibility*lacquer(normal,d,.32)*spec;
      if(v.kind==17u){c+=base*sunlight()*.09;}
    }
    case 13u: {c=vec3f(4.8,2.07,.51)*t;}
    case 14u: {
      let chevron=abs((uv.x-.5)*t+.94*abs(uv.y-.5)-.17);
      let border=min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y));
      c=mix(vec3f(.012,.011,.016),vec3f(.97,.48,.032),smoothstep(.119,.133,chevron)*step(.04,border));
      c*=skyLight*1.56+incident*.57;
    }
    case 18u: {
      let field=fbm(p.xz*.19,5);
      let straw=textureSampleGrad(aggregate,tiled,p.xz*.32,wx.xz*.32,wy.xz*.32).b;
      let hay=mix(vec3f(.13,.148,.041),vec3f(.6,.386,.076),field);
      c=mix(vec3f(.22,.121,.048),hay,t)*(.42+1.28*straw)*(skyLight*.61+incident*(.14+ndl));
    }
    case 6u: {
      // Triplanar granite avoids stretched strata on vertical faces.
      let weights=n*n*n*n;
      let w=weights/dot(weights,vec3f(1));
      let a=textureSampleGrad(aggregate,tiled,p.zy*.42,wx.zy*.42,wy.zy*.42);
      let b=textureSampleGrad(aggregate,tiled,p.xz*.42,wx.xz*.42,wy.xz*.42);
      let g=textureSampleGrad(aggregate,tiled,p.xy*.42,wx.xy*.42,wy.xy*.42);
      let face=a*w.x+b*w.y+g*w.z;
      let bump=vec3f(0,a.g-.5,a.r-.5)*w.x+vec3f(b.r-.5,0,b.g-.5)*w.y+vec3f(g.rg-.5,0)*w.z;
      let q=p.xy+vec2f(p.z*.57,p.z*.28+p.x*.137);
      let rock=fbm(q*2.1,5);
      let strata=fbm(q*vec2f(2.6,10.4)+1.4*rock,4);
      let vein=smoothstep(.64,.82,strata+.18*(face.b-.5));
      let split=face.a*smoothstep(.27,.54,rock+.21*strata);
      let mineral=clamp(.33*rock+.4*strata+.59*face.b-.15,0.,1.);
      var base=mix(vec3f(.038,.04,.05),vec3f(.41,.344,.28),mineral*mineral*1.56);
      base+=vec3f(.181,.155,.11)*vein;
      let moss=smoothstep(.58,.74,rock+.19*(face.b-.5)+.1*n.y);
      base=mix(base,vec3f(.13,.134,.058)*(.57+face.b),.78*moss);
      base*=t*(1.-.68*split)*(.59+.83*face.b);
      let normal=normalize(n+.72*bump+.49*vec3f(strata-.5,rock-.5,face.b-.5));
      let light=saturate(dot(sun,normal));
      c=base*(skyLight*(.27+.52*saturate(normal.y))+incident*(.087+.94*light));
      c+=visibility*lacquer(normal,d,.37)*(.04+.16*vein);
    }
    default: {
      let q=p.xz+p.y*vec2f(.32,.74);
      let grain=fbm(q*4.13,4)+.18*noise(q*108.);
      let dirt=textureSampleGrad(aggregate,tiled,p.xz*.32,wx.xz*.32,wy.xz*.32);
      let base=mix(vec3f(.063,.052,.02),vec3f(.35,.19,.086),grain)*(.42+1.11*dirt.b);
      c=base*(skyLight*(.26+.47*saturate(n.y))+incident*(.11+.89*ndl))*(.53+.67*grain);
    }
  }
  return vec4f(c,select(dist,-dist,v.kind==10u));
}

// Reproject each surface into the preceding camera. Reject disocclusions and
// restrict history to the current neighbourhood so branches leave no trails.
@fragment fn resolve(s:Screen)->@location(0) vec4f{
  let pixel=textureLoad(raw,vec2i(s.pos.xy),0);
  let d=ray(s.uv);
  let dist=abs(pixel.a);
  let radius=distance(d,frame.sun.xyz);
  let end=min(125.,dist);
  let steps=u32(frame.resolution.w);
  var scatter=0.;
  // On the open span the cable shadows belong on the deck. Integrate
  // haze analytically there, so single shadow taps cannot flash in the air.
  let jitter=hash(s.pos.xy+frame.cam.lens.z*3821.);
  if(frame.bridge<1.){
    for(var i=0u;i<steps;i++){
      let u=(f32(i)+jitter)/f32(steps);
      let t=end*u*u;
      let p=frame.cam.eye.xyz+d*t;
      scatter+=lit(p,.15)*u*exp(-.022*t-.11*max(0.,p.y-frame.cam.eye.y+1.38));
    }
  }
  let extinction=.022+.11*max(0.,d.y);
  let haze=.36*(1.-exp(-extinction*end))/extinction;
  let air=mix(scatter*end/f32(steps),haze,frame.bridge);
  let forward=.091+.128/(.023+radius*radius);
  var fog=exp(-.006*min(dist,300.));
  if(pixel.a>850.){fog=.946;}
  if(pixel.a<0.){fog=exp(-.0036*min(dist,196.));}
  let veil=mix(mist,vec3f(.31,.204,.164),.58*exp(-radius*3.));
  var c=mix(veil,pixel.rgb,fog);
  // March the reflected view ray against this frame's signed depth. Keep
  // the environment reflection for sky, off-screen objects and misses.
  if(lakeside&&pixel.a<0.&&dist<140.){
    let water=d*dist;
    let p=water+frame.cam.eye.xyz;
    let ripple=noise(p.xz*vec2f(1.3,6.5)+sin(frame.cam.eye.w*.87))-.5;
    let reflected=reflect(d,normalize(vec3f(.018*ripple,1,.052*ripple)));
    for(var i=0;i<14;i++){
      let step=(f32(i)+jitter)*.07143;
      let point=water+reflected*(1.+step*step*106.);
      let uv=project(frame.cam,point);
      if(any(uv<=vec2f(0))||any(uv>=vec2f(1))){break;}
      let hit=textureLoad(raw,vec2i(uv*frame.resolution.xy),0);
      let gap=length(point)-hit.a;
      if(gap>=0.&&gap<3.+step*15.&&hit.a>dist+.2){
        let weight=(.69-.54*frame.bridge)*exp(-.008*hit.a)*(1.-smoothstep(92.,140.,dist));
        c=mix(c,hit.rgb*vec3f(.68,.75,.83)+vec3f(.037,.062,.056),weight);
        break;
      }
    }
  }
  if(pixel.a>134.&&pixel.a<850.){
    var horizon=landscape(d);
    if(lakeside&&d.y<0.){
      let reflection=landscape(vec3f(d.x,-d.y,d.z))*vec3f(.64,.71,.76)+vec3f(.046,.087,.083);
      horizon=mix(horizon,mix(veil,reflection,.53),smoothstep(.0,.021,-d.y));
    }
    c=mix(c,mix(veil,horizon,.946),smoothstep(134.,213.,dist));
  }
  let shafts=select(1.,.73,pixel.a>850.);
  c+=vec3f(1,.517,.213)*forward*air*.012608*shafts*frame.energy;
  let oldRay=d*dist+select(frame.cam.eye.xyz-frame.old.eye.xyz,vec3f(0),pixel.a>850.);
  let oldUV=project(frame.old,oldRay);
  if(frame.resolution.z>.5&&all(oldUV>vec2f(0))&&all(oldUV<vec2f(1))){
    let prev=textureSampleLevel(history,filtered,oldUV,0);
    let mismatch=abs(prev.a-length(oldRay))/max(1.,dist);
    var lo=pixel.rgb;
    var hi=pixel.rgb;
    for(var k=0;k<4;k++){
      let delta=array<vec2i,4>(vec2i(-1,0),vec2i(1,0),vec2i(0,-1),vec2i(0,1));
      let q=textureLoad(raw,clamp(vec2i(s.pos.xy)+delta[k],vec2i(0),vec2i(frame.resolution.xy)-1),0).rgb;
      lo=min(lo,q); hi=max(hi,q);
    }
    let margin=vec3f(.025)+.09*c;
    let bounded=clamp(prev.rgb,c+(lo-pixel.rgb)*fog-margin,c+(hi-pixel.rgb)*fog+margin);
    let weight=select(.74,.52,pixel.a<0.)*(1.-smoothstep(.017,.09,mismatch));
    c=mix(c,bounded,weight);
  }
  return vec4f(c,dist);
}
fn soft(x:f32,width:f32)->f32{return smoothstep(-width,width,x);}
// The door seal hides the lower edge of the housing and the rear view.
const mirrorCentre=vec2f(.091,.835);
const mirrorExtent=vec2f(.084,.089);
fn mirrorSpace(uv:vec2f)->vec2f{
  let p=(uv-mirrorCentre)/mirrorExtent;
  return vec2f(p.x+.06*p.y,(p.y-.032*p.x)*(1.+.074*p.x));
}
// Cabin dimensions below use the same scale as the circular gauges.
fn inset(p:vec2f,halfSize:vec2f,r:f32)->f32{
  let q=abs(p)-halfSize+r;
  return length(max(q,vec2f(0)))+min(max(q.x,q.y),0.)-r;
}
fn vent(base:vec3f,p:vec2f,size:vec2f,r:f32,metal:vec3f,aa:f32)->vec3f{
  let edge=inset(p,size,r);
  let position=p/size;
  let light=saturate(.52-.38*position.y-.19*position.x);
  // Raised satin surround with a deep rubber gasket and a recessed throat.
  var c=base*(1.-.74*exp(-sq((edge-.009)*78.)));
  c+=metal*(.045+.29*light)*exp(-sq((edge-.002)*244.));
  c=mix(c,vec3f(.004,.005,.007)+metal*.024*(1.-light),soft(-edge+.0005,aa));
  c+=metal*.11*(1.-light)*exp(-sq((edge+.007)*320.));
  if(edge<-.006){
    let pitch=.0175;
    let blade=fract((p.y+.027*p.x)/pitch+.5)-.5;
    let fin=fract((p.x-.06*p.y)/.042+.5)-.5;
    let shadow=1.-smoothstep(.52,.99,abs(position.x));
    var slats=vec3f(.002,.003,.004)+vec3f(.011,.013,.016)*soft(.085-abs(fin),aa/.042);
    slats+=vec3f(.017,.019,.024)*soft(.23-abs(blade),aa/pitch);
    slats+=metal*(.035+.052*shadow)*exp(-sq((blade+.14)*7.));
    slats*=.52+.48*soft(-edge-.018,.012);
    c=mix(c,slats,soft(-edge-.011,aa));
    let grip=p+vec2f(.006,.0002);
    let tab=inset(grip,vec2f(.026,.008),.004);
    c*=1.-.77*soft(.005-tab,.004);
    c=mix(c,metal*(.039+.16*soft(-grip.y,.004)+.26*exp(-sq((grip.y+.005)*480.))),soft(-tab,aa));
  }
  return c;
}
fn fascia(base:vec3f,uv:vec2f,metal:vec3f,aa:f32)->vec3f{
  // Follow the curve of the dash towards the passenger side.
  let v=uv.y+.049*(uv.x-.73)-.09*sq(uv.x-.73);
  var c=base;
  if(uv.x<.37){
    let p=vec2f((uv.x-.307)*2.55+.094*(uv.y-1.028),uv.y-1.028);
    if(abs(p.y)<.11){c=vent(c,p,vec2f(.074,.073),.073,metal,aa);}
  }
  if(uv.x>.68){
    // A pair of adjustable registers in a single softly bevelled housing.
    let q=vec2f((uv.x-.81)*2.39+.065*(v-.978),v-.978);
    let seam=v-1.064;
    let reveal=smoothstep(.68,.737,uv.x);
    c*=1.-.57*reveal*soft(.004-abs(seam),aa);
    c+=metal*.088*reveal*exp(-sq((seam-.005)*380.));
    let edge=inset(q,vec2f(.201,.077),.025);
    c*=1.-.69*exp(-sq(edge*149.));
    c+=metal*.043*exp(-sq((edge-.005)*330.));
    if(edge<0.){
      let p=vec2f(abs(q.x)-.094,q.y);
      c=vent(c,vec2f(select(-p.x,p.x,q.x>0.),p.y),vec2f(.086,.061),.012,metal,aa);
    }
    // The radio is flush with the stack. Its amber scale is backlit while
    // the dark metal knobs pick up a little of the light through the glass.
    let deck=vec2f(q.x,seam-.055);
    if(abs(deck.x)<.202&&abs(deck.y)<.051){
      let tile=vec2f(512.,768.)+deck*vec2f(1024./.404,256./.102);
      let lod=clamp(log2(1024.*aa/.404),0.,4.);
      let plate=textureSampleLevel(dials,filtered,tile/vec2f(textureDimensions(dials)),lod).rgb;
      let colour=pow(plate,vec3f(2.2))*(.44+.39*metal);
      c=mix(c,colour,soft(-inset(deck,vec2f(.201,.05),.011),aa));
    }
    // Deep passenger-side storage pocket, with a shaded top and raised lip.
    let bin=vec2f(q.x-.569-.13*seam,seam-.087);
    let cut=inset(bin,vec2f(.342,.068),.018);
    let floorLight=smoothstep(.021,.052,bin.y);
    let backWall=inset(bin+vec2f(.023,.015),vec2f(.289,.044),.011);
    let bounce=.016*smoothstep(.24,.34,bin.x)+.046*floorLight;
    let interior=vec3f(.002,.0025,.004)+metal*bounce*soft(backWall,.007)*smoothstep(.0,.018,-cut);
    c*=1.-.72*exp(-sq((cut-.006)*151.));
    c=mix(c,interior,soft(-cut,aa));
    c+=metal*(.022+.092*floorLight)*exp(-sq((cut-.002)*340.));
  }
  return c;
}
fn doorTrim(base:vec3f,side:vec2f,height:f32,metal:vec3f,aa:f32)->vec3f{
  // Compress the panel towards the hinge and let its seams follow the sill.
  let x=side.x*2.39;
  let h=(height-.022)*(1.+.46*x);
  let seam=h-.036-.013*smoothstep(.24,.62,x);
  var c=base+vec3f(.016,.018,.022)*exp(-sq((h-.019)*28.));
  c*=1.-.72*exp(-sq(seam*260.));
  let stitch=abs(fract(72.*x+11.*x*x)-.5);
  c+=metal*.086*exp(-sq((seam+.009)*436.))*soft(.29-stitch,aa*78.);
  let pocket=vec2f(x-.168+.14*(h-.134),h-.134);
  let edge=inset(pocket,vec2f(.158,.063),.034);
  c+=metal*.071*exp(-sq((edge-.004)*214.))*saturate(.45+8.*pocket.y);
  c=mix(c,vec3f(.002,.003,.005)+metal*.027*smoothstep(-.01,.06,pocket.y),soft(-edge,aa));
  if(edge<0.){
    // The lever tapers towards its free end and seats behind the hinge cap.
    let t=saturate((pocket.x+.108)/.244);
    let lever=vec2f(pocket.x-.014+.34*pocket.y,pocket.y+.013+.006*sin(3.14159*t));
    let thick=.012+.011*t;
    let grip=inset(lever,vec2f(.122,thick),.008);
    let heightOnGrip=lever.y/thick;
    let bevel=exp(-sq((heightOnGrip+.73)*4.));
    let satin=.037+.17*soft(-heightOnGrip-.06,.54)+.32*bevel;
    let chrome=metal*satin*(.55+.45*sq(cos(5.1*t+.85)))*(1.-.84*smoothstep(.74,1.,t));
    c*=1.-.73*exp(-sq((lever.y-.024)*58.))*soft(.121-abs(lever.x),.012);
    c=mix(c,chrome,soft(-grip,aa));
    let cap=pocket.x-.108-.16*pocket.y;
    c=mix(c,vec3f(.011,.013,.017)+metal*.051*exp(-sq((cap-.004)*236.)),soft(cap,aa));
    let lock=inset(pocket-vec2f(.134,-.021),vec2f(.006,.012),.003);
    c=mix(c,vec3f(.29,.035,.012),soft(-lock,aa));
  }
  // Perforated tweeter grille. Fade the perforations below pixel resolution.
  let speaker=vec2f((x-.466)*1.15,h-.14);
  let r=length(speaker);
  if(r<.09){
    let row=floor(speaker.y/.009);
    let hole=length(fract(speaker/.009+vec2f(.5*row,0.))-.5);
    let mesh=mix(.59,soft(hole-.34,aa/.009),1.-smoothstep(.0017,.0036,aa));
    c=mix(c,vec3f(.026,.029,.034)*mesh*(.61-.32*speaker.y/.066),soft(.062-r,aa));
    c+=metal*.101*exp(-sq((r-.068)*311.))*(.56-.37*speaker.y/.068);
    c*=1.-.68*exp(-sq((r-.074)*396.));
  }
  c+=vec3f(.021,.023,.026)*exp(-sq((h-.257+.07*x)*42.));
  return c;
}
// Parked wipers follow the glass curvature. The pivot disappears below
// the cowl, with a short exposed arm running to the saddle on each blade.
fn parkedWiper(base:vec3f,p:vec2f,metal:vec3f,aa:f32)->vec3f{
  let t=abs(p.x)/.397;
  let y=p.y-.006*t*t;
  let rubber=vec3f(.003,.004,.006);
  let spine=vec3f(.012,.014,.018);
  let blade=inset(vec2f(p.x,y),vec2f(.397,.004),.003);
  var c=mix(base,rubber,soft(-blade,aa));
  let bow=y+.005+.012*sq(1.-min(t,1.));
  let rail=inset(vec2f(p.x,bow),vec2f(.372,.0034),.0025);
  let glint=metal*(.043+.035*cos(p.x*13.));
  c=mix(c,spine+glint*exp(-sq((bow+.002)*510.)),soft(-rail,aa));
  let bladeClip=inset(vec2f(abs(p.x)-.181,y+.004),vec2f(.012,.007),.002);
  c=mix(c,spine,soft(-bladeClip,aa));
  let armY=p.y+.013-.091*p.x;
  let arm=inset(vec2f(p.x-.224,armY),vec2f(.222,.006+.004*p.x),.004);
  c=mix(c,spine+glint*exp(-sq((armY+.004)*400.)),soft(-arm,aa));
  let saddle=inset(vec2f(p.x,p.y+.011),vec2f(.036,.012),.005);
  c=mix(c,rubber+metal*.032*soft(-p.y-.015,.004),soft(-saddle,aa));
  return c;
}
fn cabin(input:vec3f,uv:vec2f,side:vec2f,sunset:vec3f,grain:f32,reflection:vec3f,mirrorView:vec3f)->vec3f{
  var c=input;
  let x=uv.x;
  let y=uv.y;
  let hood=.855-.063*x+.058*sq(x-.65);
  let trim=y-hood;
  let leather=vec3f(.014,.017,.022)*(1.+.29*grain);
  let aa=clamp(2.39/frame.resolution.x,.0013,.004);
  let metal=vec3f(.54,.56,.61)+sunset*.46+min(reflection,vec3f(1))*.24;
  var dash=leather+sunset*exp(-sq((x-.242)*5.8))*.091+reflection*.031;
  dash*=.38+.62*soft(.061-trim,.006);
  dash*=.57+.43*soft(abs(trim-.024)-.004,.003);
  dash+=vec3f(.022,.018,.013)*exp(-sq((trim-.064)*330.));
  let sill=trim+.016*smoothstep(.106,.41,x);
  if(sill>-.075&&sill<.012&&x>.27&&x<1.09){
    let blur=max(.0026,aa*1.25);
    c=parkedWiper(c,vec2f((x-.49)*2.39,sill+.016),metal,blur);
    c=parkedWiper(c,vec2f((x-.842)*2.39,sill+.014),metal,blur);
  }
  let lip=reflection*.23+sunset*.16*exp(-sq((x-.24)*4.8));
  c=mix(c,lip,soft(sill,.004));
  dash*=.51+.49*soft(trim-.008,.003);
  if(trim>.047){dash=fascia(dash,uv,metal,aa);}
  c=mix(c,dash,soft(trim,.004));
  let binnacle=length((uv-vec2f(.512,select(1.11,1.076,lakeside)))*vec2f(1.74,1.));
  c=mix(c,leather*.45+vec3f(.039,.034,.03)*exp(-sq((binnacle-.208)*115.)),soft(.212-binnacle,.011));
  for(var i=0;i<2;i++){
    if(lakeside){
      let q=(uv-vec2f(.451+.122*f32(i),1.031))*vec2f(2.39,1.)/.131;
      let r=length(q);
      if(r<.99){
        let xy=(q+1.)*256.+vec2f(512.*f32(i),0.);
        let lod=clamp(log2(512.*2.39/(.262*frame.resolution.x)),0.,4.);
        let face=textureSampleLevel(dials,filtered,xy/vec2f(textureDimensions(dials)),lod).rgb;
        var dial=pow(face,vec3f(2.2))*.91;
        let value=frame.readings[i];
        let count=select(4.,select(3.,select(2.,1.,value<10.),value<100.),value<1000.);
        let width=select(46.,58.,i==1);
        let cell=q.x*256./width+count*.5;
        let row=(q.y*256.-89.)/width;
        if(cell>=0.&&cell<count&&abs(row)<.88){
          let divisor=array<u32,4>(1u,10u,100u,1000u)[u32(count)-1u-u32(cell)];
          let digit=f32((u32(value)/divisor)%10u);
          let tile=vec2f(96.*digit+48.+(fract(cell)-.5)*65.,576.+row*65.);
          let glyph=textureSampleLevel(dials,filtered,tile/vec2f(textureDimensions(dials)),max(0.,lod-.4)).rgb;
          dial+=pow(glyph,vec3f(2.2))*1.41;
        }
        let a=frame.needles[i];
        let needle=vec2f(sin(a),-cos(a));
        let tip=clamp(dot(q,needle),-.105,.816);
        let gap=length(q-needle*tip);
        dial+=vec3f(1.34,.136,.024)*exp(-sq(gap/(.029-.014*tip)));
        dial=mix(dial,vec3f(.026,.021,.018)+.085*exp(-sq((r-.088)*69.)),soft(.104-r,.013));
        dial+=reflection*.017+sunset*.016*saturate(-q.y);
        c=mix(c,dial,soft(.966-r,.021));
      }
      continue;
    }
    let q=(uv-vec2f(.451+.123*f32(i),1.07))*vec2f(2.39,1.);
    let r=length(q);
    c+=vec3f(.13,.123,.111)*exp(-sq((r-.119)*175.));
    c+=vec3f(.42,.233,.081)*exp(-sq((r-.096)*163.))*pow(.5+.5*cos(atan2(q.x,q.y)*55.),3.);
    let a=frame.needles[i];
    let needle=vec2f(sin(a),-cos(a));
    let tip=clamp(dot(q,needle),0.,.091);
    c+=vec3f(.61,.13,.029)*exp(-sq(length(q-needle*tip)*275.));
    c=mix(c,vec3f(.045,.043,.039),soft(.013-r,.004));
  }
  // The wheel turns under the stationary instrument lighting. The top
  // leather inlay, grip joints and double row of stitching travel with it.
  // The rim sits above the two dials without moving the instruments.
  let wheel=(uv-vec2f(.51,1.17))*vec2f(2.39/1.25,1.);
  let ring=length(wheel)-.395;
  c=mix(c,leather*.78,soft(select(.162,.074,lakeside)-length(wheel),.009));
  if(abs(ring)<.068){
    let theta=atan2(wheel.x,-wheel.y)-frame.steering;
    let wrap=abs(theta);
    let joint=abs(wrap-.623);
    let grip=soft(wrap-.623,.008);
    let edge=.046+.006*grip;
    let band=soft(.031-wrap,.009);
    let leatherTone=leather*(.63+.32*grip+.21*grain);
    let skin=mix(leatherTone,vec3f(.422,.211,.061),band);
    let stitches=soft(.18-abs(fract(theta*46.)-.5),.12);
    let thread=exp(-sq((ring+edge-.009)*305.))+exp(-sq((ring+edge-.018)*305.));
    var rim=skin*(.4+.6*exp(-sq(ring*29.)))+vec3f(.042,.037,.032)*exp(-sq(47.*(ring-.026)));
    rim+=vec3f(.112,.07,.036)*stitches*thread*soft(wrap-.045,.004);
    rim*=.44+.56*soft(min(joint,abs(wrap-.039))-.005,.007);
    rim+=sunset*.32*exp(-sq((ring-edge+.008)*71.))*saturate(-wheel.x*3.9+.28);
    c=mix(c,rim,soft(edge-abs(ring),.01));
  }
  // The mirror is outside. Only its reflection, housing and stem are seen
  // through the tinted side window, behind the window seal and A-pillar.
  var outside=input;
  let mirror=mirrorSpace(side);
  if(all(abs(mirror)<vec2f(1.9,1.5))){
    // A flared support runs from the back of the shell to the base of the
    // door triangle. Keep its shoulder above the rising window seal.
    let root=smoothstep(.158,.202,side.x);
    let neck=side.y-(.846-.026*root);
    let stem=leather*(.35+.77*exp(-sq((neck-.009)*91.)))+
      sunset*.091*exp(-sq((neck-.003)*255.))*(1.-root);
    outside=mix(outside,stem,soft(neck,.004)*soft(.904-side.y,.004)*soft(side.x-.155,.004));
    let halfSize=vec2f(1.82,1.);
    let corner=abs(mirror)*halfSize-halfSize+.535;
    let sd=length(max(corner,vec2f(0)))+min(max(corner.x,corner.y),0.)-.535+.043*sq(mirror.x);
    let backEdge=smoothstep(.56,1.1,mirror.x);
    var shell=leather*(.34+.85*exp(-sq((sd-.153)*27.)));
    shell+=vec3f(.034,.038,.043)*backEdge*exp(-sq((sd-.265)*9.));
    shell+=sunset*.34*exp(-sq((sd-.188)*29.))*saturate(-mirror.y-.49*mirror.x);
    shell+=vec3f(.072,.061,.047)*exp(-sq((sd-.045)*41.));
    let silver=mirrorView*vec3f(.7,.72,.73)+vec3f(.012,.021,.032);
    outside=mix(outside,shell,soft(.2+.122*backEdge-sd,.029));
    outside=mix(outside,silver*(.74+.26*soft(-sd-.09,.1)),soft(-sd,.024));
  }
  // The side seal turns down beside the mirror. The windscreen edge
  // continues forwards to the dash, leaving a separate triangular panel.
  let drop=side.y-.74;
  let outer=.209+.355*drop-.072*sq(drop);
  let mount=.209-.049*drop-.036*sq(drop);
  let flare=smoothstep(.652,.882,side.y);
  let width=.065+.01*smoothstep(.2,.71,side.y)+.017*flare;
  let post=side.x-outer;
  let border=side.x-min(outer,mount);
  let windowEdge=side.y-.924+.176*side.x;
  let sideLight=outside*vec3f(.8,.86,.93)+reflection*.012;
  let seal=max(windowEdge,border*1.74);
  var door=leather*(.38+.65*exp(-sq(42.*(windowEdge-.029))));
  door+=vec3f(.043,.037,.031)*exp(-sq(187.*(windowEdge-.019)));
  if(windowEdge>.022&&side.x<.285){door=doorTrim(door,side,windowEdge,metal,aa);}
  var panel=leather*(.35+.84*exp(-sq((border-.012)*61.)));
  panel+=sunset*.04*exp(-sq((border-.009)*191.));
  panel*=.46+.54*soft(abs(border-.023)-.0018,.002);
  let opening=mix(sideLight,panel,soft(border,.002));
  let sideGlass=mix(opening,door,soft(windowEdge-.007,.006));
  let jamb=max(post,side.x-.267);
  c=mix(c,sideGlass,soft(.009-jamb,.006));
  c=mix(c,leather*.18,soft(.009-abs(seal),.003)*soft(.004-jamb,.004));
  // Roll the trim into the cowl. A thin rubber seam on each side catches
  // light separately from the textured, softly rounded inner pillar.
  let u=post/width;
  let foot=side.y-.921+.52*(side.x-.195);
  var pillar=leather*(.42+.93*exp(-sq((u-.56)*2.8)));
  pillar+=sunset*(.043*exp(-sq((u-.79)*3.4))+.065*exp(-sq((u-.145)*35.)));
  pillar*=.37+.63*soft(u-.13,.035);
  pillar*=.32+.68*soft(.92-u,.045);
  pillar*=.48+.52*soft(abs(u-.087)-.018,.021);
  pillar*=.55+.45*soft(-foot-.017,.018);
  c=mix(c,pillar,soft(post,.003)*soft(width-post,.004)*soft(-foot,.009));
  return c;
}
fn film(value:vec3f)->vec3f{
  let x=max(value,vec3f(0));
  let a=x*(2.51*x+.03);
  let b=x*(2.43*x+.59)+.14;
  return pow(saturate(a/b),vec3f(.45455));
}
// Short occlusions by cables should cover the sun but leave the lens glow
// steady. Use the open sky for exposure on the span, with soft approaches.
@fragment fn glare()->@location(0) vec4f{
  let sunAt=project(frame.cam,frame.sun.xyz)+.5*frame.cam.lens.zw/frame.cam.lens.xy;
  let edge=smoothstep(-.06,.05,sunAt.x)*(1.-smoothstep(.95,1.06,sunAt.x))
          *smoothstep(-.06,.05,sunAt.y)*(1.-smoothstep(.95,1.06,sunAt.y));
  let openSky=.78*frame.energy*edge*smoothstep(3.,15.,landscape(frame.sun.xyz).r);
  if(frame.bridge>=1.){return vec4f(openSky,0.,0.,1.);}
  var direct=0.;
  for(var i=0;i<12;i++){
    let theta=f32(i)*2.399963;
    let disk=sunAt+vec2f(cos(theta),sin(theta))*sqrt((f32(i)+.5)/12.)*.0062/frame.cam.lens.xy;
    let sunPixel=textureSampleLevel(raw,filtered,disk,0);
    direct+=select(0.,1./12.,sunPixel.a>850.&&sunPixel.r>4.);
  }
  direct*=smoothstep(-.01,.015,sunAt.x)*frame.energy;
  if(lakeside){direct*=1.-smoothstep(.986,1.01,sunAt.x);}
  direct=mix(direct,openSky,frame.bridge);
  let dt=frame.cam.eye.w-frame.old.eye.w;
  if(frame.resolution.z>.5&&dt>=0.&&frame.bridge>0.){
    let prior=textureLoad(history,vec2i(0),0).r;
    direct=mix(direct,prior,exp(-dt/(.42*frame.bridge))*(1.-smoothstep(.8,1.,frame.bridge)));
  }
  return vec4f(direct,0.,0.,1.);
}
@fragment fn optics(s:Screen)->@location(0) vec4f{
  let uv=s.uv;
  let st=uv-.5;
  // Keep the horizontal flare off the subpixel antialiasing sequence.
  let sunAt=project(frame.cam,frame.sun.xyz)+.5*frame.bridge*frame.cam.lens.zw/frame.cam.lens.xy;
  let ratio=frame.cam.lens.x/frame.cam.lens.y;
  let q=(uv-sunAt)*vec2f(ratio,1.);
  let off=length(q);
  let grain=hash(s.pos.xy)-.5;
  let centre=textureSampleLevel(history,filtered,uv,0);
  var c=centre.rgb;
  let shift=st*dot(st,st)*.0028;
  c.r=textureSampleLevel(history,filtered,uv+shift,0).r;
  c.b=textureSampleLevel(history,filtered,uv-shift,0).b;
  // Thin vertical cables can travel several pixels between frames. Admit
  // some background during the shutter interval instead of flashing a
  // full-strength silhouette for just one frame.
  let dt=frame.cam.eye.w-frame.old.eye.w;
  if(dt>0.&&dt<.14&&centre.a<135.){
    let p=ray(uv)*centre.a+frame.cam.eye.xyz-frame.old.eye.xyz;
    let motion=(project(frame.old,p)-uv)*min(1.,.018/dt);
    let span=motion*min(1.,.041/max(.00001,length(motion)));
    if(length(span*frame.resolution.xy)>1.){
      var total=1.;
      for(var j=0;j<6;j++){
        let tap=uv+span*((f32(j)-2.5+grain*.6)/6.);
        let neighbour=textureSampleLevel(history,filtered,tap,0);
        let crossing=smoothstep(.06,.34,abs(neighbour.a-centre.a)/max(centre.a,1.));
        let weight=1.-(1.-.62*frame.bridge)*crossing;
        // A single shutter tap on the HDR sun must not stamp a second
        // white disk onto a passing post.
        let limit=max(1.,neighbour.r*.65);
        c+=weight*mix(neighbour.rgb,neighbour.rgb/limit,crossing*frame.bridge);
        total+=weight;
      }
      c/=total;
    }
  }
  // Four bilinear taps cover the subpixel gaps between distant hangers
  // and leaves. Apply this before the cabin so the gauges stay crisp.
  if(frame.bridge>0.){
    let r=vec2f(.49,.4)/frame.resolution.xy;
    let v=vec2f(r.x,-r.y);
    let coverage=textureSampleLevel(history,filtered,uv+r,0).rgb+
      textureSampleLevel(history,filtered,uv-r,0).rgb+
      textureSampleLevel(history,filtered,uv+v,0).rgb+
      textureSampleLevel(history,filtered,uv-v,0).rgb;
    c=mix(c,coverage*.25,frame.bridge*.69);
  }
  let direct=textureLoad(raw,vec2i(0),0).r;
  let shine=vec3f(1.,.487,.161)*(.045*frame.energy+.955*direct);
  let refl=textureSampleLevel(history,filtered,vec2f(uv.x,.2),5).rgb;
  let glow=textureSampleLevel(history,filtered,uv,3).rgb+textureSampleLevel(history,filtered,uv,5).rgb;
  c=mix(c,glow*.5,.078);
  c+=shine*(.009/(.014+off*off)+.042*exp(-off*2.));
  let dust=pow(noise(uv*vec2f(590,261)),14.)+.25*pow(noise(uv*vec2f(181,83)),11.);
  c+=shine*exp(-3.4*off)*dust*(1.18-.94*frame.bridge);
  // Preserve circular instruments at every aspect. Let the windshield grow
  // vertically and keep the cowl near the lower edge in narrow windows.
  let gate=max(.63,ratio/clamp(ratio,1.46,2.16));
  let units=vec2f(1.,2.39/ratio);
  let baseAnchor=.79+.038*(1.-smoothstep(.5,1.,ratio));
  let anchor=select(baseAnchor,min(baseAnchor,1.-.327/(units.y*gate)),lakeside);
  let offset=vec2f(frame.cam.right.w,frame.cam.up.w);
  let glass=(uv-vec2f(.5,anchor))*units*gate+vec2f(.5,.841)+offset;
  // Move the mirror, rear image, door and pillar together, independent of the wheel.
  let side=(uv-vec2f(-.015,anchor))*units*clamp(gate,.83,1.)+vec2f(0,.841)+offset;
  let dash=abs(glass.y-.725-.074*sq(glass.x-.44));
  c+=vec3f(.028,.022,.017)*exp(-dash*58.)*(.34+direct);
  let mirrorUV=mirrorSpace(side)*.48+.5;
  let back=textureSampleLevel(rear,filtered,mirrorUV,0);
  let backView=mix(back.rgb,mist,.68*smoothstep(5.,85.,abs(back.a)));
  c=cabin(c,glass,side,shine,grain,refl,backView);
  let streak=(.36*exp(-abs(q.y)*174.)+.053*exp(-abs(q.y)*39.))*exp(-abs(q.x)*2.1);
  c+=vec3f(.23,.371,.68)*streak*direct;
  for(var i=0;i<5;i++){
    let t=f32(i)*.478-.35;
    let r=length((st+(sunAt-.5)*t)*vec2f(1.24*ratio,1.));
    let size=.024+.073*fract(f32(i)*.628);
    let tint=select(vec3f(.59,.205,.065),vec3f(.17,.385,.29),i%2==1);
    c+=tint*direct*(.043*soft(size-r,.006)+.058*exp(-sq(102.*(r-size))));
  }
  c=film(c*.67*(1.-.84*dot(st,st)));
  c=mix(vec3f(dot(c,vec3f(.21,.72,.07))),c,1.09);
  c+=vec3f(.019,.036,.056)*pow(1.-saturate(c),vec3f(3.));
  return vec4f(c+grain*.014,1.);
}
@fragment fn downsample(s:Screen)->@location(0) vec4f{
  return textureSampleLevel(raw,filtered,s.uv,0);
}
