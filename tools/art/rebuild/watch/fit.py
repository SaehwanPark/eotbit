"""Fit the white guard's new plates over the shared padding, boots and scarf."""

import sys
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))

from math import radians

from atelier import save
from ivory import bench
from mathutils import Matrix
from mount import append
from review import stage, use
from steward import WARDEN

PLATES = ("pauldron-v2", "corselet-v4", "fauld-v2", "cuisse-v2", "poleyn-v2")


def replacement(joint, name):
    if joint == "Breast":
        return name not in {
            "Linen",
            "Gorget",
            "Collar",
            "Kerchief",
            "Linen border",
            "Wind scarf",
        }
    if joint.startswith("Upper"):
        return name not in {"Socket", "Sleeve"}
    if joint.startswith("Calf"):
        return name in {"Kneecap", "Pin", "Poleyn ridge", "Poleyn seam"}
    return joint.startswith("Tasset")


def fit(label):
    scene = bench("Old wall")
    for obj in append(scene, *WARDEN, *PLATES):
        if obj["source"] in PLATES:
            obj["role"] = "white"
        elif replacement(obj["joint"], obj.name.split(".")[0]):
            obj["role"] = "black"
            obj.hide_render = True
            obj.hide_set(True)
    save(label)


def inspect(label, oblique):
    scene, source = use(label)
    if oblique:
        views = [(-0.62, -39), (0.87, -138)]
    else:
        views = [(-1.227, 0), (-0.244, 180), (0.683, 90)]
    for index, (x, angle) in enumerate(views):
        transform = Matrix.Translation((x, 0, 0)) @ Matrix.Rotation(
            radians(angle), 4, "Z"
        )
        for original, base in source:
            if original.hide_render:
                continue
            child = original if not index else original.copy()
            if index:
                scene.collection.objects.link(child)
            child.matrix_world = transform @ base
    stage(
        scene,
        label + ("-turn" if oblique else ""),
        3.913,
        (0, 0, 0.96),
        (0, -8, 0.079),
        3.913,
    )


if __name__ == "__main__":
    label, *args = sys.argv[sys.argv.index("--") + 1 :]
    if args:
        inspect(label, args == ["--turn"])
    else:
        fit(label)
