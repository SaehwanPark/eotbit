"""Make a portable Windrise skin and editable-action previews from saved Blender data."""

import sys
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))

import bpy
import numpy as np
import skin
import triangles
from mathutils import Matrix, Quaternion, Vector
from packet import AXES, Packet, append, column, split
from surfaces import ROOT


def array(values):
    return np.array(values, dtype=np.float32)


def rig_nodes(packet, rig):
    # Maintain named independent controls in the file even for metal plates.
    # Rest matrices survive position quantisation, which can change glTF's
    # inverse bind matrices but must not change a controller's own basis.
    joints = {}
    inverse = []
    for bone in rig.data.bones:
        rest = AXES @ bone.matrix_local
        inverse.append(column(rest.inverted()))
        start = rig.pose.bones[bone.name].matrix
        parent = bone.parent
        local = rig.pose.bones[parent.name].matrix.inverted() @ start if parent else AXES @ start
        node = {
            "name": bone.name.replace(".", "_"),
            "extras": {"windJoint": bone.name, "windBind": column(rest)},
            **split(local),
        }
        idx = packet.push("nodes", node)
        joints[bone.name] = idx
        if parent:
            packet.doc["nodes"][joints[parent.name]].setdefault("children", []).append(idx)
        else:
            packet.root(idx)
    packet.push(
        "skins",
        {
            "name": "Windrise",
            "joints": list(joints.values()),
            "skeleton": joints["WindRoot"],
            "inverseBindMatrices": packet.accessor(array(inverse)),
        },
    )
    return joints


def curve_values(bag, pose, times):
    # The source is the saved action itself. Edits in the Action Editor
    # therefore survive republishing without a round trip through the solver.
    curves = {}
    for key, width in (("location", 3), ("rotation_quaternion", 4), ("scale", 3)):
        name = pose.path_from_id() + "." + key
        curves[key] = [bag[(name, i)] for i in range(width)]
    bone = pose.bone
    local = (bone.parent.matrix_local.inverted() if bone.parent else AXES) @ bone.matrix_local
    out = {"translation": [], "rotation": [], "scale": []}
    for t in times:
        p, r, s = ([c.evaluate(t) for c in channel] for channel in curves.values())
        values = split(local @ Matrix.LocRotScale(Vector(p), Quaternion(r).normalized(), Vector(s)))
        track = out["rotation"]
        q = values["rotation"]
        if track and sum(x * y for x, y in zip(q, track[-1], strict=True)) < 0:
            values["rotation"] = [-x for x in q]
        for key, items in out.items():
            items.append(values[key])
    return out


def clips(packet, rig, joints, hz):
    first = packet.accessor(array([0]), bounds=True)
    for action in bpy.data.actions:
        bag = action.layers[0].strips[0].channelbag(action.slots[0])
        curves = {(f.data_path, f.array_index): f for f in bag.fcurves}
        frames = range(1, int(action.frame_end) + 1)
        clock = packet.accessor(np.arange(len(frames), dtype=np.float32) / hz, bounds=True)
        channels = []
        samplers = []
        marks = [[m.frame - 1, m.name] for m in action.pose_markers]
        for name, n in joints.items():
            for path, keys in curve_values(curves, rig.pose.bones[name], frames).items():
                data = array(keys)
                if np.ptp(data, axis=0).max() < 1e-6:
                    # Action selection must restore stationary channels too.
                    # Otherwise a cut chosen after a run can inherit the run's
                    # final root offset in the Blender Action Editor.
                    data = data[:1]
                sampler = append(
                    samplers,
                    {
                        "input": clock if len(data) > 1 else first,
                        "output": packet.accessor(data),
                        "interpolation": "LINEAR",
                    },
                )
                channels.append({"sampler": sampler, "target": {"node": n, "path": path}})
        packet.push(
            "animations",
            {
                "name": action.name,
                "channels": channels,
                "samplers": samplers,
                "extras": {"windMarks": marks},
            },
        )


def tessellate(obj):
    # All modifiers are applied only in memory on the delivery copy.
    # Preserve more of the close edge bands, helmet and finger contact.
    if obj.name.startswith("LooseFibres"):
        return
    count = len(obj.data.vertices)
    if count < 48:
        return
    factor = {
        "helm": 0.38,
        "pauldron": 0.305,
        "couter": 0.242,
        "cuirass": 0.296,
        "dorsal": 0.296,
        "wings": 0.305,
        "fauld": 0.275,
        "grasp": 0.23,
        "hilt": 0.233,
        "radiant": 0.26,
        "belt": 0.275,
        "cloak": 0.28,
        "sleeve": 0.147,
        "trousers": 0.138,
        "body": 0.152,
        "boot": 0.165,
    }.get(obj["wind_part"], 0.218)
    m = obj.modifiers.new("Delivery surface", "DECIMATE")
    m.ratio = max(factor, min(0.74, 22 / count))
    m.use_collapse_triangulate = True


def copy(path, out):
    bpy.ops.wm.open_mainfile(filepath=str(path), load_ui=False)
    scene = bpy.context.scene
    rig = bpy.data.objects["Windrise"]
    packet = Packet("Windrise")
    joints = rig_nodes(packet, rig)
    clips(packet, rig, joints, scene.render.fps)
    rig.data.pose_position = "REST"
    objects = [obj for obj in scene.objects if obj.type == "MESH"]
    for obj in objects:
        tessellate(obj)
    bpy.context.view_layer.update()
    graph = bpy.context.evaluated_depsgraph_get()
    mesh = triangles.combine(packet, "Swordsman", (obj.evaluated_get(graph) for obj in objects), joints)
    name = "Mantled" if "Fall0" in rig.data.bones else "Armoured"
    packet.root(packet.push("nodes", {"name": name, "mesh": mesh, "skin": 0}))
    packet.save(out)


if __name__ == "__main__":
    source, tag = sys.argv[sys.argv.index("--") + 1 :]
    directory = skin.WORK if source.startswith("staging-") else ROOT / "art/rebuild/fighter"
    copy(directory / (source + ".blend"), skin.WORK / (tag + ".glb"))
