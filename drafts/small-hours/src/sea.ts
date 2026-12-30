// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// The sea on the bathroom floor. A slow swell and the surf come from formulas that the car asks as well.
// Everything that something does to the water is computed as waves in a square that travels with the car:
// bow wave, wake, rings, and the foam that the wheels beat up. The room is mirrored in all of it.
import * as T from 'three';
import {HALF_X, HALF_Z, SWELL, bed, fall, salt, solids, afloatFrom} from './bath';
import {contact, contactGlsl, noiseGlsl, patch} from './glsl';
import {Mirror} from './mirror';
import {outline, type Near} from './place';
import type {Ride} from './drive';

const DT = 1 / 120, SPEED = 11;

/** One texel a centimetre: the floor, the salt on it, how far the next fixed thing is, and how open the spot lies. */
export function bakeFloor() {
  const w = HALF_X * 2, h = HALF_Z * 2, data = new Uint16Array(w * h * 4), near: Near = {d: 0, nx: 0, nz: 0}, half = T.DataUtils.toHalfFloat;
  const standing = solids.slice(0, afloatFrom).filter(s => s.kind !== 'ramp');
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const x = i + .5 - HALF_X, z = j + .5 - HALF_Z, k = (j * w + i) * 4;
    let far = 20, open = (1 - .4 * Math.exp(-(HALF_Z - z) / 10)) * (1 - .35 * Math.exp(-(HALF_X - x) / 12));
    for (const s of standing) {
      const d = outline(s, x, z, near).d; far = Math.min(far, d);
      const reach = Math.min(6, .5 + s.top * .4); if (d < reach * 3.5) open *= 1 - (s.bare ? .45 : .66) * Math.exp(-Math.max(0, d) / reach);
    }
    data[k] = half(bed(x, z)); data[k + 1] = half(salt(x, z)); data[k + 2] = half(far); data[k + 3] = half(open);
  }
  const map = new T.DataTexture(data, w, h, T.RGBAFormat, T.HalfFloatType);
  map.minFilter = map.magFilter = T.LinearFilter;
  map.needsUpdate = true;
  return map;
}

const f = (v: number) => v.toFixed(4);
/** What every surface in or under the water has to know. */
export const seaGlsl = /* glsl */`
  uniform sampler2D floorMap,ripples;uniform vec4 pane;uniform float seaTime;
  vec4 floorAt(vec2 p){return texture2D(floorMap,(p+vec2(${HALF_X}.,${HALF_Z}.))/vec2(${HALF_X * 2}.,${HALF_Z * 2}.));}
  float offshore(vec2 p){float w=(p.x+124.)*.82-(p.y-20.)*.57,e=(116.-p.x)*.95-(p.y+10.)*.28,h=clamp(.5+.5*(w-e)/16.,0.,1.);return mix(w,e,h)-16.*h*(1.-h);}
  // x is the height of the waves, z the foam that is left from them.
  vec4 rippleAt(vec2 p){vec2 q=(p-pane.xy)/pane.z;vec2 rim=smoothstep(vec2(0.),vec2(.05),q)*smoothstep(vec2(0.),vec2(.05),1.-q);return texture2D(ripples,q)*rim.x*rim.y;}
  float swellAt(vec2 p,float deep){return (${SWELL.map(([a, b, w, h, o]) => `${f(h)}*sin(dot(p,vec2(${f(a)},${f(b)}))+${f(w)}*seaTime+${f(o)})`).join('+')})*smoothstep(.1,2.4,deep);}
  // Where a breaker is on its way to the beach, from 0 to 1 at its crest.
  float breaker(vec2 p,float s){float wander=noise2(p*.055)*9.+noise2(p*.21+4.)*1.6;return pow(.5+.5*cos(s*.62+seaTime*1.36+wander),6.);}
  float surfAt(vec2 p){float s=offshore(p);if(s>24.)return 0.;
    float wander=noise2(p*.055)*9.;
    return .15*breaker(p,s)*smoothstep(-1.,4.,s)*smoothstep(24.,9.,s)+.055*sin(seaTime*1.36+wander+.4)*smoothstep(9.,0.,s);}
  float seaTop(vec2 p){return swellAt(p,-floorAt(p).r)+surfAt(p)+rippleAt(p).x;}
  vec3 seaUp(vec2 p,float e){vec2 d=vec2(e,0.);return normalize(vec3(seaTop(p-d)-seaTop(p+d),2.*e,seaTop(p-d.yx)-seaTop(p+d.yx)));}`;

