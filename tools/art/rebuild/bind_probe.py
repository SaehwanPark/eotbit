"""Offline synthetic Windrise contract. Run in a fresh background Blender."""

import hashlib
import json
import struct
import sys
import tempfile
from pathlib import Path

import bpy
import numpy as np
from mathutils import Matrix, Vector

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
import deliver
from packet import AXES
from surfaces import ROOT


def read_bind(path, clips):
    with path.open("rb") as stream:
        magic, version, size, length, kind = struct.unpack("<4sIII4s", stream.read(20))
        assert (magic, version, size, kind) == (
            b"glTF",
            2,
            path.stat().st_size,
            b"JSON",
        )
        doc = json.loads(stream.read(length))
    (skin,) = doc["skins"]
    assert len(skin["joints"]) == 38 and len(doc["animations"]) == clips
    nodes = doc["nodes"]
    ids = {i: nodes[i]["extras"]["windJoint"] for i in skin["joints"]}
    assert len(set(ids.values())) == 38 and ids[skin["skeleton"]] == "WindRoot"
    parents = {
        ids[c]: key for i, key in ids.items() for c in nodes[i].get("children", [])
    }
    binds = {}
    for i, key in ids.items():
        values = nodes[i]["extras"]["windBind"]
        binds[key] = Matrix(np.array(values).reshape(4, 4).T)
    return binds, parents


def check_rest(rig, binds, parents):
    np.testing.assert_allclose(rig.matrix_world, Matrix.Identity(4), atol=1e-6)
    bones = rig.data.bones
    assert set(bones.keys()) == set(binds)
    assert {b.name: b.parent.name for b in bones if b.parent} == parents
    for bone in bones:
        np.testing.assert_allclose(
            AXES @ bone.matrix_local, binds[bone.name], atol=1e-6
        )


SOCKETS = {"Hand.R": 0.0825, "Hand.L": -0.0825, "Blade": 0.204}
TICKS = range(31)


def swing(matrix, direction):
    q = (matrix.to_3x3() @ Vector((0, 1, 0))).rotation_difference(Vector(direction))
    rotated = q.to_matrix().to_4x4() @ matrix
    rotated.translation = matrix.translation
    return rotated


def sample(rest, tick):
    # The root describes a moving reference frame. Counter it below the
    # root so restoring the path once keeps world support points stationary.
    u = min(tick / 24, 1)
    lift = np.sin(np.pi * u) ** 2
    path = Matrix.Translation((-0.04 * u, -0.01 * u, 0)) @ Matrix.Rotation(
        0.1 * u, 4, "Z"
    )
    world = {key: m.copy() for key, m in rest.items()}
    world["WindRoot"] = path @ rest["WindRoot"]
    for side, sign in (("L", 1), ("R", -1)):
        arm = "Sleeve." + side
        fore = "Forearm." + side
        world[arm] = swing(rest[arm], (sign, 0, 0))
        world[fore] = swing(rest[fore], (sign, 0, 0))
        world[fore].translation = rest[arm].translation + Vector(
            (sign * (rest[fore].translation - rest[arm].translation).length, 0, 0)
        )
    for key, angle in (("Thigh.R", -0.5), ("Shin.R", 0.45)):
        m = Matrix.Rotation(angle * lift, 4, "X")
        child = "Shin.R" if key == "Thigh.R" else "Foot.R"
        world[key] = (
            Matrix.Translation(world[key].translation) @ m @ rest[key].to_3x3().to_4x4()
        )
        world[child].translation = world[key].translation + m.to_3x3() @ (
            rest[child].translation - rest[key].translation
        )
    for key, parent in (
        ("Rider.R", "Thigh.R"),
        ("Knee.R", "Thigh.R"),
        ("Fold.L", "Sleeve.L"),
        ("Fold.R", "Sleeve.R"),
        ("Couter.L", "Forearm.L"),
        ("Couter.R", "Forearm.R"),
    ):
        world[key] = world[parent] @ rest[parent].inverted() @ rest[key]
    world["Sword"] = (
        Matrix.Translation((-0.15, -0.45, 1))
        @ Matrix.Rotation(0.4, 4, "Y")
        @ rest["Sword"]
    )
    for key, offset in SOCKETS.items():
        world[key].translation = world["Sword"] @ Vector((0, offset, 0))
    motion = world["WindRoot"] @ rest["WindRoot"].inverted()
    return motion, {k: motion.inverted() @ v for k, v in world.items()}


def bake(rig, samples):
    rig.animation_data_clear()
    for action in list(bpy.data.actions):
        bpy.data.actions.remove(action)
    scene = bpy.context.scene
    scene.render.fps = 60
    scene.render.fps_base = 1
    for tick, (_, pose) in enumerate(samples):
        for bone in rig.pose.bones:
            parent = bone.parent
            local = pose[bone.name]
            if parent:
                local = parent.bone.matrix_local @ pose[parent.name].inverted() @ local
            bone.rotation_mode = "QUATERNION"
            bone.matrix_basis = bone.bone.matrix_local.inverted() @ local
            for attr in ("location", "rotation_quaternion", "scale"):
                bone.keyframe_insert(attr, frame=tick + 1)
    rig.animation_data.action.frame_end = len(samples)
    scene.frame_set(1)


