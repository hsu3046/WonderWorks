// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Draws what `furniture.ts` puts in the ward. The things carry their paint, the shade in their
// corners and what they are made of in their vertices. Age is added here: yellowed plastic, dust on
// top, rust, stains in the cloth and dirt near the floor, different on every piece.
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import wardUrl from './fittings/ward.glb?url';
import shadeUrl from './fittings/shade.webp?url';
import { models, pieces, shapes, type Model, type Piece } from './furniture.ts';
import type { Sight } from './pose';

/** The full shape is drawn up to this far away, and the plain one from a little farther on. */
const CLOSE = 7,
  FAR = 7.8;
/** How far a shot tilts something, in radians, and whether it hangs from the ceiling. */
const loose: Partial<Record<string, number>> = { pole: 0.075, monitor: 0.03, chair: 0.03, table: 0.018, trolley: 0.014, shock: 0.05, curtain: 0.05, arm: 0.02 };
const HUNG = 2.8;

type Kit = { shapes: Record<Model, { near: T.BufferGeometry; far: T.BufferGeometry }>; shade: T.Texture };

export async function loadFittings(): Promise<Kit> {
  const [{ scene }, shade] = await Promise.all([
    new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(wardUrl),
    new T.TextureLoader().loadAsync(shadeUrl),
  ]).catch((cause: unknown) => {
    throw new Error('The furniture of the ward could not be loaded. Please try again.', { cause });
  });
  scene.updateMatrixWorld(true);
  const shape = (name: string) => {
    const mesh = scene.getObjectByName(name);
    if (!(mesh instanceof T.Mesh)) throw Error('Missing thing: ' + name);
    const source = mesh.geometry as T.BufferGeometry,
      at = source.getAttribute('position'),
      real = new Float32Array(at.count * 3),
      out = new T.BufferGeometry();
    for (let i = 0; i < at.count; i++) for (let c = 0; c < 3; c++) real[i * 3 + c] = at.getComponent(i, c) * mesh.scale.x;
    out.setAttribute('position', new T.BufferAttribute(real, 3));
    // Copied out of the interleaved file, four bytes at a time.
    const bytes = (from: string, to: string, signed: boolean) => {
      const a = source.getAttribute(from),
        array = signed ? new Int8Array(at.count * 4) : new Uint8Array(at.count * 4),
        into = new T.BufferAttribute(array, 4, true);
      for (let i = 0; i < at.count; i++) for (let c = 0; c < a.itemSize; c++) into.setComponent(i, c, a.getComponent(i, c));
      out.setAttribute(to, into);
    };
    bytes('normal', 'normal', true);
    bytes('_coat', 'coat', false);
    bytes('_stuff', 'stuff', false);
    out.setIndex(source.getIndex());
    return out;
  };
  return {
    shapes: Object.fromEntries(models.map((name) => [name, { near: shape(name + '-near'), far: shape(name + '-far') }])) as Kit['shapes'],
    shade,
  };
}

