// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Trees, heather and grass, built from pictures of real plants on small bent cards. Each card
// knows which way its crown bulges, so light wraps round a tree as if every needle were there.
import {
  BufferAttribute, BufferGeometry, CylinderGeometry, GLSL3, InstancedBufferAttribute, InstancedBufferGeometry, InstancedMesh, Matrix4, Mesh, Quaternion, ShaderMaterial, Sphere, Vector3, type IUniform,
} from 'three';
import type {Assets} from './assets';
import {CELL as FOG_CELL, CELLS as FOG_CELLS} from './fog';
import {CELL, CELLS, HILL, NORTH, WEST, clamp, mix, noise, random, smooth, type Land} from './land';
import {lightGLSL} from './light';
import type {Rock} from './stones';
import {SAME, depthOf, twice} from './twice';

/** Where each picture lies in the atlas: left, bottom, width and height as shares of the whole. */
const tile = (x: number, y: number, w = 512, h = 512): [number, number, number, number] => [x / 2048, 1 - (y + h) / 2048, w / 2048, h / 2048];
const TILES = {
  fir: tile(0, 0, 512, 1024), fir2: tile(512, 0, 512, 1024), bough: tile(1024, 0, 1024), bough2: tile(1024, 512, 1024),
  pine: tile(0, 1024), pine2: tile(512, 1024), pine3: tile(1024, 1024), grass: tile(1536, 1024),
  grass2: tile(0, 1536), grass3: tile(512, 1536), heather: tile(1024, 1536), heather2: tile(1536, 1536),
};
type Tile = keyof typeof TILES;

interface Card {
  tile: Tile;
  /** The point that stays still in the wind, and the way the card grows from it. */
  at: Vector3; turn: Quaternion; wide: number; tall: number;
  /** Bulge of the crown here, how far it swings, light that gets this deep, warmth of the green. */
  out: Vector3; swing: number; open: number; hue: number;
  /** 0 pins the bottom edge, 1 the middle, 2 the left end of a bough. */
  pin: 0 | 1 | 2; bend: number;
}
export interface Tree { x: number; z: number; tall: number; wide: number }

/** Metres from the visitor at which the grass is gone; the turf below looks the same from there. */
const GRASS = 78;

/** How far the wind moves the top of a tree. Its boughs and its stem share this, or they would part. */
const swayGLSL = /* glsl */`
vec3 sway(vec2 foot,float gust){
  float beat=dot(foot,vec2(.25,.32));
  return vec3(uWind.x,0.,uWind.y)*uWind.z*uWind.z*gust*.0042*(1.+.35*sin(uTime*1.35+beat)+.12*sin(uTime*3.1+beat*3.));
}`;

const vertex = (shadow: boolean, low: boolean): string => SAME + (shadow ? 'precision highp float;' : lightGLSL + swayGLSL) + /* glsl */`
in vec3 place;in vec4 turn,rect,size,out4;in vec4 tint;
out vec2 vUv;out vec3 vPlace,vOut,vSide,vTop,vTint,vFoot;
vec3 spin(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
void main(){
  vec2 c=position.xy;
  float grown=${low && !shadow ? `smoothstep(${GRASS}.,46.,length(cameraPosition-place)*(.8+.4*tint.w))` : '1.'};
  float reach=size.z>1.5?c.x+.5:size.z>.5?length(vec2(c.x,c.y-.5))*1.4:c.y;
  vec3 local=vec3(c.x*size.x,(size.z>.5?c.y-.5:c.y)*size.y,0.)*grown;
  if(size.z>1.5)local.x=(c.x+.5)*size.x;
  // Cards are bent: a flat one would show as a line from the side.
  local.z-=size.w*reach*reach*max(size.x,size.y)*grown;
  if(size.z>1.5)local.z-=abs(c.y-.5)*size.y*.30;
  vec3 p=place+spin(turn,local);
${shadow ? '' : /* glsl */`
  float gust=gustAt(place.xz),beat=dot(place,vec3(.7,1.1,.9));
