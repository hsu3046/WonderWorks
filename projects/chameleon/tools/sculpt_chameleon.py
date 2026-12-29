#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
"""Build the source mesh and bind landmarks for the macro view.

Coordinates before recentering are in model units. Y points to the tail,
Z is up, and the top of the supporting twig lies at Z = 0.

Run with:
  /Applications/Blender.app/Contents/MacOS/Blender --background --python tools/sculpt_chameleon.py -- \
    work/raw_chameleon.glb work/joints_meta.json
"""
import json
import math
import os
import sys
import bpy
import bmesh
import numpy as np
from mathutils import Vector


def parse_args() -> tuple[str, str]:
    args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    if len(args) < 2:
        raise SystemExit('Usage: blender --background --python sculpt_chameleon.py -- <out.glb> <joints_meta.json>')
    out_glb = os.path.abspath(args[0])
    out_meta = os.path.abspath(args[1])
    os.makedirs(os.path.dirname(out_glb), exist_ok=True)
    os.makedirs(os.path.dirname(out_meta), exist_ok=True)
    return out_glb, out_meta


def make_mesh_object(name: str, verts, faces) -> bpy.types.Object:
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    return obj


def add_loft(
    name: str,
    rings: list[list[tuple[float, float, float]]],
    cap_start: bool = True,
    cap_end: bool = True,
) -> bpy.types.Object:
    n_rings = len(rings)
    n_seg = len(rings[0])
    verts = []
    for ring in rings:
        verts.extend(ring)

    faces = []
    for i in range(n_rings - 1):
        r0 = i * n_seg
        r1 = (i + 1) * n_seg
        for j in range(n_seg):
            jn = (j + 1) % n_seg
            faces.append((r0 + j, r0 + jn, r1 + jn, r1 + j))

    if cap_start:
        c = np.mean(np.array(rings[0]), axis=0)
        ci = len(verts)
        verts.append((float(c[0]), float(c[1]), float(c[2])))
        for j in range(n_seg):
            jn = (j + 1) % n_seg
            faces.append((ci, jn, j))

    if cap_end:
        c = np.mean(np.array(rings[-1]), axis=0)
        ci = len(verts)
        verts.append((float(c[0]), float(c[1]), float(c[2])))
        base = (n_rings - 1) * n_seg
        for j in range(n_seg):
            jn = (j + 1) % n_seg
            faces.append((ci, base + j, base + jn))

    obj = make_mesh_object(name, verts, faces)
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(obj.data)
    bm.free()
    return obj


def add_tube(
    name: str,
    points: list[Vector],
    radii: list[tuple[float, float]],
    n_seg: int = 16,
    cap_start: bool = True,
    cap_end: bool = True,
) -> bpy.types.Object:
    rings = []
    prev_up = Vector((0.0, 0.0, 1.0))
    for i, p in enumerate(points):
        if i == 0:
            tan = (points[1] - points[0]).normalized()
        elif i == len(points) - 1:
            tan = (points[-1] - points[-2]).normalized()
        else:
            tan = (points[i + 1] - points[i - 1]).normalized()

        right = tan.cross(prev_up)
        if right.length < 1e-4:
            alt = Vector((1.0, 0.0, 0.0)) if abs(tan.x) < 0.8 else Vector((0.0, 1.0, 0.0))
            right = tan.cross(alt)
        right.normalize()
        up = right.cross(tan).normalized()
        prev_up = up

        rx, rz = radii[i]
        ring = []
        for j in range(n_seg):
            ang = 2.0 * math.pi * j / n_seg
            offset = right * (math.cos(ang) * rx) + up * (math.sin(ang) * rz)
            v = p + offset
            ring.append((v.x, v.y, v.z))
        rings.append(ring)

    return add_loft(name, rings, cap_start=cap_start, cap_end=cap_end)


