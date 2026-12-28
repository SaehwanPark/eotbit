"""Freeze only the surface modifiers in a disposable Blender process, retaining bones."""

import sys
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))

import json
import struct
from collections import defaultdict

import bpy
from atelier import TINT
from patina import PREVIEW, STORE
from yoke import MODELS


def merge():
    bpy.ops.object.select_all(action="DESELECT")
    groups = defaultdict(list)
    scene = bpy.context.scene
    for name in MODELS:
        scene.objects[name].location = (0.0, 0.0, 0.0)
    bpy.context.view_layer.update()
    for obj in scene.objects:
        if obj.type == "ARMATURE":
            continue
        rig = obj.parent
        assert obj.type == "MESH" and rig and rig.type == "ARMATURE"
        m = obj.active_material
        assert len(obj.material_slots) == 1 and m.name.startswith("Watch.")
        option = obj.get("role", obj.get("aperture", "body"))
        groups[(rig.name, option, m.name.split(".")[1])].append(obj)
        obj.modifiers.remove(obj.modifiers["Movement"])
        obj.hide_render = False
        obj.hide_set(False)
        obj.select_set(True)
        bpy.context.view_layer.objects.active = obj
    # Applying bevels while groups still carry their original bone weights
    # also interpolates the skin on the rolled edges of the coat.
    assert bpy.ops.object.convert(target="MESH") == {"FINISHED"}
    bpy.ops.object.select_all(action="DESELECT")
    for (name, option, key), objects in groups.items():
        base = objects[0]
        bpy.context.view_layer.objects.active = base
        for obj in objects:
            obj.select_set(True)
        if len(objects) > 1:
            assert bpy.ops.object.join() == {"FINISHED"}
        surface = f"{name}_{option}_{key}"
        base.name = surface
        base.data.name = surface + "Surface"
        base.id_properties_clear()
        base["watchShape"] = name
        base["watchOption"] = option
        base["watchSurface"] = key
        assert len(base.material_slots) == 1
        assert base.data.uv_layers.active
        for v in base.data.vertices:
            # At bevel cuts near a fixed seam Blender extrapolates cloth
            # weights. Re-evaluate the endpoints of the same smoothstep.
            weights = list(v.groups)
            assert abs(sum(g.weight for g in weights) - 1.0) < 1e-5, (surface, v.index)
            if any(g.weight < 0 or g.weight > 1 for g in weights):
                names = [base.vertex_groups[g.group].name for g in weights]
                assert (
                    "Pelvis" in names
                    and len(names) == 2
                    and any(n.startswith("Tasset") for n in names)
                ), names
                t = max(0.0, min(1.0, (v.co.z - 1.132) / (0.879 - 1.132)))
                blend = t * t * (3 - 2 * t)
                for j, g in enumerate(weights):
                    g.weight = 1.0 - blend if names[j] == "Pelvis" else blend
        if base.data.validate(verbose=True):
            raise ValueError("invalid " + surface)
        base.modifiers.new("Movement", "ARMATURE").object = base.parent
        base.select_set(False)
    print("Delivery", len(groups), "surfaces", len(bpy.context.scene.objects))
    bpy.context.view_layer.update()


def multiply(file):
    # Blender exports the original image but drops the second input of
    # a MixRGB multiply. In glTF that constant is baseColorFactor (linear).
    data = file.read_bytes()
    sig, version, total, old_size, kind = struct.unpack_from("<4sIII4s", data)
    assert sig == b"glTF" and version == 2 and total == len(data) and kind == b"JSON"
    doc = json.loads(data[20 : 20 + old_size])
    for mat in doc["materials"]:
        key = mat["name"].split(".")[1]
        if key not in TINT:
            continue
        props = mat["pbrMetallicRoughness"]
        texture = doc["textures"][props["baseColorTexture"]["index"]]
        assert doc["images"][texture["source"]]["name"] == TINT[key][0] + "-base"
        props["baseColorFactor"] = [*TINT[key][1], 1.0]
    raw = json.dumps(doc, separators=(",", ":")).encode()
    raw += b" " * (-len(raw) % 4)
    header = struct.pack(
        "<4sIII4s", sig, version, total - old_size + len(raw), len(raw), kind
    )
    file.write_bytes(header + raw + data[20 + old_size :])


def export(label, out):
    destination = PREVIEW / (out + ".glb")
    if destination.exists():
        raise FileExistsError(destination)
    bpy.ops.wm.open_mainfile(filepath=str(STORE / (label + ".blend")), load_ui=False)
    assert bpy.context.scene["edition"] == label
    merge()
    assert bpy.ops.export_scene.gltf(
        filepath=str(destination),
        export_format="GLB",
        export_extras=True,
        export_animations=False,
        export_armature_object_remove=False,
        export_skins=True,
        export_materials="EXPORT",
        export_normals=True,
        export_texcoords=True,
        export_yup=True,
        export_leaf_bone=False,
        export_all_influences=False,
    ) == {"FINISHED"}
    multiply(destination)
    print(destination)


if __name__ == "__main__":
    export(*sys.argv[sys.argv.index("--") + 1 :])