${low ? `  vec3 lean=vec3(uWind.x,0.,uWind.y)*uWind.z*uWind.z*gust*.010*out4.w*grown*reach*reach*(1.+.45*sin(uTime*2.6+beat*.35)+.2*sin(uTime*5.3+beat));
  lean.y-=dot(lean.xz,lean.xz)*.9;` : `  // out4.w: how high on the tree a bough grows. A picture of a whole fir finds that out itself.
  float high=size.z<.5?pow(max(c.y-.1,0.)/.8,2.):out4.w;
  vec3 lean=sway(place.xz,gust)*(high+.16*reach);`}
  p+=lean;
  // Needles shiver faster than branches sway.
  float shiver=min(uWind.z*gust,14.)*${low ? '.0016' : '.0032'}*${low ? '(.4+out4.w)' : '1.1'};
  p+=spin(turn,vec3(0,0,1))*sin(uTime*(5.+3.*tint.w)+beat*7.+c.x*5.)*shiver*reach;`}
  vPlace=p;vFoot=vec3(place.xz,c.y*size.y);vOut=out4.xyz;vSide=spin(turn,vec3(1,0,0));vTop=spin(turn,vec3(0,1,0));vTint=tint.xyz;
  vUv=rect.xy+vec2(c.x+.5,c.y)*rect.zw;
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`;

