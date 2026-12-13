"""Headless, isolated scene generation. All textures will be packed into the .blend."""
# SPDX-License-Identifier: GPL-3.0-only © 2026 AIB Inc.
import bpy,sys
from pathlib import Path
if not bpy.app.background or '--factory-startup' not in sys.argv:
    raise RuntimeError('Use a new background process with --factory-startup')
destination=Path(sys.argv[sys.argv.index('--')+1]).resolve()/'Gyeongbokgung.blend'
if destination.exists():
    raise FileExistsError(destination)
bpy.ops.wm.read_factory_settings(use_empty=True)
sys.path.insert(0,str(Path(__file__).resolve().parent))
from studio import *
surfaces()
print('Pigments ready',flush=True)
from court import *
from film import setup,save
collection('00 · Court and terraces (조정·월대)')
stonefield()
terrace(1,26.26,-33.94,21.84,0,1.54)
terrace(2,21.59,-27.66,17.41,1.54,3)
incense()
gates()
hall()
from figures import attendance,swifts
from landscape import grounds,wards,grove
attendance()
swifts()
grounds()
wards()
grove()
from pond import garden,pavilion
garden()
pavilion()
from landscape import beyond_walls
beyond_walls()
from horizon import horizons
horizons()
setup()
save('Gyeongbokgung.blend')
