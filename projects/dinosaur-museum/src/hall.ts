// SPDX-License-Identifier: GPL-3.0-only
import { deckEdges, islands, trails, vault } from './layout';
import { overhead } from './suspension';
import { markers } from './markers';
import { flora } from './flora';
import { portals } from './portal';
import { equipment } from './equipment';
import { fossilMaterial } from './fossil';
import { resizeShadow, fadeShadow, type flightShadows } from './shadows';
import { file } from './files';
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { measures, specimens, tripods } from './specimens';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
let seed = 415;
const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
const range = (a: number, b: number) => a + (b - a) * random();

// Instance small metalwork per material, with a common coordinate system for the trim and rails.
export class Kit {
  entries: { m: T.Matrix4; c: T.Color }[] = [];
  constructor(
    private geom: T.BufferGeometry,
    private mat: T.Material,
    private casts = false,
  ) {}
  place(at: T.Vector3, scale: T.Vector3, color: number | T.Color, rotation = new T.Quaternion()) {
    this.entries.push({ m: new T.Matrix4().compose(at, rotation, scale), c: new T.Color(color) });
  }
  box(x: number, y: number, z: number, w: number, h: number, d: number, col: number) {
    this.place(V(x, y, z), V(w, h, d), col);
  }
  rod(a: T.Vector3, b: T.Vector3, r: number, col: number) {
    const span = b.clone().sub(a);
    this.place(
      a.clone().lerp(b, 0.5),
      V(r, span.length() + 0.002, r),
      col,
      new T.Quaternion().setFromUnitVectors(V(0, 1, 0), span.normalize()),
    );
  }
  build(scene: T.Scene) {
    const mesh = new T.InstancedMesh(this.geom, this.mat, this.entries.length);
    this.entries.forEach(({ m, c }, i) => {
      mesh.setMatrixAt(i, m);
      mesh.setColorAt(i, c);
    });
    mesh.receiveShadow = true;
    mesh.castShadow = this.casts;
    scene.add(mesh);
    this.entries.length = 0;
  }
}

function texture(canvas: HTMLCanvasElement) {
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  return map;
}
function soft() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d')!,
    g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, '#fff');
  g.addColorStop(0.19, '#ffffff99');
  g.addColorStop(0.48, '#ffffff35');
  g.addColorStop(1, '#ffffff00');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return texture(c);
}

function sky(scene: T.Scene, night: { value: number }) {
  const sky = new T.Mesh(
    new T.SphereGeometry(177, 40, 20),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: { night },
      vertexShader: `varying vec3 dir;
      void main(){dir=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 dir; uniform float night;
    float hash(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711,.005837))));}
    float field(vec2 p) {
      vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);
      return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+1.),u.x),u.y);
    }
    void main(){
      vec3 d=normalize(dir);float h=smoothstep(.12,.64,d.y);
      vec2 p=d.xz/max(d.y,.15)*3.;
      float clouds=field(p)*.55+field(p*2.6)*.28+field(6.*p)*.13+field(p*15.)*.04;
      vec3 day=mix(vec3(1.18,1.14,.90),vec3(.028,.241,.475),h)+.41*smoothstep(.49,.69,clouds);
      float sun=max(0.,dot(d,normalize(vec3(-.68,.85,-.54))));
      day+=vec3(2.,1.36,.5)*pow(sun,24.);
      vec3 dark=mix(vec3(.012,.036,.094),vec3(.0008,.004,.019),h)+vec3(.001,.006,.014)*clouds;
      vec2 st=p*35.;
      dark+=smoothstep(.98,1.,hash(floor(st)))*(1.-smoothstep(.02,.16,length(fract(st)-.5)));
      gl_FragColor=vec4(mix(day,dark,night),1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
    }),
  );
  scene.add(sky);
  return sky;
}

async function surface(
  name: string,
  kind: 'wood' | 'cliff' | 'stone' | 'sand',
  night: { value: number },
  spill?: T.Texture,
) {
  const loader = new T.TextureLoader();
  const [map, normalMap] = await Promise.all(
    ['Diffuse', 'nor_gl'].map((k) => loader.loadAsync(file('terrain/' + name + '_' + k + '.jpg'))),
  );
  for (const m of [map, normalMap]) {
    m.wrapS = m.wrapT = T.RepeatWrapping;
    m.anisotropy = 4;
  }
  map.colorSpace = T.SRGBColorSpace;
  const mat = new T.MeshPhongMaterial({
    map,
    normalMap,
    normalScale: new T.Vector2(0.65, 0.65),
    shininess: kind === 'wood' ? 24 : 7,
    specular: kind === 'wood' ? 0x765e4a : 0x211c14,
    vertexColors: kind === 'cliff' || kind === 'stone',
    side: T.DoubleSide,
  });
  mat.customProgramCacheKey = () => kind;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.night = night;
    shader.vertexShader =
      'varying vec3 xyz;\n' +
      shader.vertexShader.replace(
        '#include <worldpos_vertex>',
        '#include <worldpos_vertex>\nxyz=(modelMatrix*vec4(transformed,1.)).xyz;',
      );
    const floor = kind === 'wood' || kind === 'sand';
    if (spill) shader.uniforms.pathLight = { value: spill };
    shader.fragmentShader =
      (floor ? 'uniform sampler2D pathLight;\n' : '') +
      'varying vec3 xyz;uniform float night;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
      vec2 p=xyz.xz;
      float u=abs(p.x), l=abs(p.y);
      float edge=1.-smoothstep(28.,42.,u);
      float shaft=pow(.5+.5*cos((p.y-p.x*.39)*.7854),4.);
      float bar=smoothstep(.82,1.,cos((p.y-p.x*.39)*3.14159));

      ${
        floor
          ? `
        outgoingLight*=mix(.41,1.,edge)*mix(.61,1.0,smoothstep(0.,1.,abs(u-2.82)) + .2*(1.-smoothstep(9.,16.,l)));
        outgoingLight*=mix(.71+.41*shaft-.15*bar,.59,night);
        float pool = texture2D(pathLight, p / vec2(86.,128.) + .5).r;
        vec3 warm = vec3(1.,.62,.27) * (.05 + 1.64*night*night);
        outgoingLight += warm * pool * (diffuseColor.rgb + .018) * (.68 + .32 * (normal * mat3(viewMatrix)).y);
        float edgeLights=(exp(-.024*(u-8.)*(u-8.))+exp(-.024*(u-27.)*(u-27.)))*(.6+.4*cos(p.y*.49+2.1));
        outgoingLight+=vec3(.49,.26,.11)*edgeLights*(.08-.008*night)*diffuseColor.rgb;
      `
          : kind === 'cliff'
            ? `
        float t=u>37.6?p.y:p.x;
        float y=xyz.y;
        float glow=pow(.5+.5*cos(t*.785398),2.)*exp(-.38*abs(y-6.4));
        float layer=sin(y*2.01+.18*t+.16*sin(.74*t))+sin(5.83*y+.63*t)*.36;
        outgoingLight*=vec3(.99,.73,.54)*(.9+.22*layer)*(.68+.32*shaft);
        outgoingLight+=diffuseColor.rgb*vec3(6.,2.43,.68)*glow*(.5-.16*night);
      `
            : `
        outgoingLight*=.78+.3*shaft;
        outgoingLight+=diffuseColor.rgb*vec3(.11,.044,.013)*night*max(.0,1.-xyz.y);
      `
      }
      #include <opaque_fragment>`,
      );
    shader.fragmentShader = fadeShadow(shader.fragmentShader, false);
  };
  return mat;
}