# Slope the spine from the raised throat toward the base of the tail.
def torso_profile(u: float) -> tuple[float, float, float, float]:
    """Return (center_z, dorsal_h, ventral_d, half_w) along trunk u in [0=occiput/neck, 1=pelvis]."""
    arch = math.sin(math.pow(max(0.0, min(1.0, u)), 0.85) * math.pi)
    # Soft cervical transition (no harsh pinching notch)
    neck_dip = 0.015 * math.exp(-((u - 0.08) / 0.10) ** 2)
    center_z = 0.232 + 0.008 * math.sin(u * math.pi) - 0.074 * (u ** 1.35) - neck_dip * 0.4
    dorsal_h = 0.053 + 0.093 * (arch ** 0.84) - neck_dip
    ventral_d = 0.044 + 0.065 * (math.sin(math.pow(u, 0.78) * math.pi) ** 0.85)
    # Leaf-like lateral compression (-28% narrower than v3!)
    half_w = 0.031 + 0.031 * (arch ** 0.76)
    return center_z, max(0.024, dorsal_h), ventral_d, half_w


def build_torso_and_neck() -> bpy.types.Object:
    """Laterally compressed leaf-shaped chameleon torso with subtle ribs and smooth sacro-caudal taper."""
    n_len = 40
    n_seg = 30
    rings = []
    # y: -0.235 (neck behind skull) -> +0.205 (pelvis/cloaca)
    for i in range(n_len):
        u = i / (n_len - 1)
        y = -0.235 + u * 0.440
        center_z, dorsal_h, ventral_d, half_w = torso_profile(u)
        body_env = math.sin(math.pow(u, 0.88) * math.pi)
        rib = 1.0 + 0.022 * math.sin(u * math.pi * 10.0) * (body_env ** 1.4)

        ring = []
        for j in range(n_seg):
            theta = 2.0 * math.pi * j / n_seg  # 0 = dorsal keel (+Z), pi = ventral keel (-Z)
            sin_t = math.sin(theta)
            cos_t = math.cos(theta)

            if cos_t > 0:
                keel_pinch = 1.0 - (cos_t ** 1.55) * 0.52
                z_off = (cos_t ** 0.90) * dorsal_h
            else:
                # Crisp continuous ventral keel (no bulging belly flap!)
                keel_pinch = 1.0 - ((-cos_t) ** 1.85) * 0.34
                z_off = -((-cos_t) ** 0.95) * ventral_d

            # Subtle scapular & pelvic muscle relief
            shoulder_swell = 0.006 * math.exp(-((u - 0.19) / 0.08) ** 2) * (abs(sin_t) ** 1.5)
            hip_swell = 0.006 * math.exp(-((u - 0.84) / 0.08) ** 2) * (abs(sin_t) ** 1.5)

            x = sin_t * (half_w * keel_pinch * rib + shoulder_swell + hip_swell)
            z = center_z + z_off
            ring.append((x, y, z))
        rings.append(ring)

    return add_loft('Torso', rings)


