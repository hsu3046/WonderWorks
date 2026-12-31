"""Shaded relief and 200 m contours for the cockpit's moving chart."""
# SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
from survey import OUT, relief

h=relief().reshape(2500,2,2500,2).mean((1,3))
z,x=np.gradient(gaussian_filter(h,1),20)
sun=(.91*x+z+.5)/np.sqrt(1+x*x+z*z)
occlusion=(gaussian_filter(h,18)-h)/460
shade=np.clip(.70+.37*sun-occlusion,.36,1.28)
contour=np.clip(1-np.abs((h/200+.5)%1-.5)*12,0,1)
shade*=1-.28*contour
colour=np.array([[83,110,77],[99,118,75],[119,139,98],[177,166,128],
                 [169,159,137],[191,187,176],[246,245,235],[255,255,255]])
stops=[500,900,1460,1810,2160,2500,3150,4100]
chart=np.stack([np.interp(h,stops,c) for c in colour.T],axis=-1)
chart=chart*shade[:,:,None]
for level in (557.75,563.75,797):
    chart[np.abs(h-level)<.14]=[39,132,160]
Image.fromarray(chart.clip(0,255).astype('u1')).save(OUT/'chart.webp',quality=91,method=5)
