"""Role and polarity check from the game's approach angle."""

import sys
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
from math import radians

from atelier import LIGHT
from mathutils import Matrix
from review import stage, use


def reverse(mat):
    shade = mat.copy()
    key = mat.name.split(".")[1]
    if key in LIGHT:
        p = shade.node_tree.nodes.get("Principled BSDF")
        shade_key = (
            (0.911, 0.002, 0.032, 1) if key != "Core" else (0.029, 0.002, 0.005, 1)
        )
        if key == "Frost":
            shade_key = (1.0, 0.174, 0.159, 1)
        p.inputs["Base Color"].default_value = shade_key
        p.inputs["Emission Color"].default_value = shade_key
    elif key in ("Ivory", "Lip", "Burnish", "Blaze"):
        mix = shade.node_tree.nodes.get("Mix (Legacy)")
        if not mix:
            mix = next(n for n in shade.node_tree.nodes if n.type == "MIX_RGB")
        tint = {"Lip": 0.529, "Ivory": 0.132, "Blaze": 0.259, "Burnish": 0.087}[key]
        mix.inputs[2].default_value = (tint * 0.827, tint * 0.923, tint * 1.25, 1.0)
    return shade


def show(label, output):
    scene, source = use(label)
    dark = {}
    for i, (x, z, role, night, angle) in enumerate(
        (
            (-1.54, 2.648, "ram", False, 12),
            (1.188, 2.608, "sentry", False, -11),
            (-1.31, 0.792, "ram", True, 78),
            (1.203, 0.828, "elite", True, -15),
        )
    ):
        turn = Matrix.Translation((x, 0, z)) @ Matrix.Rotation(radians(angle), 4, "Z")
        for orig, base in source:
            if i == 0:
                obj = orig
            else:
                obj = orig.copy()
                scene.collection.objects.link(obj)
            obj.hide_render = obj.get("role", role) != role or obj.get(
                "aperture", night and "black" or "white"
            ) != ("black" if night else "white")
            if obj.hide_render:
                continue
            obj.hide_set(False)
            obj.matrix_world = turn @ base
            if night:
                m = orig.material_slots[0].material
                if m.name not in dark:
                    dark[m.name] = reverse(m)
                obj.material_slots[0].link = "OBJECT"
                obj.material_slots[0].material = dark[m.name]
    stage(scene, output, 5.5, (0, 0, 1.798), (0, -7.1, 0.318), 7.687, False)


if __name__ == "__main__":
    show(*sys.argv[sys.argv.index("--") + 1 :])
