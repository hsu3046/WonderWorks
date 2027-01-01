"""Retarget the Tripo Studio reference poses to Fossil Valley.
From the folder containing the .pos/.idx/... prepared by prep-studio.mjs:
python /path/to/tools/fit_studio.py trike
Coordinates are metres, looking along +Z. Masks diffuse along welded edges.
"""
import json, struct, sys, io
from pathlib import Path
from PIL import Image
import numpy as np
from scipy import sparse
from scipy.interpolate import PchipInterpolator

root = Path(__file__).resolve().parents[1]
models = root / 'public/models'
name = sys.argv[1]
fly = name == "pteranodon"
rig_data = (models / (name + '.glb')).read_bytes()
rig = json.loads(rig_data[20:20+struct.unpack_from('<I', rig_data, 12)[0]])
props = json.loads((root / 'src/proportions.json').read_text())
hip, shoulder, span, hy, hz, head_size, width, depth = props.get(name, [0,0,.14,.216,.628,1.08,.14,.24])
legs = rig['nodes'][0].get('extras', {}).get('legs', {})
four = "frontL" in legs
uv = np.fromfile(name+'.uv','<f4').reshape(-1,2)
faces = np.fromfile(name+'.idx','<u4').reshape(-1,3)
points = np.fromfile(name+'.pos','<f4').reshape(-1,3) * [-1.,1.,-1.]
assert len(points)<65536
points[:,1] -= points[:,1].min()
raw = {node['name']:node for node in rig['nodes'] if node.get('name')}
# Pelvis and shoulder positions, start and end of neck, clearance under
# rib cage, longitudinal and vertical scale, half-width multiplier.
anatomy = {
 'trike': (-.133,.144,.125,.256,.121,9,8.4,.92),
 'brachio':(-.046,.207,.21,.422,.130,21.8,19.3,.93),
 'stego': (-.048,.192,.206,.395,.119,9,8.85,1.0),
 'anky': (-0.012, 0.266, 0.24, 0.374, 0.09, 8, 7, 0.98),
 'pachy': (0.105, 0.281, 0.237, 0.394, 0.2, 3, 3.82, 1.02),
 'para': (0.06, 0.26, 0.278, 0.376, 0.168, 9, 8.24, 1.04),
 'styra': (-0.15, 0.159, 0.14, 0.262, 0.119, 5.5, 5.66, 1),
 'carno': (0.082, 0.257, 0.24, 0.388, 0.163, 8, 10, 1),
 'dilo': (0.098, 0.268, 0.275, 0.413, 0.159, 7, 8.6, 1),
 'allo': (0.07, 0.247, 0.26, 0.377, 0.155, 9.7, 11.4, 1),
 'raptor': (0.106, 0.269, 0.269, 0.398, 0.171, 1.8, 2.25, 1),
 'spino': (0.032, 0.219, 0.195, 0.337, 0.13, 14, 13.4, 1),
 'diplo': (0.018, 0.151, 0.183, 0.438, 0.077, 26, 25, 0.87),
 'galli': (0.11, 0.285, 0.267, 0.422, 0.252, 6, 6.65, 1),
 'compy': (0.11, 0.265, 0.28, 0.405, 0.192, 0.7, 0.905, 1),
}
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
if "jaw" in raw:
    joint("jaw", "head", None if fly else [0, -.136*head_size, .09*head_size])
for suffix, sgn in (("L",-1),("R",1)):
    if fly:
        joint("wing"+suffix,"body")
        joint("elbow"+suffix,"wing"+suffix,[sgn*.75,.06,-.06])
        joint("wrist"+suffix,"elbow"+suffix,[sgn*.71,-.01,-.01])
        tip = np.array(raw["finger"+suffix]["translation"]) - [sgn*1.46,.05,-.07]
        joint("finger"+suffix,"wrist"+suffix,tip)
    elif not four:
        joint("arm"+suffix,"body",[.613*width*sgn,shoulder-.352*depth,span-.14*width])
for key, leg in legs.items():
    for part, pos in zip(["Upper","Shin","Foot"], leg):
        joint(key+part+"Pivot","body",pos)
