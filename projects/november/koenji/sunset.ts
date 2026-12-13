// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { reflectPlatform } from './glazing';
import * as T from 'three';
import { canvas, point, random } from '../shared/studio';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

const vertexShader = `varying vec2 st; void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`;
const depth = `
  uniform sampler2D depthMap;
  float distanceAt(vec2 uv){return 6.4/(160.-texture2D(depthMap,uv).x*159.96);}
`;

// Cloud bands are projected in world space so the same sun and clouds stay put during the pan.
const heaven = `
 varying vec3 ray;
 uniform vec3 sun;
 float rand(vec2 p) {
   vec3 q=fract(p.xyx*vec3(.1031,.11369,.13787));
   q+=dot(q,q.yzx+19.19);
   return fract((q.x+q.y)*q.z);
 }
 float noise(vec2 p){
   vec2 i=floor(p),f=fract(p);
   f=f*f*(3.-2.*f);
   return mix(mix(rand(i),rand(i+vec2(1,0)),f.x),mix(rand(i+vec2(0,1)),rand(i+1.),f.x),f.y);
 }
 float clouds(vec2 p){
   float a=0.,b=.53;
   for(int i=0;i<6;i++){
     a+=noise(p)*b;
     p=mat2(1.73,1.09,-1.09,1.73)*p+vec2(7.,19.);
     b*=.5;
   }
   return a;
 }
 void main(){
   vec3 v=normalize(ray);
   float d=length(sun-v);
   vec3 c=mix(vec3(1.45,.491,.201),vec3(.36,.403,.80),smoothstep(.055,.39,v.y));
   c=mix(c,vec3(.048,.302,.81),smoothstep(.29,.56,v.y));
   vec2 p=v.xz/max(.05,v.y+.04);
   vec2 q=mat2(.8,-.6,.6,.8)*p;
   q=q*vec2(1.32,3.3);
   float cover=clouds(q+vec2(2.4,1.5));
   float tops=smoothstep(.39,.63,cover);
   float edge=smoothstep(.40,.515,cover)*(1.-smoothstep(.52,.61,cover));
   vec3 cloud=mix(vec3(1.69,.66,.28),vec3(.51,.24,.41),smoothstep(.04,.37,v.y)*tops);
   c=mix(c,cloud+vec3(1.51,.72,.42)*edge,tops*.85*smoothstep(-.03,.06,v.y));
   c+=vec3(1.,.396,.102)*(1.72*exp(-d*5.5)+3.4*exp(-d*14.));
   c+=vec3(17.,13.,7.2)*(1.-smoothstep(.015,.019,d));
   gl_FragColor=vec4(c,1.);
 }`;

// Threshold four subpixels before reducing the bright layer. This retains thin specular lines.
const extract = `
 varying vec2 st;
 uniform sampler2D source;
 uniform vec2 pixel;
 uniform float knee;
 vec3 highlight(vec2 coord){
   vec3 c=min(texture2D(source,coord).rgb,vec3(10.));
   float l=dot(c,vec3(.25,.62,.13));
   return c*smoothstep(knee,knee+.61,l);
 }
 void main(){
   vec2 a=pixel*.6,b=vec2(a.x,-a.y);
   gl_FragColor=vec4((highlight(st+a)+highlight(st-a)+highlight(st+b)+highlight(st-b))*.25,1.);
 }`;

const diffuse = `
 varying vec2 st;
 uniform sampler2D inputMap;
 uniform vec2 delta;
 void main(){
   vec3 c=.19648*texture2D(inputMap,st).rgb;
   vec2 d1=delta*1.41176,d2=delta*3.29412,d3=delta*5.17647;
   c+=.29691*(texture2D(inputMap,st+d1).rgb+texture2D(inputMap,st-d1).rgb);
   c+=.09447*(texture2D(inputMap,st+d2).rgb+texture2D(inputMap,st-d2).rgb);
   c+=.01038*(texture2D(inputMap,st+d3).rgb+texture2D(inputMap,st-d3).rgb);
   gl_FragColor=vec4(c,1.);
 }`;

