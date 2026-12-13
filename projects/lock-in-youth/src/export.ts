// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { baking } from './materials';
import { shots } from './plan';
import { staticProduct } from './products';

// Flatten each draw batch separately. This keeps labels, foliage and metalwork
// editable by material without requiring EXT_mesh_gpu_instancing on import.
function unpack(o: T.InstancedMesh) {
  const geometry = o.geometry;
  const { position, normal, uv } = geometry.attributes;
  const indices = geometry.index;
  const n = position.count,
    k = indices?.count ?? n;
  const xyz = new Float32Array(3 * n * o.count);
  const normals = new Float32Array(xyz.length);
  const tex = uv ? new Float32Array(2 * n * o.count) : null;
  const vertexColors = geometry.attributes.color;
  const colors = o.instanceColor || vertexColors ? new Float32Array(xyz.length) : null;
  const faces = new Uint32Array(k * o.count);
  const m = new T.Matrix4(),
    nm = new T.Matrix3(),
    p = new T.Vector3(),
    color = new T.Color(),
    tint = new T.Color();
  for (let i = 0; i < o.count; i++) {
    o.getMatrixAt(i, m);
    nm.getNormalMatrix(m);
    if (o.instanceColor) o.getColorAt(i, color);
    for (let j = 0; j < n; j++) {
      const base = i * n + j;
      p.fromBufferAttribute(position, j)
        .applyMatrix4(m)
        .toArray(xyz, base * 3);
      p.fromBufferAttribute(normal, j)
        .applyNormalMatrix(nm)
        .toArray(normals, base * 3);
      if (tex) {
        tex[base * 2] = uv.getX(j);
        tex[base * 2 + 1] = uv.getY(j);
      }
      if (colors) {
        if (vertexColors)
          tint
            .fromBufferAttribute(vertexColors, j)
            .multiply(color)
            .toArray(colors, base * 3);
        else color.toArray(colors, base * 3);
      }
    }
    for (let j = 0; j < k; j++) faces[k * i + j] = n * i + (indices ? indices.getX(j) : j);
  }
  const out = new T.BufferGeometry();
  out.setAttribute('position', new T.BufferAttribute(xyz, 3));
  out.setAttribute('normal', new T.BufferAttribute(normals, 3));
  if (tex) out.setAttribute('uv', new T.BufferAttribute(tex, 2));
  if (colors) out.setAttribute('color', new T.BufferAttribute(colors, 3));
  out.setIndex(new T.BufferAttribute(faces, 1));
  return out;
}

// Sample the same world-space programs into the mesh's UV atlas. Only the
// single-chart surfaces are baked. A box reuses the same UVs on all six faces.
function bake(renderer: T.WebGLRenderer, source: T.Mesh, material: T.ShaderMaterial, geometry = source.geometry) {
  // Match the aspect ratio of the large stone surfaces to retain narrow joints.
  let width = 768,
    height = 512;
  // Aim for a square texel on the narrow returns as well as the long facade.
  if (source.name.startsWith('Pearl sequin') || source.name.startsWith('Entrance ·')) {
    const limit = source.name.startsWith('Entrance ·') ? 3200 : 4096;
    const density = Math.min(source.scale.x < 4 ? 440 : 208, limit / source.scale.x);
    width = Math.max(32, Math.round(source.scale.x * density));
    height = Math.max(32, Math.round(source.scale.y * density));
    if (source.name === 'Entrance · smoke glass') [width, height] = [3200, 698];
  }
  if (source.name === 'White brickwork') {
    const span = source.userData.bakeFace < 2 ? source.scale.z : source.scale.x;
    const density = Math.min(140, 3072 / span);
    width = Math.round(span * density);
    height = Math.round(source.scale.y * density);
  }
  if (source.name === 'Granite sett') [width, height] = source.scale.x > 10 ? [3072, 864] : [768, 800];
  if (source.name === 'Honed concrete') [width, height] = [2048, 1728];
  if (source.name === 'Honed marble') [width, height] = [3584, 1024];
  // Preserve the projector lettering on the three long plaster faces.
  if (source.name === 'Caustic reflection' && source.scale.x > 5) {
    const density = Math.min(404, 4096 / source.scale.x);
    width = Math.round(source.scale.x * density);
    height = Math.round(source.scale.y * density);
  }
  const pass = new T.Scene();
  const plane = new T.Mesh(geometry, material);
  plane.matrixAutoUpdate = false;
  plane.matrix.copy(source.matrixWorld);
  plane.frustumCulled = false;
  pass.add(plane);
  const target = new T.WebGLRenderTarget(width, height, { colorSpace: T.SRGBColorSpace });
  const buffer = new Uint8Array(width * height * 4);
  const before = renderer.getRenderTarget();
  try {
    renderer.setRenderTarget(target);
    baking.value = true;
    // UVs define clip space, while the metalwork retains its native PBR materials.
    renderer.render(pass, new T.OrthographicCamera());
    renderer.readRenderTargetPixels(target, 0, 0, width, height, buffer);
  } finally {
    renderer.setRenderTarget(before);
    baking.value = false;
    target.dispose();
  }
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const data = ctx.createImageData(width, height);
  for (let y = 0; y < height; y++) {
    const j = (height - y - 1) * width * 4;
    data.data.set(buffer.subarray(j, j + width * 4), y * width * 4);
  }
  ctx.putImageData(data, 0, 0);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  const result = new T.MeshBasicMaterial({ map, side: T.DoubleSide });
  result.name = material.name;
  return result;
}

