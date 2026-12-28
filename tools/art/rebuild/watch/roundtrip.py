"""Read both glTFs afresh with Blender. Compare the expanded, weighted surface."""

import sys
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))


import bpy
import numpy as np
from mathutils import Vector
from patina import PREVIEW
from yoke import MODELS


def open_glb(filename):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    assert bpy.ops.import_scene.gltf(
        filepath=str(filename),
        merge_vertices=False,
        disable_bone_shape=True,
        import_shading="NORMALS",
        bone_heuristic="BLENDER",
    ) == {"FINISHED"}
    scene = bpy.context.scene
    rigs = {o.name for o in scene.objects if o.type == "ARMATURE"}
    assert rigs == set(MODELS)
    for name in rigs:
        obj = scene.objects[name]
        layout = MODELS[name][1]
        assert set(obj.data.bones.keys()) == set(layout)
        for label, (parent, pos) in layout.items():
            bone = obj.data.bones[label]
            assert (bone.parent.name if bone.parent else None) == parent
            assert (obj.matrix_world @ bone.head_local - Vector(pos)).length < 2e-5, (
                name,
                label,
                bone.head_local,
            )
    assert not bpy.data.actions
    return scene


def read(items, field, axes, dtype=np.float32):
    data = np.empty((len(items), axes), dtype)
    items.foreach_get(field, data.ravel())
    return data


def sample(obj):
    mesh = obj.data
    n = len(mesh.vertices)
    assert obj["watchShape"] == obj.parent.name
    assert mesh.uv_layers.active and mesh.has_custom_normals, obj.name
    assert (
        len(mesh.materials) == 1
        and mesh.materials[0].name == "Watch." + obj["watchSurface"]
    )
    assert all(len(f.vertices) == 3 for f in mesh.polygons)
    ids = read(mesh.loops, "vertex_index", 1, np.int32).ravel()
    xyz = read(mesh.vertices, "co", 3)
    normals = read(mesh.corner_normals, "vector", 3)
    uv = read(mesh.uv_layers.active.uv, "vector", 2)
    assert (
        np.isfinite(xyz).all() and np.isfinite(uv).all() and np.isfinite(normals).all()
    )
    assert abs(np.linalg.norm(normals, axis=1) - 1.0).max() < 2e-4
    layout = list(MODELS[obj.parent.name][1])
    weights = np.zeros((n, len(layout)), dtype=np.float32)
    bindings = [layout.index(group.name) for group in obj.vertex_groups]
    for v in mesh.vertices:
        for g in v.groups:
            weights[v.index, bindings[g.group]] = g.weight
    assert abs(weights.sum(axis=1) - 1.0).max() < 1e-4
    # The importer stores custom normals relative to its own face tangent.
    # Equal positions, UVs and weights may therefore have several distinct
    # normals, in a different order on each side of a hard edge.
    samples = np.column_stack((xyz[ids], uv, weights[ids]))
    order = np.lexsort(samples[:, ::-1].T)
    return samples[order], normals[order]


def sheets(path):
    scene = open_glb(path)
    return {o.name: sample(o) for o in scene.objects if o.type == "MESH"}


def compare(src, dst):
    a = sheets(src)
    b = sheets(dst)
    assert len(a) == 61 and set(a) == set(b)
    worst = (0.0, "", 0)
    for name in a:
        x, left = a[name]
        y, right = b[name]
        assert x.shape == y.shape and np.array_equal(x, y), name
        errors = np.linalg.norm(left - right, axis=1)
        if np.any(errors > 0.0005):
            starts = np.flatnonzero(np.any(x[1:] != x[:-1], axis=1)) + 1
            bounds = np.r_[0, starts, len(x)]
            for j in np.unique(
                np.searchsorted(starts, np.flatnonzero(errors > 0.0005), side="right")
            ):
                group = slice(bounds[j], bounds[j + 1])
                # Compare split normals only at this exact weighted UV corner.
                dist = np.linalg.norm(
                    left[group, None, :] - right[None, group, :], axis=-1
                )
                worst = max(
                    worst,
                    (
                        float(max(dist.min(axis=0).max(), dist.min(axis=1).max())),
                        name,
                        int(j),
                    ),
                )
    print("Imported corner deviation", worst)
    # Reject a visible split introduced by decoding. streams.mjs separately
    # checks vector identity, without tolerance, in the actual glTF streams.
    assert worst[0] < 2 * np.sin(np.radians(0.5) / 2)
    print("Read both deliveries", len(a), "surfaces", len(MODELS), "rigs")


if __name__ == "__main__":
    compare(*(PREVIEW / (p + ".glb") for p in sys.argv[sys.argv.index("--") + 1 :]))