// Integrate only open sky along the sun direction. Columns, poles, wires and the canopy block it.
const shafts = `
 varying vec2 st;
 uniform vec3 sun;
 ${depth}
 void main(){
   vec2 v=(sun.xy-st)*.024;
   float seed=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
   vec2 p=st+seed*v;
   float ray=0.;
   for(int i=0;i<32;i++){
     float sky=smoothstep(96.,120.,distanceAt(p));
     float inFrame=step(max(abs(p.x-.5),abs(p.y-.5)),.5);
     ray+=sky*inFrame*(1.-float(i)*.022);
     p+=v;
   }
   gl_FragColor=vec4(vec3(ray/21.),1.);
 }`;

const grade = `
 varying vec2 st;
 uniform sampler2D source,bloom,veil,rays;
 uniform vec2 stepUV;
 // Pan displacement over the shutter interval and the half-height of the sensor.
 uniform vec3 shutter;
 uniform vec2 focus;
 // Projected doorway, fraction open and final exposure.
 uniform vec4 finale;
 float iris(vec2 p,float radius){
    float a=atan(p.y,p.x);
    float edge=cos(mod(a+.523599,1.047198)-.523599)*length(p);
    return 1.-smoothstep(radius*.78,radius,edge);
 }
 // Evaluate the angular shutter in perspective. A pan crosses more pixels near the sides.
 vec3 expose(vec2 uv,float d){
    vec2 scale=vec2(stepUV.y/stepUV.x,1.)*2.*shutter.z;
    vec2 ray=(uv-.5)*scale;
    vec2 translation=(shutter.xy+ray*dot(ray,shutter.xy))/scale;
    float amount=clamp(abs(1./max(.65,d)-focus.x)*focus.y,0.,.003);
    vec3 color=texture2D(source,uv).rgb;
    if(length(translation)+amount<stepUV.y*.42) return color;
    // Circle of confusion uses inverse metres. No history buffer or temporal trails.
    vec2 disk=vec2(amount,0.);
    for(int j=0;j<6;j++){
       disk=mat2(-.737,.676,-.676,-.737)*disk;
       vec2 offset=translation*(float(j<3?j-3:j-2)/7.)+disk*stepUV/stepUV.y;
       color+=texture2D(source,uv+offset).rgb;
    }
    return color/7.;
 }
 uniform vec3 sun;
 ${depth}
 vec3 encode(vec3 c){
   return mix(c*12.92,1.055*pow(max(c,vec3(.0)),vec3(1./2.4))-.055,step(.0031308,c));
 }
 void main(){
   vec2 center=st-.5;
   float hash=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
   float d=distanceAt(st),occlusion=0.;
   vec3 rgb=expose(st,d);
   vec2 dir=vec2(cos(hash*6.28),sin(hash*6.28));
   for(int j=0;j<12;j++){
     float f=(float(j)+.5)/12.;
     dir=mat2(-.737,.676,-.676,-.737)*dir;
     vec2 shift=dir*stepUV;
     float delta=d-distanceAt(st+shift*(2.+18.*f)/max(1.,.32*d));
     occlusion+=smoothstep(.008,.07,delta)*(1.-smoothstep(.12,.58,delta));
   }
   rgb*=1.-.049*occlusion;
   vec2 lens=(sun.xy-st)*vec2(stepUV.y/stepUV.x,1.);
   float r=length(lens);
   vec3 nearGlow=texture2D(bloom,st).rgb;
   vec3 wideGlow=texture2D(veil,st).rgb;
   float ray=texture2D(rays,st).r;
   float shade=1.-smoothstep(.08,.47,dot(rgb,vec3(.22,.65,.13)));
   rgb*=mix(vec3(1.045,1.01,1.),vec3(.738,.886,1.24),shade);
   rgb+=vec3(.004,.006,.021)*shade;
   // Wide, peach-coloured diffusion outside the local soft glow.
   rgb+=nearGlow*vec3(.224,.184,.163)+wideGlow*vec3(.19,.124,.103);
   // Only skylight gets to the lens. The roof edge, cables and poles cut the shafts.
   float openSun=smoothstep(.0,.1,min(min(sun.x,sun.y),min(1.-sun.x,1.-sun.y)));
   float visible=sun.z*openSun*smoothstep(.18,.94,texture2D(rays,sun.xy).r);
   float haze=exp(-r*3.55)*(.053+ray*.72)+.54*exp(-r*9.5)+ray*.079;
   rgb+=sun.z*vec3(1.,.505,.175)*haze;
   if(visible>.0001){
     float angle=atan(lens.y,lens.x);
     float spikes=pow(abs(cos(3.*angle+.26)),46.);
     float streak=exp(-abs(lens.y+lens.x*.026)*210.-abs(lens.x)*6.);
     rgb+=visible*vec3(1.,.72,.383)*(spikes*exp(-r*13.)*1.4+streak*.78);
     vec2 aspect=vec2(stepUV.y/stepUV.x,1.);
     vec2 here=center*aspect, axis=(sun.xy-.5)*aspect;
     float a=length(axis);
     float reflection=visible*smoothstep(.025,.25,a);
     vec2 ghost=here+axis*.81;
     float halo=exp(-abs(length(ghost)-.086)*215.);
     rgb+=reflection*vec3(.022,.074,.108)*(iris(ghost,.079)*.31+halo*.34
          +.67*iris(here+axis*.57,.018)+.43*iris(here+axis*1.18,.039));
     rgb+=reflection*vec3(.19,.092,.043)*(iris(here-axis*.46,.011)+.42*iris(here+axis*.93,.019));
   }
   rgb*=1.-.47*dot(center,center);
   rgb*=1.055;
   if(finale.z>0.){
     vec2 p=(st-finale.xy)*vec2(stepUV.y/stepUV.x,1.);
     float gap=finale.z;
     // A shaft of sunlight between the leaves spreads over the jamb and the lens.
     float radius=.018+.28*gap;
     float windowLight=exp(-pow(abs(p.x)/radius,2.)-p.y*p.y*4.);
     float spill=exp(-length(p)*3.1/(.16+gap));
     float glint=exp(-abs(p.y)*30.-abs(p.x)*1.9);
     float rim=smoothstep(.08,.31,abs(p.x))+.32*smoothstep(.1,.37,abs(p.y));
     rgb+=vec3(1.,.69,.32)*gap*((.12*windowLight+.065*spill)*rim+.012*glint
           +finale.w*(windowLight*1.8+spill*1.35+.28*glint));
     rgb+=gap*gap*(.27*wideGlow+.24*nearGlow);
   }
   // A soft shoulder and a single output transform. Preserve ink contrast on the lightboxes.
   vec3 mapped=rgb*(1.96*rgb+.185)/(rgb*(1.77*rgb+.78)+.212);
   vec3 col=encode(mapped);
   float luma=dot(col,vec3(.2126,.7152,.0722));
   col=mix(vec3(luma),col,1.128);
   col=col*.972+vec3(.022,.016,.042)*(1.-.72*luma);
   col+=.004*(hash-.5);
   gl_FragColor=vec4(mix(col,vec3(1.),finale.w),1.);
 }`;

