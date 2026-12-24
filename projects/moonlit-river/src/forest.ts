// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// The forest is built from pictures of leaf clusters on small bent cards. Each card knows which
// way its crown bulges, so moonlight wraps round a tree as if every leaf were there.
import {
  BufferAttribute, BufferGeometry, CylinderGeometry, GLSL3, InstancedBufferAttribute, InstancedBufferGeometry, Matrix4, Mesh, Quaternion, ShaderMaterial, Vector3, InstancedMesh,
  type IUniform,
} from 'three';
import type {Assets} from './assets';
import {across, ground, half, middle, mix, random, sandbar, smooth} from './land';
import {CASTER, lightGLSL} from './light';

/** Where each cluster lies in the atlas: left, bottom, width and height as shares of the picture. */
const tile = (x: number, y: number, w = 512, h = 512): [number, number, number, number] => [x / 2048, 1 - (y + h) / 2048, w / 2048, h / 2048];
const TILES = {
  palm: tile(0, 0, 1024), treefern: tile(1024, 0, 1024), broad: tile(0, 512), broad2: tile(512, 512), fine: tile(1024, 512), fine2: tile(1536, 512),
  spiky: tile(0, 1024), spiky2: tile(512, 1024), anthurium: tile(1024, 1024), calathea: tile(1536, 1024), fern: tile(0, 1536), fine3: tile(512, 1536), vine: tile(1024, 1536), reed: tile(1536, 1536),
};
type Tile = keyof typeof TILES;

interface Card {
  tile: Tile;
  /** The point that stays still in the wind, and the way the card grows from it. */
  at: Vector3; turn: Quaternion; wide: number; tall: number;
  /** Bulge of the crown here, how far it swings, light that gets this deep, warmth of the green. */
  out: Vector3; swing: number; open: number; hue: number;
  /** 0 pins the bottom edge, .5 the middle, 1 the left end of a frond. */
  pin: 0 | 1 | 2; bend: number;
}

const vertex = (shadow: boolean): string => (shadow ? 'precision highp float;uniform vec4 uTimeless;' : lightGLSL) + /* glsl */`
in vec3 place;in vec4 turn,rect,size,out4;in vec4 tint;
out vec2 vUv;out vec3 vPlace,vOut,vSide,vTop;out vec3 vTint;
vec3 spin(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
void main(){
  vec2 c=position.xy; // -.5 to .5 across, 0 to 1 up
  float reach=size.z<.5?c.y:size.z<1.5?length(vec2(c.x*1.4,c.y-.5)):c.x+.5;
  vec3 local=vec3(c.x*size.x,(size.z<.5?c.y:c.y-.5)*size.y,0.);
  if(size.z>1.5)local.x=(c.x+.5)*size.x;
  // Cards are bent: a flat one would show as a line from the side.
  float curl=size.w*reach*reach*max(size.x,size.y);
  local.z-=curl;
  if(size.z>1.5)local.z-=abs(c.y-.5)*size.y*.22;
  vec3 p=place+spin(turn,local);
${shadow ? '' : /* glsl */`
  float gust=gustAt(place.xz),blow=uWind.z*uWind.z*gust*.010*out4.w;
  float beat=dot(place,vec3(.7,1.1,.9));
  vec3 lean=vec3(uWind.x,0.,uWind.y)*blow*(1.+.45*sin(uTime*1.35+beat*.35)+.2*sin(uTime*3.1+beat));
  lean.y-=dot(lean.xz,lean.xz)*.35;
  p+=lean*(.35+.65*reach);
  // Leaves shiver faster than branches sway.
  float shiver=min(uWind.z*gust,14.)*.0042*(.4+out4.w);
  p+=spin(turn,vec3(0,0,1))*sin(uTime*(5.+3.*tint.w)+beat*7.+c.x*5.)*shiver*reach;`}
  vPlace=p;vOut=out4.xyz;vSide=spin(turn,vec3(1,0,0));vTop=spin(turn,vec3(0,1,0));vTint=tint.xyz;
  vUv=rect.xy+vec2(c.x+.5,c.y)*rect.zw;
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`;

const cut = /* glsl */`
uniform sampler2D tLeaves;in vec2 vUv;
float shape(){
  // Small copies of a leaf picture fade towards nothing; make up for it or far trees go bald.
  vec2 q=vUv*2048.;float lod=max(0.,.5*log2(max(dot(dFdx(q),dFdx(q)),dot(dFdy(q),dFdy(q)))));
  return texture(tLeaves,vUv).a*(1.+min(lod,4.)*.28);
}`;