/** For whatever lies in the water: how it is dyed by it, and the net of light on it. */
export const underGlsl = /* glsl */`
  // Bright lines where the waves gather the light. After a well-known trick: turn and fold a sine a few times.
  float caustic(vec2 p,float t){
    vec2 q=mod(p*.62,6.2832)-250.,i=q;float c=1.;
    for(int n=0;n<4;n++){float s=t*(1.-3.5/float(n+1));i=q+vec2(cos(s-i.x)+sin(s+i.y),sin(s-i.y)+cos(s+i.x));c+=1./length(vec2(q.x/(sin(i.x+s)/.005),q.y/(cos(i.y+s)/.005)));}
    c=1.17-pow(c/4.,1.4);return pow(abs(c),7.);}
  // How much light comes through to a place, by colour, and in w how much of it is direct.
  vec4 through(vec3 p,vec3 eye){
    float top=seaTop(p.xz),deep=top-p.y;if(deep<=0.)return vec4(1.);
    float slant=sqrt(1.-(1.-eye.y*eye.y)*.565);
    vec3 dye=exp(-(deep/max(.35,slant)+deep*1.1)*vec3(.235,.050,.042));
    vec2 at=p.xz+vec2(.9,0.)*deep;float focus=smoothstep(.0,1.1,deep);
    float net=min(2.6,caustic(at,seaTime*.55)+.55*caustic(at*1.7+9.,seaTime*.72));
    vec4 r=rippleAt(at);const float c=.45;
    float lens=4.*r.x-rippleAt(at+vec2(c,0.)).x-rippleAt(at-vec2(c,0.)).x-rippleAt(at+vec2(0.,c)).x-rippleAt(at-vec2(0.,c)).x;
    return vec4(dye,mix(1.,(.42+1.25*net+clamp(lens*9.,-.5,1.6))*(1.-.6*r.z),focus));}`;

export class Sea {
  readonly mesh: T.Mesh;
  readonly floor = bakeFloor();
  /** Shared with everything that stands in the water. */
  readonly uniforms: Record<'floorMap' | 'ripples' | 'pane' | 'seaTime', T.IUniform>;
  /** Candles: where each of them floats and how bright it is. */
  readonly flames = Array.from({length: 12}, () => new T.Vector4(0, 0, 0, 0));
  private readonly cells: number; private readonly size: number;
  private readonly waves: [T.WebGLRenderTarget, T.WebGLRenderTarget];
  private readonly solver: T.ShaderMaterial;
  private readonly quad = new T.Scene(); private readonly flat = new T.Camera();
  private readonly pushes = Array.from({length: 10}, () => new T.Vector4());
  private readonly own;
  private readonly mirror: Mirror;
  private drop = 4; private owed = 0;

