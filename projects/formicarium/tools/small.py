"""Make small silhouette meshes for ants under 50 pixels high."""

from pathlib import Path

import numpy as np
import trimesh
from scipy.spatial import cKDTree

base = Path(__file__).resolve().parents[1] / "public/specimens"
parts = trimesh.load_scene(base / "antscan.glb", process=False)
small = trimesh.Scene()
for part, n in [("head", 125), ("thorax", 90), ("gaster", 102)]:
    raw = parts.geometry[part + "-far"]
    low = raw.simplify_quadric_decimation(face_count=n)
    prop = cKDTree(raw.vertices)
    _, at = prop.query(low.vertices)
    low.visual.vertex_colors = np.asarray(raw.visual.vertex_colors)[at]
    low.vertices = (low.vertices - low.bounds.mean(0)) / low.extents
    name = part + "-tiny"
    small.add_geometry(low, node_name=name, geom_name=name)
(base / "outlines.glb").write_bytes(trimesh.exchange.gltf.export_glb(small, include_normals=True))