links = sum(n.startswith('caudal') for n in raw)
for i in range(links):
    joint(f"caudal{i}", "body" if i==0 else f"caudal{i-1}")
weights = np.zeros((len(points),len(joints)))
row = np.arange(len(points))
def assign(key,value):
    weights[:,joints.index(key)] += value
def chain(firstjoint, parameter, total, count):
    t = np.clip(parameter,0,count-1.000001)
    key = joints.index(firstjoint) + t.astype(int)
    weights[row,key] += (1 - t%1) * total
    weights[row,key+1] += (t%1) * total

# The exported turntable can include a small yaw. Align the long axis
# before measuring distances to contact patches.
def align(degrees):
    c,s = np.cos(np.radians(degrees)), np.sin(np.radians(degrees))
    points[:,[0,2]] = points[:,[0,2]] @ [[c,-s],[s,c]]
    points[:,2] -= (points[:,2].max()+points[:,2].min())*.5

def refine_brachio(rest):
    """Taper the fitted skin in bind space. Keep the skeleton and extremities fixed."""
    x, y, z = rest.T
    # Cross sections normal to the rising neck. Move points across the
    # section, never along it, keeping the y+z stations used by fitNeck.
    station = y + z
    middle = PchipInterpolator(
        [8, 10, 13, 15, 17, 18.5, 20, 21.5, 23, 25],
        [.6, .71, .95, 1.16, 1.62, 2, 2.18, 1.99, 1.28, -.63],
    )(np.clip(station, 8, 25))
    neck = smooth(station, 9.4, 15.6) * (1 - smooth(station, 20.1, 23.5))
    across = .5 * (y - z - middle) * .30 * neck

    # Narrow the ribs toward the spine. Preserve the curve of the belly
    # and leave room for the moving shoulders under the neck.
    ribs = smooth(z, -1.9, 1.9) * (1 - smooth(station, 8.4, 14.4))
    spine = 4.52 + .34 * z
    lift = (spine - y) * .16 * ribs * smooth(y, 1.8, 2.58)

    # Taper each foreleg about its own centre, fading to zero at the sole.
    front = smooth(z, 1.95, 3.85) * (1 - smooth(z, 5.45, 7.25))
    front *= smooth(y, .48, 2.5) * (1 - smooth(y, 3.6, 6.15))
    shin = smooth(abs(x), .15, 1.15) * front
    lift *= 1 - shin
    dx = -.18 * (x - .08) * ribs * smooth(y, 1.5, 3.2) * (1 - shin)
    dx -= (.3 * (x - .9 * np.sign(x)) + .06 * x) * shin
    dx -= .20 * neck * (x - .1)
    chest = smooth(z, 3.55, 4.85)
    dz = .28 * (shin + (front - shin) * chest) * (4.30 - z)
    refined = rest + np.column_stack((dx, lift - across, dz + across))
    # The source determines the nose, tail, crown and ground planes.
    assert np.array_equal(refined.min(axis=0)[1:], rest.min(axis=0)[1:])
    assert np.array_equal(refined.max(axis=0)[1:], rest.max(axis=0)[1:])
    return refined