def verify(rig, samples, basis, keys, first):
    errors = dict.fromkeys(
        ("matrix", "socket", "support", "root", "stop", "penetration"), 0.0
    )
    start = samples[0][1]
    peak = 0
    for tick, (path, expected) in enumerate(samples):
        bpy.context.scene.frame_set(first + tick)
        pose = {
            keys[b.name]: basis @ rig.matrix_world @ b.matrix for b in rig.pose.bones
        }
        for key, target in expected.items():
            err = np.max(np.abs(np.asarray(pose[key]) - np.asarray(target)))
            assert err < 2e-5, (tick, key, err, pose[key], target)
            errors["matrix"] = max(errors["matrix"], float(err))
        errors["root"] = max(errors["root"], pose["WindRoot"].translation.length)
        for key, y in SOCKETS.items():
            delta = pose[key].translation - pose["Sword"] @ Vector((0, y, 0))
            errors["socket"] = max(errors["socket"], delta.length)
        for key in ("Foot.L", "Foot.R"):
            delta = path @ pose[key] @ start[key].inverted()
            if key == "Foot.R":
                peak = max(
                    peak, (path @ pose[key]).translation.z - start[key].translation.z
                )

            for y, z in ((0.073, -0.16), (-0.215, -0.157)):
                point = start[key].translation + Vector((0, y, z))
                errors["penetration"] = max(errors["penetration"], -(delta @ point).z)
                if key == "Foot.R" and 0 < tick < 24:
                    continue
                metric = "stop" if tick >= 24 else "support"
                errors[metric] = max(errors[metric], (delta @ point - point).length)
    print("Synthetic only", first, errors, "right ankle lift (m)", peak)
    assert peak > 0.08 and max(v for k, v in errors.items() if k != "matrix") < 1e-5


def run(directory):
    source = ROOT / "art/rebuild/fighter/windrise-armour-v2.blend"
    scene = json.loads((ROOT / "src/shell/visuals/sceneFiles.json").read_text())
    binds, parents = read_bind(ROOT / "public/assets" / scene["models"]["fighter"], 9)
    assert all(parents[key] == "Sword" for key in SOCKETS)
    bpy.ops.wm.open_mainfile(filepath=str(source), load_ui=False)
    bpy.ops.file.make_paths_absolute()
    copy = directory / "probe.blend"
    bpy.ops.wm.save_as_mainfile(filepath=str(copy), relative_remap=False)
    rig = bpy.data.objects["Windrise"]
    check_rest(rig, binds, parents)
    rest = {key: AXES.inverted() @ m for key, m in binds.items()}
    for side, x in (("L", 0.191), ("R", -0.191)):
        np.testing.assert_allclose(
            binds["Foot." + side].translation, (-x, 0.161, 0.016), atol=1e-6
        )
    np.testing.assert_allclose(binds["WindRoot"].col[1][:3], (0, 0, -1), atol=1e-6)
    samples = [sample(rest, tick) for tick in TICKS]
    bake(rig, samples)
    assert Path(bpy.data.filepath).resolve() == copy.resolve()
    bpy.ops.wm.save_mainfile()
    bpy.ops.wm.open_mainfile(filepath=str(copy), load_ui=False)
    verify(
        bpy.data.objects["Windrise"],
        samples,
        Matrix.Identity(4),
        {k: k for k in rest},
        1,
    )
    output = directory / "probe.glb"
    deliver.copy(copy, output)
    print("Synthetic GLB SHA256", hashlib.sha256(output.read_bytes()).hexdigest())
    exported, hierarchy = read_bind(output, 1)
    assert parents == hierarchy
    check_rest(bpy.data.objects["Windrise"], exported, hierarchy)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.fps = 60
    bpy.ops.import_scene.gltf(filepath=str(output), bone_heuristic="BLENDER")
    (rig,) = [o for o in bpy.context.scene.objects if o.type == "ARMATURE"]
    keys = {b.name: b["windJoint"] for b in rig.data.bones}
    assert {
        keys[b.name]: keys[b.parent.name] for b in rig.data.bones if b.parent
    } == parents
    # Undo Blender's Y-up import and the delivery rotation.
    verify(rig, samples, Matrix.Diagonal((-1, -1, 1, 1)), keys, 0)


if __name__ == "__main__":
    if not bpy.app.background or not __debug__:
        raise RuntimeError("Background Blender with assertions enabled required")
    with tempfile.TemporaryDirectory(prefix="wind-bind-") as work:
        run(Path(work))