/** The look of everything. `cloud` holds four patterns that repeat without a seam. */
function aged(cloud: T.Texture): T.MeshStandardMaterial {
  const material = new T.MeshStandardMaterial({ side: T.DoubleSide });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.cloud = { value: cloud };
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute vec4 coat, stuff;
        varying vec4 paint, made;
        varying vec3 local, facing, spot;
        varying float upwards;`,
      )
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        paint = coat; made = stuff; facing = objectNormal;
        // Every piece has its own place in the patterns.
        local = position + batchingMatrix[3].xyz * vec3(1.37, 0., 2.11);
        spot = (modelMatrix * batchingMatrix * vec4(transformed, 1.)).xyz;
        upwards = (mat3(batchingMatrix) * objectNormal).y;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform sampler2D cloud;
        varying vec4 paint, made;
        varying vec3 local, facing, spot;
        varying float upwards;
        vec4 patches(float size, vec3 part) {
          return texture2D(cloud, local.zy * size) * part.x + texture2D(cloud, local.xz * size) * part.y + texture2D(cloud, local.xy * size) * part.z;
        }`,
      )
      .replace(
        '#include <map_fragment>',
        `vec3 part = pow(abs(normalize(facing)), vec3(4.)); part /= part.x + part.y + part.z;
        vec4 wide = patches(.53, part), small = patches(2.7, part);
        float open = paint.a, soft = made.z, steel = made.w, rough = made.x, shine = made.y;
        float foot = 1. - smoothstep(.02, .62, spot.y + (wide.r - .5) * .45);
        vec3 tint = paint.rgb * paint.rgb;
        // Old plastic and enamel turn yellow, and all of it has lost its shine.
        tint *= mix(vec3(.86, .85, .81), vec3(.72, .62, .43), smoothstep(.2, .95, wide.b * .7 + small.r * .3));
        // Cloth keeps the edge of everything that ever dried in it.
        float tide = wide.a * .66 + small.r * .34, spill = soft * smoothstep(.56, .575, tide);
        tint *= mix(vec3(1.), vec3(.62, .45, .3), spill * .8) * (1. - .45 * spill * (1. - smoothstep(.58, .65, tide)));
        // Dirt stays where nobody wipes, runs down and splashes up from the floor.
        float grime = clamp((1. - open) * .85 + foot * .62 + smoothstep(.52, .86, wide.g * .6 + small.g * .4) * .62, 0., 1.);
        tint = mix(tint, vec3(.045, .036, .026) * (.6 + .8 * small.b), grime * .8);
        // Rust comes through the paint on steel, first at the foot and in the corners.
        float harm = wide.r * .5 + small.b * .4 + foot * .2 + (1. - open) * .16, rust = steel * smoothstep(.69, .73, harm);
        tint = mix(tint, mix(vec3(.12, .042, .016), vec3(.2, .085, .032), small.g), rust * .92);
        // Dust and plaster have come down on what faces the ceiling.
        float dust = smoothstep(.45, .95, upwards * (gl_FrontFacing ? 1. : -1.)) * smoothstep(.12, .8, small.g * .55 + wide.g * .45) * (1. - foot * .5);
        tint = mix(tint, vec3(.25, .235, .205) * (.65 + .6 * small.a), dust * .62);
        // No lamp casts a shadow here. The open part of the room is all the light that a corner gets.
        tint *= mix(.16, 1., open * open);
        float beyond = max(.4 * smoothstep(2.62, 3.7, spot.x), .55 * smoothstep(23.98, 25., abs(spot.z)));
        diffuseColor.rgb *= tint * (1. - beyond);
        rough = mix(mix(rough, .94, max(grime * .75, dust)), .93, rust);
        shine *= (1. - rust) * (1. - dust) * (1. - grime * .7);`,
      )
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(rough, .08, 1.);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = shine;');
  };
  material.customProgramCacheKey = () => 'fittings';
  return material;
}