def build_veiled_head_and_casque() -> list[bpy.types.Object]:
    """Crisp Veiled Chameleon skull with laterally thin triangular casque, occipital lobe bridge,
    orbital socket rim, snout canthal ridge, and clean continuous gular throat line."""
    parts = []

    # 1. Unified Cranium + Thin Triangular Veiled Casque (y: -0.405 snout tip -> -0.185 occipital rear)
    n_len = 32
    n_seg = 28
    rings = []
    for i in range(n_len):
        u = i / (n_len - 1)
        y = -0.405 + u * 0.220

        # Narrow crisp triangular skull widening to orbital/temporal plane then tapering into occipital lobes
        if u < 0.68:
            w = 0.009 + 0.043 * ((u / 0.68) ** 0.76)
        else:
            t_back = (u - 0.68) / 0.32
            w = 0.052 * (1.0 - 0.42 * (t_back ** 1.25))

        # Tall, laterally razor-thin Veiled Chameleon triangular casque sweeping backward
        casque_env = math.exp(-(((u - 0.84) / 0.23) ** 2)) * float(np.clip((u - 0.28) / 0.34, 0.0, 1.0))
        h_top = 0.009 + 0.040 * (math.sin(u * math.pi * 0.88) ** 0.78) + 0.146 * casque_env

        # Clean angular jaw & tight gular throat line (blends smoothly into chest without dangling flap)
        gular_env = math.sin(min(1.0, u / 0.96) * math.pi * 0.88)
        h_bot = 0.014 + 0.056 * (gular_env ** 0.82) + 0.032 * u

        cz = 0.270 + 0.010 * u - 0.008 * ((1.0 - u) ** 2)
        brow = 0.009 * math.exp(-((u - 0.45) / 0.12) ** 2)

        ring = []
        for j in range(n_seg):
            theta = 2.0 * math.pi * j / n_seg
            sin_t = math.sin(theta)
            cos_t = math.cos(theta)

            if cos_t > 0:
                # Very narrow knife-like Veiled casque fin in front view!
                fin_pinch = 0.28 + 0.45 * casque_env
                pinch = 1.0 - (cos_t ** 1.35) * min(0.76, fin_pinch)
                ridge = brow * math.exp(-((abs(abs(sin_t) - 0.76)) / 0.20) ** 2)
                z = cz + (cos_t ** 0.92) * h_top + ridge
            else:
                pinch = 1.0 - ((-cos_t) ** 1.75) * 0.28
                z = cz + cos_t * h_bot

            x = sin_t * w * pinch

            # Subtle flat socket plane centered at u = 0.47 (y ~ -0.302) for large conical eye turrets
            sock_u = math.exp(-((u - 0.47) / 0.11) ** 2)
            sock_a = math.exp(-((abs(sin_t) - 0.96) / 0.22) ** 2) * math.exp(-((cos_t - 0.08) / 0.32) ** 2)
            x *= 1.0 - 0.12 * sock_u * sock_a

            ring.append((x, y, z))
        rings.append(ring)

    parts.append(add_loft('CraniumCasque', rings))

    # 2. Embedded Bony Skull Ridges (canthal -> supraorbital -> lateral temporal -> casque sagittal rim)
    for side in (-1.0, 1.0):
        crest_pts = [
            Vector((side * 0.006, -0.392, 0.270)),
            Vector((side * 0.019, -0.348, 0.285)),
            Vector((side * 0.032, -0.302, 0.304)),
            Vector((side * 0.028, -0.258, 0.324)),
            Vector((side * 0.018, -0.222, 0.390)),
            Vector((side * 0.004, -0.215, 0.439)),
        ]
        crest_r = [(0.006, 0.006), (0.009, 0.009), (0.011, 0.010), (0.010, 0.010), (0.008, 0.008), (0.005, 0.006)]
        parts.append(add_tube(f'SkullCrest_{"L" if side > 0 else "R"}', crest_pts, crest_r, n_seg=10))

        # Raised bony orbital ring framing the turret eye socket
        eye_center = Vector((side * 0.031, -0.302, 0.280))
        rim_pts = []
        rim_r = []
        for k in range(13):
            ang = (k / 12) * math.pi * 2.0
            ry = math.cos(ang) * 0.030
            rz = math.sin(ang) * 0.028
            rim_pts.append(eye_center + Vector((side * 0.004, ry, rz)))
            rim_r.append((0.0065, 0.0065))
        parts.append(add_tube(f'OrbitalRim_{"L" if side > 0 else "R"}', rim_pts, rim_r, n_seg=8, cap_start=False, cap_end=False))

    # 3. Smooth Occipital & Cervical Bridge (eliminates harsh tearing V-notch behind the casque!)
    neck_pts = [
        Vector((0.0, -0.258, 0.264)),
        Vector((0.0, -0.218, 0.229)),
        Vector((0.0, -0.172, 0.220)),
    ]
    neck_r = [(0.028, 0.038), (0.035, 0.065), (0.037, 0.070)]
    parts.append(add_tube('CervicalBridge', neck_pts, neck_r, n_seg=14))

    return parts


