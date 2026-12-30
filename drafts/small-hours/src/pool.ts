// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Spilt coffee. Its waves are computed as shallow water, so rings run at the speed they have at
// this depth, meet the rim and come back. The room is mirrored in it.
import * as T from 'three';
import {HALF_X, HALF_Z, spill} from './layout';
import {contact, contactGlsl, noiseGlsl, patch} from './glsl';
import {surfaceGlsl} from './counter';
import type {Ride} from './drive';

const box = {x: -16, z: -30, w: 66, h: 54}, NX = 264, NZ = 216;
/** Fourteen thousandths of a second at eighteen centimetres a second stays stable on this grid. */
const STEP = 1 / 120, CELL = box.w / NX, SPEED = 18.3;

export class Pool {
  readonly mesh: T.Mesh;
  private readonly waves: [T.WebGLRenderTarget, T.WebGLRenderTarget];
  private readonly solver: T.ShaderMaterial;
  private readonly quad = new T.Scene();
  private readonly flat = new T.Camera();
  private readonly pushes = Array.from({length: 8}, () => new T.Vector4());
  private drop = 4;
  private owed = 0;
  private calm = 9;
  private readonly mirror: T.WebGLRenderTarget;
  private readonly eye = new T.PerspectiveCamera();
  private readonly uniforms;
  private readonly sphere = new T.Sphere(new T.Vector3(spill.x, 0, spill.z), 33);
  private readonly frustum = new T.Frustum();
  private readonly matrix = new T.Matrix4();