def terrestrial():
    haunch, chest, n0, n1, belly, length, height, girth = anatomy[name]
    align(angles.get(name,0))
    x,y,z=points.T
    # Smooth reparameterisation lets a tall animal keep the original spine
    # and head silhouette while bringing its hips over the stance solver.
    tailend=world[f'caudal{links-1}'][2]+rig['nodes'][0]['extras']['tailEnd'][2]
    extent = np.clip(abs(tailend), .85*(haunch+.5)*length,1.15*(haunch+.5)*length)
    fore = np.clip(span,(chest-haunch)*length*.84,(chest-haunch)*length*1.12)
    Z = PchipInterpolator([-.5,haunch,chest,.5],[-extent,0,fore,length-extent])(z)
    Y = y*height
    X = x*length*girth
    if name == 'diplo':
        # The scan flares at the far end. Taper the last 2 m into a
        # flexible whip, retaining a small upward flick at the tip.
        tip = smooth(-z,.407,.50)
        X *= 1 - .97*tip
        Y += (.168*height-Y)*tip*.975
    rest = np.column_stack((X,Y,Z))
    # Find one sole per side and per limb pair. Measured foot centres are
    # moved to their ground targets. Let the correction fade up the thigh.
    mix = np.zeros(len(points))
    delta = np.zeros_like(rest)
    divide = .5*(haunch+chest)
    for key, coords in legs.items():
        front = key.startswith('front')
        left = key.endswith('L')
        h,k,a,sole = np.array(coords)
        sign = -1 if left else 1
        proximal = chest if front else haunch
        side = sign*x
        low = y < belly*.54
        region = (side>0) & low
        if name == 'galli':
            # The splayed inner claws cross the midline in the source.
            # Separate the staggered feet by their fore-aft gap instead.
            region = low & ((z > .08) if left else (z < .08))
        if four:
            ends = z[region]
            mid = .5*(np.quantile(ends,.05)+np.quantile(ends,.95))
            region &= (z>mid) if front else (z<=mid)
        else:
            mid = divide
            region &= abs(z-haunch) < .23
            if name in ('raptor','spino'):
                region &= (abs(x) < .12) & (z < (.269 if name=='raptor' else .182))
        bottom = np.min(y[region])
        contact = region & (y < bottom + .18*belly)
        anchor = np.median(rest[contact],axis=0)
        anchor[1] = bottom*height
        # A foot is one rigid piece up to the ankle, even with a turned toe.
        target = sole.copy()
        target[1] = -min(.014, .006*hip)
        shift = target - anchor
        offset = abs(z-proximal)
        side_mask = smooth(side, .02*width/length,.50*width/length)
        lowmask = smooth(side,-.003,.003)
        transition = smooth(y,belly*.72,belly*1.26)
        lateral = lowmask * (1-transition) + side_mask*transition
        if four:
            threshold = mid*(1-transition)+divide*transition
            lateral *= smooth((z-threshold)*(1 if front else -1),-.008,.008)
        else:
            lateral *= 1-smooth(offset,.147,.218)
        if name in ('raptor','spino'):
            lateral *= 1-smooth(abs(x),.098,.139)
            lateral *= 1-smooth(z,chest-.043,chest-.009)
        joint_height = max(belly*1.36,h[1]/height)
        mask = lateral * (1-smooth(y,belly*.81,joint_height*1.09))
        mask *= 1-smooth(offset, .115,.21)*smooth(y,belly*.64,belly)
        mask = np.clip(diffuse(mask,5),0,1)
        mask = np.where(y < belly*.50,region.astype(float),mask)
        # Reduce the long front/back stagger without stretching toe bones.
        shift_fraction = 1-smooth(y,.36*belly,joint_height*.95)
        delta += (mask*shift_fraction)[:,None] * shift
        mix += mask
        foot = 1-smooth(Y,a[1]*.73,a[1]*1.38)
        upper = smooth(Y,k[1]-.24*(k[1]-a[1]), k[1]+.28*(h[1]-k[1]))
        assign(key+'FootPivot',mask*foot)
        assign(key+'ShinPivot',mask*(1-foot)*(1-upper))
        assign(key+'UpperPivot',mask*(1-foot)*upper)
    rest += delta
    core = np.clip(1-mix,0,1)
    # Let the back of the crest turn with the skull. The shield and
    # counterbalancing tail club must not bend like the soft neck.
    region=z.copy()
    if name in ['trike','styra']:
        region += .082*smooth(y,.24,.40)*smooth(z,.105,.23)
    if name=='para':
        region += .16*smooth(y,.30,.42)*smooth(z,.16,.27)
    if name=='brachio':
        region += .095*smooth(y,.35,.62)
    neckblend = (region-n0)/(n1-n0)
    arm=0
    if not four:
        arm = (1-smooth(y,belly*1.16,belly*1.81))*smooth(z,chest*.88,chest+.055)*smooth(abs(x),.01,.046)
        if name=='raptor':
            arm = np.maximum(arm,smooth(abs(x),.061,.105)*smooth(z,.083,.159))
        arm *= 1-smooth(z,n1-.015,n1+.025)
        for side,suffix in [(-1,'L'),(1,'R')]:
            assign('arm'+suffix,core*arm*(side*x>0))
    tailmix = smooth(haunch-z,.003,.09)
    # Interpolate by distance along the tail and limit the club to one link.
    along = np.interp(-Z, [-world[f'caudal{i}'][2] for i in range(links)], np.arange(links))
    if name=='anky':
        along = np.minimum(along*1.16,links-1)
    chain('caudal0',along,core*tailmix,links)
    chain('body',neckblend*5,core*(1-tailmix)*(1-arm),6)
    return refine_brachio(rest) if name == 'brachio' else rest