const quad = (columns: number, rows: number): InstancedBufferGeometry => {
  const place: number[] = [], index: number[] = [];
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= columns; i++) {
    place.push(i / columns - .5, j / rows, 0);
    if (!i || !j) continue;
    const k = j * (columns + 1) + i;
    index.push(k - columns - 2, k - columns - 1, k - 1, k - 1, k - columns - 1, k);
  }
  const geometry = new InstancedBufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(place), 3));
  geometry.setIndex(index);
  return geometry;
};

export class Forest {
  readonly meshes: Mesh<BufferGeometry, ShaderMaterial>[] = [];
  private readonly cards: Card[] = [];
  private readonly wood: Matrix4[] = [];
  private readonly next = random(2026);

  constructor(assets: Assets, uniforms: Record<string, IUniform>) {
    this.plant();
    const all = {...uniforms, tLeaves: {value: assets.leaves}, tDetail: {value: assets.leavesDetail}};
    const material = new ShaderMaterial({
      glslVersion: GLSL3, uniforms: all, side: 2, alphaToCoverage: true, vertexShader: vertex(false),
      fragmentShader: lightGLSL + cut + /* glsl */`
      uniform sampler2D tDetail;
      in vec3 vPlace,vOut,vSide,vTop,vTint;out vec4 result;
      void main(){
        float a=shape();
        a=(a-.42)/max(fwidth(a),1e-4)+.5;
        if(a<.02)discard;
        vec3 v=normalize(cameraPosition-vPlace),albedo=texture(tLeaves,vUv).rgb,d=texture(tDetail,vUv).xyz;
        vec2 bump=d.xy*2.-1.;
        vec3 face=normalize(cross(vSide,vTop));face*=gl_FrontFacing?1.:-1.;
        vec3 leaf=normalize(vSide*bump.x+vTop*bump.y+face*sqrt(max(.05,1.-dot(bump,bump))));
        vec3 n=normalize(leaf*.75+normalize(vOut)*.85);
        float open=vTint.x*mix(.35,1.,d.z);
        albedo*=vec3(.92,1.,.78)*mix(vec3(.72,.86,1.),vec3(1.32,1.06,.62),vTint.y)*vTint.z;
        float seen=moonSeen(vPlace,normalize(vOut)*1.6),nl=dot(n,uMoonDir);
        // Light passes through leaves, so the far side of a moonlit bough glows a little.
        vec3 c=albedo*uMoonLight*seen*(max(nl*.85+.15,0.)*1.1+.55*max(-dot(leaf,uMoonDir),0.)*vec3(.9,1.15,.45));
        c+=albedo*skyLight(n)*open*3.1;
        vec3 h=normalize(v+uMoonDir);
        c+=uMoonLight*seen*open*(.030*pow(max(dot(leaf,h),0.),18.));
        vec3 r=reflect(-v,leaf);
        c+=skyAt(vec3(r.x,abs(r.y),r.z))*fresnel(max(dot(leaf,v),.25))*open*.5*smoothstep(-.2,.6,r.y);
        result=vec4(c,clamp(a,0.,1.));
      }`,
    });
    const shadow = new ShaderMaterial({
      glslVersion: GLSL3, uniforms: all, side: 2, vertexShader: vertex(true),
      fragmentShader: 'precision highp float;' + cut + 'out vec4 r;void main(){if(shape()<.42)discard;r=vec4(1.);}',
    });
    // Fronds bend along their length; other cards need fewer pieces.
    for (const long of [false, true]) {
      const cards = this.cards.filter(card => card.pin === 2 === long), count = cards.length;
      const geometry = long ? quad(5, 2) : quad(2, 2);
      const make = (size: number) => new Float32Array(count * size);
      const place = make(3), turn = make(4), rect = make(4), size = make(4), out4 = make(4), tint = make(4);
      cards.forEach((card, i) => {
        card.at.toArray(place, i * 3);
        card.turn.toArray(turn, i * 4);
        rect.set(TILES[card.tile], i * 4);
        size.set([card.wide, card.tall, card.pin, card.bend], i * 4);
        out4.set([card.out.x, card.out.y, card.out.z, card.swing], i * 4);
        tint.set([card.open, card.hue, .8 + .4 * this.next(), this.next()], i * 4);
      });
      for (const [name, data, n] of [['place', place, 3], ['turn', turn, 4], ['rect', rect, 4], ['size', size, 4], ['out4', out4, 4], ['tint', tint, 4]] as const)
        geometry.setAttribute(name, new InstancedBufferAttribute(data, n));
      geometry.instanceCount = count;
      const mesh = new Mesh<BufferGeometry, ShaderMaterial>(geometry, material);
      mesh.userData.shadow = shadow;
      this.meshes.push(mesh);
    }
    this.meshes.push(this.trunks(uniforms));
    for (const mesh of this.meshes) {
      mesh.frustumCulled = false;
      mesh.layers.enable(CASTER);
    }
  }
  get count(): number { return this.cards.length; }

