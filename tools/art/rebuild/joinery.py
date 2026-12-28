"""Inspect the contacts hidden by the assembled figure before evaluating its silhouette."""

import sys
from pathlib import Path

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


def palms(version):
    from handle import hold, inspect_grip

    scene = empty_scene()
    groups = gather(scene, ("grasp", "hilt"))
    hold(groups)
    inspect_grip(groups)
    path = plate_path(f"palms-v{version}")
    inspect(
        scene,
        list(scene.objects),
        path,
        (0, 0.009, 0.002),
        0.232,
        (-96, 87, (8, -22)),
        aspect=1.97,
        pixels=348,
        roll=90,
        fine=True,
        unlit=False,
    )


if __name__ == "__main__":
    part, revision = sys.argv[sys.argv.index("--") + 1 :]
    {"rib": chest, "palms": palms}[part](int(revision))