def tail_centerline(u: float) -> tuple[float, float, float, float]:
    """Return (y, z, r_w, r_h) along muscular prehensile tail u in [0, 1]."""
    y = 0.195 + u * 0.74
    # Smooth continuation from pelvis height (~0.238) into a graceful arch
    z = 0.158 - 0.032 * u
    # Muscular oval cross-section with blunt rounded prehensile tip (never a needle point!)
    taper = (1.0 - 0.78 * (u ** 0.85))
    r_w = 0.029 * taper + 0.0015
    r_h = 0.040 * taper + 0.001
    return y, z, r_w, r_h


def build_tail() -> bpy.types.Object:
    """Muscular, laterally-oval prehensile tail ending in a rounded gripping tip."""
    pts = []
    radii = []
    n_pts = 85
    for i in range(n_pts):
        u = i / (n_pts - 1)
        y, z, rw, rh = tail_centerline(u)
        pts.append(Vector((0.0, y, z)))
        radii.append((rw, rh))
    return add_tube('Tail', pts, radii, n_seg=18)


def build_crest_spines() -> list[bpy.types.Object]:
    """Uniform, discrete conical dorsal crest tubercles continuing onto the proximal third of the tail,
    plus cleanly seated gular crest beads along the chin & throat."""
    parts = []

    # Dorsal crest along trunk
    n_dorsal = 32
    for i in range(n_dorsal):
        u = 0.06 + (i / (n_dorsal - 1)) * 0.91
        y = -0.235 + u * 0.440
        cz, dh, _, _ = torso_profile(u)
        z_top = cz + dh
        s = (0.47 + 0.56 * math.sin(u * math.pi)) * (1 + 0.14 * math.sin(i * 2.54))
        p0 = Vector((0.0, y, z_top - 0.012))
        p1 = Vector((0.0, y + 0.003 * s, z_top + 0.009 * s))
        p2 = Vector((0.0, y + 0.006 * s, z_top + 0.015 * s))
        parts.append(
            add_tube(
                f'DorsalSpine_{i}',
                [p0, p1, p2],
                [(0.0056 * s, 0.0072 * s), (0.0034 * s, 0.0044 * s), (0.0014, 0.0016)],
                n_seg=8,
            )
        )

    # Dorsal crest continuation along proximal third of tail (authentic anatomy!)
    n_tail_crest = 9
    for i in range(n_tail_crest):
        u = 0.02 + (i / (n_tail_crest - 1)) * 0.30
        y, z, _, rh = tail_centerline(u)
        s = 0.56 * (1.0 - i / n_tail_crest) + 0.18
        z_top = z + rh
        p0 = Vector((0.0, y, z_top - 0.009))
        p1 = Vector((0.0, y + 0.003 * s, z_top + 0.010 * s))
        parts.append(add_tube(f'TailSpine_{i}', [p0, p1], [(0.0050 * s, 0.0062 * s), (0.0014, 0.0016)], n_seg=8))

    # Gular crest beads seated deeply along chin & throat
    n_gular = 12
    for i in range(n_gular):
        u_g = i / (n_gular - 1)
        y = -0.358 + u_g * 0.190
        if y < -0.205:
            u_h = max(0.0, min(1.0, (y + 0.405) / 0.220))
            cz = 0.270 + 0.010 * u_h - 0.008 * ((1.0 - u_h) ** 2)
            h_bot = 0.014 + 0.056 * (math.sin(min(1.0, u_h / 0.96) * math.pi * 0.88) ** 0.82) + 0.032 * u_h
            z_surface = cz - h_bot
        else:
            u_t = max(0.0, min(1.0, (y + 0.235) / 0.440))
            cz, _, vd, _ = torso_profile(u_t)
            z_surface = cz - vd
        s = 0.55 + 0.42 * math.sin(u_g * math.pi)
        p0 = Vector((0.0, y, z_surface + 0.012))
        p1 = Vector((0.0, y + 0.001, z_surface - 0.0055 * s))
        parts.append(add_tube(f'GularSpine_{i}', [p0, p1], [(0.0052 * s, 0.0060 * s), (0.0016, 0.0018)], n_seg=8))

    return parts


