"""Fit the approved single-mesh T. rex to the exhibition rig.
Run python tools/fit_rex.py /path/to/original.glb from the project.
Requires NumPy, SciPy and Pillow. The packed output includes the bind pose.
"""
import io
import json
import struct
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.interpolate import PchipInterpolator
from scipy import sparse

models = Path(__file__).resolve().parents[1] / "public/models"


def glb(path):
    data = Path(path).read_bytes()
    size = struct.unpack_from("<I", data, 12)[0]
    return json.loads(data[20:20+size]), data[28+size:]


source, payload = glb(sys.argv[1])
rig, _ = glb(models / "rex.glb")
primitive = source["meshes"][0]["primitives"][0]


def view(i):
    v = source["bufferViews"][i]
    offset = v.get("byteOffset", 0)
    return payload[offset:offset + v["byteLength"]]


def attribute(i):
    a = source["accessors"][i]
    return np.frombuffer(view(a["bufferView"]), dtype={5125: "<u4", 5126: "<f4"}[a["componentType"]])


uv = attribute(primitive["attributes"]["TEXCOORD_0"]).reshape(-1, 2)
faces = attribute(primitive["indices"]).reshape(-1, 3)
points = attribute(primitive["attributes"]["POSITION"]).reshape(-1, 3) * [-12.25, 12.25, -12.25]
assert points.shape == (52019, 3) and faces.shape == (94986, 3)
points[:, 1] -= points[:, 1].min()
x, y, z = points.T
left = x < 0
side = np.sign(x)


def smooth(v, low, high):
    t = np.clip((v-low)/(high-low), 0, 1)
    return t*t*(3-2*t)


# Fold UV seam duplicates together before diffusing influences and normals.
_, first, ids = np.unique(points, axis=0, return_index=True, return_inverse=True)
ids = ids.ravel()
triangles = ids[faces]
edges = sparse.coo_matrix((np.ones(faces.size), (triangles.ravel(), np.roll(triangles, 1, axis=1).ravel())),
                          shape=(len(first), len(first))).tocsr()
edges = edges + edges.T
L = sparse.diags(1.0 / np.maximum(1, np.asarray(edges.sum(axis=1)).ravel())) @ edges


def diffuse(values, steps):
    out = values[first]
    for _ in range(steps):
        out = .42*out + .58*(L @ out)
    return out[ids]


# Measure the centre line independently of the staggered feet. Repose each
# foot around its ankle and blend up the calf into the iliac region.
centre = PchipInterpolator(np.arange(-6, 6.1, .5), [
    -1.14, -.70, -.32, -.07, .10, .21, .28, .30, .29, .28, .25, .21, .14,
    .09, .045, .032, .02, .03, .015, .02, -.07, -.18, -.22, -.28, -.42])(z)
thigh = (1-smooth(y, 2.03, 3.69)) * smooth(abs(x), .035, .56) * (1-smooth(z, 2.05, 2.7)) * smooth(z, -.42, .19)
leg = np.maximum(thigh, (1-smooth(y, 1.87, 2.46)) * (1-smooth(z, 2.69, 2.92)))
leg = np.clip(diffuse(leg, 6), 0, 1)
a = np.where(left, .52, -.39) * (1-smooth(y, .87, 1.97))
dx = x - np.where(left, -.85, 1.08)
dz = z - np.where(left, .16, 1.47)
legx = side * (.535 + .162*smooth(y, 1.0, 2.07)) + .87 * (np.cos(a)*dx + np.sin(a)*dz)
legz = np.where(left, -.594, -.162) + .90 * (np.cos(a)*dz - np.sin(a)*dx)
legz += smooth(y, 1.05, 2.20) * np.where(left, .65, .76)
bodyz = (z-1)*np.where(z<1, .92, 1.114)
rest = np.stack([(1-leg)*(x-centre) + leg*legx,
                 y + .13*smooth(y, 1.75, 3.26) + .16*smooth(z, 3, 4.1) - 1.49*smooth(1-z, 0, 6.1)*(1-leg)
                 - leg * np.where(left, .023, .013),
                 (1-leg)*bodyz + leg*legz], axis=1)

# Build a standard glTF skin. Node names also identify the live IK controls.
joints = []
world = {}
nodes = []


