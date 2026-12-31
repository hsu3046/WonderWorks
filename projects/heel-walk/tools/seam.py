# SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
# Where the head of the first body goes on the second one: a plane that rises from the throat to the hair at the back of the neck.
# src/dressed.ts cuts both along the same plane.
THROAT, RISE = (-.045, 1.352), .53

def above(p):
    """Metres above the plane, for a point in Blender's axes: y runs to the back and z up."""
    return p[2] - THROAT[1] - RISE * (p[1] - THROAT[0])
