// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// The kitchen around the counter at half past two in the morning: one lamp left on, snow at the window.
import * as T from 'three';
import {Kit, box, finish, lathe, matrix, tube} from './kit';
import {HALF_X, HALF_Z, dice} from './layout';
import {noiseGlsl, patch} from './glsl';

export const lampAt = new T.Vector3(6, 92, 12);
const TAU = Math.PI * 2;

/** What shiny things see. Painted as a small room, so reflections match the place. */
export function surroundings(renderer: T.WebGLRenderer) {
  const scene = new T.Scene(), add = (g: T.BufferGeometry, color: number, power: number, x: number, y: number, z: number, ry = 0, rx = 0) => {
    const m = new T.Mesh(g, new T.MeshBasicMaterial({color: new T.Color(color).multiplyScalar(power), side: T.DoubleSide}));
    m.position.set(x, y, z); m.rotation.set(rx, ry, 0); scene.add(m);
  };
  add(new T.BoxGeometry(60, 34, 44), 0x2e2219, .34, 0, 6, 8);
  add(new T.PlaneGeometry(60, 12), 0x33463c, .75, 0, 4, -9);           // tiles, lamplit
  add(new T.PlaneGeometry(56, 40), 0x8a5a30, .62, 0, -3, 8, 0, -Math.PI / 2); // the oak below
  add(new T.CircleGeometry(3.1, 32), 0xffc98a, 30, .5, 15, 2, 0, Math.PI / 2);
  add(new T.PlaneGeometry(14, 16), 0x86a4d0, .5, 26, 8, 0, -Math.PI / 2);
  add(new T.PlaneGeometry(30, 1.3), 0xffbf80, 5, -4, 9.5, -8.6);        // light under the shelf
  add(new T.PlaneGeometry(7, 13), 0xffb066, 1.2, -9, 3, 29);
  for (let i = 0; i < 15; i++) add(new T.SphereGeometry(.34, 8, 6), 0xffb766, 16, -18 + i * 2.7, 12 + Math.sin(i * 1.3), 27);
  const maker = new T.PMREMGenerator(renderer), map = maker.fromScene(scene, .025, .1, 100).texture;
  maker.dispose();
  scene.traverse(o => { if (o instanceof T.Mesh) { o.geometry.dispose(); (o.material as T.Material).dispose(); } });
  return map;
}

export interface Room { group: T.Group; lamp: T.SpotLight; snow: (time: number) => void }

