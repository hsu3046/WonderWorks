# SPDX-License-Identifier: GPL-3.0-only
"""Bake an ambient visibility field, sunlight, animal anchors and the navigable volume."""
import argparse
import json
import zlib
from time import perf_counter

import numpy as np
from embreex.mesh_construction import TriangleMesh
from embreex.rtcore_scene import EmbreeScene
from scipy.ndimage import maximum_filter, minimum_filter

from geology import BOUNCE, EYES, Cave, OUT, Path, banks, bed, branch, middle, noise, roof, route, width
from corridor import bounds
from pack import Pack


def unit(v):
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-8)


def normals(p, f):
    # Angle-weighted normals keep small, sharp creases on otherwise smooth walls.
    a, b, c = (p[k] for k in f.T)
    n = unit(np.cross(b-a, c-a))
    result = np.zeros_like(p)
    for ix, u, v in [(0,b-a,c-a), (1,c-b,a-b), (2,a-c,b-c)]:
        weights = np.arccos(np.clip((unit(u)*unit(v)).sum(-1), -1., 1.))
        for j in range(3):
            result[:, j] += np.bincount(f[:, ix], weights*n[:, j], minlength=len(p))
    return unit(result)


def cast(scene, origins, directions):
    return scene.run(np.ascontiguousarray(origins, dtype='f'),
                     np.ascontiguousarray(np.broadcast_to(directions, origins.shape), dtype='f'),
                     query='DISTANCE')


def survey(scene, cave, vertices, faces):
    # Keep the original river bed for the fish and a second, swept volume
    # for the visitor. Both are measured from the complete rock formations.
    delta = .2
    x, s = np.meshgrid(np.arange(-36., 36.+.1, delta), np.arange(-10., 236.+.1, delta))
    datum = np.maximum(bed(s), np.where(s < 96., 0., -16.)) + 1.52
    p = np.stack([x,s,datum],-1).reshape(-1, 3)
    floor = datum - cast(scene, p, [0,0,-1]).reshape(x.shape)
    ceil = datum + cast(scene, p, [0,0,1]).reshape(x.shape)
    ceil = np.minimum(ceil, roof(s) + .5)
    # Horizontal probes close slivers inside boulders. A skull's worth of clearance
    # is added on all sides; vertical extremes are constrained in the browser.
    left,right = banks(s)
    outside = (x < left+.48) | (x > right-.48) | (floor < -35)
    blocked = outside.copy()
    for d in ((-1,0,0), (1,0,0), (0,1,0), (0,-1,0)):
        blocked |= cast(scene, p, d).reshape(x.shape) < .25
    blocked |= ((ceil - datum) < .29) | ((datum - floor) < .61)
    floor[blocked] = 44
    ceil[blocked] = -44
    floor = maximum_filter(floor, size=3)
    ceil = minimum_filter(ceil, size=3)
    habitat = np.stack([floor, ceil], axis=-1)
    cave.seeds['grid'] = [x.shape[1], x.shape[0], -36, -10, delta]
    limits = bounds(vertices, faces, datum, habitat, cave.seeds['grid'])
    center = np.rint((route(s[:, 0])+36.) / delta).astype(int)
    cuts = limits[np.arange(len(s)), center]
    inspect = (s[:, 0] > -6.) & (s[:, 0] < 234.)
    assert (cuts[inspect, 0] < cuts[inspect, 1]).all(), s[inspect, 0][cuts[inspect, 0] > cuts[inspect, 1]]
    # Delta coding improves transfer compression when served over HTTP.
    packed = np.rint(np.vstack([habitat,limits]) * 100.).astype('<i2')
    data = np.diff(packed, axis=1, prepend=np.zeros((len(packed), 1, 2), dtype='<i2'))
    (OUT / 'clearance.bin').write_bytes(zlib.compress(data.tobytes(),9))


