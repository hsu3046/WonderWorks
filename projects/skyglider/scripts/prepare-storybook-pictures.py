# SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc. https://www.aib.vote
"""Cut the painted wildflowers out of their magenta ground and derive a normal map from the painted bark.

blender -b --factory-startup -P scripts/prepare-storybook-pictures.py -- <folder with flowers.png and bark.png>
Writes flowers-key.png and bark-normal.png next to them; convert with cwebp (see docs/skyglider/STORYBOOK_WORLD.md).
"""
import os
import sys

import bpy
import numpy as np

H = os.path.join(sys.argv[sys.argv.index('--') + 1], '')

def load(p):
    i=bpy.data.images.load(p);i.colorspace_settings.name='Non-Color';w,h=i.size;a=np.empty(w*h*4,dtype=np.float32);i.pixels.foreach_get(a);return a.reshape(h,w,4)
def save(a,p):
    h,w=a.shape[:2];i=bpy.data.images.new('o',w,h,alpha=True);i.colorspace_settings.name='Non-Color';i.alpha_mode='CHANNEL_PACKED';i.pixels.foreach_set(a.astype(np.float32).ravel());i.filepath_raw=p;i.file_format='PNG';i.save()
f=load(H+'flowers.png');r,g,b=f[...,0],f[...,1],f[...,2]
# Magenta has g=0, r=b=1: its share is how far both exceed green, judged against the paint.
share=np.clip(np.minimum(r,b)-g,0,1)
lavender=(b>r+.04)
key=np.where(lavender,np.clip((share-.55)/.35,0,1),np.clip((share-.12)/.45,0,1))
alpha=1-key
rgb=np.stack([r,g,b],-1);bg=np.array([1,0,1])
un=(rgb-key[...,None]*bg)/np.maximum(alpha[...,None],.12)
un=np.clip(un,0,1)
# leftover pink spill on translucent grass
spill=np.clip(np.minimum(un[...,0],un[...,2])-un[...,1],0,1)*(~lavender)
un[...,0]-=spill*.8*(un[...,2]>un[...,1]);un[...,2]-=spill*.9
solid=(alpha>.55).astype(np.float32);col=un*solid[...,None];wt=solid.copy()
for s in (1,2,4,8,16,32):
    c2=col.copy();w2=wt.copy()
    for ax,d in ((0,s),(0,-s),(1,s),(1,-s)):
        c2+=np.roll(col,d,ax);w2+=np.roll(wt,d,ax)
    fill=wt<=0;m=np.maximum(w2,1e-6)
    col=np.where(fill[...,None],c2/m[...,None],col);wt=np.where(fill,(w2>0).astype(np.float32),wt)
out=np.concatenate([np.clip(col,0,1),alpha[...,None]],-1)
ys=np.where(alpha.max(1)>.6)[0];print('FLOWER rows',ys.min(),ys.max(),f.shape)
print('cols',[ (int(np.where(alpha[:,q*f.shape[1]//4:(q+1)*f.shape[1]//4].max(0)>.6)[0].min()),int(np.where(alpha[:,q*f.shape[1]//4:(q+1)*f.shape[1]//4].max(0)>.6)[0].max())) for q in range(4)])
save(out[ys.min():],H+'flowers-key.png')
k=load(H+'bark.png');lum=k[...,:3]@np.array([.3,.59,.11])
def blur(a,n):
    for _ in range(n):a=(a+np.roll(a,1,0)+np.roll(a,-1,0)+np.roll(a,1,1)+np.roll(a,-1,1))/5
    return a
hgt=blur(lum,3)*.6+blur(lum,24)*.4
dx=(np.roll(hgt,-1,1)-np.roll(hgt,1,1))*9;dy=(np.roll(hgt,-1,0)-np.roll(hgt,1,0))*9
n=np.stack([-dx,-dy,np.ones_like(dx)],-1);n/=np.linalg.norm(n,axis=-1,keepdims=True)
save(np.concatenate([n*.5+.5,np.ones_like(dx)[...,None]],-1),H+'bark-normal.png')