def joint(name, root=None, local=None):
    if local is None:
        local = next(n["translation"] for n in rig["nodes"] if n.get("name") == name)
    i = len(nodes)
    joints.append(name)
    nodes.append(dict(name=name, translation=list(local)))
    world[name] = np.array(local) + (world[root] if root else 0)
    if root:
        nodes[joints.index(root)].setdefault("children", []).append(i)
    return i


body = joint("body", local=[0., 0., 0.])
for n in range(4):
    joint(f"neck{n}", "body" if n == 0 else f"neck{n-1}")
head = joint("head", "neck3")
jaw = joint("jaw", "head", [0, -.136*1.65, .09*1.65])
for suffix, sign in (("L", -1), ("R", 1)):
    joint("arm"+suffix, "body", [.613*.9*sign, 3.86-.352*1.53, 2.5-.14*.9])
    for part, loc in zip(["Upper", "Shin", "Foot"], rig["nodes"][0]["extras"]["legs"]["back"+suffix]):
        joint("back"+suffix+part+"Pivot", "body", loc)
for n in range(32):
    joint(f"caudal{n}", "body" if n == 0 else f"caudal{n-1}")

# Keep the teeth on the maxilla as the chin drops. The source mouth is
# nearly closed, so this articulation is limited to a small gape in the scene.
weights = np.zeros((len(points), len(joints)))
row = np.arange(len(points))
lip = np.interp(z, [4.4, 4.67, 4.99, 5.18, 5.38, 5.75, 6.0], [4.33, 4.31, 4.26, 4.27, 4.05, 4.00, 4.02])
chin = smooth(z, 4.38, 4.92)*(1-smooth(y-lip, -.10, .07))
arm = smooth(z, 2.64, 3.05)*(1-smooth(y, 2.70, 3.39))*smooth(abs(x), .29, .68)
arm = np.maximum(arm, (1-smooth(y, 2.5, 2.9))*smooth(z, 2.78, 3.06))
shoulder = 1-arm-leg
neck = np.clip((z + .19*(y-4.1)-2.77)*3.15, 0, 5)*smooth(y, 3.10, 3.85)
tail = np.interp(-bodyz, [0] + [-world[f"caudal{i}"][2] for i in range(1,32)], np.arange(32))
tailmix = smooth(1-z, .19, 1.67)
for u, factor, start, limit in [(neck, shoulder*(1-tailmix), 0, head),
                                 (tail, shoulder*tailmix, joints.index("caudal0"), len(joints)-1)]:
    firstjoint = u.astype(int) + start
    f = u % 1
    weights[row, firstjoint] += (1-f)*factor
    weights[row, np.minimum(firstjoint+1, limit)] += f*factor
weights[:, jaw] = weights[:, head]*chin
weights[:, head] *= 1-chin
for suffix, mask in (("L", left), ("R", ~left)):
    upper = smooth(y, 1.61, 2.49)
    foot = 1-smooth(y, .65, 1.28)
    weights[:, joints.index("arm"+suffix)] = mask*arm
    for part, value in [("Upper", upper), ("Shin", 1-upper-foot), ("Foot", foot)]:
        weights[:, joints.index("back"+suffix+part+"Pivot")] = leg*mask*value
weights = diffuse(weights, 4)
indices = np.argsort(weights, axis=1)[:, -4:][:, ::-1]
influence = np.maximum(0, np.take_along_axis(weights, indices, axis=1))
influence[influence < 1e-6] = 0
indices[influence == 0] = 0
influence /= influence.sum(axis=1, keepdims=True)
assert np.isfinite(influence).all()
# Smooth across texture islands with the fitted surface in its bind pose.
p, q, r = rest[faces].transpose(1, 0, 2)
normal = np.zeros((len(first), 3))
cross = np.cross(q-p, r-p)
for idx in triangles.T:
    np.add.at(normal, idx, cross)