export function buildRoom(shadowSize: number): Room {
  const group = new T.Group(), kit = new Kit(), random = dice(19), free = -Infinity;
  const paint = finish(new T.MeshStandardMaterial({vertexColors: true, roughness: .9}), {scale: .06, cloud: .1});
  const lacquer = finish(new T.MeshStandardMaterial({vertexColors: true, roughness: .42}), {scale: .1, cloud: .08});
  const metal = finish(new T.MeshStandardMaterial({vertexColors: true, metalness: 1, roughness: .3}), {scale: .4, cloud: .1, rough: .12});
  const pot = finish(new T.MeshPhysicalMaterial({vertexColors: true, roughness: .4, clearcoat: .5}), {scale: .3, cloud: .1});

  // The counter's front edge, its cupboards, the floor and the far side of the room.
  kit.add(lacquer, box(HALF_X * 2, 4, 1.6, .7, 3), {y: -2.02, z: HALF_Z + .62}, 0xb07a45, free);
  kit.add(paint, new T.PlaneGeometry(HALF_X * 2, 84), {y: -46, z: HALF_Z - 3}, 0x32483f, free);
  kit.add(paint, new T.PlaneGeometry(900, 700).rotateX(-Math.PI / 2), {y: -88, z: 330}, 0x3a2416, free);
  kit.add(paint, new T.PlaneGeometry(900, 360), {y: 80, z: 420, ry: Math.PI}, 0x4b3b30, free);
  kit.add(paint, new T.PlaneGeometry(520, 260), {x: -HALF_X - 6, y: 40, z: 200, ry: Math.PI / 2}, 0x50443a, free);
  // Tall cupboard at the dark end.
  kit.add(paint, box(12, 250, 100, 1), {x: -HALF_X - 8, y: 36, z: -4}, 0x2f443c, free);
  for (const y of [6, 66]) kit.add(paint, box(1, 52, 84, .8), {x: -HALF_X - 2.2, y: y + 28, z: -4}, 0x3a5349, free);
  kit.add(metal, tube([[-HALF_X - .2, 30, 26], [-HALF_X + 1.6, 31, 26], [-HALF_X + 1.6, 45, 26], [-HALF_X - .2, 46, 26]], .5, 20, 8), {}, 0xd0a45c, free);

  // A rail with pans, and a shelf above it.
  kit.add(metal, new T.CylinderGeometry(.55, .55, 176, 12).rotateZ(Math.PI / 2), {x: -22, y: 40, z: -HALF_Z + 4}, 0xc89a55, free);
  for (const x of [-104, -50, 0, 60]) kit.add(metal, new T.CylinderGeometry(.4, .4, 4, 8).rotateX(Math.PI / 2), {x, y: 40, z: -HALF_Z + 2}, 0xc89a55, free);
  const hook = (x: number) => kit.add(metal, tube([[x, 41, -HALF_Z + 4], [x, 41.4, -HALF_Z + 4.8], [x, 38.6, -HALF_Z + 5], [x, 37.6, -HALF_Z + 4.6]], .18, 14, 6), {}, 0xe2ddd2, free);
  for (const [x, r, c] of [[-96, 9, 0xb8683a], [-73, 7, 0xb8683a], [-54, 5.6, 0xc27a48]] as const) {
    hook(x);
    kit.add(metal, new T.CylinderGeometry(.55, .42, r * 1.5, 8), {x, y: 37 - r * .75, z: -HALF_Z + 4.4}, 0x3a332c, free);
    kit.add(metal, lathe([[0, 0], [r * .9, 0], [r, .8], [r, 4.4], [r * .96, 4.4], [r * .94, 1], [0, .7]], 48), matrix({x, y: 37 - r * 2.5, z: -HALF_Z + 6.2, rx: Math.PI / 2}).multiply(matrix({y: -3})), c, free);
  }
  for (const x of [-36, -28, -20, -12]) {
    hook(x);
    kit.add(metal, new T.CylinderGeometry(.28, .22, 17, 8), {x, y: 29, z: -HALF_Z + 4.6}, 0xdcd8ce, free);
    if (x === -36) kit.add(metal, new T.SphereGeometry(3, 24, 12, 0, TAU, 0, 1.7), {x, y: 20, z: -HALF_Z + 5.4, rx: Math.PI / 2}, 0xdcd8ce, free);
    else kit.add(metal, box(4.4 - (x + 28) * .07, 7, .3, .14), {x, y: 18, z: -HALF_Z + 5}, 0xdcd8ce, free);
  }
  kit.add(lacquer, box(196, 2.4, 17, .5), {x: -8, y: 58, z: -HALF_Z + 8.6}, 0x9a6538, free);
  for (let i = 0; i < 17; i++) {
    const x = -98 + i * 11.2 + random() * 3, h = 7 + 9 * random(), r = 3 + 1.9 * random();
    kit.add(pot, lathe([[0, 0], [r, 0], [r * 1.04, h * .2], [r, h * .85], [r * .75, h], [r * .7, h]], 32), {x, y: 59.2, z: -HALF_Z + 8}, [0xe6d8ba, 0x2e6472, 0xa8432e, 0xcaa05a, 0x6c7f5b][i % 5]!, free);
  }
  kit.build(group, false);
  group.add(tiles(), windowView(kit, group), fairyLights(random));

  // The lamp, with its shade and glowing bulb.
  const shade = new Kit(), enamel = new T.MeshStandardMaterial({vertexColors: true, roughness: .35, side: T.DoubleSide});
  shade.add(enamel, lathe([[2, 15], [3.4, 14], [6, 10], [15.5, 2], [16, 0], [15.6, 0], [5.6, 9.6]], 64), {}, 0x28483f, free);
  shade.add(metal, new T.CylinderGeometry(.3, .3, 60, 8), {y: 44}, 0x1c1a18, free);
  shade.add(new T.MeshStandardMaterial({color: 0, emissive: 0xffc57f, emissiveIntensity: 26}), new T.SphereGeometry(3.4, 24, 16), {y: 3.8}, 0xffffff, free);
  const pendant = new T.Group();
  shade.build(pendant, false);
  pendant.position.copy(lampAt).setY(lampAt.y + 1);
  group.add(pendant);

  const lamp = new T.SpotLight(0xffcb98, 4700, 0, 1.42, .55, 1.62);
  lamp.position.copy(lampAt);
  lamp.target.position.set(lampAt.x, 0, lampAt.z);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(shadowSize, shadowSize);
  lamp.shadow.bias = -.00012;
  lamp.shadow.normalBias = .02;
  lamp.shadow.radius = 2.6;
  group.add(lamp, lamp.target);
  const moon = new T.DirectionalLight(0x9db8e6, .15);
  moon.position.set(120, 62, -26);
  group.add(moon);
  // A small lamp under the shelf keeps the dark end from being empty.
  const nook = new T.PointLight(0xffb070, 1500, 130, 1.7);
  nook.position.set(-116, 34, -30);
  group.add(nook);
  return {group, lamp, snow: time => { drift.value = time; }};
}
const drift = {value: 0};