  private trunks(uniforms: Record<string, IUniform>): InstancedMesh<BufferGeometry, ShaderMaterial> {
    const geometry = new CylinderGeometry(.55, 1, 1, 9, 5, true).translate(0, .5, 0);
    const mesh = new InstancedMesh<BufferGeometry, ShaderMaterial>(geometry, new ShaderMaterial({
      glslVersion: GLSL3, uniforms,
      vertexShader: 'out vec3 vPlace,vNormal;out vec2 vUv;void main(){mat4 m=instanceMatrix;vec4 p=m*vec4(position,1.);vPlace=p.xyz;vNormal=mat3(m)*normal;vUv=uv;gl_Position=projectionMatrix*viewMatrix*p;}',
      fragmentShader: lightGLSL + /* glsl */`
      in vec3 vPlace,vNormal;in vec2 vUv;out vec4 result;
      void main(){
        vec2 q=vec2(vUv.x*14.,vPlace.y*1.6);
        float ridge=windNoise(q*vec2(2.,.7))*.6+windNoise(q*vec2(5.,2.3))*.4;
        vec3 n=normalize(normalize(vNormal)+vec3(ridge-.5,0.,windNoise(q+9.)-.5)*.7);
        vec3 bark=mix(vec3(.045,.038,.030),vec3(.13,.115,.095),ridge)*mix(vec3(1),vec3(.7,1.,.55),smoothstep(.45,.7,windNoise(vPlace.xz*3.+vPlace.y)));
        result=vec4(solid(vPlace,n,normalize(cameraPosition-vPlace),bark,0.,.1,.5),1.);
      }`,
    }), this.wood.length);
    this.wood.forEach((m, i) => mesh.setMatrixAt(i, m));
    mesh.userData.shadow = new ShaderMaterial({
      glslVersion: GLSL3, vertexShader: 'void main(){gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.);}',
      fragmentShader: 'precision highp float;out vec4 r;void main(){r=vec4(1.);}',
    });
    return mesh;
  }

