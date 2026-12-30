// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc. https://www.aib.vote
// The camera: four samples for every edge, contact shade, beams of light, depth of field, glow and film.
import * as T from 'three';
import { COMMON, env, Pass } from './env';
import { edgeSamples } from '../runtime/quality';

const half = (w: number, h: number, extra: T.RenderTargetOptions = {}) => new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, depthBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter, ...extra });
const NEAR = .05, FAR = 2400;
const DEPTH = /* glsl */`uniform highp sampler2D uDepth;float metres(vec2 u){float z=textureLod(uDepth,u,0.).r*2.-1.;return ${(2 * NEAR * FAR).toFixed(3)}/(${(FAR + NEAR).toFixed(3)}-z*${(FAR - NEAR).toFixed(3)});}`;

export class Lens {
  static readonly near = NEAR; static readonly far = FAR;
  readonly scene: T.WebGLRenderTarget;
  private readonly ground: T.WebGLRenderTarget; private readonly groundB: T.WebGLRenderTarget;
  private readonly beam: T.WebGLRenderTarget; private readonly beamB: T.WebGLRenderTarget;
  private readonly lit: T.WebGLRenderTarget; private readonly blur: T.WebGLRenderTarget; private readonly blurB: T.WebGLRenderTarget;
  private readonly glow: T.WebGLRenderTarget[]; private readonly glowUp: T.WebGLRenderTarget[];
  private readonly u = {
    uColour: { value: null as T.Texture | null }, uDepth: { value: null as T.Texture | null }, uShade: { value: null as T.Texture | null }, uBeam: { value: null as T.Texture | null }, uBlur: { value: null as T.Texture | null }, uGlow: { value: null as T.Texture | null }, uSrc: { value: null as T.Texture | null }, uAdd: { value: null as T.Texture | null },
    uInv: { value: new T.Matrix4() }, uProj: { value: new T.Matrix4() }, uViewM: { value: new T.Matrix4() }, uCam: { value: new T.Vector3() }, uSunView: { value: new T.Vector3() },
    uPx: { value: new T.Vector2() }, uDir: { value: new T.Vector2() }, uFocus: { value: 2 }, uAperture: { value: 1 }, uTan: { value: new T.Vector2() }, uFrame: { value: 0 }, uDogView: { value: new T.Vector3() }, uUpView: { value: new T.Vector3() }, uBack: { value: new T.Matrix4() }, toneMappingExposure: { value: 1 }, uFirst: { value: 0 },
  };
  private readonly passes: Record<'shade' | 'smooth' | 'beam' | 'beamBlur' | 'join' | 'coc' | 'gather' | 'fill' | 'down' | 'up' | 'film', Pass>;
  exposure = .74; aperture = .34; focus = 2;
  constructor(readonly renderer: T.WebGLRenderer) {
    const depthTexture = new T.DepthTexture(4, 4, T.UnsignedIntType);
    this.scene = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: edgeSamples(renderer), depthTexture, minFilter: T.LinearFilter, magFilter: T.LinearFilter });
    this.ground = half(4, 4); this.groundB = half(4, 4); this.beam = half(4, 4); this.beamB = half(4, 4); this.lit = half(4, 4); this.blur = half(4, 4); this.blurB = half(4, 4);
    this.glow = Array.from({ length: 6 }, () => half(4, 4)); this.glowUp = Array.from({ length: 5 }, () => half(4, 4));
    const u = { ...env, ...this.u } as unknown as Record<string, T.IUniform>, of = (code: string) => Pass.of(code, u);
    this.passes = {
      // Corners get darker, and a short ray towards the sun finds the thin gap under a paw.
      shade: of(DEPTH + /* glsl */`uniform mat4 uProj,uBack;uniform vec4 uPond;uniform vec2 uTan,uPx;uniform vec3 uSunView,uDogView,uUpView;uniform float uFrame;
        vec3 at(vec2 u){float z=metres(u);return vec3((u*2.-1.)*uTan*z,-z);}
        float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
        void main(){float z=metres(vUv);if(z>60.){outColor=vec4(1.,1.,z,1.);return;}
          {vec3 w=(uBack*vec4(at(vUv),1.)).xyz;vec2 q=abs(w.xz-uPond.xy);if(abs(w.y-uPond.z)<.003+.0012*z&&max(q.x,q.y)<uPond.w){outColor=vec4(1.,1.,z,1.);return;}}
          vec3 p=at(vUv),dx=at(vUv+vec2(uPx.x,0.))-p,ex=p-at(vUv-vec2(uPx.x,0.)),dy=at(vUv+vec2(0.,uPx.y))-p,ey=p-at(vUv-vec2(0.,uPx.y));
          vec3 n=normalize(cross(abs(dx.z)<abs(ex.z)?dx:ex,abs(dy.z)<abs(ey.z)?dy:ey));
          float spin=ign(gl_FragCoord.xy)*6.2831853,r=clamp(.10+z*.012,.1,.5),occ=0.;
          for(int i=0;i<10;i++){float k=(float(i)+.5)/10.,a=spin+float(i)*2.39996;vec2 o=vec2(cos(a),sin(a))*sqrt(k)*r/(z*uTan)*.5;o=clamp(o,-.12,.12);vec3 d=at(vUv+o)-p;float l2=dot(d,d);occ+=max(0.,dot(d,n)-.012*z*.3-.004)/(l2+.0015)*step(l2,r*r*2.2);}
          float ao=pow(max(0.,1.-occ*r*.16),1.25);
          float hit=0.;if(z<16.){float reach=.02+.022*z;vec3 s=uSunView*reach/10.;vec3 q=p+n*.0016*z+s*(.25+fract(spin));for(int i=0;i<10;i++){vec4 c=uProj*vec4(q,1.);vec2 e=c.xy/c.w*.5+.5;float gap=-q.z-metres(e);if(gap>.0012*z&&gap<.018+.012*z){hit=1.-float(i)/14.;break;}q+=s;}}
          // Hair shades itself already. To this pass its loose ends look like holes.
          vec3 g=p-uDogView;float fur=smoothstep(.02,.06,dot(g,uUpView))*(1.-smoothstep(.38,.46,length(g)));
          outColor=vec4(mix(ao,1.,fur*.72),1.-hit*(1.-smoothstep(9.,16.,z))*(1.-fur*.86),z,1.);}`),
      smooth: of(/* glsl */`uniform sampler2D uSrc;uniform vec2 uDir;void main(){vec4 c=texture(uSrc,vUv);vec2 s=c.xy;float w=1.;for(int i=-2;i<=2;i++){if(i==0)continue;vec4 t=texture(uSrc,vUv+uDir*float(i));float k=exp(-abs(t.z-c.z)*30./max(c.z,.2))*(1.-.18*abs(float(i)));s+=t.xy*k;w+=k;}outColor=vec4(s/w,c.z,1.);}`),
      // March through the air and ask the shadow map whether the sun reaches each step.
      beam: of(COMMON.replaceAll('cameraPosition', 'uCam').replace('precision highp sampler2DShadow;', 'precision highp sampler2DShadow;uniform vec3 uCam;') + DEPTH + /* glsl */`uniform mat4 uInv;uniform float uFrame;
        void main(){vec4 w=uInv*vec4(vUv*2.-1.,1.,1.);vec3 d=normalize(w.xyz/w.w-uCam);vec4 v=uInv*vec4(vUv*2.-1.,0.,1.);float z=metres(vUv),l=min(z*1.06,58.);float s=0.,j=ign(gl_FragCoord.xy);const int N=20;
          for(int i=0;i<N;i++){float t=l*pow((float(i)+j)/float(N),1.5);vec3 p=uCam+d*t;vec4 c=uFarMat*vec4(p,1.);vec3 q=c.xyz*.5+.5;float lit=all(greaterThan(q.xy,vec2(.01)))&&all(lessThan(q.xy,vec2(.99)))?texture(uFar,q-vec3(0.,0.,.001)):.0;float dens=exp(-max(0.,p.y)*.16)*(.7+.6*texture(uNoise,p.xz*.013+uTime*.004+p.y*.02).r);s+=lit*dens*1.5*sqrt((float(i)+j)/float(N))*l/float(N);}
          float c=dot(d,uSunDir);outColor=vec4(uSunCol*vec3(1.08,.92,.64)*s*.0019*uHaze*(phase(c,.62)*1.35+phase(c,.1)*.30),z);}`),
      beamBlur: of(/* glsl */`uniform sampler2D uSrc;uniform vec2 uDir;void main(){vec4 c=texture(uSrc,vUv);vec3 s=c.rgb;float w=1.;for(int i=-4;i<=4;i++){if(i==0)continue;vec4 t=texture(uSrc,vUv+uDir*float(i));float k=exp(-abs(t.a-c.a)*3./max(c.a,1.)-float(i*i)*.07);s+=t.rgb*k;w+=k;}outColor=vec4(s/w,c.a);}`),
      join: of(DEPTH + /* glsl */`uniform sampler2D uColour,uShade,uBeam;uniform float uFocus,uAperture;uniform vec2 uPx;
        void main(){vec3 c=max(texture(uColour,vUv).rgb,0.);
          // Thin hair covers only some of the four samples. Where it does, neighbours share, or a pattern of dots shows.
          vec4 near=vec4(0.);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++)near+=texture(uColour,vUv+vec2(x,y)*uPx)*float((2-abs(x))*(2-abs(y)))/16.;c=mix(c,max(near.rgb,0.),.92*smoothstep(.01,.12,1.-near.a));float z=metres(vUv);vec2 s=texture(uShade,vUv).xy;
          c*=mix(1.,s.x,.82*exp(-z*.03))*mix(1.,s.y,.62);c+=texture(uBeam,vUv).rgb;
          // Thin lens: the circle grows with the distance from the plane in focus.
          float b=uAperture*(z-uFocus)/z;b=sign(b)*max(0.,abs(b)-.12);b=z<uFocus?max(b*.8,-1.):min(b,1.);outColor=vec4(min(c,vec3(90.)),b*.5+.5);}`),
      coc: of(/* glsl */`uniform sampler2D uSrc;void main(){outColor=texture(uSrc,vUv);}`),
      gather: of(/* glsl */`uniform sampler2D uSrc;uniform vec2 uPx;void main(){vec4 c=texture(uSrc,vUv);float me=abs(c.a*2.-1.),far=c.a*2.-1.;vec3 s=c.rgb;float w=1.,cover=me;
          for(int i=1;i<44;i++){float r=sqrt(float(i)/44.),a=float(i)*2.39996323;vec4 t=texture(uSrc,vUv+vec2(cos(a),sin(a))*r*uPx*11.);float k=t.a*2.-1.,size=abs(k);
            // A sharp foreground does not bleed into the soft distance.
            float reach=smoothstep(r-.12,r+.12,k>far+.02?min(size,max(me,.0)):size);s+=t.rgb*reach*(1.+.12*min(8.,max(t.r,t.g)));w+=reach*(1.+.12*min(8.,max(t.r,t.g)));cover=max(cover,k<0.?reach*size:0.);}
          outColor=vec4(s/w,cover);}`),
      fill: of(/* glsl */`uniform sampler2D uSrc;uniform vec2 uPx;void main(){vec4 s=texture(uSrc,vUv)*2.;for(int i=0;i<6;i++){float a=float(i)*1.0472;s+=texture(uSrc,vUv+vec2(cos(a),sin(a))*uPx*1.3);}outColor=s/8.;}`),
      down: of(/* glsl */`uniform sampler2D uSrc;uniform vec2 uPx;uniform float uFirst;vec3 g(vec2 o){vec3 c=texture(uSrc,vUv+o*uPx).rgb;if(uFirst>.5){float l=max(c.r,max(c.g,c.b));c*=smoothstep(1.2,7.,l);c/=1.+l*.06;}return c;}
        void main(){vec3 c=g(vec2(0.))*.125+(g(vec2(-2.,2.))+g(vec2(2.,2.))+g(vec2(-2.,-2.))+g(vec2(2.,-2.)))*.03125+(g(vec2(0.,2.))+g(vec2(-2.,0.))+g(vec2(2.,0.))+g(vec2(0.,-2.)))*.0625+(g(vec2(-1.,1.))+g(vec2(1.,1.))+g(vec2(-1.,-1.))+g(vec2(1.,-1.)))*.125;outColor=vec4(c,1.);}`),
      up: of(/* glsl */`uniform sampler2D uSrc,uAdd;uniform vec2 uPx;vec3 g(float x,float y){return texture(uSrc,vUv+vec2(x,y)*uPx).rgb;}void main(){vec3 c=(g(0.,0.)*4.+(g(-1.,0.)+g(1.,0.)+g(0.,-1.)+g(0.,1.))*2.+g(-1.,-1.)+g(1.,-1.)+g(-1.,1.)+g(1.,1.))/16.;outColor=vec4(texture(uAdd,vUv).rgb+c*.86,1.);}`),
      film: of(/* glsl */`
        ${T.ShaderChunk.tonemapping_pars_fragment}
        uniform sampler2D uColour,uBlur,uGlow;uniform vec2 uPx;uniform float uFrame;
        float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
        void main(){vec4 s=texture(uColour,vUv);vec3 n=texture(uColour,vUv+vec2(0.,uPx.y)).rgb+texture(uColour,vUv-vec2(0.,uPx.y)).rgb+texture(uColour,vUv+vec2(uPx.x,0.)).rgb+texture(uColour,vUv-vec2(uPx.x,0.)).rgb;
          // Undo a little of the softness that the samples add.
          vec3 c=max(vec3(0.),s.rgb+clamp((s.rgb-n*.25)*.42,-.25*s.rgb-.02,.35*s.rgb+.02));
          vec4 b=texture(uBlur,vUv);float k=smoothstep(.04,.30,max(abs(s.a*2.-1.),b.a));c=mix(c,b.rgb,k);
          c+=texture(uGlow,vUv).rgb*.055;vec2 q=vUv-.5;c*=1.-dot(q,q)*.52;
          c=AgXToneMapping(c);
          // A warmer print: more contrast and colour than plain AgX.
          c=max(c,0.);float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,1.30);c=pow(max(c,0.),vec3(1.25))*vec3(1.10,1.065,1.0);
          c=mix(c*12.92,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,c));
          c+=(h(gl_FragCoord.xy+uFrame*7.31)-.5)*.016;outColor=vec4(c,1.);}`),
    };
  }
  resize(w: number, h: number): void {
    this.scene.setSize(w, h); this.lit.setSize(w, h); const a = Math.ceil(w / 2), b = Math.ceil(h / 2), c = Math.ceil(w / 4), d = Math.ceil(h / 4);
    for (const t of [this.ground, this.groundB, this.blur, this.blurB]) t.setSize(a, b); for (const t of [this.beam, this.beamB]) t.setSize(c, d);
    this.glow.forEach((t, i) => t.setSize(Math.max(2, w >> i + 1), Math.max(2, h >> i + 1))); this.glowUp.forEach((t, i) => t.setSize(Math.max(2, w >> i + 1), Math.max(2, h >> i + 1)));
  }
  render(scene: T.Scene, camera: T.PerspectiveCamera, output: T.WebGLRenderTarget | null = null): void {
    const r = this.renderer, u = this.u, { width: w, height: h } = this.scene, p = this.passes;
    r.setRenderTarget(this.scene); r.clear(); r.render(scene, camera);
    u.uDepth.value = this.scene.depthTexture; u.uInv.value.copy(camera.matrixWorld).multiply(camera.projectionMatrixInverse); u.uProj.value.copy(camera.projectionMatrix); u.uCam.value.copy(camera.position); u.uBack.value.copy(camera.matrixWorld); env.uEye.value.copy(camera.position);
    const t = Math.tan(camera.fov * Math.PI / 360); u.uTan.value.set(t * camera.aspect, t); u.uSunView.value.copy(env.uSunDir.value).transformDirection(camera.matrixWorldInverse); u.uFrame.value = (u.uFrame.value + 1) % 64; u.uDogView.value.copy(env.uDog.value).applyMatrix4(camera.matrixWorldInverse); u.uUpView.value.set(0, 1, 0).transformDirection(camera.matrixWorldInverse);
    const blurred = (pass: Pass, a: T.WebGLRenderTarget, b: T.WebGLRenderTarget) => { u.uSrc.value = a.texture; u.uDir.value.set(1 / a.width, 0); pass.draw(r, b); u.uSrc.value = b.texture; u.uDir.value.set(0, 1 / a.height); pass.draw(r, a); };
    u.uPx.value.set(1 / w, 1 / h); p.shade.draw(r, this.ground); blurred(p.smooth, this.ground, this.groundB);
    p.beam.draw(r, this.beam); blurred(p.beamBlur, this.beam, this.beamB);
    u.uColour.value = this.scene.texture; u.uShade.value = this.ground.texture; u.uBeam.value = this.beam.texture; u.uFocus.value = this.focus; u.uAperture.value = this.aperture; p.join.draw(r, this.lit);
    u.uSrc.value = this.lit.texture; p.coc.draw(r, this.blurB); u.uSrc.value = this.blurB.texture; u.uPx.value.set(1 / this.blur.width * h / 900, 1 / this.blur.height * h / 900); p.gather.draw(r, this.blur); u.uSrc.value = this.blur.texture; u.uPx.value.set(1 / this.blur.width, 1 / this.blur.height); p.fill.draw(r, this.blurB);
    let from: T.WebGLRenderTarget = this.lit;
    this.glow.forEach((to, i) => { u.uSrc.value = from.texture; u.uPx.value.set(1 / from.width, 1 / from.height); u.uFirst.value = i ? 0 : 1; p.down.draw(r, to); from = to; });
    for (let i = this.glowUp.length - 1; i >= 0; i--) { u.uSrc.value = from.texture; u.uAdd.value = this.glow[i]!.texture; u.uPx.value.set(1 / from.width, 1 / from.height); p.up.draw(r, this.glowUp[i]!); from = this.glowUp[i]!; }
    u.uColour.value = this.lit.texture; u.uBlur.value = this.blurB.texture; u.uGlow.value = from.texture; u.uPx.value.set(1 / w, 1 / h); u.toneMappingExposure.value = this.exposure; p.film.draw(r, output);
  }
}