// A few drifting, backlit motes only in the open strip of sunlight. Absolute film time
// keeps the pattern identical while scrubbing or capturing a single frame.
function dust(world: T.Scene, direction: T.Vector3) {
  const rng = random(1003);
  const geometry = new T.BufferGeometry();
  const p = [];
  for (let i = 0; i < 730; i++) p.push(0.86 + rng() * 3.04, 0.32 + rng() * 2.88, -rng() * 78);
  geometry.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  const time = { value: 0 },
    size = { value: 1 };
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    uniforms: { time, size, sun: { value: direction } },
    vertexShader: `uniform float time,size; uniform vec3 sun; varying float light;
   void main(){
     float phase=position.y*23.+position.z*3.7;
     vec3 p=position+vec3(.17*sin(.57*time+phase),.17*cos(.46*time+phase)+.08*sin(.96*time+phase),time*.035);
     float power=max(0.,dot(normalize(p-cameraPosition),sun));
     vec4 mv=modelViewMatrix*vec4(p,1.);
     light=pow(power,5.)*smoothstep(.72,2.,-mv.z)*(1.-smoothstep(5.,14.,-mv.z))*(.37+.21*sin(2.*phase+time));
     gl_Position=projectionMatrix*mv;
     gl_PointSize=clamp(size*(.015+.004*sin(phase))/max(.2,-mv.z),1.5,11.);
   }`,
    fragmentShader: `varying float light;void main(){float d=length(gl_PointCoord-.5);
     gl_FragColor=vec4(1.,.73,.34,light*exp(-24.*d*d));}`,
  });
  world.add(new T.Points(geometry, mat));
  return (t: number) => {
    time.value = t;
    size.value = canvas.height;
  };
}