  private range(low: number, high: number): number { return low + (high - low) * this.next(); }
  private pick<T>(list: readonly T[]): T { return list[Math.floor(this.next() * list.length)]!; }
  /** A turn that points the card's front along `front`, rolled by `roll`. */
  private facing(front: Vector3, roll: number): Quaternion {
    const turn = new Quaternion().setFromUnitVectors(new Vector3(0, 0, 1), front.clone().normalize());
    return turn.multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), roll));
  }
  private log(from: Vector3, to: Vector3, thick: number): void {
    const way = to.clone().sub(from), length = way.length();
    this.wood.push(new Matrix4().compose(from, new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), way.normalize()), new Vector3(thick, length, thick)));
  }

  /** A broad crown made of a few overlapping lumps. */
  private tree(x: number, z: number, tall: number, kinds: readonly Tile[], hue: number): void {
    const foot = new Vector3(x, ground(x, z) - .2, z), lean = across(x, z) > 0 ? -.09 : .08;
    const head = foot.clone().add(new Vector3(this.range(-.06, .06) * tall, tall * .62, lean * tall + this.range(-.05, .05) * tall));
    this.log(foot, head, tall * .021);
    const lumps = 5 + Math.floor(this.next() * 3);
    for (let i = 0; i < lumps; i++) {
      const a = i / lumps * Math.PI * 2 + this.next(), r = i ? tall * this.range(.14, .24) : 0;
      const middle = head.clone().add(new Vector3(Math.cos(a) * r, i ? this.range(-.12, .14) * tall : tall * .2, Math.sin(a) * r)), size = tall * this.range(.15, .22);
      if (i) this.log(foot.clone().lerp(head, this.range(.55, .9)), middle, tall * .008);
      const count = Math.round(15 + size * 7);
      for (let k = 0; k < count; k++) {
        const u = this.range(-.75, 1), b = this.next() * 6.283, s = Math.sqrt(1 - u * u), out = new Vector3(s * Math.cos(b), u, s * Math.sin(b));
        const at = middle.clone().addScaledVector(out, size * this.range(.55, 1.02)).add(new Vector3(0, -size * .1, 0));
        const front = out.clone().multiplyScalar(.7).add(new Vector3(this.range(-.6, .6), this.range(-.1, .9), this.range(-.6, .6)));
        const wide = size * this.range(.95, 1.45);
        this.cards.push({tile: this.pick(kinds), at, turn: this.facing(front, this.range(-3.1, 3.1)), wide, tall: wide, out: out.clone().multiplyScalar(.8).add(new Vector3(0, .35, 0)).normalize(),
          swing: .5 + 1.1 * (at.y - foot.y) / tall, open: mix(.34, 1, smooth(-.6, .8, u)), hue: hue + this.range(-.14, .14), pin: 1, bend: .22});
      }
    }
  }
  /** Fronds that spring from one point: palms, tree ferns. */
  private crown(x: number, z: number, tall: number, long: number, tile: 'palm' | 'treefern', hue: number): void {
    const foot = new Vector3(x, ground(x, z) - .1, z), top = foot.clone().add(new Vector3(this.range(-.1, .1) * tall, tall, this.range(-.16, .02) * tall));
    if (tall > .4) this.log(foot, top, tile === 'palm' ? .10 : .085);
    const count = tile === 'palm' ? 17 : 15;
    for (let i = 0; i < count; i++) {
      const a = i * 2.39996 + this.range(-.2, .2), rise = mix(1.05, -.25, (i + .5) / count), length = long * this.range(.85, 1.1);
      const way = new Vector3(Math.cos(a) * Math.cos(rise), Math.sin(rise), Math.sin(a) * Math.cos(rise)), side = new Vector3(-Math.sin(a), 0, Math.cos(a));
      const front = way.clone().cross(side);
      if (front.y < 0) { front.negate(); side.negate(); }
      const turn = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(way, front.clone().cross(way), front));
      this.cards.push({tile, at: top.clone(), turn, wide: length, tall: length * .5, out: way.clone().multiplyScalar(.45).add(new Vector3(0, .8, 0)).normalize(),
        swing: .8, open: mix(1, .5, i / count), hue: hue + this.range(-.1, .1), pin: 2, bend: this.range(.26, .46)});
    }
  }
  /** Bushes and undergrowth: upright cards round a point. */
  private bush(x: number, z: number, size: number, kinds: readonly Tile[], count: number, hue: number, lift = 0): void {
    const y = ground(x, z) - .06 * size + lift;
    for (let i = 0; i < count; i++) {
      const a = this.next() * 6.283, r = Math.sqrt(this.next()) * size * .42, tile = this.pick(kinds), upright = tile === 'reed' || tile === 'spiky' || tile === 'spiky2';
      const out = new Vector3(Math.cos(a) * .7, .75, Math.sin(a) * .7).normalize(), wide = size * this.range(.8, 1.25);
      const front = new Vector3(Math.cos(a), upright ? this.range(-.05, .3) : this.range(.35, 1.5), Math.sin(a));
      const at = new Vector3(x + Math.cos(a) * r, y + (upright ? 0 : size * this.range(.1, .55)), z + Math.sin(a) * r);
      const turn = upright ? new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI / 2 - a).multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -this.range(-.1, .35)))
        : this.facing(front, tile === 'anthurium' || tile === 'calathea' ? this.range(-.5, .5) : this.range(-3.1, 3.1));
      this.cards.push({tile, at, turn, wide, tall: wide, out, swing: upright ? .5 : .32, open: this.range(.45, .85), hue: hue + this.range(-.15, .15), pin: upright ? 0 : 1, bend: .2});
    }
  }

  private plant(): void {
    const {next} = this, taken: [number, number, number][] = [];
    const free = (x: number, z: number, r: number): boolean => {
      if (taken.some(([a, b, c]) => (a - x) ** 2 + (b - z) ** 2 < (r + c) ** 2)) return false;
      taken.push([x, z, r]);
      return true;
    };
    const broad: Tile[] = ['broad', 'broad2', 'broad', 'fine2'], fine: Tile[] = ['fine', 'fine2', 'fine3', 'broad2'];
    // The far bank, front rows first: they matter most and claim their ground.
    for (let tries = 0; tries < 3600; tries++) {
      const x = this.range(-80, 62), deep = this.range(0, 1) ** 1.35 * 27, z = middle(x) + half(x) + 2.4 + deep;
      const kind = next();
      if (kind < .17 && deep < 13) { if (free(x, z, 1.15)) this.crown(x, z, this.range(1.2, 3.6), this.range(2.1, 3), 'treefern', .35); }
      else if (kind < .26) { if (free(x, z, 1.3)) this.crown(x, z, this.range(2.6, 7), this.range(2.6, 3.8), 'palm', .45); }
      else if (kind < .30 && deep < 8) { if (free(x, z, .9)) this.crown(x, z, .25, this.range(2, 2.8), 'palm', .4); }
      else if (free(x, z, deep < 4 ? 1.7 : 2.05)) this.tree(x, z, this.range(4.6, 7.4) + deep * .16, next() < .55 ? broad : fine, this.range(.15, .6));
    }
    // The near bank behind the sandbar, thinner so that the river stays in view.
    for (let tries = 0; tries < 1500; tries++) {
      const x = this.range(-78, 62), bar = Math.max(sandbar(x, middle(x) - half(x) - 3), sandbar(x, middle(x) - half(x) - 6)), z = middle(x) - half(x) - 3 - 6 * smooth(0, .4, bar) - next() ** 1.3 * 16;
      if (Math.hypot(x - 18, z + 18) < 6.5) continue;
      const kind = next();
      if (kind < .24) { if (free(x, z, 1.1)) this.crown(x, z, this.range(.4, 1.8), this.range(1.8, 2.5), 'treefern', .4); }
      else if (kind < .36) { if (free(x, z, 1.1)) this.crown(x, z, .3, this.range(1.8, 2.6), 'palm', .45); }
      else if (free(x, z, 1.8)) this.tree(x, z, x < -4 ? this.range(3.6, 6) : this.range(2.4, 3.6), next() < .6 ? broad : fine, this.range(.2, .6));
    }
    // Undergrowth hides the ground between the trunks and spills over the bank.
    const low: Tile[] = ['anthurium', 'fern', 'fern', 'broad2', 'fine3', 'broad', 'fine'];
    for (let i = 0; i < 2100; i++) {
      const x = this.range(-64, 46), z = middle(x) + half(x) + 1.0 + next() ** 1.7 * 15;
      this.bush(x, z, this.range(.7, 1.6), low, 3 + Math.floor(next() * 3), this.range(.2, .6));
    }
    for (let i = 0; i < 2100; i++) {
      const x = this.range(-52, 40), bar = Math.max(sandbar(x, middle(x) - half(x) - 3), sandbar(x, middle(x) - half(x) - 6)), z = middle(x) - half(x) - 1.3 - 5.2 * smooth(0, .4, bar) - next() ** 1.8 * 11;
      this.bush(x, z, this.range(.6, 1.35), low, 3 + Math.floor(next() * 3), this.range(.25, .65));
    }
    // Reeds and thin shrubs at the water's edge.
    for (let i = 0; i < 420; i++) {
      const x = this.range(-46, 40), far = next() < .6, z = far ? middle(x) + half(x) + this.range(.2, 1.4) : middle(x) - half(x) - this.range(.7, 2);
      if (sandbar(x, z) > .02) continue;
      this.bush(x, z, this.range(.5, 1.1), ['reed', 'reed', 'spiky', 'fern'], 3, this.range(.3, .7));
    }
    // Vines hang from the front of the forest.
    for (let i = 0; i < 260; i++) {
      const x = this.range(-50, 40), z = middle(x) + half(x) + this.range(1.6, 4), size = this.range(1.1, 2.3), a = -Math.PI / 2 + this.range(-.6, .6);
      this.cards.push({tile: 'vine', at: new Vector3(x, ground(x, z) + this.range(1.2, 4), z), turn: new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI / 2 - a), wide: size, tall: size,
        out: new Vector3(Math.cos(a), .3, Math.sin(a)).normalize(), swing: .6, open: .6, hue: this.range(.2, .5), pin: 1, bend: .1});
    }
    // Thick bushes on the crest, or the sky would shine through under the last row of crowns.
    for (let x = -80; x < 62; x += .8)
      this.bush(x, middle(x) + half(x) + this.range(21, 28), this.range(2.6, 3.8), ['broad', 'broad2', 'fine2', 'fine3'], 5, this.range(.2, .5), this.range(0, 1.4));
  }
}
