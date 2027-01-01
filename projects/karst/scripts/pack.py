# SPDX-License-Identifier: GPL-3.0-only
"""Write interleaved, quantised static batches. A common millimetre grid keeps seams closed."""
import json
import struct
from collections import defaultdict

import meshoptimizer as opt
import numpy as np

EXT = 'EXT_meshopt_compression'


class Pack:
    def __init__(self):
        self.batches = defaultdict(list)

    def add(self, name, pos, faces, normals, light):
        # From east, downstream, up to the Y-up coordinate system used in glTF.
        p = np.rint(pos[:, [0, 2, 1]] * [1000, 1000, -1000]).astype('i')
        n = np.rint(normals[:, [0, 2, 1]] * [127, 127, -127]).astype('b')
        c = np.rint(np.clip(light, 0., 1.) * 255.).astype('B')
        center = p[faces].mean(axis=1)
        # Separate far banks from the central channel for frustum culling.
        ids = np.floor(-center[:, 2] / 14000) * 10 + np.floor(center[:, 0] / 18000)
        for i in np.unique(ids):
            vertices, ix = np.unique(faces[ids == i].ravel(), return_inverse=True)
            self.batches[(name, i)].append((p[vertices], n[vertices], c[vertices], ix))

    def save(self, path):
        data, views, accessors, meshes, nodes = bytearray(), [], [], [], []
        expanded = 0

        def view(compressed, count, stride, mode):
            nonlocal expanded
            desc = dict(buffer=0, byteOffset=len(data), byteLength=len(compressed),
                        byteStride=stride, count=count, mode=mode)
            size = count * stride
            item = dict(buffer=1, byteOffset=expanded, byteLength=size, extensions={EXT: desc})
            if mode == 'ATTRIBUTES':
                item.update(byteStride=stride, target=34962)
            else:
                item.update(target=34963)
            views.append(item)
            data.extend(compressed)
            data.extend(bytes(-len(data) % 4))
            expanded += (size + 3) & ~3
            return len(views) - 1

        def accessor(idx, count, offset, kind, size, **kw):
            accessors.append(dict(bufferView=idx, byteOffset=offset, count=count,
                                  componentType=kind, type=size, **kw))
            return len(accessors) - 1

        triangles = 0
        for (name, _), groups in self.batches.items():
            offset = 0
            indices = []
            for p, _, _, ix in groups:
                indices.append(ix + offset)
                offset += len(p)
            p, n, light = [np.concatenate(group) for group in list(zip(*groups))[:3]]
            start = p.min(0)
            end = p.max(0) - start
            assert end.max() <= 65535, (name, end)
            vertex = np.zeros((len(p), 16), dtype='B')
            vertex[:, :6] = (p - start).astype('<u2').view('B').reshape((-1, 6))
            vertex[:, 8:11] = n.view('B')
            vertex[:, 12:] = light
            ix = np.concatenate(indices).astype('I')
            sorted_ix = np.empty_like(ix)
            opt.optimize_vertex_cache(sorted_ix, ix)
            packed = np.empty_like(vertex)
            opt.optimize_vertex_fetch(packed, sorted_ix, vertex, vertex_size=16)
            nv = len(vertex)
            v = view(opt.encode_vertex_buffer(packed), nv, 16, 'ATTRIBUTES')
            # A second index stream uses the same vertices, normals and baked light.
            # Preserve the chunk boundaries so different choices can abut seamlessly.
            xyz = packed[:, :6].copy().view('<u2').reshape(-1,3).astype('f')*.001
            lod = np.empty_like(sorted_ix)
            used = opt.simplify(lod, sorted_ix, xyz, target_index_count=len(lod)//8, target_error=.074,
                                options=opt.SIMPLIFY_LOCK_BORDER|opt.SIMPLIFY_ERROR_ABSOLUTE)
            if used < 3:
                used, lod = len(sorted_ix), sorted_ix
            alt = np.empty(used,dtype='I')
            opt.optimize_vertex_cache(alt,lod[:used])
            encoded = opt.encode_index_buffer(alt)
            lod_view = len(views)
            views.append(dict(buffer=0,byteOffset=len(data),byteLength=len(encoded)))
            data.extend(encoded)
            data.extend(bytes(-len(data) % 4))
            stride = 2 if nv < 65535 else 4
            t = view(opt.encode_index_buffer(sorted_ix), len(ix), stride, 'TRIANGLES')
            attrs = dict(POSITION=accessor(v, nv, 0, 5123, 'VEC3', min=[0]*3, max=end.tolist()),
                         NORMAL=accessor(v, nv, 8, 5120, 'VEC3', normalized=True),
                         COLOR_0=accessor(v, nv, 12, 5121, 'VEC4', normalized=True))
            prim = dict(attributes=attrs, indices=accessor(t, len(ix), 0, 5123 if stride == 2 else 5125, 'SCALAR'))
            nodes.append(dict(mesh=len(meshes), name=f'{name}_{len(meshes)}',extras=dict(lod=[lod_view,used]),
                              translation=(start / 1000).tolist(), scale=[.001]*3))
            meshes.append(dict(primitives=[prim]))
            triangles += len(ix) // 3

        extensions = [EXT, 'KHR_mesh_quantization']
        gltf = dict(asset=dict(version='2.0', generator='Wonderworks / Karst'),
                    extensionsUsed=extensions, extensionsRequired=extensions, scene=0,
                    scenes=[dict(nodes=list(range(len(nodes))))], nodes=nodes, meshes=meshes,
                    buffers=[dict(byteLength=len(data)), dict(byteLength=expanded, extensions={EXT: dict(fallback=True)})],
                    bufferViews=views, accessors=accessors)
        meta = bytearray(json.dumps(gltf, separators=(',', ':')).encode())
        meta.extend(b' ' * (-len(meta) % 4))
        with path.open('wb') as out:
            out.write(struct.pack('<4sIIII', b'glTF', 2, 28 + len(meta) + len(data), len(meta), 0x4e4f534a))
            out.write(meta)
            out.write(struct.pack('<I4s', len(data), b'BIN\x00'))
            out.write(data)
        print(f'{path.name}   {len(meshes)} batches   {triangles:,} faces   {path.stat().st_size / 1e6:.2f} MB')