  constructor(private readonly renderer: T.WebGLRenderer, phone: boolean) {
    this.cells = phone ? 288 : 448; const cell = phone ? .34 : .22; this.size = this.cells * cell;
    const target = () => new T.WebGLRenderTarget(this.cells, this.cells, {type: T.HalfFloatType, format: T.RGBAFormat, depthBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter});
    this.waves = [target(), target()];
    this.uniforms = {floorMap: {value: this.floor}, ripples: {value: this.waves[0].texture}, pane: {value: new T.Vector4(0, 0, this.size, cell)}, seaTime: {value: 0}};
    this.mirror = new Mirror(renderer, phone ? .36 : .5, 0);
    this.solver = new T.ShaderMaterial({
      depthTest: false, depthWrite: false,
      uniforms: {field: {value: null}, pushes: {value: this.pushes}, shift: {value: new T.Vector2()}, hull: {value: new T.Vector3()}, chance: {value: 0}, ...this.uniforms, ...contact},
      vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: noiseGlsl + /* glsl */`
        varying vec2 v;uniform sampler2D field,floorMap;uniform vec4 pushes[10],pane,car;uniform vec2 shift;uniform vec3 hull;uniform float chance;
        const float cell=1./${this.cells}.;
        void main(){
          vec2 p=pane.xy+v*pane.z,q=v+shift;
          vec4 ground=texture2D(floorMap,(p+vec2(${HALF_X}.,${HALF_Z}.))/vec2(${HALF_X * 2}.,${HALF_Z * 2}.));
          float deep=-ground.r;
          bool inside=q.x>0.&&q.y>0.&&q.x<1.&&q.y<1.;
          vec4 now=inside?texture2D(field,q):vec4(0.);
          vec4 a=texture2D(field,q+vec2(cell,0.)),b=texture2D(field,q-vec2(cell,0.)),c=texture2D(field,q+vec2(0.,cell)),d=texture2D(field,q-vec2(0.,cell));
          float wall=smoothstep(.02,.5,deep)*smoothstep(-.25,.25,ground.b);
          float speed=now.y+(a.x+b.x+c.x+d.x-4.*now.x)*${(SPEED * SPEED * DT / cell / cell).toFixed(3)}*wall*clamp(deep*.6,.10,1.);
          // Rims of the square swallow what reaches them.
          vec2 rim=min(v,1.-v);float edge=smoothstep(0.,.07,min(rim.x,rim.y));
          speed*=mix(.90,${Math.exp(-DT * 1.15).toFixed(5)},edge);
          float froth=0.;
          for(int i=0;i<10;i++){vec2 e=p-pushes[i].xy;float g=exp(-dot(e,e)*pushes[i].w);speed+=pushes[i].z*g;froth+=abs(pushes[i].z)*g*(i<4?.055:.10);}
          // The hull heaps water up before it and leaves a trough behind.
          vec2 rel=p-car.xy,m=vec2(dot(rel,car.zw),dot(rel,vec2(-car.w,car.z)));m.x*=hull.y;
          float bow=exp(-pow((m.x-2.5)/.8,2.)-pow(m.y/1.25,2.)),stern=exp(-pow((m.x+1.9)/1.1,2.)-pow(m.y/1.35,2.));
          speed+=hull.x*(bow-.8*stern);
          float height=now.x+speed*${DT.toFixed(6)};
          height*=mix(.90,.9992,wall)*mix(.93,1.,edge);
          // Foam: beaten up by wheels, thrown up by what falls, torn off steep crests. It spreads a little and dies away.
          float foam=mix(now.z,(a.z+b.z+c.z+d.z)*.25,.035)*${Math.exp(-DT * .30).toFixed(5)}-.0006;
          foam+=froth*.55+smoothstep(7.,16.,abs(speed))*.05;
          float line=exp(-pow((p.y-(${fall.z.toFixed(1)}))/1.5,2.))*smoothstep(${fall.hw + 1}.,${fall.hw - 3}.,abs(p.x-${fall.x}.));
          foam+=line*.05*hash21(p*7.+chance);speed+=line*(hash21(floor(p*2.6)+chance)-.5)*3.6;
          gl_FragColor=vec4(clamp(height,-.42,.55),clamp(speed,-46.,46.)*mix(.9,1.,wall),clamp(foam*wall*edge,0.,1.),1.);
        }`,
    });
    const plane = new T.Mesh(new T.PlaneGeometry(2, 2), this.solver);
    plane.frustumCulled = false;
    this.quad.add(plane);

    const fine = phone ? 1.5 : .75, geometry = new T.PlaneGeometry(HALF_X * 2, HALF_Z * 2 + 6, Math.round(HALF_X * 2 / fine), Math.round((HALF_Z * 2 + 6) / fine)).rotateX(-Math.PI / 2).translate(0, 0, -3);
    const material = new T.MeshPhysicalMaterial({color: 0xffffff, roughness: .07, metalness: 0, transparent: true, specularIntensity: 1, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, depthWrite: true});
    this.own = {mirror: {value: this.mirror.target.texture as T.Texture}, mirrorMatrix: {value: this.mirror.matrix}, mirrored: {value: 1}, flames: {value: this.flames}};
    patch(material, 'sea', {...this.uniforms, ...this.own, ...contact}, [
      ['common', noiseGlsl + seaGlsl + 'varying vec3 vPlace;varying vec4 vMirror;uniform mat4 mirrorMatrix;'],
      ['begin_vertex', 'transformed.y=seaTop(position.xz);vPlace=transformed;vMirror=mirrorMatrix*vec4(position.x,0.,position.z,1.);'],
    ], [
      ['common', noiseGlsl + seaGlsl + contactGlsl + /* glsl */`
        varying vec3 vPlace;varying vec4 vMirror;uniform sampler2D mirror;uniform float mirrored;uniform vec4 flames[12];
        // Foam is a lace of bubbles: how near the next wall between two of them is.
        float lace(vec2 p){vec2 i=floor(p),q=fract(p);float a=9.,b=9.;
          for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 c=vec2(x,y);vec2 o=vec2(hash21(i+c),hash21(i+c+37.));float d=length(c+o-q);if(d<a){b=a;a=d;}else b=min(b,d);}
          return b-a;}
        float choppy(vec2 p){return noise2(p*.62+vec2(seaTime*.33,seaTime*.12))*.62+noise2(p*1.45-vec2(seaTime*.21,-seaTime*.42))*.26+noise2(p*3.4+vec2(seaTime*.6,seaTime*.5))*.10;}`],
      ['=map_fragment', /* glsl */`
        vec2 at=vPlace.xz;vec4 lay=floorAt(at),stir=rippleAt(at);float far=length(cameraPosition-vPlace);
        float deep=max(0.,vPlace.y-lay.r);
        vec3 eye=normalize(cameraPosition-vPlace),up=seaUp(at,.16+far*.0016);
        // Small ripples come and go in patches, as when a breath of air crosses the water.
        float breeze=smoothstep(.28,.72,noise2(at*.045+vec2(seaTime*.05,0.)))*.75+.25,fade=1./(1.+far*.010);
        const float e=.10;float here=choppy(at);
        vec2 slope=vec2(choppy(at+vec2(e,0.))-here,choppy(at+vec2(0.,e))-here)/e*.16*breeze*fade*smoothstep(.0,.6,deep);
        up=normalize(up-vec3(slope.x,0.,slope.y));
        float s=offshore(at),crest=breaker(at,s)*smoothstep(15.,3.,s)*smoothstep(-2.,1.5,s);
        // Where foam gathers: on breakers, along the waterline, round whatever stands in the sea, and in the wake.
        float line=smoothstep(.30,.02,deep)*.62,rim=smoothstep(1.5+.6*noise2(at*.5+seaTime*.3),.1,lay.b)*.65;
        float falls=exp(-pow((at.y-(${fall.z.toFixed(1)})-1.)/3.6,2.))*smoothstep(${fall.hw + 3}.,${fall.hw - 6}.,abs(at.x-${fall.x}.));
        float froth=clamp(max(max(line,rim),max(crest*.85,falls*.85))*(.55+.75*noise2(at*.8+vec2(seaTime*.25,0.)))+stir.z*1.15,0.,1.);
        vec2 slide=at+up.xz*1.2;
        float holes=min(lace(slide*2.0+vec2(seaTime*.03,0.)),lace(slide*4.7+7.)*1.2);
        float foam=smoothstep(froth*.95+.02,froth*.95-.20,holes)*smoothstep(.04,.22,froth);foam=max(foam,smoothstep(.62,.95,froth));
        // Light comes back out of clear water only where it is deep, and it comes back green.
        vec3 body=mix(vec3(.050,.235,.225),vec3(.010,.082,.108),smoothstep(.3,4.4,deep));
        body+=vec3(.05,.20,.17)*clamp(vPlace.y*2.2,0.,.8)*smoothstep(.4,2.,deep);
        body+=vec3(.05,.13,.12)*stir.z*(1.-foam);
        float cover=1.-exp(-deep*mix(.20,.34,1.-eye.y));
        cover=mix(cover,.92,foam);body=mix(body,vec3(.72,.76,.76)*(.62+.38*smoothstep(.02,.22,holes)),foam);
        diffuseColor=vec4(body*cover,cover);`],
      ['roughnessmap_fragment', 'roughnessFactor=mix(.055+.16*smoothstep(40.,230.,far),.55,foam);'],
      ['normal_fragment_maps', 'normal=normalize((viewMatrix*vec4(mix(up,normalize(up+vec3(0.,1.2,0.)),foam*.6),0.)).xyz);'],
      ['emissivemap_fragment', /* glsl */`
        float facing=max(0.,dot(up,eye)),glance=(.02+.98*pow(1.-facing,5.))*(1.-.85*foam);
        vec2 seen=vMirror.xy/vMirror.w+vec2(up.x*.10+up.z*.16,-abs(up.x)*.10-up.z*.12)*(.4+14./(far+8.));
        vec3 room=vec3(0.);float smear=.010+.05*fade*.3;
        for(int i=0;i<4;i++)room+=min(texture2D(mirror,clamp(seen+vec2(0.,(float(i)-1.5)*smear),.002,.998)).rgb,vec3(7.))*.25;
        totalEmissiveRadiance+=room*glance*mirrored;
        // Each candle lights a patch of water around itself.
        for(int i=0;i<12;i++){if(flames[i].w<=0.)continue;vec2 d=at-flames[i].xy;float l=dot(d,d);
          totalEmissiveRadiance+=vec3(1.,.50,.17)*flames[i].w*(.34*exp(-l*.055)*(.25+cover)+.030/(1.+l*.03))*(.7+.6*foam);}`],
      ['aomap_fragment', /* glsl */`
        float open=lay.a*mix(1.,underCar(vPlace),.8);
        reflectedLight.indirectDiffuse*=open;reflectedLight.directDiffuse*=mix(.35,1.,open);
        reflectedLight.indirectSpecular*=mix(open,.10,mirrored);`],
    ]);
    this.mesh = new T.Mesh(geometry, material);
    this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
    this.mesh.name = 'sea';
  }

