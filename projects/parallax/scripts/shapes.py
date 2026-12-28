# SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
"""Vertex clustering and quantization for NASA 3D printable asteroid models."""
from pathlib import Path
import struct,sys,math
def assemble(num,verts,faces):
    # The NASA print files for these two objects contain opposing shells
    # laid flat on the same bed. Find both components, then align their rims.
    parents=list(range(len(verts)))
    def root(i):
        while parents[i]!=i:
            parents[i]=parents[parents[i]]
            i=parents[i]
        return i
    for a,b,c in faces:
        parents[root(b)]=root(a)
        parents[root(c)]=root(a)
    parts={}
    for i in range(len(verts)):parts.setdefault(root(i),[]).append(i)
    assert len(parts)==2
    pts=list(verts)
    a,b=sorted(parts.values(),key=lambda g:sum(pts[i][1] for i in g)/len(g))
    base=-7.5934 if num==25143 else -1.8224
    A,B=([i for i in g if pts[i][2]<base+.014] for g in (a,b))
    def xy(i):return complex(*pts[i][:2])
    def mirror(i):return xy(i).conjugate()*(1 if num==25143 else -1)
    r=complex(1,0) if num==25143 else complex(math.cos(-.267),math.sin(-.267))
    t=sum(map(xy,A))/len(A)-r*sum(map(mirror,B))/len(B)
    for _ in range(6):
        source=list(map(mirror,B))
        dest=list(map(xy,A))
        pairs=[(x,min(dest,key=lambda y:abs(y-(r*x+t)))) for x in source]
        pairs=[(x,y) for x,y in pairs if abs(r*x+t-y)<.22]
        x0=sum(x for x,y in pairs)/len(pairs)
        y0=sum(y for x,y in pairs)/len(pairs)
        z=sum((y-y0)*(x-x0).conjugate() for x,y in pairs)
        r=z/abs(z);t=y0-r*x0
    print('rim error',num,sum(abs(r*x+t-y) for x,y in pairs)/len(pairs))
    faces=[f for f in faces if max(pts[j][2] for j in f)>base+.014]
    fixed=[(x,y,z-base) for x,y,z in pts]
    for i in b:
        q=mirror(i)*r+t
        fixed[i]=(q.real,q.imag,base-pts[i][2])
    for i in B:
        j=min(A,key=lambda j:math.dist(fixed[j],fixed[i]))
        if math.dist(fixed[j],fixed[i])<.15:fixed[i]=fixed[j]
    return fixed,faces

out=bytearray()
for num in [4,101955,433,25143,4179,216]:
    data=Path(sys.argv[1],str(num)+'.stl').read_bytes()
    assert (len(data)-84)==50*struct.unpack_from('<I',data,80)[0]
    verts={}
    faces=[]
    for row in struct.iter_unpack('<12x9f2x',data[84:]):
        faces.append(tuple(verts.setdefault(row[i:i+3],len(verts)) for i in (0,3,6)))
    if num in [433,25143]:verts,faces=assemble(num,verts,faces)
    mid=[(min(x)+max(x))/2 for x in zip(*verts)]
    radius=max(math.dist(v,mid) for v in verts)
    volume=0
    pts=list(verts)
    for a,b,c in faces:
        x,y,z=pts[a];u,v,w=pts[b];l,m,n=pts[c]
        volume+=(x*(v*n-w*m)+y*(w*l-u*n)+z*(u*m-v*l))/6
    print('extent',num,radius/(abs(volume)*3/(4*math.pi))**(1/3))
    scale=110 if len(verts)>50000 else 2000
    pooled={}
    indices=[]
    for v in verts:
        q=[(v[i]-mid[i])/radius for i in range(3)]
        key=tuple(round(x*scale) for x in q)
        a=pooled.setdefault(key,[len(pooled),0,0,0,0])
        indices.append(a[0])
        for i in range(3):a[i+1]+=q[i]
        a[4]+=1
    tris=[(indices[a],indices[b],indices[c]) for a,b,c in faces if len({indices[a],indices[b],indices[c]})==3]
    print(num,len(verts),len(pooled),len(tris))
    out.extend(struct.pack('<3I',num+20000000,len(pooled),len(tris)))
    for _,x,y,z,count in pooled.values():
        out.extend(struct.pack('<3h',*[round(a/count*32767) for a in [x,y,z]]))
    for tri in tris:out.extend(struct.pack('<3I',*tri))
Path('public/shapes.bin').write_bytes(out)