const cut = /* glsl */`
uniform sampler2D tLeaves;in vec2 vUv;
// How much of this pixel the leaves cover. Close by they have crisp edges; far away a pixel
// holds many of them, and the grain of the picture lets the right share of light through.
float cover(){
  vec2 q=vUv*2048.;float lod=max(0.,.5*log2(max(dot(dFdx(q),dFdx(q)),dot(dFdy(q),dFdy(q)))));
  float a=texture(tLeaves,vUv).a,crisp=(a*(1.+min(lod,3.)*.3)-.42)/max(fwidth(a),1e-4)+.5;
  return clamp(mix(crisp,a*1.35,smoothstep(1.2,2.8,lod)),0.,1.);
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

export class Plants {
  readonly meshes: Mesh<BufferGeometry, ShaderMaterial>[] = [];
  readonly trees: Tree[] = [];
  private readonly high: Card[] = [];
  private readonly low: Card[] = [];
  private readonly wood: {matrix: Matrix4; low: number; high: number}[] = [];
  private readonly next = random(2026);

  constructor(private readonly land: Land, private readonly rocks: readonly Rock[]) {
    this.plant();
    this.cover();
  }
  get count(): number { return this.high.length + this.low.length; }

  /** Height of whatever the sun meets first: the ground, or the crowns that stand on it. */
  tops(): Float32Array {
    const map = this.land.heights.slice();
    this.stamp(CELLS, CELL, (k, tree, share) => { map[k] = Math.max(map[k]!, this.land.heights[k]! + tree.tall * Math.min(1, (1 - share) * 1.5)); });
    return map;
  }
  /** How much the trees hold the fog back, cell by cell. */
  drag(): Float32Array {
    const map = new Float32Array(FOG_CELLS * FOG_CELLS);
    this.stamp(FOG_CELLS, FOG_CELL, (k, _tree, share) => { map[k] = Math.min(1, map[k]! + .5 * (1.3 - share)); });
    return map;
  }
  private stamp(cells: number, cell: number, mark: (index: number, tree: Tree, share: number) => void): void {
    for (const tree of this.trees) {
      const r = tree.wide / 2 + cell * .6, u = (tree.x - WEST) / cell - .5, v = (tree.z - NORTH) / cell - .5, n = r / cell;
      for (let j = Math.max(0, Math.ceil(v - n)); j <= Math.min(cells - 1, v + n); j++) for (let i = Math.max(0, Math.ceil(u - n)); i <= Math.min(cells - 1, u + n); i++) {
        const share = Math.hypot(i - u, j - v) / n;
        if (share < 1) mark(j * cells + i, tree, share);
      }
    }
  }

  build(assets: Assets, uniforms: Record<string, IUniform>): void {
    const all = {...uniforms, tLeaves: {value: assets.leaves}, tDetail: {value: assets.leavesDetail}};
    const material = (low: boolean) => new ShaderMaterial({
      glslVersion: GLSL3, uniforms: all, side: 2, vertexShader: vertex(false, low),
      fragmentShader: lightGLSL + cut + /* glsl */`
      uniform sampler2D tDetail;
      in vec3 vPlace,vOut,vSide,vTop,vTint,vFoot;out vec4 result;
      void main(){
        vec3 v=normalize(cameraPosition-vPlace),albedo=texture(tLeaves,vUv).rgb,d=texture(tDetail,vUv).xyz;
        vec2 bump=d.xy*2.-1.;
        vec3 face=normalize(cross(vSide,vTop));face*=gl_FrontFacing?1.:-1.;
        vec3 leaf=normalize(vSide*bump.x+vTop*bump.y+face*sqrt(max(.05,1.-dot(bump,bump))));
        vec3 n=normalize(leaf*${low ? '.45' : '.75'}+normalize(vOut)*${low ? '1.' : '.85'});
        float open=vTint.x*mix(.35,1.,d.z);
        albedo*=mix(vec3(.72,.86,.95),${low ? 'vec3(1.06,1.02,.80)' : 'vec3(1.12,1.02,.72)'},vTint.y)*vTint.z;albedo=mix(vec3(dot(albedo,vec3(.3,.55,.15))),albedo,${low ? '.72' : '.8'})${low ? '*vec3(.80,.80,.86)' : ''};
        ${low ? /* glsl */`
        // Feet of the grass melt into the turf they grow from.
        float foot=smoothstep(.30,.0,vFoot.z);
        albedo=mix(albedo,vec3(.05,.045,.022),foot*.6);open*=1.-.55*foot;` : ''}
        float seen=sunSeen(vPlace,normalize(vOut)*${low ? '1.' : '4.'}),nl=dot(n,uSunDir);
        // Light passes through leaves, so the far side of a sunlit bough glows a little.
        vec3 c=albedo*uSun*seen*(max(nl*.85+.15,0.)*1.05+${low ? '.38' : '.45'}*max(-dot(leaf,uSunDir),0.)*vec3(1.,1.06,.62));
        c+=albedo*skyLight(n)*open*1.15;
        vec3 h=normalize(v+uSunDir);
        c+=uSun*seen*open*(.020*pow(max(dot(leaf,h),0.),18.));
        c+=skyLight(vec3(0.,1.,0.))*open*.035*pow(1.-max(dot(leaf,v),0.),4.);
        result=vec4(c,1.);
      }`,
    });
    const shadow = (low: boolean) => new ShaderMaterial({
      glslVersion: GLSL3, uniforms: all, side: 2, vertexShader: vertex(true, low),
      fragmentShader: 'precision highp float;' + cut + 'out vec4 r;void main(){if(texture(tLeaves,vUv).a<.36)discard;r=vec4(1.);}',
    });
    // Boughs bend along their length; other cards need fewer pieces.
    for (const [cards, shape, low, wide] of [
      [this.high.filter(card => card.pin === 2), quad(4, 2), false, 90], [this.high.filter(card => card.pin !== 2), quad(2, 2), false, 90], [this.low, quad(1, 3), true, 15],
    ] as const) {
      const colour = material(low), sun = shadow(low);
      const depth = depthOf(colour, lightGLSL + cut + 'in vec3 vFoot;out vec4 r;void main(){if(cover()<=speckle(gl_FragCoord.xy+vFoot.xy*7.))discard;r=vec4(1.);}');
      // Clumps that lie outside the picture are skipped as a whole.
      const clumps = new Map<string, Card[]>();
      for (const card of cards) {
        const name = `${Math.floor(card.at.x / wide)} ${Math.floor(card.at.z / wide)}`, clump = clumps.get(name);
        if (clump) clump.push(card); else clumps.set(name, [card]);
      }
      for (const clump of clumps.values()) {
        const geometry = this.fill(shape, clump), mesh = twice(new Mesh<BufferGeometry, ShaderMaterial>(geometry, colour), new Mesh<BufferGeometry, ShaderMaterial>(geometry, colour), depth, sun);
        this.meshes.push(mesh);
        if (low) this.turf.push(mesh);
      }
    }
    this.meshes.push(this.trunks(uniforms));
  }
  /** Grass is only drawn close by. */
  see(eye: Vector3): void {
    for (const mesh of this.turf) {
      const {center, radius} = mesh.geometry.boundingSphere!;
      mesh.visible = eye.distanceTo(center) - radius < GRASS / .8;
    }
  }
  private readonly turf: Mesh<BufferGeometry, ShaderMaterial>[] = [];
  private fill(shape: InstancedBufferGeometry, cards: readonly Card[]): InstancedBufferGeometry {
    const count = cards.length, make = (size: number) => new Float32Array(count * size), geometry = new InstancedBufferGeometry();
    const place = make(3), turn = make(4), rect = make(4), size = make(4), out4 = make(4), tint = make(4);
    geometry.index = shape.index;
    geometry.setAttribute('position', shape.getAttribute('position'));
    let reach = 0;
    cards.forEach((card, i) => {
      card.at.toArray(place, i * 3);
      card.turn.toArray(turn, i * 4);
      rect.set(TILES[card.tile], i * 4);
      size.set([card.wide, card.tall, card.pin, card.bend], i * 4);
      out4.set([card.out.x, card.out.y, card.out.z, card.swing], i * 4);
      tint.set([card.open, card.hue, .8 + .4 * this.next(), this.next()], i * 4);
      reach = Math.max(reach, card.wide, card.tall);
    });
    for (const [name, data, n] of [['place', place, 3], ['turn', turn, 4], ['rect', rect, 4], ['size', size, 4], ['out4', out4, 4], ['tint', tint, 4]] as const)
      geometry.setAttribute(name, new InstancedBufferAttribute(data, n));
    geometry.instanceCount = count;
    geometry.boundingSphere = new Sphere().setFromPoints(cards.map(card => card.at));
    geometry.boundingSphere.radius += reach * 1.2;
    return geometry;
  }

  private trunks(uniforms: Record<string, IUniform>): InstancedMesh<BufferGeometry, ShaderMaterial> {
    const geometry = new CylinderGeometry(.5, 1, 1, 7, 1, true).translate(0, .5, 0);
    geometry.setAttribute('ends', new InstancedBufferAttribute(new Float32Array(this.wood.flatMap(({low, high}) => [low, high])), 2));
    const material = new ShaderMaterial({
      glslVersion: GLSL3, uniforms,
      vertexShader: SAME + lightGLSL + swayGLSL + /* glsl */`
      in vec2 ends;out vec3 vPlace,vNormal;out vec2 vUv;
      void main(){
        vec4 p=instanceMatrix*vec4(position,1.);
        float high=mix(ends.x,ends.y,position.y);
        p.xyz+=sway(instanceMatrix[3].xz,gustAt(instanceMatrix[3].xz))*high*high;
        vPlace=p.xyz;vNormal=mat3(instanceMatrix)*normal;vUv=uv;gl_Position=projectionMatrix*viewMatrix*p;
      }`,
      fragmentShader: lightGLSL + /* glsl */`
      in vec3 vPlace,vNormal;in vec2 vUv;out vec4 result;
      void main(){
        vec2 q=vec2(vUv.x*14.,vPlace.y*1.6);
        float ridge=windNoise(q*vec2(2.,.7))*.6+windNoise(q*vec2(5.,2.3))*.4;
        vec3 n=normalize(normalize(vNormal)+vec3(ridge-.5,0.,windNoise(q+9.)-.5)*.7);
        vec3 bark=mix(vec3(.040,.032,.026),vec3(.125,.095,.072),ridge);
        result=vec4(solid(vPlace,n,normalize(cameraPosition-vPlace),bark,.05,.5),1.);
      }`,
    }), depth = depthOf(material);
    const mesh = new InstancedMesh<BufferGeometry, ShaderMaterial>(geometry, material, this.wood.length), first = new InstancedMesh<BufferGeometry, ShaderMaterial>(geometry, depth, this.wood.length);
    this.wood.forEach(({matrix}, i) => mesh.setMatrixAt(i, matrix));
    first.instanceMatrix = mesh.instanceMatrix;
    mesh.frustumCulled = first.frustumCulled = false;
    return twice(mesh, first, depth, depth);
  }

  private range(low: number, high: number): number { return low + (high - low) * this.next(); }
  private pick<T>(list: readonly T[]): T { return list[Math.floor(this.next() * list.length)]!; }
  /** `low` and `high` tell how far up the tree both ends are, from 0 to 1. */
  private log(from: Vector3, to: Vector3, thick: number, low: number, high: number): void {
    const way = to.clone().sub(from), length = way.length();
    this.wood.push({matrix: new Matrix4().compose(from, new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), way.normalize()), new Vector3(thick, length, thick)), low, high});
  }
  /** An upright card that looks along `a`, tipped back by `tip`. */
  private upright(a: number, tip = 0): Quaternion {
    return new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI / 2 - a).multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -tip));
  }

  /** Whorls of drooping boughs round a straight stem, with the picture of a whole fir inside. */
  private fir(x: number, z: number, tall: number, hue: number): void {
    const foot = new Vector3(x, this.land.ground(x, z) - .3, z), wide = tall * this.range(.30, .42), lean = new Vector3(this.range(-.02, .02), 1, this.range(-.02, .02));
    const at = (t: number) => foot.clone().addScaledVector(lean, tall * t);
    this.trees.push({x, z, tall, wide});
    this.log(foot, at(.98), tall * .013, 0, 1);
    const card = tall / .80, turn = this.next() * 3.14;
    for (let i = 0; i < 3; i++) this.high.push({
      tile: this.next() < .5 ? 'fir' : 'fir2', at: foot.clone().add(new Vector3(0, -card * .10, 0)), turn: this.upright(turn + i * 1.047), wide: card * .5 * wide / tall / .36, tall: card,
      out: new Vector3(0, .5, 0), swing: 1.1, open: .55, hue, pin: 0, bend: 0,
    });
    const tiers = Math.round(8 + tall * .28);
    for (let k = 0; k < tiers; k++) {
      const t = .10 + .86 * (k + this.range(-.3, .3)) / tiers, reach = wide / 2 * (1 - t) ** .8 * this.range(.86, 1.12) + tall * .012, first = this.next() * 6.283;
      const boughs = t > .85 ? 4 : 6;
      for (let i = 0; i < boughs; i++) {
        const a = first + (i + this.range(-.25, .25)) / boughs * 6.283, rise = mix(-.42, .55, t ** 1.3) + this.range(-.1, .1), long = reach * this.range(.8, 1.2);
        const way = new Vector3(Math.cos(a) * Math.cos(rise), Math.sin(rise), Math.sin(a) * Math.cos(rise)), side = new Vector3(Math.sin(a), 0, -Math.cos(a)), up = way.clone().cross(side).negate();
        if (up.y < 0) { up.negate(); side.negate(); }
        const top = up.clone().cross(way);
        this.high.push({
          tile: this.next() < .5 ? 'bough' : 'bough2', at: at(t), turn: new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(way, top, up)), wide: long * 1.06, tall: long * .62,
          out: new Vector3(Math.cos(a) * .85, .55, Math.sin(a) * .85).normalize(), swing: t * t, open: mix(.45, 1, t), hue: hue + this.range(-.1, .1), pin: 2, bend: this.range(.08, .2),
        });
      }
    }
  }
  /** An old Scots pine: a bent stem and a broad round crown of separate pads. */
  private pine(x: number, z: number, tall: number, hue: number, pads = 17): void {
    const foot = new Vector3(x, this.land.ground(x, z) - .3, z), a0 = this.next() * 6.283;
    const knee = foot.clone().add(new Vector3(Math.cos(a0) * tall * .05, tall * .45, Math.sin(a0) * tall * .05)), head = foot.clone().add(new Vector3(-Math.cos(a0) * tall * .04, tall * .84, -Math.sin(a0) * tall * .04));
    this.trees.push({x, z, tall, wide: tall * .8});
    this.log(foot, knee, tall * .026, 0, .45);
    this.log(knee, head, tall * .017, .45, .84);
    for (let i = 0; i < pads; i++) {
      const t = i / (pads - 1), a = i * 2.39996 + this.range(-.3, .3), r = tall * .40 * Math.sqrt(1 - (1 - t) ** 2 * .75 - .001) * (t > .15 ? 1 : .4) * this.range(.72, 1.05) * (1 - .25 * smooth(.7, 1, t));
      const middle = foot.clone().add(new Vector3(Math.cos(a) * r, tall * mix(.95, .46, t) + this.range(-.03, .03) * tall, Math.sin(a) * r)), size = tall * this.range(.23, .32);
      const up = clamp(1 - t * 1.1, .05, 1);
      this.log(knee.clone().lerp(head, up), middle, tall * .006, mix(.45, .84, up), mix(.95, .46, t));
      const out = new Vector3(Math.cos(a) * r / tall * 1.6, .75 - t * .35, Math.sin(a) * r / tall * 1.6).normalize(), turn = this.next() * 3.14;
      for (let k = 0; k < 4; k++) this.high.push({
        tile: this.pick(['pine', 'pine2', 'pine3'] as const), at: middle.clone().add(new Vector3(this.range(-.1, .1) * size, this.range(-.12, .12) * size, this.range(-.1, .1) * size)),
        turn: this.upright(turn + k * .785, this.range(-.1, .5)), wide: size * 1.35, tall: size * 1.35, out, swing: mix(.95, .46, t) ** 2, open: mix(1, .5, t), hue: hue + this.range(-.12, .12), pin: 1, bend: .10,
      });
    }
  }

  private plant(): void {
    const {next, land} = this, taken: Tree[] = this.trees;
    const free = (x: number, z: number, r: number) => taken.every(t => Math.hypot(t.x - x, t.z - z) > r);
    // Three round pines on the shelf, and a few that only show when the fog thins.
    for (const [x, z, tall] of [[-62, -196, 11], [-49, -198, 15], [-34, -188, 17], [-26, -194, 9], [-84, -204, 8]] as const) this.pine(x, z, tall, .35, 20);
    // One fir close by, below the hill.
    this.fir(-3.5, -14, 15, .3);
    this.fir(-11, -21, 10, .3);
    this.fir(-2, -27, 8, .35);
    // The wood on the spur follows its crest and thins out towards the fog.
    for (let tries = 0; tries < 9000 && taken.length < 250; tries++) {
      const along = this.range(0, 1) ** .8 * 330, side = this.range(-1, 1), x = 42 + along * .93, z = -170 - along * .42 + side * (16 + along * .10);
      const h = land.map(x, z);
      if (h < 21 || next() > smooth(20, 34, h) || next() > smooth(.30, .55, noise(x * .035, z * .035 + 2)) || !free(x, z, 3.1)) continue;
      this.fir(x, z, this.range(7, 15) * mix(.75, 1.1, smooth(22, 40, h)), this.range(.1, .4));
    }
    // Its tip, seen against the fog.
    for (let i = 0; i < 26; i++) {
      const t = i / 25, x = mix(8, 66, t) + this.range(-3, 3), z = mix(-196, -172, t) + this.range(-5, 5);
      if (free(x, z, 2.4)) this.fir(x, z, this.range(6, 10) * mix(.7, 1.25, t), .22);
    }
    // Trees below the spur, half sunk in the fog.
    for (const [x, z, tall] of [[47, -144, 9], [52, -147, 8], [58, -149, 12], [63, -152, 13], [66, -146, 10], [71, -153, 14], [40, -152, 7], [76, -146, 12]] as const) this.fir(x, z, tall, .22);
    // Scattered pines on the slopes across the glen.
    for (let tries = 0, kept = 0; tries < 4000 && kept < 46; tries++) {
      const x = this.range(-330, 120), z = this.range(-560, -240), h = land.map(x, z), steep = Math.hypot(...land.slope(x, z, 6));
      if (h < 24 || h > 130 || steep > .8 || next() > .35 + smooth(.5, .7, noise(x * .02 + 5, z * .02)) || !free(x, z, 9)) continue;
      this.pine(x, z, this.range(7, 13), this.range(.2, .5), 10);
      kept++;
    }
    // And a darker wood far up the glen.
    for (let tries = 0, kept = 0; tries < 5000 && kept < 130; tries++) {
      const x = this.range(40, 330), z = this.range(-760, -480), h = land.map(x, z);
      if (h < 24 || h > 120 || next() > smooth(.5, .62, noise(x * .014 + 1, z * .014)) || !free(x, z, 5.5)) continue;
      this.fir(x, z, this.range(9, 16), this.range(.05, .3));
      kept++;
    }
  }

  /** Grass and heather, only where the visitor can see single plants. */
  private cover(): void {
    const {next, land, rocks} = this, close = rocks.filter(r => Math.hypot(r.x - HILL.x, r.z - HILL.z) < 90);
    const spot = (): [number, number] => {
      const a = next() * 6.283, r = next() ** .75 * 74;
      return [HILL.x - 3 + Math.cos(a) * r, HILL.z + 9 + Math.sin(a) * r];
    };
    const clear = (x: number, z: number) => close.every(r => Math.hypot(r.x - x, r.z - z) > r.size * (r.shape === 'boulder' ? .72 : .62));
    const up = new Vector3(), ling = (x: number, z: number) => smooth(.45, .60, noise(x * .085 + 20, z * .085 + 20) * .55 + noise(x * .31 + 3, z * .31 + 3) * .30 + .075);
    const sow = (tile: Tile, x: number, z: number, wide: number, cards: number, hue: number, swing: number, open: number, lying = .3): void => {
      const [gx, gz] = land.slope(x, z), y = land.ground(x, z), first = next() * 3.14;
      up.set(-gx, 1, -gz).normalize();
      for (let k = 0; k < cards; k++) this.low.push({
        tile, at: new Vector3(x, y - wide * .04, z), turn: this.upright(first + k * 3.14 / cards + this.range(-.2, .2), next() < lying ? this.range(.55, 1.15) : this.range(-.12, .22)), wide, tall: wide,
        out: up.clone(), swing, open: open * this.range(.8, 1.1), hue: hue + this.range(-.16, .16), pin: 0, bend: this.range(-.1, .14),
      });
    };
    for (let i = 0; i < 30000; i++) {
      const [x, z] = spot();
      if (Math.hypot(...land.slope(x, z)) > 1.15 || next() > ling(x, z) || !clear(x, z)) continue;
      sow(next() < .62 ? 'heather' : 'heather2', x, z, this.range(.55, 1.1), 3, this.range(.5, .95), .22, 1.7, .5);
    }
    for (let i = 0; i < 90000; i++) {
      const [x, z] = spot(), damp = ling(x, z);
      if (Math.hypot(...land.slope(x, z)) > 1.1 || next() < damp * .86 || !clear(x, z)) continue;
      const pale = noise(x * .07 + 40, z * .07);
      sow(pale > .6 && next() < .6 ? 'grass2' : next() < .5 ? 'grass' : 'grass3', x, z, this.range(.34, .78) * (1 + .4 * smooth(.6, .8, pale)), 1, this.range(.2, .85), .55, .95);
    }
    // Tufts round the foot of every rock, so that none of them just sits there.
    for (const r of close) for (let i = 0, n = Math.round(6 + r.size * 14); i < n; i++) {
      const a = next() * 6.283, far = r.size * this.range(.66, 1.05);
      sow(next() < .4 ? 'heather' : this.pick(['grass', 'grass3'] as const), r.x + Math.cos(a) * far, r.z + Math.sin(a) * far, this.range(.3, .62), 1, this.range(.4, .7), .4, .7);
    }
  }
}