export function sunset(world: T.Scene, capture = false) {
  const direction = point(0.745, 0.354, -1).normalize();
  const sun = new T.DirectionalLight(0xffc687, 15.2);
  sun.target.position.set(0, 1, -37);
  sun.position.copy(sun.target.position).addScaledVector(direction, 65);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -34, right: 34, top: 16, bottom: -16, near: 2, far: 130 });
  sun.shadow.mapSize.set(innerWidth < 650 ? 2048 : 4096, 2048);
  sun.shadow.bias = -0.000055;
  sun.shadow.normalBias = 0.011;
  sun.shadow.radius = 2.45;
  sun.shadow.camera.updateProjectionMatrix();
  world.add(sun, sun.target, new T.HemisphereLight(0xc5dcff, 0xffccb2, 0.785));
  world.fog = new T.FogExp2(0xffbd91, 0.0126);
  const sky = new T.Mesh(
    new T.SphereGeometry(130, 32, 24),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: { sun: { value: direction } },
      vertexShader: `varying vec3 ray;
  void main(){
    // Both the moving film camera and the stationary reflection probe use world-space rays.
    ray=(modelMatrix*vec4(position,1.)).xyz-cameraPosition;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`,
      fragmentShader: heaven,
    }),
  );
  sky.renderOrder = 4;
  world.add(sky);
  const animateDust = dust(world, direction);
  const renderer = new T.WebGLRenderer({ canvas, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  const hdr = renderer.extensions.has('EXT_color_buffer_float');
  const frame = new T.WebGLRenderTarget(1, 1, {
    type: hdr ? T.HalfFloatType : T.UnsignedByteType,
    samples: innerWidth > 650 ? 4 : 0,
    depthTexture: new T.DepthTexture(1, 1),
  });
  const bright = new T.WebGLRenderTarget(1, 1, { type: frame.texture.type, depthBuffer: false });
  const mid = bright.clone(),
    bloom = bright.clone(),
    spread = bright.clone(),
    veil = bright.clone(),
    rays = bright.clone();
  const delta = new T.Vector2(),
    step = new T.Vector2(),
    glare = new T.Vector3();
  const blurInput = { value: bright.texture };
  const source = { value: frame.texture },
    depthMap = { value: frame.depthTexture },
    sunXY = { value: glare };
  const brightPass = new FullScreenQuad(
    new T.ShaderMaterial({
      vertexShader,
      fragmentShader: extract,
      uniforms: { source, pixel: { value: step }, knee: { value: hdr ? 0.77 : 0.58 } },
    }),
  );
  const blurPass = new FullScreenQuad(
    new T.ShaderMaterial({
      vertexShader,
      fragmentShader: diffuse,
      uniforms: { inputMap: blurInput, delta: { value: delta } },
    }),
  );
  const rayPass = new FullScreenQuad(
    new T.ShaderMaterial({ vertexShader, fragmentShader: shafts, uniforms: { depthMap, sun: sunXY } }),
  );
  const shutter = new T.Vector3(0, 0, 0.55),
    focus = new T.Vector2(0.14, 0);
  const finale = new T.Vector4(0, 0, 0, 0);
  const doorway = new T.Vector3();
  const lens = new FullScreenQuad(
    new T.ShaderMaterial({
      vertexShader,
      fragmentShader: grade,
      uniforms: {
        source,
        depthMap,
        sun: sunXY,
        stepUV: { value: step },
        shutter: { value: shutter },
        focus: { value: focus },
        finale: { value: finale },
        bloom: { value: bloom.texture },
        veil: { value: veil.texture },
        rays: { value: rays.texture },
      },
    }),
  );
  function blur(from: T.WebGLRenderTarget, to: T.WebGLRenderTarget, x: number, y: number) {
    blurInput.value = from.texture;
    delta.set(x / to.width, y / to.height);
    renderer.setRenderTarget(to);
    blurPass.render(renderer);
  }
  let needsProbe = true;
  return {
    setShot(t: number, open: number, pan: number, tilt: number, fov: number) {
      animateDust(t);
      finale.z = open;
      finale.w = T.MathUtils.smoothstep(t, 20.16, 21.49);
      // Follow the approaching cab, then bring the first door into focus.
      const train = T.MathUtils.smoothstep(t, 2.25, 3.95) * (1 - T.MathUtils.smoothstep(t, 5.08, 7.36));
      const door = T.MathUtils.smoothstep(t, 17.46, 19.04);
      focus.set(0.105 + 0.05 * train + 0.19 * door, 0.0013 + 0.00065 * train + 0.0019 * door);
      shutter.set(pan / 150, tilt / 150, Math.tan((fov * Math.PI) / 360));
    },
    setDrawingBufferSize(w: number, h: number, ratio: number) {
      // A capture viewport specifies output pixels directly, up to QHD.
      const scale = capture
        ? Math.min(1, Math.sqrt((2560 * 1440) / (w * h)))
        : Math.min(ratio, Math.sqrt(2100000 / (w * h)));
      renderer.setDrawingBufferSize(w, h, scale);
      frame.setSize(canvas.width, canvas.height);
      for (const target of [bright, mid, bloom])
        target.setSize(Math.ceil(canvas.width / 3), Math.ceil(canvas.height / 3));
      for (const target of [spread, veil])
        target.setSize(Math.ceil(canvas.width / 10), Math.ceil(canvas.height / 10));
      rays.setSize(Math.ceil(canvas.width / 5), Math.ceil(canvas.height / 5));
      step.set(1 / canvas.width, 1 / canvas.height);
    },
    render(scene: T.Scene, camera: T.Camera) {
      if (needsProbe) {
        reflectPlatform(renderer, scene);
        needsProbe = false;
      }
      sky.position.copy(camera.position);
      camera.updateMatrixWorld();
      if (finale.z > 0) {
        doorway.set(-4.44, 1.53, -74.55).project(camera);
        finale.x = doorway.z < 1 ? doorway.x * 0.5 + 0.5 : -10;
        finale.y = doorway.y * 0.5 + 0.5;
      }
      glare.copy(camera.position).addScaledVector(direction, 10).project(camera);
      const fade =
        glare.z < 1
          ? 1 - T.MathUtils.smoothstep(Math.max(Math.abs(glare.x), Math.abs(glare.y)), 0.98, 1.66)
          : 0;
      if (fade === 0) glare.set(-1, -1, 0);
      else glare.set(glare.x * 0.5 + 0.5, glare.y * 0.5 + 0.5, fade);
      renderer.setRenderTarget(frame);
      renderer.render(scene, camera);
      renderer.setRenderTarget(bright);
      brightPass.render(renderer);
      blur(bright, mid, 1, 0);
      blur(mid, bloom, 0, 1);
      blur(bloom, spread, 1.3, 0);
      blur(spread, veil, 0, 1.3);
      if (fade > 0) {
        renderer.setRenderTarget(rays);
        rayPass.render(renderer);
      }
      renderer.setRenderTarget(null);
      lens.render(renderer);
    },
  };
}