def populate(scene, cave):
    rnd = cave.rng
    # Project ferns onto actual lit ledges, not the landscape hidden below boulders.
    s = rnd.uniform(1., 52., 5200)
    x = rnd.uniform(-1., 1., len(s)) * width(s)*.84 + middle(s)
    top = elevations_for_cast(s)
    positions = np.stack([x,s,top], -1)
    floor = top - cast(scene, positions, [0, 0, -1])
    # Ferns need a shelf, not just the apex of a needle or a vertical surface.
    spread = np.max([np.abs(floor - top + cast(scene,positions+d,[0,0,-1]))
                     for d in ([.155,0,0],[-.155,0,0],[0,.155,0],[0,-.155,0])],axis=0)
    fern = (floor > .07) & (floor < 10.6) & (np.abs(x-route(s)) > 2.18) & (top-floor > .3) & (spread < .32)
    for i in np.flatnonzero(fern):
        if s[i] > 40 and rnd.random() > .18:
            continue
        cave.seeds['ferns'].append([x[i],s[i],floor[i],rnd.uniform(.53,1.75)])
    tips = np.array(cave.seeds['drips'])
    river = np.where(tips[:,1] < 96.,0.,-16.)
    below = tips[:,2]-.06-cast(scene,tips-[0.,0.,.06],[0.,0.,-1])
    cave.seeds['drips'] = tips[(below < river) & (tips[:,2]>river+.4)].tolist()
    # Protruding roots and short insect silk filaments are suspended from first contact.
    for a,b in [(5.5, 158.), (10., 162.), (1.5, 166.), (-2., 171.2), (3.,171.), (2.,176.),
                (-6.,179.4),(-3.,182.),(-7.,186.),(-11.,191.)]:
        pts = rnd.normal([a,b,-14.8],[1.95,1.24,0.],(175,3))
        pts[:, 2] += cast(scene, pts, [0.,0.,1.])
        pts = pts[(pts[:, 2] < -7.) & (pts[:, 2] > -14.)]
        cave.seeds['larvae'].extend(pts.tolist())
    # Reuse the riparian plants in the western grotto and anchor the
    # glowworms on measured contact points along the low, winding ceiling.
    grove = np.random.default_rng(372)
    for s in grove.uniform(18.,37.,260):
        x = route(s)+branch(s)+grove.choice([-1,1])*grove.uniform(3.2,4.5)
        h = 4.-cast(scene,np.array([[x,s,4.]]),[0.,0.,-1])[0]
        if .04<h<2.7:
            cave.seeds['ferns'].append([x,s,h,grove.uniform(.86,2.15)])
    for q in [161.,164.,168.,173.,175.,178.]:
        s = grove.normal(q,.94,190)
        x = route(s)+branch(s)+grove.normal(np.sin(q)*1.75,1.32,len(s))
        pts = np.stack([x,s,np.full_like(x,-14.8)],-1)
        pts[:,2] += cast(scene,pts,[0.,0.,1.])
        cave.seeds['larvae'].extend(pts[(pts[:,2]<-7.)&(pts[:,2]>-14.)].tolist())
    for key in ('ferns','larvae','drips','roots'):
        cave.seeds[key] = np.round(cave.seeds[key], 3).tolist()
    # Root ribbon grass only in the lit shallows on measured, fairly level
    # shingle. Plant around the swimming lane and leave open breaks of gravel.
    for x,s in [(-2.7,8.4),(1.7,11.),(-3.7,15.),(5.,16.),(-1.9,19.8),(5.8,22.8),
                (-4.8,25.6),(2.6,26.9),(4.4,30.3),(-3.5,32.),(3.2,35.6),(1.6,39.5)]:
        starts=rnd.normal([x,s,-.01],[1.43,1.69,0.],(65,3))
        d=cast(scene,starts,[0.,0.,-1.])
        spread=np.max([np.abs(d-cast(scene,starts+offset,[0.,0.,-1.]))
                       for offset in [(.14,0.,0.),(-.14,0.,0.),(0.,.14,0.),(0.,-.14,0.)]],axis=0)
        places=(d>.58)&(d<5.3)&(spread<.15)&(np.abs(starts[:,0]-route(starts[:,1]))>1.14)
        for i in np.flatnonzero(places)[:9]:
            u,q,_=starts[i]
            size=min(rnd.uniform(.81,2.25),d[i]*1.35)
            cave.seeds['weeds'].append([u,q,-d[i]-.047,size])
    cave.seeds['weeds']=np.round(cave.seeds['weeds'],3).tolist()


def elevations_for_cast(s):
    return np.minimum(roof(s) - 3.4, np.where(s<7., 4.5, 11.8))


def skylight_depth(scene):
    # A static orthographic depth atlas shared by the sun, volumetric mist and caustics.
    # Each texel represents a sun ray defined by where it crosses the datum.
    maps = []
    for i, (x,s,r) in enumerate([(2.,26.,19.), (9.5,70.,13.), (-8.,128.,14.)]):
        delta = (np.arange(512)+.5)/256.-1.
        a, b = np.meshgrid(x+delta*r, s+delta*r)
        p = np.stack([a-.39*40., b+.24*40., np.full_like(a,40.)],-1).reshape(-1, 3)
        # The first obstruction is the nearest to the sky.
        y = 40. - cast(scene, p, [.39,-.24,-1.])
        # A sun ray reaching the exterior of a wall is not inside the shaft.
        ex,es,rx,rs=EYES[i]
        dz=40.-roof(es)
        radius = np.hypot((p[:,0]+dz*.39-ex)/(rx+2.),(p[:,1]-dz*.24-es)/(rs+2.))
        y = np.where((radius>1.21)|(y<-27.), 34., y)
        if s < 50:
            # Partially screen the outer aperture as sunlight filters through
            # the leafy crown. All points along each shaft inherit the same shade.
            u,v = p[:,0]+.39*14.,p[:,1]-.24*14.
            d = np.hypot((u+5.35)/7.4,(v-32.)/5.6)
            clump = noise(u*.89,v*.9)+noise(u*4.6,v*4.2)*.61
            y = np.where((d+clump*.43>.82)&(y<25.),25.,y)
        maps.append((np.clip(y+30., 0, 65.535)*1000.).astype('<u2'))
    delta = np.diff(np.concatenate(maps),prepend=np.uint16(0))
    (OUT / 'sun.bin').write_bytes(zlib.compress(delta.tobytes(),9))


