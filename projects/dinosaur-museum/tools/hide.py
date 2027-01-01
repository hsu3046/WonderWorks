# SPDX-License-Identifier: GPL-3.0-only
"""Build seamless reptile hide channels. R scale relief, G folds, B mottling."""
from pathlib import Path
import numpy as np
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter
from PIL import Image

n = 512
rng = np.random.default_rng(71)
def field(sigma):
    x = gaussian_filter(rng.normal(size=(n,n)), sigma, mode='wrap')
    return x/x.std()
pixels = np.stack(np.meshgrid(np.arange(n),np.arange(n)), -1)
p = pixels + np.stack([field(6),field(9)],-1)*1.8
p[:,:,1] += field(22)*8
tree = cKDTree(rng.uniform(0,n,(3200,2)),boxsize=n)
d,indices = tree.query(p,2)
cell = np.exp(-d[:,:,0]**2/42) * .16 + rng.uniform(.52,.8,3200)[indices[:,:,0]]
height = cell * np.clip((d[:,:,1]-d[:,:,0])*.7,0,1)**.55
wrinkles = field(40)*.12+np.sin(p[:,:,1]*np.pi/16 + field(19)*1.5 + field(6)*.1)*.14
layers = [gaussian_filter(height,.49,mode='wrap')+field(.45)*.044, .5+wrinkles, .5+field(17)*.11+field(5)*.08+field(1)*.05]
Image.fromarray(np.uint8(np.clip(np.stack(layers,-1),0,1)*255)).save(Path(__file__).resolve().parents[1]/'public/terrain/scutes.png')
