"""Windrise editable armature actions, sampled from the live posing code."""

import json
import sys
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))

import archive
import armature
import bpy
import numpy as np
import skin
from mathutils import Matrix
from surfaces import ROOT


def source():
    data = json.loads((skin.WORK / "keys.json").read_text())
    assert data["hz"] == 60
    return data["takes"]


def matrix(flat):
    return Matrix([flat[i : i + 4] for i in range(0, 16, 4)]).transposed()


def local_tracks(rig, take):
    # Each input frame moves a rest-space point directly into character space.
    # Only the ground control carries the path through the Blender scene.
    root = rig.data.bones["WindRoot"].matrix_local
    tracks = {bone.name: [] for bone in rig.data.bones}
    for sample in take["frames"]:
        absolute = {k: matrix(v) for k, v in sample["joints"].items()}
        tracks["WindRoot"].append(root.inverted() @ matrix(sample["root"]) @ root)
        for name, transform in armature.local_pose(rig, absolute):
            tracks[name].append(transform)
    return tracks


def channels(bag, path, group, data, constant=False):
    arr = np.array(data, dtype=np.float32)
    assert np.isfinite(arr).all()
    for i, column in enumerate(arr.T):
        curve = bag.fcurves.new(path, index=i, group_name=group)
        n = len(column)
        if np.ptp(column) < 1e-6:
            column = column[:1]
        ticks = np.arange(1, len(column) + 1, dtype=np.float32)
        points = curve.keyframe_points
        points.add(len(column))
        points.foreach_set("co", np.column_stack((ticks, column)).ravel())
        mode = "CONSTANT" if constant else "LINEAR"
        for key in points:
            key.interpolation = mode
        curve.update()
        assert n > 1


def bake(rig, take):
    action = bpy.data.actions.new(take["name"])
    action.use_fake_user = True
    action.use_frame_range = True
    action.frame_start = 1
    action.frame_end = len(take["frames"])
    slot = action.slots.new("OBJECT", rig.name)
    bag = action.layers.new("Movement").strips.new(type="KEYFRAME").channelbag(slot, ensure=True)
    for name, track in local_tracks(rig, take).items():
        origin = rig.pose.bones[name].path_from_id()
        moves, attitudes, sizes = [], [], []
        for transform in track:
            v, q, s = transform.decompose()
            if attitudes and q.dot(attitudes[-1]) < 0:
                q.negate()
            moves.append(v)
            attitudes.append(q)
            sizes.append(s)
        channels(bag, origin + ".location", name, moves)
        channels(bag, origin + ".rotation_quaternion", name, attitudes)
        channels(bag, origin + ".scale", name, sizes)
    for key in ("night", "power"):
        channels(
            bag, '["' + key + '"]', "Temper", [[frame[key]] for frame in take["frames"]], key == "night"
        )
    for mark in take["markers"]:
        action.pose_markers.new(mark["label"]).frame = mark["at"] + 1
    print(action.name, len(take["frames"]), "frames")
    return action


def drive(socket, rig, key):
    driver = socket.driver_add("default_value").driver
    driver.type = "AVERAGE"
    prop = driver.variables.new()
    prop.type = "SINGLE_PROP"
    prop.name = key
    prop.targets[0].id = rig
    prop.targets[0].data_path = '["' + key + '"]'