export function fittings(scene: T.Scene, { shapes: source, shade }: Kit, cloud: T.Texture) {
  const drawn = Object.values(source).flatMap(({ near, far }) => [near, far]),
    total = (count: (g: T.BufferGeometry) => number) => drawn.reduce((sum, g) => sum + count(g), 0),
    things = new T.BatchedMesh(pieces.length, total((g) => g.getAttribute('position').count), total((g) => g.getIndex()!.count), aged(cloud)),
    ids = Object.fromEntries(models.map((name) => [name, { near: things.addGeometry(source[name].near), far: things.addGeometry(source[name].far) }])) as Record<Model, { near: number; far: number }>;
  // The mirror in the floor and the eye look at it from two sides, so the order has no use.
  things.sortObjects = false;

  const upright = new T.Vector3(0, 1, 0),
    axis = new T.Vector3(),
    turn = new T.Quaternion(),
    tilt = new T.Quaternion(),
    matrix = new T.Matrix4(),
    move = new T.Matrix4(),
    /** Only a shot looks for these. What is drawn is one batch. */
    metal = new T.MeshStandardMaterial({ metalness: 0.5 }),
    cloth = new T.MeshStandardMaterial();
  metal.userData.sound = 'metal';
  cloth.userData.sound = 'plaster';

  function homeOf(piece: Piece, home: T.Matrix4) {
    const { over } = shapes[piece.kind]!;
    home.compose(
      new T.Vector3(piece.x, (piece.y ?? 0) + (over?.[2] ?? 0), piece.z),
      turn.setFromAxisAngle(upright, piece.turn),
      new T.Vector3(1, 1, 1),
    );
    return over ? home.multiply(over[0] === 'x' ? matrix.makeRotationX(over[1]) : matrix.makeRotationZ(over[1])) : home;
  }
  const set = pieces.map((piece) => {
    const model = shapes[piece.kind]!.model!,
      home = homeOf(piece, new T.Matrix4());
    const id = things.addInstance(ids[model].far),
      solid = new T.Mesh(source[model].near, model === 'curtain' ? cloth : metal);
    things.setMatrixAt(id, home);
    solid.matrixWorld.copy(home);
    return { piece, id, model, home, solid, near: false, swing: 0, speed: 0, way: new T.Vector3() };
  });
  set.forEach(({ solid }, i) => {
    solid.userData.piece = i;
    // A small hole and not a crater in the plaster.
    solid.userData.hole = 0.05;
  });
  scene.add(things);

  // What stands on the floor keeps the light from it.
  const at: number[] = [],
    uv: number[] = [],
    index: number[] = [],
    corner = new T.Vector3(),
    corners = [[0, 0], [1, 0], [1, 1], [0, 1]] as const,
    /** Where the shade of each piece begins. */
    shaded = new Map<Piece, number>();
  /** The four corners of its shade on the floor. */
  function under({ kind, x, z, turn: angle }: Piece): number[] {
    const [x0, x1, z0, z1] = shapes[kind]!.shade!;
    return corners.flatMap(([u, v]) => {
      corner.set(u ? x1 : x0, 0, v ? z1 : z0).applyAxisAngle(upright, angle);
      return [x + corner.x, 0.017, z + corner.z];
    });
  }
  for (const piece of pieces) {
    const { tile, shade: area } = shapes[piece.kind]!;
    if (!tile || !area) continue;
    const first = at.length / 3;
    shaded.set(piece, first);
    at.push(...under(piece));
    for (const [u, v] of corners) uv.push((tile[0] + u) / 4, 1 - (tile[1] + v) / 3);
    index.push(first, first + 2, first + 1, first, first + 3, first + 2);
  }
  const flat = new T.BufferGeometry();
  flat.setAttribute('position', new T.Float32BufferAttribute(at, 3));
  flat.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  flat.setIndex(index);
  shade.anisotropy = 4;
  const shades = new T.Mesh(flat, new T.MeshBasicMaterial({ color: 0x0b0907, alphaMap: shade, transparent: true, opacity: 0.93, depthWrite: false }));
  // Over the wet floor and under everything else that lies there.
  shades.renderOrder = 1;
  scene.add(shades);

  return {
    /** What a bullet can hit. */
    solids: set.map(({ solid }) => solid),
    /** A shot makes loose things rattle. */
    knock({ object }: T.Intersection, from: Sight) {
      const one = set[object.userData.piece as number];
      if (!one) return;
      const most = loose[one.piece.kind] ?? 0;
      one.way.set(-Math.cos(from.angle), 0, Math.sin(from.angle));
      one.speed += most * 26;
    },
    /** Draw the near ones in full and let what was hit come to rest. */
    show(dt: number, camera: T.Camera) {
      for (const one of set) {
        const away = Math.hypot(one.piece.x - camera.position.x, one.piece.z - camera.position.z),
          near = away < (one.near ? FAR : CLOSE);
        if (near !== one.near) things.setGeometryIdAt(one.id, ids[one.model][(one.near = near) ? 'near' : 'far']);
        if (!one.swing && !one.speed) continue;
        // A stiff spring with little to hold it back.
        for (let left = Math.min(dt, 0.05); left > 0; left -= 1 / 240) {
          const step = Math.min(left, 1 / 240);
          one.speed += (-520 * one.swing - 7.5 * one.speed) * step;
          one.swing += one.speed * step;
        }
        if (Math.abs(one.swing) < 2e-4 && Math.abs(one.speed) < 4e-3) one.swing = one.speed = 0;
        const { x, z, kind, y = 0 } = one.piece,
          pivot = kind === 'curtain' ? HUNG : y;
        move
          .makeTranslation(x, pivot, z)
          .multiply(matrix.makeRotationFromQuaternion(tilt.setFromAxisAngle(axis.copy(one.way), kind === 'curtain' ? -one.swing : one.swing)))
          .multiply(matrix.makeTranslation(-x, -pivot, -z))
          .multiply(one.home);
        things.setMatrixAt(one.id, move);
      }
    },
    /** Draw a piece where it is now. */
    move(piece: Piece) {
      const one = set.find((other) => other.piece === piece)!,
        ground = flat.getAttribute('position') as T.BufferAttribute;
      one.solid.matrixWorld.copy(homeOf(piece, one.home));
      things.setMatrixAt(one.id, one.home);
      ground.set(under(piece), shaded.get(piece)! * 3);
      ground.needsUpdate = true;
      flat.computeBoundingSphere();
    },
    /** Everything stands still again. */
    settle() {
      for (const one of set) {
        one.swing = one.speed = 0;
        things.setMatrixAt(one.id, one.home);
      }
    },
  };
}
