// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// The surface you see: the solved river, ripples that ride on it, foam, and the light that
// bounces off it or goes through it.
import {BufferAttribute, BufferGeometry, GLSL3, Matrix4, Mesh, ShaderMaterial, Vector2, type IUniform, type Texture} from 'three';
import {LENGTH, clamp, half, middle, mix, sandbar, smooth} from './land';
import {lightGLSL} from './light';
import {riverGLSL} from './river';

const ROWS_ACROSS = 168;

/** A mesh that follows the bends, so that few of its triangles lie under dry land. */
function sheet(): BufferGeometry {
  const xs: number[] = [];
  for (let x = -90; x < -LENGTH / 2; x += Math.max(.16, (-LENGTH / 2 - x) * .1)) xs.push(x);
  for (let x = -LENGTH / 2; x < LENGTH / 2; x += .15) xs.push(x);
  for (let x = LENGTH / 2; x < 70; x += Math.max(.16, (x - LENGTH / 2) * .1)) xs.push(x);
  const place = new Float32Array(xs.length * ROWS_ACROSS * 3), probe = new Float32Array(xs.length * ROWS_ACROSS * 2), index: number[] = [];
  xs.forEach((x, i) => {
    const bar = Math.max(...[1, 2.5, 4, 6].map(d => sandbar(x, middle(x) - half(x) - d)));
    const low = middle(x) - half(x) - 2 - 6.5 * smooth(0, .3, bar), high = middle(x) + half(x) + 1.8;
    for (let j = 0; j < ROWS_ACROSS; j++) {
      const k = i * ROWS_ACROSS + j;
      const z = low + (high - low) * j / (ROWS_ACROSS - 1), end = clamp(x, 1.6 - LENGTH / 2, LENGTH / 2 - 1.6);
      place.set([x, 0, z], k * 3);
      // Past either end of the solved river, repeat the water that arrives or leaves there.
      probe.set(end === x ? [x, z] : [end, middle(end) + (z - middle(x)) * mix(1, .7, smooth(0, 3, Math.abs(x - end)))], k * 2);
      if (i && j) index.push(k - ROWS_ACROSS - 1, k - ROWS_ACROSS, k - 1, k - 1, k - ROWS_ACROSS, k);
    }
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(place, 3));
  geometry.setAttribute('probe', new BufferAttribute(probe, 2));
  geometry.setIndex(index);
  return geometry;
}

const surfaceGLSL = /* glsl */`
uniform sampler2D tRipple,tChop;
const float CYCLE=.62;
// Ripples ride the current. Two copies take turns, each starting again before it is stretched out of shape.
void ride(vec2 p,vec2 speed,out vec2 a,out vec2 b,out float mixB){
  float t=uTime/CYCLE+windNoise(p*.23)*3.;
  float f=fract(t),g=fract(t+.5);
  a=p-speed*(f-.5)*CYCLE;b=p-speed*(g-.5)*CYCLE+vec2(3.7,1.3);
  mixB=abs(2.*f-1.);
}`;

export class Water {
  readonly mesh: Mesh<BufferGeometry, ShaderMaterial>;
  readonly own = {
    tSolid: {value: null as Texture | null}, tDepth: {value: null as Texture | null}, tAround: {value: null as Texture | null},
    uUnproject: {value: new Matrix4()}, uProject: {value: new Matrix4()}, uScreen: {value: new Vector2(1, 1)},
    tRipple: {value: null as Texture | null}, tChop: {value: null as Texture | null},
  };
  constructor(ripple: Texture, chop: Texture, uniforms: Record<string, IUniform>) {
    this.own.tRipple.value = ripple;
    this.own.tChop.value = chop;
    const material = new ShaderMaterial({
      glslVersion: GLSL3, uniforms: {...uniforms, ...this.own},
      vertexShader: lightGLSL + riverGLSL + surfaceGLSL + /* glsl */`
      in vec2 probe;out vec3 vPlace;out vec2 vProbe;
      void main(){
        vProbe=probe;
        vec2 p=position.xz,uv=riverUv(probe),a,b;float w;
        vec4 water=textureLod(tWater,uv,0.),foam=textureLod(tFoam,uv,0.);
        // The mesh is coarser than the solver, so it needs the level round about and not at one point.
        const float o=.085;
        float level=(water.x*2.+textureLod(tWater,riverUv(probe+vec2(o,0)),0.).x+textureLod(tWater,riverUv(probe-vec2(o,0)),0.).x
          +textureLod(tWater,riverUv(probe+vec2(0,o)),0.).x+textureLod(tWater,riverUv(probe-vec2(0,o)),0.).x)/6.;
        ride(p,water.yz,a,b,w);
        // Broken water heaves. The solver sees only its average height.
        float heave=mix(textureLod(tChop,a/5.3,4.).a,textureLod(tChop,b/5.3,4.).a,w);
        float still=textureLod(tRipple,p/7.1+vec2(0.,uTime*.012),3.5).a;
        float quick=length(water.yz),deep=smoothstep(.02,.3,water.w);
        float y=level+deep*(heave*(.012+.085*foam.a)+still*.013*min(quick,3.));
        vPlace=vec3(p.x,y,p.y);
        gl_Position=projectionMatrix*viewMatrix*vec4(vPlace,1.);
      }`,
      fragmentShader: lightGLSL + riverGLSL + surfaceGLSL + /* glsl */`
      uniform sampler2D tSolid,tDepth;uniform samplerCube tAround;
      uniform mat4 uUnproject,uProject;uniform vec2 uScreen;
      in vec3 vPlace;in vec2 vProbe;out vec4 result;
      vec3 behind(vec2 uv){
        vec4 q=uUnproject*vec4(vec3(uv,textureLod(tDepth,uv,0.).r)*2.-1.,1.);
        return q.xyz/q.w;
      }
      // The picture round the river, bent so that near trees line up with where they stand.
      vec3 around(vec3 p,vec3 r,float lod){
        vec3 far=max((vec3(60.,34.,17.)-p)/r,(vec3(-60.,-9.,-22.)-p)/r);
        float t=min(far.x,min(far.y,far.z));
        vec3 q=p+r*t-vec3(-3.,2.5,1.);
        return textureLod(tAround,vec3(-q.x,q.yz),lod).rgb;
      }
      void main(){
        vec2 p=vPlace.xz,uv=riverUv(vProbe),screen=gl_FragCoord.xy/uScreen;
        vec3 v=normalize(cameraPosition-vPlace);
        vec4 water=texture(tWater,uv),foam=texture(tFoam,uv),incline=texture(tSlope,uv);
        if(water.w<-.4)discard;
        vec2 speed=water.yz,a,b;float w,quick=length(speed);
        ride(p,speed,a,b,w);
        float gust=gustAt(p),blow=uWind.z*gust;
        // Slopes add up; what is too fine to draw at this distance adds to the roughness instead.
        vec2 slope=incline.xy*.36;float lost=.0026+.0004*blow+.03*foam.a+.006*foam.g;
        vec4 s;float k;
        float calm=smoothstep(.03,.25,water.w);
        vec4 broad=mix(texture(tRipple,a/3.3),texture(tRipple,b/3.3),w);
        k=(.006+.010*min(quick,3.))*calm;slope+=broad.xy*k;lost+=k*k*max(0.,broad.z-dot(broad.xy,broad.xy));
        s=mix(texture(tRipple,a.yx/.58+.3),texture(tRipple,b.yx/.58+.3),w);
        k=(.013+.010*min(quick,3.))*calm;slope+=s.yx*k;lost+=k*k*max(0.,s.z-dot(s.xy,s.xy));
        vec4 broken=mix(texture(tChop,a/2.6),texture(tChop,b/2.6),w);
        k=.03*smoothstep(1.2,2.8,quick)+.30*foam.a+.05*foam.r;slope+=broken.xy*k;lost+=k*k*max(0.,broken.z-dot(broken.xy,broken.xy));
        // Wind writes its own ripples, finer and only where a gust touches down.
        vec2 along=vec2(dot(p,uWind.xy),dot(p,vec2(-uWind.y,uWind.x)));
        s=texture(tRipple,vec2(along.x-uTime*(.25+.05*uWind.z),along.y*.62)/1.05);
        k=.0125*pow(blow,1.25);slope+=(s.x*uWind.xy+s.y*.62*vec2(-uWind.y,uWind.x))*k;lost+=k*k*max(0.,s.z-dot(s.xy,s.xy));
        s=texture(tRipple,vec2(along.x-uTime*(.7+.09*uWind.z),along.y*.55)/4.6);
        k=.008*blow;slope+=(s.x*uWind.xy+s.y*.55*vec2(-uWind.y,uWind.x))*k;
        vec3 n=normalize(vec3(-slope.x,1.,-slope.y));
        if(dot(n,v)<.05)n=normalize(n+v*(.05-dot(n,v)));

        // Through the surface.
        vec3 straight=behind(screen);
        float over=vPlace.y-straight.y;
        vec3 t=refract(-v,n,1./1.33);
        float deep=clamp(water.w,.02,3.);
        vec4 q=uProject*vec4(vPlace+t*min(deep/max(-t.y,.35),1.6),1.);
        vec2 bent=clamp(q.xy/q.w*.5+.5,.001,.999);
        vec3 bed=behind(bent);
        if(bed.y>vPlace.y||distance(bed,cameraPosition)<distance(vPlace,cameraPosition)){bent=screen;bed=straight;}
        float path=distance(bed,vPlace);
        vec3 below=textureLod(tSolid,bent,0.).rgb;
        float seen=moonSeen(vPlace,vec3(0,1,0)),down=max(uMoonDir.y,0.);
        vec3 sky=skyLight(vec3(0,1,0)),lit=uMoonLight*down*seen+sky;
        vec3 keep=exp(-vec3(1.55,1.02,.98)*(path+max(0.,vPlace.y-bed.y)*.7));
        vec3 milk=lit*mix(vec3(.058,.076,.088),vec3(.22,.28,.30),clamp(foam.g*.8,0.,.75));
        vec3 body=below*keep+milk*(1.-keep*mix(1.,.3,foam.g));

        // Off the surface.
        float nv=max(dot(n,v),.03),f=.04+.96*pow(1.-nv,3.1);
        vec3 r=reflect(-v,n);r.y=max(r.y,.015);r=normalize(r);
        // Gaps between the leaves let some sky through, which the small cube picture has lost.
        vec3 mirror=mix(around(vPlace,r,clamp(log2(1.+lost*160.),0.,5.)),skyAt(r),.5*smoothstep(.04,.34,nv));
        vec3 h=normalize(v+uMoonDir);
        // A wide soft lobe for ripples too small to see, and hard points where one of them faces the moon.
        vec3 spark=uMoonGlint*3.14159*seen*fresnel(dot(v,h))*(.26*glint(n,v,uMoonDir,lost)+.09*glint(n,v,uMoonDir,lost*.14));
        // Away from the place where still water would mirror the moon, only stray points are left.
        float off=dot(h.xz,h.xz)/max(h.y*h.y,.01);
        spark*=.24+.94*exp(-off/(.010+.0011*blow));
        spark/=1.+max(spark.r,max(spark.g,spark.b))*.35;
        vec3 c=mix(body,mirror,f)+spark;

        // Foam: a lace of bubbles that thins into streaks.
        float fine=mix(texture(tChop,a/.93+.4).a,texture(tChop,b/.93+.4).a,w);
        float lace=broken.a*.26+fine*.22+broad.a*.07;
        float cover=smoothstep(.30,.98,foam.r*1.02+lace*(.55+.45*foam.r)-.06);
        cover=max(cover*.93,.30*smoothstep(.12,.5,foam.r)*smoothstep(-.4,1.6,fine+broken.a*.6));
        vec3 m=normalize(vec3(-slope.x*.8-.10*broken.x,1.,-slope.y*.8-.10*broken.y));
        float grain=.80+.13*fine;
        vec3 froth=vec3(.70,.78,.87)*grain*(uMoonLight*seen*(.80*max(dot(m,uMoonDir),0.)+.16)+skyLight(m)*1.35);
        c=mix(c,froth,cover);

        // Where the water thins to nothing it lets the ground through.
        float edge=smoothstep(0.,.035,over);
        c=mix(textureLod(tSolid,screen,0.).rgb,c,edge);
        result=vec4(c,1.);
      }`,
    });
    this.mesh = new Mesh(sheet(), material);
    this.mesh.frustumCulled = false;
  }
}
