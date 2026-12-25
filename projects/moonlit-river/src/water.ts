// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// The surface you see: the solved river, ripples that ride on it, foam, and the light that
// bounces off it or goes through it.
import {BufferAttribute, BufferGeometry, GLSL3, Matrix4, Mesh, ShaderMaterial, Vector2, type IUniform, type Texture} from 'three';
import {COLUMNS, LENGTH, ROWS, clamp, half, middle, mix, sandbar, smooth} from './land.ts';
import {lightGLSL} from './light.ts';
import {riverGLSL} from './river.ts';
import {skinGLSL} from './skin.ts';

const ROWS_ACROSS = 224, STRETCH = 26;

/** A mesh that follows the bends, so that few of its triangles lie under dry land. */
function sheet(): BufferGeometry {
  const xs: number[] = [];
  for (let x = -90; x < -LENGTH / 2; x += Math.max(.16, (-LENGTH / 2 - x) * .1)) xs.push(x);
  for (let x = -LENGTH / 2; x < LENGTH / 2; x += .1) xs.push(x);
  for (let x = LENGTH / 2; x < 70; x += Math.max(.16, (x - LENGTH / 2) * .1)) xs.push(x);
  const place = new Float32Array(xs.length * ROWS_ACROSS * 3), probe = new Float32Array(xs.length * ROWS_ACROSS * 2), index: number[] = [];
  const twin = new Float32Array(probe.length);
  xs.forEach((x, i) => {
    const bar = Math.max(...[1, 2.5, 4, 6].map(d => sandbar(x, middle(x) - half(x) - d)));
    const low = middle(x) - half(x) - 2 - 6.5 * smooth(0, .3, bar), high = middle(x) + half(x) + 1.8;
    for (let j = 0; j < ROWS_ACROSS; j++) {
      const k = i * ROWS_ACROSS + j;
      const z = low + (high - low) * j / (ROWS_ACROSS - 1), end = clamp(x, 1.6 - LENGTH / 2, LENGTH / 2 - 1.6);
      place.set([x, 0, z], k * 3);
      // Past either end of the solved river, repeat the water that arrives or leaves there.
      probe.set(end === x ? [x, z] : [end, middle(end) + (z - middle(x)) * mix(1, .7, smooth(0, 3, Math.abs(x - end)))], k * 2);
      // Short waves cannot be repeated like that: one column of them would run out into rings. They come from a stretch further in.
      const past = Math.abs(x - end), from = end - Math.sign(end) * (past < STRETCH ? STRETCH - past : past - STRETCH);
      twin.set(end === x ? [x, z] : [from, middle(from) + (z - middle(x)) * half(from) / half(x)], k * 2);
      if (i && j) index.push(k - ROWS_ACROSS - 1, k - ROWS_ACROSS, k - 1, k - 1, k - ROWS_ACROSS, k);
    }
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(place, 3));
  geometry.setAttribute('probe', new BufferAttribute(probe, 2));
  geometry.setAttribute('twin', new BufferAttribute(twin, 2));
  geometry.setIndex(index);
  return geometry;
}

const surfaceGLSL = /* glsl */`
uniform sampler2D tRipple,tChop;
const float CYCLE=.62,BRIEF=.34;
// Ripples ride the current. Two copies take turns, each starting again before it is stretched out of shape.
void ride(vec2 p,vec2 speed,float cycle,out vec2 a,out vec2 b,out float mixB){
  float t=uTime/cycle+windNoise(p*.23)*3.;
  float f=fract(t),g=fract(t+.5);
  // Each start is somewhere else on the tile, so that nobody sees the same ripple come back.
  a=p-speed*(f-.5)*cycle+floor(t)*vec2(.377,.619);b=p-speed*(g-.5)*cycle+floor(t+.5)*vec2(.377,.619)+vec2(3.7,1.3);
  mixB=abs(2.*f-1.);
}
// Points of light on a grid, on average as bright as an even glow.
float points(vec2 p,float size){
  vec2 cell=floor(p/size);
  float when=windHash(cell),rate=windHash(cell+37.);
  float on=.5+.5*sin(6.2832*(when+uTime*(.7+1.6*rate)));
  on*=on*on;
  return on*on/.2256;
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
      vertexShader: lightGLSL + riverGLSL + skinGLSL + /* glsl */`
      in vec2 probe,twin;out vec3 vPlace;out vec2 vProbe,vTwin;
      float levelAt(vec2 p){return textureLod(tWater,riverUv(p),0.).x;}
      // A smooth curve through the solver's cells. Straight lines between them would show as teeth.
      float curve(vec2 uv){
        const vec2 grid=vec2(${COLUMNS}.,${ROWS}.);
        vec2 q=uv*grid-.5,i=floor(q),f=q-i,f2=f*f,f3=f2*f;
        vec2 w0=(1.-3.*f+3.*f2-f3)/6.,w1=(4.-6.*f2+3.*f3)/6.,w3=f3/6.,w2=1.-w0-w1-w3;
        vec2 g0=w0+w1,g1=w2+w3,u0=(i-.5+w1/g0)/grid,u1=(i+1.5+w3/g1)/grid;
        return g0.y*(g0.x*textureLod(tWater,u0,0.).x+g1.x*textureLod(tWater,vec2(u1.x,u0.y),0.).x)
          +g1.y*(g0.x*textureLod(tWater,vec2(u0.x,u1.y),0.).x+g1.x*textureLod(tWater,u1,0.).x);
      }
      // The level round about, over some forty centimetres.
      float heap(vec2 p){
        const vec4 a=vec4(.13,-.13,0.,.092),b=vec4(.28,-.28,0.,.2);
        return .12*levelAt(p)
          +.07*(levelAt(p+a.xz)+levelAt(p+a.yz)+levelAt(p+a.zx)+levelAt(p+a.zy)+levelAt(p+a.ww)+levelAt(p-a.ww)+levelAt(p+a.ww*vec2(1,-1))+levelAt(p-a.ww*vec2(1,-1)))
          +.04*(levelAt(p+b.xz)+levelAt(p+b.yz)+levelAt(p+b.zx)+levelAt(p+b.zy)+levelAt(p+b.ww)+levelAt(p-b.ww)+levelAt(p+b.ww*vec2(1,-1))+levelAt(p-b.ww*vec2(1,-1)));
      }
      void main(){
        vProbe=probe;vTwin=twin;
        vec2 p=position.xz;
        // Where water breaks, the solver raises walls as steep as its cells allow. Real white water slumps into heaps.
        float level=curve(riverUv(probe)),soft=heap(probe),wild=smoothstep(.01,.15,textureLod(tChurn,riverUv(probe),0.).r);
        level=mix(level,soft,max(wild,smoothstep(.008,.04,abs(level-soft))));
        // Waves shorter than two steps of the mesh would come out as shingles. Their slopes still catch the light.
        vec3 o=vec3(1.,-1.,0.)*(.1+.07*wild);
        vec4 skin=.25*textureLod(tSkin,riverUv(probe),0.)
          +.125*(textureLod(tSkin,riverUv(probe+o.xz),0.)+textureLod(tSkin,riverUv(probe+o.yz),0.)+textureLod(tSkin,riverUv(probe+o.zx),0.)+textureLod(tSkin,riverUv(probe+o.zy),0.))
          +.0625*(textureLod(tSkin,riverUv(probe+o.xx),0.)+textureLod(tSkin,riverUv(probe+o.yy),0.)+textureLod(tSkin,riverUv(probe+o.xy),0.)+textureLod(tSkin,riverUv(probe+o.yx),0.));
        skin=mix(textureLod(tSkin,riverUv(twin),0.),skin,smoothstep(3.,0.,abs(probe.x-p.x)));
        float y=level+skin.r+FOAM_BULK*skin.b;
        vPlace=vec3(p.x,y,p.y);
        gl_Position=projectionMatrix*viewMatrix*vec4(vPlace,1.);
      }`,
      fragmentShader: lightGLSL + riverGLSL + skinGLSL + surfaceGLSL + /* glsl */`
      uniform sampler2D tSolid,tDepth;uniform samplerCube tAround;
      uniform mat4 uUnproject,uProject;uniform vec2 uScreen;
      in vec3 vPlace;in vec2 vProbe,vTwin;out vec4 result;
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
        vec4 water=texture(tWater,uv),incline=texture(tSlope,uv);
        if(water.w<-.4)discard;
        vec2 speed=water.yz,a,b;float w,quick=length(speed);
        ride(p,speed,CYCLE,a,b,w);
        float gust=gustAt(p),blow=uWind.z*gust;
        // Slopes add up; what is too fine to draw at this distance adds to the roughness instead.
        vec4 fine=mix(texture(tFine,riverUv(vTwin)),texture(tFine,uv),smoothstep(3.,0.,abs(vProbe.x-p.x)));
        float calm=smoothstep(.02,.2,water.w),white=clamp(fine.w,0.,1.);
        const vec2 o=vec2(.0032,.0064);
        float rough=max(smoothstep(.01,.15,texture(tChurn,uv).r),smoothstep(.2,.5,length(incline.xy)));
        vec2 slope=.7*mix(incline.xy,.25*(texture(tSlope,uv+o).xy+texture(tSlope,uv-o).xy+texture(tSlope,uv+o*vec2(1,-1)).xy+texture(tSlope,uv-o*vec2(1,-1)).xy),rough)+fine.xy;
        float lost=.0022+.0004*blow+max(0.,fine.z-dot(fine.xy,fine.xy));
        vec4 s;float k;
        s=mix(texture(tRipple,a.yx/.83+.3),texture(tRipple,b.yx/.83+.3),w);
        k=(.022+.022*min(quick,3.))*calm;slope+=s.yx*k;lost+=k*k*max(0.,s.z-dot(s.xy,s.xy));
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
        vec3 keep=exp(-vec3(1.25,.80,.92)*(path+max(0.,vPlace.y-bed.y)*.7));
        vec4 skin=texture(tSkin,uv);
        float air=clamp(skin.a*.9,0.,.85);
        vec3 milk=lit*mix(vec3(.022,.035,.038),vec3(.22,.29,.31),air);
        vec3 body=below*keep+milk*(1.-keep*mix(1.,.3,air));

        // Off the surface.
        float nv=max(dot(n,v),.03),f=.04+.96*pow(1.-nv,3.1);
        vec3 r=reflect(-v,n);r.y=max(r.y,.015);r=normalize(r);
        // Gaps between the leaves let some sky through, which the small cube picture has lost.
        vec3 mirror=mix(around(vPlace,r,clamp(log2(1.+lost*160.),0.,5.)),skyAt(r),.26*smoothstep(.04,.34,nv));
        vec3 h=normalize(v+uMoonDir);
        // A wide soft lobe for ripples too small to see, and hard points where one of them faces the moon.
        // Seen from afar, each crest too small to draw is a point of light that comes and goes.
        float span=log2(max(max(length(dFdx(p)),length(dFdy(p)))*1.3/.004,1.)),size=.004*exp2(floor(span));
        float twinkle=mix(points(a,size),points(a,size*2.),fract(span));
        vec3 spark=uMoonGlint*3.14159*seen*fresnel(dot(v,h))*(.26*glint(n,v,uMoonDir,lost)*mix(1.,twinkle,.7)+.09*glint(n,v,uMoonDir,lost*.14));
        // Away from the place where still water would mirror the moon, only stray points are left.
        float off=dot(h.xz,h.xz)/max(h.y*h.y,.01);
        spark*=.24+.94*exp(-off/(.010+.0011*blow));
        spark/=1.+max(spark.r,max(spark.g,spark.b))*.35;
        vec3 c=mix(body,mirror,f)+spark;

        // Foam: thick and bright where it is young, a lace of bubbles where it wears thin. Most water has none.
        vec2 dx=dFdx(p),dy=dFdy(p);
        if(white>.02){
          // Bubbles are so small that a short ride is enough. A longer one would draw them out into hair.
          // Bent a little, and turned for the finer ones: straight rows would give the tile away.
          const mat2 TURN=mat2(.8,.6,-.6,.8);
          ride(p+.09*vec2(windNoise(p*1.9),windNoise(p*1.9+37.)),speed,BRIEF,a,b,w);
          // Smeared a little along the current, bubbles line up into threads that show which way the water runs.
          // The texture filter does the smearing: it is told that the pixel is long that way and no wider than it is.
          vec2 way=quick>.01?speed/quick:vec2(1.,0.),side=vec2(-way.y,way.x);
          float far=length(vec2(dot(dx,way),dot(dy,way))),smear=quick*.0157;
          side*=max(length(vec2(dot(dx,side),dot(dy,side))),.0004);
          vec2 longer=way*length(vec2(far,smear*2.2)),shorter=way*length(vec2(far,smear));
          vec4 bubble=1.25*mix(textureGrad(tChop,a/.55+.4,longer/.55,side/.55),textureGrad(tChop,b/.55+.4,longer/.55,side/.55),w);
          vec4 grain=1.35*mix(textureGrad(tChop,TURN*a/.23+.7,TURN*shorter/.23,TURN*side/.23),textureGrad(tChop,TURN*b/.23+.7,TURN*shorter/.23,TURN*side/.23),w);
          grain.xy=grain.xy*TURN;
          float fleck=bubble.a*.5+grain.a*.5;
          // Young foam is packed; only where it ages do the holes between the bubbles show.
          float thick=white+fleck*.36*smoothstep(.02,.25,white)*(1.-.6*smoothstep(.28,.62,white));
          float cover=.13*smoothstep(.06,.40,white)+.80*smoothstep(.22,.70,thick);
          // Hollows between the heads of foam see less of the sky.
          float round=textureLod(tFine,uv,3.5).w,open=clamp(.80+.9*(white-round)+2.2*skin.r,.42,1.15);
          vec3 m=normalize(vec3(-slope.x*1.25-.20*bubble.x-.14*grain.x,1.,-slope.y*1.25-.20*bubble.y-.14*grain.y));
          vec3 froth=vec3(.66,.70,.73)*open*(.88+.12*fleck)*(uMoonLight*seen*(.86*max(dot(m,uMoonDir),0.)+.08)+skyLight(m)*1.1);
          c=mix(c,froth,cover);
        }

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
