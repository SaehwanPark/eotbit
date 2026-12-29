"""Read runtime motion from the delivered bones. Inspect deformation before field integration."""

import sys
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))

import json
from math import radians

import bpy
from mathutils import Matrix, Quaternion, Vector
from patina import PREVIEW, ROOT
from review import stage
from roundtrip import open_glb


def apply(rig, bones):
    for label, pose in bones.items():
        p = rig.pose.bones[label]
        x, y, z, w = pose["q"]
        p.rotation_mode = "QUATERNION"
        p.rotation_quaternion = Quaternion((w, x, y, z))
        v = Vector(pose["pos"])
        bind = p.bone.matrix_local
        if p.parent is not None:
            bind = p.parent.bone.matrix_local.inverted() @ bind
        p.location = (
            v - bind.translation
            if p.parent
            else v - bind.to_3x3().inverted() @ bind.translation
        )


def poses(label, out=None):
    files = json.loads((ROOT / "src/shell/visuals/sceneFiles.json").read_text())
    scene = open_glb(ROOT / "public/assets" / files["models"]["watch"])
    frames = json.loads((PREVIEW / (label + ".json")).read_text())
    turns = [
        (-2.018, 2.386, 0),
        (0.018, 2.386, 0),
        (2.234, 2.386, 0),
        (-2.57, 0.055, -68),
        (0.179, 0.055, -47),
        (2.756, 0.055, -51),
    ]
    if len(frames) == 6 and all(frame["body"] == "Ibex" for frame in frames):
        turns = [
            ((i % 3 - 1) * 2.608 + 0.069, 2.377 if i < 3 else 0.175, -90)
            for i in range(6)
        ]
    if len(frames) == 2:
        turns = [(-0.835, 0, 0), (0.945, 0, 0)]
    source = list(scene.objects)
    for ob in source:
        ob.hide_render = True
    for frame, (x, z, yaw) in zip(frames, turns, strict=True):
        rig = scene.objects[frame["body"]]
        copy = rig.copy()
        copy.hide_render = False
        scene.collection.objects.link(copy)
        for piece in source:
            if piece.parent != rig:
                continue
            if piece.get("watchOption", "body") not in {
                "body",
                frame.get("suit", "black"),
            }:
                continue
            obj = piece.copy()
            obj.parent = copy
            obj.hide_render = False
            for mod in obj.modifiers:
                if mod.type == "ARMATURE":
                    mod.object = copy
            scene.collection.objects.link(obj)
        apply(copy, frame["bones"])
        copy.matrix_world = Matrix.Translation((x, 0.0, z)) @ Matrix.Rotation(
            radians(frame.get("yaw", yaw)), 4, "Z"
        )
    bpy.context.view_layer.update()
    if len(frames) == 2:
        stage(scene, out or label, 4.0, (0.0, 0.0, 1.022), (0, -9.0, 0.92), 4.15)
    else:
        stage(scene, out or label, 4.0, (0.0, 0.0, 2.172), (0, -9.0, 0.752), 8.02, False)


if __name__ == "__main__":
    poses(*sys.argv[sys.argv.index("--") + 1 :])