function cliffWall(span: number, side: number, alongX: boolean) {
  const seg = span * 2,
    rows = 92;
  const geom = new T.PlaneGeometry(span, 25, seg, rows);
  const attr = geom.attributes.position,
    colors = [];
  for (let i = 0; i < attr.count; i++) {
    const a = attr.getX(i),
      b = attr.getY(i) + 11.5;
    const bed = b + 0.14 * Math.sin(a * 0.82) + 0.29 * Math.sin(a * 0.28);
    const fold = Math.sin(bed * 3.2) + 0.45 * Math.cos(bed * 6.4) + 0.23 * Math.sin(bed * 13.3);
    const crack = Math.sin(a * 2 + 0.33 * b) + 0.59 * Math.sin(a * 4.72 - 0.2 * b) + 0.76 * Math.sin(a * 0.88);
    const inset = 0.19 * fold + 0.39 * crack + range(-0.165, 0.165) + Math.max(0, 1 - b * 0.32) * 0.87;
    const lip = 1 - 0.52 * Math.pow(Math.max(0, Math.sin(bed * 3.2 - 0.86)), 6);
    colors.push(lip, lip, lip);
    attr.setXYZ(i, a + range(-0.1, 0.1), b + 0.18 * Math.sin(0.52 * a) + range(-0.06, 0.06), inset);
    geom.attributes.uv.setXY(i, a / 8.8, bed / 7.1);
  }
  geom.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  geom.computeVertexNormals();
  geom.rotateY(alongX ? (side === 1 ? Math.PI : 0) : (-side * Math.PI) / 2);
  return geom.translate(alongX ? 0 : 41 * side, 0, alongX ? 60.5 * side : 0);
}

function poster(index: number) {
  const s = specimens[index],
    canvas = document.createElement('canvas');
  canvas.width = 480;
  canvas.height = 1160;
  const c = canvas.getContext('2d')!;
  c.fillStyle = index % 2 ? '#18464a' : '#963c23';
  c.fillRect(0, 0, 480, 1160);
  c.strokeStyle = '#e7c690';
  c.lineWidth = 2;
  c.strokeRect(20, 22, 440, 1116);
  c.fillStyle = '#ffe7b3';
  c.textAlign = 'center';
  c.font = 'bold 27px Arial';
  c.fillText('F O S S I L    V A L L E Y', 240, 104);
  c.font = '200px Georgia,serif';
  c.fillText(index === 0 ? 'I' : index === 1 ? 'II' : index === 3 ? 'III' : 'IV', 240, 364);
  c.font = 'bold 48px sans-serif';
  c.fillText(s.period, 240, 470);
  c.font = 'bold 28px Arial';
  c.fillText(s.period.includes('백악') ? 'C R E T A C E O U S' : 'J U R A S S I C', 240, 535);
  for (let j = 0; j < 14; j++) {
    c.beginPath();
    for (let k = 0; k <= 480; k += 5)
      c.lineTo(k, 892 + j * 23 + Math.sin(k * 0.013 + j * 0.21) * 43 + Math.cos(k * 0.035 - j * 0.14) * 23);
    c.stroke();
  }
  const tex = texture(canvas);
  const img = new Image();
  img.onload = () => {
    const f = Math.min(392 / img.width, 245 / img.height);
    c.drawImage(img, 240 - (img.width * f) / 2, 720 - (img.height * f) / 2, img.width * f, img.height * f);
    tex.needsUpdate = true;
  };
  img.src = file('models/' + s.id + '.png');
  return new T.MeshPhongMaterial({ map: tex, side: T.DoubleSide, emissive: 0x1a1207 });
}