  constructor(private readonly renderer: T.WebGLRenderer, surface: T.Texture, trail: T.Texture, private readonly share: number) {
    const target = () => new T.WebGLRenderTarget(NX, NZ, {type: T.HalfFloatType, format: T.RGBAFormat, depthBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter});
    this.waves = [target(), target()];
    this.mirror = new T.WebGLRenderTarget(16, 16, {type: T.HalfFloatType});
    this.solver = new T.ShaderMaterial({
      depthTest: false, depthWrite: false,
      uniforms: {field: {value: null}, surfaceMap: {value: surface}, pushes: {value: this.pushes}},
      vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: /* glsl */`
        varying vec2 v; uniform sampler2D field,surfaceMap; uniform vec4 pushes[8];
        const vec2 cell=vec2(1./${NX}.,1./${NZ}.);
        void main(){
          vec2 p=vec2(${box.x}.,${box.z}.)+v*vec2(${box.w}.,${box.h}.);
          float depth=texture2D(surfaceMap,(p+vec2(${HALF_X}.,${HALF_Z}.))/vec2(${HALF_X * 2}.,${HALF_Z * 2}.)).g;
          vec2 now=texture2D(field,v).xy;
          float sum=texture2D(field,v+vec2(cell.x,0.)).x+texture2D(field,v-vec2(cell.x,0.)).x
            +texture2D(field,v+vec2(0.,cell.y)).x+texture2D(field,v-vec2(0.,cell.y)).x;
          float wall=smoothstep(.12,.5,depth);
          float speed=now.y+(sum-4.*now.x)*${(SPEED * SPEED * STEP / CELL / CELL).toFixed(3)}*wall;
          speed*=${Math.exp(-STEP * 1.25).toFixed(5)};
          for(int i=0;i<8;i++){vec2 d=p-pushes[i].xy;speed+=pushes[i].z*exp(-dot(d,d)*pushes[i].w);}
          float height=now.x+speed*${STEP.toFixed(6)};
          height*=mix(.90,.9994,wall);
          gl_FragColor=vec4(clamp(height,-.3,.45),clamp(speed,-40.,40.)*mix(.9,1.,wall),0.,1.);
        }`,
    });
    const plane = new T.Mesh(new T.PlaneGeometry(2, 2), this.solver);
    plane.frustumCulled = false;
    this.quad.add(plane);

    const geometry = new T.PlaneGeometry(box.w, box.h, 220, 180).rotateX(-Math.PI / 2).translate(box.x + box.w / 2, 0, box.z + box.h / 2);
    const material = new T.MeshPhysicalMaterial({color: 0xffffff, roughness: .07, metalness: 0, transparent: true, specularIntensity: .9});
    this.uniforms = {
      surfaceMap: {value: surface}, trailMap: {value: trail}, waves: {value: this.waves[0].texture as T.Texture}, mirror: {value: this.mirror.texture as T.Texture},
      mirrorMatrix: {value: new T.Matrix4()}, mirrored: {value: 0}, ...contact,
    };
    const shared = surfaceGlsl + /* glsl */`
      uniform sampler2D waves;
      float waveAt(vec2 p){return texture2D(waves,(p-vec2(${box.x}.,${box.z}.))/vec2(${box.w}.,${box.h}.)).x;}
      float poolTop(vec2 p){float c=surfaceAt(p).g,e=1.-min(1.,c*1.15);return ${spill.level}*sqrt(max(0.,1.-e*e))+waveAt(p)*smoothstep(.1,.6,c);}`;
    patch(material, 'pool', this.uniforms, [
      ['common', shared + 'varying vec3 vPlace;varying vec4 vMirror;uniform mat4 mirrorMatrix;'],
      ['begin_vertex', 'transformed.y=poolTop(position.xz)-.02;vPlace=transformed;vMirror=mirrorMatrix*vec4(position.x,' + spill.level + ',position.z,1.);'],
    ], [
      ['common', noiseGlsl + shared + contactGlsl + /* glsl */`
        varying vec3 vPlace;varying vec4 vMirror;uniform sampler2D mirror;uniform float mirrored;
        vec2 bubbles(vec2 p){ // distance to the nearest bubble, and its size
          vec2 i=floor(p),f=fract(p);vec2 best=vec2(9.,0.);
          for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 c=vec2(x,y);float h=hash21(i+c);
            vec2 o=vec2(hash21(i+c+17.),hash21(i+c+41.));float d=length(c+o-f)/(.22+.30*h);if(d<best.x)best=vec2(d,h);}
          return best;}`],
      ['=map_fragment', /* glsl */`
        vec2 at=vPlace.xz;vec4 lay=surfaceAt(at);float c=lay.g;
        if(c<.012)discard;
        const float e=.13;
        vec3 up=normalize(vec3(poolTop(at-vec2(e,0.))-poolTop(at+vec2(e,0.)),2.*e,poolTop(at-vec2(0.,e))-poolTop(at+vec2(0.,e))));
        vec3 eye=normalize(cameraPosition-vPlace);
        float deep=max(.02,vPlace.y+.02)*(1.+.5*(1.-eye.y))+.5*waveAt(at);
        // Light has to cross the coffee twice.
        vec3 body=vec3(.34,.215,.115)*exp(-deep*vec3(6.4,8.6,12.5))+vec3(.031,.0205,.0084);
        // Fine foam gathers at the rim, where the pool is thinnest.
        float film=smoothstep(.05,.13,c)*(1.-smoothstep(.13,.24+.42*noise2(at*.42),c));
        film=max(film,smoothstep(.70,.80,noise2(at*.23+3.)*.75+noise2(at*1.1)*.25)*smoothstep(.2,.4,c));
        film*=.55+.45*smoothstep(.25,.55,noise2(at*2.3+9.));
        vec2 b=bubbles(at*6.2);
        // Bubbles only live in the film, and are little more than their rims.
        float froth=(1.-smoothstep(.84,1.,b.x))*step(1.-film*.8,b.y);
        float shell=smoothstep(.35,.92,b.x);
        body=mix(body,vec3(.185,.105,.052),film*.62);
        body=mix(body,mix(vec3(.12,.066,.032),vec3(.36,.235,.135),shell),froth*.8);
        froth=max(froth*.7,film*.55);
        diffuseColor=vec4(body,smoothstep(.012,.10,c));`],
      ['roughnessmap_fragment', 'roughnessFactor=mix(.06,.34,froth);'],
      ['normal_fragment_maps', 'normal=normalize((viewMatrix*vec4(up,0.)).xyz);'],
      ['emissivemap_fragment', /* glsl */`
        float facing=max(0.,dot(up,eye));
        float glance=.022+.978*pow(1.-facing,5.);
        vec2 seen=vMirror.xy/vMirror.w+up.xz*vec2(.16,-.22);
        vec3 room=texture2D(mirror,clamp(seen,.002,.998)).rgb;
        totalEmissiveRadiance+=min(room,vec3(9.))*glance*mirrored*(1.-.8*froth);`],
      ['aomap_fragment', /* glsl */`
        float open=lay.b*mix(1.,underCar(vPlace),.7);
        reflectedLight.indirectDiffuse*=open;
        reflectedLight.indirectSpecular*=mix(open,.15,mirrored);`],
    ]);
    this.mesh = new T.Mesh(geometry, material);
    this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
    this.mesh.name = 'coffee';
  }

