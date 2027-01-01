# SPDX-License-Identifier: GPL-3.0-only
"""Bake local ambient occlusion onto fitted vertices before making the compact copies.
Uses numpy, scipy and embreex 4.4.0. Re-running replaces the previous vertex colours.
"""
import json
from pathlib import Path
import struct

from embreex.mesh_construction import TriangleMesh
from embreex.rtcore_scene import EmbreeScene
import numpy as np
from scipy import sparse


def occlusion(vertices, normal, indices):
    # Weld texture islands for both ray sampling and neighbourhood filtering.
    p, first, inv = np.unique(vertices, axis=0, return_index=True, return_inverse=True)
    n = normal[first]
    inv = inv.ravel()
    triangles = inv[indices].astype(np.int32)
    scene = EmbreeScene()
    mesh = TriangleMesh(scene, p, triangles)
    extent = np.ptp(p, axis=0).max()
    origin = p + n * extent * .00036
    weight = np.zeros(len(p))
    blocked = np.zeros(len(p))
    # Sample a sphere in bind space. The cosine term selects each point's upper
    # hemisphere. Keep the radius short so a leg swinging by leaves no imprint.
    samples = 96
    for i in range(samples):
        y = 2 * (i + .5) / samples - 1
        a = 2.39996323 * i
        r = np.sqrt(1 - y*y)
        direction = np.array([r*np.sin(a), y, r*np.cos(a)], np.float32)
        cosine = (n * direction).sum(1)
        use = cosine > .02
        rays = np.broadcast_to(direction, (use.sum(), 3)).copy()
        distances = scene.run(origin[use], rays, query='DISTANCE')
        weight[use] += cosine[use]
        blocked[use] += cosine[use] * np.clip(1 - distances / (.082 * extent), 0, 1)
    ao = blocked / np.maximum(weight, .01)
    graph = sparse.coo_matrix((np.ones(triangles.size),
        (triangles.ravel(), np.roll(triangles, 1, axis=1).ravel())), shape=(len(p), len(p))).tocsr()
    graph += graph.T
    count = np.maximum(1, graph.sum(1).A1)
    for _ in range(2):
        ao = .65 * ao + .35 * (graph @ ao) / count
    out = np.full((len(vertices), 4), 255, dtype=np.uint8)
    out[:, :3] = np.rint(255 * (1 - .68 * ao[inv, None]))
    return out


def bake(path):
    raw = path.read_bytes()
    offset = 20 + struct.unpack_from('<I', raw, 12)[0]
    doc = json.loads(raw[20:offset])
    data = raw[offset + 8:]
    part = doc['meshes'][0]['primitives'][0]
    attrs = part['attributes']
    views, accessors = doc['bufferViews'], doc['accessors']

    def read(index, dtype='<f4'):
        spec = accessors[index]
        start = views[spec['bufferView']].get('byteOffset', 0) + spec.get('byteOffset', 0)
        width = 1 if spec['type'] == 'SCALAR' else 3
        return np.frombuffer(data, dtype, count=spec['count'] * width, offset=start).reshape(-1, 3)

    colour = occlusion(read(attrs['POSITION']), read(attrs['NORMAL']), read(part['indices'], '<u2'))
    print(path.name, colour[:, 0].min(), round(colour[:, 0].mean(), 2), flush=True)
    if 'COLOR_0' in attrs:
        acc = accessors[attrs['COLOR_0']]
        view = views[acc['bufferView']]
        assert view['byteOffset'] + view['byteLength'] == len(data) and colour.nbytes == view['byteLength']
        data = data[:view['byteOffset']]
    else:
        attrs['COLOR_0'] = len(accessors)
        accessors.append(dict(bufferView=len(views), type='VEC4', normalized=True,
                              componentType=5121, count=len(colour)))
        views.append(dict(buffer=0, target=34962, byteOffset=len(data), byteLength=colour.nbytes))
    data += colour.tobytes()
    doc['buffers'][0]['byteLength'] = len(data)
    header = json.dumps(doc, separators=(',', ':')).encode()
    header += b' ' * (-len(header) % 4)
    path.write_bytes(struct.pack('<4sIII4s', b'glTF', 2, 28+len(header)+len(data), len(header), b'JSON')
                     + header + struct.pack('<I4s', len(data), b'BIN\0') + data)


if __name__ == '__main__':
    for model in sorted((Path(__file__).resolve().parents[1] / 'public/models').glob('*-life.glb')):
        bake(model)