  /** Something fell in. A greater `wide` makes fewer and longer rings. */
  ring(x: number, z: number, power: number, wide = .4) {
    this.pushes[this.drop]!.set(x, z, -power, 1 / (wide * wide));
    this.drop = this.drop === 9 ? 4 : this.drop + 1;
  }

  flow(ride: Ride, time: number, dt: number, center: {x: number; z: number}) {
    const {uniforms, solver, renderer} = this, pane = uniforms.pane.value as T.Vector4, cell = pane.w, way = Math.sign(ride.speed) || 1, v = Math.abs(ride.speed);
    uniforms.seaTime.value = time;
    // The square moves on by whole cells, so that nothing in it is smeared.
    const x = Math.round((center.x - this.size / 2) / cell) * cell, z = Math.round((center.z - this.size / 2) / cell) * cell;
    const shift = solver.uniforms.shift!.value as T.Vector2;
    shift.set((x - pane.x) / this.size, (z - pane.y) / this.size); pane.x = x; pane.y = z;
    const wet = ride.wheels.reduce((sum, w) => sum + (w.matter === 'sea' ? Math.min(1, w.depth) / 4 : 0), 0) * Number(!ride.airborne);
    (solver.uniforms.hull!.value as T.Vector3).set(.030 * v * wet, way, 0);
    ride.wheels.forEach((w, i) => {
      const inside = w.matter === 'sea' && !ride.airborne ? Math.min(1, .3 + w.depth) : 0, lead = way * .3;
      this.pushes[i]!.set(w.x + Math.cos(ride.yaw) * lead, w.z + Math.sin(ride.yaw) * lead, inside * v * .055 * (ride.boost > 0 ? 1.5 : 1) * (.5 + Math.random()), 5);
    });
    this.owed = Math.min(this.owed + dt, DT * 4);
    if (this.owed < DT) { if (shift.x || shift.y) this.owed = DT; else return; }
    const before = renderer.getRenderTarget();
    while (this.owed >= DT) {
      this.owed -= DT;
      solver.uniforms.field!.value = this.waves[0].texture; solver.uniforms.chance!.value = Math.random() * 90;
      renderer.setRenderTarget(this.waves[1]);
      renderer.render(this.quad, this.flat);
      this.waves.reverse();
      shift.set(0, 0);
      for (let i = 4; i < 10; i++) this.pushes[i]!.z = 0;
    }
    renderer.setRenderTarget(before);
    uniforms.ripples.value = this.waves[0].texture;
  }
  still() {
    const {renderer} = this, before = renderer.getRenderTarget();
    renderer.setClearColor(0, 0);
    for (const w of this.waves) { renderer.setRenderTarget(w); renderer.clear(); }
    renderer.setRenderTarget(before);
    for (const p of this.pushes) p.z = 0;
  }
  reflect(scene: T.Scene, camera: T.PerspectiveCamera, hidden: readonly T.Object3D[], size: T.Vector2) {
    camera.updateMatrixWorld();
    this.mirror.reflect(scene, camera, [this.mesh, ...hidden], size);
  }
}

