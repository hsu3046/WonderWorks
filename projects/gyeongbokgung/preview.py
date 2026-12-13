# SPDX-License-Identifier: GPL-3.0-only © 2026 AIB Inc.
import sys, time, bpy
from pathlib import Path
args=sys.argv[sys.argv.index('--')+1:]
out=Path(args[0]).resolve()
out.mkdir(exist_ok=True,parents=True)
s=bpy.context.scene
s.render.resolution_percentage=int(args[1])
if s.render.resolution_percentage>=200:
    # The throne hall uses up to 3,711 shadow pages at 4K.
    s.eevee.shadow_pool_size='1024'
s.eevee.taa_render_samples=int(args[2])
s.render.image_settings.file_format='JPEG'
s.render.image_settings.quality=96
for f in map(int,args[3:]):
    s.frame_set(f)
    s.render.filepath=str(out/f'{f:04}.jpg')
    start=time.monotonic()
    bpy.ops.render.render(write_still=True)
    print('Render',f,round(time.monotonic()-start,3),flush=True)