def hues(rig):
    rig["night"] = 0.0
    rig["power"] = 0.45
    rig.id_properties_ui("night").update(min=0.0, max=1.0)
    rig.id_properties_ui("power").update(min=0.0, max=2.0)
    # Only direct property drivers. No expressions, callbacks or auto-run scripts.
    for name, day in (("Inlay", (0.006, 0.335, 0.51, 1)), ("Polarity", (0.011, 0.59, 0.81, 1))):
        mat = bpy.data.materials["Wind." + name]
        tree = mat.node_tree
        mix = tree.nodes.new("ShaderNodeMixRGB")
        mix.inputs[1].default_value = day
        mix.inputs[2].default_value = mat.diffuse_color
        mat.diffuse_color = day
        drive(mix.inputs[0], rig, "night")
        for key in ("Base Color", "Emission Color"):
            tree.links.new(mix.outputs[0], tree.nodes["Principled BSDF"].inputs[key])
    for name, night, levels in (("Snow", "Ink", (8, 0.9)), ("Ice", "Ember", (2.5, 3.3))):
        tree = bpy.data.materials["Wind." + name].node_tree
        emit = tree.nodes.get("Emission")
        mix = tree.nodes.new("ShaderNodeMixRGB")
        mix.inputs[1].default_value = emit.inputs[0].default_value
        mix.inputs[2].default_value = bpy.data.materials["Wind." + night].diffuse_color
        drive(mix.inputs[0], rig, "night")
        tree.links.new(mix.outputs[0], emit.inputs[0])
        strength = tree.nodes.new("ShaderNodeMath")
        strength.operation = "MULTIPLY_ADD"
        drive(strength.inputs[0], rig, "night")
        strength.inputs[1].default_value = levels[1] - levels[0]
        strength.inputs[2].default_value = levels[0]
        scale = tree.nodes.new("ShaderNodeMath")
        scale.operation = "MULTIPLY"
        drive(scale.inputs[0], rig, "power")
        tree.links.new(strength.outputs[0], scale.inputs[1])
        tree.links.new(scale.outputs[0], emit.inputs[1])


def play(scene, rig, action, tick):
    anim = rig.animation_data_create()
    anim.action = action
    anim.action_slot = action.slots[0]
    scene.frame_start = 1
    scene.frame_end = int(action.frame_end)
    scene.frame_set(tick + 1)


def save(path, takes):
    if path.exists():
        raise FileExistsError(path)
    scene, _groups, rig = skin.rest()
    rig.show_in_front = False
    scene["wind_revision"] = path.stem
    hues(rig)
    actions = [bake(rig, take) for take in takes]
    play(scene, rig, actions[2], 0)
    archive.layout()
    path.parent.mkdir(parents=True, exist_ok=True)
    for image in bpy.data.images:
        if image.source == "FILE" and image.filepath:
            absolute = bpy.path.abspath(image.filepath)
            image.filepath = bpy.path.relpath(absolute, start=str(path.parent))
    bpy.ops.wm.save_as_mainfile(filepath=str(path), compress=True, relative_remap=False)


def verify(path, takes):
    bpy.ops.wm.open_mainfile(filepath=str(path), load_ui=False)
    scene = bpy.context.scene
    rig = bpy.data.objects["Windrise"]
    expected = {"WindRoot", *takes[0]["frames"][0]["joints"]}
    assert not bpy.data.libraries and set(rig.data.bones.keys()) == expected
    assert len(bpy.data.actions) == len(takes)
    for image in bpy.data.images:
        if image.source == "FILE" and image.filepath:
            mapped = Path(bpy.path.abspath(image.filepath)).resolve()
            assert image.filepath.startswith("//") and mapped.is_file() and image.size[0] > 0
    worst = (0, "", 0, "")
    for take in takes:
        sample_at = {0, len(take["frames"]) - 1, *(mark["at"] for mark in take["markers"])}
        for tick in sorted(sample_at):
            play(scene, rig, bpy.data.actions[take["name"]], tick)
            frame = take["frames"][tick]
            assert (
                abs(rig["night"] - frame["night"]) < 0.00001
                and abs(rig["power"] - frame["power"]) < 0.00001
            )
            root = matrix(frame["root"])
            for name, stored in frame["joints"].items():
                actual = rig.pose.bones[name].matrix @ rig.data.bones[name].matrix_local.inverted()
                err = float(np.max(np.abs(np.array(actual) - np.array(root @ matrix(stored)))))
                worst = max(worst, (err, take["name"], tick, name))
    print("Largest key difference after load", worst, flush=True)
    if worst[0] > 0.0001:
        raise ValueError(worst)


if __name__ == "__main__":
    name, mode = sys.argv[sys.argv.index("--") + 1 :]
    destination = (ROOT / "art/rebuild/fighter" if mode == "source" else skin.WORK) / (name + ".blend")
    takes = source()
    if mode != "verify":
        save(destination, takes)
    verify(destination, takes)
