"""Bind the independent Windrise parts. Keep rigid metal fully rigid."""

import os
import sys
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))

import archive
import armature
import bpy
import drape
import handle
import numpy as np
import posture
from studies import STUDIES
from surfaces import ROOT

WORK = ROOT / os.environ.get("WINDRISE_WORK", ".playtest/rebuild/r4")


def weights(obj):
    xyz = drape.coordinates(obj)
    raw = drape.distribution(obj["wind_part"], obj["wind_joint"], xyz)
    columns = np.asarray(list(raw.values())).T
    if (columns < -1e-6).any() or not np.allclose(columns.sum(axis=1), 1):
        raise ValueError(f"Non-unit weights on {obj.name}")
    if (np.count_nonzero(columns > 1e-6, axis=1) > 4).any():
        raise ValueError(f"Too many influences on {obj.name}")
    # Integer residual goes to the strongest influence, so every row sums
    # exactly to one. Share runs of equal weights in a single Blender call.
    counts = np.rint(columns * 16384).astype(np.int32)
    counts[np.arange(len(counts)), columns.argmax(axis=1)] += 16384 - counts.sum(axis=1)
    assert counts.min() >= 0
    for name, column in zip(raw, counts.T, strict=True):
        indices = np.flatnonzero(column)
        if not indices.size:
            continue
        group = obj.vertex_groups.new(name=name)
        ids = indices[np.argsort(column[indices], kind="stable")]
        splits = np.flatnonzero(np.diff(column[ids])) + 1
        for block in np.split(ids, splits):
            group.add(block.tolist(), int(column[block[0]]) / 16384, "REPLACE")


def bind(groups, rig):
    for group in groups.values():
        for obj in group.objects:
            # The frayed hem carries its own thickness mask, outside the skeleton.
            masks = {m.vertex_group for m in obj.modifiers if m.type == "SOLIDIFY" and m.vertex_group}
            if set(obj.vertex_groups.keys()) != masks or obj.parent:
                raise ValueError(f"{obj.name} must be an independent part")
            obj.parent = rig
            if drape.cloth(obj):
                weights(obj)
                for modifier in obj.modifiers:
                    if modifier.type == "SOLIDIFY":
                        modifier.use_even_offset = False
            else:
                layer = obj.vertex_groups.new(name=drape.attachment(obj))
                layer.add(list(range(len(obj.data.vertices))), 1, "REPLACE")
            for layer in obj.vertex_groups:
                if layer.name not in masks and layer.name not in rig.data.bones:
                    raise KeyError(f"{obj.name} has no bone {layer.name}")
            mod = obj.modifiers.new("Windrise", "ARMATURE")
            mod.object = rig
            mod.use_bone_envelopes = False
            if drape.cloth(obj):
                obj.modifiers.move(len(obj.modifiers) - 1, 0)
    bpy.context.view_layer.update()


def verify(study, rig, groups):
    frames, _ = posture.fit(study, handle.anchors(groups), posture.sole_points(groups))
    drape.mantle(study, frames)
    for name, local in armature.local_pose(rig, frames):
        rig.pose.bones[name].matrix_basis = local
    bpy.context.view_layer.update()
    graph = bpy.context.evaluated_depsgraph_get()
    for name, expected in frames.items():
        actual = rig.pose.bones[name].matrix @ rig.data.bones[name].matrix_local.inverted()
        if not np.allclose(actual, expected, atol=0.00001):
            raise ValueError(f"Rig matrix differs at {name}")
    handle.inspect_grip(groups)

    # Compare actual skinned surfaces with the R3 pose on the same vertices.
    worst = (0, "")
    for group in groups.values():
        for obj in group.objects:
            p = drape.coordinates(obj)
            if drape.cloth(obj):
                parent = drape.distribution(obj["wind_part"], obj["wind_joint"], p)
            else:
                parent = {drape.attachment(obj): np.ones(len(p))}
            target = np.zeros_like(p)
            for key, w in parent.items():
                a = np.asarray(frames[key])
                target += (p @ a[:3, :3].T + a[:3, 3]) * w[:, None]
            actual = drape.coordinates(obj.evaluated_get(graph))
            if len(actual) != len(target):
                # Turned undersides and rounded borders change the vertex order.
                continue
            distance = np.linalg.norm(actual - target, axis=1).max()
            worst = max(worst, (float(distance), obj.name))
    print("Largest displacement relative to R3 on unchanged topology", worst)
    if worst[0] > 0.0001:
        raise ValueError(worst)


def rest():
    scene, groups, rig = armature.build()
    bind(groups, rig)
    scene.render.fps = 60
    scene.render.fps_base = 1
    return scene, groups, rig


if __name__ == "__main__":
    scene, groups, rig = rest()
    WORK.mkdir(parents=True, exist_ok=True)
    path = WORK / "binding.blend"
    if path.exists():
        raise FileExistsError(path)
    archive.layout()
    bpy.ops.wm.save_as_mainfile(filepath=str(path), compress=True, relative_remap=False)
    verify(STUDIES["guard"], rig, groups)