export async function hall(scene: T.Scene, wings: ReturnType<typeof flightShadows>) {
  const night = { value: 0 };
  const pathLights = markers(night);
  const [cliff, stone, wood, sand, buriedBone, gear, garden] = await Promise.all([
    surface('quarry_wall_02', 'cliff', night),
    surface('rock_face_03', 'stone', night),
    surface('wood_planks', 'wood', night, pathLights.map),
    surface('dry_ground_rocks', 'sand', night, pathLights.map),
    fossilMaterial(true),
    equipment(scene),
    flora(),
  ]);
  wings.receive(wood);
  wings.receive(sand);
  const skyMesh = sky(scene, night);
  const fog = new T.FogExp2(0xeccba0, 0.018);
  scene.fog = fog;
  const sun = new T.DirectionalLight(0xffe2ae, 2.48);
  sun.position.set(-16, 36, 9);
  sun.castShadow = true;
  const shadow = sun.shadow;
  shadow.mapSize.set(2048, 2048);
  shadow.normalBias = 0.026;
  shadow.bias = -0.00022;
  shadow.radius = 2.5;
  Object.assign(shadow.camera, { left: -39, right: 39, top: 37, bottom: -37, near: 0.1, far: 105 });
  shadow.camera.updateProjectionMatrix();
  const skyLight = new T.HemisphereLight(0xfff4ec, 0xb28e73, 1.34);
  const back = new T.DirectionalLight(0xffebc7, 1.7);
  back.position.set(7, 8, -15);
  scene.add(sun, sun.target, skyLight, back);
  const iron = new T.MeshPhongMaterial({ specular: 0x697372, shininess: 17 });
  const beam = new Kit(new T.BoxGeometry(), iron);
  const rod = new Kit(new T.CylinderGeometry(0.5, 0.5, 1, 8), iron);
  const hardware = new Kit(new T.BoxGeometry(), iron, true);
  const lampMat = new T.MeshBasicMaterial({ color: 0xffd18a, toneMapped: false });
  const lamps = new Kit(new T.BoxGeometry(), lampMat);
  const dark = 0x233234,
    black = 0x131f21,
    gold = 0xbd8e4b;
  const spot = soft();
  const flareMat = new T.SpriteMaterial({
    map: spot,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    color: 0xffb456,
  });
  const glow = (x: number, y: number, z: number, size: number) => {
    const sp = new T.Sprite(flareMat);
    sp.position.set(x, y, z);
    sp.scale.setScalar(size);
    scene.add(sp);
  };
  const floor = (width: number, length: number, y: number, mat: T.Material, repX: number, repY: number) => {
    const g = new T.PlaneGeometry(width, length);
    for (let k = 0; k < 4; k++)
      g.attributes.uv.setXY(k, g.attributes.uv.getX(k) * repX, g.attributes.uv.getY(k) * repY);
    const m = new T.Mesh(g, mat);
    m.rotation.x = -Math.PI / 2;
    m.position.y = y;
    m.receiveShadow = true;
    scene.add(m);
  };
  floor(86, 128, -0.008, sand, 24, 37);
  // Flat timber strips follow the bends. UVs use metres along the path.
  // Interrupt the edge trim at junctions so it never runs across a crossing.
  const strips: T.BufferGeometry[] = [];
  for (const [index, route] of trails.entries()) {
    const p = route.points,
      vertices: number[] = [],
      uv: number[] = [],
      triangles: number[] = [];
    const prev = [V(), V()];
    let along = 0;
    for (let i = 0; i < p.length; i++) {
      if (i) along += p[i].distanceTo(p[i - 1]);
      for (const side of [-1, 1]) {
        const e = deckEdges[index][i][side === 1 ? 1 : 0];
        vertices.push(e.x, index * 0.00068, e.z);
        uv.push(side * route.width * 0.165, along * 0.366);
        const cross = trails.some(
          (other) =>
            other !== route &&
            other.points.some((q) => q.distanceToSquared(e) < (other.width * 0.5 + 0.18) ** 2),
        );
        const last = prev[side === 1 ? 1 : 0];
        if (i && !cross) {
          const mid = last.clone().lerp(e, 0.5);
          const angle = Math.atan2(e.x - last.x, e.z - last.z);
          const rot = new T.Quaternion().setFromAxisAngle(V(0, 1, 0), angle);
          const length = last.distanceTo(e) + 0.015;
          beam.place(mid, V(0.145, 0.07, length), dark, rot);
          const lit = i % 4 === 1 && length >= 0.44;
          if (lit) pathLights.place(mid, rot, angle);
          // Break the brass inlay at the housing, leaving the lens clear.
          const trim = lit ? (length - 0.394) / 2 : length;
          for (const dir of lit ? [-1, 1] : [0]) {
            const center = V(0, 0.036, dir * (length - trim) * 0.5)
              .applyQuaternion(rot)
              .add(mid);
            beam.place(center, V(0.014, 0.003, trim), 0xa27a49, rot);
          }
        }
        last.copy(e);
      }
      const v = i * 2;
      if (i) triangles.push(v - 2, v - 1, v, v, v - 1, v + 1);
    }
    const strip = new T.BufferGeometry();
    strip.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
    strip.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    strip.setIndex(triangles);
    strip.computeVertexNormals();
    strips.push(strip);
  }
  pathLights.build(scene);
  const deck = new T.Mesh(mergeGeometries(strips), wood);
  deck.receiveShadow = true;
  scene.add(deck);

  const cliffGeom = mergeGeometries([-1, 1].flatMap((s) => [cliffWall(126, s, false), cliffWall(86, s, true)]));
  scene.add(new T.Mesh(cliffGeom, cliff));

  for (const s of [-1, 1]) {
    // A service gallery running along the excavated cliff.
    beam.box(s * 38.8, 5.22, 0, 4, 0.42, 120, black);
    beam.box(s * 36.76, 5.15, 0, 0.15, 0.22, 120, gold);
    beam.box(s * 36.77, 6.52, 0, 0.088, 0.09, 120, gold);
    for (let z = -60; z <= 60; z++) {
      beam.box(s * 36.78, 5.88, z, 0.062, 1.26, 0.056, dark);
      if (z % 2 === 0) rod.rod(V(s * 36.78, 5.45, z), V(s * 36.78, 6.43, z + 1), 0.052, dark);
    }
    for (let z = -56; z <= 56; z += 8) {
      beam.box(s * 37.4, 8.9, z, 0.47, 17.8, 0.48, dark);
      beam.box(s * 37.1, 8.9, z, 0.085, 17.8, 0.71, black);
      beam.box(s * 37.38, 0.61, z, 1.08, 1.42, 0.97, 0x404544);
      rod.rod(V(s * 37.3, 2.1, z), V(s * 37.3, 5, z - 3), 0.28, dark);
      rod.rod(V(s * 37.3, 2.1, z), V(s * 37.3, 5, z + 3), 0.28, dark);
      for (const dz of [-0.61, 0.61]) {
        beam.box(s * 36.45, 4.86, z + dz, 0.67, 0.42, 0.67, black);
        lamps.box(s * 36.11, 4.77, z + dz, 0.062, 0.32, 0.55, 0xffffda);
        glow(s * 35.96, 4.82, z + dz, 2.36);
      }
    }
  }
  // Paired bowstring trusses over the dig, with diagonal webs and a glazed central strip.
  const roof = overhead(night);
  const arc = (a: number, z: number, h: number) =>
    V(37.4 * Math.cos(a), 16.45 + (14 + h) * Math.sin(a) + h * 0.45, z);
  for (let j = 0; j <= 32; j++) {
    const a = (j * Math.PI) / 32;
    for (let z = -60; z < 60; z += 8)
      roof.rod(arc(a, z, 0.65), arc(a, z + 8, 0.65), j % 4 === 0 ? 0.185 : 0.077, dark);
    if (j === 32) break;
    for (let z = -60; z <= 60; z += 8) {
      const next = a + Math.PI / 32;
      for (const h of [-0.54, 0.65]) roof.rod(arc(a, z, h), arc(next, z, h), 0.22, dark);
      roof.rod(arc(a, z, j % 2 ? 0.65 : -0.54), arc(next, z, j % 2 ? -0.54 : 0.65), 0.11, black);
      if (j % 4 === 0) roof.rod(arc(a, z, -0.54), arc(a, z, 0.65), 0.13, gold);
    }
  }
  for (let z = -58; z <= 58; z += 2) {
    if ((z + 60) % 8 === 0) continue;
    for (let j = 0; j < 32; j++)
      roof.rod(arc((j * Math.PI) / 32, z, 0.66), arc(((j + 1) * Math.PI) / 32, z, 0.66), 0.085, dark);
  }
  for (const i of [0, 1, 3, 8]) {
    const s = i === 0 || i === 3 ? -1 : 1,
      z = i < 2 ? 36 : -20;
    const banner = new T.Mesh(new T.PlaneGeometry(4.65, 10.85), poster(i));
    banner.position.set(s * 15.7, 12.6, z);
    banner.rotation.y = -s * 0.44;
    scene.add(banner);
    for (const t of [-1, 1]) {
      const a = V(s * 15.7 + t * 1.91, 17.97, z + t * s * 0.901);
      // Both ends meet a real mounting point on the lower truss.
      const hook = V(a.x, vault(a.x), z);
      roof.rod(a, hook, 0.049, black);
      hardware.box(hook.x, hook.y, hook.z, 0.15, 0.19, 0.17, black);
    }
    roof.rod(V(s * 15.7 - 2.3, 17.97, z - s * 1.081), V(s * 15.7 + 2.3, 17.97, z + s * 1.081), 0.105, black);
  }
  for (const s of [-1, 1]) {
    const z = s * 58.23;
    for (let x = -36; x <= 36; x += 4) {
      if (Math.abs(x) < 8) continue;
      beam.box(x, 7, z, 0.45, 14, 0.46, dark);
      beam.box(x, 7, z - s * 0.28, 0.24, 13, 0.08, gold);
      lamps.box(x, 4, z - s * 0.38, 0.08, 6.5, 0.035, 0xffeaca);
    }
    for (const side of [-1, 1]) beam.box(side * 23, 7.9, z, 30, 0.39, 0.56, dark);
  }
  const masonry = new Kit(
    new T.BoxGeometry(),
    new T.MeshPhongMaterial({
      map: sand.map,
      normalMap: stone.normalMap,
      normalScale: new T.Vector2(0.31, 0.31),
      shininess: 5,
      emissive: 0x150c05,
    }),
    true,
  );
  await portals(scene, beam, rod, lamps, masonry, glow);
  masonry.build(scene);

  const rockGeo = new T.IcosahedronGeometry(1, 1);
  const attr = rockGeo.attributes.position;
  const colors = [];
  for (let i = 0; i < attr.count; i++) {
    const p = V().fromBufferAttribute(attr, i),
      val = 1 + 0.116 * Math.sin(p.x * 5 + p.z * 3) * Math.sin(6 * p.y);
    p.multiplyScalar(val);
    p.y = Math.sign(p.y) * Math.pow(Math.abs(p.y), 0.61);
    attr.setXYZ(i, p.x, p.y, p.z);
    const shade = 0.75 + 0.24 * p.y;
    colors.push(shade, shade, shade);
  }
  rockGeo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  rockGeo.computeVertexNormals();
  const rockShader = stone.onBeforeCompile;
  stone.onBeforeCompile = (s, r) => {
    rockShader.call(stone, s, r);
    s.uniforms.lichen = { value: garden.moss };
    s.fragmentShader =
      'uniform sampler2D lichen;\n' +
      s.fragmentShader.replace(
        '#include <map_fragment>',
        `#include <map_fragment>
      vec3 outward = normalize(vNormal * mat3(viewMatrix));
      vec3 w = pow(abs(outward),vec3(4.));
      w/=dot(w,vec3(1.));
      vec3 m = texture2D(lichen,xyz.zy*.76).rgb*w.x + texture2D(lichen,xyz.xz*.76).rgb*w.y + texture2D(lichen,xyz.xy*.76).rgb*w.z;
      float colonies = .55 + .21*sin(xyz.x*4.6+xyz.z*3.7)+.24*cos(xyz.z*5.8-xyz.y*7.5);
      float damp=(1.-smoothstep(1.4,3.1,xyz.y))*smoothstep(.04,.73,outward.y+.32*colonies);
      float coverage=smoothstep(.31,.95,colonies+.86*(m.g-.22))*damp;
      diffuseColor.rgb=mix(diffuseColor.rgb,m*vec3(.64,.83,.43),.88*coverage);`,
      );
  };
  const rocks = new Kit(rockGeo, stone, true);
  const beds: T.Mesh[][] = [];
  const shadeMat = new T.MeshBasicMaterial({
    color: 0x190f06,
    map: spot,
    transparent: true,
    depthWrite: false,
    opacity: 0.96,
  });
  const shades = new Kit(new T.PlaneGeometry(), shadeMat);
  const shade = (a: T.Vector3, l: number, w: number, angle = 0) => {
    shades.place(
      a,
      V(w, l, 1),
      0xffffff,
      new T.Quaternion().setFromEuler(new T.Euler(-Math.PI / 2, angle, 0, 'YXZ')),
    );
  };
  for (const s of [-1, 1])
    for (let j = 0; j < 225; j++) {
      const x = range(36.5, 40.5) * s,
        z = range(-59, 59),
        r = range(0.3, 2.3);
      rocks.place(
        V(x, r * 0.16, z),
        V(r, r * range(0.28, 1), r * 1.39),
        0xc1ac92,
        new T.Quaternion().setFromAxisAngle(V(0, 1, 0), j),
      );
    }
  // Eroded rock islands break up the sightlines between the galleries.
  for (const [x, z, r, h] of islands) {
    const start = rocks.entries.length;
    shade(V(x, 0.008, z), r * 3.75, r * 3.8);
    for (let layer = 0; layer < 5; layer++) {
      const w = r * (1 - 0.14 * layer);
      const at = V(
        x + Math.sin(layer * 3.7) * 0.125 * r,
        h * (0.075 + layer * 0.198),
        z + 0.14 * r * Math.cos(layer * 1.8),
      );
      rocks.place(
        at,
        V(w, h * range(0.15, 0.21), w * 0.89),
        layer % 2 ? 0x986441 : 0xcca67e,
        new T.Quaternion().setFromAxisAngle(V(0, 1, 0), layer * 0.69),
      );
    }
    for (let i = 0; i < 15; i++) {
      const a = i * 2.4,
        v = V(x + Math.sin(a) * r * 0.91, 0, z + Math.cos(a) * r * 0.91);
      rocks.place(v, V(0.4, range(0.23, 0.76), 0.54), 0xc38e62);
    }
    // Raycast the same individual layers and loose rocks used to draw this outcrop.
    beds.push(
      rocks.entries.slice(start).map(({ m }) => {
        const part = new T.Mesh(rockGeo, stone);
        part.matrixWorld.copy(m);
        return part;
      }),
    );
  }
  const vegetation = garden.plant(scene, beds);
  for (const s of specimens) {
    const [lx, lz] = s.label;
    shade(V(lx, 0.014, lz), 1.68, 2.83);
  }
  // Keep the floor continuous under the animals. Only the cliff margins
  // and the quadrats carry rubble, vegetation and field equipment.
  for (const side of [-1, 1]) {
    for (let k = 0; k < 68; k++) {
      const x = side * range(34.5, 36.7),
        z = range(-55, 55),
        r = range(0.09, 0.46);
      const pos = V(x, 0, z);
      rocks.place(pos, V(r, r * 0.51, r * 0.9), 0xba9770);
    }
  }
  // The dig continues below the mounts. Small quadrats contain partly exposed
  // bones, with measuring poles, field numbers and a few packed sampling cases.
  const fossil = new Kit(new T.SphereGeometry(1, 10, 7), buriedBone, true);
  const flag = new Kit(new T.BoxGeometry(), new T.MeshPhongMaterial(), true);
  const tags = document.createElement('canvas');
  tags.width = 1024;
  tags.height = 128;
  const ink = tags.getContext('2d')!;
  ink.fillStyle = '#ffb938';
  ink.fillRect(0, 0, 1024, 128);
  ink.fillStyle = '#261f17';
  ink.font = 'bold 65px Arial';
  ink.textAlign = 'center';
  for (let j = 0; j < 8; j++) ink.fillText(String(j + 1), 64 + 128 * j, 88);
  const markerGeometry: T.BufferGeometry[] = [];
  function marker(x: number, z: number, n: number, h = 0) {
    const face = new T.PlaneGeometry(0.224, 0.214),
      uv = face.attributes.uv;
    for (let k = 0; k < 4; k++) uv.setX(k, (uv.getX(k) + (n % 8)) / 8);
    face.rotateX(-0.38);
    face.translate(x, h + 0.103, z);
    markerGeometry.push(face);
    hardware.box(x, h + 0.025, z - 0.061, 0.224, 0.021, 0.19, 0xd39022);
  }
  function pole(x: number, z: number, height: number) {
    for (let j = 0; j < height; j++) {
      flag.box(x, j * 0.12 + 0.06, z, 0.052, 0.12, 0.052, j % 2 ? 0xefdebd : 0xc64927);
    }
    flag.box(x, height * 0.12 + 0.04, z, 0.083, 0.075, 0.083, 0x262d26);
    flag.box(x + 0.146, height * 0.12 - 0.11, z, 0.28, 0.165, 0.014, 0xf4702c);
    hardware.box(x, 0.014, z, 0.135, 0.12, 0.135, dark);
  }
  // Two-metre ranging rods beside the sauropods, in ten-centimetre bands.
  // The printed side faces the approach to each exhibit.
  const ticks = document.createElement('canvas');
  ticks.width = 128;
  ticks.height = 2048;
  const ctx = ticks.getContext('2d')!;
  ctx.fillStyle = '#f3ead4';
  ctx.fillRect(0, 0, 128, 2048);
  for (let i = 0; i < 200; i++) {
    const y = i * 10.24;
    ctx.fillStyle = i % 20 < 10 ? '#aa3118' : '#242b2a';
    ctx.fillRect(0, y, i % 10 === 0 ? 54 : i % 5 === 0 ? 37 : 19, 4);
    if (i % 10 === 0) {
      ctx.font = 'bold 39px Arial';
      ctx.fillText(String(200 - i), 55, y + 37);
    }
  }
  const rulerMap = new T.CanvasTexture(ticks);
  rulerMap.colorSpace = T.SRGBColorSpace;
  rulerMap.anisotropy = 8;
  const graduations = new T.MeshPhongMaterial({ map: rulerMap });
  for (const [x, z] of measures) {
    hardware.box(x, 0.042, z, 0.27, 0.084, 0.27, dark);
    for (let j = 0; j < 20; j++) flag.box(x, j * 0.1 + 0.05, z, 0.096, 0.1, 0.098, j % 2 ? 0xc94928 : 0xffefd2);
    const staff = new T.Mesh(new T.PlaneGeometry(0.125, 2), graduations);
    staff.position.set(x + 0.064, 1, z + 0.051);
    scene.add(staff);
    hardware.box(x + 0.045, 2.015, z, 0.21, 0.03, 0.12, black);
    shade(V(x, 0.013, z), 0.68, 0.76);
  }
  const put = gear.place;
  function chest(x: number, z: number, width: number, yaw = 0, flat = false) {
    shade(V(x, 0.005, z), width * (flat ? 1.78 : 1.03), width * 1.76, yaw);
    return put(flat ? 'flat' : 'crate', x, -0.005, z, yaw, width / (flat ? 1.216 : 2.005));
  }
  let gridIndex = 0;
  function grid(x: number, z: number) {
    for (let j = -2; j <= 2; j++) {
      for (const k of [-1, 1]) {
        hardware.box(x + 1.6 * k, 0.019, z + j * 0.76, 0.05, 0.25, 0.05, 0x713f21);
        hardware.box(x + j * 0.8, 0.019, z + k * 1.52, 0.05, 0.25, 0.05, 0x713f21);
      }
      rod.rod(V(x + j * 0.8, 0.083, z - 1.52), V(x + j * 0.8, 0.083, z + 1.52), 0.01, 0xffd999);
      rod.rod(V(x - 1.6, 0.083, z + j * 0.76), V(x + 1.6, 0.083, z + j * 0.76), 0.01, 0xffd999);
    }
    for (let j = 0; j < 8; j++) {
      const theta = range(-1.1, 1.1),
        length = range(0.43, 1.12);
      const mid = V(x + range(-1.17, 1.17), -0.047, z + range(-1.12, 1.12));
      const direction = V(Math.sin(theta), 0, Math.cos(theta));
      const q = new T.Quaternion().setFromAxisAngle(V(0, 1, 0), theta);
      fossil.place(mid, V(0.09, 0.089, 0.56 * length), 0xbd9860, q);
      for (const side of [-1, 1])
        fossil.place(
          mid.clone().addScaledVector(direction, side * length * 0.42),
          V(0.13, 0.105, 0.128),
          0xb69055,
          q,
        );
    }
    pole(x - 1.6, z - 1.52, 14);
    marker(x + 0.46, z + 1.21, 4);
    marker(x - 1.19, z - 0.09, 2);
    for (const d of [-1, 1]) hardware.box(x + 1.58 * d, 0.015, z, 0.08, 0.12, 3.15, 0x90552e);
    const u = x + 1.05,
      v = z - 1.1;
    const h = chest(u, v, 0.91, 0.055);
    if (gridIndex % 3 === 0) {
      put('hammer', u - 0.158, h, v + 0.02, -0.32);
      put('calipers', u + 0.23, h, v + 0.046, 1.22);
      put('brush', u - 0.088, h, v - 0.132, 0.12, 1.3);
    } else if (gridIndex % 3 === 1) {
      put('mallet', u - 0.13, h, v + 0.045, 0.18);
      put('square', u + 0.22, h, v - 0.03, -1.56);
    } else {
      put('drill', u - 0.21, h, v - 0.057, -0.29);
      put('pliers', u + 0.17, h, v + 0.07, 0.7);
    }
    put(gridIndex % 2 ? 'pail' : 'case', x - 1.57, 0, z + 0.87, -0.45, 1.2);
    gridIndex++;
  }
  for (const side of [-1, 1]) {
    for (const z of [51, 24, 0, -24, -46]) grid(side * 33.45, z);
    for (const z of [52.45, 19.75, -21.45]) {
      const x = side * (z > 42 ? 3.55 : 32.7);
      pole(x, z, 12);
      const top = chest(x + side * 0.74, z + 0.13, 1.06, 0.11 * side);
      put('gloves', x + side * 0.49, top, z + 0.12, 0.36, 1.1);
      put('helmet', x + side * 1.015, top, z + 0.12, -0.49 * side, 1.07);
      put('case', x + side * 1.58, 0, z + 0.32, 0.51, 1.43);
    }
    for (let k = 0; k < 22; k++) {
      const x = side * range(2.99, 3.88),
        z = range(41.4, 48.4);
      rocks.place(V(x, 0.01, z), V(0.097, 0.064, 0.123), 0xdbae84);
    }
  }
  grid(24.25, -13.5);
  grid(-9.31, 15.63);
  grid(-21.3, -26.8);
  grid(16.2, -38.53);
  grid(13.38, 31.53);
  grid(-15.72, 43.8);
  // A pair of open workstations within reach of the entrance.
  const right = chest(3.59, 49.75, 1.15, -0.095);
  put('helmet', 3.91, right, 49.78, -0.74, 1.14);
  put('hammer', 3.405, right, 49.83, 0.28, 1.18);
  put('brush', 3.495, right, 49.59, -0.08, 1.56);
  put('palette', 3.22, right, 49.57, -0.24, 1.29);
  put('pail', 3.22, 0, 50.32, -0.78, 1.26);
  marker(3.03, 49.48, 1);
  const left = chest(-3.635, 49.52, 1.16, 0.145);
  put('case', -3.88, left, 49.53, 1.68, 1.48);
  put('drill', -3.35, left, 49.412, -0.6, 1.29);
  put('pliers', -3.31, left, 49.63, 0.26, 1.34);
  const low = chest(-3.35, 50.175, 0.646, -0.14, true);
  put('gloves', -3.48, low, 50.14, -0.55);
  marker(-3.19, 50.3, 0, low);
  marker(-3, 47.85, 2);
  marker(3, 47.44, 5);
  for (const [x, z] of tripods) {
    put('flood', x, 0, z, x > 0 ? -0.91 : 1.1, 1.38);
    shade(V(x, 0.005, z), 1.38, 1.36);
  }
  gear.finish();
  const tagsMesh = new T.Mesh(
    mergeGeometries(markerGeometry),
    new T.MeshLambertMaterial({ map: texture(tags), side: T.DoubleSide }),
  );
  scene.add(tagsMesh);
  flag.build(scene);
  fossil.build(scene);
  const points = new T.BufferGeometry().setFromPoints(
    Array.from({ length: 1950 }, () => V(range(-39, 39), range(1.22, 23), range(-59, 59))),
  );
  // High, angled pools cross the deck and the routes through the excavations.
  // Keep the moon as the only shadow caster.
  const lenses = new Kit(new T.CylinderGeometry(0.5, 0.5, 1, 24), lampMat);
  const spots = [
    [-8, 22, 39, -6, 0, 33.25, 7.1, 0xffd59d, 5.7],
    [7, 21, 51, 8, 0, 41, 6.8, 0xffc278, 5.6],
    [11, 24, 6, 5, 0, -2, 8.8, 0xffd29a, 5.9],
    [4.35, 22, 11.8, 0.93, 12.65, 4.3, 3.75, 0xffdfaa, 3.5],
    [-3, 19, 39, -7.4, 0, 44, 6.1, 0xadd9ff, 4.6],
    [-9, 22, -4, -15, 0, 3, 6.8, 0xa8dbff, 4.8],
    [3, 23, -45, 7.8, 0, -40.4, 11.7, 0xffce89, 6.3],
    [-17, 21, -25, -12, 0, -18, 8.6, 0xffd395, 6.3],
    [20, 20, 20, 25, 0, 27, 6.9, 0x98dcff, 6.2],
  ].map(([x, y, z, tx, ty, tz, r, color, value]) => {
    const light = new T.SpotLight(color, 0, 55, 0, 0.63, 2);
    light.position.set(x, y, z);
    light.target.position.set(tx, ty, tz);
    const len = light.position.distanceTo(light.target.position);
    light.angle = Math.atan(r / len);
    light.userData.output = value * len * len;
    // Suspend the barrel from a roof rib and aim its lens down the light axis.
    const origin = light.position;
    const aim = light.target.position.clone().sub(origin).normalize();
    const ring = (distance: number) => origin.clone().addScaledVector(aim, distance);
    const rib = 8 * Math.round((z + 60) / 8) - 60;
    roof.rod(V(x, vault(x), rib), origin, 0.067, black);
    rod.rod(ring(-0.53), ring(0.37), 0.54, black);
    rod.rod(ring(0.3), ring(0.45), 0.617, gold);
    lenses.rod(ring(0.45), ring(0.476), 0.48, color);
    scene.add(light, light.target);
    // A soft cone of suspended dust is most visible near the light source.
    const haze = new T.Mesh(
      new T.ConeGeometry(r, len, 40, 1, true),
      new T.ShaderMaterial({
        uniforms: { night, tint: { value: light.color } },
        vertexShader: `
        varying vec3 eye, norm;
        varying float height;
        void main(){
          vec4 p=modelViewMatrix*vec4(position,1.);
          eye=-p.xyz;
          norm=normalMatrix*normal;
          height=uv.y;
          gl_Position=projectionMatrix*p;
        }`,
        fragmentShader: `
        uniform float night;
        uniform vec3 tint;
        varying vec3 eye, norm;
        varying float height;
        void main(){
          float facing=abs(dot(normalize(eye),normalize(norm)));
          float haze=smoothstep(.0,.68,facing)*smoothstep(.0,.29,height);
          float strength=.043+.245*pow(height,6.);
          gl_FragColor=vec4(tint,haze*strength*night*night);
          #include <colorspace_fragment>
        }`,
        blending: T.AdditiveBlending,
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
        forceSinglePass: true,
      }),
    );
    haze.position.copy(ring(0.5 * len));
    haze.quaternion.setFromUnitVectors(V(0, -1, 0), aim);
    scene.add(haze);
    return light;
  });
  roof.build(scene);
  for (const g of [rod, beam, lamps, lenses, hardware, rocks, shades]) g.build(scene);
  const dust = new T.Points(
    points,
    new T.PointsMaterial({
      map: spot,
      transparent: true,
      color: 0xffdd9c,
      opacity: 0.64,
      size: 0.11,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  );
  scene.add(dust);
  const color = (a: number, b: number) => [new T.Color(a), new T.Color(b)];
  const mist = color(0xb9c1c8, 0x0c1c31),
    key = color(0xffe0ac, 0x86baff),
    ambient = color(0xe6f3ff, 0x618fdf),
    floorColor = color(0xe1ab7c, 0x684538);
  return {
    key: sun,
    setCompact(compact: boolean) {
      resizeShadow(sun.shadow, compact ? 1024 : 2048);
    },
    update(t: number, n: number, camera: T.Camera) {
      vegetation(camera);
      night.value = n;
      skyMesh.position.copy(camera.position);
      fog.color.lerpColors(mist[0], mist[1], n);
      fog.density = 0.0118 + 0.0018 * n;
      sun.color.lerpColors(key[0], key[1], n);
      sun.intensity = 2.55 - 1.91 * n;
      skyLight.color.lerpColors(ambient[0], ambient[1], n);
      skyLight.groundColor.lerpColors(floorColor[0], floorColor[1], n);
      skyLight.intensity = 1.28 - 0.96 * n;
      back.intensity = 1.62 - 1.1 * n;
      back.color.setHex(0xffebc7).lerp(key[1], n);
      lampMat.color.setRGB(1 - 0.19 * n, 1 - 0.35 * n, 1 - 0.51 * n);
      for (const light of spots) light.intensity = light.userData.output * n * n;
      flareMat.opacity = 0.34 + 0.52 * n;
      dust.position.set(Math.sin(t * 0.12), 0.4 * Math.sin(t * 0.45), 0.72 * Math.cos(t * 0.19));
    },
  };
}