normal /= np.maximum(1e-9, np.linalg.norm(normal, axis=1, keepdims=True))
# Store UV tangents for viewers without derivative-based normal mapping.
# Keep mirrored UV islands separate and supply a basis for degenerate UVs.
n = normal[ids]
u0, u1, u2 = uv[faces].astype(np.float64).transpose(1, 0, 2)
du, dv = u1-u0, u2-u0
det = du[:, 0]*dv[:, 1] - du[:, 1]*dv[:, 0]
scale = np.divide(1, det, out=np.zeros_like(det), where=np.abs(det)>1e-11)
t = ((q-p)*dv[:, 1:2] - (r-p)*du[:, 1:2])*scale[:, None]
b = ((r-p)*du[:, :1] - (q-p)*dv[:, :1])*scale[:, None]
tan, bitan = np.zeros_like(n), np.zeros_like(n)
for index in faces.T:
    np.add.at(tan, index, t)
    np.add.at(bitan, index, b)
tan -= n*(n*tan).sum(axis=1, keepdims=True)
bad = np.linalg.norm(tan, axis=1)<1e-7
tan[bad] = np.cross(n[bad], np.eye(3)[np.argmin(abs(n[bad]), axis=1)])
tan /= np.linalg.norm(tan, axis=1, keepdims=True)
sign = np.where((np.cross(n, tan)*bitan).sum(axis=1)<0, -1, 1)
tangents = np.column_stack((tan, sign))
inv = np.tile(np.eye(4), (len(joints), 1, 1))
inv[:, 3, :3] = -np.stack(list(world.values()))

binary = bytearray()
views, accessors = [], []


def add(data):
    views.append(dict(buffer=0, byteOffset=len(binary), byteLength=len(data)))
    binary.extend(data)
    binary.extend(bytes(-len(binary) % 4))
    return len(views)-1


def store(data, kind, component=5126, bounds=False):
    values = data.astype({5126: "<f4", 5123: "<u2", 5121: "u1"}[component])
    a = dict(bufferView=add(values.tobytes()), componentType=component, count=len(values), type=kind)
    if kind != "MAT4":
        views[-1]["target"] = 34963 if kind == "SCALAR" else 34962
    if bounds:
        a.update(min=values.min(0).tolist(), max=values.max(0).tolist())
    accessors.append(a)
    return len(accessors)-1


primitive = dict(attributes=dict(POSITION=store(rest, "VEC3", bounds=True), NORMAL=store(normal[ids], "VEC3"),
                                 TANGENT=store(tangents, "VEC4"), TEXCOORD_0=store(uv, "VEC2"),
                                 JOINTS_0=store(indices, "VEC4", 5121),
                                 WEIGHTS_0=store(influence, "VEC4")),
                 indices=store(faces.ravel(), "SCALAR", 5123), material=0)
skin = dict(skeleton=0, joints=list(range(len(joints))), inverseBindMatrices=store(inv, "MAT4"))
nodes.append(dict(name="Tyrannosaurus", mesh=0, skin=0))
material = source["materials"][0]
material["name"] = "Striped ochre"
material["pbrMetallicRoughness"].update(metallicFactor=0, roughnessFactor=.9)
material["normalTexture"]["scale"] = .8
images, textures = [], []
for tex, (size, quality) in zip(source["textures"], [(4096, 90), (1024, 82), (2048, 91)]):
    image = Image.open(io.BytesIO(view(source["images"][tex["source"]]["bufferView"])))
    image.thumbnail((size, size), Image.Resampling.LANCZOS)
    buf = io.BytesIO()
    image.save(buf, "WEBP", quality=quality, method=5)
    textures.append(dict(extensions={"EXT_texture_webp": dict(source=len(images))}))
    images.append(dict(mimeType="image/webp", bufferView=add(buf.getvalue())))
    print(image.size, len(buf.getvalue()))
doc = dict(asset=dict(version="2.0", generator="Fossil Valley / fit_rex.py"), scene=0,
           scenes=[dict(nodes=[0, len(joints)])], meshes=[dict(primitives=[primitive])],
           materials=[material], images=images, textures=textures, skins=[skin], nodes=nodes,
           extensionsUsed=["EXT_texture_webp"], extensionsRequired=["EXT_texture_webp"],
           accessors=accessors, bufferViews=views, buffers=[dict(byteLength=len(binary))])
header = json.dumps(doc, separators=(",", ":")).encode()
header += b" "*(-len(header) % 4)
target = models / "rex-life.glb"
target.write_bytes(struct.pack("<4sIII4s", b"glTF", 2, 28+len(header)+len(binary), len(header), b"JSON")
                   + header + struct.pack("<I4s", len(binary), b"BIN\0") + binary)
print(target, target.stat().st_size)
