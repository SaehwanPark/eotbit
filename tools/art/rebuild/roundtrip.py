"""Compare a newly imported delivery file with the edited source and sampled controls."""

import sys
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))

import bpy
import numpy as np
from actions import matrix, source
from mathutils import Matrix, Vector
from skin import WORK
from surfaces import ROOT
from triangles import read


def surface(mesh, count):
    assert len(mesh.vertex_groups) == count and len(mesh.material_slots) == 17
    data = mesh.data
    normals = read(data.corner_normals, "vector", 3)
    uv = read(data.uv_layers.active.uv, "vector", 2)
    assert np.isfinite(uv).all() and np.ptp(uv) > 1
    assert np.allclose(np.linalg.norm(normals, axis=-1), 1, atol=0.001)
    assert len(bpy.data.images) == 27 and all(tuple(img.size) == (768, 768) for img in bpy.data.images)
    worst = 0
    for v in data.vertices:
        assert len(v.groups) <= 4
        worst = max(worst, abs(1 - sum(g.weight for g in v.groups)))
    print(
        "Mesh",
        len(data.vertices),
        "vertices",
        len(data.polygons),
        "faces",
        len(bpy.data.images),
        "images",
    )
    print("Largest weight sum error", worst, "UV", uv.min(axis=0), uv.max(axis=0))
    assert worst < 0.001


def verify(path, asset):
    bpy.ops.wm.open_mainfile(filepath=str(asset), load_ui=False)
    bones = bpy.data.objects["Windrise"].data.bones
    rest = {b.name: b.head_local.copy() for b in bones}
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.fps = 60
    scene.render.fps_base = 1
    bpy.ops.import_scene.gltf(filepath=str(path), disable_bone_shape=True, merge_vertices=True)
    (rig,) = [o for o in scene.objects if o.type == "ARMATURE"]
    (mesh,) = [o for o in scene.objects if o.type == "MESH"]
    assert len(rig.pose.bones) == len(rest) and len(bpy.data.actions) == 9
    surface(mesh, len(rest))
    # Blender's glTF importer maps +Z to -Y, +Y to +Z; combined with
    # packet.AXES this rotates our authored scene by half a turn.
    axes = Matrix.Diagonal(Vector((-1, -1, 1, 1)))
    worst = (0,)
    for clip in source():
        anim = rig.animation_data
        action = bpy.data.actions[clip["name"]]
        anim.action = action
        anim.action_slot = action.slots[0]
        samples = clip["frames"]
        assert abs(action.frame_range[1] + 1 - len(samples)) < 0.01
        for t in {0, len(samples) // 2, len(samples) - 1, *(mark["at"] for mark in clip["markers"])}:
            scene.frame_set(t)
            item = samples[t]
            root = axes @ matrix(item["root"])
            for name, local in item["joints"].items():
                bone = rig.pose.bones[name.replace(".", "_")]
                actual = rig.matrix_world @ bone.head
                target = root @ matrix(local) @ rest[name]
                worst = max(worst, ((actual - target).length, action.name, t, name))
    print(path.name, "largest displacement after import (m)", worst, flush=True)
    if worst[0] > 0.001:
        raise ValueError(worst)


if __name__ == "__main__":
    asset, *names = sys.argv[sys.argv.index("--") + 1 :]
    directory = WORK if asset.startswith("staging-") else ROOT / "art/rebuild/fighter"
    for name in names:
        verify(WORK / (name + ".glb"), directory / (asset + ".blend"))