export async function archive(scene: T.Scene, renderer: T.WebGLRenderer) {
  const out = new T.Scene();
  out.name = 'Lock in Youth · Seongsu';
  const fallback = new Map<T.Material, T.Material>();
  const prepared = new Map<T.BufferGeometry, T.BufferGeometry>();
  // Degenerate faces at the axis of a lathe can have zero normals. Keep
  // normalization local to the export without altering the live model.
  function prepare(geo: T.BufferGeometry) {
    const cached = prepared.get(geo);
    if (cached) return cached;
    const normal = geo.getAttribute('normal');
    const vector = new T.Vector3();
    let result = geo;
    for (let i = 0; i < normal.count; i++) {
      vector.fromBufferAttribute(normal, i);
      if (Math.abs(vector.lengthSq() - 1) < 0.0005) continue;
      if (result === geo) {
        result = new T.BufferGeometry().copy(geo);
      }
      if (!vector.lengthSq()) vector.set(0, 1, 0);
      else vector.normalize();
      result.getAttribute('normal').setXYZ(i, vector.x, vector.y, vector.z);
    }
    prepared.set(geo, result);
    return result;
  }
  function pbr(mat: T.Material, o: T.Mesh) {
    if (!(mat instanceof T.ShaderMaterial)) {
      if (!fallback.has(mat)) fallback.set(mat, staticProduct(mat));
      return fallback.get(mat)!;
    }
    if (o.userData.mirror)
      return new T.MeshStandardMaterial({ name: 'Mirror', color: 0xece2d8, metalness: 1, roughness: 0.053 });
    const chart = ['Satin canopy', 'Backlit linen', 'Honed marble'];
    if (o.geometry.type === 'PlaneGeometry' || chart.includes(mat.name)) return bake(renderer, o, mat);
    if (!fallback.has(mat)) {
      if (mat.name === 'Incandescent glass') {
        const lamp = new T.MeshStandardMaterial({
          name: mat.name,
          color: mat.userData.fallback,
          roughness: 0.13,
          metalness: 0.06,
          transparent: true,
          opacity: 0.22,
          depthWrite: false,
        });
        fallback.set(mat, lamp);
        return lamp;
      }
      const metal = mat.name === 'Entrance · satin bronze';
      const polished = /glass|crystal|serum|droplets|ice|bulb/i.test(mat.name);
      fallback.set(
        mat,
        new T.MeshStandardMaterial({
          name: mat.name,
          color: mat.userData.fallback,
          roughness: metal ? 0.32 : polished ? 0.146 : 0.72,
          metalness: metal ? 0.68 : polished ? 0.52 : 0,
          side: T.DoubleSide,
        }),
      );
    }
    return fallback.get(mat)!;
  }
  function copy(source: T.Object3D, target: T.Object3D) {
    for (const o of source.children) {
      if (o.userData.omit || o.name === 'Street context' || o instanceof T.Sprite || o instanceof T.Light) continue;
      let obj: T.Object3D;
      if (o instanceof T.Mesh) {
        const geometry = o instanceof T.InstancedMesh ? unpack(o) : o.geometry;
        const base = pbr(o.material, o);
        const face: unknown = o.userData.bakeFace;
        if (typeof face === 'number' && o.material instanceof T.ShaderMaterial && geometry.groups[face]) {
          // Boxes share UVs on all sides. Render just the selected group, then
          // restore the full index range and bind the bake to that face only.
          const split = geometry.clone();
          const { start, count } = split.groups[face];
          split.setDrawRange(start, count);
          const inside = bake(renderer, o, o.material, split);
          split.setDrawRange(0, Infinity);
          split.clearGroups();
          const total = split.index!.count;
          if (start > 0) split.addGroup(0, start, 0);
          split.addGroup(start, count, 1);
          if (start + count < total) split.addGroup(start + count, total - start - count, 0);
          obj = new T.Mesh(prepare(split), [base, inside]);
        } else obj = new T.Mesh(prepare(geometry), base);
      } else obj = new T.Group();
      obj.name = o.name;
      obj.position.copy(o.position);
      obj.quaternion.copy(o.quaternion);
      obj.scale.copy(o.scale);
      target.add(obj);
      copy(o, obj);
    }
  }
  scene.updateMatrixWorld(true);
  copy(scene, out);
  for (const s of shots) {
    const camera = new T.PerspectiveCamera(s.fov, 1.5, 0.025, 150);
    camera.name = s.name;
    camera.position.set(s.x, s.y, s.z);
    camera.rotation.set(Math.atan(s.shift), T.MathUtils.degToRad(s.yaw), 0, 'YXZ');
    out.add(camera);
  }
  const file = await new GLTFExporter().parseAsync(out, {
    binary: true,
    trs: true,
    copyright: '3D reconstruction © 2026 AIB Inc. https://www.aib.vote · Space design ONE DIRECTION M&C · SK-II',
  });
  if (!(file instanceof ArrayBuffer)) throw new Error('GLB encoding failed');
  return new Blob([file], { type: 'model/gltf-binary' });
}
