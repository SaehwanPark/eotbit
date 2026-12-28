"""Inspect the contacts hidden by the assembled figure before evaluating its silhouette."""

import sys
from pathlib import Path

import bpy

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))

from assembly import gather, plate_path
from studio import empty_scene, inspect


def chest(version):
    scene = empty_scene()
    groups = gather(scene, ("body", "cuirass"))
    chest_name = groups["cuirass"]["wind_source"]
    path = plate_path(f"rib-v{version}")
    print("Fitting", chest_name, "over", groups["body"]["wind_source"])
    inspect(
        scene,
        list(scene.objects),
        path,
        (0, -0.007, 1.458),
        0.624,
        (0, (48, 3), (134, -7)),
        aspect=0.81,
        pixels=628,
        unlit=False,
    )


if __name__ == "__main__":
    part, revision = sys.argv[sys.argv.index("--") + 1 :]
    {"rib": chest}[part](int(revision))