/** Hand-made glazed tiles: no two lie quite level, so each catches the lamp in its own way. */
function tiles() {
  const g = new T.PlaneGeometry(HALF_X * 2 + 8, 150).translate(0, 74.5, -HALF_Z);
  const m = new T.MeshPhysicalMaterial({color: 0xffffff, roughness: .3, clearcoat: .5, clearcoatRoughness: .1});
  patch(m, 'tiles', {}, [['common', 'varying vec3 vSpot;'], ['begin_vertex', 'vSpot=transformed;']], [
    ['common', noiseGlsl + 'varying vec3 vSpot;'],
    ['color_fragment', /* glsl */`
      vec2 p=vSpot.xy/vec2(9.6,9.6);vec2 id=floor(p),f=fract(p);
      float r=hash21(id),r2=hash21(id+37.);
      vec2 edge=min(f,1.-f)*9.6+.12*(noise2(vSpot.xy*1.3)-.5);float rim=min(edge.x,edge.y);
      float tile=smoothstep(.10,.24,rim),shoulder=smoothstep(.2,1.3,rim);
      vec3 glaze=mix(vec3(.105,.20,.165),vec3(.20,.335,.265),r);
      glaze=mix(glaze,vec3(.33,.42,.33),.35*step(.86,r2));
      glaze*=.80+.34*noise2(vSpot.xy*.9+r*40.)+.1*noise2(vSpot.xy*5.);
      glaze*=mix(.62,1.,shoulder);
      vec3 wall=vec3(.42,.36,.28)*(.92+.16*noise2(vSpot.xy*.2));
      float high=step(57.6,vSpot.y);
      diffuseColor.rgb=mix(mix(vec3(.17,.155,.125),glaze,tile),wall,high);
      // The corner where it meets the counter is dim.
      diffuseColor.rgb*=mix(.42,1.,smoothstep(0.,9.,vSpot.y));`],
    ['roughnessmap_fragment', 'roughnessFactor=mix(mix(.9,.16+.2*r2,tile),.95,high);'],
    ['normal_fragment_maps', /* glsl */`
      vec2 tilt=(vec2(r,r2)-.5)*.10+(vec2(noise2(vSpot.xy*.55+r*9.),noise2(vSpot.xy*.55+50.+r*9.))-.5)*.20;
      vec2 slope=(1.-smoothstep(.2,1.1,edge))*sign(f-.5)*.55;
      normal=normalize(normal+vec3((tilt+slope)*(1.-high),0.));`],
    ['clearcoat_normal_fragment_maps', 'clearcoatNormal=normal;'],
    ['lights_physical_fragment', 'material.clearcoat*=tile*(1.-high);'],
  ]);
  return new T.Mesh(g, m);
}

