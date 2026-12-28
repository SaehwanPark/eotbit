"""A single posed source study. This stage has no game, rig or animation."""

import sys
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))

import assembly
import studio
from drape import lay
from studies import STUDIES


def place(name, dark):
    scene = studio.empty_scene()
    groups = assembly.gather(scene, (*assembly.GARB, *assembly.ARMS))
    lay(groups, STUDIES[name], dark)
    return scene, groups


def fitting(name, revision, dark):
    scene, _groups = place(name, dark)
    # The elbow and chest, outside of the hips, planted heels, both hands.
    studio.inspect(
        scene,
        list(scene.objects),
        assembly.plate_path(f"{name}-fit-v{revision}"),
        (0, -0.09, 1.08),
        2.415,
        (0, (79, -5), 180),
        aspect=1.37,
        pixels=580,
        unlit=False,
    )


if __name__ == "__main__":
    name, revision, mode = sys.argv[sys.argv.index("--") + 1 :]
    fitting(name, int(revision), mode == "dark")