/** What `finish` does, for things that stand in the sea: their lower part is dyed by the water and lit through it. */
export function soak<M extends T.MeshStandardMaterial>(sea: Sea, material: M, {scale = 1, bump = 0, speck = 0, cloud = .1, rough = .1}: {scale?: number; bump?: number; speck?: number; cloud?: number; rough?: number} = {}) {
  patch(material, ['soak', scale, bump, speck, cloud, rough, material.type].join(), sea.uniforms, [
    ['common', 'varying vec3 vSpot;'],
    ['begin_vertex', /* glsl */`{vec4 spot=vec4(transformed,1.);
      #ifdef USE_INSTANCING
        spot=instanceMatrix*spot;
      #endif
      vSpot=(modelMatrix*spot).xyz;}`],
  ], [
    ['common', noiseGlsl + seaGlsl + underGlsl + /* glsl */`varying vec3 vSpot;
      float grit(vec3 p){return noise3(p*${f(3.1 * scale)})*.55+noise3(p*${f(8.3 * scale)})*.30+noise3(p*${f(21 * scale)})*.15;}`],
    ['color_fragment', /* glsl */`
      float cloudy=noise3(vSpot*${f(.9 * scale)});float pores=grit(vSpot);
      float damp=smoothstep(.75,.25,vSpot.y+.35*noise2(vSpot.xz*1.7));
      diffuseColor.rgb*=(1.+${f(cloud)}*(cloudy*2.-1.)+${f(speck)}*(pores*2.-1.))*(1.-.22*damp);`],
    ['roughnessmap_fragment', `roughnessFactor=mix(clamp(roughnessFactor+${f(rough)}*(pores*2.-1.),.04,1.),.12,damp*.75);`],
    ['normal_fragment_maps', bump ? /* glsl */`{
      vec3 dx=dFdx(vSpot),dy=dFdy(vSpot);float h=grit(vSpot);
      vec3 r1=cross((viewMatrix*vec4(dy,0.)).xyz,normal),r2=cross(normal,(viewMatrix*vec4(dx,0.)).xyz);
      float det=dot((viewMatrix*vec4(dx,0.)).xyz,r1);
      normal=normalize(abs(det)*normal-${f(bump)}*sign(det)*(dFdx(h)*r1+dFdy(h)*r2));}` : ''],
    ['aomap_fragment', /* glsl */`if(vSpot.y<.7){vec4 sunk=through(vSpot,normalize(cameraPosition-vSpot));
      reflectedLight.directDiffuse*=sunk.rgb*sunk.w;reflectedLight.indirectDiffuse*=sunk.rgb*mix(1.,sunk.w,.75);
      float shine=smoothstep(-.02,.05,vSpot.y-seaTop(vSpot.xz));reflectedLight.directSpecular*=shine;reflectedLight.indirectSpecular*=shine;}`],
  ]);
  return material;
}