/** The window over the end of the counter, with falling snow, a moon and a sleeping town. */
function windowView(kit: Kit, group: T.Group) {
  const x = HALF_X + 14, view = new T.Mesh(new T.PlaneGeometry(330, 210).rotateY(-Math.PI / 2).translate(HALF_X + 60, 62, 30), new T.ShaderMaterial({
    uniforms: {time: drift},
    vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: noiseGlsl + /* glsl */`varying vec2 v;uniform float time;
      float flakes(vec2 p,float size,float speed,float seed){
        p=p/size+vec2(sin(time*.35+p.y*.03+seed)*.5,time*speed/size);vec2 i=floor(p),f=fract(p);float r=hash21(i+seed);
        vec2 c=vec2(.25+.5*r,.25+.5*hash21(i+seed+9.));return smoothstep(.13,.03,length(f-c))*step(.45,r);}
      void main(){
        vec2 p=(v-.5)*vec2(330.,210.);
        vec3 c=mix(vec3(.030,.055,.105),vec3(.010,.021,.052),smoothstep(-40.,80.,p.y));
        // The moon stands behind thin cloud.
        vec2 m=p-vec2(-30.,-4.);float d=length(m);
        float cloud=noise2(p*.028+vec2(time*.01,0.))*.6+noise2(p*.07)*.4;
        c+=vec3(.20,.27,.36)*exp(-d*.055)*(.5+cloud)+vec3(3.4,3.5,3.3)*(1.-smoothstep(8.6,9.3,d))*(.62+.5*noise2(m*.32));
        // Roofs under snow, with a few people still up.
        float town=-1.;
        for(int k=0;k<3;k++){float s=float(k),w=26.-s*6.;float q=p.x+s*13.;float id=floor(q/w),f=fract(q/w)-.5;
          float h=-47.+s*6.+hash21(vec2(id,s))*15.;float roof=h+(.5-abs(f))*w*.6;float base=hash21(vec2(id,s+4.));
          if(p.y<roof){vec3 wall=vec3(.012,.018,.032)*(1.+.7*(2.-s));vec2 g=vec2(f*w,p.y-h);
            if(p.y>roof-2.6)wall=vec3(.10,.14,.21)*(1.+.4*s);
            vec2 cell=floor(vec2(g.x/5.,g.y/7.)),u=fract(vec2(g.x/5.,g.y/7.))-.5;
            if(p.y<h-1.&&abs(u.x)<.25&&abs(u.y)<.28&&hash21(cell+id*3.+s*17.)>.86)wall=vec3(2.3,1.12,.34)*(.35+1.1*hash21(cell+id*7.));
            c=wall;}
        }
        c+=vec3(.42,.52,.70)*(flakes(p,9.,3.,1.)+.8*flakes(p,6.,2.4,21.)+.6*flakes(p,3.6,1.6,43.));
        gl_FragColor=vec4(c,1.);}`,
  }));
  void kit; void town;
  const frame = new Kit(), wood = finish(new T.MeshStandardMaterial({vertexColors: true, roughness: .5}), {scale: .12, cloud: .06}), white = 0xc9bda6, free = -Infinity;
  const wall = finish(new T.MeshStandardMaterial({vertexColors: true, roughness: .92}), {scale: .06, cloud: .08});
  // Window: from the sill at 9 up to 118, between z -34 and 70.
  frame.add(wall, new T.BoxGeometry(10, 300, 60), {x: x + 2, y: 40, z: -64}, 0x6d6151, free);
  frame.add(wall, new T.BoxGeometry(10, 300, 260), {x: x + 2, y: 40, z: 200}, 0x6d6151, free);
  frame.add(wall, new T.BoxGeometry(10, 110, 106), {x: x + 2, y: 173, z: 18}, 0x6d6151, free);
  frame.add(wall, new T.BoxGeometry(10, 110, 106), {x: x + 2, y: -51.5, z: 18}, 0x6d6151, free);
  frame.add(wood, box(17, 2.2, 110, .6), {x: x - 5, y: 3.4, z: 18}, white, free);
  for (const z of [-32.5, 18, 68.5]) frame.add(wood, box(4, 116, z === 18 ? 3.4 : 5, .6), {x, y: 60, z}, white, free);
  for (const y of [6, 62, 116]) frame.add(wood, box(3.4, y === 62 ? 2.6 : 4.4, 104, .5), {x, y, z: 18}, white, free);
  for (const z of [-7, 43]) frame.add(wood, box(2.2, 114, 1.5, .3), {x, y: 60, z}, white, free);
  // Snow has settled in the corners outside.
  const snow = finish(new T.MeshStandardMaterial({vertexColors: true, roughness: 1, emissive: 0x24344c, emissiveIntensity: .5}), {scale: 1, bump: .1, cloud: .04});
  frame.add(snow, new T.SphereGeometry(1, 40, 12, 0, TAU, 0, Math.PI / 2), {x: x + 4, y: 7.0, z: 18, s: [3, 3.0, 52]}, 0xcddcf0, free);
  // The counter ends in a tiled ledge before the sill.
  frame.add(wood, box(16, 3, HALF_Z * 2 + 2, .5), {x: HALF_X + 7, y: -1.6, z: 0}, 0xa8763f, free);
  frame.build(group, false);
  return view;
}
const town = 0;

