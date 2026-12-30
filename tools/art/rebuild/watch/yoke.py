"""Three independent metre rigs. Local rest axes match the exported glTF frame."""

import sys
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))


from collections import defaultdict

import bpy
from atelier import save, start
from ibex_axes import BEAST
from mathutils import Vector
from measures import GUARD
from mount import append
from scarf import PLEATS, centre

DRONE = {
    "Orb": (None, (0.0, 0.0, 0.0)),
    "Optic": ("Orb", (0.0, -0.347, 0.0)),
    "Crown": ("Orb", (0.0, -0.017, 0.0)),
}

for s in (-1, 1):
    suffix = "R" if s < 0 else "L"
    DRONE["Vane" + suffix] = ("Orb", (s * 0.374502, -0.02539, 0.375547))
    DRONE["Fin" + suffix] = ("Orb", (s * 0.345666, -0.036326, -0.337616))
    DRONE["Horn" + suffix] = ("Vane" + suffix, (s * 0.417, 0.0, 0.448))
    DRONE["Watch" + suffix] = ("Orb", (s * 0.393, -0.024, 0.0))

DRAPE = {
    f"Fold{i}": ("Breast" if i == 0 else f"Fold{i - 1}", tuple(centre(t)))
    for i, t in enumerate(PLEATS)
}

# Only the white guard wears the articulated plates. Shared landmarks
# remain unchanged for the other suit and for the hand/guard contact.
PLATES = {}
for s, side in ((-1, "R"), (1, "L")):
    upper = "Upper" + side
    calf = "Calf" + side
    for plate in ("Cap", "Slide"):
        PLATES[plate + side] = (upper, GUARD[upper][1])
    PLATES["Hip" + side] = ("Pelvis", (s * 0.127, 0.003, 1.116))
    PLATES["Knee" + side] = (calf, GUARD[calf][1])

MODELS = {
    "Warden": ("steward-v8", {**GUARD, **DRAPE, **PLATES}, (-1.68, 0.0, 0.0)),
    "Ibex": ("ibex-v7", BEAST, (0.0, 0.401, 0.0)),
    "Iris": ("iris-v6", DRONE, (1.778, 0.003, 1.184)),
}


def skeleton(scene, name, layout):
    data = bpy.data.armatures.new(name + " skeleton")
    obj = bpy.data.objects.new(name, data)
    scene.collection.objects.link(obj)
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.mode_set(mode="EDIT")
    for label, (parent, head) in layout.items():
        edit = data.edit_bones.new(label)
        edit.head = Vector(head)
        edit.tail = edit.head + Vector((0.0, 0.0, 0.051))
        if parent:
            edit.parent = data.edit_bones[parent]
        edit.align_roll(Vector((0.0, -1.0, 0.0)))
    bpy.ops.object.mode_set(mode="OBJECT")
    obj.select_set(False)
    data.display_type = "STICK"
    for key, (_, point) in layout.items():
        joint = data.bones[key]
        assert (joint.head_local - Vector(point)).length < 1e-5
        joint["watchPivot"] = [point[0], point[2], -point[1]]
    obj["watchBody"] = name
    return obj


def bind(obj, armature, layout):
    key = obj["joint"]
    parent, _ = layout[key]
    assert key in armature.data.bones
    obj.hide_set(False)
    obj.parent = armature
    full = obj.vertex_groups.new(name=key)
    soften = None
    if key.startswith("Tasset"):
        soften = 1.132, 0.879
    elif (
        key == "Breast"
        and obj.name.startswith("Linen")
        and obj.active_material.name == "Watch.Twill"
    ):
        soften = 1.124, 1.202
    elif key.startswith("Upper") and obj.name.startswith("Sleeve"):
        soften = 1.498, 1.405
    if "weft" in obj.data.attributes:
        # Along the cut fibres, not world height. The torn ends retain
        # their own rest lengths when the scarf turns over in a strike.
        groups = [full] + [obj.vertex_groups.new(name=n) for n in DRAPE]
        stops = [0, 0.049, *PLEATS[1:]]
        for v, sample in enumerate(obj.data.attributes["weft"].data):
            t = sample.value
            k = next((i for i, p in enumerate(stops) if p > t), len(stops))
            if k == len(stops):
                groups[-1].add([v], 1.0, "REPLACE")
                continue
            a = (t - stops[k - 1]) / (stops[k] - stops[k - 1])
            groups[k - 1].add([v], 1.0 - a, "REPLACE")
            if a > 0:
                groups[k].add([v], a, "REPLACE")
    elif soften:
        # Fixed attachment at belt or armhole. Only loose woven fibres follow
        # the advancing limb through the full angle.
        fixed = obj.vertex_groups.new(name=parent)
        start, end = soften
        for v in obj.data.vertices:
            t = max(0.0, min(1.0, (v.co.z - start) / (end - start)))
            blend = t * t * (3.0 - 2.0 * t)
            if blend > 0:
                full.add([v.index], blend, "REPLACE")
            if blend < 1:
                fixed.add([v.index], 1.0 - blend, "REPLACE")
    else:
        full.add(list(range(len(obj.data.vertices))), 1.0, "REPLACE")
    obj.modifiers.new("Movement", "ARMATURE").object = armature
    obj.hide_set(obj.hide_render)


def register(models):
    scene = start(
        "West watch",
        "watch-drone-v1",
        "watch-blade-v1",
        "watch-beast-v1",
        "watch-turn-v1",
        "watch-cut-v1",
        "watch-scarf-v1",
    )
    objects = append(scene, *(key for key, _, _ in models.values()))
    groups = defaultdict(list)
    for obj in objects:
        groups[obj["source"]].append(obj)
    for name, (label, layout, offset) in models.items():
        rig = skeleton(scene, name, layout)
        assert rig.name == name
        for obj in groups[label]:
            bind(obj, rig, layout)
        assert set(layout) == {g.name for o in groups[label] for g in o.vertex_groups}
        rig.location = offset
        print("Rig", name, len(rig.data.bones), len(groups[label]))
    bpy.context.view_layer.update()


if __name__ == "__main__":
    edition = sys.argv[sys.argv.index("--") + 1]
    models = MODELS.copy()
    if edition == "watch-v8":
        models["Ibex"] = ("ibex-v8", *MODELS["Ibex"][1:])
    register(models)
    save(edition)