def build_arboreal_limb_and_c_clamp(is_front: bool, side: float) -> tuple[list[bpy.types.Object], dict[str, list[float]]]:
    """Stagger the grips on the bough. The two bundles pass down opposite sides."""
    tag = f'{"F" if is_front else "R"}_{"L" if side > 0 else "R"}'
    parts = []
    sign = -1 if is_front else 1
    root_y = sign * 0.151
    root_z = 0.205 if is_front else 0.148
    shoulder = Vector((side * 0.048, root_y, root_z))
    elbow = Vector((side * 0.086, sign * 0.089, 0.091 if is_front else 0.116))
    wrist = Vector((side * 0.014, sign * 0.177 - side * 0.034, 0.012))
    root_in = Vector((side * 0.026, root_y, root_z + 0.018))
    upper_mid = shoulder.lerp(elbow, 0.48) + Vector((side * 0.009, 0.005 * sign, 0))
    lower_mid = elbow.lerp(wrist, 0.43) + Vector((side * 0.007, -0.006 * sign, -0.009))
    parts.append(add_tube(f'Limb_{tag}', [root_in, shoulder, upper_mid,
        elbow.lerp(upper_mid, 0.16), elbow, elbow.lerp(lower_mid, 0.20), lower_mid, wrist],
        [(0.033, 0.035), (0.028, 0.032), (0.023, 0.027 if is_front else 0.032),
         (0.019, 0.021), (0.018, 0.019), (0.018, 0.019), (0.019, 0.021), (0.012, 0.013)], n_seg=20))

    for outer, count in ((True, 2 if is_front else 3), (False, 3 if is_front else 2)):
        d = side if outer else -side
        width = 0.006 * count
        def pad(x, z):
            return Vector((x * d, wrist.y - 0.004, z))
        points = [wrist, pad(0.023, 0.003), pad(0.038, -0.008),
                  pad(0.047, -0.022), pad(0.050, -0.038)]
        parts.append(add_tube(f'Palm_{tag}', points,
            [(0.012, 0.011), (width, 0.011), (width, 0.010), (width * 0.88, 0.009), (width * 0.75, 0.007)]))
        for k in range(count):
            spread = (k - (count - 1) * 0.5) * 0.010
            off = Vector((0, spread, 0))
            digit = [points[-2] + off, pad(0.052, -0.039) + off,
                     pad(0.050, -0.052 + 0.002 * k) + off, pad(0.043, -0.061 + 0.002 * k) + off]
            parts.append(add_tube(f'Digit_{tag}_{k}', digit,
                [(0.0054, 0.006), (0.0053, 0.006), (0.0042, 0.0045), (0.0014, 0.0014)], n_seg=10))

    joint_info = {
        'hip': [shoulder.x, shoulder.y, shoulder.z],
        'elbow': [elbow.x, elbow.y, elbow.z],
        'wrist': [wrist.x, wrist.y, wrist.z],
        'toe': [wrist.x, wrist.y - 0.008, wrist.z - 0.051],
    }
    return parts, joint_info