/** Little lamps strung through the dark room. Out of focus they become discs of light. */
function fairyLights(random: () => number) {
  const count = 210, mesh = new T.InstancedMesh(new T.IcosahedronGeometry(1, 1), new T.MeshBasicMaterial({color: 0xffffff}), count), m = new T.Matrix4(), c = new T.Color();
  for (let i = 0; i < count; i++) {
    let x: number, y: number, z: number, s = 1.1;
    if (i < 78) {
      // Along the ceiling beam, sagging between its hooks.
      const t = i / 77, bay = (t * 5) % 1;
      x = -260 + 560 * t; y = 118 - 22 * 4 * bay * (1 - bay); z = 395 - 60 * t;
      c.setRGB(1, .62, .27).multiplyScalar(9 + 7 * random());
    } else {
      // Round the fir in the corner.
      const t = (i - 78) / (count - 79), a = t * 58, r = 46 * (1 - t) + 2;
      x = 150 + Math.cos(a) * r; y = -62 + 150 * t; z = 300 + Math.sin(a) * r; s = 1.0;
      const pick = random();
      if (pick < .62) c.setRGB(1, .60, .24); else if (pick < .75) c.setRGB(1, .16, .08); else if (pick < .88) c.setRGB(.15, .85, .32); else c.setRGB(.22, .45, 1);
      c.multiplyScalar(7 + 6 * random());
    }
    mesh.setMatrixAt(i, m.makeScale(s, s, s).setPosition(x, y, z));
    mesh.setColorAt(i, c);
  }
  mesh.frustumCulled = false;
  const both = new T.Group();
  const fir = new T.Mesh(new T.ConeGeometry(44, 156, 20, 1), new T.MeshStandardMaterial({color: 0x0d1f16, roughness: 1}));
  fir.position.set(150, 14, 300);
  both.add(mesh, fir);
  return both;
}