def airborne():
    # X spans the wings. Find the centre line and the shoulder plane from
    # the wing roots. A travelling flex at the outer fingers follows the
    # wing beat without pulling the beak and crest along with it.
    align(angles.get(name,0))
    x,y,z = points.T
    x -= (x.min()+x.max())*.5
    scale = 6.0/np.ptp(x)
    X = x*scale
    roots = (abs(X)>.26) & (abs(X)<.42)
    Y = (y - np.median(y[roots]))*scale
    Z = (z - np.median(z[roots]))*scale
    # Exclude the off-axis crest and bill from the right wing.
    wing = smooth(abs(X), .18,.53)*(1-smooth(Z,.02,.45))
    elbow = smooth(abs(X),.54,1.28)
    wrist = smooth(abs(X),1.24,2.08)
    finger = smooth(abs(X),2.02,2.88)
    for sign,suffix in [(-1,'L'),(1,'R')]:
        side = (X*sign>0)*wing
        assign('wing'+suffix,side*(1-elbow))
        assign('elbow'+suffix,side*(elbow-wrist))
        assign('wrist'+suffix,side*(wrist-finger))
        assign('finger'+suffix,side*finger)
    chain('body', (Z-.11)*5/.54,1-wing,6)
    # The original banking pose has the membranes almost vertical.
    # Level the surface while keeping the bill pointing forward.
    a = -1.28 + .83*smooth(Z,-.15,.72)
    return np.column_stack((X-.54*smooth(Z,.42,1.72),
                            np.cos(a)*Y - np.sin(a)*Z + .18 + .16*smooth(abs(X),.38,1.5),
                            np.sin(a)*Y + np.cos(a)*Z))

angles = {'pteranodon': 90}
rest = terrestrial() if not fly else airborne()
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
normal[np.linalg.norm(normal,axis=1)<1e-12]=[0,1,0]
normal /= np.linalg.norm(normal, axis=1, keepdims=True)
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
nodes.append(dict(name=name+"-life", mesh=0, skin=0))
material=dict(name=name,pbrMetallicRoughness=dict(baseColorTexture=dict(index=0),metallicRoughnessTexture=dict(index=1),metallicFactor=0,roughnessFactor=.95),normalTexture=dict(index=2,scale=.9))
images,textures=[],[]
res=1024 if name in ['compy','galli','raptor','pachy','pteranodon'] else 2048
for ext,size,quality in [('color',res,87),('orm',512,72),('normal',res//2,86)]:
    image=Image.open(name+'.'+ext)
    image.thumbnail((size, size), Image.Resampling.LANCZOS)
    buf = io.BytesIO()
    image.save(buf, "WEBP", quality=quality, method=5)
    textures.append(dict(extensions={"EXT_texture_webp": dict(source=len(images))}))
    images.append(dict(mimeType="image/webp", bufferView=add(buf.getvalue())))

doc = dict(asset=dict(version="2.0", generator="Fossil Valley / fit_studio.py"), scene=0,
           scenes=[dict(nodes=[0, len(joints)])], meshes=[dict(primitives=[primitive])],
           materials=[material], images=images, textures=textures, skins=[skin], nodes=nodes,
           extensionsUsed=["EXT_texture_webp"], extensionsRequired=["EXT_texture_webp"],
           accessors=accessors, bufferViews=views, buffers=[dict(byteLength=len(binary))])
header = json.dumps(doc, separators=(",", ":")).encode()
header += b" "*(-len(header) % 4)
target = models / (name + "-life.glb")
target.write_bytes(struct.pack("<4sIII4s", b"glTF", 2, 28+len(header)+len(binary), len(header), b"JSON")
                   + header + struct.pack("<I4s", len(binary), b"BIN\0") + binary)
print(target, target.stat().st_size)
