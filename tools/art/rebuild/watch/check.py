"""Inspect one source independently of the runtime. Operate on temporary evaluated meshes."""

import sys
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
import bmesh
import bpy
import numpy as np
from mathutils.bvhtree import BVHTree
from review import use


def test(label):
    _scene, source = use(label)
    assert not bpy.data.libraries
    for o, _ in source:
        o.hide_set(False)
    graph = bpy.context.evaluated_depsgraph_get()
    errors = {}
    points = []
    for o, world in source:
        evaluated = o.evaluated_get(graph)
        mesh = evaluated.data
        assert o["joint"] and mesh.uv_layers.active
        normals = np.empty((len(mesh.polygons), 3), dtype=np.float32)
        mesh.polygons.foreach_get("normal", normals.ravel())
        uv = np.empty((len(mesh.loops), 2), dtype=np.float32)
        mesh.uv_layers.active.uv.foreach_get("vector", uv.ravel())
        assert np.isfinite(normals).all() and np.isfinite(uv).all()
        pts = np.empty((len(mesh.vertices), 3), dtype=np.float32)
        mesh.vertices.foreach_get("co", pts.ravel())
        assert np.isfinite(pts).all()
        points.append(pts @ np.array(world.to_3x3()).T + np.array(world.translation))
        edit = bmesh.new()
        edit.from_mesh(mesh)
        bmesh.ops.triangulate(edit, faces=list(edit.faces))
        reason = []
        if not all(e.is_manifold and e.is_contiguous for e in edit.edges):
            reason.append("edge")
        if edit.calc_volume(signed=True) <= 0:
            reason.append("volume")
        if min(f.calc_area() for f in edit.faces) < 1e-14:
            reason.append("area")
        edit.faces.ensure_lookup_table()
        tree = BVHTree.FromBMesh(edit)
        if any(
            a < b and set(edit.faces[a].verts).isdisjoint(edit.faces[b].verts)
            for a, b in tree.overlap(tree)
        ):
            reason.append("cross")
        if reason:
            errors[o.name] = reason
        edit.free()
    points = np.concatenate(points)
    print(
        "Checked",
        label,
        len(source),
        len(points),
        np.round(points.min(axis=0), 4),
        np.round(points.max(axis=0), 4),
    )
    if errors:
        print("Check source", len(errors), list(errors.items())[:40])
    assert not errors, label


if __name__ == "__main__":
    for label in sys.argv[sys.argv.index("--") + 1 :]:
        test(label)
