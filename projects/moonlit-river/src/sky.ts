// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Night sky: stars, thin cloud and the moon with its real face and a chosen phase.
import {BackSide, GLSL3, Mesh, ShaderMaterial, SphereGeometry, type IUniform, type Texture} from 'three';
import {lightGLSL} from './light';

export class Sky {
  readonly mesh: Mesh<SphereGeometry, ShaderMaterial>;
  readonly phase = {value: 1};
  constructor(moon: Texture, uniforms: Record<string, IUniform>) {
    const material = new ShaderMaterial({
      glslVersion: GLSL3, side: BackSide, depthWrite: false, uniforms: {...uniforms, tMoon: {value: moon}, uPhase: this.phase},
      vertexShader: 'out vec3 vLook;void main(){vLook=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
      fragmentShader: lightGLSL + /* glsl */`
      uniform sampler2D tMoon;uniform float uPhase;
      in vec3 vLook;out vec4 result;
      void main(){
        vec3 d=normalize(vLook),c=skyAt(d);
        float cloud=d.y>0.?veil(d.xz/(d.y+.12)*.8):0.;
        // Stars: one in some of the cells of a grid wrapped round the sky.
        vec3 a=abs(d);
        vec2 face=a.y>a.x&&a.y>a.z?d.xz/a.y:a.x>a.z?d.yz/a.x+7.:d.xy/a.z+19.;
        vec2 cell=floor(face*110.),f=fract(face*110.)-.5;
        float pick=windHash(cell),size=windHash(cell+51.);
        vec2 shift=(vec2(windHash(cell+3.),windHash(cell+8.))-.5)*.7;
        float star=step(.86,pick)*exp(-dot(f-shift,f-shift)*mix(210.,70.,pow(size,8.)))*mix(.05,.5,pow(size,6.));
        star*=.75+.25*sin(uTime*(2.+4.*size)+pick*90.);
        c+=star*mix(vec3(1.,.82,.66),vec3(.72,.84,1.),windHash(cell+77.))*smoothstep(0.,.3,d.y);
        // The moon is drawn about three times its real width.
        const float RADIUS=.0145;
        vec3 side=normalize(cross(vec3(0,1,0),uMoonDir)),top=cross(uMoonDir,side);
        vec2 q=vec2(dot(d,side),dot(d,top))/RADIUS;
        float r2=dot(q,q);
        if(r2<1.05&&dot(d,uMoonDir)>0.){
          vec3 n=vec3(-q.x,q.y,sqrt(max(0.,1.-r2)));
          float turn=acos(clamp(uPhase*2.-1.,-1.,1.));
          float lit=smoothstep(-.05,.35,dot(n,vec3(sin(turn),0.,cos(turn))));
          vec2 uv=vec2(atan(n.x,n.z)/6.2831853+.5,asin(clamp(n.y,-1.,1.))/3.14159265+.5);
          vec3 ground=textureLod(tMoon,uv,0.).rgb;
          vec3 tint=mix(uMoonLight,uMoonGlint,.5);tint/=max(max(tint.r,tint.g),max(tint.b,1e-4));
          c=mix(c,tint*ground*(5.5*lit+.03),smoothstep(1.05,.95,r2));
        }
        // Hills far beyond the forest close the valley.
        float bearing=atan(d.z,d.x);
        c=mix(c,uSkySide*1.1+uMoonLight*(.02+.35*pow(max(dot(d,uMoonDir),0.),60.)),cloud*.62);
        for(int i=0;i<3;i++){
          float k=float(i),ridge=.115-.03*k+.075*(windNoise(vec2(bearing*(2.2+k)+k*7.,k*3.))-.5)+.02*(windNoise(vec2(bearing*(13.+5.*k),k))-.5)+.005*windNoise(vec2(bearing*160.,k));
          vec3 hill=mix(uSkySide*.62+uMoonLight*.010,vec3(.012,.017,.018),.25+.28*k);
          c=mix(c,hill,smoothstep(.0015,-.0015,d.y-ridge));
        }
        result=vec4(c,1.);
      }`,
    });
    this.mesh = new Mesh(new SphereGeometry(150, 32, 20), material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 10;
  }
}