def apply_heterogeneous_scales_and_masks(obj: bpy.types.Object) -> None:
    """Crisp heterogeneous chameleon scalation (dense fine beads + larger tubercle rosettes +
    clean mouth seam + nostrils + skin folds) and anatomical UV mask vertex colors."""
    mesh = obj.data
    n = len(mesh.vertices)
    coords = np.empty(n * 3, dtype=np.float32)
    normals = np.empty(n * 3, dtype=np.float32)
    mesh.vertices.foreach_get('co', coords)
    mesh.vertices.foreach_get('normal', normals)
    co = coords.reshape(n, 3)
    no = normals.reshape(n, 3)

    x, y, z = co[:, 0], co[:, 1], co[:, 2]
    ax = np.abs(x)

    # Organic domain warp
    wx = x + 0.0036 * np.sin(y * 83.0 + z * 57.0)
    wy = y + 0.0036 * np.sin(z * 77.0 + x * 63.0)
    wz = z + 0.0036 * np.sin(x * 79.0 - y * 69.0)

    def crisp_beads(px, py, pz, freq):
        # 5-wave quasicrystalline cellular field -> tightly packed rounded reptile pebble scales
        d1 = np.cos((px * 0.809 + py * 0.500 + pz * 0.309) * freq)
        d2 = np.cos((-px * 0.309 + py * 0.809 + pz * 0.500) * freq + 1.1)
        d3 = np.cos((px * 0.500 - py * 0.309 + pz * 0.809) * freq + 2.3)
        d4 = np.cos((px * 0.577 + py * 0.577 - pz * 0.577) * freq + 3.7)
        d5 = np.cos((px * 0.250 - py * 0.720 - pz * 0.648) * freq + 4.9)
        raw = (d1 + d2 + d3 + d4 + d5) * 0.2
        return np.clip((raw + 0.26) / 1.05, 0.0, 1.0) ** 2.1

    is_head = np.clip((-y - 0.21) / 0.14, 0.0, 1.0)
    is_casque = is_head * np.clip((z - 0.31) / 0.08, 0.0, 1.0)
    is_dorsal = np.clip((z - 0.31) / 0.07, 0.0, 1.0) * np.exp(-((ax / 0.025) ** 2))
    is_limb = np.clip((ax - 0.042) / 0.026, 0.0, 1.0)
    is_claw = np.clip((-0.038 - z) / 0.022, 0.0, 1.0)

    # Dense fine micro-beads across entire body + occasional larger domed tubercle scales on flanks/casque
    fine_beads = crisp_beads(wx, wy, wz, 860.0)
    rosettes = crisp_beads(wx + 0.017, wy - 0.011, wz + 0.009, 360.0) ** 2.4
    casque_plates = crisp_beads(wx, wy, wz, 240.0)

    scale_disp = (
        fine_beads * 0.00105 * (1.0 - 0.40 * is_casque)
        + rosettes * 0.00135 * (0.45 + 0.55 * is_head + 0.40 * is_dorsal)
        + casque_plates * 0.00175 * is_casque
    ) * (1.0 - is_claw * 0.92)

    # Subtle axillary & neck skin folds (clean, never lumpy clay)
    neck_zone = np.exp(-(((y + 0.222) / 0.026) ** 2)) * np.clip((0.30 - z) / 0.06, 0.0, 1.0)
    neck_folds = -0.0014 * np.abs(np.sin(y * 220.0 + z * 24.0)) * neck_zone

    shoulder_zone = np.exp(-(((y + 0.148) / 0.030) ** 2)) * np.exp(-(((ax - 0.036) / 0.018) ** 2))
    hip_zone = np.exp(-(((y - 0.140) / 0.030) ** 2)) * np.exp(-(((ax - 0.034) / 0.018) ** 2))
    joint_folds = -0.0012 * (np.sin(z * 230.0) * 0.5 + 0.5) * (shoulder_zone + hip_zone)

    # Crisp recessed labial mouth seam bordered by subtle raised lip edges
    mouth_t = np.clip((y + 0.402) / 0.145, 0.0, 1.0)
    mouth_z = 0.258 - 0.016 * (mouth_t ** 1.15)
    mouth_zone = (
        np.clip((-y - 0.256) / 0.018, 0.0, 1.0)
        * np.clip((y + 0.402) / 0.012, 0.0, 1.0)
    )
    dz_mouth = z - mouth_z
    mouth_groove = -0.0012 * mouth_zone * np.exp(-((dz_mouth / 0.0038) ** 2))
    lip_rim = 0.0016 * mouth_zone * (
        np.exp(-(((dz_mouth - 0.007) / 0.004) ** 2)) + np.exp(-(((dz_mouth + 0.007) / 0.004) ** 2))
    )

    # Recessed nostrils near snout tip
    nostril_l = np.exp(-(((x - 0.010) ** 2 + (y + 0.376) ** 2 + (z - 0.278) ** 2) / (0.0048 ** 2)))
    nostril_r = np.exp(-(((x + 0.010) ** 2 + (y + 0.376) ** 2 + (z - 0.278) ** 2) / (0.0048 ** 2)))
    nostril_dent = -0.0038 * (nostril_l + nostril_r)

    # Faint anatomical ribcage undulations along mid-flanks
    rib_zone = np.exp(-(((y + 0.01) / 0.13) ** 2)) * np.exp(-(((z - 0.265) / 0.05) ** 2)) * (1.0 - is_limb)
    rib_disp = 0.0009 * np.sin(y * 135.0) * rib_zone

    total_disp = scale_disp + neck_folds + joint_folds + mouth_groove + lip_rim + nostril_dent + rib_disp
    co_new = co + no * total_disp[:, None]
    mesh.vertices.foreach_set('co', co_new.ravel())
    mesh.update()

    # Anatomical Mask Color Attribute (R=countershade+lateral band, G=vertical bars, B=crests/claws/scales)
    dorsal_grad = np.clip((0.34 - z) / 0.22, 0.0, 1.0)
    lat_stripe = (
        np.exp(-(((z - 0.196 + 0.17 * y) / 0.012) ** 2))
        * np.exp(-(((y + 0.01) / 0.19) ** 2))
        * np.clip((ax - 0.015) / 0.020, 0.0, 1.0)
    )
    mask_r = np.clip(dorsal_grad * 0.62 + lat_stripe * 0.68, 0.0, 1.0)

    bar_wave = 0.5 + 0.5 * np.sin(y * 54.0 + np.sin(z * 18.0 + x * 10.0) * 0.45)
    mask_g = np.clip((bar_wave ** 1.45) * (1.0 - is_claw), 0.0, 1.0)

    ridge_accent = np.clip(is_casque * 0.85 + is_dorsal * 0.90 + is_claw * 0.95 + mouth_zone * np.exp(-((dz_mouth / 0.008) ** 2)) * 0.7, 0.0, 1.0)
    mask_b = np.clip(ridge_accent * 0.70 + fine_beads * 0.30, 0.0, 1.0)

    attr = mesh.color_attributes.new(name='AnatMask', type='FLOAT_COLOR', domain='POINT')
    rgba = np.ones((n, 4), dtype=np.float32)
    rgba[:, 0] = mask_r
    rgba[:, 1] = mask_g
    rgba[:, 2] = mask_b
    attr.data.foreach_set('color', rgba.ravel())