  /** Something fell in. */
  ring(x: number, z: number, power: number) {
    this.pushes[this.drop]!.set(x, z, -power, 7);
    this.drop = this.drop === 7 ? 4 : this.drop + 1;
    this.calm = 0;
  }

  flow(ride: Ride, dt: number) {
    ride.wheels.forEach((w, i) => {
      const inside = w.matter === 'coffee' ? w.depth : 0, push = this.pushes[i]!;
      // A wheel drives a bow wave before it and leaves a trough.
      const lead = Math.sign(ride.speed) * .34;
      push.set(w.x + Math.cos(ride.yaw) * lead, w.z + Math.sin(ride.yaw) * lead, inside * Math.abs(ride.speed) * .25, 7);
      if (inside) this.calm = 0;
    });
    this.calm += dt;
    if (this.calm > 6) return;
    this.owed = Math.min(this.owed + dt, STEP * 5);
    const {renderer} = this, before = renderer.getRenderTarget();
    while (this.owed >= STEP) {
      this.owed -= STEP;
      this.solver.uniforms.field!.value = this.waves[0].texture;
      renderer.setRenderTarget(this.waves[1]);
      renderer.render(this.quad, this.flat);
      this.waves.reverse();
      // Drops push once, wheels as long as they roll.
      for (let i = 4; i < 8; i++) this.pushes[i]!.z = 0;
    }
    renderer.setRenderTarget(before);
    this.uniforms.waves.value = this.waves[0].texture;
  }

  /** Draw what the pool mirrors. Call before the picture itself. */
  reflect(scene: T.Scene, camera: T.PerspectiveCamera, hidden: readonly T.Object3D[], size: T.Vector2) {
    camera.updateMatrixWorld();
    this.frustum.setFromProjectionMatrix(this.matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    const distance = Math.hypot(camera.position.x - spill.x, camera.position.z - spill.z);
    const seen = camera.position.y > spill.level + .1 && distance < 95 && this.frustum.intersectsSphere(this.sphere);
    this.uniforms.mirrored.value = seen ? T.MathUtils.smoothstep(95 - distance, 0, 14) : 0;
    if (!seen) return;
    const w = Math.max(16, Math.round(size.x * this.share)), h = Math.max(16, Math.round(size.y * this.share));
    if (this.mirror.width !== w || this.mirror.height !== h) this.mirror.setSize(w, h);
    const {eye} = this, level = spill.level;
    // Reflect the camera itself, then turn the picture upside down, which keeps faces the right way round.
    const m = this.matrix.set(1, 0, 0, 0, 0, -1, 0, 2 * level, 0, 0, 1, 0, 0, 0, 0, 1).multiply(camera.matrixWorld);
    m.scale(flip);
    eye.matrixAutoUpdate = false;
    eye.matrixWorldAutoUpdate = false;
    eye.matrixWorld.copy(m);
    eye.matrixWorldInverse.copy(m).invert();
    eye.projectionMatrix.copy(camera.projectionMatrix);
    // Cut away everything below the surface.
    const plane = clip.set(up, -level + .03).applyMatrix4(eye.matrixWorldInverse), p = eye.projectionMatrix.elements;
    const q = corner.set((Math.sign(plane.normal.x) + p[8]!) / p[0]!, (Math.sign(plane.normal.y) + p[9]!) / p[5]!, -1, (1 + p[10]!) / p[14]!);
    const c = edge.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
    c.multiplyScalar(2 / c.dot(q));
    p[2] = c.x; p[6] = c.y; p[10] = c.z + 1; p[14] = c.w;
    eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert();
    this.uniforms.mirrorMatrix.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(camera.projectionMatrix).multiply(eye.matrixWorldInverse);
    const {renderer} = this, before = renderer.getRenderTarget(), shadows = renderer.shadowMap.autoUpdate;
    const shown = [this.mesh, ...hidden].filter(o => o.visible);
    for (const o of shown) o.visible = false;
    renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(this.mirror);
    renderer.clear();
    renderer.render(scene, eye);
    renderer.setRenderTarget(before);
    renderer.shadowMap.autoUpdate = shadows;
    for (const o of shown) o.visible = true;
  }
}
const flip = new T.Vector3(1, -1, 1), up = new T.Vector3(0, 1, 0), clip = new T.Plane(), corner = new T.Vector4(), edge = new T.Vector4();