def lighting(scene, p, n, samples):
    rng = np.random.default_rng(4902)
    ao = np.zeros(len(p), dtype='f')
    origin = p + n * .018
    # Cosine-weighted hemisphere. Blend two radii to keep detail near contacts
    # without blackening a narrow passage just because it has no sky.
    for i in range(samples):
        z = (i+.5)*2/samples-1.
        a = i*2.3999632297
        r = np.sqrt(1.-z*z)
        d = unit(n + np.array([np.sin(a)*r,np.cos(a)*r,z],dtype='f'))
        dist = cast(scene, origin, d)
        ao += .62*np.minimum(1., dist/2.1)**.52 + .38*np.minimum(1., dist/14.)**.8
    ao /= samples
    # Broad secondary sources model sky bounce around corners. Keep direction
    # for the high-frequency response in the runtime normal maps.
    strength = np.zeros_like(ao)
    weight = np.zeros_like(ao)
    for x,s,y,r in BOUNCE:
        ids = np.flatnonzero(abs(p[:, 1]-s) < r*3.2)
        q = origin[ids]
        u = q * 0. + [x,s,y]
        fall = 1. / (1.+np.sum((q-u)**2,axis=1)/(r*r))
        weight[ids] += fall
        count = max(2, samples//4)
        for _ in range(count):
            to = u - q + rng.normal(0., [1.4,1.4,1.1], (1,3))
            vis = (cast(scene,q,to) > .99).astype('f')
            strength[ids] += vis * fall / count
    # Contact shelter, bounced light visibility, mineral staining and wetness.
    stain = noise(p[:, 0]*.4, p[:, 1]*.4, p[:, 2]*.097)
    water = noise(p[:, 0]*1.48, p[:, 1]*1.48, p[:, 2]*.28)
    return np.column_stack([ao, strength / np.maximum(weight, .01),
                            .5+stain*.5, .5+water*.5])


def bake(cache, samples, chapter=None, survey_only=False):
    start = perf_counter()
    cave = Cave(cache)
    p,f,kinds = cave.assemble()
    print(f'{len(p):,} vertices and {len(f):,} triangles after {perf_counter()-start:.1f}s', flush=True)
    scene = EmbreeScene()
    triangles = TriangleMesh(scene, p, f)
    survey(scene, cave, p, f)
    if survey_only:
        print(f'Clearance measured in {perf_counter()-start:.1f}s')
        return
    populate(scene, cave)
    skylight_depth(scene)
    (OUT / 'cave.json').write_text(json.dumps(cave.seeds, separators=(',',':')) + '\n')
    print(f'Survey done in {perf_counter()-start:.1f}s', flush=True)
    regions=[(-20.,56.), (56.,106.), (106.,155.), (155.,192.), (192.,250.)]
    s = p[f,1].mean(axis=1)
    n = normals(p,f)
    if chapter is None:
        light = lighting(scene,p,n,samples)
    else:
        lo,hi=regions[chapter]
        ids=np.unique(f[(s>=lo)&(s<hi)])
        light=np.zeros((len(p),4))
        light[ids]=lighting(scene,p[ids],n[ids],samples)
    # Preserve a vertical material coordinate on the lips and thin drapery.
    # This reuses the channel occupied by dampness elsewhere.
    offset=0
    for kind,v,_ in cave.parts:
        if kind=='rim':
            light[offset:offset+len(v),3]=np.clip(1.-(v[:,2].max()-v[:,2])/.89,0.,1.)
        elif kind=='veil':
            t=np.repeat(np.linspace(0.,1.,29),236)
            light[offset:offset+len(v),3]=np.tile(t,2)
        offset+=len(v)
    del triangles
    print(f'Light done in {perf_counter()-start:.1f}s',flush=True)
    for num, (lo,hi) in enumerate(regions):
        if chapter is not None and chapter!=num:
            continue
        out = Pack()
        for kind in ('rock','bed','flow','rim','veil'):
            mask = (kinds == kind) & (s >= lo) & (s < hi)
            if not mask.any():
                continue
            ids, indices = np.unique(f[mask].ravel(), return_inverse=True)
            out.add(kind, p[ids], indices.reshape(-1,3), n[ids], light[ids])
        out.save(OUT / f'chamber-{num}.glb')
    print(f'Finished in {perf_counter()-start:.1f}s')


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('cache', type=Path)
    ap.add_argument('--samples', type=int, default=48)
    ap.add_argument('--survey', action='store_true', help='Update only the camera and wildlife map')
    ap.add_argument('--chapter', type=int, choices=range(5), help='Rebuild just one group after a local edit')
    args = ap.parse_args()
    bake(args.cache, args.samples, args.chapter, args.survey)
