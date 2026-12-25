// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Drops thrown up where the water breaks. Each one lives for a moment, asks the river whether its
// place is churning, and falls back. Nothing is stored, so the drops cost no memory traffic.
import {BufferAttribute, BufferGeometry, GLSL3, Points, ShaderMaterial, type IUniform} from 'three';
import {LENGTH, half, middle, random} from './land';
import {lightGLSL} from './light';
import {riverGLSL} from './river';
import {skinGLSL} from './skin';

const DROPS = 44000;

export class Spray {
  readonly points: Points<BufferGeometry, ShaderMaterial>;
  constructor(uniforms: Record<string, IUniform>, screen: IUniform) {
    const next = random(77), seed = new Float32Array(DROPS * 4);
    for (let i = 0; i < DROPS; i++) {
      const x = (next() - .5) * (LENGTH - 6), z = middle(x) + (next() * 2 - 1) * half(x);
      seed.set([x, z, next(), next()], i * 4);
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(DROPS * 3), 3));
    geometry.setAttribute('seed', new BufferAttribute(seed, 4));
    this.points = new Points(geometry, new ShaderMaterial({
      glslVersion: GLSL3, uniforms: {...uniforms, uScreen: screen}, transparent: true, depthWrite: false,
      vertexShader: lightGLSL + riverGLSL + skinGLSL + /* glsl */`
      uniform vec2 uScreen;in vec4 seed;out vec3 vShine;out float vClear;
      void main(){
        float life=.42+.3*seed.w,t=uTime/life+seed.z*9.,turn=floor(t),age=fract(t)*life;
        vec3 r=vec3(windHash(vec2(turn,seed.z*991.)),windHash(vec2(turn+7.,seed.w*733.)),windHash(vec2(turn+3.,seed.z*577.)));
        vec2 p=seed.xy+(r.xy-.5)*1.6,uv=riverUv(p);
        vec4 water=textureLod(tWater,uv,0.);
        float churn=textureLod(tChurn,uv,0.).r;
        gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=1.;vShine=vec3(0);vClear=0.;
        // Crests let go of far more drops than hollows do.
        float crest=textureLod(tSkin,uv,0.).r;
        if(churn*(.5+9.*max(0.,crest))<.10+.45*r.z||water.w<.03)return;
        float up=(.6+2.6*r.z*r.z)*min(1.2,.5+churn);
        vec3 q=vec3(p.x,water.x+crest+.02,p.y)+vec3(water.y*.55+(r.x-.5)*1.3,up,water.z*.55+(r.y-.5)*1.3)*age;
        q.y-=4.9*age*age;
        q.xz+=uWind.xy*uWind.z*age*age*.8;
        if(q.y<water.x-.02)return;
        vec4 e=viewMatrix*vec4(q,1.);
        gl_Position=projectionMatrix*e;
        // A drop smaller than a pixel keeps its light by growing clearer instead.
        float size=(.005+.016*r.y*r.y*r.y)*projectionMatrix[1][1]*uScreen.y*.5/max(-e.z,.3);
        gl_PointSize=clamp(size,1.3,14.);
        float seen=min(1.,size/1.3);
        vClear=.75*seen*seen*smoothstep(life,life*.6,age);
        vec3 look=normalize(q-cameraPosition);
        float ahead=max(dot(look,uMoonDir),0.);
        vShine=vec3(.8,.85,.9)*(uMoonLight*moonSeen(q,vec3(0,1,0))*(.35+2.4*pow(ahead,6.))+skyLight(vec3(0,1,0))*.9);
      }`,
      fragmentShader: `precision highp float;in vec3 vShine;in float vClear;out vec4 result;
      void main(){vec2 q=gl_PointCoord*2.-1.;float a=vClear*smoothstep(1.,.35,dot(q,q));if(a<.01)discard;result=vec4(vShine,a);}`,
    }));
    this.points.frustumCulled = false;
    this.points.renderOrder = 5;
  }
}