def main() -> None:
    out_glb, out_meta = parse_args()
    bpy.ops.wm.read_factory_settings(use_empty=True)

    parts = []
    parts.append(build_torso_and_neck())
    parts.extend(build_veiled_head_and_casque())
    parts.extend(build_crest_spines())
    parts.append(build_tail())

    limbs_meta: dict[str, dict[str, list[float]]] = {}
    for is_front in (True, False):
        for side in (1.0, -1.0):
            tag = f'{"F" if is_front else "R"}{"L" if side > 0 else "R"}'
            lparts, jinfo = build_arboreal_limb_and_c_clamp(is_front, side)
            parts.extend(lparts)
            limbs_meta[tag] = jinfo

    bpy.ops.object.select_all(action='DESELECT')
    for p in parts:
        p.select_set(True)
    hero = parts[0]
    hero.name = 'ChameleonSculpt'
    bpy.context.view_layer.objects.active = hero
    bpy.ops.object.join()

    # High-resolution voxel remesh for sharp heterogeneous scales and seamless anatomical transitions
    remesh = hero.modifiers.new('VoxelSculpt', 'REMESH')
    remesh.mode = 'VOXEL'
    remesh.voxel_size = 0.0019
    remesh.adaptivity = 0.0
    remesh.use_smooth_shade = True
    bpy.ops.object.modifier_apply(modifier=remesh.name)

    smooth = hero.modifiers.new('OrganicBlend', 'SMOOTH')
    smooth.factor = 0.48
    smooth.iterations = 4
    bpy.ops.object.modifier_apply(modifier=smooth.name)

    bm = bmesh.new()
    bm.from_mesh(hero.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(hero.data)
    bm.free()
    hero.data.update()

    # Split the lips in the actual mesh, leaving a hinge behind the orbital rim.
    rings = []
    for i in range(16):
        y = -0.418 + 0.147 * i / 15
        h = 0.258 - 0.016 * (max(0, (y + 0.402) / 0.145) ** 1.15)
        gap = 0.0022 - 0.0014 * (i / 15) ** 4
        rings.append([(x, y, h + dz) for x, dz in
                      [(-0.08, -gap), (0.08, -gap), (0.08, gap), (-0.08, gap)]])
    cut = add_loft('Mouth', rings)
    slit = hero.modifiers.new('Gape', 'BOOLEAN')
    slit.object = cut
    slit.operation = 'DIFFERENCE'
    slit.solver = 'EXACT'
    bpy.ops.object.modifier_apply(modifier=slit.name)
    bpy.data.objects.remove(cut, do_unlink=True)
    hero.data.update()
    apply_heterogeneous_scales_and_masks(hero)

    mat = bpy.data.materials.new('ChameleonMaskMat')
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    vcol = nt.nodes.new('ShaderNodeVertexColor')
    vcol.layer_name = 'AnatMask'
    nt.links.new(vcol.outputs['Color'], bsdf.inputs['Base Color'])
    bsdf.inputs['Roughness'].default_value = 0.56
    bsdf.inputs['Metallic'].default_value = 0.0
    hero.data.materials.append(mat)

    for poly in hero.data.polygons:
        poly.use_smooth = True

    # Center X/Y and ground Z = 0 NOW so reduce_and_bake.py applies ZERO translation shift!
    xs = [v.co.x for v in hero.data.vertices]
    ys = [v.co.y for v in hero.data.vertices]
    zs = [v.co.z for v in hero.data.vertices]
    shift = Vector((-(min(xs) + max(xs)) * 0.5, -(min(ys) + max(ys)) * 0.5, -min(zs)))
    hero.location = shift
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

    # Record exact shifted world coordinates of every anatomical landmark & bone joint!
    def spt(x: float, y: float, z: float) -> list[float]:
        return [round(x + shift.x, 5), round(y + shift.y, 5), round(z + shift.z, 5)]

    tail_pts = []
    for i in range(21):
        u = i / 20
        ty, tz, _, _ = tail_centerline(u)
        tail_pts.append(spt(0.0, ty, tz))

    meta = {
        'shift': [round(shift.x, 5), round(shift.y, 5), round(shift.z, 5)],
        'spine': {
            'hips': [spt(0.0, 0.145, 0.163), spt(0.0, 0.030, 0.202)],
            'spine1': [spt(0.0, 0.030, 0.202), spt(0.0, -0.075, 0.222)],
            'chest': [spt(0.0, -0.075, 0.222), spt(0.0, -0.178, 0.228)],
            'neck': [spt(0.0, -0.178, 0.228), spt(0.0, -0.248, 0.270)],
            'head': [spt(0.0, -0.248, 0.270), spt(0.0, -0.402, 0.272)],
            'jaw': [spt(0.0, -0.264, 0.252), spt(0.0, -0.390, 0.244)],
        },
        'eyes': {
            # Centered squarely inside the skull orbital sockets beneath the supraorbital brow ridge!
            'L': spt(0.027, -0.302, 0.280),
            'R': spt(-0.027, -0.302, 0.280),
        },
        'headSphere': spt(0.0, -0.295, 0.305) + [0.16],
        'limbs': {
            tag: {k: spt(*v) for k, v in d.items()} for tag, d in limbs_meta.items()
        },
        'tail': tail_pts,
    }
    with open(out_meta, 'w', encoding='utf-8') as f:
        json.dump(meta, f, indent=2)

    print(f'Sculpted macro Veiled Chameleon: {len(hero.data.polygons):,} polys, shift={meta["shift"]}', flush=True)
    bpy.ops.export_scene.gltf(
        filepath=out_glb,
        export_format='GLB',
        use_selection=True,
        export_normals=True,
        export_texcoords=False,
        export_vertex_color='ACTIVE',
        export_yup=True,
        export_animations=False,
    )
    print(f'Wrote {out_glb} and {out_meta}', flush=True)


if __name__ == '__main__':
    main()
